import type { NarrativeCastView, NarrativeLineView, NarrativeView } from '../../src/narrative/narrativeSession.js';
import {
  cinematicCharacterFor, cinematicSheet, expressionForLine, expressionFrame,
} from '../cinematicPortraits.js';
import type { CinematicCharacter, CinematicExpression, CinematicFrame } from '../cinematicPortraits.js';
import { paintSceneBackdrop } from './sceneBackdrop.js';
import type { BoardThemeName } from '../tactical/themes.js';

/**
 * Text dialogue presenter for a narrative playback read model. It renders explicit
 * speaker identity and the currently offered options, forwards user intent, and
 * owns only its DOM lifetime. Playback and campaign consequences belong elsewhere.
 */
export type NarrativeScreenResult =
  | { readonly ok: true; readonly view: NarrativeView }
  | { readonly ok: false; readonly message: string };

export interface DialogueScreenOptions {
  readonly advance: () => NarrativeScreenResult;
  readonly choose: (optionId: string) => NarrativeScreenResult;
  /** Board palette reused for the scene backdrop; it does not change the stage data. */
  readonly theme?: BoardThemeName | undefined;
  /**
   * `cinematic` owns the whole stage (painted scene + standing cast); `stage` only docks the
   * window, so a live board or any other screen stays visible behind it.
   */
  readonly presentation?: 'cinematic' | 'stage' | undefined;
}

export interface DialogueScreen {
  readonly present: (view: NarrativeView) => void;
  readonly dispose: () => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function openDialogueScreen(root: HTMLElement, initial: NarrativeView,
  options: DialogueScreenOptions): DialogueScreen {
  const cinematic = (options.presentation ?? 'cinematic') === 'cinematic';
  const section = el('section', 'dialogue-scene');
  section.dataset.testid = 'dialogue-scene';
  section.dataset.presentation = cinematic ? 'cinematic' : 'stage';
  section.setAttribute('aria-label', 'Dialogue');
  root.replaceChildren(section);
  const lifetime = new AbortController();
  let disposed = false;
  let busy = false;
  let view = initial;
  let message = '';
  const backdrop = el('canvas', 'dialogue-backdrop');
  backdrop.setAttribute('aria-hidden', 'true');
  const paintBackdrop = (): void => {
    if (!disposed && cinematic) paintSceneBackdrop(backdrop, options.theme ?? 'stone');
  };
  const resizer = new ResizeObserver(paintBackdrop);
  resizer.observe(section);

  function actionResult(action: string): NarrativeScreenResult | null {
    if (action === 'continue') return options.advance();
    if (action.startsWith('option:')) return options.choose(action.slice('option:'.length));
    return null;
  }

  interface CastEntry {
    readonly character: CinematicCharacter;
    readonly label: string;
    readonly expression: CinematicExpression;
    readonly sheet: string;
    readonly frame: CinematicFrame;
    readonly speaking: boolean;
    readonly mirrored: boolean;
  }

  /**
   * Every sheet owner in the scene, always in cast order, so nobody jumps slots when the speaker
   * changes. The right half is mirrored to face the middle: the artwork looks right, so a
   * conversation needs the other side turned around.
   */
  function castEntries(line: NarrativeLineView): CastEntry[] {
    const members: readonly NarrativeCastView[] = view.cast?.length
      ? view.cast
      : [{ id: line.speakerId, label: line.speakerLabel }];
    const ordered: { readonly character: CinematicCharacter; readonly label: string }[] = [];
    const seen = new Set<string>();
    for (const member of members) {
      const character = cinematicCharacterFor(member.label);
      if (!character || seen.has(character)) continue;
      seen.add(character);
      ordered.push({ character, label: member.label });
    }
    if (!ordered.some((entry) => entry.label === line.speakerLabel)) {
      const character = cinematicCharacterFor(line.speakerLabel);
      if (character && !seen.has(character)) ordered.push({ character, label: line.speakerLabel });
    }
    const split = ordered.length / 2;
    return ordered.map((entry, index) => {
      const speaking = entry.label === line.speakerLabel;
      const mirrored = index >= split;
      const inferred = speaking ? expressionForLine(line.text) : 'neutral';
      // Mirrored laughing frames would reverse the baked "JA JA" lettering, so they grin instead.
      const expression = mirrored && inferred === 'laughing' ? 'smug' : inferred;
      return { ...entry, speaking, mirrored, expression, sheet: cinematicSheet(entry.character),
        frame: expressionFrame(expression) };
    });
  }
  function render(): void {
    const previous = document.activeElement;
    const previousAction = previous instanceof HTMLElement && section.contains(previous) ? previous.dataset.action : undefined;
    const stageEl = el('div', 'dialogue-stage');
    if (cinematic) stageEl.append(backdrop);
    const panel = el('div', 'dialogue-panel');
    const header = el('header', 'dialogue-head');
    const title = el('h1', 'dialogue-title', view.title);
    title.dataset.testid = 'dialogue-title';
    header.append(el('p', 'dialogue-eyebrow', 'Dialogue'), title);
    panel.append(header);

    if (view.line && cinematic) {
      const entries = castEntries(view.line);
      if (entries.length) {
        const cast = el('div', 'dialogue-cast');
        cast.dataset.testid = 'dialogue-cast';
        cast.style.setProperty('--cast-count', String(entries.length));
        for (const entry of entries) {
          const figure = el('figure', 'dialogue-cast-member');
          figure.dataset.testid = entry.speaking ? 'dialogue-portrait' : 'dialogue-listener';
          figure.dataset.character = entry.character;
          figure.dataset.expression = entry.expression;
          figure.dataset.speaking = String(entry.speaking);
          figure.dataset.facing = entry.mirrored ? 'left' : 'right';
          figure.dataset.label = entry.label;
          const sheet = el('div', 'dialogue-portrait-sheet');
          sheet.setAttribute('role', 'img');
          sheet.setAttribute('aria-label', `${entry.label} portrait, ${entry.expression}`);
          sheet.style.backgroundImage = `url("${entry.sheet}")`;
          sheet.style.setProperty('--portrait-column', String(entry.frame.column));
          sheet.style.setProperty('--portrait-row', String(entry.frame.row));
          figure.append(sheet);
          cast.append(figure);
        }
        stageEl.append(cast);
      }
    }

    if (view.line) {
      const line = el('div', 'dialogue-line-block');
      const speaker = el('p', 'dialogue-speaker', view.line.speakerLabel);
      speaker.dataset.testid = 'dialogue-speaker';
      speaker.dataset.speakerId = view.line.speakerId;
      const text = el('p', 'dialogue-line', view.line.text);
      text.dataset.testid = 'dialogue-line';
      line.append(speaker, text);
      panel.append(line);
    }

    if (view.choice) {
      const choice = el('div', 'dialogue-choice');
      const prompt = el('p', 'dialogue-prompt', view.choice.prompt ?? 'Choose an option.');
      prompt.dataset.testid = 'dialogue-prompt';
      choice.append(prompt);
      const list = el('div', 'dialogue-options');
      for (const option of view.choice.options) {
        const button = el('button', 'dialogue-option', option.label);
        button.type = 'button';
        button.dataset.action = `option:${option.id}`;
        button.dataset.optionId = option.id;
        list.append(button);
      }
      choice.append(list);
      panel.append(choice);
    }

    if (view.phase === 'active') {
      const footer = el('footer', 'dialogue-footer');
      const next = el('button', 'dialogue-next', 'Continue');
      next.type = 'button';
      next.dataset.action = 'continue';
      next.dataset.testid = 'dialogue-continue';
      footer.append(next);
      if (!view.choice) {
        const skip = el('button', 'dialogue-skip', 'Skip');
        skip.type = 'button';
        skip.dataset.action = 'skip';
        skip.dataset.testid = 'dialogue-skip';
        skip.title = 'Skip to the end; this scene has no choices';
        footer.append(skip);
      }
      panel.append(footer);
    }
    if (view.phase === 'finished') {
      const end = el('p', 'dialogue-end', view.selection
        ? `Scene finished · committed option: ${view.selection.optionId}`
        : 'Scene finished');
      end.dataset.testid = 'dialogue-end';
      panel.append(end);
    }

    const alert = el('p', 'dialogue-message', message);
    alert.dataset.testid = 'dialogue-message';
    alert.setAttribute('role', 'alert');
    panel.append(alert);
    stageEl.append(panel);
    section.replaceChildren(stageEl);
    requestAnimationFrame(paintBackdrop);

    if (previousAction) {
      const target = [...section.querySelectorAll<HTMLElement>('[data-action]')]
        .find((element) => element.dataset.action === previousAction);
      target?.focus();
    }
  }

  section.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button[data-action]');
    if (!(button instanceof HTMLButtonElement) || !section.contains(button) || busy) return;
    const action = button.dataset.action;
    if (!action) return;
    if (action === 'skip') {
      if (busy || view.choice || view.phase !== 'active') return;
      busy = true;
      let result: NarrativeScreenResult | null = null;
      for (let step = 0; step < 500 && !disposed; step++) {
        if (view.phase !== 'active' || view.choice) break;
        result = options.advance();
        if (!result.ok) { message = result.message; break; }
        view = result.view;
      }
      busy = false;
      if (!disposed) render();
      return;
    }
    busy = true;
    let result: NarrativeScreenResult | null;
    try {
      result = actionResult(action);
    } catch (error) {
      busy = false;
      throw error;
    }
    if (!result) { busy = false; return; }
    if (!result.ok) {
      message = result.message;
      busy = false;
      render();
      return;
    }
    present(result.view);
  }, { signal: lifetime.signal });

  function present(next: NarrativeView): void {
    if (disposed) return;
    view = next;
    message = '';
    busy = false;
    render();
  }
  present(initial);

  return {
    present,
    dispose() {
      if (disposed) return;
      disposed = true;
      lifetime.abort();
      resizer.disconnect();
      section.remove();
    },
  };
}
