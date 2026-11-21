import { describe, expect, it } from 'vitest';
import { createStorySource } from '../src/story/storySource.js';
import { validateStoryDocument } from '../src/story/storyContract.js';

describe('story source scaffolding', () => {
  it('preserves Spanish source bytes and distinguishes speaker identities', () => {
    const text = '# Escena\n\n**Negro:** ¿Vamos?\n**Maxi Blanco:** Sí.\n*Se acerca.*\n> Regla\n---\n';
    const doc = createStorySource({ id: 'test.scene', path: 'context/histories/test.md', text, kind: 'step' });
    expect(doc.blocks.map((b) => b.lines.join('\n')).join('\n')).toBe(text);
    expect(doc.blocks.map((b) => b.kind)).toEqual(['heading', 'blank', 'dialogue', 'dialogue', 'direction', 'system', 'separator', 'blank']);
    expect(doc.blocks[2]?.speaker?.id).toBe('member.negro');
    expect(doc.blocks[3]?.speaker?.id).toBe('member.maxi');
    expect(validateStoryDocument(doc).errors).toEqual([]);
    expect(doc.cues).toEqual([]);
  });
  it('keeps CRLF, missing trailing newline and non-dialogue labels intact', () => {
    for (const text of ['# Test\r\n**Tomy:** Hola.\r\n', '# Test\n**SISTEMA:**\n> Nota']) {
      const doc = createStorySource({ id: 'test.scene', path: 'context/histories/test.md', text, kind: 'global-scene' });
      expect(doc.blocks.flatMap((b) => b.lines).join('\n')).toBe(text);
      expect(validateStoryDocument(doc).ok).toBe(true);
    }
  });
});
