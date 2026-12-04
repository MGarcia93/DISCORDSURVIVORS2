import type { NarrativeScene, NarrativeSpeaker, NarrativeStep } from '../../src/narrative/narrativeScene.js';
import { ds2CastIds, ds2CastLabels, prologueSceneFour, prologueSceneThreeA, prologueSceneThreeB, prologueSceneTwo } from './dndScenes';

/**
 * Adapts the authored scenes 2–4 to the game's existing narrative dialogue
 * system. No custom presenter: `openDialogueScreen` already owns the painted
 * backdrop, fixed cast slots, speaker highlighting and manual advance.
 */

type Source = { readonly steps: readonly Record<string, unknown>[] };
type Line = { readonly id?: unknown; readonly speaker?: unknown; readonly text?: unknown };
type Notice = { readonly id?: unknown; readonly title?: unknown; readonly lines?: unknown };

const AGENT = { id: 'agent', label: 'AGENTE DE IA' } as const;

function speaker(id: string): NarrativeSpeaker {
  return { id, label: ds2CastLabels[id] ?? id.toUpperCase() };
}

function build(id: string, title: string, sources: readonly Source[], castIds: readonly string[], withAgent: boolean): NarrativeScene {
  const cast = new Map<string, NarrativeSpeaker>();
  for (const castId of castIds) cast.set(castId, speaker(castId));
  const steps: NarrativeStep[] = [];
  let index = 0;
  for (const source of sources) {
    for (const step of source.steps) {
      if (step.type === 'dialogue') {
        const lines = Array.isArray(step.lines) ? step.lines as readonly Line[] : [];
        for (const item of lines) {
          if (typeof item.speaker !== 'string' || typeof item.text !== 'string') continue;
          const speakerId = item.speaker;
          if (!cast.has(speakerId)) cast.set(speakerId, speaker(speakerId));
          steps.push({ kind: 'line', id: typeof item.id === 'string' ? item.id : `${id}.${index}`, speakerId, text: item.text });
          index++;
        }
      } else if (step.type === 'notice') {
        const notice = step as Notice;
        const lines = Array.isArray(notice.lines) ? notice.lines.filter((line): line is string => typeof line === 'string') : [];
        if (!lines.length) continue;
        if (withAgent && !cast.has(AGENT.id)) cast.set(AGENT.id, { id: AGENT.id, label: AGENT.label });
        steps.push({ kind: 'line', id: typeof notice.id === 'string' ? notice.id : `${id}.${index}`, speakerId: AGENT.id, text: lines.join('\n') });
        index++;
      }
    }
  }
  return { schemaVersion: 1, id, title, oneShot: true, cast: [...cast.values()], steps };
}

export const prologueDndSceneA = build(
  'prologue.dnd.a',
  'Prólogo — El mundo que Maxi dejó sin terminar',
  [prologueSceneTwo as Source, prologueSceneThreeA as Source],
  ['negro', 'papafrita', 'papasito', 'jhony', 'maxi', 'tomy'],
  false,
);

export const prologueDndSceneB = build(
  'prologue.dnd.b',
  'Prólogo — La campaña que nunca terminamos',
  [prologueSceneThreeB as Source, prologueSceneFour as Source],
  [...ds2CastIds],
  true,
);
