import type { Cell } from '../../src/combat/board.js';

/** Geometry shared by source-painted maps and the tactical/Dev projections. */
export interface ImagePanelProjection {
  readonly reference: { readonly width: number; readonly height: number };
  readonly diamond: { readonly width: number; readonly height: number };
  readonly origin: { readonly x: number; readonly y: number };
  readonly heightStep?: number;
}

export interface ImagePanelTile {
  readonly cell: Cell;
  readonly elevation: number;
  readonly material: string;
}

export interface ImagePanelCell {
  readonly cell: Cell;
  readonly elevation: number;
}

/** The painted Canteros backdrop is a flat teal field around the island art. */
function isPaintedBackdrop(red: number, green: number, blue: number): boolean {
  return red < 60 && green >= red + 12 && blue >= red + 15 && Math.abs(blue - green) <= 18;
}

/**
 * Complete lattice over the painted reference image. Walkable tiles keep their authored
 * elevation; backdrop cells stay at ground level, and painted non-walkable cells inherit
 * the nearest authored ground height so the tile seams follow the artwork's height field.
 */
export function imagePanelLattice(
  projection: ImagePanelProjection,
  tiles: readonly ImagePanelTile[],
  image?: HTMLImageElement | null,
): readonly ImagePanelCell[] {
  const { reference, diamond, origin } = projection;
  const halfW = diamond.width / 2;
  const halfH = diamond.height / 2;
  const known = tiles.filter((tile) => tile.material !== 'void');
  const byCell = new Map(known.map((tile) => [`${tile.cell.x},${tile.cell.y}`, tile.elevation]));

  let isBackdrop: ((x: number, y: number) => boolean) | undefined;
  if (image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const sampler = document.createElement('canvas');
    sampler.width = image.naturalWidth;
    sampler.height = image.naturalHeight;
    const samplerCtx = sampler.getContext('2d', { willReadFrequently: true });
    if (samplerCtx) {
      samplerCtx.drawImage(image, 0, 0);
      const pixels = samplerCtx.getImageData(0, 0, sampler.width, sampler.height).data;
      const scaleX = sampler.width / reference.width;
      const scaleY = sampler.height / reference.height;
      isBackdrop = (x, y) => {
        const sx = Math.round((origin.x + (x - y) * halfW) * scaleX);
        const sy = Math.round((origin.y + (x + y) * halfH) * scaleY);
        if (sx < 0 || sy < 0 || sx >= sampler.width || sy >= sampler.height) return true;
        const index = (sy * sampler.width + sx) * 4;
        return isPaintedBackdrop(pixels[index]!, pixels[index + 1]!, pixels[index + 2]!);
      };
    }
  }

  const minU = Math.ceil((-halfW - origin.x) / halfW);
  const maxU = Math.floor((reference.width + halfW - origin.x) / halfW);
  const minV = Math.ceil((-halfH - origin.y) / halfH);
  const maxV = Math.floor((reference.height + halfH - origin.y) / halfH);
  const panels: ImagePanelCell[] = [];
  for (let u = minU; u <= maxU; u++) for (let v = minV; v <= maxV; v++) {
    if ((u + v) % 2 !== 0) continue;
    const x = (u + v) / 2;
    const y = (v - u) / 2;
    const authored = byCell.get(`${x},${y}`);
    let elevation = authored ?? 0;
    if (authored === undefined && !isBackdrop?.(x, y) && known.length > 0) {
      let best = Infinity;
      for (const tile of known) {
        const distance = (tile.cell.x - x) ** 2 + (tile.cell.y - y) ** 2;
        if (distance < best) {
          best = distance;
          elevation = tile.elevation;
        }
      }
    }
    panels.push({ cell: { x, y }, elevation });
  }
  return panels.sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y) || a.elevation - b.elevation);
}
