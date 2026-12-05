import { expect, test } from 'vitest';
import heroCatalog from '../data/combat/heroes.json' with { type: 'json' };
import { loadContent } from '../src/content/loadContent.js';
import type { HeroRecord } from '../src/content/combatFiles.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { partyOf, storyCampaignFixture } from '../web/app/fixtures.js';
import { storyBattleContent } from '../web/app/storyBattles.js';
import {
  awardEncounter, encounterXp, initialProgression, learnedAt, levelForXp, normalizeProgression,
  progressionContent,
} from '../src/progression/progression.js';

const heroes = heroCatalog.heroes as unknown as readonly HeroRecord[];
const party = partyOf(storyCampaignFixture);
const initial = initialProgression(party, heroes);

test('maps XP to the authored five levels at every boundary', () => {
  expect([0, 299, 300, 899, 900, 2699, 2700, 6499, 6500, 99999].map(levelForXp))
    .toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  expect(() => levelForXp(-1)).toThrow();
  expect(() => levelForXp(1.5)).toThrow();
});

test('starts at level one with only the level-one authored abilities', () => {
  const papafrita = initial.characters.find((character) => character.actorDefinitionId === 'papafrita')!;
  expect(papafrita.level).toBe(1);
  expect(papafrita.xp).toBe(0);
  expect(papafrita.learnedAbilityIds).toEqual(learnedAt(heroes.find((hero) => hero.id === 'papafrita')!, 1));
  expect(papafrita.learnedAbilityIds).toEqual(['papafrita-axes', 'papafrita-more']);
});

test('awards exactly once per step and unlocks abilities across multiple levels', () => {
  const below = awardEncounter(initial, { stepId: 'fight-1', party, xp: 150, heroes });
  expect(below.awarded).toBe(true);
  expect(below.levelUps).toEqual([]);
  expect(below.state.characters[0]!.xp).toBe(150);

  const exact = awardEncounter(below.state, { stepId: 'fight-2', party, xp: 150, heroes });
  expect(exact.levelUps).toHaveLength(party.length);
  expect(exact.levelUps[0]).toMatchObject({ actorDefinitionId: 'papafrita', from: 1, to: 2, abilities: ['papafrita-podcast'] });
  expect(exact.state.characters[0]!.level).toBe(2);

  const replay = awardEncounter(exact.state, { stepId: 'fight-2', party, xp: 150, heroes });
  expect(replay.awarded).toBe(false);
  expect(replay.state).toBe(exact.state);
  expect(replay.xp).toBe(0);

  const jump = awardEncounter(initial, { stepId: 'boss', party, xp: 900, heroes });
  expect(jump.levelUps[0]).toMatchObject({ from: 1, to: 3 });
  expect(jump.levelUps[0]!.abilities).toContain('papafrita-podcast');
  expect(jump.levelUps[0]!.abilities).toContain('papafrita-no-farm');

  const cap = awardEncounter(initial, { stepId: 'huge', party, xp: 100000, heroes });
  expect(cap.state.characters[0]!.level).toBe(5);
  expect(cap.state.characters[0]!.learnedAbilityIds).toEqual(learnedAt(heroes.find((hero) => hero.id === 'papafrita')!, 5));
  const beyond = awardEncounter(cap.state, { stepId: 'beyond', party, xp: 500, heroes });
  expect(beyond.levelUps).toEqual([]);
  expect(beyond.state.characters[0]!.level).toBe(5);

  expect(() => awardEncounter(initial, { stepId: 'bad', party, xp: -1, heroes })).toThrow();
  expect(() => awardEncounter(initial, { stepId: '', party, xp: 10, heroes })).toThrow();
});

test('projects learned abilities into content without touching enemies or bench heroes', () => {
  const content = loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog));
  expect(content.ok).toBe(true);
  if (!content.ok) return;
  const filtered = progressionContent(content.value, initial);
  const papafrita = filtered.actors.find((actor) => actor.id === 'papafrita')!;
  expect(papafrita.abilityIds).toEqual(['papafrita-axes', 'papafrita-more']);
  const wolf = content.value.actors.find((actor) => actor.id === 'wolf')!;
  expect(filtered.actors.find((actor) => actor.id === 'wolf')).toEqual(wolf);
  const maxi = content.value.actors.find((actor) => actor.id === 'maxi')!;
  expect(filtered.actors.find((actor) => actor.id === 'maxi')).toEqual(maxi);
});

test('normalizes saves and rejects inconsistent level data', () => {
  const grown = awardEncounter(initial, { stepId: 'one', party, xp: 900, heroes }).state;
  const smaller = normalizeProgression(grown, [party[0]!], heroes);
  expect(smaller.characters).toHaveLength(grown.characters.length);
  const expanded = normalizeProgression(initial, party, heroes);
  expect(expanded.characters.map((character) => character.actorDefinitionId))
    .toEqual(party.map((binding) => binding.actorDefinitionId));
  const broken = { ...initial, characters: [{ ...initial.characters[0]!, level: 3 }] };
  expect(() => normalizeProgression(broken, party, heroes)).toThrow();
  const tampered = { ...initial, characters: [{ ...initial.characters[0]!, learnedAbilityIds: ['papafrita-podcast'] }] };
  expect(() => normalizeProgression(tampered, party, heroes)).toThrow();
});

test('reads authored rewards for normal fights and bosses', () => {
  expect(encounterXp('c1-s1-ambush')).toBe(150);
  expect(encounterXp('c1-s3-klarg')).toBe(400);
  expect(encounterXp('missing')).toBe(0);
});
