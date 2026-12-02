import { describe, expect, it } from 'vitest';
import { DIALOGUE_EXPRESSIONS } from '../src/narrative/dialogueExpression.js';
import { loaders } from '../src/story/chapters/c3/catalog.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';

const catalog = createStoryCatalog(loaders);

describe('Chapter 3 authored dialogue expressions', () => {
  it('explicitly annotates every dialogue, including the DM and speaking creatures', async () => {
    const speakers = new Set<string>();
    let count = 0;
    for (const id of Object.keys(loaders)) {
      const document = await catalog.load(id);
      for (const block of document.blocks) {
        if (block.kind !== 'dialogue') continue;
        count += 1;
        speakers.add(block.speaker!.id);
        expect(DIALOGUE_EXPRESSIONS, block.id).toContain(block.expression);
      }
    }
    expect(count).toBe(1829);
    expect(speakers.has('narrator.tomi')).toBe(true);
    expect(speakers.size).toBe(67);
    for (const speaker of ['speaker.gog', 'speaker.venomfang', 'speaker.enviado', 'speaker.reidoth', 'speaker.tomy-narracion']) {
      expect(speakers.has(speaker), speaker).toBe(true);
    }
  });

  it.each([
    ['c3.s1.step1', 'b0012', 'Después de lo que ocurrió con la Marca Roja, Phandalin está un poco más tranquila. Pasan la noche en la posada y, a la mañana siguiente, tienen que decidir cómo continuar.', 'talking'],
    ['c3.s1.step2', 'b0040', '¡NO HABLAN ASÍ! ¡ESTAMOS EN LA COSTA DE LA ESPADA, NO EN EL CONURBANO!', 'shouting'],
    ['c3.s1.step2', 'b0163', 'Esperen... Por favor, no nos maten.', 'uncomfortable'],
    ['c3.s1.step3', 'b0102', 'Las raíces, Maxi. ¿Nunca viste una planta?', 'smug'],
    ['c3.s1.step3', 'b0193', 'Eso esperamos.', 'uncomfortable'],
    ['c3.s1.step5', 'b0106', 'Que está cobrando demasiado. Si baja el precio, por lo menos gana algo.', 'talking'],
    ['c3.s2.step5', 'b0025', 'Ya recibió una oferta generosa.', 'bored'],
    ['c3.s3a.step4', 'b0129', 'Una decisión bastante inteligente. No esperaba eso de ustedes.', 'smug'],
    ['c3.s3a.step4', 'b0205', '¡INSOLENTES! ¡LES ENSEÑARÉ A TEMERME!', 'shouting'],
    ['c3.s3b.step3', 'b0083', 'Gog no entender.', 'confused'],
    ['c3.s4.step2', 'b0271', 'Pero estoy de descanso.', 'bored'],
  ])('preserves contextual delivery and original text for %s.%s', async (documentId, suffix, text, expression) => {
    const document = await catalog.load(documentId);
    const block = document.blocks.find((entry) => entry.id === `${documentId}.${suffix}`);
    expect(block?.kind).toBe('dialogue');
    if (block?.kind !== 'dialogue') throw new Error('Missing dialogue');
    expect(block.text).toBe(text);
    expect(block.expression).toBe(expression);
  });
});
