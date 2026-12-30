/**
 * Explicit image manifests for the loading gate. Each screen preloads only what it paints, plus a
 * small core set at boot, so transitions never flash fallback art or download unused sprite sheets.
 */
import type { Content } from '../../src/content/types.js';
import type { StagePlan } from '../cinematic/stage.js';
import type { AppFixture } from '../app/fixtureTypes.js';
import type { BodyId } from '../cinematic/ds2Bodies.js';
import { BODY_IDS, bodyAssetUrls, bodySheetUrl } from '../cinematic/ds2Bodies.js';
import { CINEMATIC_CHARACTERS, cinematicCharacterFor, cinematicSheet } from '../cinematicPortraits.js';
import { prologuePortraits } from '../cinematic/cast.js';
import { ALLY_CHARACTERS, characterAt, figureArt, portraitArt } from '../characters.js';
import { CHARACTER_SPRITE_STATES, characterSprite } from '../characterSprites.js';
import { characterSheet } from '../characterSheets.js';
import { enemySheet } from '../enemySheets.js';
import { ENEMY_FIGURE_VARIANTS, enemyFigureArt } from '../enemies.js';
import { HERO_PORTRAITS } from '../heroPortraits.js';
import { ENEMY_PALETTES, abilityIcon, portraitSource } from '../portraits.js';
import { resolveSprite } from '../tactical/spriteRegistry.js';
import { PARTY_SHEETS } from '../app/partyArt.js';
import { menuArtUrls } from '../app/menuArt.js';
import { nodeIcon } from '../campaign/mapIcons.js';

export interface BattleAssetCombatant {
  readonly actorId: string;
  readonly side: 'ally' | 'enemy';
  readonly position: number;
  readonly abilityIds?: readonly string[];
}

const MAP_ICON_TYPES = ['combat', 'boss', 'event', 'rest', 'special'] as const;

function addDataAssets(urls: Set<string>): void {
  for (const character of ALLY_CHARACTERS) {
    urls.add(portraitArt(character));
    urls.add(figureArt(character));
  }
  for (let index = 0; index < ENEMY_FIGURE_VARIANTS; index++) urls.add(enemyFigureArt(index));
  for (let index = 0; index < ENEMY_PALETTES.length; index++) urls.add(portraitSource('enemy', index));
  urls.add(abilityIcon(true));
  urls.add(abilityIcon(false));
  for (const type of MAP_ICON_TYPES) urls.add(nodeIcon(type));
}

/** Small always-needed set: menu art, every portrait sheet and procedural data-URI art. */
export function coreAssetUrls(): readonly string[] {
  const urls = new Set<string>(menuArtUrls());
  for (const url of Object.values(HERO_PORTRAITS)) urls.add(url);
  for (const character of CINEMATIC_CHARACTERS) urls.add(cinematicSheet(character));
  for (const url of prologuePortraits.values()) urls.add(url);
  addDataAssets(urls);
  return [...urls];
}

/** Party screen sheets plus the portraits it paints. */
export function partyAssetUrls(): readonly string[] {
  const urls = new Set<string>(Object.values(PARTY_SHEETS));
  for (const url of Object.values(HERO_PORTRAITS)) urls.add(url);
  for (const character of CINEMATIC_CHARACTERS) urls.add(cinematicSheet(character));
  return [...urls];
}

/** Full-body cinematic sheets for every supplied body or stage actor, including enemy datasheets. */
export function bodyUrlsFor(ids: Iterable<string>): readonly string[] {
  const known = new Set<string>(BODY_IDS);
  const urls = new Set<string>();
  for (const id of ids) {
    if (known.has(id)) { urls.add(bodySheetUrl(id as BodyId)); continue; }
    const sprite = resolveSprite(id);
    if (!sprite) continue;
    urls.add(sprite.image);
    if (sprite.back) urls.add(sprite.back.image);
  }
  return [...urls];
}

/** Assets one dialogue/cinematic scene needs before its cast can paint. */
export function dialogueAssetUrls(
  cast: readonly { readonly label: string }[] | undefined,
  options: { readonly stagePlan?: StagePlan | undefined } = {},
): readonly string[] {
  const urls = new Set<string>();
  for (const member of cast ?? []) {
    const character = cinematicCharacterFor(member.label);
    if (character) urls.add(cinematicSheet(character));
  }
  const ids = new Set<string>();
  if (options.stagePlan) {
    for (const actor of Object.values(options.stagePlan.map.actors)) ids.add(actor.character);
  }
  for (const url of bodyUrlsFor(ids)) urls.add(url);
  return [...urls];
}

/** Assets one battle needs: its painted map/atlas, combatant sheets and equipped ability sheets. */
export function battleAssetUrls(
  content: Content,
  combatants: readonly BattleAssetCombatant[],
  presentation: NonNullable<AppFixture['tactical']>,
): readonly string[] {
  const urls = new Set<string>();
  const add = (url: string | undefined): void => { if (url) urls.add(url); };
  const appearance = presentation.appearance;
  const pack = appearance?.pack;
  if (pack) {
    add(pack.terrainImage);
    add(pack.propsImage);
    if (pack.architectureImage && presentation.props?.some((prop) => prop.atlas === 'architecture')) {
      add(pack.architectureImage);
    }
  }
  add(appearance?.imageMap?.image);

  const actorsById = new Map(content.actors.map((actor) => [actor.id, actor]));
  const abilitiesById = new Map(content.abilities.map((ability) => [ability.id, ability]));
  const addSprite = (sheetId: string): void => {
    const sprite = resolveSprite(sheetId);
    if (!sprite) return;
    add(sprite.image);
    add(sprite.back?.image);
  };
  const addFallback = (combatant: BattleAssetCombatant): void => {
    if (combatant.side === 'ally') {
      const character = characterAt(combatant.position);
      const sheet = characterSheet(character);
      add(sheet.image);
      add(sheet.back?.image);
      for (const state of CHARACTER_SPRITE_STATES) add(characterSprite(character, state));
    } else {
      add(enemySheet(combatant.position)?.image);
      add(enemyFigureArt(combatant.position));
    }
  };

  for (const combatant of combatants) {
    const definition = actorsById.get(combatant.actorId);
    let declared = false;
    if (definition?.sprite) {
      const sprite = resolveSprite(definition.sprite.sheet);
      if (sprite) {
        declared = true;
        add(sprite.image);
        add(sprite.back?.image);
      }
    }
    if (!declared) addFallback(combatant);
    for (const abilityId of combatant.abilityIds ?? definition?.abilityIds ?? []) {
      const ability = abilitiesById.get(abilityId);
      if (ability?.sprite) addSprite(ability.sprite.sheet);
    }
  }

  // HUD portraits and procedural data-URI fallbacks are small enough to include proactively.
  for (const url of Object.values(HERO_PORTRAITS)) urls.add(url);
  addDataAssets(urls);
  return [...urls];
}

export { bodyAssetUrls };
