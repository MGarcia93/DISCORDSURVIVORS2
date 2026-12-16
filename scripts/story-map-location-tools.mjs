/** Small authoring vocabulary shared by the individual numbered location recipes. */
export function paintLocation(board, recipe) {
  const material = recipe.material ?? ({ forest: 'grass', village: 'road', ruins: 'road', dungeon: 'flagstone' }[recipe.biome] ?? 'stone');
  const ground = { material, elevation: 0, blocked: false, blocksSight: false };
  for (const [x0, y0, x1, y1, elevation = 0, surface = material] of recipe.floor) {
    // The supplied roof bitmap supplies the timber finish over a forest substrate.
    board.rect(x0, y0, x1, y1, { ...ground, material: recipe.biome === 'forest' && surface === 'wood' ? 'dirt' : surface, elevation });
  }
  for (const [x0, y0, x1, y1, elevation = 2] of recipe.walls ?? []) {
    board.rect(x0, y0, x1, y1, { material: recipe.wallMaterial ?? material, elevation, blocked: true, blocksSight: true });
  }
  for (const [x0, y0, x1, y1, surface = 'void'] of recipe.cuts ?? []) {
    board.rect(x0, y0, x1, y1, { material: surface === 'water' && recipe.biome === 'forest' ? 'void' : surface,
      elevation: 0, blocked: true, blocksSight: false });
  }
  for (const [sprite, x, y, solid = true] of recipe.props ?? []) board.prop(sprite, x, y, solid);
  for (const [sprite, x, y, solid = true] of recipe.arch ?? []) board.architecture(sprite, x, y, solid);
  for (const [x0, y0, x1, y1] of recipe.bridges ?? []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      board.architecture('bridge_deck', x, y, false);
      board.props.at(-1).layer = 'ground';
    }
  }
  for (const [x0, y0, x1, y1] of recipe.roofs ?? []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      board.architecture('kit_roof_roof_flat', x, y, false);
      board.props.at(-1).layer = 'ground';
      const elevation = board.at(x, y).elevation;
      for (const [dx, dy, side] of [[0, 1, 'x'], [1, 0, 'y']]) {
        const drop = elevation - (board.at(x + dx, y + dy)?.elevation ?? 0);
        for (let level = 0; level < drop; level++) board.architecture(`kit_wall_stone2_${side}_1_drop${level}`, x, y, false);
      }
    }
  }
  // Forest packs have no water surface. Cover an impassable substrate with the
  // existing water bitmap; it is water scenery, never a new swimming mechanic.
  if (recipe.biome === 'forest') for (const [x0, y0, x1, y1, surface] of recipe.cuts ?? []) {
    if (surface !== 'water') continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      board.architecture('stream_water', x, y, false); board.props.at(-1).layer = 'ground';
      Object.assign(board.at(x, y), { material: 'grass', elevation: 0, blocked: true, blocksSight: false });
    }
  }
}

/** Keep actual object footprints, not invisible bands of otherwise ordinary grass. */
export function openBareGround(board) {
  const solid = new Set();
  for (const prop of board.props) {
    const frame = board.propFrames[prop.sprite];
    for (const offset of frame?.footprint ?? [[0, 0]]) {
      const [dx, dy] = Array.isArray(offset) ? offset : [offset.x, offset.y];
      const tile = board.at(prop.cell.x + dx, prop.cell.y + dy);
      if (tile?.blocked) solid.add(`${tile.cell.x},${tile.cell.y}`);
    }
  }
  for (const tile of board.tiles) {
    if (tile.material === 'void' || tile.material === 'water' || solid.has(`${tile.cell.x},${tile.cell.y}`)) continue;
    Object.assign(tile, { blocked: false, blocksSight: false });
  }
}
