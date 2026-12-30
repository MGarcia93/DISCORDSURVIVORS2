import { describe, expect, it } from 'vitest';
import { claimFirstFinale, nextGameDestination } from '../web/cinematic/finaleHandoff.js';

describe('first-clear handoff', () => {
  it('claims the handoff once across saves that share browser storage', () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); } };
    expect(claimFirstFinale(storage)).toBe(true);
    expect(claimFirstFinale(storage)).toBe(false);
  });

  it('adds only the source to the configured destination and does not guess a missing one', () => {
    expect(nextGameDestination('https://game.example/play?mode=coop#start'))
      .toBe('https://game.example/play?mode=coop&from=discord-survivors-2#start');
    expect(nextGameDestination(undefined)).toBeNull();
    expect(nextGameDestination('javascript:void(0)')).toBeNull();
  });
});
