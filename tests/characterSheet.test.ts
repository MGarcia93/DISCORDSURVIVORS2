import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALLY_CHARACTERS } from '../web/characters.js';
import { characterSheet, frameRect } from '../web/characterSheets.js';

describe('sprite-map sheets', () => {
  it('maps Negro to the supplied grid descriptor and animation indices', () => {
    const map = characterSheet('negro').map;
    expect(map.frameWidth).toBe(256);
    expect(map.frameHeight).toBe(224);
    expect(map.columns).toBe(8);
    expect(map.rows).toBe(8);
    expect(map.animations.ranged).toEqual({
      row: 6, frames: 8, indices: [48, 49, 50, 51, 52, 53, 54, 55],
    });
    expect(map.animations.cast).toEqual({
      row: 7, frames: 8, indices: [56, 57, 58, 59, 60, 61, 62, 63],
    });
    expect(map.anchorPixels).toEqual({ x: 125, y: 203 });
    expect(map.animations.idle?.indices).toEqual([0, 1, 2, 3, 4, 5]);
    expect(map.animations.walk?.indices).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    expect(map.animations.attack?.indices).toHaveLength(8);
    expect(map.animations.hurt?.indices).toHaveLength(4);
    expect(map.animations.death?.indices).toHaveLength(6);
    expect(frameRect(map, 8)).toEqual({ x: 0, y: 224, w: 256, h: 224 });
    expect(frameRect(map, 45)).toEqual({ x: 1280, y: 1120, w: 256, h: 224 });
    expect(characterSheet('negro').back?.map.animations.walk?.indices).toHaveLength(8);
    expect(characterSheet('negro').back?.map.animations.idle?.indices).toEqual([0, 1, 2, 3, 4, 5]);
    expect(characterSheet('negro').back?.map.rows).toBe(8);
    expect(characterSheet('negro').back?.map.animations.ranged?.indices).toEqual([48, 49, 50, 51, 52, 53, 54, 55]);
    expect(characterSheet('negro').back?.map.animations.cast?.indices).toEqual([56, 57, 58, 59, 60, 61, 62, 63]);
    expect(characterSheet('negro').back?.map.anchorPixels).toEqual({ x: 127, y: 202 });
  });

  it('ships a PNG matching the declared grid', () => {
    const png = readFileSync(fileURLToPath(new URL('../web/assets/sprites/negro/sheet.png', import.meta.url)));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    const { map } = characterSheet('negro');
    expect(png.readUInt32BE(16)).toBe(map.frameWidth * map.columns);
    expect(png.readUInt32BE(20)).toBe(map.frameHeight * map.rows);
  });

  it('ships a front and back sheet for every approved character', () => {
    for (const character of ALLY_CHARACTERS) {
      const sheet = characterSheet(character);
      expect(sheet.map.frameWidth).toBe(256);
      expect(sheet.map.animations.walk?.indices).toHaveLength(8);
      expect(sheet.back?.map.animations.walk?.indices).toHaveLength(8);
    }
  });
});
