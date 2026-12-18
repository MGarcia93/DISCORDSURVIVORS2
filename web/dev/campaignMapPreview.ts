import { buildStoryCampaign } from '../../src/story/campaignGraph.js';
import { openCampaignMap } from '../campaign/mapScreen.js';
import { projectCampaignMap } from '../campaign/mapModel.js';
import type { CampaignMapScreen } from '../campaign/mapScreen.js';
import type { MapLevel } from '../campaign/mapNavigation.js';
import type { ActivityMethod, CampaignView, NodeStatus } from '../../src/campaign/campaignState.js';
import type { CampaignDefinition, StageDefinition, StepDefinition } from '../../src/campaign/campaignDefinition.js';

/**
 * Read-only campaign map preview. Renders the authored definition with a synthetic
 * view so every chapter/stage background and the C3 mission fork can be inspected
 * without playing the campaign or touching saves.
 */
const { definition } = buildStoryCampaign();
const isSentinel = (step: StepDefinition): boolean => step.id.startsWith('story.gap.');

function byId<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element #${id}`);
  return found as T;
}
const chapterSelect = byId<HTMLSelectElement>('preview-chapter');
const stageSelect = byId<HTMLSelectElement>('preview-stage');
const stepSelect = byId<HTMLSelectElement>('preview-step');
const levelSelect = byId<HTMLSelectElement>('preview-level');
const backgroundText = byId<HTMLParagraphElement>('preview-background');
const statusText = byId<HTMLParagraphElement>('preview-status');
const root = byId<HTMLDivElement>('map-root');

function chapterOf(id: string) {
  return definition.chapters.find((chapter) => chapter.id === id) ?? definition.chapters[0]!;
}
function stageOf(chapter: CampaignDefinition['chapters'][number], id: string): StageDefinition {
  return chapter.stages.find((stage) => stage.id === id) ?? chapter.stages[0]!;
}
function fillSelect(select: HTMLSelectElement, entries: readonly { value: string; label: string }[]): void {
  select.replaceChildren(...entries.map(({ value, label }) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    return option;
  }));
  select.disabled = entries.length === 0;
}
function syncStageOptions(): void {
  const chapter = chapterOf(chapterSelect.value);
  const previous = stageSelect.value;
  fillSelect(stageSelect, chapter.stages.map((stage, index) => ({
    value: stage.id, label: `${index + 1}. ${stage.title} (${stage.id})`,
  })));
  if (chapter.stages.some((stage) => stage.id === previous)) stageSelect.value = previous;
  syncStepOptions();
}
function syncStepOptions(): void {
  const chapter = chapterOf(chapterSelect.value);
  const stage = stageOf(chapter, stageSelect.value);
  const previous = stepSelect.value;
  const steps = stage.steps.filter((step) => !isSentinel(step));
  fillSelect(stepSelect, steps.map((step, index) => ({
    value: step.id, label: `${index + 1}. ${step.type}`,
  })));
  if (steps.some((step) => step.id === previous)) stepSelect.value = previous;
}

/** Synthetic ready-state view: earlier steps resolved, the selected step offered. */
function previewView(chapterId: string, stageId: string, stepId: string): CampaignView {
  const chapter = chapterOf(chapterId);
  const stage = stageOf(chapter, stageId);
  const steps = stage.steps.filter((step) => !isSentinel(step));
  const index = Math.max(0, steps.findIndex((step) => step.id === stepId));
  const current = steps[index]!;
  const stageIndex = chapter.stages.findIndex((entry) => entry.id === stage.id);
  const nodes: Record<string, NodeStatus> = {};
  for (const entry of definition.chapters) for (const entryStage of entry.stages) {
    for (const step of entryStage.steps) nodes[step.id] = 'pending';
  }
  const resolutions: { readonly stepId: string; readonly method: ActivityMethod }[] = [];
  const resolve = (step: StepDefinition): void => {
    nodes[step.id] = 'resolved';
    resolutions.push({ stepId: step.id,
      method: step.type === 'combat' || step.type === 'boss' ? 'victory' : 'completed' });
  };
  for (const previous of chapter.stages.slice(0, Math.max(0, stageIndex))) {
    for (const step of previous.steps) if (!isSentinel(step)) resolve(step);
  }
  steps.slice(0, index).forEach(resolve);
  nodes[current.id] = 'available';
  return {
    instanceId: 'dev-preview', campaignId: definition.id, contentRevision: definition.contentRevision, revision: 0,
    phase: 'ready', currentStepId: current.id, availableStepId: current.id,
    chapterId: chapter.id, stageId: stage.id, activeActivity: null,
    nodes, resolutions, choices: {}, flags: {}, deaths: [],
    enteredStageIds: [stage.id],
    completedStageIds: chapter.stages.slice(0, Math.max(0, stageIndex)).map((entry) => entry.id),
    pendingDialogue: null,
  };
}

let level: MapLevel = 'stage';
let screen: CampaignMapScreen | null = null;

function syncUrl(chapterId: string, stageId: string, stepId: string): void {
  const params = new URLSearchParams({ chapter: chapterId, stage: stageId, step: stepId, level });
  history.replaceState(null, '', `${location.pathname}?${params}`);
}

function syncBackground(): void {
  const landscape = root.querySelector<HTMLElement>('.map-landscape');
  backgroundText.textContent = landscape instanceof HTMLImageElement
    ? `Background: ${landscape.dataset.background ?? '?'}.png`
    : 'Background: generic SVG fallback';
}

function present(): void {
  const chapterId = chapterSelect.value;
  const stageId = stageSelect.value;
  const stepId = stepSelect.value;
  screen?.dispose();
  const view = previewView(chapterId, stageId, stepId);
  const mapView = projectCampaignMap(definition, view);
  screen = openCampaignMap(root, {
    initialLevel: level,
    onLevelChange(nextLevel, nextStageId) {
      level = nextLevel;
      levelSelect.value = nextLevel;
      if (nextStageId && nextStageId !== stageSelect.value) {
        stageSelect.value = nextStageId;
        syncStepOptions();
      }
      syncUrl(chapterId, stageSelect.value, stepSelect.value);
      syncBackground();
    },
    onStart(nodeId) {
      statusText.textContent = `Preview only — would start ${nodeId}`;
    },
  });
  screen.present(mapView);
  syncUrl(chapterId, stageId, stepId);
  syncBackground();
  statusText.textContent = `Previewing ${chapterId} · ${stageId} · ${stepId} — preview only`;
}

const initial = new URLSearchParams(location.search);
fillSelect(chapterSelect, definition.chapters.map((chapter, index) => ({
  value: chapter.id, label: `${index + 1}. ${chapter.title} (${chapter.id})`,
})));
const requestedChapter = initial.get('chapter');
chapterSelect.value = definition.chapters.some((chapter) => chapter.id === requestedChapter)
  ? requestedChapter! : 'c3';
syncStageOptions();
const requestedStage = initial.get('stage');
if (chapterOf(chapterSelect.value).stages.some((stage) => stage.id === requestedStage)) {
  stageSelect.value = requestedStage!;
  syncStepOptions();
}
// Default view: the C3 Stage 2 fork with its authored stage-route background.
if (requestedChapter === null && requestedStage === null) {
  stageSelect.value = 'c3.s2';
  syncStepOptions();
  stepSelect.value = 'c3.s2.step7';
}
const requestedStep = initial.get('step');
if (requestedStep && [...stepSelect.options].some((option) => option.value === requestedStep)) {
  stepSelect.value = requestedStep;
}
const requestedLevel = initial.get('level');
level = requestedLevel === 'overview' || requestedLevel === 'world' ? requestedLevel : 'stage';
levelSelect.value = level;

chapterSelect.addEventListener('change', () => {
  syncStageOptions();
  present();
});
stageSelect.addEventListener('change', () => {
  syncStepOptions();
  present();
});
stepSelect.addEventListener('change', present);
levelSelect.addEventListener('change', () => {
  level = levelSelect.value === 'overview' || levelSelect.value === 'world' ? levelSelect.value : 'stage';
  present();
});
window.addEventListener('pagehide', () => screen?.dispose(), { once: true });

present();
