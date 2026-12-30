import { prologueCinematicCast } from './cast';
import type { CinematicCast } from './cast';
import { ScenePlayer } from './runtime';
import creatorDesk from './ds1/creator-desk';

/**
 * Owns one cinematic playback lifetime. Playback (which beat is current, when
 * a line ends) belongs to the vendored ScenePlayer; this file only paints it
 * and forwards manual input. No campaign state is read or written.
 */

export interface CinematicScreenOptions {
  readonly onFinish?: (status: 'completed' | 'skipped' | 'failed') => void;
  /** Authored cast for this scene; defaults to the prologue cast. */
  readonly cast?: CinematicCast;
  readonly presentation?: 'finale';
}

export interface CinematicScreen {
  readonly dispose: () => void;
}

interface Point { readonly 0: number; readonly 1: number }

const VIEW = { width: 1440, height: 748 };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function paintPortal(ctx: CanvasRenderingContext2D, x: number, y: number, state: string): void {
  if (state === 'closed') return;
  const wide = state === 'wide' || state === 'redirect' ? 1.3 : 1;
  const palette = state === 'redirect'
    ? { rim: '#b03a4a', deep: '#4a0f1c', mid: '#8c2333', glow: '#d45262', light: '#ffb3bd', core: '#f7e6c6' }
    : { rim: '#6b3fbe', deep: '#2a1355', mid: '#4a2390', glow: '#7a4fd0', light: '#c9a6ff', core: '#f2e7ff' };
  const rx = 46 * wide;
  const ry = 14 * wide;
  const ellipse = (k: number, color: string): void => {
    const ex = Math.round(rx * k);
    const ey = Math.round(ry * k);
    for (let row = -ey; row <= ey; row += 2) {
      const t = row / ey;
      const half = Math.round(ex * Math.sqrt(Math.max(0, 1 - t * t)));
      if (half <= 0) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x - half, y + row, half * 2, 2);
    }
  };
  ellipse(1, '#0b0714');
  ellipse(0.92, palette.rim);
  ellipse(0.78, '#0b0714');
  ellipse(0.7, palette.deep);
  ellipse(0.5, palette.mid);
  ellipse(0.3, palette.glow);
  ctx.fillStyle = '#0b0714';
  ctx.fillRect(x - 10, y - 3, 20, 5);
  ctx.fillStyle = palette.light;
  ctx.fillRect(x - 7, y - 3, 14, 2);
  ctx.fillStyle = palette.core;
  ctx.fillRect(x - 3, y - 3, 6, 1);
}

export function openCinematicScreen(root: HTMLElement, scene: unknown,
  options: CinematicScreenOptions = {}): CinematicScreen {
  const cast = options.cast ?? prologueCinematicCast;
  const section = el('section', 'cinematic-screen');
  section.dataset.testid = 'cinematic-screen';
  section.setAttribute('aria-label', options.presentation === 'finale' ? 'Cinemática final' : 'Prologue cinematic');
  const canvas = el('canvas', 'cinematic-canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const panel = el('div', 'cinematic-panel');
  const stage = el('div', 'cinematic-stage');
  stage.append(canvas, panel);
  section.append(stage);
  root.replaceChildren(section);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  const ctx: CanvasRenderingContext2D = context;
  const lifetime = new AbortController();

  const player = new ScenePlayer(scene, {
    characters: cast.characters,
    actions: {},
    backgrounds: { 'creator-desk': creatorDesk },
  }) as unknown as {
    status: string;
    error: string | null;
    time: number;
    fade: number;
    flash?: unknown;
    camera: { x: number; y: number; zoom: number };
    stageSize: { width: number; height: number };
    actors: Record<string, { character: string; x: number; y: number; facing: number;
      animation: string; hidden?: boolean }>;
    props: Record<string, { at: string; state: string }>;
    dialogue: { speaker: string; text: string; layout?: string } | null;
    notice: { title: string; lines: readonly string[] } | null;
    splash: { speaker: string; text: string } | null;
    scene: { stage?: { points?: Record<string, Point> } };
    tick: (dt: number) => void;
    advance: () => void;
    skip: () => void;
    cancel: () => void;
  };

  const world = document.createElement('canvas');
  world.width = player.stageSize.width;
  world.height = player.stageSize.height;
  const worldCtx = world.getContext('2d');
  if (worldCtx) {
    worldCtx.imageSmoothingEnabled = false;
    creatorDesk.draw(worldCtx, { width: world.width, height: world.height });
  }
  const points = player.scene.stage?.points ?? {};
  const stageActors = (scene as {
    stage?: { actors?: Record<string, { character?: string; at?: string }> };
  }).stage?.actors ?? {};
  const portraitSlots = Object.entries(stageActors).flatMap(([id, actor]) => {
    const character = actor.character ?? id;
    const point = actor.at ? points[actor.at] : undefined;
    if (!point) return [];
    return [{ id: character, x: point[0] }];
  }).sort((a, b) => a.x - b.x);
  const midpointX = portraitSlots.length
    ? (Math.min(...portraitSlots.map((slot) => slot.x)) + Math.max(...portraitSlots.map((slot) => slot.x))) / 2
    : 0;
  const stageMidX = portraitSlots.length
    ? portraitSlots.reduce((sum, slot) => sum + slot.x, 0) / portraitSlots.length
    : 0;

  let disposed = false;
  let finished = false;
  let endBlack = false;
  let signature = '';
  let frame = 0;
  let last = performance.now();

  function finish(status: 'completed' | 'skipped' | 'failed'): void {
    if (finished || disposed) return;
    finished = true;
    endBlack = true;
    cancelAnimationFrame(frame);
    panel.querySelectorAll('button').forEach((button) => button.remove());
    draw();
    options.onFinish?.(status);
  }

  function panelSignature(): string {
    if (player.error) return `error:${player.error}`;
    if (player.notice) return `notice:${player.notice.title}:${player.notice.lines.join('|')}`;
    if (player.splash) return `splash:${player.splash.speaker}:${player.splash.text}`;
    if (player.dialogue) return `line:${player.dialogue.speaker}:${player.dialogue.text}`;
    return `phase:${player.status}`;
  }

  function sync(force = false): void {
    const next = panelSignature();
    if (!force && next === signature) return;
    signature = next;
    panel.replaceChildren();
    panel.dataset.kind = player.notice ? 'notice' : player.dialogue ? 'dialogue' : 'idle';
    const skip = el('button', 'cinematic-skip', 'SKIP SCENE');
    skip.type = 'button';
    skip.dataset.action = 'skip';
    skip.dataset.testid = 'cinematic-skip';
    const box = el('div', 'cinematic-box');
    const actions = el('div', 'cinematic-actions');
    const nextButton = el('button', 'cinematic-next', player.error ? 'CLOSE' : 'CONTINUE');
    nextButton.type = 'button';
    nextButton.dataset.action = 'advance';
    nextButton.dataset.testid = 'cinematic-continue';

    if (player.error) {
      box.append(el('p', 'cinematic-error', `Cinematic failed: ${player.error}`));
      actions.append(nextButton);
      box.append(actions);
      panel.append(box);
      return;
    }
    if (player.notice) {
      box.dataset.kind = 'notice';
      box.append(el('p', 'cinematic-notice-title', player.notice.title));
      const list = el('div', 'cinematic-notice-lines');
      for (const line of player.notice.lines) list.append(el('p', 'cinematic-notice-line', line));
      box.append(list);
      actions.append(nextButton, skip);
      box.append(actions);
      panel.append(box);
      return;
    }
    if (player.splash) {
      box.dataset.kind = 'splash';
      box.append(el('p', 'cinematic-splash', player.splash.text));
      actions.append(nextButton, skip);
      box.append(actions);
      panel.append(box);
      return;
    }
    if (player.dialogue) {
      box.dataset.kind = 'line';
      const portraits = el('div', 'cinematic-portraits');
      portraits.dataset.testid = 'cinematic-portraits';
      portraits.style.setProperty('--portrait-count', String(Math.max(1, portraitSlots.length)));
      for (const slot of options.presentation === 'finale' ? [] : portraitSlots) {
        const entry = cast.entries.find((item) => item.id === slot.id);
        if (!entry) continue;
        const figure = el('figure', 'cinematic-portrait');
        figure.dataset.character = entry.id;
        figure.dataset.speaking = String(entry.id === player.dialogue.speaker);
        figure.dataset.mirrored = String(slot.x > midpointX);
        const image = el('img', 'cinematic-portrait-image');
        image.src = cast.portraits.get(entry.id) ?? '';
        image.alt = entry.label;
        figure.append(image);
        portraits.append(figure);
      }
      const speaker = el('p', 'cinematic-speaker', cast.labels.get(player.dialogue.speaker) ?? player.dialogue.speaker);
      speaker.dataset.speakerId = player.dialogue.speaker;
      const text = el('p', 'cinematic-line', player.dialogue.text);
      text.dataset.testid = 'cinematic-line';
      actions.append(nextButton, skip);
      box.append(speaker, text, actions);
      if (options.presentation === 'finale') panel.append(box);
      else panel.append(portraits, box);
      return;
    }
    panel.append(skip);
  }

  function act(action: string): void {
    if (disposed || finished) return;
    if (action === 'skip') {
      player.skip();
      finish('skipped');
      return;
    }
    if (player.error) {
      finish('failed');
      return;
    }
    if (!player.dialogue && !player.notice && !player.splash) return;
    player.advance();
    sync(true);
    if (player.status === 'completed') finish('completed');
    else if (player.status === 'failed') finish('failed');
  }

  panel.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button[data-action]');
    if (!(button instanceof HTMLButtonElement)) return;
    act(button.dataset.action ?? '');
  }, { signal: lifetime.signal });

  document.addEventListener('keydown', (event) => {
    if (disposed || event.repeat) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      act('advance');
    } else if (event.key === 'Escape') {
      act('skip');
    }
  }, { signal: lifetime.signal });

  function draw(): void {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.fillStyle = '#08060f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(player.camera.zoom, player.camera.zoom);
    ctx.translate(-player.camera.x, -player.camera.y);
    ctx.imageSmoothingEnabled = false;
    if (worldCtx) ctx.drawImage(world, 0, 0);
    for (const [id, prop] of Object.entries(player.props)) {
      if (id !== 'portal') continue;
      const point = points[prop.at];
      if (point) paintPortal(ctx, point[0], point[1], prop.state);
    }
    const actors = Object.entries(player.actors)
      .filter(([, actor]) => !actor.hidden)
      .sort(([, a], [, b]) => a.y - b.y);
    for (const [, actor] of actors) {
      const drawActor = cast.drawers.get(actor.character);
      if (!drawActor) continue;
      drawActor(ctx, actor.x, actor.y, {
        scale: 2, moving: actor.animation === 'walk', time: player.time,
        facing: actor.animation === 'walk' ? actor.facing : actor.x > stageMidX ? -1 : 1,
      });
    }
    ctx.restore();
    if (player.fade > 0 || endBlack) {
      ctx.save();
      ctx.globalAlpha = endBlack ? 1 : player.fade;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.restore();
    }
    if (options.presentation === 'finale' && player.flash && !endBlack) {
      ctx.fillStyle = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? '#ffffff22' : '#ffffff';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function loop(now: number): void {
    if (disposed || finished) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    player.tick(dt);
    draw();
    sync();
    if (player.status === 'completed') { finish('completed'); return; }
    if (player.status === 'failed') { finish('failed'); return; }
    frame = requestAnimationFrame(loop);
  }

  draw();
  sync(true);
  frame = requestAnimationFrame(loop);

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      lifetime.abort();
      try { player.cancel(); } catch { /* Lifetime is already gone. */ }
      section.remove();
    },
  };
}
