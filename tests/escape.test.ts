import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import { loadContent } from '../src/content/loadContent.js';
import { createTacticalSession } from '../src/combat/tacticalSession.js';
import { advanceEscape, closeTacticalEncounter, createEscapeState, tacticalOutcome } from '../src/combat/escape.js';
import { beginTacticalTurn, endTacticalTurn } from '../src/combat/tacticalTurn.js';
import { sessionWithEscape, value } from './helpers/tacticalSessionFixture.js';

const withEscape = (escape: unknown): unknown => ({
  ...prototype,
  schemaVersion: 2,
  abilities: (prototype.abilities as readonly Record<string, unknown>[]).map((ability) => ({ ...ability, tactical: {
    range: 4, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } })),
  encounters: (prototype.encounters as readonly Record<string, unknown>[]).map((encounter) => ({ ...encounter, escape,
    combatants: (encounter.combatants as readonly Record<string, unknown>[]).map((unit) => ({ ...unit,
      cell: { x: unit.position as number, y: unit.side === 'ally' ? 0 : 2 }, elevation: 0 })) })),
});

describe('escape declaration', () => {
  it('accepts an optional escape rule on v2 content', () => {
    const loaded = value(loadContent(JSON.stringify(withEscape({ combatantId: 'enemy-1', afterTurns: 3 }))));
    expect(loaded.encounters[0]?.escape).toEqual({ combatantId: 'enemy-1', afterTurns: 3 });
  });

  it('keeps v1 content free of tactical escape rules', () => {
    const raw = { ...prototype, escapes: undefined,
      encounters: (prototype.encounters as readonly Record<string, unknown>[]).map((encounter) => ({ ...encounter,
        escape: { combatantId: 'enemy-1', afterTurns: 3 } })) };
    expect(loadContent(JSON.stringify(raw))).toMatchObject({ ok: false,
      error: { path: expect.stringContaining('escape') } });
  });

  it('rejects unknown, allied and unnumbered escapes', () => {
    expect(loadContent(JSON.stringify(withEscape({ combatantId: 'nobody', afterTurns: 3 }))))
      .toMatchObject({ ok: false, error: { path: expect.stringContaining('combatantId') } });
    expect(loadContent(JSON.stringify(withEscape({ combatantId: 'ally-1', afterTurns: 3 }))))
      .toMatchObject({ ok: false, error: { path: expect.stringContaining('combatantId') } });
    expect(loadContent(JSON.stringify(withEscape({ combatantId: 'enemy-1', afterTurns: 0 }))))
      .toMatchObject({ ok: false, error: { path: expect.stringContaining('afterTurns') } });
  });
});

describe('escape clock', () => {
  it('counts completed turns and fires only when the escapee is alive and unblocked', () => {
    const encounter = sessionWithEscape({ afterTurns: 2 }).snapshot.combat.encounter;
    const start = createEscapeState({ combatantId: 'enemy-1', afterTurns: 2 })!;
    expect(start).toMatchObject({ turnsElapsed: 0, fired: false });
    const once = advanceEscape(start, encounter)!;
    expect(once).toMatchObject({ turnsElapsed: 1, fired: false });
    const twice = advanceEscape(once, encounter)!;
    expect(twice).toMatchObject({ turnsElapsed: 2, fired: true });
    expect(advanceEscape(twice, encounter)).toBe(twice);
    expect(tacticalOutcome(twice, encounter)).toMatchObject({ ok: true, value: 'escaped' });
  });

  it('never fires while blocked, and stays ongoing', () => {
    const encounter = sessionWithEscape({ blocked: true }).snapshot.combat.encounter;
    let state = createEscapeState({ combatantId: 'enemy-1', afterTurns: 2 }, true)!;
    state = advanceEscape(state, encounter)!;
    state = advanceEscape(state, encounter)!;
    expect(state).toMatchObject({ turnsElapsed: 2, fired: false, blocked: true });
    expect(tacticalOutcome(state, encounter)).toMatchObject({ ok: true, value: 'ongoing' });
  });

  it('does not fire when the escapee is already down', () => {
    const session = sessionWithEscape({ afterTurns: 1 });
    const encounter = { ...session.snapshot.combat.encounter, combatants: session.snapshot.combat.encounter.combatants
      .map((actor) => actor.side === 'enemy' ? { ...actor, hp: 0, status: 'dead' as const } : actor) };
    const state = advanceEscape(createEscapeState({ combatantId: 'enemy-1', afterTurns: 1 })!, encounter)!;
    expect(state.fired).toBe(false);
    expect(tacticalOutcome(state, encounter)).toMatchObject({ ok: true, value: 'victory' });
  });

  it('closes downed allies at an escape without killing the escapee', () => {
    const session = sessionWithEscape({ afterTurns: 1 });
    const encounter = { ...session.snapshot.combat.encounter, combatants: session.snapshot.combat.encounter.combatants
      .map((actor) => actor.id === 'ally-2' ? { ...actor, hp: 0, status: 'downed' as const } : actor) };
    const closed = value(closeTacticalEncounter({ combatantId: 'enemy-1', afterTurns: 1, turnsElapsed: 1, blocked: false,
      fired: true }, encounter));
    expect(closed.combatants.find((actor) => actor.id === 'ally-2')?.status).toBe('dead');
    expect(closed.combatants.find((actor) => actor.id === 'enemy-1')?.status).toBe('alive');
  });
});

describe('escape in the tactical turn', () => {
  it('advances the clock on every completed turn and ends the session when it fires', () => {
    const started = value(beginTacticalTurn(sessionWithEscape({ afterTurns: 2 })));
    expect(started.escape).toMatchObject({ turnsElapsed: 0, fired: false });
    const first = value(endTacticalTurn(started));
    expect(first.escape).toMatchObject({ turnsElapsed: 1, fired: false });
    expect(tacticalOutcome(first.escape, first.snapshot.combat.encounter))
      .toMatchObject({ ok: true, value: 'ongoing' });
    const second = value(beginTacticalTurn(first));
    const done = value(endTacticalTurn(second));
    expect(done.escape).toMatchObject({ turnsElapsed: 2, fired: true });
    expect(tacticalOutcome(done.escape, done.snapshot.combat.encounter))
      .toMatchObject({ ok: true, value: 'escaped' });
    expect(beginTacticalTurn(done)).toMatchObject({ ok: false });
  });

  it('round-trips the escape state through the session codec and rejects malformed clocks', () => {
    const session = sessionWithEscape({ afterTurns: 4 });
    const exported = value(createTacticalSession(session));
    expect(createTacticalSession({ ...exported, escape: { ...session.escape!, turnsElapsed: 9 } }))
      .toMatchObject({ ok: false, error: { path: expect.stringContaining('escape') } });
    expect(createTacticalSession({ ...exported, escape: { ...session.escape!, combatantId: 'nobody' } }))
      .toMatchObject({ ok: false, error: { path: expect.stringContaining('escape') } });
    expect(createTacticalSession({ ...exported, escape: null })).toMatchObject({ ok: true });
  });

  it('lets the escapee death win the tie: the clock rests unfired at the limit', () => {
    const started = value(beginTacticalTurn(sessionWithEscape({ afterTurns: 1 })));
    const ended = endTacticalTurn(killEscapee(started));
    expect(ended).toMatchObject({ ok: true });
    if (ended.ok) expect(ended.value.escape).toMatchObject({ turnsElapsed: 1, fired: false });
    if (!ended.ok) return;
    expect(tacticalOutcome(ended.value.escape, ended.value.snapshot.combat.encounter))
      .toMatchObject({ ok: true, value: 'ongoing' });
  });

  it('keeps counting to the limit after the escapee died on an earlier turn', () => {
    let session = value(beginTacticalTurn(sessionWithEscape({ afterTurns: 2 })));
    session = value(endTacticalTurn(killEscapee(session)));
    session = value(endTacticalTurn(value(beginTacticalTurn(session))));
    expect(session.escape).toMatchObject({ turnsElapsed: 2, fired: false });
  });

  it('reports a party wipe as defeat even when the clock fires on the same turn', () => {
    const session = sessionWithEscape({ afterTurns: 1 });
    const encounter = { ...session.snapshot.combat.encounter, combatants: session.snapshot.combat.encounter.combatants
      .map((actor) => actor.side === 'ally' ? { ...actor, hp: 0, status: 'downed' as const } : actor) };
    const fired = advanceEscape(createEscapeState({ combatantId: 'enemy-1', afterTurns: 1 })!, encounter)!;
    expect(fired.fired).toBe(true);
    expect(tacticalOutcome(fired, encounter)).toMatchObject({ ok: true, value: 'defeat' });
  });
});

/** A dead unit leaves the timeline, so the escapee has to be removed there as well. */
function killEscapee(session: ReturnType<typeof sessionWithEscape>) {
  return value(createTacticalSession({ ...session, snapshot: { ...session.snapshot, combat: { ...session.snapshot.combat,
    timeline: { ...session.snapshot.combat.timeline,
      actors: session.snapshot.combat.timeline.actors.filter((actor) => actor.id !== 'enemy-1') },
    encounter: { ...session.snapshot.combat.encounter, combatants: session.snapshot.combat.encounter.combatants
      .map((actor) => actor.id === 'enemy-1' ? { ...actor, hp: 0, status: 'dead' as const } : actor) } } } }));
}
