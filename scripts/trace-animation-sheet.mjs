// Trace a transparent animation sheet (back view, labelled rows) into pixel-art SVGs.
// Layout: labels on the left (x < 180); each row holds N frames separated by transparency.
// Output: shared 135x95 canvas, feet y=88, centre x=67 (same as the Maxi set).
// Usage: node scripts/trace-animation-sheet.mjs <outDir> <sheet.png> [rowScale]
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const [outDir, sheetPath] = process.argv.slice(2);
if (!outDir || !sheetPath) throw new Error('usage: node scripts/trace-animation-sheet.mjs <outDir> <sheet.png>');

// Row bands for the supplied back-view sheet (1448x1086); art starts at x=180.
const ROWS = {
  idle: { y: [20, 205], x: [180, 960], n: 6, frames: [0] },
  walk: { y: [220, 400], x: [180, 1220], n: 8, frames: [0, 1, 2, 3, 4, 5, 6, 7] },
  dodge: { y: [410, 590], x: [210, 1050], n: 6, frames: [2] },
  attack: { y: [600, 760], x: [190, 1310], n: 8, frames: [5] },
  hurt: { y: [770, 890], x: [170, 730], n: 4, frames: [1] },
  dead: { y: [900, 1075], x: [170, 1010], n: 6, frames: [4] },
};

const trace = ({ dataUrl, band, frame, index, selected, targetHeight }) => new Promise((done) => {
  const img = new Image();
  img.onload = () => {
    const [y0, y1] = band;
    const xStart = 180;
    const W = img.width - xStart, H = y1 - y0;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, xStart, y0, W, H, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;
    const solid = (i) => px[i * 4 + 3] > 24;
    // Column occupancy profile: each visible frame is a horizontal run of non-empty columns.
    const cols = new Uint8Array(W);
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        if (solid(y * W + x)) { cols[x] = 1; break; }
      }
    }
    const runs = [];
    let runStart = -1;
    for (let x = 0; x < W; x++) {
      if (cols[x] && runStart < 0) runStart = x;
      if (!cols[x] && runStart >= 0) {
        if (x - runStart >= 24) runs.push([runStart, x - 1]);
        runStart = -1;
      }
    }
    if (runStart >= 0 && W - runStart >= 24) runs.push([runStart, W - 1]);
    const merged = [];
    for (const run of runs) {
      const last = merged.at(-1);
      if (last && run[0] - last[1] <= 4) last[1] = run[1];
      else merged.push([...run]);
    }
    const pick = merged[index];
    if (!pick) return done({ ok: false, reason: 'no frame', runs: merged.length });
    let minX = W, minY = H, maxX = 0, maxY = 0;
    for (let x = pick[0]; x <= pick[1]; x++) {
      for (let y = 0; y < H; y++) {
        if (!solid(y * W + x)) continue;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    const box = { minX, minY, maxX, maxY };
    const pad = 2;
    box.minX = Math.max(0, box.minX - pad); box.maxX = Math.min(W - 1, box.maxX + pad);
    box.minY = Math.max(0, box.minY - pad); box.maxY = Math.min(H - 1, box.maxY + pad);
    const bw = box.maxX - box.minX + 1, bh = box.maxY - box.minY + 1;
    const scale = targetHeight / bh;
    const outW = Math.max(1, Math.round(bw * scale)), outH = targetHeight;
    const out = new Uint8ClampedArray(outW * outH * 4);
    for (let y = 0; y < outH; y++) {
      const sy = box.minY + Math.min(bh - 1, Math.floor(y / scale));
      for (let x = 0; x < outW; x++) {
        const sx = box.minX + Math.min(bw - 1, Math.floor(x / scale));
        const si = sy * W + sx;
        if (!solid(si)) continue;
        const di = (y * outW + x) * 4;
        out[di] = px[si * 4]; out[di + 1] = px[si * 4 + 1]; out[di + 2] = px[si * 4 + 2]; out[di + 3] = 255;
      }
    }
    const median = new Uint8ClampedArray(out);
    const mid = (arr) => arr.sort((a, b) => a - b)[arr.length >> 1];
    for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
      const di = (y * outW + x) * 4;
      if (!out[di + 3]) continue;
      const rs = [], gs = [], bs = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= outW || ny >= outH) continue;
        const ni = (ny * outW + nx) * 4;
        if (!out[ni + 3]) continue;
        rs.push(out[ni]); gs.push(out[ni + 1]); bs.push(out[ni + 2]);
      }
      if (rs.length >= 4) { median[di] = mid(rs); median[di + 1] = mid(gs); median[di + 2] = mid(bs); }
    }
    const pixels = [];
    for (let i = 0; i < outW * outH; i++) if (median[i * 4 + 3]) pixels.push([median[i * 4], median[i * 4 + 1], median[i * 4 + 2]]);
    const K = Math.min(16, new Set(pixels.map((p) => p.join(','))).size);
    const sorted = [...pixels].sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    let centers = Array.from({ length: K }, (_unused, k) => sorted[Math.floor((k + 0.5) * sorted.length / K)]);
    for (let iter = 0; iter < 7; iter++) {
      const sums = Array.from({ length: K }, () => [0, 0, 0, 0]);
      for (const p of pixels) {
        let best = 0, bestD = Infinity;
        for (let k = 0; k < K; k++) {
          const d = (p[0] - centers[k][0]) ** 2 + (p[1] - centers[k][1]) ** 2 + (p[2] - centers[k][2]) ** 2;
          if (d < bestD) { bestD = d; best = k; }
        }
        sums[best][0] += p[0]; sums[best][1] += p[1]; sums[best][2] += p[2]; sums[best][3]++;
      }
      centers = centers.map((c, k) => sums[k][3] ? [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]] : c);
    }
    const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    const quant = (p) => {
      let best = 0, bestD = Infinity;
      for (let k = 0; k < centers.length; k++) {
        const d = (p[0] - centers[k][0]) ** 2 + (p[1] - centers[k][1]) ** 2 + (p[2] - centers[k][2]) ** 2;
        if (d < bestD) { bestD = d; best = k; }
      }
      return hex(centers[best]);
    };
    const left = Math.round(67 - outW / 2), top = 88 - outH;
    let rects = '';
    for (let y = 0; y < outH; y++) {
      let x = 0;
      while (x < outW) {
        const i = (y * outW + x) * 4;
        if (!median[i + 3]) { x++; continue; }
        const color = quant([median[i], median[i + 1], median[i + 2]]);
        let run = 1;
        while (x + run < outW) {
          const j = (y * outW + x + run) * 4;
          if (!median[j + 3] || quant([median[j], median[j + 1], median[j + 2]]) !== color) break;
          run++;
        }
        rects += `<rect x="${left + x}" y="${top + y}" width="${run}" height="1" fill="${color}"/>`;
        x += run;
      }
    }
    const ring = selected
      ? `<ellipse cx="67" cy="90" rx="21" ry="5" fill="#6b3fa0" opacity="0.5"/><ellipse cx="67" cy="90" rx="18" ry="4" fill="none" stroke="#b98cff" stroke-width="2"/>`
      : '';
    done({ ok: true, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 135 95" shape-rendering="crispEdges">${ring}${rects}</svg>`, size: `${outW}x${outH}` });
  };
  img.onerror = () => done({ ok: false, reason: 'image error' });
  img.src = dataUrl;
});

const browser = await chromium.launch();
const page = await browser.newPage();
const dataUrl = `data:image/png;base64,${readFileSync(resolve(sheetPath)).toString('base64')}`;
mkdirSync(resolve(outDir), { recursive: true });
for (const [row, config] of Object.entries(ROWS)) {
  for (const index of config.frames) {
    const name = row === 'walk' ? `walk${index}` : row === 'idle' && index === 0 ? 'idle' : row === 'hurt' ? 'hurt' : row === 'attack' ? 'attack' : row === 'dead' ? 'dead' : `${row}${index}`;
    const result = await page.evaluate(trace, { dataUrl, band: config.y, frame: config, index, selected: false, targetHeight: 78 });
    if (!result.ok) { console.error(row, index, 'FAILED', result); continue; }
    writeFileSync(resolve(outDir, `${name}.svg`), result.svg);
    console.log(name, 'ok', result.size, 'bytes', result.svg.length);
  }
}
// Selected = idle 0 with the purple ring.
const selected = await page.evaluate(trace, { dataUrl, band: ROWS.idle.y, frame: ROWS.idle, index: 0, selected: true, targetHeight: 78 });
if (selected.ok) { writeFileSync(resolve(outDir, 'selected.svg'), selected.svg); console.log('selected ok', selected.size); }
await browser.close();
