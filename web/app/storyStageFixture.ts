import type { CampaignDefinition, CampaignReferences } from '../../src/campaign/campaignDefinition.js';
import { createStageSceneLoader, deriveStageDefinition, deriveStageSceneIds } from '../../src/integration/storyCampaign.js';
import { createStoryCatalog } from '../../src/story/storyCatalog.js';
import { loadFirstDeathScene } from '../../src/integration/firstDeathScene.js';
import { storyBattleContent, storyBattleSetups } from './storyBattles.js';
import type { AppFixture } from './fixtureTypes.js';

const storyStageBoundaryStepId = 'c1.s2.step1';
const storyStageBoundaryEventId = 'c1.s2.integration-pending';
const storyStageCatalog = createStoryCatalog({
  'c1.s1.step1': () => import('../../src/story/chapters/c1/s1-step1.js'),
  'c1.s1.step2': () => import('../../src/story/chapters/c1/s1-step2.js'),
  'c1.s1.step3': () => import('../../src/story/chapters/c1/s1-step3.js'),
  'c1.s1.step4': () => import('../../src/story/chapters/c1/s1-step4.js'),
  'c1.s1.step5': () => import('../../src/story/chapters/c1/s1-step5.js'),
  'c1.s1.step6': () => import('../../src/story/chapters/c1/s1-step6.js'),
});

export const storyStageDescriptor = { id: 'story-c1-stage1', label: 'La emboscada del camino (prototype combat)' } as const;
let cached: AppFixture | null = null;

/** Already loaded story fixture, if the current page loaded it. */
export function cachedStoryStageFixture(): AppFixture | null { return cached; }

/** Loads the authored stage on demand: nothing from the chapter modules is imported before entry. */
export async function loadStoryStageFixture(): Promise<AppFixture> {
  if (cached) return cached;
  const ids = storyStageCatalog.ids;
  const storyStageDocuments = await Promise.all(ids.map((id) => storyStageCatalog.load(id)));
  const storyStageSceneIds = deriveStageSceneIds(storyStageDocuments);
  const storyStageDerived = deriveStageDefinition({ stageId: 'c1.s1', stageTitle: 'La emboscada del camino',
    chapterId: 'c1', chapterTitle: 'Capítulo 1 — Goblin Arrows', contentRevision: 'story-stage1-authored-1',
    chapterMusic: 'chapter-1-theme', documents: storyStageDocuments });
  const storyStageSteps = storyStageDerived.definition.chapters[0]!.stages[0]!.steps;
  const storyStageDefinition: CampaignDefinition = { ...storyStageDerived.definition,
    chapters: [{ ...storyStageDerived.definition.chapters[0]!, stages: [
      { ...storyStageDerived.definition.chapters[0]!.stages[0]!, steps: storyStageSteps.map((step, index) => index === storyStageSteps.length - 1
        ? { ...step, routes: [{ id: `${step.id}.next`, target: { kind: 'step' as const, id: storyStageBoundaryStepId } }] }
        : step) },
      { id: 'c1.s2', title: 'El sendero de los goblins — integration pending', steps: [
        { id: storyStageBoundaryStepId, type: 'event' as const, eventId: storyStageBoundaryEventId,
          routes: [{ id: storyStageBoundaryEventId, target: { kind: 'end' as const } }] },
      ] },
    ] }] };
  const storyStageReferences: CampaignReferences = { ...storyStageDerived.references,
    events: new Set([...storyStageDerived.references.events, storyStageBoundaryEventId]) };
  cached = {
    id: 'story-c1-stage1', label: 'La emboscada del camino (prototype combat)',
    definition: storyStageDefinition, references: storyStageReferences,
    scenes: {}, sceneIds: storyStageSceneIds, loadScene: createStageSceneLoader(storyStageCatalog, storyStageSceneIds),
    context: { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [] },
    rests: storyStageReferences.rests,
    notice: 'Real Stage 1 story on the authored graph; combat actors and numeric balance remain the prototype.',
    unavailableSteps: { [storyStageBoundaryStepId]: 'Stage 2 is not integrated. This checkpoint preserves the unlocked continuation; the campaign is not complete.' },
    firstDeath: { id: 'global.first-death', load: loadFirstDeathScene },
    content: storyBattleContent,
    squad: true,
    party: ['papafrita', 'negro', 'papasito', 'johnny'].map((actorDefinitionId, index) => ({
      actorInstanceId: `ally-${index + 1}`, actorDefinitionId,
      sheetId: `sheet-${index + 1}`, memberId: `member-${index + 1}`,
    })),
    encounterId: 'c1-s1-ambush',
    tactical: storyBattleSetups['c1-s1-ambush']!,
    tacticalEncounters: storyBattleSetups,
  };
  return cached;
}
