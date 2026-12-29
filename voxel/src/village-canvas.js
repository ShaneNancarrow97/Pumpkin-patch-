// What the village makes out of cloth (cloth.js): tents cut in gores and drawn up to a crown, pleated walls, scalloped
// valances, awnings, curtains, bunting and pennants. Sizes are in the writer's own units, z towards its front.
import { vary } from "./voxels.js";
import { strut } from "./village-roofs.js";

const dim = (hex, k) => ((Math.min(255, ((hex >> 16) & 255) * k) | 0) << 16) | ((Math.min(255, ((hex >> 8) & 255) * k) | 0) << 8) | (Math.min(255, (hex & 255) * k) | 0);
export const ROPE = 0xd8bd84, GILT = 0xd9a441;
// A writer that has no cloth (a model on a shelf) gets the box round each sheet.
export function hang(f, corners, colour, options) {
  if (f.sheet) { f.sheet(corners, colour, options); return; }
  const lo = [0, 1, 2].map((a) => Math.min(...corners.map((p) => p[a]))), hi = [0, 1, 2].map((a) => Math.max(...corners.map((p) => p[a])));
  f.block((lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2, Math.max(.04, hi[0] - lo[0]), Math.max(.04, hi[1] - lo[1]), Math.max(.04, hi[2] - lo[2]), colour);
}
// Points round a ring, a seam then the middle of a gore, which sags in a little from its seams. Angle 0 is the front.
const seams = (gores, sag, turn) => Array.from({ length: gores * 2 }, (_, j) => { const a = turn + j * Math.PI / gores, k = j % 2 ? 1 - sag : 1; return [Math.sin(a) * k, Math.cos(a) * k]; });

// A round tent's roof: R out to its seams at the eaves, `top` at the crown, drawn in like a bell. lit: how much lamplight
// shows through it low down. Returns its line: how far out and how high at a share u of the way up.
export function canvasRoof(f, r, { x = 0, y, z = 0, R, top = .28, rise, gores = 20, rings = 9, bell = 1.5, sag = .02, turn = 0, colours, rope = ROPE, thick = .05, every = 1, lit = .8, high = .55 }) {
  const edge = seams(gores, sag, turn), at = (u) => [top + (R - top) * (1 - u) ** bell, y + rise * u], point = ([a, b], [q, h]) => [x + a * q, h, z + b * q], glow = (u) => lit * Math.max(0, 1 - u / high) ** 1.4;
  let down = 0;
  for (let k = 0; k < rings; k++) {
    const lo = at(k / rings), hi = at((k + 1) / rings), long = Math.hypot(lo[0] - hi[0], hi[1] - lo[1]), u = (k + .5) / rings, half = lo[0] * Math.PI / gores;
    for (let j = 0; j < gores * 2; j++) { const p = edge[j], q = edge[(j + 1) % (gores * 2)]; hang(f, [point(p, lo), point(q, lo), point(q, hi), point(p, hi)], dim(colours[(j >> 1) % colours.length], 1.06 - u * .34), { thin: [glow(k / rings), glow((k + 1) / rings)], at: [(j >> 1) * 3.7 + j % 2 * half, -down - long] }); }
    if (rope !== null) for (let i = 0; i < gores; i += every) { const p = edge[i * 2]; strut(f, [x + p[0] * (lo[0] + .015), lo[1] + .015, z + p[1] * (lo[0] + .015)], [x + p[0] * (hi[0] + .015), hi[1] + .015, z + p[1] * (hi[0] + .015)], thick, dim(rope, 1 - u * .3)); }
    down += long;
  }
  return at;
}
// Its wall, hung in pleats from the eaves. door: half the angle left open at the front.
export function canvasWall(f, r, { x = 0, y = 0, z = 0, R, high, gores = 20, turn = 0, pleats = 3, deep = .06, colours, door = 0, lit = .7, hem = .2 }) {
  const n = gores * pleats * 2, at = (j, out) => { const a = turn + j / n * Math.PI * 2, q = R + out + (j % 2 ? -deep : deep); return [x + Math.sin(a) * q, z + Math.cos(a) * q]; };
  for (let j = 0; j < n; j++) {
    const mid = turn + (j + .5) / n * Math.PI * 2, away = Math.abs(Math.atan2(Math.sin(mid), Math.cos(mid))); if (away < door) continue;
    const c = vary(colours[Math.floor(j / (pleats * 2)) % colours.length], .02, r), P = (t) => { const [a, b] = at(j, .05 * (1 - t)), [q, w] = at(j + 1, .05 * (1 - t)), h = y + high * t; return [[a, h, b], [q, h, w]]; };
    const rows = [[0, hem / high, .25, .4, .5], [hem / high, .55, .5, 1, 1], [.55, 1, 1, .45, .96]];
    for (const [t0, t1, foot, head, k] of rows) { const [a, b] = P(t0), [q, w] = P(t1); hang(f, [a, b, w, q], dim(c, k), { thin: [lit * foot, lit * head], at: [j * .21, (1 - t1) * high] }); }
  }
}
// A row of scallops along `points` (each [x, y, z]), a bobble where two meet and a gilt band over them.
export function valance(f, r, { points, closed = false, drop = .34, colours, trim = GILT, lit = .4, loose = .22, bobbles = true, out = 0 }) {
  const n = points.length - (closed ? 0 : 1);
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % points.length], c = colours[i % colours.length], cut = (h0, k0, h1, k1, w0, w1) => { const P = (k, h, w) => { const s = (1 - k) / 2, mix = (q) => [0, 1, 2].map((d) => a[d] + (b[d] - a[d]) * q); const [p, q] = [mix(s), mix(1 - s)]; return [[p[0], p[1] - h, p[2], w], [q[0], q[1] - h, q[2], w]]; }; const [p, q] = P(k0, h0, w0), [s, t] = P(k1, h1, w1); hang(f, [p, q, t, s], c, { thin: lit, at: [i * 2.3, 0] }); };
    cut(drop * .5, 1, 0, 1, loose * .5, 0); cut(drop * .82, .74, drop * .5, 1, loose * .82, loose * .5); cut(drop, .36, drop * .82, .74, loose, loose * .82);
    if (trim !== null) strut(f, a, b, .05, trim, .09);
    if (bobbles && trim !== null) f.block(a[0], a[1] - .1, a[2], .07, .1, .07, trim);
  }
}
export const ringPoints = ({ x = 0, y, z = 0, R, n, turn = 0 }) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * Math.PI * 2; return [x + Math.sin(a) * R, y, z + Math.cos(a) * R]; });

// Striped cloth from a high edge at the back to a lower one in front, sagging between, scallops along its lip.
// back and front: [y, z].
export function awning(f, r, { x = 0, w, back, front, n = 8, sag = .07, drop = .24, colours, lit = .8, trim = GILT, rows = 3, beam = null }) {
  const at = (t) => [back[0] + (front[0] - back[0]) * t - sag * Math.sin(t * Math.PI), back[1] + (front[1] - back[1]) * t], sw = w / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) { const [y1, z1] = at(k / rows), [y0, z0] = at((k + 1) / rows), a = x - w / 2 + i * sw; hang(f, [[a, y0, z0], [a + sw, y0, z0], [a + sw, y1, z1], [a, y1, z1]], vary(colours[i % colours.length], .015, r), { thin: [lit, lit * .7], at: [i * 3.1, k * .6] }); }
  valance(f, r, { points: Array.from({ length: n + 1 }, (_, i) => [x - w / 2 + i * sw, front[0], front[1] + .01]), drop, colours: [colours[1 % colours.length], colours[0]], trim, lit: lit * .6 });
  if (beam !== null) { strut(f, [x - w / 2, back[0] - .03, back[1]], [x + w / 2, back[0] - .03, back[1]], .08, beam); strut(f, [x - w / 2, front[0] - .05, front[1] - .05], [x + w / 2, front[0] - .05, front[1] - .05], .07, beam); }
}
// A curtain from x0 to x1 at height y1, gathered in to `tie` (an x) at a third of its height and falling straight from there.
export function curtain(f, r, { x0, x1, z, y0 = 0, y1, tie, folds = 7, deep = .07, colour, lit = .3, cord = GILT, out = .16 }) {
  const neck = y0 + (y1 - y0) * .36, wide = Math.abs(x1 - x0) * .15, sign = Math.sign((x0 + x1) / 2 - tie) || 1;
  const rows = [0, .3, .62, 1].map((t) => { const pull = t ** 1.7; return [y1 + (neck - y1) * t, (s) => x0 + (x1 - x0) * s + (tie + sign * wide * s * (x1 > x0 === sign > 0 ? 1 : -1) - (x0 + (x1 - x0) * s)) * pull]; }); rows.push([y0, (s) => tie + sign * wide * 1.5 * s * (x1 > x0 === sign > 0 ? 1 : -1)]);
  for (let k = 0; k + 1 < rows.length; k++) for (let j = 0; j < folds * 2; j++) { const a = j / (folds * 2), b = (j + 1) / (folds * 2), Z = (i, k2) => z + (i % 2 ? deep : -deep) * (k2 === 3 ? .5 : 1) + out * (k2 / 4), P = (s, i, k2) => [rows[k2][1](s), rows[k2][0], Z(i, k2)]; hang(f, [P(a, j, k + 1), P(b, j + 1, k + 1), P(b, j + 1, k), P(a, j, k)], dim(colour, j % 2 ? .82 : 1.06), { thin: lit, at: [j * .13, k * .5] }); }
  if (cord !== null) f.block(tie + sign * wide * .4, neck - .06, z + out * .75, wide * 1.7, .1, .24, cord);
}
// Pennants on a sagging line. every: how far apart they hang.
export function bunting(f, r, a, b, { sag = .35, every = .42, size = .3, colours, line = 0x2a2430 }) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(long / every)), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), m = at((i + .5) / n); strut(f, p, q, .022, line); const s = at((i + .14) / n), e = at((i + .86) / n); hang(f, [[m[0], m[1] - size, m[2], .5], e, s], colours[i % colours.length], { thin: .3 }); }
}
// A flag flying from (x, y, z) the way `yaw` looks, tapering to a swallow's tail.
export function pennant(f, r, { x, y, z, long = 1.2, high = .46, yaw = 0, colours, droop = .12, parts = 5 }) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), at = (t, s) => { const w = high * (1 - t * .55), o = Math.sin(t * 4.4) * .07 * t; return [x + sn * long * t + cs * o, y - droop * t * t * long + s * w / 2, z + cs * long * t - sn * o, t * .9]; };
  for (let k = 0; k < parts; k++) { const a = k / parts, b = (k + 1) / parts, tail = k === parts - 1; for (const [s0, s1, c] of [[0, 1, colours[0]], [-1, 0, colours[1 % colours.length]]]) { const mid = at(a + (b - a) * .1, 0); if (tail) hang(f, s0 === 0 ? [mid, at(b, .9), at(a, 1), at(a, 0)] : [at(a, -1), at(b, -.9), mid, at(a, 0)], c, { thin: .25 }); else hang(f, [at(a, s0), at(b, s0), at(b, s1), at(a, s1)], c, { thin: .25, at: [a * 3, 0] }); } }
}
