/** Authored presentation cues, in the existing cinematic sheet's frame order. */
export const DIALOGUE_EXPRESSIONS = [
  'neutral', 'talking', 'angry', 'shouting',
  'surprised', 'laughing', 'smug', 'thinking',
  'uncomfortable', 'confused', 'bored', 'sleeping',
] as const;

export type DialogueExpression = typeof DIALOGUE_EXPRESSIONS[number];

export function isDialogueExpression(value: unknown): value is DialogueExpression {
  return typeof value === 'string' && (DIALOGUE_EXPRESSIONS as readonly string[]).includes(value);
}
