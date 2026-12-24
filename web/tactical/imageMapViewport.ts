export interface ImageMapReference {
  readonly width: number;
  readonly height: number;
}

export interface ImageMapViewport {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly width: number;
  readonly height: number;
}

export interface MapPoint {
  readonly x: number;
  readonly y: number;
}

export interface MapBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/** Screen room kept beside the initial combatants so their sprites stay fully visible. */
export const FOCUS_MARGIN_X = 48;
export const FOCUS_MARGIN_TOP = 120;
export const FOCUS_MARGIN_BOTTOM = 40;
/** Closest combat/overview framing; maps with wider deployments stop at the zoom that fits them. */
export const MAP_MAX_ZOOM = 1.5;

/**
 * Project a painted image map into the canvas. During combat the fixed Party/Log rail stays clear
 * so no starting combatant hides under it; the Map overview uses the full canvas and covers it, so
 * the painted scene fills every edge instead of letterboxing into the dark backdrop.
 */
export function imageMapViewport(
  reference: ImageMapReference, viewWidth: number, viewHeight: number, rail: number, overview: boolean, zoom = 1,
): ImageMapViewport {
  const width = Math.max(1, viewWidth);
  const height = Math.max(1, viewHeight);
  const available = overview ? width : Math.max(1, width - rail);
  const fit = overview
    ? Math.max(width / reference.width, height / reference.height)
    : Math.min(available / reference.width, height / reference.height);
  const scale = fit * Math.max(1, zoom);
  const drawnWidth = reference.width * scale;
  const drawnHeight = reference.height * scale;
  return {
    scale, width: drawnWidth, height: drawnHeight,
    offsetX: (available - drawnWidth) / 2, offsetY: (height - drawnHeight) / 2,
  };
}

/**
 * Zoom in from the fitted view up to `maxZoom`, but never so far that the initial combatants
 * (their feet bounds, with room for sprites) stop fitting the safe drawing area.
 */
export function combatMapZoom(
  reference: ImageMapReference, viewWidth: number, viewHeight: number, rail: number, overview: boolean,
  bounds: MapBounds, maxZoom = MAP_MAX_ZOOM,
): number {
  const width = Math.max(1, viewWidth);
  const height = Math.max(1, viewHeight);
  const available = overview ? width : Math.max(1, width - rail);
  const base = imageMapViewport(reference, width, height, rail, overview);
  const spanX = Math.max(1, (bounds.maxX - bounds.minX) * base.scale);
  const spanY = Math.max(1, (bounds.maxY - bounds.minY) * base.scale);
  const roomX = Math.max(1, available - 2 * FOCUS_MARGIN_X);
  const roomY = Math.max(1, height - FOCUS_MARGIN_TOP - FOCUS_MARGIN_BOTTOM);
  return Math.max(1, Math.min(maxZoom, Math.min(roomX / spanX, roomY / spanY)));
}

/** Pan that places a reference point at a target screen point for the given viewport. */
export function mapFocusPan(view: ImageMapViewport, focus: MapPoint, targetX: number, targetY: number): MapPoint {
  return {
    x: targetX - view.offsetX - focus.x * view.scale,
    y: targetY - view.offsetY - focus.y * view.scale,
  };
}

/** Vertical target that centres the combatants between the sprite-head and bottom margins. */
export function mapFocusTargetY(viewHeight: number): number {
  return FOCUS_MARGIN_TOP + Math.max(1, viewHeight - FOCUS_MARGIN_TOP - FOCUS_MARGIN_BOTTOM) / 2;
}

/**
 * Bound pan so dragging or arrow keys never slide the painted map off the canvas and expose the
 * backdrop. A map wider/taller than the canvas must keep covering it; one that fits stays centred.
 */
export function clampMapPan(
  pan: MapPoint, view: ImageMapViewport, viewWidth: number, viewHeight: number,
): MapPoint {
  const bound = (value: number, offset: number, size: number, canvas: number): number => {
    if (size < canvas) return 0;
    const coverStart = canvas - offset - size;
    const coverEnd = -offset;
    return Math.min(coverEnd, Math.max(coverStart, value)) + 0;
  };
  return {
    x: bound(pan.x, view.offsetX, view.width, Math.max(1, viewWidth)),
    y: bound(pan.y, view.offsetY, view.height, Math.max(1, viewHeight)),
  };
}
