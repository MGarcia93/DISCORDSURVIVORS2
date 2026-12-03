import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  CINEMATIC_EXPRESSIONS, CINEMATIC_GRID, cinematicPortrait, expressionFrame,
} from '../web/cinematicPortraits.js';

interface SheetJson {
  readonly frames: Record<string, { readonly frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } }>;
  readonly meta: { readonly size: { readonly w: number; readonly h: number } };
}

const CHARACTERS = ['negro', 'jhony', 'papafrita', 'papasito', 'solago', 'warrior', 'maxi_blanco', 'tomi'] as const;

function sheetOf(character: string): SheetJson {
  const path = fileURLToPath(new URL(`../web/assets/portraits/cinematic/${character}/portraits.json`, import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8')) as SheetJson;
}

describe('cinematic portrait sheets', () => {
  it('declares the twelve expressions on the same 4x3 grid for every character', () => {
    for (const character of CHARACTERS) {
      const sheet = sheetOf(character);
      expect(Object.keys(sheet.frames)).toEqual([...CINEMATIC_EXPRESSIONS]);
      expect(sheet.meta.size).toEqual({ w: CINEMATIC_GRID.cell * CINEMATIC_GRID.columns,
        h: CINEMATIC_GRID.cell * CINEMATIC_GRID.rows });
      for (const expression of CINEMATIC_EXPRESSIONS) {
        const frame = sheet.frames[expression]!.frame;
        const expected = expressionFrame(expression);
        expect({ x: frame.x, y: frame.y }).toEqual({ x: expected.column * CINEMATIC_GRID.cell,
          y: expected.row * CINEMATIC_GRID.cell });
        expect({ w: frame.w, h: frame.h }).toEqual({ w: CINEMATIC_GRID.cell, h: CINEMATIC_GRID.cell });
      }
    }
  });

  it('maps existing characters and leaves missing artwork text-only', () => {
    for (const [label, character] of [['Negro', 'negro'], ['Maxi Blanco', 'maxi_blanco'],
      ['Jhony', 'jhony'], ['Papafrita', 'papafrita'], ['Papasito', 'papasito'],
      ['Solago', 'solago'], ['Warrior', 'warrior'], ['Tomi', 'tomi'], ['Tomy', 'tomi']]) {
      expect(cinematicPortrait(label!, 'talking')?.character).toBe(character);
    }
    expect(cinematicPortrait('Negro')?.sheet).toContain('cinematic/negro');
    expect(cinematicPortrait('Tomy')?.sheet).toContain('cinematic/tomi');
    for (const label of ['Maxi', 'Goblin', 'Klarg', 'Glasstaff', '']) {
      expect(cinematicPortrait(label, 'angry')).toBeNull();
    }
  });

  it('uses the authored expression and defaults legacy lines to neutral', () => {
    for (const expression of CINEMATIC_EXPRESSIONS) {
      expect(cinematicPortrait('Negro', expression)?.expression).toBe(expression);
    }
    expect(cinematicPortrait('Negro')?.expression).toBe('neutral');
  });

  it('crops the frame for the authored expression', () => {
    const portrait = cinematicPortrait('Jhony', 'confused');
    expect(portrait?.expression).toBe('confused');
    expect(portrait?.frame).toEqual({ column: 1, row: 2 });
  });
});
