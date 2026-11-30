import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALLY_CHARACTERS } from '../web/characters.js';
import { characterSheet, frameRect } from '../web/characterSheets.js';

describe('sprite-map sheets', () => {
  it('maps Negro to the supplied grid descriptor and animation indices', () => {
    const sheet = characterSheet('negro');
    expect(sheet).not.toBeNull();
    const map = sheet!.map;
    expect(map.frameWidth).toBe(256);
    expect(map.frameHeight).toBe(224);
    expect(map.columns).toBe(8);
    expect(map.rows).toBe(6);
    expect(map.anchorPixels).toEqual({ x: 128, y: 204 });
    expect(map.animations.idle?.indices).toEqual([0, 1, 2, 3, 4, 5]);
    expect(map.animations.walk?.indices).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    expect(map.animations.attack?.indices).toHaveLength(8);
    expect(map.animations.hurt?.indices).toHaveLength(4);
    expect(map.animations.death?.indices).toHaveLength(6);
    expect(frameRect(map, 8)).toEqual({ x: 0, y: 224, w: 256, h: 224 });
    expect(frameRect(map, 45)).toEqual({ x: 1280, y: 1120, w: 256, h: 224 });
    expect(sheet!.back?.map.animations.walk?.indices).toHaveLength(8);
    expect(sheet!.back?.map.animations.idle?.indices).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('ships the original grid PNG', () => {
    const png = readFileSync(fileURLToPath(new URL('../web/assets/sprites/negro/sheet.png', import.meta.url)));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
  });

  it('leaves characters without a sheet on the traced fallback', () => {
    for (const character of ALLY_CHARACTERS.filter((id) => id !== 'negro')) {
      expect(characterSheet(character)).toBeNull();
    }
  });
});
