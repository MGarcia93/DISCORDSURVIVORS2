import terrainImage from '../assets/tilesets/forest/forest_terrain_v3.png';
import terrain from '../assets/tilesets/forest/forest_terrain_v3.json' with { type: 'json' };
import propsImage from '../assets/tilesets/forest/forest_props_v3.png';
import props from '../assets/tilesets/forest/forest_props_v3.json' with { type: 'json' };
import type { TilesetPack } from './tileset.js';

/** Asset-specific names belong here, never in the renderer or combat model. */
export const FOREST_PACK: TilesetPack = {
  id: 'forest', terrainImage, terrain, propsImage, props,
  tileWidth: terrain.meta.tileWidth, tileHeight: terrain.meta.tileHeight,
  elevationStep: terrain.meta.elevationStep, defaultMaterial: 'grass',
  propAliases: { tree: 'tree_big_01', cart: 'wagon_01', rock: 'rock_medium_01', bush: 'bush_01' },
};
