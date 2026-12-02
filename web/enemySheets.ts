/**
 * Enemy sprite sheets (Cragmaw goblins) with the same grid descriptor as the allies.
 * Enemies have no back view: they always face the party.
 */
import guerreroSheet from './assets/sprites/enemies/guerrero/sheet.png';
import guerreroMap from './assets/sprites/enemies/guerrero/map.json' with { type: 'json' };
import arqueroSheet from './assets/sprites/enemies/arquero/sheet.png';
import arqueroMap from './assets/sprites/enemies/arquero/map.json' with { type: 'json' };
import guardiaSheet from './assets/sprites/enemies/guardia/sheet.png';
import guardiaMap from './assets/sprites/enemies/guardia/map.json' with { type: 'json' };
import type { CharacterSheet } from './characterSheets.js';

const VARIANTS: readonly CharacterSheet[] = [
  { image: guerreroSheet, map: guerreroMap as CharacterSheet['map'] },
  { image: arqueroSheet, map: arqueroMap as CharacterSheet['map'] },
  { image: guardiaSheet, map: guardiaMap as CharacterSheet['map'] },
];

export const ENEMY_SHEET_VARIANTS = VARIANTS.length;

export function enemySheet(variant: number): CharacterSheet | null {
  return VARIANTS[Math.abs(variant) % VARIANTS.length] ?? null;
}
