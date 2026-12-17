import type { Cell, TacticalBoard } from '../combat/board.js';

export interface MapProp {
  readonly cell: Cell;
  readonly sprite: string;
  readonly atlas?: 'props' | 'architecture';
  readonly layer?: 'ground' | 'standing';
  /** Authored visual offsets; collision stays in the terrain legend. */
  readonly footprint?: readonly Cell[];
}

export interface ImageMapDefinition {
  readonly image: string;
  readonly reference: { readonly width: number; readonly height: number };
  readonly diamond: { readonly width: number; readonly height: number };
  readonly origin: { readonly x: number; readonly y: number };
  /** Optional elevation projection step in reference units. */
  readonly heightStep?: number;
}
export interface BattleMap {
  readonly id: string;
  readonly tileset: string;
  /** Event palette for the place; the runtime schedules them over silence. */
  readonly ambience?: readonly string[];
  readonly terrain: Omit<TacticalBoard, 'units'>;
  readonly sightBlockers: readonly Cell[];
  readonly materials: readonly { readonly cell: Cell; readonly material: string }[];
  readonly props: readonly MapProp[];
  /** Optional map-wide movement step cap; legacy maps omit it. */
  readonly maxStep?: number;
  /** Optional painted background and source-space panel projection. */
  readonly imageMap?: ImageMapDefinition;
}

const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
function invalid(path: string): never { throw new Error(`Invalid battle map: ${path}`); }
function keys(value: Record<string, unknown>, allowed: readonly string[], path: string): void {
  if (Object.keys(value).some((key) => !allowed.includes(key))) invalid(`${path}: unknown field`);
}

/** Decode authored JSON only; maps never own actors, encounter balance or campaign progression. */
export function loadBattleMap(input: unknown, audioIds?: ReadonlySet<string>): BattleMap {
  if (!object(input)) return invalid('$');
  keys(input, ['schemaVersion', 'id', 'tileset', 'rows', 'legend', 'ambience', 'props', 'imageMap', 'maxStep'], '$');
  if (input.schemaVersion !== 1 || !text(input.id) || !text(input.tileset)) return invalid('header');
  const maxStep = input.maxStep;
  if (maxStep !== undefined && (!Number.isSafeInteger(maxStep) || (maxStep as number) < 0)) return invalid('maxStep');
  let imageMap: ImageMapDefinition | undefined;
  if (Object.hasOwn(input, 'imageMap')) {
    const value = input.imageMap;
    if (!object(value)) return invalid('imageMap');
    keys(value, ['image', 'reference', 'diamond', 'origin', 'heightStep'], 'imageMap');
    const pair = (candidate: unknown, path: string, positive: boolean): { width: number; height: number } => {
      if (!object(candidate)) return invalid(`${path}`);
      keys(candidate, ['width', 'height'], path);
      if (!finite(candidate.width) || !finite(candidate.height) || (positive && (candidate.width <= 0 || candidate.height <= 0))) {
        return invalid(path);
      }
      return { width: candidate.width, height: candidate.height };
    };
    const origin = value.origin;
    if (!object(origin)) return invalid('imageMap.origin');
    keys(origin, ['x', 'y'], 'imageMap.origin');
    if (!text(value.image) || !finite(origin.x) || !finite(origin.y)) return invalid('imageMap');
    const reference = pair(value.reference, 'imageMap.reference', true);
    const diamond = pair(value.diamond, 'imageMap.diamond', true);
    const heightStep = value.heightStep;
    if (heightStep !== undefined && (!finite(heightStep) || heightStep < 0)) return invalid('imageMap');
    imageMap = { image: value.image, reference, diamond, origin: { x: origin.x, y: origin.y },
      ...(heightStep === undefined ? {} : { heightStep }) };
  }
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
    // Keep rectangular combat storage, but reserve explicit absent ground for clipped scenery.
    // Absence is never a raised platform, sight wall or a hidden prop placement.
    if (tile.material === 'void' && (!tile.blocked || tile.blocksSight || tile.elevation !== 0 || tile.prop !== undefined)) {
      return invalid(`legend.${symbol}`);
    }
    legend.set(symbol, { material: tile.material, elevation: tile.elevation as number,
      blocked: tile.blocked, blocksSight: tile.blocksSight, ...(tile.prop === undefined ? {} : { prop: tile.prop as string }) });
  }
  const tiles: TacticalBoard['tiles'][number][] = [];
  const sightBlockers: Cell[] = [];
  const materials: { cell: Cell; material: string }[] = [];
  const props: MapProp[] = [];
  rows.forEach((row, y) => Array.from(row).forEach((symbol, x) => {
    const tile = legend.get(symbol);
    if (!tile) return invalid(`rows[${y}][${x}]: unknown symbol`);
    const cell = { x, y };
    tiles.push({ cell, elevation: tile.elevation, blocked: tile.blocked });
    materials.push({ cell, material: tile.material });
    if (tile.blocksSight) sightBlockers.push(cell);
    if (tile.prop) props.push({ cell, sprite: tile.prop });
  }));
  if (Object.hasOwn(input, 'props')) {
    if (!Array.isArray(input.props)) return invalid('props');
    input.props.forEach((prop, index) => {
      const path = `props[${index}]`;
      if (!object(prop)) return invalid(path);
      keys(prop, ['cell', 'sprite', 'atlas', 'layer', 'footprint'], path);
      const position = (value: unknown, offset: Cell = { x: 0, y: 0 }): Cell => {
        if (!object(value)) return invalid(`${path}.cell`);
        keys(value, ['x', 'y'], path);
        if (!Number.isSafeInteger(value.x) || !Number.isSafeInteger(value.y)) return invalid(path);
        const cell = { x: value.x as number, y: value.y as number };
        if (cell.x + offset.x < 0 || cell.y + offset.y < 0 ||
          cell.x + offset.x >= width || cell.y + offset.y >= rows.length) return invalid(path);
        return cell;
      };
      const cell = position(prop.cell);
      if (materials.find((entry) => entry.cell.x === cell.x && entry.cell.y === cell.y)?.material === 'void') return invalid(path);
      if (!text(prop.sprite) || (prop.atlas !== undefined && prop.atlas !== 'props' && prop.atlas !== 'architecture') ||
        (prop.layer !== undefined && prop.layer !== 'ground' && prop.layer !== 'standing')) return invalid(path);
      let footprint: Cell[] | undefined;
      if (Object.hasOwn(prop, 'footprint')) {
        if (!Array.isArray(prop.footprint) || prop.footprint.length === 0) return invalid(path);
        footprint = prop.footprint.map((offset) => position(offset, cell));
        if (new Set(footprint.map((offset) => `${offset.x},${offset.y}`)).size !== footprint.length) return invalid(path);
      }
      props.push({ cell, sprite: prop.sprite,
        ...(prop.atlas === undefined ? {} : { atlas: prop.atlas as 'props' | 'architecture' }),
        ...(prop.layer === undefined ? {} : { layer: prop.layer as 'ground' | 'standing' }),
        ...(footprint === undefined ? {} : { footprint }) });
    });
  }
  return { id: input.id, tileset: input.tileset,
    ...(Object.hasOwn(input, 'ambience')
      ? { ambience: Object.freeze([...(input.ambience as string[])]) } : {}),
    terrain: { width, height: rows.length, tiles },
    sightBlockers, materials, props,
    ...(maxStep === undefined ? {} : { maxStep: maxStep as number }),
    ...(imageMap === undefined ? {} : { imageMap: Object.freeze({
      image: imageMap.image, reference: Object.freeze({ ...imageMap.reference }),
      diamond: Object.freeze({ ...imageMap.diamond }), origin: Object.freeze({ ...imageMap.origin }),
      ...(imageMap.heightStep === undefined ? {} : { heightStep: imageMap.heightStep }),
    }) }) };
}
