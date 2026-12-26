// The harvest and the climbers: ribbed pumpkins, plain or carved with a light inside, dry corn, sheaves tied with
// ribbon, ivy that climbs a wall or hangs from its top, and the bramble arch over the Copse stairs. Grown as the rest
// of the village's plants are (village-plants.js): cells in, faces out, the same from the same seed.
import { dice, plot, limb, clump, clamp, meshPlant, named, LEAF, ROUND } from "./foliage.js";

// ---- Pumpkins ------------------------------------------------------------------
// What is cut away: across (-1 to 1) and up (0 to 1) the front. A grin, a gasp, a sly look and the village's moth.
const oval = (u, v, x, y, a, b) => ((u - x) / a) ** 2 + ((v - y) / b) ** 2 < 1;
export const CARVINGS = Object.freeze([
  (u, v) => { const e = Math.abs(u), low = .15 + u * u * .42, high = .31 + u * u * .26; return (v > .55 && v < .8 && Math.abs(e - .37) < (.82 - v) * .86) || (v > .43 && v < .53 && e < (.55 - v) * .8) || (e < .66 && v > low && v < high && !(Math.abs(e - .33) < .07 && v > (low + high) / 2) && !(e < .07 && v < (low + high) / 2 + .01)); },
  (u, v) => { const e = Math.abs(u); return oval(e, v, .34, .64, .17, .14) && !oval(e, v, .3, .68, .055, .045) || (v > .42 && v < .5 && e < .05) || (oval(u, v, 0, .25, .3, .13) && !(Math.abs(u) < .08 && v > .3)); },
  (u, v) => { const e = Math.abs(u), brow = .72 - (.56 - e) * .22; return (e > .15 && e < .56 && v < brow && v > .56 + (e - .3) ** 2 * .9) || (v > .44 && v < .51 && Math.abs(e - .05) < .035) || (e < .68 && Math.abs(v - (.24 + u * .1 + u * u * .3)) < .058 && !(Math.abs(u + .2) < .06 && v > .24) && !(Math.abs(u - .3) < .06 && v < .31)); },
  (u, v) => { const e = Math.abs(u); return (e < .055 && v > .26 && v < .74) || (oval(e, v + (e - .34) * -.24, .36, .6, .26, .14) && !oval(e, v, .39, .61, .07, .055)) || oval(e, v + (e - .25) * .3, .24, .35, .16, .1) || (v > .72 && v < .86 && Math.abs(e - (v - .7) * 1.1) < .045); },
]);
// Ten or so ribs round a squat ball that dips to its stem. Carved, the wall is cut through to the candle, and its
// cut edges show the pale flesh.
export function growGourd(seed, { cell = .045, carve = null } = {}) {
  const r = dice(seed), g = dice(seed + 977), R = .52 / cell, tall = (.66 + r() * .1) / cell, W = Math.ceil(R) * 2 + 3, H = Math.ceil(tall + .26 / cell), p = plot(W, H, W), c = W / 2, ribs = 9 + Math.floor(r() * 3), turn = carve ? ribs * -Math.PI / 2 + Math.PI : r() * 6.28;
  for (let k = 0; k < W; k++) for (let j = 0; j < tall; j++) for (let i = 0; i < W; i++) {
    const dx = (i + .5 - c) / R, dz = (k + .5 - c) / R, rib = Math.abs(Math.cos((Math.atan2(dz, dx) * ribs + turn) / 2)), q = Math.hypot(dx, dz) / (.87 + .13 * Math.sqrt(rib)), y = (j + .5) / tall, v = y > .46 ? (y - .46) / .54 : (.46 - y) / .5;
    if (q ** 2.5 + v ** 2.5 >= 1 || y > 1 - .2 * Math.exp(-((q / .28) ** 2))) continue;
    p.set(i, j, k, LEAF, clamp(.4 + rib * .24 - (rib < .3 ? .14 : 0) + (y - .5) * .3 + dz * .06 - dx * .03 + (g() - .5) * .1));
  }
  const top = tall * .82, bend = r() * 6.28; limb(p, g, [c, top, c], [c + Math.cos(bend) * .05 / cell, tall + .06 / cell, c + Math.sin(bend) * .05 / cell], .085 / cell, .06 / cell, named("green"), .4); limb(p, g, [c + Math.cos(bend) * .05 / cell, tall + .06 / cell, c + Math.sin(bend) * .05 / cell], [c + Math.cos(bend) * .16 / cell, tall + .16 / cell, c + Math.sin(bend) * .16 / cell], .06 / cell, .05 / cell, named("green"), .55);
  if (r() < .6) { const a = bend + 2.2 + r(); clump(p, g, [c + Math.cos(a) * .22 / cell, tall * .98, c + Math.sin(a) * .22 / cell], .15 / cell, { flat: .42, high: .7, what: named("green"), ragged: .4 }); }
  if (carve) {
    const wall = Math.max(1, Math.round(.09 / cell)), cut = [];
    for (let j = 0; j < tall; j++) for (let i = 0; i < W; i++) {
      const u = (i + .5 - c) / R; if (!carve(u, (j + .5) / tall)) continue; let k = W - 1; while (k > c && !p.full(i, j, k)) k--; if (k <= c + 1) continue;
      for (let d = 0; d < wall; d++) { p.set(i, j, k - d, 0, 0); cut.push([i, j, k - d]); } for (let d = 0; d < 2; d++) p.set(i, j, k - wall - d, named("candle"), clamp(1.02 - (j / tall) * .42 - Math.abs(u) * .24));
    }
    for (const [i, j, k] of cut) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = p.at(i + a, j + b, k); if (n >= 0 && p.kind[n] === LEAF) { p.kind[n] = named("gold"); p.tone[n] = .74; } }
  }
  return meshPlant(p, cell, { faces: ROUND, crowd: 1 });
}

// ---- Corn ----------------------------------------------------------------------
// Three dry stalks to a clump, two and a half units tall: leaves that arch out and hang, an ear or two, a tassel.
export function growCorn(seed, { cell = .07 } = {}) {
  const r = dice(seed), g = dice(seed + 977), k = .07 / cell, W = Math.ceil(13 * k) * 2 + 1, H = Math.ceil(38 * k), p = plot(W, H, W), c = W / 2, turn = r() * 6.28;
  for (let s = 0; s < 3; s++) {
    const a = turn + s * 2.094 + r() * .7, foot = [c + Math.cos(a) * 3.2 * k, c + Math.sin(a) * 3.2 * k], high = (27 + r() * 6) * k, lean = [(r() - .5) * 5 * k, (r() - .5) * 5 * k], on = (t) => [foot[0] + lean[0] * t * t, high * t, foot[1] + lean[1] * t * t];
    limb(p, g, on(0), on(.55), .62 * k, .55 * k, named("straw"), .4); limb(p, g, on(.55), on(1), .55 * k, .45 * k, named("straw"), .52);
    for (let i = 0; i < 6; i++) {
      const t = .14 + i * .135 + r() * .04, from = on(t), b = a + i * 2.6 + r(), long = (8.5 - Math.abs(i - 2.4) * .8 + r() * 2) * k, rise = (3 + r() * 2) * k, tone = .3 + r() * .28, what = i < 2 && r() < .6 ? named("rust") : LEAF; let was = from;
      for (let q = 1; q <= 9; q++) { const f = q / 9, at = [from[0] + Math.cos(b) * long * f, from[1] + rise * Math.sin(f * 2.1) - long * .72 * f * f * f, from[2] + Math.sin(b) * long * f]; limb(p, g, was, at, (1.05 - f * .62) * k, (.98 - f * .62) * k, what, tone + f * .2); was = at; }
    }
    for (let i = 0; i < 1 + (r() < .5 ? 1 : 0); i++) { const from = on(.42 + i * .14), b = a + 1 + i * 2.9, to = [from[0] + Math.cos(b) * 2 * k, from[1] + 4.6 * k, from[2] + Math.sin(b) * 2 * k]; limb(p, g, [from[0] + Math.cos(b) * k, from[1], from[2] + Math.sin(b) * k], to, 1.15 * k, .8 * k, named("gold"), .62); }
    const tip = on(1); for (let i = 0; i < 5; i++) { const b = i * 1.257 + r(); limb(p, g, tip, [tip[0] + Math.cos(b) * 2.6 * k, tip[1] + (2.6 + r() * 2) * k, tip[2] + Math.sin(b) * 2.6 * k], .42 * k, .4 * k, named("rust"), .62); }
  }
  return meshPlant(p, cell, { sway: (x, y) => (y / H) ** 1.4, crowd: 1, faces: ROUND });
}
// A sheaf of dried corn stood on end, 1.8 tall: drawn in at the waist by a ribbon in the plant's own colour, with a bow.
export function growSheaf(seed, { cell = .055 } = {}) {
  const r = dice(seed), g = dice(seed + 977), k = .055 / cell, W = Math.ceil(12 * k) * 2 + 1, H = Math.ceil(35 * k), p = plot(W, H, W), c = W / 2, waist = 13.5 * k, straw = named("straw");
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4 + r() * .3, d = Math.sqrt((i + .5) / 46), top = (25 + r() * 7) * k, tone = .3 + r() * .34, foot = [c + Math.cos(a) * d * 6.4 * k, 0, c + Math.sin(a) * d * 6.4 * k], mid = [c + Math.cos(a) * d * 3.1 * k, waist, c + Math.sin(a) * d * 3.1 * k], end = [c + Math.cos(a + .3) * (d * 6.6 + 1) * k, top, c + Math.sin(a + .3) * (d * 6.6 + 1) * k];
    limb(p, g, foot, mid, .52 * k, .5 * k, straw, tone); limb(p, g, mid, end, .5 * k, .48 * k, straw, tone + .1);
    if (r() < .62) { const b = a + (r() - .5), was = [end[0], end[1] - 3 * k, end[2]], bow = [was[0] + Math.cos(b) * 2.6 * k, was[1] + 1.6 * k, was[2] + Math.sin(b) * 2.6 * k]; limb(p, g, was, bow, .7 * k, .6 * k, straw, tone + .16); limb(p, g, bow, [bow[0] + Math.cos(b) * 1.8 * k, bow[1] - (3 + r() * 4) * k, bow[2] + Math.sin(b) * 1.8 * k], .6 * k, .4 * k, straw, tone + .06); }
  }
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + .5 + r() * .5, y = waist + (4.5 + r() * 3) * k; limb(p, g, [c + Math.cos(a) * 3.8 * k, y, c + Math.sin(a) * 3.8 * k], [c + Math.cos(a) * 4.8 * k, y + 5 * k, c + Math.sin(a) * 4.8 * k], 1.15 * k, .75 * k, named(i % 2 ? "ember" : "gold"), .6); }
  for (let j = Math.floor(waist - 1.6 * k); j <= waist + 1.6 * k; j++) for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const d = Math.hypot(x + .5 - c, z + .5 - c); if (d > 3.2 * k && d < 4.4 * k) p.set(x, j, z, LEAF, clamp(.5 + (j - waist) / k * .12 + (g() - .5) * .08)); }
  for (const s of [-1, 1]) { clump(p, g, [c + s * 2.7 * k, waist + 1.1 * k, c + 4.7 * k], 1.9 * k, { flat: .7, high: .7, ragged: .1 }); limb(p, g, [c + s * .7 * k, waist, c + 4.9 * k], [c + s * 2.6 * k, waist - 5.6 * k, c + 5.6 * k], .8 * k, .7 * k, LEAF, .46); }
  return meshPlant(p, cell, { sway: (x, y) => clamp((y - waist) / (H - waist)) * .5, crowd: 1, faces: ROUND });
}

// ---- Climbers --------------------------------------------------------------------
// Ivy on a wall that faces +z, 1.9 wide and up to 2.8 long: five runners that wander off from one foot, leaves heaped
// thick about them and thinning to the tips. `hang`: down from a wall's top, spilling over its edge, instead.
export function growCreeper(seed, { cell = .07, hang = false, bloom = null } = {}) {
  const r = dice(seed), g = dice(seed + 977), k = .07 / cell, W = Math.ceil(13.6 * k) * 2 + 1, H = Math.ceil(41 * k), D = Math.ceil(7 * k), p = plot(W, H, D), c = W / 2, up = (y) => (hang ? H - 1 - y : y);
  for (let t = 0; t < 5; t++) {
    let x = c + (t - 2) * 3.1 * k + (r() - .5) * 2.4 * k, y = 0, side = t % 2 ? 1 : -1; const lean = (t - 2) * .16 + (r() - .5) * .3, long = H * (hang ? .34 + r() * .6 : .52 + r() * .44), bend = r() * 6.28, step = 1.7 * k;
    while (y < long) {
      const f = y / long, nx = clamp(x + (lean + Math.sin(y / k * .17 + bend) * .5) * step, 3 * k, W - 3 * k), q = (3.1 - f * 1.7 + r() * .8) * k; side = -side; limb(p, g, [x, up(y), 1.1 * k], [nx, up(y + step), 1.1 * k], .55 * k, .5 * k, named("bark"), .36);
      const skip = r() < .05 + f * .16, out = r(), tint = (r() - .5) * .1; if (!skip) clump(p, g, [nx + side * q * .5, up(y + step), (1.1 + out * .9) * k], q, { flat: .92, high: (hang ? .62 - f * .3 : .32 + f * .34), ragged: .44, tint }); x = nx; y += step;
    }
  }
  if (hang) for (let i = 0; i < 6; i++) { const q = (2.7 + r()) * k; clump(p, g, [c + (i - 2.5) * 4 * k + (r() - .5) * k, H - q * .72, 1.7 * k], q, { flat: .7, high: .74, ragged: .4 }); }
  if (bloom) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { let z = D - 1; while (z > 0 && !p.full(i, j, z)) z--; if (z > 0 && z < D - 1 && g() < .05 * k ** -2) { const t = .5 + g() * .3; p.set(i, j, z + 1, named(bloom), t + .2); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(i + a, j + b, z, named(bloom), t); } }
  return meshPlant(p, cell, { origin: [c, hang ? H - 2.4 * k : 0, k], sway: (x, y, z) => clamp(z / D) * .5, crowd: 1, faces: hang ? [...ROUND, [0, -1, 0]] : ROUND });
}
// The bramble arch, 6.8 across and near four high: three thorned stems wound round each other from root to root, dark
// leaves on them and berries among the leaves.
export function growBramble(seed, { cell = .13, half = 3.4, rise = 3.8 } = {}) {
  const r = dice(seed), g = dice(seed + 977), W = Math.ceil((half + 1.5) / cell) * 2 + 1, H = Math.ceil((rise + 1.2) / cell), D = Math.ceil(1.15 / cell) * 2 + 1, p = plot(W, H, D), c = W / 2, m = D / 2;
  const on = (a, s, out = 0) => { const w = a * 3.4 + s * 2.094; return [c + (Math.cos(a) * (half + out) + Math.cos(w) * .26) / cell, Math.max(0, (Math.sin(a) * (rise + out) + Math.cos(w + a) * .2) / cell), m + Math.sin(w) * .4 / cell]; };
  for (let s = 0; s < 3; s++) { let was = on(0, s); for (let i = 1; i <= 40; i++) { const a = i / 40 * Math.PI, at = on(a, s), thick = (.2 - Math.sin(a) * .06) / cell; limb(p, g, was, at, thick, thick, named("bark"), .34); if (r() < .5) { const tip = on(a, s, .34 + r() * .2), z = (r() - .5) * .6 / cell; limb(p, g, at, [tip[0], tip[1], tip[2] + z], .07 / cell, .04 / cell, named("bark"), .5); } was = at; } }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * 1.4 + r(); limb(p, g, [c + s * half / cell, .5 / cell, m], [c + (s * half + Math.cos(a) * .8) / cell, 0, m + Math.sin(a) * .8 / cell], .18 / cell, .08 / cell, named("bark"), .3); }
  for (let i = 0; i < 40; i++) {
    const a = (i + r()) / 40 * Math.PI, at = on(a, i % 3, (r() - .4) * .5), q = (.24 + r() * .24) / cell, gone = r() < .16; if (gone) continue; clump(p, g, [at[0], at[1], at[2] + (r() - .5) * .5 / cell], q, { flat: .85, high: .3 + Math.sin(a) * .4, ragged: .5 });
    if (r() < .5) for (let b = 0; b < 4; b++) p.set(Math.floor(at[0] + (r() - .5) * q * 2), Math.floor(at[1] - q * .6 - r() * 2), Math.floor(at[2] + q * (r() < .5 ? .9 : -.9)), named("magenta"), .62 + r() * .3);
  }
  return meshPlant(p, cell, { sway: (x, y) => clamp(y / H) * .2, faces: [...ROUND, [0, -1, 0]] });
}
