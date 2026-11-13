import type { CombatSnapshot } from '../combat/combatSnapshot.js';
import type { ConditionResult } from '../combat/conditionCombat.js';
import { exportCombatSnapshot, importCombatSnapshot } from '../combat/combatSnapshot.js';
import { link, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

function failure(code: string, path: string, error: unknown): ConditionResult<never> {
  return { ok: false, error: { code, path, message: error instanceof Error ? error.message : String(error) } };
}
export async function loadCombatFile(path: string): Promise<ConditionResult<CombatSnapshot>> {
  try { return importCombatSnapshot(await readFile(path, 'utf8')); }
  catch (error) { return failure('load-failed', path, error); }
}

/** Publish a complete new save only. link() atomically refuses existing names, including symlinks. */
export async function saveCombatFile(path: string, snapshot: CombatSnapshot): Promise<ConditionResult<null>> {
  const encoded = exportCombatSnapshot(snapshot.content, snapshot.combat, snapshot.uses);
  if (!encoded.ok) return encoded;
  let temporary: string | undefined;
  try {
    const destination = resolve(path);
    temporary = await mkdtemp(join(dirname(destination), '.survivors-save-'));
    const source = join(temporary, 'snapshot.json');
    await writeFile(source, encoded.value, { encoding: 'utf8', flag: 'wx', mode: 0o600, flush: true });
    await link(source, destination);
    return { ok: true, value: null };
  } catch (error) {
    const exists = error instanceof Error && 'code' in error && error.code === 'EEXIST';
    return failure(exists ? 'save-exists' : 'save-failed', path, error);
  } finally {
    // This directory was uniquely created by this call. Never remove the destination or the loaded file.
    if (temporary) await rm(temporary, { recursive: true, force: true });
  }
}
