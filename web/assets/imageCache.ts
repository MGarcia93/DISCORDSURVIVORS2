/**
 * Shared decoded-image cache for the browser presentation layer.
 *
 * Every screen reads images through this cache so an asset that was preloaded once is reused
 * without re-fetching or re-decoding when a battle, map or dialogue opens.
 */
export interface PreloadProgress {
  readonly loaded: number;
  readonly total: number;
  readonly failed: number;
}

const cache = new Map<string, HTMLImageElement>();
const decoded = new Set<string>();
const pending = new Map<string, Promise<HTMLImageElement | null>>();

/** Return the single image element for a URL, starting its load if it was not requested yet. */
export function cachedImage(url: string): HTMLImageElement {
  let image = cache.get(url);
  if (!image) {
    image = new Image();
    image.src = url;
    cache.set(url, image);
  }
  return image;
}

/** True once the image finished loading and decoding. */
export function isImageReady(url: string): boolean {
  if (!decoded.has(url)) return false;
  const image = cache.get(url);
  return !!image && image.complete && image.naturalWidth > 0;
}

/** URLs that still need loading or decoding; ready assets are skipped without an overlay. */
export function pendingImages(urls: Iterable<string>): string[] {
  const unique = new Set<string>();
  for (const url of urls) {
    if (typeof url === 'string' && url.length > 0 && !isImageReady(url)) unique.add(url);
  }
  return [...unique];
}

/** Load and decode one image; resolves null when the asset cannot be loaded. */
export function preloadImage(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const ready = cache.get(url);
  if (ready && isImageReady(url)) return Promise.resolve(ready);
  const inFlight = pending.get(url);
  if (inFlight) return inFlight;
  const image = cachedImage(url);
  const request = new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const fail = (): void => {
      if (settled) return;
      settled = true;
      decoded.delete(url);
      pending.delete(url);
      resolve(null);
    };
    const succeed = (): void => {
      if (settled) return;
      settled = true;
      decoded.add(url);
      pending.delete(url);
      resolve(image);
    };
    const finish = (loaded: boolean): void => {
      if (settled) return;
      if (!loaded) { fail(); return; }
      if (image.complete && image.naturalWidth > 0 && typeof image.decode === 'function') {
        image.decode().then(succeed, () => {
          if (image.complete && image.naturalWidth > 0) succeed(); else fail();
        });
        return;
      }
      if (image.complete && image.naturalWidth > 0) succeed(); else fail();
    };
    if (image.complete) { finish(image.naturalWidth > 0); return; }
    image.addEventListener('load', () => finish(image.naturalWidth > 0), { once: true });
    image.addEventListener('error', () => finish(false), { once: true });
  });
  pending.set(url, request);
  return request;
}

/** Preload and decode a batch of URLs, bounded by a small concurrent worker pool. */
export async function preloadImages(
  urls: Iterable<string>,
  onProgress?: (progress: PreloadProgress) => void,
  concurrency = 6,
): Promise<{ readonly loaded: number; readonly failed: readonly string[] }> {
  const unique = [...new Set([...urls].filter((url) => typeof url === 'string' && url.length > 0))];
  let loaded = 0;
  const failed: string[] = [];
  onProgress?.({ loaded: 0, total: unique.length, failed: 0 });
  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < unique.length) {
      const url = unique[cursor++]!;
      const image = await preloadImage(url);
      if (image) loaded++; else failed.push(url);
      onProgress?.({ loaded: loaded + failed.length, total: unique.length, failed: failed.length });
    }
  };
  const workers = Math.max(1, Math.min(concurrency, unique.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return { loaded, failed };
}
