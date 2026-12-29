import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import abilitiesFile from '../data/combat/abilities.json' with { type: 'json' };
import { resolveSprite } from '../web/tactical/spriteRegistry.js';

const abilities = abilitiesFile.abilities as readonly Record<string, any>[];
const withSprite = abilities.filter((ability) => ability.sprite);

describe('ability effect sheets', () => {
  it('points every authored sprite ability at its own 362x362 three-row sheet', () => {
    expect(withSprite.length).toBeGreaterThan(0);
    for (const ability of withSprite) {
      const sheetId = ability.sprite.sheet as string;
      expect(sheetId, ability.id).toBe(`abilities/${ability.id}`);
      expect(ability.sprite.states, ability.id).toEqual(['windup', 'travel', 'impact']);
      const sprite = resolveSprite(sheetId);
      expect(sprite, `${ability.id} resolves`).not.toBeNull();
      expect(sprite?.map.frameWidth, ability.id).toBe(362);
      expect(sprite?.map.frameHeight, ability.id).toBe(362);
      expect(sprite?.map.columns, ability.id).toBe(4);
      expect(sprite?.map.rows, ability.id).toBe(3);
      expect(sprite?.map.anchorPixels, ability.id).toEqual({ x: 181, y: 181 });
      expect(sprite?.map.animations.windup, ability.id).toEqual({ row: 0, frames: 4, indices: [0, 1, 2, 3] });
      expect(sprite?.map.animations.travel, ability.id).toEqual({ row: 1, frames: 4, indices: [4, 5, 6, 7] });
      expect(sprite?.map.animations.impact, ability.id).toEqual({ row: 2, frames: 4, indices: [8, 9, 10, 11] });
      const png = readFileSync(fileURLToPath(
        new URL(`../web/assets/sprites/abilities/${ability.id}/sheet.png`, import.meta.url)));
      expect(png.subarray(1, 4).toString(), ability.id).toBe('PNG');
      expect(png.readUInt32BE(16), `${ability.id} width`).toBe(362 * 4);
      expect(png.readUInt32BE(20), `${ability.id} height`).toBe(362 * 3);
    }
  });
});
