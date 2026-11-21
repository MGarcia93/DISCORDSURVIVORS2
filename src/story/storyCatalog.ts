import type { StoryDocument } from './storyContract.js';

export type StoryLoader = () => Promise<{ default: StoryDocument }>;

/** Register import factories, never promises or eagerly imported story objects. */
export function createStoryCatalog(loaders: Readonly<Record<string, StoryLoader>>) {
  const entries = new Map(Object.entries(loaders));
  return {
    ids: Object.freeze([...entries.keys()]),
    async load(id: string): Promise<StoryDocument> {
      const loader = entries.get(id);
      if (!loader) throw new Error(`Unknown story: ${id}`);
      const module = await loader();
      if (module.default?.id !== id) throw new Error(`Story identity mismatch: ${id}`);
      return module.default;
    },
  };
}
