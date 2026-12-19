import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const MAP_PATH = /^data\/maps\/([a-z0-9-]+)\/([a-z0-9-]+)\.json$/;
const ENCOUNTER_PATH = /^data\/encounters\/([a-z0-9-]+)\.json$/;
const KEBAB = /^[a-z][a-z0-9-]*$/;
const MAX_BODY = 4 * 1024 * 1024;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isInt = (value: unknown, minimum = 0): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum;

function validateTile(value: unknown, path: string): string | null {
  if (!isRecord(value)) return `${path} must be an object`;
  if (!isText(value.material)) return `${path}.material must be a non-empty string`;
  if (!isInt(value.elevation)) return `${path}.elevation must be a non-negative integer`;
  if (typeof value.blocked !== 'boolean') return `${path}.blocked must be boolean`;
  if (typeof value.blocksSight !== 'boolean') return `${path}.blocksSight must be boolean`;
  if (value.prop !== undefined && !isText(value.prop)) return `${path}.prop must be a non-empty string`;
  if (value.material === 'void' &&
    (!value.blocked || value.blocksSight || value.elevation !== 0 || value.prop !== undefined)) {
    return `${path} void tile has invalid fields`;
  }
  return null;
}

function validateImageMap(value: unknown): string | null {
  if (!isRecord(value)) return 'map.imageMap must be an object';
  if (!isText(value.image)) return 'map.imageMap.image is required';
  for (const key of ['reference', 'diamond', 'origin'] as const) {
    const pair = value[key];
    if (!isRecord(pair)) return `map.imageMap.${key} must be an object`;
    const fields = key === 'origin' ? ['x', 'y'] : ['width', 'height'];
    for (const field of fields) {
      const number = pair[field];
      if (typeof number !== 'number' || !Number.isFinite(number)) return `map.imageMap.${key}.${field} must be finite`;
      if (key !== 'origin' && number <= 0) return `map.imageMap.${key}.${field} must be positive`;
    }
  }
  if (value.heightStep !== undefined && (typeof value.heightStep !== 'number' || !Number.isFinite(value.heightStep) || value.heightStep < 0)) {
    return 'map.imageMap.heightStep must be a non-negative finite number';
  }
  return null;
}

export function validateMapForSave(relativePath: string, data: unknown): string | null {
  const match = MAP_PATH.exec(relativePath);
  if (!match) return `Map path is not an allowed data/maps path: ${relativePath}`;
  const [, chapter, name] = match;
  if (!isRecord(data)) return `${relativePath} must contain an object`;
  if (data.schemaVersion !== 1) return `${relativePath}.schemaVersion must be 1`;
  if (data.id !== `${chapter}.${name}`) return `${relativePath}.id must be ${chapter}.${name}`;
  if (!isText(data.tileset)) return `${relativePath}.tileset is required`;
  if (data.maxStep !== undefined && !isInt(data.maxStep)) return `${relativePath}.maxStep must be a non-negative integer`;
  const rows = data.rows;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 512) return `${relativePath}.rows must be a non-empty array`;
  if (!rows.every((row) => typeof row === 'string' && row.length > 0 && row.length <= 512)) {
    return `${relativePath}.rows entries must be non-empty strings`;
  }
  const width = (rows[0] as string).length;
  if (rows.some((row) => (row as string).length !== width)) return `${relativePath}.rows must be rectangular`;
  if (!isRecord(data.legend) || Object.keys(data.legend).length === 0) return `${relativePath}.legend must be a non-empty object`;
  for (const [symbol, tile] of Object.entries(data.legend)) {
    if (symbol.length !== 1) return `${relativePath}.legend has a multi-character symbol`;
    const error = validateTile(tile, `${relativePath}.legend[${symbol}]`);
    if (error) return error;
  }
  for (const [y, row] of rows.entries()) {
    for (const [x, symbol] of Array.from(row as string).entries()) {
      if (!Object.hasOwn(data.legend, symbol)) return `${relativePath}.rows[${y}][${x}] uses unknown legend symbol ${symbol}`;
    }
  }
  if (!Object.hasOwn(data, 'imageMap')) return `${relativePath} is not an image map`;
  const imageError = validateImageMap(data.imageMap);
  if (imageError) return `${relativePath}.${imageError}`;
  if (data.props !== undefined && !Array.isArray(data.props)) return `${relativePath}.props must be an array`;
  if (data.ambience !== undefined) {
    if (!Array.isArray(data.ambience) || !data.ambience.every((entry) => isText(entry) && /^[a-z][a-z0-9-]*$/.test(entry))) {
      return `${relativePath}.ambience must be kebab-case strings`;
    }
  }
  return null;
}

export function validateEncounterFileForSave(relativePath: string, data: unknown): string | null {
  if (!ENCOUNTER_PATH.test(relativePath)) return `Encounter path is not an allowed data/encounters path: ${relativePath}`;
  if (!Array.isArray(data)) return `${relativePath} must contain an array of encounters`;
  for (const [index, encounter] of data.entries()) {
    const path = `${relativePath}[${index}]`;
    if (!isRecord(encounter)) return `${path} must be an object`;
    if (!isText(encounter.id) || !KEBAB.test(encounter.id)) return `${path}.id must be a kebab-case id`;
    if (!isText(encounter.mapId) || !/^[a-z0-9]+\.[a-z0-9-]+$/.test(encounter.mapId)) return `${path}.mapId is invalid`;
    if (!Array.isArray(encounter.combatants) || encounter.combatants.length === 0) return `${path}.combatants must be a non-empty array`;
    const ids = new Set<string>();
    const positions = new Set<string>();
    const cells = new Set<string>();
    for (const [unitIndex, unit] of encounter.combatants.entries()) {
      const unitPath = `${path}.combatants[${unitIndex}]`;
      if (!isRecord(unit)) return `${unitPath} must be an object`;
      if (!isText(unit.id) || !KEBAB.test(unit.id)) return `${unitPath}.id must be a kebab-case id`;
      if (ids.has(unit.id)) return `${unitPath}.id duplicates ${unit.id}`;
      ids.add(unit.id);
      if (!isText(unit.actorId)) return `${unitPath}.actorId is required`;
      if (unit.side !== 'ally' && unit.side !== 'enemy') return `${unitPath}.side must be ally or enemy`;
      if (!isInt(unit.position) || unit.position > 3) return `${unitPath}.position must be 0..3`;
      const positionKey = `${unit.side}:${unit.position}`;
      if (positions.has(positionKey)) return `${unitPath}.position duplicates ${positionKey}`;
      positions.add(positionKey);
      if (!isRecord(unit.cell) || !isInt(unit.cell.x) || !isInt(unit.cell.y)) return `${unitPath}.cell must have non-negative integer x,y`;
      const cellKey = `${unit.cell.x},${unit.cell.y}`;
      if (cells.has(cellKey)) return `${unitPath}.cell duplicates ${cellKey}`;
      cells.add(cellKey);
      if (!isInt(unit.elevation)) return `${unitPath}.elevation must be a non-negative integer`;
    }
  }
  return null;
}

function readBody(request: import('node:http').IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('Request body is too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

export function saveMapEditorPayload(repoRoot: string, payload: unknown): { saved: string[] } {
  if (!isRecord(payload) || !Array.isArray(payload.files) || payload.files.length === 0) {
    throw new Error('Expected a non-empty files array');
  }
  if (payload.files.length > 20) throw new Error('Too many files in one save');
  const writes: { path: string; absolute: string; data: unknown }[] = [];
  const seen = new Set<string>();
  for (const entry of payload.files) {
    if (!isRecord(entry) || !isText(entry.path)) throw new Error('Each saved file needs a path');
    const path = entry.path.replaceAll('\\', '/');
    if (seen.has(path)) throw new Error(`Duplicate file in save: ${path}`);
    seen.add(path);
    const isMap = MAP_PATH.test(path);
    const isEncounter = ENCOUNTER_PATH.test(path);
    if (!isMap && !isEncounter) throw new Error(`Path is not allowed for map editor saves: ${path}`);
    const error = isMap ? validateMapForSave(path, entry.data) : validateEncounterFileForSave(path, entry.data);
    if (error) throw new Error(error);
    const absolute = resolve(repoRoot, path);
    if (!absolute.startsWith(`${resolve(repoRoot)}/`)) throw new Error(`Path escapes repository: ${path}`);
    writes.push({ path, absolute, data: entry.data });
  }
  for (const write of writes) {
    writeFileSync(write.absolute, `${JSON.stringify(write.data, null, 2)}\n`, 'utf8');
  }
  return { saved: writes.map((write) => write.path) };
}

/** Dev-only endpoint: the map editor saves edited JSON files back into the repository. */
export function mapEditorSavePlugin(): Plugin {
  return {
    name: 'map-editor-save',
    configureServer(server) {
      const repoRoot = resolve(server.config.root, '..');
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== '/__dev/map-editor/save') return next();
        if (request.method !== 'POST') {
          response.statusCode = 405;
          response.setHeader('Content-Type', 'application/json');
          response.end(JSON.stringify({ ok: false, error: 'POST required' }));
          return;
        }
        void (async () => {
          try {
            const raw = await readBody(request);
            const payload = JSON.parse(raw) as unknown;
            const result = saveMapEditorPayload(repoRoot, payload);
            response.statusCode = 200;
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify({ ok: true, ...result }));
          } catch (error) {
            response.statusCode = 400;
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }));
          }
        })();
      });
    },
  };
}
