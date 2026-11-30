import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/console.json' with { type: 'json' };
import { loadContent } from '../src/index.js';

function content(source: unknown = prototype) {
  const loaded = loadContent(JSON.stringify(source));
  if (!loaded.ok) throw new Error(loaded.error.message);
  return loaded.value;
}

describe('spell charges and cantrips', () => {
  it('loads an optional charge count and keeps cantrips unlimited', () => {
    const loaded = content();
    const spell = loaded.abilities.find((ability) => ability.id === 'test-heal')!;
    const cantrip = loaded.abilities.find((ability) => ability.id === 'test-strike')!;
    expect(spell.uses).toBe(3);
    expect(cantrip.uses).toBeUndefined();
  });

  it.each([0, -1, 1.5, 100])('rejects the invalid charge count %s', (uses) => {
    const source = structuredClone(prototype);
    source.abilities[1] = { ...source.abilities[1]!, uses } as typeof source.abilities[1];
    const loaded = loadContent(JSON.stringify(source));
    expect(loaded.ok).toBe(false);
    if (loaded.ok) return;
    expect(loaded.error.path).toBe('abilities[1].uses');
  });
});
