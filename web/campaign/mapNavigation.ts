import type { CampaignMapView, MapConnection, MapStage } from './mapModel.js';

export type MapLevel = 'world' | 'overview' | 'stage';
export interface StageLandmark extends MapStage { readonly enterable: boolean }

/** Identity remains positional even when completion marks the current stage cleared. */
export function currentStageId(map: CampaignMapView): string | null {
  return map.stages.find((stage) => stage.position === map.stage.position)?.id ?? null;
}

/** Collapse only authored cross-stage links; a collapsed graph may legitimately cycle. */
export function projectStageOverview(map: CampaignMapView): {
  readonly landmarks: readonly StageLandmark[]; readonly edges: readonly MapConnection[];
} {
  const stageByStep = new Map(map.graph?.nodes.map((node) => [node.id, node.stageId]));
  const edges: MapConnection[] = [];
  for (const edge of map.graph?.edges ?? []) {
    const from = stageByStep.get(edge.from);
    const to = stageByStep.get(edge.to);
    if (!from || !to || from === to) continue;
    const index = edges.findIndex((entry) => entry.from === from && entry.to === to);
    if (index < 0) edges.push({ from, to, conditional: edge.conditional });
    else if (!edge.conditional) edges[index] = { from, to, conditional: false };
  }
  const id = currentStageId(map);
  return { landmarks: map.stages.map((stage) => ({ ...stage, enterable: stage.id === id })), edges };
}

export function projectStageRoute(map: CampaignMapView) {
  const ids = new Set(map.nodes.map((node) => node.id));
  return { nodes: map.nodes, edges: (map.graph?.edges ?? []).filter((edge) => ids.has(edge.from) && ids.has(edge.to)) };
}
