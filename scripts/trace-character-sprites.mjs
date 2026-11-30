// One-shot tracer: reference character sheets -> pixel-art SVG combat states.
// Method documented in memory #1439: flood-fill background, connected components, k-means palette,
// 3x3 median, horizontal rect runs, shared 135x95 canvas (feet y=88, centre x=67).
// Usage: node scripts/trace-character-sprites.mjs [characterId]
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const SHEETS = {
  negro: { path: 'context/referencias/Negro/sprite.png', rows: {
    idle: { y: [195, 370], x: [25, 1430], n: 8 }, attack: { y: [415, 600], x: [25, 800], n: 6 },
    hurt: { y: [615, 790], x: [25, 725], n: 4 }, death: { y: [800, 1015], x: [25, 1200], n: 6 } } },
  jhony: { path: 'context/referencias/Jhony/sprite.png', rows: {
    idle: { y: [195, 370], x: [25, 1430], n: 8 }, attack: { y: [415, 600], x: [25, 800], n: 6 },
    hurt: { y: [615, 790], x: [25, 725], n: 4 }, death: { y: [800, 1015], x: [25, 1200], n: 6 } } },
  papasito: { path: 'context/referencias/Papasito/sprite.png', rows: {
    idle: { y: [195, 370], x: [25, 1430], n: 8 }, attack: { y: [415, 600], x: [25, 800], n: 6 },
    hurt: { y: [615, 790], x: [25, 725], n: 4 }, death: { y: [800, 1015], x: [25, 1200], n: 6 } } },
  papafrita: { path: 'context/referencias/Papafrita/sprite.png', rows: {
    idle: { y: [186, 360], x: [20, 1400], n: 8 }, attack: { y: [400, 590], x: [20, 760], n: 6 },
    hurt: { y: [610, 800], x: [20, 690], n: 4 }, death: { y: [815, 1055], x: [20, 1150], n: 6 } } },
};

// state -> [row, frame index, selected ring]
const STATES = {
  idle: ['idle', 0, false],
  selected: ['idle', 0, true],
  prepare: ['attack', 1, false],
  attack: ['attack', 3, false],
  hurt: ['hurt', 1, false],
  dead: ['death', 4, false],
};

const only = process.argv[2];

const pageFunction = ({ dataUrl, row, index, selected, targetHeight }) => new Promise((done) => {
  const img = new Image();
  img.onload = () => {
    const [y0, y1] = row.y;
    const [x0, x1] = row.x;
    const cellW = (x1 - x0) / row.n;
    const cx0 = Math.round(x0 + index * cellW);
    const bandH = y1 - y0;
    const pad = 8;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(cellW) + pad * 2; canvas.height = bandH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, cx0 - pad, y0, canvas.width, bandH, 0, 0, canvas.width, bandH);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    const W = canvas.width, H = canvas.height;
    // Background estimate: most frequent colour along the cell border (panel, not the outer frame).
    const counts = new Map();
    const note = (x, y) => {
      const i = (y * W + x) * 4;
      const key = `${px[i] >> 3},${px[i + 1] >> 3},${px[i + 2] >> 3}`;
      const entry = counts.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
      entry.n++; entry.r += px[i]; entry.g += px[i + 1]; entry.b += px[i + 2];
      counts.set(key, entry);
    };
    for (let x = 0; x < W; x += 3) { note(x, 0); note(x, H - 1); }
    for (let y = 0; y < H; y += 3) { note(0, y); note(W - 1, y); }
    const bgEntry = [...counts.values()].sort((a, b) => b.n - a.n)[0];
    const bg = [bgEntry.r / bgEntry.n, bgEntry.g / bgEntry.n, bgEntry.b / bgEntry.n];
    const close = (i) => Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) < 36;
    const transparent = new Uint8Array(W * H);
    const stack = [];
    for (let x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
    for (let y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
    while (stack.length) {
      const i = stack.pop();
      if (transparent[i]) continue;
      if (!close(i * 4)) continue;
      transparent[i] = 1;
      const x = i % W, y = (i / W) | 0;
      if (x > 0) stack.push(i - 1);
      if (x < W - 1) stack.push(i + 1);
      if (y > 0) stack.push(i - W);
      if (y < H - 1) stack.push(i + W);
    }
    const solid = (i) => !transparent[i] && px[i * 4 + 3] > 20;
    // connected components over solid pixels
    const labels = new Int32Array(W * H).fill(-1);
    const boxes = [];
    for (let start = 0; start < W * H; start++) {
      if (labels[start] !== -1 || !solid(start)) continue;
      const id = boxes.length;
      let minX = W, minY = H, maxX = 0, maxY = 0, size = 0;
      const queue = [start]; labels[start] = id;
      while (queue.length) {
        const i = queue.pop(); size++;
        const x = i % W, y = (i / W) | 0;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        const push = (j) => { if (labels[j] === -1 && solid(j)) { labels[j] = id; queue.push(j); } };
        if (x > 0) push(i - 1);
        if (x < W - 1) push(i + 1);
        if (y > 0) push(i - W);
        if (y < H - 1) push(i + W);
      }
      if (size > 150) boxes.push({ minX, minY, maxX, maxY, size });
    }
    // Drop row labels: thin components pinned to the top band. Merge the rest (body, weapon, feet).
    const body = boxes.filter((box) => {
      const h = box.maxY - box.minY + 1, w = box.maxX - box.minX + 1;
      if (h <= 6 || w <= 6) return false;                        // panel rules and underline strips
      if (w < 12 && h > 30) return false;                        // vertical border fragments
      if (box.minY < H * 0.2 && h < 36 && w > 40) return false;  // row labels above the character
      if (box.minY < 12 && h < 44) return false;                  // labels pinned to the crop edge
      return true;
    });
    const picked = body.length ? body : boxes;
    if (!picked.length) return done({ ok: false, reason: 'no component' });
    picked.sort((a, b) => b.size - a.size);
    const frame = picked.reduce((acc, box) => ({
      minX: Math.min(acc.minX, box.minX), minY: Math.min(acc.minY, box.minY),
      maxX: Math.max(acc.maxX, box.maxX), maxY: Math.max(acc.maxY, box.maxY),
      size: acc.size + box.size,
    }), { ...picked[0] });
    if (frame.maxX - frame.minX > cellW * 1.25) {
      const single = picked[0];
      frame.minX = single.minX; frame.maxX = single.maxX;
      frame.minY = single.minY; frame.maxY = single.maxY;
    }
    const bw = frame.maxX - frame.minX + 1, bh = frame.maxY - frame.minY + 1;
    const scale = targetHeight / bh;
    const outW = Math.max(1, Math.round(bw * scale)), outH = targetHeight;
    const out = new Uint8ClampedArray(outW * outH * 4);
    for (let y = 0; y < outH; y++) {
      const sy = frame.minY + Math.min(bh - 1, Math.floor(y / scale));
      for (let x = 0; x < outW; x++) {
        const sx = frame.minX + Math.min(bw - 1, Math.floor(x / scale));
        const si = sy * W + sx;
        if (!solid(si)) continue;
        const di = (y * outW + x) * 4;
        out[di] = px[si * 4]; out[di + 1] = px[si * 4 + 1]; out[di + 2] = px[si * 4 + 2]; out[di + 3] = 255;
      }
    }
    // 3x3 median over opaque neighbours
    const median = new Uint8ClampedArray(out);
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
      const mid = (arr) => arr.sort((a, b) => a - b)[arr.length >> 1];
      if (rs.length >= 4) { median[di] = mid(rs); median[di + 1] = mid(gs); median[di + 2] = mid(bs); }
    }
    // k-means palette (k=14) on opaque pixels
    const pixels = [];
    for (let i = 0; i < outW * outH; i++) if (median[i * 4 + 3]) pixels.push([median[i * 4], median[i * 4 + 1], median[i * 4 + 2]]);
    const K = Math.min(14, new Set(pixels.map((p) => p.join(','))).size);
    let centers = [];
    const shuffled = [...pixels].sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    for (let k = 0; k < K; k++) centers.push(shuffled[Math.floor((k + 0.5) * shuffled.length / K)]);
    for (let iter = 0; iter < 6; iter++) {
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
    // horizontal rect runs
    const left = Math.round(67 - outW / 2);
    const top = 88 - outH;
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
      ? `<ellipse cx="67" cy="90" rx="21" ry="5" fill="#7a4bb5" opacity="0.45"/><ellipse cx="67" cy="90" rx="18" ry="4" fill="none" stroke="#b98cff" stroke-width="2"/>`
      : '';
    done({ ok: true, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 135 95" shape-rendering="crispEdges">${ring}${rects}</svg>`, size: `${outW}x${outH}` });
  };
  img.onerror = () => done({ ok: false, reason: 'image error' });
  img.src = dataUrl;
});

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [id, sheet] of Object.entries(SHEETS)) {
  if (only && id !== only) continue;
  const dataUrl = `data:image/png;base64,${readFileSync(resolve(sheet.path)).toString('base64')}`;
  mkdirSync(resolve('web/assets/sprites', id), { recursive: true });
  for (const [state, [row, index, selected]] of Object.entries(STATES)) {
    const result = await page.evaluate(pageFunction, {
      dataUrl, row: sheet.rows[row], index, selected, targetHeight: 78,
    });
    if (!result.ok) { console.error(id, state, 'FAILED', result); continue; }
    writeFileSync(resolve('web/assets/sprites', id, `${state}.svg`), result.svg);
    console.log(id, state, 'ok', result.size, 'bytes', result.svg.length);
  }
}
await browser.close();
