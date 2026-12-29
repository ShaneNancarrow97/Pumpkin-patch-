// The Crooked Acre: a maze of dry corn with Granny's cottage in the middle of it, which has leaned a little further every
// year. Three scarecrows keep watch over the lanes, and every dead end has something left in it. The lanes themselves are
// painted earth (villageGroundPlan) and the corn is grown (village-foliage.js). Laid out on the design grid as drawn and
// written where the Acre now stands, so its plants join the rest of the village's.
import { PLAN_SCALE as K } from "./content/village.js";
import { ChunkedVoxels, GardenVoxels, seeded, vary } from "./voxels.js";
import { gableRoof, strut } from "./village-roofs.js";
import { hang, GILT } from "./village-canvas.js";
import { C, shade, frame, lantern, onWall, cottageWindow, mothRelief, pumpkin, jackOLantern, hayBale, cornSheaf, crow, cauldron, flower, fern } from "./village-models.js";
import { logs, herbPot, chair } from "./village-furniture.js";
import { ACRE_PATHS, onAcreShortcut, acreTrodden } from "./village-expansion-spatial.js";

const TAU = Math.PI * 2, pick = (list, r) => list[(r() * list.length) | 0], GROUND = 3;
const board = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);
const OAK = [0x3e2c2c, 0x4a3430, 0x35262a], LIME = [0xa98b78, 0xb3957f, 0x9d8070], FIELD = [0x7b7078, 0x6c626c, 0x8a7f82, 0x5f5662], SLATES = [0x463347, 0x523a50, 0x3c2c3d, 0x5c4356, 0x4b3a41], STRAW = [0xc9a45a, 0xb8914a, 0xd8b76c], IRON = 0x2b2630;

// A writer that leans whatever is written through it: lean(y) is how far over it stands at a height.
const bent = (f, lean) => ({
  block(x, y, z, w, h, d, c, g) { const n = Math.max(1, Math.round(h / .5)); for (let i = 0; i < n; i++) f.block(x + lean(y + h * (i + .5) / n), y + h * i / n, z, w, h / n, d, c, g); return this; },
  slab: f.slab && function (x, y, ...rest) { f.slab(x + lean(y), y, ...rest); return this; },
  sheet: f.sheet && function (corners, ...rest) { f.sheet(corners.map(([x, y, z, loose]) => [x + lean(y), y, z, loose]), ...rest); return this; },
  grow: f.grow && function (kind, x, z, o = {}) { f.grow(kind, x + lean(o.y ?? 0), z, o); return this; },
  mark(kind, x, y, z) { f.mark?.(kind, x + lean(y), y, z); return this; },
});

// ---- Granny's cottage --------------------------------------------------------------------------------------------------
// Its door in the middle of its front, facing +z; 8.6 wide and 6.8 deep.
export const COTTAGE = Object.freeze({ x: -68, z: 81.9, w: 8.6, d: 6.8, door: Object.freeze({ w: 1.44, h: 2.32 }) });
function herbs(f, x, y, z, c, r) { board(f, x, y + .02, z, .05, .07, .05, 0x8a5a3a); for (let i = 0; i < 6; i++) board(f, x + (r() - .5) * .1, y - .16, z + (r() - .5) * .1, .06, .26 + r() * .1, .05, vary(c, .14, r), { roll: (r() - .5) * .5, pitch: (r() - .5) * .5 }); }
function besom(f, x, z, r) { strut(f, [x, .3, z], [x + .16, 1.75, z - .34], .05, 0x7a5a3c); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; strut(f, [x + .02, .52, z - .03], [x + Math.cos(a) * .14, .02, z + Math.sin(a) * .12 + .02], .045, vary(pick(STRAW, r), .1, r)); } board(f, x + .02, .5, z - .03, .13, .06, .13, 0x7a2f3a); }
function skep(f, x, y, z, r) { for (const [w, h] of [[.52, 0], [.54, .1], [.5, .2], [.42, .3], [.3, .4], [.14, .49]]) for (const yaw of [0, Math.PI / 4]) board(f, x, y + h + .05, z, w, .105, w, vary(pick(STRAW, r), .06, r), { yaw }); board(f, x, y + .08, z + .28, .12, .1, .04, 0x241a1c); }

export function grannysCottage(f0, r) {
  const f = bent(f0, (y) => .03 * y + .13 * Math.max(0, y - 3.4)), W = COTTAGE.w / 2, D = COTTAGE.d, H = 3.35, wood = () => vary(pick(OAK, r), .08, r);
  // Footing of field stones, and limewash laid on by hand over the walls.
  f.block(0, 0, -D / 2, W * 2, .5, D, 0x4f4650); f.block(0, .5, -D / 2, W * 2 - .06, H - .5, D - .06, LIME[2]);
  for (const [ax, az, bx, bz] of [[-W, 0, W, 0], [W, 0, W, -D], [W, -D, -W, -D], [-W, -D, -W, 0]]) {
    const long = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / long, uz = (bz - az) / long, nx = -uz, nz = ux, yaw = Math.atan2(nx, nz) + (nx || nz < 0 ? Math.PI : 0), at = (s, o) => [ax + ux * s + (nx ? Math.sign(ax) * o : 0), az + uz * s + (nx ? 0 : (az === 0 ? 1 : -1) * o)];
    for (const [y, h] of [[.15, .34], [.42, .26]]) for (let s = 0; s < long; ) { const w = Math.min(long - s, .42 + r() * .5), [x, z] = at(s + w / 2, .06 + r() * .07); board(f, x, y, z, w * 1.04, h, .36, vary(pick(FIELD, r), .1, r), { yaw: yaw + (r() - .5) * .16, roll: (r() - .5) * .07 }); s += w; }
    for (let y = .82; y < H - .1; y += .62) for (let s = .1; s < long - .1; ) { const w = Math.min(long - .1 - s, .7 + r() * .6), [x, z] = at(s + w / 2, .0); board(f, x, y, z, w * 1.03, .66, .05 + r() * .03, vary(pick(LIME, r), .05, r), { yaw: yaw + (r() - .5) * .035, roll: (r() - .5) * .03 }); s += w; }
    // Where the wash has come away, the stones beneath.
    for (let q = 0; q < 2; q++) { const s0 = .8 + r() * (long - 1.6), y0 = .8 + r() * .5; for (let i = 0; i < 6; i++) { const [x, z] = at(s0 + (r() - .5) * .8, .045); board(f, x, y0 + (r() - .5) * .5, z, .24 + r() * .16, .13 + r() * .07, .06, vary(pick(FIELD, r), .1, r), { yaw, roll: (r() - .5) * .3 }); } }
  }
  // Oak: posts that were never quite straight, rails, and braces between them.
  const beam = (a, b, w = .22, deep = .14) => strut(f, a, b, w, wood(), deep);
  for (const z of [.05, -D - .05]) {
    for (const s of [-1, 1]) { beam([s * (W - .06), .42, z], [s * (W - .02), H, z], .28); beam([s * (W - .16), 2.0, z], [s * (W - 1.0), H - .1, z], .17); }
    beam([-W, H - .08, z], [W, H - .02, z], .24); beam([-W, .62, z], [W, .58, z], .18);
    if (z > 0) for (const s of [-1, 1]) beam([s * 1.16, .42, z], [s * 1.2, H, z], .24); else for (const x of [-1.4, 1.4]) beam([x, .5, z], [x + .08, H, z], .2);
  }
  for (const s of [-1, 1]) { for (const z of [-D * .34, -D * .67]) beam([s * (W + .03), .5, z], [s * (W + .03), H, z - .06], .14, .2); beam([s * (W + .03), H - .06, .1], [s * (W + .03), H - .06, -D - .1], .16, .22); beam([s * (W + .03), 1.9, -.2], [s * (W + .03), H - .15, -1.35], .12, .16); }
  for (const s of [-1, 1]) cottageWindow(f, s * 2.72, 1.18, .02, { wide: 1.28, tall: 1.38, shutter: 0x5a3152, flowers: true, r });
  for (const s of [-1, 1]) for (const z of [-D * .17, -D * .84]) cottageWindow(f, s * W, 1.22, z, { side: s, wide: .96, tall: 1.16, shutter: 0x5a3152, flowers: z > -D * .5, r }); for (const x of [-2.9, 2.9]) cottageWindow(f, x, 1.22, -D, { face: -1, wide: 1, tall: 1.16, shutter: 0x5a3152, r });

  // ---- The door: planks under a round head, in a surround of worn stones.
  const dw = COTTAGE.door.w / 2, rise = .52, spring = COTTAGE.door.h - rise + .3; f.block(0, .3, .04, dw * 2 + .1, spring - .3, .12, 0x1f1620);
  for (let i = 0; i < 6; i++) { const x = -dw + (i + .5) * dw / 3, h = spring - .34 + rise * Math.sqrt(Math.max(0, 1 - (x / dw) ** 2)); board(f, x, .34 + h / 2, .12, dw / 3 - .012, h, .08, vary(i % 2 ? 0x6e2b3f : 0x612538, .08, r)); }
  for (const y of [.82, 1.72]) { strut(f, [-dw + .04, y, .18], [dw * .55, y + .02, .18], .07, IRON, .03); board(f, dw * .6, y + .02, .18, .1, .1, .03, IRON, { roll: Math.PI / 4 }); } board(f, dw - .2, 1.3, .2, .13, .13, .04, GILT, { roll: Math.PI / 4 }); board(f, dw - .2, 1.24, .22, .05, .1, .04, GILT);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) board(f, s * (dw + .15 + (k % 2) * .04), .5 + k * .29, .13, .3 + (k % 2) * .1, .28, .2, vary(pick(FIELD, r), .1, r), { yaw: (r() - .5) * .08 });
  for (let k = 0; k < 11; k++) { const a = Math.PI * (k + .5) / 11, R = dw + .16; board(f, Math.cos(a) * R, spring + Math.sin(a) * (rise + .16), .13, .26, .32, .22, vary(k === 5 ? 0x9c9093 : pick(FIELD, r), .08, r), { roll: a - Math.PI / 2 }); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, R = .25 + (i % 2) * .035; board(f, Math.cos(a) * R, 1.98 + Math.sin(a) * R, .21 + (i % 3) * .012, .15, .06, .05, vary(i % 5 ? pick(C.hedge, r) : 0xb8452f, .12, r), { roll: a + 1.1 }); } board(f, 0, 1.7, .25, .16, .09, .05, 0xb5333f, { roll: .3 }); board(f, 0, 1.7, .26, .16, .09, .05, 0xb5333f, { roll: -.3 });
  for (const [z, w, y] of [[.62, 2.5, .1], [1.0, 2.9, .0]]) for (let i = 0; i < 3; i++) board(f, (i - 1) * w / 3 + (r() - .5) * .05, y + .07, z, w / 3 - .03, .16, .62, vary(pick(FIELD, r), .08, r), { yaw: (r() - .5) * .06 });

  // ---- The porch: two gnarled posts, a mossy little roof, herbs drying along the beam.
  for (const s of [-1, 1]) { let last = [s * 1.5, .1, 1.42]; for (let k = 1; k <= 5; k++) { const next = [s * (1.5 + Math.sin(k * 1.9 + s) * .07), .1 + k * .57, 1.42 + Math.cos(k * 2.3) * .04]; strut(f, last, next, .21 - k * .012, wood()); last = next; } strut(f, [s * 1.48, 2.2, 1.42], [s * .92, 2.86, 1.42], .12, wood()); strut(f, [s * 1.5, 2.9, 1.5], [s * 1.5, 2.96, .05], .16, wood()); }
  strut(f, [-1.72, 2.9, 1.42], [1.72, 2.95, 1.42], .2, wood()); [[-.95, 0x8a9a6a], [-.62, 0x8f7ab0], [-.28, 0xb9773a], [.34, 0x7f9a72], [.68, 0xa85a4a], [1.0, 0x8f7ab0]].forEach(([x, c]) => herbs(f, x, 2.76, 1.42, c, r));
  gableRoof(f, r, { along: "z", z: .82, y: 2.98, run: 1.98, rise: 1.5, long: 1.94, wall: .72, deep: 1.4, far: .3, course: .27, lift: .14, kick: .62, slates: SLATES, trim: 0x6d5143, ridge: shade(SLATES[0], .72), gable: 0x6a4c40, tails: false, finials: null, moss: .22 }); mothRelief(f, 0, 3.32, 1.62, .44);
  lantern(f, -.02, 2.2, 1.0, 1.05); strut(f, [-.02, 2.78, 1.0], [-.02, 3.3, 1.0], .035, IRON);

  // ---- The great crooked roof, a round window in its gable, and a chimney leaning the other way.
  const top = gableRoof(f, r, { along: "z", y: H - .04, z: -D / 2, run: W + 1.02, rise: 5.5, long: D + 1.5, wall: D / 2, deep: W, kick: .68, lift: .5, far: .44, course: .4, slates: SLATES, trim: 0x6d5143, ridge: shade(SLATES[0], .72), gable: LIME[1], moss: .15, worn: .5, finials: GILT });
  for (const [z, s] of [[.09, 1], [-D - .09, -1]]) {
    const y = H + 1.42, R = .56; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; board(f, Math.cos(a) * (R + .08), y + Math.sin(a) * (R + .08), z + s * .03, .27, .2, .16, vary(pick(FIELD, r), .08, r), { roll: a + Math.PI / 2 }); }
    for (const [x, q] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) f.block(x, y + q - .23, z + s * .02, .46, .46, .05, C.window, true); f.block(0, y - R, z + s * .07, .07, R * 2, .05, OAK[0]); f.block(0, y - .035, z + s * .07, R * 2, .07, .05, OAK[0]);
    beam([-2.5, H + .1, z], [-.72, H + 2.3, z], .16, .1); beam([2.5, H + .1, z], [.72, H + 2.3, z], .16, .1); beam([-1.1, H + 2.25, z], [1.1, H + 2.25, z], .16, .1); beam([0, H + 2.3, z], [0, H + 4.1, z], .15, .1);
  }
  for (let k = 0, x = 2.35; k < 19; k++) { const y = H + 1.3 + k * .3, out = k > 16 ? .12 : 0, w = .94 - k * .012 + out; x -= .012 * k * .5; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) board(f0, x + a * w * .25 + (r() - .5) * .05, y, -D * .66 + b * w * .25 + (r() - .5) * .05, w * .54, .31, w * .54, vary(pick(FIELD, r), .13, r), { yaw: (r() - .5) * .3, roll: (r() - .5) * .08 }); if (k === 18) { for (const s of [-1, 1]) { board(f0, x + s * .2, y + .34, -D * .66, .26, .4, .26, 0x8a4c38, { roll: s * -.08 }); board(f0, x + s * .2, y + .55, -D * .66, .32, .07, .32, 0x9c5a42); } f0.mark?.("smoke", x, y + .66, -D * .66); } }
  crow(f, .3, -1.2, top.top + .62, r); crow(f, -.1, -2.0, top.top + .5, r);

  // ---- What lives round it: logs under the eaves, a water butt, a besom, a rocking chair, hives and pots.
  logs(f0, -W - .44, 0, -3.4, r, { long: 1.1, wide: 2.6, rows: 4, R: .15 });
  for (let k = 0; k < 5; k++) for (const yaw of [0, Math.PI / 4]) board(f0, W - .45, .14 + k * .24, .62, .6 + Math.sin(k / 4 * Math.PI) * .1, .23, .6 + Math.sin(k / 4 * Math.PI) * .1, k === 1 || k === 3 ? IRON : vary(0x6a4a38, .06, r), { yaw }); f0.block(W - .45, 1.22, .62, .5, .03, .5, 0x23303c);
  besom(f0, -1.02, .62, r); chair(f0, 2.4, 1.15, { yaw: -.35, wood: 0x5a3a30, cushion: 0x8a3f5e }); strut(f0, [2.02, .06, .82], [2.2, .06, 1.62], .07, 0x5a3a30); strut(f0, [2.58, .06, .7], [2.76, .06, 1.5], .07, 0x5a3a30);
  f0.block(-3.35, .42, .74, 1.9, .08, .52, 0x6a4c3a); for (const s of [-1, 1]) f0.block(-3.35 + s * .75, 0, .74, .14, .42, .42, 0x54392f); for (const [x, k] of [[-3.95, 1], [-3.3, 1.06], [-2.68, .92]]) skep(f0, x, .5, .74, r);
  for (const [x, z, k] of [[-1.9, 1.5, .56], [1.86, 1.72, .5], [3.05, .7, .42]]) jackOLantern(f0, x, z, k, r, (x * 7 | 0) & 3); herbPot(f0, -1.62, 0, .72, r); herbPot(f0, 1.62, 0, .74, r); pumpkin(f0, -2.35, 1.24, .4, r, "white"); pumpkin(f0, 2.4, 2.0, .34, r);
  if (f.grow) { onWall(f, "climber", -W + .5, .12, r, { y: .1, size: 1.15, ramp: "green" }); onWall(f, "creeper", W - .5, .12, r, { y: .1, size: 1.2, ramp: "crimson" }); onWall(f, "creeper", W + .08, -D * .5, r, { y: .1, size: 1.35, ramp: "crimson", turn: Math.PI / 2 }); onWall(f, "creeper", -W - .08, -D * .72, r, { y: .1, size: 1.25, ramp: "hedge", turn: -Math.PI / 2 }); onWall(f, "creeper", 1.2, -D - .1, r, { y: .1, size: 1.4, ramp: "crimson", turn: Math.PI }); }
}

// ---- The watchers ------------------------------------------------------------------------------------------------------
// A scarecrow taller than the corn, its coat stirring, a lit pumpkin for a head and a crow or two that do not mind it.
export function watcher(f, r, { coat, lining, hat = 0x38293b, face = 0, lamp = true }) {
  strut(f, [0, 0, -.06], [.05, 3.0, -.04], .16, 0x54402f); strut(f, [-1.4, 2.3, -.02], [1.4, 2.5, -.02], .11, 0x5f4936); for (const s of [-1, 1]) board(f, s * .12, .16, -.04, .34, .3, .3, vary(FIELD[1], .1, r), { yaw: s * .4 });
  // Stuffed breeches, tied at the knee, straw showing.
  for (const s of [-1, 1]) { strut(f, [s * .17, 1.5, .0], [s * .25, .74, .07], .29, 0x4a4454, .27); board(f, s * .25, .74, .07, .31, .06, .29, 0x8a6a3a); for (let i = 0; i < 6; i++) strut(f, [s * .25, .74, .07], [s * (.25 + (r() - .5) * .24), .42 + r() * .1, .07 + (r() - .5) * .24], .045, vary(pick(STRAW, r), .1, r)); }
  board(f, 0, 1.92, -.01, .76, .92, .42, shade(lining, .82)); for (let i = 0; i < 3; i++) board(f, 0, 1.66 + i * .27, .22, .07, .07, .03, GILT); board(f, 0, 1.47, 0, .8, .1, .46, 0x5a3a2a); board(f, 0, 1.47, .24, .15, .13, .04, GILT);
  // The coat: shoulders, lapels and long tails in cloth, patched.
  for (const s of [-1, 1]) {
    board(f, s * .3, 2.34, -.01, .5, .14, .5, coat, { roll: s * -.22 }); const X = (a) => s * a;
    for (const z of [.25, -.25]) { const o = Math.sign(z); hang(f, [[X(.52), 1.4, z + o * .04], [X(z > 0 ? .16 : .02), 1.44, z + o * .05], [X(z > 0 ? .14 : .02), 2.3, z], [X(.5), 2.32, z]], coat, { thin: 0 }); hang(f, [[X(.72), .72, z + o * .16, 1], [X(z > 0 ? .3 : .02), .64, z + o * .2, 1], [X(z > 0 ? .16 : .02), 1.45, z + o * .05], [X(.53), 1.41, z + o * .04]], shade(coat, .9), { thin: 0 }); }
    hang(f, [[X(.72), .72, .41, 1], [X(.72), .72, -.41, 1], [X(.53), 1.41, -.29], [X(.53), 1.41, .29]], shade(coat, .82), { thin: 0 }); hang(f, [[X(.53), 1.41, .29], [X(.53), 1.41, -.29], [X(.51), 2.32, -.25], [X(.51), 2.32, .25]], shade(coat, .86), { thin: 0 });
    // Sleeves along the arm, wide at the cuff, and hands of straw.
    const y = (a) => 2.4 + X(a) * .07; for (const [a, b, w] of [[.42, .8, .3], [.76, 1.12, .34]]) strut(f, [X(a), y(a), 0], [X(b), y(b) - .02, 0], w, vary(coat, .04, r), w); board(f, X(1.13), y(1.13) - .02, 0, .1, .4, .4, lining, { roll: .07 });
    hang(f, [[X(1.1), y(1.1) - .72, 0, .8], [X(.62), y(.62) - .3, 0, .3], [X(.56), y(.56) - .1, 0], [X(1.16), y(1.16) - .1, 0]], shade(coat, .84), { thin: 0 });
    for (let i = 0; i < 7; i++) strut(f, [X(1.18), y(1.18), 0], [X(1.42 + r() * .14), y(1.3) + (r() - .5) * .34, (r() - .5) * .3], .042, vary(pick(STRAW, r), .1, r));
  }
  board(f, .24, 1.75, .29, .22, .24, .03, shade(lining, 1.2), { roll: .2 }); board(f, -.3, 1.0, .37, .2, .18, .03, shade(lining, 1.1), { roll: -.3, pitch: -.1 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; strut(f, [Math.sin(a) * .16, 2.46, Math.cos(a) * .16], [Math.sin(a) * .36, 2.32, Math.cos(a) * .36], .05, vary(pick(STRAW, r), .1, r)); } for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; board(f, Math.sin(a) * .25, 2.5, Math.cos(a) * .25, .19, .15, .1, vary(lining, .06, r), { yaw: a }); }
  jackOLantern(f, .04, .02, .98, r, face, 2.52);
  // A hat with a drooping brim and a point that has given up.
  const brim = 3.26; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; board(f, .04 + Math.sin(a) * .46, brim - .03 - Math.sin(a * 2 + 1) * .03, .02 + Math.cos(a) * .46, .27, .05, .5, vary(hat, .06, r), { yaw: a, pitch: .2 }); }
  let px = .04, pz = .02; for (let k = 0; k < 6; k++) { const w = .62 - k * .1, y = brim + .02 + k * .2; for (const yaw of [0, Math.PI / 4]) board(f, px, y + .1, pz, w * .84, .22, w * .84, vary(hat, .07, r), { yaw, roll: -k * .05 }); if (k === 0) for (const yaw of [0, Math.PI / 4]) board(f, px, y + .06, pz, w * .87, .09, w * .87, lining, { yaw }); px += .018 * k * k * .5; pz -= .02 * k; }
  crow(f, 1.0, -.02, 2.62, r); if (r() < .6) crow(f, -.86, -.02, 2.5, r);
  if (lamp) { f.block(-1.34, 1.94, -.02, .03, .36, .03, IRON); lantern(f, -1.34, 1.4, -.02, .95); }
}
// A lamp on a post that has settled to one side.
function crookedLamp(f, r) { let last = [0, 0, 0]; for (const p of [[.05, .9, .02], [.0, 1.8, -.02], [.14, 2.6, .0]]) { strut(f, last, p, .16, vary(pick(OAK, r), .08, r)); last = p; } strut(f, last, [.66, 2.76, 0], .09, OAK[1]); strut(f, [.06, 2.1, 0], [.46, 2.7, 0], .07, OAK[1]); f.block(.6, 2.5, 0, .03, .22, .03, IRON); lantern(f, .6, 1.94, 0, 1.1); for (let i = 0; i < 4; i++) { const a = i * 1.7; board(f, Math.sin(a) * .22, .1, Math.cos(a) * .22, .3, .22, .24, vary(pick(FIELD, r), .1, r), { yaw: a }); } }

// ---- All of it ---------------------------------------------------------------------------------------------------------
export const ACRE_LAMPS = Object.freeze([[-44, 83.7], [-61.7, 75.2], [-77.8, 84], [-69.8, 96]].map(Object.freeze));
export const ACRE_WATCHERS = Object.freeze([
  { x: -86, z: 64, facing: 135, coat: 0x8a4a2e, lining: 0xb9893c, face: 0 }, { x: -50, z: 100, facing: 315, coat: 0x4f3a72, lining: 0x9c5a86, face: 1 }, { x: -82, z: 100, facing: 45, coat: 0x2f5a52, lining: 0xb06a3a, face: 2 },
].map(Object.freeze));
const YARD = { x0: -75, x1: -61, z0: 75, z1: 91 };

// shift: how far the Acre has moved from where it was drawn (design units). Returns its groups, the lanes' lamps in world
// units, and the corn over Granny's short way in, which goes once it is opened.
export function buildAcre([dx, dz]) {
  const v = new ChunkedVoxels(16), near = new GardenVoxels(), r = seeded(671229), at = (x, z, facing, y = GROUND) => frame(v, x + dx, z + dz, facing, y);
  const paths = ACRE_PATHS.map(([a, b]) => [a.x / K, a.z / K, b.x / K, b.z / K]), standing = [...ACRE_LAMPS, ...ACRE_WATCHERS.map((w) => [w.x, w.z])];
  const inYard = (x, z, pad = 0) => x > YARD.x0 - pad && x < YARD.x1 + pad && z > YARD.z0 - pad && z < YARD.z1 + pad;
  // The corn: rows that have wandered, thickest along the lanes. Nothing grows where people walk.
  const corn = (w, x, z) => { const k = r(); w.grow("corn", x + dx, -(z + dz), { y: GROUND, ramp: k < .5 ? "gold" : k < .82 ? "straw" : "green", size: 1.0 + r() * .32, shape: (r() * 4) | 0, turn: r() * TAU, light: .3 + r() * .5, warm: r() }); };
  let n = 0; for (let x = -94.4; x < -39.4; x += .92, n++) for (let z = 51.4 + (n % 2) * .46; z < 112.4; z += .92) {
    const px = x + (r() - .5) * .34, pz = z + (r() - .5) * .34; if (acreTrodden(px, pz, 1.5) || inYard(px, pz, .3) || standing.some(([a, b]) => Math.hypot(a - px, b - pz) < 1.15) || r() < .06) continue; corn(onAcreShortcut(px * K, pz * K) ? near : v, px, pz);
  }
  for (const l of ACRE_LAMPS) crookedLamp(at(l[0], l[1], l[0] > -65 ? "east" : "south"), seeded(31 + Math.round(-l[0])));
  ACRE_WATCHERS.forEach((w, i) => watcher(at(w.x, w.z, w.facing), seeded(811 + i * 17), w));

  // Something at the end of every lane that goes nowhere.
  const ends = new Map(), key = (x, z) => x + "," + z; for (const [ax, az, bx, bz] of paths) for (const [x, z, ox, oz] of [[ax, az, bx, bz], [bx, bz, ax, az]]) { const e = ends.get(key(x, z)) ?? ends.set(key(x, z), { x, z, n: 0 }).get(key(x, z)); e.n++; e.ux = Math.sign(x - ox); e.uz = Math.sign(z - oz); }
  const re = seeded(4207); for (const e of ends.values()) {
    if (e.n !== 1 || inYard(e.x, e.z, 1)) continue; const f = at(e.x + e.ux * 1.05, e.z + e.uz * 1.05, Math.atan2(-e.ux, e.uz) * 180 / Math.PI), k = re();
    if (k < .3) { cornSheaf(f, 0, 0, 1.7, re); pumpkin(f, .62, .3, .56, re); pumpkin(f, -.5, .42, .42, re, "white"); } else if (k < .55) { hayBale(f, 0, 0, re); jackOLantern(f, .1, 0, .5, re, (re() * 3) | 0, .55); pumpkin(f, -.75, .35, .46, re); } else if (k < .78) { for (const [x, z, s] of [[0, 0, .82], [.68, .22, .5], [-.62, .26, .56], [.1, .62, .36]]) pumpkin(f, x, z, s, re, re() < .2 ? "white" : "orange"); } else { hayBale(f, -.3, 0, re); hayBale(f, .3, -.3, re, true, .55); crow(f, -.3, 0, .6, re); cornSheaf(f, .85, .1, 1.6, re); }
  }

  // Granny's yard: her cottage, two beds of pumpkins on their vines, a cauldron and what she grows for it.
  const cottage = at(COTTAGE.x, COTTAGE.z, "south"); grannysCottage(cottage, seeded(1741));
  const rp = seeded(9187), w = at(0, 0, "south"); for (const [x0, x1] of [[-74.4, -70.6], [-65.4, -61.8]]) {
    const cx = (x0 + x1) / 2; for (let i = 0; i < 34; i++) { const s = i / 34 * TAU, x = cx + Math.sin(s) * (x1 - x0) / 2, z = 78.3 + Math.cos(s) * 2.35; board(w, x, .07, -z, .44, .16, .26, vary(pick(FIELD, rp), .1, rp), { yaw: s, roll: (rp() - .5) * .2 }); }
    for (let i = 0; i < 26; i++) { const a = rp() * TAU, d = Math.sqrt(rp()) * .88; w.block(cx + Math.sin(a) * d * (x1 - x0) / 2, 0, -78.3 + Math.cos(a) * d * 2.2, .5 + rp() * .4, .06 + rp() * .05, .5 + rp() * .4, vary(0x4a372c, .12, rp)); }
    const placed = []; for (let i = 0; i < 90 && placed.length < 11; i++) { const a = rp() * TAU, d = Math.sqrt(rp()) * .8, x = cx + Math.sin(a) * d * (x1 - x0) / 2, z = 78.3 + Math.cos(a) * d * 2.2, s = placed.length < 2 ? 1.0 : .46 + rp() * .36; if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < (q.s + s) * .56)) continue; placed.push({ x, z, s }); pumpkin(w, x, -z, s, rp, rp() < .18 ? "white" : "orange", .06); }
    if (w.grow) for (let i = 0; i < 20; i++) { const a = rp() * TAU, d = Math.sqrt(rp()) * .95; w.grow("vine", cx + Math.sin(a) * d * (x1 - x0) / 2, -78.3 + Math.cos(a) * d * 2.3, { y: .04, ramp: rp() < .7 ? "green" : "hedge", size: .5 + rp() * .3, shape: (rp() * 8) | 0, turn: rp() * TAU, light: .4 + rp() * .4, warm: rp() }); }
  }
  cauldron(w, -62.6, -82.6, rp); for (const [x, z] of [[-74.2, 83], [-74.4, 85.4], [-62, 86], [-61.9, 88.6]]) { fern(w, x, -z, rp); flower(w, x + .5, -z - .4, pick([0x9a6ae0, 0xf08a3a, 0xf6f0f5], rp), rp, 1.1); }
  for (const [x, z] of [[-75.2, 75.4], [-60.9, 90.6]]) cornSheaf(w, x, -z, 1.8, rp);
  const main = v.build({ glow: 1.25 }), shortcut = near.build(); for (const g of [main, shortcut]) g.scale.setScalar(K); main.name = "The Crooked Acre"; shortcut.name = "Acre shortcut corn";
  // The lanterns' own places, in the world.
  const lamps = ACRE_LAMPS.map(([x, z]) => { const a = (x > -65 ? 90 : 0) * Math.PI / 180, ox = .6 * Math.cos(a), oz = .6 * Math.sin(a); return { x: (x + dx + ox) * K, y: (GROUND + 2.2) * K, z: -(z + dz + oz) * K }; });
  return { main, shortcut, lamps };
}
