import type { NarrativeView } from '../../src/narrative/narrativeSession.js';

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
  const section = el('section', 'dialogue-scene');
  section.dataset.testid = 'dialogue-scene';
  section.setAttribute('aria-label', 'Dialogue');
  root.replaceChildren(section);
  const lifetime = new AbortController();
  let disposed = false;
  let busy = false;
  let view = initial;
  let message = '';

  function actionResult(action: string): NarrativeScreenResult | null {
    if (action === 'continue') return options.advance();
    if (action.startsWith('option:')) return options.choose(action.slice('option:'.length));
    return null;
  }
  function render(): void {
    const previous = document.activeElement;
    const previousAction = previous instanceof HTMLElement && section.contains(previous) ? previous.dataset.action : undefined;
    const panel = el('div', 'dialogue-panel');
    const header = el('header', 'dialogue-head');
    const title = el('h1', 'dialogue-title', view.title);
    title.dataset.testid = 'dialogue-title';
    header.append(el('p', 'dialogue-eyebrow', 'Dialogue'), title);
    panel.append(header);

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
    section.replaceChildren(panel);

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
      section.remove();
    },
  };
}
