/**
 * Ally battle sprites: 16-bit pixel-art SVG assembled from separately addressable body parts.
 *
 * The logical canvas is 64x88 with the feet baseline at y=86 and every coordinate on the pixel grid.
 * Poses only translate whole groups by integer pixels (no rotation), so the canvas renderer keeps
 * crisp pixel edges. Named groups (`head`, `torso`, `arm-back`, `arm-front`, `leg-back`, `leg-front`,
 * `back`, `weapon`) can be animated later without new exported artwork.
 */
import type { CharacterId } from './characters.js';

export type FigurePose = 'idle' | 'walk1' | 'walk2';

export interface FigurePart {
  readonly back: string;
  readonly legBack: string;
  readonly legFront: string;
  readonly armBack: string;
  readonly armFront: string;
  readonly torso: string;
  readonly head: string;
  readonly weapon: string;
}

interface Palette {
  readonly outline: string;
  readonly skin: string;
  readonly skinShade: string;
  readonly hair: string;
  readonly hairShade: string;
  readonly outfit: string;
  readonly outfitLight: string;
  readonly outfitDark: string;
  readonly trim: string;
  readonly pants: string;
  readonly pantsDark: string;
  readonly boot: string;
  readonly bootDark: string;
  readonly metal: string;
  readonly metalDark: string;
  readonly wood: string;
  readonly woodDark: string;
  readonly accent: string;
}

const NEGRO: Palette = {
  outline: '#140c1c', skin: '#8a5a3e', skinShade: '#6a4230', hair: '#1a1420', hairShade: '#3a2b3a',
  outfit: '#f2b23a', outfitLight: '#ffd76a', outfitDark: '#b57a1e', trim: '#7a5230',
  pants: '#2a2333', pantsDark: '#171221', boot: '#d98a3a', bootDark: '#a8672a',
  metal: '#9aa0ab', metalDark: '#5f6672', wood: '#7a5230', woodDark: '#4a2f1c', accent: '#9a6bd0',
};
const JHONY: Palette = {
  outline: '#140c1c', skin: '#8a5a3c', skinShade: '#6a3f28', hair: '#241a1c', hairShade: '#4a3230',
  outfit: '#b23a3a', outfitLight: '#d95a4a', outfitDark: '#6e1f26', trim: '#e8d6b0',
  pants: '#2a2a33', pantsDark: '#17171f', boot: '#3a2a22', bootDark: '#241812',
  metal: '#8a909c', metalDark: '#565b66', wood: '#7a5230', woodDark: '#4a2f1c', accent: '#e8d6b0',
};
const PAPASITO: Palette = {
  outline: '#140c1c', skin: '#c98a5e', skinShade: '#a06a42', hair: '#2e1e22', hairShade: '#4a3038',
  outfit: '#6b3f8f', outfitLight: '#8f5ab5', outfitDark: '#452866', trim: '#e0b04a',
  pants: '#452866', pantsDark: '#2c1745', boot: '#3a2a44', bootDark: '#241832',
  metal: '#e0b04a', metalDark: '#a87a24', wood: '#a06a34', woodDark: '#6a3f1e', accent: '#e0b04a',
};
const PAPAFRITA: Palette = {
  outline: '#140c1c', skin: '#b97a52', skinShade: '#8f5a34', hair: '#6a3f22', hairShade: '#8f5a34',
  outfit: '#2a4a8f', outfitLight: '#3f68b8', outfitDark: '#17306a', trim: '#e8b53a',
  pants: '#17306a', pantsDark: '#0e1e44', boot: '#3a2a22', bootDark: '#241812',
  metal: '#e8b53a', metalDark: '#a87a24', wood: '#8f5a34', woodDark: '#5a3620', accent: '#f0ead8',
};

/** Checkerboard shade: classic 16-bit dithering without gradients. */
function dither(x: number, y: number, w: number, h: number, color: string): string {
  let out = '';
  for (let row = 0; row < h; row++) {
    for (let col = (row % 2); col < w; col += 2) out += `<rect x="${x + col}" y="${y + row}" width="1" height="1" fill="${color}"/>`;
  }
  return out;
}

const leg = (p: Palette, x: number): string => `
  <rect x="${x}" y="62" width="7" height="18" fill="${p.pants}" stroke="${p.outline}" stroke-width="2"/>
  <rect x="${x + 1}" y="64" width="2" height="12" fill="${p.pantsDark}"/>
  <rect x="${x - 1}" y="80" width="9" height="6" fill="${p.boot}" stroke="${p.outline}" stroke-width="2"/>
  <rect x="${x - 1}" y="84" width="9" height="2" fill="${p.bootDark}"/>`;

const arm = (p: Palette, x: number, sleeve: string): string => `
  <rect x="${x}" y="38" width="6" height="16" fill="${sleeve}" stroke="${p.outline}" stroke-width="2"/>
  <rect x="${x}" y="52" width="6" height="6" rx="2" fill="${p.skin}" stroke="${p.outline}" stroke-width="2"/>`;

/** Shared face base: skin, cheek shade, neck, ears. */
function faceBase(p: Palette): string {
  return `<rect x="20" y="12" width="24" height="22" rx="5" fill="${p.skin}" stroke="${p.outline}" stroke-width="2"/>
    <rect x="20" y="28" width="24" height="6" fill="${p.skinShade}"/>
    <rect x="18" y="22" width="2" height="5" fill="${p.skin}" stroke="${p.outline}" stroke-width="1"/>
    <rect x="44" y="22" width="2" height="5" fill="${p.skin}" stroke="${p.outline}" stroke-width="1"/>
    <rect x="29" y="33" width="6" height="4" fill="${p.skinShade}" stroke="${p.outline}" stroke-width="1"/>`;
}

/** Pixel glasses with white lenses and a dark bridge. */
function glasses(): string {
  return `<rect x="22" y="21" width="8" height="6" rx="1" fill="#241a2e" stroke="#140c1c" stroke-width="1"/>
    <rect x="34" y="21" width="8" height="6" rx="1" fill="#241a2e" stroke="#140c1c" stroke-width="1"/>
    <rect x="30" y="23" width="4" height="1" fill="#140c1c"/>
    <rect x="24" y="22" width="2" height="2" fill="#e8d6f0"/>
    <rect x="36" y="22" width="2" height="2" fill="#e8d6f0"/>`;
}

function negro(): FigurePart {
  const p = NEGRO;
  return {
    back: `<path d="M17 34C6 40 3 56 9 72l9-4-3-30Z" fill="${p.accent}" stroke="${p.outline}" stroke-width="2"/>
      <path d="M20 36C12 42 11 54 15 66l6-3-2-24Z" fill="#b58ae0"/>
      <path d="M47 34C58 40 61 56 55 72l-9-4 3-30Z" fill="${p.accent}" stroke="${p.outline}" stroke-width="2"/>
      <path d="M44 36C52 42 53 54 49 66l-6-3 2-24Z" fill="#b58ae0"/>`,
    legBack: leg(p, 25),
    legFront: leg(p, 34),
    armBack: arm(p, 14, p.outfitDark),
    armFront: arm(p, 44, p.outfit),
    torso: `<path d="M20 36h24l2 24H18Z" fill="${p.outfit}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="22" y="38" width="8" height="18" fill="${p.outfitLight}"/>
      ${dither(22, 40, 8, 14, p.outfit)}
      <rect x="18" y="56" width="28" height="6" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="27" y="50" width="10" height="6" fill="${p.outfitDark}"/>
      <path d="M20 36c4 4 20 4 24 0" fill="none" stroke="${p.outfitDark}" stroke-width="2"/>
      <rect x="30" y="56" width="4" height="4" fill="${p.trim}"/>
      <path d="M20 37 12 44l4 4 5-6Z" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>`,
    head: `${faceBase(p)}
      <path d="M19 18c1-6 6-10 13-10s12 4 13 10Z" fill="${p.hair}"/>
      <circle cx="24" cy="10" r="4" fill="${p.hair}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="22" y="9" width="2" height="2" fill="${p.hairShade}"/>
      ${glasses()}
      <rect x="28" y="30" width="8" height="2" fill="${p.skinShade}"/>
      <rect x="26" y="16" width="2" height="2" fill="${p.hairShade}"/>`,
    weapon: `<rect x="47" y="56" width="7" height="8" rx="1" fill="${p.trim}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="48" y="57" width="5" height="2" fill="${p.woodDark}"/>
      <rect x="49" y="64" width="4" height="5" fill="${p.accent}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="50" y="65" width="2" height="2" fill="#f0d6ff"/>`,
  };
}

function jhony(): FigurePart {
  const p = JHONY;
  return {
    back: `<rect x="52" y="30" width="3" height="30" fill="${p.wood}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="48" y="24" width="11" height="7" rx="1" fill="${p.metal}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="50" y="26" width="3" height="3" fill="${p.metalDark}"/>`,
    legBack: leg(p, 25),
    legFront: leg(p, 34),
    armBack: arm(p, 14, p.outfitDark),
    armFront: arm(p, 44, p.outfit),
    torso: `<path d="M20 36h24l2 24H18Z" fill="${p.outfit}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="29" y="37" width="6" height="23" fill="#1e1a24"/>
      <rect x="21" y="38" width="7" height="18" fill="${p.outfitLight}"/>
      ${dither(21, 40, 7, 14, p.outfit)}
      <rect x="18" y="56" width="28" height="6" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>
      <path d="M20 36 13 43l4 4 5-6Z" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>
      <path d="M44 36 51 43l-4 4-5-6Z" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="30" y="40" width="4" height="3" fill="${p.trim}"/>`,
    head: `${faceBase(p)}
      <path d="M19 18c1-7 6-11 13-11s12 4 13 11Z" fill="${p.hair}"/>
      <rect x="16" y="14" width="4" height="14" fill="${p.hair}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="44" y="14" width="4" height="14" fill="${p.hair}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="21" y="8" width="4" height="8" fill="${p.hair}"/>
      <rect x="28" y="6" width="5" height="8" fill="${p.hair}"/>
      <rect x="36" y="7" width="4" height="8" fill="${p.hair}"/>
      <rect x="41" y="10" width="4" height="8" fill="${p.hair}"/>
      <rect x="20" y="12" width="2" height="2" fill="${p.hairShade}"/>
      <rect x="31" y="8" width="2" height="2" fill="${p.hairShade}"/>
      ${glasses()}
      <rect x="27" y="29" width="10" height="3" fill="#f0ead8" stroke="${p.outline}" stroke-width="1"/>
      <path d="M25 29c2 4 4 6 7 6s5-2 7-6c-2 2-4 3-7 3s-5-1-7-3Z" fill="${p.hair}"/>`,
    weapon: '',
  };
}

function papasito(): FigurePart {
  const p = PAPASITO;
  return {
    back: `<rect x="6" y="34" width="4" height="26" fill="${p.wood}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="2" y="58" width="12" height="12" rx="4" fill="${p.woodDark}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="6" y="40" width="12" height="3" fill="${p.trim}" opacity="0.9"/>
      <rect x="6" y="46" width="10" height="3" fill="${p.trim}" opacity="0.7"/>`,
    legBack: `<rect x="25" y="64" width="7" height="16" fill="${p.pantsDark}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="24" y="80" width="9" height="6" fill="${p.boot}" stroke="${p.outline}" stroke-width="2"/>`,
    legFront: `<rect x="34" y="64" width="7" height="16" fill="${p.pants}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="33" y="80" width="9" height="6" fill="${p.boot}" stroke="${p.outline}" stroke-width="2"/>`,
    armBack: arm(p, 14, p.outfitDark),
    armFront: arm(p, 44, p.outfit),
    torso: `<path d="M19 36h26l3 26H16Z" fill="${p.outfit}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="20" y="38" width="8" height="20" fill="${p.outfitLight}"/>
      ${dither(20, 40, 8, 16, p.outfit)}
      <rect x="16" y="58" width="32" height="6" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>
      <path d="M21 37 32 33l11 4" fill="none" stroke="${p.trim}" stroke-width="2"/>
      <rect x="30" y="42" width="5" height="5" fill="${p.trim}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="26" y="50" width="12" height="2" fill="${p.trim}"/>
      <rect x="33" y="52" width="2" height="5" fill="${p.trim}"/>
      <rect x="24" y="52" width="2" height="4" fill="${p.trim}"/>`,
    head: `${faceBase(p)}
      <path d="M18 20c0-8 6-13 14-13s14 5 14 13c-3-2-7-3-14-3s-11 1-14 3Z" fill="${p.hair}"/>
      <circle cx="21" cy="14" r="4" fill="${p.hair}"/><circle cx="29" cy="9" r="4" fill="${p.hair}"/>
      <circle cx="38" cy="10" r="4" fill="${p.hair}"/><circle cx="45" cy="16" r="3" fill="${p.hair}"/>
      <rect x="24" y="22" width="3" height="2" fill="#f0ead8"/>
      <rect x="37" y="22" width="3" height="2" fill="#f0ead8"/>
      <rect x="28" y="29" width="8" height="2" fill="${p.skinShade}"/>
      <circle cx="46" cy="30" r="2" fill="${p.trim}" stroke="${p.outline}" stroke-width="1"/>`,
    weapon: '',
  };
}

function papafrita(): FigurePart {
  const p = PAPAFRITA;
  return {
    back: `<path d="M15 34 9 26l1 10-4 4 8 2-1 10 6 2Z" fill="#a8442e" stroke="${p.outline}" stroke-width="2"/>
      <rect x="9" y="44" width="11" height="11" rx="1" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>
      <path d="M11 46l7 7M18 46l-7 7" stroke="${p.trim}" stroke-width="1"/>`,
    legBack: leg(p, 25),
    legFront: leg(p, 34),
    armBack: arm(p, 14, p.outfitDark),
    armFront: arm(p, 44, p.outfit),
    torso: `<path d="M19 36h26l2 24H17Z" fill="${p.outfit}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="20" y="38" width="9" height="18" fill="${p.outfitLight}"/>
      ${dither(20, 40, 9, 14, p.outfit)}
      <rect x="17" y="56" width="30" height="6" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="30" y="42" width="4" height="9" fill="${p.accent}"/>
      <rect x="31" y="44" width="2" height="5" fill="${p.outfit}"/>
      <rect x="21" y="36" width="22" height="4" fill="${p.accent}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="30" y="36" width="4" height="4" fill="${p.trim}"/>`,
    head: `${faceBase(p)}
      <path d="M16 17c0-6 7-10 16-10s16 4 16 10v3H16Z" fill="${p.accent}" stroke="${p.outline}" stroke-width="2"/>
      <rect x="14" y="20" width="34" height="3" fill="${p.outfitDark}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="28" y="8" width="6" height="4" fill="${p.outfit}"/>
      <rect x="25" y="27" width="3" height="2" fill="#f0ead8"/>
      <rect x="36" y="27" width="3" height="2" fill="#f0ead8"/>
      <path d="M23 29c1 6 4 9 9 9s8-3 9-9c-3 2-6 3-9 3s-6-1-9-3Z" fill="${p.hair}"/>
      <rect x="27" y="31" width="10" height="2" fill="${p.hairShade}"/>`,
    weapon: `<rect x="14" y="34" width="36" height="4" fill="${p.accent}" stroke="${p.outline}" stroke-width="1"/>
      <rect x="20" y="35" width="24" height="2" fill="${p.trim}"/>`,
  };
}

const PARTS: Record<CharacterId, () => FigurePart> = {
  negro, jhony, papasito, papafrita,
};

interface Pose {
  readonly body: string;
  readonly legBack: string;
  readonly legFront: string;
  readonly armBack: string;
  readonly armFront: string;
}
const POSES: Record<FigurePose, Pose> = {
  idle: { body: '', legBack: '', legFront: '', armBack: '', armFront: '' },
  walk1: { body: 'translate(0 -1)', legBack: 'translate(-1 -1)', legFront: 'translate(1 0)',
    armBack: 'translate(0 -1)', armFront: 'translate(0 -2)' },
  walk2: { body: 'translate(0 -1)', legBack: 'translate(1 0)', legFront: 'translate(-1 -1)',
    armBack: 'translate(0 -2)', armFront: 'translate(0 -1)' },
};

/** Build one pose as an inline SVG data URI with named, independently transformable parts. */
export function allySprite(character: CharacterId, pose: FigurePose = 'idle'): string {
  const parts = PARTS[character]();
  const transform = POSES[pose] ?? POSES.idle;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 88" shape-rendering="crispEdges">
  <g transform="${transform.body}">
    <g id="back">${parts.back}</g>
    <g id="leg-back" transform="${transform.legBack}">${parts.legBack}</g>
    <g id="leg-front" transform="${transform.legFront}">${parts.legFront}</g>
    <g id="arm-back" transform="${transform.armBack}">${parts.armBack}</g>
    <g id="torso">${parts.torso}</g>
    <g id="head">${parts.head}</g>
    <g id="arm-front" transform="${transform.armFront}">${parts.armFront}</g>
    <g id="weapon">${parts.weapon}</g>
  </g>
</svg>`)}`;
}

export const FIGURE_POSES: readonly FigurePose[] = ['idle', 'walk1', 'walk2'];
