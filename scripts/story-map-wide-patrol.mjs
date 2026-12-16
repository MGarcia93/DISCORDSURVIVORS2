/** M06: a broad oblique road, low patrol obstacles and a short raised shoulder. */
export function paintWidePatrol(board) {
  const ground = { material: 'road', elevation: 0, blocked: false, blocksSight: false };
  for (const [y, left, right] of [
    [4, 8, 12], [5, 7, 12], [6, 6, 11], [7, 5, 10],
    [8, 4, 10], [9, 3, 9], [10, 3, 8], [11, 3, 6],
  ]) board.rect(left, y, right, y, ground);
  // A small grassy bank wraps the control point, rather than a second road.
  board.rect(7, 9, 8, 10, { material: 'grass', elevation: 1 });
  board.rect(6, 10, 6, 11, { material: 'grass', elevation: 1 });
  const margin = { ...ground, material: 'grass', blocked: true };
  for (const { cell } of board.tiles.filter(t => !t.blocked)) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cell.x + dx, y = cell.y + dy;
      if (board.at(x, y)?.material === 'void') board.rect(x, y, x, y, margin);
    }
  }
  // Separate woodland masses leave both ends of the widened road legible.
  board.rect(5, 3, 8, 3, margin);
  board.rect(2, 7, 3, 8, margin);
  board.rect(9, 11, 10, 12, { ...margin, elevation: 1 });
  for (const [sprite, x, y] of [
    ['tree_big_01', 5, 3], ['tree_big_02', 7, 3],
    ['tree_small_01', 2, 7], ['tree_big_01', 10, 12],
    ['rock_medium_01', 9, 11], ['stump_01', 11, 7],
    ['log_01', 8, 7], ['crate_01', 8, 8],
  ]) board.prop(sprite, x, y, true);
  board.prop('grass_tuft_01', 7, 10);
}
