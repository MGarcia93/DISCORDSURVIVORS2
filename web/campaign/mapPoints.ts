import raw from './campaign-map-points.json' with { type: 'json' };

/** Normalized image point (0–1, top-left origin) for a node center. */
export interface NodePoint { readonly x: number; readonly y: number }

interface PointMapEntry {
  readonly nodes?: readonly { readonly id: string; readonly x: number; readonly y: number }[];
  readonly routeAnchors?: readonly NodePoint[];
  readonly pointsByCount?: Readonly<Record<string, readonly NodePoint[]>>;
}
const maps = raw.maps as unknown as Readonly<Record<string, PointMapEntry>>;
export const MAP_ASPECT_RATIO = raw.coordinateSystem.imageSize.width / raw.coordinateSystem.imageSize.height;

function percent(points: ReadonlyMap<string, NodePoint>): ReadonlyMap<string, NodePoint> {
  return new Map([...points].map(([id, point]) => [id, { x: point.x * 100, y: point.y * 100 }]));
}

/** Fixed node centers for a world (`global`) or chapter map, keyed by authored id (percent). */
export function fixedPositions(mapId: string): ReadonlyMap<string, NodePoint> | null {
  const entry = maps[mapId];
  if (!entry?.nodes?.length) return null;
  return percent(new Map(entry.nodes.map((node) => [node.id, { x: node.x, y: node.y }])));
}

function pointAlong(anchors: readonly NodePoint[], fraction: number): NodePoint {
  if (anchors.length === 1) return anchors[0]!;
  const lengths: number[] = [];
  let total = 0;
  for (let index = 1; index < anchors.length; index++) {
    const from = anchors[index - 1]!; const to = anchors[index]!;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    lengths.push(length); total += length;
  }
  if (total <= 0) return anchors[Math.min(anchors.length - 1, Math.round(fraction * (anchors.length - 1)))]!;
  let remaining = fraction * total;
  for (let index = 0; index < lengths.length; index++) {
    const length = lengths[index]!;
    if (remaining <= length || index === lengths.length - 1) {
      const from = anchors[index]!; const to = anchors[index + 1]!;
      const ratio = length <= 0 ? 1 : Math.min(1, remaining / length);
      return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio };
    }
    remaining -= length;
  }
  return anchors.at(-1)!;
}

function interpolateAnchors(anchors: readonly NodePoint[], count: number): readonly NodePoint[] {
  if (count <= 0) return [];
  if (count === 1) return [pointAlong(anchors, 0.5)];
  return Array.from({ length: count }, (_, index) => pointAlong(anchors, index / (count - 1)));
}

/** Normalized step positions for a stage route in authored step order (percent). */
export function stagePositions(stageId: string, count: number): readonly NodePoint[] | null {
  const entry = maps[stageId];
  if (!entry) return null;
  const exact = entry.pointsByCount?.[String(count)];
  const normalized = exact ?? (entry.routeAnchors?.length ? interpolateAnchors(entry.routeAnchors, count) : null);
  return normalized?.map((point) => ({ x: point.x * 100, y: point.y * 100 })) ?? null;
}
