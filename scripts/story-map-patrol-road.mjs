/** M02: a forest-road bend, not a cave approach or a second parallel road. */
export function paintPatrolRoad(board) {
  const ground = { material: 'road', elevation: 0, blocked: false, blocksSight: false };
  // Three-cell road, briefly wider at the bend; the two ends continue off-scene.
  for (const [y, left, right] of [
    [10, 2, 4], [9, 2, 5], [8, 3, 6], [7, 4, 8],
    [6, 5, 10], [5, 7, 11], [4, 9, 12], [3, 10, 12],
  ]) board.rect(left, y, right, y, ground);

  // Short crate pull-off and local grass flank above the blocking rock.
  // The canonical author places the original solid chest at (4,5) afterwards.
  board.rect(4, 5, 4, 6, { ...ground, material: 'grass' });
  board.rect(6, 5, 8, 5, { ...ground, material: 'grass' });
  // Shift the patrol shelf inward so both enemies clear the initial battle HUD.
  // The canonical deploy's second enemy lands at (9,3), reached via (8,4).
  board.rect(8, 3, 10, 3, { ...ground, material: 'grass', elevation: 1 });
  board.rect(8, 4, 8, 4, { ...ground, material: 'grass', elevation: 1 });

  // Physical wooded banks surround the visible road. Outside them remains void;
  // no elevated continuous frame or invisible alternate route is created.
  const open = board.tiles.filter(tile => !tile.blocked);
  for (const { cell } of open) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cell.x + dx, y = cell.y + dy;
      const neighbour = board.at(x, y);
      if (neighbour?.material === 'void') board.rect(x, y, x, y,
        { material: 'grass', elevation: 0, blocked: true, blocksSight: false });
    }
  }
  board.rect(8, 2, 10, 2, { material: 'grass', elevation: 1, blocked: true, blocksSight: false });
  board.prop('rock_medium_01', 7, 6, true);
  for (const [sprite, x, y] of [
    ['tree_big_01', 1, 8], ['tree_big_02', 2, 6], ['tree_big_01', 4, 3],
    ['tree_small_02', 7, 2], ['tree_big_02', 12, 1], ['tree_small_01', 13, 4],
    ['tree_big_01', 10, 7], ['tree_big_02', 7, 9], ['tree_small_01', 4, 11],
    ['rock_medium_02', 8, 2], ['log_01', 2, 11],
  ]) board.prop(sprite, x, y, true);
}
