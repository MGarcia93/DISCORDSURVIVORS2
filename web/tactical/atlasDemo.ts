import { createDemoSession } from '../../src/tactical/demo.js';
import { createBoard, type Cell } from '../../src/combat/board.js';
import { createTacticalSession } from '../../src/combat/tacticalSession.js';
import type { BoardAppearance, TilesetPack } from './tileset.js';
import type { BoardProp } from './themes.js';

/**
 * Pack-agnostic art acceptance board. Terrain materials and props are read from the pack's own
 * descriptor, so a new environment needs assets and a pack entry only. This is a fixture, not a
 * campaign board: nothing here defines collision, cover or sight rules.
 */
const HEIGHTS = [
  [2, 2, 2, 1, 1, 0],
  [2, 2, 2, 0, 0, 0],
  [2, 2, 1, 0, 0, 0],
  [0, 2, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
] as const;

/** Ground materials ranked by how often the pack itself uses them. */
export function packGroundMaterials(pack: TilesetPack): string[] {
  const counts = new Map<string, number>();
  for (const frame of Object.values(pack.terrain.frames)) {
    if (frame.type !== 'ground' || !frame.terrain) continue;
    counts.set(frame.terrain, (counts.get(frame.terrain) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([material]) => material);
}

export interface AtlasScene {
  readonly appearance: BoardAppearance;
  readonly props: readonly BoardProp[];
  readonly blocked: readonly Cell[];
}

export function atlasScene(pack: TilesetPack): AtlasScene {
  const materials = packGroundMaterials(pack);
  const material = (index: number): string => materials[Math.min(index, materials.length - 1)] ?? 'rock';
  const frames = Object.entries(pack.props.frames).sort(([a], [b]) => a.localeCompare(b));
  const blocking = frames.filter(([, frame]) => frame.blocksMovement === true).map(([name]) => name);
  const flat = frames.filter(([, frame]) => frame.blocksMovement !== true).map(([name]) => name);
  const cart = blocking.find((name) => /cart|wagon/i.test(name));
  const upright = blocking.filter((name) => name !== cart);
  const standing: { sprite: string; cell: Cell }[] = [];
  for (const [cell, index] of [[{ x: 3, y: 3 }, 0], [{ x: 2, y: 2 }, 1], [{ x: 0, y: 1 }, 2]] as const) {
    const sprite = upright[index];
    if (sprite) standing.push({ sprite, cell });
  }
  if (cart) standing.push({ sprite: cart, cell: { x: 5, y: 3 } });
  const decoration = flat[0];
  const props: BoardProp[] = [
    ...standing.map(({ sprite, cell }) => ({ kind: 'decoration' as const, sprite, cell })),
    ...(decoration ? [{ kind: 'decoration' as const, sprite: decoration, layer: 'ground' as const, cell: { x: 0, y: 4 } }] : []),
  ];
  const blocked = standing.map(({ cell }) => cell);
  return {
    props,
    blocked,
    appearance: {
      pack,
      materials: HEIGHTS.flatMap((row, y) => row.map((_, x) => ({ cell: { x, y },
        material: x === 5 || y === 5 ? material(2) : x === 4 || y === 4 ? material(1) : material(0) }))),
    },
  };
}

export function createAtlasDemoSession(pack: TilesetPack) {
  const original = createDemoSession();
  if (!original.ok) return original;
  const session = original.value;
  const { blocked } = atlasScene(pack);
  const board = createBoard({ ...session.snapshot.board,
    tiles: HEIGHTS.flatMap((row, y) => row.map((elevation, x) => ({ cell: { x, y }, elevation,
      blocked: blocked.some((cell) => cell.x === x && cell.y === y) }))),
  });
  if (!board.ok) return board;
  return createTacticalSession({ ...session, snapshot: { ...session.snapshot, board: board.value, sightBlockers: blocked } });
}
