import { createDemoSession, DEMO_AI_PROFILE } from '../src/tactical/demo.js';
import {
  beginTacticalTurn, endTacticalTurn, moveTacticalUnit, previewTacticalAbility,
  confirmTacticalAbility, tacticalTargetableCells,
} from '../src/combat/tacticalTurn.js';
import { takeEnemyTurn } from '../src/combat/planEnemyTurn.js';
import { useTacticalPotion, inspectTacticalLocation } from '../src/combat/interaction.js';
import { reachableMoves, type ReachableMove } from '../src/combat/movement.js';
import { combatOutcome } from '../src/combat/outcome.js';
import { tileAt, type Cell } from '../src/combat/board.js';
import type { ConditionResult } from '../src/combat/conditionCombat.js';
import type { TacticalSession } from '../src/combat/tacticalSession.js';
import type { ContentAbilityExecution } from '../src/combat/useContentAbility.js';
import { SPRITE_STATES, spriteArt, type SpriteState } from './sprites.js';

type Mode = 'idle' | 'move' | 'target' | 'enemy' | 'over' | 'busy';
interface DiceMark {
  readonly cell: Cell;
  readonly roll: string;
  readonly result: string;
  readonly color: string;
  readonly start: number;
}

const VIEW_W = 980;
const VIEW_H = 600;
const TILE_W = 92;
const TILE_H = 46;
const LEVEL_H = 26;
const ORIGIN_X = VIEW_W / 2;
const ORIGIN_Y = 132;
const SPRITE_SCALE = 0.7;
const SPRITE_W = 135 * SPRITE_SCALE;
const SPRITE_H = 95 * SPRITE_SCALE;
const DICE_LIFE = 2400;
const ENEMY_COLORS = ['#c0605a', '#8f6bb5'];

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: ${id}`);
  return node as T;
}
function must<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const canvas = element<HTMLCanvasElement>('board');
const context = canvas.getContext('2d');
if (!context) throw new Error('Canvas 2D is unavailable');
const ctx = context;
const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = VIEW_W * dpr;
canvas.height = VIEW_H * dpr;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
const messageEl = element<HTMLElement>('message');
const turnEl = element<HTMLElement>('turn');
const vitalsEl = element<HTMLUListElement>('vitals');
const actionsEl = element<HTMLElement>('actions');
const logEl = element<HTMLOListElement>('log');
const bannerEl = element<HTMLElement>('banner');
const bannerTextEl = element<HTMLElement>('banner-text');

const sprites = new Map<SpriteState, HTMLImageElement>();
for (const state of SPRITE_STATES) {
  const image = new Image();
  image.src = spriteArt(state);
  sprites.set(state, image);
}
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let session: TacticalSession = must(createDemoSession());
let mode: Mode = 'idle';
let selectedAbility: string | null = null;
let hover: Cell | null = null;
let moves: readonly ReachableMove[] = [];
let targets: readonly Cell[] = [];
let area: readonly Cell[] = [];
const marks: DiceMark[] = [];
const log: string[] = [];
let enemyTimer: number | null = null;
let advanceTimer: number | null = null;

const same = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;
const isAlly = (id: string): boolean =>
  session.snapshot.combat.encounter.combatants.find((actor) => actor.id === id)?.side === 'ally';
const actorName = (id: string): string => {
  const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
  if (!actor) return id;
  return session.snapshot.content.actors.find((entry) => entry.id === actor.actorId)?.name ?? id;
};
const cellOf = (id: string): Cell => session.snapshot.board.units.find((unit) => unit.id === id)?.cell ?? { x: 0, y: 0 };
const activeId = (): string | null => session.snapshot.combat.turn?.actorId ?? null;

function project(cell: Cell): { x: number; y: number } {
  const elevation = tileAt(session.snapshot.board, cell)?.elevation ?? 0;
  return {
    x: ORIGIN_X + (cell.x - cell.y) * (TILE_W / 2),
    y: ORIGIN_Y + (cell.x + cell.y) * (TILE_H / 2) - elevation * LEVEL_H,
  };
}
function diamond(cell: Cell): { x: number; y: number }[] {
  const center = project(cell);
  return [
    { x: center.x, y: center.y - TILE_H / 2 },
    { x: center.x + TILE_W / 2, y: center.y },
    { x: center.x, y: center.y + TILE_H / 2 },
    { x: center.x - TILE_W / 2, y: center.y },
  ];
}
function pointInDiamond(point: { x: number; y: number }, cell: Cell): boolean {
  const center = project(cell);
  return Math.abs(point.x - center.x) / (TILE_W / 2) + Math.abs(point.y - center.y) / (TILE_H / 2) <= 1;
}
function sortedCells(): Cell[] {
  return [...session.snapshot.board.tiles]
    .sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y) || a.elevation - b.elevation)
    .map((tile) => tile.cell);
}
function cellFromEvent(event: PointerEvent | MouseEvent): Cell | null {
  const bounds = canvas.getBoundingClientRect();
  const point = { x: (event.clientX - bounds.left) * (VIEW_W / bounds.width),
    y: (event.clientY - bounds.top) * (VIEW_H / bounds.height) };
  const cells = sortedCells();
  for (let index = cells.length - 1; index >= 0; index--) {
    const cell = cells[index]!;
    if (pointInDiamond(point, cell)) return cell;
  }
  return null;
}

function addExecutions(actorId: string, executions: readonly ContentAbilityExecution[]): void {
  const now = performance.now();
  for (const execution of executions) {
    if (execution.kind === 'attack') {
      const attack = execution.attack;
      marks.push({ cell: cellOf(execution.targetId), roll: `d20 ${attack.naturalRoll} = ${attack.total}`,
        result: attack.critical ? `CRIT -${attack.damage}` : attack.hit ? `HIT -${attack.damage}` : 'MISS',
        color: attack.hit ? '#ffb066' : '#9d8ab3', start: now });
      log.push(`${actorName(actorId)} → ${actorName(execution.targetId)}: ${attack.hit ? `${attack.damage} damage` : 'miss'}`);
    } else if (execution.kind === 'heal') {
      marks.push({ cell: cellOf(execution.targetId), roll: `+${execution.healed}`, result: 'CURED',
        color: '#7fe0a8', start: now });
      log.push(`${actorName(execution.targetId)} recovers ${execution.healed} HP`);
    } else {
      const last = execution.attacks[execution.attacks.length - 1];
      if (last) marks.push({ cell: cellOf(execution.targetId), roll: `d20 ${last.total}`,
        result: last.hit ? `HIT -${last.damage}` : 'MISS', color: last.hit ? '#ffb066' : '#9d8ab3', start: now });
    }
  }
  if (marks.length > 4) marks.splice(0, marks.length - 4);
  if (log.length > 8) log.splice(0, log.length - 8);
}

function setMessage(text: string): void {
  messageEl.textContent = text;
}

function finishBattle(): void {
  const outcome = combatOutcome(session.snapshot.combat.encounter);
  if (!outcome.ok) { setMessage(outcome.error.message); return; }
  if (outcome.value.outcome === 'ongoing') return;
  mode = 'over';
  bannerEl.hidden = false;
  bannerTextEl.textContent = outcome.value.outcome === 'victory' ? 'Victory' : 'Defeat';
  setMessage(outcome.value.outcome === 'victory' ? 'The enemies are down.' : 'The party has fallen.');
  renderActions();
}

function advance(): void {
  if (mode === 'over') return;
  for (let guard = 0; guard < 8; guard++) {
    const outcome = combatOutcome(session.snapshot.combat.encounter);
    if (!outcome.ok) { setMessage(outcome.error.message); return; }
    if (outcome.value.outcome !== 'ongoing') { finishBattle(); return; }
    if (session.snapshot.combat.turn) {
      const id = activeId()!;
      if (!isAlly(id)) {
        mode = 'enemy';
        setMessage(`${actorName(id)} is thinking...`);
        renderAll();
        scheduleEnemy();
        return;
      }
      mode = 'idle';
      selectedAbility = null;
      moves = [];
      targets = [];
      area = [];
      setMessage(`Turn: ${actorName(id)}. Choose Move or an ability.`);
      renderAll();
      return;
    }
    const started = beginTacticalTurn(session);
    if (!started.ok) { setMessage(started.error.message); return; }
    session = started.value;
  }
}

function scheduleEnemy(): void {
  if (enemyTimer !== null) clearTimeout(enemyTimer);
  enemyTimer = window.setTimeout(() => {
    enemyTimer = null;
    if (mode !== 'enemy') return;
    const actorId = activeId();
    mode = 'busy';
    const result = takeEnemyTurn(session, DEMO_AI_PROFILE, session.snapshot.combat.random);
    if (!result.ok) {
      setMessage(result.error.message);
      const ended = endTacticalTurn(session);
      if (ended.ok) session = ended.value;
      mode = 'idle';
      renderAll();
      advance();
      return;
    }
    session = result.value.state;
    addExecutions(actorId ?? '', result.value.executions);
    const moved = result.value.plan.moveTo ? ` moved to (${result.value.plan.moveTo.x},${result.value.plan.moveTo.y})` : ' held position';
    const acted = result.value.plan.abilityId ? ` and used ${result.value.plan.abilityId}` : '';
    log.push(`${actorName(actorId ?? '')}${moved}${acted}`);
    if (log.length > 8) log.splice(0, log.length - 8);
    renderAll();
    if (advanceTimer !== null) clearTimeout(advanceTimer);
    advanceTimer = window.setTimeout(() => { advanceTimer = null; if (mode === 'busy') advance(); }, reducedMotion ? 120 : 820);
  }, reducedMotion ? 80 : 520);
}

function chooseMove(): void {
  const id = activeId();
  if (!id || mode === 'over' || mode === 'enemy') return;
  if (!session.snapshot.movement) return;
  const remaining = session.snapshot.movement.remaining;
  if (remaining === 0) { setMessage('No movement left this turn.'); return; }
  moves = reachableMoves({ board: session.snapshot.board, unitId: id, remaining });
  mode = 'move';
  selectedAbility = null;
  targets = [];
  area = [];
  setMessage('Click a highlighted cell to move. Movement can continue after acting.');
  renderActions();
}

function chooseAbility(abilityId: string): void {
  const id = activeId();
  if (!id || mode === 'over' || mode === 'enemy') return;
  const result = tacticalTargetableCells(session, abilityId);
  if (!result.ok) { setMessage(result.error.message); return; }
  selectedAbility = abilityId;
  targets = result.value;
  moves = [];
  area = [];
  mode = 'target';
  setMessage('Click a highlighted cell to aim. Hovering previews the affected area.');
  renderActions();
}

function usePotion(): void {
  const id = activeId();
  if (!id || !isAlly(id)) return;
  const result = useTacticalPotion(session, 'potion', id);
  if (!result.ok) { setMessage(result.error.message); return; }
  session = result.value.state;
  marks.push({ cell: cellOf(id), roll: `+${result.value.healed}`, result: 'CURED', color: '#7fe0a8', start: performance.now() });
  log.push(`${actorName(id)} drinks a potion and recovers ${result.value.healed}`);
  if (log.length > 8) log.splice(0, log.length - 8);
  if (session.snapshot.combat.turn) { mode = 'idle'; setMessage('Potion used. Movement is still available.'); }
  renderAll();
  if (!session.snapshot.combat.turn) advance();
}

function inspect(): void {
  const id = activeId();
  if (!id || !isAlly(id)) return;
  const result = inspectTacticalLocation(session, 'chest');
  if (!result.ok) { setMessage(result.error.message); return; }
  session = result.value.state;
  marks.push({ cell: session.searches[0]?.cell ?? cellOf(id), roll: `d20 ${result.value.total}`,
    result: result.value.success ? '+1 POTION' : 'NOTHING', color: result.value.success ? '#f0c07a' : '#9d8ab3',
    start: performance.now() });
  log.push(result.value.success ? 'Chest: potion found.' : 'Chest: nothing this time.');
  if (log.length > 8) log.splice(0, log.length - 8);
  if (session.snapshot.combat.turn) { mode = 'idle'; setMessage('Search spends the action; movement remains.'); }
  renderAll();
  if (!session.snapshot.combat.turn) advance();
}

function endTurn(): void {
  if (mode === 'over' || mode === 'enemy') return;
  const ended = endTacticalTurn(session);
  if (!ended.ok) { setMessage(ended.error.message); return; }
  session = ended.value;
  mode = 'idle';
  selectedAbility = null;
  moves = [];
  targets = [];
  area = [];
  renderAll();
  advance();
}

function clickCell(cell: Cell): void {
  if (mode === 'over' || mode === 'enemy' || mode === 'busy') return;
  if (mode === 'move') {
    const move = moves.find((entry) => same(entry.cell, cell));
    if (!move) { setMessage('That cell is not reachable with the remaining movement.'); return; }
    const moved = moveTacticalUnit(session, cell);
    if (!moved.ok) { setMessage(moved.error.message); return; }
    session = moved.value;
    if (!session.snapshot.combat.turn) { renderAll(); advance(); return; }
    const remaining = session.snapshot.movement?.remaining ?? 0;
    moves = reachableMoves({ board: session.snapshot.board, unitId: activeId()!, remaining });
    setMessage(remaining > 0 ? `Moved. ${remaining} movement left.` : 'Movement spent. The action remains.');
    renderAll();
    return;
  }
  if (mode === 'target' && selectedAbility) {
    if (!targets.some((entry) => same(entry, cell))) { setMessage('That cell is out of range.'); return; }
    const result = confirmTacticalAbility(session, selectedAbility, cell);
    if (!result.ok) { setMessage(result.error.message); return; }
    session = result.value.state;
    addExecutions(activeId() ?? '', result.value.executions);
    if (!session.snapshot.combat.turn) { renderAll(); advance(); return; }
    mode = 'idle';
    selectedAbility = null;
    targets = [];
    area = [];
    setMessage('Action used. You may still move.');
    renderAll();
  }
}

function renderHover(): void {
  if (mode !== 'target' || !selectedAbility || !hover) { area = []; return; }
  const preview = previewTacticalAbility(session, selectedAbility, hover);
  area = preview.ok ? preview.value.cells : [];
}

function renderActions(): void {
  actionsEl.replaceChildren();
  const id = activeId();
  const allyTurn = !!id && isAlly(id) && mode !== 'over' && mode !== 'enemy' && mode !== 'busy';
  const actionUsed = session.snapshot.combat.turn?.acted ?? false;
  const button = (label: string, onClick: () => void, options: { disabled: boolean; active?: boolean; title?: string | undefined }) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.disabled = options.disabled;
    if (options.active) node.dataset.active = 'true';
    if (options.title) node.title = options.title;
    node.addEventListener('click', onClick);
    actionsEl.append(node);
  };
  button('Move', chooseMove, { disabled: !allyTurn || (session.snapshot.movement?.remaining ?? 0) === 0,
    active: mode === 'move' });
  const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
  for (const abilityId of actor?.abilityIds ?? []) {
    const ability = session.snapshot.content.abilities.find((entry) => entry.id === abilityId);
    if (!ability?.tactical) continue;
    const uses = session.snapshot.uses.find((entry) => entry.actorId === id && entry.abilityId === abilityId);
    const remaining = uses?.remaining;
    const exhausted = remaining === 0;
    button(`${ability.name}${remaining === undefined || remaining === null ? '' : ` (${remaining})`}`,
      () => chooseAbility(abilityId),
      { disabled: !allyTurn || actionUsed || exhausted, active: selectedAbility === abilityId,
        title: exhausted ? 'No uses left until a rest' : undefined });
  }
  const potions = session.inventory.find((entry) => entry.potionId === 'potion')?.quantity ?? 0;
  button(`Potion (${potions})`, usePotion, { disabled: !allyTurn || actionUsed || potions === 0,
    title: 'Heals the acting character and spends the action' });
  const chest = session.searches[0];
  const chestSpent = !chest || chest.found || (chest.attempted && !chest.retryOnFailure);
  button(chest?.found ? 'Chest (empty)' : 'Search chest', inspect,
    { disabled: !allyTurn || actionUsed || chestSpent, title: 'd20 + wisdom vs difficulty' });
  button('End turn', endTurn, { disabled: !allyTurn,
    title: actionUsed ? 'Ends the turn' : 'Ends the turn and forfeits the remaining action' });
}

function renderVitals(): void {
  vitalsEl.replaceChildren();
  for (const actor of session.snapshot.combat.encounter.combatants) {
    const item = document.createElement('li');
    const name = actorName(actor.id);
    const hp = `${actor.hp}/${actor.maxHp}`;
    const status = actor.status === 'alive' ? '' : actor.status === 'downed' ? ' · downed' : ' · dead';
    item.textContent = `${name}: ${hp}${status}`;
    if (actor.id === activeId()) item.dataset.active = 'true';
    vitalsEl.append(item);
  }
  const id = activeId();
  const movement = session.snapshot.movement;
  turnEl.textContent = id
    ? `${actorName(id)} · move ${movement?.remaining ?? 0}/${movement?.allowance ?? 0} · ${session.snapshot.combat.turn?.acted ? 'acted' : 'action ready'}`
    : mode === 'over' ? 'Battle finished' : 'Advancing turn';
  logEl.replaceChildren();
  for (const entry of log) {
    const item = document.createElement('li');
    item.textContent = entry;
    logEl.append(item);
  }
}

function renderAll(): void {
  renderVitals();
  renderActions();
}

function drawDiamond(cell: Cell, fill: string, stroke: string | null): void {
  const points = diamond(cell);
  ctx.beginPath();
  points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function drawTile(cell: Cell): void {
  const tile = tileAt(session.snapshot.board, cell);
  if (!tile) return;
  const palette = ['#2b1d3e', '#3a2853', '#493465', '#5a4176'][Math.min(tile.elevation, 3)]!;
  if (tile.elevation > 0) {
    const drop = tile.elevation * LEVEL_H;
    const points = diamond(cell);
    const top = points[0]!;
    const right = points[1]!;
    const bottom = points[2]!;
    const left = points[3]!;
    ctx.fillStyle = '#1d1329';
    ctx.beginPath();
    ctx.moveTo(left.x, left.y); ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + drop); ctx.lineTo(left.x, left.y + drop);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#170f22';
    ctx.beginPath();
    ctx.moveTo(bottom.x, bottom.y); ctx.lineTo(right.x, right.y);
    ctx.lineTo(right.x, right.y + drop); ctx.lineTo(bottom.x, bottom.y + drop);
    ctx.closePath(); ctx.fill();
    void top;
  }
  drawDiamond(cell, tile.blocked ? '#241a30' : palette, tile.blocked ? '#6b4f86' : '#1a1027');
  if (tile.blocked) {
    const center = project(cell);
    ctx.strokeStyle = '#8a6ba8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(center.x - 10, center.y - 6); ctx.lineTo(center.x + 10, center.y + 6);
    ctx.moveTo(center.x + 10, center.y - 6); ctx.lineTo(center.x - 10, center.y + 6);
    ctx.stroke();
  }
}

function drawHighlights(): void {
  for (const move of moves) drawDiamond(move.cell, 'rgba(96,170,255,0.22)', 'rgba(140,200,255,0.7)');
  for (const target of targets) drawDiamond(target, 'rgba(255,96,96,0.16)', 'rgba(255,140,140,0.6)');
  for (const cell of area) drawDiamond(cell, 'rgba(255,176,80,0.34)', 'rgba(255,200,120,0.9)');
  if (hover && mode !== 'over') drawDiamond(hover, 'rgba(255,255,255,0.06)', 'rgba(255,240,200,0.55)');
}

function drawEnemy(cell: Cell, index: number, state: 'idle' | 'hurt' | 'dead'): void {
  const center = project(cell);
  const body = ENEMY_COLORS[index % ENEMY_COLORS.length]!;
  ctx.save();
  ctx.globalAlpha = state === 'dead' ? 0.4 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(center.x, center.y + 3, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(center.x, center.y - 18, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1127'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(center.x - 5, center.y - 21, 2.4, 0, Math.PI * 2); ctx.arc(center.x + 5, center.y - 21, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawUnits(): void {
  const units = [...session.snapshot.board.units]
    .sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y));
  for (const unit of units) {
    const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === unit.id);
    if (!actor) continue;
    const cell = unit.cell;
    const center = project(cell);
    if (actor.side === 'enemy') {
      drawEnemy(cell, session.snapshot.board.units.findIndex((entry) => entry.id === unit.id), actor.status === 'dead' ? 'dead' : 'idle');
    } else {
      const active = activeId() === unit.id && mode !== 'over';
      const image = sprites.get(actor.status === 'dead' ? 'dead' : actor.status === 'downed' ? 'hurt' : active ? 'selected' : 'idle');
      if (image) {
        ctx.save();
        ctx.globalAlpha = actor.status === 'dead' ? 0.45 : 1;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(center.x, center.y + 3, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
        if (image.complete) ctx.drawImage(image, center.x - SPRITE_W / 2, center.y - SPRITE_H + 8, SPRITE_W, SPRITE_H);
        ctx.restore();
      }
      if (active) {
        ctx.strokeStyle = '#f0c07a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(center.x, center.y + 3, 26, 12, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (actor.status === 'alive') drawHpBar(center, actor.hp, actor.maxHp, actor.side === 'enemy' ? 40 : SPRITE_H + 2);
    else if (actor.status === 'downed') {
      ctx.fillStyle = '#c9a2a2'; ctx.font = 'bold 11px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText('DOWN', center.x, center.y - 44);
    }
  }
}
function drawHpBar(center: { x: number; y: number }, hp: number, maxHp: number, offset: number): void {
  const width = 36;
  const x = center.x - width / 2;
  const y = center.y - offset;
  ctx.fillStyle = 'rgba(10,6,16,0.85)';
  ctx.fillRect(x - 1, y - 1, width + 2, 6);
  ctx.fillStyle = hp * 3 <= maxHp ? '#e06060' : hp * 3 <= maxHp * 2 ? '#e0b060' : '#6fd08a';
  ctx.fillRect(x, y, width * Math.max(0, hp) / maxHp, 4);
}
function drawMarks(now: number): void {
  ctx.textAlign = 'center';
  for (let index = marks.length - 1; index >= 0; index--) {
    const mark = marks[index]!;
    const age = now - mark.start;
    if (age > DICE_LIFE) { marks.splice(index, 1); continue; }
    const center = project(mark.cell);
    const lift = reducedMotion ? 88 : 88 + Math.min(20, age / 90);
    const alpha = age > DICE_LIFE - 400 ? (DICE_LIFE - age) / 400 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(12,7,20,0.92)';
    ctx.strokeStyle = mark.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(center.x - 44, center.y - lift - 26, 88, 44, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5ead9';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText(mark.roll, center.x, center.y - lift - 9);
    ctx.fillStyle = mark.color;
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText(mark.result, center.x, center.y - lift + 9);
    ctx.restore();
  }
}

function draw(now: number): void {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#241735');
  sky.addColorStop(1, '#0b0712');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const cell of sortedCells()) drawTile(cell);
  drawHighlights();
  drawUnits();
  drawMarks(now);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

canvas.addEventListener('pointermove', (event) => {
  const cell = cellFromEvent(event);
  hover = cell;
  renderHover();
});
canvas.addEventListener('pointerleave', () => { hover = null; area = []; });
canvas.addEventListener('click', (event) => {
  const cell = cellFromEvent(event);
  if (cell) clickCell(cell);
});

element<HTMLButtonElement>('restart').addEventListener('click', () => {
  if (enemyTimer !== null) clearTimeout(enemyTimer);
  if (advanceTimer !== null) clearTimeout(advanceTimer);
  session = must(createDemoSession());
  mode = 'idle';
  selectedAbility = null;
  hover = null;
  moves = [];
  targets = [];
  area = [];
  marks.length = 0;
  log.length = 0;
  bannerEl.hidden = true;
  renderAll();
  advance();
});

renderAll();
advance();
