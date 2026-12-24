/**
 * Player-owned board zoom preference: a multiplier applied on top of the automatic camera
 * framing shared by the tactical battle and its Map overview. DOM-free so the same module runs
 * in vitest and in the browser bundle; stored apart from campaign saves and audio levels.
 */
export interface BoardZoomStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type BoardZoomSaveResult =
  | { readonly ok: true; readonly zoom: number }
  | { readonly ok: false; readonly message: string };

export const boardZoomKey = 'ds2.view.settings';
export const defaultBoardZoom = 1;
export const MIN_BOARD_ZOOM = 0.6;
export const MAX_BOARD_ZOOM = 2;
export const BOARD_ZOOM_STEP = 0.1;

/** Clamp a zoom preference; anything that is not a finite number keeps the default. */
export function clampBoardZoom(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return defaultBoardZoom;
  const clamped = Math.min(MAX_BOARD_ZOOM, Math.max(MIN_BOARD_ZOOM, value));
  return Math.round(clamped * 100) / 100;
}

/** Tolerant decode: a missing or invalid stored preference keeps the default instead of failing. */
export function normalizeBoardZoom(input: unknown): number {
  const row = typeof input === 'object' && input !== null && !Array.isArray(input)
    ? input as Record<string, unknown> : {};
  return clampBoardZoom(row.boardZoom);
}

/** Effective zoom handed to the map viewport: never shrinks below the fitted framing. */
export function zoomedMapScale(adaptiveZoom: number, preference: number): number {
  return Math.max(1, adaptiveZoom * preference);
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** In-page subscribers, so the open battle follows a change made from Settings or the wheel. */
const listeners = new Set<(zoom: number) => void>();

export function createBoardZoomSettings(access: () => BoardZoomStorage) {
  return {
    read(): number {
      try {
        const raw = access().getItem(boardZoomKey);
        return raw === null ? defaultBoardZoom : normalizeBoardZoom(JSON.parse(raw));
      } catch {
        return defaultBoardZoom;
      }
    },
    write(zoom: number): BoardZoomSaveResult {
      const normalized = clampBoardZoom(zoom);
      let result: BoardZoomSaveResult = { ok: true, zoom: normalized };
      try {
        access().setItem(boardZoomKey, JSON.stringify({ boardZoom: normalized }));
      } catch (cause) {
        result = { ok: false, message: `Zoom settings storage failed: ${messageOf(cause)}` };
      }
      // The live view still follows the control even when storage is unavailable.
      for (const listener of listeners) listener(normalized);
      return result;
    },
    subscribe(listener: (zoom: number) => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
