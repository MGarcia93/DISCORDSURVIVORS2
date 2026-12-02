import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/content/loadContent.js';
import type { Content } from '../src/content/types.js';
import {
  prepareTacticalCampaignBattle, carryTacticalResources, tacticalCampaignResult,
} from '../src/integration/tacticalCampaignBattle.js';
import type { ActorBinding, RunResources } from '../src/integration/campaignBattle.js';
import { beginTacticalTurn, endTacticalTurn, confirmTacticalAbility } from '../src/combat/tacticalTurn.js';
import { takeEnemyTurn } from '../src/combat/planEnemyTurn.js';
import { combatOutcome } from '../src/combat/outcome.js';
import { createTacticalSession } from '../src/combat/tacticalSession.js';
import { DEFAULT_TACTICAL_AI_PROFILE } from '../src/combat/planEnemyTurn.js';

const content = (overrides: { bruteHp?: number; escape?: unknown } = {}): Content => {
  const source = {
    schemaVersion: 2,
    abilities: [
      { id: 'strike', name: 'Strike', target: 'enemy', effects: [{ type: 'damage', amount: 4 }],
        tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
      { id: 'bolt', name: 'Bolt', target: 'enemy', effects: [{ type: 'damage', amount: 12 }],
        tactical: { range: 4, maxElevationDelta: 2, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
      { id: 'claw', name: 'Claw', target: 'enemy', effects: [{ type: 'damage', amount: 3 }],
        tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
    ],
    actors: [
      { id: 'hero', name: 'Hero', maxHp: 20, speed: 10, attackBonus: 5, defense: 10,
        abilityIds: ['strike'], movement: { allowance: 4, maxStep: 1 } },
      { id: 'scout', name: 'Scout', maxHp: 16, speed: 8, attackBonus: 5, defense: 9,
        abilityIds: ['bolt'], movement: { allowance: 5, maxStep: 2 } },
      { id: 'brute', name: 'Brute', maxHp: overrides.bruteHp ?? 6, speed: 6, attackBonus: 3, defense: 8,
        abilityIds: ['claw'], movement: { allowance: 3, maxStep: 1 },
        ai: [{ abilityId: 'claw', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] },
    ],
    encounters: [{ id: 'fight', ...(overrides.escape ? { escape: overrides.escape } : {}), combatants: [
      { id: 'hero', actorId: 'hero', side: 'ally', position: 0, cell: { x: 0, y: 3 }, elevation: 0 },
      { id: 'scout', actorId: 'scout', side: 'ally', position: 1, cell: { x: 1, y: 3 }, elevation: 0 },
      { id: 'brute', actorId: 'brute', side: 'enemy', position: 0, cell: { x: 4, y: 0 }, elevation: 0 },
    ] }],
  };
  const loaded = loadContent(JSON.stringify(source));
  if (!loaded.ok) throw new Error(loaded.error.message);
  return loaded.value;
};

const terrain = {
  width: 5, height: 4,
  tiles: Array.from({ length: 20 }, (_, index) => ({
    cell: { x: index % 5, y: Math.floor(index / 5) }, elevation: 0, blocked: false,
  })),
};
const bindings: readonly ActorBinding[] = [
  { sheetId: 'hero-sheet', memberId: 'm-hero', actorDefinitionId: 'hero', actorInstanceId: 'hero' },
  { sheetId: 'scout-sheet', memberId: 'm-scout', actorDefinitionId: 'scout', actorInstanceId: 'scout' },
];
function resources(): RunResources {
  return [
    { sheetId: 'hero-sheet', memberId: 'm-hero', actorDefinitionId: 'hero', hp: 15, maxHp: 20, status: 'alive',
      uses: [{ abilityId: 'strike', maxUses: null, remaining: null }] },
    { sheetId: 'scout-sheet', memberId: 'm-scout', actorDefinitionId: 'scout', hp: 16, maxHp: 16, status: 'alive',
      uses: [{ abilityId: 'bolt', maxUses: null, remaining: null }] },
  ];
}
function value<T>(result: { ok: true; value: T } | { ok: false; error: { message: string } }): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('tactical campaign bridge', () => {
  it('prepares a tactical session from persistent sheets without inventing resources', () => {
    const prepared = value(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], { terrain }));
    expect(prepared.bindings).toEqual(bindings);
    const actors = prepared.session.snapshot.combat.encounter.combatants;
    expect(actors.find((actor) => actor.id === 'hero')?.hp).toBe(15);
    expect(actors.find((actor) => actor.id === 'scout')?.hp).toBe(16);
    expect(prepared.session.allowances).toEqual({ hero: 4, scout: 5, brute: 3 });
    expect(prepared.session.snapshot.board.units.map((unit) => unit.cell)).toEqual([
      { x: 0, y: 3 }, { x: 1, y: 3 }, { x: 4, y: 0 },
    ]);
    expect(prepared.session.snapshot.movement).toBeNull();
  });

  it('excludes dead sheets and recorded deaths exactly like the legacy bridge', () => {
    const spent = resources().map((sheet) => sheet.sheetId === 'scout-sheet'
      ? { ...sheet, hp: 0, status: 'dead' as const } : sheet);
    const prepared = value(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, spent,
      [{ sheetId: 'scout-sheet', memberId: 'm-scout', encounterId: 'earlier' }], { terrain }));
    expect(prepared.bindings.map((binding) => binding.actorInstanceId)).toEqual(['hero']);
    expect(prepared.session.snapshot.combat.encounter.combatants.some((actor) => actor.id === 'scout')).toBe(false);
    expect(prepared.session.snapshot.board.units.some((unit) => unit.id === 'scout')).toBe(false);
  });

  it('rejects missing tactical content, movement or roster data without partial state', () => {
    const legacy = { ...content(), schemaVersion: 1 as const };
    expect(prepareTacticalCampaignBattle(legacy, 'fight', 7, bindings, resources(), [], { terrain })).toMatchObject({
      ok: false, error: { code: 'invalid-roster' },
    });
    const noMovement = content();
    expect(prepareTacticalCampaignBattle(noMovement, 'missing', 7, bindings, resources(), [], { terrain })).toMatchObject({
      ok: false,
    });
    const badBoard = { ...terrain, tiles: terrain.tiles.slice(0, 4) };
    expect(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], { terrain: badBoard })).toMatchObject({
      ok: false,
    });
  });

  it('plays the encounter with the real executors and carries HP and charges back', () => {
    let session = value(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], { terrain })).session;
    for (let turn = 0; turn < 30; turn++) {
      const outcome = value(combatOutcome(session.snapshot.combat.encounter));
      if (outcome.outcome !== 'ongoing') break;
      if (!session.snapshot.combat.turn) {
        session = value(beginTacticalTurn(session));
        continue;
      }
      const actorId = session.snapshot.combat.turn.actorId;
      if (actorId === 'scout' && !session.snapshot.combat.turn.acted) {
        const shot = confirmTacticalAbility(session, 'bolt', { x: 4, y: 0 });
        session = shot.ok ? shot.value.state : value(endTacticalTurn(session));
        continue;
      }
      session = actorId === 'brute'
        ? value(takeEnemyTurn(session, DEFAULT_TACTICAL_AI_PROFILE, session.snapshot.combat.random)).state
        : value(endTacticalTurn(session));
    }
    expect(value(tacticalCampaignResult(session, bindings, 'fight.encounter')).method).toBe('victory');
    const carried = carryTacticalResources(resources(), bindings, session);
    expect(carried.find((sheet) => sheet.sheetId === 'hero-sheet')?.hp).toBe(15);
    expect(carried.find((sheet) => sheet.sheetId === 'scout-sheet')?.hp).toBe(session.snapshot.combat.encounter.combatants
      .find((actor) => actor.id === 'scout')?.hp);
    expect(carried.find((sheet) => sheet.sheetId === 'scout-sheet')?.uses).toEqual([{ abilityId: 'bolt', maxUses: null, remaining: null }]);
  });

  it('reports permanent deaths from a closed tactical session', () => {
    const prepared = value(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], { terrain }));
    const raw = JSON.parse(JSON.stringify(prepared.session));
    const scout = raw.snapshot.combat.encounter.combatants.find((actor: { id: string }) => actor.id === 'scout');
    scout.hp = 0;
    scout.status = 'dead';
    const brute = raw.snapshot.combat.encounter.combatants.find((actor: { id: string }) => actor.id === 'brute');
    brute.hp = 0;
    brute.status = 'dead';
    raw.snapshot.combat.timeline.actors = raw.snapshot.combat.timeline.actors
      .filter((actor: { id: string }) => actor.id !== 'scout' && actor.id !== 'brute');
    const closed = value(createTacticalSession(raw));
    const result = value(tacticalCampaignResult(closed, bindings, 'fight.encounter'));
    expect(result.method).toBe('victory');
    expect(result.deaths).toEqual([{ sheetId: 'scout-sheet', memberId: 'm-scout', encounterId: 'fight.encounter' }]);
  });

  it('refuses to carry an unclosed downed sheet or an ongoing battle', () => {
    const prepared = value(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], { terrain }));
    expect(tacticalCampaignResult(prepared.session, bindings, 'fight.encounter')).toMatchObject({ ok: false });
    const raw = JSON.parse(JSON.stringify(prepared.session));
    const scout = raw.snapshot.combat.encounter.combatants.find((actor: { id: string }) => actor.id === 'scout');
    scout.hp = 0;
    scout.status = 'downed';
    raw.snapshot.combat.timeline.actors = raw.snapshot.combat.timeline.actors.filter((actor: { id: string }) => actor.id !== 'scout');
    const downed = value(createTacticalSession(raw));
    expect(() => carryTacticalResources(resources(), bindings, downed)).toThrow(/unclosed downed/);
  });

  it('reports an escaped encounter as its own method without killing the escapee', () => {
    const prepared = value(prepareTacticalCampaignBattle(content({ escape: { combatantId: 'brute', afterTurns: 1 } }),
      'fight', 7, bindings, resources(), [], { terrain }));
    expect(prepared.session.deadline).toMatchObject({ afterTurns: 1, blocked: false, fired: false,
      effect: { kind: 'escape', combatantId: 'brute' } });
    let session = value(beginTacticalTurn(prepared.session));
    session = value(endTacticalTurn(session));
    expect(session.deadline?.fired).toBe(true);
    const result = value(tacticalCampaignResult(session, bindings, 'fight.encounter'));
    expect(result.method).toBe('escaped');
    expect(result.deaths).toEqual([]);
    expect(session.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'brute')?.status).toBe('alive');
  });

  it('honours a blocked deadline and keeps the encounter running', () => {
    const prepared = value(prepareTacticalCampaignBattle(content({ escape: { combatantId: 'brute', afterTurns: 1 } }),
      'fight', 7, bindings, resources(), [], { terrain, deadlineBlocked: true }));
    let session = value(beginTacticalTurn(prepared.session));
    session = value(endTacticalTurn(session));
    expect(session.deadline).toMatchObject({ turnsElapsed: 1, blocked: true, fired: false });
    expect(tacticalCampaignResult(session, bindings, 'fight.encounter')).toMatchObject({ ok: false });
  });
});

it('takes the battle limit from the setup so the story can declare it', () => {
  const prepared = value(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], {
    terrain, deadline: { afterTurns: 2, onExpire: { escape: 'brute' } } }));
  expect(prepared.session.deadline).toMatchObject({ afterTurns: 2, blocked: false, fired: false,
    effect: { kind: 'escape', combatantId: 'brute' } });
});

it('lets the story disable a content-declared escape and rejects an unknown escapee', () => {
  const escaped = content({ escape: { combatantId: 'brute', afterTurns: 1 } });
  expect(value(prepareTacticalCampaignBattle(escaped, 'fight', 7, bindings, resources(), [], { terrain, deadline: null }))
    .session.deadline).toBeNull();
  expect(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], {
    terrain, deadline: { afterTurns: 2, onExpire: { escape: 'nobody' } } })).toMatchObject({
    ok: false, error: { message: expect.stringContaining('Unknown enemy escape combatant') } });
  expect(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], {
    terrain, deadline: { afterTurns: 2, onExpire: { escape: 'hero' } } })).toMatchObject({
    ok: false, error: { message: expect.stringContaining('Unknown enemy escape combatant') } });
});

it('reports a declared time-out defeat as a defeat without killing anyone', () => {
  const prepared = value(prepareTacticalCampaignBattle(content(), 'fight', 7, bindings, resources(), [], {
    terrain, deadline: { afterTurns: 1, onExpire: 'defeat' } }));
  let session = value(beginTacticalTurn(prepared.session));
  session = value(endTacticalTurn(session));
  expect(session.deadline?.fired).toBe(true);
  const result = value(tacticalCampaignResult(session, bindings, 'fight.encounter'));
  expect(result.method).toBe('defeat');
  expect(session.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'brute')?.status).toBe('alive');
});

it('uses the party hero for an ally slot instead of the encounter actor', () => {
  const party = [{ actorInstanceId: 'hero', actorDefinitionId: 'scout', sheetId: 'sheet-scout', memberId: 'member-scout' }];
  const sheets = [{ sheetId: 'sheet-scout', memberId: 'member-scout', actorDefinitionId: 'scout', hp: 16, maxHp: 16,
    status: 'alive' as const, uses: [{ abilityId: 'bolt', maxUses: null, remaining: null }] }];
  const prepared = value(prepareTacticalCampaignBattle(content(), 'fight', 7, party, sheets, [], { terrain }));
  const ally = prepared.session.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'hero')!;
  expect(ally).toMatchObject({ actorId: 'scout', maxHp: 16, hp: 16 });
  expect(ally.abilityIds).toEqual(['bolt']);
});
