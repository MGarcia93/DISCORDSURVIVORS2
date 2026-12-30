import abilitiesJson from '../../data/combat/abilities.json' with { type: 'json' };
import heroesJson from '../../data/combat/heroes.json' with { type: 'json' };
import enemiesJson from '../../data/combat/enemies.json' with { type: 'json' };
import '../cinematic/cinematic.css';
import { audioCatalog } from '../audio/catalogData.js';
import { findAudio } from '../audio/catalog.js';
import type { AudioRole } from '../audio/catalog.js';
import { cinematic } from '../cinematic/play.js';
import { cinematicStages } from '../cinematic/prologueStage.js';
import { mountWorld } from './world.js';
import { mountMapEditor } from './mapEditor.js';
import { element, extras, mountNav, pages, playButton, player, row } from './shared.js';
import type { PageId } from './shared.js';
import { groupStoryScenes, playableStoryScenes, storySceneLabel } from './storyScenes.js';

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


function renderIndex(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Development pages'),
    element('p', 'note', 'Each section is its own page and reads the real game modules and data.'));
  const grid = element('div', 'grid');
  for (const page of pages) {
    const link = element('a', 'card');
    link.href = page.href;
    link.append(element('strong', undefined, page.label), element('span', undefined, page.note));
    grid.append(link);
  }
  const assetGrid = element('div', 'grid');
  for (const entry of extras) {
    const link = element('a', 'card');
    link.href = entry.href;
    link.append(element('strong', undefined, entry.label), element('span', undefined, entry.note));
    assetGrid.append(link);
  }
  block.append(grid, element('h2', undefined, 'Shipped asset previews'),
    element('p', 'note', 'Existing pages over the real art, sprites and audio catalog.'),
    assetGrid);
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

function styledSelect(): HTMLSelectElement {
  const select = element('select');
  select.style.cssText = 'font: inherit; font-size: .8rem; padding: 7px 10px; border-radius: 4px; border: 1px solid #3a2c46; background: #191426; color: inherit;';
  return select;
}

function renderMaps(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'World sandbox'),
    element('p', 'note', 'Preview each encounter at its authored starting cells. Select a fight, or disable the encounter preview to walk with WASD or the arrow keys.'));
  const host = element('div');
  block.append(host);
  mountWorld(host);
  return block;
}

function renderMapEditor(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Map editor'),
    element('p', 'note', 'Edits the authored image maps and encounter combatants; saving writes the real JSON files under data/.'));
  const host = element('div');
  block.append(host);
  mountMapEditor(host);
  return block;
}

function renderCinematics(): HTMLElement {
  const block = element('section');
  block.append(element('h2', undefined, 'Prologue cinematics'),
    element('p', 'note', 'Pick an authored scene and open it on its own page, addressed by id. No need to replay the campaign.'));
  const controls = element('div', 'filters');
  const select = styledSelect();
  select.dataset.testid = 'scene';
  for (const entry of cinematic.scenes) {
    const option = element('option', undefined, entry.label);
    option.value = entry.id;
    select.append(option);
  }
  const open = element('a', 'button', '▶ Play scene');
  const sync = (): void => { open.href = `/cinematic.html?scene=${encodeURIComponent(select.value)}`; };
  select.addEventListener('change', sync);
  sync();
  const count = element('span', 'note', `${cinematic.scenes.length} scenes available — open the list to pick another`);
  controls.append(element('span', 'note', 'Scene'), select, open);
  block.append(controls, count);

  const stageEntries = Object.entries(cinematicStages)
    .flatMap(([id, plan]) => plan.startsAtLineId ? [[id, plan.startsAtLineId] as const] : []);
  if (stageEntries.length > 0) {
    block.append(element('h2', undefined, 'Campaign cinematics'),
      element('p', 'note', 'Stage choreography registered for a campaign dialogue scene; opens it at its first staged line.'));
    const stageControls = element('div', 'filters');
    const stageSelect = styledSelect();
    stageSelect.dataset.testid = 'stage-scene';
    for (const [id, line] of stageEntries) {
      const option = element('option', undefined, `${id} · from ${line}`);
      option.value = id;
      stageSelect.append(option);
    }
    const stageOpen = element('a', 'button', '▶ Play cinematic');
    const syncStage = (): void => {
      const line = stageEntries.find(([id]) => id === stageSelect.value)?.[1] ?? '';
      stageOpen.href = `/dev/dialogues.html?scene=${encodeURIComponent(stageSelect.value)}&line=${encodeURIComponent(line)}`;
    };
    stageSelect.addEventListener('change', syncStage);
    syncStage();
    stageControls.append(element('span', 'note', 'Scene'), stageSelect, stageOpen);
    block.append(stageControls, element('span', 'note', `${stageEntries.length} staged campaign scenes available`));
  }

  block.append(element('h2', undefined, 'Story dialogues'),
    element('p', 'note', 'Every authored story scene the campaign declares, ready to play on its own page.'));
  const storyControls = element('div', 'filters');
  const storySelect = styledSelect();
  storySelect.dataset.testid = 'story-scene';
  const loading = element('option', undefined, 'Loading authored scenes…');
  loading.value = '';
  storySelect.append(loading);
  const storyOpen = element('a', 'button', '▶ Play dialogue');
  storyOpen.setAttribute('aria-disabled', 'true');
  const storyCount = element('span', 'note', 'Indexing the authored scenes…');
  const syncStory = (): void => {
    if (!storySelect.value) { storyOpen.setAttribute('aria-disabled', 'true'); return; }
    storyOpen.href = `/dev/dialogues.html?scene=${encodeURIComponent(storySelect.value)}`;
    storyOpen.removeAttribute('aria-disabled');
  };
  storySelect.addEventListener('change', syncStory);
  storyControls.append(element('span', 'note', 'Scene'), storySelect, storyOpen);
  block.append(storyControls, storyCount);
  void playableStoryScenes().then((entries) => {
    if (!storySelect.isConnected) return;
    storySelect.replaceChildren();
    for (const group of groupStoryScenes(entries)) {
      const optgroup = document.createElement('optgroup');
      optgroup.label = group.label;
      for (const scene of group.scenes) {
        const option = element('option', undefined, storySceneLabel(scene));
        option.value = scene.id;
        optgroup.append(option);
      }
      storySelect.append(optgroup);
    }
    storyCount.textContent = `${entries.length} authored scenes with presentation — open the list to pick another`;
    syncStory();
  });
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
  host!.replaceChildren(
    view === 'index' ? renderIndex()
    : view === 'audio' ? renderAudio()
    : view === 'maps' ? renderMaps()
    : view === 'editor' ? renderMapEditor()
    : view === 'cinematics' ? renderCinematics()
    : view === 'characters' ? renderCharacters()
    : renderAbilities());
}

render();
