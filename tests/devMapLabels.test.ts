import { expect, test } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { encounterLabel, encounterOrder, mapPresentation, sharedEncounterAliases, storyMapLabels } from '../web/dev/mapLabels.js';

test('all 50 story numbers match the briefs and existing encounter identities', () => {
  const brief = readFileSync('odd/design/story-map-layouts.md', 'utf8');
  const expected = [...brief.matchAll(/^### M(\d+) —[^\n]*\n(?:(?!###)[\s\S])*?\*\*Encuentro:\*\* `([^`]+)`/gm)]
    .map(match => [Number(match[1]), match[2]]);
  expect(storyMapLabels.map(([number, id]) => [number, id])).toEqual(expected);
  expect(storyMapLabels.map(([number]) => number)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
  const encounters = readdirSync('data/encounters').filter(file => file.endsWith('.json'))
    .flatMap(file => JSON.parse(readFileSync(`data/encounters/${file}`, 'utf8')) as { id: string }[]);
  expect([...storyMapLabels.map(([, id]) => id), ...Object.keys(sharedEncounterAliases)].sort())
    .toEqual(encounters.filter(entry => /^c\d+-/.test(entry.id)).map(entry => entry.id).sort());
});

test('shared maps retain every associated number rather than inventing separate geometry', () => {
  expect(mapPresentation('c2.village-street', [{ id: 'c2-s1-street' }, { id: 'c2-s1-redbrands' }]))
    .toEqual({ label: '11 / 12 — Phandalin (compartido)', order: 11 });
  expect(encounterLabel('c1-s2-guards')).toBe('07 — Entrada de Cragmaw');
  expect(encounterOrder('c1-s2-guards')).toBe(7);
});

test('unnumbered development maps and unknown encounters retain their technical labels', () => {
  expect(mapPresentation('dev.climbable-building', []))
    .toEqual({ label: 'dev.climbable-building', order: Infinity });
  expect(encounterLabel('future-encounter')).toBe('future-encounter');
  expect(encounterOrder('future-encounter')).toBe(Infinity);
});
