/**
 * Builds the campaign-wide definition from the generated story index and the authored routing
 * metadata. No stage, step or route is hardcoded here: the index comes from the reviewed story
 * modules and `stageTransitions` owns the order between stages.
 */
import type {
  CampaignDefinition, CampaignReferences, CampaignRoute, CampaignRouteContext, ChapterDefinition,
  StageDefinition, StepDefinition,
} from '../campaign/campaignDefinition.js';
import { exclusiveRouteOptions, exclusiveRoutes, stageTransitions } from './campaign.js';
import { storyIndex, storyIndexRevision, type StoryIndexEntry } from './storyIndex.js';

export interface StoryCampaignGraph {
  readonly definition: CampaignDefinition;
  readonly references: CampaignReferences;
}

export const STORY_CAMPAIGN_ID = 'story-campaign';

const entries = storyIndex.filter((entry) => entry.stageId !== 'global');
const stepsOf = (stageId: string): StoryIndexEntry[] =>
  entries.filter((entry) => entry.stageId === stageId && entry.kind === 'step');

/** Stage order follows the authored catalog order; chapters follow their first stage. */
const stageIds: string[] = [];
for (const entry of entries) if (entry.kind === 'step' && !stageIds.includes(entry.stageId)) stageIds.push(entry.stageId);
const chapterIds = [...new Set(stageIds.map((stageId) => stageId.split('.')[0]!))];

const stageIndexEntry = (stageId: string): StoryIndexEntry | undefined =>
  entries.find((entry) => entry.stageId === stageId && entry.kind === 'stage-index');

function sentenceCase(slug: string): string {
  const words = slug.split('-').filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function stageTitle(stageId: string): string {
  const source = stageIndexEntry(stageId)?.source ?? '';
  const folder = /\/stage-([^/]+)\//.exec(source)?.[1] ?? '';
  const slug = folder.replace(/^\d+[a-z]?-?/i, '');
  if (slug.length > 0) return sentenceCase(slug);
  const number = /^s(\d+)([a-z]?)$/i.exec(stageId.split('.')[1] ?? '');
  return number ? `Stage ${number[1]}${number[2]?.toUpperCase() ?? ''}` : stageId;
}

function chapterTitle(chapterId: string): string {
  const source = entries.find((entry) => entry.chapterId === chapterId)?.source ?? '';
  const match = /\/chapter-(\d+)-([^/]+)\//.exec(source);
  if (!match) return chapterId;
  return `Capítulo ${Number(match[1])} — ${sentenceCase(match[2]!)}`;
}

function buildStep(entry: StoryIndexEntry, routes: readonly CampaignRoute[]): StepDefinition {
  const activity = entry.activityType;
  const presentation = activity === null || activity === 'exploration'
    ? {} : { beforeSceneId: `${entry.id}.before`, afterSceneId: `${entry.id}.after` };
  const key = entry.binding?.status === 'specified' && entry.binding.key ? entry.binding.key : entry.id;
  if (activity === 'combat' || activity === 'boss') {
    return { id: entry.id, type: activity, encounterId: key, ...presentation, routes };
  }
  if (activity === 'rest') return { id: entry.id, type: 'rest', restId: key, ...presentation, routes };
  return { id: entry.id, type: 'event', eventId: `${entry.id}.event`, routes };
}

function firstStepOf(stageId: string): string {
  const first = stepsOf(stageId)[0];
  if (!first) throw new Error(`Stage ${stageId} has no steps`);
  return first.id;
}

function gapStep(target: string): StepDefinition {
  const id = `story.gap.${target}`;
  return { id, type: 'event', eventId: `${id}.event`, routes: [{ id: `${id}.next`, target: { kind: 'end' } }] };
}

/** Routes of the last step of a stage: the authored transition or an explicit pending gap. */
function transitionRoutes(stageId: string, gaps: StepDefinition[]): CampaignRoute[] {
  const last = stepsOf(stageId).at(-1);
  if (!last) return [];
  const target = stageTransitions[stageId];
  if (target === undefined) throw new Error(`Stage ${stageId} has no authored transition`);
  if (target === 'end') return [{ id: `${last.id}.next`, target: { kind: 'end' } }];
  const exclusive = exclusiveRoutes.find((route) => route.id === target);
  if (exclusive) {
    const options = exclusiveRouteOptions.filter((option) => exclusive.stageIds.includes(option.stageId));
    if (options.length === 0) throw new Error(`Exclusive route ${target} has no options`);
    const gap = gapStep(target);
    gaps.push(gap);
    return [
      ...options.map((option) => ({
        id: `${last.id}.route.${option.value}`,
        target: { kind: 'step' as const, id: firstStepOf(option.stageId) },
        when: (context: CampaignRouteContext) => context.flags[option.requiresFlag] === option.value,
      })),
      { id: `${last.id}.route.pending`, target: { kind: 'step' as const, id: gap.id } },
    ];
  }
  return [{ id: `${last.id}.next`, target: { kind: 'step', id: firstStepOf(target) } }];
}

function buildStages(): StageDefinition[] {
  return stageIds.map((stageId) => {
    const list = stepsOf(stageId);
    const gaps: StepDefinition[] = [];
    const steps = list.map((entry, index): StepDefinition => {
      const next = list[index + 1];
      const routes: readonly CampaignRoute[] = next
        ? [{ id: `${entry.id}.next`, target: { kind: 'step', id: next.id } }]
        : transitionRoutes(stageId, gaps);
      return buildStep(entry, routes);
    });
    return { id: stageId, title: stageTitle(stageId), steps: [...steps, ...gaps] };
  });
}

function buildChapters(stages: readonly StageDefinition[]): ChapterDefinition[] {
  return chapterIds.map((chapterId) => ({
    id: chapterId,
    title: chapterTitle(chapterId),
    stages: stages.filter((stage) => stage.id.startsWith(`${chapterId}.`)),
  }));
}

function collectReferences(chapters: readonly ChapterDefinition[]): CampaignReferences {
  const encounters = new Set<string>();
  const events = new Set<string>();
  const rests = new Set<string>();
  const scenes = new Set<string>();
  for (const chapter of chapters) for (const stage of chapter.stages) for (const step of stage.steps) {
    if (step.type === 'combat' || step.type === 'boss') encounters.add(step.encounterId);
    else if (step.type === 'event') {
      events.add(step.eventId);
      if (!step.id.startsWith('story.gap.')) scenes.add(step.eventId);
    }
    else if (step.type === 'rest') rests.add(step.restId);
    if (step.beforeSceneId) scenes.add(step.beforeSceneId);
    if (step.afterSceneId) scenes.add(step.afterSceneId);
  }
  return { encounters, events, rests, scenes, specials: new Set() };
}

export function buildStoryCampaign(): StoryCampaignGraph {
  const stages = buildStages();
  const chapters = buildChapters(stages);
  const definition: CampaignDefinition = {
    schemaVersion: 1,
    id: STORY_CAMPAIGN_ID,
    contentRevision: storyIndexRevision,
    entryStepId: firstStepOf(stageIds[0]!),
    chapters,
  };
  return { definition, references: collectReferences(chapters) };
}

export const storyCampaignGraph: StoryCampaignGraph = buildStoryCampaign();
