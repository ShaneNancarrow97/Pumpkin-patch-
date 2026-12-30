import * as THREE from "three";

// The scene shop: what sets are knocked together from, on top of the kit
// (ride-kit.js). A front is built facing +z: x to the right as you look at it,
// y up, the ground at 0.
const PI = Math.PI;
export const span = (k, a, b) => a + k.r() * (b - a), choose = (k, list) => list[Math.floor(k.r() * list.length)];

// Boards nailed up side by side. `top(x)` is how high the wall goes there; holes are [x0, x1, y0, y1].
export function boarding(k, m, x0, x1, y0, top, z, { wide = .19, gap = .012, thick = .032, missing = 0, tone = 1, jag = .07, holes = [], loose = 1.2, lean = 0 } = {}) {
  const high = typeof top === "function" ? top : () => top;
  for (let x = x0 + wide / 2; x < x1 - wide * .3; x += wide + gap) {
    if (k.r() < missing) continue; const own = tone * (.78 + k.r() * .4), parts = [[y0, high(x) - k.r() * jag]];
    for (const [a, b, c, d] of holes) if (x > a - wide * .3 && x < b + wide * .3) for (let i = parts.length - 1; i >= 0; i--) { const [p, q] = parts[i]; if (d <= p || c >= q) continue; parts.splice(i, 1); if (c > p + .05) parts.push([p, c]); if (d < q - .05) parts.push([d, q]); }
    for (const [p, q] of parts) if (q - p > .06) k.board(m, x, (p + q) / 2, z + (k.r() - .5) * .012, wide, q - p, thick, { tone: own, loose, lean, along: 1 });
  }
}
// Boards lying one on another, lapped like a house's.
export function siding(k, m, x0, x1, y0, y1, z, { high = .17, lap = .015, thick = .026, missing = 0, tone = 1, holes = [], slip = .03, long = 2.7, inside = null } = {}) {
  for (let y = y0 + high / 2; y < y1; y += high - lap) {
    let runs = inside ? inside(y) : [[x0, x1]];
    for (const [a, b, c, d] of holes) if (y > c - high * .3 && y < d + high * .3) runs = runs.flatMap(([p, q]) => b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([s, t]) => t - s > .05));
    for (const [a, b] of runs) { let x = a; while (x < b - .02) { const l = Math.min(b - x, long * (.55 + k.r() * .6)), e = b - x - l < .3 ? b - x : l; if (k.r() >= missing) k.board(m, x + e / 2, y, z, e - .006, high, thick, { tone: tone * (.8 + k.r() * .36), lean: -.07, roll: k.r() < slip ? (k.r() - .5) * .09 : 0, along: 0 }); x += e; } }
  }
}
// A sash window: frame, bars, a sill and hood. `glass` is a kit material for the pane (none leaves it a hole), `boards` nails it shut.
export function sash(k, x, y, w, h, z, { wood = "beam", tone = .8, glass = null, light = [1, .6, .25], panes = [2, 3], boards = 0, arch = false, shade = null, deep = .09, broken = false } = {}) {
  const f = .085; for (const s of [-1, 1]) k.board(wood, x + s * (w / 2 + f / 2), y + h / 2, z + .02, f, h + f * 2, deep, { tone }); k.board(wood, x, y + h + f / 2, z + .02, w + f * 2, f, deep, { tone }); k.board(wood, x, y - f / 2, z + .05, w + f * 3.4, f * .8, deep * 1.9, { tone });
  if (arch) { const n = 9; for (let i = 0; i < n; i++) { const a = PI * (i + .5) / n; k.board(wood, x + Math.cos(a) * (w / 2 + f * .6), y + h + f * .6 + Math.sin(a) * w * .36, z + .02, w * .2, f * .9, deep, { tone, roll: a + PI / 2 }); } } else k.board(wood, x, y + h + f * 1.45, z + .06, w + f * 3, f * .7, deep * 1.7, { tone });
  for (let i = 1; i < panes[0]; i++) k.board(wood, x - w / 2 + w * i / panes[0], y + h / 2, z, .028, h, .03, { tone, worn: .004 }); for (let i = 1; i < panes[1]; i++) k.board(wood, x, y + h * i / panes[1], z + (i === Math.floor(panes[1] / 2) ? .012 : 0), w, i === Math.floor(panes[1] / 2) ? .05 : .028, .035, { tone, worn: .004 });
  if (glass) k.sheet(glass, 8, 10, (u, v) => [x + (u - .5) * w, y + v * h, z - .025], { tone: light, shade: shade ?? ((u, v) => { const curtain = Math.min(1, Math.max(0, (Math.min(u, 1 - u) - .10 - .05 * Math.sin(v * 5)) / .1)); return (.22 + .78 * curtain) * (.55 + .45 * Math.min(1, v * 1.8)); }) });
  for (let i = 0; i < boards; i++) k.board("planks", x + (k.r() - .5) * .06, y + h * (i + .5) / boards + (k.r() - .5) * .08, z + .1, w + f * 2 + k.r() * .24, .17, .03, { roll: (k.r() - .5) * .34, tone: .6 + k.r() * .3 });
}
// A panelled door, its hinge at x 0, hung by the kit's own frame so that it can be turned.
export function panelled(k, w, h, { wood = "planks", tone = .6, ring = true } = {}) {
  for (let i = 0; i < 5; i++) k.board(wood, w * (i + .5) / 5, h / 2, 0, w / 5 - .006, h, .05, { tone: tone * (.85 + k.r() * .3), loose: .5 }); for (const y of [.16, .5, .84]) k.board(wood, w / 2, h * y, .038, w * .96, .15, .03, { tone: tone * .8, along: 0 });
  for (const y of [.18, .82]) { k.board("rust", w * .34, h * y, .062, w * .68, .055, .012, { tone: .5, worn: .004 }); for (let i = 0; i < 4; i++) k.bolt(w * (.08 + i * .18), h * y, .068, "z", 1, .013); } if (ring) k.at({ x: w * .86, y: h * .47, z: .08 }, () => k.tube("rust", Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * PI * 2) * .055, Math.sin(i / 12 * PI * 2) * .055 - .05, .012]), .008, { sides: 5, caps: false, tone: .6 }));
}
// Rough walling with a ragged top: two faces, its broken upper edge and its ends. `top(x)` its height; holes as arches [x, w, h].
export function walling(k, x0, x1, top, z, { thick = .4, m = "stone", tone = 1, nu = 40, nv = 14, arches = [], rough = .035 } = {}) {
  const bump = (x, y) => rough * (Math.sin(x * 9.1 + y * 3.7) * .5 + Math.sin(x * 4.3 - y * 7.9) * .5), foot = (x) => { let y = 0; for (const [cx, w, h] of arches) { const d = Math.abs(x - cx) / (w / 2); if (d < 1) y = Math.max(y, h - w / 2 + Math.sqrt(1 - d * d) * w / 2 * 1.25); } return y; };
  const face = (s) => k.sheet(m, nu, nv, (u, v) => { const x = x0 + (x1 - x0) * u, a = Math.min(foot(x), top(x)), y = a + (top(x) - a) * v; return [x, y, z + s * (thick / 2 + bump(x, y))]; }, { tone, flip: s < 0, fit: (u, v) => { const x = x0 + (x1 - x0) * u, a = Math.min(foot(x), top(x)); return [x * .42, -(a + (top(x) - a) * v) * .42]; }, shade: (u, v) => .72 + .28 * Math.min(1, v * 3) });
  face(1); face(-1); k.sheet(m, nu, 2, (u, v) => { const x = x0 + (x1 - x0) * u; return [x, top(x) + (v === .5 ? .03 : 0), z + (.5 - v) * thick]; }, { tone: tone * 1.1 });
  for (const [x, s] of [[x0, -1], [x1, 1]]) k.sheet(m, 2, 8, (u, v) => [x, foot(x) + (top(x) - foot(x)) * v, z + (u - .5) * thick * -s], { tone });
  for (const [cx, w, h] of arches) { k.sheet(m, 26, 2, (u, v) => { const a = PI * u, side = 1 - Math.abs(Math.cos(a)); const x = cx + Math.cos(a) * w / 2 * .999; return [x, foot(x), z + (v - .5) * thick]; }, { tone: tone * .7, flip: true }); for (const s of [-1, 1]) k.sheet(m, 2, 6, (u, v) => [cx + s * w / 2, v * (h - w / 2), z + (u - .5) * thick * s], { tone: tone * .7 }); for (let i = 0; i < 15; i++) { const a = PI * (i + .5) / 15, x = cx + Math.cos(a) * (w / 2 + .14); k.board("slab", x, h - w / 2 + Math.sin(a) * (w / 2 * 1.25 + .14), z, .3, .24, thick * 1.12, { roll: a - PI / 2 + (Math.cos(a) * .12), tone: tone * .95, worn: .025, loose: 1.5 }); } }
}
// A chain between two places, sagging.
export function chained(k, a, b, sag = .2, { size = 1, tone = .6 } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B) + sag, n = Math.max(3, Math.round(L / (.062 * size))), at = (t) => A.clone().lerp(B, t).add(new THREE.Vector3(0, -Math.sin(t * PI) * sag, 0));
  for (let i = 0; i < n; i++) { const p = at((i + .5) / n), way = at(Math.min(1, (i + 1) / n)).sub(at(i / n)).normalize(), side = Math.abs(way.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(way).normalize(), up = way.clone().cross(side), P = i % 2 ? side : up; k.tube("rust", Array.from({ length: 9 }, (_, j) => { const c = j / 8 * PI * 2; return p.clone().addScaledVector(way, Math.cos(c) * .042 * size).addScaledVector(P, Math.sin(c) * .022 * size); }), .0075 * size, { sides: 4, caps: false, tone }); }
}
// A rope or cord between two places.
export function roped(k, a, b, { r = .012, sag = 0, m = "sack", tone = [.7, .5, .33], n = 8 } = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); k.tube(m, Array.from({ length: n + 1 }, (_, i) => A.clone().lerp(B, i / n).add(new THREE.Vector3(0, -Math.sin(i / n * PI) * sag, 0))), r, { sides: 5, tone, caps: false }); }
// Torn strips hanging in a row: what brushes your face on the way through.
export function strips(k, x0, x1, y, z, { long = [.5, 1.4], wide = [.05, .16], count = 24, m = "rags", tone = .5, wave = .05 } = {}) {
  for (let i = 0; i < count; i++) { const x = x0 + (x1 - x0) * (i + k.r()) / count, l = span(k, ...long), w = span(k, ...wide), t = k.r() * 9, turn = (k.r() - .5) * .9, zz = z + (k.r() - .5) * .08; k.sheet(m, 2, 11, (u, v) => { const q = (u - .5) * w * (1 - .6 * v ** 4) * (.86 + .3 * Math.sin(v * 17 + t + u * 5)), s = wave * v * Math.sin(v * 6 + t); return [x + q * Math.cos(turn) + s, y - v * l * (1 - .16 * Math.abs(Math.sin(u * 7 + t))), zz + q * Math.sin(turn) + s * .6]; }, { tone: tone * (.6 + k.r() * .7), shade: (u, v) => 1 - .5 * v }); }
}
// Roots, twigs or cables hanging down from above.
export function dangling(k, count, spot, { long = [.3, 1.1], r = .012, m = "bark", tone = .7 } = {}) { for (let i = 0; i < count; i++) { const [x, y, z] = spot(i), l = span(k, ...long), a = k.r() * 6.28, b = k.r() * 6.28, w = span(k, .04, .16); k.tube(m, Array.from({ length: 6 }, (_, j) => { const t = j / 5; return [x + Math.sin(t * 4 + a) * w * t, y - l * t, z + Math.cos(t * 3.4 + b) * w * t]; }), (t) => r * (1 - .8 * t), { sides: 4, tone, caps: false }); } }
// A lamp in a wire cage; its glass is `glass`, a glowing kit material.
export function caged(k, x, y, z, { glass, light = [1, .7, .3], down = true, size = 1 } = {}) {
  k.at({ x, y, z, roll: down ? PI : 0, size }, () => { k.turned("rust", [[.05, 0], [.05, .05], [.036, .06], [.034, .09]], { sides: 10, tone: .5 }); k.turned(glass, [[.026, .08], [.04, .11], [.042, .16], [.03, .2], [0, .212]], { sides: 12, tone: light }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.tube("rust", [[.05, .05], [.066, .1], [.066, .17], [.04, .23], [0, .245]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .0034, { sides: 4, tone: .5, caps: false }); } for (const h of [.11, .17]) k.tube("rust", Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * PI * 2) * .067, h, Math.sin(i / 12 * PI * 2) * .067]), .003, { sides: 4, tone: .5, caps: false }); });
}
// An iron basket on a pole for a fire. Returns where the fire burns.
export function cresset(k, x, z, { high = 1.9, lean = 0 } = {}) {
  k.at({ x, z, roll: lean }, () => { k.tube("rust", [[0, -.1, 0], [0, high - .2, 0]], .028, { sides: 8, tone: .45 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.tube("rust", [[.03, high - .22], [.13, high - .14], [.19, high + .02], [.2, high + .2]].map(([r, h]) => [Math.cos(a) * r, h, Math.sin(a) * r]), .011, { sides: 5, tone: .4 }); } for (const [r, h] of [[.13, -.14], [.195, .06], [.2, .19]]) k.tube("rust", Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * PI * 2) * r, high + h, Math.sin(i / 16 * PI * 2) * r]), .009, { sides: 5, caps: false, tone: .4 }); for (let i = 0; i < 7; i++) k.tube("bark", [[span(k, -.12, .12), high - .08, span(k, -.12, .12)], [span(k, -.16, .16), high + .2, span(k, -.16, .16)]], .026, { sides: 6, tone: .25 }); });
  return new THREE.Vector3(x - Math.sin(lean) * high, high + .02, z);
}
// Gravestones: `kind` round, peak, cross, table, broken, post.
export function gravestone(k, x, z, { kind = "round", w = .62, h = .95, d = .13, turn = 0, lean = 0, roll = 0, tone = 1, m = "slab" } = {}) {
  k.at({ x, z, turn, lean, roll }, () => {
    if (kind === "cross") { k.board(m, 0, h * .55, 0, .17, h * 1.5, .15, { tone, worn: .02, along: 1 }); k.board(m, 0, h * .95, 0, .66, .17, .15, { tone, worn: .02 }); k.board(m, 0, .09, 0, .5, .2, .34, { tone: tone * .9, worn: .03 }); return; }
    if (kind === "table") { k.board(m, 0, .62, 0, w * 1.5, .12, 1.9, { tone, worn: .025 }); k.board(m, 0, .3, 0, w * 1.2, .56, 1.6, { tone: tone * .7, worn: .02 }); return; }
    if (kind === "post") { k.board(m, 0, .16, 0, .72, .32, .72, { tone, worn: .03 }); k.board(m, 0, .42, 0, .56, .22, .56, { tone, worn: .03 }); k.at({ y: .52 }, () => k.turned(m, [[.23, 0], [.19, .12], [.13, h * 1.35], [.17, h * 1.39], [.1, h * 1.52], [0, h * 1.62]], { sides: 4, crisp: true, tone })); return; }
    const edge = (u) => { const x2 = u * 2 - 1; if (kind === "peak") return h * (1 - .3 * Math.abs(x2)); if (kind === "broken") return h * (.52 + .16 * Math.sin(u * 7 + 1) + .1 * Math.sin(u * 19) + .22 * u); return Math.abs(x2) < .62 ? h * (.8 + .2 * Math.sqrt(1 - (x2 / .62) ** 2)) : h * .8; };
    const pitted = (a, b) => .008 * Math.sin(a * 31 + b * 17) + .006 * Math.sin(a * 13 - b * 41);
    for (const s of [1, -1]) k.sheet(m, 14, 10, (u, v) => [(u - .5) * w, edge(u) * v - .12 * (1 - v), s * (d / 2 + pitted(u, v) - .012 * (Math.abs(u - .5) > .47 || v > .97 ? 1 : 0))], { tone, flip: s < 0, shade: (u, v) => (.7 + .3 * Math.min(1, v * 3)) * (s > 0 && v > .3 && v < .8 && Math.abs(u - .5) < .3 ? .86 + .14 * (Math.sin(v * 95) > -.2 ? 1 : 0) : 1) });
    k.sheet(m, 14, 1, (u, v) => [(u - .5) * w, edge(u), (.5 - v) * d], { tone: tone * 1.1 }); for (const s of [-1, 1]) k.sheet(m, 1, 6, (u, v) => [s * w / 2, edge(s > 0 ? 1 : 0) * v - .12 * (1 - v), (.5 - u) * d * s], { tone });
  });
}
// Iron railings with spears; bars missing here and there.
export function railings(k, x0, x1, z, { high = 1.35, gap = .15, lost = .06, m = "rust", tone = .3, lean = 0 } = {}) {
  k.at({ z, lean }, () => { for (const y of [.2, high - .22]) k.board(m, (x0 + x1) / 2, y, 0, x1 - x0, .035, .02, { tone, worn: .003 }); for (let x = x0; x <= x1 + .001; x += gap) { if (k.r() < lost) continue; const h = high + (k.r() - .5) * .03; k.tube(m, [[x, 0, 0], [x + (k.r() - .5) * .02, h, 0]], .0095, { sides: 5, tone, caps: false }); k.at({ x, y: h }, () => k.turned(m, [[.01, 0], [.026, .035], [0, .13]], { sides: 4, tone })); } });
}
// A heap or mound over a rectangle: `shape(u, v)` gives its height; made of what the ground is made of.
export const soil = (mud = .15, leaves = .9, earth = .35) => ({ tone: [mud, leaves, earth], dark: 0 });
// A bough, crooked as grown wood is: through these points, tapering, with twigs where asked.
export function bough(k, points, r0, r1, { m = "bark", tone = .8, twigs = 0, sides = 9, steps = null, knots = .12 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.isVector3 ? p : new THREE.Vector3(...p))), n = steps ?? points.length * 4, s = k.r() * 9, at = curve.getPoints(n); at.forEach((p, i) => { const w = r0 * .5 * knots * 4; if (i && i < n) p.add(new THREE.Vector3(Math.sin(i * 1.7 + s), Math.sin(i * 2.3 + s * 2), Math.cos(i * 1.9 + s)).multiplyScalar(w * .3)); });
  k.tube(m, at, (t) => (r0 + (r1 - r0) * t) * (1 + knots * Math.sin(t * 23 + s) * Math.sin(t * 11 + s * 2)), { sides, tone });
  for (let i = 0; i < twigs; i++) { const t = .25 + .75 * k.r(), p = curve.getPoint(t), way = curve.getTangent(t), side = new THREE.Vector3(k.r() - .5, k.r() - .4, k.r() - .5).normalize(), l = (r0 * 6 + .25) * (.5 + k.r()), q = p.clone().addScaledVector(way, l * .4).addScaledVector(side, l * .6), e = q.clone().addScaledVector(side, l * .3).addScaledVector(way, l * (k.r() - .2) * .6), r = (r0 + (r1 - r0) * t) * .42, arm = [p, p.clone().lerp(q, .5).add(new THREE.Vector3(0, .04 * l, 0)), q, e];
    if (r < .022) { k.tube(m, arm, (u) => r * (1 - .85 * u), { sides: 5, tone, caps: false }); continue; }
    // a thick one is grown, not nailed together: bent smoothly, knotted, and forked again towards its end
    const grown = new THREE.CatmullRomCurve3(arm), j = k.r() * 9, line = grown.getPoints(10); line.forEach((v, o) => { if (o && o < 10) v.add(new THREE.Vector3(Math.sin(o * 1.9 + j), Math.sin(o * 2.6 + j * 2), Math.cos(o * 2.2 + j)).multiplyScalar(r * .45)); }); k.tube(m, line, (u) => r * (1 - .9 * u) * (1 + .16 * Math.sin(u * 17 + j)), { sides: 7, tone, caps: false });
    for (let o = 0; o < 4; o++) { const u = .4 + .55 * k.r(), a = grown.getPoint(u), w = grown.getTangent(u), off = new THREE.Vector3(k.r() - .5, k.r() - .45, k.r() - .5).normalize(), far = l * (.22 + .3 * k.r()), b = a.clone().addScaledVector(w, far * .5).addScaledVector(off, far * .45), c = b.clone().addScaledVector(w, far * .35).addScaledVector(off, far * .5); k.tube(m, [a, b, c], (v) => r * .3 * (1 - .85 * v), { sides: 4, tone, caps: false }); }
  }
  return curve;
}
// A crow, a hand and a half long: hunched, or wings half open.
export function crow(k, x, y, z, { turn = 0, open = 0, size = 1, tip = 0 } = {}) {
  k.at({ x, y, z, turn, lean: tip, size }, () => {
    k.at({ y: .1, lean: -.62 }, () => k.turned("bark", [[0, -.15], [.035, -.12], [.062, -.04], [.066, .03], [.05, .09], [.036, .13], [.038, .16], [.03, .195], [0, .21]], { sides: 9, tone: .07 })); k.at({ y: .235, z: .12, lean: 1.75 }, () => k.turned("bark", [[.014, 0], [.011, .03], [0, .062]], { sides: 5, tone: .12 }));
    k.sheet("bark", 2, 3, (u, v) => [(u - .5) * (.05 + .05 * v), .07 - v * .08, -.09 - v * .15], { tone: .06 }); for (const s of [-1, 1]) { k.sheet("bark", 3, 4, (u, v) => open ? [s * (.05 + u * .3 * open), .15 + Math.sin(u * 2.4) * .1 * open - v * .03, .06 - v * (.2 + .06 * u)] : [s * (.058 + .012 * Math.sin(u * 3)), .16 - u * .1, .06 - v * .24 + u * .03], { tone: .06, flip: s < 0 }); k.tube("rust", [[s * .022, .05, -.01], [s * .024, 0, .012], [s * .024, 0, .05]], .005, { sides: 4, tone: .2, caps: false }); }
  });
}
// Somebody wrapped up, and hung there: a bundle the length of a person, or less. `m` what they are wrapped in.
export function bundle(k, x, y, z, { high = 1.75, wide = .24, m = "linen", tone = [.62, .6, .54], turn = 0, lean = 0, roll = 0, ties = 5, silk = false, head = true, down = false } = {}) {
  const girth = (v) => { const shoulders = Math.exp(-(((v - .72) / .13) ** 2)) * .34, hips = Math.exp(-(((v - .44) / .12) ** 2)) * .16, skull = head ? Math.exp(-(((v - .925) / .06) ** 2)) * .42 : .2, legs = smoothed(0, .3, v) * .5 + .2; return wide * (legs * (1 - smoothed(.76, .85, v)) + shoulders + hips + skull * .9) * Math.min(1, (1 - v) * 14 + .03) * Math.min(1, v * 16 + .25); };
  k.at({ x, y, z, turn, lean, roll: roll + (down ? PI : 0) }, () => {
    const s = k.r() * 9; k.sheet(m, 20, 34, (u, v) => { const a = u * PI * 2, tie = ties ? .86 + .14 * Math.min(1, Math.abs(((v * ties + .5) % 1) - .5) * 9) : 1, f = 1 + .07 * Math.sin(a * 3 + v * 14 + s) + .05 * Math.sin(a * 5 - v * 21 + s * 2), R = girth(v) * tie * f; return [Math.cos(a) * R * 1.12, v * high, Math.sin(a) * R * .86]; }, { flip: true, tone, shade: (u, v) => .72 + .28 * Math.sin(v * 40 + u * 9) });
    if (silk) k.sheet("silk", 14, 20, (u, v) => { const a = u * PI * 2, R = girth(v) * 1.14 + .03; return [Math.cos(a) * R * 1.12, v * high * 1.02 - .01, Math.sin(a) * R * .9]; }, { flip: true, fit: (u, v) => [u, v], tone: 1.1 }); else for (let i = 0; i < ties; i++) { const v = (i + .5) / ties, R = girth(v) * .93 + .008; k.tube("sack", Array.from({ length: 13 }, (_, j) => { const a = j / 12 * PI * 2; return [Math.cos(a) * R * 1.12, v * high + .012 * Math.sin(a * 2), Math.sin(a) * R * .88]; }), .009, { sides: 4, caps: false, tone: [.75, .5, .3] }); }
  });
}
const smoothed = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// A split-rail fence along z (or turned), with a rail down here and there.
export function rails(k, x, z0, z1, { gap = 2.1, high = 1.05, down = [], tone = .6 } = {}) {
  const n = Math.max(1, Math.round((z1 - z0) / gap)), step = (z1 - z0) / n; for (let i = 0; i <= n; i++) k.board("beam", x + span(k, -.05, .05), high * .5, z0 + i * step, .13, high + .16, .13, { tone: tone * span(k, .8, 1.1), roll: span(k, -.1, .1), lean: span(k, -.08, .08), along: 1, worn: .02 });
  for (let i = 0; i < n; i++) for (const [j, y] of [.36, .84].entries()) { const lost = down.some(([a, b]) => a === i && b === j), z = z0 + (i + .5) * step; if (lost) k.board("beam", x + .22, .2, z + .2, .075, .1, step * 1.02, { lean: .26, turn: .12, tone: tone * .9, worn: .02 }); else k.board("beam", x + .07 * (i % 2 ? 1 : -1), y * high, z, .075, .1, step * 1.08, { tone: tone * span(k, .8, 1.15), lean: span(k, -.03, .03), worn: .02 }); }
}
// Stalks of dead maize, as shapes to be planted many times over.
export function maize(seed) {
  return (k) => { const high = span(k, 1.75, 2.25), bend = span(k, -.12, .12), at = (t) => [bend * t * t, t * high, bend * .6 * t * t * Math.sin(seed)]; k.tube("corn", [0, .25, .5, .75, 1].map(at), (t) => .015 * (1 - .7 * t), { sides: 5, tone: [.85, .7, .45], caps: false });
    for (let i = 0; i < 9; i++) { const t = .14 + i * .092, p = at(t), a = i * 2.75 + span(k, -.4, .4), l = span(k, .5, .85) * (1 - t * .25), droop = span(k, .55, 1.15), w = span(k, .026, .042), c = Math.cos(a), s = Math.sin(a), twist = span(k, -1, 1); k.sheet("corn", 2, 6, (u, v) => { const o = v * l * (1 - .28 * v * droop), y = v * l * .75 - v * v * l * droop * 1.35, q = (u - .5) * 2 * w * Math.sin(Math.min(1, v * 1.25 + .16) * PI) ** .6, fold = Math.abs(u - .5) * w * .9, r = twist * v; return [p[0] + c * o - s * q * Math.cos(r), p[1] + y + fold + q * Math.sin(r), p[2] + s * o + c * q * Math.cos(r)]; }, { tone: [.95 * (1 - t * .1), .76, .46], shade: (u, v) => (.55 + .45 * Math.min(1, t * 1.6)) * (1 - .25 * v) }); }
    k.tube("corn", [at(1), [at(1)[0] + .02, high + .16, .02], [at(1)[0] + .06, high + .3, .05]], (t) => .007 * (1 - .6 * t), { sides: 4, tone: [1, .8, .5], caps: false }); for (let i = 0; i < 5; i++) { const a = i * 1.3; k.tube("corn", [at(1), [at(1)[0] + Math.cos(a) * .06, high + .13, Math.sin(a) * .06], [at(1)[0] + Math.cos(a) * .15, high + .2, Math.sin(a) * .15]], .004, { sides: 3, tone: [1, .8, .5], caps: false }); }
    if (k.r() < .7) { const p = at(.52); k.at({ x: p[0] + .03, y: p[1], z: p[2], roll: -.5, turn: k.r() * 6 }, () => k.turned("corn", [[.008, 0], [.024, .04], [.027, .11], [.018, .2], [.004, .25]], { sides: 7, tone: [1, .8, .5] })); } };
}
