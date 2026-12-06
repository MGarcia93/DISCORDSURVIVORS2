import '../style.css';
import '../narrative/dialogue.css';
import './dev.css';
import { createNarrativeSession } from '../../src/narrative/narrativeSession.js';
import type { NarrativeSession } from '../../src/narrative/narrativeSession.js';
import { openDialogueScreen } from '../narrative/dialogueScreen.js';
import type { DialogueScreen } from '../narrative/dialogueScreen.js';
import { EmptyAuthoredScene } from '../../src/integration/storyCampaign.js';
import { element, mountNav } from './shared.js';
import { emptyStoryContext, groupStoryScenes, loadStoryChoiceOutcome, loadStoryScene, playableStoryScenes, storySceneLabel } from './storyScenes.js';
import type { StorySceneEntry } from './storyScenes.js';
import type { NarrativeScene } from '../../src/narrative/narrativeScene.js';

/**
 * Story dialogue browser: lists the scenes the campaign declares and plays the chosen one
 * with the same narrative session and presenter the game uses. Read-only; no campaign state.
 */
const view = document.querySelector<HTMLElement>('#view');
if (!view) throw new Error('Missing #view');
mountNav('dialogues');

const controls = element('div', 'filters');
const select = element('select');
select.dataset.testid = 'story-scene';
select.style.cssText = 'font: inherit; font-size: .8rem; padding: 7px 10px; border-radius: 4px; border: 1px solid #3a2c46; background: #191426; color: inherit; max-width: 420px;';
const restart = element('button', undefined, 'Restart');
restart.type = 'button';
const status = element('p', 'note', 'Indexing the authored scenes…');
status.dataset.testid = 'dialogue-status';
const host = element('div', 'dialogue-dev-host');
view.append(controls, status, host);

let entries: readonly StorySceneEntry[] = [];
let current: { readonly session: NarrativeSession; readonly screen: DialogueScreen } | null = null;
let activeDocumentScene = '';
let disposed = false;

function disposeCurrent(): void {
  if (!current) return;
  current.screen.dispose();
  current.session.dispose();
  current = null;
}

function writeSelection(id: string): void {
  select.value = id;
  const next = new URLSearchParams(location.search);
  next.set('scene', id);
  history.replaceState(null, '', `${location.pathname}?${next.toString()}`);
}

function openScene(scene: NarrativeScene, documentScene: string, label: string): void {
  disposeCurrent();
  const opened = createNarrativeSession(scene, emptyStoryContext);
  if (!opened.ok) { status.textContent = opened.message; return; }
  const session = opened.value;
  activeDocumentScene = documentScene;
  const screen = openDialogueScreen(host, session.view(), {
    theme: 'stone',
    advance() {
      if (!current || current.session !== session) return { ok: false, message: 'Scene replaced' };
      const result = session.advance();
      if (!result.ok) return { ok: false, message: result.message };
      if (result.value.phase === 'finished') status.textContent = `${label} · scene finished`;
      return { ok: true, view: result.value };
    },
    choose(optionId) {
      if (!current || current.session !== session) return { ok: false, message: 'Scene replaced' };
      const prepared = session.prepareChoice(optionId);
      if (!prepared.ok) return { ok: false, message: prepared.message };
      prepared.value.commit();
      const next = session.view();
      if (next.phase === 'finished' && activeDocumentScene) {
        const documentScene = activeDocumentScene;
        void loadStoryChoiceOutcome(documentScene, optionId).then((outcome) => {
          if (disposed || !outcome) return;
          openScene(outcome.scene, documentScene, `${documentScene} · ${optionId}`);
        }).catch((error: unknown) => {
          status.textContent = error instanceof Error ? error.message : String(error);
        });
      }
      return { ok: true, view: next };
    },
  });
  current = { session, screen };
  status.textContent = `${scene.title} · ${scene.steps.length} beats · ${label}`;
}

async function play(id: string): Promise<void> {
  disposeCurrent();
  status.textContent = `Loading ${id}…`;
  try {
    const scene = await loadStoryScene(id);
    if (disposed) return;
    openScene(scene, id, id);
  } catch (error) {
    if (error instanceof EmptyAuthoredScene) {
      status.textContent = `${id} declares no presentation lines.`;
      return;
    }
    status.textContent = error instanceof Error ? error.message : String(error);
  }
}

function fillSelect(): void {
  select.replaceChildren();
  for (const group of groupStoryScenes(entries)) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = group.label;
    for (const scene of group.scenes) {
      const option = element('option', undefined, storySceneLabel(scene));
      option.value = scene.id;
      optgroup.append(option);
    }
    select.append(optgroup);
  }
}

async function start(): Promise<void> {
  entries = await playableStoryScenes();
  if (disposed) return;
  if (entries.length === 0) {
    status.textContent = 'No authored scenes with presentation lines.';
    return;
  }
  fillSelect();
  controls.append(element('span', 'note', 'Scene'), select, restart);
  const requested = new URLSearchParams(location.search).get('scene');
  const selected = entries.find((entry) => entry.id === requested) ?? entries[0]!;
  select.value = selected.id;
  select.addEventListener('change', () => {
    const id = select.value;
    writeSelection(id);
    void play(id);
  });
  restart.addEventListener('click', () => { if (select.value) void play(select.value); });
  status.textContent = `${entries.length} authored scenes with presentation.`;
  await play(selected.id);
}

void start();
window.addEventListener('pagehide', () => { disposed = true; disposeCurrent(); }, { once: true });
