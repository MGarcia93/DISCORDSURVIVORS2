import data from '../../data/prototype/console.json';
import heroCatalog from '../../data/combat/heroes.json';
import type { StoryContext, StoryScalar } from '../../src/story/storyTypes.js';
import { buildStoryContext } from './storyContext.js';
import { createStoryBarks } from './storyBarks.js';
import type { NarrativeScene } from '../../src/narrative/narrativeScene.js';
import { awardEncounter, encounterXp, HERO_SOURCES, initialProgression, normalizeProgression, progressionContent } from '../../src/progression/progression.js';
import type { ProgressionReward, ProgressionState } from '../../src/progression/progression.js';
import { loadContent } from '../../src/index.js';
import type { ConditionResult, Content } from '../../src/index.js';
import { createCampaign } from '../../src/campaign/campaignState.js';
import type { CampaignOwner } from '../../src/campaign/campaignState.js';
import { createDispatcher } from '../../src/application/events/dispatcher.js';
import type { Command, CommandResult } from '../../src/application/events/dispatcher.js';
import { createEncounterController } from '../../src/application/encounters/encounterController.js';
import type { EncounterCommands, EncounterEvents } from '../../src/application/encounters/encounterController.js';
import { initializeRunResources } from '../../src/integration/campaignBattle.js';
import type { ActorBinding, RunResources } from '../../src/integration/campaignBattle.js';
import { EmptyAuthoredScene, GOLD_REWARD_FLAG } from '../../src/integration/storyCampaign.js';
import { createNarrativePlayer, createNarrativeSession } from '../../src/narrative/narrativeSession.js';
import type { NarrativePlayer, NarrativeSession } from '../../src/narrative/narrativeSession.js';
import { projectCampaignMap } from '../campaign/mapModel.js';
import { openCampaignMap } from '../campaign/mapScreen.js';
import { openDialogueScreen } from '../narrative/dialogueScreen.js';
import { openCinematicScreen } from '../cinematic/screen.js';
import { finaleCast, finaleScene, finaleStepId } from '../cinematic/finaleScene.js';
import { claimFirstFinale, nextGameDestination, openFinaleTransfer } from '../cinematic/finaleHandoff.js';
import { prologueSceneOne } from '../cinematic/prologueScene.js';
import { openWorldTransfer } from '../cinematic/worldTransfer.js';
import { prologueDndSceneA, prologueDndSceneB } from '../cinematic/prologueDndScenes.js';
import { cinematicStages } from '../cinematic/prologueStage.js';
import '../cinematic/cinematic.css';
import { createAppShell } from './shell.js';
import { openMenuScreen } from './menuScreen.js';
import { openProductMenuScreen } from './productMenuScreen.js';
import type { ProductSlot } from './productMenuScreen.js';
import { openPauseMenu } from './pauseMenu.js';
import { squadBindings, squadPortraitFor, squadRoster } from './squad.js';
import { openPartyScreen, type PartyTab } from './partyScreen.js';
import { STARTING_INVENTORY } from './storyLoot.js';
import { CONSUMABLES, consumableById } from '../consumables.js';
import { squadContent } from '../../src/content/squadEncounters.js';
import { partyOf, resolveFixtureTactical } from './fixtureTypes.js';
import { storyCampaignDescriptor, storyCampaignFixture } from './storyCampaign.js';
import type { AppFixture } from './fixtureTypes.js';
import { activityScreen, resultMessage } from './flow.js';
import { decodeCampaignSnapshot, encodeCampaignSnapshot } from '../../src/persistence/campaignSnapshot.js';
import type { CampaignSnapshot, CampaignSaveContext } from '../../src/persistence/campaignSnapshot.js';
import { campaignSlots, createCampaignStorage } from '../persistence/campaignStorage.js';
import type { CampaignSlot } from '../persistence/campaignStorage.js';
import { openRestScreen } from '../rest/restScreen.js';
import { createBattleDialogue } from '../../src/narrative/battleDialogue.js';
import { openBattleDialogueOverlay } from '../narrative/battleDialogueOverlay.js';
import { createTacticalBattleScreen } from '../tactical/screen.js';
import type { TacticalScreen, TacticalTurnResult } from '../tactical/screen.js';
import type { TacticalCommand } from '../../src/presentation/tacticalBattleSession.js';
import type { BattleFact } from '../../src/presentation/battleFacts.js';
import { createGameAudio, gameAudioIds } from '../audio/gameAudio.js';
import { audioCatalog } from '../audio/catalogData.js';
import { catalogIds } from '../audio/catalog.js';
import { openSettingsScreen } from './settingsScreen.js';
import { createBoardZoomSettings } from '../tactical/boardZoom.js';
import { musicForChapter } from './chapterMusic.js';
import { awaitAssets } from '../assets/loadingOverlay.js';
import { battleAssetUrls, bodyAssetUrls, coreAssetUrls, dialogueAssetUrls, partyAssetUrls } from '../assets/manifest.js';
import { mapLandscapeUrl } from '../campaign/mapLandscape.js';

import { openDeathScene } from '../../src/narrative/deathScene.js';

interface CommandBus {
  readonly dispatch: (command: Command<EncounterCommands>) => Promise<CommandResult>;
  readonly dispose: () => void;
}

interface ActiveRun {
  readonly slot: CampaignSlot;
  savedBytes: string | null;
  readonly fixture: AppFixture;
  readonly generation: number;
  readonly campaign: CampaignOwner;
  readonly controller: ReturnType<typeof createEncounterController>;
  readonly bus: CommandBus;
  readonly player: NarrativePlayer;
  content: Content;
  readonly fullContent: Content;
  readonly rosterState: { content: Content };
  progression: ProgressionState;
  lastReward: ProgressionReward | null;
  readonly resources: RunResources;
  readonly party: readonly ActorBinding[];
  readonly inventory: readonly { readonly potionId: string; readonly quantity: number }[];
  readonly reserves: NonNullable<CampaignSnapshot['reserves']>;
  /** Gold earned through authored story rewards; spending/shops are not implemented. */
  gold: number;
  readonly factBuffer: Map<string, BattleFact[]>;
  /** Authored scene effects waiting for the next activity result transition. */
  pendingFlags: Readonly<Record<string, StoryScalar>>;
  /** Story effects for the active combat result, applied inside the controller transition. */
  readonly storyResultFlags: { current: Record<string, StoryScalar> };
  /** Story-authored combat bark consumer and its overlay pump. */
  readonly storyBarks: { current: ReturnType<typeof createStoryBarks> | null; pump: (() => void) | null };
  /** The party panel opens by itself only on the first map entry of a new run. */
  partyPrompted: boolean;
  sequence: number;
  selectedMapStageId: string | null;
  readonly dialogue: { readonly consumer: ReturnType<typeof createBattleDialogue>;
    notify: (() => void) | null; unsubscribe: () => void } | null;
}

const messageOf = (error: unknown): string => error instanceof Error ? error.message : String(error);
/** Development fixtures stay out of the product menu unless explicitly requested. */
const devFixturesVisible = (): boolean => new URLSearchParams(location.search).get('fixtures') === 'dev';
let devFixtureCache: readonly AppFixture[] | null = null;
async function devFixtures(): Promise<readonly AppFixture[]> {
  if (!devFixturesVisible()) return [];
  if (!devFixtureCache) devFixtureCache = (await import('./fixtures.js')).shellFixtures;
  return devFixtureCache;
}
const failure = (message: string, code = 'invalid-command'): ConditionResult<never> =>
  ({ ok: false, error: { code, path: 'command', message } });

function saveStateLabel(phase: string): string {
  if (phase === 'completed') return 'Campaign complete';
  if (phase === 'defeated') return 'Defeat recorded';
  return 'In progress';
}

function fixtureContent(fixture: AppFixture, party?: readonly ActorBinding[]): Content {
  const loaded = loadContent(JSON.stringify(fixture.content ?? data), catalogIds(audioCatalog));
  if (!loaded.ok) throw new Error(loaded.error.message);
  if (!fixture.squad || !party?.length) return loaded.value;
  return squadContent(loaded.value, party.map((binding) => binding.actorDefinitionId));
}
const fixtureEncounter = (fixture: AppFixture): string => fixture.encounterId ?? 'test-4v2';

function saveContext(id: string, party?: readonly ActorBinding[]): CampaignSaveContext | undefined {
  const fixture = devFixtureCache?.find((entry) => entry.id === id)
    ?? (id === storyCampaignDescriptor.id ? storyCampaignFixture : undefined);
  if (!fixture) return undefined;
  try {
    const chosen = party?.length ? party : partyOf(fixture);
    const content = fixtureContent(fixture, chosen);
    const resources = initializeRunResources(content, fixtureEncounter(fixture), chosen);
    if (!resources.ok) throw new Error(resources.error.message);
    const choices: Record<string, readonly string[]> = Object.create(null);
    for (const scene of Object.values(fixture.scenes)) for (const step of scene.steps) {
      if (step.kind === 'choice') choices[step.choiceId] = step.options.map((option) => option.id);
    }
    Object.assign(choices, fixture.choices ?? {});
    const initialReserves = fixture.squad ? squadRoster().flatMap((hero) => {
      const bindings = squadBindings([hero.id]);
      const initial = initializeRunResources(fixtureContent(fixture, bindings), fixtureEncounter(fixture), bindings);
      if (!initial.ok) throw new Error(initial.error.message);
      return initial.value.map(({ sheetId: _sheet, memberId: _member, ...entry }) => entry);
    }) : [];
    return { definition: fixture.definition, references: fixture.references, initialResources: resources.value, initialReserves,
      sceneIds: [...Object.values(fixture.scenes).map((scene) => scene.id), ...(fixture.sceneIds ?? []),
        ...(fixture.firstDeath ? [fixture.firstDeath.id] : [])], choices };
  } catch { return undefined; }
}

function createRun(fixture: AppFixture, generation: number, slot: CampaignSlot, savedBytes: string | null,
  restored?: { readonly snapshot: CampaignSnapshot; readonly owner: CampaignOwner },
  onFact?: (fact: BattleFact, causationId: string) => void,
  squad?: readonly ActorBinding[]): ActiveRun {
  const encounterId = fixtureEncounter(fixture);
  const party = restored ? restored.snapshot.party : squad ?? partyOf(fixture);
  const fullContent = fixtureContent(fixture, party);
  const canProgress = party.every((binding) => heroCatalog.heroes.some((hero) => hero.id === binding.actorDefinitionId));
  const progression = canProgress
    ? (restored?.snapshot.progression
      ? normalizeProgression(restored.snapshot.progression, party, heroCatalog.heroes)
      : initialProgression(party, heroCatalog.heroes))
    : { characters: [], awardedSteps: [] };
  const content = canProgress ? progressionContent(fullContent, progression) : fullContent;
  const rosterState = { content };
  const created = restored ? { ok: true as const, value: restored.owner }
    : createCampaign(fixture.definition, fixture.references, { instanceId: `${fixture.id}-run-${generation}`,
      audioIds: catalogIds(audioCatalog) });
  if (!created.ok) throw new Error(created.error.message);
  const resources = restored ? { ok: true as const, value: restored.snapshot.resources }
    : initializeRunResources(fullContent, encounterId, party);
  if (!resources.ok) throw new Error(resources.error.message);
  const inventory = restored ? restored.snapshot.inventory ?? []
    : STARTING_INVENTORY.map((entry) => ({ ...entry }));
  const storyResultFlags: { current: Record<string, StoryScalar> } = { current: {} };
  const storyBarks: ActiveRun['storyBarks'] = { current: null, pump: null };
  const controller = createEncounterController({ campaign: created.value, resources: resources.value, inventory,
    resultFlags: () => storyResultFlags.current,
    roster: () => ({ content: rosterState.content, seed: 2, bindings: party }), rests: fixture.rests ?? new Set<string>(),
    tactical: (activity: { readonly definitionId: string }) => resolveFixtureTactical(fixture, activity.definitionId) });
  const dispatcher = createDispatcher<EncounterCommands, EncounterEvents>({ sessionId: `shell-${generation}`,
    streamId: `shell-stream-${generation}`, onSubscriberError: () => {} });
  dispatcher.registerHandler('activity.start', controller.startHandler);
  dispatcher.registerHandler('combat.open', controller.openHandler);
  dispatcher.registerHandler('combat.act', controller.actionHandler);
  dispatcher.registerHandler('rest.confirm', controller.restHandler);
  dispatcher.registerHandler('choice.resolve', {
    owner: 'campaign', currentRevision: created.value.startHandler.currentRevision,
    prepare: (command) => created.value.prepareChoice({ instanceId: command.target.instanceId,
      expectedRevision: command.target.expectedRevision, choiceId: command.payload.choiceId,
      optionId: command.payload.optionId,
      ...(command.payload.flags === undefined ? {} : { flags: command.payload.flags }) }),
  });
  dispatcher.registerHandler('activity.resolve', {
    owner: 'campaign', currentRevision: created.value.startHandler.currentRevision,
    prepare: (command) => created.value.prepareResult({ instanceId: command.target.instanceId,
      expectedRevision: command.target.expectedRevision, activityInstanceId: command.payload.activityInstanceId,
      method: command.payload.method,
      ...(command.payload.deaths === undefined ? {} : { deaths: command.payload.deaths }),
      ...(command.payload.flags === undefined ? {} : { flags: command.payload.flags }) }),
  });
  const dialogue: ActiveRun['dialogue'] = fixture.battleDialogue ? {
    consumer: createBattleDialogue(fixture.battleDialogue), notify: null, unsubscribe: () => {},
  } : null;
  const factBuffer = new Map<string, BattleFact[]>();
  dispatcher.subscribe('combat.transition', (event) => {
    const list = factBuffer.get(event.causationId) ?? [];
    list.push(event.payload.fact);
    factBuffer.set(event.causationId, list);
  });
  if (onFact) dispatcher.subscribe('combat.transition', (event) => onFact(event.payload.fact, event.causationId));
  const barkSubscription = dispatcher.subscribe('combat.transition', (event) => {
    const consumer = dialogue?.consumer ?? storyBarks.current;
    if (!consumer) return;
    const battle = controller.view()?.battle;
    if (!battle) return;
    const actors = battle.snapshot.combat.encounter.combatants;
    const currentResources = controller.resources();
    const speakers = party.map((binding, index) => {
      const actor = actors.find((entry) => entry.id === binding.actorInstanceId);
      const sheet = currentResources.find((entry) => entry.sheetId === binding.sheetId);
      return { memberId: binding.memberId,
        label: `${content.actors.find((entry) => entry.id === binding.actorDefinitionId)?.name ?? 'Companion'} ${index + 1}`,
        present: true, sheetAlive: sheet?.status === 'alive' && actor?.status !== 'dead',
        combatActorId: actor?.id ?? null, combatAlive: actor?.status === 'alive' };
    });
    consumer.accept({ id: event.id, sequence: event.sequence, streamId: event.streamId,
      encounterId: event.payload.encounterId, activityInstanceId: event.activityInstanceId ?? '', fact: event.payload.fact }, speakers);
    if (dialogue) dialogue.notify?.(); else storyBarks.pump?.();
  });
  if (dialogue) dialogue.unsubscribe = barkSubscription;
  return { fixture, generation, slot, savedBytes, campaign: created.value, controller, bus: dispatcher,
    player: createNarrativePlayer({ consumed: restored?.snapshot.consumedScenes ?? [] }),
    content, fullContent, rosterState, progression, lastReward: null,
    resources: resources.value, party, get inventory() { return controller.inventory(); },
    reserves: restored?.snapshot.reserves ?? [], gold: restored?.snapshot.gold ?? 0, factBuffer, pendingFlags: {}, storyResultFlags, storyBarks,
    partyPrompted: !!restored,
    sequence: 0, selectedMapStageId: null, dialogue };
}

/** Development application composition: menu → map → dialogue or battle → result → map. */
export function startApplication(root: HTMLElement, battleHost: HTMLElement): { readonly dispose: () => void } {
  const shell = createAppShell(root);
  const appLifetime = new AbortController();
  const audio = createGameAudio(() => window.localStorage);
  const boardZoomSettings = createBoardZoomSettings(() => window.localStorage);
  // Interface sounds are global: menu, HUD and battle overlays all live under the document.
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest('button')) audio.playUi(gameAudioIds.ui.confirm);
  }, { signal: appLifetime.signal });
  let run: ActiveRun | null = null;
  let generation = 0;
  let mapToken = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let tacticalScreen: TacticalScreen | null = null;
  let dialogueOverlay: ReturnType<typeof openBattleDialogueOverlay> | null = null;
  let dialogueSession: NarrativeSession | null = null;
  let disposed = false;
  const storage = createCampaignStorage(() => window.localStorage);
  let selectedSlot: CampaignSlot = 1;
  let saveError = '';
  let deathSceneToken = 0;
  let storySceneToken = 0;
  let prologueToken = 0;
  let pauseScreen: ReturnType<typeof openPauseMenu> | null = null;
  let settingsOverlay: ReturnType<typeof openSettingsScreen> | null = null;

  /** Overlays above the tactical battle belong to the frame, not the app screen behind it. */
  const overlayLayer = (): HTMLElement => root.closest<HTMLElement>('.game-frame') ?? root;

  function autosave(active: ActiveRun): void {
    if (disposed || run !== active || active.generation !== generation) return;
    const checkpoint = active.campaign.checkpoint();
    if (!checkpoint) return;
    try {
      const bytes = encodeCampaignSnapshot({ saveVersion: 2, fixtureId: active.fixture.id, campaign: checkpoint,
        party: active.party, resources: active.controller.resources(), consumedScenes: active.player.consumedScenes(),
        inventory: active.inventory, reserves: active.reserves,
        ...(active.gold > 0 ? { gold: active.gold } : {}),
        ...(active.progression.characters.length > 0 ? { progression: active.progression } : {}) }, saveContext);
      const result = storage.write(active.slot, bytes, active.savedBytes);
      if (!result.ok) throw new Error(result.message);
      active.savedBytes = bytes;
      saveError = '';
    } catch (error) { saveError = `Autosave failed for slot ${active.slot}: ${messageOf(error)}`; }
    shell.setMessage(saveError);
  }

  /** Awards XP once per resolved combat step; level-ups refresh the roster used by the next battle. */
  function awardFinishedEncounter(active: ActiveRun): void {
    if (disposed || run !== active || active.progression.characters.length === 0) return;
    const view = active.campaign.view();
    const resolution = view.resolutions.at(-1);
    if (!resolution || resolution.method === 'defeat') { active.lastReward = null; return; }
    const step = active.fixture.definition.chapters.flatMap((chapter) => chapter.stages)
      .flatMap((stage) => stage.steps).find((entry) => entry.id === resolution.stepId);
    if (!step || (step.type !== 'combat' && step.type !== 'boss')) return;
    const xp = encounterXp(step.encounterId);
    if (xp <= 0) return;
    try {
      const reward = awardEncounter(active.progression, { stepId: step.id, party: active.party, xp,
        heroes: heroCatalog.heroes });
      if (!reward.awarded) return;
      active.progression = reward.state;
      active.content = progressionContent(active.fullContent, active.progression);
      active.rosterState.content = active.content;
      active.lastReward = reward;
      autosave(active);
    } catch (error) { shell.setMessage(`Progression failed: ${messageOf(error)}`); }
  }

  function clearTimer(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }
  function closeSettingsOverlay(): void {
    settingsOverlay?.dispose();
    settingsOverlay = null;
  }
  function closePause(): void {
    closeSettingsOverlay();
    pauseScreen?.dispose();
    pauseScreen = null;
  }
  function settingsOptions(onClose: () => void) {
    return {
      levels: audio.levels,
      onChange(levels: typeof audio.levels) {
        const saved = audio.setLevels(levels);
        if (!saved.ok) shell.setMessage(saved.message);
      },
      boardZoom: boardZoomSettings.read(),
      onBoardZoomChange(zoom: number) {
        const saved = boardZoomSettings.write(zoom);
        if (!saved.ok) shell.setMessage(saved.message);
      },
      onClose,
    };
  }
  function openSettingsOverlay(): void {
    if (settingsOverlay || !run) return;
    settingsOverlay = openSettingsScreen(overlayLayer(), settingsOptions(() => {
      settingsOverlay = null;
      overlayLayer().querySelector<HTMLButtonElement>('[data-testid="pause-settings"]')?.focus();
    }));
  }
  function openPause(): void {
    if (disposed || !run || pauseScreen) return;
    // The tactical battle host is a fixed layer above #app-screen; appending the pause
    // menu to the frame keeps it clickable over the battle and inside the game viewport.
    pauseScreen = openPauseMenu(overlayLayer(), {
      onResume: closePause,
      onSettings: openSettingsOverlay,
      onQuit() { closePause(); void showMenu(); },
    });
  }
  function disposeRun(): void {
    deathSceneToken++;
    storySceneToken++;
    prologueToken++;
    mapToken++;
    closePause();
    clearTimer();
    dialogueOverlay?.dispose();
    dialogueOverlay = null;
    run?.dialogue?.unsubscribe();
    run?.dialogue?.consumer.dispose();
    dialogueSession?.dispose();
    dialogueSession = null;
    tacticalScreen?.dispose();
    tacticalScreen = null;
    audio.stopAmbience();
    craftedAbility.clear();
    battleHost.classList.remove('is-tactical');
    battleHost.dataset.active = 'false';
    run?.controller.dispose();
    run?.bus.dispose();
    run = null;
  }
  function playAbilityAudio(active: ActiveRun, abilityId: string, slot: 'cast' | 'hit' | 'miss'): void {
    const ability = active.content.abilities.find((entry) => entry.id === abilityId);
    audio.playEffect(ability?.audio?.[slot]);
  }

  /** One ability command can produce several facts; remember its ability while they arrive. */
  const craftedAbility = new Map<string, string>();
  function playCombatAudio(active: ActiveRun, fact: BattleFact, causationId: string): void {
    if (fact.type === 'action.resolved') {
      const action = fact.action;
      if (action.kind === 'attack' || action.kind === 'multi-attack') {
        craftedAbility.set(causationId, action.abilityId);
        playAbilityAudio(active, action.abilityId, 'cast');
        if (action.attacks.length > 0 && action.attacks.every((attack) => !attack.hit)) {
          playAbilityAudio(active, action.abilityId, 'miss');
        }
      } else if (action.kind === 'heal') {
        craftedAbility.set(causationId, action.abilityId);
        playAbilityAudio(active, action.abilityId, 'cast');
      }
    } else if (fact.type === 'damage.applied' && fact.cause === 'action') {
      const abilityId = craftedAbility.get(causationId);
      if (abilityId) playAbilityAudio(active, abilityId, 'hit');
    } else if (fact.type === 'encounter.completed') {
      craftedAbility.clear();
    }
  }

  function showSettings(): void {
    if (disposed || settingsOverlay) return;
    settingsOverlay = openSettingsScreen(overlayLayer(), settingsOptions(() => {
      settingsOverlay = null;
      root.querySelector<HTMLButtonElement>('[data-testid="menu-audio-settings"]')?.focus();
    }));
  }

  async function showMenu(): Promise<void> {
    if (disposed) return;
    generation++;
    prologueToken++;
    disposeRun();
    shell.setTitle('Discord Survivors 2');
    shell.setMenuVisible(false);
    shell.setMessage(saveError);
    audio.stopAmbience();
    audio.setMusic(gameAudioIds.menuMusic);
    const fixtures = await devFixtures();
    const story = storyCampaignFixture;
    const contents = new Map<string, Content>();
    const productSlots: ProductSlot[] = campaignSlots.map((id) => {
      const title = `Game ${id}`;
      const stored = storage.read(id);
      if (!stored.ok) return { id, title, chapter: null, stage: null, state: 'Save unavailable', loadable: false, empty: false, party: [] };
      if (stored.value === null) return { id, title, chapter: null, stage: null, state: 'Empty', loadable: false, empty: true, party: [] };
      const decoded = decodeCampaignSnapshot(stored.value, saveContext);
      if (!decoded.ok) return { id, title, chapter: null, stage: null, state: 'Cannot be loaded', loadable: false, empty: false, party: [] };
      const fixture = fixtures.find((entry) => entry.id === decoded.snapshot.fixtureId)
        ?? (decoded.snapshot.fixtureId === storyCampaignDescriptor.id ? story : undefined);
      const view = decoded.owner.view();
      const chapterIndex = fixture?.definition.chapters.findIndex((entry) => entry.id === view.chapterId) ?? -1;
      const chapter = chapterIndex >= 0 ? fixture!.definition.chapters[chapterIndex] : undefined;
      const stageIndex = chapter?.stages.findIndex((entry) => entry.id === view.stageId) ?? -1;
      const stage = stageIndex >= 0 ? chapter!.stages[stageIndex] : undefined;
      let content = fixture ? contents.get(fixture.id) : undefined;
      if (fixture && !content) {
        try { content = fixtureContent(fixture); contents.set(fixture.id, content); } catch { content = undefined; }
      }
      const party = decoded.snapshot.party.flatMap((binding) => {
        const art = squadPortraitFor(binding.actorDefinitionId);
        if (!art) return [];
        const name = content?.actors.find((entry) => entry.id === binding.actorDefinitionId)?.name
          ?? binding.actorDefinitionId;
        return [{ name, ...art }];
      });
      return {
        id, title,
        chapter: chapter ? chapter.title : null,
        stage: stage ? stage.title : null,
        state: saveStateLabel(view.phase), loadable: true, empty: false, party,
      };
    });
    const menuOptions = {
      fixtures: [...fixtures.map(({ id, label }) => ({ id, label })), { ...storyCampaignDescriptor }],
      onStart: (fixtureId: string) => { void startRun(fixtureId); },
      selectedSlot,
      slots: campaignSlots.map((id) => {
        const stored = storage.read(id);
        if (!stored.ok) return { id, label: stored.message, loadable: false };
        if (stored.value === null) return { id, label: 'Empty', loadable: false };
        const decoded = decodeCampaignSnapshot(stored.value, saveContext);
        return { id, label: decoded.ok ? `${decoded.snapshot.fixtureId} · ${decoded.owner.view().phase}`
          : `${decoded.code}: ${decoded.message}`, loadable: decoded.ok };
      }),
      onSelectSlot(slot: CampaignSlot) {
        selectedSlot = slot;
        if (devFixturesVisible()) void showMenu();
      },
      onLoad: () => { void loadRun(); },
    };
    shell.show(devFixturesVisible()
      ? openMenuScreen(shell.content, menuOptions)
      : openProductMenuScreen(shell.content, { ...menuOptions, slots: productSlots,
        onNewGame: () => { void startRun(storyCampaignDescriptor.id); },
        onSettings: showSettings }), { bar: devFixturesVisible() });
  }
  async function showParty(initialTab: PartyTab = 'summary', notice = ''): Promise<void> {
    const active = run;
    if (disposed || !active || active.fixture.id !== storyCampaignDescriptor.id) return;
    const partyGeneration = generation;
    await awaitAssets('Cargando grupo…', partyAssetUrls());
    if (disposed || run !== active || generation !== partyGeneration) return;
    const sheets = active.controller.resources();
    const roster = squadRoster().map((hero) => {
      const sheet = sheets.find((entry) => entry.actorDefinitionId === hero.id)
        ?? active.reserves.find((entry) => entry.actorDefinitionId === hero.id);
      const actor = active.content.actors.find((entry) => entry.id === hero.id);
      const authored = heroCatalog.heroes.find((entry) => entry.id === hero.id);
      const abilities = (actor?.abilityIds ?? []).map((abilityId) => {
        const definition = active.content.abilities.find((entry) => entry.id === abilityId);
        const use = sheet?.uses.find((entry) => entry.abilityId === abilityId);
        return { name: definition?.name ?? abilityId,
          description: definition?.description ?? '',
          unlockLevel: authored ? Number(Object.entries(authored.abilitiesByLevel)
            .find(([, ids]) => ids.includes(abilityId))?.[0]) || undefined : undefined,
          healing: definition?.effects.some((effect) => effect.type === 'heal') ?? false,
          uses: definition?.uses === undefined ? '∞'
            : sheet ? `${use?.remaining ?? 0}/${definition.uses}` : '—' };
      });
      return { ...hero, hp: sheet?.hp ?? null, maxHp: sheet?.maxHp ?? actor?.maxHp ?? null,
        // Unlock tiers exist in authored content; persistent sheets do not supply a current level yet.
        level: null,
        status: sheet ? sheet.status : 'reserve' as const,
        stats: { attack: actor?.attackBonus ?? 0, defense: actor?.defense ?? 0,
          speed: actor?.speed ?? 0, move: actor?.movement?.allowance ?? 0 },
        abilities };
    });
    const screen = openPartyScreen(root, {
      roster,
      initialTab,
      notice,
      selected: active.party.map((binding) => binding.actorDefinitionId),
      applied: active.party.map((binding) => binding.actorDefinitionId),
      consumables: consumedItems(active.inventory),
      gold: active.gold,
      onClose() { screen.dispose(); },
      onApply(ids) { screen.dispose(); rebuildWithSquad(active, ids); },
      onUseItem(heroId, potionId) { screen.dispose(); useItem(heroId, potionId); },
    });
  }
  function rebuildRun(active: ActiveRun, party: readonly ActorBinding[], resources: RunResources,
    inventory: ActiveRun['inventory'], reserves = active.reserves): boolean {
    if (disposed || run !== active) return false;
    const checkpoint = active.campaign.checkpoint();
    if (!checkpoint) { saveError = 'Vuelve al mapa y guarda la partida antes de cambiar el grupo'; shell.setMessage(saveError); return false; }
    let candidate: ActiveRun | undefined;
    try {
      const created = createCampaign(active.fixture.definition, active.fixture.references,
        { instanceId: checkpoint.view.instanceId, checkpoint, audioIds: catalogIds(audioCatalog) });
      if (!created.ok) throw new Error(created.error.message);
      const snapshot: CampaignSnapshot = { saveVersion: 2, fixtureId: active.fixture.id,
        campaign: checkpoint, party, resources, consumedScenes: active.player.consumedScenes(), inventory, reserves,
        ...(active.gold > 0 ? { gold: active.gold } : {}),
        ...(active.progression.characters.length > 0 ? { progression: active.progression } : {}) };
      candidate = createRun(active.fixture, generation + 1, active.slot, active.savedBytes,
        { snapshot, owner: created.value },
        (fact, causationId) => { if (run) playCombatAudio(run, fact, causationId); }, party);
      // Persist the complete candidate before replacing any live run state.
      const bytes = encodeCampaignSnapshot(snapshot, saveContext);
      const saved = storage.write(active.slot, bytes, active.savedBytes);
      if (!saved.ok) throw new Error(saved.message);
      candidate.savedBytes = bytes;
      generation++;
      disposeRun();
      candidate.partyPrompted = true;
      run = candidate;
      saveError = '';
      showMap();
      return true;
    } catch (error) {
      candidate?.dialogue?.unsubscribe();
      candidate?.dialogue?.consumer.dispose();
      candidate?.controller.dispose();
      candidate?.bus.dispose();
      saveError = `No se pudo guardar el grupo: ${messageOf(error)}`;
      shell.setMessage(saveError);
      return false;
    }
  }
  function rebuildWithSquad(active: ActiveRun, ids: readonly string[]): void {
    if (disposed || run !== active) return;
    try {
      const party = squadBindings(ids);
      const content = fixtureContent(active.fixture, party);
      const initial = initializeRunResources(content, fixtureEncounter(active.fixture), party);
      if (!initial.ok) throw new Error(initial.error.message);
      const previous = [...active.controller.resources(), ...active.reserves];
      const reserves = previous.filter((sheet) => !ids.includes(sheet.actorDefinitionId))
        .map((sheet) => ({ actorDefinitionId: sheet.actorDefinitionId, hp: sheet.hp, maxHp: sheet.maxHp,
          status: sheet.status, uses: sheet.uses }));
      const resources = party.map((binding) => {
        const kept = previous.find((sheet) => sheet.actorDefinitionId === binding.actorDefinitionId);
        return kept ? { ...kept, sheetId: binding.sheetId, memberId: binding.memberId }
          : initial.value.find((sheet) => sheet.memberId === binding.memberId)!;
      });
      if (!rebuildRun(active, party, resources, active.inventory, reserves)) showParty('formation', saveError);
    } catch (error) { shell.setMessage(messageOf(error)); }
  }
  function consumedItems(inventory: ActiveRun['inventory']) {
    const quantities = new Map(inventory.map((entry) => [entry.potionId, entry.quantity]));
    const labels: Readonly<Record<string, string>> = {
      potion: 'Poción curativa', 'vitality-potion': 'Poción de vitalidad', antidote: 'Antídoto', stimulant: 'Estimulante',
    };
    const conditionDescriptions: Readonly<Record<string, string>> = {
      antidote: 'Cura el envenenamiento de un aliado al alcance. Solo en combate.',
      stimulant: 'Elimina el aturdimiento de un aliado al alcance. Solo en combate.',
    };
    const known = CONSUMABLES.flatMap((entry) => {
      const quantity = quantities.get(entry.id) ?? 0;
      if (quantity <= 0) return [];
      const healing = entry.potion.healing;
      const description = healing > 0 ? `Recupera ${healing} HP. No revive a los aliados caídos.`
        : conditionDescriptions[entry.id] ?? entry.description;
      return [{ id: entry.id, label: labels[entry.id] ?? entry.label, description, quantity, healing }];
    });
    const extra = inventory.filter((entry) => !consumableById(entry.potionId) && entry.quantity > 0)
      .map((entry) => ({ id: entry.potionId, label: entry.potionId, description: '', quantity: entry.quantity, healing: 0 }));
    return [...known, ...extra];
  }
  function useItem(heroId: string, potionId: string): void {
    const active = run;
    if (!active) return;
    const definition = consumableById(potionId);
    if (!definition || definition.potion.healing <= 0) {
      shell.setMessage('Ese objeto solo se puede usar en combate');
      showParty('inventory');
      return;
    }
    const binding = active.party.find((entry) => entry.actorDefinitionId === heroId);
    const sheet = binding ? active.controller.resources().find((entry) => entry.sheetId === binding.sheetId) : undefined;
    const stock = active.inventory.find((entry) => entry.potionId === potionId)?.quantity ?? 0;
    if (!binding || !sheet || sheet.status !== 'alive' || sheet.hp >= sheet.maxHp) {
      shell.setMessage('Ese aliado no puede usar este objeto');
      showParty();
      return;
    }
    if (stock < 1) { shell.setMessage('No quedan unidades de ese objeto'); showParty(); return; }
    const resources = active.controller.resources().map((entry) => entry.sheetId === sheet.sheetId
      ? { ...entry, hp: Math.min(entry.maxHp, entry.hp + definition.potion.healing) } : entry);
    const inventory = active.inventory
      .map((entry) => entry.potionId === potionId ? { ...entry, quantity: entry.quantity - 1 } : entry)
      .filter((entry) => entry.quantity > 0);
    if (!rebuildRun(active, active.party, resources, inventory)) {
      showParty('inventory', saveError);
      return;
    }
    if (run) {
      const healed = run.controller.resources().find((entry) => entry.actorDefinitionId === heroId);
      showParty('inventory', healed && healed.hp > sheet.hp ? `HP ${sheet.hp} → ${healed.hp}` : '');
    }
  }
  async function loadRun(): Promise<void> {
    const stored = storage.read(selectedSlot);
    if (!stored.ok) { shell.setMessage(stored.message); return; }
    if (stored.value === null) { shell.setMessage('Save slot is empty'); return; }
    const decoded = decodeCampaignSnapshot(stored.value, saveContext);
    if (!decoded.ok) { shell.setMessage(decoded.message); return; }
    let fixture = (await devFixtures()).find((entry) => entry.id === decoded.snapshot.fixtureId);
    if (!fixture && decoded.snapshot.fixtureId === storyCampaignDescriptor.id) fixture = storyCampaignFixture;
    if (!fixture) { shell.setMessage(`Unknown fixture: ${decoded.snapshot.fixtureId}`); return; }
    if (disposed) return;
    try {
      const candidate = createRun(fixture, generation + 1, selectedSlot, stored.value, decoded,
        (fact, causationId) => { if (run) playCombatAudio(run, fact, causationId); });
      generation++;
      disposeRun();
      run = candidate;
      saveError = '';
      candidate.selectedMapStageId = candidate.campaign.view().stageId;
      if (!showDeathScene(candidate, showMap)) showMap();
    } catch (error) { shell.setMessage(messageOf(error)); }
  }
  function confirmReplacement(fixtureId: string, slot: CampaignSlot, bytes: string, squad?: readonly string[]): void {
    const lifetime = new AbortController();
    const section = document.createElement('section');
    section.className = 'app-result';
    const heading = document.createElement('h1');
    heading.textContent = `Replace save in slot ${slot}?`;
    const detail = document.createElement('p');
    detail.textContent = 'Starting a new run replaces this saved campaign permanently. Cancel keeps it unchanged.';
    const confirm = document.createElement('button');
    confirm.textContent = 'Replace save and start';
    confirm.dataset.testid = 'save-overwrite-confirm';
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancel';
    cancel.dataset.testid = 'save-overwrite-cancel';
    confirm.addEventListener('click', () => startRun(fixtureId,
      squad ? { slot, bytes, squad } : { slot, bytes }), { signal: lifetime.signal });
    cancel.addEventListener('click', showMenu, { signal: lifetime.signal });
    section.append(heading, detail, confirm, cancel);
    shell.content.replaceChildren(section);
    shell.show({ dispose() { lifetime.abort(); section.remove(); } });
  }
  async function startRun(fixtureId: string,
    confirmation?: { slot: CampaignSlot; bytes: string; squad?: readonly string[] },
    squad?: readonly string[]): Promise<void> {
    if (disposed) return;
    let fixture = (await devFixtures()).find((entry) => entry.id === fixtureId);
    if (!fixture && fixtureId === storyCampaignDescriptor.id) fixture = storyCampaignFixture;
    if (!fixture) { shell.setMessage(`Unknown fixture: ${fixtureId}`); return; }
    if (disposed) return;
    const chosenSquad = squad ?? confirmation?.squad;
    const stored = storage.read(selectedSlot);
    if (!stored.ok) { shell.setMessage(stored.message); return; }
    if (confirmation && (confirmation.slot !== selectedSlot || confirmation.bytes !== stored.value)) {
      shell.setMessage('Save slot changed; cancel and try again'); return;
    }
    if (stored.value !== null && !confirmation) {
      confirmReplacement(fixtureId, selectedSlot, stored.value, chosenSquad);
      return;
    }
    try {
      const candidate = createRun(fixture, generation + 1, selectedSlot, stored.value, undefined,
        (fact, causationId) => { if (run) playCombatAudio(run, fact, causationId); },
        chosenSquad ? squadBindings(chosenSquad) : undefined);
      generation++;
      disposeRun();
      run = candidate;
      autosave(candidate);
      if (fixture.id === storyCampaignDescriptor.id) playPrologue(candidate, showMap);
      else showMap();
    } catch (error) {
      shell.setMessage(messageOf(error));
      void showMenu();
      return;
    }
  }
  /**
   * The approved prologue belongs to a brand-new campaign only. A restored save
   * resumes at its saved map boundary, never rewatches the cinematic.
   */
  function playPrologue(active: ActiveRun, continuation: () => void): void {
    const token = ++prologueToken;
    const isCurrent = () => !disposed && run === active && generation === active.generation && token === prologueToken;
    shell.setTitle(`${active.fixture.label} · Prólogo`);
    shell.setMenuVisible(false);
    shell.setMessage(saveError);
    audio.setMusic(gameAudioIds.prologueMusic);
    const playNarrative = async (
      scene: Parameters<typeof createNarrativeSession>[0],
      done: (result: 'completed' | 'skipped' | 'failed') => void,
    ): Promise<{ readonly dispose: () => void } | null> => {
      await awaitAssets('Cargando historia…', dialogueAssetUrls(scene.cast, { stagePlan: cinematicStages[scene.id] }));
      if (!isCurrent()) return null;
      const opened = createNarrativeSession(scene, storyContextOf(active));
      if (!opened.ok) { done('failed'); return null; }
      const session = opened.value;
      let finished = false;
      const screen = openDialogueScreen(shell.content, session.view(), {
        backdrop: 'void',
        motion: 'none',
        stagePlan: cinematicStages[scene.id],
        castStyle: 'portraits',
        advance() {
          if (finished) return { ok: false, message: 'Scene finished' };
          const result = session.advance();
          if (!result.ok) return { ok: false, message: result.message };
          if (result.value.phase === 'finished') {
            finished = true;
            queueMicrotask(() => { if (isCurrent()) done('completed'); });
          }
          return { ok: true, view: result.value };
        },
        choose() { return { ok: false, message: 'This scene has no campaign choices' }; },
      });
      return { dispose() { finished = true; session.dispose(); screen.dispose(); } };
    };
    type PrologueScreen = { readonly dispose: () => void };
    type PrologueStep = (root: HTMLElement, done: (result: 'completed' | 'skipped' | 'failed') => void) =>
      PrologueScreen | Promise<PrologueScreen | null> | null;
    const playlist: readonly PrologueStep[] = [
      (root: HTMLElement, done: (result: 'completed' | 'skipped' | 'failed') => void) =>
        openCinematicScreen(root, prologueSceneOne, { onFinish: done }),
      (root: HTMLElement, done: (result: 'completed' | 'skipped' | 'failed') => void) =>
        openWorldTransfer(root, () => done('completed')),
      (_root: HTMLElement, done: (result: 'completed' | 'skipped' | 'failed') => void) =>
        playNarrative(prologueDndSceneA, done),
      (_root: HTMLElement, done: (result: 'completed' | 'skipped' | 'failed') => void) =>
        playNarrative(prologueDndSceneB, done),
    ];
    const playAt = (index: number): void => {
      if (!isCurrent()) return;
      const step = playlist[index];
      if (!step) { continuation(); return; }
      void Promise.resolve(step(shell.content, (result) => {
        if (!isCurrent()) return;
        if (result === 'failed') shell.setMessage('Prologue cinematic failed; continuing to the campaign.');
        playAt(index + 1);
      })).then((screen) => {
        if (!screen) return;
        if (!isCurrent()) { screen.dispose(); return; }
        shell.show({ dispose() { screen.dispose(); } });
      }).catch((error) => {
        if (!isCurrent()) return;
        shell.setMessage(`Unable to play the prologue. ${messageOf(error)}`);
        playAt(index + 1);
      });
    };
    playAt(0);
  }
  async function showMap(): Promise<void> {
    const token = ++mapToken;
    deathSceneToken++;
    storySceneToken++;
    const active = run;
    if (disposed || !active) { void showMenu(); return; }
    // Effects queued by scenes around an activity must never leak into a later step.
    active.pendingFlags = {};
    const view = active.campaign.view();
    const continuation = view.availableStepId;
    if (view.phase === 'ready' && continuation && /\.part\d+$/.test(continuation)) {
      void startNode(continuation);
      return;
    }
    const chapterId = view.chapterId;
    const chapter = active.fixture.definition.chapters.find((entry) => entry.id === chapterId);
    const selectedStage = active.selectedMapStageId;
    if (active.selectedMapStageId !== view.stageId) active.selectedMapStageId = null;
    const initialLevel = active.selectedMapStageId ? 'stage' : selectedStage !== null ? 'overview' : 'world';
    const backgroundKey = initialLevel === 'world' ? 'global' : initialLevel === 'overview' ? view.chapterId : view.stageId;
    const backgroundUrl = mapLandscapeUrl(backgroundKey);
    if (backgroundUrl) {
      await awaitAssets('Cargando mapa…', [backgroundUrl]);
      if (disposed || run !== active || token !== mapToken) return;
    }
    audio.setMusic(musicForChapter(chapterId, chapter?.music));
    shell.setTitle(active.fixture.label);
    shell.setMenuVisible(true);
    shell.setMessage([saveError, active.fixture.notice].filter(Boolean).join(' · '));
    const screen = openCampaignMap(shell.content, {
      // New runs open on the world map; loads resume the saved route; a same-stage return keeps the route; a stage change shows the chapter map.
      initialLevel,
      onLevelChange(_level, stageId) {
        if (!disposed && run === active && active.generation === generation) active.selectedMapStageId = stageId;
      },
      onStart(nodeId) { void startNode(nodeId); },
      onParty: () => { void showParty(); },
    });
    screen.present(projectCampaignMap(active.fixture.definition, active.campaign.view()));
    shell.show(screen);
    if (!devFixturesVisible() && active.fixture.id === storyCampaignDescriptor.id && !active.partyPrompted) {
      active.partyPrompted = true;
      void showParty();
    }
  }
  function showDeathScene(active: ActiveRun, continuation: () => void): boolean {
    const binding = active.fixture.firstDeath;
    const deaths = active.campaign.view().deaths;
    if (!binding || deaths.length === 0 || active.player.consumedScenes().includes(binding.id)) return false;
    const token = ++deathSceneToken;
    const isCurrent = () => !disposed && run === active && generation === active.generation && token === deathSceneToken;
    shell.setTitle(`${active.fixture.label} · ${deaths[0]!.sheetId}`);
    shell.setMenuVisible(false);
    const loading = document.createElement('p');
    loading.textContent = 'Loading scene…';
    shell.content.replaceChildren(loading);
    shell.show({ dispose() { loading.remove(); } });
    void openDeathScene({ binding, deaths, player: active.player,
      context: storyContextOf(active), isCurrent }).then((opened) => {
      if (!isCurrent()) return;
      if (!opened) { continuation(); return; }
      if (!opened.ok) {
        loading.textContent = 'Unable to load the death scene. Return to the menu to retry from the saved boundary.';
        shell.setMenuVisible(true);
        shell.setMessage(opened.message);
        return;
      }
      const session = opened.value;
      dialogueSession = session;
      let live = true;
      const screen = openDialogueScreen(shell.content, session.view(), {
        theme: active.fixture.tactical.theme,
        advance() {
          if (!live || !isCurrent()) return { ok: false, message: 'Scene replaced' };
          const result = session.advance();
          if (!result.ok) return { ok: false, message: result.message };
          if (result.value.phase === 'finished') { autosave(active); continuation(); }
          return { ok: true, view: result.value };
        },
        choose() { return { ok: false, message: 'This scene has no campaign choices' }; },
      });
      shell.show({ dispose() {
        live = false;
        session.dispose();
        if (dialogueSession === session) dialogueSession = null;
        screen.dispose();
      } });
    });
    return true;
  }
  /** Authored rewards arrive as generic flags; add consumables to the bag and gold to the wallet once per transition. */
  function applyStoryRewards(active: ActiveRun, flags: Readonly<Record<string, StoryScalar>>): void {
    const gold = flags[GOLD_REWARD_FLAG];
    if (typeof gold === 'number' && Number.isFinite(gold) && gold > 0) {
      active.gold = Math.round((active.gold + gold) * 100) / 100;
    }
    const grants: { potionId: string; quantity: number }[] = [];
    for (const [key, value] of Object.entries(flags)) {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) continue;
      const match = /^inventory\.[^.]+\.items\.([^.]+)$/.exec(key);
      if (!match) continue;
      const potionId = match[1]!;
      if (!consumableById(potionId)) continue;
      grants.push({ potionId, quantity: value });
    }
    if (grants.length > 0) active.controller.addInventory(grants);
  }
  async function resolveActivity(active: ActiveRun, method: 'completed' | 'escaped',
    flags: Readonly<Record<string, StoryScalar>>): Promise<string | null> {
    const view = active.campaign.view();
    if (!view.activeActivity) return 'No active activity';
    const result = await active.bus.dispatch({ schemaVersion: 1, id: `${active.fixture.id}-cmd-${++active.sequence}`,
      type: 'activity.resolve', sessionId: `shell-${active.generation}`,
      target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
      payload: { activityInstanceId: view.activeActivity.id, method,
        ...(Object.keys(flags).length > 0 ? { flags } : {}) } });
    if (!result.ok) return result.message;
    applyStoryRewards(active, flags);
    autosave(active);
    return null;
  }
  async function finishEvent(active: ActiveRun): Promise<string | null> {
    const flags = active.pendingFlags;
    active.pendingFlags = {};
    return resolveActivity(active, 'completed', flags);
  }
  /** A successful authored check that did not route into the encounter resolves the step as escaped. */
  async function finishEscaped(active: ActiveRun): Promise<void> {
    const flags = active.pendingFlags;
    active.pendingFlags = {};
    const rejection = await resolveActivity(active, 'escaped', flags);
    if (rejection) shell.setMessage(rejection);
    showMap();
  }
  async function leaveDialogue(active: ActiveRun): Promise<void> {
    dialogueSession?.dispose();
    dialogueSession = null;
    const rejection = await finishEvent(active);
    if (rejection) shell.setMessage(rejection);
    showMap();
  }
  function openDialogue(active: ActiveRun, gen: number): void {
    const activity = active.campaign.view().activeActivity;
    if (!activity) { shell.setMessage('No active activity'); return; }
    if (active.fixture.loadScene) {
      void playStoryScene(active, gen, activity.definitionId, () => leaveDialogue(active));
      return;
    }
    const scene = active.fixture.scenes[activity.definitionId];
    if (!scene) { shell.setMessage(`Unresolved dialogue scene: ${activity.definitionId}`); return; }
    const opened = active.player.open(scene, storyContextOf(active));
    if (!opened.ok) { shell.setMessage(opened.message); return; }
    dialogueSession = opened.value;
    shell.setMenuVisible(false);
    shell.setMessage(saveError);
    const screen = openDialogueScreen(shell.content, opened.value.view(), {
      theme: active.fixture.tactical.theme,
      async advance() {
        if (gen !== generation) return { ok: false, message: 'Run replaced' };
        const result = opened.value.advance();
        if (!result.ok) return { ok: false, message: result.message };
        if (result.value.phase === 'finished') await leaveDialogue(active);
        return { ok: true, view: result.value };
      },
      async choose(optionId) {
        if (gen !== generation) return { ok: false, message: 'Run replaced' };
        const narrative = opened.value.prepareChoice(optionId);
        if (!narrative.ok) return { ok: false, message: narrative.message };
        const view = active.campaign.view();
        const dispatched = await active.bus.dispatch({ schemaVersion: 1,
          id: `${active.fixture.id}-cmd-${++active.sequence}`, type: 'choice.resolve',
          sessionId: `shell-${gen}`,
          target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
          payload: { choiceId: narrative.value.proposal.choiceId, optionId,
            ...(narrative.value.proposal.flags === undefined ? {} : { flags: narrative.value.proposal.flags }) } });
        if (!dispatched.ok) return { ok: false, message: dispatched.message };
        narrative.value.commit();
        const next = opened.value.view();
        if (next.phase === 'finished') await leaveDialogue(active);
        return { ok: true, view: next };
      },
    });
    shell.show(screen);
  }
  /** Play the authored follow-up text of a chosen option, then continue the activity. */
  async function playOutcomeScene(active: ActiveRun, gen: number, scene: NarrativeScene, docSceneId: string,
    continuation: () => void | Promise<void>): Promise<void> {
    const token = ++storySceneToken;
    const isCurrent = () => !disposed && run === active && gen === generation && token === storySceneToken;
    const loading = document.createElement('p');
    loading.textContent = 'Loading story…';
    shell.content.replaceChildren(loading);
    shell.setMenuVisible(true);
    shell.show({ dispose() { loading.remove(); } });
    try {
      const checks = storyChecks(active, docSceneId);
      const optionEffects = (await active.fixture.loadOptionEffects?.(docSceneId, checks, storyContextOf(active))) ?? {};
      const opened = active.player.open(scene, storyContextOf(active));
      if (!opened.ok) throw new Error(opened.message);
      if (!isCurrent()) return;
      const session = opened.value;
      dialogueSession = session;
      let finished = false;
      shell.setMenuVisible(false);
      shell.setMessage([saveError, active.fixture.notice].filter(Boolean).join(' · '));
      const screen = openDialogueScreen(shell.content, session.view(), {
        theme: active.fixture.tactical.theme,
        async advance() {
          if (!isCurrent() || finished) return { ok: false, message: 'Story scene replaced' };
          const result = session.advance();
          if (!result.ok) return { ok: false, message: result.message };
          if (result.value.phase === 'finished') {
            finished = true;
            session.dispose();
            if (dialogueSession === session) dialogueSession = null;
            await continuation();
          }
          return { ok: true, view: result.value };
        },
        async choose(optionId) {
          if (!isCurrent() || finished) return { ok: false, message: 'Story scene replaced' };
          const narrative = session.prepareChoice(optionId);
          if (!narrative.ok) return { ok: false, message: narrative.message };
          const flags = { ...(narrative.value.proposal.flags ?? {}), ...(optionEffects[optionId] ?? {}) };
          const view = active.campaign.view();
          const dispatched = await active.bus.dispatch({ schemaVersion: 1,
            id: `${active.fixture.id}-cmd-${++active.sequence}`, type: 'choice.resolve',
            sessionId: `shell-${gen}`,
            target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
            payload: { choiceId: narrative.value.proposal.choiceId, optionId,
              ...(Object.keys(flags).length > 0 ? { flags } : {}) } });
          if (!dispatched.ok) return { ok: false, message: dispatched.message };
          narrative.value.commit();
          const next = session.view();
          if (next.phase === 'finished') {
            finished = true;
            const nestedToken = storySceneToken;
            const complete = async (outcome?: { readonly scene: NarrativeScene;
              readonly effects: Readonly<Record<string, StoryScalar>>; readonly startsActivity: boolean }) => {
              if (!isCurrent() || nestedToken !== storySceneToken) return;
              active.pendingFlags = { ...active.pendingFlags, ...(outcome?.effects ?? {}) };
              session.dispose();
              if (dialogueSession === session) dialogueSession = null;
              if (outcome && outcome.scene.steps.length > 0) await playOutcomeScene(active, gen, outcome.scene, docSceneId, continuation);
              else await continuation();
            };
            const load = active.fixture.loadChoiceOutcome;
            if (load) void load(docSceneId, optionId, checks, storyContextOf(active)).then(complete).catch(() => void complete(undefined));
            else void complete(undefined);
          }
          return { ok: true, view: next };
        },
      });
      shell.show(screen);
    } catch (error) {
      if (!isCurrent()) return;
      shell.setMenuVisible(true);
      shell.setMessage(`Unable to load the story. ${messageOf(error)}`);
    }
  }

  /** Deterministic per run/scene so a reload cannot reroll an authored check. */
  function storyChecks(active: ActiveRun, sceneId: string): { readonly seed: string } {
    return { seed: `${active.campaign.view().instanceId}:${sceneId}` };
  }

  /** Narrative context derived from the live run: party, reserves, HP/deaths, flags and consumption. */
  function storyContextOf(active: ActiveRun): StoryContext {
    return buildStoryContext({
      base: active.fixture.context,
      view: active.campaign.view(),
      party: active.party,
      resources: active.controller.resources(),
      reserves: active.reserves,
      consumed: active.player.consumedScenes(),
    });
  }

  async function playStoryScene(active: ActiveRun, gen: number, id: string,
    continuation: () => void | Promise<void>): Promise<void> {
    const token = ++storySceneToken;
    const isCurrent = () => !disposed && run === active && gen === generation && token === storySceneToken;
    const loading = document.createElement('p');
    loading.textContent = 'Loading story…';
    shell.content.replaceChildren(loading);
    shell.setMenuVisible(true);
    shell.show({ dispose() { loading.remove(); } });
    try {
      const checks = storyChecks(active, id);
      const scene = await active.fixture.loadScene!(id, checks);
      if (!isCurrent()) return;
      const stagePlan = cinematicStages[id];
      if (stagePlan) {
        await awaitAssets('Cargando historia…', dialogueAssetUrls(scene.cast, { stagePlan }));
        if (!isCurrent()) return;
      }
      const music = sceneMusic(active, id);
      if (music) audio.setMusic(music);
      if (scene.id !== id || scene.oneShot) {
        throw new Error('Authored stage scene must match its presentation binding');
      }
      const sceneEffects = (await active.fixture.loadSceneEffects?.(id, checks, storyContextOf(active))) ?? {};
      const optionEffects = (await active.fixture.loadOptionEffects?.(id, checks, storyContextOf(active))) ?? {};
      dialogueSession?.dispose();
      const opened = active.player.open(scene, storyContextOf(active));
      if (!opened.ok) throw new Error(opened.message);
      const session = opened.value;
      dialogueSession = session;
      let finished = false;
      shell.setMenuVisible(false);
      shell.setMessage([saveError, active.fixture.notice].filter(Boolean).join(' · '));
      const screen = openDialogueScreen(shell.content, session.view(), {
        theme: active.fixture.tactical.theme,
        ...(stagePlan ? { stagePlan } : {}),
        async advance() {
          if (!isCurrent() || finished) return { ok: false, message: 'Story scene replaced' };
          const result = session.advance();
          if (!result.ok) return { ok: false, message: result.message };
          if (result.value.phase === 'finished') {
            finished = true;
            active.pendingFlags = sceneEffects;
            session.dispose();
            if (dialogueSession === session) dialogueSession = null;
            await continuation();
          }
          return { ok: true, view: result.value };
        },
        async choose(optionId) {
          if (!isCurrent() || finished) return { ok: false, message: 'Story scene replaced' };
          const narrative = session.prepareChoice(optionId);
          if (!narrative.ok) return { ok: false, message: narrative.message };
          const flags = { ...(narrative.value.proposal.flags ?? {}), ...(optionEffects[optionId] ?? {}) };
          const view = active.campaign.view();
          const dispatched = await active.bus.dispatch({ schemaVersion: 1,
            id: `${active.fixture.id}-cmd-${++active.sequence}`, type: 'choice.resolve',
            sessionId: `shell-${gen}`,
            target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
            payload: { choiceId: narrative.value.proposal.choiceId, optionId,
              ...(Object.keys(flags).length > 0 ? { flags } : {}) } });
          if (!dispatched.ok) return { ok: false, message: dispatched.message };
          narrative.value.commit();
          const next = session.view();
          if (next.phase === 'finished') {
            finished = true;
            const token = storySceneToken;
            const complete = async (outcome?: { readonly scene: NarrativeScene;
              readonly effects: Readonly<Record<string, StoryScalar>>; readonly startsActivity: boolean }) => {
              if (!isCurrent() || token !== storySceneToken) return;
              active.pendingFlags = { ...sceneEffects, ...(outcome?.effects ?? {}) };
              session.dispose();
              if (dialogueSession === session) dialogueSession = null;
              const activity = active.campaign.view().activeActivity;
              const combat = !!activity && (activity.kind === 'combat' || activity.kind === 'boss');
              const after = combat && outcome && !outcome.startsActivity
                ? () => finishEscaped(active)
                : continuation;
              if (outcome && outcome.scene.steps.length > 0) await playOutcomeScene(active, gen, outcome.scene, id, after);
              else await after();
            };
            const load = active.fixture.loadChoiceOutcome;
            if (load) void load(id, optionId, checks, storyContextOf(active)).then(complete).catch(() => void complete(undefined));
            else void complete(undefined);
          }
          return { ok: true, view: next };
        },
      });
      shell.show(screen);
    } catch (error) {
      if (!isCurrent()) return;
      // Conditional authored blocks are not rendered yet; an empty scene must not block the run.
      if (error instanceof EmptyAuthoredScene) { await continuation(); return; }
      shell.setMenuVisible(true);
      shell.setMessage(`Unable to load the story. Return to the menu to retry from the saved boundary. ${messageOf(error)}`);
    }
  }
  /** Chapter track with an optional stage override; steps never carry music. */
  function sceneMusic(active: ActiveRun, sceneId: string): string | undefined {
    for (const chapter of active.fixture.definition.chapters) {
      for (const stage of chapter.stages) {
        const belongs = stage.steps.some((step) => step.beforeSceneId === sceneId || step.afterSceneId === sceneId);
        if (belongs) return musicForChapter(chapter.id, stage.music ?? chapter.music);
      }
    }
    return undefined;
  }
  function resolvedAfterScene(active: ActiveRun): string | undefined {
    const id = active.campaign.view().resolutions.at(-1)?.stepId;
    return active.fixture.definition.chapters.flatMap((chapter) => chapter.stages)
      .flatMap((stage) => stage.steps).find((step) => step.id === id)?.afterSceneId;
  }
  async function openBattle(active: ActiveRun, gen: number): Promise<void> {
    const stepId = active.campaign.view().currentStepId;
    // Authored before-scene effects ride into the same battle result instead of leaking later.
    const sceneFlags = active.pendingFlags;
    active.pendingFlags = {};
    active.storyResultFlags.current = { ...sceneFlags, ...((await active.fixture.loadActivityEffects?.(stepId, undefined, storyContextOf(active))) ?? {}) };
    const triggers = (await active.fixture.loadBattleTriggers?.(stepId)) ?? [];
    if (triggers.length > 0) {
      active.storyBarks.current = createStoryBarks({
        triggers,
        context: () => storyContextOf(active),
        memberFor: (speakerId) => {
          const actorId = speakerId.replace(/^member\./, '');
          const binding = active.party.find((entry) => entry.actorDefinitionId === actorId
            || (actorId === 'jhony' && entry.actorDefinitionId === 'johnny'));
          return binding?.memberId;
        },
        onTrigger: (trigger) => {
          Object.assign(active.storyResultFlags.current, trigger.effects);
        },
      });
    }
    const encounter = active.controller.view();
    const currentConsumer = active.dialogue?.consumer ?? active.storyBarks.current;
    if (encounter && currentConsumer) currentConsumer.begin({ encounterId: encounter.instanceId,
      activityInstanceId: encounter.activityInstanceId, streamId: `shell-stream-${gen}` });
    if (!encounter || encounter.phase === 'opening') {
      const opened = await active.bus.dispatch({ schemaVersion: 1, id: `${active.fixture.id}-cmd-${++active.sequence}`,
        type: 'combat.open', sessionId: `shell-${gen}`,
        target: { owner: 'encounter', instanceId: encounter?.instanceId ?? 'missing',
          expectedRevision: encounter?.revision ?? 0 }, payload: {} });
      if (gen !== generation) return;
      if (!opened.ok) { shell.setMessage(`${opened.code}: ${opened.message}`); return; }
    }
    const battle = active.controller.view()?.battle;
    if (!battle) { shell.setMessage('The encounter did not open'); return; }
    if (!('kind' in battle) || battle.kind !== 'tactical') {
      shell.setMessage('This encounter requires the tactical board');
      return;
    }
    if (battle.phase === 'finished') { active.dialogue?.consumer.end(); applyStoryRewards(active, active.storyResultFlags.current); awardFinishedEncounter(active); autosave(active); scheduleResult(gen); return; }
    const presentation = resolveFixtureTactical(active.fixture, battle.snapshot.combat.encounter.encounterId);
    if (!presentation) { shell.setMessage('This encounter has no tactical map'); return; }
    await awaitAssets('Cargando batalla…', battleAssetUrls(
      battle.snapshot.content, battle.snapshot.combat.encounter.combatants, presentation));
    if (disposed || gen !== generation || run !== active) return;
    battleHost.dataset.active = 'true';
    battleHost.classList.add('is-tactical');
    const campaignView = active.campaign.view();
    const step = active.fixture.definition.chapters.flatMap((chapter) => chapter.stages)
      .flatMap((stage) => stage.steps).find((entry) => entry.id === campaignView.currentStepId);
    audio.setMusic(step?.type === 'boss' ? gameAudioIds.bossMusic : gameAudioIds.battleMusic);
    audio.startAmbience(presentation.ambience ?? []);
    const tactical = createTacticalBattleScreen({ host: battleHost, initial: battle,
      submit: (command) => submitTactical(active, gen, command),
      theme: presentation.theme, props: presentation.props, road: presentation.road,
      appearance: presentation.appearance, onPause: openPause });
    tacticalScreen = tactical;
    // Mount on the battle host: docking inside the scrollable, click-through party panel clipped
    // the comment card and made its controls unreachable.
    const barksConsumer = active.dialogue?.consumer ?? active.storyBarks.current;
    const overlay = barksConsumer ? openBattleDialogueOverlay(battleHost, barksConsumer) : null;
    dialogueOverlay = overlay;
    if (active.dialogue) active.dialogue.notify = overlay?.pump ?? null;
    else active.storyBarks.pump = overlay?.pump ?? null;
    shell.setMenuVisible(false);
    shell.setMessage(saveError);
    shell.show({
      dispose() {
        overlay?.dispose();
        if (dialogueOverlay === overlay) dialogueOverlay = null;
        if (active.dialogue) { active.dialogue.notify = null; active.dialogue.consumer.end(); }
        else { active.storyBarks.pump = null; active.storyBarks.current?.dispose(); active.storyBarks.current = null; }
        tactical.dispose();
        audio.stopAmbience();
        if (tacticalScreen === tactical) tacticalScreen = null;
        battleHost.classList.remove('is-tactical');
        battleHost.dataset.active = 'false';
      },
    });
  }
  function playFinale(active: ActiveRun, gen: number): void {
    const token = ++storySceneToken;
    const isCurrent = () => !disposed && run === active && gen === generation && token === storySceneToken;
    let firstClear = true;
    let markerSaved = false;
    try {
      if (!saveError) {
        firstClear = claimFirstFinale(window.localStorage);
        markerSaved = firstClear;
      }
    } catch { /* Play the first-clear ending without leaving an unsaved run. */ }

    const destination = markerSaved && !saveError ? nextGameDestination(import.meta.env.VITE_NEXT_GAME_URL) : null;
    shell.setTitle(`${active.fixture.label} · Final`);
    shell.setMenuVisible(false);
    audio.setMusic(gameAudioIds.prologueMusic);
    const finish = () => {
      if (!isCurrent()) return;
      if (!firstClear) { showMap(); return; }
      audio.setMusic(undefined);
      shell.show(openFinaleTransfer(shell.content, destination, () => { if (isCurrent()) showMap(); }));
    };
    void (async () => {
      await awaitAssets('Cargando final…', bodyAssetUrls());
      if (!isCurrent()) return;
      try {
        shell.show(openCinematicScreen(shell.content, finaleScene(firstClear), {
          cast: finaleCast, presentation: 'finale', onFinish: (status) => {
            if (status === 'failed') showMap();
            else finish();
          },
        }));
      } catch (error) {
        showMap();
        shell.setMessage(`Unable to play the finale. ${messageOf(error)}`);
      }
    })();
  }

  function openRest(active: ActiveRun, gen: number): void {
    const view = active.campaign.view();
    const activity = view.activeActivity;
    if (!activity || activity.kind !== 'rest') { shell.setMessage('No current rest'); return; }
    active.pendingFlags = {};
    shell.setMenuVisible(false);
    shell.setMessage(saveError);
    audio.setMusic(gameAudioIds.restMusic);
    shell.show(openRestScreen(shell.content, { resources: active.controller.resources(),
      async confirm() {
        if (disposed || gen !== generation || run !== active) return { ok: false, message: 'Run replaced' };
        const result = await active.bus.dispatch({ schemaVersion: 1, id: `${active.fixture.id}-cmd-${++active.sequence}`,
          type: 'rest.confirm', sessionId: `shell-${gen}`,
          target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision },
          payload: { activityInstanceId: activity.id } });
        if (disposed || gen !== generation || run !== active) return { ok: false, message: 'Run replaced' };
        if (!result.ok) return { ok: false, message: result.message };
        autosave(active);
        if (active.fixture.id === storyCampaignDescriptor.id && view.currentStepId === finaleStepId
          && active.campaign.view().phase === 'completed') {
          playFinale(active, gen);
          return { ok: true };
        }
        const afterScene = resolvedAfterScene(active);
        if (afterScene && active.fixture.loadScene) void playStoryScene(active, gen, afterScene, showMap);
        else showMap();
        return { ok: true };
      },
      cancel() { if (!disposed && gen === generation && run === active) void showMenu(); },
    }));
  }
  async function startNode(nodeId: string): Promise<void> {
    const active = run;
    if (!active || disposed) return;
    const unavailable = active.fixture.unavailableSteps?.[nodeId];
    if (unavailable) { showMap(); shell.setMessage(unavailable); return; }
    const gen = generation;
    const view = active.campaign.view();
    const result = await active.bus.dispatch({ schemaVersion: 1, id: `${active.fixture.id}-cmd-${++active.sequence}`,
      type: 'activity.start', sessionId: `shell-${gen}`,
      target: { owner: 'campaign', instanceId: view.instanceId, expectedRevision: view.revision }, payload: { nodeId } });
    if (gen !== generation) return;
    if (!result.ok) { shell.setMessage(`${result.code}: ${result.message}`); return; }
    const activity = active.campaign.view().activeActivity;
    if (!activity) { shell.setMessage('No activity was started'); showMap(); return; }
    active.lastReward = null;
    const startActivityScreen = () => {
      if (disposed || gen !== generation || run !== active) return;
      const screen = activityScreen(activity.kind);
      if (screen === 'dialogue') openDialogue(active, gen);
      else if (screen === 'battle') void openBattle(active, gen);
      else if (screen === 'rest') openRest(active, gen);
      else shell.setMessage(`Activity type is not implemented in this fixture: ${activity.kind}`);
    };
    const step = active.fixture.definition.chapters.flatMap((chapter) => chapter.stages)
      .flatMap((stage) => stage.steps).find((entry) => entry.id === nodeId);
    if (step?.beforeSceneId && active.fixture.loadScene) void playStoryScene(active, gen, step.beforeSceneId, startActivityScreen);
    else startActivityScreen();
  }
  async function submitTactical(active: ActiveRun, gen: number, command: TacticalCommand): Promise<ConditionResult<TacticalTurnResult>> {
    const encounter = active.controller.view();
    if (!encounter) return failure('No active encounter');
    const id = `${active.fixture.id}-cmd-${++active.sequence}`;
    const result = await active.bus.dispatch({ schemaVersion: 1, id,
      type: 'combat.act', sessionId: `shell-${gen}`,
      target: { owner: 'encounter', instanceId: encounter.instanceId, expectedRevision: encounter.revision },
      payload: { action: command } });
    const facts = active.factBuffer.get(id) ?? [];
    active.factBuffer.delete(id);
    if (gen !== generation) return failure('Run replaced');
    if (!result.ok) return failure(result.message, result.code);
    const view = active.controller.view()?.battle;
    if (!view) return failure('No active battle');
    if (view.phase === 'finished') { applyStoryRewards(active, active.storyResultFlags.current); awardFinishedEncounter(active); autosave(active); scheduleResult(gen); }
    if (!('kind' in view) || view.kind !== 'tactical') return failure('The encounter is no longer tactical');
    return { ok: true, value: { view, facts } };
  }
  function scheduleResult(gen: number): void {
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      if (gen === generation) {
        const active = run;
        if (!active || !showDeathScene(active, () => showResult(gen))) showResult(gen);
      }
    }, 700);
  }
  function showResult(gen: number): void {
    const active = run;
    if (disposed || !active || gen !== generation) return;
    const battle = active.controller.view()?.battle;
    const outcome = battle?.phase === 'finished' ? battle.outcome : null;
    const message = resultMessage(active.campaign.view().phase, outcome);
    shell.setMenuVisible(false);
    shell.setMessage(saveError);
    const lifetime = new AbortController();
    const section = document.createElement('section');
    section.className = 'app-result';
    section.dataset.testid = 'app-result';
    const heading = document.createElement('h1');
    heading.textContent = message.title;
    heading.dataset.testid = 'app-result-title';
    const detail = document.createElement('p');
    detail.textContent = message.detail;
    detail.dataset.testid = 'app-result-detail';
    const reward = active.lastReward;
    if (reward && reward.xp > 0) {
      const block = document.createElement('section');
      block.className = 'app-progression';
      block.dataset.testid = 'app-progression';
      const xpLine = document.createElement('p');
      xpLine.className = 'app-progression-xp';
      xpLine.textContent = `Tomy: +${reward.xp} XP para la party.`;
      block.append(xpLine);
      for (const level of reward.levelUps) {
        const hero = heroCatalog.heroes.find((entry) => entry.id === level.actorDefinitionId);
        const source = HERO_SOURCES[level.actorDefinitionId as keyof typeof HERO_SOURCES];
        const abilities = level.abilities.map((id) =>
          active.fullContent.abilities.find((ability) => ability.id === id)?.name ?? id);
        const line = document.createElement('p');
        line.className = 'app-progression-level';
        line.textContent = `${hero?.name ?? level.actorDefinitionId} sube a nivel ${level.to}. `
          + `${source?.line ?? 'Aprende algo nuevo.'} Aprende: ${abilities.join(', ')}.`;
        block.append(line);
      }
      section.append(block);
    }
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'app-result-return';
    back.textContent = 'Return to map';
    back.dataset.action = 'return-map';
    back.dataset.testid = 'app-return-map';
    section.append(heading, detail, back);
    section.addEventListener('click', (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('button[data-action="return-map"]')) {
        const afterScene = outcome === 'victory' ? resolvedAfterScene(active) : undefined;
        if (afterScene && active.fixture.loadScene) void playStoryScene(active, gen, afterScene, showMap);
        else showMap();
      }
    }, { signal: lifetime.signal });
    shell.content.replaceChildren(section);
    shell.show({ dispose() { lifetime.abort(); section.remove(); } });
  }

  shell.onMenu(() => { if (run) openPause(); else void showMenu(); });
  void (async () => {
    await awaitAssets('Cargando recursos…', coreAssetUrls());
    if (!disposed) await showMenu();
  })();

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      disposeRun();
      audio.dispose();
      appLifetime.abort();
      shell.dispose();
    },
  };
}
