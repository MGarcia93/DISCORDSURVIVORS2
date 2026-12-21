import { buildStoryCampaign } from '../../src/story/campaignGraph.js';
import { openCampaignMap } from '../campaign/mapScreen.js';
import { projectCampaignMap } from '../campaign/mapModel.js';
import type { CampaignMapScreen } from '../campaign/mapScreen.js';
import type { MapLevel } from '../campaign/mapNavigation.js';
import type { ActivityMethod, CampaignView, NodeStatus } from '../../src/campaign/campaignState.js';
import type { CampaignDefinition, StageDefinition, StepDefinition } from '../../src/campaign/campaignDefinition.js';
import rawPoints from '../campaign/campaign-map-points.json' with { type: 'json' };

interface Point { readonly x: number; readonly y: number }
interface ViewOverride {
  readonly kind: 'world' | 'chapter' | 'stage';
  readonly mapId: string;
  readonly key: string;
  readonly order: readonly string[];
  readonly points: ReadonlyMap<string, Point>;
}

/**
 * Read-only campaign map preview. Renders the authored definition with a synthetic
 * view so every chapter/stage background and the C3 mission fork can be inspected
 * without playing the campaign or touching saves.
 */
const { definition } = buildStoryCampaign();
const isSentinel = (step: StepDefinition): boolean => step.id.startsWith('story.gap.');

function byId<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element #${id}`);
  return found as T;
}
const chapterSelect = byId<HTMLSelectElement>('preview-chapter');
const stageSelect = byId<HTMLSelectElement>('preview-stage');
const stepSelect = byId<HTMLSelectElement>('preview-step');
const levelSelect = byId<HTMLSelectElement>('preview-level');
const backgroundText = byId<HTMLParagraphElement>('preview-background');
const statusText = byId<HTMLParagraphElement>('preview-status');
const root = byId<HTMLDivElement>('map-root');
const jsonText = byId<HTMLTextAreaElement>('preview-json');
const jsonHint = byId<HTMLParagraphElement>('preview-json-hint');
const copyButton = byId<HTMLButtonElement>('preview-copy');
const downloadButton = byId<HTMLButtonElement>('preview-download');
const resetButton = byId<HTMLButtonElement>('preview-reset');

function chapterOf(id: string) {
  return definition.chapters.find((chapter) => chapter.id === id) ?? definition.chapters[0]!;
}
function stageOf(chapter: CampaignDefinition['chapters'][number], id: string): StageDefinition {
  return chapter.stages.find((stage) => stage.id === id) ?? chapter.stages[0]!;
}
function fillSelect(select: HTMLSelectElement, entries: readonly { value: string; label: string }[]): void {
  select.replaceChildren(...entries.map(({ value, label }) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    return option;
  }));
  select.disabled = entries.length === 0;
}
function syncStageOptions(): void {
  const chapter = chapterOf(chapterSelect.value);
  const previous = stageSelect.value;
  fillSelect(stageSelect, chapter.stages.map((stage, index) => ({
    value: stage.id, label: `${index + 1}. ${stage.title} (${stage.id})`,
  })));
  if (chapter.stages.some((stage) => stage.id === previous)) stageSelect.value = previous;
  syncStepOptions();
}
function syncStepOptions(): void {
  const chapter = chapterOf(chapterSelect.value);
  const stage = stageOf(chapter, stageSelect.value);
  const previous = stepSelect.value;
  const steps = stage.steps.filter((step) => !isSentinel(step));
  fillSelect(stepSelect, steps.map((step, index) => ({
    value: step.id, label: `${index + 1}. ${step.type}`,
  })));
  if (steps.some((step) => step.id === previous)) stepSelect.value = previous;
}

/** Synthetic ready-state view: earlier steps resolved, the selected step offered. */
function previewView(chapterId: string, stageId: string, stepId: string): CampaignView {
  const chapter = chapterOf(chapterId);
  const stage = stageOf(chapter, stageId);
  const steps = stage.steps.filter((step) => !isSentinel(step));
  const index = Math.max(0, steps.findIndex((step) => step.id === stepId));
  const current = steps[index]!;
  const stageIndex = chapter.stages.findIndex((entry) => entry.id === stage.id);
  const nodes: Record<string, NodeStatus> = {};
  for (const entry of definition.chapters) for (const entryStage of entry.stages) {
    for (const step of entryStage.steps) nodes[step.id] = 'pending';
  }
  const resolutions: { readonly stepId: string; readonly method: ActivityMethod }[] = [];
  const resolve = (step: StepDefinition): void => {
    nodes[step.id] = 'resolved';
    resolutions.push({ stepId: step.id,
      method: step.type === 'combat' || step.type === 'boss' ? 'victory' : 'completed' });
  };
  for (const previous of chapter.stages.slice(0, Math.max(0, stageIndex))) {
    for (const step of previous.steps) if (!isSentinel(step)) resolve(step);
  }
  steps.slice(0, index).forEach(resolve);
  nodes[current.id] = 'available';
  return {
    instanceId: 'dev-preview', campaignId: definition.id, contentRevision: definition.contentRevision, revision: 0,
    phase: 'ready', currentStepId: current.id, availableStepId: current.id,
    chapterId: chapter.id, stageId: stage.id, activeActivity: null,
    nodes, resolutions, choices: {}, flags: {}, deaths: [],
    enteredStageIds: [stage.id],
    completedStageIds: chapter.stages.slice(0, Math.max(0, stageIndex)).map((entry) => entry.id),
    pendingDialogue: null,
  };
}

let level: MapLevel = 'stage';
let screen: CampaignMapScreen | null = null;
const overrides = new Map<string, ViewOverride>();
let currentPositions = new Map<string, Point>(); // percentage (0–100) anchors matching mapScreen
let suppressClick = false;
let selectedIds = new Set<string>();

function round(value: number): number { return Math.round(value * 10000) / 10000; }
function viewMeta(): { readonly kind: ViewOverride['kind']; readonly mapId: string; readonly key: string } {
  if (level === 'world') return { kind: 'world', mapId: 'global', key: 'world' };
  if (level === 'overview') return { kind: 'chapter', mapId: chapterSelect.value, key: `chapter:${chapterSelect.value}` };
  return { kind: 'stage', mapId: stageSelect.value, key: `stage:${stageSelect.value}` };
}
function nodeIdOf(item: HTMLElement): string | null {
  const button = item.querySelector<HTMLElement>('button');
  return button?.dataset.nodeId ?? button?.dataset.stageId ?? button?.dataset.chapterId ?? null;
}
function nodeItems(): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('.map-node-item')];
}
function readDomPositions(): { order: string[]; positions: Map<string, Point> } {
  const order: string[] = [];
  const positions = new Map<string, Point>();
  for (const item of nodeItems()) {
    const id = nodeIdOf(item);
    if (!id) continue;
    const x = Number.parseFloat(item.style.left);
    const y = Number.parseFloat(item.style.top);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    order.push(id);
    positions.set(id, { x, y });
  }
  return { order, positions };
}
function pathD(from: Point, to: Point): string {
  const middle = (from.x + to.x) * 5;
  return `M ${from.x * 10} ${from.y * 10} C ${middle} ${from.y * 10}, ${middle} ${to.y * 10}, ${to.x * 10} ${to.y * 10}`;
}
function redrawPaths(): void {
  const container = root.querySelector('.map-paths');
  if (!container) return;
  const paths = [...container.querySelectorAll('path')];
  for (let index = 0; index + 2 < paths.length; index += 3) {
    const detail = paths[index + 2]!;
    const from = detail.dataset.from; const to = detail.dataset.to;
    if (!from || !to) continue;
    const fromPoint = currentPositions.get(from); const toPoint = currentPositions.get(to);
    if (!fromPoint || !toPoint) continue;
    const d = pathD(fromPoint, toPoint);
    for (const path of [paths[index]!, paths[index + 1]!, detail]) path.setAttribute('d', d);
  }
}
function fragmentFor(meta: { kind: ViewOverride['kind']; mapId: string }, override: ViewOverride): string {
  const change = meta.kind === 'stage'
    ? { pointsByCount: { [String(override.order.length)]: override.order.map((id) => {
      const point = override.points.get(id) ?? { x: 0, y: 0 };
      return { x: round(point.x), y: round(point.y) };
    }) } }
    : { nodes: override.order.map((id) => {
      const point = override.points.get(id) ?? { x: 0, y: 0 };
      return { id, x: round(point.x), y: round(point.y) };
    }) };
  return JSON.stringify({ maps: { [meta.mapId]: change } }, null, 2);
}
function renderExport(): void {
  const meta = viewMeta();
  const override = overrides.get(meta.key);
  if (!override) {
    jsonText.value = '';
    jsonHint.textContent = `Arrastrá un panel para ajustar su posición; acá aparece el JSON para maps["${meta.mapId}"].`;
    return;
  }
  jsonHint.textContent = meta.kind === 'stage'
    ? `maps["${meta.mapId}"].pointsByCount["${override.order.length}"] (${override.order.length} steps)`
    : `maps["${meta.mapId}"].nodes`;
  jsonText.value = fragmentFor(meta, override);
}
function applyOverrides(): void {
  const meta = viewMeta();
  const dom = readDomPositions();
  currentPositions = dom.positions;
  const override = overrides.get(meta.key);
  if (override) {
    for (const item of nodeItems()) {
      const id = nodeIdOf(item);
      const point = id === null ? undefined : override.points.get(id);
      if (!point) continue;
      item.style.left = `${point.x * 100}%`;
      item.style.top = `${point.y * 100}%`;
      currentPositions.set(id!, { x: point.x * 100, y: point.y * 100 });
    }
    redrawPaths();
  }
  renderSelection();
  renderExport();
}
function buildFullJson(): unknown {
  const clone = JSON.parse(JSON.stringify(rawPoints)) as { maps: Record<string, Record<string, unknown>> };
  for (const override of overrides.values()) {
    const map = clone.maps[override.mapId];
    if (!map) continue;
    if (override.kind === 'stage') {
      const pointsByCount = (map.pointsByCount ??= {}) as Record<string, unknown>;
      pointsByCount[String(override.order.length)] = override.order.map((id) => {
        const point = override.points.get(id) ?? { x: 0, y: 0 };
        return { x: round(point.x), y: round(point.y) };
      });
    } else {
      map.nodes = override.order.map((id) => {
        const point = override.points.get(id) ?? { x: 0, y: 0 };
        return { id, x: round(point.x), y: round(point.y) };
      });
    }
  }
  return clone;
}

interface DragState {
  readonly item: HTMLElement;
  readonly id: string;
  readonly rect: DOMRect;
  readonly startX: number;
  readonly startY: number;
  readonly shift: boolean;
  moved: boolean;
  origins: Map<string, Point>;
}
let drag: DragState | null = null;
interface MarqueeState {
  readonly chart: HTMLElement;
  readonly rect: DOMRect;
  readonly startX: number;
  readonly startY: number;
  readonly box: HTMLElement;
  readonly additive: boolean;
  moved: boolean;
}
let marquee: MarqueeState | null = null;

function renderSelection(): void {
  for (const item of nodeItems()) {
    const id = nodeIdOf(item);
    const selected = id !== null && selectedIds.has(id);
    item.classList.toggle('is-selected', selected);
    if (selected) item.dataset.selected = 'true';
    else delete item.dataset.selected;
  }
}
function selectionText(): string {
  return selectedIds.size > 0
    ? `${selectedIds.size} panel(es) seleccionados — clic en otro para sumar · arrastrá uno para moverlos juntos`
    : 'Sin selección — clic en los paneles para seleccionar varios · arrastrá en vacío para recuadro';
}

function onPointerMove(event: PointerEvent): void {
  if (!drag) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  if (!drag.moved) {
    drag.moved = true;
    if (!selectedIds.has(drag.id)) {
      if (!drag.shift) selectedIds.clear();
      selectedIds.add(drag.id);
      renderSelection();
    }
    drag.origins = new Map();
    for (const item of nodeItems()) {
      const id = nodeIdOf(item);
      if (id === null || !selectedIds.has(id)) continue;
      const x = Number.parseFloat(item.style.left);
      const y = Number.parseFloat(item.style.top);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      drag.origins.set(id, { x, y });
      item.classList.add('is-dragging');
    }
  }
  event.preventDefault();
  const dxPct = dx / drag.rect.width * 100;
  const dyPct = dy / drag.rect.height * 100;
  for (const [id, origin] of drag.origins) {
    const x = Math.min(98, Math.max(2, origin.x + dxPct));
    const y = Math.min(98, Math.max(2, origin.y + dyPct));
    const item = nodeItems().find((entry) => nodeIdOf(entry) === id);
    if (item) { item.style.left = `${x}%`; item.style.top = `${y}%`; }
    currentPositions.set(id, { x, y });
  }
  redrawPaths();
  statusText.textContent = drag.origins.size > 1
    ? `Moviendo ${drag.origins.size} paneles (${Math.round(dxPct * 10) / 10}, ${Math.round(dyPct * 10) / 10})`
    : `${drag.id} → x: ${round((drag.origins.get(drag.id)?.x ?? 0) / 100 + dxPct / 100)}, y: ${round((drag.origins.get(drag.id)?.y ?? 0) / 100 + dyPct / 100)}`;
}
function onPointerUp(): void {
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);
  if (!drag) return;
  const finished = drag;
  drag = null;
  for (const item of nodeItems()) item.classList.remove('is-dragging');
  if (!finished.moved) {
    const button = finished.item.querySelector<HTMLElement>('button');
    const navigates = button?.dataset.enterable === 'true';
    if (finished.shift || !navigates) {
      if (selectedIds.has(finished.id)) selectedIds.delete(finished.id);
      else selectedIds.add(finished.id);
      renderSelection();
      suppressClick = true;
      statusText.textContent = selectionText();
    }
    return;
  }
  suppressClick = true;
  window.setTimeout(() => { suppressClick = false; }, 0);
  const meta = viewMeta();
  const dom = readDomPositions();
  currentPositions = dom.positions;
  overrides.set(meta.key, { ...meta, order: dom.order,
    points: new Map([...dom.positions].map(([id, point]) => [id, { x: point.x / 100, y: point.y / 100 }])) });
  renderExport();
  statusText.textContent = `${finished.origins.size > 1 ? `${finished.origins.size} paneles movidos` : `${finished.id} movido`} — coordenadas actualizadas abajo`;
}
function onMarqueeMove(event: PointerEvent): void {
  if (!marquee) return;
  const dx = event.clientX - marquee.startX;
  const dy = event.clientY - marquee.startY;
  if (!marquee.moved && Math.hypot(dx, dy) < 4) return;
  marquee.moved = true;
  marquee.box.style.display = 'block';
  marquee.box.style.left = `${Math.min(marquee.startX, event.clientX) - marquee.rect.left}px`;
  marquee.box.style.top = `${Math.min(marquee.startY, event.clientY) - marquee.rect.top}px`;
  marquee.box.style.width = `${Math.abs(dx)}px`;
  marquee.box.style.height = `${Math.abs(dy)}px`;
}
function onMarqueeUp(event: PointerEvent): void {
  window.removeEventListener('pointermove', onMarqueeMove);
  window.removeEventListener('pointerup', onMarqueeUp);
  window.removeEventListener('pointercancel', onMarqueeUp);
  if (!marquee) return;
  const finished = marquee;
  marquee = null;
  finished.box.remove();
  if (!finished.moved) {
    if (!finished.additive && selectedIds.size > 0) {
      selectedIds = new Set();
      renderSelection();
      statusText.textContent = selectionText();
    }
    return;
  }
  suppressClick = true;
  window.setTimeout(() => { suppressClick = false; }, 0);
  const left = Math.min(finished.startX, event.clientX);
  const right = Math.max(finished.startX, event.clientX);
  const top = Math.min(finished.startY, event.clientY);
  const bottom = Math.max(finished.startY, event.clientY);
  if (!finished.additive) selectedIds = new Set();
  for (const item of nodeItems()) {
    const id = nodeIdOf(item);
    if (id === null) continue;
    const x = Number.parseFloat(item.style.left);
    const y = Number.parseFloat(item.style.top);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const anchorX = finished.rect.left + x / 100 * finished.rect.width;
    const anchorY = finished.rect.top + y / 100 * finished.rect.height;
    if (anchorX >= left && anchorX <= right && anchorY >= top && anchorY <= bottom) selectedIds.add(id);
  }
  renderSelection();
  statusText.textContent = selectionText();
}

root.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !(event.target instanceof Element)) return;
  const item = event.target.closest<HTMLElement>('.map-node-item');
  const chart = root.querySelector<HTMLElement>('.map-chart');
  if (!chart || !root.contains(chart)) return;
  if (item && root.contains(item)) {
    const id = nodeIdOf(item);
    if (id === null) return;
    const originX = Number.parseFloat(item.style.left);
    const originY = Number.parseFloat(item.style.top);
    if (!Number.isFinite(originX) || !Number.isFinite(originY)) return;
    drag = { item, id, rect: chart.getBoundingClientRect(), startX: event.clientX, startY: event.clientY,
      shift: event.shiftKey, moved: false, origins: new Map() };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return;
  }
  const rect = chart.getBoundingClientRect();
  const box = document.createElement('div');
  box.className = 'map-marquee';
  box.style.display = 'none';
  chart.append(box);
  marquee = { chart, rect, startX: event.clientX, startY: event.clientY, box,
    additive: event.shiftKey, moved: false };
  window.addEventListener('pointermove', onMarqueeMove);
  window.addEventListener('pointerup', onMarqueeUp);
  window.addEventListener('pointercancel', onMarqueeUp);
});
root.addEventListener('click', (event) => {
  if (!suppressClick) return;
  suppressClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);

copyButton.addEventListener('click', () => {
  const text = jsonText.value;
  if (!text) return;
  if (navigator.clipboard?.writeText) { void navigator.clipboard.writeText(text).then(() => {
    statusText.textContent = 'JSON copiado al portapapeles';
  }).catch(() => { jsonText.select(); statusText.textContent = 'Seleccioná y copiá el texto del cuadro'; }); }
  else { jsonText.select(); statusText.textContent = 'Seleccioná y copiá el texto del cuadro'; }
});
downloadButton.addEventListener('click', () => {
  const blob = new Blob([`${JSON.stringify(buildFullJson(), null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'campaign-map-points.json';
  link.click();
  URL.revokeObjectURL(url);
});
resetButton.addEventListener('click', () => {
  overrides.clear();
  present();
});

function syncUrl(chapterId: string, stageId: string, stepId: string): void {
  const params = new URLSearchParams({ chapter: chapterId, stage: stageId, step: stepId, level });
  history.replaceState(null, '', `${location.pathname}?${params}`);
}

function syncBackground(): void {
  const landscape = root.querySelector<HTMLElement>('.map-landscape');
  backgroundText.textContent = landscape instanceof HTMLImageElement
    ? `Background: ${landscape.dataset.background ?? '?'}.png`
    : 'Background: generic SVG fallback';
}

function present(): void {
  const chapterId = chapterSelect.value;
  const stageId = stageSelect.value;
  const stepId = stepSelect.value;
  selectedIds = new Set();
  screen?.dispose();
  const view = previewView(chapterId, stageId, stepId);
  const mapView = projectCampaignMap(definition, view);
  screen = openCampaignMap(root, {
    initialLevel: level,
    onLevelChange(nextLevel, nextStageId) {
      level = nextLevel;
      levelSelect.value = nextLevel;
      if (nextStageId && nextStageId !== stageSelect.value) {
        stageSelect.value = nextStageId;
        syncStepOptions();
      }
      syncUrl(chapterId, stageSelect.value, stepSelect.value);
      window.setTimeout(() => { selectedIds = new Set(); applyOverrides(); syncBackground(); }, 0);
    },
    onStart(nodeId) {
      statusText.textContent = `Preview only — would start ${nodeId}`;
    },
  });
  screen.present(mapView);
  syncUrl(chapterId, stageId, stepId);
  syncBackground();
  applyOverrides();
  statusText.textContent = `Previewing ${chapterId} · ${stageId} · ${stepId} — clic para seleccionar paneles · arrastrá uno seleccionado para moverlos · Shift+clic o recuadro para varios`;
}

const initial = new URLSearchParams(location.search);
fillSelect(chapterSelect, definition.chapters.map((chapter, index) => ({
  value: chapter.id, label: `${index + 1}. ${chapter.title} (${chapter.id})`,
})));
const requestedChapter = initial.get('chapter');
chapterSelect.value = definition.chapters.some((chapter) => chapter.id === requestedChapter)
  ? requestedChapter! : 'c3';
syncStageOptions();
const requestedStage = initial.get('stage');
if (chapterOf(chapterSelect.value).stages.some((stage) => stage.id === requestedStage)) {
  stageSelect.value = requestedStage!;
  syncStepOptions();
}
// Default view: the C3 Stage 2 fork with its authored stage-route background.
if (requestedChapter === null && requestedStage === null) {
  stageSelect.value = 'c3.s2';
  syncStepOptions();
  stepSelect.value = 'c3.s2.step7';
}
const requestedStep = initial.get('step');
if (requestedStep && [...stepSelect.options].some((option) => option.value === requestedStep)) {
  stepSelect.value = requestedStep;
}
const requestedLevel = initial.get('level');
level = requestedLevel === 'overview' || requestedLevel === 'world' ? requestedLevel : 'stage';
levelSelect.value = level;

chapterSelect.addEventListener('change', () => {
  syncStageOptions();
  present();
});
stageSelect.addEventListener('change', () => {
  syncStepOptions();
  present();
});
stepSelect.addEventListener('change', present);
levelSelect.addEventListener('change', () => {
  level = levelSelect.value === 'overview' || levelSelect.value === 'world' ? levelSelect.value : 'stage';
  present();
});
window.addEventListener('pagehide', () => screen?.dispose(), { once: true });

present();
