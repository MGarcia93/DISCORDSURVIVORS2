import type { Content } from '../../index.js';
import type { CampaignActivity, CampaignCommands, CampaignEvents, CampaignOwner } from '../../campaign/campaignState.js';
import type { CampaignScalar } from '../../campaign/campaignDefinition.js';
import type { CommandHandler, FactDraft, PreparedTransition, Rejection } from '../events/dispatcher.js';
import { isolated } from '../../presentation/battleFacts.js';
import type { BattleFact } from '../../presentation/battleFacts.js';
import type { ActorBinding, RunResources } from '../../integration/campaignBattle.js';
import { prepareRestRecovery } from '../../rest/restRecovery.js';
import { prepareTacticalCampaignBattle, carryTacticalResources, tacticalCampaignResult } from '../../integration/tacticalCampaignBattle.js';
import type { TacticalBattleSetup } from '../../integration/tacticalCampaignBattle.js';
import { openTacticalBattle, performTacticalCommand } from '../../presentation/tacticalBattleSession.js';
import type { TacticalBattleView, TacticalCommand, TracedTacticalBattle } from '../../presentation/tacticalBattleSession.js';
import type { TacticalAiProfile } from '../../combat/planEnemyTurn.js';
import type { TacticalSession } from '../../combat/tacticalSession.js';

export type EncounterCommands = CampaignCommands & {
  'combat.open': Record<string, never>;
  'combat.act': { readonly action: TacticalCommand };
  'rest.confirm': { readonly activityInstanceId: string };
};
export interface CombatTransition {
  readonly encounterId: string; readonly definitionId: string;
  readonly bindings: readonly ActorBinding[]; readonly fact: BattleFact;
}
export type EncounterEvents = CampaignEvents & { 'combat.transition': CombatTransition };
export interface EncounterView {
  readonly instanceId: string; readonly activityInstanceId: string; readonly revision: number;
  readonly phase: 'opening' | 'active' | 'finished'; readonly battle: TacticalBattleView | null;
}

/** One run-scoped coordinator. Prepare everything before commit; observers are never authority. */
export function createEncounterController(options: {
  readonly campaign: CampaignOwner; readonly resources: RunResources;
  readonly roster: (activity: CampaignActivity) => { readonly content: Content; readonly seed: number; readonly bindings: readonly ActorBinding[] };
  /** Required for combat activities; every real battle runs on the tactical board. */
  readonly tactical?: (activity: CampaignActivity) => { readonly setup: TacticalBattleSetup; readonly profile: TacticalAiProfile } | undefined;
  readonly rests?: ReadonlySet<string>;
  /** Omit for standalone fixtures that intentionally use encounter-local stock. */
  readonly inventory?: TacticalBattleSetup['inventory'];
  /** Story-layer effects resolved with the finished encounter; applied in the same result transition. */
  readonly resultFlags?: (activity: CampaignActivity) => Readonly<Record<string, CampaignScalar>>;
}) {
  const { campaign } = options;
  let resources = isolated(options.resources);
  let inventory = options.inventory === undefined ? undefined : isolated(options.inventory);
  let state: EncounterView | null = null;
  let tacticalSession: TacticalSession | null = null;
  let tacticalProfile: TacticalAiProfile | null = null;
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
      const activity: CampaignActivity = { id: fact.payload.activityInstanceId, nodeId: fact.payload.nodeId, kind: fact.payload.kind, definitionId: fact.payload.definitionId,
        ...(fact.payload.setup ? { encounterSetup: fact.payload.setup } : {}) };
      const roster = options.roster(activity);
      const tacticalOptions = options.tactical?.(activity);
      if (!tacticalOptions) return reject('unsupported-capability', 'Tactical battle setup is required');
      if (roster.content.schemaVersion !== 2) return reject('unsupported-capability', 'Tactical content requires schema version 2');
      const authored = activity.encounterSetup ? { ...tacticalOptions.setup, ...activity.encounterSetup } : tacticalOptions.setup;
      const setup = inventory === undefined ? authored : { ...authored,
        inventory: inventory.filter(entry => authored.potions?.some(potion => potion.id === entry.potionId)) };
      const tacticalPrepared = prepareTacticalCampaignBattle(roster.content, activity.definitionId, roster.seed,
        roster.bindings, resources, campaign.view().deaths, setup);
      if (!tacticalPrepared.ok) return reject('ineligible', tacticalPrepared.error.message);
      const previous = state;
      const next = isolated<EncounterView>({ instanceId: `${activity.id}.encounter`, activityInstanceId: activity.id, revision: 0, phase: 'opening', battle: null });
      return { ...started, commit() {
        if (disposed || state !== previous) throw new Error('Stale encounter start');
        started.commit(); state = next;
        tacticalSession = tacticalPrepared.value.session; tacticalProfile = tacticalOptions.profile;
        bindings = tacticalPrepared.value.bindings;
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
  function prepareTacticalTransition(traced: TracedTacticalBattle): PreparedTransition<EncounterEvents> | Rejection {
    if (traced.view.phase === 'blocked') return reject('invalid-transition', traced.view.error ?? 'Combat blocked');
    const previous = state!;
    const campaignBefore = campaign.view();
    const finished = traced.view.phase === 'finished';
    const next = isolated<EncounterView>({ ...previous, revision: previous.revision + 1,
      phase: finished ? 'finished' : 'active', battle: traced.view });
    const facts: FactDraft<EncounterEvents>[] = traced.facts.map((fact) => ({ type: 'combat.transition', owner: 'encounter',
      instanceId: previous.instanceId, revision: next.revision, activityInstanceId: previous.activityInstanceId,
      payload: { encounterId: previous.instanceId, definitionId: traced.view.session.snapshot.combat.encounter.encounterId,
        bindings, fact } }));
    let completion: PreparedTransition<CampaignEvents> | null = null;
    let nextResources = resources;
    if (finished) {
      const result = tacticalCampaignResult(traced.view.session, bindings, previous.instanceId);
      if (!result.ok) return reject('invalid-transition', result.error.message);
      nextResources = carryTacticalResources(resources, bindings, traced.view.session);
      const flags = campaignBefore.activeActivity
        ? options.resultFlags?.(campaignBefore.activeActivity) ?? {} : {};
      const prepared = campaign.prepareResult({ instanceId: campaignBefore.instanceId, expectedRevision: campaignBefore.revision,
        activityInstanceId: previous.activityInstanceId, method: result.value.method, deaths: result.value.deaths,
        ...(Object.keys(flags).length > 0 ? { flags } : {}) });
      if (!prepared.ok) return prepared;
      completion = prepared;
      facts.push(...prepared.facts);
    }
    return { ok: true, revision: next.revision, facts, commit() {
      if (disposed || state !== previous || campaign.view() !== campaignBefore) throw new Error('Stale prepared tactical transition');
      completion?.commit();
      state = next;
      tacticalSession = traced.view.session;
      resources = nextResources;
      if (finished && inventory !== undefined) {
        // Items unavailable in this encounter remain in the campaign bag.
        inventory = isolated([...inventory.filter(entry => !traced.view.session.potions.some(potion => potion.id === entry.potionId)),
          ...traced.view.session.inventory]);
      }
    } };
  }
  const openHandler: CommandHandler<EncounterCommands, EncounterEvents, 'combat.open'> = {
    owner: 'encounter', currentRevision, prepare(command) {
      const invalid = guard(); if (invalid) return invalid;
      if (!command.payload || typeof command.payload !== 'object' || Array.isArray(command.payload) || Object.keys(command.payload).length) return reject('invalid-command', 'Expected an empty open payload');
      if (state!.phase !== 'opening') return reject('ineligible', 'Encounter already opened');
      if (!tacticalSession || !tacticalProfile) return reject('unsupported-capability', 'Tactical battle setup is required');
      return prepareTacticalTransition(openTacticalBattle(tacticalSession, tacticalProfile));
    },
  };
  const actionHandler: CommandHandler<EncounterCommands, EncounterEvents, 'combat.act'> = {
    owner: 'encounter', currentRevision, prepare(command) {
      const invalid = guard(); if (invalid) return invalid;
      if (!command.payload || Object.keys(command.payload).length !== 1 || !Object.hasOwn(command.payload, 'action')) return reject('invalid-command', 'Expected one combat action');
      if (state!.phase !== 'active') return reject('ineligible', 'Open the encounter before acting');
      if (!state!.battle || !('kind' in state!.battle) || state!.battle.kind !== 'tactical') {
        return reject('unsupported-capability', 'Tactical battle setup is required');
      }
      if (!tacticalProfile) return reject('unsupported-capability', 'Tactical battle setup is required');
      const tactical = performTacticalCommand(state!.battle, command.payload.action, tacticalProfile);
      return tactical.ok ? prepareTacticalTransition(tactical.value) : reject('invalid-command', `${tactical.error.code}: ${tactical.error.message}`);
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
  /** Add granted consumables to the run bag outside an active battle; ignored for local stock fixtures. */
  function addInventory(entries: readonly { readonly potionId: string; readonly quantity: number }[]): void {
    if (inventory === undefined || entries.length === 0) return;
    const next = inventory.map((entry) => ({ potionId: entry.potionId, quantity: entry.quantity }));
    for (const entry of entries) {
      if (!entry || typeof entry.potionId !== 'string' || !entry.potionId.trim()
        || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0) continue;
      const existing = next.find((candidate) => candidate.potionId === entry.potionId);
      if (existing) existing.quantity += entry.quantity;
      else next.push({ potionId: entry.potionId, quantity: entry.quantity });
    }
    inventory = isolated(next);
  }
  return { startHandler, openHandler, actionHandler, restHandler, view: () => state, resources: () => resources,
    inventory: () => inventory ?? [], addInventory,
    dispose() { disposed = true; } };
}
