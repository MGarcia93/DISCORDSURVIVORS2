import { describe, expect, it } from 'vitest';
import {
  ambienceDefaults, ambienceDelay, chooseAmbience, createAmbienceScheduler,
} from '../web/audio/ambience.js';

function fakeClock() {
  const pending: { run: () => void; delay: number }[] = [];
  return {
    pending,
    schedule(run: () => void, delay: number): unknown {
      pending.push({ run, delay });
      return pending.length - 1;
    },
    cancel(): void {},
    flush(): void { pending.shift()?.run(); },
  };
}

describe('ambience scheduling', () => {
  it('picks an event deterministically and never repeats the previous one', () => {
    const ids = ['a', 'b', 'c'];
    expect(chooseAmbience([], () => 0)).toBeUndefined();
    expect(chooseAmbience(ids, () => 0)).toBe('a');
    expect(chooseAmbience(ids, () => 0.99)).toBe('c');
    expect(chooseAmbience(ids, () => 0, 'a')).toBe('b');
    expect(chooseAmbience(['a'], () => 0, 'a')).toBe('a');
  });

  it('keeps delays inside the requested range', () => {
    expect(ambienceDelay(1000, 5000, () => 0)).toBe(1000);
    expect(ambienceDelay(1000, 5000, () => 1)).toBe(5000);
    expect(ambienceDelay(1000, 5000, () => 0.5)).toBe(3000);
    expect(ambienceDelay(2000, 1000, () => 0.5)).toBe(2000);
    expect(ambienceDefaults.minDelayMs).toBeLessThan(ambienceDefaults.maxDelayMs);
  });

  it('plays one event per interval, re-arms itself and stops on demand', () => {
    const clock = fakeClock();
    const played: string[] = [];
    const scheduler = createAmbienceScheduler({
      play: (id) => played.push(id),
      random: () => 0,
      schedule: clock.schedule,
      cancel: clock.cancel,
      minDelayMs: 1000,
      maxDelayMs: 1000,
      initialDelayMs: 500,
    });
    scheduler.start(['a', 'b']);
    expect(played).toEqual([]);
    expect(clock.pending.map((timer) => timer.delay)).toEqual([500]);
    clock.flush();
    expect(played).toEqual(['a']);
    expect(clock.pending.at(-1)?.delay).toBe(1000);
    clock.flush();
    expect(played).toEqual(['a', 'b']);
    scheduler.stop();
    clock.flush();
    expect(played).toEqual(['a', 'b']);
  });

  it('arms nothing for an empty palette and ignores start after dispose', () => {
    const clock = fakeClock();
    const scheduler = createAmbienceScheduler({
      play: () => { throw new Error('must not play'); }, schedule: clock.schedule, cancel: clock.cancel,
    });
    scheduler.start([]);
    expect(clock.pending).toEqual([]);
    scheduler.dispose();
    scheduler.start(['a']);
    expect(clock.pending).toEqual([]);
  });
});
