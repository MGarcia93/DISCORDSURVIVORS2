import { expect, test } from 'vitest';
import { sceneryOpacity } from '../web/tactical/sceneryOcclusion.js';

const bounds = { x: 10, y: 10, w: 80, h: 100 };
const behind = { depth: 4, bounds: { x: 30, y: 30, w: 30, h: 60 } };

test('foreground scenery fades for either side and returns to opaque after departure', () => {
  expect(sceneryOpacity(bounds, 5, false, [behind])).toBe(0.25);
  expect(sceneryOpacity(bounds, 5, false, [behind, { ...behind, depth: 3 }])).toBe(0.25);
  expect(sceneryOpacity(bounds, 5, false, [{ ...behind, bounds: { ...behind.bounds, x: 100 } }])).toBe(1);
  expect(sceneryOpacity(bounds, 5, false, [])).toBe(1);
});

test('ground props, scenery behind actors and non-overlapping edges keep their appearance', () => {
  expect(sceneryOpacity(bounds, 5, true, [behind])).toBe(1);
  expect(sceneryOpacity(bounds, 3, false, [behind])).toBe(1);
  expect(sceneryOpacity(bounds, 4, false, [behind])).toBe(1);
  expect(sceneryOpacity(bounds, 5, false, [{ ...behind, bounds: { ...behind.bounds, x: 90 } }])).toBe(1);
});
