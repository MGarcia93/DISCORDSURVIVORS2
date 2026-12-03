/** Game definitions only: no live campaign state, story imports or callback execution. */
export type CampaignScalar = string | number | boolean | null;
/** Terminal outcome of the activity that just resolved; never a running state. */
export type ActivityMethod = 'completed' | 'victory' | 'defeat' | 'negotiated' | 'escaped';
export interface CampaignRouteContext {
  readonly flags: Readonly<Record<string, CampaignScalar | undefined>>;
  readonly choices: Readonly<Record<string, string | undefined>>;
  /** Optional for existing callers; the campaign owner supplies confirmed sheet identities. */
  readonly deadSheetIds?: readonly string[];
  /** Method of the activity being routed, so authored routes can branch on escapes and defeats. */
  readonly method?: ActivityMethod;
}
export type CampaignCondition = (context: CampaignRouteContext) => boolean;
export type CampaignTarget = { readonly kind: 'step'; readonly id: string } | { readonly kind: 'end' };
export interface CampaignRoute {
  readonly id: string;
  readonly target: CampaignTarget;
  readonly when?: CampaignCondition;
}
/** The battle turn limit a step may declare, and what happens when it runs out. */
export interface EncounterDeadlinePatch {
  readonly afterTurns: number;
  readonly onExpire: 'defeat' | { readonly escape: string };
}
/** Known battle setup toggles a campaign step may request; the engine owns this closed set. */
export interface EncounterSetupPatch {
  /** Declares this battle's deadline, or `null` to disable a content-declared one. */
  readonly deadline?: EncounterDeadlinePatch | null;
  /** Blocks the effective deadline without restating its parameters. */
  readonly deadlineBlocked?: boolean;
}
/** Authored state resolved at activity start decides which patch applies. */
export interface CampaignEncounterRule {
  readonly id: string;
  readonly when?: CampaignCondition;
  readonly setup: EncounterSetupPatch;
}
interface StepBase {
  readonly id: string;
  readonly beforeSceneId?: string;
  readonly afterSceneId?: string;
  /** Conditional routes in order, followed by exactly one unconditional fallback. */
  readonly routes: readonly CampaignRoute[];
}
export type StepDefinition = StepBase & (
  | { readonly type: 'combat' | 'boss'; readonly encounterId: string;
      readonly encounterRules?: readonly CampaignEncounterRule[] }
  | { readonly type: 'event'; readonly eventId: string }
  | { readonly type: 'rest'; readonly restId: string }
  | { readonly type: 'special'; readonly activityId: string }
);
export interface StageDefinition {
  readonly id: string;
  readonly title: string;
  /** Optional override of the chapter track for this stage only. */
  readonly music?: string;
  readonly steps: readonly StepDefinition[];
}
export interface ChapterDefinition {
  readonly id: string;
  readonly title: string;
  /** Narrative track for the chapter; a stage may override it. */
  readonly music?: string;
  readonly stages: readonly StageDefinition[];
}
export interface CampaignDefinition {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly contentRevision: string;
  readonly entryStepId: string;
  readonly chapters: readonly ChapterDefinition[];
}
/** IDs provided by capability registries, not eager imports of story or encounter modules. */
export interface CampaignReferences {
  readonly encounters: ReadonlySet<string>;
  readonly events: ReadonlySet<string>;
  readonly rests: ReadonlySet<string>;
  readonly specials: ReadonlySet<string>;
  readonly scenes: ReadonlySet<string>;
}
export type CampaignDefinitionResult =
  | { readonly ok: true; readonly value: CampaignDefinition }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-campaign'; readonly path: string; readonly message: string;
  } };

/**
 * Merge the rules whose condition matches, in declaration order. Returns null when no rule applies.
 * A throwing or non-boolean condition throws so the caller can reject the transition unchanged.
 */
export function resolveEncounterSetup(
  rules: readonly CampaignEncounterRule[] | undefined, context: CampaignRouteContext,
): EncounterSetupPatch | null {
  let patch: EncounterSetupPatch | null = null;
  for (const rule of rules ?? []) {
    const matches: unknown = rule.when ? rule.when(context) : true;
    if (typeof matches !== 'boolean') {
      void Promise.resolve(matches).catch(() => {});
      throw new Error('Nonboolean encounter rule predicate');
    }
    if (matches) patch = { ...(patch ?? {}), ...rule.setup };
  }
  return patch ? Object.freeze(patch) : null;
}

class InvalidCampaign extends Error {
  constructor(readonly path: string, message: string) { super(message); }
}
function fail(path: string, message: string): never { throw new InvalidCampaign(path, message); }
function object(input: unknown, path: string, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) fail(path, 'Expected plain object');
  const row = input as Record<string, unknown>;
  for (const key of required) if (!Object.hasOwn(row, key)) fail(`${path}.${key}`, 'Missing field');
  for (const key of Object.keys(row)) if (![...required, ...optional].includes(key)) fail(`${path}.${key}`, 'Unknown field');
  return row;
}
function text(input: unknown, path: string): string {
  if (typeof input !== 'string' || !input.trim()) fail(path, 'Expected nonempty string');
  return input;
}
function id(input: unknown, path: string): string {
  const value = text(input, path);
  if (!/^[a-zA-Z][a-zA-Z0-9_.-]*$/.test(value)) fail(path, 'Invalid stable ID');
  return value;
}
function entries(input: unknown, path: string): unknown[] {
  if (!Array.isArray(input) || input.length === 0) fail(path, 'Expected nonempty array');
  return input;
}
function immutableCopy(input: unknown): unknown {
  if (Array.isArray(input)) return Object.freeze(input.map(immutableCopy));
  if (input && typeof input === 'object') {
    return Object.freeze(Object.fromEntries(Object.entries(input).map(([key, value]) => [key, immutableCopy(value)])));
  }
  return input;
}

/** Authored audio IDs are lowercase kebab-case, the same shape content IDs use. */
function audioId(input: unknown, path: string, audioIds?: ReadonlySet<string>): string {
  const value = text(input, path);
  if (!/^[a-z][a-z0-9-]*$/.test(value)) fail(path, 'Expected a lowercase kebab-case audio ID');
  if (audioIds && !audioIds.has(value)) fail(path, `Unknown audio: ${value}`);
  return value;
}

/** Validate trusted TS callbacks structurally, never execute them or resolve routes here. */
export function validateCampaignDefinition(input: unknown, references: CampaignReferences,
  audioIds?: ReadonlySet<string>): CampaignDefinitionResult {
  try {
    const campaign = object(input, '$', ['schemaVersion', 'id', 'contentRevision', 'entryStepId', 'chapters']);
    if (campaign.schemaVersion !== 1) fail('$.schemaVersion', 'Unsupported campaign version');
    text(campaign.contentRevision, '$.contentRevision');
    const identifiers = new Set<string>();
    const define = (value: unknown, path: string): string => {
      const key = id(value, path);
      if (identifiers.has(key)) fail(path, 'Duplicate ID');
      identifiers.add(key);
      return key;
    };
    define(campaign.id, '$.id');
    const entryStepId = id(campaign.entryStepId, '$.entryStepId');
    const graph = new Map<string, { targetId: string; path: string }[]>();
    const reference = (value: unknown, registry: ReadonlySet<string>, path: string): void => {
      if (!registry.has(id(value, path))) fail(path, 'Unknown capability reference');
    };
    for (const [ci, rawChapter] of entries(campaign.chapters, '$.chapters').entries()) {
      const cp = `$.chapters[${ci}]`;
      const chapter = object(rawChapter, cp, ['id', 'title', 'stages'], ['music']);
      define(chapter.id, `${cp}.id`); text(chapter.title, `${cp}.title`);
      if (Object.hasOwn(chapter, 'music')) audioId(chapter.music, `${cp}.music`, audioIds);
      for (const [si, rawStage] of entries(chapter.stages, `${cp}.stages`).entries()) {
        const sp = `${cp}.stages[${si}]`;
        const stage = object(rawStage, sp, ['id', 'title', 'steps'], ['music']);
        define(stage.id, `${sp}.id`); text(stage.title, `${sp}.title`);
        if (Object.hasOwn(stage, 'music')) audioId(stage.music, `${sp}.music`, audioIds);
        for (const [ni, rawStep] of entries(stage.steps, `${sp}.steps`).entries()) {
          const np = `${sp}.steps[${ni}]`;
          // Decode the discriminant before selecting its exact payload fields.
          const tag = rawStep && typeof rawStep === 'object' ? (rawStep as Record<string, unknown>).type : undefined;
          const capability = tag === 'combat' || tag === 'boss' ? ['encounterId', references.encounters] as const
            : tag === 'event' ? ['eventId', references.events] as const
            : tag === 'rest' ? ['restId', references.rests] as const
            : tag === 'special' ? ['activityId', references.specials] as const : null;
          if (!capability) fail(`${np}.type`, 'Unsupported step type');
          const [field, registry] = capability;
          const battle = tag === 'combat' || tag === 'boss';
          const step = object(rawStep, np, ['id', 'type', field, 'routes'],
            battle ? ['beforeSceneId', 'afterSceneId', 'encounterRules'] : ['beforeSceneId', 'afterSceneId']);
          const stepId = define(step.id, `${np}.id`);
          reference(step[field], registry, `${np}.${field}`);
          for (const scene of ['beforeSceneId', 'afterSceneId']) {
            if (Object.hasOwn(step, scene)) reference(step[scene], references.scenes, `${np}.${scene}`);
          }
          if (Object.hasOwn(step, 'encounterRules')) {
            for (const [ui, rawRule] of entries(step.encounterRules, `${np}.encounterRules`).entries()) {
              const up = `${np}.encounterRules[${ui}]`;
              const rule = object(rawRule, up, ['id', 'setup'], ['when']);
              define(rule.id, `${up}.id`);
              if (Object.hasOwn(rule, 'when') && (typeof rule.when !== 'function' || rule.when.constructor.name !== 'Function')) {
                fail(`${up}.when`, 'Expected synchronous condition callback');
              }
              const setup = object(rule.setup, `${up}.setup`, [], ['deadline', 'deadlineBlocked']);
              if (!Object.keys(setup).length) fail(`${up}.setup`, 'Expected at least one setup field');
              if (Object.hasOwn(setup, 'deadlineBlocked') && typeof setup.deadlineBlocked !== 'boolean') {
                fail(`${up}.setup.deadlineBlocked`, 'Expected boolean');
              }
              if (Object.hasOwn(setup, 'deadline') && setup.deadline !== null) {
                const deadline = object(setup.deadline, `${up}.setup.deadline`, ['afterTurns', 'onExpire']);
                if (typeof deadline.afterTurns !== 'number' || !Number.isSafeInteger(deadline.afterTurns)
                  || deadline.afterTurns < 1 || deadline.afterTurns > 999) {
                  fail(`${up}.setup.deadline.afterTurns`, 'Expected an integer from 1 to 999');
                }
                const expire = deadline.onExpire;
                if (expire === 'defeat') {
                  // nothing else to check
                } else if (expire && typeof expire === 'object' && !Array.isArray(expire)) {
                  const effect = object(expire, `${up}.setup.deadline.onExpire`, ['escape']);
                  text(effect.escape, `${up}.setup.deadline.onExpire.escape`);
                } else {
                  fail(`${up}.setup.deadline.onExpire`, 'Expected "defeat" or an escape combatant');
                }
              }
            }
          }
          const routes = entries(step.routes, `${np}.routes`);
          const edges: { targetId: string; path: string }[] = [];
          graph.set(stepId, edges);
          let fallbacks = 0;
          for (const [ri, rawRoute] of routes.entries()) {
            const rp = `${np}.routes[${ri}]`;
            const route = object(rawRoute, rp, ['id', 'target'], ['when']);
            define(route.id, `${rp}.id`);
            if (Object.hasOwn(route, 'when')) {
              if (typeof route.when !== 'function' || route.when.constructor.name !== 'Function') {
                fail(`${rp}.when`, 'Expected synchronous condition callback');
              }
            } else {
              fallbacks++;
              if (ri !== routes.length - 1) fail(rp, 'Unconditional fallback must be last');
            }
            const target = object(route.target, `${rp}.target`, ['kind'], ['id']);
            if (target.kind === 'step') {
              object(target, `${rp}.target`, ['kind', 'id']);
              edges.push({ targetId: id(target.id, `${rp}.target.id`), path: `${rp}.target.id` });
            } else if (target.kind === 'end') object(target, `${rp}.target`, ['kind']);
            else fail(`${rp}.target.kind`, 'Unsupported route target');
          }
          if (fallbacks !== 1) fail(`${np}.routes`, 'Expected exactly one unconditional fallback');
        }
      }
    }
    if (!graph.has(entryStepId)) fail('$.entryStepId', 'Unknown entry step');
    const incoming = new Map([...graph.keys()].map((key) => [key, 0]));
    for (const edges of graph.values()) for (const edge of edges) {
      if (!graph.has(edge.targetId)) fail(edge.path, 'Unknown target step');
      incoming.set(edge.targetId, incoming.get(edge.targetId)! + 1);
    }
    // Bounded first-slice routes form a DAG; no recursive walk or hardcoded size limit.
    const ready = [...incoming].filter(([, count]) => count === 0).map(([key]) => key);
    for (let index = 0; index < ready.length; index++) {
      for (const edge of graph.get(ready[index]!)!) {
        const count = incoming.get(edge.targetId)! - 1;
        incoming.set(edge.targetId, count);
        if (count === 0) ready.push(edge.targetId);
      }
    }
    if (ready.length !== graph.size) fail('$.chapters', 'Cyclic routes are unsupported');
    return { ok: true, value: immutableCopy(input) as CampaignDefinition };
  } catch (error) {
    if (!(error instanceof InvalidCampaign)) throw error;
    return { ok: false, error: { code: 'invalid-campaign', path: error.path, message: error.message } };
  }
}
