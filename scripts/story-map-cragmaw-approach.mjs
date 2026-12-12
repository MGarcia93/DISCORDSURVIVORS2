/** M07 only: the upper rock wall and its forecourt are one supported landscape. */
export function paintCragmawApproach(board) {
  for (const tile of board.tiles) {
    const { x, y } = tile.cell, depth = x + y, side = x - y;
    if (depth <= 11 && Math.abs(side) <= 8) {
      Object.assign(tile, { material: 'grass', elevation: 3, blocked: true, blocksSight: true });
    } else if (depth >= 12 && depth <= 28 &&
      side >= (depth >= 20 && depth <= 23 ? -4 : -6) && side <= (depth < 20 ? 6 : 4)) {
      const elevation = Math.max(0, Math.min(3, Math.floor((23 - depth) / 2)));
      const edge = side <= (depth >= 20 && depth <= 23 ? -3 : -5) || side >= (depth < 20 ? 5 : 3) || depth === 28;
      Object.assign(tile, { material: edge || Math.abs(side) >= 3 ? 'grass' : 'dirt', elevation,
        blocked: edge, blocksSight: false });
    }
  }
  // An outer ascent reaches the same ledge as the cave-side connection. Rock
  // separates it from the direct approach instead of making another parallel stair.
  board.rect(3, 9, 3, 12, { material: 'grass', elevation: 3, blocked: true, blocksSight: true });
  board.rect(4, 9, 6, 11, { material: 'grass', elevation: 4, blocked: false, blocksSight: false });
  board.rect(4, 12, 5, 12, { material: 'dirt', elevation: 3, blocked: false, blocksSight: false });
  for (const [x, elevation] of [[6, 2], [7, 1], [8, 0], [9, 0], [10, 0]]) {
    Object.assign(board.at(x, 12), { material: 'dirt', elevation, blocked: false, blocksSight: false });
  }
  for (const [x, y] of [[7, 9], [7, 10]]) {
    Object.assign(board.at(x, y), { material: 'dirt', elevation: 3, blocked: false, blocksSight: false });
  }
  // Full-size painted modules overlap behind the threshold. All rock footprints
  // occupy blocked ground; the opening is not a new playable interior layer.
  board.architecture('forest_cave_mountain_mass', 3, 3);
  board.architecture('forest_cave_cliff_x', 3, 6);
  board.architecture('forest_cave_cliff_y', 6, 3);
  board.architecture('forest_cave_cliff_x', 3, 8);
  board.architecture('forest_cave_cliff_y', 8, 3);
  board.architecture('forest_cave_cave_mouth', 6, 6, false);
  // Vegetation belongs to attached banks; never stamp trees into absent ground.
  for (const [sprite, x, y] of [
    ['tree_big_02', 11, 6],
    ['tree_small_01', 10, 15], ['bush_01', 9, 15], ['bush_01', 10, 5],
  ]) board.prop(sprite, x, y, true);
  board.prop('rock_medium_01', 8, 10, true);
  board.prop('rock_cluster_01', 8, 11, true);
}

/** Explicit positions keep the existing roster while giving each route a target. */
export function deployCragmawGuards(board, encounter) {
  const positions = { 'enemy-1': [7, 7], 'enemy-2': [9, 7], 'enemy-3': [5, 10] };
  const deployed = board.deploy(encounter);
  const occupied = new Set();
  return { ...deployed, combatants: deployed.combatants.map(unit => {
    const position = positions[unit.id];
    const tile = position ? board.at(...position) : board.at(unit.cell.x, unit.cell.y);
    const cell = `${tile.cell.x},${tile.cell.y}`;
    if (tile.blocked || occupied.has(cell)) throw new Error(`Invalid M07 deployment: ${unit.id}`);
    occupied.add(cell);
    return { ...unit, cell: { ...tile.cell }, elevation: tile.elevation };
  }) };
}
