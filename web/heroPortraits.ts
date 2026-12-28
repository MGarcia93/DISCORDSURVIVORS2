/**
 * Approved 128×128 hero portraits shared by the party menu and tactical HUD.
 * Lookup is by authored hero id, never by board position, so swapping the active hero
 * always shows that hero's own face.
 */
import jhonyPortrait from '../context/discord_survivors_2_retratos_128/jhony.png';
import maxiPortrait from '../context/discord_survivors_2_retratos_128/maxi.png';
import negroPortrait from '../context/discord_survivors_2_retratos_128/negro.png';
import papafritaPortrait from '../context/discord_survivors_2_retratos_128/papafrita.png';
import papasitoPortrait from '../context/discord_survivors_2_retratos_128/papasito.png';
import solagoPortrait from '../context/discord_survivors_2_retratos_128/solago.png';
import warriorPortrait from '../context/discord_survivors_2_retratos_128/warrior.png';

export const HERO_PORTRAITS: Readonly<Record<string, string>> = {
  negro: negroPortrait,
  johnny: jhonyPortrait,
  jhony: jhonyPortrait,
  papasito: papasitoPortrait,
  papafrita: papafritaPortrait,
  maxi: maxiPortrait,
  solago: solagoPortrait,
  warrior: warriorPortrait,
};

export function heroPortrait(heroId: string): string | undefined {
  return HERO_PORTRAITS[heroId];
}
