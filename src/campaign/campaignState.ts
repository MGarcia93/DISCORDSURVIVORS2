import { validateCampaignDefinition } from './campaignDefinition.js';
import { validateCampaignCheckpoint } from './campaignCheckpoint.js';
import type { CampaignCheckpoint } from './campaignCheckpoint.js';
import type { ActivityMethod, CampaignReferences, CampaignRouteContext, CampaignScalar, EncounterSetupPatch, StepDefinition } from './campaignDefinition.js';
import { resolveEncounterSetup } from './campaignDefinition.js';
import type { CommandHandler, FactDraft, PreparedTransition, Rejection } from '../application/events/dispatcher.js';

export type { ActivityMethod } from './campaignDefinition.js';
export interface CampaignDeath { readonly memberId: string; readonly sheetId: string; readonly encounterId?: string }
export interface CampaignActivity {
  readonly id: string; readonly nodeId: string; readonly kind: StepDefinition['type']; readonly definitionId: string;
  /** Battle setup patch resolved from this step's rules and the authored state at start. */
  readonly encounterSetup?: EncounterSetupPatch;
}
interface RevisionRequest { readonly instanceId: string; readonly expectedRevision: number }
export interface ActivityResultRequest extends RevisionRequest {
  readonly activityInstanceId: string; readonly method: ActivityMethod; readonly deaths?: readonly CampaignDeath[];
  /** Authored scene effects resolved with this completion; merged before route evaluation. */
  readonly flags?: Readonly<Record<string, CampaignScalar>>;
}
export interface CampaignChoiceRequest extends RevisionRequest {
  readonly choiceId: string; readonly optionId: string; readonly flags?: Readonly<Record<string, CampaignScalar>>;
}
export type CampaignCommands = {
  'activity.start': { readonly nodeId: string };
  'choice.resolve': { readonly choiceId: string; readonly optionId: string;
    readonly flags?: Readonly<Record<string, CampaignScalar>> };
  'activity.resolve': { readonly activityInstanceId: string; readonly method: ActivityMethod;
    readonly deaths?: readonly CampaignDeath[]; readonly flags?: Readonly<Record<string, CampaignScalar>> };
};
export type CampaignEvents = {
  'activity.started': { readonly nodeId: string; readonly activityInstanceId: string;
    readonly kind: StepDefinition['type']; readonly definitionId: string; readonly setup?: EncounterSetupPatch };
  'activity.completed': { readonly nodeId: string; readonly activityInstanceId: string; readonly result: ActivityMethod };
  'stage.entered': { readonly stageId: string };
  'stage.completed': { readonly stageId: string };
  'campaign.completed': { readonly campaignId: string };
  'campaign.defeated': { readonly campaignId: string; readonly activityInstanceId: string };
  'dialogue.requested': { readonly reason: 'defeat'; readonly campaignId: string; readonly activityInstanceId: string };
  'choice.resolved': { readonly choiceId: string; readonly optionId: string };
  'sheet.died': CampaignDeath;
};
export type NodeStatus = 'pending' | 'available' | 'active' | 'resolved' | 'skipped' | 'failed';
export interface CampaignView {
  readonly instanceId: string; readonly campaignId: string; readonly contentRevision: string; readonly revision: number;
  readonly phase: 'ready' | 'active' | 'completed' | 'defeated';
  readonly currentStepId: string; readonly availableStepId: string | null;
  readonly chapterId: string; readonly stageId: string; readonly activeActivity: CampaignActivity | null;
  readonly nodes: Readonly<Record<string, NodeStatus>>;
  readonly resolutions: readonly { readonly stepId: string; readonly method: ActivityMethod }[];
  readonly choices: Readonly<Record<string, string | undefined>>;
  readonly flags: Readonly<Record<string, CampaignScalar | undefined>>;
  readonly deaths: readonly CampaignDeath[];
  readonly enteredStageIds: readonly string[]; readonly completedStageIds: readonly string[];
  readonly pendingDialogue: { readonly reason: 'defeat'; readonly activityInstanceId: string } | null;
}
export interface CampaignOwner {
  readonly view: () => CampaignView;
  readonly checkpoint: () => CampaignCheckpoint | null;
  readonly startHandler: CommandHandler<CampaignCommands, CampaignEvents, 'activity.start'>;
  /** Trusted capability-coordinator port, deliberately not a UI completion command. */
  readonly prepareResult: (request: ActivityResultRequest) => PreparedTransition<CampaignEvents> | Rejection;
  /** T7 validates the offered option before coordinating this owner proposal with its cursor. */
  readonly prepareChoice: (request: CampaignChoiceRequest) => PreparedTransition<CampaignEvents> | Rejection;
}
export type CampaignCreationResult =
  | { readonly ok: true; readonly value: CampaignOwner }
  | { readonly ok: false; readonly error: { readonly code: 'invalid-campaign'; readonly path: string; readonly message: string } };

function text(value: unknown): value is string { return typeof value === 'string' && value.trim().length > 0; }
function shape(value: unknown, required: readonly string[], optional: readonly string[] = []): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && required.every((key) => Object.hasOwn(value, key))
    && Object.keys(value).every((key) => required.includes(key) || optional.includes(key));
}
function reject(code: Rejection['code'], message: string): Rejection { return { ok: false, code, message }; }
function seal<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) seal(child);
    Object.freeze(value);
  }
  return value;
}
function dictionary<T>(source: Readonly<Record<string, T>> = {}): Record<string, T> {
  return Object.assign(Object.create(null) as Record<string, T>, source);
}

/** Creates a new or validated boundary owner; never initializes resources or replays authored callbacks. */
export function createCampaign(input: unknown, references: CampaignReferences, options: { readonly instanceId: string; readonly checkpoint?: unknown; readonly audioIds?: ReadonlySet<string> }): CampaignCreationResult {
  const validated = validateCampaignDefinition(input, references, options.audioIds);
  if (!validated.ok) return validated;
  if (!text(options.instanceId)) return { ok: false, error: { code: 'invalid-campaign', path: '$.instanceId', message: 'Expected run instance ID' } };
  const definition = validated.value;
  const entries = new Map<string, { step: StepDefinition; stageId: string; chapterId: string }>();
  for (const chapter of definition.chapters) for (const stage of chapter.stages) for (const step of stage.steps) {
    entries.set(step.id, { step, stageId: stage.id, chapterId: chapter.id });
  }
  const first = entries.get(definition.entryStepId)!;
  const nodes = dictionary<NodeStatus>();
  for (const id of entries.keys()) nodes[id] = id === definition.entryStepId ? 'available' : 'pending';
  let state: CampaignView = seal({ instanceId: options.instanceId, campaignId: definition.id,
    contentRevision: definition.contentRevision, revision: 0, phase: 'ready', currentStepId: definition.entryStepId,
    availableStepId: definition.entryStepId, chapterId: first.chapterId, stageId: first.stageId, activeActivity: null,
    nodes, resolutions: [], choices: dictionary<string>(), flags: dictionary<CampaignScalar>(), deaths: [],
    enteredStageIds: [], completedStageIds: [], pendingDialogue: null });
  let activityCounter = 0;
  if (options.checkpoint !== undefined) {
    const restored = validateCampaignCheckpoint(options.checkpoint, definition, options.instanceId);
    if (!restored) return { ok: false, error: { code: 'invalid-campaign', path: '$.checkpoint', message: 'Invalid campaign checkpoint' } };
    state = seal(restored.view);
    activityCounter = restored.activityCounter;
  }
  function guard(request: RevisionRequest): Rejection | null {
    if (request.instanceId !== state.instanceId) return reject('stale-target', 'Wrong campaign run');
    if (request.expectedRevision !== state.revision) return reject('stale-revision', 'Campaign revision has changed');
    if (!Number.isSafeInteger(state.revision + 1)) return reject('ineligible', 'Campaign revision limit reached');
    if (state.phase === 'completed' || state.phase === 'defeated') return reject('ineligible', 'Campaign run has ended');
    return null;
  }
  function fact<K extends keyof CampaignEvents>(type: K, payload: CampaignEvents[K], nextRevision: number,
    activityInstanceId?: string): FactDraft<CampaignEvents> {
    return { type, payload, owner: 'campaign', instanceId: state.instanceId, revision: nextRevision,
      ...(activityInstanceId ? { activityInstanceId } : {}) } as FactDraft<CampaignEvents>;
  }
  function transition(next: CampaignView, facts: readonly FactDraft<CampaignEvents>[], nextCounter = activityCounter): PreparedTransition<CampaignEvents> {
    const previous = state;
    const sealed = seal(next);
    return { ok: true, revision: sealed.revision, facts, commit: () => {
      if (state !== previous) throw new Error('Stale prepared campaign transition');
      state = sealed; activityCounter = nextCounter;
    } };
  }
  const startHandler: CampaignOwner['startHandler'] = {
    owner: 'campaign', currentRevision: (id) => id === state.instanceId ? state.revision : undefined,
    prepare: (command) => {
      const invalid = guard({ instanceId: command.target.instanceId, expectedRevision: command.target.expectedRevision });
      if (invalid) return invalid;
      if (!shape(command.payload, ['nodeId']) || !text(command.payload.nodeId)) return reject('invalid-command', 'Expected node ID');
      if (state.phase !== 'ready' || state.availableStepId !== command.payload.nodeId) return reject('ineligible', 'Node is not available');
      const { step } = entries.get(command.payload.nodeId)!;
      const definitionId = 'encounterId' in step ? step.encounterId
        : 'eventId' in step ? step.eventId : 'restId' in step ? step.restId : step.activityId;
      let encounterSetup: EncounterSetupPatch | null = null;
      if ('encounterId' in step && step.encounterRules) {
        try {
          encounterSetup = resolveEncounterSetup(step.encounterRules, seal({ flags: state.flags, choices: state.choices,
            deadSheetIds: state.deaths.map((death) => death.sheetId) }));
        } catch { return reject('handler-failed', 'Encounter rule predicate failed; campaign state unchanged'); }
      }
      const nextRevision = state.revision + 1;
      const activity: CampaignActivity = { id: `${state.instanceId}.activity.${activityCounter + 1}`,
        nodeId: step.id, kind: step.type, definitionId, ...(encounterSetup ? { encounterSetup } : {}) };
      const entered = !state.enteredStageIds.includes(state.stageId);
      const facts: FactDraft<CampaignEvents>[] = entered ? [fact('stage.entered', { stageId: state.stageId }, nextRevision, activity.id)] : [];
      facts.push(fact('activity.started', { nodeId: step.id, activityInstanceId: activity.id, kind: activity.kind, definitionId,
        ...(encounterSetup ? { setup: encounterSetup } : {}) }, nextRevision, activity.id));
      return transition({ ...state, revision: nextRevision, phase: 'active', availableStepId: null, activeActivity: activity,
        nodes: { ...state.nodes, [step.id]: 'active' },
        enteredStageIds: entered ? [...state.enteredStageIds, state.stageId] : state.enteredStageIds }, facts, activityCounter + 1);
    },
  };
  function prepareChoice(request: CampaignChoiceRequest): PreparedTransition<CampaignEvents> | Rejection {
    if (!shape(request, ['instanceId', 'expectedRevision', 'choiceId', 'optionId'], ['flags'])
      || !text(request.choiceId) || !text(request.optionId)) return reject('invalid-command', 'Expected choice and option identities');
    const invalid = guard(request);
    if (invalid) return invalid;
    if (state.phase !== 'active') return reject('ineligible', 'No activity offers a choice');
    if (Object.hasOwn(state.choices, request.choiceId)) return reject('ineligible', 'Choice already committed');
    if (Object.hasOwn(request, 'flags') && (!request.flags || typeof request.flags !== 'object' || Array.isArray(request.flags))) {
      return reject('invalid-command', 'Expected flag values');
    }
    const flags = dictionary(state.flags);
    for (const [key, value] of Object.entries(request.flags ?? {})) {
      if (!text(key) || !(value === null || typeof value === 'string' || typeof value === 'boolean'
        || (typeof value === 'number' && Number.isFinite(value)))) return reject('invalid-command', 'Expected finite scalar flags');
      flags[key] = value;
    }
    const choices = dictionary(state.choices); choices[request.choiceId] = request.optionId;
    const nextRevision = state.revision + 1;
    return transition({ ...state, revision: nextRevision, flags, choices }, [fact('choice.resolved', {
      choiceId: request.choiceId, optionId: request.optionId }, nextRevision, state.activeActivity!.id)]);
  }
  function prepareResult(request: ActivityResultRequest): PreparedTransition<CampaignEvents> | Rejection {
    if (!shape(request, ['instanceId', 'expectedRevision', 'activityInstanceId', 'method'], ['deaths', 'flags'])) {
      return reject('invalid-command', 'Expected activity result');
    }
    const invalid = guard(request);
    if (invalid) return invalid;
    const activity = state.activeActivity;
    if (state.phase !== 'active' || !activity || activity.id !== request.activityInstanceId) return reject('stale-target', 'Activity is not current');
    const combat = activity.kind === 'combat' || activity.kind === 'boss';
    if (!(combat ? ['victory', 'defeat', 'negotiated', 'escaped'] : ['completed']).includes(request.method)) {
      return reject('ineligible', 'Result does not match the activity capability');
    }
    if (Object.hasOwn(request, 'deaths') && (!combat || !Array.isArray(request.deaths))) return reject('invalid-command', 'Expected confirmed combat deaths');
    const deaths = [...state.deaths]; const added: CampaignDeath[] = []; const batch = new Set<string>();
    for (const death of request.deaths ?? []) {
      if (!shape(death, ['memberId', 'sheetId'], ['encounterId']) || !text(death.memberId) || !text(death.sheetId)
        || (Object.hasOwn(death, 'encounterId') && !text(death.encounterId)) || batch.has(death.sheetId)) {
        return reject('invalid-command', 'Expected unique confirmed sheet identities');
      }
      batch.add(death.sheetId);
      const existing = deaths.find((entry) => entry.sheetId === death.sheetId);
      if (existing && existing.memberId !== death.memberId) return reject('invalid-command', 'Sheet identity conflicts with prior death');
      if (existing && death.encounterId !== undefined && existing.encounterId !== death.encounterId) {
        return reject('invalid-command', 'Encounter provenance conflicts with prior death');
      }
      if (!existing) { const copied = { ...death }; deaths.push(copied); added.push(copied); }
    }
    const flags = dictionary(state.flags);
    if (Object.hasOwn(request, 'flags')) {
      if (!request.flags || typeof request.flags !== 'object' || Array.isArray(request.flags)) {
        return reject('invalid-command', 'Expected an object of scalar flags');
      }
      for (const [key, value] of Object.entries(request.flags)) {
        if (!text(key) || !(value === null || typeof value === 'string' || typeof value === 'boolean'
          || (typeof value === 'number' && Number.isFinite(value)))) return reject('invalid-command', 'Expected finite scalar flags');
        flags[key] = value;
      }
    }
    const nextRevision = state.revision + 1;
    const facts: FactDraft<CampaignEvents>[] = added.map((death) => fact('sheet.died', death, nextRevision, activity.id));
    facts.push(fact('activity.completed', { nodeId: activity.nodeId, activityInstanceId: activity.id, result: request.method }, nextRevision, activity.id));
    if (request.method === 'defeat') {
      facts.push(fact('campaign.defeated', { campaignId: state.campaignId, activityInstanceId: activity.id }, nextRevision, activity.id),
        fact('dialogue.requested', { reason: 'defeat', campaignId: state.campaignId, activityInstanceId: activity.id }, nextRevision, activity.id));
      return transition({ ...state, revision: nextRevision, phase: 'defeated', activeActivity: null, availableStepId: null,
        nodes: { ...state.nodes, [activity.nodeId]: 'failed' }, deaths,
        pendingDialogue: { reason: 'defeat', activityInstanceId: activity.id } }, facts);
    }
    let targetId: string | null = null;
    const context: CampaignRouteContext = seal({ flags, choices: state.choices,
      deadSheetIds: deaths.map((death) => death.sheetId), method: request.method });
    try {
      for (const route of entries.get(activity.nodeId)!.step.routes) {
        const matches: unknown = route.when ? route.when(context) : true;
        if (typeof matches !== 'boolean') { void Promise.resolve(matches).catch(() => {}); throw new Error('Nonboolean route predicate'); }
        if (matches) { targetId = route.target.kind === 'step' ? route.target.id : null; break; }
      }
    } catch { return reject('handler-failed', 'Route predicate failed; campaign state unchanged'); }
    const reachable = new Set<string>(); const pending = targetId ? [targetId] : [];
    while (pending.length) {
      const id = pending.pop()!;
      if (reachable.has(id)) continue;
      reachable.add(id);
      for (const route of entries.get(id)!.step.routes) if (route.target.kind === 'step') pending.push(route.target.id);
    }
    const nextNodes = dictionary(state.nodes); nextNodes[activity.nodeId] = 'resolved';
    for (const [id, status] of Object.entries(nextNodes)) if (status === 'pending' && !reachable.has(id)) nextNodes[id] = 'skipped';
    if (targetId) nextNodes[targetId] = 'available';
    const completedStageIds = [...state.completedStageIds];
    for (const chapter of definition.chapters) for (const stage of chapter.stages) {
      if (!completedStageIds.includes(stage.id) && stage.steps.some((step) => nextNodes[step.id] === 'resolved')
        && stage.steps.every((step) => nextNodes[step.id] === 'resolved' || nextNodes[step.id] === 'skipped')) {
        completedStageIds.push(stage.id); facts.push(fact('stage.completed', { stageId: stage.id }, nextRevision, activity.id));
      }
    }
    const target = targetId ? entries.get(targetId)! : null;
    const enteredStageIds = [...state.enteredStageIds];
    if (target && target.stageId !== state.stageId) {
      facts.push(fact('stage.entered', { stageId: target.stageId }, nextRevision, activity.id));
      if (!enteredStageIds.includes(target.stageId)) enteredStageIds.push(target.stageId);
    }
    if (!target) facts.push(fact('campaign.completed', { campaignId: state.campaignId }, nextRevision, activity.id));
    return transition({ ...state, flags, revision: nextRevision, phase: target ? 'ready' : 'completed', activeActivity: null,
      availableStepId: targetId, currentStepId: targetId ?? activity.nodeId, chapterId: target?.chapterId ?? state.chapterId,
      stageId: target?.stageId ?? state.stageId, nodes: nextNodes, deaths, enteredStageIds, completedStageIds,
      resolutions: [...state.resolutions, { stepId: activity.nodeId, method: request.method }] }, facts);
  }
  return { ok: true, value: { view: () => state,
    checkpoint: () => state.phase === 'active' ? null : structuredClone({ view: state, activityCounter }),
    startHandler, prepareChoice, prepareResult } };
}
