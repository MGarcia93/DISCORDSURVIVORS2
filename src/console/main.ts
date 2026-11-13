import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { createEncounter } from '../combat/createEncounter.js';
import { createConditionCombat } from '../combat/conditionCombat.js';
import { createRandomState } from '../combat/random.js';
import { createAbilityUses } from '../combat/abilityUses.js';
import { loadContent } from '../content/loadContent.js';
import type { ConditionResult } from '../combat/conditionCombat.js';
import { CONSOLE_HELP, runCombatConsole } from './runCombatConsole.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(`${result.error.code} (${result.error.path}): ${result.error.message}`);
  return result.value;
}
async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, content: { type: 'string' },
    encounter: { type: 'string' }, seed: { type: 'string' },
  } });
  if (values.help) {
    console.log('Usage: npm run play -- [--content <json-path>] [--encounter <id>] [--seed <1..4294967295>]');
    console.log('Defaults: noncanonical console fixture, test-4v2, seed 1. Quit/EOF pauses without saving.');
    console.log(CONSOLE_HELP);
    return;
  }
  if (values.seed !== undefined && !/^[0-9]+$/.test(values.seed)) throw new Error('Seed must be a positive uint32 integer');
  const random = value(createRandomState(Number(values.seed ?? '1')));
  const path = values.content ?? new URL('../../data/prototype/console.json', import.meta.url);
  const content = value(loadContent(await readFile(path, 'utf8')));
  const encounter = value(createEncounter(content, values.encounter ?? 'test-4v2'));
  const snapshot = { schemaVersion: 1 as const, content,
    combat: value(createConditionCombat(encounter, random)), uses: value(createAbilityUses(encounter)) };
  // Create the iterator immediately: piped lines can otherwise arrive before the consumer subscribes.
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const iterator = lines[Symbol.asyncIterator]();
  try {
    const result = await runCombatConsole(snapshot, {
      readLine: async () => { const line = await iterator.next(); return line.done ? undefined : line.value; },
      writeLine: (line) => console.log(line),
    });
    if (result.outcome === 'blocked') process.exitCode = 1;
  } finally { lines.close(); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
