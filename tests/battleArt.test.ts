import { describe, expect, it } from 'vitest';
import { ALLY_CHARACTERS, characterAt, portraitArt } from '../web/characters.js';
import { ENEMY_FIGURE_VARIANTS, enemyFigureArt } from '../web/enemies.js';
import { FIGURE_POSES, allySprite } from '../web/battleSprites.js';

const decode = (source: string): string => {
  expect(source.startsWith('data:image/svg+xml,')).toBe(true);
  return decodeURIComponent(source.slice(source.indexOf(',') + 1));
};

describe('tactical character art', () => {
  it('maps the four approved allies to distinct portraits', () => {
    expect(ALLY_CHARACTERS).toEqual(['negro', 'jhony', 'papasito', 'papafrita']);
    expect(new Set(ALLY_CHARACTERS.map((character) => portraitArt(character))).size).toBe(4);
    for (const character of ALLY_CHARACTERS) expect(portraitArt(character)).toMatch(/\.png$/);
  });

  it('cycles positions through the four characters and ignores the sign', () => {
    expect([0, 1, 2, 3].map(characterAt)).toEqual(['negro', 'jhony', 'papasito', 'papafrita']);
    expect(characterAt(4)).toBe('negro');
    expect(characterAt(5)).toBe('jhony');
    expect(characterAt(-1)).toBe('jhony');
  });
});

describe('ally SVG battle sprites', () => {
  it('exposes every body part as a named group on the shared canvas', () => {
    for (const character of ALLY_CHARACTERS) {
      const svg = decode(allySprite(character));
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(svg).toContain('viewBox="0 0 64 88"');
      expect(svg).toContain('shape-rendering="crispEdges"');
      for (const part of ['back', 'leg-back', 'leg-front', 'arm-back', 'torso', 'head', 'arm-front', 'weapon']) {
        expect(svg).toContain(`id="${part}"`);
      }
      expect(svg).not.toMatch(/undefined|NaN/);
    }
  });

  it('generates distinct walk poses from the same parts', () => {
    for (const character of ALLY_CHARACTERS) {
      const poses = FIGURE_POSES.map((pose) => decode(allySprite(character, pose)));
      expect(new Set(poses).size).toBe(FIGURE_POSES.length);
      expect(poses[1]).toContain('id="leg-back" transform="rotate(16 28 62)"');
      expect(poses[2]).toContain('id="leg-back" transform="rotate(-16 28 62)"');
    }
  });

  it('keeps each character visually distinct', () => {
    const idles = ALLY_CHARACTERS.map((character) => decode(allySprite(character, 'idle')));
    expect(new Set(idles).size).toBe(4);
  });
});

describe('enemy tactical figures', () => {
  it('authors one distinct figure per palette on a shared canvas', () => {
    expect(ENEMY_FIGURE_VARIANTS).toBeGreaterThanOrEqual(2);
    const figures = Array.from({ length: ENEMY_FIGURE_VARIANTS }, (_unused, index) => decode(enemyFigureArt(index)));
    expect(new Set(figures).size).toBe(ENEMY_FIGURE_VARIANTS);
    for (const svg of figures) {
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(svg).toContain('viewBox="0 0 96 120"');
      expect(svg).toContain('shape-rendering="crispEdges"');
      expect(svg).not.toMatch(/undefined|NaN/);
    }
  });

  it('wraps unknown variants instead of rendering nothing', () => {
    expect(enemyFigureArt(ENEMY_FIGURE_VARIANTS)).toBe(enemyFigureArt(0));
    expect(enemyFigureArt(99)).toBe(enemyFigureArt(99 % ENEMY_FIGURE_VARIANTS));
  });
});
