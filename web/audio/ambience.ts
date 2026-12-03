/**
 * Sparse ambience: play one event, stay silent, then play another after a random interval.
 * There is no continuous bed and no pre-rendered loop; the place is defined by its event palette.
 */
export const ambienceDefaults = Object.freeze({ minDelayMs: 3500, maxDelayMs: 11000 });

/** Never repeat the same event twice in a row when the palette offers an alternative. */
export function chooseAmbience(ids: readonly string[], random: () => number, avoid?: string): string | undefined {
  if (ids.length === 0) return undefined;
  const pool = avoid !== undefined && ids.length > 1 ? ids.filter((id) => id !== avoid) : ids;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)));
  return pool[index];
}

export function ambienceDelay(minDelayMs: number, maxDelayMs: number, random: () => number): number {
  if (maxDelayMs <= minDelayMs) return Math.max(0, minDelayMs);
  const ratio = Math.min(1, Math.max(0, random()));
  return Math.round(minDelayMs + (maxDelayMs - minDelayMs) * ratio);
}

export interface AmbienceScheduler {
  start(ids: readonly string[]): void;
  stop(): void;
  dispose(): void;
}

export interface AmbienceSchedulerOptions {
  readonly play: (id: string) => void;
  readonly minDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly random?: () => number;
  /** Delay before the first event, so entering a battle is not instantly noisy. */
  readonly initialDelayMs?: number;
  /** Injected in tests; defaults to the global timer. */
  readonly schedule?: (run: () => void, delayMs: number) => unknown;
  readonly cancel?: (handle: unknown) => void;
}

export function createAmbienceScheduler(options: AmbienceSchedulerOptions): AmbienceScheduler {
  const min = options.minDelayMs ?? ambienceDefaults.minDelayMs;
  const max = options.maxDelayMs ?? ambienceDefaults.maxDelayMs;
  const initial = options.initialDelayMs ?? Math.round(min * 0.6);
  const random = options.random ?? Math.random;
  const schedule = options.schedule ?? ((run, delayMs) => setTimeout(run, delayMs));
  const cancel = options.cancel ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let ids: readonly string[] = [];
  let last: string | undefined;
  let handle: unknown = null;
  let disposed = false;

  function fire(): void {
    handle = null;
    if (disposed || ids.length === 0) return;
    const id = chooseAmbience(ids, random, last);
    if (id !== undefined) {
      last = id;
      options.play(id);
    }
    if (!disposed && ids.length > 0) handle = schedule(fire, ambienceDelay(min, max, random));
  }

  const stop = (): void => {
    if (handle !== null) cancel(handle);
    handle = null;
    ids = [];
    last = undefined;
  };

  return {
    start(next) {
      if (disposed) return;
      stop();
      ids = [...next];
      if (ids.length > 0) handle = schedule(fire, initial);
    },
    stop,
    dispose() {
      disposed = true;
      stop();
    },
  };
}
