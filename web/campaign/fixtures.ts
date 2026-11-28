import type { CampaignDefinition, CampaignReferences } from '../../src/campaign/campaignDefinition.js';
import { createCampaign } from '../../src/campaign/campaignState.js';
import type { ActivityMethod, CampaignCommands, CampaignView } from '../../src/campaign/campaignState.js';
import type { Command } from '../../src/application/events/dispatcher.js';

/**
 * Development-only campaign fixtures for the map screen. Both describe the same
 * shape with different IDs and display text; no canonical story content is used.
 */
export interface MapFixture {
  readonly id: string;
  readonly label: string;
  readonly references: CampaignReferences;
  readonly definition: CampaignDefinition;
}

export type MapScenario = 'ready' | 'started' | 'negotiated' | 'boss' | 'completed' | 'defeated';

interface FixtureTitles {
  readonly chapter: string;
  readonly trail: string;
  readonly ridge: string;
  readonly road: string;
  readonly camp: string;
  readonly vault: string;
  readonly epilogue: string;
}

function buildDefinition(key: string, titles: FixtureTitles): { definition: CampaignDefinition; references: CampaignReferences } {
  const id = (suffix: string): string => `${key}.${suffix}`;
  const encounter = (suffix: string): string => id(`encounter.${suffix}`);
  const encounters = ['ogre', 'goblins', 'raiders', 'warden'].map(encounter);
  return {
    definition: {
      schemaVersion: 1, id: id('campaign'), contentRevision: 'fixture-1', entryStepId: id('briefing'),
      chapters: [{
        id: id('chapter'), title: titles.chapter,
        stages: [
          { id: id('stage.trail'), title: titles.trail, steps: [
            { id: id('briefing'), type: 'event', eventId: id('scene.briefing'), routes: [
              { id: id('to-ridge'), when: (context) => context.choices.route === 'ridge', target: { kind: 'step', id: id('ridge') } },
              { id: id('to-skirmish'), target: { kind: 'step', id: id('skirmish') } },
            ] },
          ] },
          { id: id('stage.ridge'), title: titles.ridge, steps: [
            { id: id('ridge'), type: 'boss', encounterId: encounter('ogre'),
              routes: [{ id: id('ridge-next'), target: { kind: 'step', id: id('signal') } }] },
          ] },
          { id: id('stage.road'), title: titles.road, steps: [
            { id: id('skirmish'), type: 'combat', encounterId: encounter('goblins'),
              routes: [{ id: id('skirmish-next'), target: { kind: 'step', id: id('signal') } }] },
          ] },
          { id: id('stage.camp'), title: titles.camp, steps: [
            { id: id('signal'), type: 'special', activityId: id('activity.signal'),
              routes: [{ id: id('signal-next'), target: { kind: 'step', id: id('ambush') } }] },
            { id: id('ambush'), type: 'combat', encounterId: encounter('raiders'),
              routes: [{ id: id('ambush-next'), target: { kind: 'step', id: id('campfire') } }] },
            { id: id('campfire'), type: 'rest', restId: id('rest.camp'),
              routes: [{ id: id('campfire-next'), target: { kind: 'step', id: id('gate') } }] },
          ] },
          { id: id('stage.vault'), title: titles.vault, steps: [
            { id: id('gate'), type: 'boss', encounterId: encounter('warden'),
              routes: [{ id: id('gate-next'), target: { kind: 'step', id: id('epilogue') } }] },
          ] },
          { id: id('stage.epilogue'), title: titles.epilogue, steps: [
            { id: id('epilogue'), type: 'event', eventId: id('scene.epilogue'),
              routes: [{ id: id('end'), target: { kind: 'end' } }] },
          ] },
        ],
      }],
    },
    references: {
      encounters: new Set(encounters), events: new Set([id('scene.briefing'), id('scene.epilogue')]),
      rests: new Set([id('rest.camp')]), specials: new Set([id('activity.signal')]), scenes: new Set<string>(),
    },
  };
}

function fixture(id: string, label: string, titles: FixtureTitles): MapFixture {
  const built = buildDefinition(id, titles);
  return { id, label, definition: built.definition, references: built.references };
}

export const mapFixtures: readonly MapFixture[] = [
  fixture('alpha', 'Cinder Road fixture', { chapter: 'Cinder Road', trail: 'Trailhead', ridge: 'Ridge Pass',
    road: 'Low Road', camp: 'Wayfarer Camp', vault: 'Sealed Vault', epilogue: 'Aftermath' }),
  fixture('beta', 'Glimmer Coast fixture', { chapter: 'Glimmer Coast', trail: 'Beacon Road', ridge: 'Cliff Pass',
    road: 'Tide Road', camp: 'Driftwood Camp', vault: 'Sunken Vault', epilogue: 'Calm Water' }),
];

/** Development script that reaches each observable map state through the real owner. */
export interface FixtureRun {
  readonly view: () => CampaignView;
  /** Requests the owner command; returns the rejection message or null when accepted. */
  readonly startNode: (nodeId: string) => string | null;
  readonly finish: (method: ActivityMethod) => string | null;
}

export function createFixtureRun(entry: MapFixture): FixtureRun {
  const created = createCampaign(entry.definition, entry.references, { instanceId: `${entry.id}-run` });
  if (!created.ok) throw new Error(created.error.message);
  const campaign = created.value;
  let counter = 0;
  const startNode = (nodeId: string): string | null => {
    const view = campaign.view();
    const command: Command<CampaignCommands> = { schemaVersion: 1, id: `fixture-command-${++counter}`,
      type: 'activity.start', sessionId: 'fixture-session',
      target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision }, payload: { nodeId } };
    const prepared = campaign.startHandler.prepare(command);
    if (!prepared.ok) return prepared.message;
    prepared.commit();
    return null;
  };
  const finish = (method: ActivityMethod): string | null => {
    const view = campaign.view();
    if (!view.activeActivity) return 'Fixture has no active activity';
    const prepared = campaign.prepareResult({ instanceId: view.instanceId, expectedRevision: view.revision,
      activityInstanceId: view.activeActivity.id, method });
    if (!prepared.ok) return prepared.message;
    prepared.commit();
    return null;
  };
  return { view: () => campaign.view(), startNode, finish };
}

function requireAccepted(result: string | null): void {
  if (result) throw new Error(result);
}

export function prepareScenario(entry: MapFixture, scenario: MapScenario): FixtureRun {
  const run = createFixtureRun(entry);
  const start = (suffix: string): void => requireAccepted(run.startNode(`${entry.id}.${suffix}`));
  if (scenario === 'ready') return run;
  start('briefing');
  if (scenario === 'started') return run;
  requireAccepted(run.finish('completed'));
  start('skirmish');
  if (scenario === 'defeated') { requireAccepted(run.finish('defeat')); return run; }
  requireAccepted(run.finish('victory'));
  start('signal'); requireAccepted(run.finish('completed'));
  start('ambush'); requireAccepted(run.finish('negotiated'));
  if (scenario === 'negotiated') return run;
  start('campfire'); requireAccepted(run.finish('completed'));
  if (scenario === 'boss') return run;
  start('gate'); requireAccepted(run.finish('victory'));
  start('epilogue'); requireAccepted(run.finish('completed'));
  return run;
}

export function scriptedCampaign(entry: MapFixture, scenario: MapScenario): CampaignView {
  return prepareScenario(entry, scenario).view();
}

