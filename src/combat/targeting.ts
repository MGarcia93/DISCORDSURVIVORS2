import { createBoard, tileAt, type Cell, type TacticalBoard } from './board.js';
import { rollD20, type RandomState, type RandomResult } from './random.js';

type Faction = 'ally' | 'enemy';

export interface TargetingRules {
  readonly range: number;
  /** Maximum height difference between the attacker and the aimed cell. */
  readonly maxElevationDelta: number;
  /** Offsets relative to the aimed cell; each ability supplies its own shape. */
  readonly area: readonly Cell[];
  /** Relative to the attacker, so an enemy caster can also target its opponents. */
  readonly targetFactions: readonly Faction[];
}

export interface TargetingInput {
  readonly board: TacticalBoard;
  readonly actorId: string;
  readonly rules: TargetingRules;
  /** Absolute sides matching the existing encounter's ally/enemy identities. */
  readonly factions: Readonly<Record<string, Faction>>;
  /** Explicit scenery occlusion mask. Obstacle-height policy is not inferred from movement blocking. */
  readonly sightBlockers: readonly Cell[];
}

export interface TargetPreview {
  readonly aim: Cell;
  readonly cells: readonly Cell[];
  readonly targetIds: readonly string[];
}

export type TargetingResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-targeting' | 'invalid-target'; readonly path: string; readonly message: string;
  } };

function key(cell: Cell): string { return `${cell.x},${cell.y}`; }
function natural(value: number): boolean { return Number.isSafeInteger(value) && value >= 0; }
function reject(path: string, message: string): TargetingResult<never> {
  return { ok: false, error: { code: 'invalid-targeting', path, message } };
}

/** Copy typed domain data; no content migration, resource spending or RNG consumption. */
export function createTargeting(input: TargetingInput): TargetingResult<TargetingInput> {
  const checked = createBoard(input.board);
  if (!checked.ok) return reject(`board.${checked.error.path}`, checked.error.message);
  if (!checked.value.units.some((unit) => unit.id === input.actorId)) return reject('actorId', 'Unknown board unit');
  if (!natural(input.rules.range)) return reject('rules.range', 'Expected a non-negative safe integer');
  if (!natural(input.rules.maxElevationDelta)) return reject('rules.maxElevationDelta', 'Expected a non-negative safe integer');
  if (!input.rules.area.length || input.rules.area.some((cell) => !Number.isSafeInteger(cell.x) || !Number.isSafeInteger(cell.y))) {
    return reject('rules.area', 'Expected non-empty integer cell offsets');
  }
  if (!input.rules.targetFactions.length || input.rules.targetFactions.some((side) => side !== 'ally' && side !== 'enemy')) {
    return reject('rules.targetFactions', 'Expected ally or enemy target factions');
  }
  for (const unit of checked.value.units) {
    if (!Object.hasOwn(input.factions, unit.id) || !['ally', 'enemy'].includes(input.factions[unit.id]!)) {
      return reject('factions', 'Every board unit must have an explicit faction');
    }
  }
  if (input.sightBlockers.some((cell) => !tileAt(checked.value, cell))) return reject('sightBlockers', 'Expected board cells');
  const copyCells = (cells: readonly Cell[]) => Object.freeze(cells.map((cell) => Object.freeze({ ...cell })));
  return { ok: true, value: Object.freeze({
    board: checked.value, actorId: input.actorId,
    rules: Object.freeze({ ...input.rules, area: copyCells(input.rules.area), targetFactions: Object.freeze([...input.rules.targetFactions]) }),
    factions: Object.freeze({ ...input.factions }), sightBlockers: copyCells(input.sightBlockers),
  }) };
}

/** Center-to-center supercover: scenery touched at a corner also occludes; units never do. */
export function hasClearSight(from: Cell, to: Cell, blockers: ReadonlySet<string>): boolean {
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const sx = Math.sign(to.x - x);
  const sy = Math.sign(to.y - y);
  let ix = 0;
  let iy = 0;
  while (ix < dx || iy < dy) {
    const decision = (1 + 2 * ix) * dy - (1 + 2 * iy) * dx;
    if (decision === 0) {
      if (blockers.has(key({ x: x + sx, y })) || blockers.has(key({ x, y: y + sy }))) return false;
      x += sx; y += sy; ix++; iy++;
    } else if (decision < 0) {
      x += sx; ix++;
    } else {
      y += sy; iy++;
    }
    if (blockers.has(key({ x, y }))) return false;
  }
  return !blockers.has(key(to));
}

/** Square range: the eight surrounding cells are all distance one, independently of movement. */
export function targetableCells(state: TargetingInput): readonly Cell[] {
  const actor = state.board.units.find((unit) => unit.id === state.actorId);
  if (!actor) return [];
  const origin = tileAt(state.board, actor.cell)!;
  const blockers = new Set(state.sightBlockers.map(key));
  return Object.freeze(state.board.tiles.filter((tile) =>
    Math.max(Math.abs(tile.cell.x - actor.cell.x), Math.abs(tile.cell.y - actor.cell.y)) <= state.rules.range
    && Math.abs(tile.elevation - origin.elevation) <= state.rules.maxElevationDelta
    && hasClearSight(actor.cell, tile.cell, blockers),
  ).map((tile) => tile.cell));
}

/** One authoritative preview for hover and subsequent execution; no per-target rerolls here. */
export function previewTarget(state: TargetingInput, aim: Cell): TargetingResult<TargetPreview> {
  const selected = targetableCells(state).find((cell) => cell.x === aim.x && cell.y === aim.y);
  if (!selected) return { ok: false, error: { code: 'invalid-target', path: 'aim', message: 'Cell is not targetable' } };
  const seen = new Set<string>();
  const cells: Cell[] = [];
  for (const offset of state.rules.area) {
    const cell = { x: selected.x + offset.x, y: selected.y + offset.y };
    const id = key(cell);
    if (!tileAt(state.board, cell) || seen.has(id)) continue;
    seen.add(id);
    cells.push(Object.freeze(cell));
  }
  const side = state.factions[state.actorId];
  const targetIds = state.board.units.filter((unit) => {
    const relative = state.factions[unit.id] === side ? 'ally' : 'enemy';
    return seen.has(key(unit.cell)) && state.rules.targetFactions.includes(relative);
  }).map((unit) => unit.id);
  return { ok: true, value: Object.freeze({ aim: selected, cells: Object.freeze(cells), targetIds: Object.freeze(targetIds) }) };
}

export interface RolledTargetAttack {
  readonly preview: TargetPreview;
  readonly rolls: readonly { readonly targetId: string; readonly roll: number }[];
  readonly random: RandomState;
}

/** Confirm once, not on hover. Hits, damage and action costs remain the combat executor's job. */
export function rollTargetedAttack(
  state: TargetingInput, aim: Cell, random: RandomState,
): TargetingResult<RolledTargetAttack> | RandomResult<never> {
  const preview = previewTarget(state, aim);
  if (!preview.ok) return preview;
  let nextRandom = random;
  const rolls: { readonly targetId: string; readonly roll: number }[] = [];
  for (const targetId of preview.value.targetIds) {
    const result = rollD20(nextRandom);
    if (!result.ok) return result;
    rolls.push(Object.freeze({ targetId, roll: result.value.roll }));
    nextRandom = result.value.random;
  }
  return { ok: true, value: Object.freeze({
    preview: preview.value, rolls: Object.freeze(rolls), random: nextRandom,
  }) };
}
