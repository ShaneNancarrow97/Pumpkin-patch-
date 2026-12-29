// The Carnival on the Moor: gored tents with lamplight in their canvas, a carousel of galloping horses, the wheel,
// booths, a ringmaster's mirror and the arch over the way in. village-world.js sets them out; village-life.js turns
// the carousel and the wheel. Sizes are in the writer's own units and a piece's local +z is its front.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seeded, vary } from "./voxels.js";
import { strut } from "./village-roofs.js";
import { canvasRoof, canvasWall, valance, ringPoints, awning, curtain, bunting, pennant, hang, GILT } from "./village-canvas.js";
import { C, shade, lantern, pumpkin, mothRelief, cartWheel } from "./village-models.js";

const RED = 0xa8172c, CREAM = 0xf3e6c8, PLUM = 0x4b3a8a, GOLD = 0xe0a93c, DARK = 0x160c18, BULB = [0xe0a052, 0xe8c48a, 0xdc8658];
const pick = (list, r) => list[(r() * list.length) | 0];
const board = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);

// ---- Lettering: tiles along an arc, each letter picked out in gilt studs --------------------------------------------
const GLYPHS = { A: ["010", "101", "111", "101", "101"], B: ["1110", "1001", "1110", "1001", "1110"], C: ["111", "100", "100", "100", "111"], E: ["111", "100", "110", "100", "111"], F: ["111", "100", "110", "100", "100"], G: ["111", "100", "101", "101", "111"], H: ["101", "101", "111", "101", "101"], I: ["111", "010", "010", "010", "111"], L: ["100", "100", "100", "100", "111"],
  M: ["10001", "11011", "10101", "10001", "10001"], N: ["1001", "1101", "1011", "1001", "1001"], O: ["111", "101", "101", "101", "111"], P: ["111", "101", "111", "100", "100"], R: ["110", "101", "110", "101", "101"], S: ["111", "100", "111", "001", "111"], T: ["111", "010", "010", "010", "010"], U: ["101", "101", "101", "101", "111"], V: ["101", "101", "101", "101", "010"], W: ["10001", "10001", "10101", "11011", "10001"] };
export function lettering(f, text, { x = 0, y, z, R = 6, size = .1, tiles = [RED, 0x3a2a6a], letters = 0xe2b264, lit = true, frame = GILT, bulbs = true }) {
  const wide = (c) => c === " " ? 2 : (GLYPHS[c]?.[0].length ?? 3) + 1.6, total = [...text].reduce((n, c) => n + wide(c), 0) * size, high = 7.4 * size; let s = -total / 2, k = 0;
  const at = (u, v) => { const a = u / R; return [x + Math.sin(a) * (R + v), y + Math.cos(a) * (R + v) - R, a]; };
  for (const c of text) {
    const w = wide(c) * size, [cx, cy, a] = at(s + w / 2, 0);
    board(f, cx, cy, z - .05, w + .012, high + size * 1.1, .05, frame, { roll: -a });
    if (c !== " ") board(f, cx, cy, z - .02, w - .02, high, .05, tiles[k++ % tiles.length], { roll: -a });
    (GLYPHS[c] ?? []).forEach((row, j) => [...row].forEach((on, i) => { if (on !== "1") return; const [px, py] = at(s + w / 2 + (i - (row.length - 1) / 2) * size, (2 - j) * size); f.block(px, py - size * .46, z + .025, size * .92, size * .92, .05, letters, lit); }));
    s += w;
  }
  if (bulbs) { const n = Math.max(4, Math.round(total / .34)); for (let i = 0; i <= n; i++) for (const v of [-1, 1]) { const [px, py] = at(-total / 2 + i * total / n, v * (high / 2 + size * .9)); f.block(px, py - .045, z + .02, .09, .09, .09, BULB[(i + (v > 0)) % 2], true); } }
  return total;
}
// A pole striped like a stick of rock, each piece turned a little on the last.
export function barber(f, x, z, y0, y1, w = .16, a = RED, b = CREAM) {
  const n = Math.max(2, Math.round((y1 - y0) / .15)), h = (y1 - y0) / n; for (let k = 0; k < n; k++) board(f, x, y0 + (k + .5) * h, z, w, h + .004, w, k % 2 ? a : b, { yaw: k * .3 });
}
const ball = (f, x, y, z, s, c = GILT) => { f.block(x, y, z, s, s * .9, s, c); f.block(x, y - s * .1, z, s * .62, s * 1.1, s * .62, c); };

// ---- The tents -------------------------------------------------------------------------------------------------------
export function bigTop(f, { R = 4.6, H = 7.4, gores = 20, colours = [0x7d4fa3, GOLD], lining = RED, name = "BIG TOP", kings = 4, r = seeded(95) } = {}) {
  const wall = R > 4 ? 2.3 : 2, out = R + .3, open = Math.min(1.25, R * .34), door = Math.asin(open / R), deep = R * .62, [a, b] = colours, turn = Math.PI / gores;
  // What fills it: enough to stop anyone seeing through, and to throw its shadow.
  f.block(0, 0, 0, deep * 2, wall + .1, deep * 2, DARK); for (let k = 0; k < 7; k++) { const q = (.28 + (out - .28) * (1 - (k + 1) / 7) ** 1.5) * .68; if (q > .12) f.block(0, wall + (H - wall) * k / 7, 0, q * 2, (H - wall) / 7 + .01, q * 2, DARK); }
  canvasWall(f, r, { R, high: wall, gores, turn, colours, door, lit: .75 });
  const at = canvasRoof(f, r, { y: wall, R: out, rise: H - wall, gores, turn, colours, rings: R > 4 ? 10 : 8 });
  valance(f, r, { points: ringPoints({ y: wall + .03, R: out + .02, n: gores * 2, turn }), closed: true, drop: .42, colours: [b, a] });
  // Bulbs run up every fifth seam, and guys come down to pegs.
  for (let i = 0; i < gores; i++) {
    const t = turn + i / gores * Math.PI * 2, sn = Math.sin(t), cs = Math.cos(t), front = Math.abs(Math.atan2(sn, cs)) < door + .45;
    if (i % 5 === 2) for (let k = 1; k < 8; k++) { const [q, h] = at(k / 9); f.block(sn * (q + .06), h, cs * (q + .06), .1, .1, .1, BULB[k % 2], true); }
    if (i % 2 === 0 && !front) { strut(f, [sn * out, wall, cs * out], [sn * (out + .72), .06, cs * (out + .72)], .03, 0xc9ac74); board(f, sn * (out + .74), .1, cs * (out + .74), .07, .3, .07, C.timber, { yaw: t, pitch: -.35 }); }
  }
  // The crown and its flag; king poles stand through the roof with flags of their own.
  for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; board(f, Math.sin(t) * .3, H, Math.cos(t) * .3, .26, .2, .1, GILT, { yaw: t }); } f.block(0, H - .02, 0, .5, .12, .5, shade(GILT, .8)); f.block(0, H + .1, 0, .09, 1.7, .09, C.iron); ball(f, 0, H + 1.8, 0, .22);
  pennant(f, r, { x: 0, y: H + 1.45, z: 0, long: 1.6, high: .62, yaw: 1.1, colours: [lining, b] });
  for (let i = 0; i < kings; i++) { const t = (i + .5) / kings * Math.PI * 2, u = .4, [q, h] = at(u), px = Math.sin(t) * q, pz = Math.cos(t) * q; f.block(px, h - .3, pz, .08, 1.75, .08, C.iron); ball(f, px, h + 1.45, pz, .15); board(f, px, h + .06, pz, .24, .14, .24, GILT); pennant(f, r, { x: px, y: h + 1.2, z: pz, long: .85, high: .36, yaw: 1.1 + i * .1, colours: [[GOLD, RED], [0xc8407a, CREAM], [0x6a8ef0, CREAM], [0x2a9a7a, GOLD]][i % 4] }); }

  // The doorway: a lit back cloth behind the ring, curtains drawn, and a barrel of canvas out over two striped poles.
  const back = deep + .04, high = wall + .02;
  for (let i = 0; i < 9; i++) { const s = (i - 4) / 4.5, x0 = (i - 4.5) * open * 2 / 9, z = back + (i % 2) * .05; hang(f, [[x0, .1, z], [x0 + open * 2 / 9, .1, back + .05 - (i % 2) * .05], [x0 + open * 2 / 9, high, back + .05 - (i % 2) * .05], [x0, high, z]], i % 2 ? shade(lining, .9) : shade(GOLD, .9), { thin: [1.5 - Math.abs(s) * .8, .5], at: [i, 0] }); }
  for (const s of [-1, 1]) hang(f, [[s * open, 0, back], [s * open, 0, R + .1], [s * open, high, R + .1], [s * open, high, back]], shade(lining, .7), { thin: [.8, .3] });
  f.block(0, .02, (back + R) / 2 + .5, open * 2, .06, R - back + 1, 0xb98a4a); for (let i = 0; i < 5; i++) f.block((i - 2) * open * .4, .06, back + .5, open * .4 - .03, .34, .12, i % 2 ? CREAM : lining); f.block(0, .4, back + .5, open * 2, .06, .16, GILT);
  lantern(f, 0, high - .75, back + .62, .7); f.block(0, high - .2, back + .62, .03, .3, .03, C.iron);
  for (const s of [-1, 1]) curtain(f, r, { x0: s * (open + .04), x1: s * .06, z: R + .05, y0: .04, y1: high, tie: s * (open - .02), colour: lining, lit: .45 });
  const front = R + 1.5, half = open + .22, eave = Math.min(2.05, wall - .12), arch = (k, z, dy = 0) => { const t = Math.PI * (1 - k / 8); return [Math.cos(t) * half, eave + Math.sin(t) * .62 + dy, z]; };
  for (let k = 0; k < 8; k++) hang(f, [arch(k, front), arch(k + 1, front), arch(k + 1, R - .1, .12), arch(k, R - .1, .12)], k % 2 ? a : b, { thin: .55, at: [k * 2.1, 0] });
  valance(f, r, { points: Array.from({ length: 9 }, (_, k) => arch(k, front + .02)), drop: .26, colours: [lining, CREAM] });
  for (const s of [-1, 1]) { barber(f, s * half, front, .12, eave + .02, .17, lining, CREAM); f.block(s * half, 0, front, .34, .14, .34, C.stone[1]); ball(f, s * half, eave + .06, front, .2); f.block(s * half, eave + .2, front, .05, .7, .05, C.iron); pennant(f, r, { x: s * half, y: eave + .74, z: front, long: .7, high: .3, yaw: 1.2, colours: [GOLD, lining] }); lantern(f, s * (half + .02), eave - .62, front + .24, .52); }
  f.block(0, .08, (R + front) / 2 + .1, 1.05, .03, front - R + .5, lining); for (const s of [-1, 1]) f.block(s * .54, .08, (R + front) / 2 + .1, .05, .036, front - R + .5, GILT);
  if (name) lettering(f, name, { y: eave + 1.12, z: front + .06, R: 3.4, size: R > 4 ? .105 : .084, tiles: [lining, shade(a, .62)] });
}

// ---- Booths ----------------------------------------------------------------------------------------------------------
function plush(f, x, y, z, k, kind) {
  if (kind === 0) { f.block(x, y, z, .2 * k, .24 * k, .16 * k, 0xf2eef8); f.block(x, y + .22 * k, z, .15 * k, .07 * k, .13 * k, 0xf2eef8); for (const s of [-1, 1]) f.block(x + s * .045 * k, y + .13 * k, z + .085 * k, .035 * k, .05 * k, .02, 0x241a2e); }
  else if (kind === 1) { f.block(x, y + .04 * k, z, .15 * k, .18 * k, .13 * k, 0x5a3a7a); for (const s of [-1, 1]) { board(f, x + s * .16 * k, y + .15 * k, z, .2 * k, .1 * k, .03, 0x7a52a0, { roll: s * .5 }); f.block(x + s * .05 * k, y + .22 * k, z, .04 * k, .06 * k, .04 * k, 0x5a3a7a); f.block(x + s * .035 * k, y + .13 * k, z + .07 * k, .03 * k, .03 * k, .02, 0xffd06a); } }
  else { f.block(x, y, z, .22 * k, .16 * k, .2 * k, 0xe8771f); f.block(x, y + .03 * k, z, .26 * k, .1 * k, .16 * k, 0xd9661a); f.block(x, y + .16 * k, z, .05 * k, .07 * k, .05 * k, 0x5a7a3a); }
}
const GAMES = {
  // Knock the hats off the pumpkins.
  shy(f, r) { for (let i = 0; i < 4; i++) { const x = -.84 + i * .56; f.block(x, .9, -.42, .1, .5 + (i % 2) * .2, .1, C.woodLight); const y = 1.4 + (i % 2) * .2; pumpkin(f, x, -.42, .17, r, "orange", y); f.block(x, y + .24, -.42, .26, .035, .26, DARK); f.block(x, y + .27, -.42, .16, .17, .16, 0x241c30); f.block(x, y + .29, -.42, .17, .04, .17, RED); } for (let i = 0; i < 7; i++) f.block(.5 + (i % 4) * .11, 1.0 + (i > 3 ? .09 : 0), .5 + (i % 2) * .06, .1, .1, .1, i % 2 ? CREAM : RED); },
  // Rings over bottles.
  hoopla(f, r) { for (let i = 0; i < 9; i++) { const x = -.8 + (i % 5) * .4 + (i > 4 ? .2 : 0), z = i > 4 ? -.12 : -.45, y = i > 4 ? .96 : 1.16, c = [0x3a8a5a, 0x7a3aa0, 0xa8203a, 0x2a6a9a][i % 4]; f.block(x, y, z, .12, .24, .12, c, i % 3 === 0); f.block(x, y + .24, z, .05, .12, .05, c); if (i % 3 === 1) for (const [dx, dz, w, d] of [[0, .09, .22, .03], [0, -.09, .22, .03], [.1, 0, .03, .2], [-.1, 0, .03, .2]]) f.block(x + dx, y + .12, z + dz, w, .03, d, GOLD); } f.block(0, .9, -.45, 2.1, .26, .3, C.woodLight); },
  // Hook a ghost out of the tub.
  hook(f, r) { f.block(0, .94, 0, 1.9, .14, .9, C.woodLight); f.block(0, 1.06, 0, 1.74, .03, .74, 0x2a6a9a); for (let i = 0; i < 8; i++) f.block(-.7 + r() * 1.4, 1.09, -.28 + r() * .56, .16, .008, .05, 0x8ac8ec); for (let i = 0; i < 6; i++) plush(f, -.68 + i * .27, 1.06, (i % 2 ? .16 : -.16), .62, i % 3 === 2 ? 2 : 0); for (const s of [-1, 1]) strut(f, [s * .9, .95, .6], [s * .35, 1.9, .25], .03, C.woodLight); },
  // Darts at balloons.
  darts(f, r) { for (let i = 0; i < 24; i++) { const x = -.92 + (i % 8) * .263, y = 1.12 + ((i / 8) | 0) * .36, c = [0xe85a7a, 0xf0c252, 0x6a9ef0, 0x8ad86a, 0xc88af0][(i * 3 + ((i / 8) | 0)) % 5]; f.block(x, y, -.7, .2, .22, .16, c); f.block(x, y + .03, -.7, .23, .15, .13, c); f.block(x - .05, y + .13, -.6, .05, .05, .02, 0xffffff); f.block(x, y - .04, -.7, .04, .05, .04, c); } },
  // The wheel of fortune.
  wheel(f, r) { for (let i = 0; i < 12; i++) { const t = (i + .5) / 12 * Math.PI * 2; for (const [q, w] of [[.2, .12], [.4, .23], [.58, .31]]) board(f, Math.sin(t) * q, 1.62 + Math.cos(t) * q, -.6, w, .2, .06, [RED, CREAM, PLUM, GOLD][i % 4], { roll: -t }); f.block(Math.sin(t - .26) * .69, 1.6 + Math.cos(t - .26) * .69, -.55, .05, .05, .08, 0xffd27a, true); } f.block(0, 1.55, -.55, .14, .14, .08, GILT); f.block(0, 2.28, -.54, .1, .16, .06, 0xffffff); f.block(0, .9, -.62, .2, .3, .1, C.timber); },
};
export const GAME_KINDS = Object.freeze(Object.keys(GAMES));
export function fairBooth(f, kind, a = RED, b = CREAM, r = seeded(131)) {
  const w = 2.6, hw = w / 2;
  for (const s of [-1, 1]) { barber(f, s * hw, .84, 0, 2.42, .13, a, CREAM); f.block(s * hw, 0, -.86, .12, 2.75, .12, C.timber); f.block(s * hw, 0, .84, .26, .1, .26, C.timber); }
  // Its back cloth glows with the lamps inside; the prizes hang in front of it.
  for (let i = 0; i < 10; i++) { const x = -hw + i * w / 10, z = -.84 + (i % 2) * .06, q = -.84 + (1 - i % 2) * .06; hang(f, [[x, .1, z], [x + w / 10, .1, q], [x + w / 10, 2.72, q], [x, 2.72, z]], (i >> 1) % 2 ? shade(a, .8) : shade(b, .74), { thin: [.35, .9], at: [i * .3, 0] }); }
  for (const s of [-1, 1]) hang(f, [[s * hw, .9, -.84], [s * hw, .9, .2], [s * hw, 1.7, .1], [s * hw, 2.7, -.84]], shade(a, .8), { thin: .4 });
  // The counter in its skirt of cloth.
  f.block(0, 0, .5, w - .1, .86, .42, C.wood); f.block(0, .86, .54, w + .12, .08, .62, C.woodLight); f.block(0, .87, .86, w + .14, .06, .04, GILT);
  for (let i = 0; i < 12; i++) { const x = -hw + .02 + i * (w - .04) / 12, z = .74 + (i % 2) * .08, q = .74 + (1 - i % 2) * .08; hang(f, [[x, .06, z + .03], [x + (w - .04) / 12, .06, q + .03], [x + (w - .04) / 12, .86, q], [x, .86, z]], (i >> 1) % 2 ? a : b, { at: [i * .22, 0] }); }
  valance(f, r, { points: Array.from({ length: 9 }, (_, i) => [-hw + i * w / 8, .87, .84]), drop: .2, colours: [GOLD, shade(GOLD, .8)], trim: null, bobbles: false, lit: 0 });
  GAMES[kind]?.(f, r);
  for (let i = 0; i < 6; i++) { const x = -1.02 + i * .41; f.block(x, 2.28, -.2, .015, .2, .015, C.iron); plush(f, x, 1.98, -.2, .95, (i + kind.length) % 3); }
  // Two slopes of canvas over a ridge, bulbs along the lip, a flag at each end.
  const c = [a, b]; awning(f, r, { w: w + .34, back: [3.12, -.1], front: [2.42, 1.28], n: 10, colours: c, lit: .9, beam: C.timber });
  for (let i = 0; i < 10; i++) { const sw = (w + .34) / 10, x = -(w + .34) / 2 + i * sw; hang(f, [[x + sw, 2.5, -1.14], [x, 2.5, -1.14], [x, 3.12, -.1], [x + sw, 3.12, -.1]], c[i % 2], { thin: .5, at: [i * 3.1, 0] }); }
  for (let i = 0; i < 8; i++) f.block(-1.33 + i * .38, 2.44, 1.33, .09, .09, .09, BULB[i % 2], true);
  for (const s of [-1, 1]) { ball(f, s * (hw + .17), 3.1, -.1, .14); f.block(s * (hw + .17), 3.2, -.1, .045, .7, .045, C.iron); pennant(f, r, { x: s * (hw + .17), y: 3.72, z: -.1, long: .62, high: .28, yaw: 1.2, colours: [s > 0 ? a : GOLD, b] }); }
  // A round sign with a star of studs.
  for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; board(f, Math.sin(t) * .17, 3.24 + Math.cos(t) * .17, .18, .2, .24, .06, shade(a, .62), { roll: -t }); board(f, Math.sin(t) * .34, 3.24 + Math.cos(t) * .34, .19, .19, .07, .08, GILT, { roll: -t }); if (i % 2 === 0) f.block(Math.sin(t) * .34, 3.2 + Math.cos(t) * .34, .25, .07, .07, .06, BULB[1], true); }
  for (const [dx, dy, s] of [[0, 0, .15], [0, .13, .08], [0, -.11, .08], [.13, .02, .08], [-.13, .02, .08]]) f.block(dx, 3.24 + dy - s / 2, .22, s, s, .05, 0xffd27a);
  lantern(f, -.9, 2.02, .72, .5); lantern(f, .9, 2.02, .72, .5);
}

// ---- Odds and ends ---------------------------------------------------------------------------------------------------
// The ringmaster's standing mirror: gilt barley poles, an arched crest with a moth, and candles either side.
export function ringmastersMirror(f, r = seeded(151)) {
  f.block(0, 0, 0, 1.9, .12, .95, C.stone[1]); f.block(0, .12, 0, 1.6, .16, .62, 0x3a2438); f.block(0, .28, 0, 1.44, .06, .5, GILT);
  for (const s of [-1, 1]) { barber(f, s * .62, 0, .34, 2.5, .13, GOLD, shade(GOLD, .7)); f.block(s * .62, .3, 0, .24, .12, .24, GILT); ball(f, s * .62, 2.52, 0, .2); strut(f, [s * .66, 1.5, .02], [s * .98, 1.62, .1], .05, GILT); f.block(s * .98, 1.62, .1, .18, .04, .18, GILT); f.block(s * .98, 1.66, .1, .08, .22, .08, CREAM); f.block(s * .98, 1.88, .1, .055, .1, .055, 0xffc06a, true); }
  // The glass, cooler towards its foot, in a carved frame; its back is planked, with a brass star.
  if (f.sheet) { f.sheet([[-.48, .4, .05], [.48, .4, .05], [.48, 2.4, .05], [-.48, 2.4, .05]], 0x9aa8e8, { thin: -1, at: [0, .4] }); for (let i = 0; i < 6; i++) { const a = Math.PI * i / 6, b = Math.PI * (i + 1) / 6, q = .48; f.sheet([[Math.cos(a) * q, 2.4 + Math.sin(a) * .34, .05], [Math.cos(b) * q, 2.4 + Math.sin(b) * .34, .05], [0, 2.4, .05]], 0x9aa8e8, { thin: -1, at: [.4, 0] }); } } else board2(f, 0, 1.45, .03, .96, 2.0, 0x98a2d8);
  for (const s of [-1, 1]) { board(f, s * .52, 1.36, .03, .1, 2.06, .12, GILT); board(f, s * .45, 1.36, .07, .03, 2.0, .08, shade(GILT, .7)); } board(f, 0, .36, .03, 1.14, .1, .14, GILT);
  for (let i = 0; i < 9; i++) { const t = Math.PI * i / 8; board(f, Math.cos(t) * .54, 2.38 + Math.sin(t) * .4, .03, .24, .12, .13, GILT, { roll: t - Math.PI / 2 }); }
  for (let i = 0; i < 5; i++) board(f, -.4 + i * .2, 1.4, -.07, .19, 2.1, .05, vary(0x4a2f28, .1, r)); for (const y of [.7, 2.0]) board(f, 0, y, -.11, 1.04, .1, .04, 0x3a2420); for (let i = 0; i < 4; i++) board(f, 0, 1.4, -.12, .5, .1, .03, C.brass, { roll: i * Math.PI / 4 });
  strut(f, [0, 2.1, -.1], [0, .3, -.42], .08, 0x3a2420); mothRelief(f, 0, 2.86, .06, .62);
}
const board2 = (f, x, y, z, w, h, c) => f.slab ? f.slab(x, y, z, w, h, .03, c, { whole: true, glow: true }) : f.block(x, y - h / 2, z, w, h, .03, c, true);
// A popcorn cart under a striped umbrella: its glass box full and lit.
export function popcornCart(f, r = seeded(157)) {
  for (const s of [-1, 1]) cartWheel(f, s * .62, .44, 0, .44, { w: .09, n: 12 });
  f.block(0, .52, 0, 1.1, .5, .74, RED); f.block(0, 1.02, 0, 1.22, .07, .86, GILT); for (const s of [-1, 1]) f.block(s * .3, .6, .38, .44, .34, .02, CREAM); f.block(0, .5, 0, 1.14, .05, .78, GILT);
  f.block(0, 1.09, 0, .9, .52, .56, 0xffd9a0, true); f.block(0, 1.09, 0, .96, .22, .62, 0xf6e6b8); for (let i = 0; i < 16; i++) f.block(-.4 + r() * .8, 1.28 + r() * .06, -.24 + r() * .5, .09, .07, .09, pick([0xfff4d6, 0xf6dfa0, 0xffeec0], r)); for (const x of [-.47, .47]) for (const z of [-.3, .3]) f.block(x, 1.09, z, .05, .62, .05, GILT); f.block(0, 1.7, 0, 1.06, .09, .74, RED); f.block(0, 1.79, 0, .84, .05, .54, GILT);
  strut(f, [-.6, .8, -.2], [-1.05, .98, -.2], .05, C.timber); strut(f, [-.6, .8, .2], [-1.05, .98, .2], .05, C.timber); f.block(-1.05, .94, 0, .07, .07, .5, C.timber); for (let i = 0; i < 3; i++) { f.block(.2 + i * .15, 1.09, .5, .1, .17, .06, i % 2 ? RED : CREAM); f.block(.2 + i * .15, 1.26, .5, .12, .06, .08, 0xfff4d6); }
  f.block(0, 1.8, 0, .06, 1.0, .06, C.brass); canvasRoof(f, r, { y: 2.45, R: 1.12, top: .04, rise: .5, gores: 8, rings: 3, bell: 1.15, colours: [RED, CREAM], rope: null, lit: .7, high: 1.4 }); valance(f, r, { points: ringPoints({ y: 2.46, R: 1.12, n: 16 }), closed: true, drop: .16, colours: [CREAM, RED], bobbles: false }); ball(f, 0, 2.94, 0, .12);
}
// The strongman's bell: a tall striped board, lamps climbing it, and a mallet.
export function highStriker(f, r = seeded(163)) {
  f.block(0, 0, 0, 1.2, .16, 1.1, C.wood); f.block(0, .16, .28, .42, .12, .42, RED); f.block(0, .28, .28, .3, .06, .3, GILT); f.block(0, .16, -.28, .6, 4.2, .12, 0x3a2438); for (const s of [-1, 1]) f.block(s * .31, .16, -.26, .06, 4.24, .16, GILT);
  for (let k = 0; k < 9; k++) { f.block(0, .5 + k * .41, -.21, .46, .34, .03, [0x2a7a6a, 0x2a7a6a, 0x6a8a3a, GOLD, GOLD, 0xe08a2a, 0xe05a2a, RED, RED][k]); for (const s of [-1, 1]) f.block(s * .31, .6 + k * .41, -.16, .08, .08, .06, BULB[k % 2], true); } f.block(0, .4, -.18, .05, 3.9, .02, CREAM); f.block(0, 1.9, -.16, .16, .1, .05, C.iron);
  for (const [w, y, h] of [[.5, 4.4, .1], [.44, 4.5, .12], [.32, 4.62, .12], [.16, 4.74, .1]]) f.block(0, y, -.24, w, h, w * .8, GILT); for (let i = 0; i < 9; i++) { const t = Math.PI * i / 8; f.block(Math.cos(t) * .5, 4.62 + Math.sin(t) * .5, -.24, .09, .09, .09, BULB[i % 2], true); } pennant(f, r, { x: 0, y: 5.2, z: -.24, long: .6, high: .28, yaw: 1.2, colours: [RED, GOLD] });
  strut(f, [.72, .1, .5], [.5, 1.3, .1], .06, C.woodLight); board(f, .74, .16, .52, .22, .2, .36, C.timber, { yaw: .5 });
}
// The way in: two striped towers with a lit name on an arch between them.
export function fairArch(f, { span = 7, name = "CARNIVAL", r = seeded(167) } = {}) {
  const half = span / 2, high = 3.7;
  for (const s of [-1, 1]) {
    const x = s * half; f.block(x, 0, 0, 1.12, .34, 1.12, C.stone[1]); f.block(x, .34, 0, .98, .12, .98, C.stone[3]);
    canvasWall(f, r, { x, y: .46, z: 0, R: .4, high: high - .46, gores: 8, pleats: 1, deep: .02, colours: [RED, CREAM], lit: .55, hem: .16 }); f.block(x, .46, 0, .5, high - .4, .5, DARK);
    for (const y of [.46, high - .06]) for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * Math.PI * 2; board(f, x + Math.sin(t) * .43, y, Math.cos(t) * .43, .37, .14, .07, GILT, { yaw: t }); }
    canvasRoof(f, r, { x, y: high, z: 0, R: .72, top: .05, rise: 1.5, gores: 8, rings: 6, bell: 1.5, colours: [PLUM, GOLD], lit: .7, thick: .035 }); valance(f, r, { points: ringPoints({ x, y: high + .02, R: .73, n: 16 }), closed: true, drop: .24, colours: [GOLD, RED] });
    f.block(x, high + 1.45, 0, .06, .95, .06, C.iron); ball(f, x, high + 2.4, 0, .16); pennant(f, r, { x, y: high + 2.1, z: 0, long: 1, high: .42, yaw: 1.2, colours: [s > 0 ? RED : GOLD, CREAM] });
    for (const z of [-.62, .62]) { strut(f, [x, 2.5, z * .7], [x, 2.62, z * 1.1], .05, C.iron); lantern(f, x, 2.0, z * 1.1, .78); }
    bunting(f, r, [x + s * .3, high - .3, 0], [x + s * 2.6, 1.9, 0], { sag: .16, colours: [RED, GOLD, CREAM, 0x2a7a6a, 0xc8407a], size: .28 }); f.block(x + s * 2.6, 0, 0, .1, 2.0, .1, C.timber); ball(f, x + s * 2.6, 1.98, 0, .13);
  }
  // A truss between the towers, the name on both its sides, a moon and a moth over the middle and a swag beneath.
  const rise = 1.05, at = (t, d = 0) => [(t * 2 - 1) * (half - .3), high - .25 + Math.sin(t * Math.PI) * (rise + d), 0], n = 14;
  for (let i = 0; i < n; i++) for (const z of [-.13, .13]) { const p = at(i / n), q = at((i + 1) / n), u = at(i / n, .5), v = at((i + 1) / n, .5); strut(f, [p[0], p[1], z], [q[0], q[1], z], .08, GILT); strut(f, [u[0], u[1] + .32, z], [v[0], v[1] + .32, z], .08, GILT); if (i % 2) strut(f, [p[0], p[1], z], [v[0], v[1] + .32, z], .045, shade(GILT, .7)); }
  for (const back of [false, true]) { const g = back ? { block: (x, y, z, ...a) => f.block(-x, y, -z, ...a), slab: f.slab && ((x, y, z, w, h, d, c, o = {}) => f.slab(-x, y, -z, w, h, d, c, { ...o, yaw: (o.yaw ?? 0) + Math.PI })) } : f; lettering(g, name, { y: high + rise + .24, z: .24, R: (half * half + rise * rise) / (2 * rise) + .6, size: span > 6 ? .155 : .13, tiles: [RED, 0x3a2a6a] }); }
  for (let i = 0; i < 11; i++) { const t = -2.3 + i * .46, k = Math.sin((i + .5) / 11 * Math.PI); board(f, Math.sin(t) * .42 - .08, high + rise + 1.34 + Math.cos(t) * .42, 0, .22, .05 + k * .2, .12, 0xffe2a0, { roll: -t }); } mothRelief(f, .02, high + rise + 1.06, .1, .5);
  bunting(f, r, [-half + .3, high - .5, .1], [half - .3, high - .5, .1], { sag: .3, colours: [GOLD, RED, CREAM, PLUM], size: .3, every: .4 });
}

// ---- The carousel ----------------------------------------------------------------------------------------------------
export const CAROUSEL_SIZE = Object.freeze({ deck: 2.62, roof: 2.95, outer: 2.02, inner: 1.18 });
// Two round steps for it to stand on (it turns in the life layer).
export function carouselSteps(f, x, z, r) {
  for (const [R, y, h] of [[3.02, 0, .16], [2.74, .16, .16]]) for (let i = 0; i < 28; i++) { const t = (i + .5) / 28 * Math.PI * 2; board(f, x + Math.sin(t) * (R - .4), y + h / 2, z + Math.cos(t) * (R - .4), R * Math.PI / 14 + .01, h, .82, vary(pick(C.stone, r), .05, r), { yaw: t }); }
  f.block(x, 0, z, 3.7, .3, 3.7, C.stone[2]);
}
export function carouselTop(v, r = seeded(171)) {
  const { deck, roof } = CAROUSEL_SIZE, ring = (n, turn = 0) => Array.from({ length: n }, (_, i) => turn + i / n * Math.PI * 2), S = Math.sin, K = Math.cos;
  // Its deck, laid in boards from the hub, and the painted fascia round the edge.
  ring(36).forEach((t, i) => board(v, S(t) * 1.62, .08 + (i % 2) * .004, K(t) * 1.62, .47, .12, 1.98, vary(i % 2 ? 0xb9854f : 0xa8743f, .06, r), { yaw: t })); v.block(0, 0, 0, 1.4, .12, 1.4, C.wood);
  ring(24).forEach((t, i) => { board(v, S(t) * deck, .06, K(t) * deck, .7, .24, .08, i % 2 ? RED : 0x3a2a6a, { yaw: t }); board(v, S(t) * (deck + .02), .19, K(t) * (deck + .02), .7, .06, .1, GILT, { yaw: t }); board(v, S(t) * (deck + .02), -.06, K(t) * (deck + .02), .7, .05, .1, shade(GILT, .75), { yaw: t }); const e = t + Math.PI / 24; v.block(S(e) * (deck + .06), .02, K(e) * (deck + .06), .08, .08, .08, BULB[i % 2], true); });
  // The drum: painted panels at its foot, tall mirrors that hold the lights, pilasters and a cornice.
  ring(12).forEach((t, i) => { const at = (q) => [S(t) * q, K(t) * q]; let [x, z] = at(.66); board(v, x, .5, z, .37, .72, .06, i % 2 ? RED : 0x2a7a6a, { yaw: t }); [x, z] = at(.7); board(v, x, .5, z, .22, .46, .03, i % 2 ? GOLD : CREAM, { yaw: t });
    if (v.sheet) { const [a, b] = at(.68), c = K(t) * .15, s = S(t) * .15; v.sheet([[a - c, .88, b + s], [a + c, .88, b - s], [a + c, 2.8, b - s], [a - c, 2.8, b + s]], i % 2 ? 0xd8b48c : 0xb8a8d0, { thin: -1, at: [i * 1.7, 0] }); }
    const e = t + Math.PI / 12, [p, q] = [S(e) * .7, K(e) * .7]; board(v, p, 1.55, q, .09, 2.9, .09, GILT, { yaw: e }); v.block(p, 2.86, q, .1, .1, .1, BULB[1], true); [x, z] = at(.72); board(v, x, 2.96, z, .42, .2, .12, GILT, { yaw: t }); board(v, x, .16, z, .42, .1, .12, GILT, { yaw: t }); });
  v.block(0, .1, 0, 1.0, 3.1, 1.0, 0x2a1c30);
  // Sweeps carry the canopy, a lamp under each; round it run boards with mirrors, crests and a scalloped skirt.
  ring(16).forEach((t, i) => { strut(v, [S(t) * .7, 3.2, K(t) * .7], [S(t) * roof, 3.14, K(t) * roof], .06, GILT); for (const q of [1.2, 1.9, 2.6]) v.block(S(t) * q, 3.03, K(t) * q, .08, .08, .08, BULB[(i + (q > 1.5)) % 2], true); });
  ring(16, Math.PI / 16).forEach((t, i) => { const at = (q) => [S(t) * q, K(t) * q], w = roof * Math.tan(Math.PI / 16) * 2; let [x, z] = at(roof); board(v, x, 3.28, z, w + .01, .44, .07, i % 2 ? RED : 0x3a2a6a, { yaw: t }); [x, z] = at(roof + .03);
    for (const y of [3.06, 3.5]) board(v, x, y, z, w + .03, .07, .1, GILT, { yaw: t }); [x, z] = at(roof + .05); for (const [a, h] of [[.34, .2], [.22, .3]]) board(v, x, 3.28, z, a, h, .02, GILT, { yaw: t }); if (v.sheet) { const q = roof + .075, c = K(t) * .13, s = S(t) * .13, p = S(t) * q, o = K(t) * q; v.sheet([[p - c, 3.18, o + s], [p + c, 3.18, o - s], [p + c, 3.38, o - s], [p - c, 3.38, o + s]], 0xe8c8a0, { thin: -1, at: [i * 1.3, 0] }); }
    for (const [a, h, y] of [[.5, .1, 3.58], [.34, .1, 3.67], [.16, .1, 3.76]]) board(v, x, y, z, a, h, .08, a > .4 ? shade(GILT, .8) : GILT, { yaw: t }); const e = t + Math.PI / 16, q = (roof + .03) / Math.cos(Math.PI / 16); v.block(S(e) * q, 3.24, K(e) * q, .11, .11, .11, BULB[i % 2], true); board(v, S(e) * q, 3.54, K(e) * q, .1, .16, .1, GILT, { yaw: e }); });
  const eave = ringPoints({ y: 3.05, R: roof + .02, n: 32 }); valance(v, r, { points: eave, closed: true, drop: .26, colours: [CREAM, RED], lit: .7 });
  canvasRoof(v, r, { y: 3.46, R: roof, top: .22, rise: 1.5, gores: 16, rings: 6, bell: 1.35, turn: 0, colours: [RED, CREAM], lit: .9, high: 1 });
  ring(8).forEach((t) => board(v, S(t) * .24, 4.98, K(t) * .24, .22, .18, .08, GILT, { yaw: t })); v.block(0, 5, 0, .07, .85, .07, C.iron); ball(v, 0, 5.8, 0, .18); pennant(v, r, { x: 0, y: 5.6, z: 0, long: .95, high: .4, colours: [PLUM, GOLD] });
}

// Shapes drawn from joint to joint and coloured by part, for things that move as one: [from, to, width, depth, colour].
const Y = new THREE.Vector3(0, 1, 0);
export function carve(parts) {
  const list = parts.map(([a, b, w, d, colour]) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from), long = way.length(), g = new THREE.BoxGeometry(w, long, d), c = new THREE.Color(colour), n = g.attributes.position.count, paint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) paint.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(paint, 3)); g.deleteAttribute("uv");
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, way.normalize())); g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2); return g;
  });
  const out = mergeGeometries(list); list.forEach((g) => g.dispose()); return out;
}
// A leaping horse, facing +x: its coat (which takes the horse's own colour) and everything that does not.
export function horseCoat() {
  const W = 0xf4eee4, S = 0xd9d2c8, p = [[[-.34, .04, 0], [.28, .07, 0], .36, .29, W], [[-.4, .12, 0], [-.3, -.02, 0], .26, .3, W], [[.24, .16, 0], [.32, -.06, 0], .2, .27, W], [[.24, .12, 0], [.46, .46, 0], .24, .18, W], [[.4, .36, 0], [.55, .62, 0], .2, .15, W], [[.5, .66, 0], [.72, .5, 0], .19, .15, W], [[.66, .54, 0], [.85, .42, 0], .13, .125, S]];
  for (const z of [-.05, .05]) p.push([[.5, .7, z], [.48, .82, z * 1.2], .05, .035, W]);
  for (const [z, k] of [[-.09, 0], [.09, 1]]) {
    p.push([[.26, -.04, z], [.46 + k * .06, -.14 + k * .05, z], .12, .1, W], [[.46 + k * .06, -.14 + k * .05, z], [.38 + k * .1, -.36 + k * .04, z], .085, .08, S]);
    p.push([[-.34, -.02, z], [-.42 - k * .05, -.24, z], .16, .12, W], [[-.42 - k * .05, -.24, z], [-.6 - k * .06, -.38 + k * .06, z], .09, .08, S]);
  }
  return carve(p);
}
export function horseTack() {
  const HAIR = 0x4a2f3a, HOOF = 0x2a1f2a, p = [];
  for (let k = 0; k < 7; k++) { const t = k / 6, x = .13 + t * .36, y = .26 + t * .5; p.push([[x, y - .08, 0], [x - .07, y + .06, 0], .1, .07, k % 2 ? HAIR : 0x5c3c48]); } p.push([[.5, .78, 0], [.62, .68, 0], .06, .06, HAIR]);
  p.push([[-.44, .2, 0], [-.6, .12, 0], .11, .1, HAIR], [[-.6, .14, 0], [-.68, -.1, 0], .12, .1, 0x5c3c48], [[-.68, -.08, 0], [-.62, -.3, 0], .09, .08, HAIR]);
  for (const [z, k] of [[-.09, 0], [.09, 1]]) p.push([[.38 + k * .1, -.34 + k * .04, z], [.365 + k * .1, -.42 + k * .04, z], .1, .095, HOOF], [[-.6 - k * .06, -.36 + k * .06, z], [-.67 - k * .06, -.41 + k * .06, z], .1, .095, HOOF]);
  // Blanket, saddle, girth, breast strap, bridle and a plume.
  p.push([[-.04, .235, 0], [-.04, .265, 0], .4, .32, RED], [[-.04, .02, .155], [-.04, .25, .155], .38, .025, RED], [[-.04, .02, -.155], [-.04, .25, -.155], .38, .025, RED], [[-.04, .01, .158], [-.04, .045, .158], .4, .03, GOLD], [[-.04, .01, -.158], [-.04, .045, -.158], .4, .03, GOLD], [[-.05, .26, 0], [-.05, .33, 0], .24, .2, 0x7a4a2c], [[.06, .3, 0], [.08, .42, 0], .06, .14, 0x7a4a2c], [[-.17, .3, 0], [-.2, .4, 0], .05, .19, 0x7a4a2c]);
  for (const s of [-1, 1]) p.push([[.3, .02, s * .142], [.3, .1, s * .142], .24, .02, GOLD], [[.52, .66, s * .08], [.72, .5, s * .08], .035, .02, GOLD], [[.6, .5, s * .08], [.68, .62, s * .08], .035, .02, GOLD], [[.6, .63, s * .078], [.64, .6, s * .078], .04, .03, 0x1a1018], [[.24, .2, s * .15], [.26, .3, s * .15], .1, .03, 0xe05a8a]);
  p.push([[.41, -.02, 0], [.41, .09, 0], .03, .22, GOLD], [[.5, .8, 0], [.46, .98, 0], .08, .05, 0xe05a8a], [[.46, .96, 0], [.38, 1.04, 0], .07, .05, 0xf08ab0]);
  for (let k = 0; k < 22; k++) p.push([[-.05, -.86 + k * .14, 0], [-.05, -.72 + k * .14, 0], k % 2 ? .05 : .066, k % 2 ? .066 : .05, k % 2 ? 0xe8bc58 : 0xb8862e]);
  return carve(p);
}

// ---- The wheel -------------------------------------------------------------------------------------------------------
// What stands still: legs, a planked deck with its rail and steps, and the ticket kiosk. (0, 0, 0) is the hub.
export function wheelStand(v, up = 6.6, r = seeded(181)) {
  const leg = 0x5a3a7a;
  for (const z of [-1.1, 1.1]) { for (const s of [-1, 1]) { strut(v, [s * 3.5, -up, z * 1.15], [0, 0, z], .3, leg, .24); for (const t of [.12, .45, .78]) { const x = s * 3.5 * (1 - t), y = -up * (1 - t); strut(v, [x, y - .08, z * (1 + .15 * (1 - t))], [x - s * .09, y + .1, z * (1 + .15 * (1 - t))], .38, GILT, .3); } } strut(v, [-1.85, -3.45, z * 1.08], [1.85, -3.45, z * 1.08], .16, leg); strut(v, [-2.75, -5.2, z * 1.1], [2.75, -5.2, z * 1.1], .16, leg); strut(v, [-1.85, -3.45, z * 1.08], [2.75, -5.2, z * 1.1], .09, GILT); strut(v, [1.85, -3.45, z * 1.08], [-2.75, -5.2, z * 1.1], .09, GILT);
    for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; board(v, Math.sin(t) * .3, Math.cos(t) * .3, z * 1.12, .2, .26, .12, i % 2 ? RED : GOLD, { roll: -t }); } v.block(0, -.13, z * 1.18, .26, .26, .1, 0xffc06a, true); }
  v.block(0, -.16, 0, .32, .32, 2.3, C.iron);
  for (let i = 0; i < 11; i++) v.block(-1.7 + i * .34, -up, 0, .33, .3, 3.3, vary(i % 2 ? C.wood : C.woodLight, .07, r)); for (const z of [-1.66, 1.66]) v.block(0, -up + .04, z, 3.78, .22, .06, RED); for (let k = 0; k < 3; k++) v.block(2.02 + k * .3, -up, 0, .3, .3 - k * .1, 1.7, vary(C.woodLight, .06, r));
  for (const z of [-1.55, 1.55]) { for (let i = 0; i < 7; i++) { v.block(-1.8 + i * .6, -up + .3, z, .08, .85, .08, i % 3 ? CREAM : RED); if (i % 3 === 0) ball(v, -1.8 + i * .6, -up + 1.14, z, .14); } v.block(0, -up + 1.08, z, 3.7, .07, .09, GILT); v.block(0, -up + .62, z, 3.7, .05, .06, GILT); bunting(v, r, [-1.8, -up + 1.06, z * 1.03], [1.8, -up + 1.06, z * 1.03], { sag: .08, every: .36, size: .24, colours: [GOLD, RED, CREAM, 0x2a7a6a] }); }
  // The kiosk.
  const x = -3.5, z = 2.55, y = -up; v.block(x, y, z, 1.4, .16, 1.4, C.stone[1]); v.block(x, y + .16, z, 1.12, .95, 1.12, 0x4a2a6a); v.block(x, y + 1.1, z, 1.3, .08, 1.3, GILT); v.block(x, y + 1.18, z, 1.0, 1.05, 1.0, 0x2a1830); v.block(x, y + 1.3, z + .5, .66, .72, .04, 0xffc070, true);
  for (const a of [-1, 1]) for (const b of [-1, 1]) barber(v, x + a * .56, z + b * .56, y + 1.16, y + 2.3, .11, RED, CREAM); for (const a of [-1, 0, 1]) v.block(x + a * .24, y + 1.2, z + .54, .04, .9, .04, GILT); for (const s of [-1, 1]) { v.block(x + s * .28, y + .3, z + .57, .42, .62, .03, RED); v.block(x + s * .28, y + .52, z + .59, .14, .14, .03, GOLD); }
  canvasRoof(v, r, { x, y: y + 2.3, z, R: 1.02, top: .06, rise: .95, gores: 8, rings: 5, bell: 1.4, colours: [RED, CREAM], lit: .8, thick: .035 }); valance(v, r, { points: ringPoints({ x, y: y + 2.32, z, R: 1.03, n: 16 }), closed: true, drop: .2, colours: [GOLD, RED] }); ball(v, x, y + 3.22, z, .16); lantern(v, x, y + 1.78, z + .74, .5);
}
export function wheelRim(v, R = 5.4) {
  const S = Math.sin, K = Math.cos, ring = (n, q, z, w, c, d) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; strut(v, [S(a) * q, K(a) * q, z], [S(b) * q, K(b) * q, z], w, typeof c === "function" ? c(i) : c, d); } };
  for (const z of [-.5, .5]) {
    ring(40, R, z, .15, (i) => (i >> 1) % 2 ? CREAM : RED, .2); ring(32, R * .93, z, .06, GILT); ring(24, R * .52, z, .09, GILT); ring(12, .62, z, .16, RED);
    for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2, e = t + Math.PI / 16; strut(v, [S(t) * .6, K(t) * .6, z], [S(t) * R, K(t) * R, z], .055, 0xc9b48a); strut(v, [S(e) * R * .52, K(e) * R * .52, z], [S(t) * R * .93, K(t) * R * .93, z], .035, GILT); strut(v, [S(e) * R * .52, K(e) * R * .52, z], [S(t + Math.PI / 8) * R * .93, K(t + Math.PI / 8) * R * .93, z], .035, GILT);
      for (const q of [.3, .52, .74]) v.block(S(t) * R * q, K(t) * R * q - .05, z * 1.12, .1, .1, .1, BULB[q === .52 ? 1 : 0], true); }
    for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2; v.block(S(t) * (R + .14), K(t) * (R + .14) - .06, z, .12, .12, .12, i % 3 === 0 ? 0xe8b0ff : BULB[i % 2], true); }
  }
  for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; strut(v, [S(t) * R, K(t) * R, -.56], [S(t) * R, K(t) * R, .56], .08, GILT); } v.block(0, -.42, 0, .84, .84, 1.1, 0x4a2a6a);
  for (const z of [-.6, .6]) for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; board(v, S(t) * .26, K(t) * .26, z, .22, .34, .06, i % 2 ? GOLD : RED, { roll: -t }); v.block(S(t) * .46, K(t) * .46 - .05, z * 1.05, .1, .1, .06, BULB[1], true); }
}
// A round tub under a parasol, hung from its top: the tub takes the gondola's own colour.
export function gondolaTub() {
  const p = []; for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * Math.PI * 2, x = Math.sin(t) * .42, z = Math.cos(t) * .42; p.push([[x, -1.22, z], [x * 1.12, -.72, z * 1.12], .3, .3, i % 2 ? 0xffffff : 0xd8d0e0]); } p.push([[0, -1.3, 0], [0, -1.2, 0], .72, .72, 0xc8c0d0]); return carve(p);
}
export function gondolaTrim() {
  const p = [[[0, -1.36, 0], [0, -1.28, 0], .4, .4, GOLD], [[0, 0, 0], [0, -.14, 0], .07, .07, 0x3a3040], [[0, -.1, 0], [0, -.03, 0], .16, .16, GOLD]];
  for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), e = i / 8 * Math.PI * 2; p.push([[s * .52, -.72, c * .52], [s * .52, -.66, c * .52], .32, .32, GOLD]); if (i % 2 === 0) p.push([[Math.sin(e) * .46, -.7, Math.cos(e) * .46], [Math.sin(e) * .46, -.3, Math.cos(e) * .46], .035, .035, GOLD]);
    for (const [a, b, h0, h1] of [[.62, .42, -.3, -.2], [.42, .1, -.2, -.1]]) p.push([[s * a, h0, c * a], [s * b, h1, c * b], .06, (a + b) * .46, i % 2 ? CREAM : RED]); }
  return carve(p);
}
