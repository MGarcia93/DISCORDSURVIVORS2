import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALLY_CHARACTERS } from '../web/characters.js';
import { CHARACTER_SPRITE_STATES } from '../web/characterSprites.js';

describe('traced character battle sprites', () => {
  it('ships every wired state for each approved character', () => {
    for (const character of ALLY_CHARACTERS) {
      const urls = new Set<string>();
      for (const state of CHARACTER_SPRITE_STATES) {
        const file = fileURLToPath(new URL(`../web/assets/sprites/${character}/${state}.svg`, import.meta.url));
        const svg = readFileSync(file, 'utf8');
        expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
        expect(svg).toContain('viewBox="0 0 135 95"');
        expect(svg).toContain('shape-rendering="crispEdges"');
        expect(svg).toContain('<rect');
        expect(svg).not.toMatch(/undefined|NaN/);
        urls.add(svg);
      }
      expect(urls.size).toBe(CHARACTER_SPRITE_STATES.length);
    }
  });

  it('keeps each character visually distinct', () => {
    const idle = ALLY_CHARACTERS.map((character) => readFileSync(
      fileURLToPath(new URL(`../web/assets/sprites/${character}/idle.svg`, import.meta.url)), 'utf8'));
    expect(new Set(idle).size).toBe(4);
  });
});
