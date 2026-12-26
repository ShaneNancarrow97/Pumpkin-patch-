// The far shore as pixels: a landscape of banks, hills and mountains drawn slice by slice from a height field, so
// woods, hamlets and the castle on its crag stand in it and hide one another truly, then the lake holding it all
// upside down. It joins up with itself left to right, so a camera that turns can go all the way round. Pure, and
// painted once; ambience.js gives it its flicker, ripple and drifting cloud.
export const SHORE = Object.freeze({ U: 12, X0: -70, WIDE: 170, HIGH: 42, MOON: 31.6, MOON_UP: 4.5, CASTLE: 40.6, JETTY: 20 });
// What each texel does, kept in its alpha: open sky (clouds may cross it), rising smoke, a star, water, a light on the water, a flame.
export const MARK = Object.freeze({ none: 0, sky: 16, smoke: 48, star: 80, water: 112, glint: 160, lamp: 255 });

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const speck = (x, y, k) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255], blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], lift = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const ramp = (stops) => { const s = stops.map(([t, c]) => [t, rgb(c)]); return (t) => { for (let i = 1; i < s.length; i++) if (t <= s[i][0]) return blend(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0])); return s[s.length - 1][1]; }; };
const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// Smooth noise that repeats after `turns` cells along x.
const drift = (x, y, turns, k) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), p = ((i % turns) + turns) % turns, q = (p + 1) % turns;
  const top = speck(p, j, k) + (speck(q, j, k) - speck(p, j, k)) * s, low = speck(p, j + 1, k) + (speck(q, j + 1, k) - speck(p, j + 1, k)) * s; return top + (low - top) * t;
};

const SKY = ramp([[0, 0x0a0720], [.4, 0x130b36], [.66, 0x211150], [.84, 0x33186a], [.95, 0x4a2480], [1, 0x5f308c]]);
const WARM = rgb(0xffb650), HOT = rgb(0xffe2a0);
const SLICES = 150, DEPTH = .1;                                                              // the plain runs this many slices back, each this much higher on the canvas

export function paintFarShore(shoreHigh) {
  const { U, X0, WIDE, HIGH } = SHORE, W = WIDE * U, H = HIGH * U, horizon = H - Math.round(shoreHigh * U), top = horizon - 24 * U, bank = H - U;
  const out = new Uint8Array(W * H * 4), r = dice(77), X = (wx) => Math.round((wx - X0) * U), wrap = (x) => ((x % W) + W) % W;
  // Rows run from the top of the canvas here and from the bottom in the texture.
  const at = (x, y) => ((H - 1 - y) * W + wrap(x)) * 4, put = (x, y, c, k = 0) => { if (y < 0 || y >= H) return; const o = at(x, y); out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = k; };
  const see = (x, y) => { const o = at(x, y); return [out[o], out[o + 1], out[o + 2]]; }, box = (x, y, w, h, c, k = 0) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c, k); };
  const glow = (x, y, reach, power, c = WARM) => { for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) { const d = Math.hypot(i, j) / reach; if (d < 1 && y + j >= 0 && y + j < H) { const o = at(x + i, y + j); if (out[o + 3] === MARK.lamp) continue; const k = power * (1 - d) * (1 - d); for (let q = 0; q < 3; q++) out[o + q] = Math.min(255, out[o + q] + c[q] * k); } } };

  // The sky: indigo deepening overhead, laid in soft uneven bands, with a pale river of stars across it.
  const mx = X(SHORE.MOON), my = horizon - Math.round(SHORE.MOON_UP * U), MR = 15;
  const skyAt = (x, y) => { const t = clamp((y - top) / (horizon - top)), wob = (drift(x / 51, y / 13, 40, 5) - .5) * .05, band = Math.round(clamp(t + wob) * 34) / 34; return SKY(band); };
  for (let y = 0; y < horizon; y += 2) for (let x = 0; x < W; x += 2) {
    let c = skyAt(x, y); const off = (y - horizon + 150 + Math.sin(x / W * 6.2832) * 60 + (drift(x / 34, y / 30, 60, 6) - .5) * 50) / 34, river = off * off > 5 ? 0 : Math.exp(-off * off) * drift(x / 17, y / 9, 120, 7);
    if (river > .3) c = blend(c, [122, 92, 190], Math.round((river - .3) * 6) / 6 * .24);
    const odds = .0011 + river * .006;
    for (let q = 0; q < 4; q++) { const u = x + (q & 1), v = y + (q >> 1), star = speck(u, v, 11); if (v >= horizon) continue; if (star < odds) { const b = star / odds; put(u, v, b < .16 ? [255, 246, 214] : b < .5 ? [206, 192, 255] : [138, 118, 208], MARK.star); } else put(u, v, c, MARK.sky); }
  }
  for (let i = 0; i < 26; i++) { const x = (r() * W) | 0, y = horizon - 40 - ((r() * 240) | 0); put(x, y, [255, 246, 214], MARK.star); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y + b, [150, 128, 220], MARK.star); }
  // The crescent moon, gold at its rim, in a wide soft halo.
  for (let y = -70; y <= 70; y++) for (let x = -70; x <= 70; x++) {
    const d = Math.hypot(x, y), bite = Math.hypot(x - 7.4, y + 4.4); if (d > 70) continue;
    if (d <= MR && bite > 12.6) { const spot = drift(x / 3.1 + 40, y / 3.1 + 40, 999, 91) > .66; put(mx + x, my + y, d > MR - 1.5 ? [255, 214, 130] : bite < 14 ? [238, 188, 108] : spot ? [246, 222, 164] : [255, 241, 200], MARK.sky); continue; }
    const c = see(mx + x, my + y), k = Math.round((1 - d / 70) ** 2.2 * 12) / 12;
    put(mx + x, my + y, blend(d <= MR ? blend(c, [120, 84, 160], .22) : c, [196, 128, 190], k * .46), d <= MR ? MARK.sky : out[at(mx + x, my + y) + 3]);
  }

  // The lie of the land. x in units, z from the water's edge (0) back to the mountains (1): a long inlet winds away
  // up the valley, a crag stands for the castle, hills roll up to peaks.
  const inlet = (z) => 25.5 + Math.sin(z * 5.2) * 3.4 + z * 2.5, inletWide = (z) => 4.4 * (1 - z) ** 1.5 + .35, round = (d) => { d = ((d + WIDE / 2) % WIDE + WIDE) % WIDE - WIDE / 2; return d; };
  const crag = (x, z) => { const a = round(x - SHORE.CASTLE) / 5.2, b = (z - .3) / .17, d = a * a + b * b; return d > 5 ? 0 : 19 * Math.exp(-d * 1.15) * (1 + (drift(x * 1.1, z * 22, 187, 33) - .5) * .34); };
  const land = (x, z) => {
    const away = Math.abs(round(x - inlet(z))) - inletWide(z), u = x + 70; if (z < .72 && away < 0) return -1;
    const shore = ease(0, 2.6, away), hills = (drift(u / 8.5, z * 5, 20, 21) * 15 + drift(u / 3.4, z * 11, 50, 22) * 5) * ease(.03, .42, z) * (.25 + .75 * ease(0, 11, away));
    const ridge = 1 - Math.abs(2 * drift(u / 10, z * 3.2, 17, 23) - 1), spur = 1 - Math.abs(2 * drift(u / 4.25, z * 6.4, 40, 24) - 1), crest = 1 - Math.abs(2 * drift(u / 1.7, z * 15, 100, 25) - 1);
    const peaks = (ridge * ridge * 31 + spur * 13 + crest * 5) * ease(.6, .93, z) * (.45 + .55 * ease(2, 24, Math.abs(round(x - 27.5))));
    return shore * (.6 + drift(u / 2.125, z * 26, 80, 26) * 1.5) + hills + peaks + crag(x, z);
  };
  const field = new Float32Array(W * (SLICES + 1)); for (let k = 0; k <= SLICES; k++) {
    for (let x = 0; x < W; x += 2) field[k * W + x] = land(x / U + X0, k / SLICES);
    for (let x = 1; x < W; x += 2) { const a = field[k * W + x - 1], b = field[k * W + (x + 1) % W]; field[k * W + x] = a < 0 || b < 0 ? Math.min(a, b) : (a + b) / 2; }
  }
  const rowOf = (x, k) => horizon - 1 - Math.round(k * DEPTH + Math.max(0, field[k * W + wrap(x)]));
  const GRASS = rgb(0x1a1738), WOOD = rgb(0x141231), ROCK = rgb(0x2b2152), LIT = rgb(0x6d54a8), DIM = rgb(0x120c2c), HAZE = rgb(0x4c2a80), WATER = rgb(0x3c2474), SNOW = rgb(0x9c86d8);
  const hazed = (c, z, low = 0) => blend(c, HAZE, clamp(z * z * .42 + z * .12 + low));

  // What stands in it, sorted from the back: woods thick on the hills, hamlets by the water, the castle, lamps on the lanes.
  const things = [], add = (k, draw) => things.push({ k, draw });
  const pine = (x, k, h, near) => add(k, () => {
    const z = k / SLICES, y0 = rowOf(x, k), dark = hazed(near ? WOOD : rgb(0x17143a), z), lit = hazed(rgb(0x30295c), z), w0 = h * .27;
    for (let j = 0; j < h; j++) { const t = j / h, tier = (j * 3.4 / h) % 1, w = Math.max(0, Math.round(w0 * (1 - t) * (1.18 - tier * .5) - .2)); for (let i = -w; i <= w; i++) put(x + i, y0 - j, i === w && w > 0 || t > .86 ? lit : i > 0 && speck(x + i, j, 3) < .24 ? lit : dark); }
  });
  const crown = (x, k, m, c) => add(k, () => {
    const z = k / SLICES, y0 = rowOf(x, k), base = hazed(rgb(c), z * .9); box(x, y0 - 2, 1, 3, hazed(DIM, z));
    for (let j = -m; j <= m; j++) for (let i = -m - 1; i <= m + 1; i++) { const d = Math.hypot(i / (m + .8), j / m) + (speck(x + i, y0 + j, 4) - .5) * .3; if (d < 1) put(x + i, y0 - m - 1 + j, lift(base, .62 + .5 * clamp((i * .5 - j) / m * .5 + .5) + (speck(x + i, j, 8) - .5) * .2)); }
  });
  const window = (x, y, w, h, z) => { box(x, y, w, h, z < .2 ? HOT : WARM, MARK.lamp); put(x, y + h - 1, WARM, MARK.lamp); lit.push([x, y, z]); }, lit = [];
  const smoke = (x, y, long) => { for (let k = 0; k < long; k++) { const c = see(x, y - k), a = .5 * (1 - k / long); const at = x + Math.round(Math.sin(k * .42) * (1 + k * .06) + k * .16); put(at, y - k, blend(c, [150, 112, 176], a), MARK.smoke); if (k > 4) put(at + 1, y - k, blend(see(at + 1, y - k), [150, 112, 176], a * .7), MARK.smoke); } };
  // A house: a lit gable end with a steep roof running off to its right, a chimney, a porch lamp.
  const house = (x, k, s, style) => add(k, () => {
    const z = k / SLICES, y0 = rowOf(x, k) + 1, w = Math.round((5 + style % 3) * s), long = Math.round((6 + (style * 7) % 6) * s), hh = Math.max(3, Math.round((4.4 + (style >> 1) % 3) * s)), rise = Math.round(w * .72 + 1);
    const wall = hazed(rgb([0x5b3a48, 0x4a3350, 0x644238, 0x3e3154][style % 4]), z), roof = hazed(rgb([0x4a2338, 0x33244e, 0x5a2c2c, 0x2c2a4c][(style >> 2) % 4]), z), beam = lift(wall, .56);
    for (let j = 0; j < hh; j++) { box(x, y0 - 1 - j, w, 1, j === hh - 1 ? beam : lift(wall, .86 + .22 * j / hh)); box(x + w, y0 - 1 - j, long, 1, lift(wall, .6)); }
    for (let j = 0; j < rise; j++) { const cut = Math.round(j * w / 2 / rise); box(x + cut, y0 - 1 - hh - j, w - cut * 2, 1, lift(wall, .9)); }
    for (let j = 0; j < rise + 1; j++) { const cut = Math.round(j * w / 2 / rise), tone = lift(roof, .82 + .3 * j / rise + (j % 2) * .1); box(x + w - cut, y0 - 1 - hh - j, long, 1, tone); put(x + cut - 1, y0 - 1 - hh - j, lift(roof, 1.5)); put(x + w - cut, y0 - 1 - hh - j, lift(roof, 1.35)); }
    box(x + (w >> 1) - 1 + (w % 2 ? 1 : 0), y0 - 1 - hh - rise, long, 1, lift(roof, 1.7));
    const cx = x + w + Math.round(long * .5); box(cx, y0 - 2 - hh - rise - 1, 2, 4, lift(wall, .7)); put(cx + 1, y0 - 3 - hh - rise, lift(wall, 1.3)); if (style % 2) smoke(cx + 1, y0 - 5 - hh - rise, Math.round(20 * s));
    const big = s > .85 ? 2 : 1; if (w >= 5) { window(x + 1, y0 - hh + 1, big, big, z); window(x + w - 1 - big, y0 - hh + 1, big, big, z); } else window(x + (w >> 1), y0 - hh + 1, big, big, z);
    if (rise > 3) window(x + (w >> 1), y0 - 1 - hh - Math.round(rise * .3), 1, big, z); for (let q = 2; q < long - 1; q += 3 + (style & 1)) if ((style * 5 + q) % 7 < 5) window(x + w + q, y0 - hh + 1, big, big, z);
    if (s > .8) { box(x + (w >> 1), y0 - 3, 1, 3, lift(wall, .35)); }
  });
  // The chapel, with a lit clock in its tower.
  const chapel = (x, k) => add(k, () => {
    const z = k / SLICES, y0 = rowOf(x, k) + 1, wall = hazed(rgb(0x4e3c62), z), roof = hazed(rgb(0x2c2550), z);
    box(x + 7, y0 - 9, 14, 9, lift(wall, .72)); for (let j = 0; j < 7; j++) box(x + 7 + (j >> 1), y0 - 10 - j, 14 - (j >> 1), 1, lift(roof, 1 + j * .06)); box(x, y0 - 21, 7, 21, wall); box(x + 6, y0 - 21, 1, 21, lift(wall, 1.5)); box(x, y0 - 21, 1, 21, lift(wall, .7));
    for (let j = 0; j < 13; j++) { const w = Math.round(9 * (1 - j / 13)); box(x + 3 - (w >> 1), y0 - 22 - j, Math.max(1, w), 1, lift(roof, 1.05)); put(x + 3 - (w >> 1) + Math.max(1, w) - 1, y0 - 22 - j, lift(roof, 1.9)); }
    window(x + 2, y0 - 18, 3, 3, z); put(x + 3, y0 - 17, rgb(0x6a3a20)); for (let q = 0; q < 3; q++) window(x + 9 + q * 4, y0 - 6, 2, 4, z); window(x + 3, y0 - 10, 1, 3, z);
  });
  const mill = (x, k) => add(k, () => {
    const z = k / SLICES, y0 = rowOf(x, k) + 1, wall = hazed(rgb(0x51405f), z), sail = hazed(rgb(0x8a78a8), z); for (let j = 0; j < 15; j++) { const w = 7 - (j >> 2); box(x - (w >> 1), y0 - 1 - j, w, 1, lift(wall, .9)); put(x - (w >> 1) + w - 1, y0 - 1 - j, lift(wall, 1.45)); }
    for (let j = 0; j < 4; j++) box(x - 2 + (j >> 1), y0 - 16 - j, 5 - j, 1, hazed(rgb(0x33244e), z)); for (const [a, b] of [[1, .42], [-.42, 1], [-1, -.42], [.42, -1]]) for (let q = 2; q < 12; q++) { put(x + Math.round(a * q), y0 - 14 - Math.round(b * q), sail); if (q > 3) put(x + Math.round(a * q - b), y0 - 14 - Math.round(b * q + a), lift(sail, .6)); } window(x, y0 - 6, 1, 2, z); window(x, y0 - 11, 1, 1, z);
  });
  // The castle: a keep and curtain walls on the crag, towers under tall caps, a stair of lamps winding up to the gate.
  const castle = (k) => add(k, () => {
    const cx = X(SHORE.CASTLE), z = k / SLICES, y0 = rowOf(cx, k) + 3, stone = hazed(rgb(0x241a44), z * .5), edge = rgb(0x5a4690), cap = rgb(0x1c1440), flag = rgb(0xa03a4a);
    const tower = (dx, w, h, spire, windows = 3) => {
      const x = cx + dx - (w >> 1), y = y0 - h; for (let j = 0; j < h + 6; j++) for (let i = 0; i < w; i++) put(x + i, y + j, i === w - 1 ? edge : lift(stone, .8 + .34 * i / w + (speck(x + i, y + j, 41) - .5) * .16));
      box(x - 1, y, w + 2, 2, lift(stone, 1.35)); for (let i = -1; i < w + 1; i += 2) put(x + i, y - 1, lift(stone, 1.35));
      for (let j = 0; j < spire; j++) { const q = Math.max(1, Math.round((w + 2) * (1 - j / spire) ** 1.12)), a = x - 1 + ((w + 2 - q) >> 1); for (let i = 0; i < q; i++) put(a + i, y - 1 - j, i === q - 1 ? edge : lift(cap, 1 + .5 * i / q)); }
      if (spire) { box(x + (w >> 1), y - spire - 4, 1, 4, edge); box(x + (w >> 1) + 1, y - spire - 4, 3, 1, flag); put(x + (w >> 1) + 1, y - spire - 3, flag); }
      for (let q = 0; q < windows; q++) window(x + (w >> 1) - (w > 7 ? 1 : 0) + (q % 2 ? 1 : 0), y + 5 + q * 7, w > 7 ? 2 : 1, 3, .1);
    };
    tower(-21, 7, 21, 13, 2); tower(22, 7, 19, 12, 2); tower(-9, 6, 38, 16, 4); tower(10, 7, 33, 15, 4);
    for (let j = 0; j < 17; j++) for (let i = -24; i <= 25; i++) { const y = y0 - 13 + j; if (j === 0 && i % 3 === 0) continue; put(cx + i, y, lift(stone, .84 + (speck(cx + i, y, 43) - .5) * .2)); }
    tower(1, 13, 30, 0, 0); tower(1, 9, 41, 20, 4); box(cx - 5, y0 - 27, 13, 1, edge);
    for (const [dx, dy] of [[-15, 9], [-11, 9], [15, 9], [18, 9], [-4, 22], [0, 22], [4, 22], [-4, 15], [4, 15]]) window(cx + dx, y0 - dy, 2, 3, .1);
    for (let j = 0; j < 9; j++) { const w = j < 6 ? 3 : 3 - (j - 5); box(cx + 1 - w, y0 + 3 - j, w * 2, 1, j < 7 ? HOT : WARM, MARK.lamp); } lit.push([cx + 1, y0, .1]);
  });

  castle(Math.round(SLICES * .3));
  // Hamlets: the great one gathers round its chapel beside the inlet; others lie along the bank with dark woods between.
  const taken = [], place = (x, k, w) => { if (field[k * W + wrap(x)] < 0 || field[k * W + wrap(x + w)] < 0 || taken.some((t) => Math.abs(t[1] - k) < 9 && Math.abs(((t[0] - x + W * 1.5) % W) - W / 2) < (t[2] + w) * .5 + 1)) return false; taken.push([x, k, w]); return true; };
  taken.push([X(12.4) + 10, 9, 26], [X(33.2), 12, 12]); chapel(X(12.4), 9); mill(X(7.6), 44); mill(X(62), 40);
  const hamlets = [[14.5, 9.5, 34], [35, 4.5, 13], [2, 7, 13], [-12, 8, 11], [-30, 9, 13], [-47, 7, 10], [-63, 6, 9], [52, 7, 13], [66, 8, 12], [82, 9, 13], [95, 5, 8]];
  for (const [at0, wide, n] of hamlets) for (let i = 0, got = 0; i < n * 7 && got < n; i++) { const k = 2 + Math.floor(r() ** 1.25 * 56), s = 1.14 - k / SLICES * 1.7, x = X(at0 + (r() + r() - 1) * wide), style = Math.floor(r() * 997), w = Math.round((6 + style % 3 + 6 + (style * 7) % 6) * s); if (place(x, k, w)) { house(x, k, s, style); got++; } }
  for (let i = 0; i < 4200; i++) {
    const k = 1 + Math.floor(r() * 118), x = Math.floor(r() * W), z = k / SLICES, thick = drift(x / U / 5, z * 9, 34, 61), f = field[k * W + x]; if (f < .5 || thick < .4 + (k < 12 ? .12 : 0) - (z > .3 ? .12 : 0) || Math.abs(x - X(SHORE.CASTLE)) < 27 && k < 52 && k > 34) continue;
    if (taken.some((t) => k <= t[1] + 1 && k > t[1] - 13 && Math.abs(x - t[0] - t[2] / 2) < t[2] * .5 + 3)) continue;
    const s = 1.1 - z * .95; if (r() < .14 && z < .4) crown(x, k, Math.max(2, Math.round((2.4 + r() * 2.2) * s)), [0x7c2436, 0x9a4a24, 0x6a2a62, 0x8a6424][Math.floor(r() * 4)]); else pine(x, k, Math.max(3, Math.round((7 + r() * 9) * s)), z < .25);
  }
  // Lamps: along the water, up the lanes, and winding up the crag to the castle gate.
  const lamp = (x, k, tall = 0) => add(k, () => { const y = rowOf(x, k) - tall; if (tall) box(x, y, 1, tall, DIM); put(x, y - 1, k < 30 ? HOT : WARM, MARK.lamp); lit.push([x, y - 1, k / SLICES]); });
  for (let x = 0; x < W; x += 9 + Math.floor(r() * 15)) if (field[W + x] > 0 && drift(x / U / 6, 3, 29, 62) > .38) lamp(x, 1, 2);
  for (let i = 0; i < 34; i++) { const t = i / 33, a = t * 7.2; lamp(X(SHORE.CASTLE + Math.cos(a) * (5.4 - t * 3.6)), Math.round(SLICES * (.3 - (.13 - t * .1) * (.35 + .65 * Math.abs(Math.sin(a)))))); }
  for (let k = 6; k < 100; k += 3) for (const side of [-1, 1]) if (r() < .85) { const z = k / SLICES, x = X(inlet(z) + side * (inletWide(z) + .55 + r() * .5)); if (field[k * W + wrap(x)] > 0) lamp(x, k); }

  // Slice by slice from the back: the ground each shows above the next, then whatever stands on it.
  things.sort((a, b) => b.k - a.k); let next = 0;
  for (let k = SLICES; k >= 0; k--) {
    const z = k / SLICES;
    for (let x = 0; x < W; x++) {
      const f = field[k * W + x], y = horizon - 1 - Math.round(k * DEPTH + Math.max(0, f)), below = k ? horizon - 1 - Math.round((k - 1) * DEPTH + Math.max(0, field[(k - 1) * W + x])) : horizon - 1; if (below < y) continue;
      let c; if (f < 0) c = blend(WATER, HAZE, z * .5);
      else {
        const east = field[k * W + (x + 2) % W] - field[k * W + (x + W - 2) % W], front = k > 1 ? f - field[(k - 2) * W + x] : 0, light = clamp(.44 - east * (.12 + z * .1) - front * .03 + (speck(x >> 1, k, 51) - .5) * .1), high = ease(.55, .8, z);
        c = blend(blend(DIM, blend(GRASS, ROCK, high), .3 + light * 1.1), LIT, Math.round(clamp(light - .46) * 6) / 6 * (.35 + high * 1.1)); if (high > .5 && f > 27 + drift(x / 7, k / 5, 9999, 53) * 9) c = blend(c, SNOW, .16 + Math.round(light * 4) / 4 * .42); c = hazed(c, z, ease(16, 0, f - 4) * z * .42);
      }
      for (let q = y; q <= below; q++) put(x, q, c);
    }
    for (; next < things.length && things[next].k === k; next++) things[next].draw();
  }
  for (const [x, y, z] of lit) glow(x, y, z < .2 ? 6 : 4, z < .2 ? .22 : .15);
  // Mist lies along the far water's edge.
  for (let x = 0; x < W; x++) for (let q = 0; q < 9; q++) { const y = horizon - 1 - q, k = (1 - q / 9) * .34 * ease(.3, .75, drift(x / 40, q / 7, 51, 71)); if (out[at(x, y) + 3] < MARK.glint) put(x, y, blend(see(x, y), [120, 82, 164], k), out[at(x, y) + 3]); }

  // The lake: all of it again, upside down and drawn out, darker the nearer it comes, broken by ripples.
  const deep = bank - horizon, INK = rgb(0x130d34), SHEEN = rgb(0x7a56b4);
  for (let y = horizon; y < H; y++) { const d = y - horizon, q = Math.min(1, d / deep); for (let x = 0; x < W; x++) {
    const sway = Math.round(Math.sin(d * 1.25 + drift(x / 34, d / 5, 60, 81) * 7) * (.4 + q * 2.1)), from = horizon - 1 - Math.round(d * 1.3 + sway * .3), o = at(x + sway, from); let c = [out[o], out[o + 1], out[o + 2]], k = MARK.water;
    if (out[o + 3] === MARK.lamp) k = MARK.glint; c = blend(lift(c, .9 - q * .2), INK, .26 + q * .34);
    const rip = drift(x / (9 + q * 12), d / 1.35, 9999, 82), calm = drift(x / 30, d / 9, 68, 83); if (rip > .7) c = blend(c, SHEEN, (.34 - q * .16) * (.5 + calm)); else if (rip < .24) c = lift(c, .74); put(x, y, c, k); } }
  // Every light by the water draws a broken gold line down it, and the moon lays a road.
  for (const [x, y, z] of lit) { const long = Math.round((z < .1 ? 24 : 9) * (1 - z) * (.6 + speck(x, 1, 84) * .7)), from = Math.max(1, Math.round((horizon - y) * .55)); if (z > .34) continue; for (let d = from; d < from + long && horizon + d < bank; d++) { const q = (d - from) / long; if (speck(x, d, 85) < .34 + q * .5) continue; const a = x + Math.round(Math.sin(d * 1.1 + x) * (.5 + q * 1.4)); put(a, horizon + d, blend(see(a, horizon + d), WARM, .66 - q * .46), MARK.glint); if (speck(x, d, 86) < .24) put(a + 1, horizon + d, blend(see(a + 1, horizon + d), WARM, .4 - q * .25), MARK.glint); } }
  for (let y = horizon + 1; y < bank; y++) { const q = (y - horizon) / deep, half = 5 + q * 13; for (let i = 0; i < 5 + q * 5; i++) if (r() < .8) { const x = mx + Math.round((r() + r() - 1) * half), w = 1 + Math.floor(r() * (2 + q * 4)); for (let j = 0; j < w; j++) put(x + j, y, blend(see(x + j, y), r() < .5 ? [255, 232, 180] : [226, 160, 150], .62), MARK.glint); } }

  // The jetty beyond the farm's arch: boards on posts, two lanterns at its end, and a boat tied alongside.
  // The water as it lies without them is kept aside, for the walker's view, where a real jetty stands (farm-lake.js).
  const jx = X(SHORE.JETTY), open = { x: jx - 48, y: 0, w: 72, h: H - horizon + 18 }; open.data = new Uint8Array(open.w * open.h * 4);
  for (let j = 0; j < open.h; j++) { const o = at(open.x, H - 1 - j); open.data.set(out.subarray(o, o + open.w * 4), j * open.w * 4); }
  const jw = 9, end = bank - 31, wood = rgb(0x5a3a34), pale = rgb(0x7c5244), shade = rgb(0x21142c);
  for (let y = end; y < H; y++) for (let i = -jw; i <= jw; i++) { const board = Math.floor((y - end) / 3), seam = (y - end) % 3 === 2, near = Math.exp(-(((y - end - 5) / 13) ** 2)); let c = Math.abs(i) >= jw - 1 ? lift(wood, .66) : seam ? lift(wood, .5) : lift(speck(board, 2, 87) < .5 ? wood : pale, .8 + speck(jx + i, board, 88) * .2); c = blend(c, [214, 124, 58], near * .42); put(jx + i, y, c); }
  for (let i = -jw; i <= jw; i++) put(jx + i, end - 1, lift(pale, 1.25));
  for (const dx of [-jw - 1, jw - 1]) for (const y of [end + 2, end + 20]) { box(jx + dx, y - 6, 2, 11, lift(wood, .7)); box(jx + dx, y + 5, 2, 5, blend(shade, INK, .4)); }
  for (const dx of [-jw - 1, jw - 1]) { const x = jx + dx, y = end - 13; box(x, y, 2, 12, lift(wood, .8)); box(x - 1, y - 6, 4, 1, shade); box(x - 1, y - 5, 4, 5, WARM, MARK.lamp); box(x, y - 4, 2, 3, HOT, MARK.lamp); box(x - 1, y, 4, 1, shade); put(x, y - 7, shade); glow(x + 1, y - 3, 15, .34); for (let d = 0; d < 20; d++) if (speck(x, d, 89) > .3) { const a = x + Math.round(Math.sin(d * 1.2) * 1.4) + (dx < 0 ? -2 : 3); put(a, end + d - 2, blend(see(a, end + d - 2), WARM, .7 - d * .026), MARK.glint); } }
  const bx = jx - 37, by = end + 5; for (let j = 0; j < 7; j++) { const w = 19 - (j > 3 ? (j - 3) * 2 : 0) - (j < 1 ? 2 : 0); for (let i = 0; i < w; i++) put(bx + ((19 - w) >> 1) + i, by + j, j === 0 ? pale : j < 3 ? lift(wood, .42) : lift(wood, .95 - j * .07)); } box(bx + 6, by + 1, 2, 2, wood); box(bx + 12, by + 1, 2, 2, wood); for (let i = 0; i < 17; i++) { put(bx + 1 + i, by + 7, lift(INK, .7)); if (i % 3) put(bx + 1 + i, by + 8, lift(INK, .9)); } for (let i = 0; i < 6; i++) put(bx + 19 + i, by + 1 + (i >> 1), lift(pale, .8));
  // The near bank: grass, reeds and bulrushes, stones at the water's edge.
  for (let x = 0; x < W; x++) {
    const off = Math.abs(((x - jx + W * 1.5) % W) - W / 2) - jw; if (off < 1) continue; const wide = x / U, h = Math.round(U + 3 + drift(wide / 3.4, 1, 50, 90) * 7 + drift(wide / .85, 2, 200, 91) * 3 - ease(9, 1, off) * 3);
    for (let j = 0; j < h; j++) { const t = j / h; put(x, H - 1 - j, blend(rgb(0x15162a), rgb(0x2a3340), ease(.5, 1, t) * (.4 + speck(x, j, 92) * .6))); } if (speck(x, 1, 93) < .4) put(x, H - 1 - h, rgb(0x33404a));
    const reeds = drift(wide / 5, 4, 34, 94); if (reeds > .5 && speck(x, 2, 95) < (reeds - .4) * 1.1) { const tall = 6 + Math.floor(speck(x, 3, 96) * 13), lean = speck(x, 4, 97) - .5; for (let j = 0; j < tall; j++) put(x + Math.round(lean * j * .35), H - 1 - h - j, blend(rgb(0x202a38), rgb(0x4a5648), j / tall)); if (speck(x, 5, 98) < .42) for (let j = 0; j < 4; j++) put(x + Math.round(lean * tall * .35), H - 1 - h - tall + j, rgb(0x6a3a2c)); }
    if (speck(x >> 3, 6, 99) < .1 && x % 8 === 0) { const m = 3 + Math.floor(speck(x, 7, 100) * 4); for (let j = -m; j <= 0; j++) for (let i = -m - 1; i <= m + 1; i++) if (Math.hypot(i / (m + 1), j / m) < 1) put(x + i, H - h + 1 + j, lift(rgb(0x4a4266), .6 + .55 * clamp((i * .4 - j) / m))); }
  }
  return { data: out, width: W, height: H, horizon, lake: [horizon, bank], moon: [mx, my, MR], open };
}

// Drifting cloud, painted apart so it can move: how lit each texel is (red) and how solid (alpha), joined end to end.
export const CLOUDS = Object.freeze({ wide: 1020, high: 256 });
export function paintClouds(seed = 9) {
  const { wide: W, high: H } = CLOUDS, out = new Uint8Array(W * H * 4), r = dice(seed), TONES = 7;
  // One bank: a long low body with heads rising along it, every puff a little lit ball, wisps trailing off both ends.
  const bank = (cx, base, long, size) => {
    const puffs = [], heads = Array.from({ length: 2 + Math.floor(r() * 3) }, () => [r() * .8 + .1, .4 + r() * .6]), n = Math.round(long / size * 7);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), body = Math.sin(t * Math.PI) ** .55, head = Math.max(...heads.map(([a, k]) => k * Math.exp(-(((t - a) / .13) ** 2)))), tall = size * (.22 * body + .95 * head * body), m = size * (.1 + .2 * body + .16 * head) * (.7 + r() * .6);
      puffs.push([cx + (t - .5) * long + (r() - .5) * 5, base + r() ** .7 * tall, m * 1.25, m]);
    }
    const x0 = Math.floor(cx - long / 2 - size), x1 = Math.ceil(cx + long / 2 + size), y1 = Math.min(H - 1, Math.ceil(base + size * 1.7));
    for (let y = Math.max(0, base - 2); y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let front = -1, tone = 0; for (const [a, b, w, m] of puffs) { const dx = (x - a) / w, dy = (y - b) / m, d = dx * dx + dy * dy; if (d >= 1) continue; const up = Math.sqrt(1 - d), here = up * m - (b - base) * .18; if (here > front) { front = here; tone = .16 + .36 * clamp(dx * .7 + dy * .72 + .1) + .3 * clamp(dy) + (b - base) / size * .3; } }
      if (front < 0) continue; const rise = (y - base) / size, thin = drift(x / 13, y / 3.2, 9999, 95);
      if (rise < .1 && thin < .5 - rise * 2) continue; tone = clamp(tone * (.55 + clamp(rise * 1.6) * .5) + (thin - .5) * .1);
      const o = (y * W + ((x % W) + W) % W) * 4; out[o] = Math.round(Math.round(tone * TONES) / TONES * 255); out[o + 3] = Math.round(255 * clamp(.42 + rise * .9 + front / size * .8));
    }
    for (let i = 0; i < 7; i++) { const y = base - 3 + Math.floor(r() * size * .5), from = cx + (r() - .5) * long * 1.3, w = 14 + r() * 38; for (let x = 0; x < w; x++) { const o = ((Math.max(0, y) * W) + (((Math.round(from + x)) % W) + W) % W) * 4; if (!out[o + 3]) { out[o] = 60; out[o + 3] = Math.round(90 * Math.sin(x / w * Math.PI)); } } }
  };
  for (const [x, y, long, size] of [[110, 12, 210, 20], [390, 26, 170, 15], [600, 8, 230, 22], [860, 22, 190, 17], [250, 62, 240, 21], [520, 78, 180, 15], [760, 66, 250, 22], [980, 88, 170, 14], [90, 118, 220, 19], [360, 134, 200, 16], [650, 126, 250, 21], [900, 146, 200, 17], [200, 184, 240, 20], [500, 198, 190, 15], [800, 206, 230, 19]]) bank(x, y, long, size);
  return { data: out, width: W, height: H };
}
