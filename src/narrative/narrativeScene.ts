import type { StoryContext, StoryScalar } from '../story/storyTypes.js';
import { isDialogueExpression, type DialogueExpression } from './dialogueExpression.js';

/**
 * Runtime scene definitions for the narrative presenter. Development fixtures and
 * later authored bindings use these versioned objects; they are trusted application
 * data with synchronous read-only predicates, not executable save content.
 */
export type NarrativePredicate = (context: StoryContext) => boolean;

export interface NarrativeSpeaker {
  readonly id: string;
  readonly label: string;
}

export interface NarrativeLineStep {
  readonly kind: 'line';
  readonly id: string;
  readonly speakerId: string;
  readonly text: string;
  readonly expression?: DialogueExpression;
  readonly when?: NarrativePredicate;
}

export interface NarrativeLineVariant {
  readonly speakerId: string;
  readonly text: string;
  readonly expression?: DialogueExpression;
  readonly when?: NarrativePredicate;
}

export interface NarrativeVariantStep {
  readonly kind: 'variant';
  readonly id: string;
  /** Ordered variants; the last one is the unconditional fallback. */
  readonly variants: readonly NarrativeLineVariant[];
}

export interface NarrativeChoiceOption {
  readonly id: string;
  readonly label: string;
  readonly when?: NarrativePredicate;
  /** Requested campaign flags; the campaign owner validates and records them. */
  readonly flags?: Readonly<Record<string, StoryScalar>>;
}

export interface NarrativeChoiceStep {
  readonly kind: 'choice';
  readonly id: string;
  readonly choiceId: string;
  readonly prompt?: string;
  /** Conditional choice; the session skips it when the predicate is false. */
  readonly when?: NarrativePredicate;
  /** Ordered options; the last one is the unconditional fallback. */
  readonly options: readonly NarrativeChoiceOption[];
}

export type NarrativeStep = NarrativeLineStep | NarrativeVariantStep | NarrativeChoiceStep;

export interface NarrativeScene {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly title: string;
  /** One-shot scenes are consumed after their first finished playback. */
  readonly oneShot: boolean;
  readonly cast: readonly NarrativeSpeaker[];
  readonly steps: readonly NarrativeStep[];
}

export type NarrativeSceneValidation =
  | { readonly ok: true; readonly value: NarrativeScene; readonly runtimeReady: false }
  | { readonly ok: false; readonly errors: readonly string[]; readonly runtimeReady: false };

class InvalidScene extends Error {}
const fail: (path: string, message: string) => never = (path, message) => { throw new InvalidScene(`${path}: ${message}`); };

function object(input: unknown, path: string, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) fail(path, 'Expected plain object');
  const row = input as Record<string, unknown>;
  for (const key of required) if (!Object.hasOwn(row, key)) fail(`${path}.${key}`, 'Missing field');
  for (const key of Object.keys(row)) if (![...required, ...optional].includes(key)) fail(`${path}.${key}`, 'Unknown field');
  return row;
}
function text(input: unknown, path: string): string {
  if (typeof input !== 'string' || !input.trim()) fail(path, 'Expected nonempty string');
  return input;
}
function identifier(input: unknown, path: string): string {
  const value = text(input, path);
  if (!/^[a-zA-Z][a-zA-Z0-9_.-]*$/.test(value)) fail(path, 'Invalid stable ID');
  return value;
}
function entries(input: unknown, path: string): unknown[] {
  if (!Array.isArray(input) || input.length === 0) fail(path, 'Expected nonempty array');
  return input;
}
function predicate(input: unknown, path: string): NarrativePredicate {
  if (typeof input !== 'function' || input.constructor.name !== 'Function') fail(path, 'Expected synchronous condition callback');
  return input as NarrativePredicate;
}
function scalar(input: unknown, path: string): StoryScalar {
  if (input === null || typeof input === 'string' || typeof input === 'boolean') return input;
  if (typeof input === 'number' && Number.isFinite(input)) return input;
  return fail(path, 'Expected scalar flag value');
}
function scalarRecord(input: unknown, path: string): Record<string, StoryScalar> {
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) fail(path, 'Expected plain object');
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!key.trim()) fail(path, 'Expected nonempty flag names');
    scalar(value, `${path}.${key}`);
  }
  return input as Record<string, StoryScalar>;
}
function immutableCopy(input: unknown): unknown {
  if (Array.isArray(input)) return Object.freeze(input.map(immutableCopy));
  if (input && typeof input === 'object') {
    return Object.freeze(Object.fromEntries(Object.entries(input).map(([key, value]) => [key, immutableCopy(value)])));
  }
  return input;
}

/** Validates a versioned runtime scene and returns a frozen copy. Conditions are not executed here. */
export function validateNarrativeScene(input: unknown): NarrativeSceneValidation {
  try {
    const root = object(input, '$', ['schemaVersion', 'id', 'title', 'oneShot', 'cast', 'steps']);
    if (root.schemaVersion !== 1) fail('$.schemaVersion', 'Unsupported scene version');
    identifier(root.id, '$.id');
    text(root.title, '$.title');
    if (typeof root.oneShot !== 'boolean') fail('$.oneShot', 'Expected boolean');
    const cast = new Set<string>();
    for (const [index, raw] of entries(root.cast, '$.cast').entries()) {
      const path = `$.cast[${index}]`;
      const speaker = object(raw, path, ['id', 'label']);
      const speakerId = identifier(speaker.id, `${path}.id`);
      text(speaker.label, `${path}.label`);
      if (cast.has(speakerId)) fail(`${path}.id`, 'Duplicate speaker ID');
      cast.add(speakerId);
    }
    const stepIds = new Set<string>();
    const steps = entries(root.steps, '$.steps');
    const stepKind = (raw: unknown, path: string): string => {
      const kind = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).kind : undefined;
      if (kind !== 'line' && kind !== 'variant' && kind !== 'choice') fail(`${path}.kind`, 'Unsupported step kind');
      return kind;
    };
    let sawChoice = false;
    for (const [index, raw] of steps.entries()) {
      const path = `$.steps[${index}]`;
      const kind = stepKind(raw, path);
      if (sawChoice && kind !== 'choice') fail(path, 'No step may follow a choice');
      if (kind === 'choice') sawChoice = true;
      if (kind === 'line') {
        const step = object(raw, path, ['id', 'kind', 'speakerId', 'text'], ['when', 'expression']);
        const stepId = identifier(step.id, `${path}.id`);
        if (stepIds.has(stepId)) fail(`${path}.id`, 'Duplicate step ID');
        stepIds.add(stepId);
        const speakerId = identifier(step.speakerId, `${path}.speakerId`);
        if (!cast.has(speakerId)) fail(`${path}.speakerId`, 'Unknown speaker');
        text(step.text, `${path}.text`);
        if (Object.hasOwn(step, 'expression') && !isDialogueExpression(step.expression)) fail(`${path}.expression`, 'Unknown dialogue expression');
        if (Object.hasOwn(step, 'when')) predicate(step.when, `${path}.when`);
        continue;
      }
      if (kind === 'variant') {
        const step = object(raw, path, ['id', 'kind', 'variants']);
        const stepId = identifier(step.id, `${path}.id`);
        if (stepIds.has(stepId)) fail(`${path}.id`, 'Duplicate step ID');
        stepIds.add(stepId);
        const variants = entries(step.variants, `${path}.variants`);
        for (const [variantIndex, rawVariant] of variants.entries()) {
          const variantPath = `${path}.variants[${variantIndex}]`;
          const variant = object(rawVariant, variantPath, ['speakerId', 'text'], ['when', 'expression']);
          const speakerId = identifier(variant.speakerId, `${variantPath}.speakerId`);
          if (!cast.has(speakerId)) fail(`${variantPath}.speakerId`, 'Unknown speaker');
          text(variant.text, `${variantPath}.text`);
          if (Object.hasOwn(variant, 'expression') && !isDialogueExpression(variant.expression)) fail(`${variantPath}.expression`, 'Unknown dialogue expression');
          const last = variantIndex === variants.length - 1;
          if (last && Object.hasOwn(variant, 'when')) fail(variantPath, 'Unconditional variant fallback must be last');
          if (!last && !Object.hasOwn(variant, 'when')) fail(variantPath, 'Only the last variant may omit its condition');
          if (Object.hasOwn(variant, 'when')) predicate(variant.when, `${variantPath}.when`);
        }
        continue;
      }
      const step = object(raw, path, ['id', 'kind', 'choiceId', 'options'], ['prompt', 'when']);
      const stepId = identifier(step.id, `${path}.id`);
      if (stepIds.has(stepId)) fail(`${path}.id`, 'Duplicate step ID');
      stepIds.add(stepId);
      identifier(step.choiceId, `${path}.choiceId`);
      if (Object.hasOwn(step, 'prompt')) text(step.prompt, `${path}.prompt`);
      if (Object.hasOwn(step, 'when')) predicate(step.when, `${path}.when`);
      const options = entries(step.options, `${path}.options`);
      if (options.length < 2) fail(`${path}.options`, 'Expected at least two options');
      const optionIds = new Set<string>();
      for (const [optionIndex, rawOption] of options.entries()) {
        const optionPath = `${path}.options[${optionIndex}]`;
        const option = object(rawOption, optionPath, ['id', 'label'], ['when', 'flags']);
        const optionId = identifier(option.id, `${optionPath}.id`);
        if (optionIds.has(optionId)) fail(`${optionPath}.id`, 'Duplicate option ID');
        optionIds.add(optionId);
        text(option.label, `${optionPath}.label`);
        const last = optionIndex === options.length - 1;
        if (last && Object.hasOwn(option, 'when')) fail(optionPath, 'Unconditional option fallback must be last');
        if (!last && !Object.hasOwn(option, 'when')) fail(optionPath, 'Only the last option may omit its condition');
        if (Object.hasOwn(option, 'when')) predicate(option.when, `${optionPath}.when`);
        if (Object.hasOwn(option, 'flags')) scalarRecord(option.flags, `${optionPath}.flags`);
      }
    }
    return { ok: true, value: immutableCopy(input) as NarrativeScene, runtimeReady: false };
  } catch (error) {
    if (!(error instanceof InvalidScene)) throw error;
    return { ok: false, errors: [error.message], runtimeReady: false };
  }
}
