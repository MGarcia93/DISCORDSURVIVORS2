const NS = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string>) {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

const textures = import.meta.glob('../assets/campaign-map/*.png', { eager: true, import: 'default' }) as Record<string, string>;
/** Authored backgrounds keyed by chapter id (overview) or stage id (route); missing keys fall back to the SVG terrain. */
const LANDSCAPE_IMAGES: ReadonlyMap<string, string> = new Map(
  Object.entries(textures).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.png'.length), url]),
);

/** Resolved background URL for a chapter/stage key, when authored art exists. */
export function mapLandscapeUrl(key: string): string | undefined {
  return LANDSCAPE_IMAGES.get(key);
}

/** Generic cartography, not canonical geography. Sites share the route's actual coordinates. */
export function mapLandscape(
  positions: ReadonlyMap<string, { readonly x: number; readonly y: number }>, overview: boolean, backgroundKey?: string,
): SVGElement | HTMLImageElement {
  const texture = backgroundKey === undefined ? undefined : LANDSCAPE_IMAGES.get(backgroundKey);
  if (texture !== undefined) {
    const image = document.createElement('img');
    image.className = 'map-landscape';
    image.dataset.testid = 'map-landscape';
    image.dataset.background = backgroundKey!;
    image.alt = '';
    image.decoding = 'sync';
    image.src = texture;
    return image;
  }
  const landscape = svg('svg', { class: 'map-landscape', viewBox: '0 0 1000 1000', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  landscape.dataset.testid = 'map-landscape';
  landscape.append(svg('path', { class: 'land-mass', d: 'M-40 70 L90 34 180 72 290 44 410 82 510 41 610 73 730 35 810 88 970 46 1040 110 1050 910 920 940 810 906 660 960 520 917 380 954 230 910 90 950-40 890Z' }));
  for (const [index, d] of [
    'M-30 190 Q140 90 290 210 T580 190 T1040 170',
    'M-30 810 Q170 690 340 840 T700 780 T1040 820',
    'M-30 850 Q170 730 340 880 T700 820 T1040 860',
  ].entries()) landscape.append(svg('path', { class: index === 0 ? 'land-ridge' : 'land-contour', d }));
  const river = 'M-20 430 C110 300 100 690 240 560 S380 360 480 480 S620 750 750 590 S900 320 1030 440';
  landscape.append(svg('path', { class: 'land-river-bank', d: river }), svg('path', { class: 'land-river', d: river }));
  // Trees and ridges flank the road, leaving the route and dynamic labels unobscured.
  for (let index = 0; index < 32; index++) {
    const x = 25 + index * 31;
    const y = (index % 2 ? 205 : 745) + (index * 37 % 100);
    const group = svg('g', { transform: `translate(${x} ${y})` });
    group.append(svg('path', { class: 'land-tree-shadow', d: 'M-17 39 0 43 20 34 2 29Z' }),
      svg('path', { class: 'land-tree-trunk', d: 'M-2 12H3V39H-2Z' }),
      svg('path', { class: 'land-tree', d: 'M0-27-14-1H-8L-21 19H-11L-24 32H24L12 19H21L9-1H14Z' }),
      svg('path', { class: 'land-tree-light', d: 'M0-27 3-3 14-1H9L21 19H12L24 32H6L0 17Z' }));
    landscape.append(group);
  }
  for (let index = 0; index < 7; index++) {
    const x = 75 + index * 145;
    const y = 130 + (index % 3) * 23;
    const group = svg('g', { transform: `translate(${x} ${y})` });
    group.append(svg('path', { class: 'land-mountain', d: 'M-54 42-10-49 9-22 24-58 70 42Z' }),
      svg('path', { class: 'land-mountain-light', d: 'M-10-49 9-22 24-58 34-21 23-30 10-5-5-24-17-14Z' }));
    landscape.append(group);
  }
  for (const [index, position] of [...positions.values()].entries()) {
    const site = svg('g', { class: 'land-site', transform: `translate(${position.x * 10} ${position.y * 10})` });
    site.append(svg('ellipse', { class: 'land-clearing', cx: '0', cy: '0', rx: overview ? '72' : '48', ry: '76' }));
    if (overview) {
      const building = index % 3;
      const drawing = building === 0 ? 'M-46-45V-83L-27-100-8-83V-45M-42-82H-12M-30-45V-66H-22V-45M13-45V-75L32-91 51-75V-45M10-75H54'
        : building === 1 ? 'M-43-45-34-104-15-71 4-110 40-45ZM-14-47V-66Q-3-85 9-66V-47'
        : 'M-46-45V-92H-34V-105H-22V-92H-10V-45M15-45V-109H27V-96H39V-109H51V-45M-9-73H15';
      site.append(svg('path', { class: 'land-building', d: drawing }));
    }
    landscape.append(site);
  }
  return landscape;
}
