import { describe, expect, it } from 'vitest';
import { ENEMY_SHEET_VARIANTS, enemySheet } from '../web/enemySheets.js';

describe('enemy sprite sheets', () => {
  it('ships the three Cragmaw variants with walk, attack, hurt and death', () => {
    expect(ENEMY_SHEET_VARIANTS).toBe(3);
    for (let variant = 0; variant < ENEMY_SHEET_VARIANTS; variant++) {
      const sheet = enemySheet(variant);
      expect(sheet).not.toBeNull();
      expect(sheet!.map.frameWidth).toBe(256);
      expect(sheet!.map.frameHeight).toBe(224);
      expect(sheet!.map.animations.walk?.indices).toHaveLength(8);
      expect(sheet!.map.animations.attack?.indices).toHaveLength(8);
      expect(sheet!.map.animations.hurt?.indices).toHaveLength(4);
      expect(sheet!.map.animations.death?.indices).toHaveLength(6);
      expect(sheet!.back).toBeUndefined();
    }
  });

  it('wraps the variant index', () => {
    expect(enemySheet(ENEMY_SHEET_VARIANTS)).toBe(enemySheet(0));
    expect(enemySheet(99)).toBe(enemySheet(99 % ENEMY_SHEET_VARIANTS));
  });
});
