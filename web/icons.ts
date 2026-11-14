/**
 * Authored generic interface icons. Decorative only: every icon labels an existing action,
 * resource or state, and no icon introduces a mechanic the engine does not have.
 */
function wrap(body: string): string {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`)}`;
}
const OUTLINE = 'stroke="#1b1024" stroke-width="1.4" stroke-linejoin="round"';

export type ActionIcon = 'attack' | 'ability' | 'defend' | 'items' | 'rescue' | 'pass';

export function actionIcon(kind: ActionIcon): string {
  if (kind === 'attack') {
    return wrap(`<path d="M6 18l9-9 3-5-5 3-9 9z" fill="#f4e5c0" ${OUTLINE}/>
      <path d="M4 20l3-1-2-2z" fill="#c9a15c" ${OUTLINE}/><path d="M13 7l4 4" stroke="#a9763c" stroke-width="1.2"/>`);
  }
  if (kind === 'ability') {
    return wrap(`<path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6z" fill="#d9b6f4" ${OUTLINE}/>
      <circle cx="19" cy="5" r="1.6" fill="#ffe9b8"/><circle cx="5" cy="18" r="1.3" fill="#ffe9b8"/>`);
  }
  if (kind === 'defend') {
    return wrap(`<path d="M12 2l8 3v7c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V5z" fill="#bcc8db" ${OUTLINE}/>
      <path d="M12 5.5l5 2v4.5c0 3.4-2.2 6-5 7-2.8-1-5-3.6-5-7V7.5z" fill="#7f8ea6"/>`);
  }
  if (kind === 'items') {
    return wrap(`<path d="M5 9h14l-1.4 11H6.4z" fill="#c99a63" ${OUTLINE}/>
      <path d="M8 9V7a4 4 0 018 0v2" fill="none" stroke="#8d6236" stroke-width="1.8"/>
      <path d="M9 13h6" stroke="#5a3a22" stroke-width="1.6"/>`);
  }
  if (kind === 'rescue') {
    return wrap(`<path d="M12 20S3.5 14.8 3.5 9.2A4.7 4.7 0 0112 6.4a4.7 4.7 0 018.5 2.8C20.5 14.8 12 20 12 20z" fill="#f2a6b4" ${OUTLINE}/>
      <path d="M12 9v5M9.5 11.5h5" stroke="#5d2039" stroke-width="1.8" stroke-linecap="round"/>`);
  }
  return wrap(`<path d="M4 12h12l-4-4M16 12l-4 4" fill="none" stroke="#e9d7b4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`);
}

export function healthIcon(enemy: boolean): string {
  return enemy
    ? wrap(`<path d="M12 3c-4 0-7 2.6-7 6 0 4.4 4 8.8 7 12 3-3.2 7-7.6 7-12 0-3.4-3-6-7-6z" fill="#5a2530" ${OUTLINE}/>
      <circle cx="9" cy="9" r="1.8" fill="#ff9a8c"/><circle cx="15" cy="9" r="1.8" fill="#ff9a8c"/>
      <path d="M9.5 14h5" stroke="#ff9a8c" stroke-width="1.6"/>`)
    : wrap(`<path d="M12 20S4 15 4 9.6A4.4 4.4 0 0112 6.6 4.4 4.4 0 0120 9.6C20 15 12 20 12 20z" fill="#ef8d96" ${OUTLINE}/>
      <path d="M9.4 9.2c1.4-1.2 3.8-1.2 5.2 0" stroke="#ffd8dc" stroke-width="1.4" fill="none"/>`);
}

export function gemIcon(tint = '#c9a7e6'): string {
  return wrap(`<path d="M12 3l7 6-7 12-7-12z" fill="${tint}" ${OUTLINE}/>
    <path d="M5 9h14M12 3v18" stroke="#1b1024" stroke-opacity=".35" stroke-width="1"/>`);
}
