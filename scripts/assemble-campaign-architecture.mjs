/** Repack existing art only. Originals and the approved Phandalin atlas are not changed. */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const output = new URL('../web/assets/tilesets/campaign-architecture/', import.meta.url);
const base = new URL('../web/assets/tilesets/architecture/ds2_architecture.json', import.meta.url);
const expansion = new URL('../web/assets/tilesets/expansion-props/expansion_props.json', import.meta.url);
const read = (url) => JSON.parse(readFileSync(url, 'utf8'));
const architecture = read(base), extras = read(expansion);
const kit = read(new URL('../web/assets/tilesets/building-kit-v4/building_tiles_v4.json', import.meta.url));
const mine = read(new URL('../web/assets/tilesets/mine/mine_props.json', import.meta.url));
const cave = read(new URL('../web/assets/tilesets/cave/cave_terrain.json', import.meta.url));
const water = Object.values(cave.frames).find(frame => frame.type === 'ground' && frame.terrain === 'water');
const sources = ['architecture/ds2_architecture.png', 'expansion-props/expansion_props.png',
  'building-kit-v4/building_tiles_v4.png', 'mine/mine_props.png', 'cave/cave_terrain.png']
  .map((path) => `data:image/png;base64,${readFileSync(new URL('../web/assets/tilesets/' + path, import.meta.url)).toString('base64')}`);
const frames = { ...architecture.frames };
for (const [name, entry] of Object.entries(extras.frames)) {
  const footprint = entry.footprint ?? [{ x: 0, y: 0 }];
  frames[name] = { ...entry, frame: { ...entry.frame, x: entry.frame.x + 3072 },
    footprintSize: { w: Math.max(...footprint.map(p => p.x)) - Math.min(...footprint.map(p => p.x)) + 1,
      h: Math.max(...footprint.map(p => p.y)) - Math.min(...footprint.map(p => p.y)) + 1 } };
}
const pieces = kit.tiles.filter((tile) => /^(wall_stone2_|wall_stoneDoor_|wall_stoneWindow_|wall_timber_|roof_roof_flat$|stair_plaza_|stair_timber_)/.test(tile.id));
for (const [index, tile] of pieces.entries()) {
  frames[`kit_${tile.id}`] = { frame: { x: 3072 + index % 6 * 256, y: 1536 + Math.floor(index / 6) * 256, w: tile.w, h: tile.h },
    anchor: { x: 128, y: tile.id.startsWith('wall_') ? 112 : 144 }, type: 'prop', footprintSize: { w: 1, h: 1 }, blocksSight: false };
}
for (const side of ['x', 'y']) for (let level = 0; level < 6; level++) {
  const frame = frames[`kit_wall_stone2_${side}_1`];
  frames[`kit_wall_stone2_${side}_1_drop${level}`] = { ...frame, anchor: { x: 128, y: 112 - level * 32 } };
}
const tent = mine.frames.tent_01;
frames.camp_tent = { ...tent, frame: { x: 4608, y: 0, w: tent.frame.w, h: tent.frame.h }, footprintSize: { w: 2, h: 2 } };
frames.stream_water = { ...water, frame: { x: 4608, y: 768, w: water.frame.w, h: water.frame.h },
  footprintSize: { w: 1, h: 1 }, blocksSight: false };
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const encoded = await page.evaluate(async ({ sources, pieces, tent, water }) => {
    const images = await Promise.all(sources.map(src => new Promise((resolve, reject) => {
      const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src;
    })));
    const canvas = document.createElement('canvas'); canvas.width = 5120; canvas.height = 3072;
    const context = canvas.getContext('2d'); context.imageSmoothingEnabled = false;
    context.drawImage(images[0], 0, 0); context.drawImage(images[1], 3072, 0);
    pieces.forEach((tile, i) => context.drawImage(images[2], tile.x, tile.y, tile.w, tile.h,
      3072 + i % 6 * 256, 1536 + Math.floor(i / 6) * 256, tile.w, tile.h));
    context.drawImage(images[3], tent.x, tent.y, tent.w, tent.h, 4608, 0, tent.w, tent.h);
    context.drawImage(images[4], water.x, water.y, water.w, water.h, 4608, 768, water.w, water.h);
    return canvas.toDataURL('image/png').split(',')[1];
  }, { sources, pieces, tent: tent.frame, water: water.frame });
  mkdirSync(output, { recursive: true });
  writeFileSync(new URL('campaign_architecture.png', output), Buffer.from(encoded, 'base64'));
  writeFileSync(new URL('campaign_architecture.json', output), JSON.stringify({ frames,
    meta: { size: { w: 5120, h: 3072 }, tileWidth: 128, tileHeight: 64, elevationStep: 32,
      provenance: 'Existing architecture, expansion props, building V4 and mine tent; no source artwork replaced.' } }, null, 2) + '\n');
  console.log('Campaign architecture assembled from existing assets.');
} finally { await browser.close(); }
