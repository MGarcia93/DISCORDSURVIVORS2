import { loadBattleMap } from '../../src/content/battleMap.js';
import type { BattleMap } from '../../src/content/battleMap.js';
import { atlasPack, withArchitecture } from '../tactical/environments.js';
import { withCragmawRock } from '../tactical/cragmawArt.js';
import { withCampaignArt } from '../tactical/campaignArt.js';
import { planSurface, planWalls, resolveAtlasProp } from '../tactical/tileset.js';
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
  const manualControls = element('span', 'filters');
  manualControls.append(element('span', 'note', 'Actor'), actorSelect, castWrap);
  const playBuilding = element('a', 'note', 'Play rooftop battle (4 vs 2)');
  playBuilding.href = '/tactical-battle.html?scene=climbable-building';
  playBuilding.dataset.testid = 'play-climbable-building';
  worldSelect.style.cssText = actorSelect.style.cssText = encounterSelect.style.cssText =
    'font: inherit; font-size: .8rem; padding: 7px 10px; border-radius: 4px; border: 1px solid #3a2c46; background: #191426; color: inherit;';
  controls.append(element('span', 'note', 'World'), worldSelect,
    element('span', 'note', 'Encounter'), encounterSelect, previewToggle, previewLabel, manualControls, playBuilding);
  const canvas = element('canvas');
  canvas.style.cssText = 'width: 100%; max-width: 1040px; border: 1px solid #3a2c46; border-radius: 6px; background: #0d0b12; image-rendering: pixelated;';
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
    encounterId: null as string | null,
    placements: [] as readonly PreviewPlacement[],
  };
  worldSelect.value = state.world.id;
  actorSelect.value = state.actor.id;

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
    state.placements = encounterPreview(chosen, actorSources, availableSheets, state.world.map.terrain.tiles);
    previewToggle.checked = state.preview;
    const showing = state.preview && !!chosen;
    manualControls.style.display = showing ? 'none' : '';
    roster.hidden = !showing;
    roster.replaceChildren(...state.placements.map((unit) => {
      const item = element('li', undefined,
        `${unit.side === 'ally' ? 'Ally' : 'Enemy'}: ${unit.name} — (${unit.cell.x}, ${unit.cell.y}), height ${unit.elevation}` +
        (unit.artStatus === 'ready' ? '' : ` — art pending (${unit.artStatus})`));
      item.dataset.unit = unit.combatantId;
      item.dataset.side = unit.side;
      item.dataset.cell = `${unit.cell.x},${unit.cell.y}`;
      item.dataset.art = unit.artStatus;
      return item;
    }));
    status.textContent = showing
      ? 'Authored starting positions. Blue: allies; red: enemies. Disable the preview to walk the sandbox.'
      : chosen ? 'Move with WASD or the arrow keys.' : 'No authored encounter for this map. Move with WASD or the arrow keys.';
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
    const project = (x: number, y: number, elevation: number): { x: number; y: number } => {
      if (imageMap) {
        return {
          x: (imageMap.origin.x + (x - y) * (imageMap.diamond.width / 2)) * imageScale,
          y: (imageMap.origin.y + (x + y) * (imageMap.diamond.height / 2)
            - elevation * (imageMap.heightStep ?? 0)) * imageScale,
        };
      }
      return projectCell({ x, y }, elevation, camera);
    };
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

  fit(state.world);
  place(state.world);
  requestAnimationFrame(animate);
}
