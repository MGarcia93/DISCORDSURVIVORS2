import { createCampaign } from '../campaign/campaignState.js';
import type { CampaignOwner } from '../campaign/campaignState.js';
import type { CampaignCheckpoint } from '../campaign/campaignCheckpoint.js';
import type { CampaignDefinition, CampaignReferences } from '../campaign/campaignDefinition.js';
import type { ActorBinding, RunResources } from '../integration/campaignBattle.js';
import type { ProgressionState } from '../progression/progression.js';

/** Reserve identities are independent of positional combat sheet bindings. */
export type ReserveResources = readonly Omit<RunResources[number], 'sheetId' | 'memberId'>[];

export interface CampaignSnapshot {
  readonly saveVersion: 2;
  readonly fixtureId: string;
  readonly campaign: CampaignCheckpoint;
  /** Active party: which persistent sheet occupies which combat slot. */
  readonly party: readonly ActorBinding[];
  readonly resources: RunResources;
  readonly consumedScenes: readonly string[];
  /** Carried consumables; absent in older saves, which start with no stock. */
  readonly inventory?: readonly { readonly potionId: string; readonly quantity: number }[];
  /** Character XP, levels and learned abilities; absent in older saves, which start at level one. */
  readonly progression?: ProgressionState;
  readonly reserves?: ReserveResources;
  /** Gold earned from authored story rewards; absent in older saves, which start at zero. */
  readonly gold?: number;
}
export interface CampaignSaveContext {
  readonly definition: CampaignDefinition;
  readonly references: CampaignReferences;
  readonly initialResources: RunResources;
  readonly initialReserves?: ReserveResources;
  readonly sceneIds: readonly string[];
  readonly choices: Readonly<Record<string, readonly string[]>>;
}
export type CampaignLoadResult = { readonly ok: true; readonly snapshot: CampaignSnapshot; readonly owner: CampaignOwner }
  | { readonly ok: false; readonly code: 'invalid' | 'incompatible'; readonly message: string };
/** The saved party selects its own roster, so the context must resolve per party. */
export type CampaignSaveResolver = (id: string, party?: readonly ActorBinding[]) => CampaignSaveContext | undefined;
const record = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v);
const keys = (v: object, expected: readonly string[]) => JSON.stringify(Object.keys(v).sort()) === JSON.stringify([...expected].sort());

/** Data validation only: no browser, command replay, route evaluation, encounter opening or resource initialization. */
export function decodeCampaignSnapshot(raw: string, resolve: CampaignSaveResolver): CampaignLoadResult {
  const invalid = (message: string, code: 'invalid' | 'incompatible' = 'invalid'): CampaignLoadResult => ({ ok: false, code, message });
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value)) return invalid('Invalid campaign save');
    if (value.saveVersion !== 2) return invalid('Unsupported campaign save version', 'incompatible');
    const optionalInventory = Object.hasOwn(value, 'inventory');
    const optionalProgression = Object.hasOwn(value, 'progression');
    const optionalReserves = Object.hasOwn(value, 'reserves');
    const optionalGold = Object.hasOwn(value, 'gold');
    const saveKeys = ['saveVersion', 'fixtureId', 'campaign', 'party', 'resources', 'consumedScenes',
      ...(optionalInventory ? ['inventory'] : []), ...(optionalProgression ? ['progression'] : []),
      ...(optionalReserves ? ['reserves'] : []), ...(optionalGold ? ['gold'] : [])];
    if (!keys(value, saveKeys) || typeof value.fixtureId !== 'string') return invalid('Invalid campaign save fields');
    if (optionalGold && (typeof value.gold !== 'number' || !Number.isFinite(value.gold) || value.gold < 0)) {
      return invalid('Invalid gold');
    }
    if (optionalProgression) {
      const progression = value.progression;
      if (!record(progression) || !keys(progression, ['characters', 'awardedSteps'])
        || !Array.isArray(progression.characters) || !Array.isArray(progression.awardedSteps)) return invalid('Invalid progression');
      const actors = new Set<string>();
      for (const character of progression.characters) {
        if (!record(character) || !keys(character, ['actorDefinitionId', 'xp', 'level', 'learnedAbilityIds'])
          || typeof character.actorDefinitionId !== 'string' || !character.actorDefinitionId.trim()
          || actors.has(character.actorDefinitionId)
          || !Number.isSafeInteger(character.xp) || character.xp < 0
          || !Number.isSafeInteger(character.level) || character.level < 1 || character.level > 5
          || !Array.isArray(character.learnedAbilityIds)
          || !character.learnedAbilityIds.every((id: unknown) => typeof id === 'string' && id.trim())
          || new Set(character.learnedAbilityIds).size !== character.learnedAbilityIds.length) return invalid('Invalid progression character');
        actors.add(character.actorDefinitionId);
      }
      if (!progression.awardedSteps.every((id: unknown) => typeof id === 'string' && id.trim())
        || new Set(progression.awardedSteps).size !== progression.awardedSteps.length) return invalid('Invalid progression rewards');
    }
    if (optionalInventory && (!Array.isArray(value.inventory)
      || !value.inventory.every((entry: unknown) => record(entry) && keys(entry, ['potionId', 'quantity'])
        && typeof entry.potionId === 'string' && entry.potionId.trim()
        && Number.isSafeInteger(entry.quantity) && entry.quantity >= 0)
      || new Set(value.inventory.map((entry: any) => entry.potionId)).size !== value.inventory.length)) return invalid('Invalid inventory');
    const context = resolve(value.fixtureId, Array.isArray(value.party) ? value.party as readonly ActorBinding[] : undefined);
    if (!context) return invalid('Saved content is unavailable', 'incompatible');
    if (!record(value.campaign) || !record(value.campaign.view)) return invalid('Invalid campaign state');
    if (value.campaign.view.contentRevision !== context.definition.contentRevision) return invalid('Saved content revision is incompatible', 'incompatible');
    const created = createCampaign(context.definition, context.references,
      { instanceId: value.campaign.view.instanceId, checkpoint: value.campaign });
    if (!created.ok) return invalid(created.error.message);
    const view = created.value.view();
    if (!Object.entries(view.choices).every(([id, option]) => option !== undefined && context.choices[id]?.includes(option))) return invalid('Unknown saved choice');
    if (!Array.isArray(value.consumedScenes) || !value.consumedScenes.every((id: unknown) => typeof id === 'string' && context.sceneIds.includes(id))
      || new Set(value.consumedScenes).size !== value.consumedScenes.length) return invalid('Invalid narrative consumption');
    if (!Array.isArray(value.party) || value.party.length === 0) return invalid('Invalid saved party');
    const slots = new Set<string>();
    for (const binding of value.party) {
      if (!record(binding) || !keys(binding, ['actorInstanceId', 'actorDefinitionId', 'sheetId', 'memberId'])) return invalid('Invalid party fields');
      if (typeof binding.actorInstanceId !== 'string' || !binding.actorInstanceId.trim() || slots.has(binding.actorInstanceId)) {
        return invalid('Invalid party slot');
      }
      slots.add(binding.actorInstanceId);
      const rosterSheet = context.initialResources.find((sheet) => sheet.sheetId === binding.sheetId);
      if (!rosterSheet || rosterSheet.memberId !== binding.memberId
        || rosterSheet.actorDefinitionId !== binding.actorDefinitionId) return invalid('Party binding does not match the roster');
    }
    if (!Array.isArray(value.resources) || value.resources.length !== context.initialResources.length
      || new Set(value.resources.map((sheet: any) => sheet?.sheetId)).size !== value.resources.length) return invalid('Invalid persistent roster');
    for (const sheet of value.resources) {
      if (!record(sheet) || !keys(sheet, ['sheetId', 'memberId', 'actorDefinitionId', 'hp', 'maxHp', 'status', 'uses'])) return invalid('Invalid sheet fields');
      const initial = context.initialResources.find((entry) => entry.sheetId === sheet.sheetId);
      if (!initial || sheet.memberId !== initial.memberId || sheet.actorDefinitionId !== initial.actorDefinitionId
        || sheet.maxHp !== initial.maxHp || !Number.isSafeInteger(sheet.hp) || sheet.hp < 0 || sheet.hp > sheet.maxHp
        || sheet.status !== (sheet.hp === 0 ? 'dead' : 'alive') || !Array.isArray(sheet.uses)
        || sheet.uses.length !== initial.uses.length || new Set(sheet.uses.map((use: any) => use?.abilityId)).size !== sheet.uses.length) return invalid('Invalid sheet resources');
      const death = view.deaths.find((entry) => entry.sheetId === sheet.sheetId);
      if ((sheet.status === 'dead') !== !!death || (death && death.memberId !== sheet.memberId)) return invalid('Death record conflicts with resources');
      for (const use of sheet.uses) {
        if (!record(use) || !keys(use, ['abilityId', 'maxUses', 'remaining'])) return invalid('Invalid ability use fields');
        const expected = initial.uses.find((entry) => entry.abilityId === use.abilityId);
        if (!expected || use.maxUses !== expected.maxUses || (expected.maxUses === null ? use.remaining !== null
          : !Number.isSafeInteger(use.remaining) || use.remaining < 0 || use.remaining > expected.maxUses)) return invalid('Invalid ability ledger');
      }
    }
    if (view.deaths.some((death) => !value.resources.some((sheet: any) => sheet.sheetId === death.sheetId))) return invalid('Unknown dead sheet');
    if (optionalReserves) {
      if (!Array.isArray(value.reserves)) return invalid('Invalid reserve resources');
      const seen = new Set(value.party.map((binding: ActorBinding) => binding.actorDefinitionId));
      for (const sheet of value.reserves) {
        if (!record(sheet) || !keys(sheet, ['actorDefinitionId', 'hp', 'maxHp', 'status', 'uses'])
          || seen.has(sheet.actorDefinitionId)) return invalid('Invalid reserve resources');
        seen.add(sheet.actorDefinitionId);
        const initial = context.initialReserves?.find((entry) => entry.actorDefinitionId === sheet.actorDefinitionId);
        if (!initial || sheet.maxHp !== initial.maxHp || !Number.isSafeInteger(sheet.hp) || sheet.hp <= 0
          || sheet.hp > sheet.maxHp || sheet.status !== 'alive' || !Array.isArray(sheet.uses)
          || sheet.uses.length !== initial.uses.length
          || new Set(sheet.uses.map((use: any) => use?.abilityId)).size !== sheet.uses.length) return invalid('Invalid reserve resources');
        for (const use of sheet.uses) {
          const expected = initial.uses.find((entry) => entry.abilityId === use?.abilityId);
          if (!record(use) || !keys(use, ['abilityId', 'maxUses', 'remaining']) || !expected
            || use.maxUses !== expected.maxUses || (expected.maxUses === null ? use.remaining !== null
              : !Number.isSafeInteger(use.remaining) || use.remaining < 0 || use.remaining > expected.maxUses)) return invalid('Invalid reserve resources');
        }
      }
    }
    return { ok: true, snapshot: value as unknown as CampaignSnapshot, owner: created.value };
  } catch { return invalid('Invalid campaign save data'); }
}

export function encodeCampaignSnapshot(snapshot: CampaignSnapshot, resolve: CampaignSaveResolver): string {
  const raw = JSON.stringify(snapshot);
  const result = decodeCampaignSnapshot(raw, resolve);
  if (!result.ok) throw new Error(result.message);
  return raw;
}
