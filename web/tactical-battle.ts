import { createDemoSession, DEMO_AI_PROFILE } from '../src/tactical/demo.js';
import {
  beginTacticalTurn, endTacticalTurn, moveTacticalUnit, previewTacticalAbility,
  confirmTacticalAbility, tacticalTargetableCells,
} from '../src/combat/tacticalTurn.js';
import { chooseEnemyPlan, executeEnemyPlan } from '../src/combat/planEnemyTurn.js';
import { useTacticalPotion, inspectTacticalLocation } from '../src/combat/interaction.js';
import { reachableMoves, type ReachableMove } from '../src/combat/movement.js';
import { combatOutcome } from '../src/combat/outcome.js';
import { tileAt, type Cell } from '../src/combat/board.js';
import type { ConditionResult } from '../src/combat/conditionCombat.js';
import type { TacticalSession } from '../src/combat/tacticalSession.js';
import type { ContentAbilityExecution } from '../src/combat/useContentAbility.js';
import { SPRITE_STATES, spriteArt, type SpriteState } from './sprites.js';
import { portraitSource } from './portraits.js';

type Mode = 'idle' | 'move' | 'target' | 'enemy' | 'over' | 'busy';
interface DiceMark {
  readonly kind: 'dice' | 'plate';
  readonly x: number;
  readonly y: number;
  readonly roll: number;
  readonly bonus: number;
  readonly total: number;
  readonly label: string;
  readonly result: string;
  readonly color: string;
  readonly start: number;
}
interface MoveAnim {
  readonly unitId: string;
  readonly path: readonly Cell[];
  readonly start: number;
  readonly step: number;
  readonly move: number;
}
interface Vfx {
  readonly kind: 'slash' | 'bolt' | 'burst' | 'heal';
  readonly from: { x: number; y: number } | null;
  readonly to: { x: number; y: number };
  readonly start: number;
  readonly duration: number;
  readonly color: string;
}
interface HitMark { readonly unitId: string; readonly start: number }

const VIEW_W = 980;
const VIEW_H = 600;
const TILE_W = 104;
const TILE_H = 52;
const LEVEL_H = 30;
const ORIGIN_X = VIEW_W / 2;
const ORIGIN_Y = 168;
const SPRITE_SCALE = 0.78;
const SPRITE_W = 135 * SPRITE_SCALE;
const SPRITE_H = 95 * SPRITE_SCALE;
const DICE_LIFE = 2600;
const DICE_ROLL = 420;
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
const battleMenuEl = element<HTMLElement>('battle-menu');
const menuHeadEl = element<HTMLElement>('menu-head');
const unitCardEl = element<HTMLElement>('unit-card');
const unitPortraitEl = element<HTMLImageElement>('unit-portrait');
const unitNameEl = element<HTMLElement>('unit-name');
const unitHpEl = element<HTMLElement>('unit-hp');
const unitMoveEl = element<HTMLElement>('unit-move');
const unitActedEl = element<HTMLElement>('unit-acted');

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
let menu: 'root' | 'action' | 'items' | 'status' = 'root';
let cursor = 0;
let menuButtons: HTMLButtonElement[] = [];
let hover: Cell | null = null;
let moves: readonly ReachableMove[] = [];
let targets: readonly Cell[] = [];
let area: readonly Cell[] = [];
const marks: DiceMark[] = [];
const vfx: Vfx[] = [];
const hits: HitMark[] = [];
const deadSince = new Map<string, number>();
let moveAnim: MoveAnim | null = null;
const ABILITY_COLORS: Record<string, string> = {
  sword: '#ff7b6b', bow: '#f0d08a', fireball: '#ff9a3c', heal: '#7fe0a8', claw: '#ff7b6b', spit: '#b98cff',
};
const anim = (ms: number): number => reducedMotion ? 0 : ms;
const WALK_STEP = 176;
const WALK_MOVE = 122;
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

function addExecutions(actorId: string, abilityId: string | null, executions: readonly ContentAbilityExecution[]): void {
  const ability = session.snapshot.content.abilities.find((entry) => entry.id === abilityId);
  const color = ABILITY_COLORS[abilityId ?? ''] ?? '#ffb066';
  const cpoint = project(cellOf(actorId));
  const ranged = (ability?.tactical?.range ?? 1) > 1;
  const wide = (ability?.tactical?.area.length ?? 1) > 1;
  const start = performance.now();
  const anchors = executions.map((execution) => project(cellOf(execution.targetId)));
  const averageX = anchors.length ? anchors.reduce((sum, point) => sum + point.x, 0) / anchors.length : cpoint.x;
  const highestY = anchors.length ? Math.min(...anchors.map((point) => point.y)) : cpoint.y;
  const spacing = 124;
  executions.forEach((execution, index) => {
    const targetPoint = project(cellOf(execution.targetId));
    const anchor = { x: averageX + (index - (executions.length - 1) / 2) * spacing, y: highestY - 118 };
    const delay = anim(200) + index * anim(70);
    if (execution.kind === 'heal') {
      vfx.push({ kind: 'heal', from: null, to: targetPoint, start: start + delay, duration: anim(620), color: '#7fe0a8' });
      marks.push({ kind: 'plate', x: anchor.x, y: anchor.y, roll: 0, bonus: 0, total: 0,
        label: `+${execution.healed}`, result: 'CURED', color: '#7fe0a8', start: start + delay });
      log.push(`${actorName(execution.targetId)} recovers ${execution.healed} HP`);
      return;
    }
    const attack = execution.kind === 'attack' ? execution.attack : execution.attacks[execution.attacks.length - 1];
    if (!attack) return;
    const kind = ranged ? (wide ? 'burst' : 'bolt') : 'slash';
    vfx.push({ kind, from: kind === 'bolt' ? cpoint : null, to: targetPoint,
      start: start + delay, duration: anim(kind === 'burst' ? 680 : 460), color });
    if (attack.hit) hits.push({ unitId: execution.targetId, start: start + delay + anim(140) });
    marks.push({ kind: 'dice', x: anchor.x, y: anchor.y, roll: attack.naturalRoll,
      bonus: attack.total - attack.naturalRoll, total: attack.total, label: '',
      result: attack.critical ? `CRIT -${attack.damage}` : attack.hit ? `HIT -${attack.damage}` : 'MISS',
      color: attack.hit ? color : '#9d8ab3', start: start + delay + anim(120) });
    log.push(`${actorName(actorId)} → ${actorName(execution.targetId)}: ${attack.hit ? `${attack.damage} damage` : 'miss'}`);
  });
  if (marks.length > 6) marks.splice(0, marks.length - 6);
  if (vfx.length > 12) vfx.splice(0, vfx.length - 12);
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
      menu = 'root';
      cursor = 0;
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
    const choice = chooseEnemyPlan(session, DEMO_AI_PROFILE, session.snapshot.combat.random);
    if (!choice.ok) {
      setMessage(choice.error.message);
      const ended = endTacticalTurn(session);
      if (ended.ok) session = ended.value;
      mode = 'idle';
      renderAll();
      advance();
      return;
    }
    const plan = choice.value.plan;
    if (plan.moveTo && actorId && session.snapshot.movement) {
      const path = reachableMoves({ board: session.snapshot.board, unitId: actorId,
        remaining: session.snapshot.movement.remaining }).find((entry) => same(entry.cell, plan.moveTo!))?.path;
      if (path) moveAnim = { unitId: actorId, path, start: performance.now(), step: anim(WALK_STEP), move: anim(WALK_MOVE) };
    }
    const travel = moveAnim ? moveAnim.step * (moveAnim.path.length - 1) : 0;
    const result = executeEnemyPlan(session, plan, choice.value.random);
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
    addExecutions(actorId ?? '', plan.abilityId, result.value.executions);
    const moved = plan.moveTo ? ` moved to (${plan.moveTo.x},${plan.moveTo.y})` : ' held position';
    const acted = plan.abilityId ? ` and used ${plan.abilityId}` : '';
    log.push(`${actorName(actorId ?? '')}${moved}${acted}`);
    if (log.length > 8) log.splice(0, log.length - 8);
    renderAll();
    if (advanceTimer !== null) clearTimeout(advanceTimer);
    const wait = reducedMotion ? 120 : Math.max(820, travel + 720);
    advanceTimer = window.setTimeout(() => { advanceTimer = null; if (mode === 'busy') advance(); }, wait);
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
  menu = 'root';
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
  const point = project(cellOf(id));
  vfx.push({ kind: 'heal', from: null, to: point, start: performance.now(), duration: anim(620), color: '#7fe0a8' });
  marks.push({ kind: 'plate', x: point.x, y: point.y - 108, roll: 0, bonus: 0, total: 0,
    label: `+${result.value.healed}`, result: 'CURED', color: '#7fe0a8', start: performance.now() + anim(200) });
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
  const chestPoint = project(session.searches[0]?.cell ?? cellOf(id));
  marks.push({ kind: 'plate', x: chestPoint.x, y: chestPoint.y - 108, roll: 0, bonus: 0, total: 0,
    label: `d20 ${result.value.total}`, result: result.value.success ? '+1 POTION' : 'NOTHING',
    color: result.value.success ? '#f0c07a' : '#9d8ab3', start: performance.now() + anim(120) });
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
  menu = 'root';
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
    const mover = activeId();
    if (mover) moveAnim = { unitId: mover, path: move.path, start: performance.now(), step: anim(WALK_STEP), move: anim(WALK_MOVE) };
    session = moved.value;
    const remaining = session.snapshot.movement?.remaining ?? 0;
    const walkTime = moveAnim ? moveAnim.step * (moveAnim.path.length - 1) : 0;
    const landed = () => {
      if (!session.snapshot.combat.turn) { advance(); return; }
      mode = 'idle';
      moves = [];
      menu = 'root';
      setMessage(remaining > 0 ? `Moved. ${remaining} movement left.` : 'Movement spent. The action remains.');
      renderAll();
    };
    if (walkTime > 0) {
      mode = 'busy';
      moves = [];
      setMessage('Walking...');
      renderAll();
      window.setTimeout(landed, walkTime + 60);
    } else {
      landed();
    }
    return;
  }
  if (mode === 'target' && selectedAbility) {
    if (!targets.some((entry) => same(entry, cell))) { setMessage('That cell is out of range.'); return; }
    const actorId = activeId();
    const abilityId = selectedAbility;
    const result = confirmTacticalAbility(session, abilityId, cell);
    if (!result.ok) { setMessage(result.error.message); return; }
    session = result.value.state;
    addExecutions(actorId ?? '', abilityId, result.value.executions);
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
  menuButtons = [];
  const id = activeId();
  const allyTurn = !!id && isAlly(id) && mode === 'idle' && session.snapshot.combat.turn !== null;
  battleMenuEl.hidden = !allyTurn;
  if (!allyTurn) return;
  const actionUsed = session.snapshot.combat.turn?.acted ?? false;
  const remaining = session.snapshot.movement?.remaining ?? 0;
  const potions = session.inventory.find((entry) => entry.potionId === 'potion')?.quantity ?? 0;
  const chest = session.searches[0];
  const chestSpent = !chest || chest.found || (chest.attempted && !chest.retryOnFailure);
  menuHeadEl.textContent = 'Menu';
  const add = (label: string, onClick: () => void,
    options: { disabled?: boolean; active?: boolean; hint?: string | undefined; title?: string | undefined } = {}) => {
    const node = document.createElement('button');
    node.type = 'button';
    const cursorEl = document.createElement('span');
    cursorEl.className = 'cursor';
    cursorEl.textContent = '▶';
    cursorEl.setAttribute('aria-hidden', 'true');
    const labelEl = document.createElement('span');
    labelEl.className = 'label';
    labelEl.textContent = label;
    node.append(cursorEl, labelEl);
    if (options.hint) {
      const hint = document.createElement('small');
      hint.textContent = options.hint;
      node.append(hint);
    }
    node.disabled = options.disabled === true;
    if (options.active) node.dataset.active = 'true';
    if (options.title) node.title = options.title;
    node.addEventListener('click', onClick);
    node.addEventListener('mouseenter', () => {
      cursor = menuButtons.indexOf(node);
      paintCursor();
    });
    actionsEl.append(node);
    menuButtons.push(node);
  };
  if (menu === 'root') {
    add('Move', chooseMove, { disabled: remaining === 0, active: mode === 'move', hint: `${remaining}` });
    add('Action', () => { menu = 'action'; cursor = 0; renderActions(); }, { disabled: actionUsed, active: mode === 'target' });
    add('Wait', endTurn, { title: 'Ends the turn; forfeits the remaining action' });
    add('Status', () => { menu = 'status'; cursor = 0; renderActions(); });
  } else if (menu === 'action') {
    const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
    for (const abilityId of actor?.abilityIds ?? []) {
      const ability = session.snapshot.content.abilities.find((entry) => entry.id === abilityId);
      if (!ability?.tactical) continue;
      const uses = session.snapshot.uses.find((entry) => entry.actorId === id && entry.abilityId === abilityId)?.remaining;
      const exhausted = uses === 0;
      add(ability.name, () => chooseAbility(abilityId), { disabled: actionUsed || exhausted,
        active: selectedAbility === abilityId, hint: uses === undefined || uses === null ? undefined : String(uses),
        title: exhausted ? 'No uses left until a rest' : undefined });
    }
    add('Items', () => { menu = 'items'; cursor = 0; renderActions(); }, { disabled: actionUsed || potions === 0, hint: String(potions) });
    add('Inspect', inspect, { disabled: actionUsed || chestSpent, hint: chest?.found ? '—' : 'd20' });
    add('Back', () => { menu = 'root'; cursor = 0; renderActions(); });
  } else if (menu === 'items') {
    add('Potion', usePotion, { disabled: actionUsed || potions === 0, hint: `x${potions}`,
      title: 'Heals the acting character and spends the action' });
    add('Back', () => { menu = 'action'; cursor = 0; renderActions(); });
  } else {
    const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
    add('HP', () => {}, { hint: `${actor?.hp ?? 0}/${actor?.maxHp ?? 0}`, disabled: true });
    add('Move', () => {}, { hint: `${remaining}`, disabled: true });
    add('Action', () => {}, { hint: actionUsed ? 'used' : 'ready', disabled: true });
    add('Back', () => { menu = 'root'; cursor = 0; renderActions(); });
  }
  cursor = Math.max(0, Math.min(cursor, menuButtons.length - 1));
  paintCursor();
}

function paintCursor(): void {
  menuButtons.forEach((node, index) => {
    if (index === cursor) node.dataset.cursor = 'true';
    else delete node.dataset.cursor;
  });
}

function cancelMode(): void {
  if (mode === 'target' || mode === 'move') {
    mode = 'idle';
    selectedAbility = null;
    moves = [];
    targets = [];
    area = [];
    setMessage('Cancelled. Choose Move or Action.');
    renderAll();
  }
}

function renderVitals(): void {
  const active = activeId();
  const activeActor = session.snapshot.combat.encounter.combatants.find((actor) => actor.id === active);
  unitCardEl.hidden = !activeActor;
  if (activeActor) {
    unitNameEl.textContent = actorName(activeActor.id);
    unitHpEl.textContent = `${activeActor.hp}/${activeActor.maxHp}`;
    unitMoveEl.textContent = `${session.snapshot.movement?.remaining ?? 0}`;
    unitActedEl.textContent = session.snapshot.combat.turn?.acted ? 'used' : 'ready';
    const art = activeActor.status === 'dead'
      ? portraitSource(activeActor.side, activeActor.position)
      : portraitSource(activeActor.side, activeActor.position);
    if (unitPortraitEl.getAttribute('src') !== art) unitPortraitEl.setAttribute('src', art);
    unitPortraitEl.alt = `${actorName(activeActor.id)} portrait`;
  }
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

function drawEnemy(point: { x: number; y: number }, index: number, state: 'idle' | 'hurt' | 'dead', alpha: number): void {
  const body = ENEMY_COLORS[index % ENEMY_COLORS.length]!;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(point.x, point.y + 3, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = state === 'hurt' ? '#ffd0c0' : body;
  ctx.beginPath(); ctx.arc(point.x, point.y - 18, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1127'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(point.x - 5, point.y - 21, 2.4, 0, Math.PI * 2); ctx.arc(point.x + 5, point.y - 21, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Step per orthogonal cell: arrives, rests briefly, then starts the next cell. */
function walkProgress(unitId: string, cell: Cell, now: number): { x: number; y: number; moving: boolean; phase: number; index: number } {
  const idle = { ...project(cell), moving: false, phase: 1, index: 0 };
  if (!moveAnim || moveAnim.unitId !== unitId || moveAnim.path.length < 2 || moveAnim.step === 0) return idle;
  const age = now - moveAnim.start;
  if (age <= 0) return { ...project(moveAnim.path[0]!), moving: true, phase: 0, index: 0 };
  const total = moveAnim.step * (moveAnim.path.length - 1);
  if (age >= total) return idle;
  const index = Math.min(Math.floor(age / moveAnim.step), moveAnim.path.length - 2);
  const local = age - index * moveAnim.step;
  const phase = moveAnim.move <= 0 ? 1 : Math.min(1, local / moveAnim.move);
  const eased = phase * phase * (3 - 2 * phase);
  const a = project(moveAnim.path[index]!);
  const b = project(moveAnim.path[index + 1]!);
  return { x: a.x + (b.x - a.x) * eased, y: a.y + (b.y - a.y) * eased, moving: true, phase, index };
}

function recentlyHit(unitId: string, now: number): boolean {
  return hits.some((hit) => hit.unitId === unitId && now - hit.start >= 0 && now - hit.start < 260);
}

function deathAlpha(unitId: string, now: number): number {
  if (reducedMotion) return 0.45;
  if (!deadSince.has(unitId)) deadSince.set(unitId, now);
  return 1 - 0.55 * Math.min(1, (now - deadSince.get(unitId)!) / 380);
}

function drawHitFlash(point: { x: number; y: number }): void {
  const glow = ctx.createRadialGradient(point.x, point.y - 20, 2, point.x, point.y - 20, 34);
  glow.addColorStop(0, 'rgba(255,120,100,0.55)');
  glow.addColorStop(1, 'rgba(255,120,100,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(point.x, point.y - 20, 34, 0, Math.PI * 2); ctx.fill();
}

function drawStepDust(index: number): void {
  if (!moveAnim || moveAnim.path.length < 2) return;
  const cell = moveAnim.path[Math.max(0, Math.min(index, moveAnim.path.length - 2))]!;
  const point = project(cell);
  ctx.fillStyle = 'rgba(200,180,150,0.20)';
  ctx.beginPath();
  ctx.ellipse(point.x, point.y + 2, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawUnits(now: number): void {
  const units = [...session.snapshot.board.units]
    .sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y));
  for (const unit of units) {
    const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === unit.id);
    if (!actor) continue;
    const walk = walkProgress(unit.id, unit.cell, now);
    const center = { x: walk.x, y: walk.y };
    const bob = walk.moving ? -Math.abs(Math.sin(walk.phase * Math.PI)) * 3.4 : 0;
    const spritePoint = { x: center.x, y: center.y + bob };
    const hit = recentlyHit(unit.id, now);
    if (walk.moving) drawStepDust(walk.index);
    if (actor.side === 'enemy') {
      const alpha = actor.status === 'dead' ? deathAlpha(unit.id, now) : 1;
      drawEnemy(spritePoint, session.snapshot.board.units.findIndex((entry) => entry.id === unit.id),
        actor.status === 'dead' ? 'dead' : hit ? 'hurt' : 'idle', alpha);
      if (hit) drawHitFlash(center);
    } else {
      const active = activeId() === unit.id && mode !== 'over';
      const state: SpriteState = actor.status === 'dead' ? 'dead'
        : actor.status === 'downed' || hit ? 'hurt' : active ? 'selected' : 'idle';
      const image = sprites.get(state);
      const alpha = actor.status === 'dead' ? deathAlpha(unit.id, now) : 1;
      if (image) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(center.x, center.y + 3, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
        if (image.complete) ctx.drawImage(image, spritePoint.x - SPRITE_W / 2, spritePoint.y - SPRITE_H + 8, SPRITE_W, SPRITE_H);
        ctx.restore();
      }
      if (hit) drawHitFlash(center);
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

function drawVfx(now: number): void {
  for (let index = vfx.length - 1; index >= 0; index--) {
    const effect = vfx[index]!;
    const age = now - effect.start;
    if (age < 0) continue;
    if (age > effect.duration) { vfx.splice(index, 1); continue; }
    const progress = effect.duration === 0 ? 1 : Math.min(1, age / effect.duration);
    ctx.save();
    if (effect.kind === 'bolt' && effect.from) {
      const x = effect.from.x + (effect.to.x - effect.from.x) * progress;
      const y = effect.from.y - 22 + (effect.to.y - 22 - (effect.from.y - 22)) * progress;
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = effect.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(effect.from.x, effect.from.y - 24); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = effect.color;
      ctx.shadowColor = effect.color; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    } else if (effect.kind === 'slash') {
      ctx.globalAlpha = 1 - progress;
      ctx.translate(effect.to.x, effect.to.y - 26);
      ctx.rotate(-0.8 + progress * 1.6);
      ctx.strokeStyle = effect.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 26, -0.9, 0.9); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 33, -0.6, 0.6); ctx.stroke();
    } else if (effect.kind === 'burst') {
      const radius = 8 + progress * 30;
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = effect.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(effect.to.x, effect.to.y - 18, radius, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2;
      for (let ray = 0; ray < 6; ray++) {
        const angle = (Math.PI / 3) * ray + progress;
        ctx.beginPath();
        ctx.moveTo(effect.to.x + Math.cos(angle) * radius, effect.to.y - 18 + Math.sin(angle) * radius);
        ctx.lineTo(effect.to.x + Math.cos(angle) * (radius + 12), effect.to.y - 18 + Math.sin(angle) * (radius + 12));
        ctx.stroke();
      }
      ctx.fillStyle = effect.color;
      ctx.globalAlpha = (1 - progress) * 0.5;
      ctx.beginPath(); ctx.arc(effect.to.x, effect.to.y - 18, radius * 0.55, 0, Math.PI * 2); ctx.fill();
    } else if (effect.kind === 'heal') {
      for (let spark = 0; spark < 3; spark++) {
        const rise = progress * 42 + spark * 9;
        const drift = Math.sin(progress * 6 + spark) * 8;
        ctx.globalAlpha = (1 - progress) * 0.9;
        ctx.fillStyle = effect.color;
        ctx.beginPath();
        ctx.arc(effect.to.x + drift, effect.to.y - 12 - rise, 4 - spark * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawMarks(now: number): void {
  for (let index = marks.length - 1; index >= 0; index--) {
    const mark = marks[index]!;
    const age = now - mark.start;
    if (age < 0) continue;
    if (age > DICE_LIFE) { marks.splice(index, 1); continue; }
    const alpha = age > DICE_LIFE - 450 ? Math.max(0, (DICE_LIFE - age) / 450) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (mark.kind === 'dice') {
      const rolling = age < DICE_ROLL;
      const settle = Math.min(1, Math.max(0, (age - DICE_ROLL) / 170));
      const shown = rolling ? 1 + Math.floor(Math.random() * 20) : mark.roll;
      const radius = 27 + (rolling ? Math.sin(age / 45) * 1.6 : (1 - settle) * 6);
      const rotation = rolling ? Math.sin(age / 35) * 0.2 : Math.sin(settle * Math.PI) * 0.16;
      ctx.translate(mark.x, mark.y);
      ctx.rotate(rotation);
      ctx.shadowColor = mark.color;
      ctx.shadowBlur = rolling ? 12 : 22;
      const points: [number, number][] = [];
      for (let point = 0; point < 6; point++) {
        const angle = -Math.PI / 2 + (Math.PI / 3) * point;
        points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
      }
      ctx.beginPath();
      points.forEach(([x, y], point) => point === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.closePath();
      const fill = ctx.createLinearGradient(0, -radius, 0, radius);
      fill.addColorStop(0, '#3a2458');
      fill.addColorStop(1, '#170e24');
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = mark.color; ctx.stroke();
      ctx.shadowBlur = 0;
      for (let point = 0; point < 6; point++) {
        const a = points[point]!;
        const b = points[(point + 1) % 6]!;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.closePath();
        ctx.fillStyle = point % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.18)';
        ctx.fill();
      }
      ctx.font = `bold ${Math.round(radius * 0.95)}px ui-monospace, monospace`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,4,14,0.95)';
      ctx.strokeText(String(shown), 0, 1);
      ctx.fillStyle = '#fff7e6';
      ctx.fillText(String(shown), 0, 1);
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillStyle = '#e3d4c2';
      ctx.fillText(rolling ? `d20 + ${mark.bonus}` : `d20 ${mark.roll} + ${mark.bonus} = ${mark.total}`, 0, -radius - 14);
      if (!rolling) {
        ctx.font = 'bold 13px ui-monospace, monospace';
        const width = Math.max(52, ctx.measureText(mark.result).width + 18);
        ctx.fillStyle = 'rgba(12,7,20,0.92)';
        ctx.strokeStyle = mark.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-width / 2, radius + 4, width, 22, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = mark.color;
        ctx.fillText(mark.result, 0, radius + 15);
      }
    } else {
      ctx.fillStyle = 'rgba(12,7,20,0.92)';
      ctx.strokeStyle = mark.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(mark.x - 54, mark.y - 26, 108, 48, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f5ead9'; ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.fillText(mark.label, mark.x, mark.y - 8);
      ctx.fillStyle = mark.color; ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText(mark.result, mark.x, mark.y + 10);
    }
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
  drawUnits(now);
  drawVfx(now);
  drawMarks(now);
  for (let index = hits.length - 1; index >= 0; index--) {
    if (now - hits[index]!.start > 600) hits.splice(index, 1);
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

window.addEventListener('keydown', (event) => {
  if (!battleMenuEl.hidden) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      cursor = (cursor + delta + menuButtons.length) % menuButtons.length;
      paintCursor();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      menuButtons[cursor]?.click();
      return;
    }
  }
  if (event.key === 'Escape' || event.key === 'Backspace') {
    event.preventDefault();
    if (!battleMenuEl.hidden && menu === 'items') { menu = 'action'; cursor = 0; renderActions(); return; }
    if (!battleMenuEl.hidden && menu === 'status') { menu = 'root'; cursor = 0; renderActions(); return; }
    if (!battleMenuEl.hidden && menu === 'action') { menu = 'root'; cursor = 0; renderActions(); return; }
    cancelMode();
  }
});
canvas.addEventListener('contextmenu', (event) => { event.preventDefault(); cancelMode(); });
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
  menu = 'root';
  hover = null;
  moves = [];
  targets = [];
  area = [];
  marks.length = 0;
  log.length = 0;
  vfx.length = 0;
  hits.length = 0;
  deadSince.clear();
  moveAnim = null;
  bannerEl.hidden = true;
  renderAll();
  advance();
});

renderAll();
advance();
