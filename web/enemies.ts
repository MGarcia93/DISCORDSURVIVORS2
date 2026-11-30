/**
 * Enemy battle figures, authored in the same procedural vector style as the enemy portraits.
 *
 * Two variants cover the demonstration encounters; the palette is shared with the portrait art so a
 * unit keeps its identity in the HUD and on the board. Presentation only.
 */
import { ENEMY_PALETTES } from './portraits.js';

export const ENEMY_FIGURE_VARIANTS = ENEMY_PALETTES.length;

const svg = (body: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 120" shape-rendering="crispEdges">
  ${body}
</svg>`)}`;

export function enemyFigureArt(variant = 0): string {
  const palette = ENEMY_PALETTES[Math.abs(variant) % ENEMY_PALETTES.length]!;
  const index = Math.abs(variant) % ENEMY_PALETTES.length;
  const body = `
    <path d="M24 56 12 112l16-3 6-42ZM72 56l12 56-16-3-6-42Z" fill="${palette.clothDark}" opacity="0.92"/>
    <rect x="30" y="90" width="12" height="22" fill="${palette.clothDark}" stroke="#1a1024" stroke-width="2"/>
    <rect x="54" y="90" width="12" height="22" fill="${palette.clothDark}" stroke="#1a1024" stroke-width="2"/>
    <rect x="25" y="108" width="21" height="8" fill="#1a1024"/>
    <rect x="50" y="108" width="21" height="8" fill="#1a1024"/>
    <path d="M27 54h42l6 38H21Z" fill="${palette.cloth}" stroke="#1a1024" stroke-width="2"/>
    <path d="M27 54h42l2 8H25Z" fill="${palette.clothLight}"/>
    <path d="M26 68h44l2 9H24Z" fill="${palette.steelShade}"/>
    <rect x="43" y="68" width="11" height="9" fill="${palette.trim}" stroke="#1a1024" stroke-width="2"/>
    <path d="M23 56c-4 2-6 6-7 12l-2 14 9 3 6-26Z" fill="${palette.clothLight}" stroke="#1a1024" stroke-width="2"/>
    <path d="M73 56c4 2 6 6 7 12l2 14-9 3-6-26Z" fill="${palette.clothLight}" stroke="#1a1024" stroke-width="2"/>
    <rect x="11" y="84" width="12" height="9" rx="3" fill="${palette.skin}" stroke="#1a1024" stroke-width="2"/>
    <rect x="73" y="84" width="12" height="9" rx="3" fill="${palette.skin}" stroke="#1a1024" stroke-width="2"/>
    <rect x="35" y="24" width="26" height="32" rx="6" fill="#120c18" stroke="#1a1024" stroke-width="2"/>
    <rect x="38" y="34" width="20" height="12" fill="#0b0710"/>
    <rect x="40" y="36" width="6" height="4" fill="${palette.trim}"/>
    <rect x="51" y="36" width="6" height="4" fill="${palette.trim}"/>
    <path d="M33 48h30l-2 13c-7 3-19 3-26 0Z" fill="${palette.clothDark}" stroke="#1a1024" stroke-width="2"/>`;
  const headgear = index === 0
    ? `<path d="M32 26c0-12 6-20 16-20s16 8 16 20v4H32Z" fill="${palette.steel}" stroke="#1a1024" stroke-width="2"/>
       <path d="M32 26 23 13l9-5 6 16ZM64 26l9-13-9-5-6 16Z" fill="${palette.steelShade}" stroke="#1a1024" stroke-width="2"/>
       <rect x="44" y="20" width="8" height="14" fill="${palette.steelShade}" stroke="#1a1024" stroke-width="2"/>`
    : `<path d="M30 30c0-16 8-24 18-24s18 8 18 24l-4 8H34Z" fill="${palette.clothDark}" stroke="#1a1024" stroke-width="2"/>
       <path d="M34 36c7 4 20 4 28 0l-2 7H36Z" fill="${palette.cloth}"/>
       <path d="M36 28h24v6H36Z" fill="#120c18"/>`;
  const weapon = index === 0
    ? `<path d="M82 40 88 45 86 92 80 94 78 48Z" fill="${palette.steel}" stroke="#1a1024" stroke-width="2"/>
       <path d="M76 64h12" stroke="#1a1024" stroke-width="2"/>
       <path d="M73 92h16" stroke="${palette.trim}" stroke-width="3"/>`
    : `<path d="M86 16v84" stroke="#3a2c22" stroke-width="4"/>
       <path d="M86 16l7 9-7 4-7-4Z" fill="${palette.steel}" stroke="#1a1024" stroke-width="2"/>
       <circle cx="86" cy="16" r="3" fill="${palette.trim}" stroke="#1a1024" stroke-width="2"/>`;
  return svg(`${body}${headgear}${weapon}`);
}
