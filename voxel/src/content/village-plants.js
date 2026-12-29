// What grows only in Mothlight: the Moth Tree itself, the Copse's weeping moonroots, pale birches, clipped balls and
// cones, reeds, ferns, toadstools that shine, and blooms by the stem. (Pumpkins, corn and climbers: village-harvest.js.) Grown as the farm's plants are (foliage.js):
// cells in, faces out, the same from the same seed, and one shape at every size of cell, so a coarser copy can stand
// in for a tree far off. A clump of leaf, a frond or a petal takes the ramp it is planted with; bark names its own.
import { dice, plot, limb, clump, clamp, meshPlant, named, LEAF, ROUND, growTree, growPine, growBush, growTuft, growDeadTree, growFallenLeaf, growArch, growVine } from "./foliage.js";
import { CARVINGS, growGourd, growCorn, growSheaf, growCreeper, growBramble } from "./village-harvest.js";

const TURN = 6.2832, polar = (at, a, out, up) => [at[0] + Math.cos(a) * out, at[1] + up, at[2] + Math.sin(a) * out];

// A moonroot: a trunk that winds as it climbs, boughs that arch out and over, and a curtain of leaf hung from each,
// paler towards its ends, where a few last leaves give out the light the Copse is known for.
export function growMoonroot(seed, { cell = .2, shine = "moonleaf" } = {}) {
  const r = dice(seed), g = dice(seed + 977), u = .2 / cell, W = Math.ceil(17 * u) * 2 + 1, H = Math.ceil(31 * u), p = plot(W, H, W), c = W / 2, bark = named("bark");
  let at = [c, 0, c], a = r() * TURN; const spin = 1.1 + r() * .5;
  for (let i = 0; i < 5; i++) { a += spin; const next = [c + Math.cos(a) * (2 - i * .16) * u, (i + 1) * 2.9 * u, c + Math.sin(a) * (2 - i * .16) * u]; limb(p, g, at, next, (2.05 - i * .2) * u, (1.85 - i * .2) * u, bark, .36); at = next; }
  for (let i = 0; i < 6; i++) { const b = a + i * TURN / 6 + (r() - .5) * .6, knee = polar([c, 0, c], b, 2.6 * u, 1.5 * u); limb(p, g, [c, 2.4 * u, c], knee, 1 * u, .8 * u, bark, .32); limb(p, g, knee, polar([c, 0, c], b + .3, (4.4 + r()) * u, .2), .8 * u, .45 * u, bark, .3); }
  const tips = [];
  for (let i = 0; i < 7; i++) {
    const b = a + i * TURN / 7 + (r() - .5) * .5, out = (7.4 + r() * 3.6) * u, elbow = polar(at, b, out * .5, (4.4 + r() * 2.4) * u), tip = polar(at, b + (r() - .5) * .3, out, (2.4 + r() * 2.6) * u);
    limb(p, g, at, elbow, .95 * u, .7 * u, bark, .4); limb(p, g, elbow, tip, .7 * u, .45 * u, bark, .42);
    clump(p, g, [elbow[0], elbow[1] + .8 * u, elbow[2]], (3.1 + r() * .9) * u, { flat: .78, high: .62 }); clump(p, g, tip, (3 + r() * .8) * u, { flat: .74, high: .5 }); tips.push([tip, (3 + r() * .5) * u], [elbow, 2.4 * u]);
  }
  clump(p, g, [at[0], at[1] + 6.6 * u, at[2]], 4.6 * u, { flat: .8, high: .85 });
  // The curtains, a strand at a time. Fewer of them, and wider, as the cells grow.
  for (const [tip, q] of tips) for (let s = 0, n = Math.round((q > 2.6 * u ? 15 : 6) * Math.max(.34, Math.min(1, u))); s < n; s++) {
    const b = (s + r()) * TURN / n, out = q * (.5 + r() * .55), long = Math.min(tip[1] - 5.4 * u, (6 + r() * 9) * u), x0 = tip[0] + Math.cos(b) * out, z0 = tip[2] + Math.sin(b) * out, lit = r() < .42;
    for (let j = 0; j < long; j++) { const t = j / long, x = Math.floor(x0 + Math.cos(b) * t * 1.2 * u), z = Math.floor(z0 + Math.sin(b) * t * 1.2 * u), y = Math.floor(tip[1] - .4 * u - j); if (g() < .08 + t * .12) continue; const last = lit && t > .82; p.set(x, y, z, last ? named(shine) : LEAF, last ? .5 + (t - .82) * 2.4 : clamp(.36 + t * .4 + (g() - .5) * .16)); }
  }
  const low = 11 * u;
  return meshPlant(p, cell, { faces: ROUND, sway: (x, y, z) => clamp(Math.hypot(x, z) / c - .22) * clamp(1.2 - Math.abs(y - low) / H) * .9 });
}

// A birch: a slim pale stem, banded dark, leaning a little, with small airy clumps the whole way up.
export function growBirch(seed, { cell = .2 } = {}) {
  const r = dice(seed), g = dice(seed + 977), u = .2 / cell, W = Math.ceil(9.5 * u) * 2 + 1, H = Math.ceil(39 * u), p = plot(W, H, W), c = W / 2, bark = named("silver");
  const lean = [(r() - .5) * 3 * u, (r() - .5) * 3 * u], mid = [c + lean[0] * .3, 15 * u, c + lean[1] * .7], top = [c + lean[0], 33 * u, c + lean[1]];
  limb(p, g, [c, 0, c], mid, 1.15 * u, .95 * u, bark, .62); limb(p, g, mid, top, .95 * u, .5 * u, bark, .64);
  for (let i = 0; i < 4; i++) limb(p, g, [c, 1.2 * u, c], polar([c, 0, c], i * 1.57 + r(), 2.2 * u, .2), .75 * u, .45 * u, bark, .4);
  for (let j = 0; j < H; j++) { const band = Math.sin(j / u * 1.7 + seed) + Math.sin(j / u * .63 + seed * 2.1) > 1.15, turn = r() * TURN; for (let k = 0; k < W; k++) for (let i = 0; i < W; i++) { const n = p.at(i, j, k); if (p.kind[n] !== bark) continue; if (band && Math.cos(Math.atan2(k - c, i - c) - turn) > -.3) p.tone[n] = .1 + g() * .1; } }
  const spin = r() * TURN;
  for (let i = 0; i < 17; i++) {
    const t = .34 + i / 16 * .66, y = t * 35 * u, axis = y < mid[1] ? [c + (mid[0] - c) * y / mid[1], c + (mid[2] - c) * y / mid[1]] : [mid[0] + (top[0] - mid[0]) * Math.min(1, (y - mid[1]) / (top[1] - mid[1])), mid[2] + (top[2] - mid[2]) * Math.min(1, (y - mid[1]) / (top[1] - mid[1]))];
    const out = Math.sin(clamp((t - .26) / .8) * Math.PI) * (5 + r() * 1.6) * u, b = spin + i * 2.4, end = [axis[0] + Math.cos(b) * out, y, axis[1] + Math.sin(b) * out];
    limb(p, g, [axis[0], y - 2.2 * u, axis[1]], end, .5 * u, .4 * u, bark, .4); clump(p, g, end, (1.9 + r() * 1.05) * u, { flat: .95, high: t, tint: .02, ragged: .34 });
  }
  return meshPlant(p, cell, { faces: ROUND, sway: (x, y) => clamp(y / H - .3) * .95 });
}

// An apple tree: a short trunk opening into a goblet of boughs, a low round crown, and fruit hung all about it.
export function growFruitTree(seed, { cell = .2, fruit = "crimson" } = {}) {
  const r = dice(seed), g = dice(seed + 977), u = .2 / cell, W = Math.ceil(11 * u) * 2 + 1, H = Math.ceil(21 * u), p = plot(W, H, W), c = W / 2, bark = named("bark"), fork = [c, 5.4 * u, c], spots = [];
  limb(p, g, [c, 0, c], fork, 1.5 * u, 1.15 * u, bark, .36); for (let i = 0; i < 4; i++) limb(p, g, [c, 1.5 * u, c], polar([c, 0, c], i * 1.57 + r(), 2.7 * u, .2), 1 * u, .5 * u, bark, .32);
  const spin = r() * TURN;
  for (let i = 0; i < 6; i++) {
    const a = spin + i * TURN / 6 + (r() - .5) * .4, elbow = polar(fork, a, 3.3 * u, 2.4 * u), tip = polar(fork, a + (r() - .5) * .3, (6 + r() * 1.3) * u, (4.6 + r() * 2.2) * u), q = (3.1 + r() * .8) * u;
    limb(p, g, fork, elbow, .9 * u, .7 * u, bark, .38); limb(p, g, elbow, tip, .7 * u, .45 * u, bark, .4); clump(p, g, tip, q, { flat: .82, high: .5 }); spots.push([tip, q]);
  }
  const top = [c, fork[1] + 8.2 * u, c]; clump(p, g, top, 4.3 * u, { flat: .8, high: .86 }); spots.push([top, 4.3 * u]);
  // Fruit: looked for from outside each clump inwards, and set where the leaf begins.
  const big = u > .55 ? 2 : 1; for (let i = 0; i < 46; i++) {
    const [[x, y, z], q] = spots[i % spots.length], a = r() * TURN, e = -.75 + r() * 1.1, light = .5 + r() * .4;
    for (let d = q * 1.5; d > q * .4; d -= .5) { const px = Math.floor(x + Math.cos(a) * Math.cos(e) * d), py = Math.floor(y + Math.sin(e) * d * .82), pz = Math.floor(z + Math.sin(a) * Math.cos(e) * d), n = p.at(px, py, pz); if (n < 0 || p.kind[n] !== LEAF) continue; for (let o = 0; o < big ** 3; o++) p.set(px + (o & 1), py - (o >> 1 & 1), pz + (o >> 2 & 1), named(fruit), light + (o >> 1 & 1 ? -.12 : .1)); break; }
  }
  return meshPlant(p, cell, { faces: ROUND, sway: (x, y, z) => clamp(y / H - .32) * .8 + clamp(Math.hypot(x, z) / c - .4) * .4 });
}

// Clipped box: a ball, or a cone in three tiers, standing on its own short stem.
export function growTopiary(seed, { cell = .1, cone = false } = {}) {
  const r = dice(seed), u = .1 / cell, W = Math.ceil(5.4 * u) * 2 + 1, H = Math.ceil((cone ? 17 : 12.5) * u), p = plot(W, H, W), c = W / 2; limb(p, r, [c, 0, c], [c, 4 * u, c], .8 * u, .7 * u);
  for (let k = 0; k < W; k++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const dx = i + .5 - c, dz = k + .5 - c, d = Math.hypot(dx, dz), tier = cone ? (j / u - 2) % 5 : 0;
    const inside = cone ? j >= 2 * u && d < (5.1 - (j / u - 2) * .33 - tier * .14) * u : Math.hypot(d, (j + .5 - 7.2 * u) * 1.02) < 5.05 * u;
    if (inside) p.set(i, j, k, LEAF, clamp(.26 + j / H * .42 + (dz - dx) / W * .12 + (r() - .5) * .24 - (cone && tier > 4 ? .22 : 0)));
  }
  return meshPlant(p, cell, { faces: ROUND, sway: () => 0 });
}
// A run of clipped hedge a unit and a half long, its top a little domed and never quite even.
export function growRow(seed, { cell = .1 } = {}) {
  const r = dice(seed), u = .1 / cell, L = Math.round(15 * u), D = Math.max(2, Math.round(6 * u)), T = Math.max(3, Math.round(9 * u)), p = plot(L + 2, T + 3, D + 2);
  for (let i = 0; i < L; i++) for (let k = 0; k < D; k++) {
    const rim = k === 0 || k === D - 1, top = T - (rim && D > 2 ? 1 : 0) + (r() < .16 ? 1 : 0) - (r() < .14 ? 1 : 0);
    for (let j = 0; j < top; j++) if (!rim || r() > .05) p.set(i + 1, j, k + 1, LEAF, clamp(.2 + j / T * .46 + (r() - .5) * .24 + (j === top - 1 ? .08 : 0)));
  }
  return meshPlant(p, cell, { faces: ROUND, sway: (x, y) => y / T * .12 });
}

// Reeds: straight blades that part towards the top, with three brown heads among them.
export function growReeds(seed, { cell = .055 } = {}) {
  const r = dice(seed), u = .055 / cell, W = Math.ceil(10 * u) * 2 + 1, H = Math.ceil(33 * u), p = plot(W, H, W), c = W / 2, n = Math.round(17 * Math.max(.6, u));
  for (let b = 0; b < n; b++) { const a = b * 2.4 + r() * .9, d = (.8 + Math.sqrt(b / n) * 5) * u, out = (.8 + r() * 4) * u, long = (11 + r() * 14) * u, x = c + Math.cos(a) * d, z = c + Math.sin(a) * d, tone = r() * .12; for (let y = 0; y < long; y++) { const t = y / long, q = out * t ** 2.6; p.set(Math.floor(x + Math.cos(a) * q), y, Math.floor(z + Math.sin(a) * q), LEAF, clamp(.1 + tone + t * .5 + (r() - .5) * .08)); } }
  for (let b = 0; b < 4; b++) { const a = b * 1.75 + r(), d = (1.4 + r() * 3) * u, x = Math.floor(c + Math.cos(a) * d), z = Math.floor(c + Math.sin(a) * d), y = Math.floor((19 + r() * 7) * u), head = Math.ceil(4.6 * u); for (let j = 0; j < y; j++) p.set(x, j, z, LEAF, .26 + j / y * .2); for (let j = 0; j < head; j++) p.set(x, y + j, z, named("bark"), .52 + j / head * .16); if (u > .8) p.set(x, y + head, z, named("straw"), .4); }
  return meshPlant(p, cell, { faces: ROUND, crowd: 1, sway: (x, y) => (y / H) ** 1.5 });
}
// Lily pads lying on the water: round leaves with a slit to the middle, paler at the rim, their edges curling up a
// little, and on some of them a bloom of three rings of petals.
export function growLily(seed, { cell = .06 } = {}) {
  const r = dice(seed), u = .06 / cell, W = Math.ceil(11 * u) * 2 + 1, H = Math.max(4, Math.ceil(6 * u)), p = plot(W, H, W), c = W / 2, gold = named("gold"), petal = named(seed % 2 ? "cream" : "rose");
  const pads = [[0, 0, 5.6], [-6.4, 3.4, 3.7], [5.2, 6.4, 3.1], [3.4, -7, 2.6]].slice(0, 2 + (seed % 3));
  for (const [a, b, q] of pads) {
    const slit = r() * TURN, tone = r() * .12, R = q * u, x0 = c + a * u, z0 = c + b * u;
    for (let i = Math.floor(x0 - R); i <= x0 + R; i++) for (let k = Math.floor(z0 - R); k <= z0 + R; k++) {
      const dx = i + .5 - x0, dz = k + .5 - z0, d = Math.hypot(dx, dz), at = Math.atan2(dz, dx); if (d > R || d > R * .22 && Math.abs(Math.atan2(Math.sin(at - slit), Math.cos(at - slit))) < .24) continue;
      const rib = Math.abs(Math.sin(at * 4.5 + seed)) < .2 && d > 1.2 * u ? .1 : 0; p.set(i, 0, k, LEAF, clamp(.34 + tone + d / R * .24 + rib + (r() - .5) * .1)); if (d > R - 1.05 && r() < .34 * u) p.set(i, 1, k, LEAF, clamp(.62 + tone + r() * .1));
    }
  }
  if (seed % 3 !== 1) { // the bloom, sitting on the largest leaf
    const x0 = c + 1.6 * u, z0 = c - 1.2 * u; for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) { const d = Math.hypot(i, k), a = Math.atan2(k, i), out = 3.05 * u, ring = Math.cos(a * 4) * .5; if (d < out + ring) p.set(Math.floor(x0 + i), 1 + (d > out - .9 ? 0 : d > out * .45 ? 1 : 0), Math.floor(z0 + k), petal, clamp(.5 + d / out * .3 + r() * .1)); if (d < out * .72 && d > .8) p.set(Math.floor(x0 + i), 2, Math.floor(z0 + k), petal, clamp(.72 + r() * .16)); }
    p.set(Math.floor(x0), 2, Math.floor(z0), gold, .8); if (u > .8) p.set(Math.floor(x0), 3, Math.floor(z0), gold, .9);
  }
  return meshPlant(p, cell, { faces: ROUND, crowd: 1, sway: (x, y, z) => .22 * clamp(Math.hypot(x, z) / (W / 2)) });
}
// A fern: fronds that rise and arch over, a leaflet either side of each rib, shorter towards the tip.
export function growFern(seed, { cell = .07 } = {}) {
  const r = dice(seed), W = 27, H = 11, p = plot(W, H, W), c = W / 2, n = 8, turn = r() * TURN;
  for (let f = 0; f < n; f++) {
    const a = turn + f * TURN / n + (r() - .5) * .4, long = 9 + r() * 4, rise = 5 + r() * 3.4, light = r() * .1;
    for (let s = 0; s <= long; s += .5) {
      const t = s / long, x = c + Math.cos(a) * s, z = c + Math.sin(a) * s, y = Math.max(0, Math.sin(Math.min(1, t * 1.14) * Math.PI * .72) * rise - t * t * 1.6), wide = Math.sin(clamp(t * 1.05 + .06) * Math.PI) * 2.5;
      p.set(Math.floor(x), Math.floor(y), Math.floor(z), LEAF, .3 + t * .24 + light);
      if (Math.floor(s * 2) % 2 === 0) for (const side of [-1, 1]) for (let w = 1; w <= wide; w++) p.set(Math.floor(x - Math.sin(a) * side * w), Math.floor(Math.max(0, y - w * .34)), Math.floor(z + Math.cos(a) * side * w), LEAF, clamp(.42 + t * .3 + light - w * .02 + (r() - .5) * .1));
    }
  }
  return meshPlant(p, cell, { faces: ROUND, crowd: 1, sway: (x, y, z) => clamp(Math.hypot(x, z) / c) * .6 });
}
// Toadstools whose caps shine: the tallest leans over the rest, pale gills under it.
export function growGlowcaps(seed, { cell = .06 } = {}) {
  const r = dice(seed), W = 19, H = 15, p = plot(W, H, W), c = W / 2, pale = named("cream");
  for (let b = 0; b < 3; b++) {
    const a = r() * 2 + b * 2.1, d = b ? 4.6 : .6, x = c + Math.cos(a) * d, z = c + Math.sin(a) * d, y = [9, 5, 3][b], q = [3.9, 2.7, 1.8][b], lean = b ? 0 : 1.2;
    for (let j = 0; j < y; j++) { const s = Math.floor(x + lean * (j / y) ** 2), w = b ? 1 : 2; for (let i = 0; i < w; i++) for (let k = 0; k < w; k++) p.set(s + i, j, Math.floor(z) + k, pale, .72 - (y - j) * .035); }
    for (let j = -1; j < q; j++) for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) { const e = Math.hypot(i, k, Math.max(0, j) * 1.4); if (e >= q || j > 0 && e < q - 1.9) continue; if (j === -1) { if (e < q - 1 || (i + k) % 2) continue; } p.set(Math.floor(x + lean + i + .5), y + j, Math.floor(z + k + .5), j === 0 && e < q - 1.2 ? pale : LEAF, r() < .13 ? 1 : clamp(.34 + Math.max(0, j) / q * .4 + r() * .1)); }
  }
  return meshPlant(p, cell, { faces: ROUND, crowd: 1 });
}

// Kitchen rows: a cabbage opening round its heart, and a tuft of tall feathery tops over an orange shoulder.
export function growVegetable(seed, { cell = .06, tops = false } = {}) {
  const r = dice(seed), W = 13, H = 11, p = plot(W, H, W), c = 6;
  if (tops) {
    p.set(c, 0, c, named("ember"), .6); p.set(c + 1, 0, c, named("ember"), .5); p.set(c, 0, c + 1, named("ember"), .7); p.set(c + 1, 0, c + 1, named("ember"), .55);
    for (let b = 0; b < 9; b++) { const a = b * .7 + r(), out = 1.4 + r() * 2.6, long = 5 + r() * 5; for (let y = 1; y < long; y++) { const t = y / long, x = Math.floor(c + .5 + Math.cos(a) * out * t * t), z = Math.floor(c + .5 + Math.sin(a) * out * t * t); p.set(x, y, z, LEAF, clamp(.34 + t * .44 + (r() - .5) * .12)); if (t > .45 && r() < .7) p.set(x + (r() < .5 ? 1 : -1), y, z, LEAF, clamp(.5 + t * .34)); } }
    return meshPlant(p, cell, { faces: ROUND, crowd: 1, sway: (x, y) => (y / H) ** 1.4 * .7 });
  }
  for (let i = -6; i <= 6; i++) for (let j = 0; j < 7; j++) for (let k = -6; k <= 6; k++) {
    const d = Math.hypot(i, k), a = Math.atan2(k, i), leaf = 4.7 + Math.sin(a * 5 + seed) * 1.1, heart = Math.hypot(d, (j - 2.6) * 1.05) < 2.9, rise = Math.floor(Math.max(0, (d - 2) * .85 - (d > leaf - .9 ? .6 : 0)));
    if (heart) p.set(c + i, j, c + k, LEAF, clamp(.62 + j * .05 + ((i + k + j) % 3 ? 0 : -.12) + r() * .08)); else if (d < leaf && j === rise) p.set(c + i, j, c + k, LEAF, clamp(.26 + d / leaf * .34 + (Math.abs(Math.sin(a * 2.5 + seed * .5)) < .18 ? .16 : 0) + (r() - .5) * .1));
  }
  return meshPlant(p, cell, { faces: ROUND, crowd: 1 });
}

// Blooms by the stem, in the colour they are planted with: open stars, a spire of bells, a full round head, a cup.
export function growBloom(seed, { cell = .055, kind = 0 } = {}) {
  const r = dice(seed), W = 13, H = 14, p = plot(W, H, W), c = 6, green = named("green"), gold = named("gold");
  const stem = (x, z, y, bend = 0) => { for (let j = 0; j < y; j++) p.set(x + Math.round(bend * (j / y) ** 2), j, z, green, .26 + j / y * .3); };
  const base = (x, z) => { for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (r() < .8) { p.set(x + i, 0, z + k, green, .4 + r() * .16); if (r() < .6) p.set(x + i * 2, 1, z + k * 2, green, .52 + r() * .16); } };
  if (kind === 0) for (let b = 0; b < 3; b++) { // open stars
    const a = b * 2.1 + r(), x = Math.round(c + Math.cos(a) * 3.1), z = Math.round(c + Math.sin(a) * 3.1), y = 5 + Math.floor(r() * 4) - b; stem(x, z, y); if (!b) base(x, z);
    for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { p.set(x + i, y, z + k, LEAF, .56 + r() * .14); if (b < 2) p.set(x + i * 2, y + (r() < .4 ? 1 : 0), z + k * 2, LEAF, .78 + r() * .14); } for (const [i, k] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.set(x + i, y, z + k, LEAF, .66 + r() * .12); p.set(x, y, z, gold, .6); p.set(x, y + 1, z, gold, .86);
  }
  else if (kind === 1) for (let b = 0; b < 2; b++) { // a spire of bells, and a shorter one beside it
    const x = c + (b ? 3 : -1), z = c + (b ? 1 : -1), y = b ? 3 : 4, tall = b ? 5 : 8; stem(x, z, y + tall); base(x, z);
    for (let j = 0; j < tall; j++) { const t = j / tall, w = t < .5 ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : t < .85 ? (j % 2 ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) : []; for (const [i, k] of w) if (r() < .88) p.set(x + i, y + j, z + k, LEAF, .44 + t * .4 + r() * .12); if (t > .8) p.set(x, y + j, z, LEAF, .92); if (j % 2 === 0 && t < .4) p.set(x + (j % 4 ? 2 : -2), y + j, z, LEAF, .62); }
  }
  else if (kind === 2) for (let b = 0; b < 2; b++) { // a full round head, folded petal on petal
    const x = c + (b ? 3 : -1), z = c + (b ? -2 : 1), y = b ? 4 : 6, q = b ? 1.7 : 2.5; stem(x, z, y); base(x, z);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) { const e = Math.hypot(i, j * 1.15, k); if (e < q) p.set(x + i, y + 1 + j, z + k, LEAF, clamp(.46 + j / q * .3 + ((i + j * 2 + k * 3) % 3 ? .1 : -.14) + (r() - .5) * .1)); }
  }
  else for (let b = 0; b < 3; b++) { // cups
    const a = b * 2.2 + .4 + r() * .5, x = Math.round(c + Math.cos(a) * 2.6), z = Math.round(c + Math.sin(a) * 2.6), y = 4 + Math.floor(r() * 3); stem(x, z, y); p.set(x + 1, 1, z, green, .5); p.set(x + 1, 2, z, green, .62); p.set(x - 1, 1, z, green, .46); p.set(x, y, z, LEAF, .4);
    for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { p.set(x + i, y + 1, z + k, LEAF, .5 + r() * .1); p.set(x + i, y + 2, z + k, LEAF, .7 + r() * .12); if (r() < .5) p.set(x + i, y + 3, z + k, LEAF, .9); } p.set(x, y + 1, z, gold, .5);
  }
  return meshPlant(p, cell, { faces: ROUND, crowd: 1, sway: (x, y) => (y / H) ** 1.4 * .8 });
}

// The Moth Tree, over ten units tall and thirteen across: roots that arch over the bed's rim, a trunk braided from
// three stems with a hollow for its lantern, seven great boughs, and a crown of forty clumps in crimson, copper and
// gold, higher in the middle, with sky between them. `bed`: how high its earth stands. `ends` tells the builder where
// a lantern can hang: just under a clump, in units from the foot.
export function growMothTree(seed = 7, { cell = .17, bed = .5 } = {}) {
  const r = dice(seed), g = dice(seed + 977), u = 1 / cell, W = Math.ceil(7.6 * u) * 2 + 1, H = Math.ceil(12.4 * u), p = plot(W, H, W), c = W / 2, bark = named("bark"), at = (x, y, z) => [c + x * u, y * u, c + z * u];
  // Roots.
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TURN + (r() - .5) * .3, far = 3 + r() * .7, bend = a + (r() - .5) * .5, on = (d, y, b = a) => at(Math.cos(b) * d, y, Math.sin(b) * d);
    limb(p, g, on(.4, bed + 1.3), on(1.35, bed + .5 + r() * .2), .52 * u, .4 * u, bark, .34); limb(p, g, on(1.35, bed + .5), on(2.45, bed + .34, (a + bend) / 2), .4 * u, .28 * u, bark, .36); limb(p, g, on(2.45, bed + .34, (a + bend) / 2), on(far, .02, bend), .28 * u, .15 * u, bark, .32);
  }
  // Three stems wound about each other to the crotch.
  const crotch = 4.5, twist = 2.5;
  for (let s = 0; s < 3; s++) { let from = null; for (let k = 0; k <= 9; k++) { const t = k / 9, a = s / 3 * TURN + t * twist, out = .62 - t * .22 + (1 - t) ** 3 * .35, now = at(Math.cos(a) * out, bed + t * (crotch - bed), Math.sin(a) * out), q = (.6 - t * .16 + (1 - t) ** 4 * .24) * u; if (from) limb(p, g, from, now, q * 1.03, q, bark, .33 + s * .05); from = now; } }
  limb(p, g, at(0, bed, 0), at(0, crotch + .2, 0), .62 * u, .5 * u, bark, .2);
  // The hollow at its foot, facing the avenue.
  for (let i = -3; i <= 3; i++) for (let j = 0; j < Math.round(1.15 * u); j++) for (let k = 0; k < Math.round(.62 * u); k++) { const wide = Math.sqrt(Math.max(0, 1 - (j / (1.15 * u)) ** 2)) * 2.7; if (Math.abs(i) > wide) continue; const n = p.at(Math.floor(c + i), Math.floor((bed + .3) * u + j), Math.floor(c + 1.5 * u - k)); if (n >= 0) p.kind[n] = 0; }
  // Boughs, each forking twice.
  const crown = [], bough = (from, a, up, long, thick, depth) => {
    const mid = [from[0] + Math.cos(a) * long * .55, from[1] + up * long * .7, from[2] + Math.sin(a) * long * .55], b = a + (r() - .5) * .5, end = [mid[0] + Math.cos(b) * long * .5, mid[1] + up * long * .34, mid[2] + Math.sin(b) * long * .5];
    limb(p, g, at(...from), at(...mid), thick * u, thick * .84 * u, bark, .36); limb(p, g, at(...mid), at(...end), thick * .84 * u, thick * .68 * u, bark, .38); crown.push([end, depth]);
    if (depth) for (const side of [-1, 1]) bough(r() < .5 ? end : mid, b + side * (.55 + r() * .4), up * (.7 + r() * .5) + .1, long * (.56 + r() * .14), thick * .64, depth - 1);
  };
  const turn = r() * TURN; for (let i = 0; i < 7; i++) bough([0, crotch - .2 + r() * .5, 0], turn + i * TURN / 7 + (r() - .5) * .3, .34 + r() * .42, 3.1 + r() * .7, .36, 1);
  bough([0, crotch, 0], turn, 2.1, 1.7, .4, 1);
  // The crown: big clumps where the boughs end, a dome of others filling in above them, small ones about their rims.
  const low = crotch + .3, high = 11.6, dress = ([x, y, z], q) => {
    const t = clamp((y - low) / (high - low)); clump(p, g, at(x, y, z), q * u, { flat: .72, high: .22 + t * .72, ragged: .24 });
    for (let s = 0; s < 3; s++) { const a = Math.atan2(z, x) + (r() - .5) * 3, d = q * (.72 + r() * .4), h = y + (r() - .35) * q * .95; clump(p, g, at(x + Math.cos(a) * d, h, z + Math.sin(a) * d), (.42 + r() * .34) * u, { flat: .85, high: .3 + clamp((h - low) / (high - low)) * .65, tint: .04, ragged: .34 }); }
  };
  const ends = []; for (const [end, depth] of crown) { const q = depth ? 1.05 + r() * .3 : 1.15 + r() * .45; dress([end[0], end[1] + .25, end[2]], q); ends.push([end[0], end[1] + .25 - q * .62, end[2]]); }
  for (const [n, out, y, q] of [[8, 4.5, 7.5, 1.35], [6, 3, 9, 1.5], [3, 1.4, 10.3, 1.4]]) for (let i = 0; i < n; i++) { const a = turn + (i + (n === 6 ? .5 : 0)) * TURN / n + (r() - .5) * .3; if (n === 8 && i % 4 === 3 && r() < .6) continue; dress([Math.cos(a) * out * (.9 + r() * .2), y + (r() - .5) * .7, Math.sin(a) * out * (.9 + r() * .2)], q * (.88 + r() * .26)); }
  // Gold where the crown meets the moon, and a few leaves gone early.
  const amber = named("amber"), gold = named("gold");
  for (let n = 0; n < p.kind.length; n++) if (p.kind[n] === LEAF) { const j = Math.floor(n / p.nx) % p.ny, t = clamp((j * cell - low) / (high - low)); if (p.tone[n] > .56 && g() < .1 + t * .75) { p.kind[n] = t > .6 && g() < .34 ? gold : amber; p.tone[n] = clamp(p.tone[n] - .1); } }
  const model = meshPlant(p, cell, { faces: [...ROUND, [0, -1, 0]], sway: (x, y, z) => y * cell > crotch ? clamp((y * cell - crotch) / (high - crotch)) * .55 + clamp(Math.hypot(x, z) / c - .3) * .5 : 0 });
  model.ends = ends; return model;
}
let lanternSpots = null;
export const mothTreeEnds = () => lanternSpots ??= growMothTree(7, { cell: .5 }).ends;

// Every plant the village grows: its shapes, how each is grown at a size of cell, the sizes it is kept in and how far
// off (in world units, for one of ordinary size) each gives way to the next. The last is where it is drawn no more.
// `cast`: which copy casts its shadow, if it casts one. `set`: it keeps the turn it is given.
const bushes = [["bloom", 71], ["ember", 76], ["violet", 81], ["rose", 86]], round = { faces: ROUND };
const LARGE = { cells: [.12, .2, .33, .54], to: [19, 42, 100, 900] };
export const VILLAGE_PLANTS = Object.freeze({
  // The Moth Tree is one of a kind, and clears as one when it would hide the walker (village-visibility.js).
  moth: { shapes: 1, set: true, veiled: true, sway: .06, cast: 2, cells: [.12, .2, .34, .56], to: [26, 56, 130, 900], grow: (i, cell) => growMothTree(7, { cell }) },
  tree: { shapes: 5, sway: .075, cast: 2, ...LARGE, grow: (i, cell) => growTree(101 + i * 17, { cell, steady: true }) },
  moonroot: { shapes: 4, sway: .11, cast: 2, ...LARGE, grow: (i, cell) => growMoonroot(211 + i * 19, { cell, shine: i % 2 ? "wisp" : "moonleaf" }) },
  birch: { shapes: 3, sway: .08, cast: 2, ...LARGE, grow: (i, cell) => growBirch(307 + i * 23, { cell }) },
  apple: { shapes: 3, sway: .06, cast: 2, ...LARGE, grow: (i, cell) => growFruitTree(401 + i * 13, { cell }) },
  pine: { shapes: 3, sway: .05, cast: 2, ...LARGE, grow: (i, cell) => growPine(41 + i * 7, { cell, steady: true }) },
  dead: { shapes: 4, sway: .03, cast: 1, cells: [.12, .22, .4], to: [20, 60, 900], grow: (i, cell) => growDeadTree(83 + i * 5, { cell, steady: true }) },
  bush: { shapes: 4, sway: .035, cast: 1, cells: [.095, .17, .32], to: [13, 34, 130], grow: (i, cell) => growBush(11 + i * 5, { cell, wide: i % 2 ? 1.15 : .9, steady: true }) },
  blooming: { shapes: 4, sway: .035, cast: 1, cells: [.095, .17, .32], to: [13, 34, 130], grow: (i, cell) => growBush(bushes[i][1], { cell, bloom: bushes[i][0], steady: true }) },
  ball: { shapes: 2, sway: 0, cast: 1, cells: [.07, .13, .26], to: [12, 32, 110], fine: 0, grow: (i, cell) => growTopiary(5 + i * 3, { cell }) },
  cone: { shapes: 2, sway: 0, cast: 1, cells: [.07, .13, .26], to: [12, 32, 110], fine: 0, grow: (i, cell) => growTopiary(9 + i * 3, { cell, cone: true }) },
  row: { shapes: 3, set: true, sway: .02, cast: 1, cells: [.075, .15, .3], to: [11, 34, 150], grow: (i, cell) => growRow(17 + i * 3, { cell }) },
  tuft: { shapes: 4, sway: .09, cells: [.085, .17], to: [16, 42], fine: 0, grow: (i, cell) => growTuft(7 + i * 3, { cell, tall: (.8 + i * .16) * .085 / cell * (cell > .1 ? 1.2 : 1), blades: cell > .1 ? 4 : 8, ...round }) },
  reeds: { shapes: 4, sway: .1, cells: [.055, .1], to: [26, 90], grow: (i, cell) => growReeds(29 + i * 7, { cell }) },
  lily: { shapes: 6, sway: .02, cells: [.06, .12], to: [26, 95], fine: 0, grow: (i, cell) => growLily(3 + i, { cell }) },
  fern: { shapes: 3, sway: .06, cells: [.07], to: [34], grow: (i) => growFern(37 + i * 5) },
  glowcap: { shapes: 3, sway: 0, cells: [.06], to: [75], grow: (i) => growGlowcaps(5 + i * 9) },
  cabbage: { shapes: 2, sway: 0, cells: [.06], to: [32], grow: (i) => growVegetable(3 + i * 4) },
  tops: { shapes: 2, sway: .05, cells: [.06], to: [32], grow: (i) => growVegetable(5 + i * 4, { tops: true }) },
  star: { shapes: 3, sway: .06, cells: [.055], to: [34], grow: (i) => growBloom(23 + i * 3, { kind: 0 }) },
  spire: { shapes: 3, sway: .07, cells: [.055], to: [34], grow: (i) => growBloom(43 + i * 3, { kind: 1 }) },
  peony: { shapes: 2, sway: .05, cells: [.055], to: [34], grow: (i) => growBloom(63 + i * 3, { kind: 2 }) },
  cup: { shapes: 3, sway: .06, cells: [.055], to: [34], grow: (i) => growBloom(73 + i * 3, { kind: 3 }) },
  creeper: { shapes: 4, set: true, sway: .025, cells: [.07, .13, .24], to: [15, 42, 130], grow: (i, cell) => growCreeper(3 + i * 4, { cell }) },
  climber: { shapes: 3, set: true, sway: .025, cells: [.07, .13, .24], to: [15, 42, 130], grow: (i, cell) => growCreeper(41 + i * 4, { cell, bloom: ["rose", "bloom", "cream"][i] }) },
  trail: { shapes: 4, set: true, sway: .04, cells: [.07, .13, .24], to: [15, 42, 130], grow: (i, cell) => growCreeper(71 + i * 4, { cell, hang: true }) },
  bramble: { shapes: 1, set: true, sway: .04, cast: 1, cells: [.11, .2, .38], to: [18, 50, 200], grow: (i, cell) => growBramble(97, { cell }) },
  arch: { shapes: 2, set: true, sway: .04, cast: 1, cells: [.1, .2], to: [22, 90], grow: (i, cell) => growArch(9 + i * 4, { cell }) },
  gourd: { shapes: 4, set: true, sway: 0, cast: 1, cells: [.045, .09, .17], to: [11, 32, 120], fine: 0, grow: (i, cell) => growGourd(3 + i * 7, { cell }) },
  jack: { shapes: 4, set: true, sway: 0, cast: 1, cells: [.045, .08, .14], to: [13, 34, 120], fine: 0, grow: (i, cell) => growGourd(31 + i * 7, { cell, carve: CARVINGS[i] }) },
  corn: { shapes: 4, sway: .13, cast: 1, cells: [.07, .13, .25], to: [13, 38, 150], fine: 0, grow: (i, cell) => growCorn(19 + i * 6, { cell }) },
  sheaf: { shapes: 2, sway: .05, cast: 1, cells: [.055, .1], to: [20, 90], fine: 0, grow: (i, cell) => growSheaf(23 + i * 6, { cell }) },
  vine: { shapes: 3, sway: .03, cells: [.068], to: [40], fine: 0, grow: (i) => growVine(13 + i * 6, round) },
  litter: { shapes: 3, sway: 0, cells: [.062], to: [22], grow: (i) => growFallenLeaf(i) },
});
