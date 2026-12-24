import type { EncounterState } from './createEncounter.js';
import type { RandomState } from './random.js';
import type { TimelineState } from './timeline.js';
import type { AttackInput, AttackResolution } from './resolveAttack.js';
import { applyDamage } from './applyDamage.js';
import { attackTarget } from './attackTarget.js';
import { rollD20 } from './random.js';
import { createTimeline, advanceTimeline, changeSpeed } from './timeline.js';

export type { ConditionDefinition as ConditionInput } from '../content/types.js';
import type { ConditionDefinition as ConditionInput } from '../content/types.js';
export type ActiveCondition = ConditionInput & { readonly actorId: string; readonly fresh: boolean };
export interface ConditionCombat {
  readonly encounter: EncounterState;
  readonly random: RandomState;
  readonly timeline: TimelineState;
  readonly conditions: readonly ActiveCondition[];
  readonly turn: { readonly actorId: string; readonly acted: boolean } | null;
  readonly rescuedBy: readonly string[];
}
export type ConditionResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: string; readonly path: string; readonly message: string } };

function reject(path: string, message: string, code = 'invalid-condition'): ConditionResult<never> {
  return { ok: false, error: { code, path, message } };
}

function has(state: ConditionCombat, actorId: string, type: ConditionInput['type']): boolean {
  return state.conditions.some((entry) => entry.actorId === actorId && entry.type === type);
}

/**
 * Derive effective speeds from base stats, never from already penalized timeline speeds.
 * The encounter is authoritative: revived actors re-enter at zero readiness in encounter order.
 */
function finish(state: ConditionCombat): ConditionResult<ConditionCombat> {
  const living = state.encounter.combatants.filter((actor) => actor.status === 'alive');
  let timeline: TimelineState = {
    ...state.timeline,
    actors: living.map((actor) => {
      const existing = state.timeline.actors.find((entry) => entry.id === actor.id);
      return existing ?? { id: actor.id, speed: actor.speed, readiness: 0 };
    }),
  };
  for (const actor of living) {
    const speed = actor.speed * (has(state, actor.id, 'prone') ? 0.5 : 1);
    const changed = changeSpeed(timeline, actor.id, speed);
    if (!changed.ok) return changed;
    timeline = changed.value;
  }
  // Return independent nested data, including ability arrays; callers own their snapshots.
  return { ok: true, value: structuredClone({ ...state, timeline }) };
}

/** Start from a typed encounter, not arbitrary saved JSON. Snapshot loading belongs to T5. */
export function createConditionCombat(encounter: EncounterState, random: RandomState): ConditionResult<ConditionCombat> {
  const checked = rollD20(random);
  if (!checked.ok) return checked;
  const timeline = createTimeline(encounter.combatants.filter((actor) => actor.status === 'alive'));
  if (!timeline.ok) return timeline;
  return finish({ encounter, random, timeline: timeline.value, conditions: [], turn: null, rescuedBy: [] });
}

/** Apply effects separately from ability execution; reapplication adds duration only. */
export function inflictCondition(state: ConditionCombat, actorId: string, input: ConditionInput): ConditionResult<ConditionCombat> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return reject('condition', 'Expected a condition');
  if (!['stunned', 'prone', 'poisoned'].includes(input.type)) return reject('type', 'Unknown condition');
  for (const key of Object.keys(input)) {
    if (key !== 'type' && key !== 'turns' && !(input.type === 'poisoned' && key === 'damage')) {
      return reject(key, 'Unknown condition field');
    }
  }
  if (!Number.isSafeInteger(input.turns) || input.turns <= 0) return reject('turns', 'Expected positive safe integer duration');
  if (input.type === 'poisoned' && (!Number.isSafeInteger(input.damage) || input.damage <= 0)) {
    return reject('damage', 'Expected positive safe integer poison damage');
  }
  const target = state.encounter.combatants.find((actor) => actor.id === actorId);
  if (!target || target.status !== 'alive') return reject('actorId', 'Expected a living combatant');
  const previous = state.conditions.find((entry) => entry.actorId === actorId && entry.type === input.type);
  if (previous?.type === 'poisoned' && input.type === 'poisoned' && previous.damage !== input.damage) {
    return reject('damage', 'Merging different poison strengths is not supported');
  }
  const turns = (previous?.turns ?? 0) + input.turns;
  if (!Number.isSafeInteger(turns)) return reject('turns', 'Extended duration exceeds safe integer range');
  const condition: ActiveCondition = {
    ...input, actorId, turns, fresh: previous?.fresh ?? state.turn?.actorId === actorId,
  };
  const conditions = previous
    ? state.conditions.map((entry) => entry === previous ? condition : entry)
    : [...state.conditions, condition];
  return finish({ ...state, conditions });
}

/** A start ticks poison exactly once. Stun does not bypass start-of-turn damage. */
export function beginCombatTurn(state: ConditionCombat): ConditionResult<ConditionCombat> {
  if (state.turn) return reject('turn', 'Finish the active turn before starting another', 'invalid-turn');
  const synced = finish(state);
  if (!synced.ok) return synced;
  const stepped = advanceTimeline(synced.value.timeline);
  if (!stepped.ok) return stepped;
  const actorId = stepped.value.turn.actorId;
  let encounter = state.encounter;
  const poison = state.conditions.find((entry) => entry.actorId === actorId && entry.type === 'poisoned');
  if (poison?.type === 'poisoned') {
    const damaged = applyDamage(encounter, actorId, poison.damage);
    if (!damaged.ok) return damaged;
    encounter = damaged.value;
  }
  return finish({ ...state, encounter, timeline: stepped.value.state, turn: { actorId, acted: false } });
}

/** One owner turn, including blocked turns; fresh effects survive their application turn. */
export function endCombatTurn(state: ConditionCombat): ConditionResult<ConditionCombat> {
  if (!state.turn) return reject('turn', 'No active turn', 'invalid-turn');
  const conditions = state.conditions.map((entry) => entry.actorId === state.turn?.actorId
    ? { ...entry, turns: entry.turns - (entry.fresh ? 0 : 1), fresh: false }
    : entry).filter((entry) => entry.turns > 0);
  return finish({ ...state, conditions, turn: null });
}

/** Rescue spends the rescuer turn and returns the ally with 25% max HP, waiting a full cycle. */
export function rescueAlly(state: ConditionCombat, targetId: string): ConditionResult<ConditionCombat> {
  if (!state.turn || state.turn.acted) return reject('turn', 'Expected an unused active turn', 'invalid-turn');
  const actorId = state.turn.actorId;
  if (state.rescuedBy.includes(actorId)) {
    return reject('targetId', 'This combatant already rescued someone in this combat', 'rescue-exhausted');
  }
  if (has(state, actorId, 'stunned')) return reject('attackerId', 'Stunned actors cannot act', 'incapacitated');
  const target = state.encounter.combatants.find((entry) => entry?.id === targetId);
  if (!target) return reject('targetId', `Unknown combatant: ${String(targetId)}`, 'unknown-combatant');
  if (target.side !== 'ally' || target.status !== 'downed') {
    return reject('targetId', `Cannot rescue ${target.id}: status is ${target.status}`, 'invalid-target');
  }
  const hp = Math.max(1, Math.floor(target.maxHp / 4));
  const encounter: EncounterState = {
    ...state.encounter,
    combatants: state.encounter.combatants.map((entry) => entry.id === target.id
      ? { ...entry, hp, status: 'alive' as const }
      : { ...entry }),
  };
  return finish({
    ...state,
    encounter,
    turn: { actorId, acted: true },
    rescuedBy: [...state.rescuedBy, actorId],
  });
}

/** Fixed healing is an action, never a rescue; it neither rolls dice nor changes condition durations. */
export function combatHeal(state: ConditionCombat, targetId: string, amount: number): ConditionResult<{ state: ConditionCombat; healed: number }> {
  if (!state.turn || state.turn.acted) return reject('turn', 'Expected an unused active turn', 'invalid-turn');
  const actorId = state.turn.actorId;
  const healer = state.encounter.combatants.find((actor) => actor.id === actorId);
  if (!healer || healer.status !== 'alive') return reject('actorId', 'Expected a living healer', 'invalid-target');
  if (has(state, actorId, 'stunned')) return reject('actorId', 'Stunned actors cannot act', 'incapacitated');
  if (!Number.isSafeInteger(amount) || amount <= 0) return reject('amount', 'Expected positive safe integer healing', 'invalid-healing');
  const target = state.encounter.combatants.find((actor) => actor.id === targetId);
  if (!target) return reject('targetId', `Unknown combatant: ${String(targetId)}`, 'unknown-combatant');
  if (target.status !== 'alive') return reject('targetId', 'Healing cannot revive downed or dead combatants', 'invalid-target');
  const healed = Math.min(amount, target.maxHp - target.hp);
  const encounter: EncounterState = {
    ...state.encounter,
    combatants: state.encounter.combatants.map((actor) => actor.id === targetId ? { ...actor, hp: actor.hp + healed } : actor),
  };
  const result = finish({ ...state, encounter, turn: { actorId, acted: true } });
  if (!result.ok) return result;
  return { ok: true, value: { state: result.value, healed } };
}

export interface ItemEffect {
  readonly healing: number;
  readonly cures: readonly ConditionInput['type'][];
}

/** A shared consumable spends the active turn once to heal and/or remove matching conditions. */
export function combatConsumeItem(
  state: ConditionCombat, targetId: string, effect: ItemEffect,
): ConditionResult<{ state: ConditionCombat; healed: number; cured: readonly ConditionInput['type'][] }> {
  if (!state.turn || state.turn.acted) return reject('turn', 'Expected an unused active turn', 'invalid-turn');
  const actorId = state.turn.actorId;
  const user = state.encounter.combatants.find((actor) => actor.id === actorId);
  if (!user || user.status !== 'alive') return reject('actorId', 'Expected a living user', 'invalid-target');
  if (has(state, actorId, 'stunned')) return reject('actorId', 'Stunned actors cannot act', 'incapacitated');
  if (!effect || typeof effect !== 'object' || Array.isArray(effect)) return reject('effect', 'Expected an item effect');
  if (!Number.isSafeInteger(effect.healing) || effect.healing < 0) {
    return reject('healing', 'Expected non-negative safe integer healing', 'invalid-healing');
  }
  if (!Array.isArray(effect.cures) || !effect.cures.every((type) => ['stunned', 'prone', 'poisoned'].includes(type))
    || new Set(effect.cures).size !== effect.cures.length) {
    return reject('cures', 'Expected unique known condition types', 'invalid-condition');
  }
  const target = state.encounter.combatants.find((actor) => actor.id === targetId);
  if (!target) return reject('targetId', `Unknown combatant: ${String(targetId)}`, 'unknown-combatant');
  if (target.status !== 'alive') return reject('targetId', 'Items cannot affect downed or dead combatants', 'invalid-target');
  const cured = state.conditions
    .filter((entry) => entry.actorId === targetId && effect.cures.includes(entry.type))
    .map((entry) => entry.type);
  if (effect.healing === 0 && cured.length === 0) {
    return reject('targetId', 'Target has no condition this item can cure', 'invalid-target');
  }
  const healed = Math.min(effect.healing, target.maxHp - target.hp);
  const encounter: EncounterState = healed === 0 ? state.encounter : {
    ...state.encounter,
    combatants: state.encounter.combatants.map((actor) => actor.id === targetId ? { ...actor, hp: actor.hp + healed } : actor),
  };
  const conditions = state.conditions
    .filter((entry) => !(entry.actorId === targetId && effect.cures.includes(entry.type)));
  const result = finish({ ...state, encounter, conditions, turn: { actorId, acted: true } });
  if (!result.ok) return result;
  return { ok: true, value: { state: result.value, healed, cured } };
}

/** Base attack/defense are explicit; condition modifiers are applied once at the action boundary. */
export function combatAttack(state: ConditionCombat, targetId: string, input: AttackInput): ConditionResult<{ state: ConditionCombat; attack: AttackResolution }> {
  if (!state.turn || state.turn.acted) return reject('turn', 'Expected an unused active turn', 'invalid-turn');
  if (!input || typeof input !== 'object' || Array.isArray(input)) return reject('input', 'Expected attack parameters');
  for (const key of Object.keys(input)) {
    if (key !== 'attackBonus' && key !== 'defense' && key !== 'baseDamage') return reject(key, 'Unknown attack field');
  }
  if (!Number.isSafeInteger(input.attackBonus) || !Number.isSafeInteger(input.defense)) {
    return reject('input', 'Expected safe integer base attack and defense');
  }
  const actorId = state.turn.actorId;
  if (has(state, actorId, 'stunned')) return reject('attackerId', 'Stunned actors cannot act', 'incapacitated');
  // Preserve validation and unknown-field rejection from the existing action API.
  const resolved = attackTarget(state.encounter, {
    ...input,
    attackerId: actorId,
    targetId,
    attackBonus: input.attackBonus - (has(state, actorId, 'prone') ? 2 : 0),
    defense: input.defense - (has(state, targetId, 'prone') ? 2 : 0),
  }, state.random);
  if (!resolved.ok) return resolved;
  const next = finish({
    ...state, encounter: resolved.value.encounter, random: resolved.value.attack.random,
    turn: { actorId, acted: true },
  });
  if (!next.ok) return next;
  return { ok: true, value: { state: next.value, attack: resolved.value.attack } };
}
