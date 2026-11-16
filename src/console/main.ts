import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { createEncounter } from '../combat/createEncounter.js';
import { createConditionCombat } from '../combat/conditionCombat.js';
import { createRandomState } from '../combat/random.js';
import { createAbilityUses, contentAbilityLimits } from '../combat/abilityUses.js';
import { loadContent } from '../content/loadContent.js';
import type { ConditionResult } from '../combat/conditionCombat.js';
import { CONSOLE_HELP, runCombatConsole } from './runCombatConsole.js';
import type { CombatSnapshot } from '../combat/combatSnapshot.js';
import { loadCombatFile, saveCombatFile } from '../persistence/combatFiles.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(`${result.error.code} (${result.error.path}): ${result.error.message}`);
  return result.value;
}
async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, content: { type: 'string' },
    encounter: { type: 'string' }, seed: { type: 'string' },
    load: { type: 'string' }, save: { type: 'string' },
  } });
  if (values.help) {
    console.log('Usage: npm run play -- [--content <json-path>] [--encounter <id>] [--seed <1..4294967295>] [--load <path>] [--save <new-path>]');
    console.log('Defaults: noncanonical console fixture, test-4v2, seed 1. Quit/EOF pauses without saving.');
    console.log('--load restores exact combat; cannot be combined with --content, --encounter or --seed. --save writes on exit; existing paths are never overwritten.');
    console.log(CONSOLE_HELP);
    return;
  }
  let snapshot: CombatSnapshot;
  if (values.load !== undefined) {
    if (values.content !== undefined || values.encounter !== undefined || values.seed !== undefined) {
      throw new Error('--load cannot be combined with --content, --encounter or --seed');
    }
    snapshot = value(await loadCombatFile(values.load));
  } else {
    if (values.seed !== undefined && !/^[0-9]+$/.test(values.seed)) throw new Error('Seed must be a positive uint32 integer');
    const random = value(createRandomState(Number(values.seed ?? '1')));
    const path = values.content ?? new URL('../../data/prototype/console.json', import.meta.url);
    const content = value(loadContent(await readFile(path, 'utf8')));
    const encounter = value(createEncounter(content, values.encounter ?? 'test-4v2'));
    snapshot = { schemaVersion: 1, content,
      combat: value(createConditionCombat(encounter, random)), uses: value(createAbilityUses(encounter, contentAbilityLimits(content))) };
  }
  // Create the iterator immediately: piped lines can otherwise arrive before the consumer subscribes.
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const iterator = lines[Symbol.asyncIterator]();
  try {
    const result = await runCombatConsole(snapshot, {
      readLine: async () => { const line = await iterator.next(); return line.done ? undefined : line.value; },
      writeLine: (line) => console.log(values.save !== undefined && line === 'Paused. No save file written.'
        ? 'Paused.' : line),
    });
    if (values.save !== undefined) {
      value(await saveCombatFile(values.save, result.snapshot));
      console.log(`Saved: ${values.save}`);
    }
    if (result.outcome === 'blocked') process.exitCode = 1;
  } finally { lines.close(); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
