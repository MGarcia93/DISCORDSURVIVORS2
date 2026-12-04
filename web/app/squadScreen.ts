import type { AppScreen } from './shell.js';
import { SQUAD_LIMIT, type SquadRosterEntry } from './squad.js';

const MENU_LOGO = new URL('../../context/ds2_logo_transparente.png', import.meta.url).href;

export interface SquadScreenOptions {
  readonly roster: readonly SquadRosterEntry[];
  readonly initial: readonly string[];
  readonly onConfirm: (heroIds: readonly string[]) => void;
  readonly onCancel: () => void;
}

/** Squad picker shown after choosing a save slot, before the campaign starts. */
export function openSquadScreen(root: HTMLElement, options: SquadScreenOptions): AppScreen {
  const lifetime = new AbortController();
  const section = document.createElement('section');
  section.className = 'app-menu app-product-menu';
  section.dataset.mode = 'squad';
  section.dataset.testid = 'squad-screen';

  const panel = document.createElement('div');
  panel.className = 'app-menu-panel app-squad-panel';
  const logo = document.createElement('img');
  logo.className = 'app-menu-logo';
  logo.src = MENU_LOGO;
  logo.alt = '';
  logo.decoding = 'async';
  const heading = document.createElement('h1');
  heading.textContent = 'Choose your squad';
  const intro = document.createElement('p');
  intro.className = 'app-menu-intro';
  intro.textContent = 'Pick up to four heroes for combat. Story scenes still feature everyone.';

  let selected = [...options.initial].slice(0, SQUAD_LIMIT);
  const grid = document.createElement('div');
  grid.className = 'squad-grid';
  const count = document.createElement('p');
  count.className = 'squad-count';
  const actions = document.createElement('div');
  actions.className = 'save-actions';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'app-menu-fixture save-back';
  back.textContent = 'Back';
  back.dataset.testid = 'squad-back';
  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'app-menu-fixture';
  start.textContent = 'Start adventure';
  start.dataset.testid = 'squad-confirm';

  const cards = new Map<string, HTMLButtonElement>();

  function paint(): void {
    count.textContent = `${selected.length} of ${SQUAD_LIMIT} chosen`;
    start.disabled = selected.length === 0;
    for (const [id, card] of cards) {
      const index = selected.indexOf(id);
      card.setAttribute('aria-pressed', String(index >= 0));
      card.dataset.selected = String(index >= 0);
      const full = selected.length >= SQUAD_LIMIT && index < 0;
      card.setAttribute('aria-disabled', String(full));
      const badge = card.querySelector<HTMLElement>('.squad-order');
      if (badge) badge.textContent = index >= 0 ? String(index + 1) : '';
    }
  }

  for (const hero of options.roster) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'squad-card';
    card.dataset.heroId = hero.id;
    card.dataset.testid = `squad-hero-${hero.id}`;
    card.setAttribute('aria-label', hero.name);
    const portrait = document.createElement('span');
    portrait.className = 'squad-portrait';
    portrait.style.backgroundImage = `url("${hero.portrait}")`;
    portrait.style.backgroundPosition = `${(hero.column / 3) * 100}% ${(hero.row / 2) * 100}%`;
    portrait.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'squad-name';
    name.textContent = hero.name;
    const order = document.createElement('span');
    order.className = 'squad-order';
    order.setAttribute('aria-hidden', 'true');
    card.append(portrait, name, order);
    card.addEventListener('click', () => {
      const index = selected.indexOf(hero.id);
      if (index >= 0) selected.splice(index, 1);
      else if (selected.length < SQUAD_LIMIT) selected.push(hero.id);
      else return;
      paint();
    }, { signal: lifetime.signal });
    cards.set(hero.id, card);
    grid.append(card);
  }

  back.addEventListener('click', options.onCancel, { signal: lifetime.signal });
  start.addEventListener('click', () => {
    if (selected.length > 0) options.onConfirm([...selected]);
  }, { signal: lifetime.signal });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); options.onCancel(); }
  }, { signal: lifetime.signal });

  paint();
  actions.append(back, start);
  panel.append(logo, heading, intro, count, grid, actions);
  section.append(panel);
  root.replaceChildren(section);
  return {
    dispose() { lifetime.abort(); section.remove(); },
  };
}
