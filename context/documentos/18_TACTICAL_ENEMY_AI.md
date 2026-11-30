# Tactical enemy AI

W7 adds enemy planning over legal tactical plans. It builds on the W6 session and emits only
plans the existing executors can run. It does not touch the battle screen or campaign flow.

## Model

`src/combat/planEnemyTurn.ts` follows the evaluator-plus-arbitration design of Yuka's
`GoalEvaluator`/`Think` (MIT, see `THIRD_PARTY_NOTICES.md`), adapted to this domain:

1. **Enumerate** legal plans with `enumerateEnemyPlans`.
2. **Score** each plan with integer weights.
3. **Select** with `chooseEnemyPlan`, using the seeded generator.
4. **Execute** with `executeEnemyPlan`, which moves, acts through the existing executors and ends the turn.

The planner never rolls attacks, spends charges or changes HP. Only execution mutates state.

## Legal plans

A plan is `{ moveTo, abilityId, aim, score, features }`:

- Staying is `moveTo: null`; every reachable destination from `movement.ts` is also considered.
- Abilities come from the actor's `ai` profile, filtered by HP/state conditions, remaining charges,
  one supported damage/heal effect, and tactical metadata.
- Aim cells come from `targetableCells` at the hypothetical position; targets come from
  `previewTarget`, filtered to living units.
- Self-damaging plans are excluded because execution rejects them.
- Move-only approach plans exist so an enemy without a usable ability still closes distance.
- Plans are enumerated in a deterministic order. Exceeding `candidateBudget` returns
  `truncated: true`; truncation is never silent.

## Scoring features

| Feature | Meaning |
|---|---|
| `damage` | Total damage amount over affected opponents. |
| `lethal` | Some opponent would drop to zero. |
| `focusFire` | A damaged opponent is included. |
| `healing` | Effective healing, capped by missing HP. |
| `rescue` | An ally at or below two-thirds HP is healed. |
| `friendlyFireLoss` | HP that would be removed from the caster's own side. |
| `closing` | Square distance gained toward the nearest opponent. |
| `rating` | The existing `ai` rule rating, so content still expresses preference. |

`score = Σ feature × weight`. All features and weights are integers, so scores are safe integers
and reproducible.

## Difficulty

Two independent axes:

| Axis | Lives in |
|---|---|
| Encounter balance | Enemy count, HP, terrain, objectives, charges |
| Tactical competence | `TacticalAiProfile` weights, `slack`, `candidateBudget` |

- `slack` is measured in score points below the best plan. `0` always picks the optimum (sharpest).
  A larger value lets the seeded draw choose among near-best plans, which reads as a weaker opponent
  without changing the rulebook.
- Lower `candidateBudget` narrows the options considered and reports truncation.
- Weights tune aggression, focus fire, healing, risk and approach per archetype.

Difficulty must not read whether the player is losing, use unseeded randomness, inflate stats as the
main lever, or script weaker abilities for easy mode. Every emitted plan is legal first; enemy
identity is a weight vector, not a difficulty branch.

## Limits

- Current tactical AI needs W4 tactical ability metadata and a W6 session with an active enemy turn.
- Legacy slot encounters and their existing selector are unchanged; `executeEnemyAction` keeps its behavior.
- Abilities with conditions or multiple effects remain unsupported by the tactical executor and are skipped.
- Hidden information is not modeled: the planner sees the same snapshot the player sees. If fog or hidden
  enemies are introduced, a perception filter must come first.
- No canonical balance numbers are approved. `DEFAULT_TACTICAL_AI_PROFILE` exists only so the planner is runnable.

## Verification

`npx vitest run tests/planEnemyTurn.test.ts`

Plus the full suite and both typechecks. Tests cover legality, seeded reproducibility, zero-slack optimality,
bounded suboptimal choice, save/reload identity, no-plan rejection, approach plans, friendly-fire penalty,
budget truncation and invalid profiles.
