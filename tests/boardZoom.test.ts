import { describe, expect, it, vi } from 'vitest';
import {
  BOARD_ZOOM_STEP, MAX_BOARD_ZOOM, MIN_BOARD_ZOOM, boardZoomKey, clampBoardZoom, createBoardZoomSettings,
  normalizeBoardZoom, zoomedMapScale,
} from '../web/tactical/boardZoom.js';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string): string | null => data.get(key) ?? null,
    setItem: (key: string, value: string): void => { data.set(key, value); },
    data,
  };
}

describe('board zoom preference', () => {
  it('defaults to 100% when nothing or something invalid is stored', () => {
    expect(normalizeBoardZoom(undefined)).toBe(1);
    expect(normalizeBoardZoom('nope')).toBe(1);
    expect(normalizeBoardZoom({ boardZoom: Number.NaN })).toBe(1);
    expect(createBoardZoomSettings(() => memoryStorage()).read()).toBe(1);
    const broken = memoryStorage({ [boardZoomKey]: '{not json' });
    expect(createBoardZoomSettings(() => broken).read()).toBe(1);
  });

  it('clamps the preference between the minimum and maximum zoom', () => {
    expect(MIN_BOARD_ZOOM).toBeLessThan(1);
    expect(MAX_BOARD_ZOOM).toBeGreaterThan(1);
    expect(clampBoardZoom(99)).toBe(MAX_BOARD_ZOOM);
    expect(clampBoardZoom(0.01)).toBe(MIN_BOARD_ZOOM);
    expect(clampBoardZoom(1.25)).toBe(1.25);
    expect(normalizeBoardZoom({ boardZoom: 5 })).toBe(MAX_BOARD_ZOOM);
    expect(BOARD_ZOOM_STEP).toBeGreaterThan(0);
  });

  it('persists the round-tripped value under its own key and reports storage failures', () => {
    const storage = memoryStorage();
    const settings = createBoardZoomSettings(() => storage);
    const saved = settings.write(1.4);
    expect(saved).toEqual({ ok: true, zoom: 1.4 });
    expect(JSON.parse(storage.data.get(boardZoomKey)!)).toEqual({ boardZoom: 1.4 });
    expect(settings.read()).toBe(1.4);
    const failing = createBoardZoomSettings(() => ({
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    }));
    expect(failing.read()).toBe(1);
    expect(failing.write(1.5)).toEqual({ ok: false, message: 'Zoom settings storage failed: blocked' });
  });

  it('notifies subscribed screens on every write until they unsubscribe', () => {
    const storage = memoryStorage();
    const settings = createBoardZoomSettings(() => storage);
    const listener = vi.fn();
    const stop = settings.subscribe(listener);
    settings.write(1.3);
    expect(listener).toHaveBeenCalledWith(1.3);
    stop();
    settings.write(0.9);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('scales the automatic framing without ever shrinking past the fit', () => {
    expect(zoomedMapScale(1.5, 1)).toBe(1.5);
    expect(zoomedMapScale(1.5, 1.4)).toBeCloseTo(2.1);
    expect(zoomedMapScale(1.5, MIN_BOARD_ZOOM)).toBe(1);
    expect(zoomedMapScale(1, MIN_BOARD_ZOOM)).toBe(1);
  });
});
