import { expect, test } from '@playwright/test';

/**
 * Player rules that need a real media element: no restart on the same track, a re-request
 * during fade-out is not dropped, missing IDs stay silent, effects cap their voices and UI
 * sounds use the effects bus. Elements are faked so the rules run without decoding assets.
 */
test('player keeps one music voice, records missing IDs and survives a fade-out re-request', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const modulePath = '/audio/player.ts';
    const { createAudioPlayer } = await import(/* @vite-ignore */ modulePath);
    const catalog = { entries: [
      { id: 'a', file: '/a.mp3', role: 'music', loop: true, gain: 1 },
      { id: 'e1', file: '/e1.mp3', role: 'effect', loop: false, gain: 1 },
      { id: 'e2', file: '/e2.mp3', role: 'effect', loop: false, gain: 1 },
      { id: 'e3', file: '/e3.mp3', role: 'effect', loop: false, gain: 1 },
      { id: 'click', file: '/click.mp3', role: 'ui', loop: false, gain: 1 },
    ] };
    const made: any[] = [];
    const warn: string[] = [];
    const originalCreate = document.createElement.bind(document);
    const originalWarn = console.warn;
    console.warn = (...args: any[]) => { warn.push(args.join(' ')); };
    (document as any).createElement = (tag: string, ...rest: any[]) => {
      if (String(tag).toLowerCase() !== 'audio') return (originalCreate as any)(tag, ...rest);
      const element: any = {
        src: '', loop: false, preload: '', volume: 0, paused: true, plays: 0, pauses: 0,
        listeners: {} as Record<string, Function[]>,
        play() { this.plays += 1; this.paused = false; return Promise.resolve(); },
        pause() { this.pauses += 1; this.paused = true; },
        addEventListener(type: string, listener: Function) { (this.listeners[type] ||= []).push(listener); },
      };
      made.push(element);
      return element;
    };
    const player = createAudioPlayer({ catalog, levels: { master: 1, music: 1, ambience: 1, effects: 1 }, maxEffects: 2 });
    player.setMusic('a', 0);
    const first = { count: made.length, plays: made[0].plays };
    player.setMusic('a', 0);
    const same = { count: made.length, plays: made[0].plays };
    player.playEffect('ghost');
    const missing = player.missing();
    const warningsAfterMissing = warn.length;
    player.setMusic(undefined, 60);
    await new Promise((resolve) => setTimeout(resolve, 150));
    player.setMusic('a', 0);
    await new Promise((resolve) => setTimeout(resolve, 40));
    const music = made[made.length - 1];
    const rerequest = { src: music.src, paused: music.paused, volume: music.volume };
    player.playEffect('e1'); player.playEffect('e2'); player.playEffect('e3');
    const oldest = made.find((element) => element.src === '/e1.mp3')!;
    player.playUi('click');
    const click = made.filter((element) => element.src === '/click.mp3').at(-1)!;
    const uiVolume = click.volume;
    player.setLevels({ master: 0.5, music: 1, ambience: 1, effects: 1 });
    const musicVolume = music.volume;
    player.dispose();
    console.warn = originalWarn;
    return { first, same, missing, warningsAfterMissing, rerequest, oldestPauses: oldest.pauses, uiVolume, musicVolume };
  });
  expect(result.first).toEqual({ count: 1, plays: 1 });
  expect(result.same).toEqual({ count: 1, plays: 1 });
  expect(result.missing).toContain('ghost');
  expect(result.warningsAfterMissing).toBe(0);
  expect(result.rerequest).toEqual({ src: '/a.mp3', paused: false, volume: 1 });
  expect(result.oldestPauses).toBeGreaterThan(0);
  expect(result.uiVolume).toBeCloseTo(1, 5);
  expect(result.musicVolume).toBeCloseTo(0.5, 5);
});

test('a catalog file that fails to load warns exactly once', async ({ page }) => {
  await page.goto('/');
  const warnings = await page.evaluate(async () => {
    const modulePath = '/audio/player.ts';
    const { createAudioPlayer } = await import(/* @vite-ignore */ modulePath);
    const catalog = { entries: [{ id: 'bad', file: '/missing.mp3', role: 'effect', loop: false, gain: 1 }] };
    const made: any[] = [];
    const warn: string[] = [];
    const originalCreate = document.createElement.bind(document);
    const originalWarn = console.warn;
    console.warn = (...args: any[]) => { warn.push(args.join(' ')); };
    (document as any).createElement = (tag: string, ...rest: any[]) => {
      if (String(tag).toLowerCase() !== 'audio') return (originalCreate as any)(tag, ...rest);
      const element: any = {
        src: '', loop: false, preload: '', volume: 0, paused: true,
        listeners: {} as Record<string, Function[]>,
        play() { this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; },
        addEventListener(type: string, listener: Function) { (this.listeners[type] ||= []).push(listener); },
        fire(type: string) { (this.listeners[type] || []).forEach((listener: Function) => listener()); },
      };
      made.push(element);
      return element;
    };
    const player = createAudioPlayer({ catalog, levels: { master: 1, music: 1, ambience: 1, effects: 1 } });
    player.playEffect('bad');
    player.playEffect('bad');
    made.forEach((element) => element.fire('error'));
    player.dispose();
    console.warn = originalWarn;
    return warn.filter((line) => line.includes('Audio asset unavailable'));
  });
  expect(warnings).toEqual(['Audio asset unavailable: bad (/missing.mp3)']);
});
