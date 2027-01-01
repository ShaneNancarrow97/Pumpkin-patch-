import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";
import { rough } from "../ride/ride-lane.js";
import { WALL, along, bracket, flat, gloom, hung, lined, papered, peeling, raised, runner, skirted, trimmed } from "./hollow-joinery.js";
import { candles, casement, cobweb, gas, grouped, stood, wick } from "./hollow-props.js";
import { picture } from "./hollow-pictures.js";
import { WIDE, HIGH } from "./hollow-doors.js";
import { UPSTAIRS } from "./hollow-plan.js";
import { pool } from "./hollow-fx.js";
import { NEST, nest } from "./hollow-nest.js";

// Upstairs. There is a flight of stairs, a landing with three doors, and behind
// the first of them a room with a window. The landing is the same one both
// times, but for the stairs: once you have been in the room there are none.
//
// The room is in two halves. The half with the window stays as it is. The half
// with the door is made of bays, every one the same, and there are as many of
// them between you and the door as somebody wants there to be.
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const F = WALL / 2, GAP = { w: WIDE, h: HIGH };

// ---- the landing ------------------------------------------------------------------------------------------------
export function landing(shop) {
  const { high: U, half: W, head: HEAD, bed: BED, on: ON, end: END } = UPSTAIRS, S = .66, H = 2.55, top = U + H, k = createKit({ seed: 740 }), up = (draw) => k.at({ y: U }, draw), FOOT = -.7, N = 9, RISE = U / N, GO = (FOOT - HEAD) / N, slope = Math.atan2(RISE, GO);
  // the stairs go up between two walls, and have not been swept
  const well = gloom(-F - HEAD, top, [1, 0], .9, 4); for (const [a, b] of [[[-S, -F], [-S, HEAD]], [[S, HEAD], [S, -F]]]) along(k, a, b, (long) => hung(k, "damask", long, 0, top, [], { per: .8333, tone: .85, shift: a[0], shade: (x, y) => well(a[0] < 0 ? x : long - x, y) * (1 - .35 * smooth(1.5, 0, y)) }));
  along(k, [S, -F], [-S, -F], (long) => papered(k, long, { high: 2.5, holes: [{ x: S, ...GAP }], seed: 31, wet: .8, woodTone: .9 })); flat(k, "floor", -S, S, FOOT, -F, 0, { per: .55, tone: .8, shade: skirted(-S, S, FOOT, -F, .2) });
  for (let i = 0; i < N; i++) { const z = FOOT - i * GO, y = (i + 1) * RISE, wear = (q) => .75 + .25 * rough(i * 3.1, q); k.board("floor", 0, y - .016, z - GO / 2 + .012, S * 2 - .03, .032, GO + .03, { tone: .9 * wear(1), worn: .014, loose: .35 }); k.board("floor", 0, y - RISE / 2 - .012, z - .008, S * 2 - .03, RISE - .02, .018, { tone: .52, worn: .003, loose: .2 }); }
  const mid = (FOOT + HEAD) / 2, L = Math.hypot(U, FOOT - HEAD); for (const s of [-1, 1]) { k.board("walnut", s * (S - .012), U / 2 + .13, mid, .024, .30, L + .12, { lean: slope, along: 2, tone: .85, worn: .004, loose: 0 }); } k.board("walnut", S - .065, U / 2 + .96, mid, .05, .055, L + .2, { lean: slope, along: 2, tone: 1.1, worn: .020, loose: 0 }); for (const t of [.1, .5, .9]) k.tube("brass", [[S, lerp(0, U, t) + .88, lerp(FOOT, HEAD, t)], [S - .05, lerp(0, U, t) + .885, lerp(FOOT, HEAD, t)], [S - .065, lerp(0, U, t) + .93, lerp(FOOT, HEAD, t)]], .007, { sides: 6, tone: .5 });
  flat(k, "plaster", -S, S, -1, -F, 2.5, { up: false, per: .5, tone: [.72, .66, .58], shade: () => .7 }); k.sheet("plaster", 3, 6, (u, v) => [lerp(-S, S, u), lerp(top, 2.5, v), lerp(HEAD, -1, v)], { tone: [.72, .66, .58], per: .5, shade: (u, v) => .55 + .35 * (1 - v) });
  // the landing itself: three doors, and a runner down the middle
  const A = [-W, END], B = [W, END], C = [W, HEAD], D = [-W, HEAD], walls = [[A, B], [B, C], [D, A]], holes = [[{ x: W, ...GAP }], [{ x: BED - END, ...GAP }], [{ x: HEAD - ON, ...GAP }]], low = skirted(-W, W, END, HEAD);
  up(() => { walls.forEach(([a, b], i) => along(k, a, b, (long) => papered(k, long, { high: H, rail: 2.24, holes: holes[i], ends: [[1, 1], [1, 0], [0, 1]][i], seed: 33 + i * 1.3, wet: .9, woodTone: .92 }))); for (const [a, b] of [[C, [S, HEAD]], [[-S, HEAD], D]]) along(k, a, b, (long) => papered(k, long, { high: H, rail: 2.24, seed: 37, wet: .5, woodTone: .92 })); runner(k, 0, HEAD - .12, END + .42, { wide: 1.08, ruck: [[1.9, .016], [4.1, .010]] }); });
  const damp = (x, z) => .5 + .5 * rough(x * 1.7 + 9, z * 1.3); flat(k, "floor", -W, W, END, HEAD, U, { per: .55, shade: low, tone: .95 }); flat(k, "plaster", -W, W, END, HEAD, top, { up: false, per: .5, tone: [.78, .72, .63], shade: (x, z) => low(x, z) * (1 - .6 * smooth(.58, .9, damp(x, z))) });
  const lamps = [[walls[2], .92], [walls[1], ON - END + .95]].map(([w, x], i) => gas(shop, k, ...w, x, U + 1.72, { name: `landing ${i}`, level: .95 }));
  const frames = [[walls[2], 2.30, "frame-a", "lodger", .95, .02], [walls[1], 1.05, "frame-b", "lawn3", .9, -.03]].map(([wall, x, name, show, size, roll]) => picture(shop, { name, wall, x, y: U + 1.58, size, roll, show }));
  for (const [w, x, y, a, b, long] of [[walls[1], 4.9, 1.95, .34, .44, .5], [walls[2], 3.3, 2.05, .40, .30, .6]]) up(() => along(k, ...w, () => peeling(k, x, y, a, b, { long })));
  // the door at the end: its frame, in a wall that something has been spinning against for a long time
  k.at({ y: U, z: END - F }, () => { lined(k, WIDE, HIGH); k.at({ z: F }, () => trimmed(k, WIDE, HIGH, { tone: .9 })); k.at({ turn: PI, z: -F }, () => trimmed(k, WIDE, HIGH, { tone: .7 })); });
  for (const [a, b, c, s] of [[[-W, top - .02, END + .02], [-W + .78, top - .03, END + .02], [-W + .02, top - .75, END + .30], 1.3], [[W, top - .02, END + .02], [W - .6, top - .02, END + .02], [W - .02, top - .9, END + .22], 1.3], [[-WIDE / 2 - .04, U + HIGH + .08, END + .05], [-.02, U + HIGH + .10, END + .05], [-WIDE / 2 - .02, U + 1.72, END + .05], .8], [[WIDE / 2 + .06, U + HIGH + .05, END + .05], [.20, U + HIGH + .10, END + .05], [WIDE / 2 + .04, U + 1.75, END + .05], .9], [[W, U + .9, END + .03], [W - .42, U + .05, END + .10], [W - .03, U + .05, END + .5], .8], [[-S, top - .1, HEAD + .1], [-S + .5, top - .1, HEAD + .1], [-S, top - .8, HEAD + .5], 1]]) cobweb(k, a, b, c, { size: s });
  shop.group.add(k.build(shop.of, { name: "landing" }));
  // and where the stairs were, the second time
  const blind = grouped(shop, "no stairs", 741, (g) => g.at({ y: U }, () => along(g, C, D, (long) => papered(g, long, { high: H, rail: 2.24, seed: 39, wet: .9, woodTone: .92 })))), last = picture(shop, { name: "frame-a", wall: [C, D], x: W, y: U + 1.60, size: 1.05, roll: -.02, show: "away" });
  // what is behind the door at the end: only the light of a torch has to know how far it goes, and only while that door is open
  const beyond = nest(shop, U, END - F), way = [-WIDE / 2, WIDE / 2, U, U + HIGH, END, END], hands = {
    lamps, frames, blind, last, nest: beyond, boxes: [[-S, S, 0, top, HEAD, -F], [-W, W, U, top, END, HEAD], way, [-NEST.half, NEST.half, U, U + NEST.high, END - F - NEST.deep, END - 2 * F]], back: [1, .74, .58], U, through(open) { way[4] = open ? END - 2 * F : END; },
    dress(visit) { blind.visible = last.g.visible = visit > 1; frames[0].show(visit > 1 ? "scratched" : "lodger"); frames[1].show(visit > 1 ? "lawn2" : "lawn3"); },
  }; hands.dress(shop.visit ?? 1); return hands;
}

// ---- the room with the window -----------------------------------------------------------------------------------
// A bed, its head to -z: all of it but what lies on it.
export function bedstead(k, { w = 1.34, l = 2.04, m = "walnut", tone = 1 } = {}) {
  for (const s of [-1, 1]) {
    k.at({ x: s * (w / 2 + .03), z: -l / 2 }, () => k.turned(m, [[.034, 0], [.040, .05], [.026, .08], [.036, .16], [.036, .60], [.044, .64], [.030, .70], [.040, .96], [.030, 1.22], [.046, 1.26], [.034, 1.31], [.052, 1.38], [.030, 1.44], [0, 1.46]], { sides: 14, tone })); k.at({ x: s * (w / 2 + .03), z: l / 2 }, () => k.turned(m, [[.034, 0], [.040, .05], [.026, .08], [.036, .16], [.036, .56], [.046, .60], [.030, .66], [.046, .75], [.030, .81], [0, .83]], { sides: 14, tone }));
    k.board(m, s * (w / 2 + .02), .34, 0, .036, .20, l - .06, { along: 2, tone: tone * .9, worn: .006 });
  }
  k.board(m, 0, .80, -l / 2, w, .78, .028, { tone: tone * .9, worn: .006 }); k.board(m, 0, 1.21, -l / 2, w + .02, .07, .05, { tone: tone * 1.1, worn: .016 }); k.board(m, 0, .52, l / 2, w, .32, .028, { tone: tone * .9, worn: .006 }); k.board(m, 0, .69, l / 2, w + .02, .05, .046, { tone: tone * 1.1, worn: .016 });
  for (const [x0, x1] of [[-w / 2 + .05, -.03], [.03, w / 2 - .05]]) { k.at({ z: -l / 2 + .014 }, () => raised(k, m, x0, x1, .58, 1.12, { tone: tone * .95, wide: .03 })); k.at({ z: l / 2 + .014 }, () => raised(k, m, x0, x1, .40, .64, { tone: tone * .95, wide: .025 })); }
}
// What is spread over it, hanging down at the sides; `lump(x, z)` is whatever is under it.
export function spread(k, { m = "linen", w = 1.34, from = -.52, to = 1.0, y = .60, over = .30, tone = 1, per = .9, lump = () => 0, seed = 1 } = {}) {
  const edge = w / 2 + .03; k.sheet(m, 46, 46, (u, v) => { const a = (u - .5) * 2 * (edge + over), z = lerp(from, to, v), s = Math.sign(a), d = Math.max(0, Math.abs(a) - edge), soft = .05, x = Math.min(Math.abs(a), edge), down = d > 0 ? d - soft * (1 - Math.exp(-d / soft)) : 0, fold = .016 * Math.sin(z * 19 + seed + 2 * rough(z * 2, seed)) * smooth(0, .2, d), crease = .006 * rough(a * 9 + seed, z * 7) + .010 * rough(a * 3.1, z * 2.7 + seed); return [s * (x + .034 * (1 - Math.exp(-d / .03)) + fold), y + lump(a, z) * (1 - smooth(edge - .12, edge, Math.abs(a))) + crease * (1 - smooth(0, .1, d)) - down, z]; }, { tone, flip: true, fit: (u, v) => [(u - .5) * (w + 2 * over) * per, lerp(from, to, v) * per], shade: (u, v) => { const a = Math.abs(u - .5) * 2 * (edge + over); return 1 - .45 * smooth(edge, edge + over, a); } });
}
export const pillow = (k, x, y, z, { m = "linen", w = .30, l = .20, h = .10, tone = 1, turn = 0, dent = 0 } = {}) => k.at({ x, y, z, turn }, () => k.sheet(m, 16, 12, (u, v) => { const p = u * 2 - 1, q = v * 2 - 1, g = (1 - p ** 4) * (1 - q ** 4); return [p * w * (1 - .10 * q * q), g ** .7 * h * (1 - dent * Math.exp(-(p * p + q * q) * 4)) + .004 * rough(p * 5, q * 5), q * l * (1 - .12 * p * p)]; }, { tone, flip: true, per: 1.2, shade: (u, v) => .6 + .4 * Math.min(1, 4 * Math.min(u, 1 - u, v, 1 - v)) }));

export const ROOM = Object.freeze({ bay: 1.6, seam: -3.2, half: 1.95, high: 2.7, far: -6.2, window: Object.freeze({ x: -.55, y: .70, w: 1.30, h: 1.78 }) });
export function bedroom(shop) {
  const { bay: BAY, seam: SEAM, half: W, high: H, far: FAR, window: win } = ROOM, k = createKit({ seed: 760 }), paper = { high: H, per: 1.25, rail: 2.24, wet: .35, woodTone: .85, tone: [.62, 1.02, .98] }, sky = { value: 1 }, UNDER = .625, { wardrobe, models } = shop;
  const over = { up: false, per: UNDER, tone: [.70, .70, .66] }, edges = skirted(-W, W, -99, 99, .5), boards = { per: UNDER, tone: .85 }, rugged = (g, z0, z1, dark = 1) => { g.sheet("carpet", 10, Math.ceil((z1 - z0) / .2), (u, v) => { const x = (u - .5) * 1.6, z = lerp(z0, z1, v); return [x, .010 + .002 * Math.sin(z * PI / BAY * 4) * Math.cos(x * 5), z]; }, { tone: [.62 * dark, .72 * dark, .80 * dark], flip: true, fit: (u, v) => [u, lerp(z0, z1, v) / BAY] }); for (const e of [-1, 1]) g.sheet("carpet", 1, 1, (u, v) => [e * (.8 + .006 * u), .010 * (1 - u), lerp(z0, z1, v)], { tone: .3, flip: e < 0 ? false : true, fit: (u, v) => [.01, lerp(z0, z1, v) / BAY] }); };
  // --- the half with the window
  const a = [-W, FAR], b = [W, FAR], low = skirted(-W, W, FAR, 99, .5); const shine = { value: .05 }; wardrobe.own("clear", () => shop.glass({ tint: 0x6f8a90, least: .03, shine })); wardrobe.glow("window sky", { level: sky, still: true });
  along(k, [-W, SEAM], a, (long) => papered(k, long, { ...paper, ends: [0, 1] })); along(k, b, [W, SEAM], (long) => papered(k, long, { ...paper, ends: [1, 0] })); along(k, a, b, (long) => papered(k, long, { ...paper, holes: [win].map((o) => ({ ...o, x: W + o.x })) }));
  flat(k, "floor", -W, W, FAR, SEAM, 0, { ...boards, shade: low }); flat(k, "plaster", -W, W, FAR, SEAM, H, { ...over, shade: low }); rugged(k, FAR + 1.0, SEAM);
  along(k, a, b, () => casement(k, W + win.x, win.y, win.w, win.h, { glass: "clear", light: 1, panes: [2, 3], tone: .7, shield: 1.6, curtains: { m: "rags", top: 2.56, tone: [.50, .46, .40], out: .11, seed: 5 } }));
  // what there is outside: night, and the tops of some trees a good way down
  k.sheet("glow window sky", 12, 10, (u, v) => [lerp(-4, 3.2, u), lerp(-1, 4.2, v), FAR - 2.6], { tone: [.030, .046, .080], shade: (u, v) => (.25 + .75 * smooth(.1, .75, v)) * (.75 + .25 * rough(u * 5, v * 4)) }); for (let i = 0; i < 9; i++) { const x = lerp(-3, 2.2, k.r()), h = .5 + .9 * k.r(); k.tube("bark", [[x, -1, FAR - 2.3], [x + .1 * k.r(), h * .5, FAR - 2.3], [x + .3 * (k.r() - .5), h, FAR - 2.3]], (t) => .03 * (1 - .9 * t), { sides: 4, tone: .05, caps: false }); for (let j = 0; j < 5; j++) { const y = h * (.3 + .6 * k.r()), s = k.r() < .5 ? -1 : 1; k.tube("bark", [[x + .05, y, FAR - 2.3], [x + s * .2, y + .12, FAR - 2.3], [x + s * (.3 + .2 * k.r()), y + .30, FAR - 2.3]], (t) => .010 * (1 - .9 * t), { sides: 3, tone: .05, caps: false }); } }
  // the bed, the wardrobe, and a light beside the bed
  const BED = { x: W - .78, z: FAR + 1.06 }; k.at(BED, () => { bedstead(k, { tone: .9 }); pillow(k, -.31, .58, -.76, { tone: [.95, .92, .84], turn: .05, dent: .5 }); pillow(k, .32, .58, -.74, { tone: [.95, .92, .84], turn: -.06 }); k.sheet("linen", 12, 10, (u, v) => [(u - .5) * 1.34, .585 + .004 * rough(u * 9, v * 5), lerp(-1.0, .2, v)], { tone: [.80, .77, .70], flip: true, per: .9 }); });
  const stand = { x: .36, z: FAR + .30 }; k.at({ x: stand.x, z: stand.z }, () => { k.board("walnut", 0, .70, 0, .40, .024, .34, { worn: .012, tone: 1 }); k.board("walnut", 0, .60, 0, .34, .16, .28, { worn: .004, tone: .85 }); k.at({ y: .60, z: .145, lean: PI / 2 }, () => k.turned("brass", [[.014, 0], [.010, .010], [.016, .020], [0, .026]], { sides: 12, tone: .7 })); for (const x of [-1, 1]) for (const z of [-1, 1]) k.at({ x: x * .155, z: z * .125 }, () => k.turned("walnut", [[.012, 0], [.016, .10], [.012, .14], [.020, .52], [.020, .56]], { sides: 8, tone: .9 })); }); const candle = candles(shop, k, stand.x, .712, stand.z, [[0, 0, .11, .012]], { level: .30 });
  const press = stood(shop, "cabinet", -W + .43, 0, -4.06, { turn: PI / 2, size: .9 }), over_ = picture(shop, { name: "frame-b", wall: [b, [W, SEAM]], x: 1.05, y: 1.62, size: 1, roll: .03, show: "lawn4" });
  cobweb(k, [-W, H - .02, FAR + .02], [-W + .6, H - .02, FAR + .02], [-W + .02, H - .7, FAR + .4], { size: 1.1 }); cobweb(k, [W, H - .02, FAR + .02], [W - .5, H - .02, FAR + .02], [W - .02, H - .6, FAR + .4], { size: 1 }); shop.group.add(k.build(shop.of, { name: "bedroom" }));
  // somebody is in the bed. Or nobody is
  const sleeper = (x, z) => .17 * Math.exp(-(((x + .06) / .19) ** 4)) * smooth(-.52, -.38, z) * (1 - smooth(.70, .96, z)) * (1 - .35 * Math.exp(-(((z - .25) / .16) ** 2))) + .05 * Math.exp(-(((x + .05) / .13) ** 2) - ((z - .86) / .10) ** 2), cover = (lump, seed, name) => { const g = grouped(shop, name, seed, (q) => spread(q, { tone: [.42, .36, .34], lump, seed })); g.position.set(BED.x, 0, BED.z); return g; }, taken = cover(sleeper, 764, "somebody in the bed"), empty = cover(() => 0, 765, "nobody in the bed"); empty.visible = false;
  const moon = shop.desk.beam({ group: shop.group, at: [win.x - 1.5, 4.7, FAR - 5.6], look: [win.x + .95, 0, FAR + 2.4], wide: 17, soft: .3, colour: [.50, .68, 1.0], level: 120, shadow: true });

  // --- the half with the door. One bay of it, in its own space from the window towards the door
  const one = createKit({ seed: 761 }), lampAt = { y: 1.74, z: .8, out: .17 }; wardrobe.glow("bay lamp", { level: { value: 1 }, soft: .5 }); let flame = null;
  along(one, [W, 0], [W, BAY], (long) => { papered(one, long, { ...paper, wet: 0, ends: [0, 0] }); }); along(one, [-W, BAY], [-W, 0], (long) => papered(one, long, { ...paper, wet: 0, ends: [0, 0] })); flat(one, "floor", -W, W, 0, BAY, 0, { ...boards, shade: edges }); flat(one, "plaster", -W, W, 0, BAY, H, { ...over, shade: edges }); rugged(one, 0, BAY); for (const [p, q] of [[[W, 0], [W, BAY]], [[-W, BAY], [-W, 0]]]) along(one, p, q, () => { flame = bracket(one, BAY / 2, lampAt.y, { light: [0, 0, 0], out: lampAt.out }); });
  const whole = one.build(shop.of, { name: "a bay" }), hang = picture(shop, { name: "frame-a", wall: [[-W, BAY], [-W, 0]], x: BAY - .02, y: 1.60, size: .9, show: "chair" }), seat = stood(shop, "chair", W - .24, 0, .02, { turn: -PI / 2, size: .60 }); shop.group.remove(hang.g, seat);
  // its two lamps, and the light each of them throws on the wall behind it, for those too far off to have a light of their own
  const beads = createKit({ seed: 762 }), halos = createKit({ seed: 763 }); wardrobe.own("glow halo", () => pool({ value: 1 }));
  for (const [p, q] of [[[W, 0], [W, BAY]], [[-W, BAY], [-W, 0]]]) { along(beads, p, q, () => beads.at({ x: BAY / 2, y: flame.y - .062, z: flame.z }, () => { const P = [[.030, .012], [.040, .020], [.052, .040], [.058, .064], [.056, .088], [.055, .104], [.064, .122], [.074, .134]], n = P.length - 1; beads.sheet("glow bay lamp", 20, n, (u, v) => { const o = v * n, i = Math.min(n - 1, Math.floor(o)), t = o - i, w = u * 2 * PI, r = lerp(P[i][0], P[i + 1][0], t) * (1 + .045 * Math.sin(w * 8) * smooth(.62, 1, v)); return [Math.cos(w) * r, lerp(P[i][1], P[i + 1][1], t), Math.sin(w) * r]; }, { tone: [1.9, 1.24, .60], flip: true, shade: (u, v) => .35 + .75 * Math.exp(-(((v - .42) / .30) ** 2)) }); })); along(halos, p, q, () => halos.sheet("glow halo", 12, 14, (u, v) => [(u - .5) * 1.5 + BAY / 2, lerp(.98, H - .2, v), .012], { tone: [1, .58, .26], shade: (u, v) => { const x = (u - .5) * 1.5, y = lerp(.98, H - .2, v) - flame.y - .05, d = Math.hypot(x, y); return (1 / (1 + (d / .22) ** 2)) * (1 - smooth(.45, .74, d)) * (1 - smooth(.5, .75, Math.abs(x))); } })); }
  const bead = beads.build(shop.of, { name: "lamps" }), halo = halos.build(shop.of, { name: "on the wall" }), lit = (source, make) => { const g = source.clone(), m = make(); g.traverse((o) => { if (o.isMesh) { o.material = m; o.userData.casts = false; } }); return [g, m]; };
  const NEAR = 8, FAROFF = 26, lamp = (parent) => { const shine = { value: 0 }, [g] = lit(bead, () => wardrobe.glow(`bay lamp ${count}`, { level: shine, soft: .5 })), glow = { value: 0 }, [h] = lit(halo, () => pool(glow)); count++; parent.add(g, h); return { shine, glow }; }; let count = 0;
  const near = Array.from({ length: NEAR }, () => { const g = new THREE.Group(); g.add(whole.clone(), hang.g.clone(), seat.clone()); shop.group.add(g); return { g, ...lamp(g) }; }), off = Array.from({ length: FAROFF }, () => { const g = new THREE.Group(); shop.group.add(g); g.visible = false; return { g, ...lamp(g) }; });
  // further off than that it is only walls
  const LONG = 56, tube = grouped(shop, "the rest of the room", 766, (g) => { const walls = { per: 1.25, tone: paper.tone, step: 2, shade: () => .9 }; for (const [p, q] of [[[W, 0], [W, LONG]], [[-W, LONG], [-W, 0]]]) along(g, p, q, (long) => { hung(g, "damask", long, .9, H, [], walls); g.sheet("walnut", 28, 1, (u, v) => [u * long, v * .9, .01], { tone: .55 }); g.sheet("walnut", 28, 1, (u, v) => [u * long, .9 + .05 * v, .03], { tone: .8 }); g.sheet("plaster", 28, 1, (u, v) => [u * long, H - .14 + .14 * v, .01 + .09 * v], { tone: .4 }); }); flat(g, "floor", -W, W, 0, LONG, 0, { ...boards, step: 2, shade: edges }); flat(g, "plaster", -W, W, 0, LONG, H, { ...over, step: 2, shade: edges }); rugged(g, 0, LONG); }); tube.visible = false;
  // the wall with the door in it; and behind the door, if it should have gone off somewhere, only light
  const end = new THREE.Group(), beyond = { value: 0 }, spilt = { value: 0 }; end.name = "the wall with the door"; shop.group.add(end); wardrobe.glow("beyond", { level: beyond, still: true }); wardrobe.own("glow spill", () => pool(spilt)); grouped(shop, "door wall", 767, (g) => along(g, [W, -F], [-W, -F], (long) => papered(g, long, { ...paper, holes: [{ x: W, ...GAP }] })), end);
  const light = grouped(shop, "what is behind the door", 768, (g) => {
    const warm = [1.5, .84, .40]; g.sheet("glow beyond", 10, 16, (u, v) => [(.5 - u) * 1.02, v * 2.14, F + .30], { tone: warm, shade: (u, v) => .16 + .84 * Math.exp(-(((u - .5) / .30) ** 2) - ((v - .58) / .34) ** 2) }); for (const q of [-1, 1]) g.sheet("glow beyond", 1, 8, (u, v) => [q * .50, v * 2.14, lerp(F, F + .30, q > 0 ? u : 1 - u)], { tone: warm, shade: () => .30 }); g.sheet("glow beyond", 4, 1, (u, v) => [(u - .5) * 1.02, 2.13, lerp(F, F + .30, v)], { tone: warm, shade: () => .25 }); g.sheet("glow beyond", 4, 1, (u, v) => [(u - .5) * 1.02, .004, lerp(F, F + .30, v)], { tone: warm, flip: true, shade: () => .45 });
    // and as much of it as comes out on to the floor, and up the walls a little way
    g.sheet("glow spill", 12, 16, (u, v) => [(u - .5) * lerp(.92, 2.6, v), .016, lerp(-F, -3.2, v)], { tone: [1, .56, .27], flip: true, shade: (u, v) => (1 - smooth(.28, .5, Math.abs(u - .5))) * Math.exp(-2.6 * v) * .8 }); for (const q of [-1, 1]) g.sheet("glow spill", 8, 8, (u, v) => [q * (W - .03), v * 1.9, lerp(-F - .9, -3.9, u)], { tone: [1, .56, .27], shade: (u, v) => .16 * Math.sin(u * PI) * Math.exp(-2.2 * v) });
  }, end); light.visible = false;
  // four lights that can be seen by, and they go wherever you are
  const hops = Array.from({ length: 4 }, (_, i) => wick(shop, V(0, 1.95, SEAM + (i + .5) * BAY), { level: 1, high: .07, wide: .024, reach: 16, seed: i * .31, flames: [V(), V()] }));

  const box = [-W, W, 0, H, FAR, -F], room = {
    window: win, sky, moon, candle, press, painting: over_, sleeper: taken, empty, bays: near, end, beyond, spilt, shine, hops, tube, boxes: [box], back: [.78, .84, .92], grown: 0, small: 1,
    // How much room there is between you and the door: `grown` metres more than there was. `you` is where you are in it, along z; `lamp(i, z)` how bright the lamps of a bay burn.
    // (from further off than can be seen it is drawn nearer, and as much smaller: `small` is how much, and `eye` where you see it from)
    lay(grown = 0, you = -2.7, level = () => 1, eye = [0, 1.58]) {
      const off_ = grown - F - you; room.small = off_ > 46 ? 46 / off_ : 1; room.grown = grown; end.scale.setScalar(room.small); end.position.set(eye[0] * (1 - room.small), eye[1] * (1 - room.small), you + (grown - you) * room.small); light.visible = beyond.value > .002 || spilt.value > .002; grown = Math.min(grown, you + 46 + F); box[5] = -F + grown; const last = Math.ceil((-SEAM - F + grown) / BAY - .001) - 1, first = Math.max(0, Math.min(last - NEAR + 1, Math.floor((you - SEAM) / BAY) - 2)), z = (i) => SEAM + i * BAY;
      near.forEach((o, j) => { const i = first + j, v = level(i, z(i) + BAY / 2); o.g.visible = i <= last; o.g.position.z = z(i); o.shine.value = 1.0 * v; o.glow.value = .34 * v * smooth(3.5, 7, Math.abs(z(i) + .8 - you)); }); off.forEach((o, j) => { const i = first + NEAR + j, v = level(i, z(i) + BAY / 2); o.g.visible = i <= last; o.g.position.z = z(i); o.shine.value = 1.5 * v; o.glow.value = .34 * v; });
      tube.visible = last >= first + NEAR; tube.position.z = z(first + NEAR);
      // (each light is for the bay a quarter of the way round from it, so that it is dark when it moves on)
      hops.forEach((h, j) => { const at = (you - SEAM) / BAY + .5, i = Math.round((at - j) / 4) * 4 + j, there = i >= 0 && i <= last, far = Math.abs(i + .5 - (you - SEAM) / BAY), v = there ? level(i, z(i) + BAY / 2) * (1 - smooth(1.3, 2.0, far)) : 0; h.lamp.at.set(0, 1.95, z(i) + BAY / 2); h.fires.forEach((f, q) => { f.at.set((q ? 1 : -1) * (W - lampAt.out), lampAt.y + .122, z(i) + BAY / 2); }); h.now(v); });
    },
  }; room.lay(); return room;
}
