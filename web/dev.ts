import abilitiesJson from '../data/combat/abilities.json' with { type: 'json' };
import heroesJson from '../data/combat/heroes.json' with { type: 'json' };
import encountersJson from '../data/encounters/c1-stage1.json' with { type: 'json' };
import ambush from '../data/maps/c1/road-ambush.json' with { type: 'json' };
import patrol from '../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import reinforcements from '../data/maps/c1/cragmaw-reinforcements.json' with { type: 'json' };
import './cinematic/cinematic.css';
import { audioCatalog } from './audio/catalogData.js';
import { findAudio } from './audio/catalog.js';
import type { AudioRole } from './audio/catalog.js';
import { atlasPack } from './tactical/environments.js';
import { openCinematicScreen } from './cinematic/screen.js';
import type { CinematicScreen } from './cinematic/screen.js';
import { prologueSceneOne } from './cinematic/prologueScene.js';

/**
 * Development panel. Every view reads the real catalog, content JSON, atlas packs and
 * cinematic player; the board opens the shared tactical screen, never a copy.
 */
type View = 'audio' | 'maps' | 'cinematics' | 'characters' | 'abilities';

const root = document.querySelector<HTMLElement>('#dev');
if (!root) throw new Error('Missing #dev');

const views: readonly { id: View; label: string }[] = [
  { id: 'audio', label: 'Audio' },
  { id: 'maps', label: 'Maps' },
  { id: 'cinematics', label: 'Cinematics' },
  { id: 'characters', label: 'Characters' },
  { id: 'abilities', label: 'Abilities' },
];

let view: View = 'audio';
let audioRole: AudioRole | 'all' = 'all';
let audioQuery = '';
let abilityQuery = '';
let cinematic: CinematicScreen | null = null;

const nav = document.createElement('nav');
nav.className = 'nav';
const content = document.createElement('div');
content.className = 'content';

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const playButton = (file: string, label: string): HTMLButtonElement => {
  const button = element('button', undefined, `▶ ${label}`);
  button.type = 'button';
  button.addEventListener('click', () => {
    const audio = new Audio(file);
    audio.volume = 0.7;
    void audio.play().catch(() => {});
  });
  return button;
};

const player = (file: string, loop: boolean): HTMLAudioElement => {
  const audio = element('audio');
  audio.controls = true;
  audio.preload = 'none';
  audio.src = file;
  audio.loop = loop;
  audio.volume = 0.6;
  return audio;
};

const row = (...children: readonly (Node | string)[]): HTMLElement => {
  const line = element('div', 'row');
  for (const child of children) line.append(typeof child === 'string' ? document.createTextNode(child) : child);
  return line;
};

function disposeCinematic(): void {
  cinematic?.dispose();
  cinematic = null;
}

function renderAudio(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Audio'), element('p', 'note',
    'Filter the real catalog; music and ambience loop.'));
  const filters = element('div', 'filters');
  for (const value of ['all', 'music', 'ambience', 'effect', 'ui'] as const) {
    const button = element('button', value === audioRole ? 'active' : undefined, value);
    button.type = 'button';
    button.addEventListener('click', () => { audioRole = value; render(); });
    filters.append(button);
  }
  const search = element('input');
  search.type = 'search';
  search.placeholder = 'filter by id';
  search.value = audioQuery;
  search.addEventListener('input', () => { audioQuery = search.value; render(); });
  filters.append(search);
  block.append(filters);
  const list = element('div', 'rows');
  for (const entry of audioCatalog.entries) {
    if (audioRole !== 'all' && entry.role !== audioRole) continue;
    if (audioQuery && !entry.id.includes(audioQuery)) continue;
    list.append(row(element('code', undefined, entry.id), player(entry.file, entry.loop)));
  }
  if (!list.childElementCount) list.append(element('p', 'note', 'Nothing matches.'));
  block.append(list);
  return block;
}

function renderMaps(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Maps'),
    element('p', 'note', 'Each row reads the authored map JSON. The board opens the shared tactical screen with that tileset.'));
  const list = element('div', 'rows');
  for (const map of [ambush, patrol, reinforcements]) {
    const line = element('div', 'card wide');
    const title = element('strong', undefined, map.id);
    const meta = element('span', 'note', `tileset: ${map.tileset}`);
    const encounters = encountersJson.filter((encounter) => encounter.mapId === map.id).map((encounter) => encounter.id);
    const used = element('span', 'note', encounters.length ? `encounters: ${encounters.join(', ')}` : 'no encounter wired');
    const chips = element('span');
    for (const id of map.ambience ?? []) {
      const entry = findAudio(audioCatalog, id);
      if (entry) chips.append(playButton(entry.file, id));
    }
    const pack = atlasPack(map.tileset);
    const open = element('a', 'button', pack ? 'Open board' : 'No tileset pack');
    if (pack) open.href = `/tactical-battle.html?scene=${encodeURIComponent(pack.id)}`;
    else open.setAttribute('aria-disabled', 'true');
    line.append(title, meta, used, chips, open);
    list.append(line);
  }
  block.append(list);
  return block;
}

function renderCinematics(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Cinematics'),
    element('p', 'note', 'Plays the real cinematic scene through the shared player.'));
  const host = element('div', 'cinematic-host');
  const play = element('button', undefined, '▶ Play prologue');
  play.type = 'button';
  play.addEventListener('click', () => {
    disposeCinematic();
    host.replaceChildren();
    cinematic = openCinematicScreen(host, prologueSceneOne, {
      onFinish(result) { host.append(element('p', 'note', `Finished: ${result}`)); },
    });
  });
  const stop = element('button', undefined, 'Stop');
  stop.type = 'button';
  stop.addEventListener('click', () => { disposeCinematic(); host.replaceChildren(); });
  block.append(row(play, stop), host);
  return block;
}

function renderCharacters(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Characters'),
    element('p', 'note', 'Heroes and their level-1 kit. Moving them on the board uses the real tactical screen.'));
  const grid = element('div', 'grid');
  for (const hero of heroesJson.heroes) {
    const card = element('div', 'card');
    card.append(element('strong', undefined, hero.name),
      element('span', 'note', `HP ${hero.maxHp} · speed ${hero.speed}`),
      element('span', undefined, (hero.abilitiesByLevel['1'] ?? []).join(' · ')));
    grid.append(card);
  }
  const open = element('a', 'button', 'Open board with the demo party');
  open.href = '/tactical-battle.html';
  block.append(grid, open);
  return block;
}

function renderAbilities(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Abilities'),
    element('p', 'note', 'Every authored ability with the sound it casts. Impact and miss are shared.'));
  const search = element('input');
  search.type = 'search';
  search.placeholder = 'filter by id or name';
  search.value = abilityQuery;
  search.addEventListener('input', () => { abilityQuery = search.value; render(); });
  block.append(search);
  const list = element('div', 'rows');
  const sorted = [...abilitiesJson.abilities].sort((a, b) => a.id.localeCompare(b.id));
  for (const ability of sorted) {
    if (abilityQuery && !`${ability.id} ${ability.name}`.includes(abilityQuery)) continue;
    const cast = findAudio(audioCatalog, ability.audio?.cast);
    if (!cast) continue;
    list.append(row(element('code', undefined, ability.id), element('span', 'note', ability.name), playButton(cast.file, cast.id)));
  }
  if (!list.childElementCount) list.append(element('p', 'note', 'Nothing matches.'));
  block.append(list);
  return block;
}

function render(): void {
  disposeCinematic();
  for (const button of nav.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
  const body = view === 'audio' ? renderAudio()
    : view === 'maps' ? renderMaps()
    : view === 'cinematics' ? renderCinematics()
    : view === 'characters' ? renderCharacters()
    : renderAbilities();
  content.replaceChildren(body);
}

for (const entry of views) {
  const button = element('button', undefined, entry.label);
  button.type = 'button';
  button.dataset.view = entry.id;
  button.addEventListener('click', () => { view = entry.id; render(); });
  nav.append(button);
}
root.replaceChildren(nav, content);
render();
