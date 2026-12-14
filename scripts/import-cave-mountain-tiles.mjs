// Import the supplied pixels into M07's existing appearance. Originals stay intact.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const output = new URL('web/assets/tilesets/cragmaw-rock/', root);
if (existsSync(new URL('source/cave_mountain_v2/tiles.json', output))) {
  await import('./import-cave-mountain-v2.mjs');
  process.exit(0);
}
const source = new URL('source/cave_mountain_tiles/', output);
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const png = async url => `data:image/png;base64,${(await readFile(url)).toString('base64')}`;
const input = {
  supplied: await json(new URL('tiles.json', source)),
  suppliedImage: await png(new URL('tiles.png', source)),
  entrance: await json(new URL('cave_entrance.json', source)),
  entranceImage: await png(new URL('cave_entrance.png', source)),
  terrain: await json(new URL('web/assets/tilesets/forest/forest_terrain_v3.json', root)),
  terrainImage: await png(new URL('web/assets/tilesets/forest/forest_terrain_v3.png', root)),
  props: await json(new URL('web/assets/tilesets/forest/forest_props_v3.json', root)),
  propsImage: await png(new URL('web/assets/tilesets/forest/forest_props_v3.png', root)),
  actor: await json(new URL('web/assets/sprites/papafrita/map.json', root)),
  actorImage: await png(new URL('web/assets/sprites/papafrita/sheet.png', root)),
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.evaluate(async input => {
    const image = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
    const [supplied, entranceImage, oldGround, oldProps, actorImage] = await Promise.all([
      input.suppliedImage, input.entranceImage, input.terrainImage, input.propsImage, input.actorImage,
    ].map(image));
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').imageSmoothingEnabled = false; return c; };
    const bounds = (c, rect) => {
      const data = c.getContext('2d').getImageData(rect.x, rect.y, rect.w, rect.h).data;
      let minX = rect.w, minY = rect.h, maxX = -1, maxY = -1;
      for (let y = 0; y < rect.h; y++) for (let x = 0; x < rect.w; x++) if (data[(y * rect.w + x) * 4 + 3]) {
        minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      }
      return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
    };
    const diamond = g => { g.beginPath(); g.moveTo(64, 0); g.lineTo(128, 32);
      g.lineTo(64, 64); g.lineTo(0, 32); g.closePath(); };
    const raw = id => input.supplied.tiles[id];
    const blit = (g, id, fullCap = false) => {
      const f = raw(id), scale = 128 / f.w;
      const anchorY = fullCap ? f.w / 4 : Math.min(f.anchor.y, f.w / 4);
      g.drawImage(supplied, f.x, f.y, f.w, f.h,
        Math.round(64 - f.anchor.x * scale), 32 - anchorY * scale, 128, f.h * scale);
    };
    const plane = (material, variant = 0) => {
      const c = canvas(128, 128), g = c.getContext('2d');
      const fallback = Object.values(input.terrain.frames).find(f => f.type === 'ground' &&
        f.terrain === (material === 'rock' ? 'stone' : material)) ?? Object.values(input.terrain.frames)[0];
      g.drawImage(oldGround, fallback.frame.x, fallback.frame.y, 128, 96, 0, 0, 128, 96);
      g.save(); diamond(g); g.clip();
      const id = material === 'grass' ? `grass_cliff_0${[1, 3, 5, 6][variant % 4]}`
        : material === 'dirt' || material === 'road' ? `transition_dirt_0${variant % 2 + 1}` : 'transition_rock_01';
      blit(g, id); g.restore(); return c;
    };
    const cap = variant => {
      const c = plane('rock'), g = c.getContext('2d');
      blit(g, `rock_top_0${[1, 2, 3, 4, 7, 8][variant % 6]}`, true); return c;
    };
    const wall = (material, side) => {
      const id = material === 'rock' ? side === 'left' ? 'cliff_wall_02' : 'cliff_wall_01'
        : material === 'grass' ? 'grass_cliff_01' : 'rock_grass_cliff_01';
      const f = raw(id), crop = canvas(f.w, f.h), cg = crop.getContext('2d');
      cg.drawImage(supplied, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      const pixels = cg.getImageData(0, 0, f.w, f.h).data;
      const columns = Array.from({ length: f.w }, (_, x) => {
        let top = 0, bottom = f.h - 1;
        while (top < bottom && pixels[(top * f.w + x) * 4 + 3] < 48) top++;
        while (bottom > top && pixels[(bottom * f.w + x) * 4 + 3] < 48) bottom--;
        return { top, bottom };
      });
      const c = canvas(128, 128), g = c.getContext('2d'), out = g.createImageData(128, 128);
      for (let y = 32; y < 96; y++) for (let x = 0; x < 128; x++) {
        const u = side === 'left' ? (x + 0.5) / 64 : (127.5 - x) / 64;
        const v = (y + 0.5 - 32 - u * 32) / 32;
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        const fraction = material === 'rock'
          ? side === 'left' ? 0.08 + u * 0.84 : 0.92 - u * 0.84
          : side === 'left' ? 0.06 + u * 0.41 : 0.94 - u * 0.41;
        const sx = Math.round(fraction * (f.w - 1)), column = columns[sx];
        const top = column.top + (column.bottom - column.top) * (material === 'rock' ? 0.03 : 0.46);
        const sy = Math.round(top + (column.bottom - top) * v), index = (sy * f.w + sx) * 4;
        out.data.set(pixels.slice(index, index + 4), (y * 128 + x) * 4);
      }
      g.putImageData(out, 0, 0); return c;
    };
    const join = frame => {
      const base = plane(frame.terrain), secondary = plane(frame.secondaryTerrain);
      const g = base.getContext('2d'), a = g.getImageData(0, 0, 128, 128), b = secondary.getContext('2d').getImageData(0, 0, 128, 128);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
        const u = (x - 64) / 128 + (y - 32) / 64, v = -(x - 64) / 128 + (y - 32) / 64;
        const edge = 0.23 + Math.sin(x * 0.19 + y * 0.31) * 0.025;
        const directions = { n: v < -edge, e: u > edge, s: v > edge, w: u < -edge };
        const tests = [...frame.secondaryRegion].map(direction => directions[direction]);
        const replace = frame.transition === 'inner_corner' ? tests.every(Boolean) : tests.some(Boolean);
        const index = (y * 128 + x) * 4;
        if (replace && b.data[index + 3]) a.data.set(b.data.slice(index, index + 4), index);
      }
      g.putImageData(a, 0, 0); return base;
    };

    const entries = Object.entries(input.terrain.frames);
    for (let index = 0; index < 6; index++) entries.push([`ground_rock_0${index + 1}`, { type: 'ground', terrain: 'rock', variant: index }]);
    for (const [transition, regions] of [['edge', ['n', 'e', 's', 'w']],
      ['outer_corner', ['ne', 'se', 'sw', 'nw']], ['inner_corner', ['ne', 'se', 'sw', 'nw']]]) {
      for (const secondaryRegion of regions) entries.push([`grass_rock_${transition}_${secondaryRegion}`,
        { type: 'transition', terrain: 'grass', secondaryTerrain: 'rock', secondaryRegion, transition }]);
    }
    const terrainCanvas = canvas(1024, Math.ceil(entries.length / 8) * 128), terrainContext = terrainCanvas.getContext('2d');
    const frames = {};
    entries.forEach(([name, f], index) => {
      const picture = f.type === 'cliff' ? wall(f.terrain, f.side) : f.type === 'transition' ? join(f)
        : f.terrain === 'rock' ? cap(f.variant) : plane(f.terrain, index);
      const x = index % 8 * 128, y = Math.floor(index / 8) * 128;
      terrainContext.drawImage(picture, x, y);
      frames[name] = { ...f, frame: { x, y, w: 128, h: 128 }, anchor: { x: 64, y: 32 },
        sourceSize: { w: 128, h: 128 }, spriteSourceSize: { x: 0, y: 0, w: 128, h: 128 }, pivot: { x: 0.5, y: 0.25 } };
    });
    const terrain = { frames, meta: { ...input.terrain.meta, image: 'cragmaw_terrain.png',
      size: { w: terrainCanvas.width, h: terrainCanvas.height }, sourcePack: 'cave_mountain_tiles',
      cellWidth: 128, cellHeight: 128,
      notes: 'Supplied pixels normalized to 128x64 / 32px rise; estimated native anchors adapted locally. No palette or contrast filters.' } };

    const propsCanvas = canvas(oldProps.width, oldProps.height), pg = propsCanvas.getContext('2d');
    pg.drawImage(oldProps, 0, 0); const props = structuredClone(input.props);
    for (const [alias, id] of [['tree_big_02', 'tree'], ['tree_small_01', 'tree'], ['bush_01', 'bush_small'],
      ['rock_medium_01', 'rock_single'], ['rock_cluster_01', 'rock_cluster']]) {
      const target = props.frames[alias], f = raw(id), footprint = target.contentBounds;
      const scale = Math.min(footprint.w / f.w, footprint.h / f.h);
      pg.clearRect(target.frame.x, target.frame.y, target.frame.w, target.frame.h);
      pg.drawImage(supplied, f.x, f.y, f.w, f.h,
        target.frame.x + target.anchor.x - f.anchor.x * scale,
        target.frame.y + target.anchor.y - f.anchor.y * scale, f.w * scale, f.h * scale);
      target.sourceTile = id;
      target.contentBounds = bounds(propsCanvas, target.frame);
    }
    props.meta = { ...props.meta, image: 'cragmaw_props.png', sourcePack: 'cave_mountain_tiles' };
    const cave = canvas(512, 512), cg = cave.getContext('2d'), entrance = input.entrance.tiles.cave_entrance;
    cg.drawImage(entranceImage, 256 - entrance.anchor.x, 464 - entrance.anchor.y);
    const architecture = { frames: { forest_cave_cave_mouth: {
      frame: { x: 0, y: 0, w: 512, h: 512 }, anchor: { x: 256, y: 464 },
      contentBounds: bounds(cave, { x: 0, y: 0, w: 512, h: 512 }),
      category: 'architecture', sourceTile: 'cave_entrance',
    } }, meta: { image: 'cragmaw_architecture.png', size: { w: 512, h: 512 },
      tileWidth: 128, tileHeight: 64, sourcePack: 'cave_mountain_tiles',
      notes: 'Supplied 397x258 opening placed without resizing or color filtering; source anchor (198,235).' } };

    const preview = canvas(1440, 800), g = preview.getContext('2d');
    g.fillStyle = '#15121c'; g.fillRect(0, 0, 1440, 800); g.fillStyle = '#e3c9a4'; g.font = '18px monospace';
    g.fillText('Supplied cave_mountain_tiles — local grid adaptation; original colors and actors', 24, 30);
    for (let index = 0; index < 6; index++) {
      const f = frames[`ground_rock_0${index + 1}`], x = 100 + index * 165;
      g.drawImage(terrainCanvas, f.frame.x, f.frame.y, 128, 128, x - 64, 90, 128, 128);
      g.fillText(`rock ${index + 1}`, x - 32, 240);
    }
    for (const [index, name] of ['cliff_grass_left', 'cliff_grass_right', 'cliff_rock_left', 'cliff_rock_right'].entries()) {
      const f = frames[name]; g.drawImage(terrainCanvas, f.frame.x, f.frame.y, 128, 128, 55 + index * 170, 320, 128, 128);
      g.fillText(name.replace('cliff_', ''), 40 + index * 170, 470);
    }
    g.drawImage(cave, 0, 0, 512, 512, 800, 130, 512, 512);
    const a = input.actor, index = a.animations.idle.indices[0], scale = 0.52;
    g.drawImage(actorImage, index % a.columns * a.frameWidth, Math.floor(index / a.columns) * a.frameHeight,
      a.frameWidth, a.frameHeight, 1000 - a.anchorPixels.x * scale, 610 - a.anchorPixels.y * scale,
      a.frameWidth * scale, a.frameHeight * scale);
    g.fillText('Native supplied opening / unchanged actor at battle scale', 770, 700);
    const encoded = c => c.toDataURL('image/png').split(',')[1];
    return { terrain, props, architecture, images: {
      'cragmaw_terrain.png': encoded(terrainCanvas), 'cragmaw_props.png': encoded(propsCanvas),
      'cragmaw_architecture.png': encoded(cave), 'authoring-preview.png': encoded(preview),
    } };
  }, input);
  for (const [name, bytes] of Object.entries(result.images)) await writeFile(new URL(name, output), Buffer.from(bytes, 'base64'));
  for (const [name, descriptor] of [['cragmaw_terrain.json', result.terrain],
    ['cragmaw_props.json', result.props], ['cragmaw_architecture.json', result.architecture]]) {
    await writeFile(new URL(name, output), `${JSON.stringify(descriptor, null, 2)}\n`);
  }
  console.log('Imported supplied cave_mountain_tiles for M07 visual preview; no tests run.');
} finally { await browser.close(); }
