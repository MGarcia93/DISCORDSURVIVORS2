import { createEncounter, createAbilityUses, contentAbilityLimits } from '../index.js';
import type { Content, CombatSnapshot, ConditionResult, Combatant } from '../index.js';
import type { AbilityUse } from '../combat/abilityUses.js';
import { isolated } from '../presentation/battleFacts.js';

export interface ActorBinding {
  readonly actorInstanceId: string; readonly actorDefinitionId: string;
  readonly sheetId: string; readonly memberId: string;
}
export interface SheetResources {
  readonly sheetId: string; readonly memberId: string; readonly actorDefinitionId: string;
  readonly hp: number; readonly maxHp: number; readonly status: 'alive' | 'dead';
  readonly uses: readonly Omit<AbilityUse, 'actorId'>[];
}
export type RunResources = readonly SheetResources[];
const invalid = (message: string): ConditionResult<never> => ({ ok: false, error: { code: 'invalid-roster', path: 'roster', message } });
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

function validateBindings(allies: readonly { readonly id: string; readonly actorId: string }[], bindings: readonly ActorBinding[]): ConditionResult<never> | null {
  if (!Array.isArray(bindings) || bindings.length !== allies.length) return invalid('Expected one explicit binding per supplied ally');
  for (const key of ['actorInstanceId', 'sheetId', 'memberId'] as const) {
    if (new Set(bindings.map((entry) => entry?.[key])).size !== bindings.length) return invalid('Duplicate roster identity');
  }
  for (const binding of bindings) {
    if (!binding || !Object.values(binding).every(text) || Object.keys(binding).length !== 4
      || !text(binding.sheetId) || !text(binding.memberId) || !allies.some((actor) => actor.id === binding.actorInstanceId && actor.actorId === binding.actorDefinitionId)) {
      return invalid('Unresolved actor instance, definition, sheet or member binding');
    }
  }
  return null;
}

function mappedRoster(content: Content, encounterId: string, bindings: readonly ActorBinding[]) {
  const encounter = createEncounter(content, encounterId);
  if (!encounter.ok) return encounter;
  const allies = encounter.value.combatants.filter((actor) => actor.side === 'ally');
  const rejected = validateBindings(allies, bindings);
  if (rejected) return rejected;
  return encounter;
}

/**
 * Starting roster for schema v2 content. The legacy slot constructor still rejects tactical
 * content; this only initializes persistent sheets, which the tactical bridge consumes.
 */
function tacticalRoster(content: Content, encounterId: string, bindings: readonly ActorBinding[]) {
  const encounter = content.encounters.find((entry) => entry.id === encounterId);
  if (!encounter) return invalid(`Unknown encounter: ${encounterId}`);
  const allies = encounter.combatants.filter((actor) => actor.side === 'ally');
  const rejected = validateBindings(allies, bindings);
  if (rejected) return rejected;
  const combatants: Combatant[] = [];
  for (const entry of encounter.combatants) {
    const actor = content.actors.find((definition) => definition.id === entry.actorId);
    if (!actor) return invalid(`Unknown actor: ${entry.actorId}`);
    combatants.push({ id: entry.id, actorId: entry.actorId, side: entry.side, position: entry.position,
      hp: actor.maxHp, maxHp: actor.maxHp, speed: actor.speed, abilityIds: [...actor.abilityIds], status: 'alive' as const });
  }
  return { ok: true as const, value: { encounterId, combatants } };
}

function ledger(content: Content, encounter: CombatSnapshot['combat']['encounter']) {
  const equipped = new Set(encounter.combatants.flatMap((actor) => actor.abilityIds));
  return createAbilityUses(encounter, contentAbilityLimits(content).filter((limit) => equipped.has(limit.abilityId)));
}

/** Explicit NEW RUN initialization. Encounter preparation never calls this for missing sheets. */
export function initializeRunResources(content: Content, encounterId: string, bindings: readonly ActorBinding[]): ConditionResult<RunResources> {
  const encounter = content.schemaVersion === 2
    ? tacticalRoster(content, encounterId, bindings)
    : mappedRoster(content, encounterId, bindings);
  if (!encounter.ok) return encounter;
  const uses = ledger(content, encounter.value);
  if (!uses.ok) return uses;
  return { ok: true, value: isolated(bindings.map((binding) => {
    const actor = encounter.value.combatants.find((actor) => actor.id === binding.actorInstanceId)!;
    return { sheetId: binding.sheetId, memberId: binding.memberId, actorDefinitionId: binding.actorDefinitionId,
      hp: actor.hp, maxHp: actor.maxHp, status: 'alive' as const,
      uses: uses.value.filter((use) => use.actorId === actor.id).map(({ actorId: _id, ...use }) => use) };
  })) };
}
