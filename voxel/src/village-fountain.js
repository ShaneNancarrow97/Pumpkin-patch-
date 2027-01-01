// The Lantern Fountain at the heart of Moonclock Square: a moulded basin with eight piers, a ribbed shell of a bowl above
// it and a smaller one above that, each spilling a veil of water into the next, and over them the Lamplighter, a hooded
// bronze figure with a moth's folded wings, raising a lantern on a crook. Drawn in its own frame, facing the way in from
// the Green (+z). Sizes are design units; the water itself is village-water.js's.
import { vary } from "./voxels.js";
import { strut } from "./village-roofs.js";
import { C, shade, lantern, mothRelief } from "./village-models.js";

const TAU = Math.PI * 2, pick = (list, r) => list[(r() * list.length) | 0];
const STONE = [0x9b948a, 0xa69f95, 0x8f8880], PALE = 0xb4ada2, DEEP = 0x77706b, BRONZE = [0x3f7063, 0x4a7d6f, 0x376256], SHEEN = 0x74ab9b, DARK = 0x24433c;
// Where each water lies and how far each veil is thrown, for the meshes: heights above the ground.
export const FOUNTAIN_WATER = Object.freeze({ basin: .5, bowl: { R: 2.16, y: 1.5 }, cup: { R: 1.2, y: 3.02 }, veils: [{ R: 2.42, top: 1.6, foot: .48, out: .22 }, { R: 1.38, top: 3.11, foot: 1.5, out: .16 }] });
// The crook's lantern, from the middle of the fountain.
export const LAMPLIGHTER = Object.freeze({ x: 1.03, z: .26, y: 7.35 });

export function lanternFountain(f, r, Rb) {
  const wall = (a, out, y, across, w, h, d, c, o) => f.slab ? f.slab(Math.sin(a) * out + Math.cos(a) * across, y, Math.cos(a) * out - Math.sin(a) * across, w, h, d, c, { yaw: a, whole: true, ...o }) : f.block(Math.sin(a) * out, y - h / 2, Math.cos(a) * out, Math.min(w, d), h, Math.min(w, d), c);
  const ring = (n, R, y, h, d, c, from = 0) => { const w = 2 * (R + d / 2) * Math.tan(Math.PI / n) + .008; for (let i = 0; i < n; i++) wall((i + from) / n * TAU, R, y, 0, w, h, d, typeof c === "function" ? c(i) : vary(c, .05, r)); };
  // A band of slabs leaning from one radius and height to the next, and ribs along it: a bowl, a skirt, a hood.
  const flare = (n, [r1, y1], [r2, y2], d, c, { ribs = null, open = () => false, from = 0 } = {}) => {
    const long = Math.hypot(r2 - r1, y2 - y1), pitch = Math.atan2(r2 - r1, y2 - y1), R = (r1 + r2) / 2, y = (y1 + y2) / 2, w = 2 * (Math.max(r1, r2) + d / 2) * Math.tan(Math.PI / n) + .01;
    for (let i = 0; i < n; i++) { const a = (i + from) / n * TAU; if (open(a, i)) continue; wall(a, R, y, 0, w, long + .05, d, typeof c === "function" ? c(i) : vary(c, .06, r), { pitch }); if (ribs) wall(a + Math.PI / n, R / Math.cos(Math.PI / n) + d * .55 * Math.cos(pitch), y - d * .55 * Math.sin(pitch), 0, .075, long + .05, d, vary(ribs, .05, r), { pitch }); }
  };
  const stone = () => vary(pick(STONE, r), .05, r);

  // ---- The basin: a step, a panelled drum, a hollow moulding and a broad worn cap.
  ring(40, Rb + .3, .09, .2, .56, DEEP); ring(40, Rb, .38, .5, .52, stone);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; wall(a, Rb + .262, .385, 0, .5, .27, .03, vary(shade(STONE[2], .82), .05, r)); wall(a + Math.PI / 40, Rb + .275, .385, 0, .085, .4, .06, vary(PALE, .05, r)); }
  ring(40, Rb + .03, .64, .07, .66, STONE[2]); ring(40, Rb + .02, .725, .11, .84, (i) => vary(i % 2 ? PALE : shade(PALE, .94), .04, r)); ring(40, Rb - .3, .6, .16, .14, DEEP);
  for (const [w, d] of [[1.84, .76], [.76, 1.84], [1.41, 1.41]]) f.block(0, 0, 0, (Rb - .3) * w, .06, (Rb - .3) * d, 0x1d3440);
  // Eight piers stand through its rim: lanterns on four, stone cones on the rest.
  for (let k = 0; k < 8; k++) {
    const a = (k + .5) / 8 * TAU, R = Rb + .06, x = Math.sin(a) * R, z = Math.cos(a) * R; wall(a, R, .12, 0, 1.0, .26, 1.24, vary(DEEP, .05, r)); wall(a, R, .52, 0, .8, .8, 1.04, stone()); wall(a, R + .53, .5, 0, .46, .46, .03, shade(STONE[2], .82)); wall(a, R, .95, 0, .94, .1, 1.18, vary(PALE, .04, r)); wall(a, R, 1.03, 0, .6, .08, .7, stone());
    if (k % 2) lantern(f, x, 1.07, z, 1.05);
    else { wall(a, R, 1.12, 0, .34, .1, .34, STONE[2]); for (const t of [0, Math.PI / 4]) wall(a + t, R * Math.cos(t), 1.32, -R * Math.sin(t), .36, .32, .36, vary(PALE, .05, r)); for (const [s, y] of [[.27, 1.53], [.16, 1.63], [.07, 1.72]]) wall(a, R, y, 0, s, .12, s, vary(PALE, .05, r)); }
  }

  // ---- The pedestal, moths carved on its faces, and the great bowl: a shell with ribs, and a rolled lip.
  f.block(0, 0, 0, 1.6, 1.1, 1.6, DEEP); ring(8, 1.12, .14, .26, .5, DEEP, .5); ring(8, .98, .58, .8, .4, stone, .5); ring(8, 1.06, .98, .1, .5, PALE, .5);
  for (const a of [0, 1, 2, 3].map((i) => (i + .5) * TAU / 4)) wall(a, 1.19, .58, 0, .5, .5, .03, shade(STONE[2], .8));
  const shell = [[.86, 1.02], [1.5, 1.1], [2.06, 1.27], [2.4, 1.52]]; for (let k = 0; k < 3; k++) flare(24, shell[k], shell[k + 1], .1, stone, { ribs: PALE });
  ring(36, 2.35, 1.47, .07, .26, STONE[2]); ring(36, 2.38, 1.56, .12, .32, (i) => vary(i % 2 ? PALE : shade(PALE, .94), .04, r)); f.block(0, 1.12, 0, 2.9, .1, 2.9, 0x24404c);
  // The shaft: a moulded foot, two brass bands and a collar of leaves under the small bowl.
  f.block(0, 1.2, 0, .7, 1.6, .7, DEEP); ring(8, .56, 1.6, .2, .3, PALE, .5); ring(8, .44, 2.1, 1.1, .2, stone, .5); for (const y of [1.86, 2.36]) ring(8, .47, y, .06, .2, C.brass, .5);
  flare(8, [.5, 2.42], [.72, 2.72], .05, (i) => vary(i % 2 ? BRONZE[1] : SHEEN, .05, r));
  const cup = [[.5, 2.66], [.96, 2.74], [1.34, 3.0]]; for (let k = 0; k < 2; k++) flare(16, cup[k], cup[k + 1], .09, stone, { ribs: PALE });
  ring(24, 1.33, 3.07, .11, .26, (i) => vary(i % 2 ? PALE : shade(PALE, .94), .04, r)); f.block(0, 2.8, 0, 1.6, .1, 1.6, 0x24404c);
  // The plinth, a gilt moth on its face.
  f.block(0, 2.9, 0, .76, .8, .76, DEEP); ring(8, .46, 3.34, .56, .22, stone, .5); ring(8, .52, 3.63, .09, .34, PALE, .5); mothRelief(f, 0, 3.12, .6, .5, 0xc9973f); mothRelief(f, 0, 3.12, -.6, .5, 0xc9973f);

  // ---- The Lamplighter. The robe hangs in folds from a corded waist.
  const at = 3.68, bronze = (i) => vary(i % 2 ? BRONZE[1] : BRONZE[2], .06, r); f.block(0, at, 0, .98, .07, .98, DARK); f.block(0, at, 0, .56, 1.4, .56, DARK);
  flare(16, [.63, at + .05], [.52, at + .55], .09, (i) => vary(i % 2 ? BRONZE[1] : BRONZE[2], .06, r)); flare(16, [.51, at + .5], [.36, at + 1.34], .08, bronze); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; wall(a, .54, at + .62, 0, .07, 1.2, .1, vary(SHEEN, .06, r), { pitch: -.19 }); }
  for (let i = 0; i < 12; i++) wall(i / 12 * TAU, .39, at + 1.36, 0, .22, .07, .07, C.brass); strut(f, [.12, at + 1.34, .4], [.2, at + .78, .56], .05, C.brass);
  flare(10, [.35, at + 1.36], [.42, at + 1.75], .1, bronze); f.block(0, at + 1.3, 0, .5, .85, .5, DARK);
  // The cape on its shoulders, in two rows of scallops, and the hood, open on shadow and two small lights.
  flare(14, [.6, at + 1.52], [.42, at + 1.84], .06, (i) => vary(i % 2 ? SHEEN : BRONZE[1], .06, r)); flare(12, [.47, at + 1.76], [.24, at + 2.04], .06, (i) => vary(i % 2 ? BRONZE[1] : SHEEN, .06, r), { from: .5 });
  const face = (a) => Math.cos(a) > .74; flare(10, [.27, at + 1.98], [.33, at + 2.3], .08, bronze, { open: face }); flare(10, [.33, at + 2.28], [.2, at + 2.62], .08, bronze, { open: (a) => Math.cos(a) > .95 }); flare(8, [.2, at + 2.58], [.03, at + 2.76], .08, bronze);
  f.block(0, at + 1.96, .02, .42, .62, .44, 0x101a18); for (const s of [-1, 1]) { f.block(s * .075, at + 2.24, .245, .05, .035, .02, 0xffc874, true); strut(f, [s * .2, at + 2.02, .3], [s * .2, at + 2.42, .3], .09, SHEEN); strut(f, [s * .21, at + 2.4, .31], [0, at + 2.64, .27], .09, SHEEN); }
  strut(f, [0, at + 2.72, -.02], [0, at + 2.76, -.26], .17, BRONZE[1]); strut(f, [0, at + 2.76, -.24], [0, at + 2.62, -.44], .1, SHEEN);
  // The moth's wings folded down its back, an eye on each.
  for (const s of [-1, 1]) [[.06, 1.86, .34], [.22, 1.72, .32], [.4, 1.42, .28], [.62, 1.0, .24]].forEach(([turn, long, w], i) => {
    const feather = (from, size, c, d, wide = w) => { const m = from + size / 2; f.slab ? f.slab(s * (.13 + Math.sin(turn) * m), at + 1.9 - Math.cos(turn) * m, -.44 - i * .035 - m * .06, wide, size, d, c, { roll: s * turn, whole: true }) : f.block(s * .3, at + .3, -.46, wide, size, d, c); };
    feather(0, long, vary(i % 2 ? SHEEN : BRONZE[1], .05, r), .06); feather(long - .09, .1, DARK, .07, w * .92); if (i === 1) { feather(long * .52, .24, C.brass, .075, .2); feather(long * .52 + .07, .1, DARK, .085, .08); }
  });
  // One arm raises the crook and its lantern; the other keeps a book of the lamps it has lit.
  strut(f, [.3, at + 1.82, .04], [.54, at + 1.74, .2], .25, BRONZE[1], .25); strut(f, [.54, at + 1.7, .2], [.62, at + 2.24, .26], .19, SHEEN, .19); f.block(.62, at + 2.2, .26, .15, .15, .15, BRONZE[1]);
  strut(f, [-.3, at + 1.8, .04], [-.47, at + 1.38, .18], .25, BRONZE[2], .25); strut(f, [-.47, at + 1.4, .18], [-.12, at + 1.3, .44], .19, BRONZE[1], .19); f.block(-.1, at + 1.16, .47, .34, .4, .1, DARK); f.block(-.1, at + 1.2, .47, .3, .32, .12, C.brass);
  const pole = 0x8a6a34, L = LAMPLIGHTER, bend = 9; strut(f, [.62, at + .06, .26], [.62, 7.98, .26], .075, pole); for (const y of [4.3, 5.2, 6.9, 7.7]) f.block(.62, y, .26, .11, .05, .11, C.brass);
  let last = null; for (let i = 0; i <= bend; i++) { const a = Math.PI - i / bend * Math.PI * 1.3, now = [.86 + Math.cos(a) * .24, 7.98 + Math.sin(a) * .24, .26]; if (last) strut(f, last, now, .07, pole); last = now; }
  f.block(L.x, 7.78, .26, .03, .08, .03, C.iron); lantern(f, L.x, L.y - .3, L.z, 1.15);
}
