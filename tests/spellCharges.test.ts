import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/console.json' with { type: 'json' };
import { loadContent } from '../src/index.js';
import { createBattle, performBattleAction } from '../src/presentation/battleSession.js';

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

  it('starts the battle with the declared charges and spends one per spell', () => {
    const battle = createBattle(content(), 'test-4v2', 2);
    if (!battle.ok) throw new Error(battle.error.message);
    const ledger = (view: typeof battle.value) => ({
      spell: view.snapshot.uses.find((entry) => entry.actorId === 'ally-1' && entry.abilityId === 'test-heal')?.remaining,
      cantrip: view.snapshot.uses.find((entry) => entry.actorId === 'ally-1' && entry.abilityId === 'test-strike')?.remaining,
    });
    expect(ledger(battle.value)).toEqual({ spell: 3, cantrip: null });
    const used = performBattleAction(battle.value, { type: 'ability', abilityId: 'test-heal', targetId: 'ally-1' });
    if (!used.ok) throw new Error(used.error.message);
    expect(ledger(used.value)).toEqual({ spell: 2, cantrip: null });
  });

  it('never runs out of a cantrip', () => {
    let view = createBattle(content(), 'test-4v2', 2);
    if (!view.ok) throw new Error(view.error.message);
    let current = view.value;
    for (let turn = 0; turn < 3; turn++) {
      const used = performBattleAction(current, { type: 'ability', abilityId: 'test-strike', targetId: 'enemy-1' });
      if (!used.ok) throw new Error(used.error.message);
      current = used.value;
      const remaining = current.snapshot.uses.find((entry) => entry.abilityId === 'test-strike')?.remaining;
      expect(remaining).toBeNull();
    }
  });
});
