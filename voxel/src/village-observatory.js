// The Mirror Marsh observatory: a round tower of coursed stone with a great shuttered window over its door, a railed
// gallery, and a dome of midnight enamel, gilt ribs and stars, open on one side for a brass telescope. Its front (+z)
// looks down the stairs. Sizes are in the writer's own units.
import { seeded, vary } from "./voxels.js";
import { strut } from "./village-roofs.js";
import { GILT } from "./village-canvas.js";
import { C, shade, lantern, lancet, mothRelief, onWall } from "./village-models.js";
import { turned } from "./village-furniture.js";
import { OBSERVATORY } from "./content/village-scenes.js";

const TAU = Math.PI * 2, STONE = [0x6c6578, 0x776f82, 0x5f586b, 0x81798a], TRIM = [0x938b98, 0xa0979f], CORE = 0x1c1524, ENAMEL = [0x27376c, 0x2e417a, 0x223061, 0x334a86], IRON = 0x322d39, BRASS = 0xc9973f;
const pick = (list, r) => list[(r() * list.length) | 0];
// Something standing on a ring of radius R at angle a, its face turned outwards.
const on = (f, a, R, y, w, h, d, c, o = {}) => f.slab ? f.slab(Math.sin(a) * R, y + h / 2, Math.cos(a) * R, w, h, d, c, { ...o, yaw: a, whole: true }) : f.block(Math.sin(a) * R, y, Math.cos(a) * R, w, h, d, c);
const away = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const drum = (f, R, y, h, c) => { for (let i = 0; i < 4; i++) f.slab ? f.slab(0, y + h / 2, 0, R * 1.848, h - i * .002, R * .765, c, { yaw: i * Math.PI / 4, whole: true }) : i || f.block(0, y, 0, R * 1.7, h, R * 1.7, c); };
const GALLERY = 5.95, SPRING = 7.5, DOME = 3.72, RISE = 3.5, SLOT = -.62;
// The great window over the door: its shutters shut and, once the story has thrown them open, folded back from the light.
export const GREAT_WINDOW = Object.freeze({ y: 3.3, wide: 1.9, tall: 1.55 });
const arch = (n, R, put) => { for (let i = 0; i < n; i++) { const t = Math.PI * (i + .5) / n; put(Math.cos(t) * R, Math.sin(t) * R, t); } };
function shutters(f, r) {
  const { y, wide, tall } = GREAT_WINDOW, half = wide / 2, blue = 0x35487c;
  f.block(0, y, -.1, wide, tall + half * .9, .1, CORE);
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const h = y + .06 + i * .185, top = h + .15 - (y + tall), w = top > 0 ? Math.sqrt(Math.max(0, half * half - top * top)) - .05 : half - .05; if (w > .12) f.slab ? f.slab(s * (w / 2 + .025), h + .075, .015, w, .17, .045, vary(blue, .08, r), { pitch: -.3, whole: true }) : f.block(s * (w / 2 + .025), h, .015, w, .17, .06, blue); }
  for (const s of [-1, 1]) { f.block(s * .035, y, .05, .05, tall + half * .92, .05, shade(blue, .7)); f.block(s * (half - .05), y, .05, .07, tall, .05, shade(blue, .7)); }
  // A gilt moon across the pair.
  for (let i = 0; i < 9; i++) { const t = .75 + i / 8 * (TAU - 1.5), w = .05 + Math.sin(i / 8 * Math.PI) * .1; f.slab?.(Math.cos(t) * .3 + .04, y + tall * .78 + Math.sin(t) * .3, .085, w, .17, .04, GILT, { roll: t, whole: true }); }
}
export function observatory(f, r = seeded(857)) {
  const R = OBSERVATORY.r, W = GREAT_WINDOW, windows = [1.02, -1.02, 1.95, -1.95, 2.85, -2.85], high = [1.5, -1.5, 2.4, -2.4, Math.PI];
  drum(f, R - .42, 0, GALLERY + .1, CORE);
  // A battered foot in three courses, then the wall, its stones laid to break joint round every opening.
  for (const [out, y, h, n, pal] of [[.42, 0, .3, 28, STONE], [.28, .3, .26, 28, STONE], [.16, .56, .14, 30, TRIM]]) for (let i = 0; i < n; i++) { const a = (i + (y ? .5 : 0)) / n * TAU; if (away(a, 0) < .3) continue; on(f, a, R + out - .3, y, TAU * (R + out) / n - .02, h, .62, vary(pick(pal, r), .06, r)); }
  for (let k = 0; k < 12; k++) {
    const y = .7 + k * .44, n = 28; for (let i = 0; i < n; i++) {
      const a = (i + (k % 2 ? .5 : 0)) / n * TAU, mid = y + .22, half = Math.PI / n; if (away(a, 0) < half * .6 + .235 && (mid < 2.95 || (mid > W.y - .1 && mid < W.y + W.tall + .85))) continue;
      if (windows.some((q) => away(a, q) < half * .5 + .07) && mid > 1.35 && mid < 3.0) continue; if (high.some((q) => away(a, q) < half * .5 + .05) && mid > 4.1 && mid < 5.2) continue;
      on(f, a, R - .24 + (r() - .5) * .03, y, TAU * R / n - .018, .425, .48, vary(pick(STONE, r), .075, r));
    }
  }
  // Slim buttresses climb to the gallery between the windows; a string course ties them.
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; if (away(a, 0) < .3) continue; for (const [y, h, w, d] of [[0, 1.5, .56, .5], [1.5, 1.7, .46, .36], [3.2, 1.75, .38, .24]]) { on(f, a, R + d / 2 - .02, y, w, h, d, vary(pick(STONE, r), .05, r)); f.slab?.(Math.sin(a) * (R + d / 2 + .02), y + h + .07, Math.cos(a) * (R + d / 2 + .02), w + .06, .07, d + .16, vary(TRIM[0], .05, r), { yaw: a, pitch: .7, whole: true }); } }
  for (let i = 0; i < 30; i++) { const a = (i + .5) / 30 * TAU; if (away(a, 0) > .32) on(f, a, R + .02, 3.12, TAU * R / 30 - .01, .13, .16, vary(TRIM[1], .04, r)); }
  for (const a of windows) lancet(turned(f, Math.sin(a) * R, Math.cos(a) * R, a, 0, true), 0, 1.5, -.14, { wide: .62, tall: .95, stone: TRIM[0], glass: 0xe2a456 });
  for (const a of high) { const g = turned(f, Math.sin(a) * R, Math.cos(a) * R, a, 0, true); g.block(0, 4.24, -.1, .5, .74, .06, 0xd99a50, true); for (const s of [-1, 1]) g.block(s * .3, 4.18, -.05, .12, .88, .16, TRIM[0]); g.block(0, 4.1, -.03, .78, .12, .22, TRIM[1]); g.block(0, 5.02, -.03, .78, .12, .2, TRIM[1]); }

  // The door under a lintel nobody has carved, on a broad threshold, with a lantern either side.
  f.block(0, 0, R + .34, 2.9, .09, 1.1, vary(TRIM[0], .03, r)); f.block(0, 0, R - .1, 2.2, .14, .7, TRIM[1]); f.block(0, .1, R - .28, 1.6, 2.5, .3, CORE);
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) f.block(s * 1.0, .1 + k * .41, R - .06, k % 2 ? .4 : .52, .395, .42, vary(pick(TRIM, r), .04, r)); f.block(s * 1.0, .1, R + .02, .6, .26, .5, TRIM[1]); f.block(s * 1.0, 2.56, R + .02, .6, .16, .5, TRIM[1]);
    for (let i = 0; i < 4; i++) f.block(s * (.1 + i * .185), .14, R - .08, .175, 2.38, .08, vary(0x2f4a5c, .09, r)); for (const y of [.55, 1.9]) f.block(s * .4, y, R - .03, .66, .07, .04, IRON); for (let i = 0; i < 5; i++) { const t = -1.2 + i * .6; f.slab?.(s * (.2 + Math.cos(t) * .1), 1.25 + Math.sin(t) * .13, R - .02, .045, .09, .04, GILT, { roll: s * t, whole: true }); }
    f.block(s * 1.52, 2.32, R + .1, .07, .07, .5, IRON); strut(f, [s * 1.52, 1.98, R - .05], [s * 1.52, 2.32, R + .3], .05, IRON); f.block(s * 1.52, 2.12, R + .32, .035, .2, .035, IRON); lantern(f, s * 1.52, 1.56, R + .32, .95); }
  f.block(0, 2.72, R + .03, 2.75, .4, .5, TRIM[1]); f.block(0, 3.12, R + .06, 2.95, .1, .6, TRIM[0]);
  // The great window, its stone arch and sill.
  shutters(turned(f, 0, R - .06, 0), r); const half = W.wide / 2;
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) f.block(s * (half + .15), W.y + k * .39, R + .02, k % 2 ? .3 : .4, .38, .36, vary(pick(TRIM, r), .04, r));
  arch(9, half + .16, (x, y, t) => f.slab?.(x, W.y + W.tall + y, R + .02, .34, .35, .36, vary(pick(TRIM, r), .05, r), { roll: t, whole: true })); arch(11, half + .38, (x, y, t) => f.slab?.(x, W.y + W.tall + y, R + .08, .1, .39, .34, TRIM[0], { roll: t, whole: true }));
  f.block(0, W.y - .14, R + .12, W.wide + .8, .14, .5, TRIM[1]);

  // The gallery on its corbels, railed in iron with gilt tips.
  const n = 32, G = R + .42; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; on(f, a, R + .22, GALLERY - .34, .2, .2, .5, vary(TRIM[0], .05, r)); on(f, a, R + .34, GALLERY - .15, .24, .16, .72, vary(TRIM[1], .05, r)); on(f, a, G - .3, GALLERY, TAU * G / n + .02, .14, 1.5, vary(pick(TRIM, r), .05, r)); on(f, a, G + .5, GALLERY + .02, TAU * (G + .5) / n + .01, .17, .12, TRIM[1]);
    on(f, a, G + .4, GALLERY + .82, TAU * (G + .4) / n + .02, .055, .07, IRON); on(f, a, G + .4, GALLERY + .26, TAU * (G + .4) / n + .02, .04, .04, IRON);
    for (const q of [-.33, 0, .33]) on(f, a + q * TAU / n, G + .4, GALLERY + .14, .035, .7, .035, IRON); if (i % 4 === 0) { on(f, a + .5 * TAU / n, G + .4, GALLERY + .14, .12, .86, .12, IRON); on(f, a + .5 * TAU / n, G + .4, GALLERY + 1.0, .16, .14, .16, GILT); } }
  // The drum the dome turns on: lit panes between gilt pilasters, a toothed ring above.
  drum(f, 3.3, GALLERY + .1, SPRING - GALLERY, CORE); const m = 18; for (let i = 0; i < m; i++) { const a = (i + .5) / m * TAU, w = TAU * 3.5 / m; on(f, a, 3.42, GALLERY + .14, w, .42, .3, vary(0x2c3a5e, .06, r)); on(f, a, 3.42, SPRING - .42, w, .3, .3, vary(0x2c3a5e, .06, r)); if (f.slab) f.slab(Math.sin(a) * 3.46, GALLERY + .84, Math.cos(a) * 3.46, w - .24, .52, .04, 0xdb9c50, { yaw: a, glow: true }); on(f, a + .5 * TAU / m, 3.5, GALLERY + .14, .17, SPRING - GALLERY - .2, .22, GILT); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; on(f, a, 3.72, SPRING - .14, TAU * 3.8 / 40 + .01, .16, .34, i % 2 ? BRASS : shade(BRASS, .86)); }
  // The dome: panels of enamel in sixteen gores, ribs between, stars on some; two gores stand open.
  const gores = 16, rings = 9, at = (e, a, out = 0) => [Math.sin(a) * (DOME + out) * Math.cos(e), SPRING + (RISE + out) * Math.sin(e), Math.cos(a) * (DOME + out) * Math.cos(e)], open = (i, j) => j < 8 && (i === 0 || i === gores - 1);
  drum(f, 2.3, SPRING, 1.7, CORE); drum(f, 1.5, SPRING + 1.6, 1.1, CORE);
  for (let i = 0; i < gores; i++) for (let j = 0; j < rings; j++) {
    const a = SLOT + (i + .5) / gores * TAU, e0 = j / rings * Math.PI / 2 * .97, e1 = (j + 1) / rings * Math.PI / 2 * .97, e = (e0 + e1) / 2, p = at(e0, a), q = at(e1, a), long = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), [x, y, z] = at(e, a), pitch = Math.atan2(q[1] - p[1], Math.hypot(p[0] - q[0], p[2] - q[2]));
    if (!open(i, j)) { f.slab?.(x, y, z, 2 * DOME * Math.cos(e0) * Math.tan(Math.PI / gores) + .03, .1, long + .05, vary(pick(ENAMEL, r), .07, r), { yaw: a, pitch, whole: true });
      if (j > 0 && j < 8 && r() < .42) { const k = .1 + r() * .1, s = (r() - .5) * .5, [X, Y, Z] = at(e, a + s * TAU / gores, .06); for (const roll of [0, Math.PI / 4]) f.slab?.(X, Y, Z, k, .03, k, 0xe6c274, { yaw: a + roll, pitch: roll ? 0 : pitch, whole: true }); } }
    const rib = SLOT + i / gores * TAU, wide = i === 1 || i === gores - 1 ? .2 : .1; if (i || j === rings - 1) strut(f, at(e0, rib, .06), at(e1, rib, .06), wide, i % 2 ? GILT : shade(GILT, .86), .12);
  }
  // The two leaves drawn back beside the opening, and the telescope looking out of it.
  for (const s of [-1, 1]) for (let j = 0; j < 7; j++) { const e = (j + .5) / rings * Math.PI / 2 * .97, a = SLOT + s * 1.42 / gores * TAU, [x, y, z] = at(e, a, .2); f.slab?.(x, y, z, 2 * DOME * Math.cos(e) * Math.tan(Math.PI / gores) * .8, .07, .66, vary(shade(ENAMEL[1], 1.25), .05, r), { yaw: a, pitch: Math.PI / 2 - e, whole: true }); }
  const el = .62, along = (t, up = 0) => [Math.sin(SLOT) * Math.cos(el) * t, SPRING + 1.05 + Math.sin(el) * t + up, Math.cos(SLOT) * Math.cos(el) * t], tube = (t0, t1, w, c) => { strut(f, along(t0), along(t1), w, c, w * .56); strut(f, along(t0), along(t1), w * .56, shade(c, .92), w); };
  tube(-.6, 1.9, .62, shade(BRASS, .8)); tube(1.8, 3.5, .84, BRASS); tube(3.4, 5.1, 1.04, shade(BRASS, 1.06)); for (const t of [1.85, 3.45, 4.4, 5.06]) tube(t, t + .13, t > 4.9 ? 1.24 : t > 3 ? 1.18 : 1.0, GILT); tube(5.15, 5.22, .9, 0x8fb8dc);
  strut(f, along(.4, .52), along(2.5, .62), .16, GILT); f.block(0, SPRING + .2, 0, .7, .9, .7, IRON); lantern(f, Math.sin(SLOT) * 2.5, SPRING + .02, Math.cos(SLOT) * 2.5, .8);
  // On top a gilt cap, and an armillary with the village's moth turning in it.
  const top = SPRING + RISE; drum(f, .62, top - .1, .16, GILT); drum(f, .42, top + .06, .3, 0x2c3a5e); drum(f, .52, top + .36, .1, GILT); f.block(0, top + .44, 0, .09, .5, .09, IRON);
  for (const [tilt, turn, Q] of [[0, 0, .62], [0, 1.2, .58], [1.2, .5, .66]]) for (let i = 0; i < 16; i++) { const p = (t) => { const a = t / 16 * TAU, x = Math.cos(a) * Q, y = Math.sin(a) * Q * Math.cos(tilt), z = Math.sin(a) * Q * Math.sin(tilt); return [x * Math.cos(turn) + z * Math.sin(turn), top + 1.5 + y, -x * Math.sin(turn) + z * Math.cos(turn)]; }; strut(f, p(i), p(i + 1), .055, i % 2 ? GILT : shade(GILT, .85)); }
  mothRelief(f, 0, top + 1.2, 0, .6, 0xe0ba6c);
  for (const [a, size] of [[2.3, 1.9], [-2.2, 1.5], [.62, 1.2], [-.68, 1.35]]) onWall(f, "creeper", Math.sin(a) * (R + .05), Math.cos(a) * (R + .05), r, { turn: a, size });
}
