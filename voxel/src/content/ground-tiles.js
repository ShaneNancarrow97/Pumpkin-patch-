// The farm's ground, painted: five square tiles that repeat without a seam (cobbles, flagstones, meadow grass,
// tilled soil and leaf litter), each with its colour, height, slope, roughness and the shade in its hollows.
// farm-terrain.js lays them over the farm and lets the taller one win where two meet, so grass creeps between
// stones and leaves drift over them. Pure numbers, painted once at start; no picture files.
export const TILE = 256, TILE_UNITS = 12.8;                                                 // texels a side, and the world it covers
export const LAYERS = Object.freeze(["yard", "path", "grass", "soil", "litter"]);
const hash = (i, j, k = 0) => {
  let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const wrap = (a, n) => ((a % n) + n) % n, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// Smooth noise that repeats every tile, painted whole: `cells` lattice points a side. Kept, since the painters share some.
const fields = new Map();
export function noiseField(cells, seed) {
  const key = cells * 1000 + seed; if (fields.has(key)) return fields.get(key);
  const out = new Float32Array(TILE * TILE), dots = new Float32Array(cells * cells), step = cells / TILE;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) dots[j * cells + i] = hash(i, j, seed);
  const line = Array.from({ length: TILE }, (_, i) => { const x = (i + .5) * step, a = Math.floor(x), f = x - a; return [a % cells, (a + 1) % cells, f * f * (3 - 2 * f)]; });
  for (let j = 0; j < TILE; j++) { const [p, q, t] = line[j]; for (let i = 0; i < TILE; i++) { const [a, b, k] = line[i], top = dots[p * cells + a] + (dots[p * cells + b] - dots[p * cells + a]) * k, low = dots[q * cells + a] + (dots[q * cells + b] - dots[q * cells + a]) * k; out[j * TILE + i] = top + (low - top) * t; } }
  fields.set(key, out); return out;
}
function cloudField(cells, seed) {
  const a = noiseField(cells, seed), b = noiseField(cells * 2, seed + 1), c = noiseField(cells * 4, seed + 2);
  return a.map((v, k) => v * .55 + b[k] * .3 + c[k] * .15);
}
const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lift = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Stones set on a jittered grid of `cells` a side, squarer than Voronoi's: which stone a texel belongs to, how far
// it lies from the joint, and where it sits on its stone. One object, refilled for every texel.
function setts(cells, seed, squash = 1.12) {
  const spots = new Float32Array(cells * cells * 2), hit = { id: 0, gap: 0, ox: 0, oy: 0 };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { spots[(j * cells + i) * 2] = .22 + hash(i, j, seed) * .56 + (j % 2 ? .13 : -.13); spots[(j * cells + i) * 2 + 1] = .22 + hash(i, j, seed + 1) * .56; }
  return (i, j) => {
    const x = (i + .5) * cells / TILE, y = (j + .5) * cells / TILE, ci = Math.floor(x), cj = Math.floor(y); let d1 = 99, d2 = 99;
    for (let q = cj - 1; q <= cj + 1; q++) for (let p = ci - 1; p <= ci + 1; p++) {
      const w = (wrap(q, cells) * cells + wrap(p, cells)) * 2, dx = x - p - spots[w], dy = (y - q - spots[w + 1]) * squash, ax = dx < 0 ? -dx : dx, ay = dy < 0 ? -dy : dy, d = ax * ax * ax + ay * ay * ay;
      if (d < d1) { d2 = d1; d1 = d; hit.id = w / 2; hit.ox = dx; hit.oy = dy; } else if (d < d2) d2 = d;
    }
    hit.gap = Math.cbrt(d2) - Math.cbrt(d1); return hit;
  };
}

// Leaves as little stamps, drawn whole and turned, for the litter.
const STAMPS = [
  ["...#...", ".#.#.#.", "#######", ".#####.", "#######", "..###..", "...#..."], ["..##...", ".####..", "######.", "#######", ".######", "..####.", "....#.."],
  ["...#...", "..###..", ".#####.", ".#####.", "..###..", "..###..", "...#..."], [".##.##.", "#######", "#######", ".#####.", "..###..", "...#...", "...#..."],
];
const FALLEN = [0x7c3a20, 0x8c4a22, 0x9c6428, 0x6a2c20, 0x74502c, 0x5a3626, 0x87582a, 0x4e3a28];

// Each painter fills colour (0 to 255), height (0 to 1) and roughness for a tile.
const PAINTERS = {
  // Small worn setts, brown and olive with the odd blue-grey, set in dark grit with moss in the damp corners.
  yard(put) {
    const at = setts(31, 5), tones = [0x625541, 0x534838, 0x6d5c44, 0x4a433a, 0x5c5147, 0x66543d, 0x524c48].map(rgb), grit = rgb(0x3f362d), moss = rgb(0x4a552c), damps = cloudField(5, 40), chips = noiseField(128, 11);
    each((i, j, k) => {
      const s = at(i, j), damp = damps[k], chip = chips[k], top = clamp(s.gap / .3), dome = 1 - (1 - top) * (1 - top);
      const sunk = hash(s.id, 2, 7) < .06 ? .45 : 0, tilt = (hash(s.id, 3, 7) - .5) * s.ox * .5 + (hash(s.id, 4, 7) - .5) * s.oy * .5;
      const height = s.gap < .07 ? .2 + chip * .1 : clamp(.2 + dome * (.52 + hash(s.id, 5, 7) * .24) + tilt - sunk + (chip - .5) * .07);
      const stone = lift(blend(tones[Math.floor(hash(s.id, 1, 7) * tones.length)], tones[0], .35), .9 + hash(s.id, 6, 7) * .2 + (chip - .5) * .12 + (dome > .9 ? .05 : 0));
      put(i, j, blend(blend(grit, moss, ease(.5, .68, damp) * (.35 + chip * .6)), stone, ease(.05, .14, s.gap)), height, s.gap < .07 ? .96 : .62 + chip * .2);
    });
  },
  // Broad flagstones, warm grey, cracked here and there and worn flat along the middle.
  path(put) {
    const at = setts(17, 21, 1.18), tones = [0x685a49, 0x5a4d41, 0x726352, 0x50463f, 0x6a5946, 0x5f5349].map(rgb), grit = rgb(0x3a3230), moss = rgb(0x465129), damps = cloudField(6, 50), grains = noiseField(128, 23), cracks = noiseField(40, 25);
    each((i, j, k) => {
      const s = at(i, j), damp = damps[k], grain = grains[k], top = clamp(s.gap / .16), dome = 1 - (1 - top) * (1 - top);
      const split = hash(s.id, 8, 9) < .22 && Math.abs(s.ox * (hash(s.id, 9, 9) - .5) * 3 + s.oy + (cracks[k] - .5) * .35) < .035;
      const tilt = (hash(s.id, 3, 9) - .5) * s.ox * .28 + (hash(s.id, 4, 9) - .5) * s.oy * .28;
      const height = s.gap < .05 ? .22 + grain * .1 : clamp(.3 + dome * (.44 + hash(s.id, 5, 9) * .16) + tilt + (grain - .5) * .05 - (split ? .3 : 0));
      const stone = lift(blend(tones[Math.floor(hash(s.id, 1, 9) * tones.length)], tones[0], .4), .92 + hash(s.id, 6, 9) * .16 + (grain - .5) * .1 - (split ? .32 : 0));
      put(i, j, blend(blend(grit, moss, ease(.42, .6, damp) * (.4 + grain * .6)), stone, ease(.03, .09, s.gap)), height, s.gap < .05 ? .95 : .52 + grain * .22);
    });
  },
  // Blades drawn one over another from the back to the front, dark at the root and pale at the tip, in clumps: a
  // calm lawn from afar, lush in some patches and thin in others.
  grass(put) {
    const root = [0x313d1e, 0x364321, 0x334025].map(rgb), mid = [0x506428, 0x5c6e2c, 0x4a6034, 0x667030, 0x566629].map(rgb), tip = [0x768c38, 0x869440, 0x6a8644, 0x949444, 0x7e8e3c].map(rgb), lush = cloudField(7, 60), clump = noiseField(48, 65), N = 7600;
    each((i, j, k) => put(i, j, lift(root[Math.floor(hash(i, j, 61) * 3)], .78 + lush[k] * .5 + clump[k] * .16), .06 + clump[k] * .1, .95));
    for (let b = 0; b < N; b++) {
      const x = Math.floor(hash(b, 1, 62) * TILE), z = Math.floor(b / N * TILE), n = lush[z * TILE + x], c = clump[z * TILE + x], long = 2 + Math.floor(c * 5 + hash(b, 3, 62) * 1.5), slant = hash(b, 4, 62) - .5; if (hash(b, 5, 62) > n * .7 + c * .6) continue;
      const kind = Math.floor(clamp(hash(b, 6, 62) * .6 + n * .45, 0, .99) * 5), glow = .84 + n * .34;
      for (let s = 0; s < long; s++) { const t = long === 1 ? 1 : s / (long - 1); put(x + Math.round(slant * s), z - s, lift(t < .5 ? blend(root[b % 3], mid[kind], .5 + t) : blend(mid[kind], tip[kind], (t - .5) * 1.5), glow), .2 + t * .7, .88); }
    }
  },
  // Furrows across the field, drawn by hand: crumbling ridges, damp hollows, clods, straw and the odd stone.
  soil(put) {
    const at = setts(46, 31, 1), fine = setts(88, 33, 1), ridge = rgb(0x5c3d2a), dry = rgb(0x72503a), hollow = rgb(0x25170f), damp = rgb(0x382317), straw = rgb(0x97793c), pebble = rgb(0x6a616a), slow = noiseField(6, 71), quick = noiseField(32, 72), crumbs = noiseField(128, 73), wets = cloudField(6, 75);
    each((i, j, k) => {
      const bend = (slow[k] - .5) * .02 + (quick[k] - .5) * .012, p = .5 + .5 * Math.cos(((j + .5) / TILE + bend) * Math.PI * 48), s = at(i, j), crumb = crumbs[k], stone = hash(s.id, 2, 74) < .012 && s.gap > .1;
      const clod = hash(s.id, 1, 74) < .46 ? Math.sqrt(clamp(s.gap / .5)) : 0, f = fine(i, j), bit = hash(f.id, 1, 78) < .5 ? Math.sqrt(clamp(f.gap / .5)) : 0;
      const height = clamp(.06 + p * .52 + clod * .24 + bit * .12 + (crumb - .5) * .1 + (stone ? .16 : 0));
      let c = p < .5 ? blend(hollow, damp, p * 2) : blend(damp, ridge, (p - .5) * 2); c = blend(c, dry, clamp(clod * .5 + bit * .35) * (.25 + p * .6));
      c = stone ? lift(pebble, .8 + crumb * .4) : lift(c, .82 + crumb * .24 + (1 - wets[k]) * .16);
      put(i, j, c, height, clamp(.9 - (1 - p) * wets[k] * .4));
    });
    for (let k = 0; k < 150; k++) { const x = Math.floor(hash(k, 1, 76) * TILE), z = Math.floor(hash(k, 2, 76) * TILE), long = 3 + Math.floor(hash(k, 3, 76) * 4), slope = hash(k, 4, 76) - .5; for (let s = 0; s < long; s++) put(x + s, z + Math.round(slope * s), lift(straw, .6 + hash(k, s, 77) * .5), null, .8, .06); }
  },
  // Packed ground, trodden and swept: crumbs, scuffed hollows, small pebbles trodden in and the odd straw.
  earth(put) {
    const at = setts(38, 91, 1), fine = setts(92, 93, 1), dark = rgb(0x4b3a2b), mid = rgb(0x67533d), dry = rgb(0x846c50), pebbles = [0x8d837b, 0x9d938a, 0x776c68].map(rgb), straw = rgb(0xa08a55), slow = cloudField(5, 94), quick = noiseField(36, 96), crumbs = noiseField(128, 97);
    each((i, j, k) => {
      const s = at(i, j), f = fine(i, j), crumb = crumbs[k], worn = slow[k], stone = hash(s.id, 2, 95) < .085 && s.gap > .14 + hash(s.id, 3, 95) * .16, grit = hash(f.id, 1, 95) < .3 ? Math.sqrt(clamp(f.gap / .5)) : 0;
      const height = clamp(.24 + (worn - .5) * .34 + (quick[k] - .5) * .22 + (crumb - .5) * .16 + grit * .16 + (stone ? .3 : 0));
      const c = stone ? lift(pebbles[Math.floor(hash(s.id, 4, 95) * 3)], .82 + crumb * .34) : lift(blend(blend(dark, mid, clamp(worn * .7 + quick[k] * .5)), dry, clamp(grit * .55 + (worn - .55) * 1.4)), .84 + crumb * .3);
      put(i, j, c, height, stone ? .7 : .95);
    });
    for (let k = 0; k < 70; k++) { const x = Math.floor(hash(k, 1, 98) * TILE), z = Math.floor(hash(k, 2, 98) * TILE), long = 3 + Math.floor(hash(k, 3, 98) * 4), slope = (hash(k, 4, 98) - .5) * 1.4; for (let q = 0; q < long; q++) put(x + q, z + Math.round(slope * q), lift(straw, .5 + hash(k, q, 99) * .4), null, .85, .05); }
  },
  // The woodland floor: earth and moss under leaves that fell over each other, each with its rib and its shadow.
  litter(put) {
    const earth = [0x382e1e, 0x423522, 0x30281e].map(rgb), moss = [0x3a4722, 0x465328].map(rgb), lie = cloudField(7, 80);
    each((i, j, k) => { const n = lie[k], g = hash(i, j, 81); put(i, j, lift(n > .55 ? moss[g < .5 ? 0 : 1] : earth[Math.floor(g * 3)], .8 + g * .4), .05 + n * .12 + g * .05, .95); });
    for (let k = 0; k < 90; k++) { const x = Math.floor(hash(k, 1, 86) * TILE), z = Math.floor(hash(k, 2, 86) * TILE), long = 6 + Math.floor(hash(k, 3, 86) * 9), slope = (hash(k, 4, 86) - .5) * 1.6; for (let s = 0; s < long; s++) { put(x + s, z + Math.round(slope * s) + 1, [18, 14, 12], null, .95, 0); put(x + s, z + Math.round(slope * s), lift(rgb(0x5a4634), .8 + (s % 3) * .15), .5, .9); } }
    for (let k = 0; k < 1400; k++) {
      const x = Math.floor(hash(k, 1, 82) * TILE), z = Math.floor(hash(k, 2, 82) * TILE); if (lie[z * TILE + x] + hash(k, 7, 82) * .5 < .5) continue;
      const stamp = STAMPS[Math.floor(hash(k, 3, 82) * STAMPS.length)], turn = Math.floor(hash(k, 4, 82) * 4), c = lift(rgb(FALLEN[Math.floor(hash(k, 5, 82) * FALLEN.length)]), .55 + hash(k, 6, 82) * .5), high = .3 + k / 1400 * .5;
      const cell = (a, b) => { const [p, q] = turn === 0 ? [a, b] : turn === 1 ? [b, 6 - a] : turn === 2 ? [6 - a, 6 - b] : [6 - b, a]; return stamp[q]?.[p] === "#"; };
      for (let b = 0; b < 7; b++) for (let a = 0; a < 7; a++) if (cell(a, b)) put(x + a + 1, z + b + 1, null, null, .95, 0, .55);
      for (let b = 0; b < 7; b++) for (let a = 0; a < 7; a++) if (cell(a, b)) put(x + a, z + b, lift(c, a === 3 || b === 3 ? .78 : a + b < 6 ? 1.14 : .96), high + (a + b < 6 ? .06 : 0), .84);
    }
  },
};
const each = (f) => { for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) f(i, j, j * TILE + i); };
// How tall each layer's height of 1 stands, in world units, which sets how steep its slopes look.
export const RELIEF = Object.freeze({ yard: .085, path: .055, grass: .07, soil: .1, litter: .06, earth: .06 });

// Paints one layer: `colour` is RGB and height, `relief` is the slope east and south (128 level), roughness and
// how open to the sky each texel is.
export function paintTile(layer) {
  const n = TILE * TILE, col = new Float32Array(n * 3), high = new Float32Array(n), rough = new Float32Array(n).fill(.9);
  PAINTERS[layer]((i, j, c, height, r, raise = 0, dim = 1) => {
    const k = (j & (TILE - 1)) * TILE + (i & (TILE - 1)); if (c) { col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2]; }
    if (dim !== 1) for (let q = 0; q < 3; q++) col[k * 3 + q] *= dim;
    high[k] = height === null ? clamp(high[k] + raise) : height; rough[k] = r;
  });
  const colour = new Uint8Array(n * 4), relief = new Uint8Array(n * 4), at = (i, j) => high[(j & (TILE - 1)) * TILE + (i & (TILE - 1))], steep = RELIEF[layer] / (2 * TILE_UNITS / TILE);
  for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
    const k = j * TILE + i, h = high[k], east = (at(i - 1, j) - at(i + 1, j)) * steep, south = (at(i, j - 1) - at(i, j + 1)) * steep;
    const over = (a, b) => { const up = at(i + a, j + b) - h; return up > 0 ? up : 0; }, round = over(3, 0) + over(-3, 0) + over(0, 3) + over(0, -3) + over(2, 2) + over(-2, 2) + over(2, -2) + over(-2, -2);
    for (let q = 0; q < 3; q++) colour[k * 4 + q] = clamp(Math.round(col[k * 3 + q]), 0, 255);
    colour[k * 4 + 3] = Math.round(h * 255);
    relief[k * 4] = Math.round(clamp(.5 + east / 3) * 255); relief[k * 4 + 1] = Math.round(clamp(.5 + south / 3) * 255); relief[k * 4 + 2] = Math.round(rough[k] * 255); relief[k * 4 + 3] = Math.round(clamp(1 - round / 8 * 1.5) * 255);
  }
  return { colour, relief };
}
// Every layer, one after another, ready for an array texture.
export function paintGroundTiles(layers = LAYERS) {
  const size = TILE * TILE * 4, colour = new Uint8Array(size * layers.length), relief = new Uint8Array(size * layers.length);
  layers.forEach((layer, k) => { const t = paintTile(layer); colour.set(t.colour, k * size); relief.set(t.relief, k * size); });
  fields.clear();
  return { colour, relief };
}
// The mean colour of layer `k` in light, not in paint, so a tile can lend its detail to ground of any colour.
export function tileMean(colour, k) {
  const size = TILE * TILE * 4, out = [0, 0, 0]; for (let i = k * size; i < (k + 1) * size; i += 4) for (let q = 0; q < 3; q++) out[q] += (colour[i + q] / 255) ** 2.2;
  return out.map((v) => v / (TILE * TILE));
}
