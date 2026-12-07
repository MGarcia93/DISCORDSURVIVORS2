import { createStoryTriggerLoader } from '../../src/integration/storyCampaign.js';
import { storyIndex } from '../../src/story/storyIndex.js';
import type { NarrativeScene, NarrativeSpeaker, NarrativeStep } from '../../src/narrative/narrativeScene.js';
import { storyCatalog } from './storyScenes.js';

/**
 * Authored combat barks: short trigger lines the story layer fires during a battle.
 * The index reads the same documents and trigger loader the game uses.
 */
export interface BattleBarkLine {
  readonly speakerId: string;
  readonly speakerLabel: string;
  readonly text: string;
}

export interface BattleBarkEntry {
  readonly id: string;
  readonly stepId: string;
  readonly chapterId: string;
  readonly stageId: string;
  readonly title: string;
  readonly event: string;
  readonly once: boolean;
  readonly lines: readonly BattleBarkLine[];
}

export interface BattleBarkGroup {
  readonly key: string;
  readonly label: string;
  readonly barks: readonly BattleBarkEntry[];
}

const loadTriggers = createStoryTriggerLoader(storyCatalog);
const stepEntries = storyIndex.filter((entry) => entry.kind === 'step');

let cache: Promise<readonly BattleBarkEntry[]> | null = null;

export function loadBattleBarks(): Promise<readonly BattleBarkEntry[]> {
  cache ??= Promise.all(stepEntries.map(async (step) => {
    try {
      const triggers = await loadTriggers(step.id);
      return triggers.map((trigger) => ({
        id: trigger.id,
        stepId: step.id,
        chapterId: step.chapterId,
        stageId: step.stageId,
        title: step.title,
        event: trigger.event,
        once: trigger.once,
        lines: trigger.lines.map((line) => ({
          speakerId: line.speakerId,
          speakerLabel: line.speakerLabel,
          text: line.text,
        })),
      }));
    } catch {
      return [];
    }
  })).then((groups) => groups.flat());
  return cache;
}

export function groupBattleBarks(entries: readonly BattleBarkEntry[]): readonly BattleBarkGroup[] {
  const groups: { key: string; label: string; barks: BattleBarkEntry[] }[] = [];
  for (const entry of entries) {
    const key = `${entry.chapterId}.${entry.stageId}`;
    let group = groups.find((item) => item.key === key);
    if (!group) {
      const chapter = entry.chapterId === 'global' ? 'Global' : entry.chapterId.toUpperCase();
      group = { key, label: `${chapter} · ${entry.stageId}`, barks: [] };
      groups.push(group);
    }
    group.barks.push(entry);
  }
  return groups;
}

/** Presentation-only scene for one authored trigger; it invents no lines. */
export function battleBarkScene(entry: BattleBarkEntry): NarrativeScene {
  const cast = new Map<string, NarrativeSpeaker>();
  const steps: NarrativeStep[] = entry.lines.map((line, index) => {
    cast.set(line.speakerId, { id: line.speakerId, label: line.speakerLabel });
    return { kind: 'line', id: `${entry.id}.dev.${index}`, speakerId: line.speakerId, text: line.text };
  });
  return { schemaVersion: 1, id: `dev.bark.${entry.id}`, title: `${entry.stepId} · ${entry.id}`,
    oneShot: false, cast: [...cast.values()], steps };
}
