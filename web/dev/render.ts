import abilitiesJson from '../../data/combat/abilities.json' with { type: 'json' };
import heroesJson from '../../data/combat/heroes.json' with { type: 'json' };
import encountersJson from '../../data/encounters/c1-stage1.json' with { type: 'json' };
import enemiesJson from '../../data/combat/enemies.json' with { type: 'json' };
import ambush from '../../data/maps/c1/road-ambush.json' with { type: 'json' };
import patrol from '../../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import reinforcements from '../../data/maps/c1/cragmaw-reinforcements.json' with { type: 'json' };
import '../cinematic/cinematic.css';
import '../campaign/map.css';
import { audioCatalog } from '../audio/catalogData.js';
import { findAudio } from '../audio/catalog.js';
import type { AudioRole } from '../audio/catalog.js';
import { atlasPack } from '../tactical/environments.js';
import { createCampaign } from '../../src/campaign/campaignState.js';
import { projectCampaignMap } from '../campaign/mapModel.js';
import { openCampaignMap } from '../campaign/mapScreen.js';
import { loadStoryStageFixture } from '../app/storyStageFixture.js';
import { catalogIds } from '../audio/catalog.js';
import { openCinematicScreen } from '../cinematic/screen.js';
import type { CinematicScreen } from '../cinematic/screen.js';
import { prologueSceneOne } from '../cinematic/prologueScene.js';
import { element, mountNav, pages, playButton, player, row } from './shared.js';
import type { PageId } from './shared.js';

/**
 * One module per page, selected by `body[data-view]`. Every view reads the shipped
 * catalog, authored JSON, atlas packs and players; nothing is re-implemented here.
 */
const view = (document.body.dataset.view ?? 'index') as PageId | 'index';
const host = document.querySelector<HTMLElement>('#view');
if (!host) throw new Error('Missing #view');
mountNav(view);

const abilitiesById = new Map(abilitiesJson.abilities.map((ability) => [ability.id, ability]));
let audioRole: AudioRole | 'all' = 'all';
let audioQuery = '';
let abilityQuery = '';
let selected: { kind: 'hero' | 'enemy'; id: string } | null = null;
let cinematic: CinematicScreen | null = null;

const disposeCinematic = (): void => {
  cinematic?.dispose();
  cinematic = null;
};

function renderIndex(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Development pages'),
    element('p', 'note', 'Each section is its own page and reads the real game modules.'));
  const grid = element('div', 'grid');
  for (const page of pages) {
    const link = element('a', 'card');
    link.href = page.href;
    link.append(element('strong', undefined, page.label), element('span', undefined, page.note));
    grid.append(link);
  }
  block.append(grid);
  return block;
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
  block.append(element('h2', undefined, 'Campaign map'),
    element('p', 'note', 'The real campaign map screen over the authored story graph.'));
  const mapHost = element('div', 'campaign-map-host');
  const mapStatus = element('p', 'note', 'Loading the authored campaign…');
  block.append(mapStatus, mapHost);
  void loadStoryStageFixture().then((fixture) => {
    const created = createCampaign(fixture.definition, fixture.references,
      { instanceId: 'dev-campaign', audioIds: catalogIds(audioCatalog) });
    if (!created.ok) { mapStatus.textContent = created.error.message; return; }
    mapStatus.remove();
    const screen = openCampaignMap(mapHost, {
      initialLevel: 'overview',
      onLevelChange() {},
      onStart() {},
    });
    screen.present(projectCampaignMap(fixture.definition, created.value.view()));
  }).catch((error: unknown) => {
    mapStatus.textContent = `Campaign unavailable: ${error instanceof Error ? error.message : String(error)}`;
  });
  block.append(element('h2', undefined, 'Battle maps'),
    element('p', 'note', 'Authored map JSON and its ambience palette; each chip plays that event.'));
  const list = element('div', 'rows');
  for (const map of [ambush, patrol, reinforcements]) {
    const card = element('div', 'card wide');
    card.append(element('strong', undefined, map.id), element('span', 'note', `tileset: ${map.tileset}`));
    const encounters = encountersJson.filter((encounter) => encounter.mapId === map.id).map((encounter) => encounter.id);
    card.append(element('span', 'note', encounters.length ? `encounters: ${encounters.join(', ')}` : 'no encounter wired'));
    const chips = element('span');
    for (const id of map.ambience ?? []) {
      const entry = findAudio(audioCatalog, id);
      if (entry) chips.append(playButton(entry.file, id));
    }
    card.append(chips);
    const pack = atlasPack(map.tileset);
    card.append(element('span', 'note', pack ? `tileset pack: ${pack.id}` : 'no tileset pack for this map'));
    list.append(card);
  }
  block.append(list);
  return block;
}

function renderCinematics(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Cinematics'),
    element('p', 'note', 'Plays the real scenes through the shared player.'));
  const stage = element('div', 'cinematic-host');
  const controls = element('div', 'filters');
  const label = element('span', 'note', 'Scene');
  const select = element('select');
  select.style.cssText = 'font: inherit; font-size: .8rem; padding: 7px 10px; border-radius: 4px; border: 1px solid #3a2c46; background: #191426; color: inherit;';
  const option = element('option', undefined, 'Prologue');
  option.value = 'prologue';
  select.append(option);
  const play = element('button', undefined, '▶ Play');
  play.type = 'button';
  play.addEventListener('click', () => {
    disposeCinematic();
    stage.replaceChildren();
    cinematic = openCinematicScreen(stage, prologueSceneOne, {
      onFinish(result) { stage.append(element('p', 'note', `Finished: ${result}`)); },
    });
  });
  const stop = element('button', undefined, 'Stop');
  stop.type = 'button';
  stop.addEventListener('click', () => { disposeCinematic(); stage.replaceChildren(); });
  controls.append(label, select, play, stop);
  block.append(controls, stage);
  return block;
}

function abilityLine(abilityId: string, level?: string): HTMLTableRowElement | null {
  const ability = abilitiesById.get(abilityId);
  if (!ability) return null;
  const line = element('tr');
  if (level !== undefined) line.append(element('td', undefined, level));
  line.append(element('td', undefined, ability.name),
    element('td', undefined, ability.effects.map((effect) => effect.type).join(', ')));
  const cast = findAudio(audioCatalog, ability.audio?.cast);
  const cell = element('td');
  if (cast) cell.append(playButton(cast.file, cast.id));
  else cell.append(document.createTextNode('—'));
  line.append(cell);
  return line;
}

function detailTable(headers: readonly string[], lines: readonly (HTMLTableRowElement | null)[]): HTMLTableElement {
  const table = element('table');
  const head = element('tr');
  for (const title of headers) head.append(element('th', undefined, title));
  table.append(head);
  for (const line of lines) if (line) table.append(line);
  return table;
}

function renderCharacters(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Characters'),
    element('p', 'note', 'Heroes and enemies shipped with the game. Pick one to see stats, kit and art; every ability plays its real cast sound.'));
  const detail = element('div', 'detail');
  const show = (kind: 'hero' | 'enemy', id: string): void => {
    selected = { kind, id };
    for (const card of block.querySelectorAll<HTMLButtonElement>('button[data-kind]')) {
      card.setAttribute('aria-pressed', String(card.dataset.kind === kind && card.dataset.id === id));
    }
    detail.replaceChildren();
    if (kind === 'hero') {
      const hero = heroesJson.heroes.find((entry) => entry.id === id);
      if (!hero) return;
      detail.append(element('h3', undefined, hero.name),
        element('p', 'note', `HP ${hero.maxHp} · speed ${hero.speed} · attack ${hero.attackBonus} · defense ${hero.defense}`));
      const lines = (['1', '2', '3', '4', '5'] as const).flatMap((level) =>
        (hero.abilitiesByLevel[level] ?? []).map((abilityId) => abilityLine(abilityId, level)));
      detail.append(detailTable(['Level', 'Ability', 'Effect', 'Sound'], lines));
    } else {
      const enemy = enemiesJson.enemies.find((entry) => entry.id === id);
      if (!enemy) return;
      detail.append(element('h3', undefined, enemy.name),
        element('p', 'note', `HP ${enemy.maxHp} · speed ${enemy.speed} · attack ${enemy.attackBonus} · defense ${enemy.defense}`));
      const sheet = (enemy as { sprite?: { sheet?: string } }).sprite?.sheet;
      if (sheet) {
        const image = element('img');
        image.src = `/assets/sprites/${sheet}/sheet.png`;
        image.alt = `${enemy.name} sprite sheet`;
        image.style.cssText = 'width: min(100%, 420px); border: 1px solid #3a2c46; border-radius: 4px; image-rendering: pixelated; background: #0d0b12;';
        image.addEventListener('error', () => image.remove(), { once: true });
        detail.append(image);
      }
      detail.append(detailTable(['Ability', 'Effect', 'Sound'],
        enemy.abilityIds.map((abilityId) => abilityLine(abilityId))));
    }
  };
  const heroGrid = element('div', 'grid');
  for (const hero of heroesJson.heroes) {
    const card = element('button', 'card');
    card.type = 'button';
    card.dataset.kind = 'hero';
    card.dataset.id = hero.id;
    card.setAttribute('aria-pressed', 'false');
    card.append(element('strong', undefined, hero.name),
      element('span', 'note', `HP ${hero.maxHp} · speed ${hero.speed}`),
      element('span', undefined, (hero.abilitiesByLevel['1'] ?? []).join(' · ')));
    card.addEventListener('click', () => show('hero', hero.id));
    heroGrid.append(card);
  }
  const enemyGrid = element('div', 'grid');
  for (const enemy of enemiesJson.enemies) {
    const card = element('button', 'card');
    card.type = 'button';
    card.dataset.kind = 'enemy';
    card.dataset.id = enemy.id;
    card.setAttribute('aria-pressed', 'false');
    card.append(element('strong', undefined, enemy.name),
      element('span', 'note', `HP ${enemy.maxHp} · speed ${enemy.speed}`),
      element('span', undefined, enemy.abilityIds.join(' · ')));
    card.addEventListener('click', () => show('enemy', enemy.id));
    enemyGrid.append(card);
  }
  block.append(element('h3', undefined, `Heroes (${heroesJson.heroes.length})`), heroGrid,
    element('h3', undefined, `Enemies (${enemiesJson.enemies.length})`), enemyGrid, detail);
  if (selected) show(selected.kind, selected.id);
  else detail.append(element('p', 'note', 'Nothing selected yet. Click a hero or an enemy above.'));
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
  if (view !== 'cinematics') disposeCinematic();
  host!.replaceChildren(
    view === 'index' ? renderIndex()
    : view === 'audio' ? renderAudio()
    : view === 'maps' ? renderMaps()
    : view === 'cinematics' ? renderCinematics()
    : view === 'characters' ? renderCharacters()
    : renderAbilities());
}

render();
