import type { MapNodeType } from './mapModel.js';

/**
 * Decorative map glyphs in the project's hand-authored icon style. Every glyph
 * accompanies a visible type label; nothing here introduces a new mechanic.
 */
function wrap(body: string): string {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`)}`;
}
const OUTLINE = 'stroke="#1b1024" stroke-width="1.4" stroke-linejoin="round"';

export function nodeIcon(type: MapNodeType): string {
  if (type === 'boss') {
    return wrap(`<path d="M4 5l4 3h8l4-3v9c0 3.6-3.6 7-8 7s-8-3.4-8-7z" fill="#d8c3b0" ${OUTLINE}/>
      <path d="M7 12l2 2M17 12l-2 2" stroke="#3a2233" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M9.5 17h5" stroke="#3a2233" stroke-width="1.6" stroke-linecap="round"/>`);
  }
  if (type === 'event') {
    return wrap(`<path d="M6 4h10a2 2 0 012 2v14H8a2 2 0 01-2-2z" fill="#e6d3ad" ${OUTLINE}/>
      <path d="M6 4a2 2 0 00-2 2v2h2zM18 8h-4v6h4" fill="#b99a68" ${OUTLINE}/>
      <path d="M9 11h5M9 14h5" stroke="#6b4a32" stroke-width="1.3" stroke-linecap="round"/>`);
  }
  if (type === 'rest') {
    return wrap(`<path d="M12 21c-4 0-6.5-2.4-6.5-5.2C5.5 12 8 10 12 6c4 4 6.5 6 6.5 9.8C18.5 18.6 16 21 12 21z" fill="#e7924b" ${OUTLINE}/>
      <path d="M12 18c-1.6 0-2.6-1-2.6-2.2 0-1.3 1-2.1 2.6-3.8 1.6 1.7 2.6 2.5 2.6 3.8C14.6 17 13.6 18 12 18z" fill="#f6d27a"/>
      <path d="M5 21h14" stroke="#8a5a3a" stroke-width="1.6" stroke-linecap="round"/>`);
  }
  if (type === 'special') {
    return wrap(`<path d="M12 3l2.4 6.1L21 11l-6.6 1.9L12 19l-2.4-6.1L3 11l6.6-1.9z" fill="#cbA7f0" ${OUTLINE}/>
      <circle cx="12" cy="11" r="1.6" fill="#ffe9b8"/>`);
  }
  return wrap(`<path d="M5 19l9-9 3-5-5 3-9 9z" fill="#e9dcc4" ${OUTLINE}/>
    <path d="M4 20l3-1-2-2z" fill="#c9a15c" ${OUTLINE}/>
    <path d="M13 7l4 4" stroke="#a9763c" stroke-width="1.2"/>`);
}
