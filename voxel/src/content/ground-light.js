// The farm's lantern light as numbers: where it pools, which way it comes from, what stands in its way and
// where shade gathers, laid into two small pictures of the ground (ground-light.js gives them to every farm
// material). Pure, so tests can read the light at any spot.
export const TEXEL = 6;                                                                     // texels a world unit
export const LAMPLIGHT = Object.freeze([1, .44, .115]);
// How high a flame burns, and how near to it nothing blocks (its own post and cage).
export const FLAME = 2.2, CLEAR = .55;
const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

// pools: { x, z, r, y?, power?, colour?, squash? } circles of light, or { x0, z0, x1, z1, r } spill from a lit front.
// shades: { x, z, r, depth? } round things, or { x0, z0, x1, z1, r, depth? } walls.
// heights: how high whatever stands on each texel reaches, below the flames, row by row (same grid). With it the
// lamps throw soft shadows and every foot and wall gathers its own shade; a texel something stands on is lit as its top.
export function paintGroundLight({ x0, z0, x1, z1 }, pools = [], shades = [], heights = null) {
  const w = Math.max(1, Math.round((x1 - x0) * TEXEL)), h = Math.max(1, Math.round((z1 - z0) * TEXEL)), n = w * h;
  const light = new Float32Array(n * 3), aimed = new Float32Array(n * 4), open = new Float32Array(n).fill(1), data = new Uint8Array(n * 4), aim = new Uint8Array(n * 4);
  // Visits every texel within reach of a circle or a box, with how far off it lies (0 at the source, 1 at its
  // reach) and the nearest point of the source.
  const reach = (s, each) => {
    const bx0 = s.x0 ?? s.x, bx1 = s.x1 ?? s.x, bz0 = s.z0 ?? s.z, bz1 = s.z1 ?? s.z, squash = s.squash ?? 1;
    const i0 = Math.max(0, Math.floor((bx0 - s.r - x0) * TEXEL)), i1 = Math.min(w - 1, Math.ceil((bx1 + s.r - x0) * TEXEL));
    const j0 = Math.max(0, Math.floor((bz0 - s.r - z0) * TEXEL)), j1 = Math.min(h - 1, Math.ceil((bz1 + s.r - z0) * TEXEL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + .5) / TEXEL, z = z0 + (j + .5) / TEXEL, nx = Math.max(bx0, Math.min(bx1, x)), nz = Math.max(bz0, Math.min(bz1, z));
      const d = Math.hypot(nx - x, (nz - z) / squash) / s.r;
      if (d < 1) each(j * w + i, d, nx - x, nz - z, i, j);
    }
  };
  // How much of a flame at height y shows from texel (i, j), looking towards (dx, dz): walked a texel at a time over
  // whatever stands between. The line starts at the top of what the texel holds.
  const seen = (i, j, dx, dz, y) => {
    const dist = Math.hypot(dx, dz), base = heights[j * w + i], far = (dist - CLEAR) * TEXEL;
    if (far <= 1 || base >= y) return 1;
    const ux = dx / dist / TEXEL, uz = dz / dist / TEXEL, climb = (y - base) / dist / TEXEL; let over = -9;
    for (let s = 1.5; s < far; s++) {
      const a = Math.round(i + ux * s * TEXEL), b = Math.round(j + uz * s * TEXEL); if (a < 0 || b < 0 || a >= w || b >= h) break;
      const up = heights[b * w + a] - base - climb * s; if (up > over) { over = up; if (over > .3) return 0; }
    }
    return 1 - smooth((over + .12) / .42);
  };
  for (const p of pools) {
    const c = p.colour ?? LAMPLIGHT, k = p.power ?? 1, y = p.y ?? FLAME;
    reach(p, (at, d, dx, dz, i, j) => {
      let f = k * (.72 * (1 - smooth(d)) + .5 * smooth(1 - d * 2.4)); if (heights && f > .004) f *= seen(i, j, dx, dz, y);
      if (f <= 0) return;
      for (let q = 0; q < 3; q++) light[at * 3 + q] += c[q] * f;
      const flat = Math.hypot(dx, dz), up = Math.max(.35, y - (heights ? heights[at] : 0)), len = Math.hypot(flat, up);
      aimed[at * 4] += f * dx / len; aimed[at * 4 + 1] += f * dz / len; aimed[at * 4 + 2] += f * up / len; aimed[at * 4 + 3] += f;
    });
  }
  for (const s of shades) reach(s, (at, d) => { open[at] *= 1 - (s.depth ?? .4) * (1 - smooth(d)); });
  if (heights) shadeFeet(heights, open, w, h);
  // Pools that overlap ease towards full rather than clip, and the square root keeps the dim rims smooth in eight bits.
  for (let at = 0; at < n; at++) {
    for (let q = 0; q < 3; q++) data[at * 4 + q] = Math.round(255 * Math.sqrt(1 - Math.exp(-light[at * 3 + q])));
    data[at * 4 + 3] = Math.round(255 * open[at]);
    const f = aimed[at * 4 + 3];
    aim[at * 4] = f ? Math.round(127.5 + 127.5 * aimed[at * 4] / f) : 128; aim[at * 4 + 1] = f ? Math.round(127.5 + 127.5 * aimed[at * 4 + 1] / f) : 128;
    aim[at * 4 + 2] = f ? Math.round(255 * aimed[at * 4 + 2] / f) : 255; aim[at * 4 + 3] = 255;
  }
  return { data, aim, w, h };
}

// The shade at the foot of things: how much of the sky low round each texel is taken up by what stands near it,
// looking eight ways at three distances. Open ground far from anything is left alone.
const AROUND = [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]].map(([a, b]) => [1.2, 2.6, 5].map((d) => [Math.round(a * d), Math.round(b * d), d / TEXEL]));
function shadeFeet(heights, open, w, h) {
  const near = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (heights[j * w + i] > .05) for (let b = Math.max(0, j - 5); b <= Math.min(h - 1, j + 5); b += 1) near.fill(1, b * w + Math.max(0, i - 5), b * w + Math.min(w, i + 6));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const at = j * w + i; if (!near[at]) continue;
    const base = heights[at]; let taken = 0;
    for (const way of AROUND) { let most = 0; for (const [a, b, d] of way) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= w || q >= h) continue; const up = heights[q * w + p] - base; if (up > .04) most = Math.max(most, up / Math.hypot(up, d)); } taken += most; }
    open[at] *= 1 - .62 * taken / 8;
  }
}
// The grid paintGroundLight fills for these bounds, empty, and a way to stand a box on it.
export function heightGrid({ x0, z0, x1, z1 }) {
  const w = Math.max(1, Math.round((x1 - x0) * TEXEL)), h = Math.max(1, Math.round((z1 - z0) * TEXEL)), heights = new Float32Array(w * h);
  // Only what rises from near the ground blocks a lamp: a canopy or an awning overhead does not. A post thinner
  // than a texel still takes one.
  const stand = (cx, cz, hw, hd, bottom, top) => {
    if (bottom > 1.7 || top < .06) return;
    const i0 = Math.max(0, Math.floor((cx - hw - x0) * TEXEL + .3)), i1 = Math.min(w - 1, Math.max(Math.floor((cx - x0) * TEXEL), Math.ceil((cx + hw - x0) * TEXEL - 1.3)));
    const j0 = Math.max(0, Math.floor((cz - hd - z0) * TEXEL + .3)), j1 = Math.min(h - 1, Math.max(Math.floor((cz - z0) * TEXEL), Math.ceil((cz + hd - z0) * TEXEL - 1.3)));
    const y = Math.min(top, 2.6); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (heights[j * w + i] < y) heights[j * w + i] = y;
  };
  return { heights, stand, w, h };
}
