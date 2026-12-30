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

  it('uses the cast clip when the ability requests it, even at melee range, and falls back when absent', () => {
    const maxi = resolveSprite('maxi')?.map;
    expect(maxi?.animations.cast).toBeDefined();
    expect(strikeClip(maxi!, true, 'cast')).toBe(maxi!.animations.cast);
    expect(strikeClip(maxi!, false, 'cast')).toBe(maxi!.animations.cast);
    expect(strikeClip(maxi!, false)).toBe(maxi!.animations.attack);
    const archer = resolveSprite('enemies/goblin-archer')?.map;
    expect(archer?.animations.ranged).toBeDefined();
    expect(archer?.animations.cast).toBeUndefined();
    expect(strikeClip(archer!, true, 'cast')).toBe(archer!.animations.ranged);
    expect(strikeClip(archer!, false, 'cast')).toBe(archer!.animations.attack);
  });

  it('spreads the clip over the whole strike window, even a three-frame one', () => {
    const front = characterSheet('negro').map.animations.ranged!;
    expect(strikeFrameIndex(front, 0)).toBe(0);
    expect(strikeFrameIndex(front, STRIKE_MS - 1)).toBe(front.frames - 1);
    const short = { row: 0, frames: 3, indices: [0, 1, 2] };
    expect(strikeFrameIndex(short, 0)).toBe(0);
    expect(strikeFrameIndex(short, 300)).toBe(1);
    expect(strikeFrameIndex(short, STRIKE_MS - 1)).toBe(2);
  });
});
