/** Shared DOM helpers for the development pages. No game rules live here. */
export const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string,
  text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export const playButton = (file: string, label: string): HTMLButtonElement => {
  const button = element('button', undefined, `▶ ${label}`);
  button.type = 'button';
  button.addEventListener('click', () => {
    const audio = new Audio(file);
    audio.volume = 0.7;
    void audio.play().catch(() => {});
  });
  return button;
};

export const player = (file: string, loop: boolean): HTMLAudioElement => {
  const audio = element('audio');
  audio.controls = true;
  audio.preload = 'none';
  audio.src = file;
  audio.loop = loop;
  audio.volume = 0.6;
  return audio;
};

export const row = (...children: readonly (Node | string)[]): HTMLElement => {
  const line = element('div', 'row');
  for (const child of children) line.append(typeof child === 'string' ? document.createTextNode(child) : child);
  return line;
};

export const pages = [
  { id: 'maps', href: '/dev/maps.html', label: 'Maps', note: 'Every authored battle map with its real tileset and actors.' },
  { id: 'campaign-map', href: '/dev/campaign-map.html', label: 'Campaign map', note: 'Chapter and stage node map with authored backgrounds and the C3 mission fork.' },
  { id: 'editor', href: '/dev/map-editor.html', label: 'Map editor', note: 'Select panels to change elevation, add, move or remove panels, and edit encounter characters; saves JSON.' },
  { id: 'phandalin', href: '/dev/phandalin.html', label: 'Phandalin V7', note: 'The supplied town scene with the existing cast and authored walking routes.' },
  { id: 'cinematics', href: '/dev/cinematics.html', label: 'Cinematics', note: 'Prologue cinematics and the authored story scenes.' },
  { id: 'dialogues', href: '/dev/dialogues.html', label: 'Dialogues', note: 'Play any authored story dialogue scene.' },
  { id: 'barks', href: '/dev/barks.html', label: 'Battle barks', note: 'Every authored combat trigger line, shown as an in-battle comment.' },
  { id: 'characters', href: '/dev/characters.html', label: 'Characters', note: 'Every hero and enemy with stats and full kit.' },
  { id: 'abilities', href: '/dev/abilities.html', label: 'Abilities', note: 'All abilities with their cast sound.' },
  { id: 'audio', href: '/dev/audio.html', label: 'Audio', note: 'Catalog with role and ID filters.' },
] as const;

export type PageId = typeof pages[number]['id'];

/** Existing asset previews built from the shipped game art and audio, gathered in the hub. */
export const extras = [
  { href: '/portraits-preview.html', label: 'Cast portraits', note: 'Every expression of every speaker sheet.' },
  { href: '/sprites-preview.html', label: 'Battle sprites', note: 'Every combat state of the sprite atlas.' },
  { href: '/audio-preview.html', label: 'Audio audit', note: 'Minimal page with one player per catalog entry.' },
] as const;

/** Real links, one page each: navigation never replaces content in place. */
export function mountNav(current: PageId | 'index'): void {
  const nav = document.querySelector<HTMLElement>('#nav');
  if (!nav) return;
  const home = element('a', undefined, 'Hub');
  home.href = '/dev/';
  if (current === 'index') home.setAttribute('aria-current', 'page');
  nav.append(home);
  for (const page of pages) {
    const link = element('a', undefined, page.label);
    link.href = page.href;
    if (page.id === current) link.setAttribute('aria-current', 'page');
    nav.append(link);
  }
}
