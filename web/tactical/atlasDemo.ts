import { createDemoSession } from '../../src/tactical/demo.js';
import { createBoard, type Cell } from '../../src/combat/board.js';
import { createTacticalSession } from '../../src/combat/tacticalSession.js';
import type { BoardAppearance, TilesetPack } from './tileset.js';
import type { BoardProp } from './themes.js';
import { ATLAS_BOARDS } from './atlasBoards.js';

/**
 * Pack-agnostic art acceptance board built from the tileset author's own preview layout
 * (`atlasBoards.ts`). Materials resolve from each cell's authored frame, props keep the author's
 * placement and layer, and geometry scales with the pack. This is a fixture, not a campaign board.
 */
export const ATLAS_DEMO_HEIGHTS: readonly (readonly number[])[] = [
  [0, 0, 0, 1, 2, 2],
  [0, 0, 1, 1, 2, 2],
  [0, 0, 1, 1, 2, 2],
  [0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
];

/** Ground materials ranked by how often the pack itself uses them. */
export function packGroundMaterials(pack: TilesetPack): string[] {
  const counts = new Map<string, number>();
  for (const frame of Object.values(pack.terrain.frames)) {
    if (frame.type !== 'ground' || !frame.terrain) continue;
    counts.set(frame.terrain, (counts.get(frame.terrain) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([material]) => material);
}

/** Longest ground-material prefix of a frame name, so `flagstone_03` resolves to `flagstone`. */
export function materialOfFrame(pack: TilesetPack, frame: string): string {
  const materials = packGroundMaterials(pack);
  let match = pack.defaultMaterial;
  for (const material of materials) {
    if (frame.startsWith(`${material}_`) && material.length > match.length) match = material;
  }
  return match;
}

export interface AtlasScene {
  readonly appearance: BoardAppearance;
  readonly props: readonly BoardProp[];
  readonly blocked: readonly Cell[];
  readonly heights: readonly (readonly number[])[];
}

/** Low sprites lie flat on the floor; everything else stands on its cell anchor. */
function isFloorArt(pack: TilesetPack, sprite: string): boolean {
  const bounds = pack.props.frames[sprite]?.contentBounds;
  return bounds !== undefined && bounds.h <= 96;
}

export function atlasScene(pack: TilesetPack): AtlasScene {
  const board = ATLAS_BOARDS[pack.id];
  const heights = board?.heights ?? ATLAS_DEMO_HEIGHTS;
  const cells = heights.flatMap((row, y) => row.map((elevation, x) => ({ x, y, elevation })));
  const frames = board?.frames ?? [];
  const placements = board?.props ?? [];
  const props: BoardProp[] = placements.map(([sprite, x, y]) => ({
    kind: 'decoration', sprite,
    ...(isFloorArt(pack, sprite) ? { layer: 'ground' as const } : {}),
    cell: { x, y },
  }));
  const blocked: Cell[] = placements
    .filter(([sprite]) => pack.props.frames[sprite]?.blocksMovement === true)
    .map(([, x, y]) => ({ x, y }));
  return {
    props,
    blocked,
    heights,
    appearance: {
      pack,
      materials: cells.map(({ x, y }) => ({
        cell: { x, y },
        material: materialOfFrame(pack, frames[y]?.[x] ?? pack.defaultMaterial),
        ...(frames[y]?.[x] ? { frame: frames[y]![x]! } : {}),
      })),
    },
  };
}

export function createAtlasDemoSession(pack: TilesetPack) {
  const original = createDemoSession();
  if (!original.ok) return original;
  const session = original.value;
  const scene = atlasScene(pack);
  const occupied = new Set(session.snapshot.board.units.map((unit) => `${unit.cell.x},${unit.cell.y}`));
  const board = createBoard({ ...session.snapshot.board,
    tiles: scene.heights.flatMap((row, y) => row.map((elevation, x) => ({ cell: { x, y }, elevation,
      blocked: scene.blocked.some((cell) => cell.x === x && cell.y === y) && !occupied.has(`${x},${y}`) }))),
  });
  if (!board.ok) return board;
  return createTacticalSession({ ...session, snapshot: { ...session.snapshot, board: board.value,
    sightBlockers: scene.blocked.filter((cell) => !occupied.has(`${cell.x},${cell.y}`)) } });
}
