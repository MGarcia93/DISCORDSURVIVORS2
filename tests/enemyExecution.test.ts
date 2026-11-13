import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  beginCombatTurn, endCombatTurn, chooseEnemyAction, executeEnemyAction,
  useContentAttack, useContentMultiAttack,
  exportCombatSnapshot, importCombatSnapshot,
} from '../src/index.js';
import type { ConditionResult, EnemyTargetPolicy } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.value;
}
const policy = (type: string): EnemyTargetPolicy => ({ type } as EnemyTargetPolicy);
const rule = (target: EnemyTargetPolicy, abilityId = 'test-strike', rating = 5) => ({
  abilityId, rating, condition: { type: 'always' }, target,
});
type LooseActor = Record<string, unknown> & { id: string; abilityIds: string[] };
function stats(actor: LooseActor, attackBonus?: number, defense?: number): LooseActor {
  const copy: LooseActor = { ...actor };
  delete copy.attackBonus;
  delete copy.defense;
  if (attackBonus !== undefined) copy.attackBonus = attackBonus;
  if (defense !== undefined) copy.defense = defense;
  return copy;
}
interface Setup {
  readonly ai: readonly { abilityId: string }[];
  readonly enemyStats?: readonly [number | undefined, number | undefined];
  readonly allyStats?: readonly [number | undefined, number | undefined];
  readonly abilities?: readonly { id: string; name: string; effects: { type: string; amount: number }[] }[];
}
function source({ ai, enemyStats = [2, 11], allyStats = [3, 12], abilities = [] }: Setup) {
  const input = structuredClone(prototype) as unknown as {
    schemaVersion: number; abilities: unknown[]; actors: LooseActor[];
    encounters: { id: string; combatants: unknown[] }[];
  };
  input.abilities.push(...abilities);
  input.actors[0] = stats(input.actors[0]!, ...allyStats);
  const enemy = stats(input.actors[1]!, ...enemyStats);
  enemy.abilityIds = [...new Set([...enemy.abilityIds, ...abilities.map((entry) => entry.id), ...ai.map((entry) => entry.abilityId)])];
  enemy.ai = ai;
  input.actors[1] = enemy;
  return input;
}
function setup(options: Setup, seed = 1) {
  const content = value(loadContent(JSON.stringify(source(options))));
  const encounter = value(createEncounter(content, 'test-4v2'));
  let combat = value(createConditionCombat(encounter, value(createRandomState(seed))));
  do {
    combat = value(beginCombatTurn(combat));
    if (combat.turn?.actorId === 'enemy-1') break;
    combat = value(endCombatTurn(combat));
  } while (true);
  return { content, combat, uses: value(createAbilityUses(encounter, [{ abilityId: 'test-strike', maxUses: 1 }])) };
}

describe('automatic enemy execution', () => {
  it('attacks with its own attack bonus and the target defense from data', () => {
    const { content, combat, uses } = setup({ ai: [rule(policy('random-opponent'))] });
    const planned = value(chooseEnemyAction(content, combat, uses));
    const executed = value(executeEnemyAction(content, combat, uses));
    expect(executed.kind).toBe('attack');
    if (executed.kind !== 'attack') throw new Error('Expected an attack');
    const manual = value(useContentAttack(content, { ...combat, random: planned.random }, uses, {
      abilityId: planned.abilityId!, targetId: planned.targetId!, attackBonus: 2, defense: 12,
    }));
    expect(executed.abilityId).toBe(planned.abilityId);
    expect(executed.targetId).toBe(planned.targetId);
    expect(executed.attack).toEqual(manual.attack);
    expect(executed.combat).toEqual(manual.combat);
    expect(executed.uses).toEqual(manual.uses);
    expect(executed.combat.turn?.acted).toBe(true);
    expect(executed.uses.find((entry) => entry.actorId === 'enemy-1' && entry.abilityId === 'test-strike')?.remaining).toBe(0);
  });
  it('reads defense from the target, never from the attacker', () => {
    const { content, combat, uses } = setup({
      ai: [rule(policy('random-opponent'))], enemyStats: [2, 3], allyStats: [3, 18],
    }, 2);
    const planned = value(chooseEnemyAction(content, combat, uses));
    const executed = value(executeEnemyAction(content, combat, uses));
    const afterSelection = { ...combat, random: planned.random };
    expect(executed.kind).toBe('attack');
    if (executed.kind !== 'attack') throw new Error('Expected an attack');
    expect(executed.attack.naturalRoll).toBe(14);
    expect(executed.attack).toEqual(value(useContentAttack(content, afterSelection, uses, {
      abilityId: planned.abilityId!, targetId: planned.targetId!, attackBonus: 2, defense: 18,
    })).attack);
    expect(executed.attack).not.toEqual(value(useContentAttack(content, afterSelection, uses, {
      abilityId: planned.abilityId!, targetId: planned.targetId!, attackBonus: 2, defense: 3,
    })).attack);
  });
  it('does not double-apply prone modifiers from the existing attack boundary', () => {
    const { content, combat, uses } = setup({ ai: [rule(policy('random-opponent'))] });
    const prone = {
      ...combat,
      conditions: [{ actorId: 'enemy-1', type: 'prone' as const, turns: 2, fresh: false }],
    };
    const executed = value(executeEnemyAction(content, prone, uses));
    expect(executed.kind).toBe('attack');
    if (executed.kind !== 'attack') throw new Error('Expected an attack');
    // Base 2 minus the single prone penalty of 2 leaves a zero modifier.
    expect(executed.attack.total).toBe(executed.attack.naturalRoll);
  });
  it('spends one charge for a full multi-hit sequence', () => {
    const ability = { id: 'flurry', name: 'Flurry', effects: [
      { type: 'damage', amount: 2 }, { type: 'damage', amount: 2 }, { type: 'damage', amount: 2 },
    ] };
    const { content, combat, uses } = setup({ ai: [rule(policy('random-opponent'), 'flurry')], abilities: [ability] });
    const planned = value(chooseEnemyAction(content, combat, uses));
    const executed = value(executeEnemyAction(content, combat, uses));
    const manual = value(useContentMultiAttack(content, { ...combat, random: planned.random }, uses, {
      abilityId: 'flurry', targetId: planned.targetId!, attackBonus: 2, defense: 12,
    }));
    expect(executed.kind).toBe('multi-attack');
    if (executed.kind !== 'multi-attack') throw new Error('Expected a multi-attack');
    expect(executed.attacks).toEqual(manual.attacks);
    expect(executed.combat).toEqual(manual.combat);
    expect(executed.uses).toEqual(manual.uses);
  });
  it('heals without needing attack stats and without consuming randomness', () => {
    const { content, combat, uses } = setup({
      ai: [rule(policy('wounded-companion'), 'test-heal')], enemyStats: [undefined, undefined], allyStats: [undefined, undefined],
    });
    combat.encounter.combatants[5]!.hp = 4;
    const executed = value(executeEnemyAction(content, combat, uses));
    expect(executed.kind).toBe('heal');
    if (executed.kind !== 'heal') throw new Error('Expected healing');
    expect(executed.targetId).toBe('enemy-2');
    expect(executed.healed).toBe(2);
    expect(executed.combat.encounter.combatants[5]!.hp).toBe(6);
    expect(executed.combat.random).toEqual({ algorithm: 'xorshift32-v1', value: 270369 });
    expect(executed.combat.turn?.acted).toBe(true);
  });
  it('refuses to invent missing attack stats or a missing target defense', () => {
    const noAttack = setup({ ai: [rule(policy('random-opponent'))], enemyStats: [undefined, 11] });
    const before = JSON.stringify(noAttack);
    expect(executeEnemyAction(noAttack.content, noAttack.combat, noAttack.uses)).toMatchObject({
      ok: false, error: { code: 'missing-combat-stats', path: 'actors[1].attackBonus' },
    });
    expect(JSON.stringify(noAttack)).toBe(before);
    const noDefense = setup({ ai: [rule(policy('random-opponent'))], allyStats: [3, undefined] });
    expect(executeEnemyAction(noDefense.content, noDefense.combat, noDefense.uses)).toMatchObject({
      ok: false, error: { code: 'missing-combat-stats', path: 'actors[0].defense' },
    });
    expect(noDefense.uses.find((entry) => entry.abilityId === 'test-strike')?.remaining).toBe(1);
  });
  it('reports idle without acting when no rule can run', () => {
    const { content, combat, uses } = setup({ ai: [rule(policy('wounded-companion'))] });
    const executed = value(executeEnemyAction(content, combat, uses));
    expect(executed).toEqual({ kind: 'idle', combat, uses });
    expect(executed.combat.random).toEqual(combat.random);
    expect(executed.combat.turn).toEqual(combat.turn);
  });
  it('reproduces identical executions after snapshot restoration', () => {
    const { content, combat, uses } = setup({ ai: [rule(policy('random-opponent'))] });
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(content, combat, uses))));
    expect(executeEnemyAction(restored.content, restored.combat, restored.uses))
      .toEqual(executeEnemyAction(content, combat, uses));
  });
  it('accepts optional stats and keeps absent fields out of the decoded actor', () => {
    const decoded = value(loadContent(JSON.stringify(source({ ai: [rule(policy('self'))], enemyStats: [2, 11], allyStats: [3, 12] }))));
    expect([decoded.actors[1]!.attackBonus, decoded.actors[1]!.defense]).toEqual([2, 11]);
    const bare = value(loadContent(JSON.stringify(source({ ai: [rule(policy('self'))], enemyStats: [undefined, undefined], allyStats: [undefined, undefined] }))));
    expect(Object.hasOwn(bare.actors[0]!, 'attackBonus')).toBe(false);
    expect(Object.hasOwn(bare.actors[0]!, 'defense')).toBe(false);
  });
  it('reports exact missing-stat paths when one definition serves attacker and target', () => {
    const shared = {
      schemaVersion: 1,
      abilities: [{ id: 'strike', name: 'Strike', effects: [{ type: 'damage', amount: 2 }] }],
      actors: [{ id: 'shared', name: 'Shared', maxHp: 20, speed: 10, abilityIds: ['strike'],
        ai: [{ abilityId: 'strike', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] }],
      encounters: [{ id: 'solo', combatants: [
        { id: 'a1', actorId: 'shared', side: 'ally', position: 0 },
        { id: 'e1', actorId: 'shared', side: 'enemy', position: 0 }] }],
    };
    const run = (patch: Record<string, number>) => {
      const data = structuredClone(shared) as { actors: Record<string, unknown>[] };
      Object.assign(data.actors[0]!, patch);
      const content = value(loadContent(JSON.stringify(data)));
      const encounter = value(createEncounter(content, 'solo'));
      let combat = value(createConditionCombat(encounter, value(createRandomState(3))));
      do {
        combat = value(beginCombatTurn(combat));
        if (combat.turn?.actorId === 'e1') break;
        combat = value(endCombatTurn(combat));
      } while (true);
      const uses = value(createAbilityUses(encounter));
      const before = JSON.stringify({ content, combat, uses });
      const result = executeEnemyAction(content, combat, uses);
      expect(JSON.stringify({ content, combat, uses })).toBe(before);
      return result;
    };
    expect(run({})).toMatchObject({ ok: false, error: { code: 'missing-combat-stats', path: 'actors[0].attackBonus' } });
    expect(run({ attackBonus: 4 })).toMatchObject({ ok: false, error: { code: 'missing-combat-stats', path: 'actors[0].defense' } });
    expect(run({ attackBonus: 4, defense: 5 })).toMatchObject({ ok: true, value: { kind: 'attack' } });
  });
  it('applies the target prone defense penalty exactly once at the hit boundary', () => {
    const content = value(loadContent(JSON.stringify(source({ ai: [rule(policy('random-opponent'))] }))));
    const encounter = value(createEncounter(content, 'test-4v2'));
    let found = false;
    for (let seed = 1; seed <= 400 && !found; seed++) {
      let combat = value(createConditionCombat(encounter, value(createRandomState(seed))));
      do {
        combat = value(beginCombatTurn(combat));
        if (combat.turn?.actorId === 'enemy-1') break;
        combat = value(endCombatTurn(combat));
      } while (true);
      const uses = value(createAbilityUses(encounter));
      const prone = { ...combat, conditions: combat.encounter.combatants
        .filter((actor) => actor.side === 'ally')
        .map((actor) => ({ actorId: actor.id, type: 'prone' as const, turns: 2, fresh: false })) };
      const executed = value(executeEnemyAction(content, prone, uses));
      if (executed.kind !== 'attack' || executed.attack.naturalRoll !== 7) continue;
      expect([executed.attack.total, executed.attack.hit]).toEqual([9, false]);
      found = true;
    }
    expect(found).toBe(true);
  });
  it('honors an explicit zero bonus instead of treating it as missing', () => {
    const { content, combat, uses } = setup({ ai: [rule(policy('random-opponent'))], enemyStats: [0, 0], allyStats: [0, 0] });
    const executed = value(executeEnemyAction(content, combat, uses));
    expect(executed.kind).toBe('attack');
    if (executed.kind !== 'attack') throw new Error('Expected an attack');
    expect(executed.attack.total).toBe(executed.attack.naturalRoll);
    expect(Object.hasOwn(content.actors[1]!, 'attackBonus')).toBe(true);
  });
  it('rejects missing stats before a multi-hit sequence spends its single charge', () => {
    const flurry = { id: 'flurry', name: 'Flurry', effects: [{ type: 'damage', amount: 2 }, { type: 'damage', amount: 2 }] };
    const { content, combat } = setup({
      ai: [rule(policy('random-opponent'), 'flurry')], enemyStats: [undefined, 11], abilities: [flurry],
    });
    const uses = value(createAbilityUses(combat.encounter, [{ abilityId: 'flurry', maxUses: 2 }]));
    const before = JSON.stringify({ content, combat, uses });
    expect(executeEnemyAction(content, combat, uses)).toMatchObject({
      ok: false, error: { code: 'missing-combat-stats', path: 'actors[1].attackBonus' } });
    expect(JSON.stringify({ content, combat, uses })).toBe(before);
    expect(uses.filter((entry) => entry.actorId === 'enemy-1' && entry.abilityId === 'flurry').map((entry) => entry.remaining))
      .toEqual([2]);
  });
  it.each([
    ['attackBonus', 1.5, 'between -999 and 999'], ['attackBonus', '3', 'between -999 and 999'],
    ['attackBonus', 1000, 'between -999 and 999'], ['attackBonus', -1000, 'between -999 and 999'],
    ['attackBonus', null, 'between -999 and 999'], ['attackBonus', true, 'between -999 and 999'],
    ['defense', -1, 'between 0 and 999'], ['defense', 0.5, 'between 0 and 999'],
    ['defense', 'high', 'between 0 and 999'], ['defense', 1000, 'between 0 and 999'],
    ['defense', null, 'between 0 and 999'], ['defense', false, 'between 0 and 999'],
  ])('rejects invalid %s %j with the new range diagnostic', (field, invalid, message) => {
    const actor = { ...prototype.actors[0]!, [field]: invalid };
    expect(loadContent(JSON.stringify({ ...prototype, actors: [actor, prototype.actors[1]!] }))).toMatchObject({
      ok: false, error: { code: 'invalid-content', path: `actors[0].${field}`, message: expect.stringContaining(message) },
    });
  });
});
