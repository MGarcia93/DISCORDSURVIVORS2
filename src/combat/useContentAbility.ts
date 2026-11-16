import type { AbilityTarget, Content } from '../content/types.js';
import type { AbilityUses } from './abilityUses.js';
import type { Combatant } from './createEncounter.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { AttackResolution } from './resolveAttack.js';
import { useContentAttack } from './useContentAttack.js';
import { useContentHeal } from './useContentHeal.js';
import { useContentMultiAttack } from './useContentMultiAttack.js';

export interface ContentAbilityCommand {
  readonly abilityId: string;
  readonly targetId: string;
}
interface ExecutedAbility extends ContentAbilityCommand {
  readonly combat: ConditionCombat;
  readonly uses: AbilityUses;
}
export type ContentAbilityExecution =
  | (ExecutedAbility & { readonly kind: 'attack'; readonly attack: AttackResolution })
  | (ExecutedAbility & { readonly kind: 'multi-attack'; readonly attacks: readonly AttackResolution[] })
  | (ExecutedAbility & { readonly kind: 'heal'; readonly healed: number });

function reject(path: string, message: string, code: string): ConditionResult<never> {
  return { ok: false, error: { code, path, message } };
}
function missingStats(actor: Combatant, content: Content, field: 'attackBonus' | 'defense'): ConditionResult<never> {
  const index = content.actors.findIndex((entry) => entry.id === actor.actorId);
  return reject(`actors[${index}].${field}`, `Actor ${actor.actorId} has no base ${field} in content`, 'missing-combat-stats');
}
/** Relative targeting: allies include the actor itself, enemies never do. */
function targetAllowed(policy: AbilityTarget, actor: Combatant, target: Combatant): boolean {
  if (policy === 'any') return true;
  if (policy === 'self') return target.id === actor.id;
  if (policy === 'ally') return target.side === actor.side;
  return target.side !== actor.side;
}

/** One data-backed dispatch path for player commands and automatic enemy actions. */
export function useContentAbility(
  content: Content, combat: ConditionCombat, uses: AbilityUses, command: ContentAbilityCommand,
): ConditionResult<ContentAbilityExecution> {
  if (!command || typeof command !== 'object' || Array.isArray(command)) return reject('command', 'Expected ability command', 'invalid-command');
  for (const key of Object.keys(command)) {
    if (key !== 'abilityId' && key !== 'targetId') return reject(key, 'Unknown command field', 'invalid-command');
  }
  const { abilityId, targetId } = command;
  const ability = content.abilities.find((entry) => entry.id === abilityId);
  if (!ability) return reject('abilityId', `Unknown ability: ${abilityId}`, 'unknown-ability');
  const owner = combat.encounter.combatants.find((actor) => actor.id === combat.turn?.actorId);
  const target = combat.encounter.combatants.find((actor) => actor.id === targetId);
  const policy = ability.target ?? 'any';
  if (owner && target && !targetAllowed(policy, owner, target)) {
    return reject('targetId', `Ability ${abilityId} cannot target ${target.id}: its target policy is ${policy}`, 'invalid-target');
  }
  if (ability.effects.length === 1 && ability.effects[0]?.type === 'heal') {
    const result = useContentHeal(content, combat, uses, command);
    return result.ok ? { ok: true, value: { kind: 'heal', combat: result.value.combat, uses: result.value.uses,
      abilityId, targetId, healed: result.value.healed } } : result;
  }
  if (!owner) return reject('actorId', 'Expected an active combatant', 'invalid-target');
  if (!target) return reject('targetId', `Unknown combatant: ${targetId}`, 'unknown-combatant');
  const attackBonus = content.actors.find((entry) => entry.id === owner.actorId)?.attackBonus;
  if (attackBonus === undefined) return missingStats(owner, content, 'attackBonus');
  const defense = content.actors.find((entry) => entry.id === target.actorId)?.defense;
  if (defense === undefined) return missingStats(target, content, 'defense');
  const attackCommand = { abilityId, targetId, attackBonus, defense };
  if (ability.effects.length === 1) {
    const result = useContentAttack(content, combat, uses, attackCommand);
    return result.ok ? { ok: true, value: { kind: 'attack', combat: result.value.combat, uses: result.value.uses,
      abilityId, targetId, attack: result.value.attack } } : result;
  }
  const result = useContentMultiAttack(content, combat, uses, attackCommand);
  return result.ok ? { ok: true, value: { kind: 'multi-attack', combat: result.value.combat, uses: result.value.uses,
    abilityId, targetId, attacks: result.value.attacks } } : result;
}
