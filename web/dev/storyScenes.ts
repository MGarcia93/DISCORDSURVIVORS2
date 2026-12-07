import { buildStoryCampaign } from '../../src/story/campaignGraph.js';
import { createStoryCatalog } from '../../src/story/storyCatalog.js';
import { createChoiceOutcomeLoader, createStageSceneLoader, EmptyAuthoredScene } from '../../src/integration/storyCampaign.js';
import { loadFirstDeathScene } from '../../src/integration/firstDeathScene.js';
import { storyIndex } from '../../src/story/storyIndex.js';
import { loaders as c1 } from '../../src/story/chapters/c1/catalog.js';
import { loaders as c2 } from '../../src/story/chapters/c2/catalog.js';
import { loaders as c3 } from '../../src/story/chapters/c3/catalog.js';
import { loaders as c4 } from '../../src/story/chapters/c4/catalog.js';
import { loaders as global } from '../../src/story/chapters/global/catalog.js';
import type { NarrativeScene } from '../../src/narrative/narrativeScene.js';
import type { StoryContext } from '../../src/story/storyTypes.js';

/**
 * Story scene index for the development pages. It reads the same catalog and graph the
 * campaign uses, so a scene listed here is exactly an authored scene the game can play.
 */
const catalog = createStoryCatalog({ ...c1, ...c2, ...c3, ...c4, ...global });
export { catalog as storyCatalog };
const graph = buildStoryCampaign();
const loadStageScene = createStageSceneLoader(catalog, [...graph.references.scenes]);
const loadOutcome = createChoiceOutcomeLoader(catalog);

export const emptyStoryContext: StoryContext = {
  flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [],
};

export type StorySceneSuffix = 'before' | 'after' | 'event';

export interface StorySceneEntry {
  readonly id: string;
  readonly stepId: string;
  readonly suffix: StorySceneSuffix;
  readonly title: string;
  readonly chapterId: string;
  readonly stageId: string;
  readonly activity: string;
}

export interface StorySceneGroup {
  readonly key: string;
  readonly label: string;
  readonly scenes: readonly StorySceneEntry[];
}

const FIRST_DEATH = 'global.first-death';
const stepById = new Map(storyIndex
  .filter((entry) => entry.kind === 'step')
  .map((entry) => [entry.id, entry]));

function entryFor(id: string): StorySceneEntry | null {
  if (id === FIRST_DEATH) {
    return { id, stepId: FIRST_DEATH, suffix: 'event', title: 'Primera muerte',
      chapterId: 'global', stageId: 'global', activity: 'scene' };
  }
  const dot = id.lastIndexOf('.');
  const suffix = id.slice(dot + 1);
  if (suffix !== 'before' && suffix !== 'after' && suffix !== 'event') return null;
  const step = stepById.get(id.slice(0, dot));
  if (!step) return null;
  return { id, stepId: step.id, suffix, title: step.title, chapterId: step.chapterId,
    stageId: step.stageId, activity: step.activityType ?? 'event' };
}

export const storyScenes: readonly StorySceneEntry[] = Object.freeze(
  [...graph.references.scenes, FIRST_DEATH]
    .map(entryFor)
    .filter((entry): entry is StorySceneEntry => entry !== null),
);

export function storySceneLabel(entry: StorySceneEntry): string {
  return `${entry.stepId} · ${entry.suffix}`;
}

export function groupStoryScenes(entries: readonly StorySceneEntry[]): readonly StorySceneGroup[] {
  const groups: { key: string; label: string; scenes: StorySceneEntry[] }[] = [];
  for (const entry of entries) {
    const key = `${entry.chapterId}.${entry.stageId}`;
    let group = groups.find((item) => item.key === key);
    if (!group) {
      const chapter = entry.chapterId === 'global' ? 'Global' : entry.chapterId.toUpperCase();
      group = { key, label: `${chapter} · ${entry.stageId}`, scenes: [] };
      groups.push(group);
    }
    group.scenes.push(entry);
  }
  return groups;
}

export async function loadStoryScene(id: string): Promise<NarrativeScene> {
  if (id === FIRST_DEATH) return loadFirstDeathScene();
  return loadStageScene(id);
}

/** Authored follow-up for a chosen option; the same loader the campaign uses after a choice. */
export async function loadStoryChoiceOutcome(sceneId: string, optionId: string) {
  return loadOutcome(sceneId, optionId);
}

let playableCache: Promise<readonly StorySceneEntry[]> | null = null;

/**
 * The campaign declares a before/after scene for every activity, but some documents have no
 * presentation lines for that beat. Probe once so the browser only offers scenes that render.
 */
export function playableStoryScenes(): Promise<readonly StorySceneEntry[]> {
  playableCache ??= Promise.all(storyScenes.map(async (entry) => {
    try {
      const scene = await loadStoryScene(entry.id);
      return scene.steps.length > 0 ? entry : null;
    } catch (error) {
      if (error instanceof EmptyAuthoredScene) return null;
      return entry;
    }
  })).then((entries) => entries.filter((entry): entry is StorySceneEntry => entry !== null));
  return playableCache;
}
