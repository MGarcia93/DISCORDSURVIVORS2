import './gameViewport.css';

const VIRTUAL_WIDTH = 1280;
const VIRTUAL_HEIGHT = 720;

/** Presentation owner only: resizing never unmounts a screen or changes game state. */
export function createGameViewport(roots: readonly HTMLElement[]) {
  const lifetime = new AbortController();
  const viewport = document.createElement('div');
  viewport.className = 'game-viewport';
  const frame = document.createElement('div');
  frame.className = 'game-frame';
  const rotate = document.createElement('div');
  rotate.className = 'game-rotate';
  rotate.dataset.testid = 'rotate-device';
  rotate.setAttribute('role', 'status');
  rotate.textContent = 'Rotate your device to landscape to play.';
  rotate.hidden = true;
  frame.append(...roots);
  viewport.append(frame, rotate);
  document.body.append(viewport);
  document.documentElement.classList.add('game-viewport-mounted');
  // Pointer capability, not window width: a narrow desktop window keeps dynamic layout.
  const mobile = window.matchMedia('(pointer: coarse)');

  function update(): void {
    const portable = mobile.matches;
    viewport.dataset.portable = frame.dataset.portable = String(portable);
    const style = getComputedStyle(viewport);
    const left = parseFloat(style.paddingLeft) || 0;
    const top = parseFloat(style.paddingTop) || 0;
    const width = Math.max(1, viewport.clientWidth - left - (parseFloat(style.paddingRight) || 0));
    const height = Math.max(1, viewport.clientHeight - top - (parseFloat(style.paddingBottom) || 0));
    const logicalWidth = portable ? VIRTUAL_WIDTH : width;
    const logicalHeight = portable ? VIRTUAL_HEIGHT : height;
    const scale = portable ? Math.min(width / logicalWidth, height / logicalHeight) : 1;
    frame.style.width = `${logicalWidth}px`;
    frame.style.height = `${logicalHeight}px`;
    frame.style.left = `${left + (width - logicalWidth * scale) / 2}px`;
    frame.style.top = `${top + (height - logicalHeight * scale) / 2}px`;
    frame.style.transform = portable ? `scale(${scale})` : 'none';
    frame.style.setProperty('--game-vw', `${logicalWidth / 100}px`);
    frame.style.setProperty('--game-vh', `${logicalHeight / 100}px`);
    rotate.hidden = !portable || width >= height;
    frame.inert = !rotate.hidden;
  }

  const observer = new ResizeObserver(update);
  observer.observe(viewport);
  window.addEventListener('resize', update, { signal: lifetime.signal });
  window.addEventListener('orientationchange', update, { signal: lifetime.signal });
  document.addEventListener('fullscreenchange', update, { signal: lifetime.signal });
  mobile.addEventListener('change', update, { signal: lifetime.signal });
  update();

  return {
    frame,
    dispose() {
      lifetime.abort();
      observer.disconnect();
      document.body.append(...roots);
      viewport.remove();
      document.documentElement.classList.remove('game-viewport-mounted');
    },
  };
}
