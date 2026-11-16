export type ConditionDefinition =
  | { readonly type: 'stunned' | 'prone'; readonly turns: number }
  | { readonly type: 'poisoned'; readonly turns: number; readonly damage: number };

export type Effect =
  | { readonly type: 'damage'; readonly amount: number }
  | { readonly type: 'heal'; readonly amount: number };

/** Whom an ability may target, relative to the acting combatant. */
export type AbilityTarget = 'enemy' | 'ally' | 'self' | 'any';

export interface AbilityDefinition {
  readonly id: string;
  readonly name: string;
  readonly effects: readonly Effect[];
  readonly onHit?: readonly ConditionDefinition[];
  /** Optional for backward compatibility; omitted means 'any', the pre-policy behaviour. */
  readonly target?: AbilityTarget;
  /** Per-combat charges. Omitted means a cantrip: usable every turn, like a basic attack. */
  readonly uses?: number;
}

export type EnemyActionCondition =
  | { readonly type: 'always' }
  | { readonly type: 'hp'; readonly min: number; readonly max: number }
  | { readonly type: 'state'; readonly state: ConditionDefinition['type'] };

export type EnemyTargetPolicy =
  | { readonly type: 'self' }
  | { readonly type: 'random-opponent' }
  | { readonly type: 'wounded-companion' };

export interface EnemyActionRule {
  readonly abilityId: string;
  readonly rating: number;
  readonly condition: EnemyActionCondition;
  readonly target?: EnemyTargetPolicy;
}

export interface ActorDefinition {
  readonly id: string;
  readonly name: string;
  readonly maxHp: number;
  readonly speed: number;
  readonly abilityIds: readonly string[];
  readonly ai?: readonly EnemyActionRule[];
  /** Base attack bonus; conditions such as prone are applied at the action boundary, never here. */
  readonly attackBonus?: number;
  /** Base defense used when this actor is the target of an attack. */
  readonly defense?: number;
}

export interface CombatantDefinition {
  readonly id: string;
  readonly actorId: string;
  readonly side: 'ally' | 'enemy';
  readonly position: number;
}

export interface EncounterDefinition {
  readonly id: string;
  readonly combatants: readonly CombatantDefinition[];
}

export interface Content {
  readonly schemaVersion: 1;
  readonly abilities: readonly AbilityDefinition[];
  readonly actors: readonly ActorDefinition[];
  readonly encounters: readonly EncounterDefinition[];
}

export interface ContentError {
  readonly code: 'invalid-json' | 'invalid-content' | 'unknown-encounter';
  readonly path: string;
  readonly message: string;
}

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: ContentError };
