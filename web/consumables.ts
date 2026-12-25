import type { PotionDefinition } from '../src/combat/tacticalSession.js';

/** Provisional balance knobs for the shared consumable kit; change here, not inside the battle logic. */
export const POTION_HEALING = 6;
export const VITALITY_HEALING = 12;

export interface ConsumableDefinition {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** `grantReward` parameter key mapped to this consumable by authored story effects. */
  readonly rewardKey?: string;
  readonly potion: PotionDefinition;
}

/**
 * Shared consumables carried by the party. Healing items work in battle and from the party
 * screen between activities; condition cures only have a meaning inside combat.
 */
export const CONSUMABLES: readonly ConsumableDefinition[] = Object.freeze([
  { id: 'potion', label: 'Healing potion',
    description: `Restores ${POTION_HEALING} HP to the user. Cannot revive fallen allies.`,
    potion: Object.freeze({ id: 'potion', healing: POTION_HEALING, target: 'self' as const, range: 0, maxElevationDelta: 0 }) },
  { id: 'vitality-potion', label: 'Vitality potion',
    description: `Restores ${VITALITY_HEALING} HP to the user. Cannot revive fallen allies.`,
    rewardKey: 'potionOfVitality',
    potion: Object.freeze({ id: 'vitality-potion', healing: VITALITY_HEALING, target: 'self' as const, range: 0, maxElevationDelta: 0 }) },
  { id: 'antidote', label: 'Antidote',
    description: 'Cures poison on one ally in reach. Combat only.',
    potion: Object.freeze({ id: 'antidote', healing: 0, cures: Object.freeze(['poisoned' as const]), target: 'ally' as const, range: 1, maxElevationDelta: 1 }) },
  { id: 'stimulant', label: 'Stimulant',
    description: 'Removes stun from one ally in reach. Combat only.',
    potion: Object.freeze({ id: 'stimulant', healing: 0, cures: Object.freeze(['stunned' as const]), target: 'ally' as const, range: 1, maxElevationDelta: 1 }) },
]);

export function consumableById(id: string): ConsumableDefinition | undefined {
  return CONSUMABLES.find((entry) => entry.id === id);
}

export function consumableLabel(id: string): string {
  return consumableById(id)?.label ?? id;
}

export const CONSUMABLE_POTIONS: readonly PotionDefinition[] = Object.freeze(CONSUMABLES.map((entry) => entry.potion));
