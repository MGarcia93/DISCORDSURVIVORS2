import { characterSheet, frameRect } from '../characterSheets.js';
import type { CharacterId } from '../characters.js';
import { element, mountNav } from './shared.js';
import { PHANDALIN, PHANDALIN_TILES, initialPartyCells, nextCell, placementRect, projectScene, sceneCell, sceneOrder } from './phandalinMap.js';
import atlasUrl from './phandalin/tiles.png';

mountNav('phandalin');
const host = document.querySelector<HTMLElement>('#view')!;
const heroes = ['negro', 'jhony', 'papasito', 'papafrita'] as const;
const entry = initialPartyCells();
const party = heroes.map((id, index) => ({ id, cell: entry[index]!, sheet: characterSheet(id) }));
const params = new URLSearchParams(location.search);
let selected: CharacterId = heroes.find((id) => id === params.get('hero')) ?? 'papafrita';
let motion: { id: CharacterId; from: string; started: number } | undefined;
const controls = element('div', 'filters');
const heroSelect = element('select'); heroSelect.id = 'phandalin-hero';
const heroLabel = element('label', 'note', 'Walk with '); heroLabel.htmlFor = heroSelect.id;
for (const id of heroes) { const option = element('option', undefined, id); option.value = id; heroSelect.append(option); }
heroSelect.value = selected;
const characters = element('input'); characters.type = 'checkbox'; characters.checked = true; characters.id = 'phandalin-characters';
const characterLabel = element('label', 'note', ' Show characters'); characterLabel.htmlFor = characters.id;
const grid = element('input'); grid.type = 'checkbox'; grid.id = 'phandalin-grid';
const gridLabel = element('label', 'note', ' Walkable grid'); gridLabel.htmlFor = grid.id;
const zoom = element('input'); zoom.type = 'range'; zoom.min = '0.6'; zoom.max = '1.8'; zoom.step = '0.1'; zoom.value = '1'; zoom.id = 'phandalin-zoom';
const zoomLabel = element('label', 'note', 'Zoom '); zoomLabel.htmlFor = zoom.id;
const reset = element('button', undefined, 'Reset preview'); reset.type = 'button';
controls.append(heroLabel, heroSelect, characters, characterLabel, grid, gridLabel, zoomLabel, zoom, reset);
const canvas = element('canvas'); canvas.width = PHANDALIN.canvas.width; canvas.height = PHANDALIN.canvas.height;
canvas.tabIndex = 0; canvas.dataset.testid = 'phandalin-canvas';
canvas.setAttribute('aria-label', 'Phandalin V7. Use WASD or arrow keys to move the selected hero.');
canvas.style.cssText = 'display:block;width:100%;max-width:1400px;height:auto;background:#1b2b4d;border:1px solid #3a2c46;';
const status = element('p', 'note'); status.dataset.testid = 'phandalin-status';
const roster = element('ul', 'note'); roster.dataset.testid = 'phandalin-roster';
const instructions = element('p', 'note', 'Click the scene, then use WASD or arrow keys. Change the walker with the selector. No combat or save data is modified.');
host.append(controls, instructions, canvas, status, roster);
const ctx = canvas.getContext('2d')!;
const atlas = new Image(); atlas.src = atlasUrl;
const sheets = new Map(party.map((hero) => { const image = new Image(); image.src = hero.sheet.image; return [hero.id, image]; }));

function refresh(): void {
  const actor = party.find((hero) => hero.id === selected)!, cell = sceneCell(actor.cell)!;
  status.textContent = `${PHANDALIN.placements.length} placements · ${Object.keys(PHANDALIN_TILES).length} tiles · ${selected}: (${cell.x}, ${cell.y}), height ${cell.z}.`;
  roster.replaceChildren(...party.map((hero) => {
    const cell = sceneCell(hero.cell)!;
    const item = element('li', undefined, `${hero.id}: (${cell.x}, ${cell.y}), height ${cell.z}${hero.id === selected ? ' — selected' : ''}`);
    item.dataset.hero = hero.id; item.dataset.cell = hero.cell; item.dataset.height = String(cell.z); return item;
  }));
}

const placements = PHANDALIN.placements.map((p) => ({ ...p, draw: () => {
  const tile = PHANDALIN_TILES[p.tile]!, dest = placementRect(p);
  ctx.drawImage(atlas, tile.x, tile.y, tile.w, tile.h, dest.x, dest.y, dest.w, dest.h);
} }));
function draw(now: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1b2b4d'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const magnification = Number(zoom.value);
  ctx.setTransform(magnification, 0, 0, magnification, canvas.width * (1 - magnification) / 2, canvas.height * (1 - magnification) / 2);
  ctx.imageSmoothingEnabled = true; // Match the supplied artifact for scene artwork.
  const items = [...placements];
  if (characters.checked) for (const hero of party) {
    const to = sceneCell(hero.cell)!, from = motion?.id === hero.id ? sceneCell(motion.from)! : to;
    const moving = motion?.id === hero.id;
    const ratio = moving ? Math.min(1, (now - motion!.started) / 220) : 1;
    const x = from.x + (to.x - from.x) * ratio, y = from.y + (to.y - from.y) * ratio, z = from.z + (to.z - from.z) * ratio;
    items.push({ tile: '', x, y, z, layer: 4.5, scale: 1, dx: 0, dy: 0, draw: () => {
      const point = projectScene(x, y, z), sheet = hero.sheet.map;
      const animation = sheet.animations[moving ? 'walk' : 'idle']!;
      const frame = frameRect(sheet, animation.indices[Math.floor(now / 120) % animation.indices.length]!);
      ctx.save(); ctx.imageSmoothingEnabled = false;
      if (hero.id === selected) {
        ctx.strokeStyle = '#e8b061'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(point.x, point.y, 22, 10, 0, 0, Math.PI * 2); ctx.stroke();
      }
      const scale = 0.72;
      ctx.drawImage(sheets.get(hero.id)!, frame.x, frame.y, frame.w, frame.h,
        point.x - sheet.anchorPixels.x * scale, point.y - sheet.anchorPixels.y * scale, frame.w * scale, frame.h * scale);
      ctx.restore();
    } });
  }
  items.sort(sceneOrder).forEach((item) => item.draw());
  if (grid.checked) for (const cell of PHANDALIN.cells.filter((cell) => cell.walkable)) {
    const p = projectScene(cell.x, cell.y, cell.z);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 32); ctx.lineTo(p.x + 64, p.y); ctx.lineTo(p.x, p.y + 32); ctx.lineTo(p.x - 64, p.y); ctx.closePath();
    ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 2; ctx.stroke();
  }
  if (motion && now - motion.started >= 220) motion = undefined;
  requestAnimationFrame(draw);
}

canvas.addEventListener('keydown', (event) => {
  const delta = ({ ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] } as Record<string, number[]>)[event.key];
  if (!delta) return;
  event.preventDefault();
  if (motion || !characters.checked) return;
  const hero = party.find((hero) => hero.id === selected)!, target = nextCell(hero.cell, delta[0]!, delta[1]!);
  if (!target) return;
  motion = { id: hero.id, from: hero.cell, started: performance.now() }; hero.cell = target.id; refresh();
});
heroSelect.addEventListener('change', () => { selected = heroSelect.value as CharacterId; refresh(); canvas.focus({ preventScroll: true }); });
reset.addEventListener('click', () => { party.forEach((hero, index) => { hero.cell = entry[index]!; }); motion = undefined; zoom.value = '1'; refresh(); canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
refresh();
void Promise.all([atlas, ...sheets.values()].map((image) => image.decode())).then(() => {
  canvas.dataset.ready = 'true'; requestAnimationFrame(draw); canvas.focus({ preventScroll: true });
}).catch(() => { status.textContent = 'Unable to load the scene artwork.'; canvas.dataset.ready = 'error'; });
