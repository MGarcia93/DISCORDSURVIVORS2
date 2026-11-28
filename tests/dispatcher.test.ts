import { expect, test } from 'vitest';
import { createDispatcher } from '../src/application/events/dispatcher.js';
import type { Command, CommandResult } from '../src/application/events/dispatcher.js';

type Commands = { increment: { amount: number } };
type Events = { changed: { value: number; details: readonly number[] }; audited: { value: number } };
function command(id = 'command1', revision = 0, amount = 1): Command<Commands> {
  return { schemaVersion: 1, id, type: 'increment', sessionId: 'session1',
    target: { owner: 'counter', instanceId: 'instance1', expectedRevision: revision }, payload: { amount } };
}
function setup(failReporting?: () => void) {
  const state = { value: 0, revision: 0 };
  const errors: unknown[] = [];
  const bus = createDispatcher<Commands, Events>({ sessionId: 'session1', streamId: 'stream1',
    onSubscriberError: (error) => { errors.push(error); failReporting?.(); } });
  const handler = {
    owner: 'counter',
    currentRevision: (id: string) => id === 'instance1' ? state.revision : undefined,
    prepare: (input: Command<Commands>) => {
      if (typeof input.payload.amount !== 'number' || !Number.isFinite(input.payload.amount) || input.payload.amount <= 0) {
        return { ok: false as const, code: 'ineligible' as const, message: 'Expected positive amount' };
      }
      const value = state.value + input.payload.amount;
      const revision = state.revision + 1;
      return { ok: true as const, revision, facts: [
        { type: 'changed' as const, owner: 'counter', instanceId: 'instance1', revision,
          payload: { value, details: [value] } },
        { type: 'audited' as const, owner: 'counter', instanceId: 'instance1', revision, payload: { value } },
      ], commit: () => { state.value = value; state.revision = revision; } };
    },
  };
  const unregister = bus.registerHandler('increment', handler);
  return { bus, handler, unregister, state, errors };
}

test('publishes ordered immutable committed facts with stream identity and causation', async () => {
  const { bus, state } = setup();
  const observed: unknown[] = [];
  bus.subscribe('changed', (fact) => {
    expect(state.value).toBe(fact.payload.value);
    expect(Object.isFrozen(fact.payload.details)).toBe(true);
    observed.push(fact);
  });
  bus.subscribe('audited', (fact) => { observed.push(fact); });
  const result = await bus.dispatch(command());
  expect(result).toEqual({ ok: true, commandId: 'command1', revision: 1,
    factIds: ['stream1:1', 'stream1:2'] });
  expect(observed).toEqual([
    { schemaVersion: 1, id: 'stream1:1', type: 'changed', sessionId: 'session1', streamId: 'stream1',
      sequence: 1, owner: 'counter', instanceId: 'instance1', revision: 1, causationId: 'command1',
      payload: { value: 1, details: [1] } },
    { schemaVersion: 1, id: 'stream1:2', type: 'audited', sessionId: 'session1', streamId: 'stream1',
      sequence: 2, owner: 'counter', instanceId: 'instance1', revision: 1, causationId: 'command1', payload: { value: 1 } },
  ]);
});

test('queues listener commands after the whole batch, never reentrantly', async () => {
  const { bus, state } = setup();
  const order: string[] = [];
  let queued: Promise<CommandResult> | undefined;
  bus.subscribe('changed', (fact) => {
    order.push(`changed${fact.payload.value}`);
    if (fact.revision === 1) {
      queued = bus.dispatch(command('command2', 1));
      expect(state.value).toBe(1);
    }
  });
  bus.subscribe('changed', () => { order.push('second-listener'); });
  bus.subscribe('audited', (fact) => { order.push(`audited${fact.payload.value}`); });
  await bus.dispatch(command());
  expect((await queued)?.ok).toBe(true);
  expect(order).toEqual(['changed1', 'second-listener', 'audited1', 'changed2', 'second-listener', 'audited2']);
});

test('validates queued revisions at execution, not admission', async () => {
  const { bus, state } = setup();
  const first = bus.dispatch(command());
  const stale = bus.dispatch(command('command2'));
  expect((await first).ok).toBe(true);
  expect(await stale).toMatchObject({ ok: false, code: 'stale-revision' });
  expect(state).toEqual({ value: 1, revision: 1 });
});

test.each([
  ['invalid-command', { schemaVersion: 2 }],
  ['invalid-command', { extra: true }],
  ['stale-target', { sessionId: 'other' }],
  ['stale-target', { target: { owner: 'other', instanceId: 'instance1', expectedRevision: 0 } }],
  ['stale-target', { target: { owner: 'counter', instanceId: 'old', expectedRevision: 0 } }],
  ['stale-revision', { target: { owner: 'counter', instanceId: 'instance1', expectedRevision: 2 } }],
  ['unsupported-capability', { type: 'unknown' }],
  ['ineligible', { payload: { amount: -1 } }],
  ['invalid-command', { payload: { amount: () => 1 } }],
] as const)('rejects %s without mutation or facts (%#)', async (code, patch) => {
  const { bus, state } = setup();
  let facts = 0;
  bus.subscribe('changed', () => { facts++; });
  const before = JSON.stringify(state);
  expect(await bus.dispatch({ ...command(), ...patch } as Command<Commands>)).toMatchObject({ ok: false, code });
  expect(JSON.stringify(state)).toBe(before);
  expect(facts).toBe(0);
});

test('rejects duplicate commands and duplicate handler registration', async () => {
  const { bus, state, handler } = setup();
  expect(() => bus.registerHandler('increment', handler)).toThrow();
  expect((await bus.dispatch(command())).ok).toBe(true);
  expect(await bus.dispatch(command())).toMatchObject({ ok: false, code: 'duplicate-command' });
  expect(state).toEqual({ value: 1, revision: 1 });
});

test('isolates synchronous and asynchronous listener failures, including failing error reporting', async () => {
  const { bus, state, errors } = setup();
  bus.subscribe('changed', () => { throw new Error('render failed'); });
  bus.subscribe('changed', async () => { throw new Error('audio failed'); });
  const values: number[] = [];
  bus.subscribe('changed', (fact) => { values.push(fact.payload.value); });
  expect((await bus.dispatch(command())).ok).toBe(true);
  await Promise.resolve();
  expect(errors).toHaveLength(2);
  expect(values).toEqual([1]);
  expect(state.value).toBe(1);
});

test('snapshots queued command data and isolates facts from observers', async () => {
  const { bus, state, errors } = setup();
  bus.subscribe('changed', (fact) => { (fact.payload as { value: number }).value = 99; });
  const seen: number[] = [];
  bus.subscribe('changed', (fact) => { seen.push(fact.payload.value); });
  const input = command();
  const pending = bus.dispatch(input);
  (input.payload as { amount: number }).amount = 20;
  expect((await pending).ok).toBe(true);
  expect(state.value).toBe(1);
  expect(seen).toEqual([1]);
  expect(errors).toHaveLength(1);
});

test('unsubscribes idempotently; removed subscriptions do not survive disposal', async () => {
  const { bus } = setup();
  let calls = 0;
  const off = bus.subscribe('changed', () => { calls++; });
  off(); off();
  await bus.dispatch(command());
  expect(calls).toBe(0);
  bus.dispose(); bus.dispose();
  expect(await bus.dispatch(command('command2', 1))).toMatchObject({ ok: false, code: 'disposed' });
  expect(() => bus.subscribe('changed', () => {})).toThrow();
});

test('an old unsubscribe cannot remove a newly created subscription set', async () => {
  const { bus } = setup();
  const old = bus.subscribe('changed', () => {});
  old();
  let calls = 0;
  bus.subscribe('changed', () => { calls++; });
  old();
  await bus.dispatch(command());
  expect(calls).toBe(1);
});

test('observer presence and error-reporting failures do not change logical results', async () => {
  const observed = setup(() => { throw new Error('reporter failed'); });
  const standalone = setup();
  observed.bus.subscribe('changed', () => { throw new Error('observer failed'); });
  expect(await observed.bus.dispatch(command())).toEqual(await standalone.bus.dispatch(command()));
  expect(observed.state).toEqual(standalone.state);
});

test('queued commands cannot migrate from an unregistered handler to its replacement', async () => {
  const { bus, state, handler, unregister } = setup();
  const queued = bus.dispatch(command());
  unregister(); unregister();
  bus.registerHandler('increment', handler);
  expect(await queued).toMatchObject({ ok: false, code: 'stale-target' });
  expect(state.value).toBe(0);
  expect((await bus.dispatch(command('command2'))).ok).toBe(true);
});

test('disposal rejects pending commands without running their handlers', async () => {
  const { bus, state } = setup();
  const pending = bus.dispatch(command());
  bus.dispose();
  expect(await pending).toMatchObject({ ok: false, code: 'disposed' });
  expect(state.value).toBe(0);
});

test('a rejected or throwing preparation cannot publish success or block the queue', async () => {
  const { bus, unregister, handler, state } = setup();
  unregister();
  bus.registerHandler('increment', { ...handler, prepare: () => { throw new Error('preparation failed'); } });
  expect(await bus.dispatch(command())).toMatchObject({ ok: false, code: 'handler-failed' });
  expect(state.value).toBe(0);
});

test('invalid prepared facts are rejected before commit', async () => {
  const { bus, unregister, handler, state } = setup();
  unregister();
  bus.registerHandler('increment', { ...handler, prepare: (input) => {
    const prepared = handler.prepare(input);
    return prepared.ok ? { ...prepared, revision: 0 } : prepared;
  } });
  expect(await bus.dispatch(command())).toMatchObject({ ok: false, code: 'invalid-transition' });
  expect(state).toEqual({ value: 0, revision: 0 });
});

test('commit failure closes the dispatcher instead of continuing from unknown state', async () => {
  const { bus, unregister, handler } = setup();
  unregister();
  bus.registerHandler('increment', { ...handler, prepare: (input) => {
    const prepared = handler.prepare(input);
    return prepared.ok ? { ...prepared, commit: () => { throw new Error('commit failed'); } } : prepared;
  } });
  const failed = bus.dispatch(command());
  const pending = bus.dispatch(command('command2', 1));
  expect(await failed).toMatchObject({ ok: false, code: 'commit-failed' });
  expect(await pending).toMatchObject({ ok: false, code: 'disposed' });
});
