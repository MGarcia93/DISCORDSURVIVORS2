import type { Content } from '../content/types.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { AbilityUses } from './abilityUses.js';
import { prepareAbilityUse } from './abilityUses.js';
import { combatHeal } from './conditionCombat.js';

export interface ContentHealCommand {
  readonly abilityId: string;
  readonly targetId: string;
}
export interface AbilityHeal {
  readonly combat: ConditionCombat;
  readonly uses: AbilityUses;
  readonly healed: number;
}
export function useContentHeal(
  content: Content, combat: ConditionCombat, uses: AbilityUses, command: ContentHealCommand,
): ConditionResult<AbilityHeal> {
  if (!command || typeof command !== 'object' || Array.isArray(command)) {
    return { ok: false, error: { code: 'invalid-command', path: 'command', message: 'Expected healing command' } };
  }
  for (const key of Object.keys(command)) {
    if (key !== 'abilityId' && key !== 'targetId') {
      return { ok: false, error: { code: 'invalid-command', path: key, message: 'Unknown command field' } };
    }
  }
  const ability = content.abilities.find((entry) => entry.id === command.abilityId);
  if (!ability) {
    return { ok: false, error: { code: 'unknown-ability', path: 'abilityId', message: `Unknown ability: ${String(command.abilityId)}` } };
  }
  const effect = ability.effects[0];
  if (ability.effects.length !== 1 || !effect || effect.type !== 'heal') {
    return { ok: false, error: { code: 'unsupported-effects', path: 'effects', message: 'Expected exactly one heal effect' } };
  }
  const prepared = prepareAbilityUse(combat, uses, ability.id);
  if (!prepared.ok) return prepared;
  const result = combatHeal(combat, command.targetId, effect.amount);
  if (!result.ok) return result;
  return { ok: true, value: { combat: result.value.state, uses: prepared.value, healed: result.value.healed } };
}
