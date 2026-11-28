/**
 * Playable tactical prototype: isometric board, four-direction movement and melee attacks.
 *
 * Standalone sandbox for evaluating the battle feel. It uses the traced sprite set and contains
 * no campaign, persistence or engine wiring. Values below are clearly provisional.
 */

import { SPRITE_STATES, spriteArt } from './sprites.js';
import type { SpriteState } from './sprites.js';

type Cell = { readonly col: number; readonly row: number };
type Mode = 'idle' | 'move' | 'attack' | 'busy';

const key = (cell: Cell): string => `${cell.col},${cell.row}`;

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
  pos: Cell;
  hp: number;
  maxHp: number;
  moveLeft: number;
  maxStep: number;
  state: SpriteState;
}

const player: Unit = { pos: { col: 1, row: 6 }, hp: 20, maxHp: 20, moveLeft: 5, maxStep: 1, state: 'idle' };
const enemy: Unit = { pos: { col: 4, row: 3 }, hp: 12, maxHp: 12, moveLeft: 0, maxStep: 1, state: 'idle' };

let mode: Mode = 'idle';
let busy = false;
let hovered: Cell | null = null;
let reachable = new Map<string, number>();
let attackable = new Set<string>();

interface MoveAnim { readonly path: readonly Cell[]; index: number; start: number; resolve: () => void }
let moveAnim: MoveAnim | null = null;
let nowMs = 0;

interface FloatText { x: number; y: number; text: string; start: number }
const floats: FloatText[] = [];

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
  if (key(enemy.pos) === key(cell)) return enemy;
  if (key(player.pos) === key(cell)) return player;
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

// ---------- movement and attacks ----------

function bfs(from: Cell, budget: number, maxStep: number): { dist: Map<string, number>; parent: Map<string, Cell> } {
  const dist = new Map<string, number>([[key(from), 0]]);
  const parent = new Map<string, Cell>();
  const queue: Cell[] = [from];
  while (queue.length) {
    const current = queue.shift()!;
    const distance = dist.get(key(current))!;
    if (distance >= budget) continue;
    for (const next of neighbors(current)) {
      if (isBlocked(next)) continue;
      if (Math.abs(heightAt(next) - heightAt(current)) > maxStep) continue;
      const nextKey = key(next);
      if (dist.has(nextKey)) continue;
      dist.set(nextKey, distance + 1);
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

function attackTargets(): Set<string> {
  const targets = new Set<string>();
  for (const next of neighbors(player.pos)) {
    if (isBlocked(next)) continue;
    if (Math.abs(heightAt(next) - heightAt(player.pos)) > 1) continue;
    targets.add(key(next));
  }
  return targets;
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

function drawOutline(cell: Cell): void {
  const { x, y } = cellPos(cell);
  ctx.beginPath();
  ctx.moveTo(x, y - TILE_H / 2 + 2);
  ctx.lineTo(x + TILE_W / 2 - 2, y);
  ctx.lineTo(x, y + TILE_H / 2 - 2);
  ctx.lineTo(x - TILE_W / 2 + 2, y);
  ctx.closePath();
  ctx.strokeStyle = '#ffe08a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawUnitAt(x: number, y: number, unit: Unit, hostile: boolean): void {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 29, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  if (hostile) {
    ctx.strokeStyle = 'rgba(255,96,96,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 7, 29, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const image = sprites.get(unit.state) ?? sprites.get('idle');
  if (!image) return;
  ctx.save();
  if (hostile) ctx.filter = 'sepia(1) saturate(2.6) hue-rotate(-28deg) brightness(0.92)';
  ctx.drawImage(image, x - SPRITE_W / 2, y - SPRITE_BASELINE + 8, SPRITE_W, SPRITE_H);
  ctx.restore();
}

function drawUnit(unit: Unit, hostile: boolean): void {
  const { x, y } = cellPos(unit.pos);
  drawUnitAt(x, y, unit, hostile);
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

function drawFloats(): void {
  for (const item of floats) {
    const age = (nowMs - item.start) / 900;
    if (age < 0 || age > 1) continue;
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = '#ffd76e';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.text, item.x, item.y - age * 34);
    ctx.globalAlpha = 1;
  }
}

function draw(): void {
  const background = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  background.addColorStop(0, '#2a1a3d');
  background.addColorStop(1, '#0d0817');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cells = allCells().sort((a, b) => (a.col + a.row) - (b.col + b.row) || a.col - b.col);
  for (const cell of cells) {
    drawTile(cell);
    const cellKey = key(cell);
    if (mode === 'move' && reachable.has(cellKey) && !livingUnitAt(cell)) drawOverlay(cell, 'rgba(124,106,255,0.4)', 'rgba(190,176,255,0.9)');
    if (mode === 'attack' && attackable.has(cellKey)) drawOverlay(cell, 'rgba(255,84,84,0.4)', 'rgba(255,168,168,0.9)');
    if (hovered && key(hovered) === cellKey) {
      const valid = (mode === 'move' && reachable.has(cellKey)) || (mode === 'attack' && attackable.has(cellKey));
      if (valid) drawOutline(cell);
    }
    const unit = unitAt(cell);
    if (unit && !(unit === player && moveAnim)) drawUnit(unit, unit === enemy);
  }
  if (moveAnim) drawUnitAt(movingPlayerPos().x, movingPlayerPos().y, player, false);
  drawFloats();
}

// ---------- state and interaction ----------

function setMessage(text: string): void {
  messageEl!.textContent = text;
}

function updateHud(): void {
  hpEl!.textContent = `${player.hp} / ${player.maxHp}`;
  moveEl!.textContent = `${player.moveLeft}`;
  climbEl!.textContent = `${player.maxStep}`;
  enemyHpEl!.textContent = `${enemy.hp} / ${enemy.maxHp}`;
  document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach((button) => {
    const action = button.dataset['action'];
    const dead = player.hp <= 0 || enemy.hp <= 0;
    button.disabled = busy || player.hp <= 0 || (action === 'attack' && enemy.hp <= 0) || (dead && action !== 'wait');
    button.dataset['active'] = String((action === 'move' && mode === 'move') || (action === 'attack' && mode === 'attack'));
  });
}

function refreshSelection(): void {
  player.state = player.hp <= 0 ? 'dead' : (mode === 'move' || mode === 'attack' ? 'selected' : 'idle');
}

function setMode(next: Mode): void {
  if (busy || player.hp <= 0) return;
  mode = next;
  reachable = next === 'move' ? bfs(player.pos, player.moveLeft, player.maxStep).dist : new Map();
  attackable = next === 'attack' ? attackTargets() : new Set();
  refreshSelection();
  setMessage(next === 'move' ? 'Click a highlighted tile to move.' : next === 'attack' ? 'Click the highlighted enemy tile to attack.' : 'Choose Move, Attack or Wait.');
  updateHud();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => { window.setTimeout(resolve, ms); });
}

function startMove(path: readonly Cell[]): Promise<void> {
  return new Promise((resolve) => {
    moveAnim = { path, index: 0, start: performance.now(), resolve };
  });
}

function endTurn(): void {
  player.moveLeft = 5;
  mode = 'idle';
  busy = false;
  refreshSelection();
  updateHud();
  if (player.hp <= 0) setMessage('You were defeated.');
  else if (enemy.hp <= 0) setMessage('Enemy defeated. Prototype complete.');
  else setMessage('Choose Move, Attack or Wait.');
}

async function doMove(target: Cell): Promise<void> {
  const path = findPath(target);
  if (!path || path.length < 2) { setMessage('That tile is out of reach.'); return; }
  busy = true;
  mode = 'busy';
  const cost = path.length - 1;
  player.state = 'selected';
  reachable = new Map();
  attackable = new Set();
  updateHud();
  await startMove(path);
  player.moveLeft = Math.max(0, player.moveLeft - cost);
  mode = 'idle';
  busy = false;
  refreshSelection();
  updateHud();
  setMessage('Choose Move, Attack or Wait.');
}

async function doAttack(): Promise<void> {
  busy = true;
  mode = 'busy';
  reachable = new Map();
  attackable = new Set();
  player.state = 'prepare';
  updateHud();
  await sleep(200);
  player.state = 'attack';
  await sleep(280);
  const damage = 3 + Math.floor(Math.random() * 4);
  enemy.hp = Math.max(0, enemy.hp - damage);
  const pos = cellPos(enemy.pos);
  floats.push({ x: pos.x, y: pos.y - 78, text: `-${damage}`, start: performance.now() });
  enemy.state = enemy.hp === 0 ? 'dead' : 'hurt';
  updateHud();
  await sleep(430);
  if (enemy.hp > 0) {
    enemy.state = 'idle';
    await counterAttack();
  }
  player.state = player.hp <= 0 ? 'dead' : 'idle';
  endTurn();
}

async function counterAttack(): Promise<void> {
  const adjacent = neighbors(player.pos).some((cell) => key(cell) === key(enemy.pos));
  const sameBand = Math.abs(heightAt(player.pos) - heightAt(enemy.pos)) <= 1;
  if (!adjacent || !sameBand) return;
  enemy.state = 'prepare';
  await sleep(180);
  enemy.state = 'attack';
  await sleep(240);
  const damage = 2;
  player.hp = Math.max(0, player.hp - damage);
  const pos = cellPos(player.pos);
  floats.push({ x: pos.x, y: pos.y - 78, text: `-${damage}`, start: performance.now() });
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
  } else if (mode === 'attack') {
    if (!attackable.has(key(cell))) return;
    if (enemy.hp > 0 && key(enemy.pos) === key(cell)) void doAttack();
    else setMessage('No enemy on that tile.');
  }
});

canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const y = (event.clientY - rect.top) * (VIEW_H / rect.height);
  const cell = cellAt(x, y);
  hovered = cell;
  canvas.style.cursor = cell && (mode === 'move' || mode === 'attack') ? 'pointer' : 'default';
});

canvas.addEventListener('pointerleave', () => { hovered = null; });

document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach((button) => {
  button.addEventListener('click', () => {
    const action = button.dataset['action'];
    if (action === 'move') setMode('move');
    else if (action === 'attack') setMode('attack');
    else if (action === 'wait') { setMessage('Turn passed.'); endTurn(); }
  });
});

// ---------- loop ----------

function update(now: number): void {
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
  for (let index = floats.length - 1; index >= 0; index--) {
    if (now - floats[index]!.start > 900) floats.splice(index, 1);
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
