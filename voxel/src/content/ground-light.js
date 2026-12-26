// The farm's lantern light as numbers: where it pools, where shade gathers, and the painter that lays both into
// a small picture (ground-light.js puts it on the ground). Pure, so tests can read the light at any spot.
export const TEXEL = 3;                                                                     // texels a world unit
export const LAMPLIGHT = Object.freeze([1, .5, .17]);
const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

// pools: { x, z, r, power?, colour?, squash? } circles of light, or { x0, z0, x1, z1, r } spill from a lit front.
// shades: { x, z, r, depth? } round things, or { x0, z0, x1, z1, r, depth? } walls.
export function paintGroundLight({ x0, z0, x1, z1 }, pools = [], shades = []) {
  const w = Math.max(1, Math.round((x1 - x0) * TEXEL)), h = Math.max(1, Math.round((z1 - z0) * TEXEL));
  const light = new Float32Array(w * h * 3), open = new Float32Array(w * h).fill(1), data = new Uint8Array(w * h * 4);
  // Visits every texel within reach of a circle or a box with how far off it lies, 0 at the source to 1 at its reach.
  const reach = (s, each) => {
    const bx0 = s.x0 ?? s.x, bx1 = s.x1 ?? s.x, bz0 = s.z0 ?? s.z, bz1 = s.z1 ?? s.z, squash = s.squash ?? 1;
    const i0 = Math.max(0, Math.floor((bx0 - s.r - x0) * TEXEL)), i1 = Math.min(w - 1, Math.ceil((bx1 + s.r - x0) * TEXEL));
    const j0 = Math.max(0, Math.floor((bz0 - s.r - z0) * TEXEL)), j1 = Math.min(h - 1, Math.ceil((bz1 + s.r - z0) * TEXEL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + .5) / TEXEL, z = z0 + (j + .5) / TEXEL;
      const d = Math.hypot(Math.max(bx0 - x, x - bx1, 0), Math.max(bz0 - z, z - bz1, 0) / squash) / s.r;
      if (d < 1) each(j * w + i, d);
    }
  };
  for (const p of pools) { const c = p.colour ?? LAMPLIGHT, k = p.power ?? 1; reach(p, (n, d) => { const f = k * (.72 * (1 - smooth(d)) + .5 * smooth(1 - d * 2.4)); for (let q = 0; q < 3; q++) light[n * 3 + q] += c[q] * f; }); }
  for (const s of shades) reach(s, (n, d) => { open[n] *= 1 - (s.depth ?? .4) * (1 - smooth(d)); });
  // Pools that overlap ease towards full rather than clip, and the square root keeps the dim rims smooth in eight bits.
  for (let n = 0; n < w * h; n++) {
    for (let q = 0; q < 3; q++) data[n * 4 + q] = Math.round(255 * Math.sqrt(1 - Math.exp(-light[n * 3 + q])));
    data[n * 4 + 3] = Math.round(255 * open[n]);
  }
  return { data, w, h };
}
