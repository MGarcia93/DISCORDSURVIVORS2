// M07-only derivatives. Supplied atlases and actor sheets are read-only inputs.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const output = new URL('web/assets/tilesets/cragmaw-rock/', root);
if (existsSync(new URL('source/cave_mountain_tiles/tiles.json', output))) {
  await import('./import-cave-mountain-tiles.mjs');
  process.exit(0);
}
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const png = async path => `data:image/png;base64,${(await readFile(new URL(path, root))).toString('base64')}`;
const inputs = {
  terrain: await json('web/assets/tilesets/forest/forest_terrain_v3.json'),
  architecture: await json('web/assets/tilesets/architecture/ds2_architecture.json'),
  terrainImage: await png('web/assets/tilesets/forest/forest_terrain_v3.png'),
  stoneImage: await png('web/assets/tilesets/cave/cave_terrain.png'),
  caveImage: await png('web/assets/tilesets/architecture/ds2_architecture.png'),
  actorImage: await png('web/assets/sprites/papafrita/sheet.png'),
  actor: await json('web/assets/sprites/papafrita/map.json'),
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.evaluate(async input => {
    const image = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
    const [groundImage, stoneImage, caveImage, actorImage] = await Promise.all([
      input.terrainImage, input.stoneImage, input.caveImage, input.actorImage,
    ].map(image));
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const rgb = (data, x, y, width) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];
    const clamp = n => Math.max(0, Math.min(255, Math.round(n)));
    const texture = canvas(128, 64), tg = texture.getContext('2d');
    // Small native-resolution natural cliff patch, not a whole boulder picture.
    tg.drawImage(caveImage, 248, 796, 128, 64, 0, 0, 128, 64);
    const rock = tg.getImageData(0, 0, 128, 64).data;
    const sample = (u, v, seed = 0) => {
      const x = seed * 20 + Math.floor(u * 63);
      const y = 8 + Math.floor(v * 32) + seed % 2 * 6;
      const pixel = rgb(rock, x, y, 128);
      return pixel[3] > 180 ? pixel.slice(0, 3) : [116, 111, 108];
    };
    const tile = (kind, side = 'left', seed = 0) => {
      const c = canvas(128, 96), g = c.getContext('2d'), data = g.createImageData(128, 96);
      if (kind === 'ground') {
        // The cave kit already supplies compatible fine stone grain. Keep it
        // native-sized instead of synthesizing large geometric polygon patches.
        g.save();
        if (seed >= 3) { g.translate(128, 0); g.scale(-1, 1); }
        g.drawImage(stoneImage, seed % 3 * 128, 0, 128, 96, 0, 0, 128, 96);
        g.restore(); return c;
      }
      for (let y = 0; y < 96; y++) for (let x = 0; x < 128; x++) {
          const u = side === 'left' ? (x + 0.5) / 64 : (127.5 - x) / 64;
          const v = (y + 0.5 - 32 - u * 32) / 32;
          if (u < 0 || u > 1 || v < 0 || v > 1) continue;
          let color = sample(u, v, seed);
          const facet = Math.floor((u + 0.015 * Math.sin(v * 6 + seed)) * 3);
          const shade = (side === 'left' ? 0.88 : 0.99) + (facet % 3 - 1) * 0.035 - v * 0.05;
          color = color.map(channel => clamp(channel * shade));
          // Keep the source rock's fractures; synthetic full-height strokes
          // would make adjacent modules read as fence posts.
          const lip = 0.075 + 0.028 * Math.sin(u * 26 + seed);
          if (v < lip && kind === 'grass') color = [78 + facet * 4, 89 + facet * 4, 43 + facet * 2];
          if (v < lip && kind === 'dirt') color = [137 + facet * 2, 102 + facet * 2, 66 + facet];
        const index = (y * 128 + x) * 4;
        data.data.set([...color, 255], index);
      }
      g.putImageData(data, 0, 0); return c;
    };

    const terrain = structuredClone(input.terrain);
    const atlas = canvas(1024, 768), out = atlas.getContext('2d');
    out.drawImage(groundImage, 0, 0);
    for (const [name, frame] of Object.entries(terrain.frames)) if (frame.type === 'cliff') {
      const { x, y } = frame.frame;
      out.clearRect(x, y, 128, 96);
      out.drawImage(tile(frame.terrain, frame.side, frame.terrain === 'grass' ? 1 : frame.terrain === 'dirt' ? 2 : 3), x, y);
    }
    const rockTops = Array.from({ length: 6 }, (_, index) => tile('ground', 'left', index));
    let next = 0;
    const add = (name, picture, fields) => {
      const x = next % 8 * 128, y = 480 + Math.floor(next / 8) * 96; next++;
      out.drawImage(picture, x, y);
      terrain.frames[name] = { frame: { x, y, w: 128, h: 96 }, anchor: { x: 64, y: 32 }, ...fields };
    };
    rockTops.forEach((picture, index) => add(`ground_rock_0${index + 1}`, picture, { type: 'ground', terrain: 'rock' }));
    const grass = Object.values(input.terrain.frames).find(frame => frame.type === 'ground' && frame.terrain === 'grass');
    for (const [transition, regions] of [
      ['edge', ['n', 'e', 's', 'w']], ['outer_corner', ['ne', 'se', 'sw', 'nw']],
      ['inner_corner', ['ne', 'se', 'sw', 'nw']],
    ]) for (const region of regions) {
      const picture = canvas(128, 96), g = picture.getContext('2d');
      g.drawImage(groundImage, grass.frame.x, grass.frame.y, 128, 96, 0, 0, 128, 96);
      const pixels = g.getImageData(0, 0, 128, 96), stone = rockTops[0].getContext('2d').getImageData(0, 0, 128, 96).data;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
        const index = (y * 128 + x) * 4;
        if (!stone[index + 3]) continue;
        const u = (x - 64) / 128 + (y - 32) / 64, v = -(x - 64) / 128 + (y - 32) / 64;
        const border = 0.22 + Math.sin(x * 0.19 + y * 0.31) * 0.035;
        const sides = { n: v < -border, e: u > border, s: v > border, w: u < -border };
        const tests = [...region].map(direction => sides[direction]);
        if (transition === 'inner_corner' ? tests.every(Boolean) : tests.some(Boolean)) {
          pixels.data.set(stone.slice(index, index + 4), index);
        }
      }
      g.putImageData(pixels, 0, 0);
      add(`grass_rock_${transition}_${region}`, picture,
        { type: 'transition', terrain: 'grass', secondaryTerrain: 'rock', secondaryRegion: region, transition });
    }
    terrain.meta = { ...terrain.meta, image: 'cragmaw_terrain.png', size: { w: 1024, h: 768 },
      provenance: 'M07 derivative: forest ground, native cave-stone surfaces and small natural forest-cliff texture patches; original atlases unchanged.',
      assembly: 'Corners combine left/right faces. Ascending access uses actual adjacent cells at successive elevations.' };

    // Retain the cave silhouette/anchors at native resolution; recover hard local
    // detail with a bounded palette and contrast, not a scaled-up replacement image.
    const source = canvas(512, 512), sg = source.getContext('2d');
    sg.drawImage(caveImage, 1536, 512, 512, 512, 0, 0, 512, 512);
    const raw = sg.getImageData(0, 0, 512, 512), bins = new Map();
    for (let i = 0; i < raw.data.length; i += 16) if (raw.data[i + 3] > 200) {
      const key = [0, 1, 2].map(offset => Math.min(255, Math.floor(raw.data[i + offset] / 12) * 12 + 6)).join(',');
      bins.set(key, (bins.get(key) ?? 0) + 1);
    }
    // Preserve dark cave detail as well as moss/highlights; a frequency-only
    // palette would spend most entries on green and posterize the cave shadow.
    const buckets = Array.from({ length: 8 }, () => []);
    for (const [key, count] of bins) {
      const color = key.split(',').map(Number);
      const luminance = color[0] * 0.299 + color[1] * 0.587 + color[2] * 0.114;
      buckets[Math.min(7, Math.floor(luminance / 32))].push({ key, count, color });
    }
    const palette = buckets.flatMap(bucket => bucket.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
      .slice(0, 32).map(entry => entry.color));
    const nearest = color => {
      let best = palette[0], error = Infinity;
      for (const candidate of palette) {
        const distance = color.reduce((sum, channel, index) => sum + (channel - candidate[index]) ** 2, 0);
        if (distance < error) { best = candidate; error = distance; }
      }
      return best;
    };
    const cave = canvas(512, 512), cg = cave.getContext('2d'), sharp = cg.createImageData(512, 512);
    for (let y = 1; y < 511; y++) for (let x = 1; x < 511; x++) {
      const i = (y * 512 + x) * 4;
      if (raw.data[i + 3] < 128) continue;
      const neighbors = [i - 4, i + 4, i - 512 * 4, i + 512 * 4];
      const color = [0, 1, 2].map(channel => {
        const average = neighbors.reduce((sum, neighbor) => sum + raw.data[neighbor + channel], 0) / 4;
        return clamp(raw.data[i + channel] + (raw.data[i + channel] - average) * 0.45);
      });
      if (neighbors.some(neighbor => raw.data[neighbor + 3] < 128)) {
        color.forEach((channel, index) => { color[index] = clamp(channel * 0.7); });
      }
      sharp.data.set([...nearest(color), 255], i);
    }
    cg.putImageData(sharp, 0, 0);
    const architecture = { frames: Object.fromEntries(Object.entries(input.architecture.frames)
      .filter(([name]) => name === 'forest_cave_cave_mouth').map(([name, frame]) => [name,
        { ...frame, frame: { ...frame.frame, x: 0, y: 0 } }])),
      meta: { ...input.architecture.meta, image: 'cragmaw_architecture.png', size: { w: 512, h: 512 },
        provenance: `Native-resolution M07 derivative of the supplied cave opening; ${palette.length}-color luminance-balanced palette and local edge contrast, no resizing. Mountain masses use modular terrain instead.` } };

    // Authoring proof: modular corners/height joins and unchanged approved actor.
    const preview = canvas(1440, 850), g = preview.getContext('2d');
    g.fillStyle = '#15121c'; g.fillRect(0, 0, 1440, 850); g.imageSmoothingEnabled = false;
    g.fillStyle = '#e3c9a4'; g.font = '18px monospace';
    g.fillText('M07 natural-rock modules — 128x64 ground, 32px rise; original actors unchanged', 24, 30);
    const draw = (name, x, y) => {
      const f = terrain.frames[name], a = f.anchor ?? { x: 64, y: 32 };
      g.drawImage(atlas, f.frame.x, f.frame.y, f.frame.w, f.frame.h, x - a.x, y - a.y, f.frame.w, f.frame.h);
    };
    for (const [index, name] of ['cliff_grass_left', 'cliff_grass_right', 'cliff_rock_left', 'cliff_rock_right'].entries()) {
      draw(name, 100 + index * 170, 100); g.fillText(name.replace('cliff_', ''), 32 + index * 170, 190);
    }
    for (const [index, name] of Object.keys(terrain.frames).filter(name => name.startsWith('grass_rock_edge_')).entries()) {
      draw(name, 100 + index * 170, 280); g.fillText(name.slice(-1), 90 + index * 170, 340);
    }
    const cells = [{ x: 0, y: 0, h: 2 }, { x: 1, y: 0, h: 2 }, { x: 0, y: 1, h: 1 },
      { x: 1, y: 1, h: 1 }, { x: 2, y: 1, h: 0 }, { x: 1, y: 2, h: 0 }];
    for (const c of cells.sort((a, b) => a.x + a.y - b.x - b.y)) {
      const x = 300 + (c.x - c.y) * 64, y = 500 + (c.x + c.y) * 32 - c.h * 32;
      for (const [side, dx, dy] of [['left', 0, 1], ['right', 1, 0]]) {
        const front = cells.find(n => n.x === c.x + dx && n.y === c.y + dy);
        for (let level = 0; level < c.h - (front?.h ?? -1); level++) draw(`cliff_${level ? 'rock' : 'grass'}_${side}`, x, y + level * 32);
      }
      g.drawImage(groundImage, grass.frame.x, grass.frame.y, 128, 96, x - 64, y - 32, 128, 96);
    }
    g.fillText('Corners and ascent are joined real-cell modules, not a walkable prop image.', 24, 720);
    const f = architecture.frames.forest_cave_cave_mouth;
    g.drawImage(cave, f.frame.x, f.frame.y, 512, 512, 1040 - 256, 550 - 464, 512, 512);
    const actor = input.actor, index = actor.animations.idle.indices[0], scale = 0.52;
    g.drawImage(actorImage, index % actor.columns * actor.frameWidth, Math.floor(index / actor.columns) * actor.frameHeight,
      actor.frameWidth, actor.frameHeight, 1000 - actor.anchorPixels.x * scale, 570 - actor.anchorPixels.y * scale,
      actor.frameWidth * scale, actor.frameHeight * scale);
    g.fillText('Derived cave mouth / actor at battle scale 0.52', 790, 640);
    return { terrain, architecture, terrainPng: atlas.toDataURL('image/png').split(',')[1],
      cavePng: cave.toDataURL('image/png').split(',')[1], previewPng: preview.toDataURL('image/png').split(',')[1] };
  }, inputs);
  await mkdir(output, { recursive: true });
  for (const [name, bytes] of [['cragmaw_terrain.png', result.terrainPng],
    ['cragmaw_architecture.png', result.cavePng], ['authoring-preview.png', result.previewPng]]) {
    await writeFile(new URL(name, output), Buffer.from(bytes, 'base64'));
  }
  for (const [name, descriptor] of [['cragmaw_terrain.json', result.terrain], ['cragmaw_architecture.json', result.architecture]]) {
    await writeFile(new URL(name, output), `${JSON.stringify(descriptor, null, 2)}\n`);
  }
  console.log(`M07 rock kit written to ${fileURLToPath(output)} (original atlases unchanged).`);
} finally { await browser.close(); }
