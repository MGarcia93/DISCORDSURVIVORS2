import { audioCatalog } from './audio/catalogData.js';
import type { AudioRole } from './audio/catalog.js';

/**
 * Development audition page: one native player per catalog entry, grouped by role.
 * Not part of the game bundle; it exists so a human can judge the produced assets by ear.
 */
const roles: readonly { readonly role: AudioRole; readonly label: string }[] = [
  { role: 'music', label: 'Music (loops)' },
  { role: 'ambience', label: 'Ambience events (scheduled)' },
  { role: 'effect', label: 'Combat effects' },
  { role: 'ui', label: 'Interface' },
];

const root = document.querySelector<HTMLElement>('#preview');
if (!root) throw new Error('Missing #preview');
root.replaceChildren();

function player(entry: { readonly id: string; readonly file: string }, loop: boolean): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const name = document.createElement('code');
  name.textContent = entry.id;
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload = 'none';
  audio.src = entry.file;
  audio.loop = loop;
  audio.volume = 0.6;
  const time = document.createElement('span');
  time.textContent = '—';
  audio.addEventListener('loadedmetadata', () => {
    time.textContent = `${audio.duration.toFixed(2)}s${loop ? ' · loop' : ''}`;
  });
  row.append(name, audio, time);
  return row;
}

for (const group of roles) {
  const entries = audioCatalog.entries.filter((entry) => entry.role === group.role);
  if (!entries.length) continue;
  const section = document.createElement('section');
  const heading = document.createElement('h2');
  heading.textContent = group.label;
  section.append(heading);
  for (const entry of entries) section.append(player(entry, entry.loop));
  root.append(section);
}
