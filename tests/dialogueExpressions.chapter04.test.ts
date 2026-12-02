import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DIALOGUE_EXPRESSIONS } from '../src/narrative/dialogueExpression.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { documents, loaders } from '../src/story/chapters/c4/catalog.js';

const catalog = createStoryCatalog(loaders);
async function loadAll() {
  return Promise.all(documents.map(({ id }) => catalog.load(id)));
}

describe('Chapter 4 authored dialogue expressions', () => {
  it('explicitly annotates all 874 dialogue blocks, including the DM and creatures', async () => {
    const loaded = await loadAll();
    const dialogue = loaded.flatMap((document) => document.blocks).filter((block) => block.kind === 'dialogue');
    expect(dialogue).toHaveLength(874);
    for (const block of dialogue) {
      expect(block, block.id).toHaveProperty('expression');
      expect(DIALOGUE_EXPRESSIONS, block.id).toContain(block.expression);
    }
    for (const label of ['Tomy', 'Bugbear', 'Calavera llameante', 'Mormesk', 'Espectador', 'Nezznar', 'Nundro']) {
      expect(dialogue.some((block) => block.speaker?.label === label), label).toBe(true);
    }
  });

  it.each([
    ['c4.s1.step1.b0035', '¡Y BUENO, AGUA!', 'shouting'],
    ['c4.s1.step2.b0125', '¿Cómo que se divide en dos?', 'surprised'],
    ['c4.s1.step3.b0121', '¡JAJAJAJA, TE ESTÁ CHUPANDO LA SANGRE!', 'laughing'],
    ['c4.s2.step2.b0065', '¡¿QUÉ?!', 'confused'],
    ['c4.s2.step3.b0043', 'Autorización no reconocida.', 'neutral'],
    ['c4.s2.step3.b0110', 'JAJAJA, y bueno, les habían avisado que era peligrosa.', 'laughing'],
    ['c4.s2.step4.b0069', '¡SILENCIO!', 'shouting'],
    ['c4.s2.step5.b0095', '¿Mi servicio... terminó?', 'confused'],
    ['c4.s3.step1.b0219', 'Qué conmovedor.', 'smug'],
    ['c4.s3.step1.b0243', 'Cuidado con lo que dicen. Todavía podríamos llegar a un acuerdo.', 'angry'],
    ['c4.s3.step2.b0197', '¡Aparten a ese enano de mí!', 'uncomfortable'],
    ['c4.s3.step2.b0227', 'No... No puede ser...', 'surprised'],
    ['c4.s3.step3.b0031', 'Tharden...', 'uncomfortable'],
    ['c4.s3.step3.b0224', 'Y bueno, alguien lo tenía que terminar.', 'smug'],
    ['c4.s3.step3.b0274', 'Ya me arrepentí de preguntar.', 'bored'],
  ])('preserves contextual expression and original text for %s', async (id, text, expression) => {
    const block = (await loadAll()).flatMap((document) => document.blocks).find((entry) => entry.id === id);
    expect(block).toMatchObject({ kind: 'dialogue', text, expression });
  });

  it('reconstructs the unchanged original source bytes and hashes', async () => {
    for (const document of await loadAll()) {
      const bytes = document.blocks.flatMap((block) => block.lines).join('\n');
      expect(bytes).toBe(readFileSync(document.source.path, 'utf8'));
      expect(bytes.split('\n')).toHaveLength(document.source.lineCount);
      expect(createHash('sha256').update(bytes, 'utf8').digest('hex')).toBe(document.source.sha256);
    }
  });
});
