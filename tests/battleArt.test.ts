import { describe, expect, it } from 'vitest';
import { ALLY_CHARACTERS, characterAt, figureArt, portraitArt } from '../web/characters.js';
import { ENEMY_FIGURE_VARIANTS, enemyFigureArt } from '../web/enemies.js';

describe('tactical character art', () => {
  it('maps the four approved allies to distinct figures and portraits', () => {
    expect(ALLY_CHARACTERS).toEqual(['negro', 'jhony', 'papasito', 'papafrita']);
    expect(new Set(ALLY_CHARACTERS.map((character) => figureArt(character))).size).toBe(4);
    expect(new Set(ALLY_CHARACTERS.map((character) => portraitArt(character))).size).toBe(4);
    for (const character of ALLY_CHARACTERS) {
      expect(figureArt(character)).toMatch(/\.png$/);
      expect(portraitArt(character)).toMatch(/\.png$/);
    }
  });

  it('cycles positions through the four characters and ignores the sign', () => {
    expect([0, 1, 2, 3].map(characterAt)).toEqual(['negro', 'jhony', 'papasito', 'papafrita']);
    expect(characterAt(4)).toBe('negro');
    expect(characterAt(5)).toBe('jhony');
    expect(characterAt(-1)).toBe('jhony');
  });
});

describe('enemy tactical figures', () => {
  const decode = (source: string): string => {
    expect(source.startsWith('data:image/svg+xml,')).toBe(true);
    return decodeURIComponent(source.slice(source.indexOf(',') + 1));
  };

  it('authors one distinct figure per palette on a shared canvas', () => {
    expect(ENEMY_FIGURE_VARIANTS).toBeGreaterThanOrEqual(2);
    const figures = Array.from({ length: ENEMY_FIGURE_VARIANTS }, (_unused, index) => decode(enemyFigureArt(index)));
    expect(new Set(figures).size).toBe(ENEMY_FIGURE_VARIANTS);
    for (const svg of figures) {
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(svg).toContain('viewBox="0 0 96 120"');
      expect(svg).toContain('shape-rendering="crispEdges"');
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).not.toMatch(/undefined|NaN/);
      expect(svg).toContain('<rect');
    }
  });

  it('wraps unknown variants instead of rendering nothing', () => {
    expect(enemyFigureArt(ENEMY_FIGURE_VARIANTS)).toBe(enemyFigureArt(0));
    expect(enemyFigureArt(99)).toBe(enemyFigureArt(99 % ENEMY_FIGURE_VARIANTS));
  });
});
