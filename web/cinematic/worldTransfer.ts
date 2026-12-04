import './worldTransfer.css';

/** DS1's world-transition.mjs sequence, adapted to an owned screen lifetime.
 * Unlike DS1's game-specific version, this does not open a world or play audio.
 */
export function openWorldTransfer(root: HTMLElement, onFinish: () => void): { dispose(): void } {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer = document.createElement('section');
  layer.className = 'world-warp';
  layer.dataset.testid = 'prologue-world-transfer';
  layer.setAttribute('aria-label', 'Portal transfer');
  const panel = document.createElement('div');
  layer.append(panel);
  root.replaceChildren(layer);
  let disposed = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const element = (tag: string, className: string, text: string): HTMLElement => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const later = (ms: number, action: () => void): void => {
    timers.push(setTimeout(() => { if (!disposed) action(); }, ms));
  };
  const loaderMs = reduced ? 120 : 1200;
  const cardMs = reduced ? 600 : 1300;
  panel.className = 'warp-panel warp-loader';
  const track = document.createElement('div');
  track.className = 'warp-track';
  const fill = document.createElement('div');
  fill.className = 'warp-fill';
  track.append(fill);
  panel.replaceChildren(
    element('div', 'warp-eyebrow', 'ADMINISTRADOR DEL SERVIDOR'),
    element('h2', 'warp-title', 'Preparando siguiente mundo...'),
    track,
    element('p', 'warp-log', 'Sesión finalizada. Transferiendo integrantes.'),
  );
  later(loaderMs, () => {
    panel.className = 'warp-panel warp-card';
    panel.replaceChildren(
      element('p', 'warp-number', 'DESTINO: DUNGEONS & DRAGONS'),
      element('h2', 'warp-card-title', 'Traslado en curso...'),
    );
  });
  later(loaderMs + cardMs, () => layer.classList.add('world-warp-out'));
  later(loaderMs + cardMs + 260, onFinish);
  return {
    dispose() {
      disposed = true;
      timers.forEach(clearTimeout);
      layer.remove();
    },
  };
}
