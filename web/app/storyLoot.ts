/** Balance knobs for stage-one loot; change here, not inside the battle composition. */
export const STARTING_POTIONS = 2;
export const POTION_HEALING = 6;
export const CHEST_DIFFICULTY = 12;

export interface StoryChest {
  readonly cell: { readonly x: number; readonly y: number };
  readonly range: number;
  readonly label: string;
}

/**
 * Fixed chests tied to a visible world object, so the story stays coherent.
 * Randomising per run would need the chosen spot persisted with the save.
 */
export const STORY_CHESTS: Readonly<Record<string, StoryChest>> = {
  'c1.road-ambush': { cell: { x: 6, y: 11 }, range: 4, label: 'wagon' },
  'c1.goblin-patrol': { cell: { x: 5, y: 14 }, range: 2, label: 'crates' },
  'c1.cragmaw-reinforcements': { cell: { x: 3, y: 13 }, range: 2, label: 'crates' },
};
