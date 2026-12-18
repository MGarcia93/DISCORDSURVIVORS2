import { describe, expect, it } from 'vitest';
import { sessionFixture, value } from './helpers/tacticalSessionFixture.js';
import { createRandomState } from '../src/combat/random.js';
import { createTacticalSession } from '../src/combat/tacticalSession.js';
import { exportTacticalSession, importTacticalSession } from '../src/combat/tacticalSession.js';
import {
  DEFAULT_TACTICAL_AI_PROFILE, enumerateEnemyPlans, chooseEnemyPlan, executeEnemyPlan,
  type TacticalAiProfile,
} from '../src/combat/planEnemyTurn.js';

function enemySession(): ReturnType<typeof sessionFixture> {
  const base = sessionFixture();
  return { ...base, snapshot: { ...base.snapshot,
    combat: { ...base.snapshot.combat, turn: { actorId: 'enemy-1', acted: false } },
    movement: { unitId: 'enemy-1', allowance: 3, remaining: 3 },
  } };
}
function seed(value_: number) {
  const created = createRandomState(value_);
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}
const profile = (overrides: Partial<TacticalAiProfile> = {}): TacticalAiProfile => ({ ...DEFAULT_TACTICAL_AI_PROFILE, ...overrides });

describe('tactical enemy planning', () => {
  it('enumerates legal plans without consuming randomness or mutating the session', () => {
    const state = enemySession();
    const before = JSON.stringify(state);
    const set = value(enumerateEnemyPlans(state, profile()));
    expect(JSON.stringify(state)).toBe(before);
    expect(set.truncated).toBe(false);
    expect(set.plans.length).toBeGreaterThan(0);
    for (const plan of set.plans) {
      expect(Number.isSafeInteger(plan.score)).toBe(true);
      expect(plan.abilityId === null || plan.abilityId === 'test-strike').toBe(true);
      if (plan.abilityId) expect(plan.aim).not.toBeNull();
      if (plan.moveTo) {
        expect(plan.moveTo.x).toBeGreaterThanOrEqual(0);
        expect(plan.moveTo.x).toBeLessThan(4);
        expect(plan.moveTo.y).toBeGreaterThanOrEqual(0);
        expect(plan.moveTo.y).toBeLessThan(3);
      }
    }
  });

  it('prefers a lethal attack at zero slack', () => {
    const state = enemySession();
    state.snapshot.combat.encounter.combatants[0]!.hp = 2;
    const choice = value(chooseEnemyPlan(state, profile({ slack: 0 }), seed(7)));
    expect(choice.plan.features.lethal).toBe(true);
    expect(choice.plan.features.damage).toBeGreaterThan(0);
  });

  it('reproduces the same choice for the same seed and reports the advanced state', () => {
    const state = enemySession();
    const first = value(chooseEnemyPlan(state, profile({ slack: 8 }), seed(31)));
    const second = value(chooseEnemyPlan(state, profile({ slack: 8 }), seed(31)));
    expect(second.plan).toEqual(first.plan);
    expect(second.random).toEqual(first.random);
  });

  it('keeps zero slack on the optimum and only samples legal plans within slack otherwise', () => {
    const state = enemySession();
    const set = value(enumerateEnemyPlans(state, profile()));
    const best = Math.max(...set.plans.map((plan) => plan.score));
    for (let index = 1; index <= 12; index++) {
      const strict = value(chooseEnemyPlan(state, profile({ slack: 0 }), seed(index)));
      expect(strict.plan.score).toBe(best);
    }
    const seen = new Set<number>();
    for (let index = 1; index <= 40; index++) {
      const loose = value(chooseEnemyPlan(state, profile({ slack: 1_000 }), seed(index)));
      expect(set.plans).toContainEqual(loose.plan);
      seen.add(loose.plan.score);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('executes move, action and end of turn through the existing executors', () => {
    const state = enemySession();
    const choice = value(chooseEnemyPlan(state, profile({ slack: 0 }), seed(5)));
    const result = value(executeEnemyPlan(state, choice.plan, choice.random));
    expect(result.state.snapshot.combat.turn).toBeNull();
    expect(result.state.snapshot.movement).toBeNull();
    expect(createTacticalSession(result.state)).toMatchObject({ ok: true });
    if (choice.plan.abilityId) {
      const used = result.state.snapshot.uses.find((entry) => entry.actorId === 'enemy-1' && entry.abilityId === 'test-strike');
      expect(used?.remaining).toBe(2);
      expect(result.executions.length).toBeGreaterThan(0);
    }
    const hp = result.state.snapshot.combat.encounter.combatants
      .filter((actor) => actor.side === 'ally').reduce((total, actor) => total + actor.hp, 0);
    expect(hp).toBeLessThan(80);
  });

  it('reproduces the plan after saving and reloading the session', () => {
    const state = enemySession();
    const bytes = value(exportTacticalSession(state));
    const restored = value(importTacticalSession(bytes));
    const first = value(chooseEnemyPlan(state, profile({ slack: 8 }), seed(99)));
    const second = value(chooseEnemyPlan(restored, profile({ slack: 8 }), seed(99)));
    expect(second.plan).toEqual(first.plan);
    expect(value(exportTacticalSession(restored))).toBe(bytes);
  });

  it('rejects an enemy turn with no legal plan instead of inventing one', () => {
    const state = enemySession();
    const exhausted = { ...state,
      snapshot: { ...state.snapshot,
        combat: { ...state.snapshot.combat, turn: { actorId: 'enemy-1', acted: false } },
        movement: { unitId: 'enemy-1', allowance: 3, remaining: 0 },
        uses: state.snapshot.uses.map((entry) => entry.actorId === 'enemy-1' ? { ...entry, remaining: 0 } : entry),
      },
    };
    expect(enumerateEnemyPlans(exhausted, profile())).toMatchObject({ ok: true, value: { plans: [] } });
    expect(chooseEnemyPlan(exhausted, profile(), seed(1))).toMatchObject({ ok: false, error: { code: 'no-plan' } });
  });

  it('offers approach-only plans when no ability is usable', () => {
    const state = enemySession();
    const exhausted = { ...state, snapshot: { ...state.snapshot,
      uses: state.snapshot.uses.map((entry) => entry.actorId === 'enemy-1' ? { ...entry, remaining: 0 } : entry) } };
    const set = value(enumerateEnemyPlans(exhausted, profile()));
    expect(set.plans.length).toBeGreaterThan(0);
    expect(set.plans.every((plan) => plan.abilityId === null)).toBe(true);
    expect(set.plans.some((plan) => plan.features.closing > 0)).toBe(true);
    const best = value(chooseEnemyPlan(exhausted, profile({ slack: 0 }), seed(3)));
    const result = value(executeEnemyPlan(exhausted, best.plan, best.random));
    expect(result.state.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'enemy-1')?.hp).toBe(12);
    expect(result.state.snapshot.board.units.find((unit) => unit.id === 'enemy-1')?.cell).not.toEqual({ x: 0, y: 2 });
  });

  it('follows stairs toward a nearby lower ally instead of using straight-line distance', () => {
    const base = sessionFixture();
    const elevations = [
      [0, 0, 0, 1, 2, 2, 2],
      [0, 0, 0, 1, 2, 2, 2],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ];
    const cells: Record<string, { x: number; y: number }> = {
      'ally-1': { x: 5, y: 2 }, 'ally-2': { x: 0, y: 3 }, 'ally-3': { x: 1, y: 3 }, 'ally-4': { x: 0, y: 2 },
      'enemy-1': { x: 5, y: 1 }, 'enemy-2': { x: 6, y: 1 },
    };
    const state = value(createTacticalSession({
      ...base,
      snapshot: { ...base.snapshot,
        board: {
          width: 7, height: 4,
          tiles: elevations.flatMap((row, y) => row.map((elevation, x) => ({
            cell: { x, y }, elevation, blocked: false,
          }))),
          units: base.snapshot.board.units.map((unit) => ({ ...unit, cell: cells[unit.id]!, maxStep: 1 })),
        },
        combat: { ...base.snapshot.combat, turn: { actorId: 'enemy-1', acted: false } },
        movement: { unitId: 'enemy-1', allowance: 3, remaining: 3 },
        uses: base.snapshot.uses.map((entry) => entry.actorId === 'enemy-1' ? { ...entry, remaining: 0 } : entry),
      },
    }));
    const best = value(chooseEnemyPlan(state, profile({ slack: 0 }), seed(13)));
    // The roof cell sits one square from the ally, but the only legal route goes
    // left and down the stairs. Path distance must make that detour positive.
    expect(best.plan.features.closing).toBe(3);
    expect(best.plan.moveTo).toEqual({ x: 3, y: 2 });
  });

  it('penalizes friendly fire in a shared area', () => {
    const base = enemySession();
    const raw = JSON.parse(JSON.stringify(base));
    const strike = raw.snapshot.content.abilities.find((ability: { id: string }) => ability.id === 'test-strike');
    strike.tactical.area = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
    strike.tactical.targetFactions = ['enemy', 'ally'];
    const state = value(createTacticalSession(raw));
    const set = value(enumerateEnemyPlans(state, profile()));
    expect(set.plans.some((plan) => plan.features.friendlyFireLoss > 0)).toBe(true);
    const best = value(chooseEnemyPlan(state, profile({ slack: 0 }), seed(11)));
    expect(best.plan.features.friendlyFireLoss).toBe(0);
  });

  it('reports budget truncation explicitly', () => {
    const set = value(enumerateEnemyPlans(enemySession(), profile({ candidateBudget: 1 })));
    expect(set.plans).toHaveLength(1);
    expect(set.truncated).toBe(true);
  });

  it('only ever executes legal plans across many seeds and difficulty tiers', () => {
    for (const slack of [0, 4, 12, 1_000]) {
      for (let index = 1; index <= 15; index++) {
        const state = enemySession();
        const choice = value(chooseEnemyPlan(state, profile({ slack }), seed(index)));
        const result = value(executeEnemyPlan(state, choice.plan, choice.random));
        expect(createTacticalSession(result.state)).toMatchObject({ ok: true });
        expect(result.state.snapshot.combat.turn).toBeNull();
        const side = result.state.snapshot.combat.encounter.combatants.filter((actor) => actor.side === 'ally');
        expect(side.every((actor) => actor.hp >= 0 && actor.hp <= actor.maxHp)).toBe(true);
      }
    }
  });

  it('commits the selection draw so a reloaded turn stays identical', () => {
    const state = enemySession();
    const choice = value(chooseEnemyPlan(state, profile({ slack: 1_000 }), seed(17)));
    expect(choice.random).not.toEqual(state.snapshot.combat.random);
    const result = value(executeEnemyPlan(state, choice.plan, choice.random));
    expect(result.state.snapshot.combat.random).not.toEqual(state.snapshot.combat.random);
    const bytes = value(exportTacticalSession(result.state));
    expect(value(exportTacticalSession(value(importTacticalSession(bytes))))).toBe(bytes);
    const replay = enemySession();
    const replayChoice = value(chooseEnemyPlan(replay, profile({ slack: 1_000 }), seed(17)));
    expect(value(executeEnemyPlan(replay, replayChoice.plan, replayChoice.random)).state).toEqual(result.state);
  });

  it('rejects invalid profiles and non-enemy turns', () => {
    expect(enumerateEnemyPlans(enemySession(), profile({ slack: -1 }))).toMatchObject({ ok: false, error: { code: 'invalid-ai' } });
    expect(enumerateEnemyPlans(enemySession(), profile({ candidateBudget: 0 }))).toMatchObject({ ok: false });
    const allyTurn = sessionFixture();
    expect(enumerateEnemyPlans({ ...allyTurn, snapshot: { ...allyTurn.snapshot,
      combat: { ...allyTurn.snapshot.combat, turn: { actorId: 'ally-1', acted: false } },
      movement: { unitId: 'ally-1', allowance: 3, remaining: 3 },
    } }, profile())).toMatchObject({ ok: false, error: { code: 'invalid-target' } });
  });
});
