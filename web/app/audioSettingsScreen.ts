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

/** Modal mixer: it layers over the title menu or an active pause without unmounting either. */
export function openAudioSettingsScreen(host: HTMLElement, options: AudioSettingsScreenOptions): AppScreen {
  const lifetime = new AbortController();
  let levels = options.levels;
  const overlay = document.createElement('div');
  overlay.className = 'app-modal-overlay';
  const panel = document.createElement('section');
  panel.className = 'app-audio-modal';
  panel.dataset.testid = 'audio-settings-screen';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'audio-title');

  const heading = document.createElement('h2');
  heading.id = 'audio-title';
  heading.textContent = 'Audio settings';
  const intro = document.createElement('p');
  intro.className = 'app-audio-intro';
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
  back.className = 'app-modal-close';
  back.textContent = 'Back';
  back.dataset.testid = 'audio-back';

  const close = () => {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    overlay.remove();
    options.onClose();
  };
  back.addEventListener('click', close, { signal: lifetime.signal });
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  }, { signal: lifetime.signal });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
  }, { signal: lifetime.signal });

  panel.append(heading, intro, list, back);
  overlay.append(panel);
  host.append(overlay);
  back.focus();
  return { dispose() { lifetime.abort(); overlay.remove(); } };
}
