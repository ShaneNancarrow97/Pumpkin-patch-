// The village's ground as one small painting of the land as it now lies: each district its own colour, wandering
// into its neighbours the way moss and heather do, earth worn bare beside the roads and under the trails, stone on
// the Quarry's shelves. Colour in RGB; the fourth number says what the ground is: 255 grown over, 128 bare earth,
// 0 stone, and anything between is some of each. src/village-ground-shader.js lays painted turf, earth and flags
// over it a leaf at a time, so this need be no finer than a pace. Pure numbers: no canvas, no three.js.
const hash = (i, j, k = 0) => { let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
export const COVER = Object.freeze({ grown: 1, earth: .5, stone: 0 });

// Smooth noise over the whole picture, `period` texels between its dots.
function cloud(w, h, period, seed) {
  const nx = Math.ceil(w / period) + 2, nz = Math.ceil(h / period) + 2, dots = new Float32Array(nx * nz), out = new Float32Array(w * h), line = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) dots[j * nx + i] = hash(i, j, seed);
  for (let i = 0; i < w; i++) { const x = i / period, a = Math.floor(x); line.push([a, smooth(x - a)]); }
  for (let j = 0; j < h; j++) { const z = j / period, p = Math.floor(z) * nx, q = p + nx, t = smooth(z - Math.floor(z)); for (let i = 0; i < w; i++) { const [a, k] = line[i], top = dots[p + a] + (dots[p + a + 1] - dots[p + a]) * k, low = dots[q + a] + (dots[q + a + 1] - dots[q + a]) * k; out[j * w + i] = top + (low - top) * t; } }
  return out;
}

// What grows or lies in each kind of country: two colours it ranges between, one it dries or wears to, how much of
// it is worn to earth, and what it is.
export const COUNTRY = Object.freeze({
  woods: { from: 0x2b4630, to: 0x44603a, odd: 0x54532f, worn: .2, soil: 0x4d402e, cover: COVER.grown },
  meadow: { from: 0x49703a, to: 0x748244, odd: 0x918a4c, worn: .12, soil: 0x6b5a42, cover: COVER.grown },
  lawn: { from: 0x4a7a33, to: 0x5f9340, odd: 0x7f9446, worn: .03, soil: 0x66553d, cover: COVER.grown, mown: true },
  copse: { from: 0x335f50, to: 0x4c8067, odd: 0x5d7a86, worn: .2, soil: 0x443a34, cover: COVER.grown },
  moor: { from: 0x5b4a68, to: 0x80688e, odd: 0x8f8150, worn: .24, soil: 0x5c4a45, cover: COVER.grown },
  marsh: { from: 0x2f5548, to: 0x4d7458, odd: 0x6b7a4a, worn: .42, soil: 0x3f3a30, cover: COVER.grown },
  heath: { from: 0x2a4a38, to: 0x55486a, odd: 0x755636, worn: .12, soil: 0x3e3630, cover: COVER.grown },
  fair: { from: 0x8a7350, to: 0xa58c5e, odd: 0xb9a26c, worn: .5, soil: 0x6f5a43, cover: COVER.earth },
  bed: { from: 0x2a3036, to: 0x384048, odd: 0x30404a, worn: 0, soil: 0x2a3036, cover: COVER.stone },
  flags: { from: 0x9a927f, to: 0xb4ab96, odd: 0x868b78, worn: 0, soil: 0x7a7062, cover: COVER.stone },
});

// rect: the ground's extent { x0, z0, x1, z1 } and `scale` texels to a unit. regions, one over another:
// { kind, x0, z0, x1, z1, blend } (blend: how far it wanders into what is beneath; 0 for a shelf's clean edge).
// trails: { x0, z0, x1, z1, bare } worn to earth, `bare` a margin beyond the paving; rounds the same, { x, z, r, bare },
// and lines, which run any way: { ax, az, bx, bz, r, bare }.
// Rows run from the south edge north, as a texture's do.
export function paintVillageGround({ x0, z0, x1, z1, scale = 2 }, { base = "woods", regions = [], trails = [], rounds = [], lines = [] } = {}) {
  const w = Math.round((x1 - x0) * scale), h = Math.round((z1 - z0) * scale), n = w * h, data = new Uint8Array(n * 4), S = scale;
  const broad = cloud(w, h, 24 * S, 1), wide = cloud(w, h, 9 * S, 2), near = cloud(w, h, 3.4 * S, 3), fine = cloud(w, h, 1.3 * S, 4);
  const red = new Float32Array(n), green = new Float32Array(n), blue = new Float32Array(n), cover = new Float32Array(n);
  const lay = (k, x, look, share) => {
    let t = smooth((wide[k] * .5 + near[k] * .5 - .3) / .4); if (look.mown) t = t * .75 + (Math.floor(x / 2.4) & 1 ? .25 : 0);
    const odd = smooth((broad[k] * .5 + near[k] * .3 + fine[k] * .2 - .6) / .12) * .7, worn = look.worn ? smooth((wide[k] * .7 + near[k] * .2 + fine[k] * .1 - 1 + look.worn * 1.25) / .16) : 0, tone = .93 + fine[k] * .14;
    let r = look.a[0] + (look.b[0] - look.a[0]) * t, g = look.a[1] + (look.b[1] - look.a[1]) * t, b = look.a[2] + (look.b[2] - look.a[2]) * t;
    r += (look.c[0] - r) * odd; g += (look.c[1] - g) * odd; b += (look.c[2] - b) * odd; const bare = worn * .85;
    r += (look.d[0] - r) * bare; g += (look.d[1] - g) * bare; b += (look.d[2] - b) * bare;
    red[k] += (r * tone - red[k]) * share; green[k] += (g * tone - green[k]) * share; blue[k] += (b * tone - blue[k]) * share; cover[k] += (look.cover + (COVER.earth - look.cover) * bare - cover[k]) * share;
  };
  const looks = Object.fromEntries(Object.entries(COUNTRY).map(([k, c]) => [k, { ...c, a: rgb(c.from), b: rgb(c.to), c: rgb(c.odd), d: rgb(c.soil) }]));
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) lay(k, x0 + (i + .5) / S, looks[base], 1);
  for (const q of regions) {
    const look = looks[q.kind], blend = q.blend ?? 3, reach = blend * 1.6 + 1, i0 = Math.max(0, Math.floor((q.x0 - reach - x0) * S)), i1 = Math.min(w, Math.ceil((q.x1 + reach - x0) * S)), j0 = Math.max(0, Math.floor((q.z0 - reach - z0) * S)), j1 = Math.min(h, Math.ceil((q.z1 + reach - z0) * S));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const k = j * w + i, x = x0 + (i + .5) / S, z = z0 + (j + .5) / S, into = Math.min(x - q.x0, q.x1 - x, z - q.z0, q.z1 - z);
      const share = blend ? smooth(.5 + (into / blend + (wide[k] - .5) * 1.7 + (near[k] - .5) * .9) * .9) : into > 0 ? 1 : 0; if (share > 0) lay(k, x, look, share);
    }
  }
  // Feet wear the grass away beside a road and along a trail, raggedly, and never the stone.
  const soil = rgb(0x6f5d46), pale = rgb(0x8a7759), wear = (k, d, bare) => {
    if (cover[k] < .3) return; const s = smooth(1 - (d - bare * (.25 + near[k] * .9 + fine[k] * .5)) / .5) * .95; if (s <= 0) return; const t = fine[k] * .7 + near[k] * .3;
    red[k] += (soil[0] + (pale[0] - soil[0]) * t - red[k]) * s; green[k] += (soil[1] + (pale[1] - soil[1]) * t - green[k]) * s; blue[k] += (soil[2] + (pale[2] - soil[2]) * t - blue[k]) * s; cover[k] += (COVER.earth - cover[k]) * s;
  };
  for (const q of trails) {
    const bare = q.bare ?? .5, m = bare * 1.7 + .6, i0 = Math.max(0, Math.floor((q.x0 - m - x0) * S)), i1 = Math.min(w, Math.ceil((q.x1 + m - x0) * S)), j0 = Math.max(0, Math.floor((q.z0 - m - z0) * S)), j1 = Math.min(h, Math.ceil((q.z1 + m - z0) * S));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const x = x0 + (i + .5) / S, z = z0 + (j + .5) / S, dx = Math.max(q.x0 - x, x - q.x1, 0), dz = Math.max(q.z0 - z, z - q.z1, 0); wear(j * w + i, Math.hypot(dx, dz), bare); }
  }
  for (const q of rounds) {
    const bare = q.bare ?? .5, m = q.r + bare * 1.7 + .6, i0 = Math.max(0, Math.floor((q.x - m - x0) * S)), i1 = Math.min(w, Math.ceil((q.x + m - x0) * S)), j0 = Math.max(0, Math.floor((q.z - m - z0) * S)), j1 = Math.min(h, Math.ceil((q.z + m - z0) * S));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) wear(j * w + i, Math.max(0, Math.hypot(x0 + (i + .5) / S - q.x, z0 + (j + .5) / S - q.z) - q.r), bare);
  }
  for (const q of lines) {
    const bare = q.bare ?? .5, m = q.r + bare * 1.7 + .6, dx = q.bx - q.ax, dz = q.bz - q.az, long = dx * dx + dz * dz || 1, i0 = Math.max(0, Math.floor((Math.min(q.ax, q.bx) - m - x0) * S)), i1 = Math.min(w, Math.ceil((Math.max(q.ax, q.bx) + m - x0) * S)), j0 = Math.max(0, Math.floor((Math.min(q.az, q.bz) - m - z0) * S)), j1 = Math.min(h, Math.ceil((Math.max(q.az, q.bz) + m - z0) * S));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const x = x0 + (i + .5) / S - q.ax, z = z0 + (j + .5) / S - q.az, t = Math.max(0, Math.min(1, (x * dx + z * dz) / long)); wear(j * w + i, Math.max(0, Math.hypot(x - dx * t, z - dz * t) - q.r), bare); }
  }
  for (let k = 0, o = 0; k < n; k++, o += 4) { data[o] = red[k]; data[o + 1] = green[k]; data[o + 2] = blue[k]; data[o + 3] = Math.round(cover[k] * 255); }
  return { data, w, h };
}

// Where leaves have come down: thick under each tree and thinner downwind of it, in that tree's own colours.
// crowns: { x, z, r, leaf: [r, g, b] 0 to 255, thick }, in world units; one texel to a unit. RGB the leaves, A how thick.
export function paintFallen({ x0, z0, x1, z1 }, crowns) {
  const w = Math.ceil(x1 - x0), h = Math.ceil(z1 - z0), data = new Uint8Array(w * h * 4), sum = new Float32Array(w * h), tint = new Float32Array(w * h * 3);
  for (const c of crowns) {
    if (!c.leaf || !(c.thick > 0)) continue; const R = c.r * 1.55 + 1, cx = c.x + c.r * .22, cz = c.z + c.r * .16, i0 = Math.max(0, Math.floor(cx - R - x0)), i1 = Math.min(w - 1, Math.ceil(cx + R - x0)), j0 = Math.max(0, Math.floor(cz - R - z0)), j1 = Math.min(h - 1, Math.ceil(cz + R - z0));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(x0 + i + .5 - cx, z0 + j + .5 - cz) / R; if (d >= 1) continue; const k = j * w + i, s = c.thick * (1 - smooth(d)) * (.5 + hash(i, j, 9) * .8);
      sum[k] += s; tint[k * 3] += c.leaf[0] * s; tint[k * 3 + 1] += c.leaf[1] * s; tint[k * 3 + 2] += c.leaf[2] * s;
    }
  }
  for (let k = 0; k < w * h; k++) { const s = sum[k], o = k * 4; if (s > .004) { for (let q = 0; q < 3; q++) data[o + q] = tint[k * 3 + q] / s; data[o + 3] = Math.round(255 * (1 - Math.exp(-s * 1.15))); } else { data[o] = 150; data[o + 1] = 92; data[o + 2] = 44; } }
  return { data, w, h };
}
