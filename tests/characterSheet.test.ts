import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALLY_CHARACTERS } from '../web/characters.js';
import { characterSheet } from '../web/characterSheets.js';

describe('sprite-map sheets', () => {
  it('maps Negro to the original animation sheet with every used row', () => {
    const sheet = characterSheet('negro');
    expect(sheet).not.toBeNull();
    const rows = sheet!.map.rows;
    expect(rows.idle).toHaveLength(6);
    expect(rows.walk).toHaveLength(8);
    expect(rows.hurt).toHaveLength(4);
    expect(rows.dead).toHaveLength(6);
    for (const frames of Object.values(rows)) {
      for (const frame of frames) {
        expect(frame.x).toBeGreaterThanOrEqual(0);
        expect(frame.y).toBeGreaterThanOrEqual(0);
        expect(frame.w).toBeGreaterThan(0);
        expect(frame.h).toBeGreaterThan(0);
      }
    }
    const png = readFileSync(fileURLToPath(new URL('../web/assets/sprites/negro/sheet.png', import.meta.url)));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
  });

  it('leaves characters without a sheet on the traced fallback', () => {
    for (const character of ALLY_CHARACTERS.filter((id) => id !== 'negro')) {
      expect(characterSheet(character)).toBeNull();
    }
  });
});
