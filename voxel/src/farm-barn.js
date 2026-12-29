// The farm's landmark: the pumpkin barn and the windmill beside it, at the head of Market Row. The barn grows with
// every storage upgrade (rules/farm.js `storage`): crates at its door, a hoist, a lean-to, a cupola, a golden vane.
// The mill's sails turn, faster while the patch is boosted, and two ducks keep the pond.
import * as THREE from "three";
import { Voxels, seeded, vary } from "./voxels.js";
import { COL, gourd, lantern, wallLantern } from "./world.js";
import { slope, cap, spireRoof, strut } from "./village-roofs.js";
import { BARN, MILL, POND } from "./content/farm-plan.js";
import { createPondWater } from "./farm-pond.js";
import { clearShared } from "./farm-foliage.js";

const RED = [0x9c4a42, 0xa8544a, 0x904039], GABLE = [0xf0a486, 0xe89a7c, 0xf6ae90], STONE = [0x8b8095, 0x7d7388, 0x9a8ea2, 0x6d6478], PLASTER = [0xeadcbc, 0xe2d2b0, 0xf0e4c8], GOLD = 0xe0aa48, { cream: CREAM, slates: TEAL } = COL;
const pick = (list, r) => list[(r() * list.length) | 0];

// The barn's roof breaks twice, as such roofs do: steep from the eaves, then easy to the ridge.
const WALL = 2.4, OVER = .38, STEEP = { run: .95, rise: 1.55 }, EASY = { rise: 1.02 };
const roofAt = (q) => WALL - .3 + (q < STEEP.run ? q * STEEP.rise / STEEP.run : STEEP.rise + (q - STEEP.run) * EASY.rise / (BARN.w / 2 + OVER - STEEP.run));

function crate(v, r, x, z, y = 0, w = .8) {
  v.block(x, y + .03, z, w - .08, .36, .52, COL.hay); for (let k = 0; k < 3; k++) { for (const s of [-1, 1]) { v.block(x, y + k * .15, z + s * .28, w, .125, .045, vary(COL.woodLight, .08, r)); v.block(x + s * w / 2, y + k * .15, z, .045, .125, .56, vary(COL.woodLight, .08, r)); } }
  for (let i = 0, n = Math.round(w / .27); i < n; i++) for (const s of [-1, 1]) gourd(v, x - w / 2 + (i + .5) * w / n, y + .36, z + s * .13, .22, vary(pick(COL.produce, r), .06, r));
}
export function buildBarn(level = 0) {
  const v = new Voxels(), r = seeded(6100), { x, z, w, d } = BARN, hw = w / 2, hd = d / 2, front = z + hd, half = hw + OVER;
  // A plinth of fieldstone, then boards to the roof's line, a cream post at every corner.
  for (const s of [-1, 1]) { for (let a = -hw; a < hw - .1;) { const l = .4 + r() * .3; v.block(x + Math.min(hw, a + l / 2), 0, z + s * hd, l - .02, .24 + r() * .05, .22, vary(pick(STONE, r), .07, r)); a += l; } for (let a = -hd; a < hd - .1;) { const l = .4 + r() * .3; v.block(x + s * hw, 0, z + Math.min(hd, a + l / 2), .22, .24 + r() * .05, l - .02, vary(pick(STONE, r), .07, r)); a += l; } }
  const n = 17, pw = w / n; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = -hw + (i + .5) * pw, top = roofAt(half - Math.abs(u) - pw * .4) - .1; const at = z + s * (hd - .04 - (i % 2) * .018), low = Math.min(top, WALL + .1); v.block(x + u, .2, at, pw - .012, low - .2, .1, vary(pick(RED, r), .05, r)); if (top > low) v.block(x + u, low, at, pw - .012, top - low, .1, vary(pick(GABLE, r), .04, r)); }
  const m = 14, dw = d / m; for (const s of [-1, 1]) for (let i = 0; i < m; i++) v.block(x + s * (hw - .04 - (i % 2) * .018), .2, z - hd + (i + .5) * dw, .1, WALL - .05, dw - .012, vary(pick(RED, r), .05, r));
  v.block(x, .3, z, w - .3, WALL - .3, d - .3, 0x2a1a20);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.block(x + sx * (hw + .01), .2, z + sz * (hd + .01), .2, WALL, .2, CREAM);
  for (const s of [-1, 1]) v.block(x, WALL + .02, z + s * (hd + .03), w + .1, .16, .1, CREAM);
  // The roof: slates on four slopes over a dark core, a cream verge that breaks where they do, caps along the ridge.
  const long = hd + .42, common = { x, z, half: long, far: .44, course: .38, slates: TEAL, moss: .05, lift: .04, kick: 1 };
  for (const s of [-1, 1]) { slope(v, r, { ...common, y: roofAt(0), yaw: s * Math.PI / 2, out: half, ...STEEP }); slope(v, r, { ...common, y: roofAt(STEEP.run), yaw: s * Math.PI / 2, out: half - STEEP.run, run: half - STEEP.run, ...EASY }); }
  for (let k = 0; k < 12; k++) { const a = half * k / 12, b = half * (k + 1) / 12, q = half - b; if (q > .04) v.block(x, roofAt(a) - .12, z, q * 2, roofAt(b) - roofAt(a) + .01, d - .3, 0x241722); }
  const ridge = roofAt(half); for (let i = 0; i < 14; i++) cap(v, r, x, ridge, z - long + (i + .5) * long / 7, { yaw: Math.PI / 2, long: long / 7 - .012, colour: COL.ridge, size: 1.05 });
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    const at = z + e * (long + .03), verge = (q0, q1) => { const x0 = x + s * (half - q0), x1 = x + s * (half - q1), y0 = roofAt(q0), y1 = roofAt(q1), l = Math.hypot(x1 - x0, y1 - y0); v.slab((x0 + x1) / 2, (y0 + y1) / 2 + .02, at, l + .06, .22, .1, CREAM, { roll: Math.atan2(y1 - y0, x1 - x0), whole: true }); v.slab((x0 + x1) / 2, (y0 + y1) / 2 - .13, at - e * .02, l, .06, .08, 0xc9ab7c, { roll: Math.atan2(y1 - y0, x1 - x0), whole: true }); };
    verge(-.04, STEEP.run + .02); verge(STEEP.run - .02, half);
    // Boards under the overhang, so the light does not fall between the wall and the verge.
    for (const [q0, q1] of [[0, STEEP.run], [STEEP.run, half]]) { const x0 = x + s * (half - q0), x1 = x + s * (half - q1), y0 = roofAt(q0), y1 = roofAt(q1); v.slab((x0 + x1) / 2, (y0 + y1) / 2 - .03, z + e * (hd + .19), Math.hypot(x1 - x0, y1 - y0) + .06, .05, .5, 0x9a6a54, { roll: Math.atan2(y1 - y0, x1 - x0), whole: true }); }
  }
  for (const s of [-1, 1]) v.block(x + s * (half + .02), roofAt(0) - .14, z, .1, .13, long * 2, CREAM);
  // Its doors stand ajar on a lit floor; a loft door above, under the hoist's beam.
  const door = (cx, y0, dw2, h, zf, brace = 1) => { v.block(cx, y0, zf, dw2, h, .07, 0x7c352f); for (const s of [-1, 1]) v.block(cx + s * (dw2 / 2 - .05), y0, zf + .03, .1, h, .06, CREAM); for (const y of [y0, y0 + h - .1]) v.block(cx, y, zf + .03, dw2, .1, .06, CREAM); strut(v, [cx - brace * (dw2 / 2 - .1), y0 + .1, zf + .04], [cx + brace * (dw2 / 2 - .1), y0 + h - .1, zf + .04], .08, CREAM, .05); };
  v.block(x, .24, front + .02, 2.24, 2.1, .06, 0x3a1c1c); v.block(x, .26, front + .05, .3, 1.98, .02, 0xffb95a, true); door(x - .66, .24, .98, 2.04, front + .1, 1); door(x + .66, .24, .98, 2.04, front + .1, -1);
  v.block(x, 2.28, front + .08, 2.5, .16, .16, CREAM); for (const s of [-1, 1]) v.block(x + s * 1.2, .2, front + .08, .14, 2.1, .14, CREAM);
  door(x, 2.86, .92, .98, front + .06, 1); v.block(x, 4.18, front + .34, .15, .15, .86, COL.woodDark); v.block(x, 4.06, front + .66, .1, .14, .1, COL.iron);
  for (const s of [-1, 1]) { v.block(x + s * .92, 3.02, front + .16, .05, .05, .3, COL.iron); v.block(x + s * .92, 2.72, front + .28, .17, .26, .17, COL.lantern, true); v.block(x + s * .92, 2.98, front + .28, .23, .05, .23, COL.iron); v.block(x + s * .92, 2.68, front + .28, .21, .04, .21, COL.iron); }
  v.mark("glow", x, 3, front + .55);
  for (const s of [-1, 1]) { wallLantern(v, x + s * 1.56, 1.46, front + .08); v.mark("glow", x + s * 1.56, 1.7, front + .3); }
  v.mark("glow", x, 1.1, front + .5);
  // A window in each side, for whoever walks round.
  for (const s of [-1, 1]) for (const dz of [-1.05, .75]) { const sx = x + s * (hw + .03); v.block(sx, 1.05, z + dz, .08, .86, .78, CREAM); v.block(sx + s * .03, 1.13, z + dz, .05, .7, .62, 0xffb95a, true); v.block(sx + s * .05, 1.13, z + dz, .05, .7, .06, CREAM); v.block(sx + s * .05, 1.45, z + dz, .05, .06, .62, CREAM); }
  // A garland over the doors, straw blown out of them, and what each upgrade brings.
  for (let i = 0; i < 26; i++) v.block(x - 1.4 + r() * 2.8, .01, front + .2 + r() * 1.3, .1 + r() * .3, .02, .04 + r() * .05, vary(pick([0xd8b25c, 0xc49a44, 0xe6c878], r), .06, r));
  for (const s of [-1, 1]) v.plant("garland", x + s * .62, front + .2, { y: 2.42, size: .96, shape: s > 0 ? 1 : 2, light: .55 });
  crate(v, r, x + 1.75, front + .62); if (level >= 1) { crate(v, r, x + 1.75, front + .62, .5, .7); crate(v, r, x + 2.45, front + .3, 0, .6); }
  for (const [dx, dz, y] of level >= 1 ? [[-1.85, .55, 0], [-2.35, .5, 0], [-2.1, .52, .56]] : [[-1.95, .55, 0]]) { v.block(x + dx, y, front + dz, .5, .54, .74, vary(0xd9b45a, .05, r)); for (const s of [-1, 1]) v.block(x + dx + s * .13, y, front + dz, .035, .555, .755, 0x7a5430); }
  if (level >= 2) { v.block(x, 3.3, front + .66, .03, .8, .03, 0xd9c49a); gourd(v, x, 2.62, front + .66, .62, 0xf0821e); v.block(x, 3.18, front + .66, .3, .04, .3, 0xb59a68); }
  if (level >= 4) { const cz = z - .1; v.block(x, ridge - .25, cz, .96, .86, .96, CREAM); for (const [a, b] of [[0, 1], [1, 0], [-1, 0]]) for (let k = 0; k < 4; k++) v.block(x + a * .49, ridge + .02 + k * .13, cz + b * .49, a ? .03 : .66, .07, a ? .66 : .03, 0x8a5a4a); spireRoof(v, r, { x, y: ridge + .6, z: cz, R: .68, rise: .82, sides: 4, slates: TEAL, far: .3, course: .26, kick: .4 }); }
  const vane = level >= 4 ? ridge + 1.4 : ridge + .06, gold = level >= 6 ? 0xffce5c : GOLD; v.block(x, vane, z - .1, .06, .62, .06, COL.iron); v.block(x, vane + .34, z - .1, .7, .04, .04, COL.iron); gourd(v, x - .02, vane + .56, z - .1, level >= 6 ? .5 : .34, gold); v.block(x + .4, vane + .29, z - .1, .16, .14, .05, gold);
  if (level >= 6) for (let i = 0; i <= 8; i++) { const cz = z - long + .1 + i * (long * 2 - .2) / 8; if (Math.abs(cz - z + .1) < .7) continue; v.block(x, ridge + .06, cz, .07, i % 8 ? .2 : .34, .07, GOLD); v.block(x, ridge + (i % 8 ? .24 : .38), cz, .14, .14, .14, 0xffce5c); }   // the best barn for miles has a gilded ridge
  if (level >= 3) { // a lean-to on the side towards the Hollow House, for the casks
    const lx = x + hw + .46; for (const dz of [-1.3, 1.3]) { v.block(lx + .3, 0, z + dz, .13, 1.5, .13, COL.woodDark); } for (let i = 0; i < 7; i++) v.slab(lx - .02, 1.72, z - 1.44 + i * .48, 1.06, .06, .5, vary(pick(TEAL, r), .08, r), { roll: -.36, whole: true });
    for (const dz of [-.9, -.1, .7]) { for (const [q, yy] of [[.5, 0], [.6, .16], [.6, .34], [.5, .52]]) v.block(lx, yy, z + dz, q, .18, q, vary(0x7a4a2e, .05, r)); for (const yy of [.14, .52]) v.block(lx, yy, z + dz, .63, .04, .63, 0x2a2020); }
  }
  if (level >= 5) for (const s of [-1, 1]) { v.block(x + s * 2.1, 2.9, front + .02, .5, .5, .05, CREAM); v.block(x + s * 2.1, 2.97, front + .05, .36, .36, .03, 0xffc66a, true); v.block(x + s * 2.1, 2.97, front + .07, .05, .36, .03, CREAM); v.mark("glow", x + s * 2.1, 3.1, front + .3); }
  const group = v.build({ detailShadows: false }); group.name = "The pumpkin barn"; return group;
}

// Eight sides drawing in as they rise: fieldstone to the door's head, then pale plaster between timbers, a gallery to
// reach the sails from, and a slate cap.
export function buildMill() {
  const v = new Voxels(), r = seeded(6200), { x, z } = MILL, TOP = 6.35, R = (y) => MILL.r - .4 * (y / TOP), wide = (y) => 2 * R(y) * Math.tan(Math.PI / 8) + .02, lean = -Math.atan(.4 / TOP);
  const side = (i, y, h, deep, c, out = 0, w = wide(y)) => { const a = i * Math.PI / 4; v.slab(x + Math.sin(a) * (R(y) + out), y, z + Math.cos(a) * (R(y) + out), w, h, deep, c, { yaw: a, pitch: lean, whole: true }); };
  for (let k = 0; k < 5; k++) for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const y = .14 + k * .28, w = wide(y) / 2, a = i * Math.PI / 4, shift = k % 2 ? .06 : -.06; v.slab(x + Math.sin(a) * R(y) + Math.cos(a) * s * (w / 2 + shift * s), y, z + Math.cos(a) * R(y) - Math.sin(a) * s * (w / 2 + shift * s), w - .025, .265, .2, vary(pick(STONE, r), .08, r), { yaw: a, pitch: lean, whole: true }); }
  for (let k = 0; k < 6; k++) for (let i = 0; i < 8; i++) side(i, 1.42 + (k + .5) * .82, .825, .12, vary(PLASTER[(k + i) % 3], .035, r));
  v.block(x, .1, z, 1.7, TOP - .3, 1.7, 0x2a1f28);
  for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, k = 1 / Math.cos(Math.PI / 8), at = (y) => [x + Math.sin(a) * R(y) * k, y, z + Math.cos(a) * R(y) * k]; strut(v, at(1.4), at(TOP), .13, 0x6a4632); }
  for (const [y, h, out] of [[1.43, .15, .05], [TOP - .05, .16, .05]]) for (let i = 0; i < 8; i++) side(i, y, h, .16, 0x7a5238, out, wide(y) + .08);
  // The gallery on its brackets.
  const G = 3.02; for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, b = a + Math.PI / 8, k = 1 / Math.cos(Math.PI / 8), out = R(G) + .56; v.slab(x + Math.sin(a) * (R(G) + .26), G, z + Math.cos(a) * (R(G) + .26), 2 * (R(G) + .54) * Math.tan(Math.PI / 8), .09, .62, vary(0x8a5e3c, .05, r), { yaw: a, whole: true });
    v.block(x + Math.sin(b) * out * k, G, z + Math.cos(b) * out * k, .09, .62, .09, CREAM); for (const y of [G + .34, G + .6]) v.slab(x + Math.sin(a) * out, y, z + Math.cos(a) * out, 2 * out * Math.tan(Math.PI / 8), .055, .06, CREAM, { yaw: a, whole: true });
    strut(v, [x + Math.sin(b) * R(G - .6), G - .62, z + Math.cos(b) * R(G - .6)], [x + Math.sin(b) * (R(G) + .5), G - .04, z + Math.cos(b) * (R(G) + .5)], .09, 0x6a4632);
  }
  // A round-headed door with a lamp by it, and lit windows up the front.
  const f = (y) => z + R(y) + .08; v.block(x, .06, f(.6), .92, 1.5, .1, CREAM); v.block(x, 1.5, f(.6), .7, .14, .1, CREAM); v.block(x, .06, f(.6) + .05, .7, 1.4, .06, 0x3f6f78); v.block(x, 1.42, f(.6) + .05, .5, .12, .06, 0x3f6f78); for (const s of [-1, 0, 1]) v.block(x + s * .2, .1, f(.6) + .09, .025, 1.3, .02, 0x315862); v.block(x + .24, .74, f(.6) + .1, .07, .07, .05, GOLD); v.block(x, 0, f(.6) + .2, 1.1, .08, .5, 0x8b8095);
  wallLantern(v, x + .74, 1.12, z + .92); v.mark("glow", x + .74, 1.4, z + 1.3);
  for (const [i, y] of [[0, 2.24], [0, 4.4], [1, 3.86], [7, 4.9], [1, 5.3]]) { side(i, y, .74, .08, CREAM, .07, .56); const a = i * Math.PI / 4, q = R(y) + .12; v.slab(x + Math.sin(a) * q, y, z + Math.cos(a) * q, .4, .58, .04, 0xffc062, { yaw: a, pitch: lean, glow: true }); for (const [w, h] of [[.05, .58], [.4, .05]]) v.slab(x + Math.sin(a) * (q + .03), y, z + Math.cos(a) * (q + .03), w, h, .03, CREAM, { yaw: a, pitch: lean, whole: true }); }
  v.mark("glow", x, 4.4, z + 1.6);
  spireRoof(v, r, { x, y: TOP, z, R: R(TOP) + .28, rise: 1.7, sides: 8, slates: TEAL, ridge: COL.ridge, kick: .34, far: .3, course: .3 });
  v.block(x, TOP + 1.6, z, .1, .5, .1, GOLD); gourd(v, x, TOP + 2, z, .34, 0xffb04a);
  v.block(x, MILL.hub - .12, z + .75, .24, .24, 1.0, COL.woodDark);
  for (const [dx, dz, s] of [[1.3, .8, 1], [-1.35, .7, 0]]) v.plant(s ? "blooming" : "bush", x + dx, z + dz, { size: .62, shape: s, ramp: s ? "green" : "plum", light: .5 });
  const group = v.build({ detailShadows: false }); group.name = "The windmill"; return group;
}
// Four sails of canvas on lattice, about their own middle.
export function buildSails() {
  const v = new Voxels(), L = MILL.sail, arm = (q, a0, a1, e0, e1, z, d, c) => { const [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][q], [px, py] = [dy, -dx], xs = [dx * a0 + px * e0, dx * a1 + px * e1], ys = [dy * a0 + py * e0, dy * a1 + py * e1]; v.box(Math.min(...xs), Math.min(...ys), z - d / 2, Math.abs(xs[0] - xs[1]), Math.abs(ys[0] - ys[1]), d, c); };
  for (let q = 0; q < 4; q++) {
    arm(q, 0, L, -.055, .055, 0, .11, 0x6a4632); arm(q, .5, L - .04, .56, .62, .02, .05, 0x8a5e3c);
    arm(q, .52, L - .06, .06, .56, -.02, .03, q % 2 ? 0xf2e6cc : 0xe89a4a); for (let k = 0; k < 7; k++) { const a = .5 + k * (L - .58) / 6; arm(q, a, a + .045, -.02, .62, .03, .05, 0x8a5e3c); }
  }
  v.block(0, -.17, 0, .34, .34, .3, COL.woodDark); v.block(0, -.09, .16, .18, .18, .1, GOLD);
  const sails = v.build({ shadows: false }); sails.name = "The mill's sails"; sails.userData.moves = true; return sails;
}
// A white duck, and a dark one in a hat it seems proud of.
function buildDuck(dark) {
  const v = new Voxels(), c = dark ? 0x3a3450 : 0xf4eee0, w = dark ? 0x4a4466 : 0xe2d8c4; v.block(0, 0, 0, .3, .13, .46, c); v.block(0, .12, -.02, .24, .06, .36, c); v.block(0, .1, -.26, .16, .07, .12, w); for (const s of [-1, 1]) v.block(s * .14, .07, -.02, .05, .1, .28, w);
  v.block(0, .12, .18, .13, .16, .13, c); v.block(0, .26, .2, .18, .16, .18, c); v.block(0, .3, .32, .1, .045, .1, 0xf09a34); for (const s of [-1, 1]) v.block(s * .085, .345, .24, .02, .04, .04, 0x1a1420);
  if (dark) { v.block(0, .42, .19, .28, .025, .28, 0x6c4a86); v.block(0, .445, .19, .16, .07, .16, 0x5a3a72); v.block(.01, .515, .18, .09, .07, .09, 0x5a3a72); v.block(.03, .585, .17, .04, .05, .04, 0x6c4a86); v.block(0, .445, .19, .165, .025, .165, 0xe8b23a); }
  const duck = v.build({ shadows: false }); duck.name = dark ? "The dark duck" : "The white duck"; duck.userData.moves = true; return duck;
}

export function createFarmBarn(scene, state) {
  const root = new THREE.Group(); root.name = "Barn and mill"; root.add(buildMill()); scene.add(root);
  const sails = buildSails(); sails.position.set(MILL.x, MILL.hub, MILL.z + 1.32); root.add(sails);
  root.add(createPondWater());
  const ducks = [buildDuck(false), buildDuck(true)]; ducks.forEach((d) => root.add(d));
  const hit = new THREE.Mesh(new THREE.BoxGeometry(BARN.w, 4.6, BARN.d), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(BARN.x, 2.3, BARN.z); hit.userData = { type: "barn" }; root.add(hit);
  let level = -1, barn = null, last = null, turn = .4;
  return {
    root, hit,
    get level() { return level; },
    // `speed`: 1 on an ordinary evening, more while the patch is boosted. `still`: less motion asked for.
    tick(time, { speed = 1, still = false } = {}) {
      const now = Math.min(6, state.upgrades?.storage ?? 0); if (now !== level) { level = now; if (barn) { root.remove(barn); clearShared(barn); } barn = buildBarn(level); root.add(barn); }
      const dt = last === null ? 0 : Math.max(0, Math.min(.1, time - last)); last = time; if (!still) turn += dt * .42 * speed; sails.rotation.z = -turn;
      ducks.forEach((d, i) => { const a = (still ? 0 : time) * (i ? -.13 : .17) + i * 2.6, q = i ? .5 : .62, ax = Math.cos(a) * POND.rx * q + (i ? .1 : 0), az = Math.sin(a) * POND.rz * q; d.position.set(POND.x + ax, -.09 + (still ? 0 : Math.sin(time * 1.7 + i * 2) * .012), POND.z + az); const s = i ? -1 : 1; d.rotation.y = Math.atan2(-Math.sin(a) * POND.rx * s, Math.cos(a) * POND.rz * s); });
    },
  };
}
