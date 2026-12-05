import { METHOD_LABELS } from './mapModel.js';
import type { CampaignMapView, MapConnection, MapGraphNode, MapNode, MapStage } from './mapModel.js';
import { nodeIcon } from './mapIcons.js';
import { currentStageId, projectStageOverview, projectStageRoute } from './mapNavigation.js';
import type { MapLevel, StageLandmark } from './mapNavigation.js';
import { mapLandscape } from './mapLandscape.js';

/**
 * Functional campaign node map. It renders the campaign owner's read model and
 * requests `activity.start` only for the node the owner already marked available.
 * It never computes eligibility, completion or routing, and owns no progress.
 */
export interface CampaignMapOptions {
  readonly onStart: (nodeId: string) => void;
  /** Opens the party manager over the map; the screen itself never changes progress. */
  readonly onParty?: () => void;
  readonly initialLevel?: MapLevel;
  readonly onLevelChange?: (level: MapLevel, stageId: string | null) => void;
}

export interface CampaignMapScreen {
  readonly present: (map: CampaignMapView) => void;
  readonly dispose: () => void;
}

const STAGE_STATE_LABELS: Readonly<Record<MapStage['state'], string>> = {
  cleared: 'Cleared', current: 'Current', bypassed: 'Bypassed', upcoming: 'Upcoming',
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function countText(map: CampaignMapView): string {
  const parts = [`${map.counts.resolved} resolved`];
  if (map.counts.available) parts.push(`${map.counts.available} available`);
  if (map.counts.active) parts.push(`${map.counts.active} active`);
  if (map.counts.skipped) parts.push(`${map.counts.skipped} skipped`);
  if (map.counts.failed) parts.push(`${map.counts.failed} failed`);
  if (map.counts.pending) parts.push(`${map.counts.pending} pending`);
  return parts.join(' · ');
}

/** Longest-path columns move left to right; lanes preserve authored forks/rejoins. */
function chartLayout(nodes: readonly { readonly id: string }[], edges: readonly MapConnection[]) {
  const incoming = new Map(nodes.map((node) => [node.id, 0]));
  const rows = new Map(nodes.map((node) => [node.id, 0]));
  const children = new Map<string, string[]>();
  for (const edge of edges) {
    if (!incoming.has(edge.from) || !incoming.has(edge.to)) continue;
    children.set(edge.from, [...children.get(edge.from) ?? [], edge.to]);
    incoming.set(edge.to, incoming.get(edge.to)! + 1);
  }
  const queue = nodes.filter((node) => incoming.get(node.id) === 0).map((node) => node.id);
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index]!;
    for (const child of children.get(id) ?? []) {
      rows.set(child, Math.max(rows.get(child)!, rows.get(id)! + 1));
      incoming.set(child, incoming.get(child)! - 1);
      if (incoming.get(child) === 0) queue.push(child);
    }
  }
  const cyclic = queue.length !== nodes.length;
  const groups = new Map<number, { readonly id: string }[]>();
  for (const [index, node] of nodes.entries()) {
    const row = edges.length && !cyclic ? rows.get(node.id)! : index;
    groups.set(row, [...groups.get(row) ?? [], node]);
  }
  const positions = new Map<string, { x: number; y: number }>();
  const columns = Math.max(...groups.keys(), 0) + 1;
  let lanes = 1;
  for (const [column, group] of groups) {
    lanes = Math.max(lanes, group.length);
    group.forEach((node, index) => positions.set(node.id, {
      x: columns === 1 ? 50 : 10 + column * 80 / (columns - 1),
      y: group.length > 1 ? 20 + (index + .5) * 60 / group.length : [62, 50, 66, 54][column % 4]!,
    }));
  }
  return { positions, width: Math.max(680, columns * 180 + 100), height: Math.max(360, lanes * 170 + 160) };
}

function svgElement<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string>): SVGElementTagNameMap[K] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

export function openCampaignMap(root: HTMLElement, options: CampaignMapOptions): CampaignMapScreen {
  const section = el('section', 'campaign-map');
  section.dataset.testid = 'campaign-map';
  section.setAttribute('aria-label', 'Campaign node map');
  root.replaceChildren(section);

  const lifetime = new AbortController();
  let disposed = false;
  let current: CampaignMapView | null = null;
  let pendingNodeId: string | null = null;
  let level: MapLevel = options.initialLevel ?? 'overview';

  function nodeButtons(): HTMLButtonElement[] {
    return [...section.querySelectorAll<HTMLButtonElement>('button[data-node-id], button[data-stage-id]')];
  }
  function focusedNodeId(): string | null {
    const active = document.activeElement;
    return active instanceof HTMLElement && section.contains(active) ? active.dataset.nodeId ?? active.dataset.stageId ?? null : null;
  }

  function stageItem(stage: StageLandmark): HTMLLIElement {
    const item = el('li', 'map-node-item map-stage-item');
    const button = el('button', 'map-node map-stage-landmark');
    button.type = 'button';
    button.dataset.stageId = stage.id;
    button.dataset.enterable = String(stage.enterable);
    button.dataset.state = stage.state;
    button.dataset.current = String(stage.enterable);
    button.setAttribute('aria-disabled', String(!stage.enterable));
    if (stage.enterable) { button.dataset.testid = 'map-enter-stage'; button.setAttribute('aria-current', 'step'); }
    button.append(el('span', 'stage-site', String(stage.position)), el('span', 'node-title', stage.title),
      el('span', 'node-state', stage.enterable ? 'Enter stage' : STAGE_STATE_LABELS[stage.state]));
    item.append(button);
    return item;
  }
  function nodeItem(node: MapNode, stage?: MapGraphNode, interactive = true): HTMLLIElement {
    const item = el('li', 'map-node-item');
    const button = interactive ? el('button', 'map-node map-landmark') : el('span', 'map-node map-landmark');
    if (button instanceof HTMLButtonElement) {
      button.type = 'button';
      button.dataset.nodeId = node.id;
    }
    button.dataset.mapNodeId = node.id;
    button.dataset.status = node.status;
    button.dataset.type = node.type;
    button.dataset.available = String(node.available);
    button.dataset.current = String(node.current);
    button.setAttribute('aria-disabled', String(!node.available));
    if (node.current) button.setAttribute('aria-current', 'step');
    button.title = node.available
      ? `Start ${node.typeLabel.toLowerCase()} step ${node.position}`
      : `${node.typeLabel} step ${node.position}: ${node.statusLabel}`;
    const glyph = el('span', 'node-glyph');
    const image = el('img');
    image.src = nodeIcon(node.type);
    image.alt = '';
    glyph.append(image, el('span', 'node-number', String(node.position)));
    const body = el('span', 'node-body');
    body.append(el('span', 'node-title', node.typeLabel), el('span', 'node-meta', `Step ${node.position}`));
    if (stage && !interactive) body.append(el('span', 'node-region', stage.stageTitle));
    const state = el('span', 'node-state',
      node.resolution ? `${node.statusLabel} · ${METHOD_LABELS[node.resolution]}` : node.statusLabel);
    button.append(glyph, body, state);
    item.append(button);
    return item;
  }

  function atlas(map: CampaignMapView): HTMLElement {
    const overview = projectStageOverview(map);
    const route = projectStageRoute(map);
    const nodes = level === 'overview' ? overview.landmarks : route.nodes;
    const edges = level === 'overview' ? overview.edges : route.edges;
    const chart = chartLayout(nodes, edges);
    const viewport = el('div', 'map-atlas');
    const compass = el('div', 'atlas-compass');
    compass.setAttribute('aria-hidden', 'true');
    compass.append(el('span', undefined, 'N'), el('span', 'compass-rose'));
    const scroll = el('div', 'map-scroll');
    scroll.tabIndex = -1;
    scroll.dataset.testid = 'map-scroll';
    const surface = el('div', 'map-chart');
    surface.style.minHeight = `${chart.height}px`;
    surface.style.minWidth = `${chart.width}px`;
    const terrain = mapLandscape(chart.positions, level === 'overview');
    const paths = svgElement('svg', { class: 'map-paths', viewBox: '0 0 1000 1000', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    paths.dataset.testid = 'map-paths';
    for (const edge of edges) {
      const from = chart.positions.get(edge.from);
      const to = chart.positions.get(edge.to);
      if (!from || !to) continue;
      const middle = (from.x + to.x) * 5;
      const d = `M ${from.x * 10} ${from.y * 10} C ${middle} ${from.y * 10}, ${middle} ${to.y * 10}, ${to.x * 10} ${to.y * 10}`;
      const muted = String(nodes.some((node) => (node.id === edge.from || node.id === edge.to) && 'status' in node && node.status === 'skipped'));
      paths.append(svgElement('path', { d, class: 'map-road-edge', 'data-muted': muted }),
        svgElement('path', { d, class: 'map-road-fill', 'data-muted': muted }));
      const path = svgElement('path', {
        d,
        'data-from': edge.from, 'data-to': edge.to,
        'data-conditional': String(edge.conditional),
        'data-muted': muted,
      });
      paths.append(path);
    }
    const list = el('ol', 'map-nodes');
    list.dataset.testid = 'map-nodes';
    list.setAttribute('aria-label', level === 'overview' ? 'Chapter stages' : 'Stage steps');
    for (const node of nodes) {
      const position = chart.positions.get(node.id)!;
      const item = 'enterable' in node ? stageItem(node) : nodeItem(node);
      item.style.left = `${position.x}%`;
      item.style.top = `${position.y}%`;
      list.append(item);
    }
    surface.append(terrain, paths, list);
    scroll.append(surface);
    viewport.append(scroll, compass);
    return viewport;
  }
  function layout(map: CampaignMapView): (HTMLElement | HTMLLIElement)[] {
    const header = el('header', 'map-header');
    const title = el('h1', 'map-title', map.chapter.title);
    title.dataset.testid = 'map-chapter';
    const chapterMeta = el('p', 'map-chapter-meta', `Chapter ${map.chapter.position} of ${map.chapter.count}`);
    const stage = el('p', 'map-stage', `Stage ${map.stage.position} of ${map.stage.count} · ${map.stage.title}`);
    stage.dataset.testid = 'map-stage';
    const step = el('p', 'map-step', `Step ${map.stepPosition} of ${map.stepTotal}`);
    step.dataset.testid = 'map-step';
    const phase = el('p', 'map-phase', map.message);
    phase.dataset.testid = 'map-phase';
    phase.dataset.phase = map.phase;
    const counts = el('p', 'map-counts', countText(map));
    counts.dataset.testid = 'map-counts';
    header.append(el('p', 'map-eyebrow', level === 'overview' ? 'Chapter map' : 'Stage route'), title, chapterMeta, stage, step, phase, counts);

    const navigation = el('nav', 'map-navigation');
    navigation.setAttribute('aria-label', 'Map navigation');
    if (level === 'stage') {
      const back = el('button', 'map-back', '← Chapter map');
      back.type = 'button';
      back.dataset.testid = 'map-back-overview';
      navigation.append(back);
    } else navigation.append(el('span', 'map-navigation-hint', 'Select your current stage to explore its route'));
    if (options.onParty) {
      const party = el('button', 'map-party', 'Party');
      party.type = 'button';
      party.dataset.testid = 'map-party';
      party.addEventListener('click', () => options.onParty?.(), { signal: lifetime.signal });
      navigation.append(party);
    }
    const strip = el('ol', 'map-stages');
    strip.tabIndex = -1;
    strip.dataset.testid = 'map-stages';
    strip.setAttribute('aria-label', 'Chapter stages');
    for (const entry of map.stages) {
      const item = el('li', 'map-stage-chip');
      item.dataset.state = entry.state;
      if (entry.state === 'current') item.setAttribute('aria-current', 'step');
      item.append(el('span', 'stage-index', String(entry.position)),
        el('span', 'stage-title', entry.title), el('span', 'stage-state', STAGE_STATE_LABELS[entry.state]));
      strip.append(item);
    }

    const legend = el('footer', 'map-legend');
    legend.append(el('span', 'legend-current', level === 'overview' ? 'Current stage' : 'Available encounter'), el('span', 'legend-cleared', 'Resolved'),
      el('span', 'legend-future', 'Unexplored'), el('span', 'map-scroll-hint', 'Scroll sideways to explore the route'));
    navigation.append(strip);
    return [header, navigation, atlas(map), legend];
  }

  section.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const navigation = target.closest('button[data-stage-id], button[data-testid="map-back-overview"]');
    if (navigation instanceof HTMLButtonElement && section.contains(navigation) && current && !pendingNodeId) {
      if (level === 'overview' && navigation.dataset.stageId === currentStageId(current)) level = 'stage';
      else if (level === 'stage' && navigation.dataset.testid === 'map-back-overview') level = 'overview';
      else return;
      options.onLevelChange?.(level, level === 'stage' ? currentStageId(current) : null);
      render(current, true);
      return;
    }
    if (level !== 'stage') return;
    const button = target.closest('button[data-node-id]');
    if (!(button instanceof HTMLButtonElement) || !section.contains(button)) return;
    const node = current?.nodes.find((entry) => entry.id === button.dataset.nodeId);
    if (!node?.available || pendingNodeId === node.id) return;
    pendingNodeId = node.id;
    try {
      options.onStart(node.id);
    } catch (error) {
      pendingNodeId = null;
      throw error;
    }
  }, { signal: lifetime.signal });

  section.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement) || !(target.dataset.nodeId || target.dataset.stageId)) return;
    const buttons = nodeButtons();
    const index = buttons.indexOf(target);
    if (index < 0 || buttons.length === 0) return;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % buttons.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    if (next === null) return;
    event.preventDefault();
    const button = buttons[next];
    if (!button) return;
    for (const entry of buttons) entry.tabIndex = entry === button ? 0 : -1;
    button.focus();
  }, { signal: lifetime.signal });

  function render(map: CampaignMapView, focus = false) {
      if (disposed) return;
      const activeId = focusedNodeId();
      if (current && currentStageId(current) !== currentStageId(map)) level = 'overview';
      current = map;
      pendingNodeId = null;
      section.dataset.level = level;
      section.replaceChildren(...layout(map));
      const scroll = section.querySelector<HTMLElement>('.map-scroll');
      const landmark = section.querySelector<HTMLElement>(level === 'overview' ? '[data-stage-id][data-enterable="true"]' :
        `[data-map-node-id]${map.nodes.some((node) => node.available) ? '[data-available="true"]' : '[data-current="true"]'}`);
      const item = landmark?.parentElement;
      if (scroll && item) {
        scroll.scrollLeft = Math.max(0, item.offsetLeft - scroll.clientWidth / 2);
        scroll.scrollTop = Math.max(0, item.offsetTop - scroll.clientHeight / 2);
      }
      const buttons = nodeButtons();
       const preferred = buttons.find((button) => (button.dataset.nodeId ?? button.dataset.stageId) === activeId)
        ?? buttons.find((button) => button.dataset.available === 'true')
        ?? buttons.find((button) => button.dataset.current === 'true')
        ?? buttons[0];
      for (const button of buttons) button.tabIndex = button === preferred ? 0 : -1;
      if (activeId || focus) preferred?.focus();
  }
  return {
    present: (map) => render(map),
    dispose() {
      if (disposed) return;
      disposed = true;
      lifetime.abort();
      current = null;
      pendingNodeId = null;
      section.remove();
    },
  };
}
