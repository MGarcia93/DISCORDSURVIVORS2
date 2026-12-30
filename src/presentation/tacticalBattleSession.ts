/**
 * Tactical battle session adapter (W9).
 *
 * Exposes the tactical domain through the same BattleView surface and BattleFact events the campaign,
 * dialogue and result flows already consume. Only combat resolution changes.
 */
import type { CombatSnapshot } from '../combat/combatSnapshot.js';
import type { ConditionResult } from '../combat/conditionCombat.js';
import type { Cell } from '../combat/board.js';
import { beginTacticalTurn, endTacticalTurn, moveTacticalUnit, confirmTacticalAbility, finishTacticalCommand } from '../combat/tacticalTurn.js';
import { rescueAlly } from '../combat/conditionCombat.js';
import { useTacticalPotion, inspectTacticalLocation } from '../combat/interaction.js';
import { chooseEnemyPlan, executeEnemyPlan, type TacticalAiProfile } from '../combat/planEnemyTurn.js';
import { createTacticalSession, type TacticalSession } from '../combat/tacticalSession.js';
import { tacticalOutcome } from '../combat/deadline.js';
import { BattleFacts } from './battleFacts.js';
import type { BattleFact } from './battleFacts.js';
import type { ContentAbilityExecution } from '../combat/useContentAbility.js';

export interface TacticalBattleView {
  readonly kind: 'tactical';
  readonly session: TacticalSession;
  /** Projection for consumers that only know the legacy snapshot (dialogue, carry, tests). */
  readonly snapshot: CombatSnapshot;
  readonly phase: 'player' | 'finished' | 'blocked';
  readonly outcome: 'ongoing' | 'victory' | 'defeat' | 'escaped';
  readonly events: readonly string[];
  readonly error: string | null;
}
export interface TracedTacticalBattle {
  readonly view: TacticalBattleView;
  readonly facts: readonly BattleFact[];
}
export type TacticalCommand =
  | { readonly type: 'move'; readonly to: Cell }
  | { readonly type: 'ability'; readonly abilityId: string; readonly aim: Cell }
  | { readonly type: 'item'; readonly potionId: string; readonly targetId: string }
  | { readonly type: 'inspect'; readonly locationId: string }
  | { readonly type: 'rescue'; readonly targetId: string }
  | { readonly type: 'wait' };

export function projectTacticalSnapshot(session: TacticalSession): CombatSnapshot {
  return { schemaVersion: 1, content: session.snapshot.content,
    combat: session.snapshot.combat, uses: session.snapshot.uses };
}

function describe(actorId: string, action: ContentAbilityExecution): string {
  const prefix = `${actorId} uses ${action.abilityId} on ${action.targetId}`;
  if (action.kind === 'heal') return `${prefix}: heals ${action.healed} HP`;
  const hits = action.kind === 'attack' ? [action.attack] : action.attacks;
  return `${prefix}: ${hits.map((hit) => `d20 ${hit.naturalRoll} = ${hit.total}; ${hit.critical ? 'critical' : hit.hit ? 'hit' : 'miss'}, ${hit.damage} damage`).join(' | ')}`;
}

function view(session: TacticalSession, phase: TacticalBattleView['phase'], outcome: TacticalBattleView['outcome'],
  events: readonly string[], error: string | null = null): TacticalBattleView {
  return { kind: 'tactical', session, snapshot: projectTacticalSnapshot(session), phase, outcome, events, error };
}

function finishedView(session: TacticalSession, events: readonly string[]): TacticalBattleView {
  const outcome = tacticalOutcome(session.deadline, session.snapshot.combat.encounter);
  const value = outcome.ok ? outcome.value : 'ongoing';
  return view(session, value === 'ongoing' ? 'blocked' : 'finished',
    value, events, outcome.ok ? null : outcome.error.message);
}

/** Start the encounter and settle automatic turns until a player turn or a terminal result. */
export function openTacticalBattle(input: TacticalSession, profile: TacticalAiProfile): TracedTacticalBattle {
  const trace = new BattleFacts();
  const settled = settle(input, profile, trace, []);
  reportDeadline(input, settled.session, trace);
  return { view: settled, facts: trace.result() };
}

/** Emit the authored countdown event exactly once, without terminating the battle. */
function reportDeadline(before: TacticalSession, after: TacticalSession, trace: BattleFacts): void {
  const deadline = after.deadline;
  if (deadline?.fired && deadline.effect.kind === 'event' && !before.deadline?.fired) {
    trace.add({ type: 'deadline.fired', eventId: deadline.effect.eventId });
  }
}

function settle(start: TacticalSession, profile: TacticalAiProfile, trace: BattleFacts, events: string[]): TacticalBattleView {
  let session = start;
  for (let guard = 0; guard < 400; guard++) {
    const outcome = tacticalOutcome(session.deadline, session.snapshot.combat.encounter);
    if (!outcome.ok) return view(session, 'blocked', 'ongoing', events, outcome.error.message);
    if (outcome.value !== 'ongoing') {
      trace.add({ type: 'encounter.completed', outcome: outcome.value });
      events.push(`Outcome: ${outcome.value}`);
      return finishedView(session, events);
    }
    if (!session.snapshot.combat.turn) {
      const before = session.snapshot.combat;
      const begun = beginTacticalTurn(session);
      if (!begun.ok) return view(session, 'blocked', 'ongoing', events, begun.error.message);
      session = begun.value;
      const turn = session.snapshot.combat.turn;
      if (!turn) continue;
      trace.add({ type: 'turn.started', actorId: turn.actorId });
      trace.delta(before, session.snapshot.combat, 'turn-start');
      for (const actor of session.snapshot.combat.encounter.combatants) {
        const previous = before.encounter.combatants.find((entry) => entry.id === actor.id)!;
        if (actor.hp < previous.hp) events.push(`${actor.id}: ${previous.hp - actor.hp} start-of-turn damage`);
      }
      continue;
    }
    const turn = session.snapshot.combat.turn;
    const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === turn.actorId)!;
    if (actor.side === 'ally' && actor.status === 'alive') {
      return view(session, 'player', 'ongoing', events);
    }
    // Incapacitated allies are skipped by the turn layer itself; enemies act through the planner.
    if (actor.side === 'enemy') {
      const before = session.snapshot.combat;
      const choice = chooseEnemyPlan(session, profile, session.snapshot.combat.random);
      if (!choice.ok) return view(session, 'blocked', 'ongoing', events, choice.error.message);
      const result = executeEnemyPlan(session, choice.value.plan, choice.value.random);
      if (!result.ok) return view(session, 'blocked', 'ongoing', events, result.error.message);
      const acted = result.value.executions;
      session = result.value.state;
      for (const execution of acted) {
        trace.action(turn.actorId, execution);
        events.push(describe(turn.actorId, execution));
      }
      if (!acted.length) {
        trace.add({ type: 'action.resolved', actorId: turn.actorId, action: { kind: 'idle' } });
        events.push(`${turn.actorId} has no available action`);
      }
      trace.delta(before, session.snapshot.combat, 'action', turn.actorId);
      if (before.turn && !session.snapshot.combat.turn) {
        trace.add({ type: 'turn.ended', actorId: turn.actorId, skipped: false });
      }
      continue;
    }
    // Dead/stunned non-enemy turn: end it and continue.
    const ended = endTacticalTurn(session);
    if (!ended.ok) return view(session, 'blocked', 'ongoing', events, ended.error.message);
    session = ended.value;
    trace.add({ type: 'turn.ended', actorId: turn.actorId, skipped: true });
  }
  return view(session, 'blocked', 'ongoing', events, 'automatic-step-limit');
}

/** One tactical command; emits the same fact vocabulary as the legacy battle session. */
export function performTacticalCommand(
  current: TacticalBattleView, command: TacticalCommand, profile: TacticalAiProfile,
): ConditionResult<TracedTacticalBattle> {
  if (current.phase !== 'player') return { ok: false, error: { code: 'invalid-command', path: 'command', message: 'No player action is available' } };
  if (!command || typeof command !== 'object' || Array.isArray(command)) {
    return { ok: false, error: { code: 'invalid-command', path: 'command', message: 'Expected a tactical command' } };
  }
  const trace = new BattleFacts();
  const events: string[] = [];
  const before = current.session.snapshot.combat;
  const actorId = before.turn?.actorId;
  if (!actorId) return { ok: false, error: { code: 'invalid-command', path: 'turn', message: 'No active actor' } };
  let session = current.session;
  switch (command.type) {
    case 'move': {
      const moved = moveTacticalUnit(session, command.to);
      if (!moved.ok) return moved;
      session = moved.value;
      events.push(`${actorId} moves to (${command.to.x},${command.to.y})`);
      break;
    }
    case 'ability': {
      const result = confirmTacticalAbility(session, command.abilityId, command.aim);
      if (!result.ok) return result;
      session = result.value.state;
      for (const execution of result.value.executions) {
        trace.action(actorId, execution);
        events.push(describe(actorId, execution));
      }
      break;
    }
    case 'item': {
      const result = useTacticalPotion(session, command.potionId, command.targetId);
      if (!result.ok) return result;
      session = result.value.state;
      if (result.value.healed > 0) {
        trace.add({ type: 'healing.applied', actorId: command.targetId, amount: result.value.healed, sourceActorId: actorId });
      }
      const parts: string[] = [];
      if (result.value.healed > 0 || result.value.cured.length === 0) parts.push(`heals ${result.value.healed} HP`);
      if (result.value.cured.length > 0) parts.push(`cures ${result.value.cured.join(', ')}`);
      events.push(`${actorId} uses ${command.potionId} on ${command.targetId}: ${parts.join('; ')}`);
      break;
    }
    case 'inspect': {
      const result = inspectTacticalLocation(session, command.locationId);
      if (!result.ok) return result;
      session = result.value.state;
      events.push(`${actorId} inspects ${command.locationId}: d20 ${result.value.total} ${result.value.success ? 'success' : 'failure'}`);
      break;
    }
    case 'rescue': {
      const result = rescueAlly(session.snapshot.combat, command.targetId);
      if (!result.ok) return result;
      const finished = finishTacticalCommand({ ...session,
        snapshot: { ...session.snapshot, combat: result.value } });
      if (!finished.ok) return finished;
      session = finished.value;
      trace.add({ type: 'action.resolved', actorId, action: { kind: 'rescue', targetId: command.targetId } });
      events.push(`${actorId} rescues ${command.targetId}`);
      break;
    }
    case 'wait': {
      const ended = endTacticalTurn(session);
      if (!ended.ok) return ended;
      session = ended.value;
      trace.add({ type: 'action.resolved', actorId, action: { kind: 'pass' } });
      trace.add({ type: 'turn.ended', actorId, skipped: false });
      events.push(`${actorId} waits`);
      break;
    }
  }
  trace.delta(before, session.snapshot.combat, 'action', actorId);
  if (before.turn && !session.snapshot.combat.turn && command.type !== 'wait') {
    trace.add({ type: 'turn.ended', actorId, skipped: false });
  }
  const settled = settle(session, profile, trace, events);
  reportDeadline(current.session, settled.session, trace);
  return { ok: true, value: { view: settled, facts: trace.result() } };
}

/** Revalidate a view before accepting commands from untrusted callers. */
export function validateTacticalView(current: TacticalBattleView): ConditionResult<TacticalBattleView> {
  const checked = createTacticalSession(current.session);
  if (!checked.ok) return checked;
  return { ok: true, value: { ...current, session: checked.value, snapshot: projectTacticalSnapshot(checked.value) } };
}
