import './style.css';
import './narrative/dialogue.css';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import { openDialogueScreen } from './narrative/dialogueScreen.js';
import { narrativeContext, narrativeFixtures } from './narrative/fixtures.js';
import type { NarrativeContextCase } from './narrative/fixtures.js';
import { createGameViewport } from './gameViewport.js';

const viewport = createGameViewport([document.querySelector<HTMLElement>('.dialogue-shell')!]);

const CASES: readonly NarrativeContextCase[] = ['full', 'wary', 'absent', 'dead-sheet', 'scouted'];
const parameters = new URLSearchParams(location.search);
const requestedFixture = parameters.get('fixture');
const fixture = requestedFixture === null
  ? narrativeFixtures[0]
  : narrativeFixtures.find((entry) => entry.id === requestedFixture);
if (!fixture) throw new Error(`Unknown fixture: ${requestedFixture ?? ''}`);
const requestedCase = parameters.get('case') ?? 'full';
if (!CASES.includes(requestedCase as NarrativeContextCase)) throw new Error(`Unknown fixture case: ${requestedCase}`);
const contextCase = requestedCase as NarrativeContextCase;

const root = document.getElementById('dialogue-root');
const fixtureLabel = document.getElementById('dialogue-fixture');
const status = document.getElementById('dialogue-status');
if (!root || !fixtureLabel || !status) throw new Error('Missing narrative dialogue development elements');
fixtureLabel.textContent = `${fixture.label} · case ${contextCase}`;

const opened = createNarrativePlayer().open(fixture.scene, narrativeContext(fixture, contextCase));
if (!opened.ok) throw new Error(opened.message);
const session = opened.value;
const screen = openDialogueScreen(root, session.view(), {
  advance() {
    const result = session.advance();
    if (!result.ok) return { ok: false, message: result.message };
    if (result.value.phase === 'finished') status.textContent = 'Scene finished';
    return { ok: true, view: result.value };
  },
  choose(optionId) {
    const prepared = session.prepareChoice(optionId);
    if (!prepared.ok) return { ok: false, message: prepared.message };
    prepared.value.commit();
    status.textContent = `Choice committed: ${prepared.value.proposal.choiceId}=${optionId}`;
    return { ok: true, view: session.view() };
  },
});
window.addEventListener('pagehide', () => { screen.dispose(); viewport.dispose(); }, { once: true });
