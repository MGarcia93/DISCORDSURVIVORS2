import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  CINEMATIC_EXPRESSIONS, CINEMATIC_GRID, cinematicPortrait, expressionForLine, expressionFrame,
} from '../web/cinematicPortraits.js';

interface SheetJson {
  readonly frames: Record<string, { readonly frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number } }>;
  readonly meta: { readonly size: { readonly w: number; readonly h: number } };
}

const CHARACTERS = ['negro', 'jhony', 'papafrita', 'papasito', 'solago', 'warrior', 'maxi_blanco'] as const;

function sheetOf(character: string): SheetJson {
  const path = fileURLToPath(new URL(`../web/assets/portraits/cinematic/${character}/portraits.json`, import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8')) as SheetJson;
}

describe('cinematic portrait sheets', () => {
  it('declares the twelve expressions on the same 4x3 grid for every character', () => {
    for (const character of CHARACTERS) {
      const sheet = sheetOf(character);
      expect(Object.keys(sheet.frames)).toEqual([...CINEMATIC_EXPRESSIONS]);
      expect(sheet.meta.size).toEqual({
        w: CINEMATIC_GRID.cell * CINEMATIC_GRID.columns,
        h: CINEMATIC_GRID.cell * CINEMATIC_GRID.rows,
      });
      for (const expression of CINEMATIC_EXPRESSIONS) {
        const frame = sheet.frames[expression]!.frame;
        const expected = expressionFrame(expression);
        expect({ x: frame.x, y: frame.y }).toEqual({
          x: expected.column * CINEMATIC_GRID.cell,
          y: expected.row * CINEMATIC_GRID.cell,
        });
        expect({ w: frame.w, h: frame.h }).toEqual({ w: CINEMATIC_GRID.cell, h: CINEMATIC_GRID.cell });
      }
    }
  });

  it('maps the shipped sheets to their characters and leaves unrouted speakers text-only', () => {
    const negro = cinematicPortrait('Negro', 'Hola.');
    expect(negro?.character).toBe('negro');
    expect(negro?.sheet).toContain('cinematic/negro');
    expect(cinematicPortrait('Maxi Blanco', 'Hola.')?.character).toBe('maxi_blanco');
    expect(cinematicPortrait('Papasito', 'Hola.')?.character).toBe('papasito');
    expect(cinematicPortrait('Solago', 'Hola.')?.character).toBe('solago');
    expect(cinematicPortrait('Warrior', 'Hola.')?.character).toBe('warrior');
    for (const label of ['Maxi', 'Tomy', 'Glasstaff', '']) {
      expect(cinematicPortrait(label, 'Hola.')).toBeNull();
    }
  });

  it('infers the expression from what the line actually carries', () => {
    const cases: ReadonlyArray<readonly [string, string]> = [
      ['JAJAJA, bueno, arrancá.', 'laughing'],
      ['¡POR ESO NOS DEJASTE TIRADOS!', 'shouting'],
      ['¡¿QUÉ DECÍS, PELOTUDO?!', 'shouting'],
      ['¡Pero si ya estaba listo cuando entré!', 'angry'],
      ['¿Qué?', 'confused'],
      ['¿¡Imposible!?', 'surprised'],
      ['Igual, pará, porque me acuerdo que estábamos peleando...', 'thinking'],
      ['Ah, ok, mala mía.', 'talking'],
      ['No es por ahí, flaco.', 'talking'],
      ['zzz', 'sleeping'],
    ];
    for (const [line, expression] of cases) expect(expressionForLine(line)).toBe(expression);
    // "durmiendo" as a word is narrated speech, not a sleeping beat.
    expect(expressionForLine('¡NO ESTOY DURMIENDO!')).toBe('shouting');
  });

  it('crops the frame for the inferred expression', () => {
    const portrait = cinematicPortrait('Jhony', '¿Qué?');
    expect(portrait?.expression).toBe('confused');
    expect(portrait?.frame).toEqual({ column: 1, row: 2 });
  });
});
