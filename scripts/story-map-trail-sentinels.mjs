/** M04: a diagonal wooded bend around a solid spur, with a short grassy flank. */
export function paintTrailSentinels(board) {
  const ground = { material: 'road', elevation: 0, blocked: false, blocksSight: false };
  // Broad arrival, a curved outer road and a small watch pull-off. Decreasing
  // world y carries the party upward-right in the existing isometric view.
  for (const [y, left, right] of [
    [11, 4, 5], [10, 4, 7], [9, 4, 8], [8, 5, 9],
    [7, 8, 9], [6, 8, 9], [5, 5, 9], [4, 6, 9], [3, 7, 9],
  ]) board.rect(left, y, right, y, ground);
  // A short inner margin rejoins behind the spur instead of repeating the
  // road's width and material. The lookout is a supported six-cell shoulder.
  board.rect(5, 6, 5, 7, { ...ground, material: 'grass' });
  board.rect(7, 3, 9, 4, { ...ground, material: 'grass', elevation: 1 });

  const bank = { material: 'grass', elevation: 0, blocked: true, blocksSight: false };
  for (const { cell } of board.tiles.filter(tile => !tile.blocked)) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cell.x + dx, y = cell.y + dy;
      if (board.at(x, y)?.material === 'void') board.rect(x, y, x, y, bank);
    }
  }
  // Physical connected woodland and rock, not isolated props on void cells.
  board.rect(2, 4, 4, 7, bank);
  board.rect(10, 2, 11, 6, bank);
  board.rect(6, 2, 9, 2, { ...bank, elevation: 1 });
  board.rect(6, 6, 7, 7, { material: 'dirt', elevation: 2, blocked: true, blocksSight: true });
  board.rect(10, 3, 10, 4, { material: 'dirt', elevation: 1, blocked: true, blocksSight: true });
  for (const [sprite, x, y] of [
    ['rock_medium_01', 6, 7], ['rock_medium_02', 7, 6], ['rock_cluster_01', 6, 6],
    ['rock_medium_02', 10, 4], ['tree_big_01', 2, 7], ['tree_big_02', 3, 4],
    ['tree_small_01', 6, 2], ['tree_big_01', 10, 2], ['tree_small_02', 11, 5],
  ]) board.prop(sprite, x, y, true);
  board.prop('root_patch_01', 4, 7);
}
