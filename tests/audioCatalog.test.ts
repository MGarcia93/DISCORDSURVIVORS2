import { describe, expect, it } from 'vitest';
import { catalogIds, emptyAudioCatalog, findAudio } from '../web/audio/catalog.js';
import type { AudioCatalog } from '../web/audio/catalog.js';

const catalog: AudioCatalog = {
  entries: [
    { id: 'menu-theme', file: '/assets/audio/menu-theme.mp3', role: 'music', loop: true, gain: 1 },
    { id: 'ui-confirm', file: '/assets/audio/ui-confirm.ogg', role: 'ui', loop: false, gain: 0.8 },
  ],
};

describe('audio catalog', () => {
  it('resolves entries by ID and returns undefined for unknown or absent IDs', () => {
    expect(findAudio(catalog, 'menu-theme')?.file).toBe('/assets/audio/menu-theme.mp3');
    expect(findAudio(catalog, 'missing')).toBeUndefined();
    expect(findAudio(catalog, undefined)).toBeUndefined();
  });

  it('exposes every catalog ID once', () => {
    expect([...catalogIds(catalog)].sort()).toEqual(['menu-theme', 'ui-confirm']);
  });

  it('keeps the empty catalog usable and silent', () => {
    expect(emptyAudioCatalog.entries).toEqual([]);
    expect(findAudio(emptyAudioCatalog, 'menu-theme')).toBeUndefined();
    expect(catalogIds(emptyAudioCatalog).size).toBe(0);
  });
});
