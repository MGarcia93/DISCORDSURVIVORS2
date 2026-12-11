// Isolated, deterministic environment art. Never writes into existing atlases.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const output = fileURLToPath(new URL('../web/assets/tilesets/expansion-props/', import.meta.url));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.evaluate(() => {
    const ids = ['waterwheel_x', 'waterwheel_y', 'bunk_x', 'bunk_y', 'bridge_deck',
      'bridge_arch_x', 'bridge_arch_y', 'bridge_parapet_x', 'bridge_parapet_y'];
    const atlas = document.createElement('canvas'); atlas.width = 1536; atlas.height = 1536;
    const out = atlas.getContext('2d'); out.imageSmoothingEnabled = false;
    const frames = {};
    for (const [index, id] of ids.entries()) {
      const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
      const g = canvas.getContext('2d'); g.lineJoin = 'bevel';
      let seed = 90210 + index;
      const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const axis = id.endsWith('_y') ? 'y' : 'x';
      const p = (u, v, z = 0) => {
        if (id.startsWith('bunk')) u -= 0.5; // Align the two-cell bed to cells -1 and 0.
        const x = axis === 'y' ? v : u, y = axis === 'y' ? u : v;
        return [256 + (x - y) * 64, 320 + (x + y) * 32 - z];
      };
      const path = (points) => { g.beginPath(); points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
      const polygon = (points, fill, grain = true) => {
        path(points); g.fillStyle = fill; g.fill();
        if (grain) {
          g.save(); g.clip();
          const xs = points.map(a => a[0]), ys = points.map(a => a[1]);
          const left = Math.min(...xs), top = Math.min(...ys), w = Math.max(...xs) - left, h = Math.max(...ys) - top;
          for (let i = 0; i < w * h / 30; i++) {
            g.fillStyle = random() > 0.5 ? '#f1d8b92b' : '#211c322e';
            g.fillRect(Math.floor((left + random() * w) / 2) * 2, Math.floor((top + random() * h) / 2) * 2, 2 + Math.floor(random() * 3) * 2, 2);
          }
          g.restore();
        }
        path(points); g.strokeStyle = '#231d2c'; g.lineWidth = 2; g.stroke();
      };
      const line = (a, b, color = '#c39861', width = 2) => {
        g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      };
      const wood = ['#b7804f', '#6a4539', '#86563e'];
      const stone = ['#ada79c', '#655e70', '#827c87'];
      const box = (u0, v0, u1, v1, z0, z1, palette = wood) => {
        polygon([p(u0, v1, z0), p(u1, v1, z0), p(u1, v1, z1), p(u0, v1, z1)], palette[1]);
        polygon([p(u1, v0, z0), p(u1, v1, z0), p(u1, v1, z1), p(u1, v0, z1)], palette[2]);
        polygon([p(u0, v0, z1), p(u1, v0, z1), p(u1, v1, z1), p(u0, v1, z1)], palette[0]);
      };
      const bolt = (at, radius = 3) => {
        g.fillStyle = '#2c2935'; g.beginPath(); g.arc(...at, radius + 1, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#b4aaa1'; g.fillRect(at[0] - radius / 2, at[1] - radius / 2, radius, radius);
      };
      if (id.startsWith('waterwheel')) {
        // Wheel plane follows a world axis; the rim is not a rotated screen-space ellipse.
        box(-1.35, -0.45, 1.35, 0.5, -8, 10, stone);
        for (const u of [-1.15, 1.02]) box(u, -0.3, u + 0.18, 0.35, 10, 158);
        box(-1.28, -0.3, 1.28, 0.35, 146, 165);
        const rim = (r, depth, a) => p(Math.cos(a) * r * 1.85, depth, 150 + Math.sin(a) * r * 128);
        const ring = (depth, color) => {
          const points = Array.from({ length: 48 }, (_, i) => rim(1, depth, i * Math.PI / 24));
          path(points); g.fillStyle = color;
          const inner = Array.from({ length: 48 }, (_, i) => rim(0.78, depth, -i * Math.PI / 24));
          g.moveTo(...inner[0]); inner.slice(1).forEach(a => g.lineTo(...a)); g.closePath(); g.fill('evenodd');
          for (const r of [1, 0.78]) {
            path(Array.from({ length: 48 }, (_, i) => rim(r, depth, i * Math.PI / 24)));
            g.strokeStyle = '#302636'; g.lineWidth = r === 1 ? 6 : 3; g.stroke();
          }
        };
        ring(-0.25, '#604638');
        for (let i = 0; i < 16; i++) {
          const a = i * Math.PI / 8;
          polygon([rim(1.03, -0.25, a - 0.075), rim(1.03, 0.28, a - 0.075),
            rim(1.03, 0.28, a + 0.075), rim(1.03, -0.25, a + 0.075)], i % 2 ? '#8b603e' : '#b08350');
        }
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          polygon([rim(0.13, 0.28, a - 0.3), rim(0.83, 0.28, a - 0.055),
            rim(0.83, 0.28, a + 0.055), rim(0.13, 0.28, a + 0.3)], '#a87546');
          line(rim(0.23, 0.28, a), rim(0.75, 0.28, a), '#d5a46d', 2);
        }
        ring(0.28, '#a57748');
        for (let i = 0; i < 16; i++) {
          const a = i * Math.PI / 8;
          line(rim(0.8, 0.28, a), rim(0.99, 0.28, a), '#4b3840', 2);
          bolt(rim(0.9, 0.28, a));
        }
        box(-0.14, 0.12, 0.14, 0.58, 136, 164, ['#b9aaa0', '#454151', '#68616a']);
        bolt(p(0, 0.6, 150), 7);
      } else if (id.startsWith('bunk')) {
        // Two mattresses, blankets and pillows, four posts, safety rails and a ladder.
        for (const u of [-1, 0.86]) for (const v of [-0.5, 0.36]) box(u, v, u + 0.14, v + 0.14, 0, 134);
        for (const z of [24, 88]) {
          box(-0.95, -0.44, 0.95, 0.44, z - 8, z);
          box(-0.88, -0.39, 0.88, 0.39, z, z + 12, ['#c7b296', '#867a79', '#a29487']);
          box(-0.35, -0.4, 0.88, 0.4, z + 12, z + 16, ['#677b82', '#394956', '#4e5d69']);
          box(-0.84, -0.29, -0.48, 0.29, z + 12, z + 23, ['#e5d1aa', '#988b89', '#b7a996']);
          for (let i = 0; i < 5; i++) line(p(-0.2 + i * 0.2, -0.38, z + 17), p(-0.2 + i * 0.2, 0.38, z + 17), '#839392', 1);
          box(-0.96, -0.48, -0.86, 0.48, z + 14, z + 34);
        }
        box(-0.9, -0.48, 0.9, -0.38, 113, 122);
        box(-0.9, 0.38, 0.22, 0.48, 113, 122);
        for (const u of [0.36, 0.78]) box(u, 0.5, u + 0.08, 0.63, 0, 106);
        for (const z of [16, 36, 56, 76, 96]) box(0.36, 0.49, 0.86, 0.64, z, z + 5);
        for (const u of [-0.94, 0.93]) for (const z of [26, 90, 125]) bolt(p(u, 0.5, z), 2);
      } else if (id === 'bridge_deck') {
        box(-0.5, -0.5, 0.5, 0.5, -18, 0, stone);
        // Top-surface joins follow the same 128x64 diamond as the engine.
        for (let u = -0.5; u < 0.5; u += 0.25) for (let v = -0.5; v < 0.5; v += 0.5) {
          polygon([p(u, v), p(u + 0.25, v), p(u + 0.25, v + 0.5), p(u, v + 0.5)], ['#a19b94', '#aaa499', '#918e92'][Math.floor(random() * 3)]);
        }
      } else if (id.startsWith('bridge_arch')) {
        // Two-cell stone span beneath the walking plane, with an actual transparent arch opening.
        const face = (v, color) => {
          g.beginPath(); g.moveTo(...p(-0.5, v, -16)); g.lineTo(...p(1.5, v, -16));
          g.lineTo(...p(1.5, v, -112)); g.lineTo(...p(1.22, v, -112));
          g.lineTo(...p(1.22, v, -90)); g.quadraticCurveTo(...p(0.5, v, -4), ...p(-0.22, v, -90));
          g.lineTo(...p(-0.22, v, -112)); g.lineTo(...p(-0.5, v, -112)); g.closePath();
          g.fillStyle = color; g.fill(); g.strokeStyle = '#292535'; g.lineWidth = 3; g.stroke();
          g.save(); g.clip();
          for (let z = -108; z < -16; z += 16) {
            line(p(-0.5, v, z), p(1.5, v, z), '#454150');
            for (let u = -0.5 + ((z / 16) % 2) * 0.15; u < 1.5; u += 0.32) line(p(u, v, z), p(u, v, z + 16), '#454150');
          }
          g.restore();
        };
        face(0.34, '#565363'); face(0.5, '#8f8990');
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * i / 9, b = Math.PI * (i + 1) / 9;
          const curve = (r, angle) => p(0.5 + Math.cos(angle) * r * 0.75, 0.51, -90 + Math.sin(angle) * r * 47);
          polygon([curve(1, a), curve(1.24, a), curve(1.24, b), curve(1, b)], i % 2 ? '#b1a597' : '#9c9696');
        }
        box(-0.5, 0.32, 1.5, 0.52, -22, -16, stone);
      } else {
        // Rail lies on the +v edge, never across the center of the deck cell.
        for (let u = -0.5; u < 0.5; u += 0.25) box(u, 0.5, u + 0.25, 0.66, 0, 28, stone);
        box(-0.52, 0.47, 0.52, 0.69, 28, 35, ['#b9b0a0', '#625d70', '#8f8690']);
      }
      // Bake a two-pixel raster grid. No runtime vector paths or material synthesis.
      const small = document.createElement('canvas'); small.width = 256; small.height = 256;
      small.getContext('2d').drawImage(canvas, 0, 0, 256, 256);
      g.clearRect(0, 0, 512, 512); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, 512, 512);
      const rgba = g.getImageData(0, 0, 512, 512).data;
      let minX = 512, minY = 512, maxX = -1, maxY = -1;
      for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) if (rgba[(y * 512 + x) * 4 + 3] > 0) {
        minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      }
      const frame = { x: index % 3 * 512, y: Math.floor(index / 3) * 512, w: 512, h: 512 };
      out.drawImage(canvas, frame.x, frame.y);
      const footprint = id.startsWith('waterwheel') ? [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]
        : id.startsWith('bunk') ? [{ x: -1, y: 0 }, { x: 0, y: 0 }]
          : id.includes('parapet') ? [{ x: 0, y: 1 }] : [{ x: 0, y: 0 }, ...(id.includes('arch') ? [{ x: 1, y: 0 }] : [])];
      frames[id] = { frame, anchor: { x: 256, y: 320 }, type: id === 'bridge_deck' ? 'ground' : 'prop',
        category: id.split('_')[0], blocksMovement: id !== 'bridge_deck', blocksSight: id.startsWith('waterwheel'),
        footprint: axis === 'y' ? footprint.map(({ x, y }) => ({ x: y, y: x })) : footprint,
        contentBounds: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
        walkSurface: id === 'bridge_deck' ? [{ x: 0, y: 0, elevation: 0 }] : [],
        ...(id === 'bridge_deck' ? { terrain: 'stone', topCorners: [{ x: 0, y: -32 }, { x: 64, y: 0 }, { x: 0, y: 32 }, { x: -64, y: 0 }] } : {}) };
    }
    return { png: atlas.toDataURL('image/png').split(',')[1], descriptor: { frames,
      meta: { size: { w: 1536, h: 1536 }, tileWidth: 128, tileHeight: 64, elevationStep: 32,
        provenance: 'Programmatically authored expansion art; review visually before campaign integration.',
        geometryStatus: 'Footprints and walk surfaces are authoring hints, not automatic runtime collision.' } } };
  });
  await mkdir(output, { recursive: true });
  await writeFile(`${output}/expansion_props.png`, Buffer.from(result.png, 'base64'));
  await writeFile(`${output}/expansion_props.json`, `${JSON.stringify(result.descriptor, null, 2)}\n`);
  console.log(`Wrote ${Object.keys(result.descriptor.frames).length} frames to expansion-props.`);
} finally { await browser.close(); }
