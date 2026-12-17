import type { Cell } from '../../src/combat/board.js';

export interface AtlasFrame {
  readonly frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly pivot?: { readonly x: number; readonly y: number };
  readonly anchor?: { readonly x: number; readonly y: number };
  /** Optional source-scene placement metadata; ordinary atlas frames keep their defaults. */
  readonly scale?: number;
  readonly drawOrder?: number;
  readonly drawElevation?: number;
  readonly type?: string;
  readonly terrain?: string;
  readonly secondaryTerrain?: string;
  readonly secondaryRegion?: string;
  readonly transition?: string;
  readonly side?: string;
  readonly category?: string;
  readonly blocksMovement?: boolean;
  readonly blocksSight?: boolean;
  readonly layer?: string;
  readonly contentBounds?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
}
export interface AtlasMeta {
  readonly size: { readonly w: number; readonly h: number };
  readonly elevationStep?: number;
  readonly tileWidth?: number;
  readonly tileHeight?: number;
}
export interface AtlasData {
  readonly frames: Readonly<Record<string, AtlasFrame>>;
  readonly meta: AtlasMeta;
}
export interface TerrainCell {
  readonly cell: Cell;
  readonly elevation: number;
  readonly material: string;
  readonly frame?: string;
}
export interface TilesetPack {
  readonly id: string;
  readonly terrainImage: string;
  readonly terrain: AtlasData;
  readonly propsImage: string;
  readonly props: AtlasData;
  /** Optional shared architecture channel; ordinary props keep their original atlas. */
  readonly architectureImage?: string;
  readonly architecture?: AtlasData;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly elevationStep: number;
  readonly defaultMaterial: string;
  readonly propAliases: Readonly<Record<string, string>>;
  /** Backdrop palette for this environment; atlas packs never change it implicitly. */
  readonly theme?: 'stone' | 'forest';
  /** Source artwork already contains its floors and walls; do not paint a second board over it. */
  readonly authoredScene?: boolean;
}
export interface ImageMapView {
  /** Resolved bitmap URL for the scene background. */
  readonly image: string;
  readonly reference: { readonly width: number; readonly height: number };
  readonly diamond: { readonly width: number; readonly height: number };
  readonly origin: { readonly x: number; readonly y: number };
  readonly heightStep?: number;
}
export interface BoardAppearance {
  readonly pack: TilesetPack;
  readonly materials?: readonly { readonly cell: Cell; readonly material: string; readonly frame?: string }[];
  /** Optional painted-location background with source-space panel coordinates. */
  readonly imageMap?: ImageMapView;
}

/** Resolve only the requested channel; unknown architecture never becomes ordinary scenery. */
export function resolveAtlasProp(pack: TilesetPack, sprite: string, atlas: 'props' | 'architecture' = 'props'):
  { readonly image: string; readonly frame: AtlasFrame } | undefined {
  const data = atlas === 'architecture' ? pack.architecture : pack.props;
  const image = atlas === 'architecture' ? pack.architectureImage : pack.propsImage;
  const frame = data?.frames[sprite];
  return frame && image ? { image, frame } : undefined;
}

/** Descriptors are data, never executable configuration or combat rules. */
export function validateAtlas(atlas: AtlasData): string[] {
  return Object.entries(atlas.frames).flatMap(([name, sprite]) => {
    const { x, y, w, h } = sprite.frame;
    return [x, y, w, h].every(Number.isFinite) && x >= 0 && y >= 0 && w > 0 && h > 0 &&
      x + w <= atlas.meta.size.w && y + h <= atlas.meta.size.h ? [] : [`${name}: invalid frame bounds`];
  });
}

export function spritePlacement(sprite: AtlasFrame, point: { x: number; y: number }, scale: number) {
  scale *= sprite.scale ?? 1;
  const anchor = sprite.anchor ?? { x: (sprite.pivot?.x ?? 0.5) * sprite.frame.w,
    y: (sprite.pivot?.y ?? 1) * sprite.frame.h };
  return { x: point.x - anchor.x * scale, y: point.y - anchor.y * scale,
    w: sprite.frame.w * scale, h: sprite.frame.h * scale };
}

const at = (cells: readonly TerrainCell[], x: number, y: number): TerrainCell | undefined =>
  cells.find((entry) => entry.material !== 'void' && entry.cell.x === x && entry.cell.y === y);

/** Stable visual noise, independent of the combat random generator. */
export function tileHash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function planSurface(atlas: AtlasData, tile: TerrainCell, cells: readonly TerrainCell[]): string | undefined {
  if (tile.material === 'void') return undefined;
  if (tile.frame && atlas.frames[tile.frame]?.type !== 'cliff' && atlas.frames[tile.frame]) return tile.frame;
  const frames = Object.entries(atlas.frames);
  const base = frames.filter(([, frame]) => frame.type === 'ground' && frame.terrain === tile.material);
  const fallback = base[tileHash(tile.cell.x, tile.cell.y) % base.length]?.[0];
  const { x, y } = tile.cell;
  const neighbors = [['n', x, y - 1], ['e', x + 1, y], ['s', x, y + 1], ['w', x - 1, y]] as const;
  const adjacent = neighbors.map(([direction, nx, ny]) => ({ direction, tile: at(cells, nx, ny) }))
    .filter((entry) => entry.tile && entry.tile.material !== tile.material);
  const materials = new Set(adjacent.map((entry) => entry.tile!.material));
  if (materials.size > 1 || adjacent.length > 2) return fallback;
  let region = adjacent.map((entry) => entry.direction).join('');
  if (region === 'es') region = 'se';
  const transition = adjacent.length === 1 ? 'edge' : 'outer_corner';
  if (adjacent.length) return frames.find(([, frame]) => frame.type === 'transition' &&
    frame.terrain === tile.material && frame.secondaryTerrain === adjacent[0]!.tile!.material &&
    frame.transition === transition && frame.secondaryRegion === region)?.[0] ?? fallback;
  for (const [corner, dx, dy] of [['ne', 1, -1], ['se', 1, 1], ['sw', -1, 1], ['nw', -1, -1]] as const) {
    const diagonal = at(cells, x + dx, y + dy);
    if (!diagonal || diagonal.material === tile.material) continue;
    const found = frames.find(([, frame]) => frame.type === 'transition' && frame.terrain === tile.material &&
      frame.secondaryTerrain === diagonal.material && frame.transition === 'inner_corner' && frame.secondaryRegion === corner);
    if (found) return found[0];
  }
  return fallback;
}

export function planWalls(atlas: AtlasData, tile: TerrainCell, cells: readonly TerrainCell[], step = atlas.meta.elevationStep ?? 32) {
  const segments: { frame: string; drop: number }[] = [];
  if (tile.material === 'void') return segments;
  for (const [side, dx, dy] of [['left', 0, 1], ['right', 1, 0]] as const) {
    const front = at(cells, tile.cell.x + dx, tile.cell.y + dy);
    // The open board edge is the island rim: a material lip over rock even on flat ground,
    // so the floor does not end abruptly at the void.
    const difference = front ? tile.elevation - front.elevation : Math.max(2, tile.elevation);
    for (let level = 0; level < difference; level++) {
      const material = level === 0 ? tile.material : 'rock';
      const cliffs = Object.entries(atlas.frames).filter(([, frame]) => frame.type === 'cliff' && frame.side === side);
      const selected = cliffs.find(([, frame]) => frame.terrain === material)
        ?? cliffs.find(([, frame]) => frame.terrain === 'dirt') ?? cliffs.find(([, frame]) => frame.terrain === 'rock');
      if (selected) segments.push({ frame: selected[0], drop: level * step });
    }
  }
  return segments;
}
