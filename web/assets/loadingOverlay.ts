import { pendingImages, preloadImages } from './imageCache.js';
import type { PreloadProgress } from './imageCache.js';

/** Minimal full-screen loading gate shown while pending art loads and decodes. */
export interface AssetLoadingOverlay {
  readonly update: (progress: PreloadProgress) => void;
  readonly close: () => void;
}

export function openAssetLoadingOverlay(label: string): AssetLoadingOverlay {
  const overlay = document.createElement('div');
  overlay.className = 'asset-loading';
  overlay.dataset.testid = 'asset-loading';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  const card = document.createElement('div');
  card.className = 'asset-loading-card';
  const eyebrow = document.createElement('p');
  eyebrow.className = 'asset-loading-eyebrow';
  eyebrow.textContent = 'DISCORD SURVIVORS 2';
  const heading = document.createElement('p');
  heading.className = 'asset-loading-label';
  heading.textContent = label;
  const track = document.createElement('div');
  track.className = 'asset-loading-track';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  const fill = document.createElement('div');
  fill.className = 'asset-loading-fill';
  track.append(fill);
  const detail = document.createElement('p');
  detail.className = 'asset-loading-detail';
  detail.textContent = 'Preparando recursos…';
  card.append(eyebrow, heading, track, detail);
  overlay.append(card);
  document.body.append(overlay);
  return {
    update(progress) {
      const done = progress.loaded + progress.failed;
      const percent = progress.total === 0 ? 100 : Math.round((done / progress.total) * 100);
      fill.style.width = `${percent}%`;
      track.setAttribute('aria-valuenow', String(percent));
      detail.textContent = `${done} / ${progress.total} imágenes`;
    },
    close() { overlay.remove(); },
  };
}

/**
 * Wait until every URL is loaded and decoded before a screen paints. Already-ready assets skip the
 * overlay entirely, so repeat transitions never flicker.
 */
export async function awaitAssets(
  label: string, urls: Iterable<string>,
): Promise<{ readonly loaded: number; readonly failed: readonly string[] }> {
  const pending = pendingImages(urls);
  if (pending.length === 0) return { loaded: 0, failed: [] };
  const overlay = openAssetLoadingOverlay(label);
  try {
    const result = await preloadImages(pending, (progress) => overlay.update(progress));
    if (result.failed.length > 0) console.warn('[assets] No se pudieron cargar:', result.failed);
    return result;
  } finally {
    overlay.close();
  }
}
