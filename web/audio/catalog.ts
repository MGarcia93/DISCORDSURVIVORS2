/**
 * Sound catalog: the only place where an audio ID becomes a file. Content keeps IDs;
 * the catalog decides which file plays. DOM-free so authors and tests can read it.
 */
export type AudioRole = 'music' | 'ambience' | 'effect' | 'ui';

export const audioRoles: readonly AudioRole[] = Object.freeze(['music', 'ambience', 'effect', 'ui']);

export interface AudioCatalogEntry {
  readonly id: string;
  /** Web-served path, for example `/assets/audio/music/menu-theme.mp3`. */
  readonly file: string;
  readonly role: AudioRole;
  /** Music and ambience loop; effects never do unless the catalog says so. */
  readonly loop: boolean;
  /** Per-entry trim so one loud effect cannot force the whole bus down. */
  readonly gain: number;
}

export interface AudioCatalog {
  readonly entries: readonly AudioCatalogEntry[];
}

/** Empty until the produced assets exist; every reference stays silent, never broken. */
export const emptyAudioCatalog: AudioCatalog = Object.freeze({ entries: Object.freeze([]) });

export function catalogIds(catalog: AudioCatalog): ReadonlySet<string> {
  return new Set(catalog.entries.map((entry) => entry.id));
}

/** Unknown or unconfigured IDs resolve to undefined; callers decide how quiet that is. */
export function findAudio(catalog: AudioCatalog, id: string | undefined): AudioCatalogEntry | undefined {
  if (!id) return undefined;
  return catalog.entries.find((entry) => entry.id === id);
}
