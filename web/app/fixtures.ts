import type { CampaignDefinition, CampaignReferences } from '../../src/campaign/campaignDefinition.js';
import type { NarrativeScene } from '../../src/narrative/narrativeScene.js';
import type { StoryContext } from '../../src/story/storyTypes.js';
import { narrativeContext, narrativeFixtures } from '../narrative/fixtures.js';
import type { BattleDialogueRule } from '../../src/narrative/battleDialogue.js';
import { battleDialogueRules } from '../narrative/battleDialogueFixtures.js';

/**
 * Development-only application fixtures: the same shell circuit with different
 * content identities and text. Combat uses the existing `test-4v2` content.
 */
import type { DeathSceneBinding } from '../../src/narrative/deathScene.js';
import { loadFirstDeathScene } from '../../src/integration/firstDeathScene.js';
import { firstStageDefinition, firstStageReferences, firstStageSceneIds, loadFirstStageScene,
  firstStageNotice, firstStageBoundary, firstStageBoundaryMessage } from '../../src/integration/firstStage.js';
import type { TacticalBattleSetup } from '../../src/integration/tacticalCampaignBattle.js';
import type { TacticalAiProfile } from '../../src/combat/planEnemyTurn.js';
import {
  CAMPAIGN_ENCOUNTER_ID, campaignContent, campaignSetup, firstStageProps, firstStageRoad, firstStageSetup,
  TACTICAL_AI_PROFILE, TACTICAL_ENCOUNTER_ID, tacticalFixtureContent,
} from './tacticalContent.js';
import type { BoardProp } from '../tactical/themes.js';
import type { BoardAppearance } from '../tactical/tileset.js';
import { FOREST_PACK } from '../tactical/environments.js';
import { storyBattleContent, storyBattleSetups } from './storyBattles.js';
import type { ActorBinding } from '../../src/integration/campaignBattle.js';

/** Every campaign fixture resolves combat on the tactical board with the same v2 content. */
const tacticalCampaign = {
  content: campaignContent,
  encounterId: CAMPAIGN_ENCOUNTER_ID,
  tactical: { setup: campaignSetup, profile: TACTICAL_AI_PROFILE },
} as const;

/** Development default: four prototype allies. Story fixtures may declare their own party. */
export const DEFAULT_PARTY: readonly ActorBinding[] = Object.freeze([1, 2, 3, 4].map((index) => Object.freeze({
  actorInstanceId: `ally-${index}`, actorDefinitionId: 'test-ally',
  sheetId: `sheet-${index}`, memberId: `member-${index}`,
})));

/** Party used to start a fresh run. */
export function partyOf(fixture: AppFixture): readonly ActorBinding[] { return fixture.party ?? DEFAULT_PARTY; }

export interface AppFixture {
  readonly id: string;
  readonly label: string;
  readonly definition: CampaignDefinition;
  readonly references: CampaignReferences;
  readonly scenes: Readonly<Record<string, NarrativeScene>>;
  readonly context: StoryContext;
  readonly rests?: ReadonlySet<string>;
  readonly battleDialogue?: readonly BattleDialogueRule[];
  readonly firstDeath?: DeathSceneBinding;
  readonly sceneIds?: readonly string[];
  readonly loadScene?: (id: string) => Promise<NarrativeScene>;
  readonly notice?: string;
  readonly unavailableSteps?: Readonly<Record<string, string>>;
  /** Content JSON for this fixture; omitted keeps the shared prototype content. */
  readonly content?: unknown;
  /** Encounter used to initialize persistent sheets and to resolve combat activities. */
  readonly encounterId?: string;
  /** Active party for a fresh run; the persistent snapshot owns it once the run starts. */
  readonly party?: readonly ActorBinding[];
  readonly tactical: { readonly setup: TacticalBattleSetup; readonly profile: TacticalAiProfile;
    readonly theme?: 'stone' | 'forest'; readonly props?: readonly BoardProp[];
    readonly road?: readonly { readonly x: number; readonly y: number }[]; readonly appearance?: BoardAppearance };
  readonly tacticalEncounters?: Readonly<Record<string, AppFixture['tactical']>>;
}

/** Explicit per-encounter bindings take precedence; legacy fixtures keep their single setup. */
export function resolveFixtureTactical(fixture: AppFixture, encounterId: string): AppFixture['tactical'] | undefined {
  if (fixture.tacticalEncounters) return Object.hasOwn(fixture.tacticalEncounters, encounterId)
    ? fixture.tacticalEncounters[encounterId] : undefined;
  return encounterId === (fixture.encounterId ?? 'test-4v2') ? fixture.tactical : undefined;
}

interface FixtureText {
  readonly chapter: string;
  readonly stage: string;
  readonly debriefTitle: string;
  readonly ridge: string;
  readonly road: string;
  readonly closing: string;
}

function build(key: string, narrativeKey: string, text: FixtureText): AppFixture {
  const narrative = narrativeFixtures.find((entry) => entry.id === narrativeKey);
  if (!narrative) throw new Error(`Missing narrative fixture ${narrativeKey}`);
  const [guide, witness] = narrative.scene.cast;
  if (!guide || !witness) throw new Error(`Narrative fixture ${narrativeKey} is missing its cast`);
  const briefing = `${key}.scene.briefing`;
  const debrief = `${key}.scene.debrief`;
  const debriefScene: NarrativeScene = {
    schemaVersion: 1, id: `${key}.debrief-scene`, title: text.debriefTitle, oneShot: false,
    cast: [guide, witness],
    steps: [
      { kind: 'variant', id: `${key}.debrief-route`, variants: [
        { when: (context) => context.flags.route === 'ridge', speakerId: guide.id, text: text.ridge },
        { speakerId: witness.id, text: text.road },
      ] },
      { kind: 'line', id: `${key}.debrief-closing`, speakerId: guide.id, text: text.closing },
    ],
  };
  return {
    id: key, label: text.chapter,
    definition: {
      schemaVersion: 1, id: key, contentRevision: 'fixture-1', entryStepId: `${key}.briefing`,
      chapters: [{
        id: `${key}.chapter`, title: text.chapter,
        stages: [{ id: `${key}.stage`, title: text.stage, steps: [
          { id: `${key}.briefing`, type: 'event', eventId: briefing,
            routes: [{ id: `${key}.to-skirmish`, target: { kind: 'step', id: `${key}.skirmish` } }] },
          { id: `${key}.skirmish`, type: 'combat', encounterId: 'test-4v2',
            routes: [{ id: `${key}.to-debrief`, target: { kind: 'step', id: `${key}.debrief` } }] },
          { id: `${key}.debrief`, type: 'event', eventId: debrief,
            routes: [{ id: `${key}.end`, target: { kind: 'end' } }] },
        ] }],
      }],
    },
    references: {
      encounters: new Set(['test-4v2']), events: new Set([briefing, debrief]),
      rests: new Set<string>(), specials: new Set<string>(), scenes: new Set<string>(),
    },
    scenes: { [briefing]: narrative.scene, [debrief]: debriefScene },
    context: narrativeContext(narrative, 'full'),
    ...tacticalCampaign,
  };
}

export const appFixtures: readonly AppFixture[] = [
  build('app-a', 'alpha', { chapter: 'Fixture route A', stage: 'Proving ground',
    debriefTitle: 'Debrief A', ridge: 'You took the high ridge.', road: 'You kept to the low road.',
    closing: 'The camp is quiet now.' }),
  build('app-b', 'beta', { chapter: 'Fixture route B', stage: 'Proving ground',
    debriefTitle: 'Debrief B', ridge: 'The cliff path paid off.', road: 'The tide line was safer.',
    closing: 'The crossing is behind us.' }),
];

/** Separate rest acceptance circuit; the original A/B definitions/revisions stay unchanged. */
export const restFixture: AppFixture = {
  id: 'app-rest', label: 'Fixture stage rest',
  definition: { schemaVersion: 1, id: 'app-rest', contentRevision: 'fixture-rest-1', entryStepId: 'app-rest.skirmish',
    chapters: [{ id: 'app-rest.chapter', title: 'Recovery fixture', stages: [
      { id: 'app-rest.stage', title: 'Before rest', steps: [
        { id: 'app-rest.skirmish', type: 'combat', encounterId: 'test-4v2',
          routes: [{ id: 'app-rest.to-rest', target: { kind: 'step', id: 'app-rest.rest' } }] },
        { id: 'app-rest.rest', type: 'rest', restId: 'app-rest.camp',
          routes: [{ id: 'app-rest.to-next', target: { kind: 'step', id: 'app-rest.next-battle' } }] },
      ] },
      { id: 'app-rest.next-stage', title: 'Next stage', steps: [
        { id: 'app-rest.next-battle', type: 'combat', encounterId: 'test-4v2',
          routes: [{ id: 'app-rest.end', target: { kind: 'end' } }] },
      ] },
    ] }] },
  references: { encounters: new Set(['test-4v2']), rests: new Set(['app-rest.camp']),
    events: new Set<string>(), scenes: new Set<string>(), specials: new Set<string>() },
  rests: new Set(['app-rest.camp']), scenes: {}, context: appFixtures[0]!.context,
  ...tacticalCampaign,
};

export const battleDialogueFixture: AppFixture = {
  id: 'app-banter', label: 'Fixture battle comments',
  definition: { schemaVersion: 1, id: 'app-banter', contentRevision: 'fixture-banter-1', entryStepId: 'app-banter.battle',
    chapters: [{ id: 'app-banter.chapter', title: 'Battle comments', stages: [{ id: 'app-banter.stage', title: 'Comments fixture',
      steps: [{ id: 'app-banter.battle', type: 'combat', encounterId: 'test-4v2',
        routes: [{ id: 'app-banter.end', target: { kind: 'end' } }] }],
    }] }] },
  references: { encounters: new Set(['test-4v2']), rests: new Set<string>(),
    events: new Set<string>(), scenes: new Set<string>(), specials: new Set<string>() },
  scenes: {}, context: appFixtures[0]!.context, battleDialogue: battleDialogueRules,
  ...tacticalCampaign,
};

/** Authored first-death integration only; encounters and numeric data remain the rest prototype. */
export const firstDeathFixture: AppFixture = {
  ...restFixture, id: 'app-first-death', label: 'First-death integration (prototype combat)',
  firstDeath: { id: 'global.first-death', load: loadFirstDeathScene },
};

export const firstStageFixture: AppFixture = {
  id: 'story-c1-stage1', label: 'La emboscada del camino (prototype combat)',
  definition: firstStageDefinition, references: firstStageReferences,
  scenes: {}, sceneIds: firstStageSceneIds, loadScene: loadFirstStageScene,
  context: { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [] },
  rests: firstStageReferences.rests, notice: firstStageNotice,
  unavailableSteps: { [firstStageBoundary]: firstStageBoundaryMessage },
  firstDeath: { id: 'global.first-death', load: loadFirstDeathScene },
  content: storyBattleContent,
  encounterId: 'c1-s1-ambush',
  tactical: storyBattleSetups['c1-s1-ambush']!,
  tacticalEncounters: storyBattleSetups,
};

/** Content schema v2: the same campaign circuit resolved on the tactical board. */
export const tacticalFixture: AppFixture = {
  id: 'app-tactical', label: 'Tactical campaign battle (v2 content)',
  definition: { schemaVersion: 1, id: 'app-tactical', contentRevision: 'fixture-tactical-1', entryStepId: 'app-tactical.battle',
    chapters: [{ id: 'app-tactical.chapter', title: 'Tactical fixture', stages: [
      { id: 'app-tactical.stage', title: 'Tactical ground', steps: [
        { id: 'app-tactical.battle', type: 'combat', encounterId: TACTICAL_ENCOUNTER_ID,
          routes: [{ id: 'app-tactical.end', target: { kind: 'end' } }] },
      ] },
    ] }] },
  references: { encounters: new Set([TACTICAL_ENCOUNTER_ID]), rests: new Set<string>(),
    events: new Set<string>(), scenes: new Set<string>(), specials: new Set<string>() },
  scenes: {}, context: appFixtures[0]!.context,
  content: tacticalFixtureContent, encounterId: TACTICAL_ENCOUNTER_ID,
  tactical: { setup: firstStageSetup, profile: TACTICAL_AI_PROFILE, theme: 'forest', props: firstStageProps, road: firstStageRoad,
    appearance: { pack: FOREST_PACK } },
};

export const shellFixtures: readonly AppFixture[] = [...appFixtures, restFixture, battleDialogueFixture, firstDeathFixture, firstStageFixture,
  tacticalFixture];
