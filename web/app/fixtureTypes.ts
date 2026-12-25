import type { TacticalBattleSetup } from '../../src/integration/tacticalCampaignBattle.js';
import type { TacticalAiProfile } from '../../src/combat/planEnemyTurn.js';
import type { NarrativeScene } from '../../src/narrative/narrativeScene.js';
import type { StoryContext, StoryScalar } from '../../src/story/storyTypes.js';
import type { StoryBattleTrigger, StoryCheckContext } from '../../src/integration/storyCampaign.js';
import type { DeathSceneBinding } from '../../src/narrative/deathScene.js';
import type { BattleDialogueRule } from '../../src/narrative/battleDialogue.js';
import type { CampaignDefinition, CampaignReferences } from '../../src/campaign/campaignDefinition.js';
import type { BoardProp } from '../tactical/themes.js';
import type { BoardAppearance } from '../tactical/tileset.js';
import type { ActorBinding } from '../../src/integration/campaignBattle.js';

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
  readonly loadScene?: (id: string, checks?: StoryCheckContext) => Promise<NarrativeScene>;
  /** Story-owned effect readers; the scene contract stays presentation-only. */
  loadSceneEffects?: (sceneId: string, checks?: StoryCheckContext, context?: StoryContext) =>
    Promise<Readonly<Record<string, StoryScalar>>>;
  loadActivityEffects?: (stepId: string, checks?: StoryCheckContext, context?: StoryContext) =>
    Promise<Readonly<Record<string, StoryScalar>>>;
  loadBattleTriggers?: (stepId: string) => Promise<readonly StoryBattleTrigger[]>;
  loadOptionEffects?: (sceneId: string, checks?: StoryCheckContext, context?: StoryContext) =>
    Promise<Readonly<Record<string, Readonly<Record<string, StoryScalar>>>>>;
  /** Follow-up scene for a chosen option, built from its authored blocks/sequence. */
  loadChoiceOutcome?: (sceneId: string, optionId: string, checks?: StoryCheckContext, context?: StoryContext) =>
    Promise<{ readonly scene: NarrativeScene; readonly effects: Readonly<Record<string, StoryScalar>>;
      readonly startsActivity: boolean } | undefined>;
  /** Authored choice catalog: choice id to its offered option ids, for save validation. */
  readonly choices?: Readonly<Record<string, readonly string[]>>;
  readonly notice?: string;
  readonly unavailableSteps?: Readonly<Record<string, string>>;
  /** Content JSON for this fixture; omitted keeps the shared prototype content. */
  readonly content?: unknown;
  /** Encounter used to initialize persistent sheets and to resolve combat activities. */
  readonly encounterId?: string;
  /** Active party for a fresh run; the persistent snapshot owns it once the run starts. */
  readonly party?: readonly ActorBinding[];
  /** Encounters are rebuilt from the chosen squad instead of their authored ally slots. */
  readonly squad?: boolean;
  readonly tactical: { readonly setup: TacticalBattleSetup; readonly profile: TacticalAiProfile;
    readonly theme?: 'stone' | 'forest'; readonly props?: readonly BoardProp[];
    readonly road?: readonly { readonly x: number; readonly y: number }[]; readonly appearance?: BoardAppearance;
    /** Event palette declared by the battle map; scheduled over silence. */
    readonly ambience?: readonly string[] };
  readonly tacticalEncounters?: Readonly<Record<string, AppFixture['tactical']>>;
}

/** Explicit per-encounter bindings take precedence; legacy fixtures keep their single setup. */
export function resolveFixtureTactical(fixture: AppFixture, encounterId: string): AppFixture['tactical'] | undefined {
  if (fixture.tacticalEncounters) return Object.hasOwn(fixture.tacticalEncounters, encounterId)
    ? fixture.tacticalEncounters[encounterId] : undefined;
  return encounterId === (fixture.encounterId ?? 'test-4v2') ? fixture.tactical : undefined;
}
