import { expect, test } from 'vitest';
import { projectCampaignMap } from '../web/campaign/mapModel.js';
import { mapFixtures, scriptedCampaign } from '../web/campaign/fixtures.js';

test('projects actual cross-stage route connections without evaluating conditions or changing owner availability', () => {
  const fixture = mapFixtures[0]!;
  const view = scriptedCampaign(fixture, 'negotiated');
  const definition = { ...fixture.definition, chapters: fixture.definition.chapters.map((chapter) => ({ ...chapter,
    stages: chapter.stages.map((stage) => ({ ...stage, steps: stage.steps.map((step) => ({ ...step,
      routes: step.routes.map((route) => ({ ...route,
        ...(route.when ? { when: () => { throw new Error('Presentation must not choose a route'); } } : {}) })),
    })) })),
  })) };
  const map = projectCampaignMap(definition, view);
  const steps = definition.chapters[0]!.stages.flatMap((stage) => stage.steps);
  expect(map.graph?.nodes).toHaveLength(steps.length);
  expect(map.nodes).toHaveLength(3);
  expect(map.counts.available).toBe(1);
  expect(map.graph?.nodes.filter((node) => node.available).map((node) => node.id)).toEqual([view.availableStepId]);
  const edges = map.graph!.edges;
  expect(edges.filter((edge) => edge.from === 'alpha.briefing').map((edge) => edge.to).sort())
    .toEqual(['alpha.ridge', 'alpha.skirmish']);
  expect(edges).not.toContainEqual(expect.objectContaining({ from: 'alpha.ridge', to: 'alpha.skirmish' }));
  for (const edge of edges) {
    expect(steps.find((step) => step.id === edge.from)!.routes.some((route) => route.target.kind === 'step' && route.target.id === edge.to)).toBe(true);
  }
});
