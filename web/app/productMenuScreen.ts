import type { AppScreen } from './shell.js';
import type { MenuScreenOptions } from './menuScreen.js';
import type { CampaignSlot } from '../persistence/campaignStorage.js';

type ProductMenuOptions = Pick<MenuScreenOptions, 'slots' | 'selectedSlot' | 'onSelectSlot' | 'onLoad'> & {
  readonly onNewGame: () => void;
  readonly onAudioSettings: () => void;
};

/** Product navigation only; the application retains ownership of saves and runs. */
export function openProductMenuScreen(root: HTMLElement, options: ProductMenuOptions): AppScreen {
  const lifetime = new AbortController();
  const section = document.createElement('section');
  section.className = 'app-menu app-product-menu';
  section.dataset.testid = 'app-menu-screen';
  let selected: CampaignSlot = options.selectedSlot ?? 1;

  function button(label: string, action: () => void): HTMLButtonElement {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'app-menu-fixture';
    control.textContent = label;
    control.addEventListener('click', action, { signal: lifetime.signal });
    return control;
  }

  function render(mode: 'home' | 'new' | 'continue', focus = true): void {
    section.dataset.mode = mode;
    const heading = document.createElement('h1');
    heading.textContent = mode === 'home' ? 'Discord Survivors 2'
      : mode === 'new' ? 'New game — choose a save slot' : 'Continue — choose a save slot';
    const intro = document.createElement('p');
    intro.className = 'app-menu-intro';
    intro.textContent = mode === 'home' ? 'La Campaña Perdida'
      : mode === 'new' ? 'Choose where to save. Replacing an existing game requires confirmation.'
        : 'Choose the game to resume from its last saved activity.';
    const list = document.createElement('div');
    list.className = 'app-menu-list';
    section.replaceChildren(heading, intro, list);
    if (mode === 'home') {
      list.append(button('New game', () => render('new')), button('Continue', () => render('continue')));
      const audio = button('Audio settings', options.onAudioSettings);
      audio.dataset.testid = 'menu-audio-settings';
      list.append(audio);
      const note = document.createElement('p');
      note.className = 'app-menu-note';
      note.textContent = 'Playable chapter preview · saves between activities. Party selection is not available yet.';
      section.append(note);
      const composition = document.createElement('div');
      composition.className = 'app-menu-composition';
      composition.append(heading, intro, list, note);
      section.replaceChildren(composition);
    } else {
      const slots = document.createElement('fieldset');
      slots.className = 'app-save-slots';
      const legend = document.createElement('legend');
      legend.textContent = 'Save slots';
      slots.append(legend);
      const confirm = button(mode === 'new' ? 'Start new game' : 'Continue selected game',
        () => mode === 'new' ? options.onNewGame() : options.onLoad?.());
      confirm.dataset.gameStart = '';
      confirm.dataset.testid = mode === 'new' ? 'menu-new-confirm' : 'menu-load';
      const update = () => {
        for (const control of slots.querySelectorAll<HTMLButtonElement>('button[data-slot]')) {
          control.setAttribute('aria-pressed', String(Number(control.dataset.slot) === selected));
        }
        confirm.disabled = mode === 'continue' && !options.slots?.find((slot) => slot.id === selected)?.loadable;
      };
      for (const slot of options.slots ?? []) {
        const control = button(`Slot ${slot.id} — ${slot.label}`, () => {
          selected = slot.id;
          options.onSelectSlot?.(selected);
          update();
        });
        control.dataset.testid = 'save-slot';
        control.dataset.slot = String(slot.id);
        slots.append(control);
      }
      update();
      list.append(slots, confirm, button('Back', () => render('home')));
    }
    if (focus) list.querySelector<HTMLButtonElement>('button')?.focus();
  }

  render('home', false);
  root.replaceChildren(section);
  return { dispose() { lifetime.abort(); section.remove(); } };
}
