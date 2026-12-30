import './worldTransfer.css';

const firstClearKey = 'ds2.finale.first-clear';

export function claimFirstFinale(storage: Pick<Storage, 'getItem' | 'setItem'>): boolean {
  if (storage.getItem(firstClearKey) !== null) return false;
  storage.setItem(firstClearKey, '1');
  return true;
}

export function nextGameDestination(configured: string | undefined): string | null {
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return null;
    url.searchParams.set('from', 'discord-survivors-2');
    return url.href;
  } catch { return null; }
}

export function openFinaleTransfer(root: HTMLElement, destination: string | null,
  onExit: () => void): { dispose(): void } {
  const section = document.createElement('section');
  section.className = 'world-warp';
  section.dataset.testid = 'finale-transfer';
  section.setAttribute('aria-label', 'Transferencia al siguiente juego');
  const panel = document.createElement('div');
  panel.className = 'warp-panel warp-loader';
  const title = document.createElement('h2');
  title.className = 'warp-title';
  title.textContent = 'Cargando siguiente juego…';
  const track = document.createElement('div');
  track.className = 'warp-track';
  track.setAttribute('aria-hidden', 'true');
  const fill = document.createElement('div');
  fill.className = 'warp-fill';
  track.append(fill);
  const status = document.createElement('p');
  status.className = 'warp-log';
  status.setAttribute('role', 'status');
  status.textContent = "Destino: Beat ’em up (multijugador)";
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Continuar';
  button.hidden = true;
  button.onclick = onExit;
  panel.append(title, track, status, button);
  section.append(panel);
  root.replaceChildren(section);
  const timer = window.setTimeout(() => {
    if (destination) {
      try { window.location.assign(destination); return; } catch { /* Keep the completed run accessible. */ }
    }
    title.textContent = 'Transferencia en espera';
    status.textContent = 'El siguiente juego todavía no está disponible.';
    button.hidden = false;
    button.focus();
  }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 450 : 1650);
  return { dispose() { window.clearTimeout(timer); section.remove(); } };
}
