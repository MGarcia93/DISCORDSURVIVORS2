import type { ActiveCondition, ConditionCombat } from '../combat/conditionCombat.js';
import type { AttackResolution } from '../combat/resolveAttack.js';
import type { ContentAbilityExecution } from '../combat/useContentAbility.js';

export type ResolvedAction =
  | { readonly kind: 'attack' | 'multi-attack'; readonly abilityId: string; readonly targetId: string; readonly attacks: readonly AttackResolution[] }
  | { readonly kind: 'heal'; readonly abilityId: string; readonly targetId: string; readonly healed: number }
  | { readonly kind: 'rescue'; readonly targetId: string }
  | { readonly kind: 'pass' | 'idle' };
export type BattleFact =
  | { readonly type: 'turn.started'; readonly actorId: string }
  | { readonly type: 'turn.ended'; readonly actorId: string; readonly skipped: boolean }
  | { readonly type: 'action.resolved'; readonly actorId: string; readonly action: ResolvedAction }
  | { readonly type: 'damage.applied'; readonly actorId: string; readonly amount: number; readonly cause: 'action' | 'turn-start'; readonly sourceActorId?: string; readonly actorDefinitionId?: string }
  | { readonly type: 'healing.applied'; readonly actorId: string; readonly amount: number; readonly sourceActorId: string }
  | { readonly type: 'status.applied' | 'status.removed'; readonly actorId: string; readonly condition: ActiveCondition; readonly cause: 'action' | 'turn-start' | 'turn-end' | 'closure'; readonly sourceActorId?: string }
  | { readonly type: 'actor.defeated'; readonly actorId: string; readonly status: 'downed' | 'dead'; readonly cause: 'action' | 'turn-start' | 'closure'; readonly sourceActorId?: string;
      readonly actorDefinitionId?: string; readonly lastEnemy?: boolean }
  | { readonly type: 'actor.bloodied'; readonly actorId: string; readonly cause: 'action' | 'turn-start' | 'turn-end' | 'closure'; readonly sourceActorId?: string }
  | { readonly type: 'encounter.completed'; readonly outcome: 'victory' | 'defeat' | 'escaped' }
  | { readonly type: 'deadline.fired'; readonly eventId: string };

/** Isolate data, never freeze a caller's legacy snapshot or an executor's result. */
export function isolated<T>(input: T): T {
  const copy = structuredClone(input);
  function freeze(value: unknown): void {
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
  }
  freeze(copy);
  return copy;
}

/** Private collector, not an observer hook. Nothing is published during resolution. */
export class BattleFacts {
  private readonly facts: BattleFact[] = [];
  add(fact: BattleFact): void { this.facts.push(fact); }
  result(): readonly BattleFact[] { return isolated(this.facts); }
  action(actorId: string, action: ContentAbilityExecution): void {
    this.add({ type: 'action.resolved', actorId, action: action.kind === 'heal'
      ? { kind: 'heal', abilityId: action.abilityId, targetId: action.targetId, healed: action.healed }
      : { kind: action.kind, abilityId: action.abilityId, targetId: action.targetId,
        attacks: action.kind === 'attack' ? [action.attack] : action.attacks } });
  }
  /** Immediate boundary deltas; no inferred per-hit condition ordering or rolled-damage HP loss. */
  delta(before: ConditionCombat, after: ConditionCombat, cause: 'action' | 'turn-start' | 'turn-end' | 'closure', sourceActorId?: string): void {
    const source = sourceActorId ? { sourceActorId } : {};
    for (const actor of after.encounter.combatants) {
      const previous = before.encounter.combatants.find((entry) => entry.id === actor.id)!;
      if (actor.hp < previous.hp && (cause === 'action' || cause === 'turn-start')) {
        this.add({ type: 'damage.applied', actorId: actor.id, amount: previous.hp - actor.hp, cause, ...source,
          actorDefinitionId: actor.actorId });
        // Story-owned retreat rules can key off the authored half-health threshold without reading combat state.
        if (previous.hp > actor.maxHp / 2 && actor.hp <= actor.maxHp / 2) {
          this.add({ type: 'actor.bloodied', actorId: actor.id, cause, ...source });
        }
      }
      if (actor.hp > previous.hp && sourceActorId) this.add({ type: 'healing.applied', actorId: actor.id, amount: actor.hp - previous.hp, sourceActorId });
      if (actor.status !== previous.status && actor.status !== 'alive' && cause !== 'turn-end') {
        this.add({ type: 'actor.defeated', actorId: actor.id, status: actor.status, cause, ...source,
          actorDefinitionId: actor.actorId,
          lastEnemy: actor.side === 'enemy'
            && after.encounter.combatants.every((entry) => entry.side !== 'enemy' || entry.status !== 'alive') });
      }
    }
    for (const condition of after.conditions) {
      const previous = before.conditions.find((entry) => entry.actorId === condition.actorId && entry.type === condition.type);
      if (!previous || condition.turns > previous.turns) this.add({ type: 'status.applied', actorId: condition.actorId, condition, cause, ...source });
    }
    for (const condition of before.conditions) {
      if (!after.conditions.some((entry) => entry.actorId === condition.actorId && entry.type === condition.type)) {
        this.add({ type: 'status.removed', actorId: condition.actorId, condition, cause, ...source });
      }
    }
  }
}
