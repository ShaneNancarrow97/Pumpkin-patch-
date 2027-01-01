// Everything that grows, grown rather than drawn: a tree puts out a leaning trunk and boughs, each bough carries
// clumps of leaf, and only the faces with open air beside them are kept, each corner shaded by what crowds it.
// Pure numbers: cells in, typed arrays out (farm-foliage.js plants them). Every plant is made from a seed, so it
// grows the same on every load, and is drawn as many times as it is planted.
export function dice(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Colours run in ramps of six, from the shade inside a clump to the light on its crown. A plant is grown in tones
// and takes its ramp where it is planted; bark and blooms name theirs. They are mixed here as they were first painted,
// then gathered in for the storybook light (cel.js): shade keeps its colour and leans to violet instead of sinking to
// black, light leans to the sun, and the six lie closer together.
const toLab = (hex) => {
  const [r, g, b] = [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
const toHex = ([L, a, b]) => {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].reduce((hex, v) => { v = Math.max(0, Math.min(1, v)); return hex << 8 | Math.round((v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) * 255); }, 0);
};
export function storybook(ramp) {
  const own = ramp.map(toLab), mid = own[2].map((v, i) => (v + own[3][i]) / 2), rich = Math.hypot(mid[1], mid[2]);
  return own.map(([L, a, b], i) => {
    const t = (i - 2.5) / 2.5, C = Math.hypot(a, b), keep = C > .004 ? (t < 0 ? C + (rich - C) * .66 : C) / C : 1, dark = Math.max(0, -t);
    // The strongest colours give a little up, so a red tree glows without shouting.
    const full = C * keep, soft = full > .12 ? (.12 + (full - .12) * .55) / full : 1;
    return toHex([mid[0] + (L - mid[0]) * (t < 0 ? .54 : .84) + .045, a * keep * soft + dark * .012, b * keep * soft - dark * .026 + Math.max(0, t) * .008]);
  });
}
const PAINTED = {
  crimson: [0x2c0716, 0x580c20, 0x8a1826, 0xbc2c2a, 0xe04c30, 0xf67e46], amber: [0x3a110e, 0x742410, 0xac4614, 0xda6e1a, 0xf4962e, 0xffc45c],
  plum: [0x1e0a2c, 0x3c1448, 0x5e225e, 0x87387a, 0xb2568e, 0xd886a6], rust: [0x2c0e0c, 0x5c1d12, 0x8e3418, 0xbc521e, 0xdc7c30, 0xf2ac58],
  gold: [0x382008, 0x6b400e, 0xa06a18, 0xcc9226, 0xe9b842, 0xfce480], violet: [0x181034, 0x32205c, 0x543890, 0x7a56be, 0xa684e2, 0xd6c2fa],
  green: [0x101c13, 0x1f331b, 0x355126, 0x527131, 0x769440, 0xa6bd60], pine: [0x0b181c, 0x13292e, 0x1e3e3d, 0x2d564e, 0x44725f, 0x6c9a80],
  bark: [0x170d0e, 0x291817, 0x3f2821, 0x5a3c2e, 0x76533d, 0x957050], straw: [0x3a2a10, 0x62481a, 0x8d6b28, 0xb8923c, 0xdcb95c, 0xf6dd90],
  bloom: [0x4a1f66, 0x7434a0, 0x9d55e6, 0xbd85f4, 0xdcb8ff, 0xf7ecff], ember: [0x5a1c0c, 0x96340f, 0xd05a16, 0xf08a2a, 0xffbc52, 0xffe9a0],
  toadstool: [0x3a0e12, 0x74161a, 0xb02a24, 0xda4a34, 0xf2e2c8, 0xfff8e8], stone: [0x221d2a, 0x3a3344, 0x585062, 0x7a7084, 0x9d92a4, 0xc6bccb],
  magenta: [0x2a0620, 0x571042, 0x8c1f62, 0xbd3c7e, 0xe26a9a, 0xfcaebc], teal: [0x061f20, 0x0d3a3b, 0x17595a, 0x287f79, 0x4cab9b, 0x9adcbc],
  hedge: [0x0a1a12, 0x143021, 0x204a2c, 0x336737, 0x4f8843, 0x82b25a], silver: [0x2c2833, 0x564f5c, 0x8b838c, 0xbab2b0, 0xded8cd, 0xf7f3e8],
  rose: [0x4a1030, 0x86214a, 0xc4406c, 0xeb6b8e, 0xfa9cae, 0xffdadb], azure: [0x141c4c, 0x26387e, 0x3f5db6, 0x6688de, 0x9eb8f7, 0xdfe9ff], cream: [0x4a4250, 0x7d7181, 0xb2a6ad, 0xdcd2cd, 0xf5eddf, 0xfffaf0],
  pumpkin: [0x3c1206, 0x7a2a08, 0xb34a0c, 0xd96a14, 0xee8a28, 0xffb458],
  moonleaf: [0x0a3a40, 0x127470, 0x209c8e, 0x40c6ac, 0x6ee2c6, 0x9ef2da], wisp: [0x34186a, 0x582ea4, 0x7844c8, 0x9764e2, 0xb688f4, 0xd0b0ff],
  candle: [0x7a2606, 0xbe4c0c, 0xee7c1a, 0xffac36, 0xffd470, 0xfff0bc],
};
export const RAMPS = Object.freeze(Object.fromEntries(Object.entries(PAINTED).map(([name, ramp]) => [name, Object.freeze(storybook(ramp))])));
export const RAMP_ROWS = Object.freeze(Object.keys(RAMPS));
export const rowOf = (name) => RAMP_ROWS.indexOf(name);
// The ramps from here on shine by themselves (the Copse's moonleaf, its toadstools, a carved pumpkin's light).
export const FIRST_GLOWING = rowOf("moonleaf");

// A block of cells: what fills each (0 air, or 1 + the ramp it names, 1 being the plant's own) and its tone.
export function plot(nx, ny, nz) {
  const kind = new Uint8Array(nx * ny * nz), tone = new Float32Array(nx * ny * nz), near = new Float32Array(nx * ny * nz).fill(9);
  const at = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i);
  return { nx, ny, nz, kind, tone, near, at, full: (i, j, k) => { const n = at(i, j, k); return n >= 0 && kind[n] > 0; }, set(i, j, k, what, t) { const n = at(i, j, k); if (n >= 0) { kind[n] = what; tone[n] = t; } } };
}
export const LEAF = 1, named = (ramp) => rowOf(ramp) + 2;

// A limb from a to b, tapering, its bark lighter up one side.
export function limb(p, r, a, b, r0, r1, what = named("bark"), base = .42) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2) + 1;
  for (let s = 0; s <= n; s++) {
    const t = s / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t, q = r0 + (r1 - r0) * t;
    for (let i = Math.floor(x - q); i <= x + q; i++) for (let j = Math.floor(y - q); j <= y + q; j++) for (let k = Math.floor(z - q); k <= z + q; k++) {
      const dx = i + .5 - x, dy = j + .5 - y, dz = k + .5 - z; if (dx * dx + dy * dy * .6 + dz * dz > q * q || p.full(i, j, k)) continue;
      p.set(i, j, k, what, clamp(base + dx / (q + 1) * .16 + dz / (q + 1) * .14 + (r() - .5) * .12));
    }
  }
}
// A clump of leaf: a ball a little flattened below, ragged at its rim, lit on its crown. Where two overlap, a leaf
// belongs to the clump it lies deepest in, so each keeps its own light and the gap between them stays dark.
export function clump(p, r, [cx, cy, cz], q, { flat = .82, tint = 0, high = .5, ragged = .26, what = LEAF } = {}) {
  const qy = q * flat, R = Math.ceil(q * 1.15), own = tint + (r() - .5) * .1;
  for (let k = Math.floor(cz - R); k <= cz + R; k++) for (let j = Math.floor(cy - R); j <= cy + R; j++) for (let i = Math.floor(cx - R); i <= cx + R; i++) {
    const n = p.at(i, j, k); if (n < 0) continue;
    const dx = (i + .5 - cx) / q, dy = (j + .5 - cy) / (j + .5 < cy ? qy * .78 : qy), dz = (k + .5 - cz) / q, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + (r() - .35) * ragged;
    if (d >= 1 || d >= p.near[n]) continue;
    p.near[n] = d; if (p.kind[n] > LEAF && d > .55) continue;
    p.kind[n] = what; p.tone[n] = clamp(.4 + own + dy * .4 + dz * .06 - dx * .03 + (high - .5) * .3 + (r() - .5) * .12);
  }
}

const AROUND = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// The faces a farm camera can meet on something small and low: its top, its front and its sides.
const SEEN = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0]];
// And those a camera that walks round it can: everything but its underside.
export const ROUND = [...SEEN, [0, 0, -1]];
// Keeps the faces with air beside them. `leaf` at each corner: tone, how open it is, the ramp it names (0 for the
// plant's own) and how far it sways. `form`: which way the leaf mass as a whole faces there, so a crown is lit as the
// round thing it is and not cell by cell. The four corners' shade decides which way a face is split, so no seam shows.
// Written flat out on padded typed arrays: a tree near the village's camera has a quarter of a million cells.
// `calm`: how far each cell gives up its own fleck of tone for its neighbours', before the tones are laid in washes.
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
export const WASHES = 6;
// Sums a padded block over a window `reach` cells either way, along each way in turn, by a window that slides.
function windowed(from, make, { nx, ny, nz, Y, Z }, reach) {
  let now = from; for (const [step, len, rows, down, beside, over] of [[1, nx, ny, Y, nz, Z], [Y, ny, nx, 1, nz, Z], [Z, nz, nx, 1, ny, Y]]) {
    const next = make(from.length);
    for (let b = 1; b <= beside; b++) for (let a = 1; a <= rows; a++) { const at = b * over + a * down; let sum = 0; for (let e = 1; e <= Math.min(reach, len); e++) sum += now[at + e * step]; for (let e = 1; e <= len; e++) { if (e + reach <= len) sum += now[at + (e + reach) * step]; if (e - reach - 1 >= 1) sum -= now[at + (e - reach - 1) * step]; next[at + e * step] = sum; } }
    now = next;
  }
  return now;
}
export function meshPlant(p, cell, look = {}) {
  const { origin = [p.nx / 2, 0, p.nz / 2], sway = null, crowd = 2, faces = AROUND, calm = crowd > 1 ? .82 : 0 } = look;
  const { nx, ny, nz, kind, tone } = p, Y = nx + 2, Z = Y * (ny + 2), solid = new Uint8Array(Z * (nz + 2));
  for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0, q = (k + 1) * Z + (j + 1) * Y + 1; i < nx; i++, n++, q++) if (kind[n]) solid[q] = 1;
  // How crowded each cell's neighbourhood is, for the shade between clumps; the same over a wider one says which way
  // the whole mass faces; and the tones about each cell, so one stray fleck doesn't speckle a crown.
  const box = { nx, ny, nz, Y, Z }, across = (crowd * 2 + 1) ** 3, dense = windowed(solid, (n) => new Uint8Array(n), box, crowd);
  const round = crowd > 1 ? windowed(solid, (n) => new Uint16Array(n), box, clamp(Math.round(.5 / cell), 2, 5)) : null;
  let shades = tone;
  if (calm) {
    const lit = new Float32Array(solid.length), leaves = new Uint8Array(solid.length); for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0, q = (k + 1) * Z + (j + 1) * Y + 1; i < nx; i++, n++, q++) if (kind[n] === LEAF) { lit[q] = tone[n]; leaves[q] = 1; }
    const sum = windowed(lit, (n) => new Float32Array(n), box, 1), many = windowed(leaves, (n) => new Uint8Array(n), box, 1); shades = Float32Array.from(tone);
    for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0, q = (k + 1) * Z + (j + 1) * Y + 1; i < nx; i++, n++, q++) if (kind[n] === LEAF && many[q] > 1) shades[n] += (sum[q] / many[q] - tone[n]) * calm;
  }
  const ways = faces.map(([a, b, c]) => { const u = a ? [0, 1, 0] : [1, 0, 0], v = a ? [0, 0, a] : b ? [0, 0, -b] : [0, c, 0], to = (w) => w[0] + w[1] * Y + w[2] * Z; return { a, b, c, u, v, du: to(u), dv: to(v), out: to([a, b, c]) }; });
  let quads = 0; for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0, q = (k + 1) * Z + (j + 1) * Y + 1; i < nx; i++, n++, q++) if (kind[n]) for (const w of ways) if (!solid[q + w.out] && (w.b !== -1 || j)) quads++;
  const position = new Float32Array(quads * 12), normal = new Int8Array(quads * 12), form = new Int8Array(quads * 16), leaf = new Uint8Array(quads * 16), index = new Uint32Array(quads * 6), ao = [0, 0, 0, 0], byte = (v) => Math.round((v < 0 ? 0 : v > 1 ? 1 : v) * 255);
  let vert = 0, at = 0;
  for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0, q = (k + 1) * Z + (j + 1) * Y + 1; i < nx; i++, n++, q++) {
    const what = kind[n]; if (!what) continue; const own = byte(calm && what === LEAF ? Math.round(shades[n] * (WASHES - 1)) / (WASHES - 1) : tone[n]), row = byte(what > LEAF ? (what - 1) / 32 : 0);
    let fx = 0, fy = 0, fz = 0; if (round) { fx = round[q - 1] - round[q + 1]; fy = round[q - Y] - round[q + Y]; fz = round[q - Z] - round[q + Z]; const d = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= d; fy /= d; fz /= d; }
    for (const w of ways) {
      const m = q + w.out; if (solid[m] || w.b === -1 && !j) continue; let ax = w.a * .35 + fx, ay = w.b * .35 + fy, az = w.c * .35 + fz; const af = 127 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1); ax = Math.round(ax * af); ay = Math.round(ay * af); az = Math.round(az * af);
      const open = clamp(1.32 - dense[m] / across * 1.55, .3), first = vert;
      for (let e = 0; e < 4; e++) {
        const s = CORNERS[e][0], t = CORNERS[e][1], f = solid[m + w.du * s], g = solid[m + w.dv * t], shade = f && g ? 0 : 3 - f - g - solid[m + w.du * s + w.dv * t], light = open * (.46 + shade * .18);
        const x = i + .5 + (w.a + w.u[0] * s + w.v[0] * t) / 2 - origin[0], y = j + .5 + (w.b + w.u[1] * s + w.v[1] * t) / 2, z = k + .5 + (w.c + w.u[2] * s + w.v[2] * t) / 2 - origin[2], o = vert * 3, l = vert * 4;
        position[o] = x * cell; position[o + 1] = (y - origin[1]) * cell; position[o + 2] = z * cell; normal[o] = w.a; normal[o + 1] = w.b; normal[o + 2] = w.c; form[l] = ax; form[l + 1] = ay; form[l + 2] = az;
        leaf[l] = own; leaf[l + 1] = byte(light); leaf[l + 2] = row; if (sway) leaf[l + 3] = byte(sway(x, y, z)); ao[e] = light; vert++;
      }
      const turned = ao[0] + ao[2] < ao[1] + ao[3] - 1e-6 ? 1 : 0; index[at] = first + turned; index[at + 1] = first + 1 + turned; index[at + 2] = first + 2 + turned; index[at + 3] = first + turned; index[at + 4] = first + 2 + turned; index[at + 5] = first + (3 + turned) % 4; at += 6;
    }
  }
  return { position, normal, form, leaf, index, quads, cell, odd: [nx % 2, nz % 2],
    get coarse() { return meshPlant(halve(p), cell * 2, { origin: origin.map((v) => v / 2), sway: sway && ((x, y, z) => sway(x * 2, y * 2, z * 2)), crowd: 1, calm, faces }); } };
}

// The same plant in cells twice the size, for its shadow: a cell stays if enough of its eight do, wood sooner than leaf.
function halve(p) {
  const q = plot(Math.ceil(p.nx / 2), Math.ceil(p.ny / 2), Math.ceil(p.nz / 2));
  for (let k = 0; k < q.nz; k++) for (let j = 0; j < q.ny; j++) for (let i = 0; i < q.nx; i++) {
    let n = 0, wood = 0, tone = 0, kind = 0;
    for (let e = 0; e < 8; e++) { const at = p.at(i * 2 + (e & 1), j * 2 + (e >> 1 & 1), k * 2 + (e >> 2)); if (at < 0 || !p.kind[at]) continue; n++; tone += p.tone[at]; if (p.kind[at] > LEAF) wood++; kind = Math.max(kind, p.kind[at]); }
    if (n > 3 || wood > 1) q.set(i, j, k, wood * 2 > n ? kind : LEAF, tone / n);
  }
  return q;
}

// A broad autumn tree about five and a half units tall: roots, a trunk that leans and forks, boughs that show between
// the leaves, and a dome of clumps in three rings, no two of a size, with one left out here and there for the sky.
// `steady`: the same tree at any size of cell, for a copy to stand in for it far off (its grain has its own dice).
export function growTree(seed, { cell = .2, tall = 1, spread = 1, steady = false } = {}) {
  const r = dice(seed), g = steady ? dice(seed + 977) : r, u = .2 / cell, W = Math.ceil(16 * u * spread) * 2 + 1, H = Math.ceil(32 * u * tall), p = plot(W, H, W), c = W / 2;
  const lean = [(r() - .5) * 4 * u, (r() - .5) * 2 * u], fork = [c + lean[0], (8.4 + r() * 1.6) * u * tall, c + lean[1]], turn = r() * 6.28, bend = [c + lean[0] * .25 + (r() - .5) * u, fork[1] * .5, c + lean[1] * .3];
  limb(p, g, [c, 0, c], bend, 1.75 * u, 1.3 * u); limb(p, g, bend, fork, 1.3 * u, 1.15 * u);
  for (let i = 0; i < 5; i++) { const a = turn + i * 1.257 + (r() - .5) * .5; limb(p, g, [c, 1.5 * u, c], [c + Math.cos(a) * 3 * u, .2, c + Math.sin(a) * 3 * u], .9 * u, .5 * u); }
  const heart = [fork[0] + lean[0] * .3, fork[1] + 8.4 * u * tall, fork[2] + lean[1] * .3], R = 8.4 * u * spread, up = 8.2 * u * tall, high = (y) => clamp((y - fork[1]) / (heart[1] + up - fork[1]));
  const place = (a, tilt, out = 1) => [heart[0] + Math.cos(a) * Math.cos(tilt) * R * out, heart[1] + Math.sin(tilt) * up * out, heart[2] + Math.sin(a) * Math.cos(tilt) * R * out], clumps = [];
  for (const [n, tilt, q, shift] of [[7, -.42, 3.7, 0], [6, .22, 3.9, .5], [4, .86, 3.7, .2]]) {
    const gone = r() < .55 ? Math.floor(r() * n) : -1;
    for (let i = 0; i < n; i++) if (i !== gone || n === 4) { const a = turn + (i + shift) * 6.283 / n + (r() - .5) * .42; clumps.push([place(a, tilt + (r() - .5) * .34, .86 + r() * .24), (q + (r() - .4) * 1.5) * u, a, n === 7]); }
  }
  clumps.push([place(turn, 1.5, .98), 3.6 * u, turn, false]);
  for (const [at, q, , low] of clumps) if (low || r() < .4) { const mid = [fork[0] + (at[0] - fork[0]) * .5, fork[1] + (at[1] - fork[1]) * .34, fork[2] + (at[2] - fork[2]) * .5]; limb(p, g, fork, mid, .95 * u, .72 * u); limb(p, g, mid, at, .72 * u, .5 * u); }
  limb(p, g, fork, heart, 1.05 * u, .7 * u);
  for (const [at, q, a] of clumps) {
    clump(p, g, at, q, { high: high(at[1]) });
    for (let s = 0; s < 2; s++) { const b = a + (r() - .5) * 2.4, d = q * (.7 + r() * .35), y = at[1] + (r() - .4) * q * 1.2; clump(p, g, [at[0] + Math.cos(b) * d, y, at[2] + Math.sin(b) * d], (1.5 + r() * 1.1) * u, { high: high(y), tint: .035 }); }
  }
  const low = fork[1];
  return meshPlant(p, cell, { sway: (x, y, z) => (y > low * .9 ? clamp((y - low * .9) / (H - low)) * .75 + clamp(Math.hypot(x, z) / c - .3) * .35 : 0) });
}
// The same tree seen from far off: fewer, bigger cells and one clump to a bough.
export const growFarTree = (seed) => growTree(seed, { cell: .33, tall: .95, spread: .95 });
export const growDimTree = (seed) => growTree(seed, { cell: .5, tall: .86, spread: .92 });

// A tree that died standing: a bent trunk and bare boughs that fork twice, clawing upward.
export function growDeadTree(seed, { cell = .17, steady = false } = {}) {
  const r = dice(seed), g = steady ? dice(seed + 977) : r, u = .17 / cell, W = Math.ceil(13 * u) * 2 + 1, H = Math.ceil(27 * u), p = plot(W, H, W), c = W / 2, bark = named("stone");
  const grow = (from, a, tilt, long, thick, depth) => {
    const bend = a + (r() - .5) * .9, mid = [from[0] + Math.cos(a) * Math.cos(tilt) * long * .5, from[1] + Math.sin(tilt) * long * .5, from[2] + Math.sin(a) * Math.cos(tilt) * long * .5], up = tilt + (r() - .2) * .4, end = [mid[0] + Math.cos(bend) * Math.cos(up) * long * .5, Math.min(H - 1, mid[1] + Math.sin(up) * long * .5), mid[2] + Math.sin(bend) * Math.cos(up) * long * .5];
    limb(p, g, from, mid, thick, thick * .82, bark, .3); limb(p, g, mid, end, thick * .82, thick * .62, bark, .36);
    if (depth) for (let i = 0; i < 2 + (r() < .4 ? 1 : 0); i++) grow(r() < .5 ? end : mid, bend + (i % 2 ? 1 : -1) * (.5 + r() * .7), .35 + r() * .7, long * (.56 + r() * .16), Math.max(.5, thick * .62), depth - 1);
  };
  const lean = r() * 6.28; for (let i = 0; i < 4; i++) { const a = lean + i * 1.571; limb(p, g, [c, 1.4 * u, c], [c + Math.cos(a) * 2.4 * u, .2, c + Math.sin(a) * 2.4 * u], .8 * u, .5, bark, .26); }
  const top = [c + Math.cos(lean) * 1.6 * u, 9 * u, c + Math.sin(lean) * 1.6 * u]; limb(p, g, [c, 0, c], top, 1.45 * u, 1.05 * u, bark, .3);
  for (let i = 0; i < 4; i++) grow(i ? top : [top[0], top[1] * .7, top[2]], lean + i * 1.7 + r() * .5, .5 + r() * .6, (8 + r() * 3) * u, .95 * u, 2);
  return meshPlant(p, cell, { sway: (x, y) => clamp(y / H - .45) * .3 });
}

// A pine in ragged tiers, each skirt drooping to a frosted rim with the dark of the next one's shade above it.
export function growPine(seed, { cell = .2, tall = 1, steady = false } = {}) {
  const r = dice(seed), g = steady ? dice(seed + 977) : r, k = .2 / cell, W = Math.ceil(10 * k) * 2 + 1, H = Math.ceil(36 * k * tall), p = plot(W, H, W), c = W / 2, tiers = 6;
  limb(p, g, [c, 0, c], [c, H - 4 * k, c], 1.1 * k, .5 * k);
  for (let t = 0; t < tiers; t++) {
    const y0 = (3.4 + t * 4.7 * tall) * k, wide = (8.8 - t * 1.28) * k, turn = r() * 6.28, points = 9 - t;
    for (let a = -Math.ceil(wide * 1.1); a <= wide * 1.1; a++) for (let b = -Math.ceil(wide * 1.1); b <= wide * 1.1; b++) {
      const d = Math.hypot(a, b) / wide, rim = .86 + .16 * Math.sin(Math.atan2(b, a) * points + turn) + (g() - .5) * .1; if (d > rim) continue;
      const y = y0 + (1 - d) * 6.4 * k * tall, skirt = d > rim - .2;
      for (let j = 0; j < (skirt ? 2.2 : 2) * k; j++) p.set(Math.floor(c + a), Math.floor(y - j), Math.floor(c + b), LEAF, clamp((skirt ? .5 : .16 + d * .3) + t / tiers * .2 - j * .07 + (g() - .5) * .22));
    }
  }
  return meshPlant(p, cell, { sway: (x, y) => clamp(y / H - .2) * .5 });
}

// A low bush of three to five lobes, and in flower if it has a bloom.
export function growBush(seed, { cell = .15, wide = 1, bloom = null, steady = false } = {}) {
  const r = dice(seed), g = steady ? dice(seed + 977) : r, k = .15 / cell, W = Math.ceil(11 * k * wide) * 2 + 1, H = Math.ceil(12 * k), p = plot(W, H, W), c = W / 2, n = 4 + Math.floor(r() * 2);
  clump(p, g, [c, 3.2 * k, c], 5.4 * k, { flat: .95, high: .7 });
  for (let i = 0; i < n; i++) { const a = r() * .8 + i * 6.283 / n, d = (4.2 + r() * 2.4) * k * wide, q = (3 + r() * 1.4) * k; clump(p, g, [c + Math.cos(a) * d, q * .55, c + Math.sin(a) * d * .8], q, { flat: .95, high: .45 + r() * .3, tint: (r() - .5) * .06 }); }
  if (bloom) for (let z = 0; z < W; z++) for (let i = 0; i < W; i++) for (let j = H - 2; j > 1; j--) if (p.full(i, j, z)) { if (g() < .13) p.set(i, j + (g() < .5 ? 1 : 0), z, named(bloom), .45 + g() * .5); break; }
  return meshPlant(p, cell, { sway: (x, y) => clamp(y / H) * .35 });
}

// A tussock of grass: blades that lean out from the middle and pale at the tip.
export function growTuft(seed, { cell = .085, blades = 8, tall = 1, ramp = 0, faces = SEEN } = {}) {
  const r = dice(seed), W = 13, H = Math.ceil(9 * tall), p = plot(W, H, W), c = W / 2;
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28, lean = .6 + r() * 3.4, long = (3.4 + r() * 5) * tall; let x = c + (r() - .5) * 4, z = c + (r() - .5) * 4;
    for (let y = 0; y < long; y++) { const t = y / long; p.set(Math.floor(x + Math.cos(a) * lean * t * t), y, Math.floor(z + Math.sin(a) * lean * t * t), ramp || LEAF, clamp(.16 + t * .62 + (r() - .5) * .14)); }
  }
  return meshPlant(p, cell, { sway: (x, y) => (y / H) ** 1.5, crowd: 1, faces });
}
// Late flowers on thin stems, a few to a clump.
export function growFlowers(seed, { cell = .06, heads = 6, bloom = "bloom" } = {}) {
  const r = dice(seed), W = 19, H = 12, p = plot(W, H, W), c = W / 2;
  for (let b = 0; b < heads; b++) {
    const a = r() * 6.28, d = r() * 6, x = Math.floor(c + Math.cos(a) * d), z = Math.floor(c + Math.sin(a) * d), y = 4 + Math.floor(r() * 5), light = r() * .2;
    for (let j = 0; j < y; j++) p.set(x, j, z, LEAF, .25 + j / y * .3); p.set(x + (r() < .5 ? 1 : -1), 1 + Math.floor(r() * 2), z, LEAF, .55);
    for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + i, y, z + k, named(bloom), .5 + light + r() * .12); p.set(x, y, z, named("gold"), .75); p.set(x, y + 1, z, named(bloom), .8);
  }
  return meshPlant(p, cell, { sway: (x, y) => (y / H) ** 1.5 * .8, crowd: 1, faces: SEEN });
}
// Toadstools, two or three under a tree, their caps spotted.
export function growToadstools(seed, { cell = .055 } = {}) {
  const r = dice(seed), W = 19, H = 12, p = plot(W, H, W), c = W / 2;
  for (let b = 0; b < 3; b++) {
    const a = r() * 2 + b * 2.1, d = b ? 4.4 : 1, x = c + Math.cos(a) * d, z = c + Math.sin(a) * d, y = [6, 4, 3][b], q = [3.4, 2.5, 1.9][b];
    for (let j = 0; j < y; j++) for (const [i, k] of b ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) p.set(Math.floor(x) + i, j, Math.floor(z) + k, named("toadstool"), .86 - (y - j) * .02);
    for (let j = 0; j < q; j++) for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) { const e = Math.hypot(i, k, j * 1.3); if (e < q && e > q - 1.8 || j === 0 && e < q) p.set(Math.floor(x + i + .5), y + j, Math.floor(z + k + .5), named("toadstool"), r() < .14 ? 1 : .28 + j / q * .24 + r() * .08); }
  }
  return meshPlant(p, cell, { crowd: 1, faces: SEEN });
}
// One fallen leaf, a star with a rib, tilted as it landed.
const FALLEN = [["...#...", ".#.#.#.", "#######", ".#####.", "#######", "..###..", "...#..."], ["..##...", ".####..", "######.", "#######", ".######", "..####.", "....#.."], ["...#...", "..###..", ".#####.", ".#####.", "..###..", "..###..", "...#..."]];
export function growFallenLeaf(seed, { cell = .062 } = {}) {
  const r = dice(seed), shape = FALLEN[seed % FALLEN.length], p = plot(9, 3, 9);
  shape.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === "#") p.set(x + 1, (x + z < 5 ? 1 : 0) + (r() < .1 ? 1 : 0), z + 1, LEAF, x === 3 || z === 3 ? .34 : x + z < 6 ? .74 : .56); }));
  return meshPlant(p, cell, { crowd: 1, faces: SEEN.slice(0, 2) });
}

// The leafy bow over the back gate, three units across between its posts: two bent boughs hung with clumps of
// crimson and amber, a few blooms, and strands trailing down each side. The way through stays clear.
export function growArch(seed, { cell = .16, half = 1.5, rise = 2.5, bow = 1.72 } = {}) {
  const r = dice(seed), W = Math.ceil((half + 1.15) / cell) * 2 + 1, H = Math.ceil((rise + bow + .95) / cell), D = Math.ceil(.85 / cell) * 2 + 1, p = plot(W, H, D), c = W / 2, m = D / 2, on = (a, q, z = 0) => [c + Math.cos(a) * q * 1.02 / cell, (rise + Math.sin(a) * q) / cell, m + z];
  for (const z of [-1.4, 1.4]) for (let a = 0; a < Math.PI; a += .12) limb(p, r, on(a, 1.5, z), on(a + .12, 1.5, z), .62, .62);
  for (let a = -.3, i = 0; a <= Math.PI + .3; a += .235, i++) for (const z of [-1, 1]) {
    const name = [named("crimson"), named("amber"), named("rust")][(i + (z > 0 ? 1 : 0)) % 3], q = bow + (r() - .4) * .24;
    clump(p, r, on(a + (r() - .5) * .1, q, z * (1.3 + r())), (.4 + r() * .17) / cell, { flat: .95, high: .35 + Math.max(0, Math.sin(a)) * .5, what: name, ragged: .34 });
  }
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) { const x = c + side * (half + (r() - .35) * .45) / cell, z = m + (r() - .5) * 3.4; let y = (rise - .1 + r() * .3) / cell; for (let j = 0; j < 4 + r() * 9; j++) p.set(Math.floor(x + (r() - .5)), Math.floor(y--), Math.floor(z), named(r() < .6 ? "crimson" : "amber"), .3 + r() * .4); }
  for (let i = 0; i < 60; i++) { const a = r() * Math.PI, at = on(a, bow + .42 + r() * .3, (r() - .1) * 3); const [x, y, z] = at.map(Math.floor); if (p.full(x, y - 1, z) || p.full(x, y, z - 1)) p.set(x, y, z, named(r() < .5 ? "bloom" : "gold"), .62 + r() * .3); }
  return meshPlant(p, cell, { sway: (x, y) => clamp(y / H - .4) * .4 });
}
// A length of clipped hedge along x, 1.45 long, a little domed and dabbed with late flowers.
export function growHedge(seed, { cell = .145, long = 10, deep = 5, high = 7 } = {}) {
  const r = dice(seed), p = plot(long + 2, high + 3, deep + 2);
  for (let i = 0; i < long; i++) for (let k = 0; k < deep; k++) { const top = high - (k === 0 || k === deep - 1 ? 1 : 0) + (r() < .25 ? 1 : 0) - (r() < .12 ? 1 : 0); for (let j = 0; j < top; j++) if (r() > .035) p.set(i + 1, j, k + 1, LEAF, clamp(.2 + j / high * .42 + (k === deep - 1 ? .06 : 0) + (r() - .5) * .26)); if (r() < .1) p.set(i + 1, top, k + 1, named(r() < .6 ? "bloom" : "ember"), .55 + r() * .4); }
  return meshPlant(p, cell, { sway: (x, y) => y / high * .2 });
}
// A swag of autumn leaves a unit long along x, hung from its ends, for eaves, sills and fence tops.
export function growGarland(seed, { cell = .08, dip = 2, faces = SEEN } = {}) {
  const r = dice(seed), W = 15, H = 9, D = 7, p = plot(W, H, D), names = [named("crimson"), named("amber"), named("rust"), named("green")];
  for (let i = 0; i < 8; i++) { const t = i / 7, x = 1 + t * 13; clump(p, r, [x, 6 - Math.sin(t * Math.PI) * dip, 3.5 + (r() - .5)], 1.7 + r() * 1.1, { flat: 1, high: .5, what: names[Math.floor(r() * 3.5)], ragged: .5 }); }
  for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(r() * 11); for (let y = 0; y < 2 + r() * 2; y++) p.set(x, Math.max(0, 3 - y), 4, names[Math.floor(r() * 4)], .4 + r() * .3); }
  return meshPlant(p, cell, { origin: [W / 2, 6, D / 2], sway: (x, y) => clamp((6 - y) / 6) * .5, crowd: 1, faces });
}
// Ivy climbing a wall, 1.4 wide and up to 1.9 tall, thick at the foot and feeling its way up in fingers.
export function growIvy(seed, { cell = .09, faces = SEEN } = {}) {
  const r = dice(seed), W = 16, H = 21, p = plot(W, H, 4), reach = Array.from({ length: W }, (_, i) => H * (.3 + .65 * Math.abs(Math.sin(i * .55 + seed)) * (1 - Math.abs(i - W / 2) / W)));
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const t = j / Math.max(1, reach[i]); if (t > 1 || r() < t * .55) continue; p.set(i, j, 0, LEAF, clamp(.24 + t * .3 + (r() - .5) * .36)); if (r() < .42 - t * .3) p.set(i, j, 1, LEAF, clamp(.4 + t * .3 + (r() - .5) * .3)); }
  return meshPlant(p, cell, { origin: [W / 2, 0, 0], sway: (x, y, z) => z * .1, crowd: 1, faces });
}
// A pumpkin vine along the ground, 1.8 long: a runner that wanders, broad lobed leaves held up off the soil on
// either side, a curl or two and a late flower.
const VINE_LEAF = ["..##.##..", ".#######.", "#########", "#########", ".#######.", "..#####..", "....#...."];
export function growVine(seed, { cell = .068, faces = SEEN } = {}) {
  const r = dice(seed), W = 27, H = 7, D = 21, p = plot(W, H, D), bend = r() * 6, mid = (x) => 10 + Math.sin(x * .26 + bend) * 2.2;
  for (let x = 0; x < W; x++) { const z = Math.round(mid(x)); p.set(x, x % 7 === 3 ? 1 : 0, z, named("green"), .3 + (x % 3) * .05); if (Math.round(mid(x + 1)) !== z) p.set(x, 0, Math.round(mid(x + 1)), named("green"), .28); }
  for (let i = 0; i < 6; i++) {
    const x = 3 + i * 4 + Math.floor(r() * 2), side = i % 2 ? 1 : -1, z = Math.round(mid(x)), up = 1 + (i % 3), base = .4 + r() * .16, small = r() < .35 ? 1 : 0;
    for (let k = 1; k < 3; k++) p.set(x, Math.min(up, k), z + side * k, named("green"), .3);
    VINE_LEAF.forEach((row, b) => [...row].forEach((ch, a) => { const da = a - 4, rim = b === 0 || a === 0 || a === 8 || row[a - 1] !== "#" || row[a + 1] !== "#"; if (ch !== "#" || (small && (Math.abs(da) > 3 || b === 0))) return;
      p.set(x + da, up + (Math.abs(da) > 2 && b < 4 ? 1 : 0), z + side * (1 + b), LEAF, clamp(base + (da === 0 ? -.2 : Math.abs(da) === b - 1 || Math.abs(da) === 5 - b ? -.09 : .06) + (rim ? .13 : 0) + (r() - .5) * .1)); }));
  }
  for (let i = 0; i < 2; i++) { const x = 5 + Math.floor(r() * 17), z = Math.round(mid(x)); [[0, 1, 0], [1, 2, 0], [2, 2, 0], [2, 3, 0], [1, 4, 0], [0, 3, 0]].forEach(([a, b]) => p.set(x + a, b, z + (i ? 1 : -1), named("green"), .78)); }
  const fx = 6 + Math.floor(r() * 14), fz = Math.round(mid(fx)); for (const [a, b, c] of [[0, 2, 0], [1, 3, 0], [-1, 3, 0], [0, 3, 1], [0, 3, -1]]) p.set(fx + a, b, fz + c, named("gold"), .7 + b * .08); p.set(fx, 3, fz, named("ember"), .6);
  return meshPlant(p, cell, { origin: [W / 2, 0, D / 2], sway: (x, y) => clamp(y / H) * .4, crowd: 1, faces });
}
