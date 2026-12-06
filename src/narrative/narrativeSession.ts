import type { StoryContext, StoryScalar } from '../story/storyTypes.js';
import type { Rejection } from '../application/events/dispatcher.js';
import { validateNarrativeScene } from './narrativeScene.js';
import type { NarrativeChoiceStep, NarrativeLineVariant, NarrativeScene, NarrativeVariantStep } from './narrativeScene.js';
import type { DialogueExpression } from './dialogueExpression.js';

/** In-memory playback ownership. It never writes campaign flags, deaths or progress. */
export type NarrativePhase = 'active' | 'awaiting-choice' | 'finished';

export interface NarrativeLineView {
  readonly id: string;
  readonly speakerId: string;
  readonly speakerLabel: string;
  readonly text: string;
  readonly expression?: DialogueExpression;
}
/** Scene cast for presentation only: it never grants a voice or a combat role. */
export interface NarrativeCastView {
  readonly id: string;
  readonly label: string;
}
export interface NarrativeOptionView {
  readonly id: string;
  readonly label: string;
}
export interface NarrativeChoiceView {
  readonly choiceId: string;
  readonly prompt?: string;
  readonly options: readonly NarrativeOptionView[];
}
export interface NarrativeSelection {
  readonly choiceId: string;
  readonly optionId: string;
}
export interface NarrativeView {
  readonly sceneId: string;
  readonly title: string;
  readonly phase: NarrativePhase;
  readonly oneShot: boolean;
  readonly cast: readonly NarrativeCastView[];
  readonly line: NarrativeLineView | null;
  readonly choice: NarrativeChoiceView | null;
  readonly selection: NarrativeSelection | null;
}
export interface NarrativeChoiceProposal {
  readonly choiceId: string;
  readonly optionId: string;
  readonly flags?: Readonly<Record<string, StoryScalar>>;
}
export interface PreparedNarrativeChoice {
  readonly proposal: NarrativeChoiceProposal;
  /** Synchronous, single-use commit. A second or superseded commit throws. */
  readonly commit: () => void;
}
export type NarrativeResult<T> = { readonly ok: true; readonly value: T } | Rejection;

export interface NarrativeSession {
  readonly view: () => NarrativeView;
  readonly advance: () => NarrativeResult<NarrativeView>;
  readonly prepareChoice: (optionId: string) => NarrativeResult<PreparedNarrativeChoice>;
  readonly dispose: () => void;
}
export interface NarrativePlayer {
  readonly open: (scene: NarrativeScene, context: StoryContext) => NarrativeResult<NarrativeSession>;
  readonly consumedScenes: () => readonly string[];
}

const reject = (code: Rejection['code'], message: string): Rejection => ({ ok: false, code, message });

function evaluate(condition: (context: StoryContext) => boolean, context: StoryContext): boolean {
  const result = condition(context);
  if (typeof result !== 'boolean') throw new Error('Nonboolean narrative condition');
  return result;
}

/** Creates one playback instance. Scene validation and one-shot policy belong to `createNarrativePlayer`. */
export function createNarrativeSession(
  scene: NarrativeScene,
  context: StoryContext,
  hooks: { readonly onConsumed?: () => void } = {},
): NarrativeResult<NarrativeSession> {
  const labels = new Map(scene.cast.map((speaker) => [speaker.id, speaker.label] as const));
  const cast: readonly NarrativeCastView[] = Object.freeze(scene.cast.map((speaker) =>
    Object.freeze({ id: speaker.id, label: speaker.label })));
  let disposed = false;
  let consumed = false;
  let selection: NarrativeSelection | null = null;
  let pendingToken = 0;
  let cursor = 0;
  let currentChoice: NarrativeChoiceStep | null = null;
  let view: NarrativeView;

  function speakerLabel(speakerId: string): string {
    const label = labels.get(speakerId);
    if (!label) throw new Error(`Unknown speaker: ${speakerId}`);
    return label;
  }
  function makeView(phase: NarrativePhase, line: NarrativeLineView | null,
    choice: NarrativeChoiceView | null): NarrativeView {
    return Object.freeze({ sceneId: scene.id, title: scene.title, phase, oneShot: scene.oneShot, cast, line, choice,
      selection: phase === 'finished' ? selection : null });
  }
  function lineView(id: string, speakerId: string, text: string, expression?: DialogueExpression): NarrativeLineView {
    return Object.freeze({ id, speakerId, speakerLabel: speakerLabel(speakerId), text,
      ...(expression === undefined ? {} : { expression }) });
  }
  function choiceView(step: NarrativeChoiceStep, options: readonly NarrativeOptionView[]): NarrativeChoiceView {
    return Object.freeze({ choiceId: step.choiceId,
      ...(step.prompt === undefined ? {} : { prompt: step.prompt }),
      options: Object.freeze([...options]) });
  }
  function pickVariant(step: NarrativeVariantStep): NarrativeLineVariant {
    for (const variant of step.variants) {
      if (variant.when === undefined || evaluate(variant.when, context)) return variant;
    }
    throw new Error('Variant fallback missing');
  }
  function markConsumed(): void {
    if (consumed || !scene.oneShot) return;
    consumed = true;
    hooks.onConsumed?.();
  }
  function resolve(start: number): NarrativeResult<{ readonly view: NarrativeView; readonly cursor: number }> {
    let index = start;
    try {
      while (index < scene.steps.length) {
        const step = scene.steps[index]!;
        if (step.kind === 'line') {
          if (step.when !== undefined && !evaluate(step.when, context)) { index++; continue; }
          return { ok: true, value: { cursor: index + 1, view: makeView('active', lineView(step.id, step.speakerId, step.text, step.expression), null) } };
        }
        if (step.kind === 'variant') {
          const variant = pickVariant(step);
          return { ok: true, value: { cursor: index + 1,
            view: makeView('active', lineView(step.id, variant.speakerId, variant.text, variant.expression), null) } };
        }
        if (step.when !== undefined && !evaluate(step.when, context)) { index++; continue; }
        const options = step.options
          .filter((option) => option.when === undefined || evaluate(option.when, context))
          .map((option) => Object.freeze({ id: option.id, label: option.label }));
        if (options.length === 0) return reject('ineligible', 'Choice has no eligible option');
        currentChoice = step;
        return { ok: true, value: { cursor: index + 1, view: makeView('awaiting-choice', null, choiceView(step, options)) } };
      }
      return { ok: true, value: { cursor: index, view: makeView('finished', null, null) } };
    } catch (error) {
      return reject('handler-failed', error instanceof Error ? error.message : 'Narrative condition failed');
    }
  }

  const initial = resolve(0);
  if (!initial.ok) return initial;
  view = initial.value.view;
  cursor = initial.value.cursor;
  if (view.phase === 'finished') markConsumed();

  return { ok: true, value: {
    view: () => view,
    advance() {
      if (disposed) return reject('disposed', 'Narrative playback is disposed');
      if (view.phase === 'awaiting-choice') return reject('ineligible', 'Choose an offered option before advancing');
      if (view.phase === 'finished') return reject('ineligible', 'Scene already finished');
      const resolved = resolve(cursor);
      if (!resolved.ok) return resolved;
      cursor = resolved.value.cursor;
      view = resolved.value.view;
      if (view.phase === 'finished') markConsumed();
      return { ok: true, value: view };
    },
    prepareChoice(optionId: string) {
      if (disposed) return reject('disposed', 'Narrative playback is disposed');
      if (view.phase !== 'awaiting-choice' || !view.choice) return reject('ineligible', 'No choice is offered');
      if (!view.choice.options.some((option) => option.id === optionId)) return reject('ineligible', 'Option is not offered');
      const step = currentChoice;
      if (!step) return reject('handler-failed', 'Missing choice declaration');
      const declared = step.options.find((option) => option.id === optionId);
      if (!declared) return reject('handler-failed', 'Missing option declaration');
      const proposal: NarrativeChoiceProposal = Object.freeze({ choiceId: step.choiceId, optionId,
        ...(declared.flags === undefined ? {} : { flags: declared.flags }) });
      const token = ++pendingToken;
      const committed: NarrativeSelection = Object.freeze({ choiceId: step.choiceId, optionId });
      return { ok: true, value: {
        proposal,
        commit() {
          if (disposed) throw new Error('Narrative playback is disposed');
          if (token !== pendingToken) throw new Error('Stale prepared narrative transition');
          pendingToken++;
          selection = committed;
          const resolved = resolve(cursor);
          if (!resolved.ok) throw new Error(resolved.message);
          cursor = resolved.value.cursor;
          view = resolved.value.view;
          if (view.phase === 'finished') markConsumed();
        },
      } };
    },
    dispose() {
      disposed = true;
    },
  } };
}

/** Owns one-shot scene consumption for one narrative player lifetime. Persistence remains a later task. */
export function createNarrativePlayer(options: { readonly consumed?: readonly string[] } = {}): NarrativePlayer {
  const consumed = new Set(options.consumed ?? []);
  return {
    open(input, context) {
      const validated = validateNarrativeScene(input);
      if (!validated.ok) return reject('invalid-command', validated.errors.join('; '));
      const scene = validated.value;
      if (scene.oneShot && consumed.has(scene.id)) return reject('ineligible', 'One-shot scene already consumed');
      return createNarrativeSession(scene, context, { onConsumed: () => { consumed.add(scene.id); } });
    },
    consumedScenes: () => [...consumed],
  };
}
