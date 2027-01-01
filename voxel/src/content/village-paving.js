// The village's paving, painted stone by stone: granite setts in courses for the lanes, and in rings for the two
// squares. Each stone has its own tone, height and lean, a worn shoulder and a joint with grit and moss in it, and
// the painter says how each texel slopes, so the moon and the lamps pick out every edge. Pure numbers.
export const SETTS = Object.freeze({ texels: 30, lane: 8, course: .4 });      // texels to a design unit; the lane's tile, and a course's depth
const hash = (i, j, k = 0) => { let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
export const GRANITE = Object.freeze([0x9d98a6, 0xa8a3b0, 0x948fa0, 0xb0abb5, 0xa29aa0, 0xa69fa6, 0x9892a4]), ROSE = Object.freeze([0xc09c98, 0xcaa69e, 0xb89490]);

// Paints w by h texels. stone(x, y, hit) fills `hit` for a spot in texels: id (which stone), gap (how far it lies from
// the joint, in texels), u and v (where it sits on its stone, -1 to 1) and tones (its palette). `wrap`: repeats.
// grout: what lies in the joints, bare and mossed.
export function paintSetts(w, h, stone, { wrap = false, steep = .62, joint = .85, inlaid = null, grout = [[134, 127, 146], [122, 131, 116]] } = {}) {
  const n = w * h, colour = new Uint8Array(n * 4), relief = new Uint8Array(n * 4), high = new Float32Array(n), rough = new Float32Array(n), hit = { id: 0, gap: 0, u: 0, v: 0, tones: GRANITE };
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    stone(i + .5, j + .5, hit); const { id, gap, u, v } = hit, grain = hash(i, j, 31), o = k * 4;
    // Corners are knocked off a little, each stone its own way.
    const corner = Math.max(0, Math.abs(u) + Math.abs(v) - 1.66 - hash(id, 7, 33) * .24) * 9, into = gap - corner;
    if (into < joint) { const moss = hash(i >> 4, j >> 4, 34) * .75 + hash(id, 2, 35) * .3; high[k] = .1 + grain * .08; rough[k] = .97; const c = grout[moss > .8 ? 1 : 0], l = .96 + grain * .08; colour[o] = c[0] * l; colour[o + 1] = c[1] * l; colour[o + 2] = c[2] * l; colour[o + 3] = high[k] * 255; continue; }
    const base = rgb(hit.tones[Math.floor(hash(id, 1, 36) * hit.tones.length)]), rim = clamp((into - joint) / 2.4), dome = 1 - (1 - rim) * (1 - rim), crack = hash(id, 8, 37) < .025 && Math.abs(u * (hash(id, 9, 37) - .5) * 2 + v + (hash(i >> 2, 5, id) - .5) * .3) < .09;
    high[k] = clamp(.42 + dome * (.26 + hash(id, 5, 38) * .16) + u * (hash(id, 3, 38) - .5) * .16 + v * (hash(id, 4, 38) - .5) * .16 + (grain - .5) * .01 - (crack ? .22 : 0)); rough[k] = .5 + grain * .16 + (1 - dome) * .2;
    // Each stone is one clean tone, with a light line along the shoulder that faces the moon and a soft one behind.
    const lean = u * .5 - v * .5, line = 1 - rim, light = (.95 + hash(id, 6, 39) * .1) * (.99 + grain * .02) * (crack ? .84 : 1) * (1 + line * lean * .3);
    colour[o] = clamp(base[0] * light, 0, 255); colour[o + 1] = clamp(base[1] * light, 0, 255); colour[o + 2] = clamp(base[2] * light, 0, 255); colour[o + 3] = high[k] * 255;
  }
  if (inlaid) lay(inlaid, { colour, high, rough, w, h });
  slopes(high, rough, w, h, relief, wrap, steep);
  return { colour, relief, w, h };
}
// Slope east and north (128 level), roughness, and how open to the sky each texel is.
export function slopes(high, rough, w, h, relief, wrap = false, steep = .62) {
  const at = wrap ? (i, j) => high[((j + h) % h) * w + (i + w) % w] : (i, j) => high[clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)];
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const here = high[k], e = at(i + 1, j), g = at(i - 1, j), n = at(i, j + 1), s = at(i, j - 1), up = (v) => v > here ? v - here : 0, o = k * 4;
    relief[o] = clamp(.5 + (g - e) * steep * .5) * 255; relief[o + 1] = clamp(.5 + (s - n) * steep * .5) * 255; relief[o + 2] = clamp(rough[k]) * 255; relief[o + 3] = clamp(1 - (up(e) + up(g) + up(n) + up(s)) * .3) * 255;
  }
}

// The lanes' tile: courses across the way you walk, no two breaking joint alike.
export function paintLane() {
  const T = SETTS.texels, S = SETTS.lane * T, rows = Math.round(SETTS.lane / SETTS.course), deep = S / rows, courses = [];
  for (let r = 0; r < rows; r++) {
    const cuts = [], widths = []; let sum = 0; while (sum < S) { const w = 9 + hash(r, widths.length, 41) * 9; widths.push(w); sum += w; }
    let x = hash(r, 99, 42) * S; for (const w of widths) { cuts.push(x); x += w * S / sum; } courses.push({ cuts, from: cuts[0], widths: widths.map((w) => w * S / sum) });
  }
  return paintSetts(S, S, (x, y, hit) => {
    const r = Math.min(rows - 1, Math.floor(y / deep)), c = courses[r]; let along = ((x - c.from) % S + S) % S, i = 0; while (i < c.widths.length - 1 && along >= c.widths[i]) along -= c.widths[i++];
    const w = c.widths[i], dy = y - r * deep; hit.id = r * 64 + i; hit.gap = Math.min(along, w - along, dy, deep - dy); hit.u = along / w * 2 - 1; hit.v = dy / deep * 2 - 1; hit.tones = GRANITE;
  }, { wrap: true });
}
// Rings of setts round a middle. from: the first ring's radius; step, wide: a stone's depth and rough length (design
// units); rose: which rings are laid in rose granite. The picture is `size` units across, its middle at (cx, cy).
export function paintRings({ width, height = width, cx = width / 2, cy = height / 2, from, step, wide, rose = [], seed = 0, inlay = null }) {
  const T = SETTS.texels, W = Math.round(width * T), H = Math.round(height * T), reach = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy)), rings = [];
  for (let k = 0; from + (k - .5) * step < reach; k++) { const rad = from + k * step, n = Math.max(8, Math.round(Math.PI * 2 * rad / wide)); rings.push({ rad: rad * T, n, long: Math.PI * 2 * rad * T / n, turn: hash(k, seed, 43), tones: rose.includes(k) ? ROSE : GRANITE }); }
  const deep = step * T, X = cx * T, Y = cy * T, first = from * T;
  return paintSetts(W, H, (x, y, hit) => {
    const dx = x - X, dy = y - Y, d = Math.sqrt(dx * dx + dy * dy), k = Math.max(0, Math.min(rings.length - 1, Math.round((d - first) / deep))), ring = rings[k];
    let t = Math.atan2(dy, dx) / (Math.PI * 2) * ring.n - ring.turn; const i = Math.round(t); t -= i; const v = (d - ring.rad) / deep, u = t * 2;
    hit.id = k * 512 + ((i % ring.n) + ring.n) % ring.n; hit.gap = Math.min((.5 - Math.abs(t)) * ring.long, (.5 - Math.abs(v)) * deep); hit.u = u; hit.v = v * 2; hit.tones = ring.tones;
  }, { inlaid: inlay && { shapes: inlay, cx: X, cy: Y } });
}
// The Quarry's shelves: great worn flags, cracked and mossed, at the ground tiles' own measure (256 texels, repeating).
export function paintFlags(S = 256) {
  const rows = 7, deep = S / rows, tones = [0xb9b0a2, 0xc6bdae, 0xaba295, 0xcdc5b7, 0xb3ab9f], courses = [];
  for (let r = 0; r < rows; r++) { const widths = []; let sum = 0; while (sum < S * .92) { const w = 30 + hash(r, widths.length, 51) * 34; widths.push(w); sum += w; } courses.push({ from: hash(r, 98, 52) * S, widths: widths.map((w) => w * S / sum) }); }
  return paintSetts(S, S, (x, y, hit) => {
    const r = Math.min(rows - 1, Math.floor(y / deep)), c = courses[r]; let along = ((x - c.from) % S + S) % S, i = 0; while (i < c.widths.length - 1 && along >= c.widths[i]) along -= c.widths[i++];
    const w = c.widths[i], dy = y - r * deep; hit.id = 7000 + r * 64 + i; hit.gap = Math.min(along, w - along, dy, deep - dy); hit.u = along / w * 2 - 1; hit.v = dy / deep * 2 - 1; hit.tones = tones;
  }, { wrap: true, joint: 1.4 });
}

// Bedrock that has cracked into plates, no two alike, for a floor nobody laid: S texels square, repeating, n plates across.
export function paintPlates(S, { n = 9, tones = GRANITE, grout, seed = 61 } = {}) {
  const cell = S / n, at = Array.from({ length: n * n }, (_, k) => { const i = k % n, j = (k / n) | 0; return [(i + .5 + (hash(i, j, seed) - .5) * .92) * cell, (j + .5 + (hash(i, j, seed + 1) - .5) * .92) * cell]; });
  return paintSetts(S, S, (x, y, hit) => {
    const i = Math.floor(x / cell), j = Math.floor(y / cell); let first = 1e9, second = 1e9, a = null, b = null, id = 0;
    for (let q = j - 2; q <= j + 2; q++) for (let p = i - 2; p <= i + 2; p++) {
      const u = (p + n) % n, v = (q + n) % n, c = at[v * n + u], cx = c[0] + (p - u) * cell, cz = c[1] + (q - v) * cell, d = (cx - x) ** 2 + (cz - y) ** 2;
      if (d < first) { second = first; b = a; first = d; a = [cx, cz]; id = v * n + u; } else if (d < second) { second = d; b = [cx, cz]; }
    }
    hit.id = 9000 + id; hit.gap = (second - first) / 2 / Math.hypot(b[0] - a[0], b[1] - a[1]); hit.u = Math.max(-1, Math.min(1, (x - a[0]) / cell * 1.1)); hit.v = Math.max(-1, Math.min(1, (y - a[1]) / cell * 1.1)); hit.tones = tones;
  }, { wrap: true, joint: 1.1, steep: .7, ...(grout && { grout }) });
}

// ---- What is set into the stone ------------------------------------------------------------------------------------
// Shapes in design units from the middle (east, north), laid flush and polished, later ones over earlier.
export const ring = (r, wide, colour, x = 0, y = 0) => ({ x, y, r: r + wide / 2, colour, has: (a, b) => Math.abs(Math.hypot(a, b) - r) <= wide / 2 });
export const disc = (x, y, r, colour, within = null) => ({ x, y, r, colour, has: (a, b) => a * a + b * b <= r * r && (!within || (x + a - within.x) ** 2 + (y + b - within.y) ** 2 <= within.r * within.r) });
export const shape = (points, colour) => {
  const x = points.reduce((n, p) => n + p[0], 0) / points.length, y = points.reduce((n, p) => n + p[1], 0) / points.length, own = points.map((p) => [p[0] - x, p[1] - y]);
  return { x, y, r: Math.max(...own.map((p) => Math.hypot(...p))), colour, has: (a, b) => { let odd = false; for (let i = 0, j = own.length - 1; i < own.length; j = i++) { const [ax, ay] = own[i], [bx, by] = own[j]; if ((ay > b) !== (by > b) && a < (bx - ax) * (b - ay) / (by - ay) + ax) odd = !odd; } return odd; } };
};
function lay({ shapes, cx, cy }, { colour, high, rough, w, h }) {
  const T = SETTS.texels;
  for (const s of shapes) {
    const c = rgb(s.colour), i0 = Math.max(0, Math.floor(cx + (s.x - s.r) * T)), i1 = Math.min(w - 1, Math.ceil(cx + (s.x + s.r) * T)), j0 = Math.max(0, Math.floor(cy + (s.y - s.r) * T)), j1 = Math.min(h - 1, Math.ceil(cy + (s.y + s.r) * T));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!s.has((i + .5 - cx) / T - s.x, (j + .5 - cy) / T - s.y)) continue; const k = j * w + i, o = k * 4, worn = .9 + hash(i, j, 44) * .14;
      for (let q = 0; q < 3; q++) colour[o + q] = clamp(c[q] * worn, 0, 255); high[k] = .66; rough[k] = .34; colour[o + 3] = 168;
    }
  }
}
// The Moth Tree's square: two brass rings, and a moth in moonstone at each quarter with three tesserae out to the edge.
export function squareInlay() {
  const slate = 0x545568, brass = 0xc8aa6c, pale = 0xded2b7, tan = 0xb79e70, out = []; for (const r of [3.65, 7.7]) out.push(ring(r, .2, slate), ring(r, .07, brass));
  for (let q = 0; q < 4; q++) {
    const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q], at = (x, y) => [x * c - (y + 5.65) * s, x * s + (y + 5.65) * c], [mx, my] = at(0, 0), box = (x, y, a, b, colour) => shape([[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]].map((p) => at(...p)), colour);
    out.push(disc(mx, my, .97, slate), ring(.94, .08, brass, mx, my));
    for (const d of [-1, 1]) out.push(shape([[d * .06, .12], [d * .7, .52], [d * .64, -.13], [d * .16, -.2]].map((p) => at(...p)), pale), shape([[d * .1, -.18], [d * .52, -.23], [d * .28, -.63]].map((p) => at(...p)), tan), box(d * .42, .17, .075, .075, 0x766578));
    out.push(box(0, -.06, .055, .46, 0xd7bb78));
    for (let i = 0; i < 3; i++) { const y = 1.2 + i * .27; out.push(shape([[0, y - .14], [.14, y], [0, y + .14], [-.14, y]].map((p) => at(...p)), i % 2 ? slate : brass)); }
  }
  return out;
}
// The Lantern Square: two brass rings and, between them, the moon's twelve phases waxing round.
export function plazaInlay() {
  const slate = 0x545568, brass = 0xc8aa6c, out = []; for (const r of [8.6, 12.4]) out.push(ring(r, .22, slate), ring(r, .07, brass));
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + Math.PI / 12, x = Math.cos(a) * 10.5, y = Math.sin(a) * 10.5, r = .46, phase = i / 12;
    out.push(disc(x, y, r + .12, 0x666578), ring(r + .1, .07, brass, x, y), disc(x, y, r, 0xe8dfc6), disc(x + Math.cos(phase * Math.PI * 2) * r * 1.9, y, r, 0x666578, { x, y, r }));
  }
  return out;
}
