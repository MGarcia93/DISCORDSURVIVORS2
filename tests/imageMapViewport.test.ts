import { expect, test } from 'vitest';
import { clampMapPan, combatMapZoom, imageMapViewport, mapFocusPan } from '../web/tactical/imageMapViewport.js';

const reference = { width: 280, height: 160 };

test('combat fit keeps the whole painted map clear of the fixed Party/Log rail', () => {
  const view = imageMapViewport(reference, 1410, 829, 274, false);
  expect(view.scale).toBeCloseTo(1136 / 280);
  expect(view.width).toBeCloseTo(1136);
  expect(view.height).toBeCloseTo(160 * (1136 / 280));
  expect(view.offsetX).toBeCloseTo(0);
  expect(view.offsetY).toBeCloseTo((829 - view.height) / 2);
});

test('combat fit on a short landscape viewport letterboxes sideways', () => {
  const view = imageMapViewport(reference, 844, 310, 0, false);
  expect(view.scale).toBeCloseTo(310 / 160);
  expect(view.height).toBeCloseTo(310);
  expect(view.offsetY).toBeCloseTo(0);
  expect(view.offsetX).toBeCloseTo((844 - view.width) / 2);
});

test('map overview covers the full canvas instead of letterboxing it', () => {
  for (const [width, height] of [[1410, 872], [844, 350], [900, 800]]) {
    const view = imageMapViewport(reference, width, height, 0, true);
    expect(view.width, `${width}x${height}`).toBeGreaterThanOrEqual(width - 1e-9);
    expect(view.height, `${width}x${height}`).toBeGreaterThanOrEqual(height - 1e-9);
    expect(Math.abs(view.width - width) < 1e-9 || Math.abs(view.height - height) < 1e-9).toBe(true);
    expect(view.offsetX).toBeCloseTo((width - view.width) / 2);
    expect(view.offsetY).toBeCloseTo((height - view.height) / 2);
  }
  // A short landscape viewport would fit 844x350 by height (scale 2.19); covering keeps 3.01.
  expect(imageMapViewport(reference, 844, 350, 0, true).scale).toBeCloseTo(844 / 280);
});

test('overview pan never slides the painted map off the canvas', () => {
  const width = 844, height = 350;
  const view = imageMapViewport(reference, width, height, 0, true);
  const limitX = (view.width - width) / 2, limitY = (view.height - height) / 2;
  // Cover fit fills the width exactly here, so only the vertical overflow can pan.
  expect(limitX).toBeLessThan(1e-9);
  expect(clampMapPan({ x: 0, y: 0 }, view, width, height)).toEqual({ x: 0, y: 0 });
  expect(clampMapPan({ x: 40, y: -20 }, view, width, height)).toEqual({ x: 0, y: -20 });
  const clamped = clampMapPan({ x: 9999, y: 9999 }, view, width, height);
  expect(clamped.x).toBe(0);
  expect(clamped.y).toBeCloseTo(limitY);
  expect(clampMapPan({ x: -9999, y: -9999 }, view, width, height).y).toBeCloseTo(-limitY);
  const left = view.offsetX + clamped.x, top = view.offsetY + clamped.y;
  expect(left).toBeLessThanOrEqual(1e-9);
  expect(top).toBeLessThanOrEqual(1e-9);
  expect(left + view.width).toBeGreaterThanOrEqual(width - 1e-9);
  expect(top + view.height).toBeGreaterThanOrEqual(height - 1e-9);
  expect(limitY).toBeGreaterThan(1);
});

test('combat view cannot be dragged away from its centred fit', () => {
  const view = imageMapViewport(reference, 1410, 829, 274, false);
  expect(clampMapPan({ x: 120, y: -70 }, view, 1410, 829)).toEqual({ x: 0, y: 0 });
});

test('a zoomed combat view pans only as far as the map still covers the safe area', () => {
  const width = 1410, height = 829, available = 1136;
  const view = imageMapViewport(reference, width, height, 274, false, 1.5);
  expect(view.width).toBeGreaterThan(available);
  for (const wanted of [-9999, -50, 0, 60, 9999]) {
    const pan = clampMapPan({ x: wanted, y: -9999 }, view, available, height);
    const left = view.offsetX + pan.x, top = view.offsetY + pan.y;
    expect(left).toBeLessThanOrEqual(1e-9);
    expect(left + view.width).toBeGreaterThanOrEqual(available - 1e-9);
    expect(top).toBeLessThanOrEqual(1e-9);
    expect(top + view.height).toBeGreaterThanOrEqual(height - 1e-9);
  }
  expect(clampMapPan({ x: -9999, y: 0 }, view, available, height).x)
    .toBeCloseTo(available - view.offsetX - view.width);
});

test('zoom scales the fit and the overview still covers the canvas', () => {
  const fit = imageMapViewport(reference, 1410, 829, 274, false);
  const zoomed = imageMapViewport(reference, 1410, 829, 274, false, 1.5);
  expect(zoomed.scale).toBeCloseTo(fit.scale * 1.5);
  expect(zoomed.width).toBeCloseTo(fit.width * 1.5);
  expect(zoomed.height).toBeCloseTo(fit.height * 1.5);
  expect(zoomed.offsetX).toBeCloseTo((1136 - zoomed.width) / 2);
  const overview = imageMapViewport(reference, 844, 350, 0, true, 1.5);
  expect(overview.width).toBeGreaterThanOrEqual(844 * 1.5 - 1e-9);
  expect(overview.height).toBeGreaterThanOrEqual(350 * 1.5 - 1e-9);
});

test('combat zoom reaches the cap for compact fights and backs off for wide ones', () => {
  const compact = { minX: 110, maxX: 170, minY: 70, maxY: 100 };
  expect(combatMapZoom(reference, 1410, 829, 274, false, compact)).toBe(1.5);
  const wide = { minX: 20, maxX: 268, minY: 40, maxY: 120 };
  const zoom = combatMapZoom(reference, 1410, 829, 274, false, wide);
  expect(zoom).toBeLessThan(1.5);
  expect(zoom).toBeGreaterThan(1);
  expect(combatMapZoom(reference, 1410, 829, 274, false, { minX: 0, maxX: 280, minY: 0, maxY: 160 })).toBe(1);
  // The chosen zoom keeps every combatant inside the rail-free drawing area with room for sprites.
  const view = imageMapViewport(reference, 1410, 829, 274, false, zoom);
  expect((wide.maxX - wide.minX) * view.scale).toBeLessThanOrEqual(1136 - 2 * 48);
  expect((wide.maxY - wide.minY) * view.scale).toBeLessThanOrEqual(829 - 120 - 40);
});

test('focus pan targets the combatant midpoint without sliding the map off the canvas', () => {
  const width = 1410, height = 829, available = 1136;
  const view = imageMapViewport(reference, width, height, 274, false, 1.5);
  const focus = { x: 120, y: 76 };
  const pan = mapFocusPan(view, focus, available / 2, (height + 120 - 40) / 2);
  const screen = { x: view.offsetX + pan.x + focus.x * view.scale, y: view.offsetY + pan.y + focus.y * view.scale };
  expect(screen.x).toBeCloseTo(568);
  expect(screen.y).toBeCloseTo((height + 120 - 40) / 2);
  const clamped = clampMapPan(pan, view, available, height);
  const left = view.offsetX + clamped.x, top = view.offsetY + clamped.y;
  expect(left).toBeLessThanOrEqual(1e-9);
  expect(top).toBeLessThanOrEqual(1e-9);
  expect(left + view.width).toBeGreaterThanOrEqual(available - 1e-9);
  expect(top + view.height).toBeGreaterThanOrEqual(height - 1e-9);
});
