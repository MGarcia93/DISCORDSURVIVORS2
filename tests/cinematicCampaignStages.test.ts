import { describe, expect, it } from 'vitest';
import { createStage } from '../web/cinematic/stage.js';
import { drawSheetBody } from '../web/cinematic/ds2Bodies.js';
import { createNarrativeSession } from '../src/narrative/narrativeSession.js';
import { cinematicStages } from '../web/cinematic/prologueStage.js';
import { closingSpiderChamberStage, closingTunnelStage } from '../web/cinematic/campaignStages.js';
import { dialogueAssetUrls } from '../web/assets/manifest.js';
import { resolveSprite } from '../web/tactical/spriteRegistry.js';
import { storyCampaignFixture } from '../web/app/fixtures.js';

const cases = [
  {
    sceneId: 'c4.s1.step5.before',
    plan: closingTunnelStage,
    enemy: 'enemies/ghoul',
    moved: 'ghoul-1',
    restPoint: 'ghoul1-step',
    darkCue: 'c4.s1.step5.b0258',
  },
  {
    sceneId: 'c4.s2.step5.before',
    plan: closingSpiderChamberStage,
    enemy: 'enemies/giant-spider',
    moved: 'spider',
    restPoint: 'spider-hang',
    darkCue: 'c4.s2.step5.b0358',
  },
] as const;

describe('campaign closing cinematics', () => {
  it('registers both closing plans in the shared scene registry', () => {
    expect(cinematicStages['c4.s1.step5.before']).toBe(closingTunnelStage);
    expect(cinematicStages['c4.s2.step5.before']).toBe(closingSpiderChamberStage);
  });

  it.each(cases)('$sceneId keeps every cue on authored lines from its start line onward', async ({ sceneId, plan }) => {
    const scene = await storyCampaignFixture.loadScene!(sceneId);
    const lineIds = scene.steps.filter((step) => step.kind === 'line').map((step) => step.id);
    const start = plan.startsAtLineId;
    expect(start).toBeDefined();
    const startIndex = lineIds.indexOf(start!);
    expect(startIndex).toBeGreaterThanOrEqual(0);
    for (const cueId of Object.keys(plan.cues)) {
      const index = lineIds.indexOf(cueId);
      expect(index, cueId).toBeGreaterThanOrEqual(startIndex);
    }
    expect(Object.keys(plan.cues)).toContain(start);
  });

  it.each(cases)('$sceneId plays its cues, moves its actors and ends dark without errors', ({ plan, moved, restPoint, darkCue }) => {
    const stage = createStage(plan);
    const initial = stage.frame.actors[moved]!;
    for (const cueId of Object.keys(plan.cues)) {
      stage.atLine(cueId);
      expect(stage.active, cueId).toBe(true);
      stage.skipAction();
      expect(stage.error, cueId).toBeNull();
    }
    expect(stage.frame.fade).toBe(1);
    expect(stage.active).toBe(false);
    const target = plan.map.points[restPoint]!;
    expect(stage.frame.actors[moved]!.x).toBe(target[0]);
    expect(stage.frame.actors[moved]!.y).toBe(target[1]);
    expect([stage.frame.actors[moved]!.x, stage.frame.actors[moved]!.y])
      .not.toEqual([initial.x, initial.y]);
    expect(Object.values(stage.frame.actors).some((actor) => actor.variant === 'hidden')).toBe(true);
    stage.dispose();
    // The blackout cue is the authored closing beat and no cue runs after it.
    expect(Object.keys(plan.cues).at(-1)).toBe(darkCue);
  });

  it.each(cases)('$sceneId preloads its enemy datasheet with the stage actors', ({ plan, enemy }) => {
    const sprite = resolveSprite(enemy);
    expect(sprite, enemy).not.toBeNull();
    const urls = dialogueAssetUrls([{ label: 'Escena' }], { stagePlan: plan });
    expect(urls).toContain(sprite!.image);
  });

  it.each(cases)('$sceneId stage playback never advances the narrative cursor', async ({ sceneId, plan }) => {
    const scene = await storyCampaignFixture.loadScene!(sceneId);
    const opened = createNarrativeSession(scene, {
      flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [],
    });
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const session = opened.value;
    const before = JSON.stringify(session.view());
    const stage = createStage(plan);
    for (const cueId of Object.keys(plan.cues)) {
      stage.atLine(cueId);
      stage.skipAction();
    }
    expect(JSON.stringify(session.view())).toBe(before);
    stage.dispose();
  });

  it('enemy sheet drawing falls back safely before image load and for unknown ids', () => {
    const original = (globalThis as unknown as { Image?: unknown }).Image;
    (globalThis as unknown as { Image?: unknown }).Image = class {
      src = '';
      complete = false;
      naturalWidth = 0;
    };
    const ctx = {
      save() {}, restore() {}, translate() {}, scale() {},
      drawImage() { throw new Error('must not draw before the sheet loads'); },
    } as unknown as CanvasRenderingContext2D;
    try {
      expect(drawSheetBody(ctx, 'enemies/ghoul', 10, 10, { time: 0 })).toBe(false);
      expect(drawSheetBody(ctx, 'no/such-sprite', 10, 10, { time: 0 })).toBe(false);
    } finally {
      (globalThis as unknown as { Image?: unknown }).Image = original;
    }
  });
});
