/**
 * Minimal application shell: one active screen at a time, a shared title/menu bar,
 * and idempotent disposal. It owns navigation lifetime only, never game progress.
 */
export interface AppScreen {
  readonly dispose: () => void;
}

export interface ShowOptions {
  /** Product screens that own their own branding hide the shared title bar. */
  readonly bar?: boolean;
}

export interface AppShell {
  readonly content: HTMLElement;
  readonly show: (screen: AppScreen, options?: ShowOptions) => void;
  readonly setTitle: (title: string) => void;
  readonly setMenuVisible: (visible: boolean) => void;
  readonly setMessage: (message: string) => void;
  readonly onMenu: (handler: () => void) => void;
  readonly dispose: () => void;
}

export function createAppShell(root: HTMLElement): AppShell {
  const lifetime = new AbortController();
  const shell = document.createElement('div');
  shell.className = 'app-shell';
  const bar = document.createElement('header');
  bar.className = 'app-bar';
  const menu = document.createElement('button');
  menu.type = 'button';
  menu.className = 'app-menu-button';
  menu.textContent = '☰';
  menu.title = 'Menu';
  menu.setAttribute('aria-label', 'Menu');
  menu.dataset.testid = 'app-menu';
  menu.hidden = true;
  const title = document.createElement('p');
  title.className = 'app-title';
  title.dataset.testid = 'app-title';
  const message = document.createElement('p');
  message.className = 'app-message';
  message.dataset.testid = 'app-message';
  message.setAttribute('role', 'alert');
  bar.append(menu, title, message);
  const content = document.createElement('div');
  content.className = 'app-content';
  content.dataset.testid = 'app-content';
  shell.append(bar, content);
  root.replaceChildren(shell);

  let current: AppScreen | null = null;
  let menuHandler: (() => void) | null = null;
  let disposed = false;
  menu.addEventListener('click', () => {
    if (!disposed) menuHandler?.();
  }, { signal: lifetime.signal });

  return {
    content,
    show(screen, options = {}) {
      if (disposed) { screen.dispose(); return; }
      current?.dispose();
      current = screen;
      bar.hidden = options.bar === false;
      shell.dataset.bar = bar.hidden ? 'hidden' : 'shown';
    },
    setTitle(text) { title.textContent = text; },
    setMenuVisible(visible) { menu.hidden = !visible; },
    setMessage(text) { message.textContent = text; },
    onMenu(handler) { menuHandler = handler; },
    dispose() {
      if (disposed) return;
      disposed = true;
      lifetime.abort();
      current?.dispose();
      current = null;
      menuHandler = null;
      shell.remove();
    },
  };
}
