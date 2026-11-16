/**
 * Authored generic UI art. No reference-image crops, no character identity and no game statistics:
 * every number shown in the interface comes from the loaded content or the combat snapshot.
 * Variants only change silhouette and palette so the six generic combatants stay distinguishable.
 */
const ALLY_PALETTES = [
  { cloth: '#5f86bd', clothLight: '#93b4dd', clothDark: '#34507d', trim: '#cda763', steel: '#c2cedd', steelShade: '#74849a', skin: '#d9b083' },
  { cloth: '#5d9a71', clothLight: '#8fc9a4', clothDark: '#356247', trim: '#d8c58a', steel: '#b9c2b0', steelShade: '#6e7a6a', skin: '#c99f78' },
  { cloth: '#a8743f', clothLight: '#d3a067', clothDark: '#714a26', trim: '#e9d29a', steel: '#d3c6a8', steelShade: '#8a7c5f', skin: '#e0bd93' },
  { cloth: '#8b6fb5', clothLight: '#baa2dc', clothDark: '#574079', trim: '#efd9a0', steel: '#d8d2e4', steelShade: '#8b8299', skin: '#b98d68' },
] as const;
const ENEMY_PALETTES = [
  { cloth: '#7a3a44', clothLight: '#a85a63', clothDark: '#4a1f2b', trim: '#b08150', steel: '#7d7a83', steelShade: '#4c4a54', skin: '#8d9a72' },
  { cloth: '#4f4258', clothLight: '#77697f', clothDark: '#2c2533', trim: '#b4566a', steel: '#6a6470', steelShade: '#3d3944', skin: '#8a6d7a' },
] as const;

function allyHeadgear(variant: number, palette: typeof ALLY_PALETTES[number]): string {
  if (variant === 1) return `<path d="M28 60c-2-24 8-38 32-38s34 14 32 38l-8-4c0-16-8-24-24-24s-24 8-24 24Z" fill="${palette.cloth}" stroke="#1a1024" stroke-width="3"/>`;
  if (variant === 2) return `<path d="M30 44 20 22 38 34 44 18 52 34 64 18 70 36 90 22 86 46Z" fill="${palette.steel}" stroke="#1a1024" stroke-width="3"/><path d="M40 46h40" stroke="${palette.steelShade}" stroke-width="4"/>`;
  if (variant === 3) return `<path d="M32 40h56" stroke="${palette.trim}" stroke-width="5"/><circle cx="60" cy="34" r="5" fill="${palette.trim}" stroke="#1a1024" stroke-width="2"/><path d="M36 44c0-12 10-20 24-20s24 8 24 20" fill="none" stroke="${palette.steel}" stroke-width="4"/>`;
  return `<path d="M44 22 34 4 60 12 76 2 78 24Z" fill="${palette.clothLight}" stroke="#1a1024" stroke-width="2"/>`;
}

function enemyHeadgear(variant: number, palette: typeof ENEMY_PALETTES[number]): string {
  if (variant === 1) return `<path d="M34 20 40 2 50 16 60 2 66 18 76 6 80 24Z" fill="${palette.trim}" stroke="#1a1024" stroke-width="2"/>`;
  return `<path d="M30 26C18 12 16 2 26 2c8 0 12 8 14 16Z" fill="#d9cbb2" stroke="#2a1a20" stroke-width="2"/><path d="M90 26c12-14 14-24 4-24-8 0-12 8-14 16Z" fill="#d9cbb2" stroke="#2a1a20" stroke-width="2"/>`;
}

export function portraitSource(side: 'ally' | 'enemy', variant = 0): string {
  const ally = side === 'ally';
  const palettes = ally ? ALLY_PALETTES : ENEMY_PALETTES;
  const palette = palettes[Math.abs(variant) % palettes.length]!;
  const index = Math.abs(variant) % palettes.length;
  const headgear = ally ? allyHeadgear(index, palette as typeof ALLY_PALETTES[number]) : enemyHeadgear(index, palette as typeof ENEMY_PALETTES[number]);
  const face = ally
    ? '<path d="M42 52h8v6h-8Z" fill="#2a1f33"/><path d="M74 52h8v6h-8Z" fill="#2a1f33"/><path d="M54 84c6 4 12 4 18 0" fill="none" stroke="#6d4a3c" stroke-width="3"/>'
    : '<path d="M42 52h9l-4 5Z" fill="#2a1f33"/><path d="M74 52h9l-4 5Z" fill="#2a1f33"/><path d="M52 86c8-3 16-3 22 1" fill="none" stroke="#5c3a2c" stroke-width="3"/>';
  const weapon = ally
    ? ['<path d="M104 44h5v56h-5Z" fill="#d8e2ee" stroke="#1a1024" stroke-width="2"/><path d="M96 96h21v5H96Z" fill="' + palette.trim + '"/>',
      '<path d="M108 30v72" stroke="#6b4a32" stroke-width="6"/><circle cx="108" cy="26" r="9" fill="' + palette.clothLight + '" stroke="#f0dcae" stroke-width="3"/>',
      '<path d="M108 12v90" stroke="#6b4a32" stroke-width="5"/><path d="M108 14 96 30 108 24 120 30Z" fill="' + palette.steel + '" stroke="#1a1024" stroke-width="2"/>',
      '<path d="M100 52 112 40l4 4-12 12Z" fill="' + palette.steel + '"/><path d="M104 86 116 74l4 4-12 12Z" fill="' + palette.steel + '"/>'][index]!
    : ['<path d="M104 20 116 32 112 84 100 86 98 36Z" fill="' + palette.steel + '" stroke="#1a1024" stroke-width="2"/><path d="M100 62h20" stroke="#1a1024" stroke-width="2"/>',
      '<path d="M108 30v66" stroke="#4a3a2c" stroke-width="7"/><circle cx="108" cy="26" r="12" fill="' + palette.steel + '" stroke="#1a1024" stroke-width="3"/><path d="M108 12v-8M108 40v8M94 26h-8M122 26h8" stroke="' + palette.trim + '" stroke-width="3"/>'][index]!;
  const shield = ally && index === 0
    ? `<path d="M12 88c14-4 22 6 22 22 0 16-10 26-22 30-12-4-22-14-22-30 0-16 8-26 22-22Z" fill="${palette.clothDark}" stroke="#1a1024" stroke-width="3"/><circle cx="12" cy="116" r="6" fill="${palette.trim}"/>`
    : '';
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a4c"/><stop offset="1" stop-color="#191024"/></linearGradient>
      <linearGradient id="cloak" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${palette.clothLight}"/><stop offset="1" stop-color="${palette.clothDark}"/></linearGradient>
      <radialGradient id="halo" cx="50%" cy="50%" r="62%"><stop offset="0" stop-color="${palette.clothLight}" stop-opacity="0.42"/><stop offset="1" stop-color="#120c1c" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="128" height="128" fill="url(#wall)"/>
    <path d="M8 118V44C8 22 32 8 64 8s56 14 56 36v74Z" fill="#241733" stroke="#6a4a5c" stroke-width="3"/>
    <path d="M18 118V48c0-13 20-24 46-24s46 11 46 24v70Z" fill="#2e1c40"/>
    <rect width="128" height="128" fill="url(#halo)"/>
    <g transform="translate(-4 -3) scale(1.13)">
      <path d="M12 150c4-26 14-42 30-48l18-6 18 6c16 6 26 22 30 48Z" fill="url(#cloak)" stroke="#1a1024" stroke-width="3"/>
      <path d="M40 106 52 150M80 106 68 150M32 126l56 4" stroke="${palette.clothDark}" stroke-width="3" opacity="0.7"/>
      <path d="M28 150c2-18 10-30 22-34l10-3 10 3c12 4 20 16 22 34Z" fill="${palette.cloth}" stroke="#1a1024" stroke-width="2"/>
      <path d="M44 112h32l-4 38H48Z" fill="${palette.steel}" stroke="#1a1024" stroke-width="2"/>
      <path d="M48 118h24M48 130h24M60 112v38" stroke="${palette.steelShade}" stroke-width="2"/>
      <path d="M34 106 44 96 44 114Z" fill="${palette.steel}" stroke="#1a1024" stroke-width="2"/>
      <path d="M86 106 76 96 76 114Z" fill="${palette.steel}" stroke="#1a1024" stroke-width="2"/>
      <rect x="50" y="88" width="20" height="16" rx="5" fill="${palette.skin}"/>
      <path d="M34 46c0-14 8-24 26-24s26 10 26 24v22c0 18-12 30-26 30S34 86 34 68Z" fill="${palette.skin}" stroke="#1a1024" stroke-width="3"/>
      <path d="M34 62c4 2 8 2 12-2M86 62c-4 2-8 2-12-2" stroke="#00000044" stroke-width="4"/>
      ${face}
      ${headgear}
      ${shield}
      ${weapon}
      <path d="M42 78h36" stroke="${palette.trim}" stroke-width="3" opacity="0.55"/>
    </g>
    <rect x="3" y="3" width="122" height="122" fill="none" stroke="${palette.trim}" stroke-width="2" opacity="0.55"/>
    <path d="M3 24 15 3 3 3M125 24 113 3h12M3 104l12 21H3M125 104l-12 21h12" fill="${palette.trim}" opacity="0.7"/>
  </svg>`)}`;
}

/** Framed ability glyph: the plate is decoration, the number of uses is printed from the snapshot. */
export function abilityIcon(healing: boolean): string {
  const glyph = healing
    ? '<path d="M29 14h12v15h15v12H41v15H29V41H14V29h15Z" fill="#e0bff7" stroke="#fbe9c0" stroke-width="2"/>'
      + '<circle cx="19" cy="18" r="2.5" fill="#fff6dc"/><circle cx="46" cy="45" r="2" fill="#fff6dc"/>'
    : '<path d="m46 8 12 3 1 12-26 26-11-11Z" fill="#ece2c8" stroke="#fff9e8" stroke-width="2"/>'
      + '<path d="m20 38 11 11M9 49l8 8" stroke="#e6b45c" stroke-width="6"/>'
      + '<path d="m46 8 12 3 1 12-6-9Z" fill="#fff9e8" opacity="0.7"/>';
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="7" fill="#1b0f26"/>
    <rect x="2" y="2" width="60" height="60" rx="6" fill="#4a245f" stroke="#c39a6a" stroke-width="2"/>
    <rect x="6" y="6" width="52" height="52" rx="4" fill="none" stroke="#8d6aa6" stroke-width="1"/>
    <path d="M6 6h10M6 6v10M58 6H48M58 6v10M6 58h10M6 58V48M58 58H48M58 58V48" stroke="#f0d094" stroke-width="2"/>
    ${glyph}
  </svg>`)}`;
}
