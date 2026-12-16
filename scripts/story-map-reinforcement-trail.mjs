/** M03: two forest pockets linked by an uphill S-bend around a rock spur. */
export function paintReinforcementTrail(board) {
  const ground = { material: 'road', elevation: 0, blocked: false, blocksSight: false };
  // Lower arrival pocket, narrow recurve and upper reinforcement pocket. These
  // world-axis steps project predominantly upward, not across the screen.
  for (const [y, left, right] of [
    [11, 9, 10], [10, 8, 11], [9, 7, 10], [8, 6, 9],
    [7, 6, 8], [6, 5, 8], [5, 4, 7], [4, 4, 6], [3, 4, 5],
  ]) board.rect(left, y, right, y, ground);

  // A compact connected upper shoulder, not a raised frame. The original
  // veteran and bugbear deploy here through the canonical deployment routine.
  board.rect(4, 4, 6, 5, { ...ground, elevation: 1 });
  board.rect(4, 3, 5, 3, { ...ground, elevation: 1 });
  board.rect(5, 6, 6, 6, { ...ground, material: 'grass', elevation: 1 });
  // Grass along the inner turn is a short flank, not a second road. The solid
  // rock at (7,7) separates it from the outer path; both rejoin below the enemy.
  board.rect(6, 7, 6, 8, { ...ground, material: 'grass' });

  const open = board.tiles.filter(tile => !tile.blocked);
  for (const { cell } of open) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cell.x + dx, y = cell.y + dy;
      if (board.at(x, y)?.material === 'void') board.rect(x, y, x, y,
        { material: 'grass', elevation: 0, blocked: true, blocksSight: false });
    }
  }
  // Join the wooded shoulders to the trail banks instead of leaving trees on
  // disconnected one-cell plinths. All remain low, physical, blocked ground.
  const bank = { material: 'grass', elevation: 0, blocked: true, blocksSight: false };
  board.rect(2, 6, 4, 8, bank);
  board.rect(6, 10, 7, 11, bank);
  board.rect(11, 3, 12, 7, bank);
  board.rect(6, 2, 7, 3, bank);
  // Exposed stone and supported height give the hillside actual volume. These
  // local banks cannot be walked over and do not surround the whole scene.
  board.rect(9, 5, 10, 7, { material: 'dirt', elevation: 2, blocked: true, blocksSight: true });
  board.rect(7, 7, 7, 7, { material: 'dirt', elevation: 2, blocked: true, blocksSight: true });
  board.rect(3, 3, 3, 5, { material: 'dirt', elevation: 1, blocked: true, blocksSight: true });
  for (const [sprite, x, y] of [
    ['rock_medium_01', 7, 7], ['rock_cluster_01', 9, 6], ['rock_medium_02', 10, 5],
    ['rock_medium_01', 3, 4], ['tree_big_01', 2, 6], ['tree_big_02', 3, 8],
    ['tree_small_01', 6, 11], ['tree_big_01', 12, 7], ['tree_big_02', 11, 3],
    ['tree_small_02', 7, 2],
  ]) board.prop(sprite, x, y, true);
}
