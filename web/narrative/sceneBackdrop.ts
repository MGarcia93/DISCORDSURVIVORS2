import { BOARD_THEMES } from '../tactical/themes.js';
import type { BoardThemeName } from '../tactical/themes.js';

/**
 * Paints the narrative stage with the same skyline language the tactical board uses, so a
 * dialogue reads as a scene of the same world instead of a floating panel. Presentation only:
 * no tile, prop or gameplay data is involved.
 */
export function paintSceneBackdrop(canvas: HTMLCanvasElement, themeName: BoardThemeName = 'stone'): void {
  const theme = BOARD_THEMES[themeName];
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const targetWidth = Math.round(width * ratio);
  const targetHeight = Math.round(height * ratio);
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.5, height * 0.58, 0, width * 0.5, height * 0.58, width * 0.62);
  glow.addColorStop(0, theme.horizon);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const ridge = (baseY: number, amplitude: number, color: string, phase: number): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 12) {
      const t = x / width;
      const y = baseY
        - Math.sin(t * Math.PI * 2 + phase) * amplitude
        - Math.sin(t * Math.PI * 6 + phase * 2) * amplitude * 0.32;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  };
  // Distant ridge, then a tree line hugging the sides so the cast keeps the middle.
  ctx.globalAlpha = 0.6;
  ridge(height * 0.5, height * 0.045, theme.silhouette, 1.6);
  ctx.globalAlpha = 1;

  const tree = (x: number, baseY: number, total: number, color: string): void => {
    ctx.fillStyle = color;
    for (let tier = 0; tier < 3; tier++) {
      const topY = baseY - total + tier * total * 0.26;
      const half = total * 0.32 * (1 - tier * 0.16);
      const tierHeight = total * 0.42;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x - half, topY + tierHeight);
      ctx.lineTo(x + half, topY + tierHeight);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(x - total * 0.035, baseY - total * 0.14, total * 0.07, total * 0.14);
  };
  const treeLine = height * 0.58;
  for (const [fraction, scale] of [[0.035, 1], [0.13, 0.82], [0.235, 0.64], [0.765, 0.64], [0.87, 0.82], [0.965, 1]] as const) {
    tree(width * fraction, treeLine, height * 0.34 * scale, theme.silhouette);
  }

  ctx.fillStyle = theme.ground[0]!;
  ctx.fillRect(0, height * 0.58, width, height * 0.42);
  ctx.fillStyle = theme.ground[1]!;
  ctx.fillRect(0, height * 0.66, width, height * 0.34);

  const vignette = ctx.createRadialGradient(width * 0.5, height * 0.55, height * 0.25, width * 0.5, height * 0.55, width * 0.8);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}
