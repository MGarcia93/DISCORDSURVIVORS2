import type { AppScreen } from './shell.js';
import { audioBuses } from '../audio/settings.js';
import type { AudioBus, AudioLevels } from '../audio/settings.js';

/** Player-owned mixer controls; every change applies live and persists immediately. */
export interface AudioSettingsScreenOptions {
  readonly levels: AudioLevels;
  readonly onChange: (levels: AudioLevels) => void;
  readonly onClose: () => void;
}

const labels: Readonly<Record<AudioBus, string>> = Object.freeze({
  master: 'Master',
  music: 'Music',
  ambience: 'Ambience',
  effects: 'Effects',
});

export function openAudioSettingsScreen(root: HTMLElement, options: AudioSettingsScreenOptions): AppScreen {
  const lifetime = new AbortController();
  let levels = options.levels;
  const section = document.createElement('section');
  section.className = 'app-menu app-audio-settings';
  section.dataset.testid = 'audio-settings-screen';
  const heading = document.createElement('h1');
  heading.textContent = 'Audio settings';
  const intro = document.createElement('p');
  intro.className = 'app-menu-intro';
  intro.textContent = 'Independent buses: master scales music, ambience and effects.';
  const list = document.createElement('div');
  list.className = 'app-audio-levels';

  const rulers: HTMLOutputElement[] = [];
  const update = (): void => {
    rulers.forEach((output, index) => {
      const bus = audioBuses[index]!;
      output.value = `${Math.round(levels[bus] * 100)}%`;
    });
  };

  for (const bus of audioBuses) {
    const row = document.createElement('label');
    row.className = 'app-audio-level';
    const name = document.createElement('span');
    name.textContent = labels[bus];
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.step = '1';
    input.value = String(Math.round(levels[bus] * 100));
    input.dataset.testid = `audio-volume-${bus}`;
    input.addEventListener('input', () => {
      levels = { ...levels, [bus]: Number(input.value) / 100 };
      update();
      options.onChange(levels);
    }, { signal: lifetime.signal });
    const output = document.createElement('output');
    rulers.push(output);
    row.append(name, input, output);
    list.append(row);
  }
  update();

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'app-menu-fixture';
  back.textContent = 'Back';
  back.dataset.testid = 'audio-back';
  back.addEventListener('click', () => options.onClose(), { signal: lifetime.signal });

  section.append(heading, intro, list, back);
  root.replaceChildren(section);
  return { dispose() { lifetime.abort(); section.remove(); } };
}
