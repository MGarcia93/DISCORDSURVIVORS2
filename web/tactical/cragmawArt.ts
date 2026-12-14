import terrainImage from '../assets/tilesets/cragmaw-rock/cragmaw_terrain.png';
import terrain from '../assets/tilesets/cragmaw-rock/cragmaw_terrain.json' with { type: 'json' };
import architectureImage from '../assets/tilesets/cragmaw-rock/cragmaw_architecture.png';
import architecture from '../assets/tilesets/cragmaw-rock/cragmaw_architecture.json' with { type: 'json' };
import type { TilesetPack } from './tileset.js';

/** Paint-only opt-in: other maps retain their exact original pack objects. */
export function withCragmawRock(mapId: string, pack: TilesetPack): TilesetPack {
  return mapId === 'c1.cave-mouth'
    ? { ...pack, terrainImage, terrain, architectureImage, architecture }
    : pack;
}
