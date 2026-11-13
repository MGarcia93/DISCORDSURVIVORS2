import type { Content } from '../content/types.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { AbilityAttack, AbilityUses } from './abilityUses.js';
import { useAttackAbility } from './abilityUses.js';
import { applyOnHit } from './applyOnHit.js';

export interface ContentAttackCommand {
  readonly abilityId: string;
  readonly targetId: string;
  readonly attackBonus: number;
  readonly defense: number;
}

export function useContentAttack(
  content: Content, combat: ConditionCombat, uses: AbilityUses, command: ContentAttackCommand,
): ConditionResult<AbilityAttack> {
  if (!command || typeof command !== 'object' || Array.isArray(command)) {
    return { ok: false, error: { code: 'invalid-command', path: 'command', message: 'Expected attack command' } };
  }
  for (const key of Object.keys(command)) {
    if (!['abilityId', 'targetId', 'attackBonus', 'defense'].includes(key)) {
      return { ok: false, error: { code: 'invalid-command', path: key, message: 'Unknown command field' } };
    }
  }
  const ability = content.abilities.find((entry) => entry.id === command.abilityId);
  if (!ability) {
    return { ok: false, error: { code: 'unknown-ability', path: 'abilityId', message: `Unknown ability: ${String(command.abilityId)}` } };
  }
  const effect = ability.effects[0];
  // Never pretend a partial execution of a multi-effect definition succeeded.
  if (ability.effects.length !== 1 || !effect || effect.type !== 'damage') {
    return { ok: false, error: {
      code: 'unsupported-effects', path: 'effects', message: 'Expected exactly one damage effect; healing and multi-effect execution are not supported here',
    } };
  }
  const result = useAttackAbility(combat, uses, ability.id, command.targetId, {
    attackBonus: command.attackBonus,
    defense: command.defense,
    baseDamage: effect.amount,
  });
  if (!result.ok) return result;
  const applied = applyOnHit(result.value.combat, command.targetId, ability.onHit ?? [], result.value.attack.hit);
  if (!applied.ok) return applied;
  return { ok: true, value: { ...result.value, combat: applied.value } };
}
