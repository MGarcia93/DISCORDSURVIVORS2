import { findAudio } from './catalog.js';
import type { AudioCatalog, AudioCatalogEntry, AudioRole } from './catalog.js';
import { clampLevel, effectiveGain } from './settings.js';
import type { AudioBus, AudioLevels } from './settings.js';

/**
 * Thin adapter over HTMLAudioElement. Music and ambience stream instead of being decoded
 * into memory; effects are short pooled elements. Every unknown ID stays silent.
 */
export interface AudioPlayerOptions {
  readonly catalog: AudioCatalog;
  readonly levels: AudioLevels;
  /** Simultaneous effect voices before the oldest is dropped. */
  readonly maxEffects?: number;
}

export interface AudioPlayer {
  setLevels(levels: AudioLevels): void;
  setMusic(id: string | undefined, fadeMs?: number): void;
  /** One-shot place event; routed through the ambience bus. */
  playAmbience(id: string | undefined): void;
  playEffect(id: string | undefined): void;
  /** One-shot interface sound; routed through the effects bus. */
  playUi(id: string | undefined): void;
  stopAll(): void;
  /** IDs requested but absent from the catalog; silent, never thrown. */
  missing(): readonly string[];
  dispose(): void;
}

interface Channel {
  readonly role: 'music' | 'ambience';
  element: HTMLAudioElement | null;
  id: string | null;
  token: number;
  timer: ReturnType<typeof setInterval> | null;
}

const fadeIntervalMs = 40;

function busOf(role: AudioRole): AudioBus {
  return role === 'music' ? 'music' : role === 'ambience' ? 'ambience' : 'effects';
}

export function createAudioPlayer(options: AudioPlayerOptions): AudioPlayer {
  let levels = options.levels;
  const catalog = options.catalog;
  const maxEffects = options.maxEffects ?? 8;
  const missing = new Set<string>();
  const warned = new Set<string>();
  const voices = new Map<HTMLAudioElement, AudioCatalogEntry>();
  const pending = new Set<HTMLAudioElement>();
  const music: Channel = { role: 'music', element: null, id: null, token: 0, timer: null };
  const lifetime = new AbortController();
  let disposed = false;
  let unlockListener = false;

  const volumeFor = (role: AudioRole, entry: AudioCatalogEntry): number =>
    clampLevel(effectiveGain(levels, busOf(role)) * entry.gain, 0);

  const warnOnce = (entry: AudioCatalogEntry): void => {
    if (warned.has(entry.id)) return;
    warned.add(entry.id);
    console.warn(`Audio asset unavailable: ${entry.id} (${entry.file})`);
  };

  const attemptPlay = async (element: HTMLAudioElement): Promise<void> => {
    if (disposed) return;
    try {
      await element.play();
    } catch {
      if (disposed) return;
      pending.add(element);
      listenForUnlock();
    }
  };

  const unlock = (): void => {
    unlockListener = false;
    for (const element of pending) void attemptPlay(element);
    pending.clear();
  };

  /** Autoplay is blocked until a gesture; retry each pending element exactly once. */
  const listenForUnlock = (): void => {
    if (unlockListener || disposed) return;
    unlockListener = true;
    window.addEventListener('pointerdown', unlock, { once: true, signal: lifetime.signal });
    window.addEventListener('keydown', unlock, { once: true, signal: lifetime.signal });
  };

  const stopTimer = (channel: Channel): void => {
    if (channel.timer !== null) clearInterval(channel.timer);
    channel.timer = null;
  };

  /** Fade an element's volume; the callback runs once the element reaches `to`. */
  const fade = (channel: Channel, element: HTMLAudioElement, to: number, durationMs: number,
    done?: () => void): void => {
    stopTimer(channel);
    if (durationMs <= 0) {
      element.volume = clampLevel(to, 0);
      done?.();
      return;
    }
    const from = clampLevel(element.volume, 0);
    const started = Date.now();
    channel.timer = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - started) / durationMs);
      element.volume = clampLevel(from + (to - from) * ratio, 0);
      if (ratio === 1) {
        stopTimer(channel);
        done?.();
      }
    }, fadeIntervalMs);
  };

  /** Same ID never restarts; a different ID fades the previous track out first. */
  const setChannel = (channel: Channel, id: string | undefined, fadeMs: number): void => {
    if (disposed) return;
    if (channel.id === id) {
      if (channel.element?.paused) void attemptPlay(channel.element);
      return;
    }
    channel.id = id ?? null;
    const token = ++channel.token;
    const target = findAudio(catalog, id);
    if (id !== undefined && target === undefined) missing.add(id);
    const previous = channel.element;
    const finish = (): void => {
      if (token !== channel.token || disposed) return;
      previous?.pause();
      channel.element = null;
      if (!target) return;
      const element = document.createElement('audio');
      element.src = target.file;
      element.loop = target.loop;
      element.preload = 'auto';
      element.volume = 0;
      element.addEventListener('error', () => warnOnce(target), { once: true, signal: lifetime.signal });
      channel.element = element;
      fade(channel, element, volumeFor(channel.role, target), fadeMs);
      void attemptPlay(element);
    };
    if (!previous) finish();
    else fade(channel, previous, 0, fadeMs, finish);
  };

  const oneShot = (role: AudioRole, entry: AudioCatalogEntry): void => {
    if (disposed) return;
    if (voices.size >= maxEffects) {
      const oldest = voices.keys().next();
      if (!oldest.done) {
        oldest.value.pause();
        voices.delete(oldest.value);
      }
    }
    const element = document.createElement('audio');
    element.src = entry.file;
    element.loop = entry.loop;
    element.preload = 'auto';
    element.volume = volumeFor(role, entry);
    element.addEventListener('ended', () => voices.delete(element), { once: true, signal: lifetime.signal });
    element.addEventListener('error', () => { voices.delete(element); warnOnce(entry); },
      { once: true, signal: lifetime.signal });
    voices.set(element, entry);
    void attemptPlay(element);
  };

  const stopAll = (): void => {
    stopTimer(music);
    music.token++;
    music.element?.pause();
    music.element = null;
    music.id = null;
    for (const element of voices.keys()) element.pause();
    voices.clear();
  };

  return {
    setLevels(next) {
      levels = next;
      const current = findAudio(catalog, music.id ?? undefined);
      if (music.element && current) music.element.volume = volumeFor(music.role, current);
      for (const [element, entry] of voices) element.volume = volumeFor(entry.role, entry);
    },
    setMusic(id, fadeMs = 600) { setChannel(music, id, fadeMs); },
    playAmbience(id) {
      const entry = findAudio(catalog, id);
      if (id !== undefined && entry === undefined) missing.add(id);
      if (entry) oneShot('ambience', entry);
    },
    playEffect(id) {
      const entry = findAudio(catalog, id);
      if (id !== undefined && entry === undefined) missing.add(id);
      if (entry) oneShot(entry.role, entry);
    },
    playUi(id) {
      const entry = findAudio(catalog, id);
      if (id !== undefined && entry === undefined) missing.add(id);
      if (entry) oneShot('ui', entry);
    },
    stopAll,
    missing() { return [...missing]; },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopAll();
      lifetime.abort();
    },
  };
}
