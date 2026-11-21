// On-demand catalog for global. No module is imported at registration time.
import type { StoryLoader } from '../../storyCatalog.js';

export const loaders: Record<string, StoryLoader> = {
  'global.first-death': () => import('./global-first-death.js'),
};

export const documents: ReadonlyArray<{ id: string; source: string; kind: string; stageId: string }> = [
  { id: 'global.first-death', source: 'context/histories/Discord_Survivors_2_Evento_Primera_Muerte.md', kind: 'global-scene', stageId: 'global' },
];
