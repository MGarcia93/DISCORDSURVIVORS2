import type { AppScreen } from './shell.js';
import { audioBuses } from '../audio/settings.js';
import type { AudioBus, AudioLevels } from '../audio/settings.js';
import { MAX_BOARD_ZOOM, MIN_BOARD_ZOOM } from '../tactical/boardZoom.js';

/** Player-owned settings: audio mixer and board zoom; every change applies live and persists. */
export interface SettingsScreenOptions {
  readonly levels: AudioLevels;
  readonly onChange: (levels: AudioLevels) => void;
  readonly boardZoom: number;
  readonly onBoardZoomChange: (zoom: number) => void;
  readonly onClose: () => void;
}

const labels: Readonly<Record<AudioBus, string>> = Object.freeze({
  master: 'Master',
  music: 'Music',
  ambience: 'Ambience',
  effects: 'Effects',
});

/** Modal settings screen: it layers over the title menu or an active pause without unmounting either. */
export function openSettingsScreen(host: HTMLElement, options: SettingsScreenOptions): AppScreen {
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
  heading.textContent = 'Settings';
  const audioTitle = document.createElement('h3');
  audioTitle.className = 'app-settings-section';
  audioTitle.textContent = 'Audio';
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

  const viewTitle = document.createElement('h3');
  viewTitle.className = 'app-settings-section';
  viewTitle.textContent = 'View';
  const zoomList = document.createElement('div');
  zoomList.className = 'app-audio-levels';
  const zoomRow = document.createElement('label');
  zoomRow.className = 'app-audio-level';
  const zoomName = document.createElement('span');
  zoomName.textContent = 'Battle zoom';
  const zoomInput = document.createElement('input');
  zoomInput.type = 'range';
  zoomInput.min = String(Math.round(MIN_BOARD_ZOOM * 100));
  zoomInput.max = String(Math.round(MAX_BOARD_ZOOM * 100));
  zoomInput.step = '10';
  zoomInput.value = String(Math.round(options.boardZoom * 100));
  zoomInput.dataset.testid = 'board-zoom';
  const zoomOutput = document.createElement('output');
  zoomOutput.dataset.testid = 'board-zoom-value';
  zoomOutput.value = `${Math.round(options.boardZoom * 100)}%`;
  zoomInput.addEventListener('input', () => {
    const zoom = Number(zoomInput.value) / 100;
    zoomOutput.value = `${Math.round(zoom * 100)}%`;
    options.onBoardZoomChange(zoom);
  }, { signal: lifetime.signal });
  zoomRow.append(zoomName, zoomInput, zoomOutput);
  zoomList.append(zoomRow);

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

  panel.append(heading, audioTitle, intro, list, viewTitle, zoomList, back);
  overlay.append(panel);
  host.append(overlay);
  back.focus();
  return { dispose() { lifetime.abort(); overlay.remove(); } };
}
