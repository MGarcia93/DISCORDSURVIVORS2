// Build a sprite-map JSON from a transparent animation sheet.
// Detects each frame as a horizontal run of non-empty columns inside a row band.
// Usage: node scripts/map-sprite-sheet.mjs <sheet.png> <outDir>
import { chromium } from '@playwright/test';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [sheetPath, outDir] = process.argv.slice(2);
if (!sheetPath || !outDir) throw new Error('usage: node scripts/map-sprite-sheet.mjs <sheet.png> <outDir>');

// Row bands measured on the 1448x1086 front sheet; labels end at x=180.
const ROWS = {
  idle: { y: [20, 205], n: 6 },
  walk: { y: [220, 400], n: 8 },
  dodge: { y: [410, 590], n: 6 },
  attack: { y: [600, 760], n: 8 },
  hurt: { y: [770, 890], n: 4 },
  dead: { y: [900, 1075], n: 6 },
};

const detect = ({ dataUrl, band }) => new Promise((done) => {
  const img = new Image();
  img.onload = () => {
    const xStart = 180;
    const [y0, y1] = band;
    const W = img.width - xStart, H = y1 - y0;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, xStart, y0, W, H, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;
    const solid = (i) => px[i * 4 + 3] > 24;
    const cols = new Uint8Array(W);
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (solid(y * W + x)) { cols[x] = 1; break; }
    const runs = [];
    let start = -1;
    for (let x = 0; x < W; x++) {
      if (cols[x] && start < 0) start = x;
      if (!cols[x] && start >= 0) { if (x - start >= 24) runs.push([start, x - 1]); start = -1; }
    }
    if (start >= 0 && W - start >= 24) runs.push([start, W - 1]);
    const merged = [];
    for (const run of runs) {
      const last = merged.at(-1);
      if (last && run[0] - last[1] <= 4) last[1] = run[1];
      else merged.push([...run]);
    }
    const frames = merged.map(([x0, x1]) => {
      let minY = H, maxY = 0;
      for (let x = x0; x <= x1; x++) for (let y = 0; y < H; y++) {
        if (!solid(y * W + x)) continue;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      return { x: x0 + xStart, y: minY + y0, w: x1 - x0 + 1, h: maxY - minY + 1 };
    });
    done({ ok: true, frames });
  };
  img.onerror = () => done({ ok: false });
  img.src = dataUrl;
});

const browser = await chromium.launch();
const page = await browser.newPage();
const dataUrl = `data:image/png;base64,${readFileSync(resolve(sheetPath)).toString('base64')}`;
const map = { sheet: 'sheet.png', rows: {} };
for (const [state, row] of Object.entries(ROWS)) {
  const result = await page.evaluate(detect, { dataUrl, band: row.y });
  if (!result.ok) throw new Error(`detection failed for ${state}`);
  map.rows[state] = result.frames.slice(0, row.n);
  console.log(state, map.rows[state].length, 'frames');
}
mkdirSync(resolve(outDir), { recursive: true });
copyFileSync(resolve(sheetPath), resolve(outDir, 'sheet.png'));
writeFileSync(resolve(outDir, 'map.json'), JSON.stringify(map, null, 2));
await browser.close();
console.log('wrote', resolve(outDir, 'map.json'));
