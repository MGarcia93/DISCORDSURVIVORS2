import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SPRITE_STATES, spriteArt } from '../web/sprites.js';
import type { SpriteState } from '../web/sprites.js';

const asset = (state: SpriteState): string => fileURLToPath(
  new URL(`../web/assets/sprites/mage/${state}.svg`, import.meta.url),
);

describe('tactical sprite assets', () => {
  it('exposes the six reference states in order', () => {
    expect(SPRITE_STATES).toEqual(['idle', 'selected', 'prepare', 'attack', 'hurt', 'dead']);
  });

  it('maps every state to a distinct SVG asset', () => {
    const urls = SPRITE_STATES.map((state) => spriteArt(state));
    expect(urls.every((url) => url.endsWith('.svg'))).toBe(true);
    expect(new Set(urls).size).toBe(SPRITE_STATES.length);
  });

  it('ships a valid pixel-art SVG on the shared canvas for every state', () => {
    for (const state of SPRITE_STATES) {
      const svg = readFileSync(asset(state), 'utf8');
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(svg).toContain('viewBox="0 0 135 95"');
      expect(svg).toContain('shape-rendering="crispEdges"');
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).not.toMatch(/undefined|NaN/);
      expect(svg).toContain('<rect');
    }
  });

  it('draws state-specific effects instead of repeating one pose', () => {
    expect(readFileSync(asset('selected'), 'utf8')).not.toBe(readFileSync(asset('idle'), 'utf8'));
    expect(readFileSync(asset('attack'), 'utf8')).not.toBe(readFileSync(asset('hurt'), 'utf8'));
  });

  it('falls back to idle for an unknown state', () => {
    const unknown = 'missing' as SpriteState;
    expect(spriteArt(unknown)).toBe(spriteArt('idle'));
  });
});
