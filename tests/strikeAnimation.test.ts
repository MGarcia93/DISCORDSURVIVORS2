import { describe, expect, it } from 'vitest';
import { characterSheet } from '../web/characterSheets.js';
import { enemySheet } from '../web/enemySheets.js';
import { resolveSprite } from '../web/tactical/spriteRegistry.js';
import { STRIKE_MS, strikeClip, strikeFrameIndex } from '../web/tactical/strikeAnimation.js';

describe('strike animation', () => {
  it('plays the ranged clip for a ranged strike when the sheet declares one', () => {
    const map = characterSheet('negro').map;
    expect(strikeClip(map, true)).toBe(map.animations.ranged);
  });

  it('keeps the melee attack clip for a melee strike even when a ranged clip exists', () => {
    const map = characterSheet('negro').map;
    expect(strikeClip(map, false)).toBe(map.animations.attack);
  });

  it('falls back to the attack clip when the sheet ships no ranged clip', () => {
    const ally = characterSheet('jhony').map;
    expect(strikeClip(ally, true)).toBe(ally.animations.attack);
    const enemy = enemySheet(1)?.map;
    expect(enemy).toBeDefined();
    expect(strikeClip(enemy!, true)).toBe(enemy!.animations.attack);
  });

  it('plays the cast clip for a distance strike when the sheet ships cast instead of ranged', () => {
    const caster = resolveSprite('enemies/nothic')?.map;
    expect(caster).toBeDefined();
    expect(strikeClip(caster!, true)).toBe(caster!.animations.cast);
    expect(strikeClip(caster!, false)).toBe(caster!.animations.attack);
  });

  it('spreads the clip over the whole strike window, even a three-frame one', () => {
    const front = characterSheet('negro').map.animations.ranged!;
    expect(strikeFrameIndex(front, 0)).toBe(0);
    expect(strikeFrameIndex(front, STRIKE_MS - 1)).toBe(front.frames - 1);
    const back = characterSheet('negro').back!.map.animations.ranged!;
    expect(back.frames).toBe(3);
    expect(strikeFrameIndex(back, 300)).toBe(1);
    expect(strikeFrameIndex(back, STRIKE_MS - 1)).toBe(2);
  });
});
