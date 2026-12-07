import '../style.css';
import './dev.css';
import { openBattleDialogueOverlay } from '../narrative/battleDialogueOverlay.js';
import type { BattleDialogueLine, createBattleDialogue } from '../../src/narrative/battleDialogue.js';
import { element, mountNav } from './shared.js';
import { groupBattleBarks, loadBattleBarks } from './battleBarks.js';
import type { BattleBarkEntry } from './battleBarks.js';

/**
 * Read-only browser for the authored combat barks. Each bark is shown the way the game
 * shows it: as an in-battle comment docked in the battle HUD, never as a scene.
 */
const view = document.querySelector<HTMLElement>('#view');
if (!view) throw new Error('Missing #view');
mountNav('barks');

const controls = element('div', 'filters');
const search = element('input');
search.type = 'search';
search.placeholder = 'filter by trigger, step, event or line';
const count = element('span', 'note', 'Indexing the authored combat barks…');
const status = element('p', 'note', 'Indexing the authored combat barks…');
status.dataset.testid = 'barks-status';
const list = element('div', 'bark-list');

const preview = element('section', 'bark-battle-preview');
preview.dataset.active = 'true';
const previewBar = element('div', 'bark-battle-bar');
const previewTrigger = element('span', 'note', 'Pick a bark to see its in-battle comment.');
previewBar.append(element('span', 'note', 'Battle preview'), previewTrigger);
const board = element('div', 'bark-battle-board');
board.setAttribute('aria-hidden', 'true');
const hud = element('div', 'bark-battle-hud');
hud.dataset.testid = 'battle-hud';
preview.append(previewBar, board, hud);
view.append(controls, status, list, preview);

let entries: readonly BattleBarkEntry[] = [];
let query = '';
let overlay: ReturnType<typeof openBattleDialogueOverlay> | null = null;
let disposed = false;

type BattleConsumer = ReturnType<typeof createBattleDialogue>;

/** Feeds one authored trigger's lines through the real battle-comment consumer shape. */
function barkConsumer(entry: BattleBarkEntry): BattleConsumer {
  const queue: BattleDialogueLine[] = entry.lines.map((line, index) => ({
    ruleId: entry.id,
    eventId: `${entry.id}.dev.${index}`,
    encounterId: 'dev-preview',
    speaker: { memberId: line.speakerId, label: line.speakerLabel },
    text: line.text,
    kind: 'comment',
  }));
  let paused = false;
  return {
    begin() { /* the preview owns its own scope */ },
    accept() { return 0; },
    next() { return paused ? null : queue.shift() ?? null; },
    canDisplay() { return true; },
    pendingCount: () => queue.length,
    pause() { paused = true; },
    resume() { paused = false; },
    isPaused: () => paused,
    end() { queue.length = 0; },
    dispose() { queue.length = 0; },
  };
}

function disposeOverlay(): void {
  overlay?.dispose();
  overlay = null;
}

function matches(entry: BattleBarkEntry, needle: string): boolean {
  if (!needle) return true;
  const haystack = [entry.id, entry.stepId, entry.event, ...entry.lines.flatMap((line) => [line.speakerLabel, line.text])]
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}

function renderList(): void {
  list.replaceChildren();
  const needle = query.trim().toLowerCase();
  const filtered = entries.filter((entry) => matches(entry, needle));
  if (filtered.length === 0) {
    list.append(element('p', 'note', 'Nothing matches.'));
    return;
  }
  for (const group of groupBattleBarks(filtered)) {
    list.append(element('h3', undefined, group.label));
    const grid = element('div', 'bark-grid');
    for (const entry of group.barks) {
      const card = element('article', 'bark-card');
      card.dataset.trigger = entry.id;
      card.append(element('h4', undefined, entry.stepId),
        element('p', 'note', `${entry.event}${entry.once ? ' · once' : ''} · ${entry.lines.length} lines`));
      const lines = element('ol', 'bark-lines');
      for (const line of entry.lines) lines.append(element('li', undefined, `${line.speakerLabel}: ${line.text}`));
      const play = element('button', undefined, '▶ Play in battle');
      play.type = 'button';
      play.addEventListener('click', () => playBark(entry));
      card.append(lines, play);
      grid.append(card);
    }
    list.append(grid);
  }
}

function playBark(entry: BattleBarkEntry): void {
  disposeOverlay();
  previewTrigger.textContent = `${entry.stepId} · ${entry.event} · ${entry.lines.length} lines`;
  overlay = openBattleDialogueOverlay(preview, barkConsumer(entry));
  preview.scrollIntoView({ block: 'nearest' });
}

async function start(): Promise<void> {
  entries = await loadBattleBarks();
  if (disposed) return;
  const lineCount = entries.reduce((total, entry) => total + entry.lines.length, 0);
  status.textContent = `${entries.length} authored combat barks · ${lineCount} lines`;
  count.textContent = `${entries.length} triggers`;
  controls.append(search, count);
  search.addEventListener('input', () => { query = search.value; renderList(); });
  renderList();
}

void start();
window.addEventListener('pagehide', () => { disposed = true; disposeOverlay(); }, { once: true });
