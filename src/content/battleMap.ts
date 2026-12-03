import type { Cell, TacticalBoard } from '../combat/board.js';

export interface BattleMap {
  readonly id: string;
  readonly tileset: string;
  /** Event palette for the place; the runtime schedules them over silence. */
  readonly ambience?: readonly string[];
  readonly terrain: Omit<TacticalBoard, 'units'>;
  readonly sightBlockers: readonly Cell[];
  readonly materials: readonly { readonly cell: Cell; readonly material: string }[];
  readonly props: readonly { readonly cell: Cell; readonly sprite: string }[];
}

const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
function invalid(path: string): never { throw new Error(`Invalid battle map: ${path}`); }
function keys(value: Record<string, unknown>, allowed: readonly string[], path: string): void {
  if (Object.keys(value).some((key) => !allowed.includes(key))) invalid(`${path}: unknown field`);
}

/** Decode authored JSON only; maps never own actors, encounter balance or campaign progression. */
export function loadBattleMap(input: unknown, audioIds?: ReadonlySet<string>): BattleMap {
  if (!object(input)) return invalid('$');
  keys(input, ['schemaVersion', 'id', 'tileset', 'rows', 'legend', 'ambience'], '$');
  if (input.schemaVersion !== 1 || !text(input.id) || !text(input.tileset)) return invalid('header');
  if (Object.hasOwn(input, 'ambience')) {
    const palette = input.ambience;
    if (!Array.isArray(palette) || palette.length === 0) return invalid('ambience: Expected a non-empty array');
    const seen = new Set<string>();
    for (const [index, id] of palette.entries()) {
      if (!text(id) || !/^[a-z][a-z0-9-]*$/.test(id)) return invalid(`ambience[${index}]: Expected a kebab-case audio ID`);
      if (seen.has(id)) return invalid(`ambience[${index}]: Duplicate audio ID`);
      seen.add(id);
      if (audioIds && !audioIds.has(id)) return invalid(`ambience[${index}]: unknown audio ${id}`);
    }
  }
  if (!Array.isArray(input.rows) || !input.rows.length || !input.rows.every(text)) return invalid('rows');
  const rows = input.rows as string[];
  const width = rows[0]!.length;
  if (rows.some((row) => row.length !== width)) return invalid('rows: unequal widths');
  if (!object(input.legend)) return invalid('legend');
  const legend = new Map<string, { material: string; elevation: number; blocked: boolean; blocksSight: boolean; prop?: string }>();
  for (const [symbol, tile] of Object.entries(input.legend)) {
    if (symbol.length !== 1 || !object(tile)) return invalid(`legend.${symbol}`);
    keys(tile, ['material', 'elevation', 'blocked', 'blocksSight', 'prop'], `legend.${symbol}`);
    if (!text(tile.material) || !Number.isSafeInteger(tile.elevation) || (tile.elevation as number) < 0 ||
      typeof tile.blocked !== 'boolean' || typeof tile.blocksSight !== 'boolean' ||
      (tile.prop !== undefined && !text(tile.prop))) return invalid(`legend.${symbol}`);
    legend.set(symbol, { material: tile.material, elevation: tile.elevation as number,
      blocked: tile.blocked, blocksSight: tile.blocksSight, ...(tile.prop === undefined ? {} : { prop: tile.prop as string }) });
  }
  const tiles: TacticalBoard['tiles'][number][] = [];
  const sightBlockers: Cell[] = [];
  const materials: { cell: Cell; material: string }[] = [];
  const props: { cell: Cell; sprite: string }[] = [];
  rows.forEach((row, y) => Array.from(row).forEach((symbol, x) => {
    const tile = legend.get(symbol);
    if (!tile) return invalid(`rows[${y}][${x}]: unknown symbol`);
    const cell = { x, y };
    tiles.push({ cell, elevation: tile.elevation, blocked: tile.blocked });
    materials.push({ cell, material: tile.material });
    if (tile.blocksSight) sightBlockers.push(cell);
    if (tile.prop) props.push({ cell, sprite: tile.prop });
  }));
  return { id: input.id, tileset: input.tileset,
    ...(Object.hasOwn(input, 'ambience')
      ? { ambience: Object.freeze([...(input.ambience as string[])]) } : {}),
    terrain: { width, height: rows.length, tiles },
    sightBlockers, materials, props };
}
