export type ConditionDefinition =
  | { readonly type: 'stunned' | 'prone'; readonly turns: number }
  | { readonly type: 'poisoned'; readonly turns: number; readonly damage: number };

export type Effect =
  | { readonly type: 'damage'; readonly amount: number }
  | { readonly type: 'heal'; readonly amount: number };

/** Whom an ability may target, relative to the acting combatant. */
export type AbilityTarget = 'enemy' | 'ally' | 'self' | 'any';

export interface TacticalCell { readonly x: number; readonly y: number }

/** Optional v2 metadata; absence does not invent an attack kit or movement allowance. */
export interface TacticalAbilityDefinition {
  readonly range: number;
  readonly maxElevationDelta: number;
  readonly area: readonly TacticalCell[];
  readonly targetFactions: readonly ('ally' | 'enemy')[];
}

/** Datasheet reference: a folder with sheet.png + map.json; states may be a subset. */
export interface SpriteReference {
  readonly sheet: string;
  readonly states?: readonly string[];
}

/** Catalog references resolved by the audio layer; absent slots stay silent. */
export interface AbilityAudio {
  readonly cast?: string;
  readonly hit?: string;
  readonly miss?: string;
}

export interface AbilityDefinition {
  readonly id: string;
  readonly name: string;
  /** Optional flavour text for the HUD; mechanics stay in effects and tactical. */
  readonly description?: string;
  readonly effects: readonly Effect[];
  readonly onHit?: readonly ConditionDefinition[];
  /** Optional for backward compatibility; omitted means 'any', the pre-policy behaviour. */
  readonly target?: AbilityTarget;
  /** Per-combat charges. Omitted means a cantrip: usable every turn, like a basic attack. */
  readonly uses?: number;
  readonly tactical?: TacticalAbilityDefinition;
  readonly sprite?: SpriteReference;
  readonly audio?: AbilityAudio;
  /** Overrides which distance clip a ranged strike plays; cast falls back to ranged when absent. */
  readonly strikeAnimation?: 'ranged' | 'cast';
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
  readonly movement?: { readonly allowance: number; readonly maxStep: number };
  readonly sprite?: SpriteReference;
}

export interface CombatantDefinition {
  readonly id: string;
  readonly actorId: string;
  readonly side: 'ally' | 'enemy';
  readonly position: number;
  /** V2 spawn metadata. Legacy slots remain until the runtime/snapshot migration. */
  readonly cell?: TacticalCell;
  readonly elevation?: number;
}

/** V2 objective: a named enemy leaves the battle after a number of completed turns. */
export interface EscapeDefinition {
  readonly combatantId: string;
  readonly afterTurns: number;
}

export interface EncounterDefinition {
  readonly id: string;
  readonly combatants: readonly CombatantDefinition[];
  readonly escape?: EscapeDefinition;
}

export interface Content {
  readonly schemaVersion: 1 | 2;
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
