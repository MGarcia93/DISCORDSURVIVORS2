/**
 * Reusable tactical tile themes. A theme only changes presentation palettes and texture colours;
 * the board data (cells, elevations, blocked) is unchanged.
 */
export interface BoardTheme {
  readonly ground: readonly string[];
  readonly groundAlt: readonly string[];
  readonly sideLeft: string;
  readonly sideRight: string;
  readonly edge: string;
  readonly blocked: string;
  readonly blockedMark: string;
  readonly speckLight: string;
  readonly speckDark: string;
  readonly seam: string;
  readonly detail: string;
  readonly pebble: string;
  readonly pebbleShade: string;
  readonly skyTop: string;
  readonly skyBottom: string;
  readonly horizon: string;
  readonly silhouette: string;
  readonly road: string;
  readonly roadAlt: string;
}

export type BoardPropKind = 'tree' | 'cart' | 'wreck' | 'horse' | 'arrows' | 'rock' | 'bush' | 'decoration';
export interface BoardProp {
  readonly cell: { x: number; y: number };
  readonly kind: BoardPropKind;
  readonly sprite?: string;
  readonly atlas?: 'props' | 'architecture';
  readonly layer?: 'ground' | 'standing';
  /** Presentation footprint only; never used for collisions or pathfinding. */
  readonly footprint?: readonly { readonly x: number; readonly y: number }[];
}

export type BoardThemeName = 'stone' | 'forest';

const STONE: BoardTheme = {
  ground: ['#2b1d3e', '#3a2853', '#493465', '#5a4176'],
  groundAlt: ['#302147', '#3f2c5a', '#4f3868', '#604779'],
  sideLeft: '#1d1329',
  sideRight: '#170f22',
  edge: '#1a1027',
  blocked: '#241a30',
  blockedMark: '#6b4f86',
  speckLight: 'rgba(170, 135, 215, 0.6)',
  speckDark: 'rgba(14, 8, 22, 0.65)',
  seam: 'rgba(16, 9, 24, 0.8)',
  detail: 'rgba(200, 165, 235, 0.38)',
  pebble: 'rgba(160, 130, 200, 0.55)',
  pebbleShade: 'rgba(16, 9, 24, 0.55)',
  skyTop: '#241735',
  skyBottom: '#0b0712',
  horizon: 'rgba(130, 90, 170, 0.22)',
  silhouette: '#0d0714',
  road: '#3a2f3f',
  roadAlt: '#463a4c',
};

const FOREST: BoardTheme = {
  ground: ['#1f2b1c', '#273623', '#32422c', '#3d4f34'],
  groundAlt: ['#22301f', '#2c3c27', '#374a31', '#44573a'],
  sideLeft: '#151d13',
  sideRight: '#101710',
  edge: '#0e150c',
  blocked: '#15231a',
  blockedMark: '#5f7a4a',
  speckLight: 'rgba(120, 160, 90, 0.55)',
  speckDark: 'rgba(8, 12, 6, 0.6)',
  seam: 'rgba(10, 14, 8, 0.75)',
  detail: 'rgba(150, 190, 110, 0.35)',
  pebble: 'rgba(130, 125, 100, 0.6)',
  pebbleShade: 'rgba(12, 14, 10, 0.6)',
  skyTop: '#16241c',
  skyBottom: '#070c08',
  horizon: 'rgba(90, 150, 95, 0.22)',
  silhouette: '#0a120b',
  road: '#4a3a26',
  roadAlt: '#55432d',
};

export const BOARD_THEMES: Record<BoardThemeName, BoardTheme> = { stone: STONE, forest: FOREST };
