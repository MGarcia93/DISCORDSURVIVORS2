import campaignImage from '../assets/tilesets/campaign-architecture/campaign_architecture.png';
import campaignAtlas from '../assets/tilesets/campaign-architecture/campaign_architecture.json' with { type: 'json' };
import source from '../dev/phandalin/map.json' with { type: 'json' };
import sourceAtlas from '../dev/phandalin/tiles.json' with { type: 'json' };
import sourceImage from '../dev/phandalin/tiles.png';
import type { AtlasData, AtlasFrame, TilesetPack } from './tileset.js';

const cells = new Map(source.cells.map(cell => [`${cell.x},${cell.y}`, cell]));
const tiles = sourceAtlas.tiles as Record<string, { x: number; y: number; w: number; h: number;
  anchor: { x: number; y: number }; type: string }>;
const frames: Record<string, AtlasFrame> = Object.fromEntries(source.placements.map((placement, index) => {
  const tile = tiles[placement.tile]!;
  const scale = placement.scale ?? 1;
  const cell = cells.get(`${placement.x},${placement.y}`);
  const elevation = cell?.walkable ? cell.z : cell?.ground ?? 0;
  return [`phandalin_${index}`, { frame: { x: tile.x, y: tile.y, w: tile.w, h: tile.h }, scale,
    anchor: { x: tile.anchor.x - (placement.dx ?? 0) / scale,
      y: tile.anchor.y - (placement.dy ?? 0) / scale + (placement.z - elevation) * source.heightStep / scale },
    drawOrder: placement.layer, drawElevation: placement.z, type: 'prop' }];
}));
const meta = { size: { w: Math.max(...Object.values(tiles).map(tile => tile.x + tile.w)),
  h: Math.max(...Object.values(tiles).map(tile => tile.y + tile.h)) },
  tileWidth: source.tileWidth, tileHeight: source.tileHeight, elevationStep: source.heightStep };

/** Opt in only for the approved town and the newly authored campaign locations. */
export function withCampaignArt(mapId: string, pack: TilesetPack): TilesetPack {
  if (mapId === 'c2.village-street') return { ...pack, id: 'campaign-phandalin', authoredScene: true,
    tileWidth: source.tileWidth, tileHeight: source.tileHeight, elevationStep: source.heightStep,
    propsImage: sourceImage, props: { frames, meta } };
  if (/^c[234]\./.test(mapId) && pack.architecture) return { ...pack,
    architectureImage: campaignImage, architecture: campaignAtlas as unknown as AtlasData };
  return pack;
}
