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
  { id: 'audio', href: '/dev/audio.html', label: 'Audio', note: 'Catalog with role and ID filters.' },
  { id: 'maps', href: '/dev/maps.html', label: 'Maps', note: 'Authored maps, ambience and their encounter.' },
  { id: 'cinematics', href: '/dev/cinematics.html', label: 'Cinematics', note: 'Play the real scenes.' },
  { id: 'characters', href: '/dev/characters.html', label: 'Characters', note: 'Heroes, stats and full kit.' },
  { id: 'abilities', href: '/dev/abilities.html', label: 'Abilities', note: 'All abilities with their cast sound.' },
] as const;

export type PageId = typeof pages[number]['id'];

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
