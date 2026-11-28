import { describe, expect, it } from 'vitest';
import { MAGE_PALETTE, SPRITE_STATES, spriteArt } from '../web/sprites.js';
import type { SpriteState } from '../web/sprites.js';

function decoded(state: SpriteState): string {
  const art = spriteArt(state);
  expect(art.startsWith('data:image/svg+xml,')).toBe(true);
  return decodeURIComponent(art.slice('data:image/svg+xml,'.length));
}

describe('tactical sprite generator', () => {
  it('exposes the six reference states in order', () => {
    expect(SPRITE_STATES).toEqual(['idle', 'selected', 'prepare', 'attack', 'hurt', 'dead']);
  });

  it('renders every state as a self-contained SVG with a viewBox', () => {
    for (const state of SPRITE_STATES) {
      const svg = decoded(state);
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(svg).toContain('viewBox="0 0 80 92"');
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).not.toMatch(/undefined|NaN/);
    }
  });

  it('gives each state a distinct composition', () => {
    const rendered = SPRITE_STATES.map((state) => decoded(state));
    expect(new Set(rendered).size).toBe(SPRITE_STATES.length);
  });

  it('draws state-specific feedback instead of only recolouring the idle pose', () => {
    expect(decoded('selected')).toContain('stroke-width="2"');
    expect(decoded('attack')).toContain(MAGE_PALETTE.glowCore);
    expect(decoded('hurt')).toContain('#ffd75e');
    expect(decoded('dead')).not.toContain('height="58"');
  });

  it('falls back to idle for an unknown state without throwing', () => {
    const unknown = 'missing' as SpriteState;
    expect(spriteArt(unknown)).toBe(spriteArt('idle'));
  });
});
