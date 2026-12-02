import './gameViewport.css';

const VIRTUAL_WIDTH = 1280;
const VIRTUAL_HEIGHT = 720;

/** Current placement of the logical frame, used to invert the portable transform for input. */
interface Placement {
  readonly left: number;
  readonly top: number;
  readonly scale: number;
  readonly rotated: boolean;
}
let activeFrame: HTMLElement | null = null;
let placement: Placement | null = null;

/** Frame-local CSS pixels for a pointer event, including the 90° portable fallback rotation. */
export function clientToFrame(clientX: number, clientY: number): { x: number; y: number } | null {
  if (!placement) return null;
  const { left, top, scale, rotated } = placement;
  if (rotated) return { x: (clientY - top) / scale, y: (left - clientX) / scale };
  return { x: (clientX - left) / scale, y: (clientY - top) / scale };
}

/** Frame-local CSS pixels for a frame-local point, the inverse of `clientToFrame`. */
export function frameToClient(x: number, y: number): { x: number; y: number } | null {
  if (!placement) return null;
  const { left, top, scale, rotated } = placement;
  if (rotated) return { x: left - y * scale, y: top + x * scale };
  return { x: left + x * scale, y: top + y * scale };
}

/** Layout box inside the frame; offsets ignore transforms, unlike getBoundingClientRect. */
export function elementBoxInFrame(element: HTMLElement): { x: number; y: number; width: number; height: number } | null {
  if (!activeFrame || !activeFrame.contains(element)) return null;
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = element;
  while (node && node !== activeFrame) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  if (node !== activeFrame) return null;
  return { x, y, width: element.clientWidth, height: element.clientHeight };
}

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
  const rotateText = document.createElement('p');
  rotateText.className = 'game-rotate-text';
  rotateText.textContent = 'Rotate your device to landscape to play.';
  const rotateButton = document.createElement('button');
  rotateButton.type = 'button';
  rotateButton.className = 'game-rotate-play';
  rotateButton.dataset.testid = 'rotate-play';
  rotateButton.textContent = 'Play rotated';
  rotate.append(rotateText, rotateButton);
  rotate.hidden = true;
  let rotated = false;
  rotateButton.addEventListener('click', () => {
    rotated = true;
    update();
  }, { signal: lifetime.signal });
  frame.append(...roots);
  viewport.append(frame, rotate);
  document.body.append(viewport);
  document.documentElement.classList.add('game-viewport-mounted');
  activeFrame = frame;
  // Pointer capability, not window width: a narrow desktop window keeps dynamic layout.
  const mobile = window.matchMedia('(pointer: coarse)');

  async function enterFullscreen(): Promise<void> {
    if (!mobile.matches) return;
    try {
      // Called synchronously by the start click: awaiting anything first loses user activation.
      if (!document.fullscreenElement) await viewport.requestFullscreen();
      if (lifetime.signal.aborted) return;
      viewport.dataset.fullscreen = 'active';
    } catch {
      if (!lifetime.signal.aborted) viewport.dataset.fullscreen = 'unavailable';
      return; // Unsupported or denied fullscreen must never prevent starting a run.
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (value: 'landscape') => Promise<void>;
    };
    try { await orientation?.lock?.('landscape'); } catch { /* Manual rotation remains available. */ }
  }
  frame.addEventListener('click', (event) => {
    const start = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-game-start]') : null;
    if (start && !start.disabled) void enterFullscreen();
  }, { capture: true, signal: lifetime.signal });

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
    const portrait = height > width;
    // A user-requested rotated fallback lives only while the device stays portrait.
    if (!portrait) rotated = false;
    const turned = portable && rotated && portrait;
    const scale = portable
      ? (turned ? Math.min(width / logicalHeight, height / logicalWidth) : Math.min(width / logicalWidth, height / logicalHeight))
      : 1;
    const frameLeft = turned
      ? left + width / 2 + (logicalHeight * scale) / 2
      : left + (width - logicalWidth * scale) / 2;
    const frameTop = turned
      ? top + height / 2 - (logicalWidth * scale) / 2
      : top + (height - logicalHeight * scale) / 2;
    frame.style.width = `${logicalWidth}px`;
    frame.style.height = `${logicalHeight}px`;
    // Rotated mode places the frame with its own translate, so left/top must stay at zero.
    frame.style.left = turned ? '0px' : `${frameLeft}px`;
    frame.style.top = turned ? '0px' : `${frameTop}px`;
    frame.style.transformOrigin = '0 0';
    frame.style.transform = turned
      ? `translate(${frameLeft}px, ${frameTop}px) rotate(90deg) scale(${scale})`
      : portable ? `scale(${scale})` : 'none';
    frame.style.setProperty('--game-vw', `${logicalWidth / 100}px`);
    frame.style.setProperty('--game-vh', `${logicalHeight / 100}px`);
    viewport.dataset.rotated = frame.dataset.rotated = String(turned);
    placement = { left: frameLeft, top: frameTop, scale, rotated: turned };
    rotate.hidden = !portable || !portrait || turned;
    frame.inert = !rotate.hidden;
  }

  const observer = new ResizeObserver(update);
  observer.observe(viewport);
  window.addEventListener('resize', update, { signal: lifetime.signal });
  window.addEventListener('orientationchange', update, { signal: lifetime.signal });
  document.addEventListener('fullscreenchange', () => {
    viewport.dataset.fullscreen = document.fullscreenElement ? 'active' : 'windowed';
    update();
  }, { signal: lifetime.signal });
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
      activeFrame = null;
      placement = null;
    },
  };
}
