/** Node-only initial scaffold. Never run automatically over reviewed authored modules. */
import { createHash } from 'node:crypto';
import type { StoryBlock, StoryDocument } from './storyContract.js';

const members: Record<string, string> = {
  Negro: 'member.negro', 'El Negro': 'member.negro', 'Maxi Negro': 'member.negro',
  Maxi: 'member.maxi', 'Maxi Blanco': 'member.maxi', Jhony: 'member.jhony',
  Papafrita: 'member.papafrita', Papasito: 'member.papasito', Solago: 'member.solago',
  Warrior: 'member.warrior', Tomi: 'narrator.tomi', Tomy: 'narrator.tomi',
};

export function createStorySource(input: {
  id: string; path: string; text: string; kind: StoryDocument['kind'];
}): StoryDocument {
  const lines = input.text.split('\n');
  const blocks: StoryBlock[] = lines.map((line, index) => {
    const block: StoryBlock = { id: `${input.id}.b${String(index + 1).padStart(4, '0')}`,
      kind: 'text', startLine: index + 1, lines: [line] };
    const dialogue = line.match(/^\*\*([^*]+?):\*\*\s?(.*)$/);
    if (!line.trim()) block.kind = 'blank';
    else if (/^#{1,6}\s/.test(line)) block.kind = 'heading';
    else if (/^---+\s*$/.test(line)) block.kind = 'separator';
    else if (dialogue && dialogue[2]?.trim() && dialogue[1] !== 'SISTEMA') {
      const label = dialogue[1]!;
      const slug = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      block.kind = 'dialogue';
      block.speaker = { id: members[label] ?? `speaker.${slug || 'unknown'}`, label };
      block.text = dialogue[2]!;
    } else if (line.startsWith('>') || /^\*\*SISTEMA/.test(line)) block.kind = 'system';
    else if (line.startsWith('*') && !line.startsWith('**')) block.kind = 'direction';
    return block;
  });
  return { schemaVersion: 1, id: input.id, kind: input.kind,
    title: lines.find((line) => /^#\s/.test(line))?.replace(/^#\s+/, '').trim() ?? input.id,
    source: { path: input.path, sha256: createHash('sha256').update(input.text).digest('hex'), lineCount: lines.length },
    blocks, cues: [], issues: [] };
}
