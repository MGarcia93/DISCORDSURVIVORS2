/**
 * Reusable tactical battle presentation (W8/W9).
 *
 * Rendering and input only: every rule change goes through the injected command submit, so the same
 * component serves the standalone demo and a campaign encounter. The host owns the element; the
 * screen owns one presentation lifetime and never queries document-wide element IDs.
 */
import type { Cell } from '../../src/combat/board.js';
import { tileAt } from '../../src/combat/board.js';
import type { ConditionResult } from '../../src/combat/conditionCombat.js';
import type { TacticalSession } from '../../src/combat/tacticalSession.js';
import { reachableMoves, type ReachableMove } from '../../src/combat/movement.js';
import { previewTacticalAbility, tacticalTargetableCells } from '../../src/combat/tacticalTurn.js';
import { potionTargetIds } from '../../src/combat/interaction.js';
import { consumableById, consumableLabel } from '../consumables.js';
import { describeAbility } from './abilityInfo.js';
import type { AbilityDefinition } from '../../src/content/types.js';
import type { AttackResolution } from '../../src/combat/resolveAttack.js';
import type { BattleFact } from '../../src/presentation/battleFacts.js';
import { battleOutcomeText } from '../../src/presentation/battleOutcomeText.js';
import type { TacticalBattleView, TacticalCommand } from '../../src/presentation/tacticalBattleSession.js';
import { type CharacterId, characterAt } from '../characters.js';
import { characterSprite, type CharacterSpriteState } from '../characterSprites.js';
import { characterSheet, frameRect } from '../characterSheets.js';
import { cachedImage, preloadImage } from '../assets/imageCache.js';
import { BOARD_THEMES, type BoardProp, type BoardThemeName } from './themes.js';
import { enemySheet, ENEMY_SHEET_VARIANTS } from '../enemySheets.js';
import { resolveSprite, type ResolvedSprite } from './spriteRegistry.js';
import { enemyFigureArt, ENEMY_FIGURE_VARIANTS } from '../enemies.js';
import { facingToward } from './facing.js';
import { STRIKE_MS, strikeClip, strikeFrameIndex } from './strikeAnimation.js';
import { BOARD_ZOOM_STEP, clampBoardZoom, createBoardZoomSettings, zoomedMapScale } from './boardZoom.js';
import { portraitSource } from '../portraits.js';
import { heroPortrait } from '../heroPortraits.js';
import { clientToFrame, elementBoxInFrame, frameToClient } from '../gameViewport.js';
import './screen.css';
import { planSurface, planWalls, resolveAtlasProp, spritePlacement, tileHash, validateAtlas } from './tileset.js';
import { sceneryOpacity } from './sceneryOcclusion.js';
import { clampMapPan, combatMapZoom, imageMapViewport, mapFocusPan, mapFocusTargetY } from './imageMapViewport.js';
import type { AtlasFrame, BoardAppearance, TerrainCell } from './tileset.js';
import { projectCell, cellDiamond, drawAtlasFrame, paintTerrainCell } from './boardPainter.js';
import type { IsoCamera } from './boardPainter.js';

type Snapshot = TacticalSession['snapshot'];
type Mode = 'idle' | 'move' | 'target' | 'item' | 'over' | 'busy';

export interface TacticalTurnResult {
  readonly view: TacticalBattleView;
  /** Facts of this command, when the driver can expose them; they only drive feedback. */
  readonly facts?: readonly BattleFact[];
}
export type TacticalSubmit = (command: TacticalCommand) =>
  ConditionResult<TacticalTurnResult> | Promise<ConditionResult<TacticalTurnResult>>;
export interface TacticalScreenOptions {
  readonly host: HTMLElement;
  readonly initial: TacticalBattleView;
  readonly submit: TacticalSubmit;
  readonly restart?: () => void;
  readonly theme?: BoardThemeName | undefined;
  readonly props?: readonly BoardProp[] | undefined;
  readonly road?: readonly { x: number; y: number }[] | undefined;
  readonly appearance?: BoardAppearance | undefined;
  /** Opens the host's pause menu when Escape is not consumed by aiming, menus or the HUD. */
  readonly onPause?: (() => void) | undefined;
}
export interface TacticalScreen {
  readonly update: (view: TacticalBattleView) => void;
  /** Flow container for comment overlays; keeps them out of the board on narrow screens. */
  readonly commentsHost: HTMLElement;
  readonly dispose: () => void;
}

interface DiceMark {
  readonly kind: 'dice' | 'plate';
  readonly x: number; readonly y: number; readonly roll: number; readonly bonus: number;
  readonly total: number; readonly label: string; readonly result: string; readonly color: string;
  readonly start: number;
}
interface MoveAnim {
  readonly unitId: string; readonly path: readonly Cell[]; readonly start: number;
  readonly step: number; readonly move: number;
}
interface Vfx {
  readonly kind: 'slash' | 'bolt' | 'burst' | 'heal' | 'sheet';
  readonly sheetId?: string;
  readonly from: { x: number; y: number } | null; readonly to: { x: number; y: number };
  readonly start: number; readonly duration: number; readonly color: string;
}
interface HitMark { readonly unitId: string; readonly start: number }
/** Scheduled orientation change so a defender turns when the swing starts, not when it is queued. */
interface TurnMark {
  readonly unitId: string;
  readonly mirror: 1 | -1 | null;
  readonly view: 'front' | 'back';
  readonly start: number;
}
/** Read-only snapshot of scheduled feedback, exposed for the browser regressions. */
interface TacticalAnimationProbe {
  readonly walks: readonly { readonly unitId: string; readonly start: number; readonly end: number }[];
  readonly dice: readonly number[];
  readonly hits: readonly { readonly unitId: string; readonly start: number }[];
}

// Forest atlas: 128×64 top diamond and 32 pixels per elevation level.
const TILE_W = 128;
const TILE_H = 64;
const LEVEL_H = 32;
const ORIGIN_Y = 110;
/** Camera zoom: the board may overflow the viewport instead of shrinking into it. */
const CAMERA_COVER = 1.32;
const CAMERA_FIT_MIN = 0.55;
/**
 * Atlas pixel art is drawn at 1:1 so the source pixels stay crisp. This floor lifts the board
 * slightly above 1:1 so the scene reads ~10% larger; any overflow is panned, never fitted away.
 */
const ATLAS_BASE_ZOOM = 1.1;
const FIGURE_H = 160;
const FIGURE_FEET_OFFSET = 10;
const ENEMY_FIGURE_H = 160;
const DICE_LIFE = 2600;
const DICE_LIFT = 210;
const DICE_MIN_Y = 72;
const DICE_ROLL = 420;
const ENEMY_COLORS = ['#c0605a', '#8f6bb5'];
const ABILITY_COLORS: Record<string, string> = {
  sword: '#ff7b6b', bow: '#f0d08a', fireball: '#ff9a3c', heal: '#7fe0a8', claw: '#ff7b6b', spit: '#b98cff',
};
const WALK_STEP = 176;
const WALK_MOVE = 122;

const MARKUP = `
<div class="tactical-shell">
  <header class="tactical-topbar">
    <span class="tactical-tag">Tactical battle</span>
    <span class="tactical-turn" id="turn" data-ref="turn">Advancing turn</span>
    <span class="tactical-message" data-ref="message" role="status"></span>
    <button type="button" class="tactical-restart" id="map" data-ref="map">Map</button>
    <button type="button" class="tactical-restart" id="center" data-ref="center">Center</button>
    <button type="button" class="tactical-restart" id="restart" data-ref="restart" hidden>Restart</button>
  </header>
  <button type="button" class="tactical-restart tactical-map-exit" data-ref="map-exit" hidden>Return to battle</button>
  <div class="tactical-aim-controls" data-ref="aim-controls" hidden>
    <div class="tactical-ability-info tactical-ability-summary" id="ability-summary" data-ref="ability-summary" role="status" hidden></div>
    <button type="button" class="tactical-restart" data-ref="confirm-target" hidden>Confirm target</button>
    <button type="button" class="tactical-restart" data-ref="cancel-target">Cancel</button>
  </div>
  <div class="tactical-stage">
    <div class="tactical-board-wrap">
      <canvas id="board" data-ref="board" aria-label="Isometric tactical battle board"></canvas>
      <div class="tactical-menu" id="battle-menu" data-ref="battle-menu" hidden>
        <header class="tactical-menu-head" id="menu-head" data-ref="menu-head">Menú</header>
        <div class="tactical-actions" id="actions" data-ref="actions"></div>
        <div class="tactical-ability-info" id="ability-info" data-ref="ability-info" role="tooltip" hidden></div>
      </div>
      <div class="tactical-unit-card" id="unit-card" data-ref="unit-card" hidden>
        <img class="tactical-unit-portrait" id="unit-portrait" data-ref="unit-portrait" alt="" />
        <div class="tactical-unit-copy">
          <b id="unit-name" data-ref="unit-name"></b>
          <dl>
            <div><dt>HP</dt><dd id="unit-hp" data-ref="unit-hp"></dd></div>
            <div><dt>Move</dt><dd id="unit-move" data-ref="unit-move"></dd></div>
            <div><dt>Action</dt><dd id="unit-acted" data-ref="unit-acted"></dd></div>
          </dl>
        </div>
      </div>
      <div class="tactical-banner" id="banner" data-ref="banner" hidden>
        <h2 id="banner-text" data-ref="banner-text">Victory</h2>
        <p>Press Restart to play again.</p>
      </div>
    </div>
    <aside class="tactical-panel" data-ref="panel">
      <h2>Combatientes</h2>
      <ul class="tactical-vitals" id="vitals" data-ref="vitals"></ul>
      <div class="tactical-logbox">
        <h2>Registro</h2>
        <ol class="tactical-log" id="log" data-ref="log"></ol>
      </div>
      <details class="tactical-help" lang="es">
        <summary>Cómo jugar</summary>
        <ul>
          <li>Puedes moverte antes o después de actuar. Para moverte, elige una casilla resaltada.</li>
          <li>Pasa el cursor por una acción para ver su alcance y por una casilla resaltada para ver su área de efecto.</li>
          <li>Puedes atravesar la casilla de un combatiente caído, pero no detenerte en ella.</li>
        </ul>
      </details>
    </aside>
  </div>
</div>`;

const same = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;

/** One owned presentation lifetime over an injected tactical command driver. */
export function createTacticalBattleScreen(options: TacticalScreenOptions): TacticalScreen {
  let VIEW_W = 980;
  let VIEW_H = 600;
  let ORIGIN_X = VIEW_W / 2;
  const lifetime = new AbortController();
  const root = document.createElement('section');
  root.className = 'tactical-screen';
  root.innerHTML = MARKUP;
  options.host.append(root);
  const ref = <T extends HTMLElement>(name: string): T => {
    const node = root.querySelector(`[data-ref="${name}"]`);
    if (!node) throw new Error(`Missing tactical element: ${name}`);
    return node as T;
  };

  const canvas = ref<HTMLCanvasElement>('board');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  const ctx = context;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const messageEl = ref<HTMLElement>('message');
  const turnEl = ref<HTMLElement>('turn');
  const vitalsEl = ref<HTMLUListElement>('vitals');
  const actionsEl = ref<HTMLElement>('actions');
  const abilityInfoEl = ref<HTMLElement>('ability-info');
  const abilitySummaryEl = ref<HTMLElement>('ability-summary');
  const logEl = ref<HTMLOListElement>('log');
  const bannerEl = ref<HTMLElement>('banner');
  const bannerTextEl = ref<HTMLElement>('banner-text');
  const battleMenuEl = ref<HTMLElement>('battle-menu');
  const menuHeadEl = ref<HTMLElement>('menu-head');
  const unitCardEl = ref<HTMLElement>('unit-card');
  const unitPortraitEl = ref<HTMLImageElement>('unit-portrait');
  const unitNameEl = ref<HTMLElement>('unit-name');
  const unitHpEl = ref<HTMLElement>('unit-hp');
  const unitMoveEl = ref<HTMLElement>('unit-move');
  const unitActedEl = ref<HTMLElement>('unit-acted');
  const restartEl = ref<HTMLButtonElement>('restart');
  const centerEl = ref<HTMLButtonElement>('center');
  const mapEl = ref<HTMLButtonElement>('map');
  const mapExitEl = ref<HTMLButtonElement>('map-exit');
  const aimControlsEl = ref<HTMLElement>('aim-controls');
  const confirmTargetEl = ref<HTMLButtonElement>('confirm-target');
  const cancelTargetEl = ref<HTMLButtonElement>('cancel-target');
  const panelEl = ref<HTMLElement>('panel');
  restartEl.hidden = options.restart === undefined;
  if (options.restart) {
    restartEl.addEventListener('click', () => { if (!disposed) options.restart?.(); }, { signal: lifetime.signal });
  }
  centerEl.addEventListener('click', () => { centerView(); }, { signal: lifetime.signal });
  function applyAtlasViewport(): void {
    if (imageMap) {
      camera = imageProjectionCamera();
      centerView();
      return;
    }
    const viewport = atlasViewport();
    camera = viewport.camera;
    panX = viewport.panX;
    panY = viewport.panY;
  }
  function fitCamera(): number {
    if (imageMap) return imageProjectionCamera();
    if (pack) return atlasViewport().camera;
    const board = session.snapshot.board;
    const span = (board.width + board.height - 2) / 2;
    const width = span * TILE_W + TILE_W;
    const maxElevation = board.tiles.reduce((max, tile) => Math.max(max, tile.elevation), 0);
    const height = span * TILE_H + TILE_H + maxElevation * LEVEL_H;
    return Math.max(CAMERA_FIT_MIN, Math.min(VIEW_W / width, VIEW_H / height));
  }
  function toggleHud(): void {
    hudHidden = !hudHidden;
    mapExitEl.hidden = !hudHidden;
    root.classList.toggle('hud-hidden', hudHidden);
    if (imageMap) {
      camera = imageProjectionCamera();
      centerView();
    } else {
      camera = hudHidden ? fitCamera() : CAMERA_COVER;
      panX = 0; panY = 0;
    }
    renderAll();
  }
  mapEl.addEventListener('click', toggleHud, { signal: lifetime.signal });
  mapExitEl.addEventListener('click', toggleHud, { signal: lifetime.signal });
  cancelTargetEl.addEventListener('click', cancelMode, { signal: lifetime.signal });
  confirmTargetEl.addEventListener('click', () => {
    const cell = touchAim;
    if (cell) clickCell(cell);
  }, { signal: lifetime.signal });

  // Shared caches stay lazy: a battle only materializes the sheets its combatants and equipped
  // abilities use. Preloading fills them before the screen opens, so no fallback frame paints.
  const actorSpriteCache = new Map<string, {
    readonly sprite: ResolvedSprite; readonly image: HTMLImageElement; readonly backImage?: HTMLImageElement | undefined;
  }>();
  const abilitySpriteCache = new Map<string, { readonly sprite: ResolvedSprite; readonly image: HTMLImageElement }>();
  const enemyFigureImages = new Map<number, HTMLImageElement>();
  const enemySheetImageMap = new Map<number, HTMLImageElement>();
  const allyStateImages = new Map<string, Map<CharacterSpriteState, HTMLImageElement>>();
  const characterSheetImageMap = new Map<string, HTMLImageElement>();
  function actorSprite(sheetId: string) {
    let entry = actorSpriteCache.get(sheetId);
    if (!entry) {
      const sprite = resolveSprite(sheetId);
      if (!sprite) return undefined;
      entry = { sprite, image: cachedImage(sprite.image),
        ...(sprite.back ? { backImage: cachedImage(sprite.back.image) } : {}) };
      actorSpriteCache.set(sheetId, entry);
    }
    return entry;
  }
  function abilitySprite(sheetId: string) {
    let entry = abilitySpriteCache.get(sheetId);
    if (!entry) {
      const sprite = resolveSprite(sheetId);
      if (!sprite) return undefined;
      entry = { sprite, image: cachedImage(sprite.image) };
      abilitySpriteCache.set(sheetId, entry);
    }
    return entry;
  }
  function enemyFigureImage(position: number): HTMLImageElement {
    const index = Math.abs(position) % ENEMY_FIGURE_VARIANTS;
    let image = enemyFigureImages.get(index);
    if (!image) { image = cachedImage(enemyFigureArt(index)); enemyFigureImages.set(index, image); }
    return image;
  }
  function enemySheetImageFor(position: number): HTMLImageElement | null {
    const index = Math.abs(position) % ENEMY_SHEET_VARIANTS;
    let image = enemySheetImageMap.get(index);
    if (!image) {
      const sheet = enemySheet(index);
      if (!sheet) return null;
      image = cachedImage(sheet.image);
      enemySheetImageMap.set(index, image);
    }
    return image;
  }
  function allyStateImage(character: CharacterId, state: CharacterSpriteState): HTMLImageElement {
    let states = allyStateImages.get(character);
    if (!states) { states = new Map(); allyStateImages.set(character, states); }
    let image = states.get(state);
    if (!image) { image = cachedImage(characterSprite(character, state)); states.set(state, image); }
    return image;
  }
  function characterSheetImage(character: CharacterId, back: boolean): HTMLImageElement | undefined {
    const sheet = characterSheet(character);
    const view = back ? sheet.back : sheet;
    if (!view) return undefined;
    const key = `${character}:${back ? 'back' : 'front'}`;
    let image = characterSheetImageMap.get(key);
    if (!image) { image = cachedImage(view.image); characterSheetImageMap.set(key, image); }
    return image;
  }
  const theme = BOARD_THEMES[options.theme ?? 'stone'];
  const roadSet = new Set((options.road ?? []).map((cell) => `${cell.x},${cell.y}`));
  const pack = options.appearance?.pack;
  const imageMap = options.appearance?.imageMap;
  const imageMapImage = imageMap ? cachedImage(imageMap.image) : null;
  /** Reference-pixel bounds of the starting combatants, used to frame the zoomed camera. */
  const imageFocus = (() => {
    if (!imageMap) return null;
    const board = options.initial.session.snapshot.board;
    const points = board.units.map((unit) => imageCellPoint(unit.cell, tileAt(board, unit.cell)?.elevation ?? 0));
    if (points.length === 0) {
      const { width, height } = imageMap.reference;
      return { minX: width / 2, maxX: width / 2, minY: height / 2, maxY: height / 2 };
    }
    const xs = points.map((point) => point.x), ys = points.map((point) => point.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  })();
  const terrainImage = pack ? cachedImage(pack.terrainImage) : null;
  const propsImage = pack ? cachedImage(pack.propsImage) : null;
  const architectureImage = pack?.architecture && pack.architectureImage &&
    options.props?.some((prop) => prop.atlas === 'architecture') ? cachedImage(pack.architectureImage) : null;
  let architectureReady = false;
  let imageMapReady = false;
  let atlasReady = false;
  if (pack && terrainImage && propsImage) {
    root.dataset.environment = pack.id;
    root.dataset.atlas = 'loading';
    const errors = [...validateAtlas(pack.terrain), ...validateAtlas(pack.props)];
    const load = async (image: HTMLImageElement, url: string, width: number, height: number): Promise<void> => {
      const loaded = await preloadImage(url);
      if (!loaded || image.naturalWidth !== width || image.naturalHeight !== height) throw new Error('Invalid atlas image');
    };
    if (architectureImage && pack.architecture && pack.architectureImage) {
      root.dataset.architecture = 'loading';
      void (validateAtlas(pack.architecture).length ? Promise.reject() :
        load(architectureImage, pack.architectureImage, pack.architecture.meta.size.w, pack.architecture.meta.size.h))
        .then(() => {
          if (disposed) return;
          architectureReady = true;
          root.dataset.architecture = 'ready';
        }).catch(() => {
          if (disposed) return;
          root.dataset.architecture = 'failed';
          setMessage('Architecture assets could not be loaded. Reload to retry.');
        });
    }
    void (errors.length ? Promise.reject() : Promise.all([
      load(terrainImage, pack.terrainImage, pack.terrain.meta.size.w, pack.terrain.meta.size.h),
      load(propsImage, pack.propsImage, pack.props.meta.size.w, pack.props.meta.size.h),
      ...(imageMap && imageMapImage ? [preloadImage(imageMap.image).then((loaded) => {
        if (!loaded) throw new Error('Invalid map image');
      })] : []),
    ])).then(() => {
      if (disposed) return;
      if (imageMap) imageMapReady = true;
      atlasReady = true;
      root.dataset.atlas = 'ready';
    }).catch(() => {
      if (disposed) return;
      root.dataset.atlas = 'failed';
      setMessage('Terrain assets could not be loaded. Reload to retry.');
    });
  }
  const terrainCells: readonly TerrainCell[] = options.initial.session.snapshot.board.tiles.map((tile) => {
    const authored = options.appearance?.materials?.find((entry) => same(entry.cell, tile.cell));
    return { ...tile, material: authored?.material ?? (roadSet.has(`${tile.cell.x},${tile.cell.y}`) ? 'road' : pack?.defaultMaterial ?? 'grass'),
      ...(authored?.frame ? { frame: authored.frame } : {}) };
  });
  const terrainPlans = new Map(terrainCells.map((tile) => [`${tile.cell.x},${tile.cell.y}`, {
    absent: tile.material === 'void',
    surface: pack ? planSurface(pack.terrain, tile, terrainCells) : undefined,
    walls: pack ? planWalls(pack.terrain, tile, terrainCells, pack.elevationStep) : [],
  }]));
  const imagePanelCells = imageMap
    ? terrainCells.filter((tile) => tile.material !== 'void').map((tile) => tile.cell)
    : [];
  function imageViewport(): { scale: number; offsetX: number; offsetY: number; width: number; height: number } {
    if (!imageMap) return { scale: 1, offsetX: 0, offsetY: 0, width: VIEW_W, height: VIEW_H };
    // On desktop keep the painted board clear of the fixed Party/Log panel so every
    // starting combatant is visible; the Map overview reclaims the full width and covers
    // the canvas so no backdrop border shows around the painted scene.
    return imageMapViewport(imageMap.reference, VIEW_W, VIEW_H, desktopRail(), hudHidden, imageZoom());
  }
  function desktopRail(): number {
    return !hudHidden && window.innerWidth >= 1024 ? 274 : 0;
  }
  let zoomCacheKey = '';
  let zoomCacheValue = 1;
  function imageZoom(): number {
    if (!imageMap || !imageFocus) return 1;
    const rail = desktopRail();
    const key = `${VIEW_W}x${VIEW_H}:${rail}:${hudHidden ? 'overview' : 'combat'}`;
    if (key !== zoomCacheKey) {
      zoomCacheKey = key;
      zoomCacheValue = combatMapZoom(imageMap.reference, VIEW_W, VIEW_H, rail, hudHidden, imageFocus);
    }
    return zoomedMapScale(zoomCacheValue, boardZoom);
  }
  function centerView(): void {
    if (!imageMap || !imageFocus) { panX = 0; panY = 0; return; }
    const available = hudHidden ? VIEW_W : Math.max(1, VIEW_W - desktopRail());
    const view = imageViewport();
    const focus = { x: (imageFocus.minX + imageFocus.maxX) / 2, y: (imageFocus.minY + imageFocus.maxY) / 2 };
    const desired = mapFocusPan(view, focus, available / 2, mapFocusTargetY(VIEW_H));
    const clamped = clampMapPan(desired, view, available, VIEW_H);
    panX = clamped.x;
    panY = clamped.y;
  }
  function clampPan(): void {
    if (!imageMap) return;
    const available = hudHidden ? VIEW_W : Math.max(1, VIEW_W - desktopRail());
    const clamped = clampMapPan({ x: panX, y: panY }, imageViewport(), available, VIEW_H);
    panX = clamped.x;
    panY = clamped.y;
  }
  function imageProjectionCamera(): number {
    return imageMap ? imageViewport().scale * imageMap.diamond.width / TILE_W : CAMERA_COVER;
  }
  function imageCellPoint(cell: Cell, elevation: number): { x: number; y: number } {
    if (!imageMap) return { x: 0, y: 0 };
    return {
      x: imageMap.origin.x + (cell.x - cell.y) * (imageMap.diamond.width / 2),
      y: imageMap.origin.y + (cell.x + cell.y) * (imageMap.diamond.height / 2)
        - elevation * (imageMap.heightStep ?? 0),
    };
  }
  function unitCamera(): number {
    return imageMap ? imageViewport().scale / 8 : camera;
  }
  function imageDetailScale(): number {
    return imageMap ? Math.max(0.45, unitCamera() / CAMERA_COVER) : 1;
  }
  /**
   * Atlas framing never downscales pixel art: at 1:1 the props keep the base detail that makes
   * them read as resting on the floor. An oversized board is panned into place instead of shrunk,
   * so elevated walls and tall sprites stay visible.
   */
  function atlasViewport(): { camera: number; panX: number; panY: number } {
    if (imageMap) return { camera: imageProjectionCamera(), panX: 0, panY: 0 };
    if (!pack) return { camera: CAMERA_COVER, panX: 0, panY: 0 };
    const board = options.initial.session.snapshot.board;
    const half = TILE_W / 2;
    const halfH = TILE_H / 2;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const include = (x: number, y: number): void => {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    };
    const centre = (cell: Cell, elevation: number): { x: number; y: number } => ({
      x: ORIGIN_X + (cell.x - cell.y) * half,
      y: ORIGIN_Y + (cell.x + cell.y) * halfH - elevation * LEVEL_H,
    });
    for (const tile of board.tiles) {
      const point = centre(tile.cell, tile.elevation);
      include(point.x - half, point.y - halfH);
      include(point.x + half, point.y + halfH + tile.elevation * LEVEL_H);
    }
    const scale = TILE_W / pack.tileWidth;
    for (const prop of options.props ?? []) {
      const point = centre(prop.cell, tileAt(board, prop.cell)?.elevation ?? 0);
      const sprite = resolveAtlasProp(pack, prop.sprite ?? pack.propAliases[prop.kind] ?? '', prop.atlas)?.frame;
      const width = (sprite?.frame.w ?? pack.tileWidth) * scale;
      const anchorY = (sprite?.anchor?.y ?? pack.tileHeight) * scale;
      if (prop.atlas === 'architecture' && sprite) {
        const anchorX = (sprite.anchor?.x ?? sprite.frame.w / 2) * scale;
        include(point.x - anchorX, point.y - anchorY);
        include(point.x - anchorX + width, point.y - anchorY + sprite.frame.h * scale);
      } else {
        include(point.x - width / 2, point.y - anchorY);
        include(point.x + width / 2, point.y);
      }
    }
    if (!Number.isFinite(minX)) return { camera: CAMERA_COVER, panX: 0, panY: 0 };
    const margin = 16;
    const halfWidth = Math.max(Math.abs(minX - VIEW_W / 2), Math.abs(maxX - VIEW_W / 2));
    const halfHeight = Math.max(Math.abs(minY - VIEW_H / 2), Math.abs(maxY - VIEW_H / 2));
    const camera = Math.max(ATLAS_BASE_ZOOM, Math.min(CAMERA_COVER,
      (VIEW_W / 2 - margin) / Math.max(1, halfWidth),
      (VIEW_H / 2 - margin) / Math.max(1, halfHeight)));
    // Centre the content instead of shrinking it; pan absorbs any overflow.
    const centreX = (minX + maxX) / 2;
    const centreY = (minY + maxY) / 2;
    return { camera,
      panX: -(centreX - VIEW_W / 2) * camera,
      panY: -(centreY - VIEW_H / 2) * camera };
  }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Dev aid: `?anim=4` slows every animation so frames can be inspected; default is unchanged.
  const animScale = (() => {
    const raw = new URLSearchParams(location.search).get('anim');
    if (raw === null) return 1;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 1 && value <= 20 ? value : 1;
  })();
  const anim = (ms: number): number => reducedMotion ? 0 : ms * animScale;

  let view: TacticalBattleView = options.initial;
  let session: TacticalSession = options.initial.session;
  let mode: Mode = view.phase === 'player' ? 'idle' : view.phase === 'finished' ? 'over' : 'busy';
  let selectedAbility: string | null = null;
  let pendingItem: string | null = null;
  let menu: 'root' | 'action' | 'items' | 'rescue' | 'status' = 'root';
  let cursor = 0;
  let menuButtons: HTMLButtonElement[] = [];
  let hover: Cell | null = null;
  let touchAim: Cell | null = null;
  let moves: readonly ReachableMove[] = [];
  let targets: readonly Cell[] = [];
  let area: readonly Cell[] = [];
  let rangePreview: readonly Cell[] = [];
  let busy = false;
  let disposed = false;
  let frame = 0;
  let lastDrawOrder: readonly { label: string; depth: number }[] = [];
  let unlockTimer: number | null = null;
  let revealTimer: number | null = null;
  /** Player zoom preference, shared with the Settings screen and the Ctrl+wheel control. */
  const zoomSettings = createBoardZoomSettings(() => window.localStorage);
  let boardZoom = zoomSettings.read();
  let panX = 0;
  let panY = 0;
  let camera = CAMERA_COVER;
  let hudHidden = false;
  function resizeCanvas(): void {
    // CSS layout sizes exclude the outer portable transform; never scale a bitmap twice.
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    if (VIEW_W === width && VIEW_H === height && canvas.width === Math.round(width * dpr)) return;
    VIEW_W = width;
    VIEW_H = height;
    ORIGIN_X = VIEW_W / 2;
    canvas.width = VIEW_W * dpr;
    canvas.height = VIEW_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (pack || imageMap) applyAtlasViewport();
    clampPan();
    if (hudHidden) camera = fitCamera();
  }
  resizeCanvas();
  const canvasObserver = new ResizeObserver(resizeCanvas);
  canvasObserver.observe(canvas);
  let suppressClick = false;
  const marks: DiceMark[] = [];
  const vfx: Vfx[] = [];
  const hits: HitMark[] = [];
  const turns: TurnMark[] = [];
  const deadSince = new Map<string, number>();
  const moveAnims = new Map<string, MoveAnim>();
  const facing = new Map<string, 1 | -1>();
  const unitView = new Map<string, 'front' | 'back'>();
  const attackFx = new Map<string, { readonly start: number; readonly ranged: boolean;
    readonly preference?: 'ranged' | 'cast' | undefined }>();
  const log: string[] = [];

  const isAlly = (id: string): boolean =>
    session.snapshot.combat.encounter.combatants.find((actor) => actor.id === id)?.side === 'ally';
  const actorName = (id: string): string => {
    const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
    if (!actor) return id;
    return session.snapshot.content.actors.find((entry) => entry.id === actor.actorId)?.name ?? id;
  };
  const cellOf = (id: string): Cell => session.snapshot.board.units.find((unit) => unit.id === id)?.cell ?? { x: 0, y: 0 };
  const activeId = (): string | null => session.snapshot.combat.turn?.actorId ?? null;

  function isoCamera(): IsoCamera {
    return { originX: ORIGIN_X, originY: ORIGIN_Y, viewWidth: VIEW_W, viewHeight: VIEW_H,
      tileWidth: TILE_W, tileHeight: TILE_H, elevationStep: LEVEL_H, zoom: camera, panX, panY };
  }

  function project(cell: Cell): { x: number; y: number } {
    if (imageMap) {
      const view = imageViewport();
      const point = imageCellPoint(cell, tileAt(session.snapshot.board, cell)?.elevation ?? 0);
      return { x: view.offsetX + point.x * view.scale + panX, y: view.offsetY + point.y * view.scale + panY };
    }
    return projectCell(cell, tileAt(session.snapshot.board, cell)?.elevation ?? 0, isoCamera());
  }
  function diamond(cell: Cell): { x: number; y: number }[] {
    if (imageMap) {
      const view = imageViewport();
      const center = project(cell);
      const halfW = (imageMap.diamond.width / 2) * view.scale;
      const halfH = (imageMap.diamond.height / 2) * view.scale;
      return [
        { x: center.x, y: center.y - halfH }, { x: center.x + halfW, y: center.y },
        { x: center.x, y: center.y + halfH }, { x: center.x - halfW, y: center.y },
      ];
    }
    return [...cellDiamond(cell, tileAt(session.snapshot.board, cell)?.elevation ?? 0, isoCamera())];
  }
  function pointInDiamond(point: { x: number; y: number }, cell: Cell): boolean {
    const center = project(cell);
    if (imageMap) {
      const view = imageViewport();
      const halfW = (imageMap.diamond.width / 2) * view.scale;
      const halfH = (imageMap.diamond.height / 2) * view.scale;
      return Math.abs(point.x - center.x) / halfW + Math.abs(point.y - center.y) / halfH <= 1;
    }
    return Math.abs(point.x - center.x) / ((TILE_W / 2) * camera)
      + Math.abs(point.y - center.y) / ((TILE_H / 2) * camera) <= 1;
  }
  function sortedCells(): Cell[] {
    return [...session.snapshot.board.tiles]
      .sort((a, b) => (a.cell.x + a.cell.y) - (b.cell.x + b.cell.y) || a.elevation - b.elevation)
      .map((tile) => tile.cell);
  }
  function cellFromEvent(event: PointerEvent | MouseEvent): Cell | null {
    const point = pointerPoint(event);
    const cells = sortedCells();
    for (let index = cells.length - 1; index >= 0; index--) {
      const cell = cells[index]!;
      if (imageMap && terrainPlans.get(`${cell.x},${cell.y}`)?.absent) continue;
      if (pointInDiamond(point, cell)) return cell;
    }
    return null;
  }

  /** Board coordinates for a pointer, inverting the portable frame transform when it is rotated. */
  function pointerPoint(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const box = elementBoxInFrame(canvas);
    const framePoint = clientToFrame(event.clientX, event.clientY);
    if (box && framePoint && box.width > 0 && box.height > 0) {
      return { x: (framePoint.x - box.x) * (VIEW_W / box.width),
        y: (framePoint.y - box.y) * (VIEW_H / box.height) };
    }
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * (VIEW_W / Math.max(1, bounds.width)),
      y: (event.clientY - bounds.top) * (VIEW_H / Math.max(1, bounds.height)) };
  }

  function pushLog(text: string): void {
    log.push(text);
    if (log.length > 8) log.splice(0, log.length - 8);
  }
  function setMessage(text: string): void {
    messageEl.textContent = text;
  }
  function resetSelection(): void {
    touchAim = null;
    selectedAbility = null;
    pendingItem = null;
    menu = 'root';
    cursor = 0;
    moves = [];
    targets = [];
    area = [];
  }
  function pathFor(before: Snapshot, unitId: string, target: Cell): readonly Cell[] {
    const unit = before.board.units.find((entry) => entry.id === unitId);
    if (!unit) return [target];
    const actor = before.combat.encounter.combatants.find((entry) => entry.id === unitId);
    const allowance = actor ? before.content.actors.find((entry) => entry.id === actor.actorId)?.movement?.allowance ?? 0 : 0;
    const found = reachableMoves({ board: before.board, unitId, remaining: allowance }).find((entry) => same(entry.cell, target));
    return found?.path ?? [unit.cell, target];
  }

  interface GroupEntry { readonly targetId: string; readonly attacks: readonly AttackResolution[] }
  type StrikeAction = Extract<BattleFact, { type: 'action.resolved' }>['action'] & {
    readonly kind: 'attack' | 'multi-attack';
    readonly abilityId: string; readonly targetId: string; readonly attacks: readonly AttackResolution[];
  };
  const isStrike = (action: Extract<BattleFact, { type: 'action.resolved' }>['action']): action is StrikeAction =>
    action.kind === 'attack' || action.kind === 'multi-attack';
  /** A struck ally turns to face whoever hit it when the swing starts, so a blow to the back visibly spins it. */
  function scheduleTurnTowardAttacker(targetId: string, targetPoint: { x: number; y: number },
    attackerPoint: { x: number; y: number }, start: number): void {
    const target = session.snapshot.combat.encounter.combatants.find((actor) => actor.id === targetId);
    if (target?.side !== 'ally') return;
    const turn = facingToward(targetPoint, attackerPoint);
    turns.push({ unitId: targetId, mirror: turn.mirror, view: turn.view, start });
  }
  function applyFacts(facts: readonly BattleFact[], start: number,
    options: { dice?: boolean; log?: boolean; hits?: boolean; hitsAt?: number; vfx?: boolean } = {}): void {
    const showDice = options.dice !== false;
    const showVfx = options.vfx ?? showDice;
    const showLog = options.log !== false;
    const showHits = options.hits !== false;
    const hitsAt = options.hitsAt;
    const groups = new Map<string, { readonly actorId: string; readonly abilityId: string; readonly entries: GroupEntry[] }>();
    for (const fact of facts) {
      if (fact.type !== 'action.resolved') continue;
      const action = fact.action;
      if (action.kind === 'pass' || action.kind === 'idle') { if (showLog) pushLog(`${actorName(fact.actorId)} waits`); continue; }
      if (action.kind === 'rescue') { if (showLog) pushLog(`${actorName(fact.actorId)} rescues ${actorName(action.targetId)}`); continue; }
      if (action.kind === 'heal') {
        const point = project(cellOf(action.targetId));
        if (showVfx) {
          // A heal with its own sheet plays the same windup/travel/impact clip as an attack, from the
          // caster to the healed ally; the procedural sparkle and +N plate still confirm the heal.
          const ability = session.snapshot.content.abilities.find((entry) => entry.id === action.abilityId);
          const sheetId = ability?.sprite && abilitySprite(ability.sprite.sheet) ? ability.sprite.sheet : undefined;
          if (sheetId) {
            vfx.push({ kind: 'sheet', sheetId, from: project(cellOf(fact.actorId)), to: point,
              start, duration: anim(900), color: '#7fe0a8' });
          }
          vfx.push({ kind: 'heal', from: null, to: point, start, duration: anim(620), color: '#7fe0a8' });
          marks.push({ kind: 'plate', x: point.x, y: Math.max(DICE_MIN_Y + 30, point.y - DICE_LIFT + 18), roll: 0, bonus: 0, total: 0,
            label: `+${action.healed}`, result: 'CURED', color: '#7fe0a8', start: start + anim(120) });
        }
        if (showLog) {
          pushLog(`${actorName(fact.actorId)} used ${action.abilityId}`);
          pushLog(`${actorName(fact.actorId)} → ${actorName(action.targetId)}: +${action.healed} HP`);
        }
        continue;
      }
      if (!isStrike(action)) continue;
      const key = `${fact.actorId}:${action.abilityId}`;
      const group = groups.get(key) ?? { actorId: fact.actorId, abilityId: action.abilityId, entries: [] };
      group.entries.push({ targetId: action.targetId, attacks: action.attacks });
      groups.set(key, group);
    }
    for (const group of groups.values()) {
      const actorPoint = project(cellOf(group.actorId));
      const targetPoint = project(cellOf(group.entries[0]?.targetId ?? group.actorId));
      const look = facingToward(actorPoint, targetPoint);
      if (look.mirror !== null) facing.set(group.actorId, look.mirror);
      unitView.set(group.actorId, look.view);
      if (showLog) pushLog(`${actorName(group.actorId)} used ${group.abilityId}`);
      const ability = session.snapshot.content.abilities.find((entry) => entry.id === group.abilityId);
      const color = ABILITY_COLORS[group.abilityId] ?? '#ffb066';
      const ranged = (ability?.tactical?.range ?? 1) > 1;
      if (showDice) attackFx.set(group.actorId, { start, ranged, preference: ability?.strikeAnimation });
      const wide = (ability?.tactical?.area.length ?? 1) > 1;
      const kind = ranged ? (wide ? 'burst' : 'bolt') : 'slash';
      const from = project(cellOf(group.actorId));
      const anchors = group.entries.map((entry) => project(cellOf(entry.targetId)));
      const averageX = anchors.length ? anchors.reduce((sum, point) => sum + point.x, 0) / anchors.length : from.x;
      const highestY = anchors.length ? Math.min(...anchors.map((point) => point.y)) : from.y;
      group.entries.forEach((entry, index) => {
        const targetPoint = project(cellOf(entry.targetId));
        // Turn when the swing begins, before the dice settle: the defender sees the blow coming and
        // faces it, then the roll, damage and hurt frame resolve in that orientation. The reveal pass
        // (dice: false) must not reschedule it.
        if (showDice && entry.attacks.some((attack) => attack.hit)) {
          scheduleTurnTowardAttacker(entry.targetId, targetPoint, from, start);
        }
        const anchor = { x: averageX + (index - (group.entries.length - 1) / 2) * 124,
          y: Math.max(DICE_MIN_Y, highestY - DICE_LIFT) };
        const delay = start + index * anim(70);
        const sheetId = ranged && ability?.sprite && abilitySprite(ability.sprite.sheet)
          ? ability.sprite.sheet : undefined;
        if (showVfx) {
          vfx.push({ kind: sheetId ? 'sheet' : kind, ...(sheetId ? { sheetId } : {}),
            from: kind === 'bolt' || sheetId ? from : null, to: targetPoint, start: delay,
            duration: sheetId ? anim(900) : anim(kind === 'burst' ? 680 : 460), color });
        }
        entry.attacks.forEach((attack, attackIndex) => {
          const at = delay + anim(120) + attackIndex * anim(110);
          if (showHits && attack.hit) hits.push({ unitId: entry.targetId,
            start: hitsAt === undefined ? at + anim(140) : hitsAt + attackIndex * anim(30) });
          if (showDice) marks.push({ kind: 'dice', x: anchor.x, y: anchor.y - attackIndex * 54, roll: attack.naturalRoll,
            bonus: attack.total - attack.naturalRoll, total: attack.total, label: '',
            result: attack.critical ? `CRIT -${attack.damage}` : attack.hit ? `HIT -${attack.damage}` : 'MISS',
            color: attack.hit ? color : '#9d8ab3', start: at });
          if (showLog) pushLog(`${actorName(group.actorId)} → ${actorName(entry.targetId)}: ${attack.hit ? `${attack.damage} damage` : 'blocked'}`);
        });
      });
    }
    if (showLog) for (const fact of facts) {
      if (fact.type === 'actor.defeated') pushLog(`${actorName(fact.actorId)} is ${fact.status}`);
      if (fact.type === 'damage.applied' && fact.cause === 'turn-start') {
        pushLog(`${actorName(fact.actorId)}: ${fact.amount} start-of-turn damage`);
      }
    }
    if (marks.length > 6) marks.splice(0, marks.length - 6);
    if (vfx.length > 12) vfx.splice(0, vfx.length - 12);
  }

  function showInspect(event: string, start: number): void {
    const match = /inspects (\S+): d20 (\d+) (success|failure)/.exec(event);
    if (!match) return;
    const search = session.searches.find((entry) => entry.id === match[1]);
    const point = project(search?.cell ?? cellOf(activeId() ?? ''));
    const success = match[3] === 'success';
    const found = consumableLabel(search?.potionId ?? 'potion');
    marks.push({ kind: 'plate', x: point.x, y: Math.max(DICE_MIN_Y + 30, point.y - DICE_LIFT + 18), roll: 0, bonus: 0, total: 0,
      label: `d20 ${match[2]}`, result: success ? `+1 ${found.toUpperCase()}` : 'NOTHING',
      color: success ? '#f0c07a' : '#9d8ab3', start });
    pushLog(success ? `Chest: ${found.toLowerCase()} found.` : 'Chest: nothing this time.');
  }

  function finish(view: TacticalBattleView): void {
    if (view.phase !== 'finished') return;
    mode = 'over';
    bannerEl.hidden = false;
    const copy = battleOutcomeText(view.outcome);
    bannerTextEl.textContent = copy.banner;
    setMessage(copy.message);
  }

  function settleScreen(beforeActor: string | null): void {
    resetSelection();
    if (view.phase === 'finished') finish(view);
    else if (view.phase === 'blocked') { mode = 'over'; setMessage(view.error ?? 'Battle blocked'); }
    else {
      const nextActor = activeId();
      const remaining = session.snapshot.movement?.remaining ?? 0;
      if (nextActor !== beforeActor && nextActor) setMessage(`Turn: ${actorName(nextActor)}. Choose Move or an ability.`);
      else if (session.snapshot.combat.turn?.acted) setMessage(remaining > 0 ? `Action used. ${remaining} movement left.` : 'Action used.');
      else setMessage(remaining > 0 ? `Moved. ${remaining} movement left.` : 'Movement spent. The action remains.');
    }
  }

  function startMoves(before: Snapshot, after: Snapshot, startAt = performance.now()): { travel: number; moved: string[] } {
    let travel = 0;
    const moved: string[] = [];
    for (const unit of after.board.units) {
      const previous = before.board.units.find((entry) => entry.id === unit.id);
      if (!previous || same(previous.cell, unit.cell)) continue;
      moved.push(unit.id);
      const existing = moveAnims.get(unit.id);
      if (existing) { travel = Math.max(travel, existing.step * (existing.path.length - 1)); continue; }
      const path = pathFor(before, unit.id, unit.cell);
      moveAnims.set(unit.id, { unitId: unit.id, path, start: startAt, step: anim(WALK_STEP), move: anim(WALK_MOVE) });
      travel = Math.max(travel, anim(WALK_STEP) * (path.length - 1));
    }
    return { travel, moved };
  }

  /** Publish HP, uses, death and log once every roll has settled; the board already holds its cells. */
  function revealResult(next: TacticalBattleView, beforeActor: string | null,
    facts: readonly BattleFact[], moved: readonly string[]): void {
    session = next.session;
    view = next;
    for (const unitId of moved) pushLog(`${actorName(unitId)} moves to (${cellOf(unitId).x},${cellOf(unitId).y})`);
    const now = performance.now();
    applyFacts(facts, now, { dice: false, hitsAt: now + anim(40) });
    settleScreen(beforeActor);
    busy = false;
    mode = view.phase === 'player' ? 'idle' : 'over';
    renderAll();
  }

  function applyResult(before: Snapshot, result: TacticalTurnResult, beforeActor: string | null): number {
    const next = result.view;
    const after = next.session.snapshot;
    const facts = result.facts ?? [];
    const strikes = facts.filter((fact): fact is Extract<BattleFact, { type: 'action.resolved' }> =>
      fact.type === 'action.resolved' && fact.action.kind !== 'pass' && fact.action.kind !== 'idle');
    if (!strikes.length) {
      const { travel, moved } = startMoves(before, after);
      const start = performance.now() + travel + anim(120);
      session = next.session;
      view = next;
      for (const unitId of moved) pushLog(`${actorName(unitId)} moves to (${cellOf(unitId).x},${cellOf(unitId).y})`);
      applyFacts(facts, start);
      for (const event of view.events) showInspect(event, start);
      settleScreen(beforeActor);
      renderAll();
      return travel;
    }
    // Resolve the batch in combat order: the acting unit strikes, every other unit walks to its
    // destination, and only then does the reaction strike from the cell it actually reached.
    const own = strikes.filter((fact) => fact.actorId === beforeActor);
    const reaction = strikes.filter((fact) => fact.actorId !== beforeActor);
    let cursor = performance.now();
    if (own.length) {
      applyFacts(own, cursor + anim(120), { log: false, hits: false });
      cursor += anim(120) + DICE_ROLL + 260;
    }
    const { travel, moved } = startMoves(before, after, cursor);
    // The board already holds its destinations so a walk lands there; HP, uses and death wait.
    if (moved.length) session = { ...next.session, snapshot: {
      ...after, combat: before.combat, uses: before.uses, movement: before.movement } };
    let revealAt = cursor + travel;
    if (reaction.length) {
      const at = revealAt + anim(120);
      applyFacts(reaction, at, { log: false, hits: false });
      revealAt = at + DICE_ROLL + 260;
    }
    renderAll();
    if (revealTimer !== null) clearTimeout(revealTimer);
    const at = session;
    revealTimer = window.setTimeout(() => {
      revealTimer = null;
      if (disposed || session !== at) return;
      revealResult(next, beforeActor, facts, moved);
    }, Math.max(0, revealAt - performance.now()));
    return 0;
  }

  async function act(command: TacticalCommand, path?: readonly Cell[]): Promise<void> {
    if (disposed || busy || view.phase !== 'player') return;
    const actorId = activeId();
    const before = session.snapshot;
    busy = true;
    const walking = path && path.length > 1 && actorId !== null;
    if (walking && actorId) {
      moveAnims.set(actorId, { unitId: actorId, path, start: performance.now(), step: anim(WALK_STEP), move: anim(WALK_MOVE) });
    }
    mode = 'busy';
    setMessage(walking ? 'Walking...' : 'Resolving...');
    renderAll();
    try {
      const pending = options.submit(command);
      const result = pending instanceof Promise ? await pending : pending;
      if (disposed) return;
      if (!result.ok) {
        if (actorId) moveAnims.delete(actorId);
        busy = false;
        mode = 'idle';
        setMessage(`${result.error.code}: ${result.error.message}`);
        renderAll();
        return;
      }
      const travel = applyResult(before, result.value, actorId);
      if (revealTimer !== null) return;
      if (travel > 0) {
        const at = session;
        if (unlockTimer !== null) clearTimeout(unlockTimer);
        unlockTimer = window.setTimeout(() => {
          unlockTimer = null;
          if (disposed || session !== at) return;
          busy = false;
          mode = view.phase === 'player' ? 'idle' : 'over';
          renderAll();
        }, travel + anim(80));
      } else {
        busy = false;
        mode = view.phase === 'player' ? 'idle' : 'over';
        renderAll();
      }
    } catch (error) {
      if (disposed) return;
      if (actorId) moveAnims.delete(actorId);
      busy = false;
      mode = 'idle';
      setMessage(error instanceof Error ? error.message : String(error));
      renderAll();
    }
  }

  function chooseMove(): void {
    touchAim = null;
    const id = activeId();
    if (!id || mode === 'over' || busy) return;
    if (!session.snapshot.movement) return;
    const remaining = session.snapshot.movement.remaining;
    if (remaining === 0) { setMessage('No movement left this turn.'); return; }
    moves = reachableMoves({ board: session.snapshot.board, unitId: id, remaining });
    mode = 'move';
    selectedAbility = null;
    targets = [];
    area = [];
    setMessage('Click a highlighted cell to move. Movement can continue after acting.');
    renderActions();
  }

  function chooseAbility(abilityId: string): void {
    touchAim = null;
    const id = activeId();
    if (!id || mode === 'over' || busy) return;
    const result = tacticalTargetableCells(session, abilityId);
    if (!result.ok) { setMessage(result.error.message); return; }
    selectedAbility = abilityId;
    menu = 'root';
    targets = result.value;
    moves = [];
    area = [];
    mode = 'target';
    setMessage('Click a highlighted cell to aim. Hovering previews the affected area.');
    renderActions();
  }

  function useItem(potionId: string): void {
    const id = activeId();
    if (!id || !isAlly(id)) return;
    void act({ type: 'item', potionId, targetId: id });
  }
  function chooseItem(potionId: string): void {
    const id = activeId();
    if (!id || !isAlly(id) || mode === 'over' || busy) return;
    const potion = session.potions.find((entry) => entry.id === potionId);
    if (!potion) return;
    if (potion.target === 'self') { useItem(potionId); return; }
    const targetIds = potionTargetIds(session, potionId);
    targets = targetIds.flatMap((targetId) => session.snapshot.board.units
      .find((unit) => unit.id === targetId)?.cell ?? []);
    if (targets.length === 0) {
      setMessage(`No ally can use ${consumableLabel(potionId)} right now.`);
      return;
    }
    touchAim = null;
    selectedAbility = null;
    pendingItem = potionId;
    moves = [];
    area = [];
    menu = 'root';
    mode = 'item';
    setMessage(`Choose a highlighted ally for ${consumableLabel(potionId)}. Right-click or Cancel to abort.`);
    renderAll();
  }
  function inspect(): void {
    const id = activeId();
    if (!id || !isAlly(id)) return;
    const search = session.searches[0];
    if (!search) return;
    void act({ type: 'inspect', locationId: search.id });
  }
  function endTurn(): void {
    if (mode === 'over' || busy) return;
    void act({ type: 'wait' });
  }

  function clickCell(cell: Cell): void {
    if (mode === 'over' || busy || mode === 'busy') return;
    if (mode === 'move') {
      const move = moves.find((entry) => same(entry.cell, cell));
      if (!move) { setMessage('That cell is not reachable with the remaining movement.'); return; }
      void act({ type: 'move', to: cell }, move.path);
      return;
    }
    if (mode === 'item' && pendingItem) {
      if (!targets.some((entry) => same(entry, cell))) { setMessage('That ally is out of reach for this item.'); return; }
      const unit = session.snapshot.board.units.find((entry) => same(entry.cell, cell));
      if (!unit) { setMessage('No ally stands on that cell.'); return; }
      const potionId = pendingItem;
      pendingItem = null;
      targets = [];
      void act({ type: 'item', potionId, targetId: unit.id });
      return;
    }
    if (mode === 'target' && selectedAbility) {
      if (!targets.some((entry) => same(entry, cell))) { setMessage('That cell is out of range.'); return; }
      void act({ type: 'ability', abilityId: selectedAbility, aim: cell });
    }
  }

  function renderHover(): void {
    if (mode !== 'target' || !selectedAbility || !hover) { area = []; return; }
    const preview = previewTacticalAbility(session, selectedAbility, hover);
    area = preview.ok ? preview.value.cells : [];
  }

  /** Contextual reading of the focused ability; every value comes from content or the charge ledger. */
  function hideAbilityInfo(): void {
    abilityInfoEl.hidden = true;
    abilityInfoEl.replaceChildren();
    delete abilityInfoEl.dataset.cells;
    rangePreview = [];
  }

  /** Same authored facts in both places: the hover tooltip and the aiming summary. */
  function fillAbilityFacts(target: HTMLElement, ability: AbilityDefinition,
    remaining: number | null | undefined): void {
    const facts = describeAbility(ability, remaining);
    const line = (text: string) => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      return paragraph;
    };
    const title = document.createElement('b');
    title.textContent = ability.name;
    target.replaceChildren(title);
    if (facts.description) {
      const flavour = line(facts.description);
      flavour.className = 'ability-description';
      target.append(flavour);
    }
    const uses = facts.uses === 'Unlimited' ? 'Unlimited uses' : facts.uses;
    target.append(
      line(`${facts.effect} · ${facts.reach} · ${facts.elevation}`),
      line(`${facts.area} · ${facts.target}`),
      line(uses));
    if (facts.onHit) target.append(line(`On hit: ${facts.onHit}`));
  }

  function remainingUses(abilityId: string): number | null | undefined {
    const actorId = session.snapshot.combat.turn?.actorId;
    return session.snapshot.uses
      .find((entry) => entry.actorId === actorId && entry.abilityId === abilityId)?.remaining;
  }

  /** Touch has no hover: while aiming, keep the chosen ability's facts on screen. */
  function renderAbilitySummary(): void {
    const ability = selectedAbility === null
      ? undefined : session.snapshot.content.abilities.find((entry) => entry.id === selectedAbility);
    if (mode !== 'target' || busy || hudHidden || !ability?.tactical || selectedAbility === null) {
      abilitySummaryEl.hidden = true;
      abilitySummaryEl.replaceChildren();
      return;
    }
    fillAbilityFacts(abilitySummaryEl, ability, remainingUses(selectedAbility));
    abilitySummaryEl.hidden = false;
  }

  function showAbilityInfo(node: HTMLButtonElement | undefined): void {
    const abilityId = node?.dataset.abilityId;
    const ability = abilityId === undefined
      ? undefined : session.snapshot.content.abilities.find((entry) => entry.id === abilityId);
    if (!abilityId || !ability?.tactical || busy || mode === 'over') { hideAbilityInfo(); return; }
    fillAbilityFacts(abilityInfoEl, ability, remainingUses(abilityId));
    abilityInfoEl.hidden = false;
    const preview = tacticalTargetableCells(session, abilityId);
    rangePreview = preview.ok ? preview.value : [];
    abilityInfoEl.dataset.cells = String(rangePreview.length);
  }

  function renderActions(): void {
    hideAbilityInfo();
    renderAbilitySummary();
    aimControlsEl.hidden = hudHidden || busy || (mode !== 'move' && mode !== 'target' && mode !== 'item');
    confirmTargetEl.hidden = mode !== 'target' || touchAim === null;
    actionsEl.replaceChildren();
    menuButtons = [];
    const id = activeId();
    const allyTurn = !!id && isAlly(id) && mode === 'idle' && session.snapshot.combat.turn !== null;
    battleMenuEl.hidden = !allyTurn;
    if (!allyTurn) return;
    const actionUsed = session.snapshot.combat.turn?.acted ?? false;
    const remaining = session.snapshot.movement?.remaining ?? 0;
    const itemsCarried = session.inventory.reduce((total, entry) => total + entry.quantity, 0);
    const chest = session.searches[0];
    const chestSpent = !chest || chest.found || (chest.attempted && !chest.retryOnFailure);
    menuHeadEl.textContent = 'Menú';
    const add = (label: string, onClick: () => void,
      options: { disabled?: boolean; active?: boolean; hint?: string | undefined; title?: string | undefined;
        abilityId?: string | undefined; potionId?: string | undefined } = {}) => {
      const node = document.createElement('button');
      node.type = 'button';
      if (options.abilityId) node.dataset.abilityId = options.abilityId;
      if (options.potionId) node.dataset.potionId = options.potionId;
      const cursorEl = document.createElement('span');
      cursorEl.className = 'cursor';
      cursorEl.textContent = '▶';
      cursorEl.setAttribute('aria-hidden', 'true');
      const labelEl = document.createElement('span');
      labelEl.className = 'label';
      labelEl.textContent = label;
      node.append(cursorEl, labelEl);
      if (options.hint) {
        const hint = document.createElement('small');
        hint.textContent = options.hint;
        node.append(hint);
      }
      node.disabled = options.disabled === true;
      if (options.active) node.dataset.active = 'true';
      if (options.title) node.title = options.title;
      node.addEventListener('click', onClick, { signal: lifetime.signal });
      node.addEventListener('mouseenter', () => {
        cursor = menuButtons.indexOf(node);
        paintCursor();
        if (options.abilityId) showAbilityInfo(node);
        else hideAbilityInfo();
      }, { signal: lifetime.signal });
      node.addEventListener('mouseleave', hideAbilityInfo, { signal: lifetime.signal });
      node.addEventListener('focus', () => showAbilityInfo(node), { signal: lifetime.signal });
      node.addEventListener('blur', hideAbilityInfo, { signal: lifetime.signal });
      actionsEl.append(node);
      menuButtons.push(node);
    };
    if (menu === 'root') {
      add('Mover', chooseMove, { disabled: remaining === 0, active: mode === 'move', hint: `${remaining}` });
      add('Acción', () => { menu = 'action'; cursor = 0; renderActions(); }, { disabled: actionUsed, active: mode === 'target' });
      add('Esperar', endTurn, { title: 'Termina el turno y pierdes la acción restante' });
      add('Estado', () => { menu = 'status'; cursor = 0; renderActions(); });
    } else if (menu === 'action') {
      const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
      for (const abilityId of actor?.abilityIds ?? []) {
        const ability = session.snapshot.content.abilities.find((entry) => entry.id === abilityId);
        if (!ability?.tactical) continue;
        const uses = session.snapshot.uses.find((entry) => entry.actorId === id && entry.abilityId === abilityId)?.remaining;
        const exhausted = uses === 0;
        add(ability.name, () => chooseAbility(abilityId), { disabled: actionUsed || exhausted,
          active: selectedAbility === abilityId, hint: uses === undefined || uses === null ? undefined : String(uses),
          abilityId,
          title: exhausted ? 'Sin usos hasta descansar' : undefined });
      }
      add('Objetos', () => { menu = 'items'; cursor = 0; renderActions(); }, { disabled: actionUsed || itemsCarried === 0, hint: String(itemsCarried) });
      add('Inspeccionar', inspect, { disabled: actionUsed || chestSpent, hint: chest?.found ? '—' : 'd20' });
      const downedAllies = session.snapshot.combat.encounter.combatants
        .filter((entry) => entry.side === 'ally' && entry.status === 'downed');
      const alreadyRescued = id !== null && session.snapshot.combat.rescuedBy.includes(id);
      add('Rescatar', () => { menu = 'rescue'; cursor = 0; renderActions(); }, {
        disabled: actionUsed || alreadyRescued || downedAllies.length === 0,
        hint: downedAllies.length > 0 ? String(downedAllies.length) : '—',
        title: alreadyRescued ? 'Este combatiente ya rescató a alguien en este combate'
          : 'Gasta la acción para levantar a un aliado caído con 25 % de su vida máxima',
      });
      add('Volver', () => { menu = 'root'; cursor = 0; renderActions(); });
    } else if (menu === 'rescue') {
      const downedAllies = session.snapshot.combat.encounter.combatants
        .filter((entry) => entry.side === 'ally' && entry.status === 'downed');
      for (const target of downedAllies) {
        add(actorName(target.id), () => {
          menu = 'root';
          cursor = 0;
          void act({ type: 'rescue', targetId: target.id });
        }, { title: 'Gasta la acción para levantar a este aliado con 25 % de su vida máxima' });
      }
      add('Volver', () => { menu = 'action'; cursor = 0; renderActions(); });
    } else if (menu === 'items') {
      for (const potion of session.potions) {
        const stock = session.inventory.find((entry) => entry.potionId === potion.id)?.quantity ?? 0;
        const label = consumableLabel(potion.id);
        const description = consumableById(potion.id)?.description ?? label;
        add(label, () => chooseItem(potion.id), { disabled: actionUsed || stock === 0, hint: `x${stock}`,
          potionId: potion.id, title: `${description} Gasta la acción.` });
      }
      add('Volver', () => { menu = 'action'; cursor = 0; renderActions(); });
    } else {
      const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === id);
      add('HP', () => {}, { hint: `${actor?.hp ?? 0}/${actor?.maxHp ?? 0}`, disabled: true });
      add('Mover', () => {}, { hint: `${remaining}`, disabled: true });
      add('Acción', () => {}, { hint: actionUsed ? 'usada' : 'disponible', disabled: true });
      add('Volver', () => { menu = 'root'; cursor = 0; renderActions(); });
    }
    cursor = Math.max(0, Math.min(cursor, menuButtons.length - 1));
    paintCursor();
  }

  function paintCursor(): void {
    menuButtons.forEach((node, index) => {
      if (index === cursor) node.dataset.cursor = 'true';
      else delete node.dataset.cursor;
    });
  }

  function cancelMode(): void {
    if (mode === 'target' || mode === 'move' || mode === 'item') {
      touchAim = null;
      mode = 'idle';
      selectedAbility = null;
      pendingItem = null;
      moves = [];
      targets = [];
      area = [];
      setMessage('Cancelled. Choose Move or Action.');
      renderAll();
    }
  }

  function renderVitals(): void {
    const active = activeId();
    const activeActor = session.snapshot.combat.encounter.combatants.find((actor) => actor.id === active);
    unitCardEl.hidden = !activeActor;
    if (activeActor) {
      unitNameEl.textContent = actorName(activeActor.id);
      unitHpEl.textContent = `${activeActor.hp}/${activeActor.maxHp}`;
      unitMoveEl.textContent = `${session.snapshot.movement?.remaining ?? 0}`;
      unitActedEl.textContent = session.snapshot.combat.turn?.acted ? 'used' : 'ready';
      const definition = session.snapshot.content.actors.find((entry) => entry.id === activeActor.actorId);
      const art = (definition ? heroPortrait(definition.id) : undefined)
        ?? portraitSource(activeActor.side, activeActor.position);
      if (unitPortraitEl.getAttribute('src') !== art) unitPortraitEl.setAttribute('src', art);
      unitPortraitEl.alt = `${actorName(activeActor.id)} portrait`;
    }
    vitalsEl.replaceChildren();
    for (const actor of session.snapshot.combat.encounter.combatants) {
      const item = document.createElement('li');
      const name = actorName(actor.id);
      const hp = `${actor.hp}/${actor.maxHp}`;
      const status = actor.status === 'alive' ? '' : actor.status === 'downed' ? ' · downed' : ' · dead';
      item.textContent = `${name}: ${hp}${status}`;
      if (actor.id === activeId()) item.dataset.active = 'true';
      const cell = cellOf(actor.id);
      item.dataset.unit = actor.id;
      item.dataset.hp = String(actor.hp);
      item.dataset.max = String(actor.maxHp);
      item.dataset.cell = `${cell.x},${cell.y}`;
      item.dataset.elevation = String(tileAt(session.snapshot.board, cell)?.elevation ?? 0);
      vitalsEl.append(item);
    }
    const id = activeId();
    const movement = session.snapshot.movement;
    turnEl.textContent = id
      ? `${actorName(id)} · move ${movement?.remaining ?? 0}/${movement?.allowance ?? 0} · ${session.snapshot.combat.turn?.acted ? 'acted' : 'action ready'}`
      : mode === 'over' ? 'Battle finished' : 'Advancing turn';
    logEl.replaceChildren();
    for (const entry of log) {
      const item = document.createElement('li');
      item.textContent = entry;
      logEl.append(item);
    }
  }

  function renderAll(): void {
    renderVitals();
    renderActions();
  }

  function drawDiamond(cell: Cell, fill: string, stroke: string | null): void {
    const points = diamond(cell);
    ctx.beginPath();
    points.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  /** Painted maps blend subtle terrain tile texture and pillowed shading without hard frames. */
  function drawImagePanels(): void {
    if (!imageMap) return;
    const cells = [...imagePanelCells]
      .sort((a, b) => (a.x + a.y) - (b.x + b.y) || tileElevation(a) - tileElevation(b));
    if (pack && terrainImage?.complete) {
      const scale = imageViewport().scale * imageMap.diamond.width / pack.tileWidth;
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.6;
      for (const cell of cells) {
        const surface = terrainPlans.get(`${cell.x},${cell.y}`)?.surface;
        const frame = surface === undefined ? undefined : pack.terrain.frames[surface];
        if (frame) drawAtlasFrame(ctx, terrainImage, frame, project(cell), scale);
      }
      ctx.restore();
    }
    for (const cell of cells) {
      const [top, right, bottom, left] = diamond(cell) as [{ x: number; y: number }, { x: number; y: number },
        { x: number; y: number }, { x: number; y: number }];
      const hash = tileHash(cell.x, cell.y);
      const even = hash % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y); ctx.lineTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y); ctx.lineTo(left.x, left.y);
      ctx.closePath();
      const shade = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
      shade.addColorStop(0, even ? 'rgba(255,250,232,0.11)' : 'rgba(255,250,232,0.07)');
      shade.addColorStop(0.45, 'rgba(255,255,255,0.015)');
      shade.addColorStop(1, even ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0.14)');
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = 'rgba(8,12,8,0.34)';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,246,222,0.12)';
      ctx.beginPath();
      ctx.moveTo(left.x, left.y); ctx.lineTo(top.x, top.y); ctx.lineTo(right.x, right.y);
      ctx.stroke();
    }
  }

  function drawAtlas(image: HTMLImageElement, sprite: AtlasFrame, point: { x: number; y: number }): void {
    drawAtlasFrame(ctx, image, sprite, point, camera * TILE_W / pack!.tileWidth);
  }

  function drawTile(cell: Cell): void {
    if (imageMap || pack?.authoredScene) return;
    const tile = tileAt(session.snapshot.board, cell);
    if (!tile) return;
    if (terrainPlans.get(`${cell.x},${cell.y}`)?.absent) return;
    if (pack) {
      if (!atlasReady || !terrainImage) return;
      const plan = terrainPlans.get(`${cell.x},${cell.y}`)!;
      paintTerrainCell({ ctx, camera: isoCamera(), pack, image: terrainImage, cell,
        elevation: tileAt(session.snapshot.board, cell)?.elevation ?? 0, plan,
        outline: { color: theme.edge, width: Math.max(1, 2 * camera) },
        blocked: tile.blocked ? { fill: 'rgba(0,0,0,0.18)', stroke: theme.blockedMark } : undefined });
      return;
    }
    const palette = theme.ground[Math.min(tile.elevation, 3)]!;
    if (tile.elevation > 0) {
      const drop = tile.elevation * LEVEL_H * camera;
      const points = diamond(cell);
      const right = points[1]!;
      const bottom = points[2]!;
      const left = points[3]!;
      ctx.fillStyle = theme.sideLeft;
      ctx.beginPath();
      ctx.moveTo(left.x, left.y); ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(bottom.x, bottom.y + drop); ctx.lineTo(left.x, left.y + drop);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = theme.sideRight;
      ctx.beginPath();
      ctx.moveTo(bottom.x, bottom.y); ctx.lineTo(right.x, right.y);
      ctx.lineTo(right.x, right.y + drop); ctx.lineTo(bottom.x, bottom.y + drop);
      ctx.closePath(); ctx.fill();
    }
    const hash = tileHash(cell.x, cell.y);
    const road = roadSet.has(`${cell.x},${cell.y}`);
    const alt = road ? theme.roadAlt : theme.groundAlt[Math.min(tile.elevation, 3)]!;
    const top = road ? theme.road : palette;
    drawDiamond(cell, tile.blocked ? theme.blocked : hash % 2 === 0 ? alt : top, tile.blocked ? theme.blockedMark : theme.edge);
    const center = project(cell);
    const halfW = (TILE_W / 2) * camera, halfH = (TILE_H / 2) * camera;
    ctx.save();
    ctx.strokeStyle = theme.detail;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - halfH); ctx.lineTo(center.x + halfW, center.y);
    ctx.moveTo(center.x, center.y - halfH); ctx.lineTo(center.x - halfW, center.y);
    ctx.stroke();
    for (let speck = 0; speck < 4; speck++) {
      const a = ((hash >>> (speck * 5)) & 31) / 31;
      const b = ((hash >>> (speck * 5 + 3)) & 31) / 31;
      const dx = (a - 0.5) * halfW * 1.5;
      const dy = (b - 0.5) * halfH * 1.5;
      if (Math.abs(dx) / halfW + Math.abs(dy) / halfH > 0.8) continue;
      ctx.fillStyle = speck % 2 === 0 ? theme.speckLight : theme.speckDark;
      ctx.fillRect(Math.round(center.x + dx), Math.round(center.y + dy), speck % 3 === 0 ? 4 : 3, 2);
    }
    if (tile.elevation > 0) {
      ctx.strokeStyle = theme.seam;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(center.x - halfW * 0.55, center.y - halfH * 0.2);
      ctx.lineTo(center.x + halfW * 0.15, center.y + halfH * 0.2);
      ctx.moveTo(center.x - halfW * 0.15, center.y - halfH * 0.4);
      ctx.lineTo(center.x + halfW * 0.55, center.y + halfH * 0.05);
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let tick = 0; tick < 3; tick++) {
        const tx = center.x - halfW * 0.35 + tick * halfW * 0.3;
        ctx.beginPath();
        ctx.moveTo(tx, center.y - halfH * 0.15 + tick * halfH * 0.08);
        ctx.lineTo(tx + 5, center.y - halfH * 0.05 + tick * halfH * 0.08);
        ctx.stroke();
      }
    } else if (hash % 5 === 0) {
      ctx.strokeStyle = theme.speckLight;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(center.x - 4, center.y + 3); ctx.lineTo(center.x - 6, center.y - 4);
      ctx.moveTo(center.x, center.y + 3); ctx.lineTo(center.x, center.y - 7);
      ctx.moveTo(center.x + 4, center.y + 3); ctx.lineTo(center.x + 6, center.y - 3);
      ctx.stroke();
    }
    if (hash % 3 === 0) {
      ctx.fillStyle = theme.pebble;
      ctx.beginPath(); ctx.ellipse(center.x + 10, center.y + 5, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = theme.pebbleShade;
      ctx.beginPath(); ctx.ellipse(center.x + 10, center.y + 7, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (tile.blocked) {
      const center = project(cell);
      ctx.strokeStyle = theme.blockedMark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(center.x - 10, center.y - 6); ctx.lineTo(center.x + 10, center.y + 6);
      ctx.moveTo(center.x + 10, center.y - 6); ctx.lineTo(center.x - 10, center.y + 6);
      ctx.stroke();
    }
  }

  function tileElevation(cell: Cell): number {
    return tileAt(session.snapshot.board, cell)?.elevation ?? 0;
  }

  /** Tint the visible side faces of an elevated cell so a highlight never floats over a wall. */
  function tintSides(cell: Cell, fill: string): void {
    if (imageMap) return;
    const elevation = tileElevation(cell);
    if (elevation <= 0) return;
    const drop = elevation * LEVEL_H * camera;
    const points = diamond(cell);
    const right = points[1]!, bottom = points[2]!, left = points[3]!;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y); ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + drop); ctx.lineTo(left.x, left.y + drop);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bottom.x, bottom.y); ctx.lineTo(right.x, right.y);
    ctx.lineTo(right.x, right.y + drop); ctx.lineTo(bottom.x, bottom.y + drop);
    ctx.closePath(); ctx.fill();
  }

  /** Reachable cells merge into one tinted region with an outline only on its outer boundary. */
  function drawMoveRange(only?: Cell): void {
    if (!moves.length) return;
    const reachable = new Set(moves.map((move) => `${move.cell.x},${move.cell.y}`));
    for (const move of moves) {
      if (only && !same(move.cell, only)) continue;
      tintSides(move.cell, 'rgba(72,124,200,0.18)');
      drawDiamond(move.cell, 'rgba(96,170,255,0.16)', null);
    }
    ctx.strokeStyle = 'rgba(150,205,255,0.55)';
    ctx.lineWidth = 1.5;
    const edge = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    };
    for (const move of moves) {
      if (only && !same(move.cell, only)) continue;
      const points = diamond(move.cell);
      const top = points[0]!, right = points[1]!, bottom = points[2]!, left = points[3]!;
      const elevation = tileElevation(move.cell);
      const outside = (dx: number, dy: number) => {
        const x = move.cell.x + dx; const y = move.cell.y + dy;
        return !reachable.has(`${x},${y}`) || tileElevation({ x, y }) !== elevation;
      };
      if (outside(1, 0)) edge(right, bottom);
      if (outside(-1, 0)) edge(left, top);
      if (outside(0, 1)) edge(bottom, left);
      if (outside(0, -1)) edge(top, right);
    }
  }

  function drawHighlights(only?: Cell): void {
    drawMoveRange(only);
    for (const cell of rangePreview) {
      if (only && !same(cell, only)) continue;
      tintSides(cell, 'rgba(90,220,210,0.10)');
      drawDiamond(cell, 'rgba(90,220,210,0.09)', 'rgba(130,240,230,0.42)');
    }
    for (const target of targets) {
      if (only && !same(target, only)) continue;
      tintSides(target, 'rgba(170,60,60,0.14)');
      drawDiamond(target, 'rgba(255,96,96,0.14)', 'rgba(255,140,140,0.30)');
    }
    for (const cell of area) {
      if (only && !same(cell, only)) continue;
      tintSides(cell, 'rgba(190,110,40,0.18)');
      drawDiamond(cell, 'rgba(255,176,80,0.24)', 'rgba(255,200,120,0.34)');
    }
    if (hover && mode !== 'over' && (!only || same(hover, only))) drawDiamond(hover, 'rgba(255,255,255,0.05)', 'rgba(255,240,200,0.30)');
  }

  function drawEnemy(point: { x: number; y: number }, index: number, state: 'idle' | 'hurt' | 'dead', alpha: number): void {
    const body = ENEMY_COLORS[index % ENEMY_COLORS.length]!;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(point.x, point.y + 3, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = state === 'hurt' ? '#ffd0c0' : body;
    ctx.beginPath(); ctx.arc(point.x, point.y - 18, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1c1127'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(point.x - 5, point.y - 21, 2.4, 0, Math.PI * 2); ctx.arc(point.x + 5, point.y - 21, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /**
   * Step per orthogonal cell: arrives, rests briefly, then starts the next cell.
   * `depth` is the painter key of the drawn position, interpolated along the same path as the
   * sprite: the snapshot cell already holds the destination, so keying the sprite there makes a
   * unit walking away from the camera sink under the floor tiles it is still crossing.
   */
  function walkProgress(unitId: string, cell: Cell, now: number):
  { x: number; y: number; moving: boolean; phase: number; index: number; depth: number } {
    const idle = { ...project(cell), moving: false, phase: 1, index: 0, depth: cell.x + cell.y };
    const anim = moveAnims.get(unitId);
    if (!anim || anim.path.length < 2 || anim.step === 0) return idle;
    const age = now - anim.start;
    const first = anim.path[0]!;
    // A scheduled walk keeps the sprite on its origin cell until its turn comes.
    if (age <= 0) return { ...project(first), moving: false, phase: 0, index: 0, depth: first.x + first.y };
    const total = anim.step * (anim.path.length - 1);
    if (age >= total) { moveAnims.delete(unitId); return idle; }
    const index = Math.min(Math.floor(age / anim.step), anim.path.length - 2);
    const local = age - index * anim.step;
    const phase = anim.move <= 0 ? 1 : Math.min(1, local / anim.move);
    const eased = phase * phase * (3 - 2 * phase);
    const from = anim.path[index]!;
    const to = anim.path[index + 1]!;
    const a = project(from);
    const b = project(to);
    const fromDepth = from.x + from.y;
    const toDepth = to.x + to.y;
    return { x: a.x + (b.x - a.x) * eased, y: a.y + (b.y - a.y) * eased, moving: true, phase, index,
      depth: fromDepth + (toDepth - fromDepth) * eased };
  }

  function recentlyHit(unitId: string, now: number): boolean {
    return hits.some((hit) => hit.unitId === unitId && now - hit.start >= 0 && now - hit.start < 260);
  }

  function deathAlpha(unitId: string, now: number): number {
    if (reducedMotion) return 0.45;
    if (!deadSince.has(unitId)) deadSince.set(unitId, now);
    return 1 - 0.55 * Math.min(1, (now - deadSince.get(unitId)!) / 380);
  }

  function drawHitFlash(point: { x: number; y: number }): void {
    const glow = ctx.createRadialGradient(point.x, point.y - 20, 2, point.x, point.y - 20, 34);
    glow.addColorStop(0, 'rgba(255,120,100,0.55)');
    glow.addColorStop(1, 'rgba(255,120,100,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(point.x, point.y - 20, 34, 0, Math.PI * 2); ctx.fill();
  }

  function drawStepDust(anim: MoveAnim, index: number, phase: number): void {
    if (anim.path.length < 2) return;
    const cell = anim.path[Math.max(0, Math.min(index, anim.path.length - 2))]!;
    const point = project(cell);
    const opacity = Math.max(0, 0.22 * (1 - phase));
    if (opacity <= 0) return;
    ctx.fillStyle = `rgba(200,180,150,${opacity})`;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + 2, 15 + phase * 6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShadow(center: { x: number; y: number }, gait: number): void {
    const detail = imageDetailScale();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3 * detail, (22 + Math.abs(gait) * 2) * detail, 9 * detail, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Feet-anchored figure with the shared walk gait: lift, lean and squash per grid step. */
  function drawFigure(image: HTMLImageElement, feet: { x: number; y: number }, height: number,
    alpha: number, tilt: number): void {
    const width = height * (image.naturalWidth / Math.max(1, image.naturalHeight));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(feet.x), Math.round(feet.y + 4));
    ctx.rotate(tilt);
    ctx.drawImage(image, Math.round(-width / 2), Math.round(-height), Math.round(width), Math.round(height));
    ctx.restore();
  }

  function drawUnit(unit: { id: string; cell: Cell; maxStep: number }, now: number): void {
      const actor = session.snapshot.combat.encounter.combatants.find((entry) => entry.id === unit.id);
      if (!actor) return;
      const walk = walkProgress(unit.id, unit.cell, now);
      const gait = walk.moving ? Math.sin(walk.phase * Math.PI) : 0;
      const bob = walk.moving ? -Math.abs(gait) * 4 : 0;
      const tilt = walk.moving ? gait * 0.055 : 0;
      const center = { x: walk.x, y: walk.y };
      const feet = { x: center.x, y: center.y + bob };
      const hit = recentlyHit(unit.id, now);
      const moving = moveAnims.get(unit.id);
      if (walk.moving && moving) drawStepDust(moving, walk.index, walk.phase);
      const dead = actor.status === 'dead';
      const alpha = dead ? deathAlpha(unit.id, now) : 1;
      if (actor.side === 'enemy') {
        const definition = session.snapshot.content.actors.find((entry) => entry.id === actor.actorId);
        const declared = definition?.sprite ? actorSprite(definition.sprite.sheet) : undefined;
        const sheet = declared?.sprite ?? enemySheet(actor.position);
        const sheetImage = declared?.image ?? (sheet ? enemySheetImageFor(actor.position) : null);
        if (sheet && sheetImage?.complete && sheetImage.naturalWidth > 0) {
          const map = sheet.map;
          const fallen = actor.status !== 'alive';
          if (fallen && !deadSince.has(unit.id)) deadSince.set(unit.id, now);
          if (!fallen) deadSince.delete(unit.id);
          const strike = attackFx.get(unit.id);
          const striking = strike !== undefined && now >= strike.start && now - strike.start < STRIKE_MS;
          let anim = (map.animations.idle ?? Object.values(map.animations)[0])!;
          let frameIndex = 0;
          if (fallen) {
            anim = map.animations.death ?? anim;
            frameIndex = Math.min(anim.frames - 1, Math.floor((now - (deadSince.get(unit.id) ?? now)) / 110));
          } else if (hit) {
            anim = map.animations.hurt ?? anim;
            const hitStart = hits.find((mark) => mark.unitId === unit.id)?.start ?? now;
            frameIndex = Math.min(anim.frames - 1, Math.floor((now - hitStart) / 90));
          } else if (striking) {
            anim = strikeClip(map, strike.ranged, strike.preference) ?? anim;
            frameIndex = strikeFrameIndex(anim, now - strike.start);
          } else if (walk.moving) {
            anim = map.animations.walk ?? anim;
            frameIndex = Math.min(anim.frames - 1, Math.floor(walk.phase * anim.frames));
          }
          const index = anim.indices[frameIndex] ?? anim.indices[0] ?? 0;
          const rect = frameRect(map, index!);
          const scale = 0.52 * unitCamera();
          if (!facing.has(unit.id)) facing.set(unit.id, -1);
          const flip = facing.get(unit.id) ?? -1;
          const anchorX = map.anchorPixels.x * scale;
          const anchorY = map.anchorPixels.y * scale;
          drawShadow(center, gait);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.imageSmoothingEnabled = true;
          ctx.translate(Math.round(feet.x), Math.round(feet.y + 4));
          ctx.scale(flip, 1);
          ctx.drawImage(sheetImage, rect.x, rect.y, rect.w, rect.h,
            -Math.round(anchorX), -Math.round(anchorY), Math.round(rect.w * scale), Math.round(rect.h * scale));
          ctx.restore();
        } else {
          const image = enemyFigureImage(actor.position);
          if (image.complete && image.naturalWidth > 0) {
            drawShadow(center, gait);
            drawFigure(image, feet, ENEMY_FIGURE_H, alpha, dead ? -1.15 : tilt);
          } else {
            drawEnemy(feet, session.snapshot.board.units.findIndex((entry) => entry.id === unit.id),
              dead ? 'dead' : hit ? 'hurt' : 'idle', alpha);
          }
        }
        if (hit) drawHitFlash(center);
      } else {
        const character = characterAt(actor.position);
        const active = activeId() === unit.id && mode !== 'over';
        const definition = session.snapshot.content.actors.find((entry) => entry.id === actor.actorId);
        const declared = definition?.sprite ? actorSprite(definition.sprite.sheet) : undefined;
        const characterView = declared ? undefined : characterSheet(character);
        const sheet = declared
          ? { image: declared.image, map: declared.sprite.map, back: declared.sprite.back }
          : characterView;
        if (sheet) {
          const back = sheet.back;
          // A hit no longer forces the front sheet: when the unit turned toward its attacker it must
          // show the back hurt frame instead of snapping back to the camera.
          const useBack = !dead && unitView.get(unit.id) === 'back';
          const layer = useBack && back ? back : sheet;
          const sheetImage = useBack && back
            ? (declared ? declared.backImage : characterSheetImage(character, true))
            : (declared ? declared.image : characterSheetImage(character, false));
          if (!sheetImage?.complete || sheetImage.naturalWidth === 0) { /* keep the traced fallback */ }
          else {
          const map = layer.map;
          const fallen = actor.status !== 'alive';
          if (fallen && !deadSince.has(unit.id)) deadSince.set(unit.id, now);
          if (!fallen) deadSince.delete(unit.id);
          const strike = attackFx.get(unit.id);
          const striking = strike !== undefined && now >= strike.start && now - strike.start < STRIKE_MS;
          let anim = (map.animations.idle ?? Object.values(map.animations)[0])!;
          let frameIndex = 0;
          if (fallen) {
            anim = map.animations.death ?? anim;
            frameIndex = Math.min(anim.frames - 1, Math.floor((now - (deadSince.get(unit.id) ?? now)) / 110));
          } else if (hit) {
            anim = map.animations.hurt ?? anim;
            const hitStart = hits.find((mark) => mark.unitId === unit.id)?.start ?? now;
            frameIndex = Math.min(anim.frames - 1, Math.floor((now - hitStart) / 90));
          } else if (striking) {
            anim = strikeClip(map, strike.ranged, strike.preference) ?? anim;
            frameIndex = strikeFrameIndex(anim, now - strike.start);
          } else if (walk.moving) {
            anim = map.animations.walk ?? anim;
            frameIndex = Math.min(anim.frames - 1, Math.floor(walk.phase * anim.frames));
            const path = moveAnims.get(unit.id)?.path;
            const from = path?.[walk.index];
            const to = path?.[Math.min(walk.index + 1, (path?.length ?? 1) - 1)];
            if (from && to) {
              const fromPoint = project(from), toPoint = project(to);
              facing.set(unit.id, toPoint.x < fromPoint.x ? -1 : 1);
              unitView.set(unit.id, toPoint.y < fromPoint.y ? 'back' : 'front');
            }
          }
          const index = anim.indices[frameIndex] ?? anim.indices[0] ?? 0;
          const rect = frameRect(map, index!);
          const scale = 0.52 * unitCamera();
          if (!facing.has(unit.id)) facing.set(unit.id, 1);
          const flip = facing.get(unit.id) ?? 1;
          const anchorX = map.anchorPixels.x * scale;
          const anchorY = map.anchorPixels.y * scale;
          drawShadow(center, gait);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.imageSmoothingEnabled = true;
          ctx.translate(Math.round(feet.x), Math.round(feet.y + 4));
          ctx.scale(flip, 1);
          ctx.drawImage(sheetImage, rect.x, rect.y, rect.w, rect.h,
            -Math.round(anchorX), -Math.round(anchorY), Math.round(rect.w * scale), Math.round(rect.h * scale));
          ctx.restore();
          }
        } else {
          const state: CharacterSpriteState = dead ? 'idle' : hit ? 'hurt' : active ? 'selected' : 'idle';
          const image = allyStateImage(character, state);
          if (image.complete && image.naturalWidth > 0) {
            drawShadow(center, gait);
            drawFigure(image, { x: feet.x, y: feet.y + FIGURE_FEET_OFFSET }, FIGURE_H, alpha, dead ? -1.15 : tilt * 0.4);
          }
        }
        if (hit) drawHitFlash(center);
        if (active) {
          const detail = imageDetailScale();
          ctx.strokeStyle = '#f0c07a'; ctx.lineWidth = Math.max(1.5, 2.5 * detail);
          ctx.beginPath(); ctx.ellipse(center.x, center.y + 3 * detail, 26 * detail, 12 * detail, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
      if (actor.status === 'alive') {
        const barOffset = imageMap
          ? Math.max(26, Math.round(98 * unitCamera()))
          : actor.side === 'enemy' ? ENEMY_FIGURE_H + 6 : FIGURE_H + 6;
        drawHpBar(center, actor.hp, actor.maxHp, barOffset);
      } else if (actor.status === 'downed') {
        ctx.fillStyle = '#c9a2a2'; ctx.font = 'bold 11px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText('DOWN', center.x, center.y - (imageMap ? 44 * imageDetailScale() : 44));
      }
  }

  function drawProp(prop: BoardProp): void {
    if (imageMap) return;
    const point = project(prop.cell);
    const spriteName = prop.sprite ?? pack?.propAliases[prop.kind];
    if (pack && spriteName) {
      const resolved = resolveAtlasProp(pack, spriteName, prop.atlas);
      const image = prop.atlas === 'architecture' ? architectureImage : propsImage;
      const ready = prop.atlas === 'architecture' ? architectureReady : atlasReady;
      if (ready && image && resolved) {
        drawAtlas(image, resolved.frame, point);
      }
      return;
    }
    const scale = camera;
    ctx.save();
    ctx.translate(Math.round(point.x), Math.round(point.y));
    if (prop.kind === 'tree') {
      ctx.fillStyle = '#2a1c12';
      ctx.fillRect(-4 * scale, -26 * scale, 8 * scale, 26 * scale);
      ctx.fillStyle = '#1c3520';
      ctx.beginPath(); ctx.moveTo(0, -78 * scale); ctx.lineTo(26 * scale, -18 * scale); ctx.lineTo(-26 * scale, -18 * scale); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#24422a';
      ctx.beginPath(); ctx.moveTo(0, -92 * scale); ctx.lineTo(20 * scale, -42 * scale); ctx.lineTo(-20 * scale, -42 * scale); ctx.closePath(); ctx.fill();
    } else if (prop.kind === 'cart') {
      ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-24 * scale, -30 * scale, 48 * scale, 22 * scale);
      ctx.strokeStyle = '#2a1c12'; ctx.lineWidth = 2; ctx.strokeRect(-24 * scale, -30 * scale, 48 * scale, 22 * scale);
      ctx.fillStyle = '#3a2a1a';
      ctx.beginPath(); ctx.arc(-16 * scale, -6 * scale, 9 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16 * scale, -6 * scale, 9 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-28 * scale, -28 * scale); ctx.lineTo(-40 * scale, -38 * scale); ctx.stroke();
    } else if (prop.kind === 'wreck') {
      ctx.rotate(-0.35);
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(-24 * scale, -24 * scale, 44 * scale, 18 * scale);
      ctx.fillStyle = '#2a1c12';
      ctx.beginPath(); ctx.arc(-14 * scale, -2 * scale, 8 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2a1c12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-30 * scale, -26 * scale); ctx.lineTo(-40 * scale, -8 * scale); ctx.stroke();
    } else if (prop.kind === 'horse') {
      ctx.fillStyle = '#3a2620';
      ctx.beginPath(); ctx.ellipse(0, -14 * scale, 26 * scale, 12 * scale, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#241812';
      ctx.fillRect(18 * scale, -24 * scale, 14 * scale, 8 * scale);
      ctx.fillRect(-18 * scale, -6 * scale, 4 * scale, 12 * scale);
      ctx.fillRect(8 * scale, -6 * scale, 4 * scale, 12 * scale);
    } else {
      ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 8 * scale, -30 * scale); ctx.lineTo(i * 8 * scale + 6 * scale, -52 * scale); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHpBar(center: { x: number; y: number }, hp: number, maxHp: number, offset: number): void {
    const detail = imageDetailScale();
    const width = 36 * detail;
    const x = center.x - width / 2;
    const y = center.y - offset;
    ctx.fillStyle = 'rgba(10,6,16,0.85)';
    ctx.fillRect(x - detail, y - detail, width + 2 * detail, 6 * detail);
    ctx.fillStyle = hp * 3 <= maxHp ? '#e06060' : hp * 3 <= maxHp * 2 ? '#e0b060' : '#6fd08a';
    ctx.fillRect(x, y, width * Math.max(0, hp) / maxHp, 4 * detail);
  }

  function drawVfx(now: number): void {
    for (let index = vfx.length - 1; index >= 0; index--) {
      const effect = vfx[index]!;
      const age = now - effect.start;
      if (age < 0) continue;
      if (age > effect.duration) { vfx.splice(index, 1); continue; }
      const progress = effect.duration === 0 ? 1 : Math.min(1, age / effect.duration);
      ctx.save();
      if (effect.kind === 'bolt' && effect.from) {
        const x = effect.from.x + (effect.to.x - effect.from.x) * progress;
        const y = effect.from.y - 22 + (effect.to.y - 22 - (effect.from.y - 22)) * progress;
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = effect.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(effect.from.x, effect.from.y - 24); ctx.lineTo(x, y); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = effect.color;
        ctx.shadowColor = effect.color; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      } else if (effect.kind === 'sheet' && effect.from && effect.sheetId) {
        const entry = abilitySprite(effect.sheetId);
        if (!entry || !entry.image.complete || entry.image.naturalWidth === 0) continue;
        const map = entry.sprite.map;
        const fromPoint = { x: effect.from.x, y: effect.from.y - 22 };
        const toPoint = { x: effect.to.x, y: effect.to.y - 22 };
        const angle = Math.atan2(toPoint.y - fromPoint.y, toPoint.x - fromPoint.x);
        const scale = 0.55 * unitCamera();
        const frameAt = (state: string, t: number) => {
          const anim = map.animations[state];
          if (!anim) return null;
          const index = anim.indices[Math.min(anim.frames - 1, Math.max(0, Math.floor(t * anim.frames)))] ?? anim.indices[0] ?? 0;
          return frameRect(map, index);
        };
        const drawFrame = (rect: { x: number; y: number; w: number; h: number }, x: number, y: number, rotation: number) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rotation);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(entry.image, rect.x, rect.y, rect.w, rect.h,
            -rect.w * scale / 2, -rect.h * scale / 2, rect.w * scale, rect.h * scale);
          ctx.restore();
        };
        if (progress < 0.2) {
          const rect = frameAt('windup', progress / 0.2);
          if (rect) drawFrame(rect, fromPoint.x, fromPoint.y, angle);
        } else if (progress < 0.85) {
          const travel = (progress - 0.2) / 0.65;
          const rect = frameAt('travel', travel);
          if (rect) drawFrame(rect, fromPoint.x + (toPoint.x - fromPoint.x) * travel,
            fromPoint.y + (toPoint.y - fromPoint.y) * travel, angle);
        } else {
          const rect = frameAt('impact', (progress - 0.85) / 0.15);
          if (rect) drawFrame(rect, toPoint.x, toPoint.y, angle);
        }
      } else if (effect.kind === 'slash') {
        ctx.globalAlpha = 1 - progress;
        ctx.translate(effect.to.x, effect.to.y - 26);
        ctx.rotate(-0.8 + progress * 1.6);
        ctx.strokeStyle = effect.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 26, -0.9, 0.9); ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 33, -0.6, 0.6); ctx.stroke();
      } else if (effect.kind === 'burst') {
        const radius = 8 + progress * 30;
        ctx.globalAlpha = 1 - progress;
        ctx.strokeStyle = effect.color; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(effect.to.x, effect.to.y - 18, radius, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2;
        for (let ray = 0; ray < 6; ray++) {
          const angle = (Math.PI / 3) * ray + progress;
          ctx.beginPath();
          ctx.moveTo(effect.to.x + Math.cos(angle) * radius, effect.to.y - 18 + Math.sin(angle) * radius);
          ctx.lineTo(effect.to.x + Math.cos(angle) * (radius + 12), effect.to.y - 18 + Math.sin(angle) * (radius + 12));
          ctx.stroke();
        }
        ctx.fillStyle = effect.color;
        ctx.globalAlpha = (1 - progress) * 0.5;
        ctx.beginPath(); ctx.arc(effect.to.x, effect.to.y - 18, radius * 0.55, 0, Math.PI * 2); ctx.fill();
      } else if (effect.kind === 'heal') {
        for (let spark = 0; spark < 3; spark++) {
          const rise = progress * 42 + spark * 9;
          const drift = Math.sin(progress * 6 + spark) * 8;
          ctx.globalAlpha = (1 - progress) * 0.9;
          ctx.fillStyle = effect.color;
          ctx.beginPath();
          ctx.arc(effect.to.x + drift, effect.to.y - 12 - rise, 4 - spark * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawMarks(now: number): void {
    for (let index = marks.length - 1; index >= 0; index--) {
      const mark = marks[index]!;
      const age = now - mark.start;
      if (age < 0) continue;
      if (age > DICE_LIFE) { marks.splice(index, 1); continue; }
      const alpha = age > DICE_LIFE - 450 ? Math.max(0, (DICE_LIFE - age) / 450) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (mark.kind === 'dice') {
        const rolling = age < DICE_ROLL;
        const settle = Math.min(1, Math.max(0, (age - DICE_ROLL) / 170));
        const shown = rolling ? 1 + Math.floor(Math.random() * 20) : mark.roll;
        const radius = 27 + (rolling ? Math.sin(age / 45) * 1.6 : (1 - settle) * 6);
        const rotation = rolling ? Math.sin(age / 35) * 0.2 : Math.sin(settle * Math.PI) * 0.16;
        ctx.translate(mark.x, mark.y);
        ctx.rotate(rotation);
        ctx.shadowColor = mark.color;
        ctx.shadowBlur = rolling ? 12 : 22;
        const points: [number, number][] = [];
        for (let point = 0; point < 6; point++) {
          const angle = -Math.PI / 2 + (Math.PI / 3) * point;
          points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
        }
        ctx.beginPath();
        points.forEach(([x, y], point) => point === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
        ctx.closePath();
        const fill = ctx.createLinearGradient(0, -radius, 0, radius);
        fill.addColorStop(0, '#3a2458');
        fill.addColorStop(1, '#170e24');
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = mark.color; ctx.stroke();
        ctx.shadowBlur = 0;
        for (let point = 0; point < 6; point++) {
          const a = points[point]!;
          const b = points[(point + 1) % 6]!;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.closePath();
          ctx.fillStyle = point % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.18)';
          ctx.fill();
        }
        ctx.font = `bold ${Math.round(radius * 0.95)}px ui-monospace, monospace`;
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,4,14,0.95)';
        ctx.strokeText(String(shown), 0, 1);
        ctx.fillStyle = '#fff7e6';
        ctx.fillText(String(shown), 0, 1);
        ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.fillStyle = '#e3d4c2';
        ctx.fillText(rolling ? `d20 + ${mark.bonus}` : `d20 ${mark.roll} + ${mark.bonus} = ${mark.total}`, 0, -radius - 14);
        if (!rolling) {
          ctx.font = 'bold 13px ui-monospace, monospace';
          const width = Math.max(52, ctx.measureText(mark.result).width + 18);
          ctx.fillStyle = 'rgba(12,7,20,0.92)';
          ctx.strokeStyle = mark.color; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(-width / 2, radius + 4, width, 22, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = mark.color;
          ctx.fillText(mark.result, 0, radius + 15);
        }
      } else {
        ctx.fillStyle = 'rgba(12,7,20,0.92)';
        ctx.strokeStyle = mark.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(mark.x - 54, mark.y - 26, 108, 48, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f5ead9'; ctx.font = 'bold 13px ui-monospace, monospace';
        ctx.fillText(mark.label, mark.x, mark.y - 8);
        ctx.fillStyle = mark.color; ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.fillText(mark.result, mark.x, mark.y + 10);
      }
      ctx.restore();
    }
  }

  /**
   * Painted maps carry a uniform painted margin. Extend its edge pixels so the scene fills the
   * canvas instead of letterboxing into a dark band wherever the fitted map leaves a bar.
   */
  function fillMapEdges(image: HTMLImageElement, x: number, y: number, width: number, height: number): void {
    const sw = image.naturalWidth, sh = image.naturalHeight;
    if (sw < 1 || sh < 1) return;
    if (y > 0) ctx.drawImage(image, 0, 0, sw, 1, 0, 0, VIEW_W, y);
    const bottom = y + height;
    if (bottom < VIEW_H) ctx.drawImage(image, 0, sh - 1, sw, 1, 0, bottom, VIEW_W, VIEW_H - bottom);
    if (x > 0) ctx.drawImage(image, 0, 0, 1, sh, 0, y, x, height);
    const right = x + width;
    if (right < VIEW_W) ctx.drawImage(image, sw - 1, 0, 1, sh, right, y, VIEW_W - right, height);
  }

  function drawBackdrop(): void {
    if (imageMap) {
      ctx.fillStyle = '#0b0712';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (imageMapReady && imageMapImage?.complete) {
        const view = imageViewport();
        const x = view.offsetX + panX, y = view.offsetY + panY;
        fillMapEdges(imageMapImage, x, y, view.width, view.height);
        ctx.drawImage(imageMapImage, x, y, view.width, view.height);
      }
      return;
    }
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const glow = ctx.createRadialGradient(VIEW_W / 2, VIEW_H * 0.5, 20, VIEW_W / 2, VIEW_H * 0.5, VIEW_W * 0.7);
    glow.addColorStop(0, theme.horizon);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = theme.silhouette;
    const trees = Math.max(10, Math.round(VIEW_W / 110));
    for (let index = 0; index < trees; index++) {
      const x = (index + 0.5) * (VIEW_W / trees) + ((index * 37) % 24) - 12;
      const height = 55 + ((index * 53) % 70);
      const base = 34 + ((index * 17) % 18);
      const bottom = VIEW_H - 6;
      ctx.beginPath();
      ctx.moveTo(x, bottom - height);
      ctx.lineTo(x + base / 2, bottom);
      ctx.lineTo(x - base / 2, bottom);
      ctx.closePath();
      ctx.fill();
    }
    const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.75);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function draw(now: number): void {
    if (disposed) return;
    for (let index = turns.length - 1; index >= 0; index--) {
      const turn = turns[index]!;
      if (now < turn.start) continue;
      if (turn.mirror !== null) facing.set(turn.unitId, turn.mirror);
      unitView.set(turn.unitId, turn.view);
      turns.splice(index, 1);
    }
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    drawBackdrop();
    if (imageMap) drawImagePanels();
    const cells = sortedCells();
    const items: { depth: number; order: number; cell?: Cell; unit?: { id: string; cell: Cell; maxStep: number }; prop?: BoardProp }[] = [
      ...cells.map((cell) => ({ depth: cell.x + cell.y, order: 0, cell })),
      ...(options.props ?? []).map((prop) => ({ depth: prop.cell.x + prop.cell.y +
        Math.max(0, ...(prop.footprint ?? []).map((offset) => offset.x + offset.y)),
        order: (pack && prop.sprite ? resolveAtlasProp(pack, prop.sprite, prop.atlas)?.frame.drawOrder : undefined)
          ?? (prop.layer === 'ground' ? 0.25 : 1), prop })),
      ...(pack ? cells.map((cell) => ({ depth: cell.x + cell.y, order: 0.5, cell, highlight: true })) : []),
      ...session.snapshot.board.units.map((unit) =>
        ({ depth: walkProgress(unit.id, unit.cell, now).depth, order: pack?.authoredScene ? 4.5 : 2, unit })),
    ];
    items.sort((a, b) => a.depth - b.depth || a.order - b.order || (pack?.authoredScene && a.prop && b.prop
      ? (resolveAtlasProp(pack, a.prop.sprite!, a.prop.atlas)?.frame.drawElevation ?? 0) -
        (resolveAtlasProp(pack, b.prop.sprite!, b.prop.atlas)?.frame.drawElevation ?? 0) || a.prop.cell.x - b.prop.cell.x : 0));
    // Follow the animated body, not the destination cell, while walking behind scenery.
    const figures = items.flatMap((item, drawIndex) => {
      if (!item.unit) return [];
      const walk = walkProgress(item.unit.id, item.unit.cell, now);
      return [{ depth: drawIndex, bounds: {
        x: walk.x - 20 * camera, y: walk.y - 128 * camera, w: 40 * camera, h: 124 * camera,
      } }];
    });
    lastDrawOrder = items.filter((item) => !('highlight' in item)).map((item) => item.unit
      ? { label: `unit:${item.unit.id}`, depth: item.depth }
      : item.prop
        ? { label: `prop:${item.prop.cell.x},${item.prop.cell.y}`, depth: item.depth }
        : { label: `tile:${item.cell!.x},${item.cell!.y}`, depth: item.depth });
    for (const [drawIndex, item] of items.entries()) {
      if (item.cell) {
        if ('highlight' in item) { if (atlasReady) drawHighlights(item.cell); }
        else drawTile(item.cell);
      }
      else if (item.prop) {
        const prop = item.prop;
        const point = project(prop.cell);
        const name = prop.sprite ?? pack?.propAliases[prop.kind];
        const frame = pack && name ? resolveAtlasProp(pack, name, prop.atlas)?.frame : undefined;
        const scale = camera * TILE_W / (pack?.tileWidth ?? TILE_W);
        const placement = frame ? spritePlacement(frame, point, scale) :
          { x: point.x - 40 * camera, y: point.y - 92 * camera, w: 80 * camera, h: 104 * camera };
        // Authored content bounds exclude transparent atlas padding when available.
        const content = frame?.contentBounds;
        const contentScale = scale * (frame?.scale ?? 1);
        const bounds = content ? { x: placement.x + content.x * contentScale, y: placement.y + content.y * contentScale,
          w: content.w * contentScale, h: content.h * contentScale } : placement;
        ctx.save();
        ctx.globalAlpha *= sceneryOpacity(bounds, drawIndex, prop.layer === 'ground', figures);
        drawProp(prop);
        ctx.restore();
      }
      else if (item.unit) drawUnit(item.unit, now);
    }
    if (!pack) drawHighlights();
    drawVfx(now);
    drawMarks(now);
    for (let index = hits.length - 1; index >= 0; index--) {
      if (now - hits[index]!.start > 600) hits.splice(index, 1);
    }
    frame = requestAnimationFrame(draw);
  }

  window.addEventListener('keydown', (event) => {
    if (disposed) return;
    if (event.target instanceof HTMLElement && event.target.closest('.tactical-help')) return;
    if (!battleMenuEl.hidden) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        cursor = (cursor + delta + menuButtons.length) % menuButtons.length;
        paintCursor();
        showAbilityInfo(menuButtons[cursor]);
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        menuButtons[cursor]?.click();
        return;
      }
    }
    if (battleMenuEl.hidden && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const step = 42;
      if (event.key === 'ArrowLeft') panX += step;
      if (event.key === 'ArrowRight') panX -= step;
      if (event.key === 'ArrowUp') panY += step;
      if (event.key === 'ArrowDown') panY -= step;
      clampPan();
      return;
    }
    if (event.key === 'Escape' && hudHidden) {
      event.preventDefault();
      toggleHud();
      return;
    }
    if (event.key === 'Escape' || event.key === 'Backspace') {
      event.preventDefault();
      if (!battleMenuEl.hidden && menu === 'items') { menu = 'action'; cursor = 0; renderActions(); return; }
      if (!battleMenuEl.hidden && menu === 'rescue') { menu = 'action'; cursor = 0; renderActions(); return; }
      if (!battleMenuEl.hidden && menu === 'status') { menu = 'root'; cursor = 0; renderActions(); return; }
      if (!battleMenuEl.hidden && menu === 'action') { menu = 'root'; cursor = 0; renderActions(); return; }
      if (mode === 'target' || mode === 'move') { cancelMode(); return; }
      if (event.key === 'Escape') options.onPause?.();
    }
  }, { signal: lifetime.signal });
  canvas.style.cursor = 'grab';
  // Ctrl+wheel zooms the painted board like the Map editor does; the result is the Settings value.
  canvas.addEventListener('wheel', (event) => {
    if (!imageMap || !event.ctrlKey) return;
    event.preventDefault();
    const direction = event.deltaY < 0 ? 1 : -1;
    zoomSettings.write(clampBoardZoom(boardZoom + direction * BOARD_ZOOM_STEP));
  }, { signal: lifetime.signal, passive: false });
  canvas.addEventListener('contextmenu', (event) => { event.preventDefault(); cancelMode(); }, { signal: lifetime.signal });
  let lastPointerType = 'mouse';
  let drag: { id: number; clientX: number; clientY: number; x: number; y: number; panX: number; panY: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    lastPointerType = event.pointerType;
    suppressClick = false;
    const start = pointerPoint(event);
    drag = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, x: start.x, y: start.y, panX, panY, moved: false };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
  }, { signal: lifetime.signal });
  canvas.addEventListener('pointermove', (event) => {
    if (drag) {
      if (event.pointerId !== drag.id) return;
      const point = pointerPoint(event);
      const dx = point.x - drag.x;
      const dy = point.y - drag.y;
      if (Math.abs(event.clientX - drag.clientX) + Math.abs(event.clientY - drag.clientY) > 3) drag.moved = true;
      if (drag.moved) {
        panX = drag.panX + dx;
        panY = drag.panY + dy;
        clampPan();
        if (touchAim) {
          touchAim = null;
          hover = null;
          area = [];
          renderActions();
        }
      }
      return;
    }
    if (event.pointerType === 'touch') return;
    hover = cellFromEvent(event);
    renderHover();
  }, { signal: lifetime.signal });
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== drag?.id) return;
    if (drag?.moved) suppressClick = true;
    drag = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    canvas.style.cursor = 'grab';
  }, { signal: lifetime.signal });
  function cancelDrag(): void {
    if (drag) suppressClick = true;
    drag = null;
    canvas.style.cursor = 'grab';
  }
  canvas.addEventListener('pointercancel', cancelDrag, { signal: lifetime.signal });
  canvas.addEventListener('lostpointercapture', cancelDrag, { signal: lifetime.signal });
  canvas.addEventListener('pointerleave', () => {
    if (!touchAim) { hover = null; area = []; }
    if (!drag) canvas.style.cursor = 'grab';
  }, { signal: lifetime.signal });
  canvas.addEventListener('click', (event) => {
    if (suppressClick) { suppressClick = false; return; }
    const cell = cellFromEvent(event);
    if (cell && lastPointerType === 'touch' && mode === 'target' && selectedAbility) {
      if (!targets.some((entry) => same(entry, cell))) { setMessage('That cell is out of range.'); return; }
      touchAim = hover = cell;
      renderHover();
      setMessage('Target preview. Choose Confirm target to act, or Cancel.');
      renderActions();
      return;
    }
    if (cell) clickCell(cell);
  }, { signal: lifetime.signal });

  function appendEvents(events: readonly string[]): void {
    for (const event of events) {
      const inspect = /inspects (\S+): d20 (\d+) (success|failure)/.exec(event);
      if (inspect) showInspect(event, performance.now());
      else pushLog(event);
    }
  }

  (window as unknown as { __tacticalProject?: (cell: Cell) => { x: number; y: number } }).__tacticalProject = (cell) => {
    const point = project(cell);
    const bounds = canvas.getBoundingClientRect();
    return { x: point.x * (bounds.width / VIEW_W), y: point.y * (bounds.height / VIEW_H) };
  };
  // Read-only zoom evidence so the browser regressions can assert the base tile geometry
  // instead of hardcoding the current camera constant.
  (window as unknown as { __tacticalCamera?: () => number }).__tacticalCamera = () => camera;
  // Client coordinates for a cell, valid even when the portable frame is rotated.
  (window as unknown as { __tacticalClientPoint?: (cell: Cell) => { x: number; y: number } }).__tacticalClientPoint = (cell) => {
    const point = project(cell);
    const box = elementBoxInFrame(canvas);
    if (box) {
      const framePoint = frameToClient(box.x + point.x * (box.width / VIEW_W), box.y + point.y * (box.height / VIEW_H));
      if (framePoint) return framePoint;
    }
    const bounds = canvas.getBoundingClientRect();
    return { x: bounds.x + point.x * (bounds.width / VIEW_W), y: bounds.y + point.y * (bounds.height / VIEW_H) };
  };
  // Read-only painter evidence for the browser regressions: same labels the frame painted.
  (window as unknown as { __tacticalDrawOrder?: () => readonly { label: string; depth: number }[] })
    .__tacticalDrawOrder = () => lastDrawOrder;
  // Read-only timing evidence for the browser regressions: scheduled walks, dice and hit flashes.
  (window as unknown as { __tacticalAnimation?: () => TacticalAnimationProbe })
    .__tacticalAnimation = () => ({
      walks: [...moveAnims.values()].map((move) => ({ unitId: move.unitId, start: move.start,
        end: move.start + move.step * (move.path.length - 1) })),
      dice: marks.filter((mark) => mark.kind === 'dice').map((mark) => mark.start),
      hits: hits.map((hit) => ({ unitId: hit.unitId, start: hit.start })),
    });
  // The open battle follows the zoom preference as soon as Settings or the wheel changes it.
  const stopZoom = zoomSettings.subscribe((zoom) => {
    if (zoom === boardZoom) return;
    boardZoom = zoom;
    if (!imageMap) return;
    camera = imageProjectionCamera();
    centerView();
    renderAll();
  });
  appendEvents(view.events);
  finish(view);
  if (view.phase === 'blocked' && view.error) setMessage(view.error);
  renderAll();
  frame = requestAnimationFrame(draw);

  return {
    commentsHost: panelEl,
    update(next: TacticalBattleView): void {
      if (disposed) return;
      view = next;
      session = next.session;
      resetSelection();
      mode = next.phase === 'player' ? 'idle' : next.phase === 'finished' ? 'over' : 'busy';
      finish(view);
      renderAll();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      lifetime.abort();
      canvasObserver.disconnect();
      stopZoom();
      if (frame) cancelAnimationFrame(frame);
      if (unlockTimer !== null) clearTimeout(unlockTimer);
      if (revealTimer !== null) clearTimeout(revealTimer);
      delete (window as unknown as { __tacticalProject?: unknown }).__tacticalProject;
      delete (window as unknown as { __tacticalCamera?: unknown }).__tacticalCamera;
      delete (window as unknown as { __tacticalClientPoint?: unknown }).__tacticalClientPoint;
      delete (window as unknown as { __tacticalDrawOrder?: unknown }).__tacticalDrawOrder;
      root.remove();
    },
  };
}
