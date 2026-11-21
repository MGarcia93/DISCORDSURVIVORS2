/**
 * Campaign routing metadata only. It references story documents by ID and never
 * imports their modules, executes callbacks or claims a playable campaign.
 */
import { documents as c1 } from './chapters/c1/catalog.js';
import { documents as c2 } from './chapters/c2/catalog.js';
import { documents as c3 } from './chapters/c3/catalog.js';
import { documents as c4 } from './chapters/c4/catalog.js';
import { documents as global } from './chapters/global/catalog.js';

export interface StoryDocumentReference {
  readonly id: string;
  readonly source: string;
  readonly kind: string;
  readonly stageId: string;
}
export interface CampaignStage {
  readonly id: string;
  readonly chapter: string;
  readonly documents: readonly StoryDocumentReference[];
}
export interface RouteOption {
  readonly stageId: string;
  readonly requiresFlag: string;
  readonly value: string;
}
export interface ExclusiveRoute {
  readonly id: string;
  readonly stageIds: readonly string[];
  readonly rejoinStageId: string;
}

const references: readonly StoryDocumentReference[] = [...c1, ...c2, ...c3, ...c4, ...global];

export const campaignStages: readonly CampaignStage[] = [
  ...chapterStages('c1', 'chapter-01'),
  ...chapterStages('c2', 'chapter-02'),
  ...chapterStages('c3', 'chapter-03'),
  ...chapterStages('c4', 'chapter-04'),
];

/** Chapter 3 selects exactly one of Stage 3A/3B and then rejoins Stage 4. */
export const exclusiveRoutes: readonly ExclusiveRoute[] = [
  { id: 'c3.stage3', stageIds: ['c3.s3a', 'c3.s3b'], rejoinStageId: 'c3.s4' },
];

/** Route offers are authored data, never listener order. Values remain unresolved. */
export const exclusiveRouteOptions: readonly RouteOption[] = [
  { stageId: 'c3.s3a', requiresFlag: 'c3.route', value: 'thundertree' },
  { stageId: 'c3.s3b', requiresFlag: 'c3.route', value: 'wyvern-tor' },
];

/** Linear stage transitions. The final stage ends the campaign; no Chapter 5 exists. */
export const stageTransitions: Readonly<Record<string, string | 'end'>> = {
  'c1.s1': 'c1.s2', 'c1.s2': 'c1.s3', 'c1.s3': 'c2.s1',
  'c2.s1': 'c2.s2', 'c2.s2': 'c2.s3', 'c2.s3': 'c2.s4', 'c2.s4': 'c3.s1',
  'c3.s1': 'c3.s2', 'c3.s2': 'c3.stage3',
  'c3.s3a': 'c3.s4', 'c3.s3b': 'c3.s4',
  'c3.s4': 'c4.s1',
  'c4.s1': 'c4.s2', 'c4.s2': 'c4.s3', 'c4.s3': 'end',
};

/** Global one-shot scenes are requested by condition, never preloaded. */
export const globalScenes = [{ id: 'global.first-death', trigger: 'sheet.died', scope: 'campaign' }] as const;

export const campaignReferences = references;

function chapterStages(chapter: string, label: string): CampaignStage[] {
  const ids = [...new Set(references.filter((entry) => entry.stageId.startsWith(`${chapter}.`)).map((entry) => entry.stageId))];
  return ids.map((id) => ({ id, chapter: label, documents: references.filter((entry) => entry.stageId === id) }));
}
