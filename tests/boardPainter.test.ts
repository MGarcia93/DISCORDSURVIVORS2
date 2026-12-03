import { describe, expect, it } from 'vitest';
import { cellDiamond, projectCell } from '../web/tactical/boardPainter.js';
import type { IsoCamera } from '../web/tactical/boardPainter.js';

const camera: IsoCamera = {
  originX: 500, originY: 100, viewWidth: 1000, viewHeight: 600,
  tileWidth: 128, tileHeight: 64, elevationStep: 32, zoom: 1,
};

describe('shared board painter geometry', () => {
  it('projects the origin cell to the board anchor', () => {
    expect(projectCell({ x: 0, y: 0 }, 0, camera)).toEqual({ x: 500, y: 100 });
  });

  it('moves half a tile per axis and subtracts elevation', () => {
    expect(projectCell({ x: 1, y: 0 }, 0, camera)).toEqual({ x: 564, y: 132 });
    expect(projectCell({ x: 0, y: 1 }, 0, camera)).toEqual({ x: 436, y: 132 });
    expect(projectCell({ x: 0, y: 0 }, 2, camera)).toEqual({ x: 500, y: 36 });
  });

  it('scales around the view pivot and applies pan', () => {
    expect(projectCell({ x: 1, y: 0 }, 0, { ...camera, zoom: 2 })).toEqual({ x: 628, y: -36 });
    expect(projectCell({ x: 0, y: 0 }, 0, { ...camera, panX: 10, panY: -5 })).toEqual({ x: 510, y: 95 });
  });

  it('returns the diamond corners in top, right, bottom, left order', () => {
    expect(cellDiamond({ x: 0, y: 0 }, 0, camera)).toEqual([
      { x: 500, y: 68 }, { x: 564, y: 100 }, { x: 500, y: 132 }, { x: 436, y: 100 },
    ]);
  });
});
