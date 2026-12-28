import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { heroPortrait } from '../web/heroPortraits.js';

describe('hero portraits', () => {
  it('resolves a distinct approved portrait for every authored hero', () => {
    const content = JSON.parse(readFileSync(
      fileURLToPath(new URL('../data/combat/heroes.json', import.meta.url)), 'utf8')) as {
      heroes: readonly { id: string }[];
    };
    const sources = content.heroes.map((hero) => heroPortrait(hero.id));
    expect(sources).toHaveLength(7);
    for (const [index, source] of sources.entries()) {
      expect(source, content.heroes[index]?.id).toBeTruthy();
      expect(source).toContain('discord_survivors_2_retratos_128/');
    }
    expect(new Set(sources).size).toBe(content.heroes.length);
    expect(heroPortrait('unknown-hero')).toBeUndefined();
  });
});
