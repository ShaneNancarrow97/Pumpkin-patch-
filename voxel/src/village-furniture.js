// Furniture for the village's suppers: chairs that stand at any angle, tables under cloths and laid with food, paper
// lanterns, and the garden pavilion on the Lantern Commons. Sizes are in the writer's own units, z towards the front.
import { vary } from "./voxels.js";
import { strut, hipRoof } from "./village-roofs.js";
import { hang, curtain, GILT } from "./village-canvas.js";
import { C, shade, lantern, pumpkin, mothRelief, cartWheel, onWall, flower, fern } from "./village-models.js";

const LINEN = 0xe6d9c0, BRASS = 0xc9973f, SILVER = 0xb9bcc6, CORD = 0x2a2430, FLAME = 0xffc46a;
export const PAPER = Object.freeze([0xc4742e, 0x9560b4, 0xc99a44, 0x5b978e, 0xb8566a]);
const pick = (list, r) => list[(r() * list.length) | 0];
const board = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);

// A writer turned any way round (`yaw`, as a mesh's rotation.y): its boxes become whole slabs. Its lights stay square to
// the writer, unless they are `glazed`: windows, which turn with their wall.
export function turned(f, X, Z, yaw = 0, Y = 0, glazed = false) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), at = (x, z) => [X + x * cs + z * sn, Z - x * sn + z * cs];
  const g = {
    block(x, y, z, w, h, d, c, glow) { const [a, b] = at(x, z); if (!f.slab || (glow && !glazed)) f.block(a, Y + y, b, w, h, d, c, glow); else f.slab(a, Y + y + h / 2, b, w, h, d, c, glow ? { yaw, glow } : { yaw, whole: true }); return g; },
    slab: f.slab && ((x, y, z, w, h, d, c, o = {}) => { const [a, b] = at(x, z); f.slab(a, Y + y, b, w, h, d, c, { ...o, yaw: (o.yaw ?? 0) + yaw }); return g; }),
    sheet: f.sheet && ((corners, c, o) => { f.sheet(corners.map(([x, y, z, loose]) => { const [a, b] = at(x, z); return [a, Y + y, b, loose]; }), c, o); return g; }),
    grow: f.grow && ((kind, x, z, o = {}) => { const [a, b] = at(x, z); f.grow(kind, a, b, { ...o, y: (o.y ?? 0) + Y, turn: (o.turn ?? 0) + yaw }); return g; }),
  };
  return g;
}

// ---- To sit on -------------------------------------------------------------------------------------------------------
// A turned chair with a cushion, looking the way `yaw` does; its back is behind it.
export function chair(f0, x, z, { yaw = 0, y = 0, wood = 0x6a4430, cushion = 0x8a2f48, knob = GILT } = {}) {
  const f = turned(f0, x, z, yaw, y), dark = shade(wood, .78), at = (h) => -.185 - (h - .44) * .15;
  for (const s of [-1, 1]) {
    f.block(s * .19, 0, .18, .055, .42, .055, wood); f.block(s * .19, .17, 0, .035, .035, .36, dark);
    strut(f, [s * .2, 0, -.245], [s * .19, .44, -.185], .055, wood); strut(f, [s * .19, .44, -.185], [s * .175, 1.0, at(1)], .05, wood);
    f.block(s * .175, .99, at(1), .07, .07, .07, knob);
  }
  f.block(0, .24, .18, .36, .035, .035, dark); f.block(0, .41, 0, .48, .05, .47, wood);
  if (cushion !== null) { f.block(0, .46, .015, .42, .045, .4, cushion); f.block(0, .5, .015, .34, .03, .32, shade(cushion, 1.18)); }
  // The back: a crest that rises to its middle, a rail, and three slats between them.
  for (const s of [-1, 1]) board(f, s * .09, .955, at(.955), .2, .09, .045, wood, { roll: -s * .22 }); f.block(0, .955, at(.955), .1, .07, .06, knob);
  board(f, 0, .6, at(.6), .34, .06, .04, wood); for (const s of [-1, 0, 1]) strut(f, [s * .095, .6, at(.6)], [s * .1, .93, at(.93)], .04, dark);
}
// A plank bench on two shaped ends, with cushions if anyone is expected.
export function plankBench(f0, x, z, { long = 2, yaw = 0, y = 0, wood = C.wood, cushion = null, high = .42, r = () => .5 } = {}) {
  const f = turned(f0, x, z, yaw, y), dark = shade(wood, .76);
  for (const s of [-1, 1]) { const e = s * (long / 2 - .26); f.block(e, .06, 0, .09, high - .1, .24, dark); f.block(e, 0, 0, .13, .07, .42, dark); f.block(e, high - .1, 0, .11, .06, .36, dark); strut(f, [e - s * .05, .12, 0], [e - s * .36, high - .06, 0], .06, dark); }
  f.block(0, .16, 0, long - .5, .05, .07, dark); for (const s of [-1, 1]) f.block(0, high - .04, s * .095, long, .06, .175, vary(wood, .07, r));
  if (cushion !== null) { const n = Math.max(1, Math.round(long / .72)); for (let i = 0; i < n; i++) { const c = (i + .5 - n / 2) * long / n; f.block(c, high + .02, 0, long / n - .07, .05, .34, i % 2 ? shade(cushion, .82) : cushion); f.block(c, high + .065, 0, long / n - .15, .025, .26, shade(cushion, i % 2 ? .95 : 1.16)); } }
}

// ---- Tables ----------------------------------------------------------------------------------------------------------
// A cloth over a table w by d (or round, R across its half): it falls from the edge in folds, lowest at the corners,
// and is hemmed in `hem`.
export function tableCloth(f, { x = 0, y, z = 0, w, d, R = 0, drop = .3, colour = LINEN, hem = null, fold = .17, thin = .12 }) {
  const edge = [];
  if (R) { const n = 2 * Math.round(Math.PI * R / fold); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; edge.push([Math.sin(a) * R, Math.cos(a) * R, Math.sin(a), Math.cos(a), i % 2 ? .1 : 0]); } }
  else for (const [ax, az, bx, bz, nx, nz] of [[-w / 2, d / 2, w / 2, d / 2, 0, 1], [w / 2, d / 2, w / 2, -d / 2, 1, 0], [w / 2, -d / 2, -w / 2, -d / 2, 0, -1], [-w / 2, -d / 2, -w / 2, d / 2, -1, 0]]) {
    const n = 2 * Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / fold / 2)), [px, pz] = [Math.sign(ax), Math.sign(az)];
    for (let i = 0; i < n; i++) edge.push(i ? [ax + (bx - ax) * i / n, az + (bz - az) * i / n, nx, nz, i === 1 || i === n - 1 ? .14 : 0] : [ax, az, px * .7, pz * .7, .42]);
  }
  const n = edge.length, at = (i, t) => { const [a, b, nx, nz, low] = edge[i % n], out = (.025 + (i % 2 ? .075 : .01)) * t + .01; return [x + a + nx * out, y - drop * (1 + low) * t, z + b + nz * out, t * .35]; };
  if (R) for (let i = 0; i < n; i += 2) hang(f, [at(i, 0), at(i + 1, 0), at(i + 2, 0), [x, y, z]], colour, { thin, at: [i * .2, 0] }); else hang(f, [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], colour, { thin, at: [0, 0] });
  for (let i = 0; i < n; i++) {
    const c = shade(colour, i % 2 ? .84 : 1.02), t = hem === null ? 1 : .78; hang(f, [at(i, t), at(i + 1, t), at(i + 1, 0), at(i, 0)], c, { thin, at: [i * fold, 0] });
    if (hem !== null) hang(f, [at(i, 1), at(i + 1, 1), at(i + 1, t), at(i, t)], shade(hem, i % 2 ? .84 : 1.02), { thin, at: [i * fold, drop * t] });
  }
}
export function candle(f, x, y, z, high = .2, k = 1) { f.block(x, y, z, .11 * k, .025 * k, .11 * k, BRASS); f.block(x, y + .02 * k, z, .05 * k, high * k, .05 * k, 0xf0e4cc); f.block(x, y + (.02 + high) * k, z, .035 * k, .07 * k, .035 * k, FLAME, true); }
export function candelabrum(f, x, y, z, k = 1) {
  f.block(x, y, z, .2 * k, .03 * k, .2 * k, BRASS); f.block(x, y + .03 * k, z, .1 * k, .04 * k, .1 * k, shade(BRASS, 1.15)); f.block(x, y + .06 * k, z, .035 * k, .4 * k, .035 * k, BRASS); f.block(x, y + .2 * k, z, .07 * k, .05 * k, .07 * k, shade(BRASS, 1.15));
  for (const s of [-1, 1]) { strut(f, [x, y + .26 * k, z], [x + s * .11 * k, y + .22 * k, z], .03 * k, BRASS); strut(f, [x + s * .11 * k, y + .22 * k, z], [x + s * .18 * k, y + .34 * k, z], .03 * k, BRASS); candle(f, x + s * .18 * k, y + .34 * k, z, .15, k * .85); }
  candle(f, x, y + .45 * k, z, .16, k * .85);
}
// One place: a plate and what is on it, a knife and fork, a folded napkin and a glass, for someone sitting at +z.
const DISHES = [
  (f, y, r) => { f.block(-.02, y, 0, .1, .05, .08, 0xb8682e); f.block(.05, y, .03, .05, .035, .05, 0xe08a34); f.block(.04, y, -.04, .06, .03, .05, 0x5d8a3e); },
  (f, y) => { board(f, 0, y + .025, 0, .13, .045, .09, 0xd9a05a, { yaw: .5 }); f.block(-.005, y + .046, 0, .05, .02, .05, 0xf0dcb4); },
  (f, y) => { f.block(0, y, 0, .13, .04, .13, 0xe9ddc6); f.block(0, y + .036, 0, .1, .012, .1, 0xd06a24); f.block(.015, y + .046, .01, .03, .01, .03, 0xf3e6c8); },
];
function place(f0, x, y, z, yaw, r, { napkin, wine = 0x6e1f3a, dish }) {
  const f = turned(f0, x, z, yaw, y), plate = 0xeee6d6;
  f.block(0, 0, 0, .26, .012, .14, plate); f.block(0, 0, 0, .14, .015, .26, plate); f.block(0, 0, 0, .2, .018, .2, plate); f.block(0, .018, 0, .15, .006, .15, shade(plate, .88)); DISHES[dish % DISHES.length](f, .024, r);
  f.block(.18, 0, .01, .02, .012, .2, SILVER); f.block(-.17, 0, .01, .02, .012, .2, SILVER); f.block(-.235, 0, .01, .08, .016, .19, napkin); f.block(-.235, .016, -.03, .06, .012, .09, shade(napkin, 1.2));
  f.block(.21, 0, -.17, .08, .012, .08, 0xcfd6e0); f.block(.21, .012, -.17, .018, .07, .018, 0xcfd6e0); f.block(.21, .08, -.17, .085, .09, .085, wine); f.block(.21, .165, -.17, .09, .014, .09, 0xdfe6ee);
}
const loaf = (f, x, y, z, yaw) => { board(f, x, y + .055, z, .34, .11, .15, 0xb97a3c, { yaw }); for (const s of [-1, 0, 1]) board(f, x + Math.cos(yaw) * s * .1, y + .114, z - Math.sin(yaw) * s * .1, .035, .012, .12, 0xe4bd84, { yaw: yaw + .3 }); };
const pie = (f, x, y, z, k = 1) => { f.block(x, y, z, .34 * k, .07, .2 * k, 0x9c5a2c); f.block(x, y, z, .2 * k, .07, .34 * k, 0x9c5a2c); f.block(x, y, z, .28 * k, .08, .28 * k, 0xc98a48); for (const s of [-1, 1]) { f.block(x + s * .06 * k, y + .08, z, .03, .012, .26 * k, 0xe6b878); f.block(x, y + .082, z + s * .06 * k, .26 * k, .012, .03, 0xe6b878); } };
const bottle = (f, x, y, z, c) => { f.block(x, y, z, .1, .2, .1, c); f.block(x, y + .2, z, .06, .04, .06, c); f.block(x, y + .24, z, .035, .09, .035, c); f.block(x, y + .32, z, .042, .03, .042, 0xc9a25f); f.block(x, y + .07, z, .104, .08, .104, 0xe9dcc0); };
const fruitBowl = (f, x, y, z, r) => { f.block(x, y, z, .14, .05, .14, BRASS); f.block(x, y + .05, z, .34, .06, .34, shade(BRASS, 1.1)); for (let i = 0; i < 8; i++) { const a = i * 2.4, q = i < 5 ? .1 : .03; f.block(x + Math.cos(a) * q, y + .1 + (i < 5 ? 0 : .08), z + Math.sin(a) * q, .1, .1, .1, pick([0xa8172c, 0xc2432e, 0x7a9a3a, 0xd9a441, 0x5a2a5a], r)); } };
// What runs down the middle: a great pumpkin among leaves, a candelabrum either side of it, then pies, loaves and wine.
function feast(f, r, x, y, z, w, d) {
  pumpkin(f, x, z, Math.min(.3, d * .24), r, "gold", y); for (const s of [-1, 1]) { pumpkin(f, x + s * .27, z + s * .08, .15, r, s > 0 ? "white" : "orange", y); for (let i = 0; i < 3; i++) board(f, x + s * (.2 + i * .1), y + .012, z - s * (.12 - i * .05), .13, .012, .07, [0xa8502c, 0xc98a3a, 0x7a3a2a][i], { yaw: i * .9 + s }); }
  const at = w / 2 - .34, spots = [[.52, 0], [.86, 1], [1.2, 2], [1.55, 3], [1.9, 1]].filter(([q]) => q < at);
  for (const s of [-1, 1]) for (const [q, what] of spots) { const X = x + s * q, k = (what + (s > 0 ? 1 : 0)) % 4; if (q === .52) candelabrum(f, X, y, z, .95); else if (k === 0) loaf(f, X, y, z, .4 * s); else if (k === 1) pie(f, X, y, z, .9); else if (k === 2) { bottle(f, X - .06, y, z + .05, 0x2f5a48); bottle(f, X + .08, y, z - .06, 0x5a2440); } else fruitBowl(f, X, y, z, r); }
}
// A table laid for supper, its long sides facing +z and -z, `places` down each. Chairs or benches are the caller's.
export function supperTable(f, r, { x = 0, z = 0, w = 3.3, d = 1.15, high = .74, cloth = LINEN, hem = 0x7a2b48, runner = 0x6a2f58, places = 3, napkin = 0x8a2f48, drop = .3 } = {}) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const a = x + sx * (w / 2 - .17), b = z + sz * (d / 2 - .17); f.block(a, 0, b, .11, high - .06, .11, C.timber); f.block(a, .08, b, .15, .09, .15, C.wood); }
  f.block(x, high - .08, z, w - .05, .08, d - .05, C.wood); const top = high + .012; tableCloth(f, { x, y: top, z, w, d, drop, colour: cloth, hem });
  // The runner lies along it and hangs at both ends, fringed in gilt.
  if (runner !== null) {
    const a = w / 2 + .02, q = d * .19, low = top - drop * .82; hang(f, [[x - a, top + .008, z + q], [x + a, top + .008, z + q], [x + a, top + .008, z - q], [x - a, top + .008, z - q]], runner, { at: [3, 0] });
    for (const s of [-1, 1]) { const X = x + s * a, o = X + s * .11; hang(f, s > 0 ? [[o, low, z + q], [o, low, z - q], [X, top + .008, z - q], [X, top + .008, z + q]] : [[o, low, z - q], [o, low, z + q], [X, top + .008, z + q], [X, top + .008, z - q]], runner, { at: [3, .5] }); f.block(o, low - .05, z, .03, .06, q * 2, GILT); for (const e of [-1, 1]) f.block(x, top + .009, z + e * q, w, .006, .025, GILT); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < places; i++) place(f, x + (i - (places - 1) / 2) * (w - .75) / Math.max(1, places - 1), top + .004, z + s * (d / 2 - .19), s > 0 ? 0 : Math.PI, r, { napkin, dish: i + (s > 0 ? 0 : 2) });
  feast(f, r, x, top + .012, z, w, d);
}
// A little round table for two under its own cloth: a candle in a jar, a jug of flowers, two glasses.
export function cafeTable(f, x, z, r, { R = .5, high = .72, cloth = 0x8a1f34, hem = GILT, drop = .3 } = {}) {
  f.block(x, 0, z, .42, .05, .14, C.iron); f.block(x, 0, z, .14, .05, .42, C.iron); f.block(x, .05, z, .09, high - .1, .09, C.iron); f.block(x, high - .06, z, R * 1.4, .05, R * 1.4, C.wood); tableCloth(f, { x, y: high, z, R, drop, colour: cloth, hem, fold: .15 });
  const y = high + .006; f.block(x, y, z, .13, .02, .13, BRASS); f.block(x, y + .02, z, .06, .13, .06, 0xf0e4cc); f.block(x, y + .15, z, .04, .07, .04, FLAME, true);
  for (const s of [-1, 1]) { const f2 = turned(f, x + s * .27, z + s * .05, .3, y); f2.block(0, 0, 0, .2, .012, .2, 0xeee6d6); f2.block(0, .012, 0, .13, .01, .13, 0xd8ccb6); DISHES[s > 0 ? 1 : 0](f2, .02, r); f.block(x + s * .18, y, z - .2, .07, .012, .07, 0xcfd6e0); f.block(x + s * .18, y + .012, z - .2, .018, .06, .018, 0xcfd6e0); f.block(x + s * .18, y + .07, z - .2, .08, .085, .08, 0x6e1f3a); }
}

// ---- Lanterns and lines ----------------------------------------------------------------------------------------------
// A paper lantern hanging from (x, y, z): a gilt cap, five ribbed tiers of lit paper and a tassel.
export function paperLantern(f, x, y, z, k = 1, colour = PAPER[0], cord = .2) {
  let t = y - cord; if (cord) f.block(x, t, z, .016, cord, .016, CORD);
  t -= .04 * k; f.block(x, t, z, .15 * k, .04 * k, .15 * k, GILT); const deep = [.06, .08, .1, .08, .06], wide = [.22, .31, .35, .31, .22];
  for (let i = 0; i < 5; i++) { t -= deep[i] * k; f.block(x, t, z, wide[i] * k, deep[i] * k, wide[i] * k, shade(colour, i === 2 ? 1.12 : i % 2 ? 1 : .86), true); if (i < 4) f.block(x, t - .004, z, wide[i] * k * .98 + .006, .009, wide[i] * k * .98 + .006, shade(colour, .4)); }
  t -= .035 * k; f.block(x, t, z, .14 * k, .035 * k, .14 * k, GILT); f.block(x, t - .13 * k, z, .035 * k, .13 * k, .035 * k, shade(colour, .8)); f.block(x, t - .03 * k, z, .055 * k, .03 * k, .055 * k, GILT);
}
// Paper lanterns strung from a to b on a sagging line.
export function lanternLine(f, a, b, { n = 5, sag = .4, colours = PAPER, k = 1, from = 0, cord = .1 } = {}) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], m = Math.max(6, n * 2);
  for (let i = 0; i < m; i++) strut(f, at(i / m), at((i + 1) / m), .025, CORD); for (let i = 0; i < n; i++) paperLantern(f, ...at((i + .5) / n), k * (i % 2 ? .84 : 1), colours[(i + from) % colours.length], cord + (i % 2) * .08);
}
// A festival pole: a stone foot, a post wound with ribbon, a gilt collar and a star over it.
export function festivalPole(f, x, z, high, { ribbon = 0x8a2f48, wood = 0x5a3a2c } = {}) {
  f.block(x, 0, z, .5, .14, .5, C.stone[2]); f.block(x, .14, z, .36, .16, .36, C.stone[1]); f.block(x, .3, z, .13, high - .3, .13, wood);
  const n = Math.round((high - .5) / .3); for (let i = 0; i < n; i++) { const h = .45 + i * .3; for (const [dx, dz, yaw] of [[0, .075, 0], [.075, 0, Math.PI / 2], [0, -.075, Math.PI], [-.075, 0, -Math.PI / 2]]) { const q = [0, Math.PI / 2, Math.PI, -Math.PI / 2].indexOf(yaw); board(f, x + dx, h + q * .075, z + dz, .17, .07, .02, ribbon, { yaw, roll: .42 }); } }
  f.block(x, high - .12, z, .24, .08, .24, GILT); f.block(x, high, z, .17, .1, .17, GILT); for (const a of [0, Math.PI / 4]) board(f, x, high + .26, z, .2, .2, .06, 0xe8b85a, { roll: a });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; hang(f, [[x + Math.cos(a) * .3, high - .95 - (i % 2) * .2, z + Math.sin(a) * .3, 1], [x + Math.cos(a + .25) * .3, high - .95 - (i % 2) * .2, z + Math.sin(a + .25) * .3, 1], [x + Math.cos(a + .1) * .1, high - .1, z + Math.sin(a + .1) * .1], [x + Math.cos(a) * .1, high - .1, z + Math.sin(a) * .1]], i % 2 ? ribbon : GILT, { thin: .3 }); }
}

// ---- The pavilion ----------------------------------------------------------------------------------------------------
// Four posts on stone feet under a slate roof with a glazed lantern on top, vines on its back corners, drapes on its
// front ones and a wheel of candles over the table. (px, pz): where the posts stand. `roof` writes what may hide the
// walker, everything from the braces up.
export function pavilion(f, roof, r, { w = 10, d = 8, px = 4.3, pz = 3.35, trellis = 1.3 } = {}) {
  const h = 2.86, wood = 0x7a4f34, dark = 0x54362a, slates = C.slatePlum, gilt = GILT;
  // Its floor: old flags in courses, no two alike, laid nearly level with the grass.
  for (let z = -pz - .3, j = 0; z < pz + .3; j++) { const deep = Math.min(.5 + r() * .22, pz + .34 - z); for (let x = -px - .35 - (j % 2) * .3; x < px + .35;) { const wide = .5 + r() * .55, a = Math.max(x, -px - .35), b = Math.min(x + wide, px + .35); if (b - a > .12) f.block((a + b) / 2, .012, z + deep / 2, b - a - .045, .026 + r() * .014, deep - .045, vary(pick([0x9a948f, 0xa8a099, 0x8c8788, 0xb0a59a], r), .06, r)); x += wide; } z += deep; }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * px, z = sz * pz; f.block(x, 0, z, .52, .2, .52, C.stone[2]); f.block(x, .2, z, .42, .22, .42, C.stone[1]); f.block(x, .42, z, .3, .08, .3, gilt);
    f.block(x, .5, z, .22, h - .5, .22, wood); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) f.block(x + a * .115, .62, z + b * .115, a ? .03 : .1, 1.35, b ? .03 : .1, shade(wood, 1.2)); f.block(x, 2.02, z, .28, .06, .28, gilt); f.block(x, h - .26, z, .3, .1, .3, shade(wood, 1.15)); f.block(x, h - .16, z, .38, .16, .38, wood);
    // Curved braces up to the beams, a pierced frieze between them.
    const brace = (ax, az) => { const at = (t) => { const a = t * Math.PI / 2, q = 1 - Math.cos(a), up = Math.sin(a) * .95; return [x + ax * q * 1.25, h - 1.02 + up, z + az * q * 1.25]; }; for (let i = 0; i < 5; i++) strut(roof, at(i / 5), at((i + 1) / 5), .13, i % 2 ? wood : shade(wood, .92), .15); };
    brace(-sx, 0); brace(0, -sz);
  }
  for (const sz of [-1, 1]) { roof.block(0, h, sz * pz, w - .7, .2, .24, dark); roof.block(0, h + .02, sz * (pz + .13), w - .7, .06, .03, gilt); roof.block(0, h - .36, sz * pz, px * 2 - 2.4, .05, .07, wood); for (let x = -px + 1.3; x <= px - 1.29; x += .26) roof.block(x, h - .32, sz * pz, .045, .32, .05, shade(wood, 1.12)); }
  for (const sx of [-1, 1]) { roof.block(sx * px, h, 0, .24, .2, d - .7, dark); roof.block(sx * (px + .13), h + .02, 0, .03, .06, d - .7, gilt); roof.block(sx * px, h - .36, 0, .07, .05, pz * 2 - 2.4, wood); for (let z = -pz + 1.3; z <= pz - 1.29; z += .26) roof.block(sx * px, h - .32, z, .05, .32, .045, shade(wood, 1.12)); }
  // The great roof stops short round the lantern: a row of lit panes under a roof of its own and a gilt moth.
  const under = h + .22, inset = d / 2 - .72, top = hipRoof(roof, r, { y: under, w, d, rise: 1.72, inset, kick: .26, lift: .2, slates, trim: 0xb98a5a, band: [2, 6], accent: [0x8a5a86, 0x5f4879] }), a = top.hw, b = top.hd, y = top.y - .05;
  roof.block(0, y, 0, a * 2 + .14, .16, b * 2 + .14, dark); roof.block(0, y + .16, 0, a * 2 - .06, .5, b * 2 - .06, 0x2a1a24); roof.block(0, y + .64, 0, a * 2 + .1, .1, b * 2 + .1, dark);
  const panes = (n, long, X, Z, side) => { for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * long / n, q = long / n - .09; if (roof.slab) roof.slab(X + (side ? 0 : s), y + .4, Z + (side ? s : 0), q, .42, .03, 0xe8a552, { yaw: side ? side * Math.PI / 2 : Z > 0 ? 0 : Math.PI, glow: true }); else roof.block(X + (side ? 0 : s), y + .19, Z + (side ? s : 0), side ? .03 : q, .42, side ? q : .03, 0xe8a552, true); } for (let i = 0; i <= n; i++) { const s = (i - n / 2) * long / n; roof.block(X + (side ? 0 : s), y + .14, Z + (side ? s : 0), .07, .52, .07, wood); } };
  for (const s of [-1, 1]) { panes(6, a * 2, 0, s * b, 0); panes(2, b * 2, s * a, 0, s); }
  const cap = hipRoof(roof, r, { y: y + .72, w: a * 2 + .9, d: b * 2 + .9, rise: .78, kick: .24, lift: .12, slates, far: .32, course: .27, trim: 0xb98a5a, band: [1], accent: [0x8a5a86, 0x5f4879] });
  for (const s of [-1, 1]) { const X = s * (a - b); roof.block(X, cap.y - .05, 0, .1, .42, .1, gilt); roof.block(X, cap.y + .3, 0, .17, .15, .17, gilt); } mothRelief(roof, 0, cap.y + .06, 0, .74, 0xe0ba6c);
  // The wheel of candles, hung by three chains; a lantern at each corner and one either side of the way in.
  const ring = 2.12, C0 = .92; for (let i = 0; i < 12; i++) { const p = i / 12 * Math.PI * 2, q = (i + 1) / 12 * Math.PI * 2; strut(roof, [Math.cos(p) * C0, ring, Math.sin(p) * C0 - .1], [Math.cos(q) * C0, ring, Math.sin(q) * C0 - .1], .09, i % 2 ? dark : shade(dark, 1.25), .07); if (i % 3 === 0) strut(roof, [Math.cos(p) * C0, ring, Math.sin(p) * C0 - .1], [0, under, -.1], .025, C.iron); if (i % 3 === 0) strut(roof, [Math.cos(p) * C0, ring, Math.sin(p) * C0 - .1], [0, ring, -.1], .05, dark); else { const X = Math.cos(p) * C0, Z = Math.sin(p) * C0 - .1; roof.block(X, ring + .03, Z, .11, .03, .11, gilt); roof.block(X, ring + .06, Z, .055, .15, .055, 0xf0e4cc); roof.block(X, ring + .21, Z, .04, .075, .04, FLAME, true); } }
  roof.block(0, ring - .12, -.1, .16, .2, .16, gilt);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const X = sx * (px + .02), Z = sz * (pz + .42); strut(roof, [sx * px, 2.1, sz * (pz + .1)], [X, 2.16, Z], .05, C.iron); f.block(X, 1.98, Z, .03, .18, .03, C.iron); lantern(f, X, 1.52, Z, .8); }
  for (const s of [-1, 1]) curtain(f, r, { x0: s * (px - .1), x1: s * (px - 1.5), z: pz - .04, y0: .08, y1: h - .02, tie: s * (px - .24), colour: 0x7a4a86, lit: .5, folds: 6, deep: .05, out: .06 });
  // Vines on trellis fill the back corners.
  for (const s of [-1, 1]) { const x0 = s * (px - .12), x1 = s * (px - trellis); for (const X of [x1]) f.block(X, 0, -pz, .08, 2.2, .08, wood); f.block((x0 + x1) / 2, 2.12, -pz, Math.abs(x1 - x0) + .1, .07, .09, wood); f.block((x0 + x1) / 2, .22, -pz, Math.abs(x1 - x0), .06, .07, wood);
    for (let i = 0; i < 9; i++) for (const e of [-1, 1]) { const lo = Math.min(x0, x1), hi = Math.max(x0, x1), y0 = .28 + i * .22; const a = e > 0 ? [lo, y0] : [hi, y0], long = Math.min(hi - lo, 2.12 - y0); strut(f, [a[0], a[1], -pz + e * .012], [a[0] + e * long, a[1] + long, -pz + e * .012], .035, shade(wood, 1.1), .02); }
    onWall(f, "climber", (x0 + x1) / 2, -pz + .05, r, { size: 1.05, ramp: "green" }); onWall(f, "climber", (x0 + x1) / 2, -pz - .05, r, { size: 1.05, turn: Math.PI, ramp: "green" }); }
}

// ---- Logs, pots and barrows ------------------------------------------------------------------------------------------------
// A round log lying along z, its middle at (x, y, z): eight-sided bark and pale ends with a dark heart.
export function log(f, x, y, z, r, { long = 1.5, R = .17 } = {}) {
  const bark = vary(pick([0x5a4030, 0x66493a, 0x4e382c], r), .08, r), pale = vary(0xc49b68, .06, r), turn = r() * .7;
  for (let i = 0; i < 4; i++) board(f, x, y, z, R * 1.848, R * .765, long - i * .004, i % 2 ? bark : shade(bark, .92), { roll: turn + i * Math.PI / 4 });
  for (const a of [0, Math.PI / 4]) board(f, x, y, z, R * 1.24, R * 1.24, long + .02 + a * .008, pale, { roll: turn + a }); board(f, x, y, z, R * .42, R * .42, long + .034, 0x8a6238, { roll: turn + .4 });
}
// Logs stacked end-on, each row lying in the hollows of the one beneath.
export function logs(f, x, y, z, r, { long = 1.5, wide = 1.6, rows = 3, R = .17 } = {}) {
  for (let k = 0; k < rows; k++) { const n = Math.floor(wide / (R * 2) + .01) - k % 2; for (let i = 0; i < n; i++) log(f, x + (i - (n - 1) / 2) * R * 2, y + R * (1 + k * 1.72), z + (r() - .5) * .08, r, { long: long * (.94 + r() * .08), R: R * (.92 + r() * .1) }); }
}
// A terracotta pot with a rolled lip, and something growing in it.
export function herbPot(f, x, y, z, r, k = 1) {
  const c = vary(pick(C.terracotta, r), .05, r), kind = r();
  f.block(x, y, z, .28 * k, .1 * k, .28 * k, shade(c, .84)); f.block(x, y + .1 * k, z, .34 * k, .14 * k, .34 * k, c); f.block(x, y + .24 * k, z, .4 * k, .1 * k, .4 * k, shade(c, 1.1)); f.block(x, y + .3 * k, z, .3 * k, .05 * k, .3 * k, 0x3a2a22);
  if (!f.grow) { for (let i = 0; i < 5; i++) f.block(x + (r() - .5) * .3 * k, y + .34 * k, z + (r() - .5) * .3 * k, .16 * k, (.2 + r() * .2) * k, .16 * k, pick([0x6f9360, 0x7d9b65, 0x567d56, 0x94a777], r)); return; }
  const up = { grow: (what, a, b, o) => f.grow(what, a, b, { ...o, y: y + .33 * k }) };
  if (kind < .4) { fern(up, x, z, r, "green", .42 * k); fern(up, x + .04, z - .03, r, "hedge", .34 * k); } else for (let i = 0; i < 5; i++) { const a = i * 2.4; flower(up, x + Math.cos(a) * .09 * k, z + Math.sin(a) * .09 * k, kind < .7 ? 0xb7a0d8 : 0xf2e6b8, r, .52 * k); }
}
// A wooden wheelbarrow, its handles towards -x, heaped with pumpkins.
export function wheelbarrow(f, x, z, r) {
  const g = { slab: f.slab && ((a, b, c, w, h, d, col, o = {}) => f.slab(a, b, c, w, h, d, col, { ...o, yaw: (o.yaw ?? 0) + Math.PI / 2 })), block: (a, b, c, w, h, d, col, on) => f.block(a, b, c, d, h, w, col, on) }, wood = 0x7d8c74, dark = shade(wood, .72);
  // cartWheel's axle runs along x; here the barrow points along x, so its wheel is drawn turned.
  if (f.slab) { const t = turned(f, x + .72, z, Math.PI / 2); cartWheel(t, 0, .3, 0, .3, { rim: 0x8a6a4a, spoke: 0x6a4a34, w: .08, n: 12, spokes: 6 }); } else g.block(x + .72, 0, z, .1, .6, .6, C.iron);
  for (const s of [-1, 1]) { strut(f, [x + .74, .3, z + s * .1], [x - .5, .42, z + s * .3], .07, C.wood); strut(f, [x - .5, .42, z + s * .3], [x - 1.12, .62, z + s * .34], .06, C.wood); f.block(x - 1.14, .59, z + s * .34, .14, .07, .08, 0x3a2a22); strut(f, [x - .36, .42, z + s * .28], [x - .46, 0, z + s * .33], .07, dark); }
  f.block(x + .02, .42, z, 1.0, .06, .56, dark); for (const s of [-1, 1]) { board(f, x + .02, .6, z + s * .35, 1.12, .32, .05, wood, { pitch: s * .3 }); board(f, x + .02, .745, z + s * .4, 1.16, .05, .07, shade(wood, 1.2), { pitch: s * .3 }); } board(f, x + .62, .6, z, .05, .32, .68, wood, { roll: -.4 }); board(f, x - .5, .58, z, .05, .3, .68, wood, { roll: .2 });
  for (const [dx, dz, s, kind, up] of [[-.22, -.1, .3, "orange", .47], [.16, .1, .33, "orange", .47], [.4, -.12, .2, "white", .5], [-.02, .02, .24, "gold", .68]]) pumpkin(f, x + dx, z + dz, s, r, kind, up);
}
