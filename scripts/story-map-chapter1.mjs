import { paintCragmawApproach } from './story-map-cragmaw-approach.mjs';
import { paintPatrolRoad } from './story-map-patrol-road.mjs';
import { paintReinforcementTrail } from './story-map-reinforcement-trail.mjs';
import { paintTrailSentinels } from './story-map-trail-sentinels.mjs';
import { paintRootClearing } from './story-map-root-clearing.mjs';
import { paintWidePatrol } from './story-map-wide-patrol.mjs';

/** Screen-space compositions from M02–M10; paths are authored world coordinates. */
export const chapter1 = [
  { encounter: 'c1-s1-patrol', id: 'c1.goblin-patrol', biome: 'forest', size: [15, 14],
    approach: 'right', chest: [4, 5], route: [[3, 9], [5, 7], [8, 6], [9, 4]],
    deploy: [[3, 9], [9, 4]], shelf: [8, 3], radius: 2 },
  { encounter: 'c1-s1-reinforcements', id: 'c1.cragmaw-reinforcements', biome: 'forest', size: [15, 15],
    approach: 'up', chest: [5, 6], route: [[9, 10], [8, 8], [7, 6], [5, 5]],
    deploy: [[9, 10], [5, 5]], shelf: [5, 5], radius: 2 },
  { encounter: 'c1-s2-sentinels', id: 'c1.trail-bend', biome: 'forest', size: [15, 16],
    approach: 'right', route: [[5, 10], [7, 8], [8, 6], [8, 5]],
    deploy: [[5, 10], [8, 5]], shelf: [8, 4], radius: 2 },
  { encounter: 'c1-s2-wolves', id: 'c1.root-clearing', biome: 'forest', size: [16, 14],
    approach: 'up', deploy: [[11, 7], [5, 5]] },
  { encounter: 'c1-s2-patrol', id: 'c1.wide-path', biome: 'forest', size: [17, 16],
    // Keep the corrected party approach; bring the horn within its opening bow shot.
    approach: 'left', deploy: [[10, 5], [6, 9]] },
  { encounter: 'c1-s2-guards', id: 'c1.cave-mouth', biome: 'forest', size: [14, 17],
    approach: 'up', route: [[10, 14], [10, 12], [9, 8], [8, 7], [6, 6]],
    deploy: [[10, 14], [7, 6]], shelf: [5, 7], radius: 3, mouth: true },
  { encounter: 'c1-s3-interior-guards', id: 'c1.cave-interior', biome: 'cave', size: [16, 17],
    approach: 'right', route: [[3, 13], [5, 10], [8, 9], [10, 6], [11, 2]],
    deploy: [[3, 13], [11, 2]], shelf: [8, 6], radius: 2, stream: true },
  { encounter: 'c1-s3-sildar-guards', id: 'c1.sildar-chamber', biome: 'cave', size: [14, 13],
    approach: 'right', route: [[3, 9], [5, 7], [8, 5], [10, 2]],
    deploy: [[3, 9], [10, 2]], shelf: [9, 3], radius: 3, ambienceFrom: 'c1.cave-interior' },
  { encounter: 'c1-s3-klarg', id: 'c1.klarg-chamber', biome: 'cave', size: [16, 17],
    approach: 'right', route: [[3, 13], [5, 11], [7, 8], [10, 6], [11, 3]],
    deploy: [[3, 13], [11, 3]], shelf: [11, 3], radius: 3, boss: true },
];

const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

/** Carve a chain of broad ground cells instead of painting a rectangular walkable rim. */
export function paintChapter1(board, recipe) {
  if (recipe.id === 'c1.goblin-patrol') return paintPatrolRoad(board);
  if (recipe.id === 'c1.cragmaw-reinforcements') return paintReinforcementTrail(board);
  if (recipe.id === 'c1.trail-bend') return paintTrailSentinels(board);
  if (recipe.id === 'c1.root-clearing') return paintRootClearing(board);
  if (recipe.id === 'c1.wide-path') return paintWidePatrol(board);
  if (recipe.id === 'c1.cave-mouth') return paintCragmawApproach(board);
  const forest = recipe.biome === 'forest', main = forest ? 'road' : 'stone';
  const points = [];
  for (let i = 1; i < recipe.route.length; i++) {
    const a = recipe.route[i - 1], b = recipe.route[i], steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 2;
    for (let step = 0; step <= steps; step++) points.push([a[0] + (b[0] - a[0]) * step / steps, a[1] + (b[1] - a[1]) * step / steps]);
  }
  const skirt = forest ? 'grass' : 'stone';
  for (const tile of board.tiles) {
    const cell = [tile.cell.x, tile.cell.y];
    const d = Math.min(...points.map((p) => distance(cell, p)));
    const s = distance(cell, recipe.shelf);
    if (d <= recipe.radius || s <= 4) {
      Object.assign(tile, { material: d <= Math.max(1, recipe.radius - 1) ? main : skirt,
        elevation: Math.max(0, 2 - Math.floor(s / 2)), blocked: false, blocksSight: false });
    } else if (d <= recipe.radius + 1) {
      // Visible low bank supports trees/rock, but is not an elevated route around the fight.
      const nearest = [...points].sort((a, b) => distance(cell, a) - distance(cell, b))[0];
      const rearWall = !forest && tile.cell.y < nearest[1];
      Object.assign(tile, { material: skirt, elevation: rearWall ? 3 : 0, blocked: true, blocksSight: rearWall });
    }
  }
  const props = forest ? ['tree_big_01', 'tree_big_02', 'rock_medium_01', 'tree_small_01']
    : ['stalagmite_01', 'rock_pillar_01', 'boulder_medium_01', 'stalagmite_02'];
  const border = board.tiles.filter((t) => t.material !== 'void' && t.blocked &&
    recipe.deploy.every((p) => distance([t.cell.x, t.cell.y], p) > 3));
  const chosen = [];
  for (const t of border) {
    if (chosen.every((p) => distance(p, [t.cell.x, t.cell.y]) >= 5)) {
      board.prop(props[chosen.length % props.length], t.cell.x, t.cell.y, true);
      chosen.push([t.cell.x, t.cell.y]);
    }
    if (chosen.length === (forest ? 7 : 5)) break;
  }
  // Natural interior walls are authored stone banks. Do not put a grass-topped exterior
  // cliff in a cave, or stamp an isolated architecture island far from the actual route.
  if (recipe.roots) {
    board.prop('root_patch_01', 8, 8);
    board.prop('log_01', 7, 5, true);
  }
  if (recipe.stream) {
    for (const [x, y] of [[5, 12], [6, 11], [7, 10], [8, 9]]) {
      // Keep a dry bank on both sides of this narrow stream; no swimming rule is introduced.
      board.rect(x, y, x, y, { material: 'water', elevation: 0, blocked: true, blocksSight: false });
    }
    board.prop('timber_support_01', 10, 8, true);
  }
  if (recipe.mouth) {
    board.architecture('forest_cave_mountain_mass', 4, 3);
    board.architecture('forest_cave_cliff_mass', 10, 3);
    board.architecture('forest_cave_cave_mouth', 5, 4, false);
    // The doorway meets the carved upper approach, not a square clearing around a prop.
  }
  if (recipe.boss) {
    board.prop('crate_stack_01', 12, 6, true);
    board.prop('barrel_01', 10, 2, true);
    board.prop('goblin_banner_01', 13, 4, true);
    board.prop('campfire_01', 7, 9);
  }
}
