import { loadBattleMap } from '../../src/content/battleMap.js';

export interface RawTile {
  material: string;
  elevation: number;
  blocked: boolean;
  blocksSight: boolean;
  prop?: string;
}

export interface RawImageMap {
  image: string;
  reference: { width: number; height: number };
  diamond: { width: number; height: number };
  origin: { x: number; y: number };
  heightStep?: number;
}

export interface RawMap {
  schemaVersion: number;
  id: string;
  tileset: string;
  rows: string[];
  legend: Record<string, RawTile>;
  props?: unknown[];
  maxStep?: number;
  ambience?: string[];
  imageMap?: RawImageMap;
  [key: string]: unknown;
}

export interface CellPosition {
  x: number;
  y: number;
}

export interface RawCombatant {
  id: string;
  actorId: string;
  side: string;
  position: number;
  cell: CellPosition;
  elevation: number;
  [key: string]: unknown;
}

export interface RawEncounter {
  id: string;
  mapId: string;
  combatants: RawCombatant[];
  [key: string]: unknown;
}

export interface PanelCell {
  x: number;
  y: number;
  elevation: number;
  material: string;
}

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-/:;<=>?@[]^_{|}~';
const VOID_TILE: RawTile = { material: 'void', elevation: 0, blocked: true, blocksSight: false };

export const cellKey = (x: number, y: number): string => `${x},${y}`;

export const cloneJson = <T>(value: T): T => structuredClone(value);

export function isPanelTile(tile: RawTile | undefined): tile is RawTile {
  return tile !== undefined && tile.material !== 'void';
}

export function isOpenPanel(tile: RawTile | undefined): tile is RawTile {
  return tile !== undefined && !tile.blocked && tile.material !== 'void';
}

function tileKey(tile: RawTile): string {
  return JSON.stringify([tile.material, tile.elevation, tile.blocked, tile.blocksSight, tile.prop ?? null]);
}

function isInteger(value: unknown, minimum = 0): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum;
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Working copy of an authored battle map; every edit is serialized back to rows + legend. */
export class MapDraft {
  width: number;
  height: number;
  private readonly source: RawMap;
  private readonly originalLegend: Record<string, RawTile>;
  private readonly legendOrder: string[];
  private cells: RawTile[][];

  constructor(raw: RawMap) {
    const rows = raw.rows;
    if (!Array.isArray(rows) || rows.length === 0) throw new Error('Map rows must not be empty');
    const width = rows[0]!.length;
    if (width === 0 || rows.some((row) => row.length !== width)) {
      throw new Error('Map rows must form a non-empty rectangle');
    }
    this.source = cloneJson(raw);
    this.width = width;
    this.height = rows.length;
    this.originalLegend = cloneJson(raw.legend);
    this.legendOrder = Object.keys(raw.legend);
    this.cells = rows.map((row) => Array.from(row).map((symbol) => {
      const tile = raw.legend[symbol];
      if (!tile) throw new Error(`Unknown legend symbol: ${symbol}`);
      return cloneJson(tile);
    }));
  }

  get imageMap(): RawImageMap {
    const imageMap = this.source.imageMap;
    if (!imageMap) throw new Error('Map has no imageMap projection');
    return imageMap;
  }

  setImageOrigin(x: number, y: number): string | null {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Grid origin must be finite numbers';
    const imageMap = this.imageMap;
    imageMap.origin.x = x;
    imageMap.origin.y = y;
    return null;
  }

  tileAt(x: number, y: number): RawTile | undefined {
    return this.cells[y]?.[x];
  }

  isOpen(x: number, y: number): boolean {
    return isOpenPanel(this.tileAt(x, y));
  }

  panelCells(): PanelCell[] {
    const panels: PanelCell[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const tile = this.cells[y]![x]!;
        if (isPanelTile(tile)) panels.push({ x, y, elevation: tile.elevation, material: tile.material });
      }
    }
    return panels;
  }

  setElevation(cells: readonly CellPosition[], elevation: number): string | null {
    if (!isInteger(elevation)) return 'Elevation must be a non-negative integer';
    for (const cell of cells) {
      const tile = this.tileAt(cell.x, cell.y);
      if (!isPanelTile(tile)) continue;
      tile.elevation = elevation;
    }
    return null;
  }

  setWalkable(cells: readonly CellPosition[], walkable: boolean): string | null {
    for (const cell of cells) {
      const tile = this.tileAt(cell.x, cell.y);
      if (!isPanelTile(tile)) continue;
      tile.blocked = !walkable;
    }
    return null;
  }

  /** Add a panel even outside the current board, growing the grid and shifting the origin when needed. */
  addPanelExpanding(x: number, y: number, material: string, elevation: number):
  { readonly dx: number; readonly dy: number } | string {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return 'Cell must be an integer lattice position';
    if (!isText(material) || material === 'void') return 'Panel material is required';
    if (!isInteger(elevation)) return 'Elevation must be a non-negative integer';
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) {
      this.cells[y]![x] = { material, elevation, blocked: false, blocksSight: false };
      return { dx: 0, dy: 0 };
    }
    const minI = Math.min(0, x), maxI = Math.max(this.width - 1, x);
    const minJ = Math.min(0, y), maxJ = Math.max(this.height - 1, y);
    const dx = -minI, dy = -minJ;
    const nextWidth = maxI - minI + 1;
    const nextHeight = maxJ - minJ + 1;
    const next: RawTile[][] = Array.from({ length: nextHeight }, () =>
      Array.from({ length: nextWidth }, () => cloneJson(VOID_TILE)));
    for (let cy = 0; cy < this.height; cy++) for (let cx = 0; cx < this.width; cx++) {
      next[cy + dy]![cx + dx] = this.cells[cy]![cx]!;
    }
    const im = this.imageMap;
    im.origin.x += (minI - minJ) * (im.diamond.width / 2);
    im.origin.y += (minI + minJ) * (im.diamond.height / 2);
    this.cells = next;
    this.width = nextWidth;
    this.height = nextHeight;
    if (Array.isArray(this.source.props)) {
      for (const prop of this.source.props) {
        const cell = (prop as { cell?: { x: number; y: number } }).cell;
        if (cell && Number.isInteger(cell.x) && Number.isInteger(cell.y)) {
          cell.x += dx;
          cell.y += dy;
        }
      }
    }
    this.cells[y + dy]![x + dx] = { material, elevation, blocked: false, blocksSight: false };
    return { dx, dy };
  }

  fillAllPanels(material: string): string | null {
    if (!isText(material) || material === 'void') return 'Panel material is required';
    for (const row of this.cells) {
      for (let x = 0; x < row.length; x++) {
        row[x] = { material, elevation: 0, blocked: false, blocksSight: false };
      }
    }
    return null;
  }

  /** Fill every cell needed to cover the whole reference image at elevation 0, growing the board if needed. */
  fillImagePanels(material: string): { readonly dx: number; readonly dy: number } | string {
    if (!isText(material) || material === 'void') return 'Panel material is required';
    const im = this.imageMap;
    const halfW = im.diamond.width / 2;
    const halfH = im.diamond.height / 2;
    let minI = 0, maxI = this.width - 1, minJ = 0, maxJ = this.height - 1;
    // Cells whose diamond can touch the image rectangle (expanded by one half diamond).
    for (const x of [-halfW, im.reference.width + halfW]) {
      for (const y of [-halfH, im.reference.height + halfH]) {
        const u = (x - im.origin.x) / halfW;
        const v = (y - im.origin.y) / halfH;
        const i = (u + v) / 2;
        const j = (v - u) / 2;
        minI = Math.min(minI, Math.floor(i));
        maxI = Math.max(maxI, Math.ceil(i));
        minJ = Math.min(minJ, Math.floor(j));
        maxJ = Math.max(maxJ, Math.ceil(j));
      }
    }
    const newWidth = maxI - minI + 1;
    const newHeight = maxJ - minJ + 1;
    const tile: RawTile = { material, elevation: 0, blocked: false, blocksSight: false };
    this.cells = Array.from({ length: newHeight }, () =>
      Array.from({ length: newWidth }, () => cloneJson(tile)));
    this.width = newWidth;
    this.height = newHeight;
    im.origin.x += (minI - minJ) * halfW;
    im.origin.y += (minI + minJ) * halfH;
    const dx = -minI;
    const dy = -minJ;
    if (Array.isArray(this.source.props)) {
      for (const prop of this.source.props) {
        const cell = (prop as { cell?: { x: number; y: number } }).cell;
        if (cell && Number.isInteger(cell.x) && Number.isInteger(cell.y)) {
          cell.x += dx;
          cell.y += dy;
        }
      }
    }
    return { dx, dy };
  }

  addPanel(x: number, y: number, material: string, elevation: number): string | null {
    if (!isInteger(x) || !isInteger(y) || x >= this.width || y >= this.height) return 'Cell is outside the map grid';
    if (!isText(material) || material === 'void') return 'Panel material is required';
    if (!isInteger(elevation)) return 'Elevation must be a non-negative integer';
    this.cells[y]![x] = { material, elevation, blocked: false, blocksSight: false };
    return null;
  }

  removePanels(cells: readonly CellPosition[]): void {
    for (const cell of cells) {
      if (!isInteger(cell.x) || !isInteger(cell.y) || cell.x >= this.width || cell.y >= this.height) continue;
      this.cells[cell.y]![cell.x] = cloneJson(VOID_TILE);
    }
  }

  shiftPanels(cells: readonly CellPosition[], dx: number, dy: number): string | null {
    if (!Number.isSafeInteger(dx) || !Number.isSafeInteger(dy)) return 'Move offset must be an integer';
    const unique = new Map<string, CellPosition>();
    for (const cell of cells) {
      if (!isInteger(cell.x) || !isInteger(cell.y) || cell.x >= this.width || cell.y >= this.height) continue;
      if (!isPanelTile(this.tileAt(cell.x, cell.y))) continue;
      unique.set(cellKey(cell.x, cell.y), cell);
    }
    const sources = [...unique.values()];
    if (sources.length === 0) return 'No panel selected';
    const sourceKeys = new Set(sources.map((cell) => cellKey(cell.x, cell.y)));
    const destinations: { from: CellPosition; to: CellPosition; tile: RawTile }[] = [];
    for (const cell of sources) {
      const to = { x: cell.x + dx, y: cell.y + dy };
      if (to.x < 0 || to.y < 0 || to.x >= this.width || to.y >= this.height) {
        return `Destination (${to.x},${to.y}) is outside the map grid`;
      }
      const existing = this.tileAt(to.x, to.y);
      if (isPanelTile(existing) && !sourceKeys.has(cellKey(to.x, to.y))) {
        return `Destination (${to.x},${to.y}) already has a panel`;
      }
      destinations.push({ from: cell, to, tile: cloneJson(this.tileAt(cell.x, cell.y)!) });
    }
    for (const cell of sources) this.cells[cell.y]![cell.x] = cloneJson(VOID_TILE);
    for (const entry of destinations) this.cells[entry.to.y]![entry.to.x] = entry.tile;
    return null;
  }

  serialize(): RawMap {
    const legend: Record<string, RawTile> = cloneJson(this.originalLegend);
    const symbols = new Map<string, string>();
    for (const symbol of this.legendOrder) {
      const tile = legend[symbol];
      if (tile) symbols.set(tileKey(tile), symbol);
    }
    const used = new Set(Object.keys(legend));
    const rows: string[] = [];
    for (const row of this.cells) {
      let line = '';
      for (const tile of row) {
        const key = tileKey(tile);
        let symbol = symbols.get(key);
        if (!symbol) {
          symbol = Array.from(ALPHABET).find((candidate) => !used.has(candidate));
          if (!symbol) throw new Error('No free legend symbol left in the legend alphabet');
          used.add(symbol);
          legend[symbol] = cloneJson(tile);
          symbols.set(key, symbol);
        }
        line += symbol;
      }
      rows.push(line);
    }
    const result = cloneJson(this.source) as Record<string, unknown>;
    result.rows = rows;
    result.legend = legend;
    return result as RawMap;
  }

  clone(): MapDraft {
    return new MapDraft(this.serialize());
  }
}

export function validateMapDraft(draft: MapDraft): string[] {
  try {
    loadBattleMap(draft.serialize());
    return [];
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
}

export function freePosition(encounter: RawEncounter, side: string): number | null {
  const used = new Set(encounter.combatants.filter((unit) => unit.side === side).map((unit) => unit.position));
  for (let position = 0; position <= 3; position++) {
    if (!used.has(position)) return position;
  }
  return null;
}

function nextCombatantId(encounter: RawEncounter, side: string, position: number): string {
  const used = new Set(encounter.combatants.map((unit) => unit.id));
  const preferred = `${side}-${position + 1}`;
  if (!used.has(preferred)) return preferred;
  for (let index = 1; index <= 999; index++) {
    const candidate = `${side}-${index}`;
    if (!used.has(candidate)) return candidate;
  }
  throw new Error('No free combatant id');
}

export function addCombatant(
  encounter: RawEncounter,
  actorId: string,
  side: string,
  cell: CellPosition,
  elevation: number,
): { ok: true; index: number } | { ok: false; error: string } {
  if (side !== 'ally' && side !== 'enemy') return { ok: false, error: 'Side must be ally or enemy' };
  if (!isText(actorId)) return { ok: false, error: 'Actor is required' };
  if (!isInteger(cell.x) || !isInteger(cell.y)) return { ok: false, error: 'Cell is outside the map' };
  if (!isInteger(elevation)) return { ok: false, error: 'Elevation must be a non-negative integer' };
  const position = freePosition(encounter, side);
  if (position === null) return { ok: false, error: `No free ${side} position (maximum four per side)` };
  if (encounter.combatants.some((unit) => unit.cell.x === cell.x && unit.cell.y === cell.y)) {
    return { ok: false, error: `Cell (${cell.x},${cell.y}) is already occupied` };
  }
  const id = nextCombatantId(encounter, side, position);
  encounter.combatants.push({
    id, actorId, side, position,
    cell: { x: cell.x, y: cell.y },
    elevation,
  });
  return { ok: true, index: encounter.combatants.length - 1 };
}

export function moveCombatant(encounter: RawEncounter, index: number, cell: CellPosition, elevation: number): boolean {
  const unit = encounter.combatants[index];
  if (!unit) return false;
  unit.cell = { x: cell.x, y: cell.y };
  unit.elevation = elevation;
  return true;
}

export function removeCombatant(encounter: RawEncounter, index: number): boolean {
  if (index < 0 || index >= encounter.combatants.length) return false;
  encounter.combatants.splice(index, 1);
  return true;
}

export function syncCombatantElevations(encounter: RawEncounter, cells: readonly CellPosition[], elevation: number): number {
  const targets = new Set(cells.map((cell) => cellKey(cell.x, cell.y)));
  let changed = 0;
  for (const unit of encounter.combatants) {
    if (!targets.has(cellKey(unit.cell.x, unit.cell.y))) continue;
    if (unit.elevation !== elevation) changed++;
    unit.elevation = elevation;
  }
  return changed;
}

export function validateEncounterForMap(
  draft: MapDraft,
  encounter: RawEncounter,
  actorIds: ReadonlySet<string>,
  label: string = encounter.id,
): string[] {
  const errors: string[] = [];
  const prefix = `${label}: `;
  if (!isText(encounter.id)) errors.push(`${prefix}encounter id is required`);
  if (!Array.isArray(encounter.combatants) || encounter.combatants.length === 0) {
    errors.push(`${prefix}encounter has no combatants`);
    return errors;
  }
  if (!encounter.combatants.some((unit) => unit.side === 'ally') || !encounter.combatants.some((unit) => unit.side === 'enemy')) {
    errors.push(`${prefix}encounter requires both ally and enemy combatants`);
  }
  const ids = new Set<string>();
  const positions = new Set<string>();
  const cells = new Set<string>();
  for (const unit of encounter.combatants) {
    const unitId = isText(unit.id) ? unit.id : '(missing id)';
    if (!isText(unit.id) || !/^[a-z][a-z0-9-]*$/.test(unit.id)) {
      errors.push(`${prefix}combatant ${unitId} has an invalid id (expected kebab-case)`);
    } else if (ids.has(unit.id)) {
      errors.push(`${prefix}duplicate combatant id ${unit.id}`);
    } else {
      ids.add(unit.id);
    }
    if (!isText(unit.actorId) || !actorIds.has(unit.actorId)) {
      errors.push(`${prefix}combatant ${unitId} has unknown actor ${String(unit.actorId)}`);
    }
    if (unit.side !== 'ally' && unit.side !== 'enemy') {
      errors.push(`${prefix}combatant ${unitId} has invalid side ${String(unit.side)}`);
    }
    if (!isInteger(unit.position) || unit.position > 3) {
      errors.push(`${prefix}combatant ${unitId} position must be 0..3`);
    } else {
      const positionKey = `${unit.side}:${unit.position}`;
      if (positions.has(positionKey)) errors.push(`${prefix}duplicate position ${unit.position} on side ${unit.side}`);
      positions.add(positionKey);
    }
    const cx = unit.cell?.x;
    const cy = unit.cell?.y;
    if (!isInteger(cx) || !isInteger(cy) || cx >= draft.width || cy >= draft.height) {
      errors.push(`${prefix}combatant ${unitId} cell is outside the map grid`);
    } else {
      const key = cellKey(cx, cy);
      if (cells.has(key)) errors.push(`${prefix}cell (${cx},${cy}) is used by more than one combatant`);
      cells.add(key);
      const tile = draft.tileAt(cx, cy);
      if (!isOpenPanel(tile)) {
        errors.push(`${prefix}combatant ${unitId} is not on an open panel (${cx},${cy})`);
      } else {
        if (!isInteger(unit.elevation) || unit.elevation !== tile.elevation) {
          errors.push(`${prefix}combatant ${unitId} elevation ${String(unit.elevation)} does not match panel elevation ${tile.elevation} at (${cx},${cy})`);
        }
      }
    }
  }
  return errors;
}
