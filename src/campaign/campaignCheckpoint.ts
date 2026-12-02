import type { CampaignDefinition, StepDefinition } from './campaignDefinition.js';
import type { CampaignView, NodeStatus } from './campaignState.js';

/** Data-only boundary state. Active activities deliberately have no checkpoint. */
export interface CampaignCheckpoint { readonly activityCounter: number; readonly view: CampaignView }

const record = (value: unknown): value is Record<string, any> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const uniqueTexts = (value: unknown): value is string[] => Array.isArray(value)
  && value.every(text) && new Set(value).size === value.length;

/** Structural validation against trusted definitions, without invoking routes or replaying commands. */
export function validateCampaignCheckpoint(input: unknown, definition: CampaignDefinition, instanceId: string): CampaignCheckpoint | null {
  try {
    if (!record(input) || !same(Object.keys(input).sort(), ['activityCounter', 'view'])) return null;
    const v = input.view;
    const keys = ['instanceId', 'campaignId', 'contentRevision', 'revision', 'phase', 'currentStepId', 'availableStepId',
      'chapterId', 'stageId', 'activeActivity', 'nodes', 'resolutions', 'choices', 'flags', 'deaths',
      'enteredStageIds', 'completedStageIds', 'pendingDialogue'];
    if (!record(v) || !same(Object.keys(v).sort(), keys.sort()) || v.instanceId !== instanceId || !text(instanceId)
      || v.campaignId !== definition.id || v.contentRevision !== definition.contentRevision
      || !['ready', 'completed', 'defeated'].includes(v.phase) || v.activeActivity !== null
      || !Array.isArray(v.resolutions) || !record(v.nodes) || !record(v.flags) || !record(v.choices)
      || !Object.entries(v.choices).every(([k, value]) => text(k) && text(value))
      || !Object.entries(v.flags).every(([k, value]) => text(k) && (value === null || typeof value === 'string'
        || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))))
      || !uniqueTexts(v.enteredStageIds) || !uniqueTexts(v.completedStageIds) || !Array.isArray(v.deaths)) return null;
    const entries = new Map<string, { step: StepDefinition; chapter: string; stage: string }>();
    for (const chapter of definition.chapters) for (const stage of chapter.stages) for (const step of stage.steps) {
      entries.set(step.id, { step, chapter: chapter.id, stage: stage.id });
    }
    const counter = v.resolutions.length + (v.phase === 'defeated' ? 1 : 0);
    if (v.phase === 'completed' && v.resolutions.length === 0) return null;
    if (!Number.isSafeInteger(input.activityCounter) || input.activityCounter !== counter
      || !Number.isSafeInteger(v.revision) || v.revision !== counter * 2 + Object.keys(v.choices).length) return null;
    const nodes: Record<string, NodeStatus> = Object.fromEntries([...entries.keys()].map((id) => [id, 'pending']));
    let current = definition.entryStepId;
    nodes[current] = 'available';
    const entered: string[] = []; const completed: string[] = [];
    for (let i = 0; i < v.resolutions.length; i++) {
      const resolution = v.resolutions[i];
      const entry = entries.get(current)!;
      if (!record(resolution) || !same(Object.keys(resolution).sort(), ['method', 'stepId']) || resolution.stepId !== current
        || !entry || !(['combat', 'boss'].includes(entry.step.type) ? ['victory', 'negotiated', 'escaped'] : ['completed']).includes(resolution.method)) return null;
      if (!entered.includes(entry.stage)) entered.push(entry.stage);
      const target = i + 1 < v.resolutions.length ? v.resolutions[i + 1]?.stepId
        : v.phase === 'completed' ? null : v.currentStepId;
      if (!entry.step.routes.some((route) => target === null ? route.target.kind === 'end'
        : route.target.kind === 'step' && route.target.id === target)) return null;
      const reachable = new Set<string>(); const pending: string[] = target === null ? [] : [target];
      while (pending.length) {
        const id = pending.pop()!;
        if (reachable.has(id)) continue;
        const next = entries.get(id); if (!next) return null;
        reachable.add(id);
        for (const route of next.step.routes) if (route.target.kind === 'step') pending.push(route.target.id);
      }
      nodes[current] = 'resolved';
      for (const id of Object.keys(nodes)) if (nodes[id] === 'pending' && !reachable.has(id)) nodes[id] = 'skipped';
      if (target !== null) nodes[target] = 'available';
      for (const chapter of definition.chapters) for (const stage of chapter.stages) {
        if (!completed.includes(stage.id) && stage.steps.some((step) => nodes[step.id] === 'resolved')
          && stage.steps.every((step) => nodes[step.id] === 'resolved' || nodes[step.id] === 'skipped')) completed.push(stage.id);
      }
      if (target !== null) {
        const next = entries.get(target)!;
        if (next.stage !== entry.stage && !entered.includes(next.stage)) entered.push(next.stage);
        current = target;
      }
    }
    const entry = entries.get(current);
    if (!entry || current !== v.currentStepId || entry.chapter !== v.chapterId || entry.stage !== v.stageId) return null;
    if (v.phase === 'defeated') {
      if (!['combat', 'boss'].includes(entry.step.type)) return null;
      nodes[current] = 'failed';
      if (!entered.includes(entry.stage)) entered.push(entry.stage);
    }
    if (!same(Object.entries(nodes).sort(), Object.entries(v.nodes).sort())
      || !same(entered, v.enteredStageIds) || !same(completed, v.completedStageIds)
      || v.availableStepId !== (v.phase === 'ready' ? current : null)
      || !same(v.pendingDialogue, v.phase === 'defeated'
        ? { reason: 'defeat', activityInstanceId: `${instanceId}.activity.${counter}` } : null)) return null;
    const dead = new Set<string>();
    for (const death of v.deaths) {
      if (!record(death) || !text(death.sheetId) || !text(death.memberId) || dead.has(death.sheetId)
        || Object.keys(death).some((key) => !['sheetId', 'memberId', 'encounterId'].includes(key))
        || (Object.hasOwn(death, 'encounterId') && !text(death.encounterId))) return null;
      dead.add(death.sheetId);
    }
    return structuredClone(input) as CampaignCheckpoint;
  } catch { return null; }
}
