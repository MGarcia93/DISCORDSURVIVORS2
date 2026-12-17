/**
 * Campaign ↔ tactical battle bridge (W9, first layer).
 *
 * Prepares a tactical session from the same persistent roster the legacy battle uses, and carries
 * HP, charges and permanent deaths back. Presentation wiring comes after this contract.
 */
import type { Content } from '../content/types.js';
import type { CampaignDeath } from '../campaign/campaignState.js';
import { createConditionCombat, type ConditionResult } from '../combat/conditionCombat.js';
import { createAbilityUses, contentAbilityLimits } from '../combat/abilityUses.js';
import { createRandomState } from '../combat/random.js';
import { createBoard, type Cell, type TacticalBoard } from '../combat/board.js';
import { createTacticalSession, type TacticalSession, type PotionDefinition, type SearchPoint, type InspectionCheck } from '../combat/tacticalSession.js';
import { createDeadlineState, type DeadlineDefinition } from '../combat/deadline.js';
import { tacticalOutcome } from '../combat/deadline.js';
import type { Combatant } from '../combat/createEncounter.js';
import type { ActorBinding, RunResources } from './campaignBattle.js';
import type { AbilityUse } from '../combat/abilityUses.js';

export interface TacticalDeadlineSetup {
  readonly afterTurns: number;
  /** What happens when the battle runs out of turns. */
  readonly onExpire: 'defeat' | { readonly escape: string } | { readonly event: string };
}
export interface TacticalBattleSetup {
  readonly terrain: Omit<TacticalBoard, 'units'>;
  /** Optional map-level movement step cap, applied on top of each actor's maxStep. */
  readonly maxStep?: number;
  readonly sightBlockers?: readonly Cell[];
  readonly potions?: readonly PotionDefinition[];
  readonly inventory?: readonly { readonly potionId: string; readonly quantity: number }[];
  readonly searches?: readonly SearchPoint[];
  readonly checks?: readonly InspectionCheck[];
  /** Declares this battle's turn limit; `null` disables a content-declared one. */
  readonly deadline?: TacticalDeadlineSetup | null;
  /** Campaign-authored blocker for the effective deadline; absence leaves it active. */
  readonly deadlineBlocked?: boolean;
}
export interface PreparedTacticalBattle {
  readonly session: TacticalSession;
  readonly bindings: readonly ActorBinding[];
}
export interface TacticalCampaignResult {
  readonly method: 'victory' | 'defeat' | 'escaped';
  readonly deaths: readonly CampaignDeath[];
}

const invalid = (message: string): ConditionResult<never> =>
  ({ ok: false, error: { code: 'invalid-roster', path: 'roster', message } });

/**
 * Build a tactical session from persistent sheets. Dead sheets and recorded deaths are excluded,
 * exactly like the legacy preparation; no new sheets are created here.
 */
export function prepareTacticalCampaignBattle(
  content: Content, encounterId: string, seed: number, bindings: readonly ActorBinding[],
  resources: RunResources, deaths: readonly CampaignDeath[], setup: TacticalBattleSetup,
): ConditionResult<PreparedTacticalBattle> {
  if (content.schemaVersion !== 2) return invalid('Tactical campaign battles require content schema version 2');
  const encounter = content.encounters.find((entry) => entry.id === encounterId);
  if (!encounter) return invalid(`Unknown encounter: ${encounterId}`);
  if (!Array.isArray(resources) || new Set(resources.map((sheet) => sheet?.sheetId)).size !== resources.length) {
    return invalid('Expected unique persistent sheets');
  }
  for (const sheet of resources) {
    const actor = content.actors.find((entry) => entry.id === sheet?.actorDefinitionId);
    if (!actor || !sheet.sheetId.trim() || !sheet.memberId.trim() || sheet.maxHp !== actor.maxHp
      || !Number.isSafeInteger(sheet.hp) || sheet.hp < 0 || sheet.hp > sheet.maxHp
      || !['alive', 'dead'].includes(sheet.status) || (sheet.status === 'alive') !== (sheet.hp > 0)) {
      return invalid('Invalid persistent sheet resources');
    }
    for (const use of sheet.uses) {
      const ability = content.abilities.find((entry) => entry.id === use.abilityId);
      if (!ability) return invalid('Persistent ability ledger references an unknown ability');
      // Progression limits a character to its learned abilities, but the sheet keeps authored
      // charges for future levels; only the equipped limits are enforced here.
      if (!actor.abilityIds.includes(use.abilityId)) continue;
      const maximum = ability.uses ?? null;
      if (use.maxUses !== maximum
        || (maximum === null ? use.remaining !== null
          : !Number.isSafeInteger(use.remaining) || use.remaining === null || use.remaining < 0 || use.remaining > maximum)) {
        return invalid('Persistent ability ledger does not match equipped ability limits');
      }
    }
  }
  for (const binding of bindings) {
    const sheet = resources.find((entry) => entry.sheetId === binding.sheetId);
    const death = deaths.find((entry) => entry.sheetId === binding.sheetId);
    if (!sheet || sheet.memberId !== binding.memberId || sheet.actorDefinitionId !== binding.actorDefinitionId
      || (death && death.memberId !== binding.memberId)) return invalid('Persistent sheet binding is missing or inconsistent');
  }
  const eligible = bindings.filter((binding) => resources.find((sheet) => sheet.sheetId === binding.sheetId)!.status === 'alive'
    && !deaths.some((death) => death.sheetId === binding.sheetId));
  if (!eligible.length) return invalid('No eligible supplied ally remains');
  for (const entry of encounter.combatants) {
    if (entry.side !== 'ally' || !entry.cell) continue;
    const binding = eligible.find((candidate) => candidate.actorInstanceId === entry.id);
    if (!binding) continue;
    // The party supplies the ally actor; the encounter only supplies the slot and its cell.
    if (!content.actors.find((actor) => actor.id === binding.actorDefinitionId)?.movement) {
      return invalid(`Tactical actor ${binding.actorDefinitionId} needs explicit movement stats`);
    }
  }
  const combatants: Combatant[] = encounter.combatants
    .filter((entry) => entry.side !== 'ally' || eligible.some((binding) => binding.actorInstanceId === entry.id))
    .map((entry) => {
      const binding = eligible.find((candidate) => candidate.actorInstanceId === entry.id);
      const actorId = binding?.actorDefinitionId ?? entry.actorId;
      const actor = content.actors.find((definition) => definition.id === actorId)!;
      const sheet = binding ? resources.find((candidate) => candidate.sheetId === binding.sheetId) : undefined;
      return { id: entry.id, actorId, side: entry.side, position: entry.position,
        hp: sheet?.hp ?? actor.maxHp, maxHp: actor.maxHp, speed: actor.speed,
        abilityIds: [...actor.abilityIds], status: 'alive' as const };
    });
  const random = createRandomState(seed);
  if (!random.ok) return random;
  const combat = createConditionCombat({ encounterId, combatants }, random.value);
  if (!combat.ok) return combat;
  const equipped = new Set(combatants.flatMap((actor) => actor.abilityIds));
  const ledger = createAbilityUses({ encounterId, combatants },
    contentAbilityLimits(content).filter((limit) => equipped.has(limit.abilityId)));
  if (!ledger.ok) return ledger;
  const uses = ledger.value.map((entry) => {
    const binding = eligible.find((candidate) => candidate.actorInstanceId === entry.actorId);
    const sheet = binding ? resources.find((candidate) => candidate.sheetId === binding.sheetId) : undefined;
    const stored = sheet ? sheet.uses.find((candidate: Omit<AbilityUse, 'actorId'>) => candidate.abilityId === entry.abilityId) : undefined;
    return stored ? { ...entry, maxUses: stored.maxUses, remaining: stored.remaining } : entry;
  });
  const board = createBoard({ ...setup.terrain, units: combatants.map((entry) => {
    const definition = encounter.combatants.find((candidate) => candidate.id === entry.id)!;
    const actor = content.actors.find((candidate) => candidate.id === entry.actorId)!;
    const actorStep = actor.movement?.maxStep ?? 0;
    const maxStep = setup.maxStep === undefined ? actorStep : Math.min(actorStep, setup.maxStep);
    return { id: entry.id, cell: definition.cell ?? { x: 0, y: 0 }, maxStep };
  }) });
  if (!board.ok) return { ok: false, error: { code: 'invalid-roster', path: `board.${board.error.path}`, message: board.error.message } };
  const allowances = Object.fromEntries(combatants.map((entry) => {
    const actor = content.actors.find((candidate) => candidate.id === entry.actorId)!;
    return [entry.id, actor.movement?.allowance ?? 0];
  }));
  const declared = setup.deadline === undefined
    ? (encounter.escape ? { afterTurns: encounter.escape.afterTurns,
        onExpire: { escape: encounter.escape.combatantId } } as const : undefined)
    : setup.deadline ?? undefined;
  let deadline: DeadlineDefinition | undefined;
  if (declared) {
    if (!Number.isSafeInteger(declared.afterTurns) || declared.afterTurns < 1 || declared.afterTurns > 999) {
      return invalid('Expected a deadline between 1 and 999 completed turns');
    }
    const expire = declared.onExpire;
    if (typeof expire === 'object') {
      if ('event' in expire) {
        if (typeof expire.event !== 'string' || !expire.event.trim()) {
          return invalid('Expected a non-empty deadline event id');
        }
        deadline = { afterTurns: declared.afterTurns, effect: { kind: 'event', eventId: expire.event } };
      } else {
        const escapee = expire.escape;
        if (!encounter.combatants.some((actor) => actor.id === escapee && actor.side === 'enemy')) {
          return invalid(`Unknown enemy escape combatant: ${escapee}`);
        }
        deadline = { afterTurns: declared.afterTurns, effect: { kind: 'escape', combatantId: escapee } };
      }
    } else {
      deadline = { afterTurns: declared.afterTurns, effect: { kind: 'defeat' } };
    }
  }
  const session = createTacticalSession({
    schemaVersion: 1,
    snapshot: { schemaVersion: 2, content, combat: combat.value, uses,
      board: board.value, movement: null, sightBlockers: setup.sightBlockers ?? [] },
    allowances,
    potions: setup.potions ?? [],
    inventory: setup.inventory ?? [],
    searches: setup.searches ?? [],
    checks: setup.checks ?? [],
    deadline: createDeadlineState(deadline, setup.deadlineBlocked ?? false),
  });
  if (!session.ok) {
    return { ok: false, error: { code: 'invalid-roster', path: 'session', message: session.error.message } };
  }
  return { ok: true, value: { session: session.value, bindings: eligible } };
}

/** Carry HP, status and charges only after terminal closure, mirroring the legacy bridge. */
export function carryTacticalResources(resources: RunResources, bindings: readonly ActorBinding[], session: TacticalSession): RunResources {
  return resources.map((sheet) => {
    const binding = bindings.find((candidate) => candidate.sheetId === sheet.sheetId);
    if (!binding) return sheet;
    const actor = session.snapshot.combat.encounter.combatants.find((candidate) => candidate.id === binding.actorInstanceId)!;
    if (actor.status === 'downed') throw new Error('Cannot carry an unclosed downed sheet');
    const fought = session.snapshot.uses.filter((use) => use.actorId === actor.id)
      .map(({ actorId: _id, ...use }) => use);
    // Keep authored charges for abilities the character has not learned yet; only fought
    // abilities consume their ledger entry in this encounter.
    const uses = sheet.uses.map((use) => fought.find((entry) => entry.abilityId === use.abilityId) ?? use);
    for (const use of fought) if (!uses.some((entry) => entry.abilityId === use.abilityId)) uses.push(use);
    return { ...sheet, hp: actor.hp, status: actor.status, uses };
  });
}

/** Campaign completion data from a finished tactical session. */
export function tacticalCampaignResult(
  session: TacticalSession, bindings: readonly ActorBinding[], encounterInstanceId: string,
): ConditionResult<TacticalCampaignResult> {
  const outcome = tacticalOutcome(session.deadline, session.snapshot.combat.encounter);
  if (!outcome.ok) return outcome;
  if (outcome.value === 'ongoing') {
    return { ok: false, error: { code: 'combat-ongoing', path: 'session', message: 'Tactical battle is still ongoing' } };
  }
  return { ok: true, value: {
    method: outcome.value,
    deaths: bindings.filter((binding) => session.snapshot.combat.encounter.combatants
      .some((actor) => actor.id === binding.actorInstanceId && actor.status === 'dead'))
      .map((binding) => ({ sheetId: binding.sheetId, memberId: binding.memberId, encounterId: encounterInstanceId })),
  } };
}
