import terrainImage from '../assets/tilesets/forest/forest_terrain_v3.png';
import terrain from '../assets/tilesets/forest/forest_terrain_v3.json' with { type: 'json' };
import propsImage from '../assets/tilesets/forest/forest_props_v3.png';
import props from '../assets/tilesets/forest/forest_props_v3.json' with { type: 'json' };
import caveTerrainImage from '../assets/tilesets/cave/cave_terrain.png';
import caveTerrain from '../assets/tilesets/cave/cave_terrain.json' with { type: 'json' };
import cavePropsImage from '../assets/tilesets/cave/cave_props.png';
import caveProps from '../assets/tilesets/cave/cave_props.json' with { type: 'json' };
import dungeonTerrainImage from '../assets/tilesets/dungeon/dungeon_terrain.png';
import dungeonTerrain from '../assets/tilesets/dungeon/dungeon_terrain.json' with { type: 'json' };
import dungeonPropsImage from '../assets/tilesets/dungeon/dungeon_props.png';
import dungeonProps from '../assets/tilesets/dungeon/dungeon_props.json' with { type: 'json' };
import mineTerrainImage from '../assets/tilesets/mine/mine_terrain.png';
import mineTerrain from '../assets/tilesets/mine/mine_terrain.json' with { type: 'json' };
import minePropsImage from '../assets/tilesets/mine/mine_props.png';
import mineProps from '../assets/tilesets/mine/mine_props.json' with { type: 'json' };
import ruinsTerrainImage from '../assets/tilesets/ruins/ruins_terrain.png';
import ruinsTerrain from '../assets/tilesets/ruins/ruins_terrain.json' with { type: 'json' };
import ruinsPropsImage from '../assets/tilesets/ruins/ruins_props.png';
import ruinsProps from '../assets/tilesets/ruins/ruins_props.json' with { type: 'json' };
import villageTerrainImage from '../assets/tilesets/village/village_terrain.png';
import villageTerrain from '../assets/tilesets/village/village_terrain.json' with { type: 'json' };
import villagePropsImage from '../assets/tilesets/village/village_props.png';
import villageProps from '../assets/tilesets/village/village_props.json' with { type: 'json' };
import type { AtlasData, TilesetPack } from './tileset.js';
import architectureImage from '../assets/tilesets/architecture/ds2_architecture.png';
import architecture from '../assets/tilesets/architecture/ds2_architecture.json' with { type: 'json' };

interface PackSource {
  readonly id: string;
  readonly terrainImage: string;
  readonly terrain: AtlasData;
  readonly propsImage: string;
  readonly props: AtlasData;
  readonly propAliases: Readonly<Record<string, string>>;
  readonly theme: 'stone' | 'forest';
}

/** The primary ground material is the most frequent `ground` terrain in that pack's own descriptor. */
function primaryMaterial(terrain: AtlasData): string {
  const counts = new Map<string, number>();
  for (const frame of Object.values(terrain.frames)) {
    if (frame.type !== 'ground' || !frame.terrain) continue;
    counts.set(frame.terrain, (counts.get(frame.terrain) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'stone';
}

/** Asset-specific names live here; geometry always comes from the descriptor. */
function pack(source: PackSource): TilesetPack {
  return {
    id: source.id, terrainImage: source.terrainImage, terrain: source.terrain,
    propsImage: source.propsImage, props: source.props,
    tileWidth: source.terrain.meta.tileWidth ?? 128, tileHeight: source.terrain.meta.tileHeight ?? 64,
    elevationStep: source.terrain.meta.elevationStep ?? 32,
    defaultMaterial: primaryMaterial(source.terrain),
    propAliases: source.propAliases, theme: source.theme,
  };
}

export const FOREST_PACK: TilesetPack = pack({
  id: 'forest', terrainImage, terrain, propsImage, props,
  propAliases: { tree: 'tree_big_01', cart: 'wagon_01', rock: 'rock_medium_01', bush: 'bush_01' }, theme: 'forest',
});
const CAVE_PACK: TilesetPack = pack({
  id: 'cave', terrainImage: caveTerrainImage, terrain: caveTerrain,
  propsImage: cavePropsImage, props: caveProps,
  propAliases: { rock: 'boulder_medium_01', bush: 'stalagmite_01', decoration: 'mushroom_patch_01' }, theme: 'stone',
});
const DUNGEON_PACK: TilesetPack = pack({
  id: 'dungeon', terrainImage: dungeonTerrainImage, terrain: dungeonTerrain,
  propsImage: dungeonPropsImage, props: dungeonProps,
  propAliases: { rock: 'pillar_01', bush: 'broken_pillar_01', decoration: 'stone_scatter_01' }, theme: 'stone',
});
const MINE_PACK: TilesetPack = pack({
  id: 'mine', terrainImage: mineTerrainImage, terrain: mineTerrain,
  propsImage: minePropsImage, props: mineProps,
  propAliases: { cart: 'empty_cart_01', rock: 'crystal_large_01', bush: 'mine_support_01', decoration: 'rail_ne_01' }, theme: 'stone',
});
const RUINS_PACK: TilesetPack = pack({
  id: 'ruins', terrainImage: ruinsTerrainImage, terrain: ruinsTerrain,
  propsImage: ruinsPropsImage, props: ruinsProps,
  propAliases: { tree: 'dead_tree_01', cart: 'broken_cart_01', rock: 'stone_arch_01', bush: 'bush_01', decoration: 'fallen_leaves_01' }, theme: 'forest',
});
const VILLAGE_PACK: TilesetPack = pack({
  id: 'village', terrainImage: villageTerrainImage, terrain: villageTerrain,
  propsImage: villagePropsImage, props: villageProps,
  propAliases: { cart: 'barrel_01', rock: 'well_01', bush: 'flower_bush_01', decoration: 'bucket_01' }, theme: 'forest',
});

export const ATLAS_PACKS: Readonly<Record<string, TilesetPack>> = Object.freeze({
  forest: FOREST_PACK, cave: CAVE_PACK, dungeon: DUNGEON_PACK, mine: MINE_PACK, ruins: RUINS_PACK, village: VILLAGE_PACK,
});

/** Unknown ids stay unresolved so the legacy procedural board is never replaced silently. */
export function atlasPack(id: string | null): TilesetPack | undefined {
  return id ? ATLAS_PACKS[id] : undefined;
}

/** Opt in per authored map; legacy fixtures keep their exact original pack shape. */
export function withArchitecture(pack: TilesetPack): TilesetPack {
  return { ...pack, architectureImage, architecture };
}
