import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  advanceTimeline, changeSpeed, createEncounter, createTimeline, loadContent, previewTurns,
} from '../src/index.js';
import type { TimelineResult, TimelineState, TurnSlot } from '../src/index.js';

function unwrap<T>(result: TimelineResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function initial(): TimelineState {
  return unwrap(createTimeline([{ id: 'slow', speed: 10 }, { id: 'fast', speed: 20 }]));
}

describe('virtual readiness timeline', () => {
  it('starts at zero with independent actor data and leaves encounters unchanged', () => {
    const loaded = loadContent(JSON.stringify(prototype));
    if (!loaded.ok) throw new Error(loaded.error.message);
    const encounter = createEncounter(loaded.value, 'test-4v2');
    if (!encounter.ok) throw new Error(encounter.error.message);
    const before = JSON.stringify(encounter.value);
    const timeline = unwrap(createTimeline(encounter.value.combatants));
    expect(timeline.time).toBe(0);
    expect(timeline.actors.map((actor) => actor.readiness)).toEqual([0, 0, 0, 0, 0, 0]);
    unwrap(advanceTimeline(timeline));
    expect(JSON.stringify(encounter.value)).toBe(before);
    encounter.value.combatants[0]!.speed = 99;
    expect(timeline.actors[0]?.speed).toBe(10);
  });

  it('shows exactly ten turns with speed-based repetition and resets only the acting actor', () => {
    const state = initial();
    expect(unwrap(previewTurns(state))).toEqual([
      { actorId: 'fast', time: 5 },
      { actorId: 'slow', time: 10 },
      { actorId: 'fast', time: 10 },
      { actorId: 'fast', time: 15 },
      { actorId: 'slow', time: 20 },
      { actorId: 'fast', time: 20 },
      { actorId: 'fast', time: 25 },
      { actorId: 'slow', time: 30 },
      { actorId: 'fast', time: 30 },
      { actorId: 'fast', time: 35 },
    ]);
    const step = unwrap(advanceTimeline(state));
    expect(step.state.actors).toEqual([
      { id: 'slow', speed: 10, readiness: 50 },
      { id: 'fast', speed: 20, readiness: 0 },
    ]);
    expect(state).toEqual(initial());
  });

  it('breaks ties by initial encounter order, not by actor name', () => {
    const state = unwrap(createTimeline([{ id: 'z-last', speed: 10 }, { id: 'a-first', speed: 10 }]));
    expect(unwrap(previewTurns(state)).slice(0, 4)).toEqual([
      { actorId: 'z-last', time: 10 }, { actorId: 'a-first', time: 10 },
      { actorId: 'z-last', time: 20 }, { actorId: 'a-first', time: 20 },
    ]);
  });

  it('preserves partial readiness when accelerating and refreshes the forecast', () => {
    const waiting = unwrap(advanceTimeline(initial())).state;
    const before = JSON.stringify(waiting);
    const accelerated = unwrap(changeSpeed(waiting, 'slow', 40));
    expect(accelerated.time).toBe(5);
    expect(accelerated.actors[0]).toEqual({ id: 'slow', speed: 40, readiness: 50 });
    expect(unwrap(previewTurns(accelerated))[0]).toEqual({ actorId: 'slow', time: 6.25 });
    expect(unwrap(previewTurns(waiting))[0]).toEqual({ actorId: 'slow', time: 10 });
    expect(JSON.stringify(waiting)).toBe(before);
  });

  it('preserves partial readiness when slowing down, including fractional speeds', () => {
    const waiting = unwrap(advanceTimeline(initial())).state;
    const slowed = unwrap(changeSpeed(waiting, 'slow', 2.5));
    expect(slowed.actors[0]?.readiness).toBe(50);
    const turns = unwrap(previewTurns(slowed));
    expect(turns[0]).toEqual({ actorId: 'fast', time: 10 });
    expect(turns.find((turn) => turn.actorId === 'slow')).toEqual({ actorId: 'slow', time: 25 });
  });

  it('does not revoke a ready turn or grant an extra one when speed changes at a tie', () => {
    const waiting = unwrap(advanceTimeline(unwrap(advanceTimeline(initial())).state)).state;
    expect(waiting.actors[1]?.readiness).toBe(100);
    const changed = unwrap(changeSpeed(waiting, 'fast', 1));
    const next = unwrap(advanceTimeline(changed));
    expect(next.turn).toEqual({ actorId: 'fast', time: 10 });
    expect(next.state.actors[1]?.readiness).toBe(0);
    expect(unwrap(advanceTimeline(next.state)).turn).toEqual({ actorId: 'slow', time: 20 });
  });

  it('predicts the same ten turns as actual advancement without mutating or consuming time', () => {
    const original = initial();
    const before = JSON.stringify(original);
    const forecast = unwrap(previewTurns(original));
    expect(unwrap(previewTurns(original))).toEqual(forecast);
    let current = original;
    const observed: TurnSlot[] = [];
    for (let index = 0; index < 10; index++) {
      const step = unwrap(advanceTimeline(current));
      observed.push(step.turn);
      current = step.state;
    }
    expect(observed).toEqual(forecast);
    expect(JSON.stringify(original)).toBe(before);
    expect(unwrap(previewTurns(current))[0]).toEqual(unwrap(advanceTimeline(current)).turn);
  });

  it('keeps stable ties after fractional time intervals', () => {
    const state = unwrap(createTimeline([{ id: 'slow', speed: 7 }, { id: 'fast', speed: 21 }]));
    const turns = unwrap(previewTurns(state));
    expect(turns.slice(0, 4).map((turn) => turn.actorId)).toEqual(['fast', 'fast', 'slow', 'fast']);
    expect(turns[2]?.time).toBeCloseTo(100 / 7, 12);
    expect(turns[3]?.time).toBe(turns[2]?.time);
  });

  it.each([0, -1, NaN, Infinity, -Infinity])('rejects invalid speed %s without modifying state', (speed) => {
    const state = initial();
    const before = JSON.stringify(state);
    expect(createTimeline([{ id: 'actor', speed }])).toMatchObject({ ok: false, error: { code: 'invalid-timeline' } });
    expect(changeSpeed(state, 'slow', speed)).toMatchObject({ ok: false, error: { code: 'invalid-timeline' } });
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rejects empty actors, duplicate IDs and unknown speed targets', () => {
    expect(createTimeline([])).toMatchObject({ ok: false, error: { path: 'actors' } });
    expect(createTimeline([{ id: 'same', speed: 1 }, { id: 'same', speed: 2 }])).toMatchObject({
      ok: false, error: { path: 'actors[1].id' },
    });
    const state = initial();
    expect(changeSpeed(state, 'missing', 10)).toMatchObject({ ok: false, error: { code: 'unknown-actor' } });
    expect(state).toEqual(initial());
  });

  it('rejects unrepresentable waits and precision loss instead of producing free turns', () => {
    const tinySpeed = unwrap(createTimeline([{ id: 'actor', speed: Number.MIN_VALUE }]));
    expect(advanceTimeline(tinySpeed)).toMatchObject({ ok: false, error: { code: 'time-overflow' } });
    expect(previewTurns(tinySpeed)).toMatchObject({ ok: false, error: { code: 'time-overflow' } });
    const late: TimelineState = { ...initial(), time: Number.MAX_SAFE_INTEGER };
    expect(advanceTimeline(late)).toMatchObject({ ok: false, error: { code: 'time-overflow' } });
    expect(late.time).toBe(Number.MAX_SAFE_INTEGER);
  });
});
