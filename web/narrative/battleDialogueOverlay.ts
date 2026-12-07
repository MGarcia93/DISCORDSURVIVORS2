import type { BattleDialogueLine, createBattleDialogue } from '../../src/narrative/battleDialogue.js';
import { cinematicPortrait } from '../cinematicPortraits.js';
import './battleDialogue.css';

/** Visual queue only. Pausing comments never submits or blocks a combat command. */
export function openBattleDialogueOverlay(host: HTMLElement, consumer: ReturnType<typeof createBattleDialogue>,
  dock?: HTMLElement) {
  const lifetime = new AbortController();
  const panel = document.createElement('aside');
  panel.className = 'battle-comments';
  panel.dataset.testid = 'battle-comments';
  panel.setAttribute('aria-label', 'Battle comments');
  const speaker = document.createElement('strong');
  speaker.dataset.testid = 'battle-comment-speaker';
  const text = document.createElement('p');
  text.dataset.testid = 'battle-comment-text';
  const portrait = document.createElement('div');
  portrait.className = 'battle-comment-portrait';
  portrait.dataset.testid = 'battle-comment-portrait';
  portrait.setAttribute('aria-hidden', 'true');
  portrait.hidden = true;
  const copy = document.createElement('div');
  copy.className = 'battle-comment-copy';
  copy.append(speaker, text);
  const message = document.createElement('div');
  message.className = 'battle-comment-message';
  message.setAttribute('aria-live', 'polite');
  message.append(portrait, copy);
  const state = document.createElement('small');
  state.dataset.testid = 'battle-comments-state';
  const next = document.createElement('button');
  next.type = 'button'; next.textContent = 'Next comment'; next.dataset.testid = 'battle-comments-next';
  const pause = document.createElement('button');
  pause.type = 'button'; pause.dataset.testid = 'battle-comments-pause';
  panel.append(message, state, next, pause);
  const activeHost = host.matches('[data-active="true"]') ? host : host.querySelector('[data-active="true"]');
  const hud = dock ?? activeHost?.querySelector('[data-testid="battle-hud"]');
  if (hud) { hud.prepend(panel); panel.dataset.docked = 'true'; }
  else host.append(panel);
  let current: BattleDialogueLine | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  function clearTimer(): void { if (timer !== null) clearTimeout(timer); timer = null; }
  function schedule(): void {
    clearTimer();
    if (current && !consumer.isPaused() && !lifetime.signal.aborted) timer = setTimeout(() => {
      timer = null; current = null; pump();
    }, 6000);
  }
  function render(): void {
    panel.hidden = current === null && !consumer.isPaused();
    panel.dataset.kind = current?.kind ?? 'comment';
    speaker.textContent = current ? `${current.kind === 'warning' ? 'Warning · ' : ''}${current.speaker.label}` : '';
    text.textContent = current?.text ?? '';
    const face = current ? cinematicPortrait(current.speaker.label) : null;
    portrait.hidden = face === null;
    if (face) {
      portrait.style.backgroundImage = `url("${face.sheet}")`;
      portrait.style.backgroundRepeat = 'no-repeat';
      portrait.style.backgroundSize = '400% 300%';
      portrait.style.backgroundPosition = `${(face.frame.column / 3) * 100}% ${(face.frame.row / 2) * 100}%`;
    } else {
      portrait.style.backgroundImage = '';
    }
    state.textContent = consumer.isPaused() ? 'Comments paused; combat continues.' : 'Comments only — combat continues.';
    pause.textContent = consumer.isPaused() ? 'Resume comments' : 'Pause comments';
    pause.setAttribute('aria-pressed', String(consumer.isPaused()));
    next.disabled = consumer.isPaused();
  }
  function pump(): void {
    if (lifetime.signal.aborted) return;
    if (current && !consumer.canDisplay(current)) { current = null; clearTimer(); }
    if (!current && !consumer.isPaused()) { current = consumer.next(); schedule(); }
    render();
  }
  next.addEventListener('click', () => {
    if (consumer.isPaused()) return;
    clearTimer(); current = null; pump();
  }, { signal: lifetime.signal });
  pause.addEventListener('click', () => {
    if (consumer.isPaused()) consumer.resume(); else consumer.pause();
    schedule(); pump();
  }, { signal: lifetime.signal });
  pump();
  return { pump, dispose() {
    lifetime.abort(); clearTimer(); current = null; panel.remove();
  } };
}
