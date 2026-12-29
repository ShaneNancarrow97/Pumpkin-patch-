// Mirror Marsh as it is laid out, on the design grid as placed (DISTRICT_SHIFT.marsh is already in these numbers):
// boards over its pools, the houses on stilts, the broken moon gate and the boat. village-terrain.js says where the
// boards can be walked, village-marsh.js builds what is here and village-navigation.js keeps walkers out of it.
const freeze = (v) => { if (v && typeof v === "object" && !Object.isFrozen(v)) { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
// A smooth line through its points, about two thirds of a pace to a step.
function through(points, step = .6) {
  const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))], out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n, on = (q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); out.push({ x: on(0), z: on(1) }); }
  }
  const [x, z] = points[points.length - 1]; out.push({ x, z }); return out;
}
// How wide the boards are either side of their line, and how high they lie: level with the banks.
export const WALK = freeze({ half: 1.3, y: -.45 });
export const MARSH_WATER = -1.05;
// landings: round decks where there is something to stop for. bare: a plank crossing with no rail.
export const MARSH_WALKS = freeze([
  // From the road past both of the drowned clues, then round behind the observatory to the far bank.
  { line: through([[73.5, 115.1], [74.3, 117], [75.7, 119], [75.1, 122.6], [75.3, 126], [76.1, 128.6], [77.6, 130.5]]), landings: [{ x: 75.9, z: 119, r: 1.75 }] },
  // Through the moon gate to its island, on to the fisher's house, and over to the west bank.
  { line: through([[64.9, 115.1], [65.2, 117], [65.8, 119], [66, 121.3]]), landings: [] },
  { line: through([[61.7, 123.5], [59.7, 122.7], [57.5, 121.4]]), landings: [] },
  { line: through([[50, 122.7], [48.3, 125.2]]), landings: [], bare: true },
  // East of the tower: out to the lamp-keeper's house, on to the herbalist's, and back to the far bank.
  { line: through([[95.8, 115.1], [96.2, 116.6], [97.1, 118.6]]), landings: [] },
  { line: through([[104.5, 121.8], [106.7, 123.4], [108.8, 124.9]]), landings: [] },
  { line: through([[99.3, 122.9], [98.5, 126], [97.4, 129.6]]), landings: [] },
]);
let bounds = null;
// Whether a point is on the boards. Asked for every tuft of grass and speck of ground near water, so it rules out the
// rest of the valley at once.
export function onMarshWalk(x, z, more = 0) {
  bounds ??= MARSH_WALKS.flatMap((w) => w.line).reduce((b, p) => ({ x0: Math.min(b.x0, p.x - 3), z0: Math.min(b.z0, p.z - 3), x1: Math.max(b.x1, p.x + 3), z1: Math.max(b.z1, p.z + 3) }), { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity });
  if (!(x >= bounds.x0 && x <= bounds.x1 && z >= bounds.z0 && z <= bounds.z1)) return false;
  for (const { line, landings } of MARSH_WALKS) {
    for (const l of landings) if (Math.hypot(x - l.x, z - l.z) < l.r + more) return true;
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < WALK.half + more) return true; }
  }
  return false;
}
// Three houses on stilts and who keeps them. w, d: their decks, steps apart.
export const MARSH_HUTS = freeze([
  { id: "fisher", x: 51.6, z: 119.8, facing: "south", w: 4, d: 4.1 },
  { id: "lamps", x: 101.2, z: 119.7, facing: "south", w: 4, d: 4.1 },
  { id: "herbs", x: 113.4, z: 126.4, facing: "west", w: 4, d: 4.1 },
]);
export const MARSH_GATE = freeze({ x: 66, z: 121.5, facing: "south", R: 1.85 });
export const MARSH_BOAT = freeze({ x: 93.2, z: 118.1, turn: .5 });
// What is solid here: { x, z, w (east to west), d } or { x, z, r }.
export const MARSH_BODIES = freeze([
  ...MARSH_HUTS.flatMap((h) => {
    const side = h.facing === "west" || h.facing === "east", [fx, fz] = { south: [0, -1], north: [0, 1], west: [-1, 0], east: [1, 0] }[h.facing], out = h.d / 2 + .5;
    return [{ x: h.x, z: h.z, w: side ? h.d : h.w, d: side ? h.w : h.d }, { x: h.x + fx * out + (side ? 0 : -.75), z: h.z + fz * out + (side ? .75 : 0), w: 1.1, d: 1.1 }];
  }),
  ...[-1, 1].map((s) => ({ x: MARSH_GATE.x + s * (MARSH_GATE.R + .3), z: MARSH_GATE.z, r: .5 })),
]);
export const inMarshBody = (x, z, more = 0) => MARSH_BODIES.some((b) => b.r ? Math.hypot(x - b.x, z - b.z) < b.r + more : Math.abs(x - b.x) < b.w / 2 + more && Math.abs(z - b.z) < b.d / 2 + more);
