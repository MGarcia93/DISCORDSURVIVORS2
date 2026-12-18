import { loadBattleMap } from '../../src/content/battleMap.js';
import type { BattleMap } from '../../src/content/battleMap.js';
import { atlasPack, withArchitecture } from '../tactical/environments.js';
import { withCragmawRock } from '../tactical/cragmawArt.js';
import { withCampaignArt } from '../tactical/campaignArt.js';
import { planSurface, planWalls, resolveAtlasProp, tileHash } from '../tactical/tileset.js';
import { projectCell, drawAtlasFrame, paintTerrainCell } from '../tactical/boardPainter.js';
import type { IsoCamera } from '../tactical/boardPainter.js';
import type { AtlasFrame, TerrainCell } from '../tactical/tileset.js';
import type { TilesetPack } from '../tactical/tileset.js';
import { characterSheet } from '../characterSheets.js';
import { enemySheet } from '../enemySheets.js';
import type { CharacterSheet } from '../characterSheets.js';
import { element } from './shared.js';
import { worldFraming } from './worldFraming.js';
import { encounterLabel, encounterOrder, mapPresentation } from './mapLabels.js';
import { resolveSprite, spriteSheetIds } from '../tactical/spriteRegistry.js';
import { encounterPreview, encountersForMap, type PreviewEncounter, type PreviewPlacement } from './encounterPreview.js';
import heroSources from '../../data/combat/heroes.json' with { type: 'json' };
import enemySources from '../../data/combat/enemies.json' with { type: 'json' };
import { CLIMBABLE_BUILDING_MAP, CLIMBABLE_BUILDING_APPEARANCE, CLIMBABLE_BUILDING_START } from '../tactical/climbableBuilding.js';
import { storyImageUrl } from '../tactical/chapter1ImageMaps.js';
import { imagePanelLattice } from '../tactical/imagePanelGrid.js';

/**
 * World sandbox: draws an authored battle map with the real tileset atlas and lets one
 * actor walk it with WASD. Read-only; combat rules live in the engine, not here.
 */
interface World {
  readonly id: string; readonly map: BattleMap; readonly pack: TilesetPack;
  readonly label: string; readonly order: number;
}

interface Actor {
  readonly id: string;
  readonly label: string;
  readonly sheet: CharacterSheet;
}

const mapModules = import.meta.glob('../../data/maps/*/*.json', { eager: true, import: 'default' }) as
  Readonly<Record<string, unknown>>;
const encounterModules = import.meta.glob('../../data/encounters/*.json', { eager: true, import: 'default' }) as
  Readonly<Record<string, readonly PreviewEncounter[]>>;
const encounters = Object.values(encounterModules).flat();
const actorSources = [...heroSources.heroes, ...enemySources.enemies];
const availableSheets = new Set(spriteSheetIds);

/** Every authored battle map; the list grows with the data folder, never with hand-written entries. */
const worlds: readonly World[] = Object.entries(mapModules)
  .map(([, source]) => {
    const map = loadBattleMap(source);
    const environment = atlasPack(map.tileset);
    if (!environment) throw new Error(`Unknown tileset ${map.tileset} for ${map.id}`);
    const basePack = map.id === CLIMBABLE_BUILDING_MAP.id ? CLIMBABLE_BUILDING_APPEARANCE.pack
      : map.props.some((prop) => prop.atlas === 'architecture') ? withArchitecture(environment) : environment;
    const pack = withCampaignArt(map.id, withCragmawRock(map.id, basePack));
    return { id: map.id, map, pack, ...mapPresentation(map.id, encountersForMap(encounters, map.id)) };
  })
  .sort((left, right) => (left.order - right.order) || left.id.localeCompare(right.id));

const heroIds = ['negro', 'jhony', 'papasito', 'papafrita'] as const;
const actors: readonly Actor[] = [
  ...heroIds.map((id) => ({ id, label: id, sheet: characterSheet(id) })),
  ...[0, 1, 2].flatMap((variant) => {
    const sheet = enemySheet(variant);
    return sheet ? [{ id: `enemy-${variant}`, label: ['goblin-guerrero', 'goblin-arquero', 'goblin-guardia'][variant]!, sheet }] : [];
  }),
];

const images = new Map<string, HTMLImageElement>();
const imageOf = (src: string): HTMLImageElement => {
  const existing = images.get(src);
  if (existing) return existing;
  const image = new Image();
  image.src = src;
  images.set(src, image);
  return image;
};

const TILE_W = 128;
const TILE_H = 64;
const scale = 0.72;

export function mountWorld(host: HTMLElement): void {
  const controls = element('div', 'filters');
  const worldSelect = element('select');
  worldSelect.dataset.testid = 'world';
  const byChapter = new Map<string, HTMLOptGroupElement>();
  for (const world of worlds) {
    const chapter = world.id.split('.')[0] ?? world.id;
    let group = byChapter.get(chapter);
    if (!group) {
      group = document.createElement('optgroup');
      group.label = chapter === 'dev' ? 'Development' : `Chapter ${chapter.replace(/^\D+/, '') || chapter}`;
      byChapter.set(chapter, group);
      worldSelect.append(group);
    }
    const option = element('option', undefined, world.label);
    option.title = world.id;
    option.value = world.id;
    group.append(option);
  }
  const actorSelect = element('select');
  actorSelect.dataset.testid = 'actor';
  for (const actor of actors) {
    const option = element('option', undefined, actor.label);
    option.value = actor.id;
    actorSelect.append(option);
  }
  const castToggle = element('input');
  castToggle.type = 'checkbox';
  castToggle.id = 'dev-show-cast';
  const castLabel = element('label', 'note', ' Show the cast');
  castLabel.htmlFor = 'dev-show-cast';
  const castWrap = element('span', 'filters');
  castWrap.append(castToggle, castLabel);
  const encounterSelect = element('select');
  encounterSelect.dataset.testid = 'encounter';
  const previewToggle = element('input');
  previewToggle.type = 'checkbox';
  previewToggle.id = 'dev-encounter-preview';
  previewToggle.dataset.testid = 'encounter-preview';
  const previewLabel = element('label', 'note', ' Show encounter preview');
  previewLabel.htmlFor = previewToggle.id;
  const panelsToggle = element('input');
  panelsToggle.type = 'checkbox';
  panelsToggle.id = 'dev-show-panels';
  panelsToggle.dataset.testid = 'show-panels';
  const panelsLabel = element('label', 'note', ' Show panels');
  panelsLabel.htmlFor = panelsToggle.id;
  const manualControls = element('span', 'filters');
  manualControls.append(element('span', 'note', 'Actor'), actorSelect, castWrap);
  const playBuilding = element('a', 'note', 'Play rooftop battle (4 vs 2)');
  playBuilding.href = '/tactical-battle.html?scene=climbable-building';
  playBuilding.dataset.testid = 'play-climbable-building';
  worldSelect.style.cssText = actorSelect.style.cssText = encounterSelect.style.cssText =
    'font: inherit; font-size: .8rem; padding: 7px 10px; border-radius: 4px; border: 1px solid #3a2c46; background: #191426; color: inherit;';
  controls.append(element('span', 'note', 'World'), worldSelect,
    element('span', 'note', 'Encounter'), encounterSelect, previewToggle, previewLabel,
    panelsToggle, panelsLabel, manualControls, playBuilding);
  const canvas = element('canvas');
  canvas.style.cssText = 'width: 100%; max-width: 1040px; border: 1px solid #3a2c46; border-radius: 6px; background: #0d0b12; image-rendering: pixelated; touch-action: none; cursor: pointer;';
  const status = element('p', 'note', 'Move with WASD or the arrow keys.');
  status.dataset.testid = 'world-status';
  const roster = element('ul', 'note');
  roster.dataset.testid = 'encounter-roster';
  host.append(controls, canvas, status, roster);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D unavailable');

  const params = new URLSearchParams(location.search);
  const pick = <T extends { id: string }>(list: readonly T[], key: string): T =>
    list.find((entry) => entry.id === params.get(key)) ?? list[0]!;
  const state = {
    world: worlds.find((world) => world.id === params.get('world')) ??
      worlds.find((world) => world.id === encounters.find((encounter) => encounter.id === params.get('encounter'))?.mapId) ?? worlds[0]!,
    actor: pick(actors, 'actor'),
    cell: { x: 2, y: 8 },
    from: { x: 2, y: 8 },
    started: 0,
    moving: false,
    frame: 0,
    cast: false,
    preview: params.get('preview') !== '0',
    showPanels: params.get('panels') !== '0',
    encounterId: null as string | null,
    placements: [] as PreviewPlacement[],
    selectedUnitId: null as string | null,
    hoverCell: null as { x: number; y: number } | null,
  };
  worldSelect.value = state.world.id;
  actorSelect.value = state.actor.id;
  panelsToggle.checked = state.showPanels;
  let drag: { unitId: string; start: { x: number; y: number }; moved: boolean } | null = null;

  function updateStatus(): void {
    const showing = state.preview && state.encounterId !== null;
    if (showing) {
      const selected = state.placements.find((unit) => unit.combatantId === state.selectedUnitId);
      status.textContent = selected
        ? `Selected ${selected.side === 'ally' ? 'ally' : 'enemy'} ${selected.name} — drag it or click any panel to move it.`
        : 'Drag any unit (or select it in the list) and click any panel to move it. Blue: allies; red: enemies.';
      return;
    }
    status.textContent = state.encounterId
      ? 'Move with WASD or click a panel to place the walker.'
      : 'No authored encounter for this map. Move with WASD or click a panel to place the walker.';
  }

  function renderRoster(): void {
    roster.replaceChildren(...state.placements.map((unit) => {
      const item = element('li', undefined,
        `${unit.side === 'ally' ? 'Ally' : 'Enemy'}: ${unit.name} — (${unit.cell.x}, ${unit.cell.y}), height ${unit.elevation}` +
        (unit.artStatus === 'ready' ? '' : ` — art pending (${unit.artStatus})`));
      item.dataset.unit = unit.combatantId;
      item.dataset.side = unit.side;
      item.dataset.cell = `${unit.cell.x},${unit.cell.y}`;
      item.dataset.art = unit.artStatus;
      item.dataset.selected = unit.combatantId === state.selectedUnitId ? 'true' : 'false';
      item.style.cursor = 'pointer';
      if (unit.combatantId === state.selectedUnitId) {
        item.style.background = '#2a2440';
        item.style.color = '#f0c07a';
      }
      item.addEventListener('click', () => {
        state.selectedUnitId = unit.combatantId;
        renderRoster();
        updateStatus();
      });
      return item;
    }));
  }

  function refreshPreview(requestedId: string | null = state.encounterId): void {
    const choices = [...encountersForMap(encounters, state.world.id)]
      .sort((a, b) => encounterOrder(a.id) - encounterOrder(b.id) || a.id.localeCompare(b.id));
    const chosen = choices.find((encounter) => encounter.id === requestedId) ?? choices[0] ?? null;
    state.encounterId = chosen?.id ?? null;
    playBuilding.hidden = state.world.id !== CLIMBABLE_BUILDING_MAP.id;
    encounterSelect.replaceChildren(...choices.map((encounter) => {
      const option = element('option', undefined, encounterLabel(encounter.id));
      option.title = encounter.id;
      option.value = encounter.id;
      return option;
    }));
    if (!chosen) encounterSelect.append(element('option', undefined, 'No authored encounters'));
    encounterSelect.disabled = !chosen;
    if (chosen) encounterSelect.value = chosen.id;
    state.placements = encounterPreview(chosen, actorSources, availableSheets, state.world.map.terrain.tiles)
      .map((unit) => ({ ...unit, cell: { ...unit.cell } }));
    state.selectedUnitId = null;
    state.hoverCell = null;
    drag = null;
    previewToggle.checked = state.preview;
    const showing = state.preview && !!chosen;
    manualControls.style.display = showing ? 'none' : '';
    roster.hidden = !showing;
    renderRoster();
    updateStatus();
  }
  refreshPreview(params.get('encounter'));

  const blocked = (world: World, x: number, y: number): boolean => {
    const tile = world.map.terrain.tiles.find((entry) => entry.cell.x === x && entry.cell.y === y);
    return !tile || tile.blocked;
  };

  /** Size the canvas to the whole board; the browser scales it down to the card. */
  let originX = 0, originY = 140;
  const fit = (world: World): void => {
    if (world.map.imageMap) {
      // Painted maps are authored at 8x the 280x160 reference canvas.
      canvas.width = world.map.imageMap.reference.width * 8;
      canvas.height = world.map.imageMap.reference.height * 8;
      return;
    }
    const framing = worldFraming(world.map, world.pack);
    canvas.width = framing.width;
    canvas.height = framing.height;
    originX = framing.originX;
    originY = framing.originY;
  };

  /** Start near the middle of the board, on the closest walkable cell. */
  const place = (world: World): void => {
    if (world.id === CLIMBABLE_BUILDING_MAP.id) {
      state.cell = { ...CLIMBABLE_BUILDING_START };
      state.from = { ...state.cell };
      return;
    }
    const cx = world.map.terrain.width / 2;
    const cy = world.map.terrain.height / 2;
    let best: { x: number; y: number } | null = null;
    let bestDistance = Infinity;
    for (let y = 0; y < world.map.terrain.height; y++) {
      for (let x = 0; x < world.map.terrain.width; x++) {
        if (blocked(world, x, y)) continue;
        if (world.map.props.some((prop) => prop.cell.x === x && prop.cell.y === y)) continue;
        const distance = (x - cx) ** 2 + (y - cy) ** 2;
        if (distance < bestDistance) { bestDistance = distance; best = { x, y }; }
      }
    }
    if (best) state.cell = { ...best };
    state.from = { ...state.cell };
  };

  const projectWorld = (world: World, x: number, y: number, elevation: number): { x: number; y: number } => {
    const imageMap = world.map.imageMap;
    if (imageMap) {
      const imageScale = canvas.width / imageMap.reference.width;
      return {
        x: (imageMap.origin.x + (x - y) * (imageMap.diamond.width / 2)) * imageScale,
        y: (imageMap.origin.y + (x + y) * (imageMap.diamond.height / 2)
          - elevation * (imageMap.heightStep ?? 0)) * imageScale,
      };
    }
    const camera: IsoCamera = {
      originX, originY, viewWidth: canvas.width, viewHeight: canvas.height,
      tileWidth: TILE_W, tileHeight: TILE_H, elevationStep: world.pack.elevationStep, zoom: 1,
    };
    return projectCell({ x, y }, elevation, camera);
  };

  let imageGridLayer: { key: string; canvas: HTMLCanvasElement } | undefined;
  /** Whole-image lattice: every painted cell reads as a panel; only map tiles are walkable. */
  const drawImagePanelGrid = (world: World, imageMap: NonNullable<BattleMap['imageMap']>): void => {
    const image = imageOf(storyImageUrl(imageMap.image));
    if (!image.complete || !image.naturalWidth) return;
    const key = `${world.id}:${canvas.width}x${canvas.height}:${image.src}`;
    if (imageGridLayer?.key !== key) {
      const layer = document.createElement('canvas');
      layer.width = canvas.width;
      layer.height = canvas.height;
      const layerCtx = layer.getContext('2d');
      if (!layerCtx) return;
      const known = world.map.terrain.tiles.map((tile) => ({
        cell: tile.cell, elevation: tile.elevation,
        material: world.map.materials.find((entry) => entry.cell.x === tile.cell.x
          && entry.cell.y === tile.cell.y)?.material ?? world.pack.defaultMaterial,
      }));
      const panels = imagePanelLattice(imageMap, known, image);
      const imageScale = canvas.width / imageMap.reference.width;
      const halfW = (imageMap.diamond.width / 2) * imageScale;
      const halfH = (imageMap.diamond.height / 2) * imageScale;
      for (const panel of panels) {
        const cx = (imageMap.origin.x + (panel.cell.x - panel.cell.y) * (imageMap.diamond.width / 2)) * imageScale;
        const cy = (imageMap.origin.y + (panel.cell.x + panel.cell.y) * (imageMap.diamond.height / 2)
          - panel.elevation * (imageMap.heightStep ?? 0)) * imageScale;
        const top = { x: cx, y: cy - halfH };
        const right = { x: cx + halfW, y: cy };
        const bottom = { x: cx, y: cy + halfH };
        const left = { x: cx - halfW, y: cy };
        const hash = tileHash(panel.cell.x, panel.cell.y);
        const even = hash % 2 === 0;
        layerCtx.beginPath();
        layerCtx.moveTo(top.x, top.y); layerCtx.lineTo(right.x, right.y);
        layerCtx.lineTo(bottom.x, bottom.y); layerCtx.lineTo(left.x, left.y);
        layerCtx.closePath();
        const shade = layerCtx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
        shade.addColorStop(0, even ? 'rgba(255,250,232,0.11)' : 'rgba(255,250,232,0.07)');
        shade.addColorStop(0.45, 'rgba(255,255,255,0.015)');
        shade.addColorStop(1, even ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0.14)');
        layerCtx.fillStyle = shade;
        layerCtx.fill();
        layerCtx.lineWidth = 2.7;
        layerCtx.strokeStyle = 'rgba(8,12,8,0.34)';
        layerCtx.stroke();
        layerCtx.strokeStyle = 'rgba(255,246,222,0.12)';
        layerCtx.beginPath();
        layerCtx.moveTo(left.x, left.y); layerCtx.lineTo(top.x, top.y); layerCtx.lineTo(right.x, right.y);
        layerCtx.stroke();
      }
      imageGridLayer = { key, canvas: layer };
    }
    context.drawImage(imageGridLayer.canvas, 0, 0);
  };

  const drawFrame = (sheet: CharacterSheet, animation: 'idle' | 'walk', frame: number,
    screenX: number, screenY: number, spriteScale = scale): void => {
    const map = sheet.map;
    const indices = map.animations[animation]?.indices ?? map.animations.idle?.indices ?? [0];
    const index = indices[frame % indices.length]!;
    const column = index % map.columns;
    const row = Math.floor(index / map.columns);
    const image = imageOf(sheet.image);
    if (!image.complete) return;
    const anchor = map.anchorPixels;
    const width = map.frameWidth * spriteScale;
    const height = map.frameHeight * spriteScale;
    context.drawImage(image,
      column * map.frameWidth, row * map.frameHeight, map.frameWidth, map.frameHeight,
      screenX - anchor.x * spriteScale, screenY - anchor.y * spriteScale, width, height);
  };

  const render = (now: number): void => {
    const world = state.world;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const imageMap = world.map.imageMap;
    const spriteScale = imageMap ? 0.52 : scale;
    if (imageMap) {
      const background = imageOf(storyImageUrl(imageMap.image));
      context.fillStyle = '#0b0712';
      context.fillRect(0, 0, canvas.width, canvas.height);
      if (background.complete) context.drawImage(background, 0, 0, canvas.width, canvas.height);
    }
    const camera: IsoCamera = {
      originX, originY, viewWidth: canvas.width, viewHeight: canvas.height,
      tileWidth: TILE_W, tileHeight: TILE_H, elevationStep: world.pack.elevationStep, zoom: 1,
    };
    const imageScale = imageMap ? canvas.width / imageMap.reference.width : 0;
    const project = (x: number, y: number, elevation: number): { x: number; y: number } =>
      projectWorld(world, x, y, elevation);
    const walkRatio = state.moving ? Math.min(1, (now - state.started) / 220) : 1;
    const walkerPoint = (grounded: boolean) => {
      const height = (cell: { x: number; y: number }) => grounded
        ? world.map.terrain.tiles.find((tile) => tile.cell.x === cell.x && tile.cell.y === cell.y)?.elevation ?? 0 : 1;
      const from = project(state.from.x, state.from.y, height(state.from));
      const to = project(state.cell.x, state.cell.y, height(state.cell));
      return { x: from.x + (to.x - from.x) * walkRatio, y: from.y + (to.y - from.y) * walkRatio };
    };

    const cells: TerrainCell[] = world.map.terrain.tiles.map((tile) => ({
      cell: tile.cell,
      elevation: tile.elevation,
      material: world.map.materials.find((entry) => entry.cell.x === tile.cell.x && entry.cell.y === tile.cell.y)?.material
        ?? world.pack.defaultMaterial,
    }));
    const terrainImage = imageOf(world.pack.terrainImage);
    const drawAtlas = (image: HTMLImageElement, frame: AtlasFrame | undefined, point: { x: number; y: number }): void => {
      if (frame) drawAtlasFrame(context, image, frame, point, 1);
    };

    const ordered = [...cells].sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y));
    if (!imageMap) {
      for (const tile of world.pack.authoredScene ? [] : ordered) {
        paintTerrainCell({ ctx: context, camera, pack: world.pack, image: terrainImage, cell: tile.cell,
          elevation: tile.elevation,
          plan: { absent: tile.material === 'void', surface: planSurface(world.pack.terrain, tile, cells),
            walls: planWalls(world.pack.terrain, tile, cells, world.pack.elevationStep) } });
      }
    }
    if (state.showPanels && imageMap) drawImagePanelGrid(world, imageMap);
    if (state.showPanels) {
      const halfW = imageMap ? (imageMap.diamond.width / 2) * imageScale : TILE_W / 2;
      const halfH = imageMap ? (imageMap.diamond.height / 2) * imageScale : TILE_H / 2;
      const panels = world.map.terrain.tiles.filter((tile) => !tile.blocked)
        .sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y) || a.elevation - b.elevation);
      for (const tile of panels) {
        const p = project(tile.cell.x, tile.cell.y, tile.elevation);
        context.beginPath();
        context.moveTo(p.x, p.y - halfH);
        context.lineTo(p.x + halfW, p.y);
        context.lineTo(p.x, p.y + halfH);
        context.lineTo(p.x - halfW, p.y);
        context.closePath();
        context.fillStyle = 'rgba(130,220,255,0.09)';
        context.fill();
        context.lineWidth = 3;
        context.strokeStyle = 'rgba(180,238,255,0.52)';
        context.stroke();
      }
      if (state.hoverCell) {
        const target = world.map.terrain.tiles.find((tile) => tile.cell.x === state.hoverCell!.x && tile.cell.y === state.hoverCell!.y);
        if (target && !target.blocked) {
          const p = project(target.cell.x, target.cell.y, target.elevation);
          context.beginPath();
          context.moveTo(p.x, p.y - halfH);
          context.lineTo(p.x + halfW, p.y);
          context.lineTo(p.x, p.y + halfH);
          context.lineTo(p.x - halfW, p.y);
          context.closePath();
          context.fillStyle = 'rgba(240,192,122,0.28)';
          context.fill();
          context.lineWidth = 4;
          context.strokeStyle = '#f0c07a';
          context.stroke();
        }
      }
    }
    const drawProp = (prop: BattleMap['props'][number]): void => {
      if (imageMap) return;
      const tile = cells.find((entry) => entry.cell.x === prop.cell.x && entry.cell.y === prop.cell.y);
      const resolved = resolveAtlasProp(world.pack, prop.sprite, prop.atlas);
      if (!resolved) return;
      drawAtlas(imageOf(resolved.image), resolved.frame,
        project(prop.cell.x, prop.cell.y, tile?.elevation ?? 0));
    };
    if (state.preview && state.encounterId) {
      const items = imageMap ? [] : world.map.props.map((prop) => ({
        depth: prop.cell.x + prop.cell.y + Math.max(0, ...(prop.footprint ?? []).map((cell) => cell.x + cell.y)),
        order: resolveAtlasProp(world.pack, prop.sprite, prop.atlas)?.frame.drawOrder
          ?? (prop.layer === 'ground' ? 0 : 1), draw: () => drawProp(prop),
      }));
      for (const unit of state.placements) items.push({ depth: unit.cell.x + unit.cell.y,
        order: world.pack.authoredScene ? 4.5 : 2, draw: () => {
        const point = project(unit.cell.x, unit.cell.y, unit.elevation);
        context.save();
        context.strokeStyle = unit.side === 'ally' ? '#78bfff' : '#ff7777';
        context.lineWidth = 3;
        context.beginPath();
        context.ellipse(point.x, point.y, 25, 12, 0, 0, Math.PI * 2);
        context.stroke();
        if (unit.combatantId === state.selectedUnitId) {
          context.strokeStyle = '#f0c07a';
          context.lineWidth = 4;
          context.beginPath();
          context.ellipse(point.x, point.y, 30, 15, 0, 0, Math.PI * 2);
          context.stroke();
        }
        const sprite = unit.sheetId ? resolveSprite(unit.sheetId) : null;
        if (sprite) drawFrame(sprite, 'idle', state.frame, point.x, point.y, spriteScale);
        else {
          context.fillStyle = '#ffe2a0';
          context.font = '18px monospace';
          context.textAlign = 'center';
          context.fillText(`${unit.name} · art pending`, point.x, point.y - 20);
        }
        context.restore();
      } });
      items.sort((a, b) => a.depth - b.depth || a.order - b.order).forEach((item) => item.draw());
      return;
    }
    if (world.pack.authoredScene || world.map.props.some((prop) => prop.atlas === 'architecture') || world.id === CLIMBABLE_BUILDING_MAP.id) {
      const elevationAt = (x: number, y: number): number =>
        cells.find((tile) => tile.cell.x === x && tile.cell.y === y)?.elevation ?? 0;
      const items = world.map.props.map((prop) => ({
        depth: prop.cell.x + prop.cell.y + Math.max(0, ...(prop.footprint ?? []).map((cell) => cell.x + cell.y)),
        order: resolveAtlasProp(world.pack, prop.sprite, prop.atlas)?.frame.drawOrder
          ?? (prop.layer === 'ground' ? 0 : 1), draw: () => drawProp(prop),
      }));
      const addActor = (sheet: CharacterSheet, x: number, y: number, moving: boolean, offset = 0): void => {
        const fromDepth = state.from.x + state.from.y;
        items.push({ depth: moving ? fromDepth + (x + y - fromDepth) * walkRatio : x + y,
          order: world.pack.authoredScene ? 4.5 : 2, draw: () => {
          const point = moving ? walkerPoint(true) : project(x, y, elevationAt(x, y));
          drawFrame(sheet, moving ? 'walk' : 'idle', state.frame + offset, point.x, point.y, spriteScale);
        } });
      };
      addActor(state.actor.sheet, state.cell.x, state.cell.y, state.moving);
      if (state.cast) actors.slice(0, 6).forEach((actor, index) => {
        const x = 3 + index, y = world.map.terrain.height - 4;
        if (!blocked(world, x, y)) addActor(actor.sheet, x, y, false, index);
      });
      items.sort((a, b) => a.depth - b.depth || a.order - b.order).forEach((item) => item.draw());
      if (world.id === CLIMBABLE_BUILDING_MAP.id) {
        const height = elevationAt(state.cell.x, state.cell.y);
        const text = `Walker: (${state.cell.x}, ${state.cell.y}), height ${height}. Climb the east stairs, cross the roof and descend the west stairs. Use Play rooftop battle for combat.`;
        if (status.textContent !== text) status.textContent = text;
      }
      return;
    }
    for (const prop of [...world.map.props].sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y))) drawProp(prop);

    const actorPoint = walkerPoint(false);
    drawFrame(state.actor.sheet, state.moving ? 'walk' : 'idle', state.frame, actorPoint.x, actorPoint.y, spriteScale);

    if (state.cast) {
      const cast = [actors[0]!, actors[1]!, actors[2]!, actors[3]!, actors[4]!, actors[5]!];
      cast.forEach((actor, index) => {
        const point = project(3 + index, world.map.terrain.height - 4, 1);
        drawFrame(actor.sheet, 'idle', state.frame + index, point.x, point.y, spriteScale);
      });
    }
  };

  function panelAt(world: World, point: { x: number; y: number }): { x: number; y: number } | null {
    const imageMap = world.map.imageMap;
    const halfW = imageMap ? (imageMap.diamond.width / 2) * (canvas.width / imageMap.reference.width) : TILE_W / 2;
    const halfH = imageMap ? (imageMap.diamond.height / 2) * (canvas.width / imageMap.reference.width) : TILE_H / 2;
    const candidates = world.map.terrain.tiles.filter((tile) => !tile.blocked)
      .sort((a, b) => (b.cell.x + b.cell.y) - (a.cell.x + a.cell.y) || b.elevation - a.elevation);
    for (const tile of candidates) {
      const center = projectWorld(world, tile.cell.x, tile.cell.y, tile.elevation);
      if (Math.abs(point.x - center.x) / halfW + Math.abs(point.y - center.y) / halfH <= 1) {
        return { x: tile.cell.x, y: tile.cell.y };
      }
    }
    return null;
  }

  function placementAt(point: { x: number; y: number }): PreviewPlacement | null {
    const spriteScale = state.world.map.imageMap ? 0.52 : scale;
    let best: { unit: PreviewPlacement; distance: number } | null = null;
    for (const unit of state.placements) {
      const foot = projectWorld(state.world, unit.cell.x, unit.cell.y, unit.elevation);
      const frame = unit.sheetId ? resolveSprite(unit.sheetId)?.map : null;
      const width = (frame?.frameWidth ?? 128) * spriteScale;
      const height = (frame?.frameHeight ?? 128) * spriteScale;
      const anchorX = (frame?.anchorPixels.x ?? (frame?.frameWidth ?? 128) / 2) * spriteScale;
      const anchorY = (frame?.anchorPixels.y ?? (frame?.frameHeight ?? 128)) * spriteScale;
      const left = foot.x - anchorX;
      const top = foot.y - anchorY;
      if (point.x < left - 4 || point.x > left + width + 4 || point.y < top - 4 || point.y > top + height + 4) continue;
      const distance = (point.x - foot.x) ** 2 + (point.y - (foot.y - height / 2)) ** 2;
      if (!best || distance < best.distance) best = { unit, distance };
    }
    return best?.unit ?? null;
  }

  function canvasPoint(event: PointerEvent): { x: number; y: number } {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * canvas.width / Math.max(1, bounds.width),
      y: (event.clientY - bounds.top) * canvas.height / Math.max(1, bounds.height),
    };
  }

  function movePlacement(unitId: string, cell: { x: number; y: number }): boolean {
    const tile = state.world.map.terrain.tiles.find((entry) =>
      entry.cell.x === cell.x && entry.cell.y === cell.y && !entry.blocked);
    if (!tile) return false;
    const current = state.placements.find((unit) => unit.combatantId === unitId);
    if (!current) return false;
    if (current.cell.x === cell.x && current.cell.y === cell.y && current.elevation === tile.elevation) return true;
    state.placements = state.placements.map((unit) => unit.combatantId === unitId
      ? { ...unit, cell: { x: cell.x, y: cell.y }, elevation: tile.elevation }
      : unit);
    if (state.preview && state.encounterId) renderRoster();
    return true;
  }

  const animate = (now: number): void => {
    if (state.moving) {
      const ratio = Math.min(1, (now - state.started) / 220);
      if (ratio >= 1) state.moving = false;
    }
    state.frame = Math.floor(now / 120);
    render(now);
    requestAnimationFrame(animate);
  };

  const move = (dx: number, dy: number): void => {
    if (state.moving) return;
    const target = { x: state.cell.x + dx, y: state.cell.y + dy };
    if (blocked(state.world, target.x, target.y)) return;
    const tiles = state.world.map.terrain.tiles;
    const height = (cell: { x: number; y: number }): number =>
      tiles.find((tile) => tile.cell.x === cell.x && tile.cell.y === cell.y)?.elevation ?? 0;
    if (Math.abs(height(target) - height(state.cell)) > 1) return;
    state.from = { ...state.cell };
    state.cell = target;
    state.moving = true;
    state.started = performance.now();
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const point = canvasPoint(event);
    if (state.preview && state.encounterId) {
      const unit = placementAt(point);
      if (unit) {
        state.selectedUnitId = unit.combatantId;
        renderRoster();
        updateStatus();
        drag = { unitId: unit.combatantId, start: point, moved: false };
        canvas.setPointerCapture?.(event.pointerId);
        event.preventDefault();
        return;
      }
      const cell = panelAt(state.world, point);
      if (cell && state.selectedUnitId) movePlacement(state.selectedUnitId, cell);
      return;
    }
    const cell = panelAt(state.world, point);
    if (cell) {
      state.moving = false;
      state.from = { ...cell };
      state.cell = { ...cell };
      state.hoverCell = null;
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const point = canvasPoint(event);
    if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 6) return;
    drag.moved = true;
    const cell = panelAt(state.world, point);
    state.hoverCell = cell;
    if (cell) movePlacement(drag.unitId, cell);
  });
  const finishDrag = (event: PointerEvent) => {
    if (!drag) return;
    drag = null;
    state.hoverCell = null;
    if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  };
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  window.addEventListener('keydown', (event) => {
    const keys: Record<string, readonly [number, number]> = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    };
    const delta = keys[event.key];
    if (!delta) return;
    if (state.preview && state.encounterId) return;
    event.preventDefault();
    move(delta[0], delta[1]);
  });

  /** The page is id-driven: the URL is the source of truth, like the battle scene param. */
  const syncUrl = (): void => {
    const next = new URLSearchParams(location.search);
    next.set('world', state.world.id);
    next.set('actor', state.actor.id);
    if (state.encounterId) next.set('encounter', state.encounterId);
    else next.delete('encounter');
    if (state.preview) next.delete('preview');
    else next.set('preview', '0');
    if (state.showPanels) next.delete('panels');
    else next.set('panels', '0');
    history.replaceState(null, '', `${location.pathname}?${next.toString()}`);
  };

  worldSelect.addEventListener('change', () => {
    state.world = worlds.find((entry) => entry.id === worldSelect.value) ?? worlds[0]!;
    state.moving = false;
    fit(state.world);
    place(state.world);
    refreshPreview();
    syncUrl();
  });
  actorSelect.addEventListener('change', () => {
    state.actor = actors.find((entry) => entry.id === actorSelect.value) ?? actors[0]!;
    syncUrl();
  });
  castToggle.addEventListener('change', () => { state.cast = castToggle.checked; });
  encounterSelect.addEventListener('change', () => {
    refreshPreview(encounterSelect.value);
    syncUrl();
  });
  previewToggle.addEventListener('change', () => {
    state.preview = previewToggle.checked;
    state.moving = false;
    refreshPreview();
    syncUrl();
  });
  panelsToggle.addEventListener('change', () => {
    state.showPanels = panelsToggle.checked;
    syncUrl();
  });

  fit(state.world);
  place(state.world);
  requestAnimationFrame(animate);
}
