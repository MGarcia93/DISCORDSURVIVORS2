import abilitiesJson from '../data/combat/abilities.json' with { type: 'json' };
import heroesJson from '../data/combat/heroes.json' with { type: 'json' };
import ambush from '../data/maps/c1/road-ambush.json' with { type: 'json' };
import patrol from '../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import reinforcements from '../data/maps/c1/cragmaw-reinforcements.json' with { type: 'json' };
import { audioCatalog } from './audio/catalogData.js';
import { findAudio } from './audio/catalog.js';
import type { AudioRole } from './audio/catalog.js';

/**
 * Development hub: one page that links every scene preview and lets a human inspect the
 * produced audio, maps, abilities and characters without playing the campaign.
 */
const root = document.querySelector<HTMLElement>('#dev');
if (!root) throw new Error('Missing #dev');

const section = (title: string, note?: string): HTMLElement => {
  const block = document.createElement('section');
  const heading = document.createElement('h2');
  heading.textContent = title;
  block.append(heading);
  if (note) {
    const paragraph = document.createElement('p');
    paragraph.className = 'note';
    paragraph.textContent = note;
    block.append(paragraph);
  }
  return block;
};

const playButton = (file: string, label: string): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = `▶ ${label}`;
  button.addEventListener('click', () => {
    const audio = new Audio(file);
    audio.volume = 0.7;
    void audio.play().catch(() => {});
  });
  return button;
};

const linkCard = (href: string, title: string, note: string): HTMLElement => {
  const link = document.createElement('a');
  link.className = 'card';
  link.href = href;
  const heading = document.createElement('strong');
  heading.textContent = title;
  const text = document.createElement('span');
  text.textContent = note;
  link.append(heading, text);
  return link;
};

root.replaceChildren();

const scenes = section('Scenes', 'Open any preview in place. These run the real modules, not mocks.');
const grid = document.createElement('div');
grid.className = 'grid';
for (const [href, title, note] of [
  ['/tactical-prototype.html', 'Tactical prototype', 'Board, movement, attacks and the turn HUD.'],
  ['/sprites-preview.html', 'Tactical sprites', 'Every sheet and state used on the board.'],
  ['/portraits-preview.html', 'Cinematic portraits', 'Expressions per character.'],
  ['/ranged-preview.html', 'Ranged sprite', 'Eight directions of the projectile.'],
  ['/map.html', 'Campaign map', 'Node scenarios: ready, boss, defeated.'],
  ['/dialogue.html', 'Dialogue screen', 'Lines, speakers and choices.'],
  ['/tactical-battle.html', 'Tactical battle', 'The full battle shell.'],
  ['/cinematic.html', 'Prologue cinematic', 'Camera, staging and pacing.'],
  ['/audio-preview.html', 'Audio catalog', 'Every sound with a native player.'],
] as const) {
  grid.append(linkCard(href, title, note));
}
scenes.append(grid);
root.append(scenes);

const roles: readonly { role: AudioRole; label: string }[] = [
  { role: 'music', label: 'Music' },
  { role: 'ambience', label: 'Ambience events' },
  { role: 'effect', label: 'Combat effects' },
  { role: 'ui', label: 'Interface' },
];
const audio = section('Audio', 'One row per catalog entry. Music and ambience loop.');
for (const group of roles) {
  const entries = audioCatalog.entries.filter((entry) => entry.role === group.role);
  if (!entries.length) continue;
  const heading = document.createElement('h3');
  heading.textContent = group.label;
  audio.append(heading);
  const list = document.createElement('div');
  list.className = 'rows';
  for (const entry of entries) {
    const row = document.createElement('div');
    row.className = 'row';
    const name = document.createElement('code');
    name.textContent = entry.id;
    const player = document.createElement('audio');
    player.controls = true;
    player.preload = 'none';
    player.src = entry.file;
    player.loop = entry.loop;
    player.volume = 0.6;
    row.append(name, player);
    list.append(row);
  }
  audio.append(list);
}
root.append(audio);

const maps = section('Maps', 'Each map declares an ambience palette; press a chip to hear that event.');
const mapRows = document.createElement('div');
mapRows.className = 'rows';
for (const map of [ambush, patrol, reinforcements]) {
  const row = document.createElement('div');
  row.className = 'row';
  const name = document.createElement('code');
  name.textContent = `${map.id} · ${map.tileset}`;
  const chips = document.createElement('span');
  for (const id of map.ambience ?? []) {
    const entry = findAudio(audioCatalog, id);
    if (!entry) continue;
    chips.append(playButton(entry.file, id.replace('amb-', '')));
  }
  row.append(name, chips);
  mapRows.append(row);
}
maps.append(mapRows);
root.append(maps);

const abilities = section('Abilities', 'Every ability with the sound it casts. Impact and miss are shared.');
const abilityRows = document.createElement('div');
abilityRows.className = 'rows';
const sorted = [...abilitiesJson.abilities].sort((a, b) => a.id.localeCompare(b.id));
for (const ability of sorted) {
  const cast = findAudio(audioCatalog, ability.audio?.cast);
  if (!cast) continue;
  const row = document.createElement('div');
  row.className = 'row';
  const name = document.createElement('code');
  name.textContent = ability.id;
  const detail = document.createElement('span');
  detail.className = 'note';
  detail.textContent = ability.name;
  const button = playButton(cast.file, cast.id);
  row.append(name, detail, button);
  abilityRows.append(row);
}
abilities.append(abilityRows);
root.append(abilities);

const characters = section('Characters', 'Level 1 kit per hero; later levels unlock in the campaign.');
const characterGrid = document.createElement('div');
characterGrid.className = 'grid';
for (const hero of heroesJson.heroes) {
  const card = document.createElement('div');
  card.className = 'card static';
  const heading = document.createElement('strong');
  heading.textContent = hero.name;
  const kit = document.createElement('span');
  kit.textContent = (hero.abilitiesByLevel['1'] ?? []).join(' · ');
  card.append(heading, kit);
  characterGrid.append(card);
}
characters.append(characterGrid);
root.append(characters);
