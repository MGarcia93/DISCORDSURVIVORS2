/** Browser-safe authoring types. Source hashing/validation stays in storyContract. */
import type { StoryEvent, StoryPredicate } from './storyTypes.js';

export type Scalar = string | number | boolean | null;
export type Condition = StoryPredicate | { op: 'pending'; issueId: string };
export type Binding = { status: 'pending'; issueId: string } | { status: 'specified'; key: string };
export type Target = { kind: 'block' | 'step' | 'stage'; id: string } | { kind: 'end' }
  | { kind: 'pending'; issueId: string };
export interface StoryBlock {
  id: string;
  kind: 'heading' | 'dialogue' | 'direction' | 'system' | 'text' | 'separator' | 'blank';
  startLine: number;
  lines: string[];
  speaker?: { id: string; label: string };
  text?: string;
  /** Presentation only; independent of source bytes and missing portrait artwork. */
  expression?: import('../narrative/dialogueExpression.js').DialogueExpression;
}
export interface Issue {
  id: string;
  category: 'binding' | 'decision' | 'source-conflict';
  description: string;
  sourceBlocks: string[];
}
interface CueBase { id: string; sourceBlocks: string[]; when?: Condition; sequence?: string[] }
export interface Outcome { id: string; blocks: string[]; next?: Target; sequence?: string[] }
export type EffectCommand = 'setFlag' | 'recordChoice' | 'selectRoute' | 'grantReward' | 'exchangeInventory'
  | 'confirmRest' | 'markConsumed' | 'completeStep' | 'completeStage' | 'completeCampaign';
export type Cue = CueBase & (
  | { type: 'scene'; blocks: string[] }
  | { type: 'branch'; condition: Condition; thenBlocks: string[]; elseBlocks: string[]; thenSequence?: string[]; elseSequence?: string[] }
  | { type: 'choice'; options: (Outcome & { label: string; when?: Condition })[] }
  | { type: 'check'; skills: string[]; binding: Binding; dc: number; outcomes: Outcome[] }
  | { type: 'activity'; activityType: 'combat' | 'boss' | 'rest' | 'shop' | 'exploration'; binding: Binding; outcomes?: Outcome[] }
  | { type: 'effect'; command: EffectCommand; parameters: Record<string, Scalar>; binding?: Binding }
  | { type: 'trigger'; event: StoryEvent['type']; condition?: Condition; blocks: string[];
      once: boolean; scope: 'campaign' | 'stage' | 'visit' | 'encounter'; binding?: Binding }
);
export interface StoryDocument {
  schemaVersion: 1;
  id: string;
  kind: 'step' | 'stage-index' | 'global-scene';
  title: string;
  source: { path: string; sha256: string; lineCount: number };
  blocks: StoryBlock[];
  cues: Cue[];
  issues: Issue[];
  entry?: string[];
}
