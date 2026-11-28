import type { Content, CombatSnapshot } from '../../index.js';
import type { CampaignActivity, CampaignCommands, CampaignEvents, CampaignOwner } from '../../campaign/campaignState.js';
import type { CommandHandler, FactDraft, PreparedTransition, Rejection } from '../events/dispatcher.js';
import { openBattleWithFacts, performBattleActionWithFacts } from '../../presentation/battleSession.js';
import type { BattleCommand, BattleView, TracedBattle } from '../../presentation/battleSession.js';
import { isolated } from '../../presentation/battleFacts.js';
import type { BattleFact } from '../../presentation/battleFacts.js';
import { prepareCampaignBattle, closeCampaignBattle, carryBattleResources } from '../../integration/campaignBattle.js';
import type { ActorBinding, RunResources } from '../../integration/campaignBattle.js';
import { prepareRestRecovery } from '../../rest/restRecovery.js';

export type EncounterCommands = CampaignCommands & {
  'combat.open': Record<string, never>;
  'combat.act': { readonly action: BattleCommand };
  'rest.confirm': { readonly activityInstanceId: string };
};
export interface CombatTransition {
  readonly encounterId: string; readonly definitionId: string;
  readonly bindings: readonly ActorBinding[]; readonly fact: BattleFact;
}
export type EncounterEvents = CampaignEvents & { 'combat.transition': CombatTransition };
export interface EncounterView {
  readonly instanceId: string; readonly activityInstanceId: string; readonly revision: number;
  readonly phase: 'opening' | 'active' | 'finished'; readonly battle: BattleView | null;
}

/** One run-scoped coordinator. Prepare everything before commit; observers are never authority. */
export function createEncounterController(options: {
  readonly campaign: CampaignOwner; readonly resources: RunResources;
  readonly roster: (activity: CampaignActivity) => { readonly content: Content; readonly seed: number; readonly bindings: readonly ActorBinding[] };
  readonly rests?: ReadonlySet<string>;
}) {
  const { campaign } = options;
  let resources = isolated(options.resources);
  let state: EncounterView | null = null;
  let snapshot: CombatSnapshot | null = null;
  let bindings: readonly ActorBinding[] = [];
  let disposed = false;
  const rests = new Set(options.rests ?? []);
  const reject = (code: Rejection['code'], message: string): Rejection => ({ ok: false, code, message });
  const startHandler: CommandHandler<EncounterCommands, EncounterEvents, 'activity.start'> = {
    owner: 'campaign', currentRevision: campaign.startHandler.currentRevision,
    prepare(command) {
      if (disposed) return reject('disposed', 'Encounter controller is disposed');
      const started = campaign.startHandler.prepare(command);
      if (!started.ok) return started;
      const fact = started.facts.find((fact) => fact.type === 'activity.started');
      if (!fact || fact.type !== 'activity.started') return reject('invalid-transition', 'Missing activity start evidence');
      if (fact.payload.kind !== 'combat' && fact.payload.kind !== 'boss') return started;
      if (state && state.phase !== 'finished') return reject('ineligible', 'An encounter is already active');
      const activity: CampaignActivity = { id: fact.payload.activityInstanceId, nodeId: fact.payload.nodeId, kind: fact.payload.kind, definitionId: fact.payload.definitionId };
      const roster = options.roster(activity);
      const prepared = prepareCampaignBattle(roster.content, activity.definitionId, roster.seed, roster.bindings, resources, campaign.view().deaths);
      if (!prepared.ok) return reject('ineligible', prepared.error.message);
      const previous = state;
      const next = isolated<EncounterView>({ instanceId: `${activity.id}.encounter`, activityInstanceId: activity.id, revision: 0, phase: 'opening', battle: null });
      return { ...started, commit() {
        if (disposed || state !== previous) throw new Error('Stale encounter start');
        started.commit(); state = next; snapshot = prepared.value.snapshot; bindings = prepared.value.bindings;
      } };
    },
  };
  const currentRevision = (id: string) => state?.instanceId === id ? state.revision : undefined;
  function guard(): Rejection | null {
    if (disposed) return reject('disposed', 'Encounter controller is disposed');
    if (!state || state.phase === 'finished') return reject('ineligible', 'No active encounter');
    if (campaign.view().activeActivity?.id !== state.activityInstanceId) return reject('stale-target', 'Campaign activity has changed');
    return null;
  }
  function prepareTransition(traced: TracedBattle): PreparedTransition<EncounterEvents> | Rejection {
    if (traced.view.phase === 'blocked') return reject('invalid-transition', traced.view.error ?? 'Combat blocked');
    const previous = state!;
    const campaignBefore = campaign.view();
    const closed = closeCampaignBattle(traced);
    const next = isolated<EncounterView>({ ...previous, revision: previous.revision + 1,
      phase: closed.view.phase === 'finished' ? 'finished' : 'active', battle: closed.view });
    const facts: FactDraft<EncounterEvents>[] = closed.facts.map((fact) => ({ type: 'combat.transition', owner: 'encounter',
      instanceId: previous.instanceId, revision: next.revision, activityInstanceId: previous.activityInstanceId,
      payload: { encounterId: previous.instanceId, definitionId: closed.view.snapshot.combat.encounter.encounterId, bindings, fact } }));
    let completion: PreparedTransition<CampaignEvents> | null = null;
    let nextResources = resources;
    if (closed.view.phase === 'finished') {
      nextResources = carryBattleResources(resources, bindings, closed.view);
      const result = campaign.prepareResult({ instanceId: campaignBefore.instanceId, expectedRevision: campaignBefore.revision,
        activityInstanceId: previous.activityInstanceId, method: closed.view.outcome === 'victory' ? 'victory' : 'defeat',
        deaths: bindings.filter((binding) => closed.view.snapshot.combat.encounter.combatants.some((actor) => actor.id === binding.actorInstanceId && actor.status === 'dead'))
          .map((binding) => ({ sheetId: binding.sheetId, memberId: binding.memberId, encounterId: previous.instanceId })) });
      if (!result.ok) return result;
      completion = result; facts.push(...result.facts);
    }
    return { ok: true, revision: next.revision, facts, commit() {
      if (disposed || state !== previous || campaign.view() !== campaignBefore) throw new Error('Stale prepared encounter transition');
      completion?.commit(); state = next; snapshot = next.battle!.snapshot; resources = nextResources;
    } };
  }
  const openHandler: CommandHandler<EncounterCommands, EncounterEvents, 'combat.open'> = {
    owner: 'encounter', currentRevision, prepare(command) {
      const invalid = guard(); if (invalid) return invalid;
      if (!command.payload || typeof command.payload !== 'object' || Array.isArray(command.payload) || Object.keys(command.payload).length) return reject('invalid-command', 'Expected an empty open payload');
      if (state!.phase !== 'opening') return reject('ineligible', 'Encounter already opened');
      return prepareTransition(openBattleWithFacts(snapshot!));
    },
  };
  const actionHandler: CommandHandler<EncounterCommands, EncounterEvents, 'combat.act'> = {
    owner: 'encounter', currentRevision, prepare(command) {
      const invalid = guard(); if (invalid) return invalid;
      if (!command.payload || Object.keys(command.payload).length !== 1 || !Object.hasOwn(command.payload, 'action')) return reject('invalid-command', 'Expected one combat action');
      if (state!.phase !== 'active') return reject('ineligible', 'Open the encounter before acting');
      const result = performBattleActionWithFacts(state!.battle!, command.payload.action);
      return result.ok ? prepareTransition(result.value) : reject('invalid-command', `${result.error.code}: ${result.error.message}`);
    },
  };
  const restHandler: CommandHandler<EncounterCommands, EncounterEvents, 'rest.confirm'> = {
    owner: 'campaign', currentRevision: campaign.startHandler.currentRevision,
    prepare(command) {
      if (disposed) return reject('disposed', 'Encounter controller is disposed');
      const payload = command.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).length !== 1
        || typeof payload.activityInstanceId !== 'string') return reject('invalid-command', 'Expected rest activity identity');
      const before = campaign.view();
      const activity = before.activeActivity;
      if (!activity || activity.kind !== 'rest' || activity.id !== payload.activityInstanceId) return reject('stale-target', 'Rest activity is not current');
      if (!rests.has(activity.definitionId)) return reject('unresolved-binding', 'Rest definition is not registered');
      const recovered = prepareRestRecovery(resources, before.deaths);
      if (!recovered.ok) return reject('invalid-transition', recovered.error.message);
      const completion = campaign.prepareResult({ instanceId: command.target.instanceId,
        expectedRevision: command.target.expectedRevision, activityInstanceId: activity.id, method: 'completed' });
      if (!completion.ok) return completion;
      const priorResources = resources;
      return { ...completion, commit() {
        if (disposed || campaign.view() !== before || resources !== priorResources) throw new Error('Stale prepared rest confirmation');
        completion.commit();
        resources = recovered.value;
      } };
    },
  };
  return { startHandler, openHandler, actionHandler, restHandler, view: () => state, resources: () => resources,
    dispose() { disposed = true; } };
}
