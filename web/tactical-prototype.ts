/**
 * Playable tactical prototype: isometric board, movement with elevation, and data-driven attacks
 * that all resolve on the board. Includes area targeting with per-unit dice and procedural effects.
 * Standalone sandbox; no campaign or engine wiring, and the values are provisional.
 */

import { SPRITE_STATES, spriteArt } from './sprites.js';
import type { SpriteState } from './sprites.js';

type Cell = { readonly col: number; readonly row: number };
type Mode = 'idle' | 'move' | 'target' | 'busy';
type AbilityKind = 'melee' | 'projectile' | 'beam' | 'heal';
type AbilityTarget = 'enemy' | 'self';
type AreaShape = 'single' | 'cross';

interface Ability {
  readonly id: string;
  readonly name: string;
  readonly kind: AbilityKind;
  readonly range: number;
  readonly maxElevation: number;
  readonly color: string;
  readonly damage: number;
  readonly target: AbilityTarget;
  readonly area: AreaShape;
}

const ABILITIES: readonly Ability[] = [
  { id: 'strike', name: 'Strike', kind: 'melee', range: 1, maxElevation: 1, color: '#c08cff', damage: 4, target: 'enemy', area: 'single' },
  { id: 'fireball', name: 'Fireball', kind: 'projectile', range: 4, maxElevation: 99, color: '#ff8a3d', damage: 5, target: 'enemy', area: 'cross' },
  { id: 'ray', name: 'Ray', kind: 'beam', range: 5, maxElevation: 99, color: '#7fd4ff', damage: 3, target: 'enemy', area: 'single' },
  { id: 'heal', name: 'Heal', kind: 'heal', range: 3, maxElevation: 99, color: '#6ee7a0', damage: 5, target: 'self', area: 'single' },
];

const key = (cell: Cell): string => `${cell.col},${cell.row}`;
const sameCell = (a: Cell, b: Cell): boolean => a.col === b.col && a.row === b.row;
const distance = (a: Cell, b: Cell): number => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

const COLS = 8;
const ROWS = 8;
const TILE_W = 88;
const TILE_H = 44;
const LEVEL_H = 26;
const VIEW_W = 1000;
const VIEW_H = 640;
const ORIGIN_X = VIEW_W / 2;
const ORIGIN_Y = 170;
const SPRITE_SCALE = 0.7;
const SPRITE_W = 135 * SPRITE_SCALE;
const SPRITE_H = 95 * SPRITE_SCALE;
const SPRITE_BASELINE = 88 * SPRITE_SCALE;
const SEGMENT_MS = 140;
const PLAYER_ATTACK_BONUS = 4;
const ENEMY_DEFENSE = 12;

const HEIGHTS: readonly (readonly number[])[] = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 1, 0],
  [0, 0, 0, 1, 1, 2, 1, 0],
  [0, 0, 1, 2, 3, 2, 1, 0],
  [0, 0, 0, 1, 2, 2, 1, 0],
  [0, 0, 0, 0, 1, 1, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
];
const BLOCKED = new Set<string>(['1,1', '6,6']);

interface Unit {
  readonly id: string;
  readonly hostile: boolean;
  pos: Cell;
  hp: number;
  maxHp: number;
  moveLeft: number;
  maxStep: number;
  state: SpriteState;
}

const player: Unit = { id: 'mage', hostile: false, pos: { col: 1, row: 6 }, hp: 20, maxHp: 20, moveLeft: 5, maxStep: 1, state: 'idle' };
const enemies: Unit[] = [
  { id: 'brute', hostile: true, pos: { col: 4, row: 3 }, hp: 24, maxHp: 24, moveLeft: 0, maxStep: 1, state: 'idle' },
  { id: 'scout', hostile: true, pos: { col: 5, row: 3 }, hp: 18, maxHp: 18, moveLeft: 0, maxStep: 1, state: 'idle' },
];
const units = (): Unit[] => [player, ...enemies];
const livingEnemies = (): Unit[] => enemies.filter((entry) => entry.hp > 0);

let mode: Mode = 'idle';
let busy = false;
let hovered: Cell | null = null;
let reachable = new Map<string, number>();
let targets = new Set<string>();
let activeAbility: Ability | null = null;

interface MoveAnim { readonly path: readonly Cell[]; index: number; start: number; resolve: () => void }
let moveAnim: MoveAnim | null = null;
let nowMs = 0;
let lastMs = 0;

interface VfxProjectile { kind: 'projectile'; from: { x: number; y: number }; to: { x: number; y: number }; start: number; duration: number; color: string }
interface VfxBeam { kind: 'beam'; from: { x: number; y: number }; to: { x: number; y: number }; start: number; duration: number; color: string }
interface VfxBurst { kind: 'burst'; at: { x: number; y: number }; start: number; duration: number; color: string }
interface VfxHeal { kind: 'heal'; at: { x: number; y: number }; start: number; duration: number; color: string }
type Vfx = VfxProjectile | VfxBeam | VfxBurst | VfxHeal;
const effects: Vfx[] = [];

interface Particle { x: number; y: number; vx: number; vy: number; start: number; delay: number; maxLife: number; size: number; color: string }
const particles: Particle[] = [];

interface RollDisplay { x: number; y: number; text: string; result: string; color: string; start: number; dice: boolean; roll: number; bonus: number; total: number }
const rolls: RollDisplay[] = [];

const sprites = new Map<SpriteState, HTMLImageElement>();

const canvas = document.querySelector<HTMLCanvasElement>('#board');
const messageEl = document.querySelector<HTMLElement>('#message');
const hpEl = document.querySelector<HTMLElement>('#hp');
const moveEl = document.querySelector<HTMLElement>('#move-left');
const enemyHpEl = document.querySelector<HTMLElement>('#enemy-hp');
const climbEl = document.querySelector<HTMLElement>('#climb');
if (!canvas || !messageEl || !hpEl || !moveEl || !enemyHpEl || !climbEl) throw new Error('Missing prototype markup');
const maybeCtx = canvas.getContext('2d');
if (!maybeCtx) throw new Error('Canvas 2D unavailable');
const ctx = maybeCtx;

const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = VIEW_W * dpr;
canvas.height = VIEW_H * dpr;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

const LEVEL_PALETTES = [
  { top: '#8d7c63', left: '#5d5040', right: '#786950', edge: '#4a3f31' },
  { top: '#a8926e', left: '#6f6049', right: '#8b7758', edge: '#594b36' },
  { top: '#bfa87e', left: '#7c6a4f', right: '#9d8963', edge: '#5f5038' },
  { top: '#d4bd92', left: '#8d7a58', right: '#b09a6f', edge: '#6b5a3f' },
] as const;

// ---------- grid helpers ----------

function heightAt(cell: Cell): number {
  return HEIGHTS[cell.row]?.[cell.col] ?? 0;
}

function isBlocked(cell: Cell): boolean {
  return BLOCKED.has(key(cell));
}

function inBounds(cell: Cell): boolean {
  return cell.col >= 0 && cell.col < COLS && cell.row >= 0 && cell.row < ROWS;
}

function neighbors(cell: Cell): Cell[] {
  return [
    { col: cell.col + 1, row: cell.row },
    { col: cell.col - 1, row: cell.row },
    { col: cell.col, row: cell.row + 1 },
    { col: cell.col, row: cell.row - 1 },
  ].filter(inBounds);
}

function allCells(): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) cells.push({ col, row });
  return cells;
}

function cellPos(cell: Cell): { x: number; y: number; level: number } {
  const level = heightAt(cell);
  return {
    x: ORIGIN_X + (cell.col - cell.row) * (TILE_W / 2),
    y: ORIGIN_Y + (cell.col + cell.row) * (TILE_H / 2) - level * LEVEL_H,
    level,
  };
}

function unitAt(cell: Cell): Unit | null {
  for (const unit of units()) if (sameCell(unit.pos, cell)) return unit;
  return null;
}

function livingUnitAt(cell: Cell): Unit | null {
  const unit = unitAt(cell);
  return unit && unit.hp > 0 ? unit : null;
}

function cellAt(x: number, y: number): Cell | null {
  const ordered = allCells().sort((a, b) => (b.col + b.row) - (a.col + a.row) || b.col - a.col);
  for (const cell of ordered) {
    const pos = cellPos(cell);
    if (Math.abs(x - pos.x) / (TILE_W / 2) + Math.abs(y - pos.y) / (TILE_H / 2) <= 1) return cell;
  }
  return null;
}

function hasLineOfSight(from: Cell, to: Cell): boolean {
  let x = from.col;
  let y = from.row;
  const dx = Math.abs(to.col - x);
  const dy = Math.abs(to.row - y);
  const sx = x < to.col ? 1 : -1;
  const sy = y < to.row ? 1 : -1;
  let error = dx - dy;
  while (x !== to.col || y !== to.row) {
    const e2 = 2 * error;
    if (e2 > -dy) { error -= dy; x += sx; }
    if (e2 < dx) { error += dx; y += sy; }
    if (x === to.col && y === to.row) break;
    if (isBlocked({ col: x, row: y })) return false;
  }
  return true;
}

function areaCells(center: Cell, shape: AreaShape): Cell[] {
  if (shape === 'single') return [center];
  return [center, ...neighbors(center)].filter(inBounds);
}

// ---------- movement ----------

function bfs(from: Cell, budget: number, maxStep: number): { dist: Map<string, number>; parent: Map<string, Cell> } {
  const dist = new Map<string, number>([[key(from), 0]]);
  const parent = new Map<string, Cell>();
  const queue: Cell[] = [from];
  while (queue.length) {
    const current = queue.shift()!;
    const currentDistance = dist.get(key(current))!;
    if (currentDistance >= budget) continue;
    for (const next of neighbors(current)) {
      if (isBlocked(next)) continue;
      if (Math.abs(heightAt(next) - heightAt(current)) > maxStep) continue;
      const nextKey = key(next);
      if (dist.has(nextKey)) continue;
      dist.set(nextKey, currentDistance + 1);
      parent.set(nextKey, current);
      queue.push(next);
    }
  }
  return { dist, parent };
}

function findPath(target: Cell): Cell[] | null {
  const { dist, parent } = bfs(player.pos, player.moveLeft, player.maxStep);
  if (!dist.has(key(target))) return null;
  const path: Cell[] = [target];
  let cursor = key(target);
  while (cursor !== key(player.pos)) {
    const previous = parent.get(cursor);
    if (!previous) return null;
    path.unshift(previous);
    cursor = key(previous);
  }
  return path;
}

// ---------- ability targeting ----------

function abilityTargets(ability: Ability): Set<string> {
  const result = new Set<string>();
  if (ability.target === 'self') {
    result.add(key(player.pos));
    return result;
  }
  for (const cell of allCells()) {
    if (isBlocked(cell)) continue;
    const steps = distance(player.pos, cell);
    if (steps === 0 || steps > ability.range) continue;
    if (Math.abs(heightAt(cell) - heightAt(player.pos)) > ability.maxElevation) continue;
    if (!hasLineOfSight(player.pos, cell)) continue;
    result.add(key(cell));
  }
  return result;
}

// ---------- rendering ----------

function polygon(points: readonly (readonly [number, number])[], fill: string, stroke?: string): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => { if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function drawTile(cell: Cell): void {
  const { x, y, level } = cellPos(cell);
  const palette = LEVEL_PALETTES[Math.min(level, LEVEL_PALETTES.length - 1)]!;
  if (isBlocked(cell)) {
    const h = 52;
    polygon([[x - 15, y], [x + 15, y], [x + 15, y - h], [x - 15, y - h]], '#3b2f4a', '#171020');
    polygon([[x - 15, y - h], [x, y - h - 8], [x + 15, y - h], [x, y - h + 8]], '#4b3c5e', '#171020');
    return;
  }
  const side = 10 + level * LEVEL_H;
  polygon([[x, y + TILE_H / 2], [x + TILE_W / 2, y], [x + TILE_W / 2, y + side], [x, y + TILE_H / 2 + side]], palette.right, palette.edge);
  polygon([[x, y + TILE_H / 2], [x - TILE_W / 2, y], [x - TILE_W / 2, y + side], [x, y + TILE_H / 2 + side]], palette.left, palette.edge);
  polygon([[x, y - TILE_H / 2], [x + TILE_W / 2, y], [x, y + TILE_H / 2], [x - TILE_W / 2, y]], palette.top, palette.edge);
}

function drawOverlay(cell: Cell, fill: string, stroke: string): void {
  const { x, y } = cellPos(cell);
  polygon([[x, y - TILE_H / 2 + 2], [x + TILE_W / 2 - 2, y], [x, y + TILE_H / 2 - 2], [x - TILE_W / 2 + 2, y]], fill, stroke);
}

function drawOutline(cell: Cell, color = '#ffe08a'): void {
  const { x, y } = cellPos(cell);
  ctx.beginPath();
  ctx.moveTo(x, y - TILE_H / 2 + 2);
  ctx.lineTo(x + TILE_W / 2 - 2, y);
  ctx.lineTo(x, y + TILE_H / 2 - 2);
  ctx.lineTo(x - TILE_W / 2 + 2, y);
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawUnitAt(x: number, y: number, unit: Unit): void {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 29, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  if (unit.hostile) {
    ctx.strokeStyle = 'rgba(255,96,96,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 7, 29, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const image = sprites.get(unit.state) ?? sprites.get('idle');
  if (!image) return;
  ctx.save();
  if (unit.hostile) ctx.filter = 'sepia(1) saturate(2.6) hue-rotate(-28deg) brightness(0.92)';
  ctx.drawImage(image, x - SPRITE_W / 2, y - SPRITE_BASELINE + 8, SPRITE_W, SPRITE_H);
  ctx.restore();
}

function drawUnit(unit: Unit): void {
  const { x, y } = cellPos(unit.pos);
  drawUnitAt(x, y, unit);
}

function movingPlayerPos(): { x: number; y: number } {
  if (!moveAnim) return cellPos(player.pos);
  const from = moveAnim.path[moveAnim.index] ?? player.pos;
  const to = moveAnim.path[moveAnim.index + 1] ?? from;
  const t = Math.min(1, (nowMs - moveAnim.start) / SEGMENT_MS);
  const a = cellPos(from);
  const b = cellPos(to);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * 10 };
}

function drawEffects(): void {
  for (const effect of effects) {
    const age = (nowMs - effect.start) / effect.duration;
    if (age < 0 || age > 1) continue;
    if (effect.kind === 'projectile') {
      const x = effect.from.x + (effect.to.x - effect.from.x) * age;
      const y = effect.from.y + (effect.to.y - effect.from.y) * age - Math.sin(Math.PI * age) * 24;
      ctx.save();
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = effect.color;
      ctx.beginPath();
      ctx.arc(x, y, 9 - age * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (effect.kind === 'beam') {
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = effect.color;
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 7 - age * 4;
      ctx.beginPath();
      ctx.moveTo(effect.from.x, effect.from.y - 34);
      ctx.lineTo(effect.to.x, effect.to.y - 34);
      ctx.stroke();
      ctx.restore();
    } else if (effect.kind === 'burst') {
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = effect.color;
      ctx.fillStyle = effect.color;
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(effect.at.x, effect.at.y - 20, 10 + age * 34, 0, Math.PI * 2);
      ctx.globalAlpha = (1 - age) * 0.3;
      ctx.fill();
      ctx.globalAlpha = 1 - age;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = (1 - age) * 0.5;
      ctx.fillStyle = effect.color;
      ctx.beginPath();
      ctx.ellipse(effect.at.x, effect.at.y - 16, 26 + age * 10, 12 + age * 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawParticles(): void {
  for (const particle of particles) {
    if (nowMs - particle.start < particle.delay) continue;
    const life = nowMs - particle.start - particle.delay;
    if (life > particle.maxLife) continue;
    ctx.globalAlpha = 1 - life / particle.maxLife;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawRolls(): void {
  for (const item of rolls) {
    const elapsed = nowMs - item.start;
    if (elapsed < 0 || elapsed > 1800) continue;
    ctx.globalAlpha = elapsed > 1400 ? Math.max(0, 1 - (elapsed - 1400) / 400) : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (item.dice) {
      const rolling = elapsed < 450;
      const settle = Math.min(1, Math.max(0, (elapsed - 450) / 180));
      const shown = rolling ? 1 + Math.floor(Math.random() * 20) : item.roll;
      const cx = item.x;
      const cy = item.y;
      const radius = (28 + (rolling ? Math.sin(elapsed / 45) * 1.6 : (1 - settle) * 7)) * (1 + (rolling ? 0 : settle * 0.04));
      const rotation = rolling ? Math.sin(elapsed / 35) * 0.22 : Math.sin(settle * Math.PI) * 0.18;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      ctx.shadowColor = item.color;
      ctx.shadowBlur = rolling ? 12 : 26;
      const points: [number, number][] = [];
      for (let index = 0; index < 6; index++) {
        const angle = -Math.PI / 2 + (Math.PI / 3) * index;
        points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
      }
      ctx.beginPath();
      points.forEach(([px, py], index) => { if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.closePath();
      const fill = ctx.createLinearGradient(0, -radius, 0, radius);
      fill.addColorStop(0, '#3a2458');
      fill.addColorStop(1, '#170e24');
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = item.color;
      ctx.stroke();
      ctx.shadowBlur = 0;
      for (let index = 0; index < 6; index++) {
        const a = points[index]!;
        const b = points[(index + 1) % 6]!;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.closePath();
        ctx.fillStyle = index % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.2)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(points[0]![0], points[0]![1]);
      ctx.lineTo(points[2]![0], points[2]![1]);
      ctx.lineTo(points[4]![0], points[4]![1]);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = `bold ${Math.round(radius * 0.95)}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8,4,14,0.95)';
      ctx.strokeText(String(shown), 0, 1);
      ctx.fillStyle = '#fff7e6';
      ctx.fillText(String(shown), 0, 1);
      ctx.restore();

      if (!rolling) {
        const ring = (elapsed - 450) / 260;
        if (ring < 1) {
          ctx.save();
          ctx.globalAlpha = (1 - ring) * 0.55 * ctx.globalAlpha;
          ctx.strokeStyle = item.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, radius + ring * 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#e3d4c2';
      ctx.fillText(rolling ? `d20 + ${item.bonus}` : `d20 ${item.roll} + ${item.bonus} = ${item.total}`, cx, cy - radius - 12);
      if (!rolling) {
        const label = item.result;
        const width = Math.max(44, ctx.measureText(label).width + 18);
        ctx.fillStyle = 'rgba(12,7,20,0.92)';
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx - width / 2, cy + radius + 2, width, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = item.color;
        ctx.font = 'bold 13px ui-monospace, monospace';
        ctx.fillText(label, cx, cy + radius + 13);
      }
    } else {
      ctx.fillStyle = 'rgba(12,7,20,0.92)';
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(item.x - 50, item.y - 14, 100, 42, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f5ead9';
      ctx.fillText(item.text, item.x, item.y + 5);
      ctx.fillStyle = item.color;
      ctx.fillText(item.result, item.x, item.y + 22);
    }
    ctx.globalAlpha = 1;
  }
}

function draw(): void {
  const background = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  background.addColorStop(0, '#2a1a3d');
  background.addColorStop(1, '#0d0817');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const preview = mode === 'target' && activeAbility && hovered && targets.has(key(hovered))
    ? new Set(areaCells(hovered, activeAbility.area).map(key))
    : new Set<string>();

  const cells = allCells().sort((a, b) => (a.col + a.row) - (b.col + b.row) || a.col - b.col);
  for (const cell of cells) {
    drawTile(cell);
    const cellKey = key(cell);
    if (mode === 'move' && reachable.has(cellKey) && !livingUnitAt(cell)) drawOverlay(cell, 'rgba(124,106,255,0.4)', 'rgba(190,176,255,0.9)');
    if (mode === 'target' && targets.has(cellKey)) {
      const self = activeAbility?.target === 'self';
      drawOverlay(cell, self ? 'rgba(110,231,160,0.35)' : 'rgba(255,84,84,0.3)', self ? 'rgba(150,255,190,0.85)' : 'rgba(255,168,168,0.75)');
    }
    if (preview.has(cellKey)) drawOverlay(cell, 'rgba(255,196,90,0.45)', 'rgba(255,226,150,0.95)');
    if (hovered && key(hovered) === cellKey) {
      const valid = (mode === 'move' && reachable.has(cellKey)) || (mode === 'target' && targets.has(cellKey));
      if (valid) drawOutline(cell);
    }
    const unit = unitAt(cell);
    if (unit && !(unit === player && moveAnim)) drawUnit(unit);
  }
  if (moveAnim) drawUnitAt(movingPlayerPos().x, movingPlayerPos().y, player);
  if (mode === 'target' && activeAbility && targets.size > 0) {
    const marker = activeAbility.target === 'self' ? '#7dffb0' : '#ff6060';
    for (const cell of allCells()) {
      if (!targets.has(key(cell))) continue;
      const target = livingUnitAt(cell);
      if (!target) continue;
      const pos = cellPos(cell);
      ctx.save();
      ctx.strokeStyle = marker;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 7, 32, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = marker;
      ctx.beginPath();
      const topY = pos.y - 92;
      ctx.moveTo(pos.x - 9, topY);
      ctx.lineTo(pos.x + 9, topY);
      ctx.lineTo(pos.x, topY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  drawEffects();
  drawParticles();
  drawRolls();
}

// ---------- state and interaction ----------

function setMessage(text: string): void {
  messageEl!.textContent = text;
}

function updateHud(): void {
  hpEl!.textContent = `${player.hp} / ${player.maxHp}`;
  moveEl!.textContent = `${player.moveLeft}`;
  climbEl!.textContent = `${player.maxStep}`;
  enemyHpEl!.textContent = enemies.map((entry, index) => `${index + 1}: ${entry.hp}`).join('  ');
  document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach((button) => {
    const action = button.dataset['action'];
    const damaging = action !== 'move' && action !== 'wait' && action !== 'heal';
    button.disabled = busy || player.hp <= 0 || (damaging && livingEnemies().length === 0);
    const active = (action === 'move' && mode === 'move') || (activeAbility !== null && action === activeAbility.id);
    button.dataset['active'] = String(active);
  });
}

function refreshSelection(): void {
  player.state = player.hp <= 0 ? 'dead' : (mode === 'move' || mode === 'target' ? 'selected' : 'idle');
}

function setMode(next: Mode): void {
  if (busy || player.hp <= 0) return;
  mode = next;
  activeAbility = null;
  reachable = next === 'move' ? bfs(player.pos, player.moveLeft, player.maxStep).dist : new Map();
  targets = new Set();
  refreshSelection();
  setMessage(next === 'move' ? 'Click a highlighted tile to move.' : 'Choose an ability.');
  updateHud();
}

function setAbility(ability: Ability): void {
  if (busy || player.hp <= 0) return;
  if (ability.target === 'enemy' && livingEnemies().length === 0) return;
  mode = 'target';
  activeAbility = ability;
  reachable = new Map();
  targets = abilityTargets(ability);
  refreshSelection();
  setMessage(ability.target === 'self' ? `${ability.name}: click the caster.` : `${ability.name}: click a highlighted tile.`);
  updateHud();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => { window.setTimeout(resolve, ms); });
}

function spawnParticles(at: { x: number; y: number }, color: string, delay: number, rising: boolean): void {
  for (let index = 0; index < 16; index++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = rising ? 0.25 : 1.4;
    particles.push({
      x: at.x + (Math.random() - 0.5) * 22,
      y: at.y - 18 + (Math.random() - 0.5) * 14,
      vx: rising ? (Math.random() - 0.5) * 0.5 : Math.cos(angle) * speed,
      vy: rising ? -0.8 - Math.random() * 0.7 : Math.sin(angle) * speed,
      start: performance.now(),
      delay,
      maxLife: 480 + Math.random() * 380,
      size: 1.8 + Math.random() * 2.6,
      color,
    });
  }
}

function startMove(path: readonly Cell[]): Promise<void> {
  return new Promise((resolve) => {
    moveAnim = { path, index: 0, start: performance.now(), resolve };
  });
}

function endTurn(): void {
  player.moveLeft = 5;
  mode = 'idle';
  activeAbility = null;
  targets = new Set();
  busy = false;
  refreshSelection();
  updateHud();
  if (player.hp <= 0) setMessage('You were defeated.');
  else if (livingEnemies().length === 0) setMessage('All enemies defeated. Prototype complete.');
  else setMessage('Choose Move, an ability, or Wait.');
}

async function doMove(target: Cell): Promise<void> {
  const path = findPath(target);
  if (!path || path.length < 2) { setMessage('That tile is out of reach.'); return; }
  busy = true;
  mode = 'busy';
  const cost = path.length - 1;
  player.state = 'selected';
  reachable = new Map();
  updateHud();
  await startMove(path);
  player.moveLeft = Math.max(0, player.moveLeft - cost);
  mode = 'idle';
  busy = false;
  refreshSelection();
  updateHud();
  setMessage('Choose Move, an ability, or Wait.');
}

async function castAbility(ability: Ability, center: Cell): Promise<void> {
  const area = areaCells(center, ability.area).filter((cell) => !isBlocked(cell));
  const affected = livingEnemies().filter((unit) => area.some((cell) => sameCell(cell, unit.pos)));
  if (ability.target === 'enemy' && affected.length === 0) {
    setMessage('No enemy in the area.');
    return;
  }
  busy = true;
  mode = 'busy';
  reachable = new Map();
  targets = new Set();
  player.state = 'prepare';
  updateHud();
  await sleep(180);

  const from = cellPos(player.pos);
  const to = cellPos(center);
  const start = performance.now();
  const melee = ability.kind === 'melee';
  if (melee) {
    player.state = 'attack';
  } else if (ability.kind === 'projectile') {
    effects.push({ kind: 'projectile', from, to, start, duration: 320, color: ability.color });
    effects.push({ kind: 'burst', at: to, start: start + 320, duration: 420, color: ability.color });
    spawnParticles(to, ability.color, 320, false);
  } else if (ability.kind === 'beam') {
    effects.push({ kind: 'beam', from, to, start, duration: 300, color: ability.color });
    effects.push({ kind: 'burst', at: to, start: start + 120, duration: 360, color: ability.color });
    spawnParticles(to, ability.color, 120, false);
  } else {
    effects.push({ kind: 'heal', at: from, start, duration: 650, color: ability.color });
    spawnParticles(from, ability.color, 0, true);
  }

  await sleep(ability.kind === 'projectile' ? 340 : 220);

  if (ability.target === 'self') {
    const healed = Math.min(player.maxHp - player.hp, ability.damage);
    player.hp += healed;
    rolls.push({ x: from.x, y: from.y - 86, text: `heal ${healed}`, result: 'RESTORED', color: ability.color, start: performance.now(), dice: false, roll: 0, bonus: 0, total: 0 });
  } else {
    const anchors = affected.map((target) => cellPos(target.pos));
    const averageX = anchors.length ? anchors.reduce((sum, point) => sum + point.x, 0) / anchors.length : to.x;
    const highestY = anchors.length ? Math.min(...anchors.map((point) => point.y)) : to.y;
    const spacing = 120;
    affected.forEach((target, index) => {
      const roll = 1 + Math.floor(Math.random() * 20);
      const total = roll + PLAYER_ATTACK_BONUS;
      const critical = roll === 20;
      const hit = critical || total >= ENEMY_DEFENSE;
      const damage = hit ? ability.damage * (critical ? 2 : 1) : 0;
      if (hit) target.hp = Math.max(0, target.hp - damage);
      rolls.push({
        x: averageX + (index - (affected.length - 1) / 2) * spacing,
        y: highestY - 120,
        text: '',
        result: hit ? (critical ? 'CRITICAL' : `HIT  -${damage}`) : 'MISS',
        color: hit ? ability.color : '#a99bbd',
        start: performance.now(),
        dice: true,
        roll,
        bonus: PLAYER_ATTACK_BONUS,
        total,
      });
      if (hit) target.state = target.hp === 0 ? 'dead' : 'hurt';
    });
  }
  updateHud();
  await sleep(480);
  if (melee && affected[0] && affected[0].hp > 0) {
    affected[0].state = 'idle';
    await counterAttack(affected[0]);
  }
  for (const unit of enemies) if (unit.hp > 0) unit.state = 'idle';
  player.state = player.hp <= 0 ? 'dead' : 'idle';
  endTurn();
}

async function counterAttack(attacker: Unit): Promise<void> {
  const adjacent = neighbors(player.pos).some((cell) => sameCell(cell, attacker.pos));
  const sameBand = Math.abs(heightAt(player.pos) - heightAt(attacker.pos)) <= 1;
  if (!adjacent || !sameBand) return;
  attacker.state = 'prepare';
  await sleep(180);
  attacker.state = 'attack';
  await sleep(240);
  const damage = 2;
  player.hp = Math.max(0, player.hp - damage);
  const pos = cellPos(player.pos);
  rolls.push({ x: pos.x, y: pos.y - 86, text: 'enemy strike', result: `-${damage}`, color: '#ff6b6b', start: performance.now(), dice: false, roll: 0, bonus: 0, total: 0 });
  player.state = 'hurt';
  updateHud();
  await sleep(400);
  if (player.hp > 0) player.state = 'idle';
}

canvas.addEventListener('pointerdown', (event) => {
  if (busy || player.hp <= 0) return;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const y = (event.clientY - rect.top) * (VIEW_H / rect.height);
  const cell = cellAt(x, y);
  if (!cell) return;
  if (mode === 'move') {
    if (!reachable.has(key(cell))) return;
    if (livingUnitAt(cell)) { setMessage('That tile is occupied.'); return; }
    void doMove(cell);
  } else if (mode === 'target' && activeAbility) {
    if (!targets.has(key(cell))) { setMessage('Out of range or blocked.'); return; }
    if (activeAbility.target === 'self') {
      if (sameCell(cell, player.pos)) void castAbility(activeAbility, cell);
      else setMessage('That ability targets the caster.');
      return;
    }
    if (activeAbility.area === 'single' && !livingUnitAt(cell)) { setMessage('No target there.'); return; }
    void castAbility(activeAbility, cell);
  }
});

canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const y = (event.clientY - rect.top) * (VIEW_H / rect.height);
  hovered = cellAt(x, y);
  canvas.style.cursor = hovered && (mode === 'move' || mode === 'target') ? 'pointer' : 'default';
});

canvas.addEventListener('pointerleave', () => { hovered = null; });

document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach((button) => {
  button.addEventListener('click', () => {
    const action = button.dataset['action'];
    if (action === 'move') { setMode('move'); return; }
    if (action === 'wait') { setMessage('Turn passed.'); endTurn(); return; }
    const ability = ABILITIES.find((entry) => entry.id === action);
    if (ability) setAbility(ability);
  });
});

// ---------- loop ----------

function update(now: number): void {
  const delta = lastMs ? Math.min(48, now - lastMs) : 16;
  lastMs = now;
  nowMs = now;
  if (moveAnim) {
    if (now - moveAnim.start >= SEGMENT_MS) {
      moveAnim.index++;
      moveAnim.start = now;
      if (moveAnim.index >= moveAnim.path.length - 1) {
        player.pos = moveAnim.path[moveAnim.path.length - 1]!;
        const resolve = moveAnim.resolve;
        moveAnim = null;
        resolve();
      }
    }
  }
  for (const particle of particles) {
    if (now - particle.start < particle.delay) continue;
    particle.x += particle.vx * (delta / 16);
    particle.y += particle.vy * (delta / 16);
  }
  for (let index = particles.length - 1; index >= 0; index--) {
    if (now - particles[index]!.start > particles[index]!.delay + particles[index]!.maxLife) particles.splice(index, 1);
  }
  for (let index = effects.length - 1; index >= 0; index--) {
    if (now - effects[index]!.start > effects[index]!.duration) effects.splice(index, 1);
  }
  for (let index = rolls.length - 1; index >= 0; index--) {
    if (now - rolls[index]!.start > 1600) rolls.splice(index, 1);
  }
}

function frame(now: number): void {
  update(now);
  draw();
  requestAnimationFrame(frame);
}

async function loadSprites(): Promise<void> {
  await Promise.all(SPRITE_STATES.map((state) => new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => { sprites.set(state, image); resolve(); };
    image.onerror = () => resolve();
    image.src = spriteArt(state);
  })));
}

void loadSprites().then(() => {
  updateHud();
  requestAnimationFrame(frame);
});
