import type { AppScreen } from './shell.js';
import type { CampaignSlot } from '../persistence/campaignStorage.js';

/** Minimal development menu: start one compatible fixture run. No save or invented settings. */
export interface MenuFixture {
  readonly id: string;
  readonly label: string;
}

export interface MenuScreenOptions {
  readonly fixtures: readonly MenuFixture[];
  readonly onStart: (fixtureId: string) => void;
  readonly slots?: readonly { readonly id: CampaignSlot; readonly label: string; readonly loadable: boolean }[];
  readonly selectedSlot?: CampaignSlot;
  readonly onSelectSlot?: (slot: CampaignSlot) => void;
  readonly onLoad?: () => void;
}

export function openMenuScreen(root: HTMLElement, options: MenuScreenOptions): AppScreen {
  const lifetime = new AbortController();
  const section = document.createElement('section');
  section.className = 'app-menu';
  section.dataset.testid = 'app-menu-screen';
  const heading = document.createElement('h1');
  heading.textContent = 'Campaign fixture shell';
  const intro = document.createElement('p');
  intro.className = 'app-menu-intro';
  intro.textContent = 'Choose a development story. The same shell, map, dialogue and battle modules run both.';
  const list = document.createElement('div');
  list.className = 'app-menu-list';
  const slots = document.createElement('fieldset');
  slots.className = 'app-save-slots';
  const legend = document.createElement('legend');
  legend.textContent = 'Save slots';
  slots.append(legend);
  for (const slot of options.slots ?? []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.testid = 'save-slot';
    button.textContent = `Slot ${slot.id} — ${slot.label}`;
    button.setAttribute('aria-pressed', String(slot.id === options.selectedSlot));
    button.addEventListener('click', () => options.onSelectSlot?.(slot.id), { signal: lifetime.signal });
    slots.append(button);
  }
  const load = document.createElement('button');
  load.type = 'button';
  load.textContent = 'Load selected slot';
  load.dataset.testid = 'menu-load';
  load.dataset.gameStart = '';
  load.disabled = !options.slots?.find((slot) => slot.id === options.selectedSlot)?.loadable;
  load.addEventListener('click', () => options.onLoad?.(), { signal: lifetime.signal });
  slots.append(load);
  for (const fixture of options.fixtures) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'app-menu-fixture';
    button.dataset.fixtureId = fixture.id;
    button.dataset.testid = `menu-start-${fixture.id}`;
    button.dataset.gameStart = '';
    button.textContent = fixture.label;
    list.append(button);
  }
  const note = document.createElement('p');
  note.className = 'app-menu-note';
  note.textContent = 'Development fixture · autosave between activities in the selected slot. No mid-activity resume, real story, progression or objectives.';
  section.append(heading, intro, slots, list, note);
  section.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button[data-fixture-id]');
    if (!(button instanceof HTMLButtonElement) || !section.contains(button)) return;
    const fixtureId = button.dataset.fixtureId;
    if (fixtureId) options.onStart(fixtureId);
  }, { signal: lifetime.signal });
  root.replaceChildren(section);
  return {
    dispose() {
      lifetime.abort();
      section.remove();
    },
  };
}
