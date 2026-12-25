/**
 * Derive campaign steps from authored story documents. The document owns the graph — step order,
 * activity type and routes — while the encounter or rest content is resolved by the content layer.
 * The authored `binding` field is authoring metadata and never gates the run.
 */
import type { CampaignDefinition, CampaignReferences, StepDefinition } from '../campaign/campaignDefinition.js';
import type { Condition, Cue, StoryDocument } from '../story/storyDocument.js';
import type { StoryEvent, StoryContext, StoryPredicate, StoryScalar } from '../story/storyTypes.js';
import { createRandomState } from '../combat/random.js';
import { resolveSkillCheck } from '../combat/skillCheck.js';
import type { NarrativeChoiceOption, NarrativePredicate, NarrativeScene, NarrativeSpeaker, NarrativeStep } from '../narrative/narrativeScene.js';

export type StoryActivityType = 'combat' | 'boss' | 'rest' | 'shop' | 'exploration';
type ActivityCue = Extract<Cue, { type: 'activity' }>;

/** Non-exploration activity cues keep authored order; exploration cues are narrative markers only. */
function mainActivities(doc: StoryDocument): ActivityCue[] {
  const activities = doc.cues.filter((cue): cue is ActivityCue => cue.type === 'activity');
  const main = activities.filter((cue) => cue.activityType !== 'exploration');
  return main.length > 0 ? main : activities;
}
function activity(doc: StoryDocument): ActivityCue | undefined {
  return mainActivities(doc)[0];
}
/** Sequential activities embedded in `entry` become continuation steps (`<doc>.part2`, ...). */
function embeddedParts(doc: StoryDocument): readonly { readonly id: string; readonly activity: ActivityCue; readonly part: number }[] {
  const primary = activity(doc);
  if (doc.kind !== 'step' || !primary) return [];
  const parts: { id: string; activity: ActivityCue; part: number }[] = [];
  let index = 2;
  for (const cueId of doc.entry ?? []) {
    const cue = doc.cues.find((entry) => entry.id === cueId);
    if (!cue || cue.type !== 'activity' || cue === primary) continue;
    if (cue.activityType === 'exploration' || cue.activityType === 'rest') continue;
    parts.push({ id: `${doc.id}.part${index}`, activity: cue, part: index });
    index += 1;
  }
  return parts;
}
interface SceneOwner { readonly owner: string; readonly suffix: string; readonly rest: boolean; readonly part: number }
function splitSceneOwner(id: string): SceneOwner {
  const segments = id.split('.');
  const suffix = segments.pop() ?? '';
  let rest = false;
  let part = 1;
  if (segments.at(-1) === 'rest') { segments.pop(); rest = true; }
  const match = segments.at(-1) ? /^part(\d+)$/.exec(segments.at(-1)!) : null;
  if (match) { segments.pop(); part = Number(match[1]); }
  return { owner: segments.join('.'), suffix, rest, part };
}
function baseDocumentId(stepId: string): { readonly owner: string; readonly rest: boolean; readonly part: number } {
  const segments = stepId.split('.');
  let rest = false;
  let part = 1;
  if (segments.at(-1) === 'rest') { segments.pop(); rest = true; }
  const match = segments.at(-1) ? /^part(\d+)$/.exec(segments.at(-1)!) : null;
  if (match) { segments.pop(); part = Number(match[1]); }
  return { owner: segments.join('.'), rest, part };
}
function selectedActivity(doc: StoryDocument, rest: boolean, part = 1): ActivityCue | undefined {
  return rest
    ? doc.cues.find((cue): cue is ActivityCue => cue.type === 'activity' && cue.activityType === 'rest')
    : mainActivities(doc)[part - 1];
}
/** Entry cues rendered/collected around one sequential activity: before it, after the previous one. */
function entryCuesForActivity(document: StoryDocument, part: number, target: ActivityCue | undefined): readonly string[] {
  const entry = document.entry ?? [];
  if (!target) return entry;
  const index = entry.indexOf(target.id);
  if (index < 0) return entry;
  // Only documents with sequential entry activities bound the before-scene window.
  if (embeddedParts(document).length === 0) return entry;
  let start = 0;
  if (part > 1) {
    const previous = selectedActivity(document, false, part - 1);
    const previousIndex = previous ? entry.indexOf(previous.id) : -1;
    start = previousIndex >= 0 ? previousIndex + 1 : 0;
  }
  return entry.slice(start, index);
}

/**
 * One routed step per authored `kind: 'step'` document, in authored order. The document id is the
 * stable integration key: a combat step asks the content layer for its encounter, a rest step asks
 * for its rest definition, and scene-only documents become events.
 */
export function deriveStageSteps(
  documents: readonly StoryDocument[], options: { readonly nextStageStepId?: string | null } = {},
): readonly StepDefinition[] {
  const expanded: { readonly doc: StoryDocument; readonly id: string; readonly activity: ActivityCue | undefined }[] = [];
  for (const doc of documents.filter((entry) => entry.kind === 'step')) {
    expanded.push({ doc, id: doc.id, activity: activity(doc) });
    for (const part of embeddedParts(doc)) expanded.push({ doc, id: part.id, activity: part.activity });
  }
  return expanded.map((entry, index) => {
    const next = expanded[index + 1]?.id ?? options.nextStageStepId ?? null;
    const routes: StepDefinition['routes'] = [{ id: `${entry.id}.next`,
      target: next ? { kind: 'step' as const, id: next } : { kind: 'end' as const } }];
    const type = entry.activity?.activityType;
    const presentation = type === undefined || type === 'exploration'
      ? {} : { beforeSceneId: `${entry.id}.before`, afterSceneId: `${entry.id}.after` };
    // A specified authored binding names the content entry; a pending one falls back to the step id.
    const key = entry.activity?.binding.status === 'specified' ? entry.activity.binding.key : entry.id;
    if (type === 'combat' || type === 'boss') return { id: entry.id, type, encounterId: key, ...presentation, routes };
    if (type === 'rest') return { id: entry.id, type: 'rest', restId: key, ...presentation, routes };
    return { id: entry.id, type: 'event', eventId: `${entry.id}.event`, routes };
  });
}

export interface StageDefinitionInput {
  readonly stageId: string;
  readonly stageTitle: string;
  readonly chapterId: string;
  readonly chapterTitle: string;
  /** Narrative track for the chapter; a stage document keeps its own optional override. */
  readonly chapterMusic?: string;
  readonly contentRevision: string;
  readonly documents: readonly StoryDocument[];
  readonly nextStageStepId?: string | null;
}

/** One stage definition and its capability registries, derived from the authored documents. */
export function deriveStageDefinition(input: StageDefinitionInput): {
  readonly definition: CampaignDefinition; readonly references: CampaignReferences;
} {
  const steps = deriveStageSteps(input.documents, { nextStageStepId: input.nextStageStepId ?? null });
  const definition: CampaignDefinition = { schemaVersion: 1, id: `story-${input.stageId}`,
    contentRevision: input.contentRevision, entryStepId: steps[0]!.id,
    chapters: [{ id: input.chapterId, title: input.chapterTitle,
      ...(input.chapterMusic === undefined ? {} : { music: input.chapterMusic }),
      stages: [{ id: input.stageId, title: input.stageTitle, steps }] }] };
  const references: CampaignReferences = {
    encounters: new Set(steps.flatMap((step) => step.type === 'combat' || step.type === 'boss' ? [step.encounterId] : [])),
    events: new Set(steps.flatMap((step) => step.type === 'event' ? [step.eventId] : [])),
    rests: new Set(steps.flatMap((step) => step.type === 'rest' ? [step.restId] : [])),
    specials: new Set(), scenes: new Set(deriveStageSceneIds(input.documents)),
  };
  return { definition, references };
}

/** Scene ids an authored step document renders: an event scene, or before/after activity scenes. */
export function deriveStageSceneIds(documents: readonly StoryDocument[]): readonly string[] {
  return documents.filter((doc) => doc.kind === 'step').flatMap((doc) => {
    const entries = [{ id: doc.id, type: activity(doc)?.activityType },
      ...embeddedParts(doc).map((part) => ({ id: part.id, type: part.activity.activityType }))];
    return entries.flatMap((entry) => entry.type === undefined || entry.type === 'exploration'
      ? [`${entry.id}.event`] : [`${entry.id}.before`, `${entry.id}.after`]);
  });
}

export interface StoryCatalogLoader { load(id: string): Promise<StoryDocument> }

function predicateOf(condition: Condition | undefined): NarrativePredicate | undefined {
  if (typeof condition !== 'function') return undefined;
  // Narrative scenes carry no combat event; authored narrative conditions use the context only.
  return (context) => condition(context, { type: 'story.advanced', documentId: '', blockId: '' });
}

function sceneLines(document: StoryDocument, blocks: readonly string[],
  whenFor?: (blockId: string) => NarrativePredicate | undefined): Pick<NarrativeScene, 'cast' | 'steps'> {
  const cast = new Map<string, NarrativeSpeaker>();
  const steps: NarrativeStep[] = [];
  for (const blockId of [...new Set(blocks)]) {
    const block = document.blocks.find((entry) => entry.id === blockId);
    if (!block) throw new Error(`Missing authored block: ${blockId}`);
    let speaker: NarrativeSpeaker;
    let text: string;
    if (block.kind === 'dialogue' && block.speaker && block.text) {
      speaker = block.speaker; text = block.text;
    } else if (block.kind === 'system') {
      speaker = { id: 'system', label: 'SISTEMA' };
      text = block.lines.map((line) => line.replace(/^>\s?/, '')).join('\n').trim();
      if (text === '**SISTEMA:**') continue;
    } else if (block.kind === 'direction' || block.kind === 'text') {
      speaker = { id: 'direction', label: 'Escena' };
      text = block.lines.join('\n').replace(/^\*|\*$/g, '');
    } else continue;
    if (!text.trim()) continue;
    cast.set(speaker.id, speaker);
    const when = whenFor?.(block.id);
    steps.push({ kind: 'line', id: block.id, speakerId: speaker.id, text,
      ...(block.expression === undefined ? {} : { expression: block.expression }),
      ...(when === undefined ? {} : { when }) });
  }
  return { cast: [...cast.values()], steps };
}

/**
 * Render one authored scene: `before` and `event` follow the document entry, `after` follows the
 * first authored activity outcome. A check cue renders its first authored outcome; effects are not
 * presentation and are skipped.
 */
export class EmptyAuthoredScene extends Error {
  constructor(readonly sceneId: string) { super(`Empty authored scene: ${sceneId}`); }
}

/** Follow-up presentation for a chosen option: its authored blocks and scene/check sequence. */
export interface StoryCheckContext {
  readonly seed: string;
  readonly modifier?: number;
}
/** Party d20 modifier used when the runtime does not supply the rolling member's own bonus. */
const DEFAULT_CHECK_MODIFIER = 3;
function checkSeed(value: string): number {
  let hash = 5381;
  for (const character of value) hash = (((hash * 33) ^ character.charCodeAt(0)) >>> 0);
  return hash % 2147483647;
}
/** Deterministic per run/scene so a reload cannot reroll the same authored check. */
function checkOutcomeIndex(cue: Extract<Cue, { type: 'check' }>, context?: StoryCheckContext): number {
  if (!context) return 0;
  const random = createRandomState(checkSeed(`${context.seed}:${cue.id}`));
  if (!random.ok) return 0;
  const resolved = resolveSkillCheck({ dc: cue.dc, modifier: context.modifier ?? DEFAULT_CHECK_MODIFIER, random: random.value });
  return resolved.ok && resolved.value.success ? 0 : 1;
}

export interface StoryEffectOptions {
  /** Maps a `grantReward` parameter key (for example `potionOfVitality`) to a shared consumable id. */
  readonly consumableRewards?: Readonly<Record<string, string>>;
}

/** Story inventory facts live in persisted campaign flags under one generic namespace. */
export function storyInventoryFlag(itemId: string): string {
  return `inventory.party.items.${itemId}`;
}

const EMPTY_STORY_CONTEXT: StoryContext = {
  flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [],
};

/** Branch predicates run against the live story context plus flags collected so far. */
function branchMatches(condition: Condition | undefined, context: StoryContext | undefined,
  flags: Record<string, StoryScalar>, event: StoryEvent): boolean {
  if (typeof condition !== 'function') return false;
  const merged: StoryContext = { ...(context ?? EMPTY_STORY_CONTEXT), flags: { ...(context?.flags ?? {}), ...flags } };
  try {
    return condition(merged, event) === true;
  } catch {
    return false;
  }
}

function collectSetFlag(cue: Cue | undefined, into: Record<string, StoryScalar>): void {
  if (!cue || cue.type !== 'effect' || cue.command !== 'setFlag') return;
  const key = cue.parameters.key;
  const value = cue.parameters.value;
  if (typeof key !== 'string' || !key.trim()
    || !(value === null || typeof value === 'string' || typeof value === 'boolean'
      || (typeof value === 'number' && Number.isFinite(value)))) return;
  into[key] = value;
}

export const GOLD_REWARD_FLAG = 'reward.gold';
const CURRENCY_COPPER: Readonly<Record<string, number>> = {
  copper: 1, silver: 10, electrum: 50, gold: 100, platinum: 1000,
};

function collectGrantReward(cue: Cue, into: Record<string, StoryScalar>, options: StoryEffectOptions): void {
  if (cue.type !== 'effect' || cue.command !== 'grantReward') return;
  const itemId = cue.parameters.itemId;
  const quantity = cue.parameters.quantity;
  const amount = typeof quantity === 'number' && Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 1;
  if (typeof itemId === 'string' && itemId.trim()) into[storyInventoryFlag(itemId)] = amount;
  const rewards = options.consumableRewards ?? {};
  let goldCents = 0;
  for (const [key, value] of Object.entries(cue.parameters)) {
    const consumableId = rewards[key];
    if (consumableId && typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
      into[storyInventoryFlag(consumableId)] = value;
    }
    const rate = CURRENCY_COPPER[key];
    if (rate !== undefined && typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
      goldCents += value * rate;
    }
  }
  if (goldCents > 0) {
    const current = typeof into[GOLD_REWARD_FLAG] === 'number' ? (into[GOLD_REWARD_FLAG] as number) : 0;
    into[GOLD_REWARD_FLAG] = Math.round(current * 100 + goldCents) / 100;
  }
}

function collectCueEffects(document: StoryDocument, cueId: string, checks: StoryCheckContext | undefined,
  flags: Record<string, StoryScalar>, options: StoryEffectOptions = {},
  context?: StoryContext, event: StoryEvent = { type: 'story.advanced', documentId: '', blockId: '' }): void {
  const cue = document.cues.find((entry) => entry.id === cueId);
  if (!cue) return;
  if (cue.type === 'effect') { collectSetFlag(cue, flags); collectGrantReward(cue, flags, options); return; }
  if (cue.type === 'check') {
    const outcome = cue.outcomes[checkOutcomeIndex(cue, checks)] ?? cue.outcomes[0];
    for (const nestedId of outcome?.sequence ?? []) collectCueEffects(document, nestedId, checks, flags, options, context, event);
    return;
  }
  if (cue.type === 'branch') {
    if (typeof cue.condition !== 'function') return;
    const sequence = branchMatches(cue.condition, context, flags, event) ? cue.thenSequence : cue.elseSequence;
    for (const nestedId of sequence ?? []) collectCueEffects(document, nestedId, checks, flags, options, context, event);
  }
}
function optionEffectFlags(document: StoryDocument, optionId: string,
  checks?: StoryCheckContext, options: StoryEffectOptions = {}, context?: StoryContext,
  event: StoryEvent = { type: 'story.advanced', documentId: '', blockId: '' }): Record<string, StoryScalar> {
  const flags: Record<string, StoryScalar> = {};
  const choices = document.cues.filter((cue): cue is Extract<Cue, { type: 'choice' }> => cue.type === 'choice');
  const option = choices.flatMap((cue) => cue.options).find((entry) => entry.id === optionId);
  for (const cueId of option?.sequence ?? []) collectCueEffects(document, cueId, checks, flags, options, context, event);
  return flags;
}

/** Unconditional scene effects plus the option's sequence effects; branch-scoped effects follow their predicate. */
function sceneEffectFlags(document: StoryDocument, suffix: string, rest: boolean,
  checks?: StoryCheckContext, options: StoryEffectOptions = {}, part = 1,
  context?: StoryContext): Record<string, StoryScalar> {
  const flags: Record<string, StoryScalar> = {};
  const activityCue = selectedActivity(document, rest, part);
  if (suffix !== 'after' && !rest) {
    for (const cueId of entryCuesForActivity(document, part, activityCue)) {
      if (activityCue && cueId === activityCue.id) continue;
      collectCueEffects(document, cueId, checks, flags, options, context);
    }
  }
  if (suffix !== 'before' && activityCue) {
    for (const cueId of activityCue.outcomes?.[0]?.sequence ?? []) {
      collectCueEffects(document, cueId, checks, flags, options, context);
    }
  }
  return flags;
}

export interface StoryBattleTriggerLine {
  readonly speakerId: string;
  readonly speakerLabel: string;
  readonly text: string;
}
export interface StoryBattleTrigger {
  readonly id: string;
  readonly event: StoryEvent['type'];
  readonly condition: StoryPredicate;
  readonly lines: readonly StoryBattleTriggerLine[];
  readonly once: boolean;
  /** Story-authored setFlag effects carried by the trigger, applied at the combat result. */
  readonly effects: Readonly<Record<string, StoryScalar>>;
}
/** Story-owned bark listener input: authored trigger lines and their live predicates. */
export function createStoryTriggerLoader(catalog: StoryCatalogLoader, options: StoryEffectOptions = {}) {
  return async function loadTriggers(stepId: string): Promise<readonly StoryBattleTrigger[]> {
    const document = await catalog.load(baseDocumentId(stepId).owner);
    const triggers: StoryBattleTrigger[] = [];
    for (const cue of document.cues) {
      if (cue.type !== 'trigger' || typeof cue.condition !== 'function') continue;
      const rendered = sceneLines(document, cue.blocks);
      const lines = rendered.steps.filter((step) => step.kind === 'line').map((step) => ({
        speakerId: step.speakerId,
        speakerLabel: rendered.cast.find((speaker) => speaker.id === step.speakerId)?.label ?? step.speakerId,
        text: step.text,
      }));
      if (lines.length > 0) {
        const effects: Record<string, StoryScalar> = {};
        for (const cueId of cue.sequence ?? []) collectCueEffects(document, cueId, undefined, effects, options);
        triggers.push({ id: cue.id, event: cue.event, condition: cue.condition, lines, once: cue.once,
          effects });
      }
    }
    return triggers;
  };
}

/** Story-owned effect readers; the scene contract stays presentation-only. */
export function createStoryEffectLoader(catalog: StoryCatalogLoader, options: StoryEffectOptions = {}) {
  return {
    async scene(sceneId: string, checks?: StoryCheckContext, context?: StoryContext): Promise<Record<string, StoryScalar>> {
      const parts = splitSceneOwner(sceneId);
      if (parts.rest && parts.owner.split('.').length === 2) return {};
      return sceneEffectFlags(await catalog.load(parts.owner), parts.suffix, parts.rest, checks, options, parts.part, context);
    },
    async activity(stepId: string, checks?: StoryCheckContext, context?: StoryContext): Promise<Record<string, StoryScalar>> {
      const target = baseDocumentId(stepId);
      if (target.rest && target.owner.split('.').length === 2) return {};
      const document = await catalog.load(target.owner);
      const activity = selectedActivity(document, target.rest, target.part);
      const flags: Record<string, StoryScalar> = {};
      const event: StoryEvent = { type: 'encounter.completed', encounterId: '', outcome: 'victory' };
      for (const cueId of activity?.outcomes?.[0]?.sequence ?? []) {
        collectCueEffects(document, cueId, checks, flags, options, context, event);
      }
      return flags;
    },
    async options(sceneId: string, checks?: StoryCheckContext, context?: StoryContext): Promise<Record<string, Record<string, StoryScalar>>> {
      const document = await catalog.load(splitSceneOwner(sceneId).owner);
      const choices = document.cues.filter((cue): cue is Extract<Cue, { type: 'choice' }> => cue.type === 'choice');
      return Object.fromEntries(choices.flatMap((choice) => choice.options.map((option) =>
        [option.id, optionEffectFlags(document, option.id, checks, options, context)] as const)));
    },
  };
}

/** Follow-up presentation for a chosen option plus its authored effect payload. */
export function createChoiceOutcomeLoader(catalog: StoryCatalogLoader, options: StoryEffectOptions = {}) {
  return async function loadOutcome(sceneId: string, optionId: string, checks?: StoryCheckContext, context?: StoryContext):
  Promise<{ readonly scene: NarrativeScene; readonly effects: Record<string, StoryScalar>;
    readonly startsActivity: boolean } | undefined> {
    const document = await catalog.load(splitSceneOwner(sceneId).owner);
    const choices = document.cues.filter((cue): cue is Extract<Cue, { type: 'choice' }> => cue.type === 'choice');
    const option = choices.flatMap((cue) => cue.options).find((entry) => entry.id === optionId);
    if (!option) return undefined;
    const blocks: string[] = [...option.blocks];
    let nested: Extract<Cue, { type: 'choice' }> | undefined;
    const collect = (cueIds: readonly string[] | undefined): void => {
      for (const cueId of cueIds ?? []) {
        const cue = document.cues.find((entry) => entry.id === cueId);
        if (!cue) continue;
        if (cue.type === 'scene') blocks.push(...cue.blocks);
        else if (cue.type === 'check') {
          const outcome = cue.outcomes[checkOutcomeIndex(cue, checks)] ?? cue.outcomes[0];
          if (outcome) { blocks.push(...outcome.blocks); collect(outcome.sequence); }
        } else if (cue.type === 'branch') {
          collect(cue.thenSequence); collect(cue.elseSequence);
        } else if (cue.type === 'choice' && !nested) nested = cue;
      }
    };
    collect(option.sequence);
    const effects = optionEffectFlags(document, optionId, checks, options, context);
    const startsActivity = (cueIds: readonly string[] | undefined): boolean => (cueIds ?? []).some((cueId) => {
      const cue = document.cues.find((entry) => entry.id === cueId);
      if (!cue) return false;
      if (cue.type === 'activity') return true;
      if (cue.type === 'check') {
        const outcome = cue.outcomes[checkOutcomeIndex(cue, checks)] ?? cue.outcomes[0];
        return startsActivity(outcome?.sequence);
      }
      return false;
    });
    const order = new Map(document.blocks.map((block, index) => [block.id, index]));
    const ordered = [...new Set(blocks)].sort((left, right) => (order.get(left) ?? 0) - (order.get(right) ?? 0));
    const lines = sceneLines(document, ordered);
    const steps: NarrativeStep[] = [...lines.steps];
    const choice = nested;
    if (choice) {
      const options: NarrativeChoiceOption[] = choice.options.map((entry, index) => {
        const last = index === choice.options.length - 1;
        return last ? { id: entry.id, label: entry.label }
          : { id: entry.id, label: entry.label, when: predicateOf(entry.when) ?? (() => true) };
      });
      steps.push({ kind: 'choice', id: choice.id, choiceId: choice.id, options });
    }
    if (steps.length === 0) {
      // A silent option still carries its routed effects and whether it starts an activity.
      return { scene: { schemaVersion: 1, id: `${sceneId}.${optionId}.outcome`, title: document.title, oneShot: false,
        cast: [{ id: 'system', label: 'SISTEMA' }], steps: [] }, effects, startsActivity: startsActivity(option.sequence) };
    }
    return { scene: { schemaVersion: 1, id: `${sceneId}.${optionId}.outcome`, title: document.title, oneShot: false,
      cast: lines.cast.length > 0 ? lines.cast : [{ id: 'system', label: 'SISTEMA' }], steps },
      effects, startsActivity: startsActivity(option.sequence) };
  };
}

export function createStageSceneLoader(catalog: StoryCatalogLoader, sceneIds: readonly string[]) {
  return async function loadScene(id: string, checks?: StoryCheckContext): Promise<NarrativeScene> {
    if (!sceneIds.includes(id)) throw new Error(`Unbound story scene: ${id}`);
    const parts = splitSceneOwner(id);
    const suffix = parts.suffix;
    if (parts.rest && parts.owner.split('.').length === 2) throw new EmptyAuthoredScene(id);
    const document = await catalog.load(parts.owner);
    const whenByBlock = new Map<string, NarrativePredicate | undefined>();
    const choices: { cue: Extract<Cue, { type: 'choice' }>; when?: NarrativePredicate }[] = [];
    const pushBlocks = (blocks: readonly string[], when?: NarrativePredicate): void => {
      for (const block of blocks) if (!whenByBlock.has(block)) whenByBlock.set(block, when);
    };
    const collectCue = (cue: Cue, when?: NarrativePredicate): void => {
      if (cue.type === 'scene') pushBlocks(cue.blocks, when);
      else if (cue.type === 'check') {
        const outcome = cue.outcomes[checkOutcomeIndex(cue, checks)] ?? cue.outcomes[0];
        if (outcome) {
          pushBlocks(outcome.blocks, when);
          for (const cueId of outcome.sequence ?? []) {
            const nested = document.cues.find((entry) => entry.id === cueId);
            if (nested) collectCue(nested, when);
          }
        }
      }
      else if (cue.type === 'branch') {
        const condition = predicateOf(cue.condition);
        if (condition) {
          const thenWhen: NarrativePredicate = when ? (context) => when(context) && condition(context) : condition;
          const elseWhen: NarrativePredicate = when
            ? (context) => when(context) && !condition(context)
            : (context) => !condition(context);
          pushBlocks(cue.thenBlocks, thenWhen);
          pushBlocks(cue.elseBlocks, elseWhen);
          for (const cueId of cue.thenSequence ?? []) {
            const nested = document.cues.find((entry) => entry.id === cueId);
            if (nested) collectCue(nested, thenWhen);
          }
          for (const cueId of cue.elseSequence ?? []) {
            const nested = document.cues.find((entry) => entry.id === cueId);
            if (nested) collectCue(nested, elseWhen);
          }
        }
      } else if (cue.type === 'choice') {
        choices.push({ cue, ...(when === undefined ? {} : { when }) });
      }
    };
    const activityCue = selectedActivity(document, parts.rest, parts.part);
    if (suffix !== 'after') {
      if (parts.rest) pushBlocks(activityCue?.sourceBlocks ?? []);
      else for (const cueId of entryCuesForActivity(document, parts.part, activityCue)) {
        if (activityCue && cueId === activityCue.id) continue;
        const cue = document.cues.find((entry) => entry.id === cueId);
        if (cue) collectCue(cue);
      }
    }
    if (suffix !== 'before' && activityCue) {
      const outcome = activityCue.outcomes?.[0];
      if (!outcome) throw new EmptyAuthoredScene(id);
      pushBlocks(outcome.blocks);
      for (const cueId of outcome.sequence ?? []) {
        const cue = document.cues.find((entry) => entry.id === cueId);
        if (cue) collectCue(cue);
      }
    }
    // Presentation follows source order; conditional lines carry their own predicate.
    const order = new Map(document.blocks.map((block, index) => [block.id, index]));
    const ordered = [...whenByBlock.keys()].sort((left, right) => (order.get(left) ?? 0) - (order.get(right) ?? 0));
    const lines = sceneLines(document, ordered, (blockId) => whenByBlock.get(blockId));
    const steps: NarrativeStep[] = [...lines.steps];
    for (const entry of choices) {
      const current = entry.cue;
      const options: NarrativeChoiceOption[] = current.options.map((option, index) => {
        const last = index === current.options.length - 1;
        return last ? { id: option.id, label: option.label }
          : { id: option.id, label: option.label, when: predicateOf(option.when) ?? (() => true) };
      });
      steps.push({ kind: 'choice', id: current.id, choiceId: current.id, options,
        ...(entry.when === undefined ? {} : { when: entry.when }) });
    }
    if (steps.length === 0) throw new EmptyAuthoredScene(id);
    const cast = lines.cast.length > 0 ? lines.cast : [{ id: 'system', label: 'SISTEMA' }];
    return { schemaVersion: 1, id, title: document.title, oneShot: false, cast, steps };
  };
}
