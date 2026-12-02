import { describe, expect, it } from 'vitest';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { documents, loaders } from '../src/story/chapters/c2/catalog.js';
import { isDialogueExpression } from '../src/narrative/dialogueExpression.js';

const catalog = createStoryCatalog(loaders);

async function dialogue() {
  const chapter = await Promise.all(documents.map((entry) => catalog.load(entry.id)));
  return chapter.flatMap((document) => document.blocks.filter((block) => block.kind === 'dialogue'));
}

describe('Chapter 2 authored dialogue expressions', () => {
  it('gives all 1,295 lines valid editable expressions, including Tomi and speaking NPCs', async () => {
    const blocks = await dialogue();
    expect(blocks).toHaveLength(1295);
    expect(blocks.some((block) => block.speaker?.id === 'narrator.tomi')).toBe(true);
    expect(blocks.some((block) => block.speaker?.id.startsWith('speaker.'))).toBe(true);
    expect(blocks.some((block) => block.speaker?.label === 'Nothic')).toBe(true);
    expect(blocks.some((block) => block.speaker?.label === 'Bugbear')).toBe(true);
    for (const block of blocks) expect(isDialogueExpression(block.expression), block.id).toBe(true);
  });

  it('distinguishes calm questions, teasing, laughter and genuine frustration in context', async () => {
    const blocks = new Map((await dialogue()).map((block) => [block.id, block]));
    const examples = [
      ['c2.s1.step1.b0008', 'Bueno, después de varios días de viaje, finalmente llegan a Phandalin. Un pequeño pueblo minero que...', 'talking'],
      ['c2.s1.step1.b0010', '¿Hay posada?', 'talking'],
      ['c2.s1.step1.b0024', 'JAJAJA, ya te conoce.', 'laughing'],
      ['c2.s1.step2.b0028', 'Preguntale si quiere una PSP o un monitor.', 'smug'],
      ['c2.s1.step2.b0030', '¡Callate la boca!', 'angry'],
      ['c2.s1.step2.b0050', 'Si se llevan ese lote, les hago el precio que hablamos. Si cambian lo que llevan, tengo que hacer otra cuenta.', 'talking'],
      ['c2.s1.step3.b0130', 'La concha de tu madre, Maxi...', 'angry'],
      ['c2.s3.step4.b0039', 'Pero ni siquiera conoce... Dragon Ball...', 'smug'],
      ['c2.s3.step4.b0159', 'Jujuy, ura.', 'neutral'],
      ['c2.s3.step6.b0071', '¿Los chicos pueden caminar?', 'talking'],
      ['c2.s3.step6.b0073', 'Sí. Quiero sacarlos de acá cuanto antes.', 'uncomfortable'],
      ['c2.s4.step3.b0017', 'Si quiere escapar, tiene que llegar a una salida. No hace falta correrle atrás todo el tiempo.', 'thinking'],
      ['c2.s4.step5.b0193', '¿Puedo decir algo?', 'uncomfortable'],
    ] as const;
    for (const [id, text, expression] of examples) {
      expect(blocks.get(id)?.text, id).toBe(text);
      expect(blocks.get(id)?.expression, id).toBe(expression);
    }
  });
});
