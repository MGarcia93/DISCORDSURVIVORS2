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
  'c1.road-ambush': { cell: { x: 3, y: 10 }, range: 4, label: 'wagon' },
  'c1.goblin-patrol': { cell: { x: 3, y: 7 }, range: 2, label: 'crates' },
  'c1.cragmaw-reinforcements': { cell: { x: 1, y: 1 }, range: 2, label: 'crates' },
};
