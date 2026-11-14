/** Authored generic UI art. No reference-image crops, character identity or game statistics. */
export function portraitSource(side: 'ally' | 'enemy'): string {
  const cape = side === 'ally' ? '#9568b9' : '#a85868';
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 112">
    <rect width="100" height="112" fill="#21172d"/>
    <path d="M0 112 15 79 50 68 85 79 100 112" fill="${cape}" stroke="#151020" stroke-width="5"/>
    <path d="M23 38 Q20 7 50 8 Q81 7 77 39 L75 61 Q67 83 50 83 Q32 83 25 61Z" fill="#d6ad7e" stroke="#151020" stroke-width="5"/>
    <path d="M18 35 23 10 45 4 72 10 82 35Z" fill="#383047" stroke="#a18a73" stroke-width="3"/>
    <path d="M25 35 75 35" stroke="#171323" stroke-width="7"/>
    <path d="M34 48 41 48 M60 48 67 48 M44 67 58 67" stroke="#221a27" stroke-width="4"/>
    <path d="M14 99 34 88 48 107 65 88 88 102" fill="none" stroke="#c49b62" stroke-width="5"/>
  </svg>`)}`;
}

export function abilityIcon(healing: boolean): string {
  const drawing = healing
    ? '<path d="M25 9h14v16h16v14H39v16H25V39H9V25h16Z" fill="#d7b1ed" stroke="#f7dcaa" stroke-width="2"/>'
    : '<path d="m42 5 15 2 1 15-29 27-12-12Z" fill="#e3d5b8" stroke="#faf0d7" stroke-width="2"/><path d="m10 30 24 24M11 53l10-10" stroke="#e0ae56" stroke-width="7"/>';
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="6" fill="#3d2057"/>${drawing}</svg>`)}`;
}
