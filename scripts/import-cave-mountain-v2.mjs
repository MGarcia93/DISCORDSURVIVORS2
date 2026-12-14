// M07 visual-only adaptation. Supplied sample geometry is deliberately not imported.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const output = new URL('web/assets/tilesets/cragmaw-rock/', root);
const source = new URL('source/cave_mountain_v2/', output);
const modularSource = new URL('source/modular_cave_sheet/', output);
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const png = async url => `data:image/png;base64,${(await readFile(url)).toString('base64')}`;
const input = {
  modular: existsSync(new URL('tiles.json', modularSource)) ? await json(new URL('tiles.json', modularSource)) : null,
  modularImage: existsSync(new URL('tiles.png', modularSource)) ? await png(new URL('tiles.png', modularSource)) : null,
  atlas: await json(new URL('tiles.json', source)),
  image: await png(new URL('tiles.png', source)),
  terrain: await json(new URL('web/assets/tilesets/forest/forest_terrain_v3.json', root)),
  terrainImage: await png(new URL('web/assets/tilesets/forest/forest_terrain_v3.png', root)),
  props: await json(new URL('web/assets/tilesets/forest/forest_props_v3.json', root)),
  propsImage: await png(new URL('web/assets/tilesets/forest/forest_props_v3.png', root)),
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.evaluate(async input => {
    const load = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
    const [image, oldGround, oldProps, modularImage] = await Promise.all([
      input.image, input.terrainImage, input.propsImage, input.modularImage ?? input.image,
    ].map(load));
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').imageSmoothingEnabled = false; return c; };
    const prepared = {};
    if (input.modular) {
      const sheet = canvas(modularImage.width, modularImage.height), sg = sheet.getContext('2d');
      sg.drawImage(modularImage, 0, 0);
      const cleaned = sg.getImageData(0, 0, sheet.width, sheet.height);
      // Remove export-matte debris only. Keep the actual stone/soil/moss RGB.
      for (let i = 0; i < cleaned.data.length; i += 4) {
        const [r, g, b] = cleaned.data.slice(i, i + 3);
        if ((r > 220 && g < 95 && (b < 95 || b > 180)) || Math.min(r, g, b) > 235 || Math.max(r, g, b) < 8) {
          cleaned.data[i + 3] = 0;
        }
      }
      sg.putImageData(cleaned, 0, 0);
      for (const [id, f] of Object.entries(input.modular.caps)) {
        const c = canvas(128, 96), g = c.getContext('2d'), data = g.createImageData(128, 96);
        // Reproject the top only; baked side thickness/matte must not leave
        // black cracks between adjacent gameplay diamonds.
        for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
          if (Math.abs(x + 0.5 - 64) / 64 + Math.abs(y + 0.5 - 32) / 32 > 1) continue;
          const sx = Math.round(f.x + (x + 0.5) / 128 * f.w);
          const sy = Math.round(f.y + (y + 0.5) / 64 * 100);
          let index = (sy * sheet.width + sx) * 4;
          if (cleaned.data[index + 3] < 128) {
            let nearest = -1;
            for (let radius = 1; radius <= 6 && nearest < 0; radius++) {
              for (let dy = -radius; dy <= radius && nearest < 0; dy++) for (let dx = -radius; dx <= radius; dx++) {
                const sample = ((sy + dy) * sheet.width + sx + dx) * 4;
                if (cleaned.data[sample + 3] > 200) { nearest = sample; break; }
              }
            }
            index = nearest >= 0 ? nearest : ((f.y + 50) * sheet.width + f.x + Math.round(f.w / 2)) * 4;
          }
          const target = (y * 128 + x) * 4;
          data.data.set(cleaned.data.slice(index, index + 3), target); data.data[target + 3] = 255;
        }
        g.putImageData(data, 0, 0);
        prepared[id] = c;
      }
      for (const id of ['grass_02', 'grass_03']) prepared[id] = prepared.grass_01;
      prepared.dirt_02 = prepared.dirt_01;
      const block = input.modular.wallBlock;
      for (const side of ['left', 'right']) {
        const c = canvas(128, 96), g = c.getContext('2d'), data = g.createImageData(128, 96);
        for (let y = 32; y < 96; y++) for (let x = 0; x < 128; x++) {
          const u = side === 'left' ? (x + 0.5) / 64 : (127.5 - x) / 64;
          const v = (y + 0.5 - 32 - u * 32) / 32;
          if (u < 0 || u > 1 || v < 0 || v > 1) continue;
          const sx = Math.round(block.x + (side === 'left' ? u : 2 - u) * block.w / 2);
          const sy = Math.round(block.y + block.top + u * block.top + v * block.rise);
          const index = (sy * sheet.width + sx) * 4;
          data.data.set(cleaned.data.slice(index, index + 4), (y * 128 + x) * 4);
        }
        g.putImageData(data, 0, 0);
        prepared[`cliff_rock_${side}`] = c;
        prepared[`cliff_grass_${side}`] = c;
      }
      const scale = 128 / input.modular.caps.stone_01.w;
      for (const [id, f] of Object.entries(input.modular.props)) {
        const w = Math.round(f.w * scale), h = Math.round(f.h * scale), c = canvas(w, h);
        c.getContext('2d').drawImage(sheet, f.x, f.y, f.w, f.h, 0, 0, w, h);
        prepared[id] = c;
        input.atlas.tiles[id] = { x: 0, y: 0, w, h,
          anchor: { x: Math.round(f.anchor.x * scale), y: Math.round(f.anchor.y * scale) } };
      }
    }
    const draw = (g, id, x = 0, y = 0) => {
      if (prepared[id]) { g.drawImage(prepared[id], x, y); return; }
      const f = input.atlas.tiles[id];
      g.drawImage(image, f.x, f.y, f.w, f.h, x, y, f.w, f.h); };
    // Sample actual exposed cave blocks, not soil/moss across the whole image.
    // Terrain stone uses these exact colors, not a synthetic warm tint.
    const reference = canvas(320, 208), rg = reference.getContext('2d');
    draw(rg, 'cave_entrance');
    const pixels = rg.getImageData(0, 0, 320, 208).data, stone = [];
    const luminance = (r, g, b) => r * 0.299 + g * 0.587 + b * 0.114;
    for (const rect of [{ x: 220, y: 30, w: 35, h: 28 }, { x: 235, y: 75, w: 36, h: 25 },
      { x: 250, y: 120, w: 32, h: 24 }, { x: 78, y: 100, w: 25, h: 24 }]) {
      for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) {
        const i = (y * 320 + x) * 4;
        const [r, g, b, a] = pixels.slice(i, i + 4), light = luminance(r, g, b);
        if (a > 220 && light > 45 && light < 235 && b >= r * 0.82 && g <= Math.max(r, b)) {
          stone.push({ color: [r, g, b], light });
        }
      }
    }
    stone.sort((a, b) => a.light - b.light);
    if (!input.modular && !stone.length) throw new Error('The selected cave-rock regions contain no usable stone pixels.');
    const palette = input.modular ? [] : Array.from({ length: 96 }, (_, i) => stone[Math.floor((stone.length - 1) * i / 95)].color);
    const harmonize = c => {
      const g = c.getContext('2d'), data = g.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < data.data.length; i += 4) {
        const [r, green, b, alpha] = data.data.slice(i, i + 4);
        // Exclude green moss and warm soil while lifting the cool gray stone.
        if (!alpha || b < green * 0.94 || green > r * 1.16 || r > b * 1.38) continue;
        const light = luminance(r, green, b);
        const target = [light * 1.08 + 14, light * 1.03 + 10, light * 1.10 + 17];
        let chosen = palette[0], error = Infinity;
        for (const color of palette) {
          const distance = color.reduce((sum, value, channel) => sum + (value - target[channel]) ** 2, 0);
          if (distance < error) { chosen = color; error = distance; }
        }
        data.data.set(chosen, i);
      }
      g.putImageData(data, 0, 0);
    };
    const groundId = (material, index = 0) => material === 'grass' ? `grass_0${index % 3 + 1}`
      : material === 'dirt' || material === 'road' ? `dirt_0${index % 2 + 1}` : `stone_0${index % 4 + 1}`;
    const plane = material => { const c = canvas(128, 96); draw(c.getContext('2d'), groundId(material)); return c; };
    const entries = Object.entries(input.terrain.frames);
    for (let i = 0; i < 4; i++) entries.push([`ground_rock_0${i + 1}`, { type: 'ground', terrain: 'rock', variant: i }]);
    for (const [transition, regions] of [['edge', ['n', 'e', 's', 'w']],
      ['outer_corner', ['ne', 'se', 'sw', 'nw']], ['inner_corner', ['ne', 'se', 'sw', 'nw']]]) {
      for (const secondaryRegion of regions) entries.push([`grass_rock_${transition}_${secondaryRegion}`,
        { type: 'transition', terrain: 'grass', secondaryTerrain: 'rock', secondaryRegion, transition }]);
    }
    const terrainCanvas = canvas(1024, Math.ceil(entries.length / 8) * 96), tg = terrainCanvas.getContext('2d');
    const frames = {};
    entries.forEach(([name, f], index) => {
      const c = canvas(128, 96), g = c.getContext('2d');
      const direct = f.type === 'cliff' ? `cliff_${f.terrain === 'grass' ? 'grass' : 'rock'}_${f.side}`
        : f.type === 'ground' ? groundId(f.terrain, f.variant ?? index)
        : !input.modular && f.terrain === 'grass' && f.secondaryTerrain === 'dirt' && f.transition === 'edge'
          ? `grass_dirt_edge_${f.secondaryRegion}` : null;
      if (direct && input.atlas.tiles[direct]) draw(g, direct);
      else if (f.type === 'transition') {
        g.drawImage(plane(f.terrain), 0, 0);
        const a = g.getImageData(0, 0, 128, 96), b = plane(f.secondaryTerrain).getContext('2d').getImageData(0, 0, 128, 96);
        for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
          const u = (x - 64) / 128 + (y - 32) / 64, v = -(x - 64) / 128 + (y - 32) / 64;
          const sides = { n: v < -0.23, e: u > 0.23, s: v > 0.23, w: u < -0.23 };
          const directions = [...f.secondaryRegion].map(side => sides[side]);
          const replace = f.transition === 'inner_corner' ? directions.every(Boolean) : directions.some(Boolean);
          const i = (y * 128 + x) * 4;
          if (replace && b.data[i + 3]) a.data.set(b.data.slice(i, i + 4), i);
        }
        g.putImageData(a, 0, 0);
      } else g.drawImage(oldGround, f.frame.x, f.frame.y, f.frame.w, f.frame.h, 0, 0, 128, 96);
      if (!input.modular) harmonize(c);
      const x = index % 8 * 128, y = Math.floor(index / 8) * 96;
      tg.drawImage(c, x, y);
      frames[name] = { ...f, frame: { x, y, w: 128, h: 96 }, anchor: { x: 64, y: 32 },
        sourceSize: { w: 128, h: 96 }, spriteSourceSize: { x: 0, y: 0, w: 128, h: 96 }, pivot: { x: 0.5, y: 1 / 3 } };
    });
    const propsCanvas = canvas(oldProps.width, oldProps.height), pg = propsCanvas.getContext('2d');
    pg.drawImage(oldProps, 0, 0);
    const props = structuredClone(input.props);
    for (const [alias, id] of [['tree_big_02', 'tree'], ['tree_small_01', 'tree'], ['bush_01', 'bush_small'],
      ['rock_medium_01', 'rock_single'], ['rock_cluster_01', 'rock_cluster']]) {
      const f = input.atlas.tiles[id], target = props.frames[alias];
      pg.clearRect(target.frame.x, target.frame.y, target.frame.w, target.frame.h);
      draw(pg, id, target.frame.x + target.anchor.x - f.anchor.x, target.frame.y + target.anchor.y - f.anchor.y);
      target.contentBounds = { x: target.anchor.x - f.anchor.x, y: target.anchor.y - f.anchor.y, w: f.w, h: f.h };
      target.sourceTile = id;
    }
    const cave = canvas(512, 512), entrance = input.atlas.tiles.cave_entrance;
    draw(cave.getContext('2d'), 'cave_entrance', 256 - entrance.anchor.x, 464 - entrance.anchor.y);
    const meta = { sourcePack: input.modular ? 'modular_cave_sheet' : 'cave_mountain_v2', tileWidth: 128, tileHeight: 64, heightStep: 32 };
    const terrain = { frames, meta: { ...input.terrain.meta, ...meta, image: 'cragmaw_terrain.png',
      size: { w: terrainCanvas.width, h: terrainCanvas.height }, cellWidth: 128, cellHeight: 96,
      adaptation: input.modular ? 'Supplied modular caps/wall faces/cave, normalized to local grid; original material colors, export-matte debris removed.'
        : 'Stone pixels mapped to 96 actual colors sampled from exposed cave blocks, excluding soil/moss; no beige tint.' } };
    props.meta = { ...props.meta, ...meta, image: 'cragmaw_props.png' };
    const architecture = { frames: { forest_cave_cave_mouth: { frame: { x: 0, y: 0, w: 512, h: 512 },
      anchor: { x: 256, y: 464 }, category: 'architecture', sourceTile: 'cave_entrance',
      contentBounds: { x: 256 - entrance.anchor.x, y: 464 - entrance.anchor.y, w: entrance.w, h: entrance.h } } },
      meta: { ...meta, image: 'cragmaw_architecture.png', size: { w: 512, h: 512 } } };
    const encoded = c => c.toDataURL('image/png').split(',')[1];
    return { terrain, props, architecture, images: { 'cragmaw_terrain.png': encoded(terrainCanvas),
      'cragmaw_props.png': encoded(propsCanvas), 'cragmaw_architecture.png': encoded(cave) } };
  }, input);
  for (const [name, bytes] of Object.entries(result.images)) await writeFile(new URL(name, output), Buffer.from(bytes, 'base64'));
  for (const key of ['terrain', 'props', 'architecture']) await writeFile(new URL(`cragmaw_${key}.json`, output), `${JSON.stringify(result[key], null, 2)}\n`);
  console.log('Generated M07 preview artwork from the selected supplied sheet. No tests run.');
} finally { await browser.close(); }
