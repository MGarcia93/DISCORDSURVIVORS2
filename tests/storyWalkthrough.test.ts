import { expect, test } from 'vitest';
import { storyCampaignGraph } from '../src/story/campaignGraph.js';
import { exclusiveRouteOptions } from '../src/story/campaign.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import type { ActivityMethod, CampaignCommands, NodeStatus } from '../src/campaign/campaignState.js';
import type {
  CampaignRouteContext, CampaignTarget, StepDefinition,
} from '../src/campaign/campaignDefinition.js';
import type { Command } from '../src/application/events/dispatcher.js';

/**
 * Headless end-to-end walkthrough: drives the real campaign owner from the entry step to an
 * authored end route, resolving every activity as completed and choosing authored routes only.
 * The structural audit in storyPlayability.test.ts only proves references and reachability exist;
 * this walk proves the authored route chain is actually playable without taking a pending gap.
 */

const { definition, references } = storyCampaignGraph;
const allSteps = definition.chapters.flatMap((chapter) => chapter.stages.flatMap((stage) => stage.steps));
const byId = new Map(allSteps.map((step) => [step.id, step]));
const authoredSteps = allSteps.filter((step) => !step.id.startsWith('story.gap.'));

type RouteFlags = Readonly<Record<string, string>>;

interface Walkthrough {
  readonly visited: readonly string[];
  readonly finalNodes: Readonly<Record<string, NodeStatus>>;
  readonly phase: string;
}

/** The route the campaign owner must pick: first conditional match, otherwise the fallback. */
function authoredTarget(step: StepDefinition, context: CampaignRouteContext): CampaignTarget {
  for (const route of step.routes) {
    if (route.when === undefined || route.when(context)) return route.target;
  }
  throw new Error(`step ${step.id} has no viable route for flags ${JSON.stringify(context.flags)}`);
}

/** Activities are treated as completed: battles win, everything else finishes. */
function completionMethod(step: StepDefinition): ActivityMethod {
  return step.type === 'combat' || step.type === 'boss' ? 'victory' : 'completed';
}

/**
 * Play the campaign once with the given route flags. Every hop starts the available step,
 * resolves it as completed, and asserts the campaign advanced exactly where the authored route
 * declared. Throws with the offending step (and route target) on any dead-end.
 */
function walk(routeFlags: RouteFlags): Walkthrough {
  const instanceId = `story-walkthrough-${Object.values(routeFlags).join('-') || 'linear'}`;
  const created = createCampaign(definition, references, { instanceId });
  if (!created.ok) {
    throw new Error(`campaign definition rejected at ${created.error.path}: ${created.error.message}`);
  }
  const campaign = created.value;
  const visited: string[] = [];
  const hopLimit = allSteps.length + 1;
  let commandCounter = 0;

  for (let hop = 0; hop < hopLimit; hop++) {
    const view = campaign.view();
    if (view.phase === 'completed') return { visited, finalNodes: view.nodes, phase: view.phase };
    if (view.phase !== 'ready') {
      throw new Error(`campaign is ${view.phase} before reaching an end route (last step: ${view.currentStepId})`);
    }
    const stepId = view.availableStepId;
    if (!stepId) throw new Error(`campaign has no available step in phase ${view.phase}`);
    const step = byId.get(stepId);
    if (!step) throw new Error(`step ${stepId} is not part of the authored campaign`);
    if (visited.includes(stepId)) {
      throw new Error(`step ${stepId} was visited twice; the authored routes are not a forward path`);
    }
    visited.push(stepId);

    const context: CampaignRouteContext = Object.freeze({
      flags: { ...view.flags, ...routeFlags },
      choices: view.choices,
      method: completionMethod(step),
    });
    const expected = authoredTarget(step, context);

    const command: Command<CampaignCommands> = {
      schemaVersion: 1, id: `walk-${++commandCounter}`, type: 'activity.start', sessionId: instanceId,
      target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
      payload: { nodeId: stepId },
    };
    const started = campaign.startHandler.prepare(command);
    if (!started.ok) throw new Error(`cannot start step ${stepId}: ${started.message}`);
    started.commit();

    const active = campaign.view();
    const activity = active.activeActivity;
    if (!activity || activity.nodeId !== stepId) {
      throw new Error(`step ${stepId} did not become the active activity`);
    }
    const finished = campaign.prepareResult({
      instanceId, expectedRevision: active.revision, activityInstanceId: activity.id,
      method: completionMethod(step), flags: routeFlags,
    });
    if (!finished.ok) throw new Error(`cannot complete step ${stepId}: ${finished.message}`);
    finished.commit();

    const advanced = campaign.view();
    let actual: CampaignTarget;
    if (advanced.phase === 'completed') actual = { kind: 'end' };
    else if (advanced.availableStepId) actual = { kind: 'step', id: advanced.availableStepId };
    else throw new Error(`step ${stepId} advanced to phase ${advanced.phase} with no target`);

    if (actual.kind !== expected.kind || JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(
        `step ${stepId}: authored route targets ${JSON.stringify(expected)} but the campaign advanced to ${JSON.stringify(actual)}`,
      );
    }
  }
  throw new Error(`campaign did not reach an end route within ${hopLimit} hops; visited ${JSON.stringify(visited)}`);
}

interface BranchPlaythrough {
  readonly option: (typeof exclusiveRouteOptions)[number];
  readonly result: Walkthrough;
}

let cachedPlaythroughs: readonly BranchPlaythrough[] | undefined;

/** One playthrough per authored exclusive option; the campaign currently has a single exclusive branch. */
function playthroughs(): readonly BranchPlaythrough[] {
  if (!cachedPlaythroughs) {
    cachedPlaythroughs = exclusiveRouteOptions.map((option) => ({
      option,
      result: walk({ [option.requiresFlag]: option.value }),
    }));
  }
  return cachedPlaythroughs;
}

test('every authored exclusive branch plays from the entry step to an end route without a gap', () => {
  const runs = playthroughs();
  expect(runs.length, 'the campaign must expose at least one authored branch option').toBeGreaterThan(0);
  for (const { option, result } of runs) {
    expect(result.visited[0], `${option.value} run starts at the authored entry step`).toBe(definition.entryStepId);
    expect(result.phase).toBe('completed');
    expect(
      result.visited.filter((id) => id.startsWith('story.gap.')),
      `${option.value} run fell into a pending story gap`,
    ).toEqual([]);
  }
});

test('the union of playthroughs covers every authored step and only the untaken branch is skipped', () => {
  const runs = playthroughs();
  const visited = new Set(runs.flatMap(({ result }) => result.visited));
  const unvisited = authoredSteps.map((step) => step.id).filter((id) => !visited.has(id));
  expect(unvisited, `authored steps never walked: ${unvisited.join(', ')}`).toEqual([]);

  for (const { option, result } of runs) {
    const ownBranch = authoredSteps
      .filter((step) => step.id.startsWith(`${option.stageId}.`))
      .map((step) => step.id);
    expect(ownBranch.length, `${option.stageId} has authored steps`).toBeGreaterThan(0);
    expect(
      ownBranch.filter((id) => !result.visited.includes(id)),
      `${option.value} run is missing steps of its own ${option.stageId} branch`,
    ).toEqual([]);

    for (const other of exclusiveRouteOptions.filter((entry) => entry.stageId !== option.stageId)) {
      const alternate = authoredSteps
        .filter((step) => step.id.startsWith(`${other.stageId}.`))
        .map((step) => step.id);
      expect(
        alternate.filter((id) => result.visited.includes(id)),
        `${option.value} run walked the ${other.value} branch it did not choose`,
      ).toEqual([]);
      expect(
        alternate.filter((id) => result.finalNodes[id] !== 'skipped'),
        `${option.value} run left ${other.value} steps not skipped`,
      ).toEqual([]);
    }
  }
});
