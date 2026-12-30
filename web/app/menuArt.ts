/** Approved menu artwork, shared by the menu screen and the preloader. */
export const MENU_LOGO = new URL('../../context/ds2_logo_transparente.png', import.meta.url).href;
export const MENU_BACKGROUND = new URL('../../context/fondo_5.jpg', import.meta.url).href;

export function menuArtUrls(): readonly string[] {
  return [MENU_LOGO, MENU_BACKGROUND];
}
