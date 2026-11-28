/** Local transport only. Owning modules prepare and atomically commit gameplay changes. */
type Key<M> = Extract<keyof M, string>;
export type Command<M, K extends Key<M> = Key<M>> = { [T in K]: {
  readonly schemaVersion: 1; readonly id: string; readonly type: T; readonly sessionId: string;
  readonly target: { readonly owner: string; readonly instanceId: string; readonly expectedRevision: number };
  readonly payload: M[T];
} }[K];
export type FactDraft<M, K extends Key<M> = Key<M>> = { [T in K]: {
  readonly type: T; readonly owner: string; readonly instanceId: string; readonly revision: number;
  readonly activityInstanceId?: string; readonly payload: M[T];
} }[K];
export type Fact<M, K extends Key<M> = Key<M>> = FactDraft<M, K> & {
  readonly schemaVersion: 1; readonly id: string; readonly sessionId: string;
  readonly streamId: string; readonly sequence: number; readonly causationId: string;
};
export type RejectionCode = 'invalid-command' | 'stale-target' | 'stale-revision' | 'duplicate-command'
  | 'ineligible' | 'unresolved-binding' | 'unsupported-capability' | 'disposed'
  | 'handler-failed' | 'invalid-transition' | 'commit-failed';
export interface Rejection { readonly ok: false; readonly code: RejectionCode; readonly message: string }
export type CommandResult =
  | { readonly ok: true; readonly commandId: string; readonly revision: number; readonly factIds: readonly string[] }
  | (Rejection & { readonly commandId: string });
export interface PreparedTransition<E> {
  readonly ok: true;
  readonly revision: number;
  readonly facts: readonly FactDraft<E>[];
  /** Synchronous, atomic and nonthrowing; preparation must have no visible effects. */
  readonly commit: () => void;
}
export interface CommandHandler<C, E, K extends Key<C>> {
  readonly owner: string;
  readonly currentRevision: (instanceId: string) => number | undefined;
  readonly prepare: (command: Command<C, K>) => PreparedTransition<E> | Rejection;
}

function nonempty(value: unknown): value is string { return typeof value === 'string' && value.trim().length > 0; }
function revision(value: unknown): value is number { return Number.isSafeInteger(value) && (value as number) >= 0; }
function shape(value: unknown, required: readonly string[], optional: readonly string[] = []): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && required.every((key) => Object.hasOwn(value, key))
    && Object.keys(value).every((key) => required.includes(key) || optional.includes(key));
}
/** Isolated serializable values only; functions, cycles, class instances and mutable aliases reject. */
function copyData(value: unknown, ancestors = new Set<object>()): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!value || typeof value !== 'object' || ancestors.has(value)) throw new Error('Expected acyclic data');
  ancestors.add(value);
  let copy: unknown;
  if (Array.isArray(value)) copy = value.map((entry) => copyData(entry, ancestors));
  else {
    if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new Error('Expected plain data');
    copy = Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, copyData(entry, ancestors)]));
  }
  ancestors.delete(value);
  return Object.freeze(copy);
}

export function createDispatcher<C extends Record<string, unknown>, E extends Record<string, unknown>>(options: {
  readonly sessionId: string;
  readonly streamId: string;
  readonly onSubscriberError: (error: unknown, fact: Fact<E>) => void;
}) {
  if (!nonempty(options.sessionId) || !nonempty(options.streamId)) throw new Error('Expected session and stream IDs');
  // Capture configuration: caller mutation cannot change an active stream's identity.
  const { sessionId, streamId, onSubscriberError } = options;
  type Registration = CommandHandler<C, E, Key<C>>;
  type Listener = (fact: Fact<E>) => void | Promise<void>;
  const handlers = new Map<string, Registration>();
  const listeners = new Map<string, Set<Listener>>();
  const seen = new Set<string>();
  const queue: { command: Command<C>; handler: Registration | undefined; resolve: (result: CommandResult) => void }[] = [];
  let disposed = false;
  let scheduled = false;
  let sequence = 0;

  function reject(commandId: string, code: RejectionCode, message: string): CommandResult {
    return Object.freeze({ ok: false, commandId, code, message });
  }
  function dispose(): void {
    if (disposed) return;
    disposed = true;
    handlers.clear(); listeners.clear();
    for (const item of queue.splice(0)) item.resolve(reject(item.command.id, 'disposed', 'Dispatcher is disposed'));
  }
  function report(error: unknown, fact: Fact<E>): void {
    try { void Promise.resolve(onSubscriberError(error, fact)).catch(() => {}); }
    catch { /* Reporting must not become gameplay authority either. */ }
  }
  function publish(fact: Fact<E>): void {
    const subscriptions = listeners.get(fact.type);
    for (const listener of [...(subscriptions ?? [])]) {
      if (disposed || !subscriptions?.has(listener)) continue;
      try {
        const pending = listener(fact);
        if (pending) void Promise.resolve(pending).catch((error: unknown) => report(error, fact));
      } catch (error) { report(error, fact); }
    }
  }
  function execute(command: Command<C>, handler: Registration | undefined): CommandResult {
    if (!handler) return reject(command.id, 'unsupported-capability', 'No command handler is registered');
    if (handlers.get(command.type) !== handler) return reject(command.id, 'stale-target', 'Handler scope was replaced');
    if (handler.owner !== command.target.owner) return reject(command.id, 'stale-target', 'Wrong command owner');
    let current: number | undefined;
    let prepared: PreparedTransition<E> | Rejection;
    try {
      current = handler.currentRevision(command.target.instanceId);
      if (current === undefined) return reject(command.id, 'stale-target', 'Target instance is not active');
      if (!revision(current) || current !== command.target.expectedRevision) {
        return reject(command.id, 'stale-revision', 'Target revision has changed');
      }
      prepared = handler.prepare(command);
    } catch { return reject(command.id, 'handler-failed', 'Command preparation failed'); }
    if (!prepared || typeof prepared !== 'object' || typeof prepared.ok !== 'boolean') {
      return reject(command.id, 'invalid-transition', 'Expected prepared transition');
    }
    if (!prepared.ok) return reject(command.id, prepared.code, prepared.message);
    let drafts: readonly FactDraft<E>[];
    try {
      if (prepared.revision !== current + 1 || !revision(prepared.revision)
        || typeof prepared.commit !== 'function' || prepared.commit.constructor.name !== 'Function'
        || !Array.isArray(prepared.facts)) throw new Error('Invalid transition');
      drafts = copyData(prepared.facts) as readonly FactDraft<E>[];
      for (const draft of drafts) {
        if (!shape(draft, ['type', 'owner', 'instanceId', 'revision', 'payload'], ['activityInstanceId'])
          || !nonempty(draft.type) || !nonempty(draft.owner) || !nonempty(draft.instanceId)
          || !revision(draft.revision) || draft.revision === 0
          || (Object.hasOwn(draft, 'activityInstanceId') && !nonempty(draft.activityInstanceId))
          || (draft.owner === handler.owner && draft.instanceId === command.target.instanceId
            && draft.revision !== prepared.revision)) throw new Error('Invalid fact');
      }
    } catch { return reject(command.id, 'invalid-transition', 'Invalid prepared revision or fact data'); }
    // No transport validation or external callbacks may intervene between this commit and its facts.
    try {
      const returned = prepared.commit();
      if (returned !== undefined) throw new Error('Commit must be synchronous');
      if (handler.currentRevision(command.target.instanceId) !== prepared.revision) throw new Error('Commit revision mismatch');
    } catch {
      dispose();
      return reject(command.id, 'commit-failed', 'Owner commit failed; state may be uncertain, dispatcher closed');
    }
    const facts = drafts.map((draft) => Object.freeze({ ...draft, schemaVersion: 1 as const,
      id: `${streamId}:${++sequence}`, sessionId, streamId, sequence, causationId: command.id }) as Fact<E>);
    for (const fact of facts) publish(fact);
    return Object.freeze({ ok: true, commandId: command.id, revision: prepared.revision,
      factIds: Object.freeze(facts.map((fact) => fact.id)) });
  }
  function drain(): void {
    while (queue.length && !disposed) {
      const item = queue.shift()!;
      item.resolve(execute(item.command, item.handler));
    }
    scheduled = false;
  }
  function dispatch(input: Command<C>): Promise<CommandResult> {
    const commandId = input && typeof input.id === 'string' ? input.id : '';
    if (disposed) return Promise.resolve(reject(commandId, 'disposed', 'Dispatcher is disposed'));
    let command: Command<C>;
    try {
      const snapshot = copyData(input);
      if (!shape(snapshot, ['schemaVersion', 'id', 'type', 'sessionId', 'target', 'payload'])
        || snapshot.schemaVersion !== 1 || !nonempty(snapshot.id) || !nonempty(snapshot.type) || !nonempty(snapshot.sessionId)
        || !shape(snapshot.target, ['owner', 'instanceId', 'expectedRevision'])
        || !nonempty(snapshot.target.owner) || !nonempty(snapshot.target.instanceId) || !revision(snapshot.target.expectedRevision)) {
        throw new Error('Invalid command envelope');
      }
      command = snapshot as Command<C>;
    } catch { return Promise.resolve(reject(commandId, 'invalid-command', 'Expected version-1 command with serializable payload')); }
    if (command.sessionId !== sessionId) return Promise.resolve(reject(command.id, 'stale-target', 'Wrong application session'));
    if (seen.has(command.id)) return Promise.resolve(reject(command.id, 'duplicate-command', 'Command ID already submitted'));
    seen.add(command.id);
    return new Promise((resolve) => {
      queue.push({ command, handler: handlers.get(command.type), resolve });
      if (!scheduled) { scheduled = true; queueMicrotask(drain); }
    });
  }
  function registerHandler<K extends Key<C>>(type: K, handler: CommandHandler<C, E, K>): () => void {
    if (disposed) throw new Error('Dispatcher is disposed');
    if (!nonempty(type) || !nonempty(handler.owner) || handlers.has(type)) throw new Error('Expected one registered command owner');
    const registration: Registration = { owner: handler.owner, currentRevision: handler.currentRevision,
      prepare: (command) => handler.prepare(command as Command<C, K>) };
    handlers.set(type, registration);
    return () => { if (handlers.get(type) === registration) handlers.delete(type); };
  }
  function subscribe<K extends Key<E>>(type: K, listener: (fact: Fact<E, K>) => void | Promise<void>): () => void {
    if (disposed) throw new Error('Dispatcher is disposed');
    const wrapped: Listener = (fact) => listener(fact as Fact<E, K>);
    let subscriptions = listeners.get(type);
    if (!subscriptions) { subscriptions = new Set(); listeners.set(type, subscriptions); }
    subscriptions.add(wrapped);
    return () => {
      subscriptions.delete(wrapped);
      if (!subscriptions.size && listeners.get(type) === subscriptions) listeners.delete(type);
    };
  }
  return { registerHandler, dispatch, subscribe, dispose };
}
