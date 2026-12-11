import atlas from '../assets/tilesets/expansion-props/expansion_props.json' with { type: 'json' };
import imageUrl from '../assets/tilesets/expansion-props/expansion_props.png';
import { characterSheet, frameRect } from '../characterSheets.js';
import { ATLAS_PACKS } from '../tactical/environments.js';
import { drawAtlasFrame, projectCell, cellDiamond } from '../tactical/boardPainter.js';
import { spritePlacement } from '../tactical/tileset.js';
import { element } from './shared.js';

const heroes = ['negro', 'jhony', 'papasito', 'papafrita'] as const;
const images = new Map<string, HTMLImageElement>();
function image(src: string): HTMLImageElement {
  if (!images.has(src)) { const img = new Image(); img.src = src; images.set(src, img); }
  return images.get(src)!;
}
const art = image(imageUrl), mine = ATLAS_PACKS.mine!, floorImage = image(mine.terrainImage);
const floor = Object.values(mine.terrain.frames).find((entry) => entry.type === 'ground')!;
for (const id of heroes) image(characterSheet(id).image);
const axis = document.querySelector<HTMLSelectElement>('#axis')!;
const zoom = document.querySelector<HTMLSelectElement>('#zoom')!;
const guides = document.querySelector<HTMLInputElement>('#guides')!;
const host = document.querySelector<HTMLElement>('#scenes')!;
const specs = [
  ['wheel', 'Waterwheel · M47', 'Large rim, paddles, spokes, axle and supports. Solid scenery; no animated machinery or movement rules.'],
  ['bunks', 'Bunks · M45 / M46', 'Two beds per bunk, pillows, blankets, safety rail and ladder. Furniture remains non-walkable.'],
  ['bridge', 'Stone bridge · M26', 'Four-by-two deck cells, two-cell arches and separate parapets. Authoring surfaces only; no under-bridge traversal.'],
] as const;
const canvases = specs.map(([id, title, note]) => {
  const section = element('section'), scroll = element('div', 'art-scroll'), canvas = element('canvas');
  canvas.width = 1080; canvas.height = 560; canvas.dataset.scene = id;
  canvas.setAttribute('aria-label', title); scroll.append(canvas);
  section.append(element('h2', undefined, title), element('p', 'note', note), scroll); host.append(section);
  return { id, canvas };
});
type FrameId = keyof typeof atlas.frames;

function draw(): void {
  const z = Number(zoom.value), rotate = axis.value === 'y';
  for (const { id, canvas } of canvases) {
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#171420'; g.fillRect(0, 0, canvas.width, canvas.height);
    const camera = { originX: 540, originY: id === 'wheel' ? 380 : id === 'bunks' ? 290 : 170,
      viewWidth: canvas.width, viewHeight: canvas.height, tileWidth: 128, tileHeight: 64, elevationStep: 32, zoom: z };
    const point = (u: number, v: number) => projectCell({ x: rotate ? v : u, y: rotate ? u : v }, 0, camera);
    const records: { frame: string; x: number; y: number; w: number; h: number }[] = [];
    const drawFrame = (name: FrameId, u: number, v: number) => {
      const frame = atlas.frames[name], p = point(u, v);
      drawAtlasFrame(g, art, frame, p, z);
      const bounds = frame.contentBounds, placement = spritePlacement(frame, p, z);
      records.push({ frame: name, x: placement.x + bounds.x * z, y: placement.y + bounds.y * z, w: bounds.w * z, h: bounds.h * z });
      if (guides.checked) {
        g.strokeStyle = '#edb972'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x - 5, p.y); g.lineTo(p.x + 5, p.y); g.moveTo(p.x, p.y - 5); g.lineTo(p.x, p.y + 5); g.stroke();
        for (const offset of frame.footprint) {
          const corners = cellDiamond({ x: (rotate ? v : u) + offset.x, y: (rotate ? u : v) + offset.y }, 0, camera);
          g.beginPath(); corners.forEach((corner, i) => i ? g.lineTo(corner.x, corner.y) : g.moveTo(corner.x, corner.y));
          g.closePath(); g.strokeStyle = frame.blocksMovement ? '#e3a079' : '#80d4b3'; g.stroke();
        }
      }
    };
    const actorRecords: { id: string; x: number; y: number; scale: number; cell: string }[] = [];
    const groundCells: string[] = [];
    const actor = (index: number, u: number, v: number) => {
      const hero = heroes[index]!, sheet = characterSheet(hero), map = sheet.map;
      const f = frameRect(map, map.animations.idle!.indices[0]!), p = point(u, v), scale = 0.52 * z;
      g.save(); g.imageSmoothingEnabled = true;
      g.drawImage(image(sheet.image), f.x, f.y, f.w, f.h, p.x - map.anchorPixels.x * scale,
        p.y - map.anchorPixels.y * scale, f.w * scale, f.h * scale);
      g.restore(); actorRecords.push({ id: hero, x: p.x, y: p.y, scale, cell: `${u},${v}` });
    };
    if (id !== 'bridge') {
      for (let u = -3; u <= (id === 'bunks' ? 3 : 2); u++) for (let v = -1; v <= 2; v++) {
        if (id === 'wheel' && u + v > 2) continue;
        drawAtlasFrame(g, floorImage, floor, point(u, v), z); groundCells.push(`${u},${v}`);
      }
      if (id === 'wheel') {
        drawFrame(`waterwheel_${axis.value}` as FrameId, 0, 0);
        [[-2, 1], [-1, 1], [-2, 2], [-1, 2]].forEach(([u, v], i) => actor(i, u!, v!));
      } else {
        drawFrame(`bunk_${axis.value}` as FrameId, -0.5, 0);
        drawFrame(`bunk_${axis.value}` as FrameId, -0.5, 2);
        [[2, 0], [2, 1], [3, 0], [3, 1]].forEach(([u, v], i) => actor(i, u!, v!));
      }
    } else {
      for (const u of [0, 2]) for (const v of [-1, 1]) drawFrame(`bridge_arch_${axis.value}` as FrameId, u, v);
      const cells = Array.from({ length: 8 }, (_, i) => ({ u: Math.floor(i / 2), v: i % 2 })).sort((a, b) => a.u + a.v - b.u - b.v);
      for (const { u, v } of cells) { drawFrame('bridge_deck', u, v); groundCells.push(`${u},${v}`); }
      for (let u = 0; u < 4; u++) drawFrame(`bridge_parapet_${axis.value}` as FrameId, u, -1);
      [[0, 0], [1, 0], [2, 1], [3, 1]].forEach(([u, v], i) => actor(i, u!, v!));
      for (let u = 0; u < 4; u++) drawFrame(`bridge_parapet_${axis.value}` as FrameId, u, 1);
      canvas.dataset.deckCells = JSON.stringify(cells);
    }
    if (guides.checked) {
      for (const item of records) { g.strokeStyle = '#b58bdf88'; g.strokeRect(item.x, item.y, item.w, item.h); }
      for (const a of actorRecords) {
        g.strokeStyle = '#80d4b3'; g.beginPath(); g.ellipse(a.x, a.y, 16 * z, 7 * z, 0, 0, Math.PI * 2); g.stroke();
      }
      if (id === 'bridge') for (let u = 0; u < 4; u++) for (let v = 0; v < 2; v++) {
        const corners = cellDiamond({ x: rotate ? v : u, y: rotate ? u : v }, 0, camera);
        g.beginPath(); corners.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
        g.closePath(); g.strokeStyle = '#80d4b3'; g.stroke();
      }
    }
    canvas.dataset.frames = JSON.stringify(records); canvas.dataset.actors = JSON.stringify(actorRecords);
    canvas.dataset.groundCells = JSON.stringify(groundCells);
    canvas.dataset.ready = 'true';
  }
}
void Promise.all([...images.values()].map((img) => img.decode())).then(() => {
  const measurements = element('p', 'note'); measurements.dataset.testid = 'visible-sprite-bounds';
  measurements.textContent = 'Visible idle-sprite bounds, including equipment (not full frame): ' + heroes.map((hero) => {
    const sheet = characterSheet(hero), f = frameRect(sheet.map, sheet.map.animations.idle!.indices[0]!);
    const probe = document.createElement('canvas'); probe.width = f.w; probe.height = f.h;
    const g = probe.getContext('2d')!; g.drawImage(image(sheet.image), f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    const pixels = g.getImageData(0, 0, f.w, f.h).data;
    let minX = f.w, minY = f.h, maxX = 0, maxY = 0;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (pixels[(y * f.w + x) * 4 + 3]! > 0) {
      minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
    return `${hero} ${maxX - minX + 1}×${maxY - minY + 1}px`;
  }).join(' · ');
  host.before(measurements);
  draw(); for (const control of [axis, zoom, guides]) control.addEventListener('change', draw);
  document.querySelector('#status')!.textContent = '9 frames loaded. Scale and joins ready for visual inspection; campaign maps are unchanged.';
}).catch(() => { document.querySelector('#status')!.textContent = 'Artwork could not be loaded.'; });
