import { createEncounter, createConditionCombat, createRandomState, createAbilityUses, contentAbilityLimits } from '../index.js';
import type { Content, CombatSnapshot, ConditionResult, Combatant } from '../index.js';
import type { AbilityUse } from '../combat/abilityUses.js';
import type { CampaignDeath } from '../campaign/campaignState.js';
import type { BattleView, TracedBattle } from '../presentation/battleSession.js';
import { BattleFacts, isolated } from '../presentation/battleFacts.js';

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
export interface PreparedBattle { readonly snapshot: CombatSnapshot; readonly bindings: readonly ActorBinding[] }
const invalid = (message: string): ConditionResult<never> => ({ ok: false, error: { code: 'invalid-roster', path: 'roster', message } });
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const array = (value: unknown): boolean => Array.isArray(value);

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

/** T11 supplies a compatible combat-ready projection later; no XP, learning or loadout policy here. */
export function prepareCampaignBattle(content: Content, encounterId: string, seed: number, bindings: readonly ActorBinding[], resources: RunResources,
  deaths: readonly CampaignDeath[]): ConditionResult<PreparedBattle> {
  const encounter = mappedRoster(content, encounterId, bindings);
  if (!encounter.ok) return encounter;
  if (!array(resources) || new Set(resources.map((sheet) => sheet?.sheetId)).size !== resources.length) return invalid('Expected unique persistent sheets');
  for (const sheet of resources) {
    const actor = content.actors.find((actor) => actor.id === sheet?.actorDefinitionId);
    if (!actor || !text(sheet.sheetId) || !text(sheet.memberId) || sheet.maxHp !== actor.maxHp || !Number.isSafeInteger(sheet.hp)
      || sheet.hp < 0 || sheet.hp > sheet.maxHp || !['alive', 'dead'].includes(sheet.status) || (sheet.status === 'alive') !== (sheet.hp > 0)
      || !array(sheet.uses) || sheet.uses.length !== actor.abilityIds.length || new Set(sheet.uses.map((use) => use?.abilityId)).size !== sheet.uses.length) return invalid('Invalid persistent sheet resources');
    for (const use of sheet.uses) {
      const ability = content.abilities.find((ability) => ability.id === use?.abilityId);
      const maximum = ability?.uses ?? null;
      if (!ability || !actor.abilityIds.includes(use.abilityId) || use.maxUses !== maximum
        || (maximum === null ? use.remaining !== null : !Number.isSafeInteger(use.remaining) || use.remaining === null || use.remaining < 0 || use.remaining > maximum)) {
        return invalid('Persistent ability ledger does not match equipped ability limits');
      }
    }
  }
  for (const binding of bindings) {
    const sheet = resources.find((sheet) => sheet.sheetId === binding.sheetId);
    const death = deaths.find((death) => death.sheetId === binding.sheetId);
    if (!sheet || sheet.memberId !== binding.memberId || sheet.actorDefinitionId !== binding.actorDefinitionId
      || (death && death.memberId !== binding.memberId)) return invalid('Persistent sheet binding is missing or inconsistent');
  }
  const eligible = bindings.filter((binding) => resources.find((sheet) => sheet.sheetId === binding.sheetId)!.status === 'alive'
    && !deaths.some((death) => death.sheetId === binding.sheetId));
  if (!eligible.length) return invalid('No eligible supplied ally remains');
  const projected = { ...encounter.value, combatants: encounter.value.combatants.filter((actor) => actor.side !== 'ally'
    || eligible.some((binding) => binding.actorInstanceId === actor.id)).map((actor) => {
    const binding = eligible.find((binding) => binding.actorInstanceId === actor.id);
    return binding ? { ...actor, hp: resources.find((sheet) => sheet.sheetId === binding.sheetId)!.hp } : actor;
  }) };
  const random = createRandomState(seed);
  if (!random.ok) return random;
  const combat = createConditionCombat(projected, random.value);
  if (!combat.ok) return combat;
  const uses = ledger(content, projected);
  if (!uses.ok) return uses;
  const carried = uses.value.map((use) => {
    const binding = eligible.find((binding) => binding.actorInstanceId === use.actorId);
    const stored = binding && resources.find((sheet) => sheet.sheetId === binding.sheetId)!.uses.find((entry) => entry.abilityId === use.abilityId)!;
    return stored ? { ...stored, actorId: use.actorId } : use;
  });
  return { ok: true, value: isolated({ snapshot: { schemaVersion: 1, content, combat: combat.value, uses: carried }, bindings: eligible }) };
}

/** Closure-only DS2 cleanup. Standalone snapshots and sessions keep their existing conditions. */
export function closeCampaignBattle(traced: TracedBattle): TracedBattle {
  if (traced.view.phase !== 'finished') return traced;
  const before = traced.view.snapshot.combat;
  const combat = { ...before, conditions: [] };
  const cleanup = new BattleFacts(); cleanup.delta(before, combat, 'closure');
  const facts = [...traced.facts];
  const terminal = facts.pop();
  if (terminal?.type !== 'encounter.completed') throw new Error('Missing actual terminal combat evidence');
  return { view: { ...traced.view, snapshot: { ...traced.view.snapshot, combat } }, facts: isolated([...facts, ...cleanup.result(), terminal]) };
}

export function carryBattleResources(resources: RunResources, bindings: readonly ActorBinding[], view: BattleView): RunResources {
  return isolated(resources.map((sheet) => {
    const binding = bindings.find((binding) => binding.sheetId === sheet.sheetId);
    if (!binding) return sheet;
    const actor = view.snapshot.combat.encounter.combatants.find((actor) => actor.id === binding.actorInstanceId)!;
    // An active downed actor is not a dead persistent sheet. Capture only accepted closure.
    if (actor.status === 'downed') throw new Error('Cannot carry an unclosed downed sheet');
    return { ...sheet, hp: actor.hp, status: actor.status, uses: view.snapshot.uses.filter((use) => use.actorId === actor.id).map(({ actorId: _id, ...use }) => use) };
  }));
}
