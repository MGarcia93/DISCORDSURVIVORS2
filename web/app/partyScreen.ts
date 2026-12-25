import type { AppScreen } from './shell.js';
import './partyScreen.css';
import { SQUAD_LIMIT, type SquadRosterEntry } from './squad.js';
import papafritaSheet from '../assets/sprites/papafrita/sheet.png';
import negroSheet from '../assets/sprites/negro/sheet.png';
import maxiSheet from '../assets/sprites/maxi/sheet.png';
import johnnySheet from '../assets/sprites/johnny/sheet.png';
import papasitoSheet from '../assets/sprites/papasito/sheet.png';
import solagoSheet from '../assets/sprites/solago/sheet.png';
import warriorSheet from '../assets/sprites/warrior/sheet.png';
import solagoPortrait from '../../context/discord_survivors_2_retratos_128/solago.png';
import warriorPortrait from '../../context/discord_survivors_2_retratos_128/warrior.png';
import maxiPortrait from '../../context/discord_survivors_2_retratos_128/maxi.png';
import papafritaPortrait from '../../context/discord_survivors_2_retratos_128/papafrita.png';
import negroPortrait from '../../context/discord_survivors_2_retratos_128/negro.png';
import papasitoPortrait from '../../context/discord_survivors_2_retratos_128/papasito.png';
import johnnyPortrait from '../../context/discord_survivors_2_retratos_128/jhony.png';

export interface PartyAbilityView {
  readonly name: string;
  readonly description: string;
  readonly uses: string;
  readonly healing: boolean;
  readonly unlockLevel?: number | undefined;
}

export interface PartyMemberView extends SquadRosterEntry {
  readonly hp: number | null;
  readonly maxHp: number | null;
  readonly status: 'alive' | 'dead' | 'reserve';
  /** Null means the run has not supplied a current level; never infer it from unlocked abilities. */
  readonly level: number | null;
  readonly description?: string;
  readonly stats: { readonly attack: number; readonly defense: number; readonly speed: number; readonly move: number };
  readonly abilities: readonly PartyAbilityView[];
}

export type PartyTab = 'summary' | 'characters' | 'formation' | 'inventory';
type CharacterPage = 'status' | 'abilities' | 'outfits';
export interface PartyConsumableView {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly quantity: number;
  /** Healing restored outside combat; 0 marks a combat-only consumable. */
  readonly healing: number;
}
export interface PartyScreenOptions {
  readonly roster: readonly PartyMemberView[];
  readonly selected: readonly string[];
  readonly applied: readonly string[];
  readonly consumables: readonly PartyConsumableView[];
  /** Gold earned from story rewards; spending is not available. */
  readonly gold?: number;
  readonly initialTab?: PartyTab;
  readonly notice?: string;
  readonly onApply: (heroIds: readonly string[]) => void;
  readonly onClose: () => void;
  readonly onUseItem: (heroId: string, potionId: string) => void;
}

const SHEETS: Readonly<Record<string, string>> = {
  papafrita: papafritaSheet, negro: negroSheet, maxi: maxiSheet, johnny: johnnySheet,
  papasito: papasitoSheet, solago: solagoSheet, warrior: warriorSheet,
};
const SUPPLIED_PORTRAITS: Readonly<Record<string, string>> = {
  papafrita: papafritaPortrait, negro: negroPortrait, papasito: papasitoPortrait, johnny: johnnyPortrait,
  solago: solagoPortrait, warrior: warriorPortrait, maxi: maxiPortrait,
};
const TABS: readonly [PartyTab, string][] = [
  ['summary', 'Overview'], ['characters', 'Characters'], ['formation', 'Formation'], ['inventory', 'Inventory'],
];
const CHARACTER_PAGES: readonly [CharacterPage, string][] = [
  ['status', 'Status'], ['abilities', 'Abilities'], ['outfits', 'Outfits'],
];
const NUMERALS = ['I', 'II', 'III', 'IV'];

/** One menu shell, a global applied-party strip, and separate group/character management. */
export function openPartyScreen(root: HTMLElement, options: PartyScreenOptions): AppScreen {
  const lifetime = new AbortController();
  let view = new AbortController();
  let disposed = false;
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const covered = [...root.children].filter((node): node is HTMLElement => node instanceof HTMLElement)
    .map(element => ({ element, inert: element.inert }));
  const members = new Map(options.roster.map(member => [member.id, member]));
  const applied = options.applied.flatMap(id => members.get(id) ? [members.get(id)!] : []);
  let tab = options.initialTab ?? 'summary';
  let characterPage: CharacterPage = 'status';
  let focused = options.applied[0] ?? options.roster[0]?.id ?? '';
  let squad = [...options.selected].slice(0, SQUAD_LIMIT);
  let picked: string | null = null;
  let targeting = false;
  let selectedItem = options.consumables.find((entry) => entry.quantity > 0 && entry.healing > 0)?.id
    ?? options.consumables[0]?.id ?? '';
  let abilityIndex = 0;
  let notice = options.notice ?? '';

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  function control(label: string, id: string, action: () => void, className = 'pmenu-command'): HTMLButtonElement {
    const button = el('button', className, label);
    button.type = 'button';
    button.dataset.testid = id;
    button.addEventListener('click', action, { signal: view.signal });
    return button;
  }
  function portrait(member: PartyMemberView, className: string): HTMLElement {
    const box = el('span', `pmenu-portrait ${className}`);
    const source = SUPPLIED_PORTRAITS[member.id];
    if (source) {
      const image = el('img', '');
      image.src = source;
      image.alt = '';
      box.append(image);
    } else {
      box.classList.add('pmenu-cinematic');
      box.style.backgroundImage = `url("${member.portrait}")`;
      box.style.backgroundPosition = `${member.column / 3 * 100}% ${member.row / 2 * 100}%`;
    }
    box.setAttribute('aria-hidden', 'true');
    return box;
  }
  function sprite(member: PartyMemberView): HTMLElement {
    const art = el('span', 'pmenu-sprite');
    art.style.backgroundImage = `url("${SHEETS[member.id]}")`;
    art.setAttribute('aria-hidden', 'true');
    return art;
  }
  function hpText(member: PartyMemberView): string {
    return member.status === 'dead' ? 'Fallen' : member.hp === null ? 'Reserve' : `${member.hp} / ${member.maxHp}`;
  }
  function health(member: PartyMemberView): HTMLElement {
    const wrap = el('div', 'pmenu-health');
    const label = el('div', 'pmenu-health-label');
    label.append(el('span', '', 'HP'), el('strong', '', hpText(member)));
    wrap.append(label);
    if (member.hp !== null && member.maxHp) {
      const bar = el('span', 'pmenu-hp-track');
      const fill = el('i', '');
      fill.style.width = `${Math.max(0, Math.min(100, member.hp / member.maxHp * 100))}%`;
      bar.append(fill);
      wrap.append(bar);
    }
    return wrap;
  }
  function levelText(member: PartyMemberView): string {
    return member.level === null ? 'Level —' : `Level ${member.level}`;
  }
  function canHeal(member: PartyMemberView): boolean {
    const item = options.consumables.find((entry) => entry.id === selectedItem);
    return !!item && item.healing > 0 && item.quantity > 0
      && options.applied.includes(member.id) && member.status === 'alive' && member.hp !== null
      && member.maxHp !== null && member.hp < member.maxHp;
  }

  const overlay = el('div', 'app-party-overlay party-concepts');
  overlay.dataset.testid = 'party-screen';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'party-title');
  const frame = el('section', 'pmenu');
  const head = el('header', 'pmenu-head');
  const title = el('h2', 'pmenu-plaque', 'Party');
  title.id = 'party-title';
  const tabs = el('nav', 'pmenu-tabs');
  tabs.setAttribute('aria-label', 'Party sections');
  head.append(title, tabs);
  const body = el('div', 'pmenu-body');
  const current = el('aside', 'pmenu-current');
  current.dataset.testid = 'party-current';
  current.setAttribute('aria-label', 'Current combat party');
  const footer = el('footer', 'pmenu-foot');
  frame.append(head, body, current, footer);
  overlay.append(frame);

  function changeTab(next: PartyTab): void {
    tab = next;
    targeting = false;
    picked = null;
    notice = '';
    render(`party-tab-${next}`);
  }
  function characterSelector(targets = false): HTMLElement {
    const selector = el('nav', 'pmenu-selector');
    selector.dataset.testid = 'party-selector';
    selector.setAttribute('aria-label', targets ? 'Choose an item recipient' : 'Choose a character');
    for (const member of options.roster) {
      const button = control('', `party-hero-${member.id}`, () => {
        focused = member.id;
        abilityIndex = 0;
        if (targets) { if (canHeal(member)) options.onUseItem(member.id, selectedItem); return; }
        render(`party-hero-${member.id}`);
      }, 'pmenu-sprite-choice');
      button.setAttribute('aria-pressed', String(member.id === focused));
      button.setAttribute('aria-label', `${member.name}, ${levelText(member)}, ${hpText(member)}`);
      button.dataset.status = member.status;
      button.disabled = targets && !canHeal(member);
      button.append(sprite(member), el('span', 'pmenu-base'), el('strong', '', member.name),
        el('small', '', levelText(member)));
      selector.append(button);
    }
    return selector;
  }
  function renderOverview(): void {
    const overview = el('section', 'pmenu-overview');
    overview.dataset.testid = 'party-overview';
    const heading = el('div', 'pmenu-section-heading');
    heading.append(el('h3', '', 'Your company'), el('p', '', 'Current formation · Shared party overview'));
    const layout = el('div', 'pmenu-overview-layout');
    const lineup = el('div', 'pmenu-lineup');
    for (const [index, member] of applied.entries()) {
      const unit = control('', `party-overview-${member.id}`, () => {
        focused = member.id;
        characterPage = 'status';
        abilityIndex = 0;
        tab = 'characters';
        render('party-character-status');
      }, 'pmenu-overview-unit');
      unit.dataset.status = member.status;
      unit.append(sprite(member), el('span', 'pmenu-base'), el('strong', '', member.name),
        el('small', '', `${NUMERALS[index]} · ${levelText(member)}`), health(member));
      lineup.append(unit);
    }
    const info = el('aside', 'pmenu-group-info');
    const carried = options.consumables.filter((entry) => entry.quantity > 0);
    const gold = options.gold ?? 0;
    const goldText = Number.isInteger(gold) ? String(gold) : gold.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    info.append(el('h3', '', 'Ready to march'),
      el('p', '', `${applied.length} members in formation`),
      el('p', '', `${options.roster.length - applied.length} members in reserve`),
      el('p', 'party-gold', `Gold: ${goldText}`),
      el('p', '', carried.length ? carried.map((entry) => `${entry.label} ×${entry.quantity}`).join(' · ') : 'No consumables carried'),
      control('Change formation', 'party-change-formation', () => changeTab('formation')));
    layout.append(lineup, info);
    overview.append(heading, layout);
    body.append(overview);
  }
  function characterStatus(member: PartyMemberView): HTMLElement {
    const sheet = el('section', 'pmenu-status');
    sheet.append(portrait(member, 'pmenu-face-large'));
    const info = el('div', 'pmenu-status-info');
    info.append(el('h3', '', member.name), el('p', 'pmenu-role', `${levelText(member)} · ${
      member.status === 'dead' ? 'Fallen' : options.applied.includes(member.id) ? 'Marching' : 'Reserve'}`), health(member));
    const stats = el('dl', 'pmenu-stats');
    for (const [label, value] of [['Attack', member.stats.attack], ['Defense', member.stats.defense],
      ['Speed', member.stats.speed], ['Move', member.stats.move], ['Max HP', member.maxHp ?? '—'],
      ['Abilities', member.abilities.length]] as const) {
      const row = el('div', '');
      row.append(el('dt', '', label), el('dd', '', String(value)));
      stats.append(row);
    }
    info.append(stats);
    const description = el('aside', 'pmenu-biography');
    description.append(el('h4', '', 'Character description'),
      el('p', '', member.description || 'No character description has been authored yet.'));
    if (member.level === null) description.append(el('small', '', 'Current level has not been supplied by this run.'));
    sheet.append(info, description);
    return sheet;
  }
  function renderAbilityDescription(member: PartyMemberView, panel: HTMLElement): void {
    const ability = member.abilities[abilityIndex];
    panel.replaceChildren();
    panel.append(el('h3', '', ability?.name ?? 'No abilities'),
      el('p', 'pmenu-meta', ability ? `${ability.healing ? 'Healing' : 'Attack'} · Uses ${ability.uses}` : ''),
      el('p', '', ability?.description || 'No description available.'));
    if (ability?.unlockLevel !== undefined) panel.append(el('small', 'pmenu-meta', `Unlock level ${ability.unlockLevel}`));
  }
  function characterAbilities(member: PartyMemberView): HTMLElement {
    const layout = el('section', 'pmenu-character-abilities');
    const list = el('div', 'pmenu-ability-list');
    list.dataset.testid = 'party-abilities';
    const description = el('aside', 'pmenu-description');
    description.dataset.testid = 'party-ability-description';
    if (abilityIndex >= member.abilities.length) abilityIndex = 0;
    const update = (index: number): void => {
      abilityIndex = index;
      [...list.querySelectorAll('button')].forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      renderAbilityDescription(member, description);
    };
    member.abilities.forEach((ability, index) => {
      const button = control('', `party-ability-${index}`, () => update(index), 'pmenu-ability');
      button.setAttribute('aria-pressed', String(index === abilityIndex));
      button.append(el('span', '', ability.name), el('span', 'pmenu-meta', ability.uses));
      button.addEventListener('focus', () => update(index), { signal: view.signal });
      list.append(button);
    });
    renderAbilityDescription(member, description);
    layout.append(list, description);
    return layout;
  }
  function characterOutfits(member: PartyMemberView): HTMLElement {
    const panel = el('section', 'pmenu-outfits');
    panel.dataset.testid = 'party-outfits';
    const stage = el('div', 'pmenu-outfit-stage');
    stage.append(sprite(member), el('span', 'pmenu-base'));
    const info = el('div', '');
    info.append(el('small', 'pmenu-meta', 'CURRENT'), el('h3', '', member.name),
      el('p', '', 'Current appearance'), el('p', '', 'No alternate outfits are available yet. Outfits change appearance only, not attributes.'));
    panel.append(stage, info);
    return panel;
  }
  function renderCharacters(): void {
    const member = members.get(focused) ?? options.roster[0];
    if (!member) return;
    body.append(characterSelector());
    const panel = el('section', 'pmenu-character');
    panel.dataset.testid = 'party-character';
    const subnav = el('nav', 'pmenu-character-nav');
    subnav.setAttribute('aria-label', 'Character sections');
    subnav.append(el('strong', 'pmenu-character-name', member.name));
    for (const [id, label] of CHARACTER_PAGES) {
      const button = control(label, `party-character-${id}`, () => {
        characterPage = id;
        render(`party-character-${id}`);
      }, 'pmenu-character-tab');
      button.setAttribute('aria-pressed', String(id === characterPage));
      subnav.append(button);
    }
    panel.append(subnav, characterPage === 'status' ? characterStatus(member)
      : characterPage === 'abilities' ? characterAbilities(member) : characterOutfits(member));
    body.append(panel);
  }
  function renderFormation(): void {
    const formation = el('section', 'pmenu-formation');
    formation.append(el('h3', 'pmenu-formation-title', 'Choose your marching order'),
      el('p', 'pmenu-formation-help', 'Select a marching member, then another hero to swap or replace them.'));
    const field = el('div', 'pmenu-field');
    for (const member of options.roster) {
      const slot = squad.indexOf(member.id);
      const button = control('', `party-hero-${member.id}`, () => {
        if (member.status === 'dead') return;
        const origin = picked === null ? -1 : squad.indexOf(picked);
        if (slot >= 0) {
          if (picked === member.id) picked = null;
          else if (origin >= 0) {
            [squad[origin], squad[slot]] = [squad[slot]!, squad[origin]!];
            picked = null;
          } else picked = member.id;
        } else if (origin >= 0) {
          squad[origin] = member.id;
          picked = null;
        } else if (squad.length < SQUAD_LIMIT) squad.push(member.id);
        else { notice = 'Choose a marching member to replace first.'; render(`party-hero-${member.id}`); return; }
        notice = '';
        render(`party-hero-${member.id}`);
      }, 'pmenu-formation-unit');
      button.dataset.status = member.status;
      button.dataset.reserve = String(slot < 0);
      button.setAttribute('aria-pressed', String(picked === member.id));
      button.disabled = member.status === 'dead';
      button.append(sprite(member), el('span', 'pmenu-base'), el('strong', '', member.name),
        el('small', '', `${slot < 0 ? 'Reserve' : `Position ${NUMERALS[slot]}`} · ${levelText(member)}`));
      field.append(button);
    }
    const selection = el('div', 'pmenu-order');
    selection.dataset.testid = 'party-draft';
    selection.append(el('strong', '', picked ? `Selected: ${members.get(picked)?.name}` : `${squad.length} / ${SQUAD_LIMIT} selected`));
    const order = el('span', 'pmenu-draft-order', squad.map((id, index) => `${NUMERALS[index]} ${members.get(id)?.name}`).join(' · '));
    selection.append(order);
    if (picked !== null) selection.append(control('Move to reserve', 'party-vacate', () => {
      const member = members.get(picked!);
      if (member?.status === 'dead') return;
      squad = squad.filter(id => id !== picked);
      picked = null;
      render('party-apply');
    }));
    const apply = control('Confirm formation', 'party-apply', () => {
      if (squad.length > 0) options.onApply([...squad]);
    });
    apply.disabled = squad.length === 0;
    selection.append(apply);
    formation.append(field, selection);
    if (notice) formation.append(el('p', 'pmenu-notice', notice));
    body.append(formation);
  }
  function renderInventory(): void {
    const layout = el('section', 'pmenu-inventory');
    const stock = el('div', 'pmenu-stock');
    stock.append(el('h3', '', 'Shared inventory'));
    const items = options.consumables;
    const selected = items.find((entry) => entry.id === selectedItem) ?? items[0];
    for (const item of items) {
      const button = control('', `party-item-${item.id}`, () => {
        const wasTargeting = targeting && selectedItem === item.id;
        selectedItem = item.id;
        targeting = item.healing > 0 && item.quantity > 0 && !wasTargeting;
        const focus = targeting ? options.roster.find(canHeal)?.id : null;
        render(targeting && focus ? `party-hero-${focus}` : `party-item-${item.id}`);
      }, 'pmenu-ability');
      button.setAttribute('aria-pressed', String(targeting && selectedItem === item.id));
      button.disabled = item.quantity <= 0;
      button.append(el('span', '', item.label), el('strong', 'pmenu-meta', `× ${item.quantity}`));
      stock.append(button);
    }
    stock.append(el('p', 'pmenu-muted', items.some((entry) => entry.quantity > 0)
      ? 'Items are shared by the group.' : 'No consumables left.'));
    const description = el('aside', 'pmenu-description');
    if (!selected) description.append(el('p', 'pmenu-muted', 'No consumables carried.'));
    else {
      description.append(el('h3', '', selected.label),
        el('p', 'pmenu-meta', selected.healing > 0 ? 'Consumable · One ally' : 'Consumable · Combat only'),
        el('p', '', selected.description));
      if (selected.healing <= 0) description.append(el('p', 'pmenu-muted', 'This item can only be used during combat.'));
      else if (targeting && selectedItem === selected.id) description.append(el('p', '', 'Choose a wounded ally below. Escape cancels without using the item.'));
      else description.append(el('p', 'pmenu-muted', `Choose ${selected.label.toLowerCase()} to select its recipient.`));
    }
    if (notice) {
      const message = el('p', 'pmenu-notice', notice);
      message.dataset.testid = 'party-notice';
      message.setAttribute('role', 'status');
      description.append(message);
    }
    layout.append(stock, description);
    body.append(layout);
    if (targeting) body.append(characterSelector(true));
  }
  function render(requestedFocus?: string): void {
    const active = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.testid : undefined;
    const selectorScroll = body.querySelector('.pmenu-selector')?.scrollLeft ?? 0;
    view.abort();
    view = new AbortController();
    tabs.replaceChildren(); body.replaceChildren(); current.replaceChildren(); footer.replaceChildren();
    frame.dataset.tab = tab;
    frame.dataset.characterPage = characterPage;
    for (const [id, label] of TABS) {
      const button = control(label, `party-tab-${id}`, () => changeTab(id), 'pmenu-tab');
      button.setAttribute('aria-pressed', String(tab === id));
      tabs.append(button);
    }
    if (tab === 'summary') renderOverview();
    else if (tab === 'characters') renderCharacters();
    else if (tab === 'formation') renderFormation();
    else renderInventory();
    current.append(el('strong', 'pmenu-current-label', `Current party · ${applied.length} / ${SQUAD_LIMIT}`));
    for (const member of applied) {
      const button = control('', `party-current-${member.id}`, () => {
        focused = member.id;
        abilityIndex = 0;
        characterPage = 'status';
        changeTab('characters');
      }, 'pmenu-current-member');
      button.append(portrait(member, ''), el('span', '', member.name));
      current.append(button);
    }
    const hint = el('p', 'pmenu-hint', targeting ? 'Choose a wounded ally · Escape cancels'
      : tab === 'summary' ? 'Party overview · Choose a section to manage your company'
        : tab === 'characters' ? 'Choose a character · Inspect their record'
          : tab === 'formation' ? 'Choose a member → choose a position' : 'Choose item → choose recipient');
    hint.dataset.testid = 'party-hint';
    footer.append(hint, control('Return to map', 'party-close', options.onClose, 'pmenu-return'));
    const wanted = requestedFocus ?? active;
    const button = [...frame.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
      .find(node => node.dataset.testid === wanted);
    (button ?? tabs.querySelector<HTMLButtonElement>('[aria-pressed="true"]'))?.focus({ preventScroll: true });
    const selector = body.querySelector('.pmenu-selector');
    if (selector) selector.scrollLeft = selectorScroll;
  }

  frame.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation();
      if (targeting) { targeting = false; render(`party-item-${selectedItem}`); }
      else if (picked !== null) { picked = null; notice = ''; render(); }
      else if (tab === 'characters' && characterPage !== 'status') { characterPage = 'status'; render('party-character-status'); }
      else if (tab !== 'summary') changeTab('summary');
      else options.onClose();
      return;
    }
    const buttons = [...frame.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const active = document.activeElement as HTMLButtonElement;
    if (event.key === 'Tab') {
      if ((event.shiftKey && active === buttons[0]) || (!event.shiftKey && active === buttons.at(-1))) {
        event.preventDefault();
        (event.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
      }
    } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      const group = active?.closest('nav, .pmenu-ability-list, .pmenu-field');
      if (!group) return;
      const controls = [...group.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
      event.preventDefault(); event.stopPropagation();
      controls[(controls.indexOf(active) + step + controls.length) % controls.length]?.focus();
    }
  }, { signal: lifetime.signal });
  covered.forEach(({ element }) => { element.inert = true; });
  root.append(overlay);
  render();
  return { dispose() {
    if (disposed) return;
    disposed = true;
    view.abort(); lifetime.abort(); overlay.remove();
    covered.forEach(({ element, inert }) => { element.inert = inert; });
    if (previousFocus?.isConnected) previousFocus.focus();
  } };
}
