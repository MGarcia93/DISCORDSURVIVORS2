/**
 * Procedural pixel-art battle sprites in the approved tactical-combat reference style.
 *
 * Every state is generated as a crisp SVG data URI, so the game needs no bitmap export and the
 * artwork scales without quality loss. This module is presentation only: it carries no combat
 * rules, statistics or target legality.
 */

export type SpriteState = 'idle' | 'selected' | 'prepare' | 'attack' | 'hurt' | 'dead';

export const SPRITE_STATES: readonly SpriteState[] = [
  'idle', 'selected', 'prepare', 'attack', 'hurt', 'dead',
];

export interface SpritePalette {
  readonly outline: string;
  readonly cloak: string;
  readonly cloakLight: string;
  readonly cloakDark: string;
  readonly hood: string;
  readonly hoodLight: string;
  readonly skin: string;
  readonly skinShade: string;
  readonly hair: string;
  readonly hairShade: string;
  readonly glass: string;
  readonly leather: string;
  readonly leatherDark: string;
  readonly wood: string;
  readonly woodDark: string;
  readonly glow: string;
  readonly glowCore: string;
  readonly boot: string;
  readonly bootDark: string;
  readonly trim: string;
}

/** Reference palette: violet-hooded caster with glasses, leather pack and a glowing staff. */
export const MAGE_PALETTE: SpritePalette = {
  outline: '#1a1024',
  cloak: '#7a4bb5',
  cloakLight: '#a06fe0',
  cloakDark: '#4c2a7a',
  hood: '#6b3fa0',
  hoodLight: '#9a6bd0',
  skin: '#f2c9a0',
  skinShade: '#c99a72',
  hair: '#d8cfe6',
  hairShade: '#a89cbd',
  glass: '#2a2233',
  leather: '#8a5a33',
  leatherDark: '#5a381c',
  wood: '#7a4a24',
  woodDark: '#4a2a10',
  glow: '#b46cff',
  glowCore: '#f2dcff',
  boot: '#4a3a52',
  bootDark: '#2e2336',
  trim: '#e0b45c',
};

function backpack(p: SpritePalette): string {
  return `<g>
    <rect x="6" y="34" width="11" height="17" rx="2" fill="${p.leather}" stroke="${p.outline}" stroke-width="1.5"/>
    <rect x="7" y="36" width="9" height="4" fill="${p.leatherDark}"/>
    <rect x="8" y="42" width="7" height="8" rx="2" fill="${p.glow}" stroke="${p.outline}" stroke-width="1"/>
    <rect x="9" y="43" width="5" height="3" fill="${p.glowCore}"/>
  </g>`;
}

function staff(p: SpritePalette): string {
  return `<g>
    <rect x="51" y="10" width="3" height="58" fill="${p.wood}"/>
    <rect x="51" y="10" width="1" height="58" fill="${p.woodDark}" opacity="0.8"/>
    <circle cx="52.5" cy="9" r="7" fill="${p.glow}" opacity="0.22"/>
    <circle cx="52.5" cy="9" r="4.2" fill="${p.glow}"/>
    <circle cx="52.5" cy="9" r="1.8" fill="${p.glowCore}"/>
  </g>`;
}

function body(p: SpritePalette): string {
  return `<g>
    <rect x="22" y="60" width="8" height="14" fill="${p.boot}" stroke="${p.outline}" stroke-width="1.5"/>
    <rect x="34" y="60" width="8" height="14" fill="${p.boot}" stroke="${p.outline}" stroke-width="1.5"/>
    <rect x="22" y="60" width="8" height="4" fill="${p.bootDark}"/>
    <rect x="34" y="60" width="8" height="4" fill="${p.bootDark}"/>

    <polygon points="23,30 41,30 48,63 16,63" fill="${p.cloak}" stroke="${p.outline}" stroke-width="2"/>
    <polygon points="24,31 33,31 36,61 22,61" fill="${p.cloakLight}" opacity="0.7"/>
    <polygon points="37,31 41,31 45,61 38,61" fill="${p.cloakDark}" opacity="0.6"/>
    <polygon points="16,61 48,61 47,64 17,64" fill="${p.trim}"/>

    <rect x="22" y="42" width="20" height="4" fill="${p.leatherDark}"/>
    <rect x="30" y="41" width="4" height="6" fill="${p.trim}"/>

    <rect x="16" y="32" width="7" height="17" rx="2" fill="${p.cloakDark}"/>
    <rect x="41" y="32" width="7" height="17" rx="2" fill="${p.cloak}"/>
    <rect x="15" y="47" width="7" height="6" rx="1" fill="${p.skin}"/>
    <rect x="44" y="42" width="6" height="6" rx="1" fill="${p.skin}"/>

    <polygon points="20,14 44,14 48,26 42,35 22,35 16,26" fill="${p.hood}" stroke="${p.outline}" stroke-width="2"/>
    <polygon points="22,16 32,16 28,33 20,26" fill="${p.hoodLight}" opacity="0.75"/>

    <rect x="25" y="20" width="16" height="12" fill="${p.skin}"/>
    <rect x="25" y="20" width="16" height="3" fill="${p.skinShade}" opacity="0.45"/>
    <rect x="26" y="23" width="6" height="4" fill="${p.glass}"/>
    <rect x="34" y="23" width="6" height="4" fill="${p.glass}"/>
    <rect x="32" y="24" width="2" height="2" fill="${p.glass}"/>
    <rect x="27" y="24" width="2" height="1" fill="${p.glowCore}" opacity="0.7"/>

    <rect x="21" y="15" width="20" height="4" fill="${p.hair}"/>
    <rect x="21" y="15" width="5" height="9" fill="${p.hair}"/>
    <rect x="37" y="15" width="4" height="8" fill="${p.hairShade}"/>

    <polygon points="39,14 46,5 48,17" fill="${p.hood}" stroke="${p.outline}" stroke-width="1.5"/>
  </g>`;
}

interface Pose {
  readonly whole: string;
  readonly staff: string;
  readonly showStaff: boolean;
  readonly extra: (p: SpritePalette) => string;
}

const POSES: Record<SpriteState, Pose> = {
  idle: { whole: '', staff: '', showStaff: true, extra: () => '' },
  selected: {
    whole: '', staff: '', showStaff: true,
    extra: (p) => `<ellipse cx="32" cy="78" rx="19" ry="5" fill="${p.glow}" opacity="0.25"/>
      <ellipse cx="32" cy="78" rx="16" ry="4" fill="none" stroke="${p.glow}" stroke-width="2"/>
      <ellipse cx="32" cy="78" rx="13" ry="2.5" fill="none" stroke="${p.glowCore}" stroke-width="1" opacity="0.8"/>`,
  },
  prepare: {
    whole: 'rotate(-4 32 78)', staff: 'translate(-5 -4) rotate(-24 52 9)', showStaff: true,
    extra: (p) => `<circle cx="46" cy="4" r="1.7" fill="${p.glowCore}"/>
      <circle cx="58" cy="2" r="1.2" fill="${p.glow}"/>
      <circle cx="13" cy="44" r="1.4" fill="${p.glow}"/>
      <circle cx="48" cy="14" r="1" fill="${p.glowCore}" opacity="0.8"/>`,
  },
  attack: {
    whole: 'translate(6 1) rotate(-7 32 78)', staff: 'translate(-21 -15) rotate(-74 52 9)', showStaff: true,
    extra: (p) => `<path d="M49 14C74 24 74 54 49 64C63 46 63 32 49 14Z" fill="${p.glow}" opacity="0.35"/>
      <path d="M53 20C70 28 70 50 53 58C62 44 62 34 53 20Z" fill="${p.glow}" opacity="0.8"/>
      <path d="M56 26C66 32 66 46 56 52C60 42 60 36 56 26Z" fill="${p.glowCore}" opacity="0.9"/>`,
  },
  hurt: {
    whole: 'translate(-4 1) rotate(11 32 78)', staff: 'rotate(9 52 9)', showStaff: true,
    extra: (p) => `<path d="M50 10 56 4 53 12 60 10 54 18" fill="none" stroke="#ffd75e" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M12 20 7 14 11 22 4 21" fill="none" stroke="#ffd75e" stroke-width="2" stroke-linejoin="round"/>
      <path d="M22 12 26 6" stroke="${p.glowCore}" stroke-width="2" opacity="0.8"/>`,
  },
  dead: {
    whole: 'translate(10 12) rotate(-90 32 58)', staff: '', showStaff: false,
    extra: (p) => `<rect x="10" y="70" width="34" height="3" fill="${p.wood}"/>
      <rect x="10" y="70" width="34" height="1" fill="${p.woodDark}" opacity="0.8"/>
      <circle cx="47" cy="71.5" r="4" fill="${p.glow}" opacity="0.85"/>
      <circle cx="47" cy="71.5" r="1.8" fill="${p.glowCore}"/>`,
  },
};

/**
 * Build one sprite state as an inline SVG data URI.
 * Unknown values fall back to `idle` so a bad presentation input never breaks rendering.
 */
export function spriteArt(state: SpriteState, palette: SpritePalette = MAGE_PALETTE): string {
  const pose = POSES[state] ?? POSES.idle;
  const p = palette;
  const shadow = state === 'dead'
    ? `<ellipse cx="34" cy="74" rx="26" ry="3" fill="#0a0612" opacity="0.5"/>`
    : `<ellipse cx="32" cy="77" rx="15" ry="3.5" fill="#0a0612" opacity="0.55"/>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 92" shape-rendering="crispEdges">
    <g transform="translate(8 6)">
      ${shadow}
      <g transform="${pose.whole}">
        ${backpack(p)}
        ${pose.showStaff ? `<g transform="${pose.staff}">${staff(p)}</g>` : ''}
        ${body(p)}
      </g>
      ${pose.extra(p)}
    </g>
  </svg>`)}`;
}
