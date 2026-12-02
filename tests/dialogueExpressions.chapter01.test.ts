import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loaders as chapterLoaders } from '../src/story/chapters/c1/catalog.js';
import { loaders as globalLoaders } from '../src/story/chapters/global/catalog.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { validateStoryDocument, type StoryDocument } from '../src/story/storyContract.js';
import { isDialogueExpression } from '../src/narrative/dialogueExpression.js';

const documents: StoryDocument[] = [];
beforeAll(async () => {
  const loaders = { ...chapterLoaders, ...globalLoaders };
  const catalog = createStoryCatalog(loaders);
  for (const id of Object.keys(loaders)) documents.push(await catalog.load(id));
});

describe('chapter 1 and global authored dialogue expressions', () => {
  it('annotates every dialogue, including narrator, creatures and source metadata blocks', () => {
    const dialogue = documents.flatMap((document) => document.blocks.filter((block) => block.kind === 'dialogue'));
    expect(dialogue).toHaveLength(574);
    for (const block of dialogue) expect(isDialogueExpression(block.expression), block.id).toBe(true);
    for (const speakerId of ['narrator.tomi', 'speaker.goblin', 'speaker.klarg']) {
      const spoken = dialogue.filter((block) => block.speaker?.id === speakerId);
      expect(spoken.length, speakerId).toBeGreaterThan(0);
      for (const block of spoken) expect(isDialogueExpression(block.expression), block.id).toBe(true);
    }
    expect(dialogue.filter((block) => block.id.startsWith('c1.'))).toHaveLength(555);
    expect(dialogue.filter((block) => block.id.startsWith('global.'))).toHaveLength(19);
  });

  it.each([
    ['c1.s1.step1.b0007', 'talking', 'Bueno, se encuentran viajando en una carreta con provisiones hacia Phandalin. Fueron contratados por un enano llamado Gundren Rockseeker para entregar...'],
    ['c1.s1.step1.b0047', 'shouting', '¡¿ME DEJAN TERMINAR DE HABLAR?!'],
    ['c1.s3.step3.b0031', 'angry', '¡Alto! ¡Si se acercan, el humano muere!'],
    ['c1.s3.step5.b0123', 'confused', '¡¿QUÉ ES ESTE OLOR?!'],
    ['c1.s3.step5.b0127', 'laughing', 'JAJAJA, ¡LO ESTÁ FUMIGANDO!'],
    ['global.first-death.b0033', 'surprised', '¿Qué?'],
    ['global.first-death.b0057', 'angry', 'Maxi, no me rompas las pelotas.'],
  ])('keeps the contextual performance and approved text of %s', (id, expression, text) => {
    const block = documents.flatMap((document) => document.blocks).find((entry) => entry.id === id);
    expect(block).toMatchObject({ id, kind: 'dialogue', expression, text });
  });

  it('preserves exact source reconstruction and hashes through the public contract', () => {
    expect(documents).toHaveLength(23);
    for (const document of documents) {
      expect(validateStoryDocument(document).errors, document.id).toEqual([]);
      const source = readFileSync(document.source.path, 'utf8');
      expect(document.blocks.flatMap((block) => block.lines).join('\n')).toBe(source);
      expect(document.source.sha256).toBe(createHash('sha256').update(source).digest('hex'));
    }
  });
});
