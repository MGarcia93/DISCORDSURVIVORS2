import { beginCombatTurn, endCombatTurn, type ConditionCombat, type ConditionResult } from './conditionCombat.js';
import { advanceDeadline, closeTacticalEncounter, tacticalOutcome } from './deadline.js';
import { moveUnit } from './movement.js';
import { createTargeting, previewTarget, targetableCells, type TargetPreview } from './targeting.js';
import { useContentAbility, type ContentAbilityExecution } from './useContentAbility.js';
import { createTacticalSession, type TacticalSession } from './tacticalSession.js';
import type { SavedMovement } from './tacticalSnapshot.js';
import type { Combatant } from './createEncounter.js';
import type { Cell } from './board.js';

export function tacticalFailure(path: string, message: string, code = 'invalid-tactical-turn'): ConditionResult<never> {
  return { ok: false, error: { code, path, message } };
}
/** Shared guard for movement, abilities, items and inspection. */
export function activeTacticalActor(session: TacticalSession, needsAction: boolean): ConditionResult<Combatant> {
  const outcome = tacticalOutcome(session.deadline, session.snapshot.combat.encounter);
  if (!outcome.ok) return outcome;
  if (outcome.value !== 'ongoing') return tacticalFailure('combat', 'Combat is already finished');
  const turn = session.snapshot.combat.turn;
  const actor = session.snapshot.combat.encounter.combatants.find((actor) => actor.id === turn?.actorId);
  if (!turn || !actor || !session.snapshot.movement) return tacticalFailure('turn', 'Expected an active tactical turn');
  if (actor.status !== 'alive' || session.snapshot.combat.conditions.some((condition) => condition.actorId === actor.id && condition.type === 'stunned')) {
    return tacticalFailure('actorId', 'Incapacitated actors cannot move or act', 'incapacitated');
  }
  if (needsAction && turn.acted) return tacticalFailure('turn', 'The action has already been spent');
  return { ok: true, value: actor };
}

/** Close the active turn and advance the escape clock exactly once per completed turn. */
function closeTurn(session: TacticalSession): ConditionResult<TacticalSession> {
  const ended = endCombatTurn(session.snapshot.combat);
  if (!ended.ok) return ended;
  return { ok: true, value: { ...session, deadline: advanceDeadline(session.deadline, ended.value.encounter),
    snapshot: { ...session.snapshot, combat: ended.value, movement: null } } };
}

function closeEncounter(session: TacticalSession): ConditionResult<TacticalSession> {
  const closed = closeTacticalEncounter(session.deadline, session.snapshot.combat.encounter);
  if (!closed.ok) return closed;
  return { ok: true, value: { ...session, snapshot: { ...session.snapshot,
    combat: { ...session.snapshot.combat, encounter: closed.value } } } };
}

/** Publish once, with terminal/incapacitated cleanup separate from the normal two-resource auto-end. */
export function finishTacticalCommand(session: TacticalSession): ConditionResult<TacticalSession> {
  let state = session;
  let outcome = tacticalOutcome(state.deadline, state.snapshot.combat.encounter);
  if (!outcome.ok) return outcome;
  const turn = state.snapshot.combat.turn;
  const actor = state.snapshot.combat.encounter.combatants.find((entry) => entry.id === turn?.actorId);
  const blocked = actor?.status !== 'alive' || state.snapshot.combat.conditions.some((condition) => condition.actorId === actor?.id && condition.type === 'stunned');
  if (turn && (outcome.value !== 'ongoing' || blocked || (turn.acted && state.snapshot.movement?.remaining === 0))) {
    const ended = closeTurn(state);
    if (!ended.ok) return ended;
    state = ended.value;
    outcome = tacticalOutcome(state.deadline, state.snapshot.combat.encounter);
    if (!outcome.ok) return outcome;
  }
  if (outcome.value !== 'ongoing') {
    const closed = closeEncounter(state);
    if (!closed.ok) return closed;
    state = closed.value;
  }
  return createTacticalSession(state);
}

export function beginTacticalTurn(input: TacticalSession): ConditionResult<TacticalSession> {
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const session = checked.value;
  if (session.snapshot.combat.turn) return tacticalFailure('turn', 'Finish the current turn first');
  const outcome = tacticalOutcome(session.deadline, session.snapshot.combat.encounter);
  if (!outcome.ok) return outcome;
  if (outcome.value !== 'ongoing') return tacticalFailure('combat', 'Combat is already finished');
  const started = beginCombatTurn(session.snapshot.combat);
  if (!started.ok) return started;
  const unitId = started.value.turn!.actorId;
  const allowance = session.allowances[unitId]!;
  return finishTacticalCommand({ ...session, snapshot: { ...session.snapshot, combat: started.value,
    movement: { unitId, allowance, remaining: allowance } } });
}

export function endTacticalTurn(input: TacticalSession): ConditionResult<TacticalSession> {
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const ended = closeTurn(checked.value);
  if (!ended.ok) return ended;
  return finishTacticalCommand(ended.value);
}

export function moveTacticalUnit(input: TacticalSession, destination: Cell): ConditionResult<TacticalSession> {
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const session = checked.value;
  const actor = activeTacticalActor(session, false);
  if (!actor.ok) return actor;
  const moved = moveUnit({ board: session.snapshot.board, ...session.snapshot.movement! }, destination);
  if (!moved.ok) return moved;
  const movement: SavedMovement = { ...session.snapshot.movement!, remaining: moved.value.state.remaining };
  return finishTacticalCommand({ ...session, snapshot: { ...session.snapshot, board: moved.value.state.board, movement } });
}

function equippedAbility(session: TacticalSession, abilityId: string): ConditionResult<{
  actorId: string; ability: NonNullable<TacticalSession['snapshot']['content']['abilities'][number]>;
}> {
  const actor = activeTacticalActor(session, true);
  if (!actor.ok) return actor;
  const ability = session.snapshot.content.abilities.find((entry) => entry.id === abilityId);
  if (!ability || !actor.value.abilityIds.includes(abilityId)) return tacticalFailure('abilityId', 'Ability is not equipped');
  if (!ability.tactical) return tacticalFailure('abilityId', 'Ability requires explicit tactical geometry');
  if (ability.effects.length !== 1) return tacticalFailure('effects', 'Tactical execution requires one damage or heal effect', 'unsupported-effects');
  return { ok: true, value: { actorId: actor.value.id, ability } };
}

/** Aim cells for the HUD, using the same geometry and sight rules as confirmation. */
export function tacticalTargetableCells(input: TacticalSession, abilityId: string): ConditionResult<readonly Cell[]> {
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const selected = equippedAbility(checked.value, abilityId);
  if (!selected.ok) return selected;
  const targeting = createTargeting({ board: checked.value.snapshot.board, actorId: selected.value.actorId,
    rules: selected.value.ability.tactical!,
    factions: Object.fromEntries(checked.value.snapshot.combat.encounter.combatants.map((actor) => [actor.id, actor.side])),
    sightBlockers: checked.value.snapshot.sightBlockers });
  if (!targeting.ok) return targeting;
  return { ok: true, value: targetableCells(targeting.value) };
}

function preview(session: TacticalSession, abilityId: string, aim?: Cell): ConditionResult<TargetPreview> {
  const selected = equippedAbility(session, abilityId);
  if (!selected.ok) return selected;
  const actorId = selected.value.actorId;
  const ability = selected.value.ability;
  const origin = session.snapshot.board.units.find((unit) => unit.id === actorId)!.cell;
  const rules = ability.tactical!;
  const target = aim ?? (ability.target === 'self' || rules.range === 0 ? origin : undefined);
  if (!target) return tacticalFailure('aim', 'Choose an aim cell before confirming');
  const targeting = createTargeting({ board: session.snapshot.board, actorId, rules,
    factions: Object.fromEntries(session.snapshot.combat.encounter.combatants.map((actor) => [actor.id, actor.side])),
    sightBlockers: session.snapshot.sightBlockers });
  if (!targeting.ok) return targeting;
  const result = previewTarget(targeting.value, target);
  if (!result.ok) return result;
  const eligible = new Set(session.snapshot.combat.encounter.combatants.filter((target) => {
    if (target.status !== 'alive') return false;
    if (ability.target === 'self') return target.id === actorId;
    if (ability.target === 'ally') return target.side === session.snapshot.combat.encounter.combatants.find((entry) => entry.id === actorId)!.side;
    if (ability.target === 'enemy') return target.side !== session.snapshot.combat.encounter.combatants.find((entry) => entry.id === actorId)!.side;
    return true;
  }).map((target) => target.id));
  const targetIds = result.value.targetIds.filter((id) => eligible.has(id));
  if (ability.effects[0]?.type === 'damage' && targetIds.includes(actorId)) {
    return tacticalFailure('aim', 'Self-damaging areas require an explicit simultaneous-resolution policy', 'unsupported-target');
  }
  return { ok: true, value: { ...result.value, targetIds } };
}

export function previewTacticalAbility(input: TacticalSession, abilityId: string, aim?: Cell): ConditionResult<TargetPreview> {
  const checked = createTacticalSession(input);
  return checked.ok ? preview(checked.value, abilityId, aim) : checked;
}

export function confirmTacticalAbility(input: TacticalSession, abilityId: string, aim?: Cell): ConditionResult<{
  readonly state: TacticalSession; readonly executions: readonly ContentAbilityExecution[];
}> {
  const checked = createTacticalSession(input);
  if (!checked.ok) return checked;
  const session = checked.value;
  const selected = preview(session, abilityId, aim);
  if (!selected.ok) return selected;
  if (!selected.value.targetIds.length) return tacticalFailure('aim', 'No eligible living targets');
  const actorId = session.snapshot.combat.turn!.actorId;
  let combat: ConditionCombat = session.snapshot.combat;
  let uses = session.snapshot.uses;
  const executions: ContentAbilityExecution[] = [];
  for (const targetId of selected.value.targetIds) {
    const privateTurn = { ...combat, turn: { actorId, acted: false } };
    // Reuse the original ledger per target; publish its single decrement only after every target succeeds.
    const result = useContentAbility(session.snapshot.content, privateTurn, session.snapshot.uses, { abilityId, targetId });
    if (!result.ok) return result;
    combat = result.value.combat;
    uses = result.value.uses;
    executions.push(result.value);
  }
  const finished = finishTacticalCommand({ ...session, snapshot: { ...session.snapshot, combat, uses } });
  return finished.ok ? { ok: true, value: { state: finished.value, executions: Object.freeze(executions) } } : finished;
}
