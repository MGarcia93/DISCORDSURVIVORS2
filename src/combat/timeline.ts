export interface TimelineActorInput {
  readonly id: string;
  readonly speed: number;
}

export interface TimelineActor extends TimelineActorInput {
  readonly readiness: number;
}

export interface TimelineState {
  readonly time: number;
  readonly actors: readonly TimelineActor[];
}

export interface TurnSlot {
  readonly actorId: string;
  readonly time: number;
}

export interface TimelineStep {
  readonly state: TimelineState;
  readonly turn: TurnSlot;
}

export type TimelineResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-timeline' | 'unknown-actor' | 'time-overflow';
    readonly path: string;
    readonly message: string;
  } };

const READINESS_THRESHOLD = 100;
const FORECAST_LENGTH = 10;
// Only absorb arithmetic drift at the threshold; this is not a gameplay tie window.
const READINESS_EPSILON = 8 * Number.EPSILON * READINESS_THRESHOLD;

function reject(
  path: string,
  message: string,
  code: 'invalid-timeline' | 'unknown-actor' | 'time-overflow' = 'invalid-timeline',
): TimelineResult<never> {
  return { ok: false, error: { code, path, message } };
}

function validSpeed(speed: number): boolean {
  return Number.isFinite(speed) && speed > 0;
}

function validate(state: TimelineState): TimelineResult<never> | undefined {
  if (!Number.isFinite(state.time) || state.time < 0 || state.time > Number.MAX_SAFE_INTEGER) {
    return reject('time', 'Expected finite non-negative virtual time within the supported range');
  }
  if (state.actors.length === 0) return reject('actors', 'Expected at least one actor');
  const ids = new Set<string>();
  for (const [index, actor] of state.actors.entries()) {
    const path = `actors[${index}]`;
    if (typeof actor.id !== 'string' || !actor.id.trim() || ids.has(actor.id)) {
      return reject(`${path}.id`, 'Expected a non-empty unique actor ID');
    }
    ids.add(actor.id);
    if (!validSpeed(actor.speed)) return reject(`${path}.speed`, 'Expected finite positive speed');
    if (!Number.isFinite(actor.readiness) || actor.readiness < 0 || actor.readiness > READINESS_THRESHOLD) {
      return reject(`${path}.readiness`, 'Expected readiness between 0 and 100');
    }
  }
  return undefined;
}

function snapshot(time: number, actors: readonly TimelineActor[]): TimelineState {
  return Object.freeze({
    time,
    actors: Object.freeze(actors.map((actor) => Object.freeze({ ...actor }))),
  });
}

/** Initialize from combatant instance IDs, preserving encounter order for every tie. */
export function createTimeline(actors: readonly TimelineActorInput[]): TimelineResult<TimelineState> {
  const state = snapshot(0, actors.map(({ id, speed }) => ({ id, speed, readiness: 0 })));
  const error = validate(state);
  return error ?? { ok: true, value: state };
}

/** Consume one scheduled turn, not an attack. Other ready actors keep their turn at the same time. */
export function advanceTimeline(state: TimelineState): TimelineResult<TimelineStep> {
  const error = validate(state);
  if (error) return error;
  const waits = state.actors.map((actor) => (READINESS_THRESHOLD - actor.readiness) / actor.speed);
  const elapsed = Math.min(...waits);
  const time = state.time + elapsed;
  if (!Number.isFinite(time) || time > Number.MAX_SAFE_INTEGER || (elapsed > 0 && time === state.time)) {
    return reject('time', 'The next turn exceeds virtual clock precision or range', 'time-overflow');
  }
  const progressed = state.actors.map((actor, index) => {
    const readiness = actor.readiness + elapsed * actor.speed;
    const ready = waits[index] === elapsed || READINESS_THRESHOLD - readiness <= READINESS_EPSILON;
    return { ...actor, readiness: ready ? READINESS_THRESHOLD : readiness };
  });
  const selected = progressed.find((actor) => actor.readiness === READINESS_THRESHOLD);
  if (!selected) return reject('time', 'Cannot represent the next ready actor', 'time-overflow');
  const next = snapshot(time, progressed.map((actor) => (
    actor.id === selected.id ? { ...actor, readiness: 0 } : actor
  )));
  return {
    ok: true,
    value: {
      state: next,
      turn: Object.freeze({ actorId: selected.id, time }),
    },
  };
}

/** Forecast under current speeds only; never resolve hypothetical actions or consume real state. */
export function previewTurns(state: TimelineState): TimelineResult<readonly TurnSlot[]> {
  let current = state;
  const turns: TurnSlot[] = [];
  for (let index = 0; index < FORECAST_LENGTH; index++) {
    const step = advanceTimeline(current);
    if (!step.ok) return step;
    turns.push(step.value.turn);
    current = step.value.state;
  }
  return { ok: true, value: Object.freeze(turns) };
}

/** Update speed at the current virtual instant; accrued readiness, including a ready turn, is retained. */
export function changeSpeed(state: TimelineState, actorId: string, speed: number): TimelineResult<TimelineState> {
  const error = validate(state);
  if (error) return error;
  if (!validSpeed(speed)) return reject('speed', 'Expected finite positive speed');
  if (!state.actors.some((actor) => actor.id === actorId)) {
    return reject('actorId', `Unknown timeline actor: ${actorId}`, 'unknown-actor');
  }
  return {
    ok: true,
    value: snapshot(state.time, state.actors.map((actor) => (
      actor.id === actorId ? { ...actor, speed } : actor
    ))),
  };
}
