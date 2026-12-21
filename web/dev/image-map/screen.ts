/** A presentation-only sandbox over canonical tactical commands; not a second movement engine. */
import backgroundUrl from '../../assets/image-maps/m03-reference.png';
import { imageMap, imagePanels, imageProfile, openImageMap, panelKey } from './model.js';
import { performTacticalCommand, type TacticalCommand } from '../../../src/presentation/tacticalBattleSession.js';
import { reachableMoves } from '../../../src/combat/movement.js';
import { resolveSprite } from '../../tactical/spriteRegistry.js';
import { frameRect } from '../../characterSheets.js';
import type { Cell } from '../../../src/combat/board.js';

const canvas = document.querySelector<HTMLCanvasElement>('#image-board')!;
canvas.width = imageMap.image.width; canvas.height = imageMap.image.height;
const context = canvas.getContext('2d');
if (!context) throw new Error('Canvas 2D is unavailable');
const ctx = context;
const action = document.querySelector<HTMLSelectElement>('#action')!;
const status = document.querySelector<HTMLElement>('#status')!;
const roster = document.querySelector<HTMLUListElement>('#roster')!;
const endTurn = document.querySelector<HTMLButtonElement>('#end-turn')!;
const reset = document.querySelector<HTMLButtonElement>('#reset')!;
const panels = document.querySelector<HTMLInputElement>('#panels')!;
const background = new Image(); background.src = backgroundUrl;
let traced = openImageMap();
let motion: { id: string; path: readonly Cell[]; started: number } | undefined;
let disposed = false;
let frame = 0;
const sprites = new Map<string, { sprite: NonNullable<ReturnType<typeof resolveSprite>>; image: HTMLImageElement }>();
const sx = canvas.width / imageMap.reference.width, sy = canvas.height / imageMap.reference.height;
const spriteScale = 0.52 * imageMap.diamond.width * sx / 128;
const activeId = () => traced.view.session.snapshot.combat.turn?.actorId;
const moving = () => !!motion && performance.now() - motion.started < (motion.path.length - 1) * 170;
const reachable = () => {
  const session = traced.view.session;
  return session.snapshot.movement ? reachableMoves({ board: session.snapshot.board, ...session.snapshot.movement }) : [];
};

function point(cell: Cell) {
  const panel = imagePanels.get(panelKey(cell));
  if (!panel) throw new Error(`No image panel at ${panelKey(cell)}`);
  return { x: panel.point.x * sx, y: panel.point.y * sy };
}
function refresh(message?: string) {
  const session = traced.view.session;
  const active = session.snapshot.combat.encounter.combatants.find(unit => unit.id === activeId());
  const selected = action.value;
  action.replaceChildren(new Option('Move', 'move'));
  for (const id of active?.abilityIds ?? []) {
    const ability = session.snapshot.content.abilities.find(entry => entry.id === id);
    action.add(new Option(ability?.name ?? id, `ability:${id}`));
  }
  if ([...action.options].some(option => option.value === selected)) action.value = selected;
  const definition = session.snapshot.content.actors.find(entry => entry.id === active?.actorId);
  status.textContent = message ?? (traced.view.phase === 'player'
    ? `${definition?.name ?? active?.id} · Move ${session.snapshot.movement?.remaining ?? 0} · Select an action and click a panel.`
    : `Encounter: ${traced.view.outcome}. Reset to explore again.`);
  roster.replaceChildren(...session.snapshot.combat.encounter.combatants.map(actor => {
    const unit = session.snapshot.board.units.find(unit => unit.id === actor.id)!;
    const definition = session.snapshot.content.actors.find(entry => entry.id === actor.actorId)!;
    const item = document.createElement('li');
    item.textContent = `${definition.name} · ${actor.hp}/${actor.maxHp} HP · H${imagePanels.get(panelKey(unit.cell))!.elevation}`;
    item.dataset.unit = actor.id; item.dataset.cell = panelKey(unit.cell); item.dataset.active = String(actor.id === activeId());
    return item;
  }));
}
function command(command: TacticalCommand) {
  if (moving()) return;
  const actorId = activeId();
  const path = command.type === 'move' ? reachable().find(move => panelKey(move.cell) === panelKey(command.to))?.path : undefined;
  const result = performTacticalCommand(traced.view, command, imageProfile);
  if (!result.ok) { status.textContent = result.error.message; return; }
  traced = result.value;
  if (actorId && path && path.length > 1) motion = { id: actorId, path, started: performance.now() };
  refresh();
}
function diamond(cell: typeof imageMap.panels[number], fill: string, stroke: string) {
  const x = cell.point.x * sx, y = cell.point.y * sy;
  const w = imageMap.diamond.width / 2 * sx, h = imageMap.diamond.height / 2 * sy;
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke();
}
function draw(now: number) {
  if (disposed) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(background, 0, 0);
  const isMoving = moving();
  if (!isMoving) motion = undefined;
  action.disabled = endTurn.disabled = isMoving || traced.view.phase !== 'player';
  const destinations = new Set(action.value === 'move' && !isMoving ? reachable().map(move => panelKey(move.cell)) : []);
  if (panels.checked) for (const panel of imageMap.panels) {
    const color = panel.elevation === 0 ? '#91f4bb' : '#ffcf62';
    const available = destinations.has(panelKey(panel.cell));
    diamond(panel, available ? '#58dce438' : `${color}18`, available ? '#58dce4b0' : `${color}65`);
  }
  const snapshot = traced.view.session.snapshot;
  const figures = snapshot.board.units.map(unit => {
    let position = point(unit.cell), walking = false;
    if (motion?.id === unit.id) {
      // rAF may supply a frame timestamp just before the click's performance.now().
      const phase = Math.max(0, Math.min(motion.path.length - 1, (now - motion.started) / 170));
      const index = Math.min(motion.path.length - 2, Math.floor(phase));
      const from = point(motion.path[index]!), to = point(motion.path[index + 1]!);
      const ratio = phase - index;
      position = { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio };
      walking = true;
    }
    return { unit, position, walking };
  }).sort((a, b) => a.position.y - b.position.y);
  for (const { unit, position, walking } of figures) {
    const actor = snapshot.combat.encounter.combatants.find(actor => actor.id === unit.id)!;
    const definition = snapshot.content.actors.find(entry => entry.id === actor.actorId)!;
    const art = definition.sprite ? sprites.get(definition.sprite.sheet) : undefined;
    const active = unit.id === activeId();
    ctx.save();
    ctx.globalAlpha = actor.status === 'alive' ? 1 : .4;
    ctx.fillStyle = '#00000055'; ctx.beginPath(); ctx.ellipse(position.x, position.y + 3, 19, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (active || actor.side === 'enemy') {
      ctx.strokeStyle = active ? '#ffcf62' : '#ff7777'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(position.x, position.y, 22, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (art) {
      const map = art.sprite.map;
      const animation = map.animations[walking ? 'walk' : 'idle'] ?? map.animations.idle ?? Object.values(map.animations)[0]!;
      const index = animation.indices[Math.floor(now / 130) % animation.indices.length]!;
      const rect = frameRect(map, index);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(art.image, rect.x, rect.y, rect.w, rect.h,
        position.x - map.anchorPixels.x * spriteScale, position.y - map.anchorPixels.y * spriteScale,
        rect.w * spriteScale, rect.h * spriteScale);
    } else {
      ctx.fillStyle = '#ffcf62'; ctx.font = '14px system-ui'; ctx.fillText(`${definition.name} · art unavailable`, position.x - 30, position.y - 24);
    }
    ctx.restore();
  }
  frame = requestAnimationFrame(draw);
}

canvas.addEventListener('click', event => {
  if (moving()) return;
  const box = canvas.getBoundingClientRect();
  const x = (event.clientX - box.left) * imageMap.reference.width / box.width;
  const y = (event.clientY - box.top) * imageMap.reference.height / box.height;
  const panel = imageMap.panels.find(panel => Math.abs(x - panel.point.x) / (imageMap.diamond.width / 2) +
    Math.abs(y - panel.point.y) / (imageMap.diamond.height / 2) <= 1);
  if (!panel) { status.textContent = 'That point is outside the walkable panels.'; return; }
  command(action.value === 'move' ? { type: 'move', to: panel.cell }
    : { type: 'ability', abilityId: action.value.slice('ability:'.length), aim: panel.cell });
});
endTurn.addEventListener('click', () => command({ type: 'wait' }));
reset.addEventListener('click', () => { motion = undefined; traced = openImageMap(); refresh('Prototype reset. No campaign data changed.'); });
window.addEventListener('pagehide', () => { disposed = true; cancelAnimationFrame(frame); }, { once: true });
async function start() {
  await background.decode();
  await Promise.all(traced.view.session.snapshot.content.actors.flatMap(actor => {
    const id = actor.sprite?.sheet;
    if (!id || sprites.has(id)) return [];
    const sprite = resolveSprite(id); if (!sprite) return [];
    const image = new Image(); image.src = sprite.image; sprites.set(id, { sprite, image });
    return [image.decode()];
  }));
  if (disposed) return;
  refresh(); canvas.dataset.ready = 'true'; frame = requestAnimationFrame(draw);
}
void start().catch(error => { status.textContent = `Unable to open the prototype: ${String(error)}`; canvas.dataset.ready = 'error'; });
