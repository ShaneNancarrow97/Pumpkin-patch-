// Roofs cut to a curve: they leave the wall gently and climb steeply, and their corners lift, so nothing on them is a
// step. Every slate is its own thin slab, tilted to lie on the one below (voxels.js slab()); beneath them a solid core
// keeps the light out and throws the shadow. A gable roof, a hipped or cut-off one, a many-sided spire and a little
// pent hood share one slope. Sizes are in the writer's own units.
import { vary } from "./voxels.js";

const pick = (list, r) => list[(r() * list.length) | 0];
const dim = (hex, k) => ((Math.min(255, ((hex >> 16) & 255) * k) | 0) << 16) | ((Math.min(255, ((hex >> 8) & 255) * k) | 0) << 8) | (Math.min(255, (hex & 255) * k) | 0);
const TIMBER = 0x3e2a20, GILT = 0xd9a441, SHADE = 0x1d1622, MOSS = [0x46563a, 0x525f3c, 0x3a4a36];
const blend = (a, b, t) => { let c = 0; for (const s of [16, 8, 0]) c |= Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return c; };

// How high a roof stands a share t of the way in from its eaves (0 to 1 of its rise). kick: how gently it starts.
export const sweep = (t, kick = .46) => t * kick + t * t * (1 - kick);
// Where the courses begin, as shares of the run, so that each is as long as the next measured up the slope.
export function courses(run, rise, kick, size, cut = 1) {
  const N = 72, at = [0]; for (let i = 1; i <= N; i++) at.push(at[i - 1] + Math.hypot(run * cut / N, rise * (sweep(cut * i / N, kick) - sweep(cut * (i - 1) / N, kick))));
  const n = Math.max(3, Math.round(at[N] / size)), out = []; let j = 0;
  for (let k = 0; k <= n; k++) { const want = at[N] * k / n; while (j < N - 1 && at[j + 1] < want) j++; out.push(cut * (j + (want - at[j]) / (at[j + 1] - at[j])) / N); }
  return out;
}
// A writer that only knows upright boxes (a model on a shelf) gets the box round each slab.
const laying = (f) => f.slab ? f : { block: (...a) => f.block(...a), slab(x, y, z, w, h, d, c, { yaw = 0, pitch = 0 } = {}) {
  const t = Math.abs(Math.sin(pitch)), k = Math.abs(Math.cos(pitch)), tall = h * k + d * t * .5, deep = d * k, across = Math.abs(Math.sin(yaw)) > .5; f.block(x, y - tall / 2, z, across ? deep : w, tall, across ? w : deep, c); } };

// One slope of slates. It faces `yaw` (0 is the writer's front); its eaves stand `out` from (x, z) and it runs `run` in
// from there. half: half its width at the eaves, losing `shrink` by the top. lift: how much its corners rise.
export function slope(f, r, { x, y, z, yaw = 0, run, out = run, rise, kick, half, shrink = 0, cut = 1, lift = 0, far = .42, course = .36, thick = .06, slates, band = null, accent = null, moss = .03, worn = 0 }) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), ts = courses(run, rise, kick, course, cut), n = ts.length - 1, holes = [], from = r() * 6;
  if (worn) for (let i = 0; i < 3; i++) holes.push([(r() * 1.6 - .8) * half, 1 + r() * (n - 3), .45 + r() * .5]);
  for (let k = 0; k < n; k++) {
    const t0 = ts[k], t1 = ts[k + 1], dy = rise * (sweep(t1, kick) - sweep(t0, kick)), dz = run * (t1 - t0), long = Math.hypot(dz, dy), steep = Math.atan2(dy, dz), tm = t0 + (t1 - t0) * .62;
    const wide = half - shrink * (t0 + t1) / 2, m = Math.max(1, Math.round(wide * 2 / far)), w = wide * 2 / m, high = y + rise * sweep(tm, kick), special = band?.includes(k);
    for (let i = k % 2 ? -1 : 0; i < m; i++) {
      const a = Math.max(-wide, -wide + (i + (k % 2 ? .5 : 0)) * w), b = Math.min(wide, -wide + (i + (k % 2 ? 1.5 : 1)) * w); if (b - a < w * .2) continue;
      const s = (a + b) / 2, u = s / half, slip = (r() - .5) * .035 * (worn ? 2.4 : 1), prop = .1 + (r() - .5) * .03, o = out - run * tm - slip * Math.cos(steep), up = lift * u * u;
      if (worn && holes.some(([hs, hk, size]) => Math.hypot(s - hs, (k - hk) * course) < size)) { f.slab(x + s * cs + o * sn, high + up - .01, z - s * sn + o * cs, b - a, .04, .07, 0x7e604a, { yaw, pitch: steep }); continue; }
      const grown = Math.sin(s * 1.9 + from) * Math.cos(k * .8 - from * 1.7 + s * .6), own = special && accent ? accent[(i + k & 1) % accent.length] : pick(slates, r), c = r() < moss * (k < n * .4 ? 2.6 : .7) * (grown > .1 ? 1.9 : .15) ? blend(own, pick(MOSS, r), .5 + r() * .4) : own;
      const proud = thick / 2 + .03; f.slab(x + s * cs + (o + Math.sin(steep) * proud) * sn, high + slip * Math.sin(steep) + up + Math.cos(steep) * proud, z - s * sn + (o + Math.sin(steep) * proud) * cs,
        b - a - .018, thick, long * 1.32, vary(c, .085, r), { yaw, pitch: steep - prop, roll: Math.atan(2 * lift * u / half) });
    }
  }
  return ts;
}
// Rounded caps along a line: a ridge (level, or lifting at its ends) or a hip coming down a corner.
export function cap(f, r, x, y, z, { yaw = 0, pitch = 0, roll = 0, long, colour, size = 1 }) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), c = () => vary(colour, .07, r);
  f.slab(x, y + .05 * size, z, long, .07 * size, .17 * size, c(), { yaw, pitch, roll, whole: true });
  for (const s of [-1, 1]) f.slab(x + s * .115 * size * sn, y - .005 * size, z + s * .115 * size * cs, long, .06 * size, .17 * size, c(), { yaw, pitch: s * .82, roll, whole: true });
}
function finial(f, x, y, z, k = 1, metal = GILT, post = TIMBER) {
  f.block(x, y - .1 * k, z, .13 * k, .42 * k, .13 * k, post); f.block(x, y + .3 * k, z, .2 * k, .06 * k, .2 * k, metal); f.block(x, y + .36 * k, z, .15 * k, .16 * k, .15 * k, metal); f.block(x, y + .52 * k, z, .06 * k, .3 * k, .06 * k, metal);
}

// A ridge along local x (along "x") or z, its slopes falling to either side. (x, z): the middle of the ridge. y: the
// eaves. run: from the ridge's line out to the eaves. long: end to end, verges and all. wall: half the length of the
// house beneath, where its gable walls stand, and deep: half its depth. gable: their colour (null: none).
export function gableRoof(f0, r, { x = 0, y, z = 0, along = "x", run, rise, long, wall = long / 2 - .3, deep = run - .4, kick = .46, lift = .2, slates, trim = 0xf3e6c8, ridge = dim(slates[0], .7), gable = null, far = .42, course = .36, moss, worn = 0, band = null, accent = null, tails = true, finials = GILT, core = SHADE, drops = true }) {
  const g = laying(f0), turned = along === "z";
  const f = turned ? { block: (a, h, b, w, t, d, c, on) => g.block(x + b, h, z - a, d, t, w, c, on), slab: (a, h, b, w, t, d, c, o = {}) => g.slab(x + b, h, z - a, w, t, d, c, { ...o, yaw: (o.yaw ?? 0) + Math.PI / 2 }) }
    : { block: (a, h, b, w, t, d, c, on) => g.block(x + a, h, z + b, w, t, d, c, on), slab: (a, h, b, w, t, d, c, o) => g.slab(x + a, h, z + b, w, t, d, c, o) };
  const half = long / 2, high = (t) => y + rise * sweep(t, kick), lean = (t0, t1) => Math.atan2(high(t1) - high(t0), run * (t1 - t0));
  for (const yaw of [0, Math.PI]) slope(f, r, { x: 0, y, z: 0, yaw, run, rise, kick, half, lift, far, course, slates, band, accent, moss: moss ?? (worn ? .16 : .03), worn });
  // The core, inside the curve all the way up, and a floor to it that shades the wall.
  const K = 9; for (let k = 0; k < K; k++) { const t0 = k / K, t1 = (k + 1) / K, q = run * (1 - t1) - .02; if (q > .04) f.block(0, high(t0) - .1, 0, wall * 2 - .06, high(t1) - high(t0), q * 2, core); }
  f.block(0, y - .13, 0, long - .16, .07, run * 2 - .16, dim(TIMBER, 1.05));
  const S = Math.max(5, Math.round(Math.hypot(run, rise) / .62)), shares = courses(run, rise, kick, Math.hypot(run, rise) / S), top = lift;
  for (const e of [-1, 1]) {
    if (gable !== null) { const N = Math.max(10, Math.round(rise / .15)); for (let k = 0; k < N; k++) { const t0 = k / N, t1 = (k + 1) / N, q = Math.min(deep, run * (1 - (t0 + t1) / 2) - .02); if (q > .03) f.block(e * wall, high(t0) - .08, 0, .12, high(t1) - high(t0) + .004, q * 2, gable); } }
    // Boards under the verge, the carved bargeboard along it and its drops.
    for (let k = 0; k < shares.length - 1; k++) for (const s of [-1, 1]) {
      const t0 = shares[k], t1 = shares[k + 1], tm = (t0 + t1) / 2, pitch = lean(t0, t1), d = Math.hypot(run * (t1 - t0), high(t1) - high(t0)), yaw = s > 0 ? 0 : Math.PI, o = s * run * (1 - tm), h = high(tm), over = half - wall;
      if (over > .12) f.slab(e * (wall + over / 2), h + top * .55 - .035, o, over + .06, .05, d * 1.05, dim(TIMBER, 1.25), { yaw, pitch, whole: true });
      f.slab(e * (half + .02), h + top - .02, o, .09, .24, d * 1.06, trim, { yaw, pitch, whole: true }); f.slab(e * (half + .05), h + top - .135, o, .07, .05, d * 1.05, dim(trim, .72), { yaw, pitch, whole: true });
      if (drops && k % 2 === 0) f.block(e * (half + .02), h + top - .27, o, .07, .12, .1, dim(trim, .86));
    }
    if (finials) finial(f, e * (half - .04), high(1) + top, 0, Math.min(1, .5 + rise * .16), finials);
  }
  // The ridge's caps, the gutter board and the rafters' tails.
  const n = Math.max(4, Math.round(long / .36)); for (let i = 0; i < n; i++) { const s = -half + (i + .5) * long / n, u = s / half; cap(f, r, s, high(1) + lift * u * u, 0, { roll: Math.atan(2 * lift * u / half), long: long / n - .012, colour: ridge, size: Math.min(1.15, .7 + rise * .12) }); }
  const m = Math.max(3, Math.round(long / 1.1)); for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const a = -half + (i + .5) * long / m, u = a / half, roll = Math.atan(2 * lift * u / half) * s; f.slab(a, y + lift * u * u - .035, s * (run + .015), long / m + .01, .12, .06, trim, { yaw: s > 0 ? 0 : Math.PI, roll, whole: true }); }
  if (tails) { const q = Math.round(wall * 2 / .62), pitch = lean(0, .12); for (const s of [-1, 1]) for (let i = 0; i <= q; i++) { const a = -wall + .1 + i * (wall * 2 - .2) / q; f.slab(a, y - .1 + Math.sin(pitch) * .22, s * (run - .24), .1, .11, .46, dim(TIMBER, 1.3), { yaw: s > 0 ? 0 : Math.PI, pitch, whole: true }); } }
  return { top: high(1), at: high };
}

// Four slopes over a rectangle w by d. inset: how far in they run (half the shorter side for a full hip; less leaves a
// flat top, a mansard, whose half-sizes and height are returned).
export function hipRoof(f0, r, { x = 0, y, z = 0, w, d, rise, inset = Math.min(w, d) / 2, kick = .3, lift = .1, slates, ridge = dim(slates[0], .7), trim = null, far = .42, course = .36, moss, band = null, accent = null, core = SHADE }) {
  const f = laying(f0), hw = w / 2, hd = d / 2, high = (t) => y + rise * sweep(t, kick), common = { x, y, z, run: inset, rise, kick, lift, far, course, slates, moss, band, accent, shrink: inset };
  for (const [yaw, out, half] of [[0, hd, hw], [Math.PI, hd, hw], [Math.PI / 2, hw, hd], [-Math.PI / 2, hw, hd]]) slope(f, r, { ...common, yaw, out, half });
  const K = 8; for (let k = 0; k < K; k++) { const t0 = k / K, t1 = (k + 1) / K, i = inset * t1 + .02; if (hw - i > .03 && hd - i > .03) f.block(x, high(t0) - .08, z, (hw - i) * 2, high(t1) - high(t0), (hd - i) * 2, core); }
  f.block(x, y - .1, z, w - .1, .07, d - .1, dim(TIMBER, 1.05));
  const n = Math.max(4, Math.round(Math.hypot(inset * 1.414, rise) / .42)), ts = courses(inset * 1.414, rise, kick, Math.hypot(inset * 1.414, rise) / n), size = Math.min(1.1, .7 + rise * .1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < ts.length - 1; k++) {
    const t0 = ts[k], t1 = ts[k + 1], tm = (t0 + t1) / 2, i = inset * tm, up = high(t1) - high(t0), flat = inset * 1.414 * (t1 - t0), yaw = Math.atan2(-sz, sx);
    cap(f, r, x + sx * (hw - i), high(tm) + lift * (1 - tm) + .02, z + sz * (hd - i), { yaw, roll: -Math.atan2(up, flat), long: Math.hypot(up, flat) * 1.05, colour: ridge, size });
  }
  if (trim !== null) for (const [a, b, wide, deep] of [[0, hd, w, .08], [0, -hd, w, .08], [hw, 0, .08, d], [-hw, 0, .08, d]]) f.block(x + a, y - .1, z + b, wide + .06, .12, deep + .02, trim);
  const top = { y: high(1), hw: hw - inset, hd: hd - inset };
  if (Math.abs(w - d) > .3 && inset > Math.min(w, d) / 2 - .05) { const run = Math.abs(w - d), m = Math.max(2, Math.round(run / .36)); for (let i = 0; i < m; i++) { const s = -run / 2 + (i + .5) * run / m; cap(f, r, x + (w > d ? s : 0), top.y, z + (w > d ? 0 : s), { yaw: w > d ? 0 : Math.PI / 2, long: run / m, colour: ridge, size }); } }
  return top;
}

// A spire of `sides` faces round (x, z): R out to the middle of a side at the eaves, drawn in like a witch's hat.
export function spireRoof(f0, r, { x = 0, y, z = 0, R, rise, sides = 8, kick = .2, lift = .06, slates, ridge = dim(slates[0], .7), far = .34, course = .34, moss = .02, band = null, accent = null, core = SHADE, turn = sides === 4 ? 0 : Math.PI / sides, hips = true }) {
  const f = laying(f0), reach = Math.tan(Math.PI / sides), high = (t) => y + rise * sweep(t, kick), corner = 1 / Math.cos(Math.PI / sides);
  for (let i = 0; i < sides; i++) slope(f, r, { x, y, z, yaw: turn + i / sides * Math.PI * 2, run: R, rise, kick, lift, half: R * reach, shrink: R * reach, cut: .97, far, course, slates, moss, band, accent });
  const K = 9; for (let k = 0; k < K; k++) { const t1 = (k + 1) / K, q = R * (1 - t1) * (sides === 4 ? 1 : .74); if (q > .02) f.block(x, high(k / K) - .05, z, q * 2, high(t1) - high(k / K), q * 2, core); }
  if (sides > 4) f.block(x, y - .06, z, R * 1.5, .06, R * 1.5, dim(TIMBER, 1.05));
  if (hips) { const ts = courses(R * corner, rise, kick, .46, .95); for (let i = 0; i < sides; i++) { const a = turn + (i + .5) / sides * Math.PI * 2; for (let k = 0; k < ts.length - 1; k++) { const t0 = ts[k], t1 = ts[k + 1], tm = (t0 + t1) / 2, q = R * corner * (1 - tm), up = high(t1) - high(t0), flat = R * corner * (t1 - t0);
    f.slab(x + Math.sin(a) * q, high(tm) + lift * (1 - tm) + .035, z + Math.cos(a) * q, .11, .07, Math.hypot(up, flat) * 1.06, vary(ridge, .06, r), { yaw: a, pitch: Math.atan2(up, flat), whole: true }); } } }
  return { top: high(1), at: high };
}

// A little pent hood over a window or a door: `rows` courses falling forward from the wall at (x, z). y: its lower edge.
export function hood(f0, r, { x, y, z, w, depth = .4, rise = .24, rows = 2, slates, far = .26, side = 0 }) {
  const f = laying(f0), yaw = side ? side * Math.PI / 2 : 0, sn = Math.sin(yaw), cs = Math.cos(yaw), steep = Math.atan2(rise, depth), long = Math.hypot(rise, depth) / rows, n = Math.max(2, Math.round(w / far));
  for (let k = 0; k < rows; k++) for (let i = k % 2 ? -1 : 0; i < n; i++) { const a = Math.max(-w / 2, -w / 2 + (i + (k % 2 ? .5 : 0)) * w / n), b = Math.min(w / 2, -w / 2 + (i + (k % 2 ? 1.5 : 1)) * w / n); if (b - a < .05) continue; const s = (a + b) / 2, t = (k + .6) / rows, o = depth * (1 - t) + .02;
    f.slab(x + s * cs + o * sn, y + rise * t + .03, z - s * sn + o * cs, b - a - .014, .05, long * 1.3, vary(pick(slates, r), .08, r), { yaw, pitch: steep - .1 }); }
  f.slab(x + depth * .5 * sn, y + rise * .5 - .02, z + depth * .5 * cs, w - .04, .04, Math.hypot(rise, depth), dim(TIMBER, 1.2), { yaw, pitch: steep, whole: true });
}
// A beam, a pole or a taut rope from one point to another.
export function strut(f, [ax, ay, az], [bx, by, bz], w, colour, deep = w) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, long = Math.hypot(dx, dy, dz); if (!long) return;
  if (!f.slab) { const n = Math.max(1, Math.ceil(long / Math.max(w, .3))); for (let i = 0; i < n; i++) { const t = (i + .5) / n; f.block(ax + dx * t, ay + dy * t - w / 2, az + dz * t, w, w, w, colour); } return; }
  f.slab((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, w, deep, long, colour, { yaw: Math.atan2(dx, dz), pitch: -Math.asin(dy / long), whole: true });
}
