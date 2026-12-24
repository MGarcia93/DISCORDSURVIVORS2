/** Balance knobs for the shared consumable kit and stage-one loot; change here, not inside the battle composition. */
export { POTION_HEALING } from '../consumables.js';

export const STARTING_POTIONS = 2;
export const CHEST_DIFFICULTY = 12;

/** Provisional starting kit: healing potions; the condition and vitality items are found in map chests. */
export const STARTING_INVENTORY: readonly { readonly potionId: string; readonly quantity: number }[] = Object.freeze([
  { potionId: 'potion', quantity: STARTING_POTIONS },
]);

export interface StoryChest {
  readonly cell: { readonly x: number; readonly y: number };
  readonly range: number;
  readonly label: string;
  readonly potionId: string;
}

/**
 * Fixed chests tied to a visible world object, so the story stays coherent.
 * Randomising per run would need the chosen spot persisted with the save.
 */
export const STORY_CHESTS: Readonly<Record<string, StoryChest>> = {
  'c1.road-ambush': { cell: { x: 3, y: 10 }, range: 4, label: 'wagon', potionId: 'vitality-potion' },
  'c1.goblin-patrol': { cell: { x: 3, y: 7 }, range: 2, label: 'crates', potionId: 'antidote' },
  'c1.cragmaw-reinforcements': { cell: { x: 1, y: 1 }, range: 2, label: 'crates', potionId: 'stimulant' },
};
