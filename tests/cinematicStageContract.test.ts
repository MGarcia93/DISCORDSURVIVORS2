import { describe, expect, it } from 'vitest';
import { createStage, type StagePlan } from '../web/cinematic/stage.js';
import { prologueArrivalStage, prologueCreationStage } from '../web/cinematic/prologueStage.js';

function plan(cues: StagePlan['cues']): StagePlan {
  return {
    map: {
      id: 'future-scene', background: 'void', size: [1440, 748],
      points: { mark: [720, 500] },
      actors: { maxi: { character: 'maxi', at: 'mark', variant: 'original', facing: 1 } },
      props: {},
    },
    cues,
  };
}

describe('reusable stage contract', () => {
  it('keeps the creation terminal at a fixed point through character setup', () => {
    const stage = createStage(prologueArrivalStage);
    stage.atLine('creation.open');
    stage.skipAction();
    expect(stage.frame.props.creation).toMatchObject({
      kind: 'terminal', at: 'creation-terminal', state: 'solago',
    });
    expect(stage.frame.props.creation?.owner).toBeUndefined();
    stage.atLine('creation.warrior');
    stage.skipAction();
    expect(stage.frame.props.creation).toMatchObject({
      kind: 'terminal', at: 'creation-terminal', state: 'warrior',
    });
    expect(stage.frame.props.creation?.owner).toBeUndefined();
    stage.dispose();
  });
  it('reveals Tomi at his welcome and keeps him present in the continuation', () => {
    const stage = createStage(prologueArrivalStage);
    expect(stage.frame.actors.tomy?.variant).toBe('hidden');
    stage.atLine('dnd.dm');
    expect(stage.active).toBe(true);
    stage.skipAction();
    expect(stage.error).toBeNull();
    expect(stage.frame.actors.tomy?.variant).toBe('dnd');
    expect(stage.frame.actors.tomy?.x).toBe(prologueArrivalStage.map.points.tomy?.[0]);
    stage.dispose();
    const continuation = createStage(prologueCreationStage);
    expect(continuation.frame.actors.tomy?.variant).toBe('dnd');
    expect(continuation.frame.actors.solago?.variant).toBe('hidden');
    expect(continuation.frame.actors.warrior?.variant).toBe('hidden');
    continuation.dispose();
  });
  it.each(['complete', 'skip'] as const)('retains blackout across cues after %s', (mode) => {
    const stage = createStage(plan({
      black: [{ type: 'fade', to: 'black', duration: 1 }],
      hold: [{ type: 'wait', duration: 1 }],
    }));
    stage.atLine('black');
    if (mode === 'complete') stage.tick(1);
    else stage.skipAction();
    expect(stage.frame.fade).toBe(1);
    stage.atLine('hold');
    expect(stage.error).toBeNull();
    expect(stage.frame.fade).toBe(1);
    stage.tick(1);
    expect(stage.frame.fade).toBe(1);
    stage.dispose();
  });

  it('supports an authored facing action inside parallel', () => {
    const stage = createStage(plan({
      turn: [{ type: 'parallel', steps: [
        { type: 'face', actor: 'maxi', facing: -1 },
        { type: 'wait', duration: 1 },
      ] }],
    }));
    stage.atLine('turn');
    stage.skipAction();
    expect(stage.error).toBeNull();
    expect(stage.frame.actors.maxi!.facing).toBe(-1);
    stage.dispose();
  });
});
