/** M07 only: the upper rock wall and its forecourt are one supported landscape. */
export function paintCragmawApproach(board) {
  // A short, asymmetric clearing, not a ribbon of full-width ascending bands.
  // The low grass skirt supports the forest; only the left rock shelf is raised.
  for (const [y, left, right] of [
    [6, 4, 11], [7, 3, 12], [8, 3, 13], [9, 3, 13],
    [10, 4, 12], [11, 6, 12], [12, 8, 11],
    [13, 8, 12], [14, 8, 12], [15, 9, 12],
  ]) board.rect(left, y, right, y, { material: 'grass', elevation: 0, blocked: true, blocksSight: false });
  for (const tile of board.tiles) {
    const { x, y } = tile.cell, depth = x + y, side = x - y;
    if (x >= 3 && y >= 3 && depth >= 7 && depth <= 11 && Math.abs(side) <= 4) {
      // Preserve a tall rear ridge while keeping the decorative footprint close.
      const elevation = depth <= 8 ? 5 : depth === 9 ? 4 : 3;
      Object.assign(tile, { material: depth >= 10 && x <= 5 ? 'grass' : 'rock', elevation,
        blocked: true, blocksSight: true });
    }
  }
  for (const [y, left, right] of [
    [7, 7, 11], [8, 6, 12], [9, 6, 12], [10, 6, 11], [11, 8, 11], [12, 9, 10],
    [13, 9, 11], [14, 9, 11], [15, 10, 11],
  ]) board.rect(left, y, right, y, { material: 'dirt', elevation: 0, blocked: false, blocksSight: false });
  board.rect(7, 7, 11, 7, { elevation: 1 });
  board.rect(6, 6, 8, 6, { material: 'dirt', elevation: 2, blocked: false, blocksSight: false });
  board.rect(4, 7, 5, 9, { material: 'grass', elevation: 2, blocked: false, blocksSight: false });
  board.rect(6, 7, 6, 7, { material: 'grass', elevation: 2, blocked: false, blocksSight: false });
  board.rect(3, 9, 3, 9, { elevation: 1 });
  board.rect(5, 10, 5, 10, { material: 'dirt', elevation: 1, blocked: false, blocksSight: false });
  // The archer's upper cornice is connected to the left approach, not an
  // unreachable scenery perch: h2 -> h3 -> h4 -> h5.
  for (const [x, y, elevation] of [[3, 7, 3], [3, 6, 4], [3, 5, 5], [4, 5, 5]]) {
    board.rect(x, y, x, y, { material: 'rock', elevation, blocked: false, blocksSight: false });
  }
  // The low front bank must not become an opaque wall across the lookout.
  board.rect(4, 6, 4, 6, { blocksSight: false });
  // Physical low rock closes the notch below the cave, without opening a route
  // or adding a sight wall. Existing elevated cliff drops remain unchanged.
  for (const [x, y] of [[7, 5], [8, 5], [8, 4], [9, 4], [9, 5]]) {
    board.rect(x, y, x, y, { material: 'rock', elevation: 0, blocked: true, blocksSight: false });
  }
  // Only the doorway silhouette remains artwork; its backing mountain and
  // exposed supports are rendered from the same small terrain modules.
  board.architecture('forest_cave_cave_mouth', 6, 6, false);
  // Vegetation belongs to attached banks; never stamp trees into absent ground.
  for (const [sprite, x, y] of [
    ['tree_big_02', 11, 6],
    ['tree_small_01', 13, 8], ['bush_01', 4, 10], ['bush_01', 10, 5], ['bush_01', 8, 14],
  ]) board.prop(sprite, x, y, true);
  board.prop('rock_medium_01', 7, 8, true);
  board.prop('rock_cluster_01', 7, 9, true);
}

/** Explicit positions keep the existing roster while giving each route a target. */
export function deployCragmawGuards(board, encounter) {
  const positions = { 'enemy-1': [7, 6], 'enemy-2': [9, 7], 'enemy-3': [3, 5] };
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
