import type { CampaignDefinition, StepDefinition } from '../../src/campaign/campaignDefinition.js';
import type { ActivityMethod, CampaignView, NodeStatus } from '../../src/campaign/campaignState.js';

/**
 * Read-only projection for the node map. It derives presentation labels from the
 * campaign owner's view and never computes eligibility, completion or routing.
 */
export type MapNodeType = 'combat' | 'boss' | 'event' | 'rest' | 'special';
export type MapStageState = 'cleared' | 'current' | 'bypassed' | 'upcoming';

export const TYPE_LABELS: Readonly<Record<MapNodeType, string>> = {
  combat: 'Combat', boss: 'Boss', event: 'Event', rest: 'Rest', special: 'Special',
};
export const STATUS_LABELS: Readonly<Record<NodeStatus, string>> = {
  pending: 'Pending', available: 'Available', active: 'Active',
  resolved: 'Resolved', skipped: 'Skipped', failed: 'Failed',
};
export const METHOD_LABELS: Readonly<Record<ActivityMethod, string>> = {
  completed: 'Completed', victory: 'Victory', defeat: 'Defeat', negotiated: 'Negotiated', escaped: 'Escaped',
};

export interface MapNode {
  readonly id: string;
  readonly position: number;
  readonly type: MapNodeType;
  readonly typeLabel: string;
  readonly status: NodeStatus;
  readonly statusLabel: string;
  readonly resolution: ActivityMethod | null;
  readonly available: boolean;
  readonly current: boolean;
}

export interface MapStage {
  readonly id: string;
  readonly title: string;
  readonly position: number;
  readonly state: MapStageState;
}
export type MapChapterState = 'cleared' | 'current' | 'upcoming';
export interface MapChapter {
  readonly id: string;
  readonly title: string;
  readonly position: number;
  readonly state: MapChapterState;
}

export interface MapCounts {
  readonly resolved: number;
  readonly skipped: number;
  readonly available: number;
  readonly pending: number;
  readonly active: number;
  readonly failed: number;
}

export interface MapGraphNode extends MapNode {
  readonly stageId: string;
  readonly stageTitle: string;
  readonly stagePosition: number;
}
export interface MapConnection {
  readonly from: string;
  readonly to: string;
  readonly conditional: boolean;
}

export interface CampaignMapView {
  readonly chapter: { readonly id: string; readonly title: string; readonly position: number; readonly count: number };
  readonly stage: { readonly id: string; readonly title: string; readonly position: number; readonly count: number; readonly cleared: boolean };
  readonly stepPosition: number;
  readonly stepTotal: number;
  readonly phase: CampaignView['phase'];
  readonly message: string;
  readonly stages: readonly MapStage[];
  readonly nodes: readonly MapNode[];
  readonly counts: MapCounts;
  /** World overview of the campaign chapters in authored order. */
  readonly world: { readonly chapters: readonly MapChapter[]; readonly edges: readonly MapConnection[] };
  /** Chapter topology only; conditions are not evaluated and availability stays owner-provided. */
  readonly graph?: { readonly nodes: readonly MapGraphNode[]; readonly edges: readonly MapConnection[] };
}

function phaseMessage(view: CampaignView): string {
  if (view.phase === 'active') {
    return `Activity in progress: ${view.activeActivity ? TYPE_LABELS[view.activeActivity.kind] : 'Activity'}`;
  }
  if (view.phase === 'completed') return 'Campaign complete';
  if (view.phase === 'defeated') return 'Run ended — defeat dialogue pending';
  return 'Choose an available node';
}

export function projectCampaignMap(definition: CampaignDefinition, view: CampaignView): CampaignMapView {
  const chapterIndex = definition.chapters.findIndex((chapter) => chapter.id === view.chapterId);
  const chapter = chapterIndex >= 0 ? definition.chapters[chapterIndex] : undefined;
  if (!chapter) throw new Error(`Unknown campaign location: ${view.chapterId}/${view.stageId}`);
  const stageIndex = chapter.stages.findIndex((stage) => stage.id === view.stageId);
  const stage = stageIndex >= 0 ? chapter.stages[stageIndex] : undefined;
  if (!stage) throw new Error(`Unknown campaign location: ${view.chapterId}/${view.stageId}`);

  const isSentinel = (step: StepDefinition): boolean => step.id.startsWith('story.gap.');
  const isPart = (step: StepDefinition): boolean => /\.part\d+$/.test(step.id);
  const isInternal = (step: StepDefinition): boolean => isSentinel(step) || isPart(step);
  const stages: readonly MapStage[] = chapter.stages.map((entry, index) => {
    // A stage whose nodes were all skipped by an earlier route choice is bypassed,
    // including stages ahead of the current one; it is never "upcoming".
    const skippedOnly = entry.steps.filter((step) => !isInternal(step))
      .every((step) => (view.nodes[step.id] ?? 'pending') === 'skipped');
    const state: MapStageState = view.completedStageIds.includes(entry.id) ? 'cleared'
      : entry.id === stage.id ? 'current'
      : skippedOnly || index < stageIndex ? 'bypassed' : 'upcoming';
    return { id: entry.id, title: entry.title, position: index + 1, state };
  });

  const projectNode = (step: StepDefinition, index: number): MapNode => {
    const status = view.nodes[step.id] ?? 'pending';
    return {
      id: step.id, position: index + 1, type: step.type, typeLabel: TYPE_LABELS[step.type],
      status, statusLabel: STATUS_LABELS[status],
      resolution: view.resolutions.find((entry) => entry.stepId === step.id)?.method ?? null,
      available: view.phase === 'ready' && view.availableStepId === step.id,
      current: view.currentStepId === step.id,
    };
  };
  // Internal route sentinels stay out of the map unless they are the current/offered step.
  const displayedSteps = stage.steps.filter((step) => !isPart(step)
    && (!isSentinel(step) || step.id === view.currentStepId || step.id === view.availableStepId));
  const nodes: MapNode[] = displayedSteps.map((step, index) => projectNode(step, index));
  const graphNodes = chapter.stages.flatMap((entry, stageIndex) => entry.steps
    .filter((step) => !isPart(step))
    .map((step, index) => ({
      ...projectNode(step, index), stageId: entry.id, stageTitle: entry.title, stagePosition: stageIndex + 1,
    })));
  const graphIds = new Set(graphNodes.map((node) => node.id));
  const edges: MapConnection[] = [];
  for (const entry of chapter.stages) for (const step of entry.steps) {
    if (isPart(step)) continue;
    for (const route of step.routes) {
      if (route.target.kind !== 'step' || !graphIds.has(route.target.id)) continue;
      const targetId = route.target.id;
      const existing = edges.findIndex((edge) => edge.from === step.id && edge.to === targetId);
      const connection = { from: step.id, to: targetId, conditional: route.when !== undefined };
      if (existing < 0) edges.push(connection);
      else if (!connection.conditional) edges[existing] = connection;
    }
  }

  const counts = nodes.reduce<Record<NodeStatus, number>>((total, node) => {
    total[node.status] += 1;
    return total;
  }, { pending: 0, available: 0, active: 0, resolved: 0, skipped: 0, failed: 0 });

  const authoredSteps = stage.steps.filter((step) => !isInternal(step));
  const currentIndex = authoredSteps.findIndex((step) => step.id === view.currentStepId);
  const chapters: readonly MapChapter[] = definition.chapters.map((entry, index) => {
    const cleared = entry.stages.length > 0
      && entry.stages.every((entryStage) => view.completedStageIds.includes(entryStage.id));
    const state: MapChapterState = cleared ? 'cleared' : index === chapterIndex ? 'current' : 'upcoming';
    return { id: entry.id, title: entry.title, position: index + 1, state };
  });
  const worldEdges: readonly MapConnection[] = chapters.slice(1).map((entry, index) => ({
    from: chapters[index]!.id, to: entry.id, conditional: false,
  }));
  return {
    chapter: { id: chapter.id, title: chapter.title, position: chapterIndex + 1, count: definition.chapters.length },
    stage: { id: stage.id, title: stage.title, position: stageIndex + 1, count: chapter.stages.length,
      cleared: view.completedStageIds.includes(stage.id) },
    stepPosition: currentIndex >= 0 ? currentIndex + 1 : 1,
    stepTotal: authoredSteps.length,
    phase: view.phase,
    message: phaseMessage(view),
    stages,
    nodes,
    counts,
    world: { chapters, edges: worldEdges },
    graph: { nodes: graphNodes, edges },
  };
}
