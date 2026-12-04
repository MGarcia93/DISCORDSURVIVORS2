import type { AppScreen } from './shell.js';
import type { CampaignSlot } from '../persistence/campaignStorage.js';

const MENU_LOGO = new URL('../../context/ds2_logo_transparente.png', import.meta.url).href;

/** Presentation-safe summary: no fixture ids, phases or other internal names. */
export interface ProductSlot {
  readonly id: CampaignSlot;
  readonly title: string;
  readonly chapter: string | null;
  readonly stage: string | null;
  readonly state: string;
  readonly loadable: boolean;
  readonly empty: boolean;
  readonly party: readonly { readonly name: string; readonly portrait: string;
    readonly column: number; readonly row: number }[];
}

type ProductMenuOptions = {
  readonly slots?: readonly ProductSlot[];
  readonly selectedSlot?: CampaignSlot;
  readonly onSelectSlot?: (slot: CampaignSlot) => void;
  readonly onLoad?: () => void;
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

  function slotCard(slot: ProductSlot): HTMLButtonElement {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'save-card';
    control.dataset.testid = 'save-slot';
    control.dataset.slot = String(slot.id);
    control.dataset.loadable = String(slot.loadable);
    control.dataset.empty = String(slot.empty);
    const head = document.createElement('span');
    head.className = 'save-card-head';
    const title = document.createElement('span');
    title.className = 'save-card-title';
    title.textContent = slot.title;
    const state = document.createElement('span');
    state.className = 'save-card-state';
    state.textContent = slot.state;
    head.append(title, state);
    control.append(head);
    if (slot.chapter) {
      const progress = document.createElement('span');
      progress.className = 'save-card-progress';
      progress.textContent = slot.stage ? `${slot.chapter} · ${slot.stage}` : slot.chapter;
      control.append(progress);
    }
    if (slot.party.length) {
      const party = document.createElement('span');
      party.className = 'save-card-party';
      for (const member of slot.party) {
        const portrait = document.createElement('span');
        portrait.className = 'save-card-portrait';
        portrait.style.backgroundImage = `url("${member.portrait}")`;
        portrait.style.backgroundPosition = `${(member.column / 3) * 100}% ${(member.row / 2) * 100}%`;
        portrait.setAttribute('role', 'img');
        portrait.setAttribute('aria-label', member.name);
        portrait.title = member.name;
        party.append(portrait);
      }
      control.append(party);
    }
    if (slot.empty) {
      const mark = document.createElement('span');
      mark.className = 'save-card-empty';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '+';
      control.append(mark);
    }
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
      const logo = document.createElement('img');
      logo.className = 'app-menu-logo';
      logo.src = MENU_LOGO;
      logo.alt = '';
      logo.decoding = 'async';
      composition.append(logo, heading, intro, list, note);
      section.replaceChildren(composition);
    } else {
      heading.textContent = mode === 'new' ? 'New game' : 'Continue';
      const panel = document.createElement('div');
      panel.className = 'app-menu-panel';
      const logo = document.createElement('img');
      logo.className = 'app-menu-logo';
      logo.src = MENU_LOGO;
      logo.alt = '';
      logo.decoding = 'async';
      const slots = document.createElement('fieldset');
      slots.className = 'app-save-slots app-save-cards';
      const legend = document.createElement('legend');
      legend.textContent = 'Saved games';
      const cards = document.createElement('div');
      cards.className = 'save-card-grid';
      slots.append(legend, cards);
      const confirm = button(mode === 'new' ? 'Start new game' : 'Continue selected game',
        () => mode === 'new' ? options.onNewGame() : options.onLoad?.());
      confirm.dataset.gameStart = '';
      confirm.dataset.testid = mode === 'new' ? 'menu-new-confirm' : 'menu-load';
      const update = () => {
        for (const control of slots.querySelectorAll<HTMLButtonElement>('button[data-slot]')) {
          control.setAttribute('aria-pressed', String(!control.disabled && Number(control.dataset.slot) === selected));
        }
        confirm.disabled = mode === 'continue' && !options.slots?.find((slot) => slot.id === selected)?.loadable;
      };
      for (const slot of options.slots ?? []) {
        const control = slotCard(slot);
        control.disabled = mode === 'continue' && !slot.loadable;
        control.addEventListener('click', () => {
          selected = slot.id;
          options.onSelectSlot?.(selected);
          update();
        }, { signal: lifetime.signal });
        cards.append(control);
      }
      update();
      const actions = document.createElement('div');
      actions.className = 'save-actions';
      const back = button('Back', () => render('home'));
      back.classList.add('save-back');
      actions.append(back, confirm);
      panel.append(logo, heading, intro, slots, actions);
      section.replaceChildren(panel);
      list.replaceChildren();
    }
    if (focus) (section.querySelector<HTMLButtonElement>('button[data-slot]:not(:disabled)')
      ?? list.querySelector<HTMLButtonElement>('button')
      ?? section.querySelector<HTMLButtonElement>('button'))?.focus();
  }

  render('home', false);
  root.replaceChildren(section);
  return { dispose() { lifetime.abort(); section.remove(); } };
}
