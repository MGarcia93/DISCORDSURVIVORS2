// Optional offline asset authoring; uses the project's installed browser, not a runtime dependency.
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const source = new URL('web/assets/tilesets/dungeon/', root);
const output = new URL('web/assets/tilesets/climbable-building/', root);
const terrain = JSON.parse(await readFile(new URL('dungeon_terrain.json', source), 'utf8'));
const props = JSON.parse(await readFile(new URL('dungeon_props.json', source), 'utf8'));
const image = async (name) => `data:image/png;base64,${(await readFile(new URL(name, source))).toString('base64')}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const images = await page.evaluate(async ({ terrainImage, propsImage, terrain, props }) => {
    const load = async (url) => {
      const img = new Image(); img.src = url; await img.decode(); return img;
    };
    const canvas = (width, height) => {
      const element = document.createElement('canvas'); element.width = width; element.height = height;
      const ctx = element.getContext('2d'); ctx.imageSmoothingEnabled = false;
      return { element, ctx };
    };
    const polygon = (ctx, points, fill) => {
      ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    const stone = canvas(1024, 608);
    stone.ctx.drawImage(await load(terrainImage), 0, 0);
    // Continuous ashlar courses: no heavy outline repeated at each vertical tile seam.
    const masonry = (frame, side, cornice = false) => {
      const ctx = stone.ctx;
      ctx.clearRect(frame.x, frame.y, frame.w, frame.h);
      ctx.save(); ctx.translate(frame.x, frame.y);
      if (side === 'left') ctx.transform(1, 0.5, 0, 1, 0, 32);
      else ctx.transform(1, -0.5, 0, 1, 64, 64);
      ctx.beginPath(); ctx.rect(0, 0, 64, 32); ctx.clip();
      ctx.fillStyle = side === 'left' ? '#494051' : '#332f40'; ctx.fillRect(0, 0, 64, 32);
      const palette = side === 'left' ? ['#706275', '#75677a', '#695d70'] : ['#554b60', '#5a4f65', '#50485b'];
      for (let row = 0; row < 4; row++) {
        for (let brick = -1; brick < 5; brick++) {
          const x = brick * 16 + (row % 2) * 8;
          ctx.fillStyle = palette[((row + brick) % 3 + 3) % 3]; ctx.fillRect(x + 1, row * 8 + 1, 15, 7);
          ctx.fillStyle = side === 'left' ? '#817285' : '#665b71'; ctx.fillRect(x + 1, row * 8 + 1, 15, 1);
          ctx.fillStyle = side === 'left' ? '#62586b' : '#484153'; ctx.fillRect(x + 5, row * 8 + 5, 3, 1);
        }
      }
      if (cornice) {
        ctx.fillStyle = side === 'left' ? '#b1a08f' : '#8d7d78'; ctx.fillRect(0, 0, 64, 4);
        ctx.fillStyle = '#302a39'; ctx.fillRect(0, 4, 64, 2);
      }
      ctx.restore();
    };
    for (const side of ['left', 'right']) {
      for (const material of ['flagstone', 'cracked', 'rock']) masonry(terrain.frames[`cliff_${material}_${side}`].frame, side);
      masonry({ x: side === 'left' ? 128 : 256, y: 480, w: 128, h: 96 }, side, true);
    }
    // Four treads per logical step. Their midpoint remains at the actor's true cell height.
    const ctx = stone.ctx; ctx.save(); ctx.translate(0, 480);
    const point = (u, v, drop) => [64 + (u - v) * 64, 48 + (u + v) * 32 + drop];
    for (let step = 0; step < 4; step++) {
      const v = -0.5 + step / 4, next = v + 0.25, drop = (step - 2) * 8;
      polygon(ctx, [point(0.5, v, drop), point(0.5, next, drop), point(0.5, next, 32), point(0.5, v, 32)], '#504757');
      polygon(ctx, [point(-0.5, v, drop), point(0.5, v, drop), point(0.5, next, drop), point(-0.5, next, drop)], '#a29590');
      // Small deterministic chips retain the supplied tiles' pixel-art grain.
      for (let chip = 0; chip < 18; chip++) {
        const u = -0.46 + ((chip * 7 + step * 3) % 19) / 20;
        const vv = v + 0.03 + ((chip * 3) % 7) / 40;
        const [x, y] = point(u, vv, drop);
        ctx.fillStyle = chip % 2 ? '#968888' : '#ad9f96';
        ctx.fillRect(Math.round(x), Math.round(y), 2, 1);
      }
      polygon(ctx, [point(-0.5, next, drop), point(0.5, next, drop), point(0.5, next, drop + 8), point(-0.5, next, drop + 8)], '#695d6b');
      ctx.beginPath(); ctx.moveTo(...point(-0.5, next, drop)); ctx.lineTo(...point(0.5, next, drop));
      ctx.strokeStyle = '#c0b3a2'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();

    const details = canvas(256, 160);
    const originalProps = await load(propsImage);
    const detail = (name, offset, width, height, base) => {
      const sprite = props.frames[name], f = sprite.frame, bounds = sprite.contentBounds, ctx = details.ctx;
      ctx.save();
      // South facade: +x projects down-right with a slope of exactly 1/2.
      ctx.transform(1, 0.5, 0, 1, offset + 64 - width / 2, base - height - width / 4);
      ctx.drawImage(originalProps, f.x + bounds.x, f.y + bounds.y, bounds.w, bounds.h, 0, 0, width, height);
      ctx.restore();
    };
    detail('wooden_door_01', 0, 72, 84, 144);
    detail('castle_banner_01', 128, 26, 44, 144);
    return { terrain: stone.element.toDataURL('image/png'), props: details.element.toDataURL('image/png') };
  }, { terrainImage: await image('dungeon_terrain.png'), propsImage: await image('dungeon_props.png'), terrain, props });
  terrain.frames.stairs_north = { frame: { x: 0, y: 480, w: 128, h: 128 }, anchor: { x: 64, y: 48 }, type: 'ground', terrain: 'stairs' };
  // These ground transitions ignore height and otherwise paint roof wood onto the courtyard.
  for (const name of Object.keys(terrain.frames)) {
    if (name.startsWith('cracked_wood_')) delete terrain.frames[name];
  }
  for (const [side, x] of [['left', 128], ['right', 256]]) {
    terrain.frames[`cliff_wood_${side}`] = { frame: { x, y: 480, w: 128, h: 96 }, anchor: { x: 64, y: 32 }, type: 'cliff', terrain: 'wood', side };
  }
  terrain.meta = { ...terrain.meta, image: 'building_terrain.png', size: { w: 1024, h: 608 },
    notes: 'Fixture-only masonry, roof cornice and four-tread northward stair tiles. Geometry unchanged.' };
  const details = { frames: {
    wooden_door_01: { frame: { x: 0, y: 0, w: 128, h: 160 }, anchor: { x: 32, y: 160 }, type: 'prop' },
    castle_banner_01: { frame: { x: 128, y: 0, w: 128, h: 160 }, anchor: { x: 32, y: 224 }, type: 'prop' },
  }, meta: { image: 'building_props.png', size: { w: 256, h: 160 },
    notes: 'Existing approved dungeon door/banner, reduced and baked onto the south isometric facade.' } };
  await mkdir(output, { recursive: true });
  for (const [kind, descriptor] of [['terrain', terrain], ['props', details]]) {
    await writeFile(new URL(`building_${kind}.png`, output), Buffer.from(images[kind].split(',')[1], 'base64'));
    await writeFile(new URL(`building_${kind}.json`, output), `${JSON.stringify(descriptor, null, 2)}\n`);
  }
} finally {
  await browser.close();
}
