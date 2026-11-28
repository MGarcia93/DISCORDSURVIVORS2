import { expect, test } from 'vitest';
import { createHash } from 'node:crypto';
import { createDispatcher, type Command } from '../src/application/events/dispatcher.js';
type C = { add: { amount: number } };
type E = { changed: { value: number; labels: string[] } };
function fixture(label = 'fixture-A', reporter: (error: unknown, fact: unknown) => void = () => {}) {
  let state = { revision: 0, value: 0 };
  const bus = createDispatcher<C, E>({ sessionId: label, streamId: label, onSubscriberError: reporter });
  const command = (id: string, revision = state.revision, amount = 1): Command<C> => ({ schemaVersion: 1, id, type: 'add', sessionId: label,
    target: { owner: 'counter', instanceId: label, expectedRevision: revision }, payload: { amount } });
  const handler = { owner: 'counter', currentRevision: (id: string) => id === label ? state.revision : undefined,
    prepare(c: Command<C>) {
      if (c.payload.amount <= 0) return { ok: false as const, code: 'ineligible' as const, message: 'Positive amount required' };
      const next = { revision: state.revision + 1, value: state.value + c.payload.amount };
      return { ok: true as const, revision: next.revision,
        facts: [0, 1].map(n => ({ type: 'changed' as const, owner: 'counter', instanceId: label, revision: next.revision,
          payload: { value: next.value, labels: [label, String(n)] } })), commit() { state = next; } };
    } };
  const unregister = bus.registerHandler('add', handler);
  return { bus, command, handler, unregister, state: () => state,
    hash: () => createHash('sha256').update(JSON.stringify(state)).digest('hex') };
}
test('S15: whole batches and registration order precede queued listener commands', async () => {
  const f = fixture(); const trace: string[] = []; let nested: Promise<unknown> | undefined;
  f.bus.subscribe('changed', fact => { trace.push(`a${fact.sequence}:${f.state().revision}`);
    if (fact.sequence === 1) nested = f.bus.dispatch(f.command('nested')); });
  f.bus.subscribe('changed', fact => { trace.push(`b${fact.sequence}:${f.state().revision}`); });
  expect(await f.bus.dispatch(f.command('outer'))).toEqual({ ok: true, commandId: 'outer', revision: 1, factIds: ['fixture-A:1','fixture-A:2'] });
  await nested;
  expect(trace).toEqual(['a1:1','b1:1','a2:1','b2:1','a3:2','b3:2','a4:2','b4:2']);
  expect(f.state()).toEqual({ revision: 2, value: 2 });
});
test('S15: immutable copied command and facts do not alias callers or observers', async () => {
  const f = fixture(); const c = f.command('immutable'); const seen: unknown[] = [];
  f.bus.subscribe('changed', fact => { expect(Object.isFrozen(fact.payload.labels)).toBe(true);
    expect(() => fact.payload.labels.push('bad')).toThrow(); });
  f.bus.subscribe('changed', fact => { seen.push(fact.payload); });
  const pending = f.bus.dispatch(c); c.payload.amount = 99;
  expect((await pending).ok).toBe(true); expect(f.state().value).toBe(1);
  expect(seen).toEqual([{ value: 1, labels: ['fixture-A','0'] },{ value: 1, labels: ['fixture-A','1'] }]);
});
test('S15: malformed, stale, duplicate and ineligible rejection preserve exact state and emit nothing', async () => {
  const f = fixture(); const facts: unknown[] = []; f.bus.subscribe('changed', x => { facts.push(x); });
  const cases: [unknown,string,string][] = [
    [{ ...f.command('schema'), schemaVersion: 2 }, 'invalid-command', 'Expected version-1 command with serializable payload'],
    [{ ...f.command('session'), sessionId: 'old' }, 'stale-target', 'Wrong application session'],
    [{ ...f.command('owner'), target: { ...f.command('').target, owner: 'other' } }, 'stale-target', 'Wrong command owner'],
    [{ ...f.command('instance'), target: { ...f.command('').target, instanceId: 'old' } }, 'stale-target', 'Target instance is not active'],
    [f.command('revision', 1), 'stale-revision', 'Target revision has changed'],
    [f.command('zero', 0, 0), 'ineligible', 'Positive amount required'],
    [f.command('zero', 0, 2), 'duplicate-command', 'Command ID already submitted'],
  ];
  for (const [c, code, message] of cases) { const before = f.hash();
    expect(await f.bus.dispatch(c as Command<C>)).toEqual({ ok: false, commandId: (c as Command<C>).id, code, message });
    expect(f.hash()).toBe(before); expect(facts).toEqual([]); }
  expect(await f.bus.dispatch(f.command('valid'))).toMatchObject({ ok: true, factIds: ['fixture-A:1','fixture-A:2'] });
});
test('S15: dequeue validates revision and registration identity', async () => {
  const f = fixture(); const a = f.bus.dispatch(f.command('first', 0)); const b = f.bus.dispatch(f.command('stale', 0));
  expect((await a).ok).toBe(true); const before = f.hash();
  expect(await b).toEqual({ ok: false, commandId: 'stale', code: 'stale-revision', message: 'Target revision has changed' });
  expect(f.hash()).toBe(before);
  const pending = f.bus.dispatch(f.command('old-handler')); f.unregister();
  f.bus.registerHandler('add', f.handler); f.unregister();
  expect(await pending).toEqual({ ok: false, commandId: 'old-handler', code: 'stale-target', message: 'Handler scope was replaced' });
  expect(f.hash()).toBe(before); expect((await f.bus.dispatch(f.command('replacement'))).ok).toBe(true);
});
test('S15: async observer rejection and failing reporters never affect order or result', async () => {
  for (const asyncReporter of [false, true]) {
    const reports: unknown[] = []; const trace: number[] = [];
    const f = fixture('errors', (_error, fact) => { reports.push(fact); if (asyncReporter) return Promise.reject(new Error('reporter')); throw new Error('reporter'); });
    f.bus.subscribe('changed', async () => { throw new Error('observer'); });
    f.bus.subscribe('changed', x => { trace.push(x.sequence); });
    expect((await f.bus.dispatch(f.command('ok'))).ok).toBe(true);
    await new Promise(resolve => setImmediate(resolve));
    expect(trace).toEqual([1,2]); expect(reports).toHaveLength(2); expect(f.state()).toEqual({ revision: 1, value: 1 });
  }
});
test('S15: listener replacement, repeated unsubscribe and disposal respect lifetimes', async () => {
  const f = fixture(); const trace: string[] = []; let removeB = () => {}; let installed = false;
  const removeA = f.bus.subscribe('changed', x => { trace.push(`a${x.sequence}`); removeB();
    if (!installed) { installed = true; f.bus.subscribe('changed', y => { trace.push(`c${y.sequence}`); }); } });
  removeB = f.bus.subscribe('changed', x => { trace.push(`b${x.sequence}`); });
  await f.bus.dispatch(f.command('one')); expect(trace).toEqual(['a1','a2','c2']);
  removeA(); removeA(); removeB(); removeB();
  await f.bus.dispatch(f.command('two')); expect(trace).toEqual(['a1','a2','c2','c3','c4']);
  const pending = f.bus.dispatch(f.command('pending')); const before = f.hash(); f.bus.dispose(); f.bus.dispose();
  expect(await pending).toEqual({ ok: false, commandId: 'pending', code: 'disposed', message: 'Dispatcher is disposed' });
  expect(await f.bus.dispatch(f.command('future'))).toEqual({ ok: false, commandId: 'future', code: 'disposed', message: 'Dispatcher is disposed' });
  expect(f.hash()).toBe(before); expect(() => f.bus.registerHandler('add', f.handler)).toThrow('Dispatcher is disposed');
});
test('S15: commit uncertainty publishes nothing and closes all queued work', async () => {
  const f = fixture(); f.unregister(); const facts: unknown[] = []; f.bus.subscribe('changed', x => { facts.push(x); });
  f.bus.registerHandler('add', { ...f.handler, prepare(c) { const p = f.handler.prepare(c); if (!p.ok) return p;
    return { ...p, commit() { p.commit(); throw new Error('owner fault'); } }; } });
  const a = f.bus.dispatch(f.command('broken')); const b = f.bus.dispatch(f.command('queued', 1));
  expect(await a).toEqual({ ok: false, commandId: 'broken', code: 'commit-failed', message: 'Owner commit failed; state may be uncertain, dispatcher closed' });
  expect(await b).toEqual({ ok: false, commandId: 'queued', code: 'disposed', message: 'Dispatcher is disposed' });
  expect(facts).toEqual([]); expect(f.state()).toEqual({ revision: 1, value: 1 });
});
test('S16: replaceable development fixtures and repeated independent lifetimes use identical API', async () => {
  for (const label of ['fixture-A','fixture-B','fixture-A']) { const f = fixture(label);
    const received: string[] = []; f.bus.subscribe('changed', fact => { received.push(fact.instanceId); });
    expect((await f.bus.dispatch(f.command('same-id'))).ok).toBe(true);
    expect(received).toEqual([label,label]); f.bus.dispose(); }
});
test('S15: invalid data, preparation faults and unsupported owners preserve state', async () => {
  const f = fixture(); const facts: unknown[] = []; f.bus.subscribe('changed', x => { facts.push(x); });
  expect(() => f.bus.registerHandler('add', f.handler)).toThrow('Expected one registered command owner');
  for (const [i, payload] of [undefined, NaN, Infinity, () => {}, new Date()].entries()) {
    const before = f.hash();
    expect(await f.bus.dispatch({ ...f.command(`invalid-${i}`), payload } as unknown as Command<C>)).toEqual({ ok: false,
      commandId: `invalid-${i}`, code: 'invalid-command', message: 'Expected version-1 command with serializable payload' });
    expect(f.hash()).toBe(before);
  }
  f.unregister();
  for (const [id, prepare, code, message] of [
    ['throw', () => { throw new Error('preparation'); }, 'handler-failed', 'Command preparation failed'],
    ['bad-fact', () => ({ ok: true as const, revision: 1, facts: [{ type: 'changed', owner: 'counter', instanceId: 'fixture-A', revision: 2, payload: {} }], commit: () => { throw new Error('must not commit'); } }), 'invalid-transition', 'Invalid prepared revision or fact data'],
  ] as const) {
    const unregister = f.bus.registerHandler('add', { ...f.handler, prepare: prepare as typeof f.handler.prepare });
    const before = f.hash(); expect(await f.bus.dispatch(f.command(id))).toEqual({ ok: false, commandId: id, code, message });
    expect(f.hash()).toBe(before); unregister();
  }
  expect(await f.bus.dispatch(f.command('missing'))).toEqual({ ok: false, commandId: 'missing', code: 'unsupported-capability', message: 'No command handler is registered' });
  expect(f.state()).toEqual({ revision: 0, value: 0 }); expect(facts).toEqual([]);
});
