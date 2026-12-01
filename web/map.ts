import './style.css';
import './campaign/map.css';
import { openCampaignMap } from './campaign/mapScreen.js';
import { projectCampaignMap } from './campaign/mapModel.js';
import { mapFixtures, prepareScenario } from './campaign/fixtures.js';
import type { MapScenario } from './campaign/fixtures.js';
import { createGameViewport } from './gameViewport.js';

const viewport = createGameViewport([document.querySelector<HTMLElement>('.map-shell')!]);

const SCENARIOS: readonly MapScenario[] = ['ready', 'started', 'negotiated', 'boss', 'completed', 'defeated'];
const parameters = new URLSearchParams(location.search);
const requestedFixture = parameters.get('fixture');
const fixture = requestedFixture === null
  ? mapFixtures[0]
  : mapFixtures.find((entry) => entry.id === requestedFixture);
if (!fixture) throw new Error(`Unknown fixture: ${requestedFixture ?? ''}`);
const requested = parameters.get('state') ?? 'ready';
if (!SCENARIOS.includes(requested as MapScenario)) throw new Error(`Unknown fixture state: ${requested}`);
const scenario = requested as MapScenario;

const root = document.getElementById('map-root');
const fixtureLabel = document.getElementById('map-fixture');
const request = document.getElementById('map-request');
if (!root || !fixtureLabel || !request) throw new Error('Missing campaign map development elements');
fixtureLabel.textContent = `${fixture.label} · state ${scenario}`;

const run = prepareScenario(fixture, scenario);
const screen = openCampaignMap(root, { onStart(nodeId) {
  const rejection = run.startNode(nodeId);
  if (rejection) {
    request.textContent = `Activity start rejected: ${rejection}`;
    return;
  }
  request.textContent = `Activity started: ${nodeId} — this fixture page has no completion UI; use ?state= to inspect later map states`;
  screen.present(projectCampaignMap(fixture.definition, run.view()));
} });
screen.present(projectCampaignMap(fixture.definition, run.view()));
window.addEventListener('pagehide', () => { screen.dispose(); viewport.dispose(); }, { once: true });
