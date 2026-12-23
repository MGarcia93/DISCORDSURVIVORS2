import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { canTraverseStep, orthogonalNeighbors, tileAt, type Cell } from '../src/combat/board.js';
import { loadBattleMap } from '../src/content/battleMap.js';
import type { RawEncounter } from '../web/dev/mapEditorModel.js';

const encounters: RawEncounter[] = JSON.parse(readFileSync('data/encounters/c2-campaign.json', 'utf8'));
const key = ({ x, y }: Cell) => `${x},${y}`;

// Roof centers in the 280 × 160 painted reference, not board coordinates.
// Each landmark must have room to move; a single high stair is not a roof.
for (const [name, ids, minimum, roofs] of [
  ['village-street', ['c2-s1-redbrands', 'c2-s1-street'], 175,
    [[63, 54, 8], [175, 20, 8], [239, 77, 5]]],
  ['street-crossing', ['c2-s2-entry'], 180,
    [[86, 59, 14], [151, 17, 3], [224, 24, 5], [177, 103, 3], [235, 77, 3]]],
  ['captains-alley', ['c2-s2-cells'], 190,
    [[75, 67, 6], [163, 22, 6], [125, 24, 4], [246, 46, 3], [229, 89, 3]]],
] as const) {
  const map = loadBattleMap(JSON.parse(readFileSync(`data/maps/c2/${name}.json`, 'utf8')));
  const open = map.terrain.tiles.filter(tile => !tile.blocked);
  const { origin, reference, heightStep, diamond } = map.imageMap!;
  const panels = open.map(({ cell, elevation }) => ({
    cell, elevation,
    x: origin.x + (cell.x - cell.y) * diamond.width / 2,
    y: origin.y + (cell.x + cell.y) * diamond.height / 2 - elevation * heightStep!,
  }));

  test(`${name}: broad coverage includes the painted house tops`, () => {
    for (const [cx, cy, count] of roofs) {
      const onRoof = panels.filter(({ x, y, elevation }) => elevation >= 4
        && Math.abs(x - cx) + 2 * Math.abs(y - cy) <= (count >= 14 ? 38 : 24));
      expect(onRoof.length, `roof at ${cx},${cy}`).toBeGreaterThanOrEqual(count);
    }
    expect(open.length).toBeGreaterThanOrEqual(minimum);
  });

  test(`${name}: one step-one network from the street to usable high ground`, () => {
    const start = open.find(tile => tile.elevation === 0)!.cell;
    const board = { ...map.terrain, units: [{ id: 'walker', cell: start, maxStep: 1 }] };
    const seen = new Set([key(start)]);
    const queue = [start];
    for (const cell of queue) {
      for (const next of orthogonalNeighbors(board, cell)) {
        if (seen.has(key(next)) || !canTraverseStep(board, 'walker', cell, next)) continue;
        seen.add(key(next));
        queue.push(next);
      }
    }
    expect(seen.size).toBe(open.length);
    expect(open.filter(tile => tile.elevation >= 2).length).toBeGreaterThanOrEqual(6);
    const deployments = encounters.filter(entry => entry.mapId === map.id);
    expect(deployments.map(entry => entry.id)).toEqual(ids);
    for (const { combatants } of deployments) {
      const cells = new Set<string>();
      for (const unit of combatants) {
        expect(seen.has(key(unit.cell))).toBe(true);
        expect(tileAt(board, unit.cell)?.elevation).toBe(unit.elevation);
        cells.add(key(unit.cell));
      }
      expect(cells.size).toBe(combatants.length);
    }
  });

  test(`${name}: projected diamonds fit the painting without intersecting`, () => {
    const centers: Cell[] = [];
    for (const { cell, x, y } of panels) {
      expect(Math.min(x, reference.width - x), key(cell)).toBeGreaterThanOrEqual(diamond.width / 2);
      expect(Math.min(y, reference.height - y), key(cell)).toBeGreaterThanOrEqual(diamond.height / 2);
      // Two equal diamonds intersect inside their edges below one normalized diameter.
      expect(centers.some(p => Math.abs(p.x - x) / diamond.width + Math.abs(p.y - y) / diamond.height < 0.999999), key(cell)).toBe(false);
      centers.push({ x, y });
    }
  });
}
