import type { CombatSnapshot, ConditionResult, Content } from '../index.js';
import { createEncounter, createRandomState, createConditionCombat, createAbilityUses, contentAbilityLimits, beginCombatTurn, endCombatTurn,
  useContentAbility, executeEnemyAction, rescueAlly, combatOutcome, finalizeCombat } from '../index.js';
import type { ContentAbilityExecution } from '../index.js';
import { BattleFacts } from './battleFacts.js';
import type { BattleFact } from './battleFacts.js';

export interface BattleView {
  readonly snapshot: CombatSnapshot;
  readonly phase: 'player' | 'finished' | 'blocked';
  readonly outcome: 'ongoing' | 'victory' | 'defeat';
  readonly events: readonly string[];
  readonly error: string | null;
}
export type BattleCommand =
  | { readonly type: 'ability'; readonly abilityId: string; readonly targetId: string }
  | { readonly type: 'rescue'; readonly targetId: string }
  | { readonly type: 'pass' };

class BattleFailure extends Error {}
function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new BattleFailure(`${result.error.code} (${result.error.path}): ${result.error.message}`);
  return result.value;
}
function invalid(message: string): ConditionResult<never> {
  return { ok: false, error: { code: 'invalid-command', path: 'command', message } };
}
function describeAction(actorId: string, action: ContentAbilityExecution): string {
  const prefix = `${actorId} uses ${action.abilityId} on ${action.targetId}`;
  if (action.kind === 'heal') return `${prefix}: heals ${action.healed} HP`;
  const hits = action.kind === 'attack' ? [action.attack] : action.attacks;
  return `${prefix}: ${hits.map((hit) => `d20 ${hit.naturalRoll} + bonus = ${hit.total}; ${hit.critical ? 'critical' : hit.hit ? 'hit' : 'miss'}, ${hit.damage} damage`).join(' | ')}`;
}

export function createBattle(content: Content, encounterId: string, seed: number): ConditionResult<BattleView> {
  const encounter = createEncounter(content, encounterId);
  if (!encounter.ok) return encounter;
  const random = createRandomState(seed);
  if (!random.ok) return random;
  const combat = createConditionCombat(encounter.value, random.value);
  if (!combat.ok) return combat;
  const uses = createAbilityUses(encounter.value, contentAbilityLimits(content));
  if (!uses.ok) return uses;
  return { ok: true, value: openBattle({ schemaVersion: 1, content, combat: combat.value, uses: uses.value }) };
}

/** Settle automatic turns only. Rendering never rolls dice or mutates an encounter. */
export function openBattle(snapshot: CombatSnapshot): BattleView {
  return settleBattle(snapshot);
}

export interface TracedBattle { readonly view: BattleView; readonly facts: readonly BattleFact[] }
export function openBattleWithFacts(snapshot: CombatSnapshot): TracedBattle {
  const trace = new BattleFacts();
  const view = settleBattle(snapshot, trace);
  return { view, facts: trace.result() };
}

function settleBattle(snapshot: CombatSnapshot, trace?: BattleFacts): BattleView {
  let current = snapshot;
  const events: string[] = [];
  try {
    // A malformed/data-only idle speed ratio must not hang the browser indefinitely.
    for (let step = 0; step < 1000; step++) {
      const outcome = value(combatOutcome(current.combat.encounter)).outcome;
      if (outcome !== 'ongoing') {
        const ended = current.combat.turn ? finishTurn(current.combat, trace, !current.combat.turn.acted) : current.combat;
        const closed = value(finalizeCombat(ended.encounter));
        current = { ...current, combat: { ...ended, encounter: closed.encounter,
          timeline: { ...ended.timeline, actors: ended.timeline.actors.filter((slot) =>
            closed.encounter.combatants.some((actor) => actor.id === slot.id && actor.status === 'alive')) } } };
        events.push(`Outcome: ${outcome}`);
        trace?.delta(ended, current.combat, 'closure');
        trace?.add({ type: 'encounter.completed', outcome });
        return { snapshot: current, phase: 'finished', outcome, events, error: null };
      }
      if (!current.combat.turn) {
        const previousCombat = current.combat;
        const previous = previousCombat.encounter;
        current = { ...current, combat: value(beginCombatTurn(current.combat)) };
        trace?.add({ type: 'turn.started', actorId: current.combat.turn!.actorId });
        trace?.delta(previousCombat, current.combat, 'turn-start');
        for (const actor of current.combat.encounter.combatants) {
          const before = previous.combatants.find((entry) => entry.id === actor.id)!;
          if (actor.hp < before.hp) events.push(`${actor.id}: ${before.hp - actor.hp} start-of-turn damage`);
        }
        continue;
      }
      const turn = current.combat.turn;
      const actor = current.combat.encounter.combatants.find((entry) => entry.id === turn.actorId)!;
      if (turn.acted) { current = { ...current, combat: finishTurn(current.combat, trace) }; continue; }
      if (actor.status !== 'alive' || current.combat.conditions.some((entry) => entry.actorId === actor.id && entry.type === 'stunned')) {
        events.push(`${actor.id} cannot act`);
        current = { ...current, combat: finishTurn(current.combat, trace, true) };
      } else if (actor.side === 'ally') {
        return { snapshot: current, phase: 'player', outcome: 'ongoing', events, error: null };
      } else {
        const action = value(executeEnemyAction(current.content, current.combat, current.uses));
        events.push(action.kind === 'idle' ? `${actor.id} has no available action` : describeAction(actor.id, action));
        if (action.kind === 'idle') trace?.add({ type: 'action.resolved', actorId: actor.id, action: { kind: 'idle' } });
        else trace?.action(actor.id, action);
        trace?.delta(current.combat, action.combat, 'action', actor.id);
        current = { ...current, combat: finishTurn(action.combat, trace), uses: action.uses };
      }
    }
    throw new BattleFailure('automatic-step-limit: more than 1000 automatic transitions; inspect encounter speeds/actions');
  } catch (error) {
    if (!(error instanceof BattleFailure)) throw error;
    return { snapshot: current, phase: 'blocked', outcome: 'ongoing', events, error: error.message };
  }
}

export function performBattleAction(view: BattleView, command: BattleCommand): ConditionResult<BattleView> {
  return performAction(view, command);
}
export function performBattleActionWithFacts(view: BattleView, command: BattleCommand): ConditionResult<TracedBattle> {
  const trace = new BattleFacts();
  const result = performAction(view, command, trace);
  return result.ok ? { ok: true, value: { view: result.value, facts: trace.result() } } : result;
}
function finishTurn(combat: CombatSnapshot['combat'], trace?: BattleFacts, skipped = false): CombatSnapshot['combat'] {
  const ended = value(endCombatTurn(combat));
  trace?.delta(combat, ended, 'turn-end');
  trace?.add({ type: 'turn.ended', actorId: combat.turn!.actorId, skipped });
  return ended;
}
function performAction(view: BattleView, command: BattleCommand, trace?: BattleFacts): ConditionResult<BattleView> {
  if (view.phase !== 'player') return invalid('No player action is available');
  if (!command || typeof command !== 'object' || Array.isArray(command)) return invalid('Expected a battle command');
  const allowed = command.type === 'ability' ? ['type', 'abilityId', 'targetId']
    : command.type === 'rescue' ? ['type', 'targetId'] : command.type === 'pass' ? ['type'] : [];
  if (!allowed.length || Object.keys(command).some((key) => !allowed.includes(key))) return invalid('Unknown command field or type');
  const { snapshot } = view;
  const actorId = snapshot.combat.turn?.actorId;
  let next = snapshot;
  let event: string;
  if (command.type === 'ability') {
    const action = useContentAbility(snapshot.content, snapshot.combat, snapshot.uses,
      { abilityId: command.abilityId, targetId: command.targetId });
    if (!action.ok) return action;
    next = { ...snapshot, combat: action.value.combat, uses: action.value.uses };
    event = describeAction(actorId!, action.value);
    trace?.action(actorId!, action.value);
  } else if (command.type === 'rescue') {
    const combat = rescueAlly(snapshot.combat, command.targetId);
    if (!combat.ok) return combat;
    next = { ...snapshot, combat: combat.value };
    event = `${actorId} rescues ${command.targetId}`;
    trace?.add({ type: 'action.resolved', actorId: actorId!, action: { kind: 'rescue', targetId: command.targetId } });
  } else {
    event = `${actorId} passes`;
    trace?.add({ type: 'action.resolved', actorId: actorId!, action: { kind: 'pass' } });
  }
  trace?.delta(snapshot.combat, next.combat, 'action', actorId);
  const ended = endCombatTurn(next.combat);
  if (!ended.ok) return ended;
  trace?.delta(next.combat, ended.value, 'turn-end');
  trace?.add({ type: 'turn.ended', actorId: actorId!, skipped: false });
  const settled = settleBattle({ ...next, combat: ended.value }, trace);
  return { ok: true, value: { ...settled, events: [event, ...settled.events] } };
}
