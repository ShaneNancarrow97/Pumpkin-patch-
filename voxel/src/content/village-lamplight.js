// The village's lamplight as numbers. Every lamp, lit window and carved pumpkin is laid into two pictures of the
// valley seen from above, in world units (three's x and z):
//   light: the colour that falls on each spot (square root), and in alpha how high the light hangs;
//   way:   how far off the light stands, across and along, then how much open sky the spot has, then the moon's shade.
// Lamps throw soft shadows over whatever stands up from the ground, windows shine only outwards, and every foot and
// wall gathers its own shade. Pure numbers, so tests can read the light at any spot (src/village-lamplight.js gives
// the pictures to the village's materials). Painted a tile at a time, so a change repaints only the ground it touches.
export const LAMP_FIELD = Object.freeze({
  texel: 3,             // texels a world unit
  tile: 64,             // texels along a tile's side
  low: -6, rise: 36,    // the heights alpha can tell: from `low`, over `rise`
  reach: 16,            // the farthest offset `way` can tell, either side
  step: .4,             // what may stand on what: how much daylight there can be between a box and what holds it up
});
// Where the moon stands (three's axes), as the village's own light has it.
export const MOON = Object.freeze({ x: .42, y: .78, z: .46 });
const smooth = (t) => { const k = t <= 0 ? 0 : t >= 1 ? 1 : t; return k * k * (3 - 2 * k); };
const T = LAMP_FIELD.texel, CELL = 1 / T;

export function createLampField({ x0, z0, x1, z1 }, groundAt) {
  const w = Math.max(1, Math.round((x1 - x0) * T)), h = Math.max(1, Math.round((z1 - z0) * T)), n = w * h;
  const floor = new Float32Array(n), light = new Uint8Array(n * 4), way = new Uint8Array(n * 4);
  // The ground is asked every two units and smoothed between; only where it steps (a terrace's edge) is it asked closely.
  const S = 6, cw = Math.ceil(w / S) + 1, ch = Math.ceil(h / S) + 1, coarse = new Float32Array(cw * ch);
  for (let b = 0; b < ch; b++) for (let a = 0; a < cw; a++) coarse[b * cw + a] = groundAt(x0 + a * S * CELL, z0 + b * S * CELL);
  for (let b = 0; b < ch - 1; b++) for (let a = 0; a < cw - 1; a++) {
    const p = coarse[b * cw + a], q = coarse[b * cw + a + 1], r = coarse[b * cw + cw + a], s = coarse[b * cw + cw + a + 1], steps = Math.max(p, q, r, s) - Math.min(p, q, r, s) > 1;
    for (let j = b * S; j < Math.min(h, b * S + S); j += steps ? 2 : 1) for (let i = a * S; i < Math.min(w, a * S + S); i += steps ? 2 : 1) {
      if (!steps) { const u = (i - a * S + .5) / S, v = (j - b * S + .5) / S; floor[j * w + i] = (p + (q - p) * u) * (1 - v) + (r + (s - r) * u) * v; continue; }
      const y = groundAt(x0 + (i + 1) * CELL, z0 + (j + 1) * CELL); floor[j * w + i] = y; if (i + 1 < w) floor[j * w + i + 1] = y; if (j + 1 < h) { floor[(j + 1) * w + i] = y; if (i + 1 < w) floor[(j + 1) * w + i + 1] = y; }
    }
  }
  for (let at = 0; at < n; at++) { way[at * 4] = way[at * 4 + 1] = 128; way[at * 4 + 2] = way[at * 4 + 3] = 255; }
  return { x0, z0, w, h, floor, tops: floor.slice(), light, way, highest: 0 };
}
// The tiles of a field that a stretch of ground touches, as { i0, j0, i1, j1 } in texels.
export function lampTiles(field, bounds = null) {
  const S = LAMP_FIELD.tile, out = [], a0 = bounds ? Math.max(0, Math.floor((bounds.x0 - field.x0) * T / S)) : 0, b0 = bounds ? Math.max(0, Math.floor((bounds.z0 - field.z0) * T / S)) : 0;
  const a1 = Math.min(Math.ceil(field.w / S) - 1, bounds ? Math.floor((bounds.x1 - field.x0) * T / S) : 1e9), b1 = Math.min(Math.ceil(field.h / S) - 1, bounds ? Math.floor((bounds.z1 - field.z0) * T / S) : 1e9);
  for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) out.push({ key: b * 4096 + a, i0: a * S, j0: b * S, i1: Math.min(field.w, a * S + S), j1: Math.min(field.h, b * S + S) });
  return out;
}

// ---- What stands in the way ---------------------------------------------------------------------------------------
// Boxes are eight numbers each: middle x and z, half its width and depth, the cosine and sine it is turned by, its
// foot and its top.
export const BOX = 8;
// Stands these lists of boxes on the ground within a stretch of it. A box counts only where something holds it up (the ground or
// another box), so walls are walls to their full height and eaves, arches and awnings let a lamp shine beneath them.
export function standBoxes(field, lists, bounds = null) {
  const { x0, z0, w, h, floor, tops } = field, B = bounds ?? { x0, z0, x1: x0 + w * CELL, z1: z0 + h * CELL };
  const ci0 = Math.max(0, Math.floor((B.x0 - x0) * T)), ci1 = Math.min(w - 1, Math.ceil((B.x1 - x0) * T)), cj0 = Math.max(0, Math.floor((B.z0 - z0) * T)), cj1 = Math.min(h - 1, Math.ceil((B.z1 - z0) * T));
  for (let j = cj0; j <= cj1; j++) tops.set(floor.subarray(j * w + ci0, j * w + ci1 + 1), j * w + ci0);
  const near = [];
  for (const boxes of lists) for (let o = 0; o < boxes.length; o += BOX) { const r = boxes[o + 2] + boxes[o + 3]; if (boxes[o] + r > B.x0 && boxes[o] - r < B.x1 && boxes[o + 1] + r > B.z0 && boxes[o + 1] - r < B.z1) near.push(boxes, o); }
  const order = Array.from({ length: near.length / 2 }, (_, i) => i).sort((a, b) => near[a * 2][near[a * 2 + 1] + 6] - near[b * 2][near[b * 2 + 1] + 6]);
  for (const k of order) {
    const b = near[k * 2], o = near[k * 2 + 1], cx = b[o], cz = b[o + 1], c = b[o + 4], s = b[o + 5], foot = b[o + 6], top = b[o + 7];
    // A post thinner than a texel still takes one.
    const hw = Math.max(b[o + 2], CELL * .5), hd = Math.max(b[o + 3], CELL * .5), rx = Math.abs(c) * hw + Math.abs(s) * hd, rz = Math.abs(s) * hw + Math.abs(c) * hd;
    const i0 = Math.max(ci0, Math.floor((cx - rx - x0) * T)), i1 = Math.min(ci1, Math.floor((cx + rx - x0) * T)), j0 = Math.max(cj0, Math.floor((cz - rz - z0) * T)), j1 = Math.min(cj1, Math.floor((cz + rz - z0) * T));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const at = j * w + i; if (top <= tops[at] || foot > tops[at] + LAMP_FIELD.step) continue;
      const dx = x0 + (i + .5) * CELL - cx, dz = z0 + (j + .5) * CELL - cz; if (Math.abs(dx * c + dz * s) > hw || Math.abs(dz * c - dx * s) > hd) continue;
      tops[at] = top;
    }
  }
  return order.length;
}

// ---- The light -----------------------------------------------------------------------------------------------------
// A lamp stands inside its own cage and under its own hat: how far from it that reaches, so that it does not shade itself.
function clearOf(field, s) {
  const { x0, z0, w, h, tops } = field; let far = .5;
  const look = (ux, uz, most) => { for (let d = 0; d <= most; d += CELL) { const i = Math.floor((s.x + ux * d - x0) * T), j = Math.floor((s.z + uz * d - z0) * T); if (i < 0 || j < 0 || i >= w || j >= h || tops[j * w + i] <= s.y - .15) return; far = Math.max(far, d + .45); } };
  if (s.nx || s.nz) look(s.nx, s.nz, .8); else for (let k = 0; k < 8; k++) look(Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4), 1.7);
  return far;
}
// How much of a flame shows from a texel, walked a texel at a time over whatever stands between.
function shows(field, i, j, base, s, dist, clear) {
  const { w, h, tops, x0, z0 } = field, far = (dist - clear) * T; if (far <= 1.2) return 1;
  const ux = (s.x - x0) * T - i - .5, uz = (s.z - z0) * T - j - .5, long = Math.hypot(ux, uz), ax = ux / long, az = uz / long, climb = (s.y - base) / dist * CELL; let over = -9;
  for (let k = 1.5; k < far; k++) {
    const a = Math.floor(i + .5 + ax * k), b = Math.floor(j + .5 + az * k); if (a < 0 || b < 0 || a >= w || b >= h) break;
    const up = tops[b * w + a] - base - climb * k; if (up > over) { over = up; if (over > .42) return 0; }
  }
  return 1 - smooth((over + .16) / .58);
}
const AROUND = [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]].map(([a, b]) => [.4, 1.05, 2.3].map((d) => [Math.round(a * d * T), Math.round(b * d * T), d]));
const long = Math.hypot(MOON.x, MOON.z), MX = MOON.x / long, MZ = MOON.z / long, MOON_CLIMB = MOON.y / long;

// Paints one tile. lamps: { x, y, z, r, power, colour, nx?, nz? } (nx, nz: which way a window looks).
// crowns: { x, z, r, y, depth? } the heads of trees, which shade the ground but let a lamp shine beneath them.
export function paintLampTile(field, tile, lamps, crowns = []) {
  const { x0, z0, w, h, tops, light, way } = field, { i0, j0, i1, j1 } = tile, tw = i1 - i0, th = j1 - j0, n = tw * th;
  const red = new Float32Array(n), green = new Float32Array(n), blue = new Float32Array(n), sum = new Float32Array(n), high = new Float32Array(n), ox = new Float32Array(n), oz = new Float32Array(n);
  const bx0 = x0 + i0 * CELL, bx1 = x0 + i1 * CELL, bz0 = z0 + j0 * CELL, bz1 = z0 + j1 * CELL; let used = 0;
  for (const s of lamps) {
    if (s.x + s.r < bx0 || s.x - s.r > bx1 || s.z + s.r < bz0 || s.z - s.r > bz1) continue; used++;
    const clear = s.clear ??= clearOf(field, s), [cr, cg, cb] = s.colour, a0 = Math.max(i0, Math.floor((s.x - s.r - x0) * T)), a1 = Math.min(i1 - 1, Math.floor((s.x + s.r - x0) * T)), b0 = Math.max(j0, Math.floor((s.z - s.r - z0) * T)), b1 = Math.min(j1 - 1, Math.floor((s.z + s.r - z0) * T)), window = !!(s.nx || s.nz);
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      const dx = s.x - (x0 + (i + .5) * CELL), dz = s.z - (z0 + (j + .5) * CELL), dist = Math.sqrt(dx * dx + dz * dz), d = dist / s.r; if (d >= 1) continue;
      const base = tops[j * w + i]; let f = s.power * (.62 * (1 - smooth(d)) + .6 * smooth(1 - d * 2.3)); if (base > s.y + .3) continue;
      if (window) { const out = -(dx * s.nx + dz * s.nz); if (out <= 0) continue; f *= Math.min(1, 1.5 * out / Math.sqrt(dist * dist + (s.y - base) ** 2 + .05)); }
      if (f < .006) continue; const seen = shows(field, i, j, base, s, dist, clear), g = f * seen, k = (j - j0) * tw + i - i0, t = g + f * .03;
      red[k] += cr * g; green[k] += cg * g; blue[k] += cb * g; sum[k] += t; high[k] += s.y * t; ox[k] += dx * t; oz[k] += dz * t;
    }
  }
  // The sky each spot can see past what stands round it, and the moon past what stands towards it.
  const open = new Float32Array(n).fill(1), dim = new Float32Array(n), R = 7, climb = MOON_CLIMB * CELL;
  const lowest = new Float32Array(1); lowest[0] = Infinity;
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const base = tops[j * w + i], k = (j - j0) * tw + i - i0; let taken = 0;
    for (const ray of AROUND) { let most = 0; for (const [a, b, d] of ray) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= w || q >= h) continue; const up = tops[q * w + p] - base; if (up > .06) { const v = up / Math.sqrt(up * up + d * d); if (v > most) most = v; } } taken += most; }
    if (taken) open[k] = 1 - .66 * taken / 8;
    let over = -9; const most = Math.min(150, (field.highest - base) / climb);
    for (let s = 1.5; s < most; s++) { const a = Math.floor(i + .5 + MX * s), b = Math.floor(j + .5 + MZ * s); if (a < 0 || b < 0 || a >= w || b >= h) break; const up = tops[b * w + a] - base - climb * s; if (up > over) { over = up; if (over > .5) break; } if (s > R * 4) s += .8; }
    dim[k] = smooth((over + .25) / .75);
  }
  for (const c of crowns) {
    const sx = c.x - MX * c.y / MOON_CLIMB, sz = c.z - MZ * c.y / MOON_CLIMB, depth = c.depth ?? .7;
    if (Math.max(c.x, sx) + c.r * 1.3 < bx0 || Math.min(c.x, sx) - c.r * 1.3 > bx1 || Math.max(c.z, sz) + c.r * 1.3 < bz0 || Math.min(c.z, sz) - c.r * 1.3 > bz1) continue;
    for (const [px, pz, r, into, much] of [[c.x, c.z, c.r * 1.15, open, .42 * depth], [sx, sz, c.r * 1.05, dim, depth]]) {
      const a0 = Math.max(i0, Math.floor((px - r - x0) * T)), a1 = Math.min(i1 - 1, Math.floor((px + r - x0) * T)), b0 = Math.max(j0, Math.floor((pz - r - z0) * T)), b1 = Math.min(j1 - 1, Math.floor((pz + r - z0) * T));
      for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
        const X = x0 + (i + .5) * CELL, Z = z0 + (j + .5) * CELL, d = Math.hypot(X - px, Z - pz) / r; if (d >= 1) continue; const k = (j - j0) * tw + i - i0; if (tops[j * w + i] > c.top) continue;
        // Moonlight finds its way through a crown in flecks.
        const fleck = .5 + .5 * Math.sin(X * 2.3 + Math.sin(Z * 1.7) * 1.4) * Math.sin(Z * 2.9 + Math.sin(X * 1.3) * 1.6);
        if (into === open) open[k] *= 1 - much * (1 - smooth(d)); else dim[k] = Math.max(dim[k], much * smooth((1 - d) * 2.2) * (.72 + .28 * fleck));
      }
    }
  }
  // Pools that overlap ease towards full together, so an amber stays amber, and the square root keeps the dim rims smooth.
  const { low, rise, reach } = LAMP_FIELD, byte = (v) => v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const k = (j - j0) * tw + i - i0, o = (j * w + i) * 4, m = Math.max(red[k], green[k], blue[k]), ease = m > 0 ? (1 - Math.exp(-m * .92)) / m : 0, t = sum[k];
    light[o] = byte(Math.sqrt(red[k] * ease)); light[o + 1] = byte(Math.sqrt(green[k] * ease)); light[o + 2] = byte(Math.sqrt(blue[k] * ease));
    light[o + 3] = t ? byte((high[k] / t - low) / rise) : byte((tops[j * w + i] + 2.6 - low) / rise);
    way[o] = t ? byte(.5 + .5 * ox[k] / t / reach) : 128; way[o + 1] = t ? byte(.5 + .5 * oz[k] / t / reach) : 128; way[o + 2] = byte(open[k]); way[o + 3] = byte(1 - dim[k]);
  }
  return used;
}

// What the pictures say about a spot: { colour, height, x, z, open, moon } (for tests, and for anything not drawn by a shader).
export function lampLightAt(field, x, z) {
  const i = Math.floor((x - field.x0) * T), j = Math.floor((z - field.z0) * T); if (i < 0 || j < 0 || i >= field.w || j >= field.h) return { colour: [0, 0, 0], height: 0, x: 0, z: 0, open: 1, moon: 1 };
  const o = (j * field.w + i) * 4, { light: a, way: b } = field, { low, rise, reach } = LAMP_FIELD;
  return { colour: [0, 1, 2].map((q) => (a[o + q] / 255) ** 2), height: low + a[o + 3] / 255 * rise, x: (b[o] / 255 * 2 - 1) * reach, z: (b[o + 1] / 255 * 2 - 1) * reach, open: b[o + 2] / 255, moon: b[o + 3] / 255 };
}
