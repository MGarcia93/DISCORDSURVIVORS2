import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

let scratch: string;
beforeAll(() => {
  scratch = mkdtempSync(join(tmpdir(), 'survivors-console-'));
  execFileSync(resolve('node_modules/.bin/tsc'), ['-p', 'tsconfig.build.json', '--outDir', join(scratch, 'dist')]);
  cpSync('data', join(scratch, 'data'), { recursive: true });
}, 20000);
afterAll(() => { if (scratch) rmSync(scratch, { recursive: true, force: true }); });
function run(args: string[], input = '') {
  return spawnSync(process.execPath, [join(scratch, 'dist/console/main.js'), ...args], { input, encoding: 'utf8' });
}
describe('play command', () => {
  it('offers help and rejects unknown flags, positionals and invalid seeds', () => {
    const help = run(['--help']);
    expect(help.status).toBe(0);
    expect(help.stdout).toContain('--content');
    expect(help.stdout).toContain('--encounter');
    expect(help.stdout).toContain('--seed');
    expect(help.stdout).toContain('rescue <target-id>');
    for (const args of [['--unknown'], ['surprise'], ['--seed', '0'], ['--seed', '1.5'], ['--seed', 'abc']]) {
      const result = run(args);
      expect(result.status).toBe(1);
      expect(result.stderr).not.toBe('');
      expect(result.stdout).not.toContain('Turn:');
    }
  });
  it('retains piped input across automatic turns and pauses cleanly on quit or EOF', () => {
    const result = run(['--seed', '2'], 'pass\npass\npass\npass\nquit\n');
    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('enemy-1 uses test-strike');
    expect(result.stdout).toContain('enemy-2 uses test-strike');
    expect(result.stdout).toContain('Paused. No save file written.');
    const eof = run([]);
    expect(eof.status).toBe(0);
    expect(eof.stdout).toContain('Turn: ally-1');
  });
  it('completes a real 4-vs-2 fight deterministically through the compiled process', () => {
    const script = Array.from({ length: 80 }, () => 'use test-strike enemy-1\nuse test-strike enemy-2\n').join('');
    const first = run(['--seed', '2'], script);
    const second = run(['--seed', '2'], script);
    expect(first.status).toBe(0);
    expect(first.stderr).toBe('');
    expect(first.stdout).toContain('Outcome: victory');
    expect(first.stdout.match(/Outcome: victory/g)).toHaveLength(1);
    expect(second.stdout).toBe(first.stdout);
  });
  it('reports bad content or encounter on stderr with a nonzero exit', () => {
    expect(run(['--content', '/no/such/combat.json']).status).toBe(1);
    const result = run(['--encounter', 'missing']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Unknown encounter');
  });
  it('saves on pause and resumes in a fresh process without resetting combat', () => {
    const first = join(scratch, 'first.json'), resumed = join(scratch, 'resumed.json'), uninterrupted = join(scratch, 'whole.json');
    const commands = ['use test-strike enemy-1', 'pass', 'pass', 'pass', 'pass'];
    expect(run(['--seed', '2', '--save', first], commands.slice(0, 2).join('\n') + '\nquit\n').status).toBe(0);
    const saved = readFileSync(first, 'utf8');
    expect(run(['--load', first, '--save', resumed], commands.slice(2).join('\n') + '\nquit\n').status).toBe(0);
    expect(run(['--seed', '2', '--save', uninterrupted], commands.join('\n') + '\nquit\n').status).toBe(0);
    expect(JSON.parse(readFileSync(resumed, 'utf8'))).toEqual(JSON.parse(readFileSync(uninterrupted, 'utf8')));
    expect(readFileSync(first, 'utf8')).toBe(saved);
  });
  it('rejects overwrites and conflicting load options, preserving original bytes', () => {
    const path = join(scratch, 'protected.json');
    expect(run(['--save', path], 'quit\n').status).toBe(0);
    const before = readFileSync(path, 'utf8');
    const overwrite = run(['--load', path, '--save', path], 'quit\n');
    expect(overwrite.status).toBe(1);
    expect(overwrite.stderr).toContain('save-exists');
    expect(readFileSync(path, 'utf8')).toBe(before);
    for (const option of ['--seed', '--content', '--encounter']) {
      const result = run(['--load', path, option, '1'], 'quit\n');
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('cannot be combined');
      expect(result.stdout).not.toContain('Turn:');
    }
    const bad = join(scratch, 'corrupt.json');
    writeFileSync(bad, '{');
    expect(run(['--load', bad]).status).toBe(1);
    expect(readFileSync(bad, 'utf8')).toBe('{');
  });
});
