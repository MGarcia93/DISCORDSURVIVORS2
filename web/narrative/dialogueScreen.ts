import type { NarrativeCastView, NarrativeLineView, NarrativeView } from '../../src/narrative/narrativeSession.js';
import {
  cinematicCharacterFor, cinematicSheet, expressionFrame,
} from '../cinematicPortraits.js';
import type { CinematicCharacter, CinematicExpression, CinematicFrame } from '../cinematicPortraits.js';
import { paintSceneBackdrop } from './sceneBackdrop.js';
import { dialogueLocation } from './dialogueLocations.js';
import { drawBody } from '../cinematic/ds2Bodies.js';
import type { BodyId } from '../cinematic/ds2Bodies.js';
import { createStage } from '../cinematic/stage.js';
import type { StagePlan } from '../cinematic/stage.js';
import { paintStage } from '../cinematic/stagePainter.js';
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
  /** Explicit map and line-keyed choreography; the narrative session still owns speech. */
  readonly stagePlan?: StagePlan | undefined;
  /** The prologue's interstitial void is not a campaign location. */
  readonly backdrop?: 'world' | 'void' | undefined;
  readonly advance: () => NarrativeScreenResult | Promise<NarrativeScreenResult>;
  readonly choose: (optionId: string) => NarrativeScreenResult | Promise<NarrativeScreenResult>;
  /** Board palette reused for the scene backdrop; it does not change the stage data. */
  readonly theme?: BoardThemeName | undefined;
  /**
   * `cinematic` owns the whole stage (painted scene + standing cast); `stage` only docks the
   * window, so a live board or any other screen stays visible behind it.
   */
  readonly presentation?: 'cinematic' | 'stage' | undefined;
  /** Optional prologue atmosphere: drifting spores/embers behind the cast. */
  readonly motion?: 'spores' | 'embers' | 'none' | undefined;
  /** One-shot black reveal when the scene opens. */
  readonly reveal?: boolean | undefined;
  /** Optional static full-body cast for scenes without registered choreography. */
  readonly stageBodies?: readonly {
    readonly id: BodyId;
    /** Horizontal and vertical placement as a fraction of the scene. */
    readonly x: number;
    readonly y: number;
    readonly facing?: 1 | -1 | undefined;
    readonly scale?: number | undefined;
  }[] | undefined;
  /** `bodies` hides the portrait row and uses the moving full-body cast instead. */
  readonly castStyle?: 'portraits' | 'bodies' | undefined;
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
  const motion = options.motion ?? 'none';
  if (options.reveal) section.dataset.reveal = 'true';
  const motionCanvas = el('canvas', 'dialogue-motion-canvas');
  motionCanvas.setAttribute('aria-hidden', 'true');
  const bodyCanvas = el('canvas', 'dialogue-body-canvas');
  bodyCanvas.setAttribute('aria-hidden', 'true');
  const stage = cinematic && options.stagePlan ? createStage(options.stagePlan) : null;
  /** Mixed scenes keep the regular dialogue backdrop until their authored stage line. */
  const stageStartsAt = options.stagePlan?.startsAtLineId;
  let stageActive = stageStartsAt === undefined;
  let showingAction = false;
  let stageTime = 0;
  let lastStageTime: number | null = null;
  section.dataset.beat = showingAction ? 'action' : 'dialogue';
  let bodyFrame = 0;
  const motionParticles = Array.from({ length: 26 }, (_, index) => ({
    x: ((index * 37) % 97) / 97,
    y: ((index * 61) % 89) / 89,
    speed: 0.000012 + (index % 5) * 0.000004,
    sway: 0.006 + (index % 3) * 0.004,
    size: index % 4 === 0 ? 2 : 1,
  }));
  let motionFrame = 0;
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
    if (disposed || !cinematic || section.dataset.location) return;
    if (options.backdrop !== 'void') {
      paintSceneBackdrop(backdrop, options.theme ?? 'stone');
      return;
    }
    backdrop.width = Math.max(1, backdrop.clientWidth);
    backdrop.height = Math.max(1, backdrop.clientHeight);
    const ctx = backdrop.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, backdrop.width, backdrop.height);
    }
  };
  const resizer = new ResizeObserver(paintBackdrop);
  resizer.observe(section);

  function actionResult(action: string): NarrativeScreenResult | Promise<NarrativeScreenResult> | null {
    if (showingAction) return null;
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
      if (stageActive && stage?.frame.actors[member.id]?.variant === 'hidden') continue;
      const character = cinematicCharacterFor(member.label);
      if (!character || seen.has(character)) continue;
      seen.add(character);
      ordered.push({ character, label: member.label });
    }
    if (options.stagePlan && stageActive) {
      const position = (label: string): number => {
        const member = members.find((entry) => entry.label === label);
        return member ? options.stagePlan!.map.points[member.id]?.[0] ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
      };
      ordered.sort((a, b) => position(a.label) - position(b.label));
    }
    if (!ordered.some((entry) => entry.label === line.speakerLabel)) {
      const character = cinematicCharacterFor(line.speakerLabel);
      if (character && !seen.has(character)) ordered.push({ character, label: line.speakerLabel });
    }
    const split = ordered.length / 2;
    return ordered.map((entry, index) => {
      const speaking = entry.label === line.speakerLabel;
      const expression = speaking ? line.expression ?? 'neutral' : 'neutral';
      // Keep the authored laughing face and its baked "JA JA" lettering readable.
      const mirrored = index >= split && expression !== 'laughing';
      return { ...entry, speaking, mirrored, expression, sheet: cinematicSheet(entry.character),
        frame: expressionFrame(expression) };
    });
  }
  function render(): void {
    section.dataset.system = String(Boolean(stage && view.line?.speakerId === 'agent'));
    const previous = document.activeElement;
    const previousAction = previous instanceof HTMLElement && section.contains(previous) ? previous.dataset.action : undefined;
    const stageEl = el('div', 'dialogue-stage');
    const scenery = cinematic && options.backdrop !== 'void' && !(stage && stageActive)
      ? dialogueLocation(view.sceneId, view.line?.id) : undefined;
    if (scenery) section.dataset.location = scenery.location;
    else delete section.dataset.location;
    section.classList.toggle('dialogue-compact', Boolean(scenery) || (cinematic && view.sceneId === 'global.first-death'));
    if (scenery?.frame) {
      const landscape = el('div', 'dialogue-landscape');
      landscape.style.setProperty('--sheet', `url("${scenery.frame.url}")`);
      landscape.style.setProperty('--cell', scenery.frame.position);
      stageEl.append(landscape);
    }
    if (cinematic) stageEl.append(backdrop);
    if (cinematic && motion !== 'none') stageEl.append(motionCanvas);
    if (cinematic && stageActive && (options.stageBodies?.length || stage)) stageEl.append(bodyCanvas);
    if (showingAction) {
      const skipAction = el('button', 'dialogue-action-skip', 'Skip action');
      skipAction.type = 'button';
      skipAction.dataset.action = 'stage-skip';
      skipAction.dataset.testid = 'dialogue-action-skip';
      stageEl.append(skipAction);
    }
    const panel = el('div', 'dialogue-panel');
    const header = el('header', 'dialogue-head');
    const title = el('h1', 'dialogue-title', view.title);
    title.dataset.testid = 'dialogue-title';
    header.append(el('p', 'dialogue-eyebrow', 'Dialogue'), title);
    panel.append(header);

    if (view.line && cinematic && options.castStyle === 'bodies') {
      const hasBody = options.stageBodies?.some((body) => body.id === view.line!.speakerId) ?? false;
      const character = hasBody ? null : cinematicCharacterFor(view.line.speakerLabel);
      if (character) {
        const solo = el('div', 'dialogue-solo-portrait');
        solo.dataset.testid = 'dialogue-solo-portrait';
        solo.setAttribute('role', 'img');
        solo.setAttribute('aria-label', `${view.line.speakerLabel} portrait`);
        solo.style.backgroundImage = `url("${cinematicSheet(character)}")`;
        const frame = expressionFrame(view.line.expression ?? 'neutral');
        solo.style.backgroundPosition = `${(frame.column / 3) * 100}% ${(frame.row / 2) * 100}%`;
        stageEl.append(solo);
      }
    }
    if (view.line && cinematic && options.castStyle !== 'bodies') {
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

  async function runAction(action: string): Promise<void> {
    busy = true;
    let result: NarrativeScreenResult | null;
    try {
      result = await actionResult(action);
    } catch (error) {
      busy = false;
      throw error;
    }
    if (disposed) return;
    if (!result) { busy = false; return; }
    if (!result.ok) {
      message = result.message;
      busy = false;
      render();
      return;
    }
    present(result.view);
  }

  async function skipAll(): Promise<void> {
    if (busy || view.choice || view.phase !== 'active') return;
    busy = true;
    for (let step = 0; step < 500 && !disposed; step++) {
      if (view.phase !== 'active' || view.choice) break;
      let result: NarrativeScreenResult;
      try {
        result = await options.advance();
      } catch (error) {
        busy = false;
        throw error;
      }
      if (disposed) return;
      if (!result.ok) { message = result.message; break; }
      view = result.view;
    }
    busy = false;
    if (!disposed) render();
  }

  section.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button[data-action]');
    if (!(button instanceof HTMLButtonElement) || !section.contains(button) || busy) return;
    const action = button.dataset.action;
    if (!action) return;
    if (action === 'stage-skip') {
      stage?.skipAction();
      showingAction = stage?.active ?? false;
      section.dataset.beat = showingAction ? 'action' : 'dialogue';
      render();
      return;
    }
    if (action === 'skip') { void skipAll(); return; }
    void runAction(action);
  }, { signal: lifetime.signal });

  function present(next: NarrativeView): void {
    if (disposed) return;
    view = next;
    message = '';
    busy = false;
    if (next.line && stageStartsAt !== undefined && next.line.id === stageStartsAt) stageActive = true;
    if (next.line && stageActive) stage?.atLine(next.line.id);
    showingAction = stage?.active ?? false;
    section.dataset.beat = showingAction ? 'action' : 'dialogue';
    if (options.stagePlan) section.dataset.stageMap = options.stagePlan.map.id;
    render();
  }
  present(initial);

  function drawMotion(now: number): void {
    if (disposed || motion === 'none') return;
    const width = section.clientWidth;
    const height = section.clientHeight;
    if (!width || !height) { motionFrame = requestAnimationFrame(drawMotion); return; }
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    if (motionCanvas.width !== Math.round(width * ratio) || motionCanvas.height !== Math.round(height * ratio)) {
      motionCanvas.width = Math.round(width * ratio);
      motionCanvas.height = Math.round(height * ratio);
    }
    const ctx = motionCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const color = motion === 'embers' ? '#d475ff' : '#d8e79a';
    for (const particle of motionParticles) {
      const progress = (particle.y - now * particle.speed + 1) % 1;
      const x = (particle.x + Math.sin(now * 0.0006 + particle.x * 20) * particle.sway + 1) % 1;
      ctx.globalAlpha = 0.16 + (particle.size === 2 ? 0.18 : 0);
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x * width), Math.round(progress * height), particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
    motionFrame = requestAnimationFrame(drawMotion);
  }
  if (motion !== 'none') motionFrame = requestAnimationFrame(drawMotion);

  function drawBodies(now: number): void {
    const bodies = options.stageBodies;
    if (disposed || (!bodies?.length && !stage)) return;
    if (stage && options.stagePlan) {
      if (!stageActive) {
        lastStageTime = null;
        bodyFrame = requestAnimationFrame(drawBodies);
        return;
      }
      const dt = lastStageTime === null ? 0 : Math.min(0.05, Math.max(0, (now - lastStageTime) / 1000));
      lastStageTime = now;
      stageTime += dt;
      stage.tick(dt);
      paintStage(bodyCanvas, options.stagePlan.map, stage.frame, stageTime);
      if (showingAction !== stage.active || (stage.error && message !== stage.error)) {
        showingAction = stage.active;
        section.dataset.beat = showingAction ? 'action' : 'dialogue';
        if (stage.error) message = stage.error;
        render();
      }
      bodyFrame = requestAnimationFrame(drawBodies);
      return;
    }
    if (!bodies?.length) return;
    const width = section.clientWidth;
    const height = section.clientHeight;
    if (!width || !height) { bodyFrame = requestAnimationFrame(drawBodies); return; }
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    if (bodyCanvas.width !== Math.round(width * ratio) || bodyCanvas.height !== Math.round(height * ratio)) {
      bodyCanvas.width = Math.round(width * ratio);
      bodyCanvas.height = Math.round(height * ratio);
    }
    const ctx = bodyCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const speaker = view.line?.speakerId;
    bodies.forEach((body) => {
      const targetX = body.x * width;
      const targetY = body.y * height;
      ctx.globalAlpha = body.id === speaker ? 1 : 0.7;
      drawBody(ctx, body.id, targetX, targetY, {
        time: now / 1000,
        facing: body.facing ?? (targetX < width / 2 ? 1 : -1),
        moving: false,
        scale: body.scale ?? Math.min(0.95, (width * 0.95) / (bodies.length * 256)),
      });
    });
    ctx.globalAlpha = 1;
    bodyFrame = requestAnimationFrame(drawBodies);
  }
  if (options.stageBodies?.length || stage) bodyFrame = requestAnimationFrame(drawBodies);

  return {
    present,
    dispose() {
      if (disposed) return;
      disposed = true;
      lifetime.abort();
      cancelAnimationFrame(motionFrame);
      cancelAnimationFrame(bodyFrame);
      stage?.dispose();
      backdrop.style.transform = '';
      resizer.disconnect();
      section.remove();
    },
  };
}
