/**
 * Minimal application shell: one active screen at a time, a shared title/menu bar,
 * and idempotent disposal. It owns navigation lifetime only, never game progress.
 */
export interface AppScreen {
  readonly dispose: () => void;
}

export interface AppShell {
  readonly content: HTMLElement;
  readonly show: (screen: AppScreen) => void;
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
  menu.textContent = 'Menu';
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
    show(screen) {
      if (disposed) { screen.dispose(); return; }
      current?.dispose();
      current = screen;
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
