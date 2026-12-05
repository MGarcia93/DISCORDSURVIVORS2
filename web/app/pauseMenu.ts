import type { AppScreen } from './shell.js';

export interface PauseMenuOptions {
  readonly onResume: () => void;
  readonly onSettings: () => void;
  readonly onQuit: () => void;
}

/**
 * In-run menu layered over the live screen. It never owns game progress: resuming
 * simply removes the overlay, and leaving the run is an explicit choice.
 */
export function openPauseMenu(root: HTMLElement, options: PauseMenuOptions): AppScreen {
  const lifetime = new AbortController();
  const section = document.createElement('section');
  section.className = 'app-pause';
  section.dataset.testid = 'pause-menu';
  section.setAttribute('role', 'dialog');
  section.setAttribute('aria-modal', 'true');
  section.setAttribute('aria-labelledby', 'pause-title');

  const panel = document.createElement('div');
  panel.className = 'app-pause-panel';
  const title = document.createElement('h2');
  title.id = 'pause-title';
  title.textContent = 'Paused';
  const note = document.createElement('p');
  note.textContent = 'The run stays where you left it.';
  const resume = document.createElement('button');
  resume.type = 'button';
  resume.className = 'app-pause-resume';
  resume.textContent = 'Continue';
  resume.dataset.testid = 'pause-resume';
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'app-pause-settings';
  settings.textContent = 'Audio settings';
  settings.dataset.testid = 'pause-settings';
  const quit = document.createElement('button');
  quit.type = 'button';
  quit.className = 'app-pause-quit';
  quit.textContent = 'Quit to title';
  quit.dataset.testid = 'pause-quit';
  panel.append(title, note, resume, settings, quit);
  section.append(panel);

  const close = () => {
    lifetime.abort();
    section.remove();
  };
  resume.addEventListener('click', options.onResume, { signal: lifetime.signal });
  settings.addEventListener('click', options.onSettings, { signal: lifetime.signal });
  quit.addEventListener('click', options.onQuit, { signal: lifetime.signal });
  section.addEventListener('click', (event) => {
    if (event.target === section) options.onResume();
  }, { signal: lifetime.signal });
  section.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); options.onResume(); }
  }, { signal: lifetime.signal });

  root.append(section);
  resume.focus();
  return { dispose: close };
}
