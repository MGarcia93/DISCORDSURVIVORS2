/**
 * Production story composition. The campaign graph comes from the generated story index and the
 * authored routing metadata; scenes load on demand from the reviewed modules. No stage is singled
 * out here, and missing combat content is reported as unavailable instead of being invented.
 */
import { buildStoryCampaign, STORY_CAMPAIGN_ID } from '../../src/story/campaignGraph.js';
import { storyIndex } from '../../src/story/storyIndex.js';
import { createStoryCatalog } from '../../src/story/storyCatalog.js';
import { createChoiceOutcomeLoader, createStageSceneLoader, createStoryEffectLoader, createStoryTriggerLoader } from '../../src/integration/storyCampaign.js';
import { CONSUMABLES } from '../consumables.js';
import { loadFirstDeathScene } from '../../src/integration/firstDeathScene.js';
import { loaders as c1 } from '../../src/story/chapters/c1/catalog.js';
import { loaders as c2 } from '../../src/story/chapters/c2/catalog.js';
import { loaders as c3 } from '../../src/story/chapters/c3/catalog.js';
import { loaders as c4 } from '../../src/story/chapters/c4/catalog.js';
import { loaders as global } from '../../src/story/chapters/global/catalog.js';
import { DEFAULT_SQUAD, squadBindings } from './squad.js';
import { storyBattleContent, storyBattleSetups } from './storyBattles.js';
import type { AppFixture } from './fixtureTypes.js';

export const storyCampaignDescriptor = { id: STORY_CAMPAIGN_ID, label: 'Discord Survivors 2' } as const;

const storyCatalog = createStoryCatalog({ ...c1, ...c2, ...c3, ...c4, ...global });
const graph = buildStoryCampaign();
const stageSceneIds = [...graph.references.scenes];
const choices = Object.fromEntries(storyIndex.flatMap((entry) => Object.entries(entry.choices ?? {})));
const consumableRewards = Object.fromEntries(CONSUMABLES.flatMap((entry) =>
  entry.rewardKey ? [[entry.rewardKey, entry.id] as const] : []));
const effectOptions = { consumableRewards };
const effectLoader = createStoryEffectLoader(storyCatalog, effectOptions);
const triggerLoader = createStoryTriggerLoader(storyCatalog, effectOptions);

function firstEncounterId(): string {
  for (const chapter of graph.definition.chapters) for (const stage of chapter.stages) for (const step of stage.steps) {
    if (step.type === 'combat' || step.type === 'boss') return step.encounterId;
  }
  throw new Error('The authored campaign has no combat step');
}

/** Combat and boss nodes without authored content stay blocked with an explicit message. */
function unavailableSteps(): Readonly<Record<string, string>> {
  const blocked: Record<string, string> = {};
  for (const chapter of graph.definition.chapters) for (const stage of chapter.stages) for (const step of stage.steps) {
    if ((step.type === 'combat' || step.type === 'boss') && storyBattleSetups[step.encounterId] === undefined) {
      blocked[step.id] = 'Este combate todavía no tiene contenido autorado; el nodo queda bloqueado.';
    }
    if (step.id.startsWith('story.gap.')) {
      blocked[step.id] = 'La ruta condicional autorada todavía no tiene una elección confirmada.';
    }
  }
  return blocked;
}

export const storyCampaignFixture: AppFixture = {
  id: STORY_CAMPAIGN_ID,
  label: storyCampaignDescriptor.label,
  definition: graph.definition,
  references: graph.references,
  scenes: {},
  sceneIds: [...stageSceneIds, 'global.first-death'],
  loadScene: createStageSceneLoader(storyCatalog, stageSceneIds),
  loadSceneEffects: effectLoader.scene,
  loadActivityEffects: effectLoader.activity,
  loadBattleTriggers: triggerLoader,
  loadOptionEffects: effectLoader.options,
  loadChoiceOutcome: createChoiceOutcomeLoader(storyCatalog, effectOptions),
  choices,
  context: { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [] },
  rests: graph.references.rests,
  unavailableSteps: unavailableSteps(),
  firstDeath: { id: 'global.first-death', load: loadFirstDeathScene },
  content: storyBattleContent,
  squad: true,
  party: squadBindings(DEFAULT_SQUAD),
  encounterId: firstEncounterId(),
  tactical: storyBattleSetups[firstEncounterId()]!,
  tacticalEncounters: storyBattleSetups,
  notice: 'Campaña derivada de los documentos autorados; los combates sin contenido quedan bloqueados.',
};
