// The Mothlight moth as a line-free little picture: two pairs of wings and a
// plump body, drawn on a 48 × 40 grid. The letter's seal, its drifting moths
// and the travel veil all use it. Each side is its own group, so CSS can beat
// the wings with a transform alone.
const WING = "M24 18C27 8 36 2 45 4c2 6-2 13-9 15 6 1 8 5 6 10-3 5-9 7-12 3-3-3-5-8-6-14Z", EYE = "M37 9.5a2.6 2.6 0 1 0 .01 0Z";
export function mothMark(className = "moth-mark") {
  const side = (flip) => `<g class="moth-wing"${flip ? ' data-side="left"' : ""}><path d="${WING}"${flip ? ' transform="matrix(-1 0 0 1 48 0)"' : ""} fill="currentColor"/><path d="${EYE}"${flip ? ' transform="matrix(-1 0 0 1 48 0)"' : ""} fill="var(--moth-eye, #0004)"/></g>`;
  return `<svg class="${className}" viewBox="0 0 48 40" aria-hidden="true" focusable="false">${side(true)}${side(false)}<path d="M24 11c2 0 2.6 2 2.6 4.4 0 6-1 14.6-2.6 18.6-1.6-4-2.6-12.6-2.6-18.6C21.4 13 22 11 24 11Z" fill="var(--moth-body, currentColor)"/><path d="M23.3 12.5C22 8 19.5 6 17 5.4M24.7 12.5C26 8 28.5 6 31 5.4" fill="none" stroke="var(--moth-body, currentColor)" stroke-width="1" stroke-linecap="round"/></svg>`;
}
