/** Party roster sprite sheets, shared by the party screen and the preloader. */
import papafritaSheet from '../assets/sprites/papafrita/sheet.png';
import negroSheet from '../assets/sprites/negro/sheet.png';
import maxiSheet from '../assets/sprites/maxi/sheet.png';
import johnnySheet from '../assets/sprites/johnny/sheet.png';
import papasitoSheet from '../assets/sprites/papasito/sheet.png';
import solagoSheet from '../assets/sprites/solago/sheet.png';
import warriorSheet from '../assets/sprites/warrior/sheet.png';

export const PARTY_SHEETS: Readonly<Record<string, string>> = {
  papafrita: papafritaSheet, negro: negroSheet, maxi: maxiSheet, johnny: johnnySheet,
  papasito: papasitoSheet, solago: solagoSheet, warrior: warriorSheet,
};

export function partySheetUrls(): readonly string[] {
  return Object.values(PARTY_SHEETS);
}
