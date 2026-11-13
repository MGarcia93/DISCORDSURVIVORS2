import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import prototype from '../data/prototype/console.json' with { type: 'json' };
import { loadCombatFile, saveCombatFile } from '../src/persistence/combatFiles.js';
import { loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  beginCombatTurn, useContentAbility, exportCombatSnapshot } from '../src/index.js';
import type { ConditionResult, CombatSnapshot } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function snapshot(): CombatSnapshot {
  const content = value(loadContent(JSON.stringify(prototype)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  const combat = value(beginCombatTurn(value(createConditionCombat(encounter, value(createRandomState(2))))));
  return { schemaVersion: 1, content, combat, uses: value(createAbilityUses(encounter)) };
}
const dirs: string[] = [];
async function dir() { const path = await mkdtemp(join(tmpdir(), 'combat-save-')); dirs.push(path); return path; }
afterEach(async () => { for (const path of dirs.splice(0)) await rm(path, { recursive: true, force: true }); });

describe('combat save files', () => {
  it('saves/loads exact open-turn state and reproduces the next action without mutating input', async () => {
    const root = await dir(), path = join(root, 'slot.json'), state = snapshot();
    const before = JSON.stringify(state);
    expect((await saveCombatFile(path, state)).ok).toBe(true);
    const restored = value(await loadCombatFile(path));
    expect(restored).toEqual(state);
    const command = { abilityId: 'test-strike', targetId: 'enemy-1' };
    expect(useContentAbility(restored.content, restored.combat, restored.uses, command))
      .toEqual(useContentAbility(state.content, state.combat, state.uses, command));
    expect(JSON.stringify(state)).toBe(before);
    expect(await readdir(root)).toEqual(['slot.json']);
  });
  it('refuses existing files and symlinks without altering their bytes or referents', async () => {
    const root = await dir(), path = join(root, 'original.json');
    await writeFile(path, 'original bytes');
    for (const name of ['original.json', 'alias.json', 'dangling.json']) {
      if (name !== 'original.json') await symlink(name === 'alias.json' ? path : join(root, 'missing'), join(root, name));
      expect(await saveCombatFile(join(root, name), snapshot())).toMatchObject({ ok: false, error: { code: 'save-exists' } });
      expect(await readFile(path, 'utf8')).toBe('original bytes');
    }
    expect((await readdir(root)).sort()).toEqual(['alias.json', 'dangling.json', 'original.json']);
  });
  it('rejects corrupt or unsupported saves and leaves all existing data unchanged', async () => {
    const root = await dir(), path = join(root, 'bad.json');
    for (const data of ['{', JSON.stringify({ schemaVersion: 99 }), '{}']) {
      await writeFile(path, data);
      expect((await loadCombatFile(path)).ok).toBe(false);
      expect(await readFile(path, 'utf8')).toBe(data);
    }
  });
  it('rejects invalid snapshots before creating any destination or temporary file', async () => {
    const root = await dir(), state = snapshot();
    state.combat.encounter.combatants[0]!.hp = Number.NaN;
    expect((await saveCombatFile(join(root, 'bad.json'), state)).ok).toBe(false);
    expect(await readdir(root)).toEqual([]);
  });
  it('reports unavailable paths without creating directories or changing an existing save', async () => {
    const root = await dir();
    expect(await loadCombatFile(join(root, 'missing'))).toMatchObject({ ok: false, error: { code: 'load-failed' } });
    expect(await saveCombatFile(join(root, 'missing', 'slot.json'), snapshot())).toMatchObject({ ok: false, error: { code: 'save-failed' } });
    expect(await readdir(root)).toEqual([]);
  });
  it('publishes one complete save when two calls request the same new destination', async () => {
    const root = await dir(), path = join(root, 'slot.json'), state = snapshot();
    const results = await Promise.all([saveCombatFile(path, state), saveCombatFile(path, state)]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toMatchObject([{ ok: false, error: { code: 'save-exists' } }]);
    expect(await readFile(path, 'utf8')).toBe(value(exportCombatSnapshot(state.content, state.combat, state.uses)));
    expect(await readdir(root)).toEqual(['slot.json']);
  });
  it('publishes exactly one distinct snapshot under heavy competition', async () => {
    const root = await dir(), path = join(root, 'race.json');
    const states = Array.from({ length: 32 }, (_, index) => {
      const state = snapshot();
      return { ...state, combat: { ...state.combat, random: value(createRandomState(index + 1)) } };
    });
    const results = await Promise.all(states.map((state) => saveCombatFile(path, state)));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toHaveLength(31);
    for (const result of results) if (!result.ok) expect(result.error.code).toBe('save-exists');
    const winner = states[results.findIndex((result) => result.ok)]!;
    expect(await readFile(path, 'utf8')).toBe(value(exportCombatSnapshot(winner.content, winner.combat, winner.uses)));
    expect(value(await loadCombatFile(path))).toEqual(winner);
    expect(await readdir(root)).toEqual(['race.json']);
  });
  it('refuses an existing directory and preserves its contents', async () => {
    const root = await dir();
    await writeFile(join(root, 'marker'), 'preserve me');
    expect(await saveCombatFile(root, snapshot())).toMatchObject({ ok: false, error: { code: 'save-exists' } });
    expect(await readdir(root)).toEqual(['marker']);
    expect(await readFile(join(root, 'marker'), 'utf8')).toBe('preserve me');
  });
});
