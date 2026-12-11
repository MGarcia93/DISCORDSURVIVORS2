import { spritePlacement } from './tileset.js';
import type { AtlasFrame, TilesetPack } from './tileset.js';

/**
 * Shared board painter. The tactical screen and the development sandbox both call these
 * functions with their own camera and data, so there is one drawing engine.
 */
export interface IsoCamera {
  /** Board-space anchor for cell (0,0). */
  readonly originX: number;
  readonly originY: number;
  /** View pivot used when zooming. */
  readonly viewWidth: number;
  readonly viewHeight: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly elevationStep: number;
  readonly zoom: number;
  readonly panX?: number;
  readonly panY?: number;
}

export interface Point { readonly x: number; readonly y: number }

/** Project a board cell to canvas space, including elevation and zoom. */
export function projectCell(cell: Point, elevation: number, camera: IsoCamera): Point {
  const baseX = camera.originX + (cell.x - cell.y) * (camera.tileWidth / 2);
  const baseY = camera.originY + (cell.x + cell.y) * (camera.tileHeight / 2) - elevation * camera.elevationStep;
  return {
    x: camera.originX + (baseX - camera.originX) * camera.zoom + (camera.panX ?? 0),
    y: camera.viewHeight / 2 + (baseY - camera.viewHeight / 2) * camera.zoom + (camera.panY ?? 0),
  };
}

/** The four corners of the cell diamond: top, right, bottom, left. */
export function cellDiamond(cell: Point, elevation: number, camera: IsoCamera): readonly [Point, Point, Point, Point] {
  const center = projectCell(cell, elevation, camera);
  const halfWidth = (camera.tileWidth / 2) * camera.zoom;
  const halfHeight = (camera.tileHeight / 2) * camera.zoom;
  return [
    { x: center.x, y: center.y - halfHeight },
    { x: center.x + halfWidth, y: center.y },
    { x: center.x, y: center.y + halfHeight },
    { x: center.x - halfWidth, y: center.y },
  ];
}

/** Draw one atlas frame with its authored anchor. */
export function drawAtlasFrame(ctx: CanvasRenderingContext2D, image: HTMLImageElement, frame: AtlasFrame,
  point: Point, scale: number): void {
  if (!image.complete) return;
  const destination = spritePlacement(frame, point, scale);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, frame.frame.x, frame.frame.y, frame.frame.w, frame.frame.h,
    destination.x, destination.y, destination.w, destination.h);
  ctx.restore();
}

export interface TerrainPaint {
  readonly ctx: CanvasRenderingContext2D;
  readonly camera: IsoCamera;
  readonly pack: TilesetPack;
  readonly image: HTMLImageElement;
  readonly cell: Point;
  readonly elevation: number;
  readonly plan: { readonly surface?: string | undefined; readonly walls: readonly { readonly frame: string; readonly drop: number }[];
    readonly absent?: boolean };
  /** Optional edge stroke, matched to the screen's theme. */
  readonly outline?: { readonly color: string; readonly width: number } | undefined;
  readonly blocked?: { readonly fill: string; readonly stroke: string | null } | undefined;
}

/** Walls, surface and edge outline for one cell, identical on the board and in dev. */
export function paintTerrainCell(paint: TerrainPaint): void {
  if (paint.plan.absent) return;
  const { ctx, camera, pack, image, cell, elevation, plan } = paint;
  const scale = camera.zoom * camera.tileWidth / pack.tileWidth;
  const point = projectCell(cell, elevation, camera);
  for (const wall of plan.walls) {
    const frame = pack.terrain.frames[wall.frame];
    if (frame) drawAtlasFrame(ctx, image, frame, { x: point.x, y: point.y + wall.drop * scale }, scale);
  }
  const surface = plan.surface === undefined ? undefined : pack.terrain.frames[plan.surface];
  if (surface) drawAtlasFrame(ctx, image, surface, point, scale);

  if (paint.outline) {
    const corners = cellDiamond(cell, elevation, camera);
    ctx.save();
    ctx.strokeStyle = paint.outline.color;
    ctx.lineWidth = paint.outline.width;
    ctx.lineJoin = 'bevel';
    for (const [side, start, end] of [['left', 3, 2], ['right', 2, 1]] as const) {
      const walls = plan.walls.filter((wall) => pack.terrain.frames[wall.frame]?.side === side);
      if (!walls.length) continue;
      const drops = walls.map((wall) => wall.drop + pack.elevationStep);
      const drop = Math.max(...drops) * scale;
      const a = corners[start];
      const b = corners[end];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x, b.y + drop); ctx.lineTo(a.x, a.y + drop);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (paint.blocked) {
    const corners = cellDiamond(cell, elevation, camera);
    ctx.beginPath();
    corners.forEach((corner, index) => index === 0 ? ctx.moveTo(corner.x, corner.y) : ctx.lineTo(corner.x, corner.y));
    ctx.closePath();
    ctx.fillStyle = paint.blocked.fill;
    ctx.fill();
    if (paint.blocked.stroke) {
      ctx.strokeStyle = paint.blocked.stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
