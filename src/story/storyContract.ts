/** Authoring data only. This module never executes commands or imports combat. */
import { createHash } from 'node:crypto';
import { STORY_EVENTS, type StoryEvent, type StoryPredicate } from './storyTypes.js';

export type Scalar = string | number | boolean | null;
export type Condition = StoryPredicate | { op: 'pending'; issueId: string };
export type Binding = { status: 'pending'; issueId: string } | { status: 'specified'; key: string };
export type Target = { kind: 'block' | 'step' | 'stage'; id: string } | { kind: 'end' }
  | { kind: 'pending'; issueId: string };
export interface StoryBlock {
  id: string;
  kind: 'heading' | 'dialogue' | 'direction' | 'system' | 'text' | 'separator' | 'blank';
  startLine: number;
  lines: string[];
  speaker?: { id: string; label: string };
  text?: string;
}
export interface Issue {
  id: string;
  category: 'binding' | 'decision' | 'source-conflict';
  description: string;
  sourceBlocks: string[];
}
interface CueBase { id: string; sourceBlocks: string[]; when?: Condition; sequence?: string[] }
export interface Outcome { id: string; blocks: string[]; next?: Target; sequence?: string[] }
export type EffectCommand = 'setFlag' | 'recordChoice' | 'selectRoute' | 'grantReward' | 'exchangeInventory'
  | 'confirmRest' | 'markConsumed' | 'completeStep' | 'completeStage' | 'completeCampaign';
export type Cue = CueBase & (
  | { type: 'scene'; blocks: string[] }
  | { type: 'branch'; condition: Condition; thenBlocks: string[]; elseBlocks: string[]; thenSequence?: string[]; elseSequence?: string[] }
  | { type: 'choice'; options: (Outcome & { label: string; when?: Condition })[] }
  | { type: 'check'; skills: string[]; binding: Binding; outcomes: Outcome[] }
  | { type: 'activity'; activityType: 'combat' | 'boss' | 'rest' | 'shop' | 'exploration'; binding: Binding; outcomes?: Outcome[] }
  | { type: 'effect'; command: EffectCommand; parameters: Record<string, Scalar>; binding?: Binding }
  | { type: 'trigger'; event: StoryEvent['type']; condition?: Condition; blocks: string[];
      once: boolean; scope: 'campaign' | 'stage' | 'visit' | 'encounter'; binding?: Binding }
);
export interface StoryDocument {
  schemaVersion: 1;
  id: string;
  kind: 'step' | 'stage-index' | 'global-scene';
  title: string;
  source: { path: string; sha256: string; lineCount: number };
  blocks: StoryBlock[];
  cues: Cue[];
  issues: Issue[];
  entry?: string[];
}
export interface StoryValidation {
  ok: boolean;
  errors: string[];
  /** A valid authoring document is never proof of an implemented handler. */
  runtimeReady: false;
  pendingIssues: string[];
}

class InvalidStory extends Error {}
function fail(path: string, message: string): never { throw new InvalidStory(`${path}: ${message}`); }
function object(input: unknown, path: string, required: string[], optional: string[] = []): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(path, 'Expected object');
  const row = input as Record<string, unknown>;
  for (const key of required) if (!Object.hasOwn(row, key)) fail(`${path}.${key}`, 'Missing field');
  for (const key of Object.keys(row)) if (![...required, ...optional].includes(key)) fail(`${path}.${key}`, 'Unknown field');
  return row;
}
function string(input: unknown, path: string): string {
  if (typeof input !== 'string' || !input.trim()) fail(path, 'Expected nonempty string');
  return input;
}
function id(input: unknown, path: string): string {
  const result = string(input, path);
  if (!/^[a-zA-Z][a-zA-Z0-9_.-]*$/.test(result)) fail(path, 'Invalid stable ID');
  return result;
}
function array(input: unknown, path: string, minimum = 0): unknown[] {
  if (!Array.isArray(input) || input.length < minimum) fail(path, `Expected array with at least ${minimum} entries`);
  return input;
}
function enumeration(input: unknown, values: readonly string[], path: string): string {
  const result = string(input, path);
  if (!values.includes(result)) fail(path, 'Unsupported value');
  return result;
}
function scalar(input: unknown, path: string): Scalar {
  if (input === null || typeof input === 'string' || typeof input === 'boolean'
    || (typeof input === 'number' && Number.isFinite(input))) return input;
  return fail(path, 'Expected finite JSON scalar');
}
function unique(values: string[], path: string): void {
  if (new Set(values).size !== values.length) fail(path, 'Duplicate ID');
}

/** Validate structure, local semantic references and exact source-byte reconstruction. */
export function validateStoryDocument(input: unknown): StoryValidation {
  const pendingIssues: string[] = [];
  try {
    const doc = object(input, '$', ['schemaVersion', 'id', 'kind', 'title', 'source', 'blocks', 'cues', 'issues'], ['entry']);
    if (doc.schemaVersion !== 1) fail('$.schemaVersion', 'Unsupported story version');
    const documentId = id(doc.id, '$.id');
    enumeration(doc.kind, ['step', 'stage-index', 'global-scene'], '$.kind');
    string(doc.title, '$.title');
    const source = object(doc.source, '$.source', ['path', 'sha256', 'lineCount']);
    const path = string(source.path, '$.source.path');
    if (!path.startsWith('context/histories/') || !path.endsWith('.md') || path.includes('\\')
      || path.split('/').some((part) => part === '..' || part === '.' || part === '')) fail('$.source.path', 'Unsafe story path');
    if (typeof source.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(source.sha256)) fail('$.source.sha256', 'Expected SHA-256');
    const blocks = array(doc.blocks, '$.blocks', 1);
    const blockIds = new Set<string>();
    const allIds = new Set<string>([documentId]);
    const define = (value: unknown, at: string): string => {
      const key = id(value, at);
      if (!key.startsWith(`${documentId}.`) || allIds.has(key)) fail(at, 'Duplicate or unscoped ID');
      allIds.add(key); return key;
    };
    const reconstructed: string[] = [];
    for (const [index, entry] of blocks.entries()) {
      const at = `$.blocks[${index}]`;
      const block = object(entry, at, ['id', 'kind', 'startLine', 'lines'], ['speaker', 'text']);
      blockIds.add(define(block.id, `${at}.id`));
      const kind = enumeration(block.kind, ['heading', 'dialogue', 'direction', 'system', 'text', 'separator', 'blank'], `${at}.kind`);
      if (block.startLine !== reconstructed.length + 1) fail(`${at}.startLine`, 'Noncontiguous source coverage');
      const lines = array(block.lines, `${at}.lines`, 1);
      for (const line of lines) {
        if (typeof line !== 'string' || line.includes('\n')) fail(`${at}.lines`, 'Expected literal source lines without LF');
        reconstructed.push(line);
      }
      if (kind === 'dialogue') {
        const speaker = object(block.speaker, `${at}.speaker`, ['id', 'label']);
        id(speaker.id, `${at}.speaker.id`); string(speaker.label, `${at}.speaker.label`);
        string(block.text, `${at}.text`);
        const match = (lines[0] as string).match(/^\*\*([^*]+?):\*\*\s?(.*)$/);
        if (!match || match[1] !== speaker.label || [match[2], ...lines.slice(1)].join('\n') !== block.text) {
          fail(at, 'Dialogue label/text must match its original source');
        }
      } else if (Object.hasOwn(block, 'speaker') || Object.hasOwn(block, 'text')) fail(at, 'Only dialogue blocks carry extracted speaker/text');
    }
    if (source.lineCount !== reconstructed.length) fail('$.source.lineCount', 'Coverage differs from source line count');
    if (createHash('sha256').update(reconstructed.join('\n'), 'utf8').digest('hex') !== source.sha256) fail('$.source.sha256', 'Source bytes changed');
    const refs = (value: unknown, at: string, minimum = 0): void => {
      const values = array(value, at, minimum).map((v) => id(v, at)); unique(values, at);
      for (const key of values) if (!blockIds.has(key)) fail(at, `Unknown block ${key}`);
    };
    const issueIds = new Set<string>();
    for (const [index, entry] of array(doc.issues, '$.issues').entries()) {
      const at = `$.issues[${index}]`;
      const issue = object(entry, at, ['id', 'category', 'description', 'sourceBlocks']);
      const key = define(issue.id, `${at}.id`); issueIds.add(key); pendingIssues.push(key);
      enumeration(issue.category, ['binding', 'decision', 'source-conflict'], `${at}.category`);
      string(issue.description, `${at}.description`); refs(issue.sourceBlocks, `${at}.sourceBlocks`, 1);
    }
    const issueRef = (value: unknown, at: string): void => { if (!issueIds.has(id(value, at))) fail(at, 'Undeclared issue'); };
    const cues = array(doc.cues, '$.cues');
    const cueIds = new Set<string>();
    cues.forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') fail(`$.cues[${index}]`, 'Expected cue object');
      cueIds.add(define((entry as Record<string, unknown>).id, `$.cues[${index}].id`));
    });
    const graph = new Map<string, string[]>();
    let owner = '';
    const sequence = (value: unknown, at: string): void => {
      const entries = array(value, at).map((item) => id(item, at));
      for (const key of entries) if (!cueIds.has(key)) fail(at, `Unknown cue ${key}`);
      graph.set(owner, [...(graph.get(owner) ?? []), ...entries]);
    };
    if (Object.hasOwn(doc, 'entry')) sequence(doc.entry, '$.entry');
    const condition = (inputCondition: unknown, at: string): void => {
      // Authoring validation never executes trusted application callbacks.
      // Typechecking and behavior tests establish their synchronous boolean contract.
      if (typeof inputCondition === 'function') return;
      const row = object(inputCondition, at, ['op', 'issueId']);
      if (row.op !== 'pending') fail(at, 'Expected callback or explicit pending condition');
      issueRef(row.issueId, `${at}.issueId`);
    };
    const binding = (inputBinding: unknown, at: string): void => {
      if (!inputBinding || typeof inputBinding !== 'object') fail(at, 'Expected binding');
      const status = (inputBinding as Record<string, unknown>).status;
      if (status === 'pending') issueRef(object(inputBinding, at, ['status', 'issueId']).issueId, `${at}.issueId`);
      else if (status === 'specified') id(object(inputBinding, at, ['status', 'key']).key, `${at}.key`);
      else fail(at, 'Unknown binding status');
    };
    const target = (inputTarget: unknown, at: string): void => {
      if (!inputTarget || typeof inputTarget !== 'object') fail(at, 'Expected continuation');
      const kind = (inputTarget as Record<string, unknown>).kind;
      if (kind === 'end') object(inputTarget, at, ['kind']);
      else if (kind === 'pending') issueRef(object(inputTarget, at, ['kind', 'issueId']).issueId, `${at}.issueId`);
      else if (kind === 'block' || kind === 'step' || kind === 'stage') {
        const row = object(inputTarget, at, ['kind', 'id']); const key = id(row.id, `${at}.id`);
        if (kind === 'block' && !blockIds.has(key)) fail(at, 'Unknown local block target');
      } else fail(at, 'Unknown target kind');
    };
    const outcomes = (entries: unknown, at: string, choice: boolean, minimum: number): void => {
      const ids: string[] = [];
      for (const [index, entry] of array(entries, at, minimum).entries()) {
        const here = `${at}[${index}]`;
        const row = object(entry, here, choice ? ['id', 'label', 'blocks', 'next'] : ['id', 'blocks'], choice ? ['when', 'sequence'] : ['next', 'sequence']);
        ids.push(id(row.id, `${here}.id`)); refs(row.blocks, `${here}.blocks`);
        if (choice) string(row.label, `${here}.label`);
        if (Object.hasOwn(row, 'when')) condition(row.when, `${here}.when`);
        if (Object.hasOwn(row, 'next')) target(row.next, `${here}.next`);
        if (Object.hasOwn(row, 'sequence')) sequence(row.sequence, `${here}.sequence`);
      }
      unique(ids, at);
    };
    const commands: EffectCommand[] = ['setFlag', 'recordChoice', 'selectRoute', 'grantReward', 'exchangeInventory', 'confirmRest', 'markConsumed', 'completeStep', 'completeStage', 'completeCampaign'];
    for (const [index, entry] of cues.entries()) {
      const at = `$.cues[${index}]`;
      const raw = entry as Record<string, unknown>;
      owner = raw.id as string;
      const base = ['id', 'type', 'sourceBlocks'];
      const common = ['when', 'sequence'];
      refs(raw.sourceBlocks, `${at}.sourceBlocks`, 1);
      if (Object.hasOwn(raw, 'when')) condition(raw.when, `${at}.when`);
      if (Object.hasOwn(raw, 'sequence')) sequence(raw.sequence, `${at}.sequence`);
      if (raw.type === 'scene') {
        const row = object(raw, at, [...base, 'blocks'], common);
        refs(row.blocks, `${at}.blocks`, 1);
      } else if (raw.type === 'branch') {
        const row = object(raw, at, [...base, 'condition', 'thenBlocks', 'elseBlocks'], [...common, 'thenSequence', 'elseSequence']);
        condition(row.condition, `${at}.condition`); refs(row.thenBlocks, `${at}.thenBlocks`); refs(row.elseBlocks, `${at}.elseBlocks`);
        if (Object.hasOwn(row, 'thenSequence')) sequence(row.thenSequence, `${at}.thenSequence`);
        if (Object.hasOwn(row, 'elseSequence')) sequence(row.elseSequence, `${at}.elseSequence`);
      } else if (raw.type === 'choice') {
        const row = object(raw, at, [...base, 'options'], common); outcomes(row.options, `${at}.options`, true, 2);
      } else if (raw.type === 'check') {
        const row = object(raw, at, [...base, 'skills', 'binding', 'outcomes'], common);
        array(row.skills, `${at}.skills`, 1).forEach((s) => string(s, `${at}.skills`));
        binding(row.binding, `${at}.binding`); outcomes(row.outcomes, `${at}.outcomes`, false, 2);
      } else if (raw.type === 'activity') {
        const row = object(raw, at, [...base, 'activityType', 'binding'], [...common, 'outcomes']);
        enumeration(row.activityType, ['combat', 'boss', 'rest', 'shop', 'exploration'], `${at}.activityType`);
        binding(row.binding, `${at}.binding`);
        if (Object.hasOwn(row, 'outcomes')) outcomes(row.outcomes, `${at}.outcomes`, false, 1);
      } else if (raw.type === 'effect') {
        const row = object(raw, at, [...base, 'command', 'parameters'], [...common, 'binding']);
        enumeration(row.command, commands, `${at}.command`);
        if (!row.parameters || typeof row.parameters !== 'object' || Array.isArray(row.parameters)) fail(`${at}.parameters`, 'Expected parameter map');
        for (const [key, value] of Object.entries(row.parameters)) { id(key, `${at}.parameters`); scalar(value, `${at}.parameters.${key}`); }
        if (Object.hasOwn(row, 'binding')) binding(row.binding, `${at}.binding`);
      } else if (raw.type === 'trigger') {
        const row = object(raw, at, [...base, 'event', 'blocks', 'once', 'scope'], [...common, 'condition', 'binding']);
        enumeration(row.event, Object.keys(STORY_EVENTS), `${at}.event`); refs(row.blocks, `${at}.blocks`);
        enumeration(row.scope, ['campaign', 'stage', 'visit', 'encounter'], `${at}.scope`);
        if (typeof row.once !== 'boolean') fail(`${at}.once`, 'Expected boolean');
        if (Object.hasOwn(row, 'condition')) condition(row.condition, `${at}.condition`);
        if (Object.hasOwn(row, 'binding')) binding(row.binding, `${at}.binding`);
      } else fail(`${at}.type`, 'Unsupported cue type');
    }
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (key: string): void => {
      if (visiting.has(key)) fail('$.cues', 'Cyclic automatic sequence');
      if (visited.has(key)) return;
      visiting.add(key);
      for (const next of graph.get(key) ?? []) visit(next);
      visiting.delete(key); visited.add(key);
    };
    for (const key of cueIds) visit(key);
    return { ok: true, errors: [], runtimeReady: false, pendingIssues };
  } catch (error) {
    if (!(error instanceof InvalidStory)) throw error;
    return { ok: false, errors: [error.message], runtimeReady: false, pendingIssues };
  }
}
