import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { validateAtlas, spritePlacement } from '../web/tactical/tileset.js';

const load = () => JSON.parse(readFileSync(new URL('../web/assets/tilesets/expansion-props/expansion_props.json', import.meta.url), 'utf8'));

test('the new waterwheel has two authored orientations and a solid multi-cell footprint', () => {
  const atlas = load();
  for (const axis of ['x', 'y']) {
    const frame = atlas.frames[`waterwheel_${axis}`];
    expect(frame.type).toBe('prop');
    expect(frame.blocksMovement).toBe(true);
    expect(frame.footprint.length).toBeGreaterThan(1);
    expect(frame.walkSurface).toEqual([]);
    expect(frame.contentBounds.h).toBeGreaterThan(240);
  }
});

test('bunks have two orientations and cannot accidentally become walkable platforms', () => {
  const atlas = load();
  for (const axis of ['x', 'y']) {
    const frame = atlas.frames[`bunk_${axis}`];
    expect(frame.footprint).toHaveLength(2);
    expect(frame.blocksMovement).toBe(true);
    expect(frame.walkSurface).toEqual([]);
    expect(frame.contentBounds.h).toBeGreaterThan(100);
  }
});

test('stone bridge modules separate deck geometry from blocking supports and railings', () => {
  const atlas = load();
  const deck = atlas.frames.bridge_deck;
  expect(deck.walkSurface).toEqual([{ x: 0, y: 0, elevation: 0 }]);
  expect(deck.blocksMovement).toBe(false);
  expect(deck.topCorners).toEqual([{ x: 0, y: -32 }, { x: 64, y: 0 }, { x: 0, y: 32 }, { x: -64, y: 0 }]);
  for (const axis of ['x', 'y']) {
    expect(atlas.frames[`bridge_arch_${axis}`].walkSurface).toEqual([]);
    expect(atlas.frames[`bridge_parapet_${axis}`].blocksMovement).toBe(true);
  }
  // Adjacent top diamonds share an entire edge at the native 128x64 projection.
  const corner = (c: { x: number; y: number }) => `${c.x},${c.y}`;
  const first = new Set(deck.topCorners.map(corner));
  const second = deck.topCorners.map((c: { x: number; y: number }) => corner({ x: c.x + 64, y: c.y + 32 }));
  expect(second.filter((c: string) => first.has(c))).toHaveLength(2);
});

test('atlas PNG, cropped bounds, anchors and metadata agree without changing existing packs', () => {
  const atlas = load();
  expect(validateAtlas(atlas)).toEqual([]);
  const png = readFileSync(new URL('../web/assets/tilesets/expansion-props/expansion_props.png', import.meta.url));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([atlas.meta.size.w, atlas.meta.size.h]);
  expect(atlas.meta.tileWidth).toBe(128);
  expect(atlas.meta.tileHeight).toBe(64);
  expect(atlas.meta.elevationStep).toBe(32);
  for (const entry of Object.values(atlas.frames) as any[]) {
    const b = entry.contentBounds;
    expect(b.x).toBeGreaterThan(0); expect(b.y).toBeGreaterThan(0);
    expect(b.x + b.w).toBeLessThan(entry.frame.w);
    expect(b.y + b.h).toBeLessThan(entry.frame.h);
    expect(spritePlacement(entry, { x: 300, y: 400 }, 1)).toMatchObject({ x: 300 - entry.anchor.x, y: 400 - entry.anchor.y });
  }
});
