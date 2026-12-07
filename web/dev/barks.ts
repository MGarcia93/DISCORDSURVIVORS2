import '../style.css';
import '../narrative/dialogue.css';
import './dev.css';
import { createNarrativeSession } from '../../src/narrative/narrativeSession.js';
import type { NarrativeSession } from '../../src/narrative/narrativeSession.js';
import { openDialogueScreen } from '../narrative/dialogueScreen.js';
import type { DialogueScreen } from '../narrative/dialogueScreen.js';
import { element, mountNav } from './shared.js';
import { battleBarkScene, groupBattleBarks, loadBattleBarks } from './battleBarks.js';
import type { BattleBarkEntry } from './battleBarks.js';
import { emptyStoryContext } from './storyScenes.js';

/**
 * Read-only browser for the authored combat barks. It lists the story layer's trigger
 * lines and replays one through the same narrative session and presenter as the game.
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
const playerHost = element('div', 'dialogue-dev-host');
view.append(controls, status, list, playerHost);

let entries: readonly BattleBarkEntry[] = [];
let query = '';
let current: { readonly session: NarrativeSession; readonly screen: DialogueScreen } | null = null;
let disposed = false;

function disposeCurrent(): void {
  if (!current) return;
  current.screen.dispose();
  current.session.dispose();
  current = null;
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
      const play = element('button', undefined, '▶ Play');
      play.type = 'button';
      play.addEventListener('click', () => playBark(entry));
      card.append(lines, play);
      grid.append(card);
    }
    list.append(grid);
  }
}

function playBark(entry: BattleBarkEntry): void {
  disposeCurrent();
  const scene = battleBarkScene(entry);
  const opened = createNarrativeSession(scene, emptyStoryContext);
  if (!opened.ok) { status.textContent = opened.message; return; }
  const session = opened.value;
  const screen = openDialogueScreen(playerHost, session.view(), {
    theme: 'stone',
    advance() {
      if (!current || current.session !== session) return { ok: false, message: 'Scene replaced' };
      const result = session.advance();
      if (!result.ok) return { ok: false, message: result.message };
      return { ok: true, view: result.value };
    },
    choose() { return { ok: false, message: 'Battle barks have no choices' }; },
  });
  current = { session, screen };
  status.textContent = `${entry.stepId} · ${entry.id} · ${entry.lines.length} lines`;
  playerHost.scrollIntoView({ block: 'nearest' });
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
window.addEventListener('pagehide', () => { disposed = true; disposeCurrent(); }, { once: true });
