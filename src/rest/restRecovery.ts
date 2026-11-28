import type { ConditionResult } from '../index.js';
import type { CampaignDeath } from '../campaign/campaignState.js';
import type { RunResources, SheetResources } from '../integration/campaignBattle.js';
import { isolated } from '../presentation/battleFacts.js';

/** Prepare only. The coordinator publishes this projection with the rest resolution. */
export function prepareRestRecovery(resources: RunResources, deaths: readonly CampaignDeath[]): ConditionResult<RunResources> {
  const invalid = (): ConditionResult<never> => ({ ok: false,
    error: { code: 'invalid-rest-resources', path: 'resources', message: 'Invalid persistent rest resources' } });
  if (!Array.isArray(resources) || !Array.isArray(deaths)
    || new Set(resources.map((sheet) => sheet?.sheetId)).size !== resources.length) return invalid();
  for (const sheet of resources) {
    if (!sheet || !sheet.sheetId || !sheet.memberId || !Number.isSafeInteger(sheet.maxHp) || sheet.maxHp <= 0
      || !Number.isSafeInteger(sheet.hp) || sheet.hp < 0 || sheet.hp > sheet.maxHp
      || !['alive', 'dead'].includes(sheet.status) || (sheet.status === 'alive') !== (sheet.hp > 0)
      || !Array.isArray(sheet.uses) || new Set(sheet.uses.map((use: SheetResources['uses'][number]) => use?.abilityId)).size !== sheet.uses.length) return invalid();
    for (const use of sheet.uses) {
      if (!use || !use.abilityId || (use.maxUses === null ? use.remaining !== null
        : !Number.isSafeInteger(use.maxUses) || use.maxUses <= 0 || !Number.isSafeInteger(use.remaining)
          || use.remaining === null || use.remaining < 0 || use.remaining > use.maxUses)) return invalid();
    }
  }
  for (const death of deaths) {
    const sheet = resources.find((entry) => entry.sheetId === death?.sheetId);
    if (!sheet || sheet.memberId !== death.memberId || sheet.status !== 'dead') return invalid();
  }
  return { ok: true, value: isolated(resources.map((sheet) => sheet.status === 'dead' ? sheet : {
    ...sheet, hp: sheet.maxHp, uses: sheet.uses.map((use: SheetResources['uses'][number]) => ({ ...use, remaining: use.maxUses })),
  })) };
}
