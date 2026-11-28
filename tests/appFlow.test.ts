import { describe, expect, test } from 'vitest';
import { activityScreen, resultMessage } from '../web/app/flow.js';
import { appFixtures } from '../web/app/fixtures.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';

describe('application shell routing', () => {
  test('maps supported activity kinds to a screen and leaves special unimplemented', () => {
    expect(activityScreen('event')).toBe('dialogue');
    expect(activityScreen('combat')).toBe('battle');
    expect(activityScreen('boss')).toBe('battle');
    expect(activityScreen('rest')).toBe('rest');
    expect(activityScreen('special')).toBeNull();
  });

  test('reports an honest defeat result before other phases', () => {
    expect(resultMessage('defeated', 'defeat')).toEqual({ title: 'Defeat',
      detail: 'Run ended — the defeat dialogue is not authored yet.' });
    expect(resultMessage('defeated', null)).toMatchObject({ title: 'Defeat' });
    expect(resultMessage('ready', 'victory')).toEqual({ title: 'Victory',
      detail: 'Return to the map to continue.' });
    expect(resultMessage('completed', 'victory')).toEqual({ title: 'Campaign complete',
      detail: 'The fixture campaign is finished.' });
  });
});

describe('application fixtures', () => {
  test('both compatible fixtures validate and follow the same circuit shape', () => {
    expect(appFixtures.map((fixture) => fixture.id)).toEqual(['app-a', 'app-b']);
    for (const fixture of appFixtures) {
      const created = createCampaign(fixture.definition, fixture.references, { instanceId: `${fixture.id}-run` });
      expect(created.ok).toBe(true);
      const steps = fixture.definition.chapters.flatMap((chapter) => chapter.stages.flatMap((stage) => stage.steps));
      expect(steps.map((step) => step.type)).toEqual(['event', 'combat', 'event']);
      expect(steps.map((step) => step.type === 'event' ? step.eventId
        : step.type === 'combat' || step.type === 'boss' ? step.encounterId : 'other')).toEqual([
        `${fixture.id}.scene.briefing`, 'test-4v2', `${fixture.id}.scene.debrief`]);
      for (const step of steps) {
        if (step.type !== 'event') continue;
        const scene = fixture.scenes[step.eventId];
        expect(scene).toBeDefined();
        expect(validateNarrativeScene(scene)).toMatchObject({ ok: true, runtimeReady: false });
      }
      expect(fixture.label).not.toBe('');
    }
  });

  test('the debrief scene reacts to the committed route flag and offers no second choice', () => {
    for (const fixture of appFixtures) {
      const scene = fixture.scenes[`${fixture.id}.scene.debrief`]!;
      expect(scene.steps.some((step) => step.kind === 'choice')).toBe(false);
      const variant = scene.steps.find((step) => step.kind === 'variant');
      expect(variant?.kind).toBe('variant');
      if (variant?.kind !== 'variant') continue;
      expect(variant.variants).toHaveLength(2);
      expect(variant.variants[0]?.when?.({ ...fixture.context, flags: { route: 'ridge' } } as never)).toBe(true);
      expect(variant.variants[0]?.when?.({ ...fixture.context, flags: { route: 'road' } } as never)).toBe(false);
      expect(variant.variants[1]).not.toHaveProperty('when');
    }
  });

  test('fixtures share module logic and differ only in content identities and text', () => {
    const [first, second] = appFixtures;
    expect(first?.definition.chapters[0]?.title).not.toBe(second?.definition.chapters[0]?.title);
    expect(first?.scenes[`app-a.scene.debrief`]?.title).not.toBe(second?.scenes[`app-b.scene.debrief`]?.title);
    for (const fixture of appFixtures) {
      expect(Object.keys(fixture.scenes).sort()).toEqual([
        `${fixture.id}.scene.briefing`, `${fixture.id}.scene.debrief`]);
    }
  });
});
