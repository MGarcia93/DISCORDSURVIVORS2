import heroesJson from '../../data/combat/heroes.json' with { type: 'json' };
import enemiesJson from '../../data/combat/enemies.json' with { type: 'json' };
import { storyImageUrl } from '../tactical/chapter1ImageMaps.js';
import { resolveSprite } from '../tactical/spriteRegistry.js';
import { element } from './shared.js';
import { encounterLabel, encounterOrder, mapPresentation } from './mapLabels.js';
import {
  MapDraft, addCombatant, cellKey, cloneJson, freePosition, isOpenPanel, isPanelTile,
  moveCombatant, removeCombatant, syncCombatantElevations,
  validateEncounterForMap, validateMapDraft,
} from './mapEditorModel.js';
import type { CellPosition, RawEncounter, RawMap, RawTile } from './mapEditorModel.js';

const rawMapModules = import.meta.glob('../../data/maps/*/*.json', { eager: true, import: 'default' }) as unknown as Record<string, RawMap>;
const rawEncounterModules = import.meta.glob('../../data/encounters/*.json', { eager: true, import: 'default' }) as unknown as Record<string, RawEncounter[]>;

const repoPath = (key: string): string => key.replace(/^\.\.\/\.\.\//, '');

const PANEL_MATERIALS = [
  'road', 'grass', 'dirt', 'stone', 'flagstone', 'stairs', 'wood', 'cracked', 'mud', 'water',
] as const;

interface MapSource {
  readonly id: string;
  readonly path: string;
  readonly raw: RawMap;
  readonly label: string;
  readonly order: number;
  readonly imageMap: NonNullable<RawMap['imageMap']>;
}

interface EncounterFileState {
  readonly path: string;
  readonly original: RawEncounter[];
  working: RawEncounter[];
  readonly baseline: string;
}

interface ActorInfo {
  readonly id: string;
  readonly name: string;
  readonly sheet: string;
  readonly kind: 'hero' | 'enemy';
}

interface Point {
  x: number;
  y: number;
}

type EditorMode =
  | { kind: 'select' }
  | { kind: 'pan' }
  | { kind: 'move-grid' }
  | { kind: 'add-panel' }
  | { kind: 'move-panels'; anchor: CellPosition }
  | { kind: 'add-unit'; actorId: string; side: 'ally' | 'enemy' }
  | { kind: 'move-unit'; index: number };

interface UndoSnapshot {
  map: RawMap;
  encounters: { path: string; working: RawEncounter[] }[];
}

interface EncounterChoice {
  fileIndex: number;
  index: number;
  encounter: RawEncounter;
}

const serializeJson = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const actorInfos: ActorInfo[] = [
  ...heroesJson.heroes.map((hero) => ({
    id: hero.id, name: hero.name, sheet: hero.sprite?.sheet ?? '', kind: 'hero' as const,
  })),
  ...enemiesJson.enemies.map((enemy) => ({
    id: enemy.id, name: enemy.name, sheet: enemy.sprite?.sheet ?? '', kind: 'enemy' as const,
  })),
].filter((actor) => actor.sheet.length > 0);
const actorById = new Map(actorInfos.map((actor) => [actor.id, actor]));
const actorIdSet = new Set(actorInfos.map((actor) => actor.id));
const encounterRefs = Object.values(rawEncounterModules).flat().map((entry) => ({ id: entry.id, mapId: entry.mapId }));

const mapSources: MapSource[] = Object.entries(rawMapModules).flatMap(([key, raw]) => {
  if (!raw.imageMap) return [];
  const presentation = mapPresentation(raw.id, encounterRefs.filter((entry) => entry.mapId === raw.id));
  return [{
    id: raw.id, path: repoPath(key), raw, label: presentation.label,
    order: presentation.order, imageMap: raw.imageMap,
  }];
}).sort((left, right) => (left.order - right.order) || left.id.localeCompare(right.id));

const HERO_SHEET_SCALE = 0.52;

/** Dev map editor: edits painted panels, heights and encounter combatants, then saves JSON files. */
export function mountMapEditor(host: HTMLElement): void {
  const root = element('div', 'map-editor');
  const topControls = element('div', 'filters editor-top');
  const layout = element('div', 'editor-layout');
  const side = element('aside', 'editor-side');
  const stage = element('div', 'editor-stage');
  const canvasWrap = element('div', 'editor-canvas-wrap');
  const canvas = element('canvas');
  canvas.dataset.testid = 'editor-canvas';
  canvasWrap.append(canvas);

  const zoomRow = element('div', 'editor-zoom');
  const zoomOutButton = element('button', undefined, '−');
  zoomOutButton.dataset.testid = 'editor-zoom-out';
  zoomOutButton.title = 'Zoom out (Ctrl+wheel down)';
  const zoomInButton = element('button', undefined, '+');
  zoomInButton.dataset.testid = 'editor-zoom-in';
  zoomInButton.title = 'Zoom in (Ctrl+wheel up)';
  const zoomFitButton = element('button', undefined, 'Fit');
  zoomFitButton.dataset.testid = 'editor-zoom-fit';
  zoomFitButton.title = 'Fit the whole map in the viewport';
  const zoomLabel = element('span', 'note', '100%');
  zoomLabel.dataset.testid = 'editor-zoom-label';
  zoomRow.append(
    element('span', 'note', 'Zoom'), zoomOutButton, zoomInButton, zoomFitButton, zoomLabel,
    element('span', 'note', '· Pan: middle-drag or Pan mode · Zoom: Ctrl+wheel'),
  );

  const worldSelect = element('select');
  worldSelect.dataset.testid = 'editor-world';
  for (const source of mapSources) {
    const option = element('option', undefined, source.label);
    option.value = source.id;
    option.title = source.id;
    worldSelect.append(option);
  }
  const encounterSelect = element('select');
  encounterSelect.dataset.testid = 'editor-encounter';
  const openWorld = element('a', 'button', 'Open in World');
  openWorld.dataset.testid = 'editor-open-world';
  const showPanelsToggle = element('input');
  showPanelsToggle.type = 'checkbox';
  showPanelsToggle.checked = true;
  showPanelsToggle.dataset.testid = 'editor-show-panels';
  const showPanelsLabel = element('label', 'note', ' Show panels');
  showPanelsLabel.htmlFor = 'editor-show-panels';
  showPanelsToggle.id = 'editor-show-panels';
  const showHeightsToggle = element('input');
  showHeightsToggle.type = 'checkbox';
  showHeightsToggle.dataset.testid = 'editor-show-heights';
  const showHeightsLabel = element('label', 'note', ' Show heights');
  showHeightsLabel.htmlFor = 'editor-show-heights';
  showHeightsToggle.id = 'editor-show-heights';
  topControls.append(
    element('span', 'note', 'Map'), worldSelect,
    element('span', 'note', 'Encounter'), encounterSelect,
    openWorld, showPanelsToggle, showPanelsLabel, showHeightsToggle, showHeightsLabel,
  );

  const status = element('p', 'note');
  status.dataset.testid = 'editor-status';
  const flash = element('p', 'editor-saved');
  flash.dataset.testid = 'editor-flash';
  const dirtyLabel = element('span', 'editor-dirty');
  dirtyLabel.dataset.testid = 'editor-dirty';
  const saveButton = element('button', undefined, 'Save JSON');
  saveButton.dataset.testid = 'editor-save';
  const discardButton = element('button', undefined, 'Discard changes');
  discardButton.dataset.testid = 'editor-discard';
  const undoButton = element('button', undefined, 'Undo');
  undoButton.dataset.testid = 'editor-undo';
  const actionRow = element('div', 'filters');
  actionRow.append(saveButton, discardButton, undoButton, dirtyLabel);
  topControls.append(actionRow);

  // Panel editing controls.
  const panelsPanel = element('div', 'editor-panel');
  panelsPanel.append(element('h3', undefined, 'Panels'));
  const modeRow = element('div', 'editor-modes');
  const selectModeButton = element('button', undefined, 'Select');
  selectModeButton.dataset.testid = 'editor-mode-select';
  const panModeButton = element('button', undefined, 'Pan');
  panModeButton.dataset.testid = 'editor-mode-pan';
  panModeButton.title = 'Drag to pan the map view (also middle-mouse drag in any mode)';
  const addPanelButton = element('button', undefined, 'Add panel');
  addPanelButton.dataset.testid = 'editor-mode-add';
  const movePanelsButton = element('button', undefined, 'Move selected');
  movePanelsButton.dataset.testid = 'editor-mode-move';
  const moveGridButton = element('button', undefined, 'Move all panels');
  moveGridButton.dataset.testid = 'editor-mode-move-grid';
  modeRow.append(selectModeButton, panModeButton, addPanelButton, movePanelsButton, moveGridButton);
  const selectionLine = element('div', 'editor-inline');
  const selectionText = element('span', 'note', 'No panels selected');
  selectionText.dataset.testid = 'editor-selection';
  const clearSelectionButton = element('button', undefined, 'Clear');
  clearSelectionButton.dataset.testid = 'editor-clear-selection';
  selectionLine.append(selectionText, clearSelectionButton);
  const elevationRow = element('div', 'editor-inline');
  const elevationInput = element('input');
  elevationInput.type = 'number';
  elevationInput.min = '0';
  elevationInput.step = '1';
  elevationInput.value = '0';
  elevationInput.dataset.testid = 'editor-elevation';
  elevationInput.style.width = '70px';
  const applyElevationButton = element('button', undefined, 'Set elevation');
  applyElevationButton.dataset.testid = 'editor-apply-elevation';
  elevationRow.append(element('span', 'note', 'Elevation'), elevationInput, applyElevationButton);
  const walkableRow = element('div', 'editor-inline');
  const walkableInput = element('input');
  walkableInput.type = 'checkbox';
  walkableInput.checked = true;
  walkableInput.id = 'editor-walkable';
  walkableInput.dataset.testid = 'editor-walkable';
  const walkableLabel = element('label', 'note', ' Walkable');
  walkableLabel.htmlFor = 'editor-walkable';
  const applyWalkableButton = element('button', undefined, 'Set walkability');
  applyWalkableButton.dataset.testid = 'editor-apply-walkable';
  walkableRow.append(walkableInput, walkableLabel, applyWalkableButton);
  const materialRow = element('div', 'editor-inline');
  const materialSelect = element('select');
  materialSelect.dataset.testid = 'editor-panel-material';
  for (const material of PANEL_MATERIALS) {
    const option = element('option', undefined, material);
    option.value = material;
    materialSelect.append(option);
  }
  materialRow.append(element('span', 'note', 'New panel material'), materialSelect);
  const fillAllButton = element('button', undefined, 'Fill all z0');
  fillAllButton.dataset.testid = 'editor-fill-all';
  fillAllButton.title = 'Fill every grid cell with this material at elevation 0 and flatten existing panels';
  const fillImageButton = element('button', undefined, 'Fill full image z0');
  fillImageButton.dataset.testid = 'editor-fill-image';
  fillImageButton.title = 'Grow the grid to cover the whole image and fill every cell at elevation 0';
  materialRow.append(fillAllButton, fillImageButton);
  const gridRow = element('div', 'editor-inline');
  const gridXInput = element('input');
  gridXInput.type = 'number';
  gridXInput.step = '0.125';
  gridXInput.dataset.testid = 'editor-grid-x';
  gridXInput.style.width = '82px';
  const gridYInput = element('input');
  gridYInput.type = 'number';
  gridYInput.step = '0.125';
  gridYInput.dataset.testid = 'editor-grid-y';
  gridYInput.style.width = '82px';
  const applyGridButton = element('button', undefined, 'Set grid origin');
  applyGridButton.dataset.testid = 'editor-apply-grid';
  gridRow.append(element('span', 'note', 'Whole grid origin (all panels + characters)'),
    gridXInput, gridYInput, applyGridButton);
  const removePanelsButton = element('button', undefined, 'Remove selected panels');
  removePanelsButton.dataset.testid = 'editor-remove-panels';
  panelsPanel.append(modeRow, selectionLine, elevationRow, walkableRow, materialRow, gridRow, removePanelsButton);

  // Character editing controls.
  const unitsPanel = element('div', 'editor-panel');
  unitsPanel.append(element('h3', undefined, 'Characters'));
  const unitsNote = element('p', 'note', 'Select an encounter to edit its combatants.');
  unitsNote.dataset.testid = 'editor-units-note';
  const unitsList = element('ul', 'editor-units');
  unitsList.dataset.testid = 'editor-units';
  const addUnitRow = element('div', 'editor-inline');
  const actorSelect = element('select');
  actorSelect.dataset.testid = 'editor-unit-actor';
  const heroGroup = document.createElement('optgroup');
  heroGroup.label = 'Heroes';
  const enemyGroup = document.createElement('optgroup');
  enemyGroup.label = 'Enemies';
  for (const actor of actorInfos) {
    const option = element('option', undefined, `${actor.name} (${actor.id})`);
    option.value = actor.id;
    (actor.kind === 'hero' ? heroGroup : enemyGroup).append(option);
  }
  actorSelect.append(heroGroup, enemyGroup);
  const sideSelect = element('select');
  sideSelect.dataset.testid = 'editor-unit-side';
  for (const side of ['ally', 'enemy'] as const) {
    const option = element('option', undefined, side);
    option.value = side;
    sideSelect.append(option);
  }
  const addUnitButton = element('button', undefined, 'Add character');
  addUnitButton.dataset.testid = 'editor-add-unit';
  addUnitRow.append(actorSelect, sideSelect, addUnitButton);
  const unitHint = element('p', 'note', 'Pick a character and click Add, then click an open free panel. Use Move or Delete on each character row.');
  unitsPanel.append(unitsNote, unitsList, addUnitRow, unitHint);

  const errorsPanel = element('div', 'editor-panel');
  errorsPanel.append(element('h3', undefined, 'Validation'));
  const errorsList = element('ul', 'editor-errors');
  errorsList.dataset.testid = 'editor-errors';
  errorsPanel.append(errorsList);

  side.append(panelsPanel, unitsPanel, errorsPanel);
  stage.append(zoomRow, canvasWrap, status);
  layout.append(side, stage);
  root.append(topControls, flash, layout);
  host.append(root);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D unavailable');

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  let mapSource: MapSource = mapSources[0]!;
  let draft = new MapDraft(cloneJson(mapSource.raw));
  let baselineMap = serializeJson(draft.serialize());
  let encounterFiles: EncounterFileState[] = [];
  let selectedEncounterId: string | null = null;
  let selectedCells = new Map<string, CellPosition>();
  let selectedUnitIndex: number | null = null;
  let hoverCell: CellHit | null = null;
  let hoverUnitIndex: number | null = null;
  let mode: EditorMode = { kind: 'select' };
  let statusText = '';
  let showPanels = true;
  let showHeights = false;
  let undoStack: UndoSnapshot[] = [];
  let unitDrag: { index: number; start: Point; last: Point; moved: boolean; pointerId: number } | null = null;
  let gridDrag: { start: Point; initialX: number; initialY: number; snapshot: UndoSnapshot; pointerId: number; moved: boolean } | null = null;
  let panDrag: { startX: number; startY: number; startPanX: number; startPanY: number; pointerId: number } | null = null;
  let marquee: { start: Point; current: Point; additive: boolean } | null = null;
  const MIN_ZOOM = 0.25;
  const MAX_ZOOM = 8;
  let viewZoom = 1;
  let viewPanX = 0;
  let viewPanY = 0;

  const images = new Map<string, HTMLImageElement>();
  const imageOf = (src: string): HTMLImageElement => {
    const existing = images.get(src);
    if (existing) return existing;
    const image = new Image();
    image.src = src;
    images.set(src, image);
    return image;
  };

  interface CellHit {
    x: number;
    y: number;
    tile: RawTile;
    open: boolean;
    panel: boolean;
  }

  const currentImageMap = () => draft.imageMap;
  const canvasScale = (): number => canvas.width / currentImageMap().reference.width;
  const projectPoint = (x: number, y: number, elevation: number): Point => {
    const im = currentImageMap();
    const scale = canvasScale();
    return {
      x: (im.origin.x + (x - y) * im.diamond.width / 2) * scale,
      y: (im.origin.y + (x + y) * im.diamond.height / 2 - elevation * (im.heightStep ?? 0)) * scale,
    };
  };

  function currentEncounterChoice(): EncounterChoice | null {
    if (selectedEncounterId === null) return null;
    for (let fileIndex = 0; fileIndex < encounterFiles.length; fileIndex++) {
      const file = encounterFiles[fileIndex]!;
      const index = file.working.findIndex((entry) => entry.id === selectedEncounterId);
      if (index >= 0) return { fileIndex, index, encounter: file.working[index]! };
    }
    return null;
  }

  function choicesForMap(): EncounterChoice[] {
    const choices: EncounterChoice[] = [];
    encounterFiles.forEach((file, fileIndex) => {
      file.working.forEach((encounter, index) => {
        if (encounter.mapId === mapSource.id) choices.push({ fileIndex, index, encounter });
      });
    });
    return choices.sort((left, right) =>
      (encounterOrder(left.encounter.id) - encounterOrder(right.encounter.id)) || left.encounter.id.localeCompare(right.encounter.id));
  }

  const isEncounterDirty = (file: EncounterFileState): boolean => serializeJson(file.working) !== file.baseline;
  const dirtyEncounterFiles = (): EncounterFileState[] => encounterFiles.filter(isEncounterDirty);
  const mapIsDirty = (): boolean => serializeJson(draft.serialize()) !== baselineMap;
  const isDirty = (): boolean => mapIsDirty() || dirtyEncounterFiles().length > 0;

  function validationErrors(): string[] {
    const errors = validateMapDraft(draft);
    for (const file of encounterFiles) {
      for (const encounter of file.working) {
        if (encounter.mapId !== mapSource.id) continue;
        errors.push(...validateEncounterForMap(draft, encounter, actorIdSet, encounter.id));
      }
    }
    return errors;
  }

  function syncAllEncounters(cells: readonly CellPosition[], elevation: number): void {
    for (const file of encounterFiles) {
      for (const encounter of file.working) {
        if (encounter.mapId !== mapSource.id) continue;
        syncCombatantElevations(encounter, cells, elevation);
      }
    }
  }

  function snapshot(): UndoSnapshot {
    return {
      map: draft.serialize(),
      encounters: encounterFiles.map((file) => ({ path: file.path, working: cloneJson(file.working) })),
    };
  }

  function pushUndo(snap: UndoSnapshot = snapshot()): void {
    undoStack.push(snap);
    if (undoStack.length > 40) undoStack.shift();
  }

  function restoreSnapshot(snap: UndoSnapshot): void {
    draft = new MapDraft(cloneJson(snap.map));
    for (const saved of snap.encounters) {
      const file = encounterFiles.find((entry) => entry.path === saved.path);
      if (file) file.working = cloneJson(saved.working);
    }
    selectedCells.clear();
    selectedUnitIndex = null;
    mode = { kind: 'select' };
    refresh();
  }

  function defaultMaterial(): string {
    const legend = mapSource.raw.legend;
    for (const tile of Object.values(legend)) {
      if (tile.material !== 'void' && !tile.blocked) return tile.material;
    }
    return 'grass';
  }

  const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

  interface ViewState {
    readonly cssW: number;
    readonly cssH: number;
    readonly baseFit: number;
    readonly fitCss: number;
    readonly offX: number;
    readonly offY: number;
  }

  /**
   * Battle-style camera: the map image is fitted (contain) in the fixed canvas viewport, and
   * zoom / pan transform the map inside the canvas instead of resizing the canvas element.
   */
  function viewState(cssW?: number, cssH?: number): ViewState {
    const w = Math.max(1, cssW ?? canvas.clientWidth);
    const h = Math.max(1, cssH ?? canvas.clientHeight);
    const baseFit = Math.min(w / canvas.width, h / canvas.height);
    const fitCss = baseFit * viewZoom;
    return {
      cssW: w,
      cssH: h,
      baseFit,
      fitCss,
      offX: (w - canvas.width * fitCss) / 2 + viewPanX,
      offY: (h - canvas.height * fitCss) / 2 + viewPanY,
    };
  }

  function clampPan(): void {
    const bounds = canvas.getBoundingClientRect();
    const maxX = Math.max(0, bounds.width * (viewZoom - 1) / 2);
    const maxY = Math.max(0, bounds.height * (viewZoom - 1) / 2);
    viewPanX = Math.min(maxX, Math.max(-maxX, viewPanX));
    viewPanY = Math.min(maxY, Math.max(-maxY, viewPanY));
  }

  function applyZoom(): void {
    zoomLabel.textContent = `${Math.round(viewZoom * 100)}%`;
    zoomOutButton.disabled = viewZoom <= MIN_ZOOM + 1e-6;
    zoomInButton.disabled = viewZoom >= MAX_ZOOM - 1e-6;
    canvasWrap.dataset.zoom = viewZoom.toFixed(4);
    canvasWrap.dataset.panX = viewPanX.toFixed(2);
    canvasWrap.dataset.panY = viewPanY.toFixed(2);
  }

  function setViewZoom(next: number, anchor?: { clientX: number; clientY: number }): void {
    const clamped = clampZoom(next);
    if (Math.abs(clamped - viewZoom) < 1e-6) return;
    const bounds = canvas.getBoundingClientRect();
    const before = viewState(bounds.width, bounds.height);
    const cssX = anchor ? anchor.clientX - bounds.left : before.cssW / 2;
    const cssY = anchor ? anchor.clientY - bounds.top : before.cssH / 2;
    const baseX = (cssX - before.offX) / before.fitCss;
    const baseY = (cssY - before.offY) / before.fitCss;
    viewZoom = clamped;
    const fitNew = before.baseFit * viewZoom;
    viewPanX = cssX - (before.cssW - canvas.width * fitNew) / 2 - baseX * fitNew;
    viewPanY = cssY - (before.cssH - canvas.height * fitNew) / 2 - baseY * fitNew;
    clampPan();
    applyZoom();
  }

  function fitView(): void {
    viewZoom = 1;
    viewPanX = 0;
    viewPanY = 0;
    applyZoom();
  }

  function resetView(): void {
    fitView();
  }

  function configureCanvas(): void {
    canvas.width = currentImageMap().reference.width * 8;
    canvas.height = currentImageMap().reference.height * 8;
    applyZoom();
    const background = imageOf(storyImageUrl(currentImageMap().image));
    background.addEventListener('load', () => renderCanvas());
  }

  function loadEncounterChoices(): void {
    const choices = choicesForMap();
    encounterSelect.replaceChildren();
    if (choices.length === 0) {
      const option = element('option', undefined, 'No encounter');
      option.value = '';
      encounterSelect.append(option);
      encounterSelect.disabled = true;
      selectedEncounterId = null;
      return;
    }
    encounterSelect.disabled = false;
    for (const choice of choices) {
      const option = element('option', undefined, encounterLabel(choice.encounter.id));
      option.value = choice.encounter.id;
      option.title = choice.encounter.id;
      encounterSelect.append(option);
    }
    if (!choices.some((choice) => choice.encounter.id === selectedEncounterId)) {
      selectedEncounterId = choices[0]!.encounter.id;
    }
    encounterSelect.value = selectedEncounterId ?? '';
  }

  function loadMap(mapId: string | null, encounterId: string | null): void {
    const found = mapSources.find((source) => source.id === mapId) ?? mapSources[0]!;
    mapSource = found;
    worldSelect.value = found.id;
    draft = new MapDraft(cloneJson(found.raw));
    baselineMap = serializeJson(draft.serialize());
    encounterFiles = Object.entries(rawEncounterModules).map(([key, data]) => {
      const original = cloneJson(data);
      const working = cloneJson(data);
      return { path: repoPath(key), original, working, baseline: serializeJson(working) };
    });
    selectedEncounterId = encounterId;
    selectedCells.clear();
    selectedUnitIndex = null;
    hoverCell = null;
    hoverUnitIndex = null;
    gridDrag = null;
    unitDrag = null;
    panDrag = null;
    marquee = null;
    canvasWrap.classList.remove('panning');
    resetView();
    mode = { kind: 'select' };
    statusText = '';
    undoStack = [];
    loadEncounterChoices();
    materialSelect.value = defaultMaterial();
    if (!Array.from(materialSelect.options).some((option) => option.value === materialSelect.value)) {
      materialSelect.value = 'road';
    }
    elevationInput.value = '0';
    configureCanvas();
    const choice = currentEncounterChoice();
    unitsNote.hidden = choice !== null;
    unitsList.hidden = choice === null;
    addUnitRow.hidden = choice === null;
    unitHint.hidden = choice === null;
    refresh();
    updateUrl();
  }

  // ---------------------------------------------------------------------------
  // Canvas rendering
  // ---------------------------------------------------------------------------
  function traceDiamond(x: number, y: number, elevation: number): { cx: number; cy: number; halfW: number; halfH: number } {
    const im = currentImageMap();
    const scale = canvasScale();
    const halfW = im.diamond.width / 2 * scale;
    const halfH = im.diamond.height / 2 * scale;
    const center = projectPoint(x, y, elevation);
    context!.beginPath();
    context!.moveTo(center.x, center.y - halfH);
    context!.lineTo(center.x + halfW, center.y);
    context!.lineTo(center.x, center.y + halfH);
    context!.lineTo(center.x - halfW, center.y);
    context!.closePath();
    return { cx: center.x, cy: center.y, halfW, halfH };
  }

  function drawSprite(sheet: string, foot: Point, frame: number): void {
    const sprite = resolveSprite(sheet);
    if (!sprite) return;
    const image = imageOf(sprite.image);
    if (!image.complete) return;
    const map = sprite.map;
    const idle = map.animations.idle?.indices ?? [0];
    const index = idle[frame % idle.length] ?? 0;
    const column = index % map.columns;
    const row = Math.floor(index / map.columns);
    const width = map.frameWidth * HERO_SHEET_SCALE;
    const height = map.frameHeight * HERO_SHEET_SCALE;
    context!.drawImage(image,
      column * map.frameWidth, row * map.frameHeight, map.frameWidth, map.frameHeight,
      foot.x - map.anchorPixels.x * HERO_SHEET_SCALE, foot.y - map.anchorPixels.y * HERO_SHEET_SCALE,
      width, height);
  }

  function renderCanvas(): void {
    const frame = Math.floor(performance.now() / 200);
    const im = currentImageMap();
    context!.setTransform(1, 0, 0, 1, 0, 0);
    context!.clearRect(0, 0, canvas.width, canvas.height);
    context!.fillStyle = '#0b0712';
    context!.fillRect(0, 0, canvas.width, canvas.height);
    const view = viewState();
    const scaleX = view.fitCss * canvas.width / view.cssW;
    const scaleY = view.fitCss * canvas.height / view.cssH;
    context!.setTransform(scaleX, 0, 0, scaleY, view.offX * canvas.width / view.cssW, view.offY * canvas.height / view.cssH);
    const background = imageOf(storyImageUrl(im.image));
    if (background.complete) context!.drawImage(background, 0, 0, canvas.width, canvas.height);

    const openPanels: { x: number; y: number; tile: RawTile }[] = [];
    for (let y = 0; y < draft.height; y++) {
      for (let x = 0; x < draft.width; x++) {
        const tile = draft.tileAt(x, y);
        if (tile && isPanelTile(tile)) openPanels.push({ x, y, tile });
      }
    }
    openPanels.sort((left, right) => (left.x + left.y) - (right.x + right.y) || left.tile.elevation - right.tile.elevation);
    if (showPanels) {
      for (const panel of openPanels) {
        const diamond = traceDiamond(panel.x, panel.y, panel.tile.elevation);
        const blocked = panel.tile.blocked;
        context!.fillStyle = blocked ? 'rgba(255,70,70,0.34)' : 'rgba(130,220,255,0.09)';
        context!.fill();
        context!.lineWidth = 3;
        context!.strokeStyle = blocked ? '#ff4d4d' : 'rgba(180,238,255,0.55)';
        context!.stroke();
        if (blocked) {
          context!.beginPath();
          context!.moveTo(diamond.cx - diamond.halfW, diamond.cy);
          context!.lineTo(diamond.cx + diamond.halfW, diamond.cy);
          context!.moveTo(diamond.cx, diamond.cy - diamond.halfH);
          context!.lineTo(diamond.cx, diamond.cy + diamond.halfH);
          context!.lineWidth = 2;
          context!.strokeStyle = 'rgba(255,130,130,0.85)';
          context!.stroke();
        }
        // Raised panels show height lines like an isometric box on every exposed lower face.
        const stepPx = (im.heightStep ?? 0) * canvasScale();
        if (stepPx > 0) {
          const left = { x: diamond.cx - diamond.halfW, y: diamond.cy };
          const bottom = { x: diamond.cx, y: diamond.cy + diamond.halfH };
          const right = { x: diamond.cx + diamond.halfW, y: diamond.cy };
          const neighborElevation = (nx: number, ny: number): number => {
            const tile = draft.tileAt(nx, ny);
            return tile && isPanelTile(tile) ? tile.elevation : 0;
          };
          const drawFace = (a: Point, b: Point, drop: number): void => {
            const aBottom = { x: a.x, y: a.y + drop };
            const bBottom = { x: b.x, y: b.y + drop };
            context!.beginPath();
            context!.moveTo(a.x, a.y);
            context!.lineTo(b.x, b.y);
            context!.lineTo(bBottom.x, bBottom.y);
            context!.lineTo(aBottom.x, aBottom.y);
            context!.closePath();
            context!.fillStyle = 'rgba(130,220,255,0.12)';
            context!.fill();
            context!.beginPath();
            context!.moveTo(a.x, a.y);
            context!.lineTo(aBottom.x, aBottom.y);
            context!.moveTo(b.x, b.y);
            context!.lineTo(bBottom.x, bBottom.y);
            context!.moveTo(aBottom.x, aBottom.y);
            context!.lineTo(bBottom.x, bBottom.y);
            context!.lineWidth = 3;
            context!.strokeStyle = 'rgba(180,238,255,0.9)';
            context!.stroke();
          };
          const dropX = panel.tile.elevation - neighborElevation(panel.x + 1, panel.y);
          const dropY = panel.tile.elevation - neighborElevation(panel.x, panel.y + 1);
          if (dropX > 0) drawFace(right, bottom, dropX * stepPx);
          if (dropY > 0) drawFace(bottom, left, dropY * stepPx);
        }
      }
    }
    if (showHeights) {
      context!.font = 'bold 20px ui-monospace, monospace';
      context!.textAlign = 'center';
      context!.textBaseline = 'middle';
      for (const panel of openPanels) {
        const center = projectPoint(panel.x, panel.y, panel.tile.elevation);
        const label = `z${panel.tile.elevation}`;
        context!.lineWidth = 5;
        context!.strokeStyle = '#000';
        context!.strokeText(label, center.x, center.y);
        context!.fillStyle = '#ffe45c';
        context!.fillText(label, center.x, center.y);
      }
    }
    for (const cell of selectedCells.values()) {
      const tile = draft.tileAt(cell.x, cell.y);
      if (!isPanelTile(tile)) continue;
      traceDiamond(cell.x, cell.y, tile.elevation);
      context!.fillStyle = tile.blocked ? 'rgba(255,80,80,0.42)' : 'rgba(255,196,80,0.28)';
      context!.fill();
      context!.lineWidth = 5;
      context!.strokeStyle = tile.blocked ? '#ff8a8a' : '#ffd166';
      context!.stroke();
      context!.font = 'bold 18px ui-monospace, monospace';
      context!.textAlign = 'center';
      context!.textBaseline = 'middle';
      const label = `${cell.x},${cell.y} z${tile.elevation}${tile.blocked ? ' blocked' : ''}`;
      const center = projectPoint(cell.x, cell.y, tile.elevation);
      context!.lineWidth = 5;
      context!.strokeStyle = '#000';
      context!.strokeText(label, center.x, center.y);
      context!.fillStyle = '#fff5cc';
      context!.fillText(label, center.x, center.y);
    }

    if (marquee) {
      const left = Math.min(marquee.start.x, marquee.current.x);
      const top = Math.min(marquee.start.y, marquee.current.y);
      const width = Math.abs(marquee.current.x - marquee.start.x);
      const height = Math.abs(marquee.current.y - marquee.start.y);
      context!.fillStyle = 'rgba(255,209,102,0.12)';
      context!.strokeStyle = '#ffd166';
      context!.lineWidth = 3;
      context!.fillRect(left, top, width, height);
      context!.strokeRect(left, top, width, height);
    }

    if (hoverCell) {
      if (mode.kind === 'add-panel' && !hoverCell.open) {
        const elevation = currentElevationInput();
        traceDiamond(hoverCell.x, hoverCell.y, elevation);
        context!.fillStyle = 'rgba(120,255,160,0.28)';
        context!.fill();
        context!.lineWidth = 4;
        context!.strokeStyle = '#78ffa0';
        context!.stroke();
      } else if (hoverUnitIndex === null) {
        const tile = draft.tileAt(hoverCell.x, hoverCell.y);
        if (tile) {
          traceDiamond(hoverCell.x, hoverCell.y, tile.elevation);
          context!.lineWidth = 4;
          context!.strokeStyle = hoverCell.open ? '#ffffff' : hoverCell.panel ? 'rgba(255,150,150,0.9)' : 'rgba(255,255,255,0.45)';
          context!.stroke();
        }
      }
    }

    const encounterChoice = currentEncounterChoice();
    if (encounterChoice) {
      const units = encounterChoice.encounter.combatants
        .map((unit, index) => ({ unit, index }))
        .sort((left, right) => (left.unit.cell.x + left.unit.cell.y) - (right.unit.cell.x + right.unit.cell.y));
      for (const { unit, index } of units) {
        const foot = projectPoint(unit.cell.x, unit.cell.y, unit.elevation);
        context!.save();
        context!.beginPath();
        context!.ellipse(foot.x, foot.y, 25, 12, 0, 0, Math.PI * 2);
        context!.strokeStyle = unit.side === 'ally' ? '#78bfff' : '#ff7777';
        context!.lineWidth = 3;
        context!.stroke();
        if (index === selectedUnitIndex) {
          context!.beginPath();
          context!.ellipse(foot.x, foot.y, 31, 16, 0, 0, Math.PI * 2);
          context!.strokeStyle = '#ffd166';
          context!.lineWidth = 4;
          context!.stroke();
        } else if (index === hoverUnitIndex) {
          context!.beginPath();
          context!.ellipse(foot.x, foot.y, 29, 15, 0, 0, Math.PI * 2);
          context!.strokeStyle = 'rgba(255,255,255,0.65)';
          context!.lineWidth = 2;
          context!.stroke();
        }
        context!.restore();
        const actor = actorById.get(unit.actorId);
        if (actor) drawSprite(actor.sheet, foot, frame + index);
        else {
          context!.fillStyle = '#ffe2a0';
          context!.font = '18px monospace';
          context!.textAlign = 'center';
          context!.fillText(unit.id, foot.x, foot.y - 20);
        }
        if (index === selectedUnitIndex) {
          context!.font = 'bold 18px ui-monospace, monospace';
          context!.textAlign = 'center';
          context!.textBaseline = 'middle';
          context!.lineWidth = 5;
          context!.strokeStyle = '#000';
          context!.strokeText(unit.id, foot.x, foot.y - 66);
          context!.fillStyle = '#ffd166';
          context!.fillText(unit.id, foot.x, foot.y - 66);
        }
      }
    }
  }

  function animate(): void {
    renderCanvas();
    requestAnimationFrame(animate);
  }

  // ---------------------------------------------------------------------------
  // Coordinate picking and pointer editing
  // ---------------------------------------------------------------------------
  function canvasPoint(event: PointerEvent | MouseEvent): Point {
    const bounds = canvas.getBoundingClientRect();
    const view = viewState(bounds.width, bounds.height);
    return {
      x: (event.clientX - bounds.left - view.offX) / view.fitCss,
      y: (event.clientY - bounds.top - view.offY) / view.fitCss,
    };
  }

  function pointInCell(point: Point, x: number, y: number, elevation: number): boolean {
    const im = currentImageMap();
    const scale = canvasScale();
    const halfW = im.diamond.width / 2 * scale;
    const halfH = im.diamond.height / 2 * scale;
    const center = projectPoint(x, y, elevation);
    return Math.abs(point.x - center.x) / halfW + Math.abs(point.y - center.y) / halfH <= 1;
  }

  function cellAt(point: Point): CellHit | null {
    const cells: CellHit[] = [];
    for (let y = 0; y < draft.height; y++) {
      for (let x = 0; x < draft.width; x++) {
        const tile = draft.tileAt(x, y);
        if (!tile) continue;
        cells.push({ x, y, tile, open: isOpenPanel(tile), panel: isPanelTile(tile) });
      }
    }
    const byDepth = (left: CellHit, right: CellHit): number => {
      const depth = (right.x + right.y) - (left.x + left.y);
      if (depth !== 0) return depth;
      const elevation = right.tile.elevation - left.tile.elevation;
      if (elevation !== 0) return elevation;
      return right.y - left.y;
    };
    const openCells = cells.filter((cell) => cell.open).sort(byDepth);
    for (const cell of openCells) {
      if (pointInCell(point, cell.x, cell.y, cell.tile.elevation)) return cell;
    }
    const emptyCells = cells.filter((cell) => !cell.open).sort(byDepth);
    for (const cell of emptyCells) {
      if (pointInCell(point, cell.x, cell.y, cell.tile.elevation)) return cell;
    }
    return null;
  }

  function unitAt(point: Point): number | null {
    const choice = currentEncounterChoice();
    if (!choice) return null;
    let best: { index: number; distance: number } | null = null;
    for (const [index, unit] of choice.encounter.combatants.entries()) {
      const foot = projectPoint(unit.cell.x, unit.cell.y, unit.elevation);
      const actor = actorById.get(unit.actorId);
      const sprite = actor ? resolveSprite(actor.sheet) : null;
      let left = foot.x - 42;
      let right = foot.x + 42;
      let top = foot.y - 85;
      let bottom = foot.y + 22;
      if (sprite) {
        const map = sprite.map;
        left = foot.x - map.anchorPixels.x * HERO_SHEET_SCALE;
        top = foot.y - map.anchorPixels.y * HERO_SHEET_SCALE;
        right = left + map.frameWidth * HERO_SHEET_SCALE;
        bottom = top + map.frameHeight * HERO_SHEET_SCALE;
      }
      if (point.x < left - 6 || point.x > right + 6 || point.y < top - 6 || point.y > bottom + 6) continue;
      const distance = (point.x - foot.x) ** 2 + (point.y - (foot.y - 35)) ** 2;
      if (!best || distance < best.distance) best = { index, distance };
    }
    return best?.index ?? null;
  }

  function currentElevationInput(): number {
    const value = Number(elevationInput.value.trim());
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  function unitInsideOwnDiamond(point: Point, index: number): boolean {
    const choice = currentEncounterChoice();
    const unit = choice?.encounter.combatants[index];
    if (!unit) return false;
    return pointInCell(point, unit.cell.x, unit.cell.y, unit.elevation);
  }

  function updateHoverFromPoint(point: Point): void {
    hoverCell = cellAt(point);
    const unit = mode.kind === 'select' && !unitDrag ? unitAt(point) : null;
    hoverUnitIndex = unit !== null && !hoverCell?.open && !unitInsideOwnDiamond(point, unit) ? unit : null;
    updateStatus();
  }

  function statusMessage(message: string): void {
    statusText = message;
    updateStatus();
  }

  function moveSelectedCells(dx: number, dy: number, anchor: CellPosition): void {
    const cells = [...selectedCells.values()];
    const snap = snapshot();
    const error = draft.shiftPanels(cells, dx, dy);
    if (error) {
      statusMessage(error);
      return;
    }
    pushUndo(snap);
    selectedCells = new Map(cells.map((cell) => {
      const x = cell.x + dx;
      const y = cell.y + dy;
      return [cellKey(x, y), { x, y }];
    }));
    mode = { kind: 'select' };
    statusMessage(`Moved ${cells.length} panel(s) from anchor (${anchor.x},${anchor.y}) by (${dx},${dy})`);
    refresh();
  }

  function handlePanelClick(cell: CellHit, event: PointerEvent): void {
    if (event.shiftKey) {
      const key = cellKey(cell.x, cell.y);
      if (selectedCells.has(key)) selectedCells.delete(key);
      else selectedCells.set(key, { x: cell.x, y: cell.y });
    } else {
      selectedCells.clear();
      selectedCells.set(cellKey(cell.x, cell.y), { x: cell.x, y: cell.y });
    }
    statusMessage(`Selected panel (${cell.x},${cell.y}) z${cell.tile.elevation} ${cell.tile.material}${cell.tile.blocked ? ' (blocked)' : ''}`);
    refresh();
  }

  function latticeCellAt(point: Point, elevation: number): CellPosition {
    const im = currentImageMap();
    const scale = canvasScale();
    const refX = point.x / scale;
    const refY = point.y / scale;
    const halfW = im.diamond.width / 2;
    const halfH = im.diamond.height / 2;
    const u = (refX - im.origin.x) / halfW;
    const v = (refY - im.origin.y + elevation * (im.heightStep ?? 0)) / halfH;
    return { x: Math.round((u + v) / 2), y: Math.round((v - u) / 2) };
  }

  function handleAddPanelClick(cell: CellHit): void {
    if (cell.panel) {
      statusMessage(`Cell (${cell.x},${cell.y}) already has a panel`);
      return;
    }
    const elevation = currentElevationInput();
    const material = materialSelect.value;
    const target = cell;
    const snap = snapshot();
    const result = draft.addPanelExpanding(target.x, target.y, material, elevation);
    if (typeof result === 'string') {
      statusMessage(result);
      return;
    }
    pushUndo(snap);
    if (result.dx !== 0 || result.dy !== 0) {
      for (const file of encounterFiles) {
        for (const encounter of file.working) {
          if (encounter.mapId !== mapSource.id) continue;
          for (const combatant of encounter.combatants) {
            combatant.cell.x += result.dx;
            combatant.cell.y += result.dy;
          }
        }
      }
      selectedCells.clear();
      selectedUnitIndex = null;
      hoverCell = null;
      hoverUnitIndex = null;
    }
    const label = result.dx !== 0 || result.dy !== 0
      ? ` · grid expanded to ${draft.width}×${draft.height}` : '';
    statusMessage(`Added ${material} panel at (${target.x + result.dx},${target.y + result.dy}) z${elevation}${label}`);
    refresh();
  }

  function addPanelOutsideBoard(point: Point): void {
    const elevation = currentElevationInput();
    const material = materialSelect.value;
    const target = latticeCellAt(point, elevation);
    if (target.x >= 0 && target.y >= 0 && target.x < draft.width && target.y < draft.height) {
      handleAddPanelClick({ x: target.x, y: target.y, tile: draft.tileAt(target.x, target.y)!, open: false, panel: false });
      return;
    }
    const snap = snapshot();
    const result = draft.addPanelExpanding(target.x, target.y, material, elevation);
    if (typeof result === 'string') {
      statusMessage(result);
      return;
    }
    pushUndo(snap);
    for (const file of encounterFiles) {
      for (const encounter of file.working) {
        if (encounter.mapId !== mapSource.id) continue;
        for (const combatant of encounter.combatants) {
          combatant.cell.x += result.dx;
          combatant.cell.y += result.dy;
        }
      }
    }
    selectedCells.clear();
    selectedUnitIndex = null;
    hoverCell = null;
    hoverUnitIndex = null;
    statusMessage(`Added ${material} panel at (${target.x + result.dx},${target.y + result.dy}) z${elevation} · grid expanded to ${draft.width}×${draft.height}`);
    refresh();
  }

  function handleMovePanelsClick(cell: CellHit, anchor: CellPosition): void {
    moveSelectedCells(cell.x - anchor.x, cell.y - anchor.y, anchor);
  }

  function freeCellForUnit(cell: CellHit): string | null {
    const choice = currentEncounterChoice();
    if (!choice) return 'No encounter selected';
    if (!cell.open) return `Cell (${cell.x},${cell.y}) is not an open panel`;
    if (choice.encounter.combatants.some((unit) => unit.cell.x === cell.x && unit.cell.y === cell.y)) {
      return `Cell (${cell.x},${cell.y}) is already occupied`;
    }
    return null;
  }

  function handleAddUnitClick(cell: CellHit, actorId: string, side: 'ally' | 'enemy'): void {
    const choice = currentEncounterChoice();
    if (!choice) return;
    const error = freeCellForUnit(cell);
    if (error) {
      statusMessage(error);
      return;
    }
    if (freePosition(choice.encounter, side) === null) {
      statusMessage(`No free ${side} position (maximum four per side)`);
      return;
    }
    const snap = snapshot();
    const result = addCombatant(choice.encounter, actorId, side, { x: cell.x, y: cell.y }, cell.tile.elevation);
    if (!result.ok) {
      statusMessage(result.error);
      return;
    }
    pushUndo(snap);
    selectedUnitIndex = result.index;
    mode = { kind: 'select' };
    statusMessage(`Added ${actorId} as ${side} at (${cell.x},${cell.y}) z${cell.tile.elevation}`);
    refresh();
  }

  function handleMoveUnitClick(cell: CellHit, index: number): void {
    const choice = currentEncounterChoice();
    if (!choice) return;
    const error = freeCellForUnit(cell);
    if (error) {
      statusMessage(error);
      return;
    }
    const unit = choice.encounter.combatants[index];
    if (!unit) return;
    const snap = snapshot();
    moveCombatant(choice.encounter, index, { x: cell.x, y: cell.y }, cell.tile.elevation);
    pushUndo(snap);
    selectedUnitIndex = index;
    mode = { kind: 'select' };
    statusMessage(`Moved ${unit.id} to (${cell.x},${cell.y}) z${cell.tile.elevation}`);
    refresh();
  }

  function removeSelectedPanels(): void {
    if (selectedCells.size === 0) return;
    const snap = snapshot();
    const cells = [...selectedCells.values()];
    draft.removePanels(cells);
    pushUndo(snap);
    selectedCells.clear();
    statusMessage(`Removed ${cells.length} panel(s)`);
    refresh();
  }

  function applyElevation(): void {
    if (selectedCells.size === 0) return;
    const value = Number(elevationInput.value.trim());
    if (!Number.isSafeInteger(value) || value < 0) {
      statusMessage('Elevation must be a non-negative integer');
      return;
    }
    const cells = [...selectedCells.values()];
    const snap = snapshot();
    const error = draft.setElevation(cells, value);
    if (error) {
      statusMessage(error);
      return;
    }
    pushUndo(snap);
    syncAllEncounters(cells, value);
    statusMessage(`Set elevation ${value} on ${cells.length} panel(s)`);
    refresh();
  }

  function applyWalkable(): void {
    if (selectedCells.size === 0) return;
    const walkable = walkableInput.checked;
    const cells = [...selectedCells.values()];
    const snap = snapshot();
    draft.setWalkable(cells, walkable);
    pushUndo(snap);
    statusMessage(`Set ${cells.length} panel(s) as ${walkable ? 'walkable' : 'blocked'}`);
    refresh();
  }

  function fillAllPanelsZero(): void {
    const material = materialSelect.value || defaultMaterial();
    const snap = snapshot();
    const error = draft.fillAllPanels(material);
    if (error) {
      statusMessage(error);
      return;
    }
    pushUndo(snap);
    const all: CellPosition[] = [];
    for (let y = 0; y < draft.height; y++) for (let x = 0; x < draft.width; x++) all.push({ x, y });
    syncAllEncounters(all, 0);
    selectedCells.clear();
    selectedUnitIndex = null;
    hoverCell = null;
    hoverUnitIndex = null;
    statusMessage(`Filled whole grid with ${material} panels at z0`);
    refresh();
  }

  function fillImagePanelsZero(): void {
    const material = materialSelect.value || defaultMaterial();
    const snap = snapshot();
    const result = draft.fillImagePanels(material);
    if (typeof result === 'string') {
      statusMessage(result);
      return;
    }
    pushUndo(snap);
    for (const file of encounterFiles) {
      for (const encounter of file.working) {
        if (encounter.mapId !== mapSource.id) continue;
        for (const combatant of encounter.combatants) {
          combatant.cell.x += result.dx;
          combatant.cell.y += result.dy;
          combatant.elevation = 0;
        }
      }
    }
    selectedCells.clear();
    selectedUnitIndex = null;
    hoverCell = null;
    hoverUnitIndex = null;
    statusMessage(`Filled whole image with ${material} panels at z0`);
    refresh();
  }

  function applyGridOrigin(): void {
    const x = Number(gridXInput.value.trim());
    const y = Number(gridYInput.value.trim());
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      statusMessage('Grid origin X and Y must be finite numbers');
      return;
    }
    const snap = snapshot();
    const error = draft.setImageOrigin(x, y);
    if (error) {
      statusMessage(error);
      return;
    }
    pushUndo(snap);
    hoverCell = null;
    hoverUnitIndex = null;
    statusMessage(`Set whole grid origin to (${x}, ${y})`);
    refresh();
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 1 || (mode.kind === 'pan' && event.button === 0)) {
      event.preventDefault();
      panDrag = {
        startX: event.clientX,
        startY: event.clientY,
        startPanX: viewPanX,
        startPanY: viewPanY,
        pointerId: event.pointerId,
      };
      canvas.setPointerCapture?.(event.pointerId);
      canvasWrap.classList.add('panning');
      return;
    }
    if (event.button !== 0) return;
    const point = canvasPoint(event);
    const cell = cellAt(point);
    if (mode.kind === 'move-grid') {
      event.preventDefault();
      gridDrag = {
        start: point,
        initialX: draft.imageMap.origin.x,
        initialY: draft.imageMap.origin.y,
        snapshot: snapshot(),
        pointerId: event.pointerId,
        moved: false,
      };
      hoverCell = null;
      hoverUnitIndex = null;
      canvas.setPointerCapture?.(event.pointerId);
      updateStatus();
      return;
    }
    if (mode.kind === 'add-panel') {
      event.preventDefault();
      if (cell) handleAddPanelClick(cell);
      else addPanelOutsideBoard(point);
      return;
    }
    if (mode.kind === 'move-panels') {
      event.preventDefault();
      if (cell) handleMovePanelsClick(cell, mode.anchor);
      return;
    }
    if (mode.kind === 'add-unit') {
      event.preventDefault();
      if (cell) handleAddUnitClick(cell, mode.actorId, mode.side);
      return;
    }
    if (mode.kind === 'move-unit') {
      event.preventDefault();
      if (cell) handleMoveUnitClick(cell, mode.index);
      return;
    }
    const hoveredUnit = unitAt(point);
    if (hoveredUnit !== null && !cell?.open && !unitInsideOwnDiamond(point, hoveredUnit)) {
      event.preventDefault();
      selectedUnitIndex = hoveredUnit;
      unitDrag = {
        index: hoveredUnit, start: point, last: point, moved: false,
        pointerId: event.pointerId,
      };
      canvas.setPointerCapture?.(event.pointerId);
      refresh();
      return;
    }
    if (cell?.panel) {
      event.preventDefault();
      handlePanelClick(cell, event);
      return;
    }
    event.preventDefault();
    const additive = event.shiftKey;
    if (!additive) selectedCells.clear();
    marquee = { start: point, current: point, additive };
    canvas.setPointerCapture?.(event.pointerId);
    refresh();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (panDrag) {
      viewPanX = panDrag.startPanX + (event.clientX - panDrag.startX);
      viewPanY = panDrag.startPanY + (event.clientY - panDrag.startY);
      clampPan();
      applyZoom();
      return;
    }
    const point = canvasPoint(event);
    if (gridDrag) {
      const dx = Math.round(point.x - gridDrag.start.x);
      const dy = Math.round(point.y - gridDrag.start.y);
      if (dx !== 0 || dy !== 0) gridDrag.moved = true;
      draft.setImageOrigin(gridDrag.initialX + dx / 8, gridDrag.initialY + dy / 8);
      hoverCell = null;
      hoverUnitIndex = null;
      updateStatus();
      return;
    }
    if (unitDrag) {
      unitDrag.last = point;
      if (Math.hypot(point.x - unitDrag.start.x, point.y - unitDrag.start.y) >= 6) unitDrag.moved = true;
      hoverCell = cellAt(point);
      hoverUnitIndex = null;
      updateStatus();
      return;
    }
    if (marquee) {
      marquee.current = point;
      return;
    }
    updateHoverFromPoint(point);
  });

  const finishPointer = (event: PointerEvent): void => {
    if (panDrag) {
      const drag = panDrag;
      panDrag = null;
      if (canvas.hasPointerCapture?.(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId);
      canvasWrap.classList.remove('panning');
      applyZoom();
      return;
    }
    const point = canvasPoint(event);
    if (gridDrag) {
      const drag = gridDrag;
      gridDrag = null;
      if (canvas.hasPointerCapture?.(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId);
      if (drag.moved) {
        pushUndo(drag.snapshot);
        statusMessage(`Moved all panels for grid origin (${draft.imageMap.origin.x}, ${draft.imageMap.origin.y})`);
      }
      refresh();
      return;
    }
    if (unitDrag) {
      const drag = unitDrag;
      unitDrag = null;
      if (canvas.hasPointerCapture?.(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId);
      if (drag.moved) {
        const cell = cellAt(point);
        if (cell) handleMoveUnitClick(cell, drag.index);
      }
      refresh();
      return;
    }
    if (marquee) {
      const current = marquee;
      marquee = null;
      const moved = Math.hypot(current.current.x - current.start.x, current.current.y - current.start.y) >= 5;
      if (moved) {
        const left = Math.min(current.start.x, current.current.x);
        const right = Math.max(current.start.x, current.current.x);
        const top = Math.min(current.start.y, current.current.y);
        const bottom = Math.max(current.start.y, current.current.y);
        for (let y = 0; y < draft.height; y++) {
          for (let x = 0; x < draft.width; x++) {
            const tile = draft.tileAt(x, y);
            if (!tile || !isPanelTile(tile)) continue;
            const center = projectPoint(x, y, tile.elevation);
            if (center.x < left || center.x > right || center.y < top || center.y > bottom) continue;
            selectedCells.set(cellKey(x, y), { x, y });
          }
        }
        statusMessage(`Selected ${selectedCells.size} panel(s)`);
      }
      refresh();
    }
  };
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('pointerleave', () => {
    if (!unitDrag && !marquee && !panDrag) {
      hoverCell = null;
      hoverUnitIndex = null;
      updateStatus();
    }
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 1 || (mode.kind === 'pan' && event.button === 0)) event.preventDefault();
  });
  canvas.addEventListener('auxclick', (event) => {
    if (event.button === 1) event.preventDefault();
  });
  canvasWrap.addEventListener('wheel', (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
    setViewZoom(viewZoom * factor, { clientX: event.clientX, clientY: event.clientY });
  }, { passive: false });

  zoomInButton.addEventListener('click', () => {
    const rect = canvasWrap.getBoundingClientRect();
    setViewZoom(viewZoom * 1.25, { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
  });
  zoomOutButton.addEventListener('click', () => {
    const rect = canvasWrap.getBoundingClientRect();
    setViewZoom(viewZoom / 1.25, { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
  });
  zoomFitButton.addEventListener('click', fitView);

  // ---------------------------------------------------------------------------
  // DOM controls and status
  // ---------------------------------------------------------------------------
  function updateStatus(): void {
    const pieces: string[] = [];
    if (mode.kind === 'pan') {
      pieces.push('Pan: drag anywhere on the map to move the view. Middle-drag also pans in any mode. Ctrl+wheel zooms. Esc cancels.');
    } else if (mode.kind === 'move-grid') {
      const offset = gridDrag
        ? ` · offset ${Math.round((draft.imageMap.origin.x - gridDrag.initialX) * 8)}px, ${Math.round((draft.imageMap.origin.y - gridDrag.initialY) * 8)}px`
        : '';
      pieces.push(`Move all panels: drag anywhere on the map to shift the whole panel grid and every character by whole pixels${offset}. Esc cancels.`);
    } else if (mode.kind === 'add-panel') {
      pieces.push(`Add panel: click an empty cell (material ${materialSelect.value}, elevation ${currentElevationInput()}). Esc cancels.`);
    } else if (mode.kind === 'move-panels') {
      pieces.push(`Move ${selectedCells.size} panel(s): click destination for anchor (${mode.anchor.x},${mode.anchor.y}). Esc cancels.`);
    } else if (mode.kind === 'add-unit') {
      const actor = actorById.get(mode.actorId);
      pieces.push(`Place ${actor?.name ?? mode.actorId} (${mode.side}) on an open free panel. Esc cancels.`);
    } else if (mode.kind === 'move-unit') {
      const choice = currentEncounterChoice();
      const unit = choice?.encounter.combatants[mode.index];
      pieces.push(`Move ${unit?.id ?? 'unit'} to an open free panel. Esc cancels.`);
    }
    if (hoverCell) {
      const suffix = hoverCell.open
        ? `panel z${hoverCell.tile.elevation} ${hoverCell.tile.material}`
        : hoverCell.panel ? `blocked panel z${hoverCell.tile.elevation} ${hoverCell.tile.material}` : 'empty cell';
      pieces.push(`Hover (${hoverCell.x},${hoverCell.y}) — ${suffix}`);
    }
    if (selectedCells.size > 0) pieces.push(`Selected ${selectedCells.size} panel(s)`);
    if (statusText) pieces.push(statusText);
    if (pieces.length === 0) pieces.push('Click a panel to select it; Shift+click or drag on an empty area to select several. Save writes the JSON files under data/.');
    status.textContent = pieces.join(' · ');
  }

  function setMode(next: EditorMode): void {
    mode = next;
    refresh();
  }

  selectModeButton.addEventListener('click', () => setMode({ kind: 'select' }));
  panModeButton.addEventListener('click', () => setMode({ kind: 'pan' }));
  addPanelButton.addEventListener('click', () => setMode({ kind: 'add-panel' }));
  movePanelsButton.addEventListener('click', () => {
    if (selectedCells.size === 0) {
      statusMessage('Select at least one panel to move');
      return;
    }
    const anchor = selectedCells.values().next().value as CellPosition | undefined;
    if (anchor) setMode({ kind: 'move-panels', anchor });
  });
  moveGridButton.addEventListener('click', () => setMode({ kind: 'move-grid' }));
  applyGridButton.addEventListener('click', applyGridOrigin);
  for (const input of [gridXInput, gridYInput]) {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyGridOrigin();
      }
    });
  }
  clearSelectionButton.addEventListener('click', () => {
    selectedCells.clear();
    statusMessage('Selection cleared');
    refresh();
  });
  applyElevationButton.addEventListener('click', applyElevation);
  applyWalkableButton.addEventListener('click', applyWalkable);
  fillAllButton.addEventListener('click', fillAllPanelsZero);
  fillImageButton.addEventListener('click', fillImagePanelsZero);
  elevationInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (mode.kind === 'add-panel') return;
      applyElevation();
    }
  });
  removePanelsButton.addEventListener('click', removeSelectedPanels);
  materialSelect.addEventListener('change', () => updateStatus());
  elevationInput.addEventListener('input', () => {
    if (mode.kind === 'add-panel') updateStatus();
  });
  actorSelect.addEventListener('change', () => {
    const actor = actorById.get(actorSelect.value);
    if (actor) sideSelect.value = actor.kind === 'hero' ? 'ally' : 'enemy';
  });
  addUnitButton.addEventListener('click', () => {
    const choice = currentEncounterChoice();
    if (!choice) {
      statusMessage('No encounter selected');
      return;
    }
    const actorId = actorSelect.value;
    const side = sideSelect.value === 'ally' ? 'ally' : 'enemy';
    if (!actorId || !actorById.has(actorId)) {
      statusMessage('Choose an actor first');
      return;
    }
    setMode({ kind: 'add-unit', actorId, side });
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (panDrag) {
        panDrag = null;
        canvasWrap.classList.remove('panning');
      }
      if (gridDrag) {
        draft.setImageOrigin(gridDrag.initialX, gridDrag.initialY);
        gridDrag = null;
      }
      unitDrag = null;
      marquee = null;
      if (mode.kind !== 'select') setMode({ kind: 'select' });
      else refresh();
    }
  });

  worldSelect.addEventListener('change', () => {
    if (isDirty() && !window.confirm('Discard unsaved map and encounter edits?')) {
      worldSelect.value = mapSource.id;
      return;
    }
    loadMap(worldSelect.value, selectedEncounterId);
  });
  encounterSelect.addEventListener('change', () => {
    selectedEncounterId = encounterSelect.value || null;
    selectedUnitIndex = null;
    mode = { kind: 'select' };
    refresh();
    updateUrl();
  });
  showPanelsToggle.addEventListener('change', () => {
    showPanels = showPanelsToggle.checked;
    updateUrl();
    renderCanvas();
  });
  showHeightsToggle.addEventListener('change', () => {
    showHeights = showHeightsToggle.checked;
    updateUrl();
  });

  async function save(): Promise<void> {
    const errors = validationErrors();
    if (errors.length > 0) {
      statusMessage('Cannot save until validation errors are fixed');
      refresh();
      return;
    }
    const files: { path: string; data: unknown }[] = [];
    if (mapIsDirty()) files.push({ path: mapSource.path, data: draft.serialize() });
    for (const file of dirtyEncounterFiles()) files.push({ path: file.path, data: file.working });
    if (files.length === 0) {
      statusMessage('Nothing to save');
      return;
    }
    saveButton.disabled = true;
    const pendingPaths = files.map((file) => file.path).join(', ');
    sessionStorage.setItem('dev-map-editor-saving', pendingPaths);
    statusMessage('Saving…');
    try {
      const response = await fetch('/__dev/map-editor/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ files }),
      });
      const body = await response.json() as { ok?: boolean; saved?: string[]; error?: string };
      if (!response.ok || !body.ok) {
        sessionStorage.removeItem('dev-map-editor-saving');
        statusMessage(`Save failed: ${body.error ?? `HTTP ${response.status}`}`);
        saveButton.disabled = false;
        return;
      }
      sessionStorage.setItem('dev-map-editor-flash', `Saved ${(body.saved ?? []).join(', ')}`);
      sessionStorage.removeItem('dev-map-editor-saving');
      window.location.reload();
    } catch (error) {
      if (document.visibilityState !== 'hidden') {
        sessionStorage.removeItem('dev-map-editor-saving');
        statusMessage(`Save failed: ${error instanceof Error ? error.message : String(error)}`);
        saveButton.disabled = false;
      }
    }
  }
  saveButton.addEventListener('click', () => { void save(); });
  discardButton.addEventListener('click', () => {
    if (!isDirty()) return;
    for (const file of encounterFiles) file.working = cloneJson(file.original);
    draft = new MapDraft(cloneJson(mapSource.raw));
    selectedCells.clear();
    selectedUnitIndex = null;
    mode = { kind: 'select' };
    undoStack = [];
    statusMessage('Discarded unsaved changes');
    refresh();
  });
  undoButton.addEventListener('click', () => {
    const snap = undoStack.pop();
    if (!snap) return;
    restoreSnapshot(snap);
    statusMessage('Undid last change');
  });

  function refresh(): void {
    const errors = validationErrors();
    const dirtyFiles = dirtyEncounterFiles();
    const mapDirty = mapIsDirty();
    worldSelect.value = mapSource.id;
    encounterSelect.value = selectedEncounterId ?? '';
    openWorld.href = `/dev/maps.html?world=${encodeURIComponent(mapSource.id)}${selectedEncounterId ? `&encounter=${encodeURIComponent(selectedEncounterId)}` : ''}`;
    showPanelsToggle.checked = showPanels;
    showHeightsToggle.checked = showHeights;
    dirtyLabel.textContent = isDirty()
      ? `Unsaved: ${[mapDirty ? mapSource.path : null, ...dirtyFiles.map((file) => file.path)].filter(Boolean).join(', ')}`
      : 'No unsaved changes';
    saveButton.disabled = !isDirty() || errors.length > 0;
    discardButton.disabled = !isDirty();
    undoButton.disabled = undoStack.length === 0;
    selectModeButton.classList.toggle('active', mode.kind === 'select');
    selectModeButton.setAttribute('aria-pressed', String(mode.kind === 'select'));
    panModeButton.classList.toggle('active', mode.kind === 'pan');
    panModeButton.setAttribute('aria-pressed', String(mode.kind === 'pan'));
    canvasWrap.classList.toggle('pan-mode', mode.kind === 'pan');
    addPanelButton.classList.toggle('active', mode.kind === 'add-panel');
    addPanelButton.setAttribute('aria-pressed', String(mode.kind === 'add-panel'));
    movePanelsButton.classList.toggle('active', mode.kind === 'move-panels');
    movePanelsButton.setAttribute('aria-pressed', String(mode.kind === 'move-panels'));
    movePanelsButton.disabled = selectedCells.size === 0;
    moveGridButton.classList.toggle('active', mode.kind === 'move-grid');
    moveGridButton.setAttribute('aria-pressed', String(mode.kind === 'move-grid'));
    if (document.activeElement !== gridXInput) gridXInput.value = String(draft.imageMap.origin.x);
    if (document.activeElement !== gridYInput) gridYInput.value = String(draft.imageMap.origin.y);
    selectionText.textContent = selectedCells.size === 0
      ? 'No panels selected'
      : `Selected ${selectedCells.size} panel(s): ${[...selectedCells.values()].slice(0, 6).map((cell) => `(${cell.x},${cell.y})`).join(' ')}${selectedCells.size > 6 ? '…' : ''}`;
    clearSelectionButton.disabled = selectedCells.size === 0;
    applyElevationButton.disabled = selectedCells.size === 0;
    applyWalkableButton.disabled = selectedCells.size === 0;
    removePanelsButton.disabled = selectedCells.size === 0;
    if (document.activeElement !== elevationInput) {
      if (selectedCells.size > 0) {
        const elevations = new Set<number>();
        for (const cell of selectedCells.values()) {
          const tile = draft.tileAt(cell.x, cell.y);
          if (tile && isOpenPanel(tile)) elevations.add(tile.elevation);
        }
        if (elevations.size === 1) elevationInput.value = String([...elevations][0]);
        else {
          elevationInput.value = '';
          elevationInput.placeholder = 'mixed';
        }
      } else if (elevationInput.value === '') {
        elevationInput.value = '0';
      }
    }

    errorsList.replaceChildren();
    if (errors.length === 0) {
      const item = element('li', 'note', 'No validation errors');
      item.style.color = '#8ee6a8';
      errorsList.append(item);
    } else {
      for (const error of errors) errorsList.append(element('li', undefined, error));
    }

    const choice = currentEncounterChoice();
    unitsNote.hidden = choice !== null;
    unitsList.hidden = choice === null;
    addUnitRow.hidden = choice === null;
    unitHint.hidden = choice === null;
    unitsList.replaceChildren();
    if (choice) {
      if (selectedUnitIndex !== null && selectedUnitIndex >= choice.encounter.combatants.length) selectedUnitIndex = null;
      choice.encounter.combatants.forEach((unit, index) => {
        const item = element('li');
        item.dataset.unitId = unit.id;
        item.dataset.selected = String(index === selectedUnitIndex);
        const meta = element('div', 'unit-meta');
        const actor = actorById.get(unit.actorId);
        meta.append(
          element('strong', undefined, `${unit.id} · ${actor?.name ?? unit.actorId}`),
          element('span', 'note', `${unit.side} · (${unit.cell.x},${unit.cell.y}) · z${unit.elevation}`),
        );
        const actions = element('div', 'editor-inline');
        const moveButton = element('button', undefined, 'Move');
        moveButton.type = 'button';
        moveButton.dataset.action = 'move-unit';
        moveButton.addEventListener('click', () => setMode({ kind: 'move-unit', index }));
        const removeButton = element('button', undefined, 'Delete');
        removeButton.type = 'button';
        removeButton.dataset.action = 'remove-unit';
        removeButton.addEventListener('click', () => {
          const snap = snapshot();
          if (!removeCombatant(choice.encounter, index)) return;
          pushUndo(snap);
          selectedUnitIndex = null;
          mode = { kind: 'select' };
          statusMessage(`Removed ${unit.id}`);
          refresh();
        });
        actions.append(moveButton, removeButton);
        item.append(meta, actions);
        item.addEventListener('click', (event) => {
          if (event.target instanceof HTMLButtonElement) return;
          selectedUnitIndex = index;
          refresh();
        });
        unitsList.append(item);
      });
      addUnitButton.textContent = mode.kind === 'add-unit' ? 'Click a panel…' : 'Add character';
      addUnitButton.classList.toggle('active', mode.kind === 'add-unit');
    } else {
      addUnitButton.textContent = 'Add character';
      addUnitButton.classList.remove('active');
    }
    updateStatus();
  }

  function updateUrl(): void {
    const next = new URLSearchParams(location.search);
    next.set('world', mapSource.id);
    if (selectedEncounterId) next.set('encounter', selectedEncounterId);
    else next.delete('encounter');
    if (!showPanels) next.set('panels', '0'); else next.delete('panels');
    if (showHeights) next.set('heights', '1'); else next.delete('heights');
    history.replaceState(null, '', `${location.pathname}?${next.toString()}`);
  }

  // Boot from URL.
  const params = new URLSearchParams(location.search);
  showPanels = params.get('panels') !== '0';
  showHeights = params.get('heights') === '1';
  showPanelsToggle.checked = showPanels;
  showHeightsToggle.checked = showHeights;
  const savedFlash = sessionStorage.getItem('dev-map-editor-flash')
    ?? (() => {
      const pending = sessionStorage.getItem('dev-map-editor-saving');
      return pending ? `Saved ${pending}` : null;
    })();
  sessionStorage.removeItem('dev-map-editor-saving');
  if (savedFlash) {
    flash.textContent = savedFlash;
    sessionStorage.removeItem('dev-map-editor-flash');
  }
  const initialMap = params.get('world');
  const initialEncounter = params.get('encounter');
  loadMap(initialMap, initialEncounter);
  animate();
}
