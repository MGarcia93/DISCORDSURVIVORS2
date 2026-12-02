import { describe, expect, it } from 'vitest';
import { validateStoryDocument } from '../src/story/storyContract.js';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import { narrativeContext, narrativeFixtures } from '../web/narrative/fixtures.js';
import opening from '../src/story/chapters/c1/s1-step1.js';
import { loadStoryStageFixture } from '../web/app/fixtures.js';
import { loadFirstDeathScene } from '../src/integration/firstDeathScene.js';
import firstDeath from '../src/story/chapters/global/global-first-death.js';

const fixture = narrativeFixtures[0]!;

describe('authored expressions', () => {
  it('accepts expression metadata without changing source text or hashes', () => {
    const document = structuredClone(opening);
    const block = document.blocks.find((entry) => entry.kind === 'dialogue')!;
    Object.assign(block, { expression: 'smug' });
    expect(validateStoryDocument(document).ok).toBe(true);
    Object.assign(block, { expression: 'invented' });
    expect(validateStoryDocument(document).ok).toBe(false);
  });

  it('preserves explicit expressions for lines and selected variants', () => {
    const scene = { ...fixture.scene, steps: [
      { kind: 'line', id: 'expression.line', speakerId: fixture.scene.cast[0]!.id, text: '¡¿JAJAJA?!', expression: 'bored' },
      { kind: 'variant', id: 'expression.variant', variants: [
        { speakerId: fixture.scene.cast[0]!.id, text: '...', expression: 'angry' },
      ] },
    ] };
    const opened = createNarrativePlayer().open(scene as typeof fixture.scene, narrativeContext(fixture, 'full'));
    expect(opened.ok).toBe(true);
    if (!opened.ok) throw new Error(opened.message);
    expect(opened.value.view().line).toMatchObject({ text: '¡¿JAJAJA?!', expression: 'bored' });
    opened.value.advance();
    expect(opened.value.view().line).toMatchObject({ text: '...', expression: 'angry' });
    const invalid = { ...scene, steps: [{ ...scene.steps[0], expression: 'invented' }] };
    expect(validateNarrativeScene(invalid).ok).toBe(false);
  });

  it('forwards authored expressions through both live scene adapters', async () => {
    const storyFixture = await loadStoryStageFixture();
    const scenes = [await storyFixture.loadScene!('c1.s1.step1.event'), await loadFirstDeathScene()];
    const blocks = [...opening.blocks, ...firstDeath.blocks];
    for (const scene of scenes) {
      let checked = 0;
      for (const step of scene.steps) {
        const block = blocks.find((entry) => entry.id === step.id && entry.kind === 'dialogue');
        if (!block || step.kind !== 'line') continue;
        expect(step.text).toBe(block.text);
        expect(step.expression, step.id).toBe(block.expression);
        checked++;
      }
      expect(checked).toBeGreaterThan(0);
    }
  });
});
