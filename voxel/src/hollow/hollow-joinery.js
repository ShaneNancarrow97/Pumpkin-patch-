import * as THREE from "three";
import { rough } from "../ride/ride-lane.js";

// What the rooms of the Hollow House are fitted out with, on top of the kit
// (ride/ride-kit.js): walls with their panelling, paper and plaster, doors that
// open, gas on the walls, pictures. A wall is drawn as you would look at it: x
// along it, y up, the floor at 0, its face at z 0 and the room before it (+z).
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
export const span = (k, a, b) => a + k.r() * (b - a);
// How thick the walls are, how high the panelling goes, and how wide the trim round a door is.
export const WALL = .2, DADO = .94, TRIM = .118;

// ---- mouldings: [out from the wall, up] from bottom to top; a point given twice is a sharp edge
export const PROFILES = Object.freeze({
  skirting: [[.026, 0], [.026, .150], [.026, .150], [.019, .158], [.022, .170], [.029, .180], [.026, .192], [.012, .204], [.006, .210], [0, .210]],
  cap: [[0, 0], [.010, .002], [.012, .014], [.012, .014], [.026, .022], [.040, .030], [.046, .040], [.046, .052], [.046, .052], [.030, .058], [0, .060]],
  picture: [[0, 0], [.012, .004], [.024, .016], [.030, .030], [.022, .040], [.022, .040], [.010, .046], [0, .048]],
  cornice: [[0, 0], [.014, .002], [.014, .022], [.014, .022], [.024, .030], [.038, .060], [.064, .094], [.098, .112], [.098, .112], [.098, .130], [.098, .130], [.116, .136], [.136, .152], [.142, .172], [.142, .186]],
  bead: [[0, 0], [.010, .003], [.014, .010], [.010, .017], [0, .020]],
});
// One of them along the wall from x0 to x1, its foot at y.
export function run(k, m, x0, x1, y, profile, { tone = 1, dark = 1, z = 0, size = 1, shade = null } = {}) {
  const n = profile.length - 1, at = (u) => { const q = clamp(u) * n, i = Math.min(n - 1, Math.floor(q)), t = q - i, a = profile[i], b = profile[i + 1]; return [z + lerp(a[0], b[0], t) * size, y + lerp(a[1], b[1], t) * size]; };
  return k.sheet(m, n, Math.max(1, Math.ceil(Math.abs(x1 - x0) / .9)), (u, v) => { const [out, up] = at(u); return [lerp(x0, x1, v), up, out]; }, { tone, dark, flip: true, shade });
}
// A flat of wood, its four edges worked down to a groove and its middle raised again: the grain stands.
export function raised(k, m, x0, x1, y0, y1, { z = 0, tone = 1, dark = 1, deep = .012, wide = .055 } = {}) {
  const rings = [[0, 0], [.010, -deep], [.018, -deep], [.018 + wide, -.001]], own = .86 + k.r() * .28, t = Array.isArray(tone) ? tone.map((v) => v * own) : tone * own, box = ([i, d]) => [x0 + i, x1 - i, y0 + i, y1 - i, z + d];
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = box(rings[i]), b = box(rings[i + 1]), flat = (p, q, r, s, lit) => k.sheet(m, 1, 1, (u, v) => { const lo = [lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u)], hi = [lerp(r[0], s[0], u), lerp(r[1], s[1], u), lerp(r[2], s[2], u)]; return [lerp(lo[0], hi[0], v), lerp(lo[1], hi[1], v), lerp(lo[2], hi[2], v)]; }, { tone: Array.isArray(t) ? t.map((c) => c * lit) : t * lit, dark });
    const [ax0, ax1, ay0, ay1, az] = a, [bx0, bx1, by0, by1, bz] = b, low = i === 0 ? .55 : 1; flat([ax0, ay0, az], [ax1, ay0, az], [bx0, by0, bz], [bx1, by0, bz], low); flat([bx0, by1, bz], [bx1, by1, bz], [ax0, ay1, az], [ax1, ay1, az], low * .7); flat([ax0, ay0, az], [bx0, by0, bz], [ax0, ay1, az], [bx0, by1, bz], low * .9); flat([bx1, by0, bz], [ax1, ay0, az], [bx1, by1, bz], [ax1, ay1, az], low * .9);
  }
  const [cx0, cx1, cy0, cy1, cz] = box(rings[3]); return k.sheet(m, 1, 1, (u, v) => [lerp(cx0, cx1, u), lerp(cy0, cy1, v), cz], { tone: t, dark });
}

// ---- walls ----------------------------------------------------------------------------------------------------
// Draw on the wall that goes from a to b ([x, z] each); its face is to your right as you go.
export function along(k, a, b, draw) { return k.at({ x: a[0], z: a[1], turn: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) }, () => draw(Math.hypot(b[0] - a[0], b[1] - a[1]))); }
// What is left of a stretch of wall once there are holes in it: [x0, x1, y0, y1] each. A hole is { x: its middle, w, h, y }.
export function pieces(x0, x1, y0, y1, holes) {
  const out = []; let from = x0; for (const h of [...holes].sort((p, q) => p.x - q.x)) { const l = Math.max(x0, h.x - h.w / 2), r = Math.min(x1, h.x + h.w / 2), low = h.y ?? 0; if (r <= x0 || l >= x1 || low >= y1 || low + h.h <= y0) continue; if (l > from + 1e-4) out.push([from, l, y0, y1]); if (low > y0) out.push([l, r, y0, low]); if (low + h.h < y1) out.push([l, r, low + h.h, y1]); from = r; }
  if (from < x1 - 1e-4) out.push([from, x1, y0, y1]); return out;
}
// How dark it is there of itself: in the corners, under the ceiling, down by the floor; and where the wet has run.
export const gloom = (long, high, ends = [1, 1], wet = .5, seed = 0) => (x, y) => { const c = (ends[0] ? Math.exp(-x / .2) : 0) + (ends[1] ? Math.exp(-(long - x) / .2) : 0), top = Math.exp(-(high - y) / .24), foot = Math.exp(-y / .1), n = .5 + .5 * rough(x * 2.3 + seed, 3.1), run_ = .5 + .5 * rough(x * 7.1 + seed, 9.7); return (1 - .5 * clamp(c)) * (1 - .55 * top) * (1 - .3 * foot) * (1 - wet * n * n * run_ * Math.exp(-(high - y) / (.35 + 1.1 * n))); };
// Paper, plaster, tiles or brick on it, following its own pattern from one piece to the next.
export function hung(k, m, long, y0, y1, holes, { per = 1, tone = 1, shade = () => 1, z = 0, step = .3, shift = 0 } = {}) {
  for (const [a, b, c, d] of pieces(0, long, y0, y1, holes)) k.sheet(m, Math.max(1, Math.ceil((b - a) / step)), Math.max(1, Math.ceil((d - c) / step)), (u, v) => [lerp(a, b, u), lerp(c, d, v), z], { tone, fit: (u, v) => [lerp(a, b, u) * per + shift, -lerp(c, d, v) * per], shade: (u, v) => shade(lerp(a, b, u), lerp(c, d, v)) });
}
// Panelling up to the hip: a rail below and above, stiles between, a raised field in each bay.
export function panelling(k, long, { holes = [], high = DADO, bay = .56, m = "walnut", tone = 1, ends = [1, 1], foot = true } = {}) {
  for (const [a, b] of pieces(0, long, .3, .4, holes.map((h) => ({ ...h, w: h.w + 2 * TRIM })))) {
    const n = Math.max(1, Math.round((b - a) / bay)), w = (b - a) / n, y0 = foot ? .2 : .04, y1 = high - .05, near = (x) => 1 - .4 * ((ends[0] ? Math.exp(-x / .2) : 0) + (ends[1] ? Math.exp(-(long - x) / .2) : 0));
    k.sheet(m, 1, 1, (u, v) => [lerp(a, b, u), lerp(0, y1, v), -.014], { tone: tone * .3 });
    for (const [y, h, d] of [[y0 + .035, .09, .72], [y1 - .045, .09, 1]]) k.board(m, (a + b) / 2, y, .002, b - a, h, .03, { tone, dark: d, worn: .004, loose: .15 });
    for (let i = 0; i <= n; i++) { const e = i === 0 || i === n, x = a + w * i + (i === 0 ? .04 : i === n ? -.04 : 0); k.board(m, x, (y0 + y1) / 2, .001, e ? .08 : .088, y1 - y0, .03, { tone: tone * near(x), dark: .86, worn: .004, loose: .15, along: 1 }); }
    for (let i = 0; i < n; i++) raised(k, m, a + w * i + (i ? .046 : .082), a + w * (i + 1) - (i < n - 1 ? .046 : .082), y0 + .082, y1 - .092, { z: .006, tone: tone * near(a + w * (i + .5)) * .95, dark: .82 });
    if (foot) run(k, m, a, b, 0, PROFILES.skirting, { tone: tone * .8, dark: .7, z: .012 }); run(k, m, a, b, high - .06, PROFILES.cap, { tone: tone * 1.1, z: .010 });
  }
}
// Where the paper has let go: the plaster under it, and the tongue of it that hangs down.
export function peeling(k, x, y, w, h, { m = "damask", long = .5, curl = .11, tone = .8 } = {}) {
  const wob = (t, s) => .5 + .5 * rough(t * 5.3 + x * 3, s + y * 2), edge = (u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2, r = Math.max(Math.abs(a), Math.abs(b)) || 1e-6, f = Math.atan2(b, a), g = .74 + .26 * wob(f * .9 + 4, 2) + .12 * (wob(f * 3, 7) - .5); return [x + a * w / 2 * lerp(1, g, r), y + b * h / 2 * lerp(1, g, r)]; };
  k.sheet("plaster", 8, 8, (u, v) => { const [p, q] = edge(u, v); return [p, q, .0025]; }, { tone: [.62, .55, .46], shade: (u, v) => .55 + .45 * smooth(0, .22, Math.min(u, 1 - u, v, 1 - v)) });
  // the tongue goes down the wall and comes away from it, rolling up as it goes
  const n = 14, turn = 2.6 + 1.6 * k.r(), side = (k.r() - .5) * .14, wide = w * (.5 + .3 * k.r()); k.sheet(m === "damask" ? "scrap" : m, 5, n, (u, v) => { const s = v * (long + .1), hang = Math.max(0, s - long * .45), a = Math.min(turn, hang / curl), oy = -Math.min(s, long * .45) - Math.sin(a) * curl * Math.exp(-a * .05), oz = (1 - Math.cos(a)) * curl; return [x + (u - .5) * wide * (1 - .35 * v) + side * v * v * long, y - h * .30 + oy, .006 + oz + .010 * Math.sin(u * PI)]; }, { tone, per: .8333, shade: (u, v) => .5 + .5 * smooth(0, .6, v) * (1 - .3 * Math.abs(u - .5)) });
}
// A room's walls: `corners` go round it against the clock as you look down on it (x right, z towards you): the far wall from left to right, the right-hand one towards you, and so on.
// `draw(i, long, ends)` dresses each; `ends` says whether a corner is one that light does not get into.
export function shell(k, corners, draw) {
  const n = corners.length, inner = (i) => { const [a, b, c] = [corners[(i + n - 1) % n], corners[i], corners[(i + 1) % n]]; return ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 0 ? 1 : 0; };
  for (let i = 0; i < n; i++) along(k, corners[i], corners[(i + 1) % n], (long) => draw(i, long, [inner(i), inner((i + 1) % n)]));
}
// A papered wall, from skirting to cornice.
export function papered(k, long, { high = 2.95, m = "damask", per = .8333, tone = 1, wood = "walnut", woodTone = 1, holes = [], ends = [1, 1], dado = DADO, rail = 2.3, wet = .5, seed = 0, trim = "plaster", trimTone = .7 } = {}) {
  const shade = gloom(long, high, ends, wet, seed), cut = holes.map((h) => ({ ...h, w: h.w + .02, h: h.h + .01 }));
  hung(k, m, long, dado ? dado - .02 : 0, high, cut, { per, tone, shade, shift: seed * .37 }); if (dado) panelling(k, long, { holes: holes.filter((h) => (h.y ?? 0) < dado), high: dado, m: wood, tone: woodTone, ends });
  if (rail) for (const [a, b] of pieces(0, long, rail, rail + .05, holes.map((h) => ({ ...h, w: h.w + 2 * TRIM, h: h.h + TRIM })))) run(k, wood, a, b, rail, PROFILES.picture, { tone: woodTone });
  run(k, trim, 0, long, high - .186, PROFILES.cornice, { tone: trimTone, shade: () => .62 });
}
export const flat = (k, m, x0, x1, z0, z1, y, { up = true, tone = 1, step = .4, shade = null, per = null, lay = "z", dark = 1 } = {}) => k.sheet(m, Math.max(1, Math.ceil((x1 - x0) / step)), Math.max(1, Math.ceil((z1 - z0) / step)), (u, v) => [lerp(x0, x1, u), typeof y === "function" ? y(lerp(x0, x1, u), lerp(z0, z1, v)) : y, lerp(z0, z1, v)], { tone, dark, flip: up, shade: shade && ((u, v) => shade(lerp(x0, x1, u), lerp(z0, z1, v))), fit: per ? (u, v) => lay === "z" ? [lerp(x0, x1, u) * per, lerp(z0, z1, v) * per] : [lerp(z0, z1, v) * per, lerp(x0, x1, u) * per] : null });
// How little light there is by the edges of a floor or a ceiling.
export const skirted = (x0, x1, z0, z1, far = .28, deep = .55) => (x, z) => 1 - deep * clamp(Math.exp(-(x - x0) / far) + Math.exp(-(x1 - x) / far) + Math.exp(-(z - z0) / far) + Math.exp(-(z1 - z) / far));
// A runner of carpet along a line, its edges a finger thick, and rucked where feet have pushed it.
export function runner(k, x, z0, z1, { wide = .98, tone = 1, lay = "z", y = .004, ruck = [] } = {}) {
  const long = Math.abs(z1 - z0), n = Math.max(2, Math.ceil(long / .14)), s = Math.sign(z1 - z0), put = (a, b, h) => lay === "z" ? [x + a, h, z0 + s * b] : [z0 + s * b, h, x - a * s], high = (a, b) => { let h = y + .009 + .003 * rough(a * 3.1, b * 2.3); for (const [at, up, w = .09] of ruck) { const q = (b - at + a * .35) / w; h += up * Math.exp(-q * q); } return h; }, right = lay === "z" ? s < 0 : true;
  k.sheet("carpet", 8, n, (u, v) => put((u - .5) * wide, v * long, high((u - .5) * wide, v * long)), { tone, fit: (u, v) => [u, v * long / wide], flip: !right }); for (const e of [-1, 1]) k.sheet("carpet", 1, n, (u, v) => put(e * (wide / 2 + .004 * u), v * long, lerp(high(e * wide / 2, v * long), 0, u)), { tone: tone * .4, fit: (u, v) => [.01, v * long / wide], flip: e > 0 ? !right : right });
  // fringes at both ends
  for (const [b, q] of [[0, -1], [long, 1]]) for (let i = 0; i < 34; i++) { const a = (i + .5) / 34 * wide - wide / 2, l = .05 + .03 * k.r(), w = (k.r() - .5) * .03; k.tube("linen", [put(a, b, y + .008), put(a + w * .5, b + q * l * .5, y + .004), put(a + w, b + q * l, .003)], .0022, { sides: 3, tone: [.42, .32, .18], caps: false }); }
}

// ---- doors ----------------------------------------------------------------------------------------------------
// The trim round an opening w by h in the wall before you, and the lining through the wall behind it, for a door to hang in.
const AROUND = [[0, 0], [0, .015], [0, .015], [.014, .022], [.066, .022], [.066, .022], [.074, .031], [.092, .037], [.110, .033], [.118, .024], [.118, .024], [.118, 0]];
export function trimmed(k, w, h, { m = "walnut", tone = 1, z = 0, block = true, head = 0 } = {}) {
  const n = AROUND.length - 1, at = (u) => { const q = clamp(u) * n, i = Math.min(n - 1, Math.floor(q)), t = q - i; return [lerp(AROUND[i][0], AROUND[i + 1][0], t), lerp(AROUND[i][1], AROUND[i + 1][1], t)]; }, own = tone * (.9 + .2 * k.r());
  for (const s of [-1, 1]) { k.sheet(m, n, 5, (u, v) => { const [o, d] = at(u); return [s * (w / 2 + o), v * (h + o), z + d]; }, { tone: own, flip: s < 0 }); if (block) k.board(m, s * (w / 2 + TRIM / 2), .105, z + .02, TRIM + .012, .21, .046, { tone: own * .9, worn: .004, loose: .1, dark: .8 }); }
  k.sheet(m, n, 4, (u, v) => { const [o, d] = at(u); return [lerp(-(w / 2 + o), w / 2 + o, v), h + o, z + d]; }, { tone: own, flip: true });
  if (head) { k.board(m, 0, h + TRIM + .06, z + .018, w + TRIM * 2, .12, .034, { tone: own * .92, worn: .004, loose: .1 }); run(k, m, -(w / 2 + TRIM + .05), w / 2 + TRIM + .05, h + TRIM + .12, PROFILES.cornice, { tone: own, size: head, z: z + .018 }); }
}
export function lined(k, w, h, { m = "walnut", tone = 1, deep = WALL, sill = "walnut" } = {}) {
  for (const s of [-1, 1]) { k.board(m, s * (w / 2 + .015), h / 2, 0, .03, h, deep + .01, { tone: tone * .8, worn: .003, loose: .1, along: 1, dark: .85 }); k.board(m, s * (w / 2 - .006), h / 2, -.034, .012, h, .03, { tone: tone * .7, worn: .003, loose: .1, along: 1, dark: .8 }); }
  k.board(m, 0, h + .015, 0, w + .06, .03, deep + .01, { tone: tone * .7, worn: .003, loose: .1, dark: .7 }); k.board(m, 0, h - .006, -.034, w, .012, .03, { tone: tone * .7, worn: .003, loose: .1, dark: .7 }); if (sill) k.board(sill, 0, .004, 0, w + .02, .016, deep + .05, { tone: tone * .75, worn: .005, loose: .2 });
}
// The leaf: its hinge at x 0, w wide, its face to you at +z; four raised panels on both sides, a knob, a plate and a keyhole somebody could look through.
export function leafed(k, w, h, { m = "walnut", tone = 1, thick = .044, metal = "brass", split = .50, knob = .98 } = {}) {
  const t = thick, s = .112, own = tone * (.92 + .16 * k.r()), rail = [[.115, .23], [split * h - .01, .20], [h - .068, .135]], bars = { worn: .003, loose: .06 };
  for (const x of [s / 2, w - s / 2]) k.board(m, x, h / 2, 0, s, h, t, { ...bars, tone: own, along: 1 }); k.board(m, w / 2, h / 2, 0, .092, h - .2, t - .002, { ...bars, tone: own * .97, along: 1 }); for (const [y, d] of rail) k.board(m, w / 2, y, 0, w - 2 * s + .004, d, t, { ...bars, tone: own * 1.02, along: 0 });
  const rows = [[rail[0][0] + rail[0][1] / 2, rail[1][0] - rail[1][1] / 2], [rail[1][0] + rail[1][1] / 2, rail[2][0] - rail[2][1] / 2]];
  for (const q of [0, 1]) k.at(q ? { x: w, turn: PI } : {}, () => { for (const [y0, y1] of rows) for (const [x0, x1] of [[s, w / 2 - .046], [w / 2 + .046, w - s]]) raised(k, m, x0, x1, y0, y1, { z: t / 2 - .004, tone: own * .95, wide: .045 }); });
  for (const q of [-1, 1]) {
    k.at({ x: w - .062, y: knob, z: q * t / 2, lean: q * PI / 2 }, () => { k.turned(metal, [[.030, 0], [.030, .003], [.026, .006], [.012, .009], [.010, .030], [.013, .036], [.024, .042], [.0285, .052], [.026, .062], [.016, .069], [0, .071]], { sides: 18, tone: .8 }); });
    k.board(metal, w - .062, knob - .10, q * (t / 2 + .001), .030, .078, .003, { tone: .7, worn: .001, loose: .1 }); k.board("rust", w - .062, knob - .10, q * (t / 2 + .003), .007, .022, .002, { tone: .02, worn: .001, loose: 0 });
  }
  for (const y of [.22, h - .22]) k.board(metal, .004, y, t / 2 + .003, .016, .10, .012, { tone: .5, worn: .002, loose: .1 });
}

// ---- gas ------------------------------------------------------------------------------------------------------
// A bracket for a flame, on the wall at (x, y): returns where the flame burns. `glass` is a glow of its own to be lit with it.
export function bracket(k, x, y, { glass, light = [1, .74, .4], metal = "brass", tone = 1, out = .17 } = {}) {
  return k.at({ x, y }, () => {
    k.at({ lean: PI / 2 }, () => k.turned(metal, [[.050, 0], [.050, .006], [.040, .010], [.036, .016], [.018, .020], [.014, .034], [0, .036]], { sides: 18, tone })); for (const s of [-1, 1]) k.at({ y: s * .058, lean: PI / 2 }, () => k.turned(metal, [[.014, 0], [.012, .008], [0, .012]], { sides: 10, tone: tone * .8 }));
    const arm = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * PI * 1.5; arm.push([0, -.052 * Math.sin(a) - .004, .028 + (out - .028) * (t < .75 ? smooth(0, 1, t / .75) * .94 : .94 + .06 * (t - .75) * 4) + 0]); } arm.push([0, .066, out]); k.tube(metal, arm, .0062, { sides: 9, tone });
    k.tube(metal, [[0, -.050, out * .56], [0, -.082, out * .62], [0, -.088, out * .48], [0, -.066, out * .44]], .0036, { sides: 6, tone: tone * .9 }); k.at({ y: -.03, z: out * .52 }, () => k.board(metal, 0, .018, 0, .024, .010, .004, { tone, worn: .001 }));
    k.at({ y: .060, z: out }, () => { k.turned(metal, [[.008, 0], [.020, .006], [.032, .010], [.034, .016], [.030, .018]], { sides: 16, tone }); k.turned(metal, [[.006, .010], [.0055, .036], [.008, .040], [.007, .046]], { sides: 8, tone: tone * .7 });
      // a shade of etched glass, open like a flower
      if (glass) { const p = [[.030, .012], [.040, .020], [.052, .040], [.058, .064], [.056, .088], [.055, .104], [.064, .122], [.074, .134]], n = p.length - 1; k.sheet(glass, 28, n * 2, (u, v) => { const q = v * n, i = Math.min(n - 1, Math.floor(q)), t = q - i, a = u * 2 * PI, frill = 1 + .045 * Math.sin(a * 8) * smooth(.62, 1, v); const r = lerp(p[i][0], p[i + 1][0], t) * frill; return [Math.cos(a) * r, lerp(p[i][1], p[i + 1][1], t), Math.sin(a) * r]; }, { tone: light, flip: true, shade: (u, v) => .35 + .75 * Math.exp(-(((v - .42) / .30) ** 2)) + .12 * Math.sin(u * 2 * PI * 8) * smooth(.62, 1, v) }); } });
  }), V(x, y + .060 + .062, out);
}

// ---- cloth ----------------------------------------------------------------------------------------------------
// A curtain hanging from y1 to y0, gathered into folds; `tie` pulls it aside at that height, towards `to`; its foot lies on the floor if it is too long.
export function drape(k, x0, x1, y0, y1, { m = "velvet", z = .08, folds = 7, deep = .05, tone = 1, tie = null, to = x0, seed = 1, hem = .02 } = {}) {
  const wide = x1 - x0, n = folds * 8, rows = Math.max(6, Math.ceil((y1 - y0) / .14)); return k.sheet(m, n, rows, (u, v) => {
    const y = lerp(y1, y0, v), pull = tie === null ? 0 : Math.exp(-(((y - tie) / .34) ** 2)) * .72, x = lerp(lerp(x0, x1, u), to, pull), phase = u * folds * 2 * PI, own = 1 + .35 * rough(u * 6.1 + seed, v * 1.3), loose = .55 + .45 * v; return [x + .012 * Math.sin(phase * .5 + v * 4 + seed) * v, y + (v > .97 ? hem * Math.sin(phase + 1) : 0), z + deep * (1 - pull * .5) * loose * own * Math.sin(phase + .35 * Math.sin(v * 3 + seed))];
  }, { tone, shade: (u, v) => { const phase = u * folds * 2 * PI; return (.42 + .58 * (.5 + .5 * Math.sin(phase + .35 * Math.sin(v * 3 + seed)))) * (.55 + .45 * smooth(0, .12, v)); }, flip: wide > 0 });
}
// A pole for it, with a knob at each end, on two brackets.
export function pole(k, x0, x1, y, { z = .09, m = "brass", tone = .8, r = .016 } = {}) { k.tube(m, [[x0, y, z], [x1, y, z]], r, { sides: 12, tone }); for (const [x, s] of [[x0, -1], [x1, 1]]) { k.at({ x, y, z, roll: -s * PI / 2 }, () => k.turned(m, [[r, 0], [r * 1.7, .01], [r * 1.2, .02], [r * 2.3, .045], [r * 1.9, .068], [0, .078]], { sides: 14, tone })); k.board(m, x - s * .12, y, z / 2, .02, .03, z, { tone: tone * .8, worn: .003 }); } }
