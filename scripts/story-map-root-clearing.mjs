/** M05: a low lobed clearing split by rooted timber, not a road or cave. */
export function paintRootClearing(board) {
  const ground = { material: 'grass', elevation: 0, blocked: false, blocksSight: false };
  // Offset woodland exit, broad central bowl and a lower-right arrival lobe.
  for (const [y, left, right] of [
    [3, 4, 7], [4, 4, 8], [5, 4, 10], [6, 4, 12],
    [7, 5, 12], [8, 6, 12], [9, 7, 11], [10, 10, 11],
  ]) board.rect(left, y, right, y, ground);
  board.rect(5, 5, 7, 6, { material: 'dirt' });
  board.rect(10, 6, 11, 8, { material: 'dirt' });
  board.rect(4, 3, 6, 3, { elevation: 1 });
  board.rect(4, 4, 5, 4, { elevation: 1 });

  const bank = { ...ground, blocked: true };
  for (const { cell } of board.tiles.filter(tile => !tile.blocked)) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cell.x + dx, y = cell.y + dy;
      if (board.at(x, y)?.material === 'void') board.rect(x, y, x, y, bank);
    }
  }
  // Short supporting woodland masses, not a continuous raised frame.
  board.rect(3, 2, 6, 2, { ...bank, elevation: 1 });
  board.rect(2, 4, 3, 6, bank);
  board.rect(8, 2, 9, 4, bank);
  board.rect(8, 6, 9, 7, { ...bank, material: 'dirt' });
  for (const [sprite, x, y] of [
    ['tree_big_01', 3, 2], ['tree_big_02', 2, 5],
    ['tree_big_01', 8, 2], ['stump_01', 8, 3],
    ['log_01', 8, 4], ['dead_tree_01', 8, 6],
    ['rock_cluster_01', 9, 6], ['log_01', 8, 7],
    ['rock_medium_01', 3, 3], ['stump_01', 5, 8],
  ]) board.prop(sprite, x, y, true);
  board.prop('root_patch_01', 8, 7);
  board.prop('root_patch_01', 7, 4);
  board.prop('root_patch_01', 5, 7);
}
