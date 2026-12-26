import * as THREE from "three";
import { well, harvestCart, scarecrow, barrow, fireRing, urn } from "./farm-props.js";
import { Voxels, seeded, vary } from "./voxels.js";
import { hollowPathDistance } from "./content/hollow-house.js";
import { onVillageGatewayPath } from "./content/village-gateway.js";
import { pumpkinBlock } from "./pumpkins.js";
import { bed, wander } from "./ground.js";
import { buildTerrain, LAYER } from "./farm-terrain.js";
import { Face } from "./face.js";
import { PLOT_POSITIONS, inFarmPatch, DROP, GATE_Z, patchShape, HEDGE_ARCH, ROUTE_IN, ROUTE_OUT } from "./content/farm-layout.js";

// World units: 1 = one ground tile. x runs west to east (0-40), z north to
// south (0-29, the camera sits to the south), y is up. Everything from the
// patch forward sits DROP (content/farm-layout.js) further south than the first
// farm, leaving the lantern walk between the buildings and the patch. Layout follows
// docs/GAME-BIBLE.md §3: cottage top left, big pumpkin left, the patch in the
// centre, Skyla's shop top right, the stone path up the right, fence along the
// bottom, and an arch at the back opening onto the lake.
export const MAP = { w: 40, d: 26 + DROP };
// Camera tilt: low enough to show the sides of the cottage, the shop, fences and
// trees, and the far shore over the back fence; steep enough to see over the
// patch's front rows and under the shop awning to Skyla on the counter.
export const PITCH = THREE.MathUtils.degToRad(36);
// The cast are flat sprites (or sprite-deep voxel figures) that lean back
// towards the camera, the way sprite games tilt them, stretched by 1 / cos of the
// angle left between them and the camera so the art keeps its drawn proportions.
// The angle stays as it was at the old, steeper camera, so they stand straighter.
export const LEAN = PITCH - THREE.MathUtils.degToRad(27.4), STRETCH = 1 / Math.cos(PITCH - LEAN);
// The first twelve IDs retain their positions; purchased south-field rows follow.
export const PLOTS = PLOT_POSITIONS;
export const BIG_PUMPKIN = { x: 7, z: 15.5 + DROP };
export const COTTAGE = { x: 7, z: 6.4 };
export const SHOP = { x: 32, z: 5.6, counterZ: 8.6 };
export const HOMES = { natalie: { x: 13.2, z: 13.6 + DROP }, shane: { x: 27, z: 13.6 + DROP } };
// Visitors walk in from the south edge, up the path to the fork, along the
// spur to Skyla's counter, then back to the fork and out to the north-east.
export { ROUTE_IN, ROUTE_OUT };
const PATH = [[33, 27 + DROP], ...ROUTE_IN.slice(1, 6), [31.7, 11.4], [35, 10.6], [38, 8.6], [41, 7]];

export const COL = {
  grass: [0x2e3020, 0x36321f, 0x2a2a1e, 0x3a3222],
  yard: [0x6b573f, 0x5f4d3a, 0x776148, 0x65523f, 0x584837],
  soil: 0x4e3020, furrow: 0x3a2216,
  stone: [0x91869a, 0x857a90, 0x9d92a4, 0x7b7086],
  wood: 0x5a3a26, woodDark: 0x3b2618, woodLight: 0x7a5236,
  plaster: 0xe2d2b4, timber: 0x3b2618, roof: [0x4a2e2a, 0x553430, 0x3f2724],
  stoneWall: [0x6e6470, 0x5e5662, 0x7c7180],
  leaves: [0x8a2f1e, 0xc2552a, 0xe08a2e, 0x6a2a3a, 0xa8402a, 0x5a2a4a],
  trunk: 0x2e1f1a, iron: 0x1c1418, fence: 0x4a2e1c, fenceLight: 0x6a4428, lantern: 0xffac44, window: 0xffb85a,
  awning: [0xd9782a, 0x5b2a4a], flowers: [0x9d55e6, 0xe8862e, 0xc2552a, 0x7a3fb0, 0xc89cff],
  hay: 0xd9b45a, produce: [0xf0821e, 0xc2352a, 0x9d55e6, 0xe8b23a, 0xd9d2ff],
};

// The stone path out through the arch at the back, down to the lake.
const ARCH = HEDGE_ARCH;
const nearArchPath = (x, z) => Math.abs(x - ARCH.x) < 1.15 && z < 10.4;

const nearPath = (x, z, width) => {
  let best = Infinity;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best < width;
};
// The yard wears away into grass along a wandering line, never a ruled one.
const edge = (x, z, width = MAP.w, depth = MAP.d, k = wander(x, z)) => x < -5.9 + k || x > width - 2.1 + k || z > depth - 2 + k || (z < 2.9 + k * .5 && !nearArchPath(x, z));

// Where leaves lie thickest: under the back row's trees, along the fences and round the big pumpkin, thinning to
// the odd one in the open yard and none on the patch.
export const leafDrift = (x, z, width = MAP.w, depth = MAP.d) => {
  const rim = Math.min(x + 7.6, width - .4 - x, depth - 1.4 - z, (z - 2.4) * 1.3);
  return .07 + .5 * Math.max(0, 1 - Math.max(0, rim) / 4.2) + .2 * Math.max(0, 1 - Math.abs(Math.hypot(x - BIG_PUMPKIN.x, z - BIG_PUMPKIN.z) - 4.2) / 1.6);
};
// Rain that stands in the low places of the walks: [x, z, half-width, half-depth].
const PUDDLES = [[17.6, 11.5, 1.35, .7], [29.5, 11.3, 1.15, .62], [34.1, 13.7, .8, .75], [5.6, 12.4, 1.1, .6], [-2.7, 21.8, .72, 1.05], [12.3, 26.6, 1.25, .75], [25.8, 26.4, 1.1, .62], [37.4, 9.2, .95, .5], [-2.9, 31.4, .7, 1], [32.8, 34.6, .72, 1.05], [10.8, 35.2, 1.1, .7]];
const puddle = (x, z) => { let deep = 0; for (const [px, pz, w, d] of PUDDLES) { const r = Math.hypot((x - px) / w, (z - pz) / d) - wander(x * 1.5, z * 1.5) * .3; if (r < 1.25) deep = Math.max(deep, Math.min(1, (1.25 - r) * 1.7)); } return deep; };

// The yard's ground (farm-terrain.js): flagged paths, the cobbled yard, grass creeping in round the edges, and the
// tilled patch with a raised, watered bed under each plot.
export function yardGround({ width = MAP.w, depth = MAP.d, plotsTier = 0, pathEnd = GATE_Z, extraPath = () => false } = {}) {
  const pad = (x, z) => x > 31 && x < 32.6 && z > 8.6 && z < 10.6, bounds = { x0: -8, x1: width, z0: -1, z1: depth + 5 };
  const beds = PLOTS.slice(0, plotsTier >= 4 ? 24 : plotsTier >= 3 ? 18 : 12), bx = [Math.min(...beds.map((p) => p.x)) - 1, Math.max(...beds.map((p) => p.x)) + 1], bz = [Math.min(...beds.map((p) => p.z)) - 1, Math.max(...beds.map((p) => p.z)) + 1];
  // Flags stop where the stones ran out, not along a ruler.
  const path = (px, pz) => { const x = px + (noise(px * .8, pz * .8, 51) - .5) * .7 + (noise(px * 2.3, pz * 2.3, 53) - .5) * .3, z = pz + (noise(px * .8, pz * .8, 52) - .5) * .6; return laid(x, z); };
  const laid = (x, z) => nearPath(x, z, .95) || nearArchPath(x, z) || onVillageGatewayPath(x, z) || pad(x, z) || hollowPathDistance(x, z) < .85 || plotsTier >= 3 && z >= 24 + DROP && z <= pathEnd + .8 && (Math.abs(x - 33) < .95 || Math.abs(x + 3) < .85) || extraPath(x, z);
  const zone = (x, z) => (path(x, z) ? LAYER.path : inFarmPatch(x, z, plotsTier) ? LAYER.soil : edge(x, z, z > MAP.d ? MAP.w : width, x > MAP.w ? MAP.d : depth) ? LAYER.grass : LAYER.yard);
  const heap = (x, z) => { if (x < bx[0] || x > bx[1] || z < bz[0] || z > bz[1]) return 0; let h = 0; for (const p of beds) if (Math.abs(p.x - x) < .9 && Math.abs(p.z - z) < .7) h = Math.max(h, bed(x, z, p)); return h; };
  return buildTerrain(bounds, zone, { height: heap,
    litter: (x, z) => { const k = zone(x, z); return k === LAYER.soil ? 0 : leafDrift(x, z, width, depth) * (k === LAYER.path ? .5 : k === LAYER.grass ? 1.3 : 1); },
    wet: (x, z) => (heap(x, z) > .1 ? .62 : inFarmPatch(x, z, plotsTier) ? 0 : puddle(x, z)) });
}
// The meadow beyond the map's edges, under the trees: the same grass, thicker with leaves the nearer it lies. It
// runs under the yard's rim, so no strip of night shows between them.
function outskirts() {
  const mesh = buildTerrain({ x0: -16, x1: MAP.w + 16, z0: -1, z1: MAP.d + 12 }, () => LAYER.grass, {
    hole: (x, z) => x > -7.6 && x < MAP.w - .4 && z < MAP.d + 4.6, litter: (x, z) => .4 + .4 * Math.max(0, 1 - Math.max(-8 - x, x - MAP.w, z - MAP.d - 5, 0) / 6) });
  mesh.position.y = -.02; mesh.name = "Outskirts";
  return mesh;
}

// Autumn trees, grown from seed (content/foliage.js): red, orange and plum, with a rust or a gold among them. A
// size of 1 stands about five and a half units tall.
const LEAFY = [["crimson", "crimson", "rust"], ["amber", "amber", "gold"], ["plum", "plum", "crimson"]];
export function tree(v, r, x, z, size, kind = (r() * 3) | 0) {
  v.plant("tree", x, z, { size: size * .92, shape: (r() * 6) | 0, turn: ((r() * 4) | 0) * Math.PI / 2, ramp: LEAFY[kind][(r() * 3) | 0], light: .3 + r() * .4, warm: r() });
  v.mark("shade", x, size, z);
}
// A round bush of small leaves: green, rust, plum, or green in flower.
export function bush(v, r, x, z, s, kind) {
  v.plant(kind === 3 ? "blooming" : "bush", x, z, { size: s, shape: (r() * 4) | 0, turn: ((r() * 4) | 0) * Math.PI / 2, ramp: ["green", "rust", "plum", "green"][kind], light: .3 + r() * .4, warm: r() * .7 });
  v.mark("shade", x, s * .55, z);
}
// A swag of leaves from a to b, and leaves blown about: `n` over a disc of `reach`.
export function garland(v, r, ax, az, bx, bz, y, size = 1) {
  const long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / (1.02 * size))), turn = -Math.atan2(bz - az, bx - ax);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n; v.plant("garland", ax + (bx - ax) * t, az + (bz - az) * t, { y, size: long / n / 1.05, shape: (r() * 3) | 0, turn, light: .4 + r() * .3 }); }
}
const LEAF_RAMPS = ["crimson", "amber", "rust", "amber", "gold", "crimson"];
export function fallenLeaf(v, r, x, z, y = .02) { v.plant("leaf", x, z, { y, size: .5 + r() * .42, shape: (r() * 3) | 0, turn: r() * 6.28, tilt: (r() - .5) * .3, ramp: LEAF_RAMPS[(r() * 6) | 0], light: .35 + r() * .5, warm: r() }); }

// What grows round the farm under its trees, crowding thicker the further from the yard: bushes at the trees' feet,
// tussocks, late flowers, toadstools. `open(x, z)` says where nothing may stand.
export function undergrowth(v, r, { x0, x1, z0, z1 }, open, { bushes = 1, tufts = 1 } = {}) {
  const taken = [], free = (x, z, gap) => !open(x, z, gap) && taken.every(([a, b, g]) => Math.hypot(a - x, b - z) > g + gap), area = (x1 - x0) * (z1 - z0), at = () => [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)];
  for (let i = 0; i < area * .34 * bushes; i++) { const [x, z] = at(), s = .7 + r() * .6; if (!free(x, z, s * .75)) continue; taken.push([x, z, s * .75]); bush(v, r, x, z, s, [0, 0, 3, 1, 2, 0, 1][(r() * 7) | 0]); }
  for (let i = 0; i < area * 1.7 * tufts; i++) { const [x, z] = at(); if (noise(x * .35, z * .35, 31) + r() * .5 < .62 || !free(x, z, .25)) continue; v.plant("tuft", x, z, { size: .8 + r() * .7, shape: (r() * 4) | 0, turn: r() * 6.28, ramp: r() < .82 ? "green" : "straw", light: .25 + r() * .5, warm: r() * .6 }); }
  for (let i = 0; i < area * .2 * tufts; i++) { const [x, z] = at(); if (!free(x, z, .3)) continue; const k = r(); if (k < .72) v.plant("flowers", x, z, { size: .9 + r() * .5, shape: (r() * 3) | 0, turn: r() * 6.28, ramp: "green", light: .4 + r() * .4 }); else v.plant("toadstools", x, z, { size: .9 + r() * .6, shape: (r() * 2) | 0, turn: r() * 6.28 }); }
}

// A lantern: an iron cage of four bars round warm glass with the flame's hot heart, a stepped cap and a ring.
// Every one marks its glow for the ground and the air (farm-atmosphere.js); only some ask for a real light.
export function lantern(v, x, y, z, lights, light = true) {
  v.block(x, y, z, .54, .08, .54, COL.iron); v.block(x, y + .08, z, .42, .04, .42, 0x4a3a34);
  v.block(x, y + .12, z, .36, .48, .36, COL.lantern, true);
  v.block(x, y + .2, z + .02, .15, .24, .36, 0xffdc8e, true);
  for (const dx of [-.21, .21]) for (const dz of [-.21, .21]) v.block(x + dx, y + .08, z + dz, .065, .52, .065, COL.iron);
  for (const [dx, dz] of [[0, .205], [.205, 0], [-.205, 0]]) v.block(x + dx, y + .34, z + dz, dx ? .03 : .36, .035, dx ? .36 : .03, COL.iron);
  v.block(x, y + .6, z, .58, .07, .58, COL.iron); v.block(x, y + .67, z, .42, .08, .42, 0x3a3038); v.block(x, y + .75, z, .24, .08, .24, COL.iron); v.block(x, y + .83, z, .09, .12, .09, COL.iron);
  if (light) lights.push({ x, y: y + 0.3, z });
  v.mark("glow", x, y + .3, z);
}

// A lantern on its post: a stone footing, a chamfered oak post bound in iron, and brackets under the lamp.
export function lanternPost(v, x, z, lights, light = true) {
  v.block(x, 0, z, .5, .12, .5, 0x4c4452); v.block(x, .12, z, .4, .1, .4, 0x5e5564);
  v.block(x, .22, z, .28, .16, .28, COL.woodDark); v.block(x, .38, z, .22, 1.3, .22, COL.fence); v.block(x, .4, z + .06, .1, 1.26, .12, COL.fenceLight);
  for (const y of [.62, 1.4]) v.block(x, y, z, .25, .06, .25, COL.iron);
  for (const d of [-1, 1]) { v.block(x + d * .17, 1.56, z, .1, .12, .1, COL.fence); v.block(x, 1.56, z + d * .17, .1, .12, .1, COL.fence); }
  v.block(x, 1.68, z, .46, .1, .46, COL.fenceLight); v.block(x, 1.78, z, .36, .12, .36, COL.fence);
  lantern(v, x, 1.9, z, lights, light);
}

// A jack-o'-lantern: a ribbed pumpkin with a glowing carved face.
function jackOLantern(v, r, x, z, s, lights) {
  pumpkinBlock(v, x, 0, z, s, 0xf0821e, r);
  const cx = x + s * 0.11, front = z + s * 0.66;
  for (const ex of [-0.22, 0.2]) v.box(cx + ex * s - s * 0.08, s * 0.42, front, s * 0.16, s * 0.14, 0.03, 0xffb13a, true);
  v.box(cx - s * 0.26, s * 0.18, front, s * 0.52, s * 0.1, 0.03, 0xffb13a, true);
  if (lights) lights.push({ x, y: 0.5, z: z + 0.6 });
}

function bench(v, x, z) {
  for (const dx of [-0.65, 0.65]) v.block(x + dx, 0, z, 0.12, 0.45, 0.4, COL.woodDark);
  v.block(x, 0.45, z, 1.7, 0.1, 0.48, COL.woodLight);
  for (const dx of [-0.65, 0.65]) v.block(x + dx, 0.45, z - 0.2, 0.1, 0.6, 0.08, COL.woodDark);
  v.block(x, 0.82, z - 0.2, 1.7, 0.18, 0.06, COL.woodLight);
}

function flowers(v, r, x, z, n = 6) {
  for (let i = 0; i < Math.ceil(n / 3); i++) v.plant("flowers", x + (r() - .5) * .8, z + (r() - .5) * .5, { size: 1 + r() * .4, shape: (r() * 3) | 0, turn: r() * 6.28, ramp: "green", light: .5 + r() * .3 });
  v.plant("tuft", x + (r() - .5) * .6, z - .1, { size: .7 + r() * .3, shape: (r() * 4) | 0, ramp: "green", light: .4 });
}

// The cottage and the shop are built finer than the rest of the farm, at the
// ground's grain (B): fronts painted cell by cell (face.js) and merged into
// few boxes, roofs of staggered shingles, and little iron lanterns. cottage.js
// builds the house from the same kit.
export const B = 0.1;
export const hash = (i, j, k = 0) => {
  let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Smooth value noise, for weathered plaster and patches of moss.
export function noise(x, y, k = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  return a + (b - a) * su + (c - a) * sw + (a - b - c + d) * su * sw;
}
// Colours mixed channel by channel in sRGB, as a painter would mix them.
export const mix = (a, b, t) => {
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
export const shade = (c, t) => mix(c, 0x000000, t), tint = (c, t) => mix(c, 0xffffff, t);
// How many cells out from a shape a cell lies, up to n: 1 is next door, 0 further.
export function ring(inside, i, j, n) {
  for (let k = 1; k <= n; k++) for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if ((Math.abs(a) === k || Math.abs(b) === k) && inside(i + a, j + b)) return k;
  return 0;
}
// Puts a painted front's merged runs into v, standing in the plane z from
// (x0, y0): each run a box from `back` behind the plane to its relief in front.
export const facing = (v, x0, y0, z, back = 0.1) => (u, y, w, h, out, c, glow) => v.box(x0 + u, y0 + y, z - back, w, h, back + out, c, glow);
// [a, b] with the spans in `gaps` taken out.
export const without = (a, b, gaps) => gaps.reduce((spans, [g0, g1]) => spans.flatMap(([s, e]) => (g1 <= s || g0 >= e ? [[s, e]] : [[s, g0], [g1, e]].filter(([p, q]) => q - p > 0.04))), [[a, b]]);

// A roof slope facing the camera, in courses of shingles from the eaves at
// (y, z) up to the ridge: each course rises `rise` and steps back `run`, and
// every shingle runs back to the ridge so the roof is solid for shadows. The
// shingles take tones at random (neighbours of a tone merge into one box), moss
// gathers in patches, `lean` shifts each course sideways for a crooked roof,
// and gaps(z, y) gives the spans to leave out there, where a tower stands.
export function shingles(v, r, { x0, x1, y, z, n, rise, run, tones, moss, lean = 0, gaps = () => [] }) {
  const ridge = z - n * run;
  for (let k = 0; k < n; k++) {
    const zk = z - k * run, yk = y + k * rise;
    for (const [s, e] of without(x0 + lean * k, x1 + lean * k, gaps(zk, yk))) {
      let x = s, from = s, c0 = -1;
      const flush = (to) => { if (c0 >= 0) v.box(from, yk, ridge, to - from, rise, zk - ridge, c0); };
      while (x < e - 0.01) {
        const mossy = moss && noise(x * 0.9, k * 0.32, 7) > 0.68 && r() < 0.85;
        const c = mossy ? moss[(r() * moss.length) | 0] : tones[(r() * tones.length) | 0];
        if (c !== c0) { flush(x); from = x; c0 = c; }
        x = Math.min(e, x + (k % 2 && x === s ? 0.15 : 0.2 + ((r() * 3) | 0) * 0.1));
      }
      flush(e);
    }
  }
  return ridge;
}

// A little iron lantern on a bracket from a wall or post whose face is at z,
// glowing between its corner bars under a stepped cap.
export function wallLantern(v, x, y, z) {
  const iron = COL.iron;
  v.box(x - 0.03, y + 0.54, z, 0.06, 0.05, 0.26, iron);
  v.box(x - 0.025, y + 0.36, z, 0.05, 0.18, 0.05, iron);
  v.box(x - 0.15, y + 0.42, z + 0.07, 0.3, 0.06, 0.3, iron);
  v.box(x - 0.09, y + 0.48, z + 0.13, 0.18, 0.06, 0.18, iron);
  v.box(x - 0.11, y + 0.06, z + 0.11, 0.22, 0.36, 0.22, COL.lantern, true);
  for (const dx of [-0.135, 0.095]) v.box(x + dx, y + 0.06, z + 0.3, 0.04, 0.36, 0.04, iron);
  v.box(x - 0.14, y, z + 0.08, 0.28, 0.06, 0.28, iron);
}

// A little pumpkin in a few boxes: ribs that run over its crown from front to back and side to side, standing out of
// a darker body so each crease reads from above, a dimple, and a stem that curls over at the tip. Its colour is
// taken down a little, since small things stand close to lamps.
export function gourd(v, x, y, z, s, colour) {
  const lobe = (w, h, d, dx, dy, c) => v.box(x + (dx - w / 2) * s, y + dy * s, z - d * s / 2, w * s, h * s, d * s, c), crease = shade(colour, .52);
  lobe(.82, .54, .8, 0, .04, crease);
  lobe(1, .36, .3, 0, .13, shade(colour, .3)); lobe(.92, .5, .2, 0, .07, shade(colour, .24));
  lobe(.24, .62, .98, 0, .02, shade(colour, .06)); for (const side of [-1, 1]) lobe(.19, .57, .92, side * .27, .035, shade(colour, side < 0 ? .16 : .22));
  lobe(.2, .06, .2, 0, .61, crease);
  v.box(x - s * .05, y + s * .6, z - s * .06, s * .11, s * .2, s * .11, 0x55602a); v.box(x - s * .02, y + s * .76, z - s * .06, s * .17, s * .07, s * .1, 0x77803a);
}

// The yard in front of the cottage: stone steps up to the door with pumpkins
// on them, a jack-o'-lantern, the signpost, a crate of pumpkins and a cask, the
// last two as the shop's. The house itself is rebuilt as it grows (cottage.js).
function cottageYard(v, r, lights) {
  const { x, z } = COTTAGE, front = z + 2.5, x0 = x - 3.5;
  // Three steps of stone slabs up to the threshold, each worn pale along its nose.
  for (let k = 0; k < 3; k++) {
    const y = k * 0.233, deep = 1.05 - k * 0.35, half = 1.15 - k * 0.12;
    for (let s = x - half, n = 0; s < x + half - 0.05; n++) {
      const len = Math.min(x + half - s, 0.55 + r() * 0.4), c = vary(COL.stoneWall[(r() * 3) | 0], 0.08, r);
      v.box(s, y, front - 0.1, len - 0.025, 0.2, deep + 0.1, c);
      v.box(s, y + 0.2, front - 0.1, len - 0.025, 0.033, deep + 0.1, tint(c, 0.12));
      if (r() < 0.5) v.box(s + len - 0.06, y + 0.2, front + deep - 0.1, 0.07, 0.05, 0.08, 0x4a5a2a);   // moss in the joint
      s += len;
    }
  }
  gourd(v, x - 0.95, 0.467, front + 0.42, 0.26, 0xf0821e); gourd(v, x + 0.95, 0.233, front + 0.78, 0.22, 0xd9d2ff);
  lights.push({ x: x - 1.2, y: 2, z: front + 0.12 });
  jackOLantern(v, r, x - 1.7, front + 0.5, 0.55, null);
  pumpkinBlock(v, x + 1.6, 0, front + 0.6, 0.45, 0xf0821e, r);
  pumpkinBlock(v, x + 1.5, 0.35, front + 0.1, 0.32, 0xd9d2ff, r);
  // The signpost: a post with an arm, and a board of two planks hung on rings.
  const sx = x0 - 0.6, sz = front + 1.6;
  v.box(sx - 0.09, 0, sz - 0.09, 0.18, 1.9, 0.18, COL.fence); v.box(sx - 0.05, 0, sz + 0.09, 0.1, 1.85, 0.01, COL.fenceLight);
  v.box(sx - 0.09, 1.72, sz - 0.05, 1.3, 0.1, 0.1, COL.fence);
  for (const dx of [0.2, 0.95]) v.box(sx + dx, 1.5, sz + 0.02, 0.03, 0.22, 0.03, COL.iron);
  for (const [dy, c] of [[0.98, COL.woodLight], [1.24, vary(COL.woodLight, 0.1, r)]]) v.box(sx + 0.05, dy, sz - 0.03, 1.05, 0.26, 0.08, c);
  v.box(sx + 0.05, 1.22, sz + 0.05, 1.05, 0.02, 0.01, COL.woodDark);
  v.box(sx + 0.16, 1.08, sz + 0.05, 0.24, 0.2, 0.03, 0xe8862e); v.box(sx + 0.25, 1.28, sz + 0.05, 0.05, 0.06, 0.03, 0x5e5a26); // a painted pumpkin
  for (let k = 0; k < 3; k++) v.box(sx + 0.5, 1.3 - k * 0.09, sz + 0.05, 0.5 - k * 0.12, 0.03, 0.01, 0xe8dcc0);   // and a few words under it
  produceCrate(v, r, x + 3.6, front + 0.6); cask(v, r, x + 4.7, front + 0.4);
  return { door: { x, z: front + 1.2 } };
}

// A round step laid in runs along x: `tone(d, a, i)` gives each cell its colour by its distance out and its angle.
function roundStep(v, x, z, y, h, rx, rz, tone, cell = .16) {
  const n = Math.ceil(rx / cell), m = Math.ceil(rz / cell);
  for (let k = -m; k <= m; k++) {
    let from = null, c0 = 0; const zz = z + k * cell, flush = (i) => { if (from !== null) v.box(x + (from - .5) * cell, y, zz - cell / 2, (i - from) * cell, h, cell, c0); from = null; };
    for (let i = -n; i <= n + 1; i++) { const d = Math.hypot(i * cell / rx, k * cell / rz), c = d <= 1 ? tone(d, Math.atan2(k, i), i) : null; if (from !== null && c !== c0) flush(i); if (c !== null && from === null) { from = i; c0 = c; } }
  }
}
// The big pumpkin's dais: a kerb of old stones, two rounds of plum-stained boards laid like a wheel, a brass band,
// and candles that have burnt all evening, among leaves, little pumpkins and vines.
function bigPumpkinStage(v, r) {
  const { x, z } = BIG_PUMPKIN, wood = [0x5a2430, 0x662a34, 0x4e1f2c, 0x5f2632], spoke = (a, n) => Math.floor((a / 6.2832 + 1) * n);
  roundStep(v, x, z, 0, .16, 3.2, 2.9, (d, a) => (d > .9 ? [0x6b6272, 0x5a5262, 0x786f80, 0x625a6a][spoke(a, 26) % 4] : 0x2c1a20));
  roundStep(v, x, z, .16, .14, 2.86, 2.58, (d, a) => (d > .93 ? 0x3a1620 : wood[(spoke(a, 34) * 7) % 4]));
  roundStep(v, x, z, .3, .2, 2.42, 2.16, (d, a) => (d > .93 ? 0x9a6a34 : d > .86 ? 0x3a1620 : wood[(spoke(a, 28) * 5 + (d > .5 ? 1 : 0)) % 4]));
  for (let i = 0; i < 13; i++) {
    const a = .35 + i * 6.283 / 13, out = i % 2 ? 1 : .88, cx = x + Math.cos(a) * 2.66 * out, cz = z + Math.sin(a) * 2.4 * out, y = out < 1 ? .5 : .3, h = .16 + ((i * 5) % 4) * .07; if (Math.sin(a) < -.75) continue;
    v.block(cx, y, cz, .2, .03, .2, 0x7a5228); v.block(cx, y + .03, cz, .13, h, .13, 0xe8dcc8); v.block(cx + .05, y + .03, cz + .05, .05, h * .55, .05, 0xf6eedc);
    v.block(cx, y + h + .03, cz, .02, .04, .02, 0x2a1a14); v.block(cx, y + h + .06, cz, .06, .12, .06, 0xffd36a, true); v.mark("candle", cx, y + h + .1, cz);
  }
  for (const [a, s, c] of [[.95, .3, 0xf0821e], [1.2, .22, 0xd9d2ff], [2.35, .28, 0xe8b23a], [2.6, .2, 0x9d55e6], [3.5, .26, 0xf0821e], [-.2, .24, 0xe8862e]]) gourd(v, x + Math.cos(a) * 3.42, 0, z + Math.sin(a) * 3.12, s, c);
  for (let i = 0; i < 54; i++) { const a = r() * 6.28, d = 1.02 + r() * .35; fallenLeaf(v, r, x + Math.cos(a) * 3.2 * d, z + Math.sin(a) * 2.9 * d); }
  flowers(v, r, x - 3.6, z + 1.9, 6); flowers(v, r, x + 3.5, z - 1.8, 5);
  for (const a of [.5, 1.7, 2.9, 3.8]) v.plant("tuft", x + Math.cos(a) * 3.35, z + Math.sin(a) * 3.05, { size: .8, shape: (a * 3) | 0, ramp: "green", light: .4 });
}

// Pale stones edging the patch, each cut square and set by hand: a wide foot, a worn top, moss in the odd joint.
export function patchBorder(v, r, tier = 0) {
  const p = patchShape(tier), rx = p.rx + .32, rz = p.rz + .32, stone = (x, z) => {
    if (!tier && nearPath(x, z, 1.2)) return;
    const w = .3 + r() * .06, h = .2 + r() * .09, c = vary([0x8f8498, 0x82788e, 0x9a8ea2, 0x776e82][(r() * 4) | 0], .06, r);
    v.block(x, 0, z, w, h, w, c); v.block(x + (r() - .5) * .04, h, z, w * .74, .05, w * .74, vary(c, .05, r)); if (r() < .22) v.block(x + .1, 0, z + w / 2, .14, .09 + r() * .06, .06, 0x4a5a2a);
  };
  for (const [cz, side] of [[p.back, -1], [p.front, 1]]) for (let a = 0; a < Math.PI - .02; a += .4 / Math.hypot(Math.sin(a) * rx, Math.cos(a) * rz)) stone(p.x + Math.cos(a) * rx, cz + side * Math.sin(a) * rz);
  for (const x of [p.x - rx, p.x + rx]) for (let z = p.back + .4; z < p.front - .2; z += .4) stone(x, z);
  // Vines run out from every bed towards its neighbours, leaves up, and leave the pumpkins in view.
  const beds = PLOTS.slice(0, tier >= 4 ? 24 : tier >= 3 ? 18 : 12); for (const bed of beds) for (const side of [-1, 1]) {
    const x = bed.x + side * (1.42 + r() * .12), z = bed.z + (r() - .5) * .5, lean = (r() - .5) * .9; if (!inFarmPatch(x + side * .8, z, tier)) continue;
    v.plant("vine", x, z, { size: .92 + r() * .16, shape: (r() * 3) | 0, turn: (side < 0 ? Math.PI : 0) + lean, ramp: r() < .16 ? "rust" : "green", light: .36 + r() * .3, warm: r() * .5 });
    if (r() < .6) v.plant("vine", bed.x + side * (.9 + r() * .7), bed.z + 1.25 + r() * .15, { size: .8 + r() * .16, shape: (r() * 3) | 0, turn: r() * .8 - .4 + (r() < .5 ? Math.PI : 0), ramp: "green", light: .32 + r() * .3, warm: r() * .5 });
  }
}

// Little pictures painted cell by cell (rows top down, one character an ink)
// and built standing in the plane z from (x, y): chalk drawings, a banner's
// emblem, the haven's ghosts and bats.
export function pixelArt(v, art, inks, x, y, z, size = B, back = 0.1) {
  const f = new Face(art[0].length, art.length, size);
  art.forEach((row, k) => [...row].forEach((ch, i) => f.set(i, art.length - 1 - k, inks[ch])));
  f.build(facing(v, x, y, z, back));
}

// A little pumpkin carved and lit, its face on the front.
function jackGourd(v, x, y, z, s) {
  gourd(v, x, y, z, s, 0xe8862e);
  const f = z + s / 2 + 0.004;
  for (const dx of [-0.27, 0.09]) v.box(x + dx * s, y + s * 0.34, f, s * 0.17, s * 0.13, 0.014, 0xffc46a, true);
  v.box(x - s * 0.22, y + s * 0.13, f, s * 0.44, s * 0.09, 0.014, 0xffc46a, true);
}

// A jar on the shop's rack, after the kitchen's (fixtures.js) in a few boxes:
// its contents (glowing, or dark jams and pickles) seen through the glass up to
// a level, pale glass above and down its sides with a glint, stepping in at the
// shoulder to a neck and a cork, a gingham cap tied with twine, or a glass
// stopper. A bottle runs up into a long neck. Sometimes a paper label.
const JAR = { jar: [[0.8, 1], [0.9, 0.72], [1, 0.76]], squat: [[0.78, 1], [0.9, 0.84], [1, 0.84]], stopper: [[0.72, 1], [0.84, 0.62], [1, 0.58]], bottle: [[0.5, 1], [0.6, 0.66], [0.68, 0.4], [1, 0.36]] };
const CORK = 0xa8784a, TWINE = 0xb89a68, PAPER = 0xe8dcc0, INK = 0x4a3020;
function jar(v, r, x, y, z, w, h, colour, lit, kind = "jar") {
  const prof = JAR[kind], d = w * 0.9, glass = mix(colour, 0xb8b0d0, 0.5), body = h * prof[0][0], g = Math.min(0.02, w * 0.1);
  const tier = (y0, y1, f, c, out = 0) => v.box(x + (w * (1 - f)) / 2 - out, y0, z - (d * f) / 2 - out, w * f + 2 * out, y1 - y0, d * f + 2 * out, c);
  tier(y, y + body, 1, glass);
  v.box(x + g, y + 0.012, z - d / 2 + g, w - 2 * g, body * (kind === "bottle" ? 0.9 : 0.7 + r() * 0.22), d - g + 0.008, colour, lit);
  prof.slice(1).forEach(([t, f], k) => tier(y + h * prof[k][0], y + h * t, f, glass));
  v.box(x + g + 0.01, y + body * 0.3, z + d / 2, 0.015, body * 0.6, 0.012, 0xfff4e8);
  const neck = prof[prof.length - 1][1], top = y + h;
  if (kind === "squat") {
    const cap = [0xa83a2a, 0x3a5a8a, 0x5a7a3a][(r() * 3) | 0];
    tier(top - 0.04, top + 0.025, neck, cap, 0.015); tier(top + 0.025, top + 0.035, neck * 0.8, tint(cap, 0.5));
    tier(top - 0.03, top - 0.015, neck, TWINE, 0.022);
  } else if (kind === "stopper") {
    tier(top, top + 0.02, neck * 1.1, tint(glass, 0.2)); tier(top + 0.02, top + 0.08, neck * 1.25, tint(glass, 0.3)); tier(top + 0.08, top + 0.1, neck * 0.7, tint(glass, 0.5));
  } else {
    tier(top, top + 0.05, neck * 0.9, CORK); tier(top + 0.05, top + 0.06, neck * 0.7, tint(CORK, 0.18));
  }
  if (r() < 0.45) {
    v.box(x + w * 0.14, y + body * 0.24, z + d / 2, w * 0.72, body * 0.34, 0.016, PAPER);
    v.box(x + w * 0.26, y + body * 0.38, z + d / 2 + 0.016, w * 0.48, 0.014, 0.004, INK);
  }
}

// A bale of straw, its face in short streaks of straw, bound with two twines,
// a few wisps loose on top.
function bale(v, r, x, z, w = 1.2) {
  const H = 0.6, D = 0.8, x0 = x - w / 2, f = new Face(Math.round(w / 0.05), Math.round(H / 0.05), 0.05), tones = [0xd9b45a, 0xc8a04a, 0xe8c870, 0xb08a3a];
  f.paint(0, 0, f.cols, f.rows, (i, j) => {
    if ([0.25, 0.75].some((t) => Math.abs(i + 0.5 - f.cols * t) < 0.6)) return [0x6a4a26, 0.02];
    const n = hash(Math.floor((i + hash(j, 3, 51) * 6) / 4), j, 52);
    return [tones[(n * 4) | 0], (n * 4) % 1 < 0.3 ? 0.012 : 0];
  });
  f.shade((i, j) => (j < 2 ? 0.2 : 0));
  f.build(facing(v, x0, 0, z + D / 2, D));
  v.box(x0, H, z - D / 2, w, 0.015, D, tones[0]);
  for (const t of [0.25, 0.75]) v.box(x0 + w * t - 0.03, H, z - D / 2, 0.06, 0.03, D, 0x6a4a26);
  for (let k = 0; k < 7; k++) v.box(x0 + 0.1 + r() * (w - 0.3), H + 0.015, z - D / 2 + 0.1 + r() * (D - 0.2), 0.12 + r() * 0.1, 0.02, 0.03, tones[(r() * 4) | 0]);
}

// A slatted crate of little pumpkins on a bed of straw.
function produceCrate(v, r, x, z, w = 1.1) {
  const d = 0.7, x0 = x - w / 2, z0 = z - d / 2;
  v.box(x0 + 0.04, 0.02, z0 + 0.04, w - 0.08, 0.42, d - 0.08, COL.hay);
  for (const [y, h] of [[0, 0.14], [0.18, 0.13], [0.35, 0.13]]) for (const sz of [z0, z0 + d - 0.04]) v.box(x0, y, sz, w, h, 0.04, vary(COL.woodLight, 0.08, r));
  for (const [y, h] of [[0, 0.14], [0.18, 0.13], [0.35, 0.13]]) for (const sx of [x0, x0 + w - 0.04]) v.box(sx, y, z0 + 0.04, 0.04, h, d - 0.08, vary(COL.woodLight, 0.08, r));
  for (const sx of [x0, x0 + w - 0.06]) v.box(sx, 0, z0 + d - 0.06, 0.06, 0.5, 0.07, COL.woodDark);
  v.box(x - 0.13, 0.2, z0 + d, 0.26, 0.08, 0.005, 0x3a2418);                          // the farm's stencilled mark
  // Two rows of little pumpkins with a gap between each, so they read as pumpkins rather than a heap.
  const n = Math.max(2, Math.round((w - 0.1) / 0.27));
  for (let i = 0; i < n; i++) for (const dz of [-0.15, 0.13]) gourd(v, x0 + 0.05 + (i + 0.5) * (w - 0.1) / n + (r() - 0.5) * 0.03, 0.42 + (dz < 0 ? 0.04 : 0), z + dz, 0.19 + r() * 0.05, vary(COL.produce[(r() * 5) | 0], 0.06, r));
}

// A cask bellied in five tiers, two iron hoops, and pumpkins on its lid.
function cask(v, r, x, z) {
  [0.56, 0.64, 0.68, 0.64, 0.56].forEach((w, k) => v.block(x, k * 0.17, z, w, 0.17, w, vary(0x6e4228, 0.05, r)));
  for (const y of [0.15, 0.66]) v.block(x, y, z, 0.67, 0.045, 0.67, 0x2a2020);
  v.block(x, 0.85, z, 0.5, 0.03, 0.5, 0x5a3420);
  gourd(v, x - 0.12, 0.88, z - 0.06, 0.26, 0xf0821e); gourd(v, x + 0.13, 0.88, z + 0.08, 0.2, 0xd9d2ff);
}

// The chalkboard on its easel: a pumpkin drawn in chalk, the day's list and a price.
const CHALKBOARD = [
  "................", "........g.......", ".....oo.g.oo....", "....o..ooo..o...", "...o...o.o...o..", "...o...o.o...o..",
  "....o..o.o..o...", ".....ooooooo....", "................", "..wwwww.www.ww..", "................", "..www.wwwwww.w..",
  "................", "..wwww.ww.www....", "................", "....ww...www....", "...w.......w....", "..www....www....",
  "...w.......w....", "..wwww...www....",
];
function chalkboard(v, x, z) {
  const W = 0.8, H = 1.0, y0 = 0.42, wood = COL.woodLight;
  pixelArt(v, CHALKBOARD, { ".": [0x1e1e24, 0], w: [0xe8e2d8, 0.004], o: [0xf0a060, 0.004], g: [0x9ac070, 0.004] }, x - W / 2, y0, z, B / 2, 0.04);
  for (const [bx, by, bw, bh] of [[-W / 2 - 0.06, y0 - 0.06, W + 0.12, 0.06], [-W / 2 - 0.06, y0 + H, W + 0.12, 0.06], [-W / 2 - 0.06, y0, 0.06, H], [W / 2, y0, 0.06, H]]) v.box(x + bx, by, z - 0.05, bw, bh, 0.08, wood);
  for (const dx of [-W / 2 - 0.05, W / 2 + 0.01]) v.box(x + dx, 0, z - 0.04, 0.04, y0 + H + 0.1, 0.05, COL.woodDark);
  for (let k = 0; k < 5; k++) v.box(x - 0.03, k * 0.28, z - 0.12 - (4 - k) * 0.09, 0.06, 0.28, 0.06, COL.woodDark);   // the back leg, raked
  v.box(x - W / 2, y0 - 0.12, z - 0.02, W, 0.04, 0.06, COL.woodDark);                    // the chalk ledge
  v.box(x + 0.1, y0 - 0.08, z + 0.01, 0.12, 0.025, 0.025, 0xf4f0e8);
}

// Skyla's banner on an iron pole: plum cloth with a gold border and a
// swallowtail, a pumpkin under a crescent moon.
const BANNER = [
  "yyyyyyyyyyy", "ypppppppppy", "ypppyyppppy", "yppyypppppy", "yppyypppppy", "ypppyyppppy", "ypppppppppy", "yppppgppppy",
  "ypppooopppy", "yppooooOppy", "yppooooOppy", "ypppooopppy", "ypppppppppy", "ypppppppppy", "ypppy.ypppy", "yppy...yppy", "yyy.....yyy",
];
// The banner hangs west from its pole, towards the shop, so the meadow's
// opening to the east (festival-meadow-world.js) never cuts it in half.
function banner(v, x, z, mounted = false) {
  if (!mounted) {
    v.box(x - 0.06, 0, z - 0.06, 0.12, 3.8, 0.12, COL.iron);
    v.box(x - 0.1, 3.8, z - 0.1, 0.2, 0.08, 0.2, COL.iron); v.box(x - 0.03, 3.88, z - 0.03, 0.06, 0.24, 0.06, COL.iron);
  }
  v.box(x - 1.26, 3.62, z - 0.03, 1.26, 0.05, 0.06, COL.iron); v.box(x - 1.28, 3.55, z - 0.04, 0.08, 0.08, 0.08, COL.iron);
  pixelArt(v, BANNER, { p: [0x5b2a4a, 0], y: [0xd9a84a, 0.01], o: [0xe8862e, 0.02], O: [0xb85a1e, 0.02], g: [0x5e7a2a, 0.02] }, x - 0.08 - BANNER[0].length * B, 3.6 - BANNER.length * B, z + 0.02, B, 0.04);
}

// The Honest Pumpkin, Skyla's stall, built at the ground's grain like the
// cottage. A gable over the back wall carries the sign (scene.js hangs it) on
// a carved fascia, with moon windows either side, fairy lights up its edges and
// a lit pumpkin on top. A shingled roof with a stovepipe runs out to a striped
// canvas awning on the front posts, with a scalloped valance. Under it, seen
// over the panelled counter where Skyla sits, a rack of jars and little
// pumpkins; and out front, crates, a cask, straw, a chalkboard and a banner.
const PUMPKIN5 = ["..g..", ".ooo.", "ooooo", "ooooo", ".ooo."], MOON5 = [".yy..", "yy...", "y....", "yy...", ".yy.."];
function shop(v, r, lights) {
  const { x, z, counterZ } = SHOP, w = 9, d = 5, x0 = x - w / 2, x1 = x0 + w, z0 = z - d / 2;
  const carve = { o: [0xd9782a, 0.09], g: [0x5e7a2a, 0.09], y: [0xe8c070, 0.09] };
  // The shell: back and side walls, mostly hidden under the awning but solid for shadows.
  v.box(x0, 0, z0, w, 4.6, 0.4, COL.woodDark);
  for (const sx of [x0, x1 - 0.4]) v.box(sx, 0, z0, 0.4, 3.6, d, COL.wood);
  // Its sides and back, for whoever walks round: weatherboards in a timber frame, a lit window, herbs hung to dry.
  for (const s of [-1, 1]) {
    const sx = s < 0 ? x0 : x1, on = (t) => sx + s * t;
    for (let j = 0; j < 15; j++) for (let q = 0; q < 3; q++) v.block(on(.03 + (j % 2) * .012), .14 + j * .228, z0 + .88 + q * 1.62, .06, .21, 1.6, vary((j + q) % 5 === 2 ? 0x6a4630 : 0x7c5338, .06, r));
    v.block(on(.07), 0, z0 + d / 2, .16, .2, d + .06, 0x5e5564); v.block(on(.08), 1.74, z0 + d / 2, .1, .15, d, COL.timber); v.block(on(.08), 3.44, z0 + d / 2, .12, .18, d + .06, COL.timber);
    for (const dz of [.1, 2.5, 4.9]) v.block(on(.09), .16, z0 + dz, .12, 3.3, .2, COL.timber);
    for (let k = 0; k < 11; k++) v.block(on(.085), .24 + k * .14, z0 + 2.76 + k * .19, .09, .17, .22, 0x5a3826);
    v.block(on(.09), 2.02, z0 + 1.3, .1, 1.16, 1.1, COL.timber); v.box(on(.11) - .03, 2.12, z0 + .85, .06, .96, .9, 0xffb95a, true); for (const dz of [-.15, .15]) v.block(on(.16), 2.12, z0 + 1.3 + dz, .04, .96, .05, COL.timber); v.block(on(.16), 2.56, z0 + 1.3, .04, .06, .9, COL.timber);
    v.block(on(.2), 1.94, z0 + 1.3, .3, .08, 1.24, 0x8a5e3c); v.plant("flowers", on(.24), z0 + 1.3, { y: 2.02, size: .8, shape: s < 0 ? 0 : 2, light: .6 });
    for (let k = 0; k < 4; k++) { const dz = 3.0 + k * .46; v.block(on(.2), 3.08, z0 + dz, .03, .34, .03, 0xb59a68); v.block(on(.2), 2.62 + (k % 2) * .06, z0 + dz, .16, .48, .2, [0x6a7a3a, 0x9a4a8a, 0xb8862e, 0x5a6e34][k]); v.block(on(.2), 3.02, z0 + dz, .09, .07, .11, 0x8a6a3a); }
  }
  for (let j = 0; j < 19; j++) for (let q = 0; q < 5; q++) v.block(x0 + .9 + q * 1.8, .14 + j * .228, z0 - .03 - (j % 2) * .012, 1.78, .21, .06, vary((j * 2 + q) % 7 === 2 ? 0x5e3e2b : 0x70492f, .06, r));
  // The gable: boards and battens inside carved bargeboards, a fascia under
  // the sign carved with pumpkins and moons, and moon windows lit from within.
  const G = new Face(96, 24, B), edge = (i, j) => 48 - (j + 0.5) * 1.07 - Math.abs(i + 0.5 - 48);
  G.paint(0, 0, 96, 24, (i, j) => {
    const e = edge(i, j);
    if (e < 0) return null;
    if (e < 2.5) return [hash(i, j, 41) < 0.15 ? tint(COL.timber, 0.1) : COL.timber, 0.14];
    if (e < 3.5) return (i + 2 * j) % 4 === 0 ? [COL.timber, 0.11] : [shade(COL.wood, 0.3), 0.01];
    if (j < 3) return [j === 2 ? tint(COL.timber, 0.12) : COL.timber, 0.1];
    if (j < 8) {
      const k = Math.floor((i - 6) / 12), ch = (k % 2 ? MOON5 : PUMPKIN5)[7 - j][i - 6 - k * 12 - 4];
      return carve[ch] ?? [hash(Math.floor(i / 7), j, 42) < 0.3 ? shade(COL.woodLight, 0.08) : COL.woodLight, 0.06];
    }
    if (j === 8 || j > 21) return [COL.timber, 0.09];
    const wx = i < 48 ? 22 : 74, dm = Math.hypot(i + 0.5 - wx, j + 0.5 - 12);
    if (dm < 3) return Math.hypot(i + 0.5 - wx + (i < 48 ? -1.3 : 1.3), j - 12) > 2.3 ? [COL.lantern, -0.04, true] : [shade(COL.wood, 0.15), 0.05];
    if (dm < 3.9) return [COL.timber, 0.09];
    return i % 5 === 0 ? [shade(COL.wood, 0.25), 0.05] : [hash(i, Math.floor(j / 4), 43) < 0.2 ? tint(COL.wood, 0.08) : COL.wood, 0.02];
  });
  G.build(facing(v, x0 - 0.3, 4.6, z0 + 0.4, 0.5));
  v.box(x - 2.45, 7.0, z0, 4.9, 0.08, 0.58, COL.timber); v.box(x - 2.55, 7.08, z0 - 0.04, 5.1, 0.07, 0.66, tint(COL.timber, 0.1));
  jackGourd(v, x, 7.15, z0 + 0.26, 0.48);
  for (const dx of [-2.35, 2.35]) { v.box(x + dx - 0.03, 7.15, z0 + 0.22, 0.06, 0.3, 0.06, COL.iron); v.box(x + dx - 0.06, 7.38, z0 + 0.19, 0.12, 0.12, 0.12, COL.iron); }
  // Fairy lights up both bargeboards, each bulb on a little cap, so the gable shows its outline at night.
  for (let j = 1, k = 0; j < 23; j += 3) for (const side of [-1, 1]) {
    const bx = x + side * ((48 - 1.07 * (j + 0.5)) * B - 0.13), by = 4.6 + j * B;
    v.box(bx - 0.02, by + 0.05, z0 + 0.52, 0.04, 0.04, 0.05, COL.iron);
    v.box(bx - 0.045, by - 0.05, z0 + 0.55, 0.09, 0.1, 0.08, [0xffa63c, 0xffc65c, 0xff8630, 0xb87cff][k++ % 4], true);
  }
  // A roof of small shingles from under the gable out to mid-stall, with
  // moss in patches and an iron stovepipe under a coolie hat.
  const aw0 = x - 4.95, eave = z0 + 3.1, ye = 4.45;
  shingles(v, r, { x0: aw0, x1: aw0 + 9.9, y: ye, z: eave, n: 11, rise: 0.4 / 11, run: (eave - z0 - 0.5) / 11, tones: [0x6a4430, 0x7a4e36, 0x5a3a28, 0x84583a], moss: [0x5e5a32, 0x525430] });
  // The shadow under each course's butt edge, which so low a pitch would otherwise lose.
  for (let k = 1, run = (eave - z0 - 0.5) / 11; k < 11; k++) v.box(aw0, ye + k * 0.4 / 11 - 0.01, eave - k * run, 9.9, 0.015, 0.05, 0x2e1c16);
  v.box(aw0 - 0.02, ye - 0.14, eave - 0.06, 9.94, 0.16, 0.1, COL.timber);
  const cx = x + 3.6, cz = z0 + 1.5;
  v.block(cx, 4.62, cz, 0.34, 0.08, 0.34, 0x4a4450);
  v.block(cx, 4.62, cz, 0.18, 1.3, 0.18, 0x2a2226);
  for (const y of [5.05, 5.5]) v.block(cx, y, cz, 0.22, 0.05, 0.22, 0x3a3238);
  v.block(cx, 5.92, cz, 0.1, 0.08, 0.1, 0x1a1214);
  v.block(cx, 6.0, cz, 0.38, 0.05, 0.38, 0x2a2226); v.block(cx, 6.05, cz, 0.22, 0.06, 0.22, 0x2a2226);
  // The awning: canvas in fine orange and plum stripes from a roller under
  // the eaves down to the beam, sagging between its ribs and along its run.
  const zb = eave + 0.05, zf = counterZ - 0.1, yb = ye - 0.12, yf = 4.0, n = 8;
  v.box(aw0, yb - 0.2, eave - 0.2, 9.9, 0.22, 0.26, shade(COL.awning[1], 0.25));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, y = yb + (yf - yb) * t - 0.04 * Math.sin(Math.PI * t), za = zb + (zf - zb) * k / n;
    for (let s = 0; s < 22; s++) {
      const sag = 0.035 * Math.sin(Math.PI * (((s + 0.5) * 4 / 22) % 1));
      v.box(aw0 + s * 0.45, y - 0.04 - sag, za, 0.45, 0.08, (zf - zb) / n + 0.01, shade(COL.awning[s % 2], sag * 3 + (k % 2) * 0.03));
    }
  }
  // Its valance, scalloped stripe by stripe under a gold braid, with a tassel on each scallop.
  const val = new Face(198, 7, B / 2);
  val.paint(0, 0, 198, 7, (i, j) => {
    const s = Math.floor(i / 9), u = i % 9, c = COL.awning[s % 2];
    if (j === 6) return [0xd9a84a, 0.015];
    if ((j === 0 && (u < 3 || u > 5)) || (j === 1 && (u < 1 || u > 7))) return null;
    return [u === 0 && j > 1 ? shade(c, 0.22) : c, 0];
  });
  val.build(facing(v, aw0, yf - 0.31, zf + 0.04, 0.05));
  for (let s = 0; s < 22; s++) v.box(aw0 + s * 0.45 + 0.2, yf - 0.37, zf - 0.01, 0.05, 0.06, 0.04, 0xd9a84a);
  // The front posts on stone footings, chamfered and collared, braced to the
  // beam, each with a lantern on a bracket.
  v.box(x0 - 0.05, yf - 0.32, counterZ - 0.5, w + 0.1, 0.3, 0.32, COL.timber);
  for (const px of [x0 + 0.175, x1 - 0.175]) {
    const pz = counterZ - 0.35, dir = px < x ? 1 : -1, h = yf - 0.5;
    v.block(px, 0, pz, 0.46, 0.22, 0.46, COL.stoneWall[1]);
    v.block(px, 0.22, pz, 0.35, h, 0.25, COL.woodDark); v.block(px, 0.22, pz, 0.25, h, 0.35, COL.woodDark);
    v.box(px - 0.04, 0.4, pz + 0.175, 0.08, h - 0.4, 0.01, shade(COL.woodDark, 0.3));
    for (const y of [0.5, 3.25]) v.block(px, y, pz, 0.41, 0.08, 0.41, COL.woodLight);
    for (let k = 0; k < 4; k++) v.block(px + dir * (0.24 + k * 0.1), yf - 0.72 + k * 0.1, pz, 0.12, 0.12, 0.16, COL.woodDark);
    wallLantern(v, px, 2.37, pz + 0.175);
    lights.push({ x: px, y: 2.6, z: counterZ + 0.05 });
  }
  // The rack behind the counter: a boarded back, three shelves of jars and
  // little pumpkins, in three bays.
  const rx0 = x0 + 0.7, rx1 = x1 - 0.7, rz = counterZ - 1.6, LIT = [0xffb85a, 0xf0821e, 0xb774ff, 0xd9d2ff, 0xf5c84a], DARK = [0x7a2432, 0x5e6a26, 0x4a2e6a, 0x8a4a22];
  for (let bx = rx0, k = 0; bx < rx1 - 0.01; bx += 0.2, k++) v.box(bx, 0, rz - 0.7, Math.min(0.2, rx1 - bx), 2.85, 0.1, k % 2 ? COL.woodDark : shade(COL.woodDark, 0.12));
  for (let b = 0; b <= 3; b++) v.box(rx0 + b * (rx1 - rx0 - 0.1) / 3, 0, rz - 0.62, 0.1, 2.85, 0.64, COL.wood);
  v.box(rx0 - 0.1, 2.85, rz - 0.72, rx1 - rx0 + 0.2, 0.1, 0.8, COL.woodLight);
  for (const y of [0.95, 1.55, 2.15]) {
    v.box(rx0, y, rz - 0.62, rx1 - rx0, 0.06, 0.62, COL.woodLight);
    v.box(rx0, y + 0.06, rz - 0.03, rx1 - rx0, 0.04, 0.03, COL.woodDark);
    for (let b = 0; b < 3; b++) {
      const e = rx0 + (b + 1) * (rx1 - rx0 - 0.1) / 3;
      for (let px = rx0 + b * (rx1 - rx0 - 0.1) / 3 + 0.16; px < e - 0.3;) {
        if (r() < 0.18) { gourd(v, px + 0.15, y + 0.06, rz - 0.3, 0.28, COL.produce[(r() * 4) | 0]); px += 0.38; continue; }
        const kind = ["jar", "jar", "squat", "stopper", "bottle"][(r() * 5) | 0], lit = r() < 0.6;
        const jw = kind === "bottle" ? 0.16 : kind === "squat" ? 0.26 : 0.2 + ((r() * 2) | 0) * 0.04, h = kind === "squat" ? 0.2 + r() * 0.04 : kind === "bottle" ? 0.34 + r() * 0.08 : 0.24 + r() * 0.1;
        jar(v, r, px, y + 0.06, rz - 0.28, jw, h, lit ? LIT[(r() * 5) | 0] : DARK[(r() * 4) | 0], lit, kind);
        px += jw + 0.06 + r() * 0.05;
      }
    }
  }
  // The counter: a panelled front, each panel carved with a pumpkin or a moon, under a thick top.
  v.box(x0 + 0.6, 0, counterZ - 0.9, w - 1.2, 1.15, 0.85, COL.wood);
  const C = new Face(78, 11, B);
  C.paint(0, 0, 78, 11, (i, j) => {
    const s = i % 15, ch = (Math.floor(i / 15) % 2 ? MOON5 : PUMPKIN5)[7 - j]?.[s - 6];
    if (j < 2) return [shade(COL.woodDark, 0.15), 0.04];
    if (s < 3 || j === 2 || j > 8) return [hash(i, Math.floor(j / 3) + (s < 3 ? 0 : i >> 3), 31) < 0.2 ? tint(COL.wood, 0.08) : COL.wood, 0.03];
    if (s === 3 || s === 14 || j === 3 || j === 8) return [shade(COL.wood, 0.28), 0.015];
    return carve[ch] ? [carve[ch][0], 0.06] : [tint(COL.wood, 0.1), 0.045];
  });
  C.build(facing(v, x0 + 0.6, 0, counterZ, 0.05));
  v.box(x0 + 0.55, 1.08, counterZ - 0.05, w - 1.1, 0.07, 0.1, COL.timber);
  // Its top: four boards, each butt-jointed once, seams between them and a pale worn nosing along the front.
  for (let k = 0; k < 4; k++) {
    const bz = counterZ - 1.0 + k * 0.275, joint = x0 + 0.5 + (0.2 + r() * 0.6) * (w - 1);
    for (const [a, b] of [[x0 + 0.5, joint], [joint, x1 - 0.5]]) v.box(a, 1.15, bz, b - a - 0.012, 0.15, 0.275, vary(COL.woodLight, 0.05, r));
    v.box(joint - 0.012, 1.15, bz, 0.012, 0.152, 0.275, shade(COL.woodLight, 0.35));
    if (k) v.box(x0 + 0.5, 1.15, bz - 0.006, w - 1, 0.152, 0.012, shade(COL.woodLight, 0.3));
  }
  v.box(x0 + 0.5, 1.276, counterZ + 0.06, w - 1, 0.028, 0.05, tint(COL.woodLight, 0.12));
  v.box(x0 + 0.5, 1.15, counterZ + 0.1, w - 1, 0.04, 0.01, shade(COL.woodLight, 0.25));
  for (let i = 0; i < 5; i++) jackOLantern(v, r, x0 + 1.4 + i * 1.6, counterZ + 0.25, 0.42, null);   // a row of lit pumpkins at its foot
  // On the counter: the brass till (a drawer, stepped rows of keys, the
  // window for the sum with its flag up, a crank), a ledger, a candle, a
  // basket of little pumpkins, and the bell Skyla rings.
  const tx = x - 2.3, tz = counterZ - 0.5, BRASS = 0xd9a35a, DEEP = 0x8a5a26;
  v.box(tx - 0.32, 1.3, tz - 0.22, 0.64, 0.12, 0.46, DEEP);
  v.box(tx - 0.1, 1.33, tz + 0.24, 0.2, 0.05, 0.01, BRASS);
  for (let k = 0; k < 3; k++) {
    v.box(tx - 0.3, 1.42 + k * 0.07, tz - 0.22, 0.6, 0.07, 0.44 - k * 0.12, BRASS);
    for (let i = 0; i < 5; i++) v.box(tx - 0.26 + i * 0.11, 1.49 + k * 0.07, tz + 0.14 - k * 0.12, 0.07, 0.02, 0.06, 0xf0e6d0);
  }
  v.box(tx - 0.22, 1.63, tz - 0.22, 0.44, 0.2, 0.14, BRASS); v.box(tx - 0.16, 1.68, tz - 0.08, 0.32, 0.1, 0.01, 0x2a1a12);
  v.box(tx - 0.1, 1.71, tz - 0.07, 0.2, 0.04, 0.01, 0xf0e6d0);
  v.box(tx - 0.05, 1.83, tz - 0.17, 0.1, 0.1, 0.02, 0xe8dcc0); v.box(tx - 0.25, 1.83, tz - 0.2, 0.5, 0.03, 0.12, DEEP);
  v.box(tx + 0.3, 1.5, tz - 0.04, 0.08, 0.06, 0.06, DEEP); v.box(tx + 0.36, 1.5, tz - 0.03, 0.03, 0.2, 0.03, DEEP);
  for (const [dx, c] of [[-0.14, 0xefe4cc], [0.01, 0xe8dcc0]]) v.box(x - 1.2 + dx, 1.3, counterZ - 0.4, 0.15, 0.025, 0.24, c);
  for (let k = 0; k < 3; k++) v.box(x - 1.32, 1.326, counterZ - 0.32 + k * 0.06, 0.1, 0.003, 0.012, 0x6a5a4a);
  v.box(x - 3.6, 1.3, counterZ - 0.4, 0.16, 0.03, 0.16, BRASS); v.box(x - 3.56, 1.33, counterZ - 0.36, 0.08, 0.2, 0.08, 0xe8dcc8);
  v.box(x - 3.54, 1.53, counterZ - 0.34, 0.04, 0.07, 0.04, 0xffd36a, true);
  v.box(x + 3.2, 1.3, counterZ - 0.5, 0.56, 0.16, 0.36, 0x9a6a3a); v.box(x + 3.2, 1.46, counterZ - 0.5, 0.56, 0.03, 0.36, 0x7a4a26);
  gourd(v, x + 3.35, 1.42, counterZ - 0.33, 0.22, 0xf0821e); gourd(v, x + 3.6, 1.42, counterZ - 0.3, 0.2, 0xe8b23a);
  const bx = x + 2.52, bz = counterZ - 0.48;
  [[0.26, 0.03, 0x6a4a2a], [0.2, 0.05, BRASS], [0.15, 0.04, BRASS], [0.09, 0.03, tint(BRASS, 0.2)], [0.03, 0.05, DEEP]].reduce((y, [s, h, c]) => (v.block(bx, y, bz, s, h, s, c), y + h), 1.3);
  // Stock stays against the shop walls, leaving the whole eastbound road open.
  // The little chalkboard joins the west display; the banner uses an awning
  // post instead of a separate mast on the public corner.
  produceCrate(v, r, x0 - 1.1, counterZ + 0.3); produceCrate(v, r, x0 - 0.8, counterZ + 1.3, 0.9);
  produceCrate(v, r, x1 + 0.6, z); cask(v, r, x1 + 0.6, z - 1.5);
  chalkboard(v, x0 - 1.1, counterZ - 1.2);
  banner(v, x1 - 0.175, counterZ - 0.35, true);
  // Dressed for the harvest: leaves up both bargeboards, two lanterns hung under the awning, and casks at its feet.
  for (let j = 1; j < 22; j += 3) for (const side of [-1, 1]) v.plant("garland", x + side * ((48 - 1.07 * j) * B - .02), z0 + .62, { y: 4.62 + j * B, size: .62 + (j % 2) * .1, shape: j % 3, turn: side * -.55, light: .5, warm: .4 });
  for (const dx of [-3.1, 3.1]) { v.block(x + dx, 3.42, counterZ - .52, .03, .5, .03, COL.iron); lantern(v, x + dx, 2.62, counterZ - .52, [], false); }
  for (const [px, pz, k] of [[x0 - .75, counterZ - .9, 0], [x1 + .75, counterZ - 2, 1]]) { cask(v, r, px, pz); v.plant(k ? "blooming" : "bush", px, pz - .85, { size: .62, shape: k, ramp: k ? "green" : "crimson", light: .5 }); }
  return { lights: [{ x: x - 2, y: 3, z: counterZ - 1.5 }, { x: x + 2.4, y: 3, z: counterZ - 1.5 }] };
}

// Shared picket detail for the original boundary and purchased land: stout capped posts on stone every couple of
// paces, two heavy rails, and pickets between them, cut to a point, none quite true, with moss at the foot. Autumn
// leaves wind along it here and there.
export function fenceRun(v, r, ax, az, bx, bz, skip = () => false) {
  const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / .4), ux = (bx - ax) / len, uz = (bz - az) / len, along = !!ux, tones = [0x6d452a, 0x7a5032, 0x623c24, 0x75492c];
  const plank = (x, y, z, l, h, t, c) => v.block(x, y, z, along ? l : t, h, along ? t : l, c);
  for (let i = 0; i <= n; i++) {
    const x = ax + ux * i * .4, z = az + uz * i * .4;
    if (skip(x, z)) continue;
    if (i % 5 === 0 || i === n) {
      v.block(x, 0, z, .42, .12, .42, vary(0x5a5262, .08, r)); v.block(x, .12, z, .3, 1.12, .3, vary(COL.fence, .06, r)); v.block(x, .2, z + (along ? .1 : 0), .16, .96, along ? .12 : .16, COL.fenceLight);
      v.block(x, 1.24, z, .4, .08, .4, 0x7d5433); v.block(x, 1.32, z, .28, .08, .28, COL.fenceLight); v.block(x, 1.4, z, .14, .06, .14, 0x7d5433);
      if (r() < .3) v.block(x + .08, .12, z + .16, .2, .1 + r() * .1, .04, 0x4a5a2a);
      if (r() < .26 && i < n - 5 && !skip(x + ux * 2, z + uz * 2)) garland(v, r, x + ux * .1, z + uz * .1 + (along ? .1 : 0), x + ux * 1.9, z + uz * 1.9 + (along ? .1 : 0), 1.12, .95);
    } else {
      const h = .86 + (i % 2) * .07 + (r() - .5) * .08, c = vary(tones[(r() * 4) | 0], .08, r), off = (r() - .5) * .05;
      plank(x + ux * off, .06, z + uz * off, .19, h, .08, c); plank(x + ux * off, .06 + h, z + uz * off, .11, .08, .08, vary(c, .05, r));
      if (r() < .12) plank(x, .02, z + (along ? .06 : 0), .16, .14, .05, 0x46552a);
    }
    if (i < n && !skip(x + ux * .4, z + uz * .4)) for (const y of [.26, .68]) v.box(Math.min(x, x + ux * .4), y, Math.min(z, z + uz * .4) - (along ? .09 : 0), Math.abs(ux) * .4 + .07, .12, Math.abs(uz) * .4 + .07, y > .5 ? 0x5e3a24 : COL.fence);
  }
}


// A long planter of oak boards, brimming.
function planter(v, r, x, z, w, bloom) {
  v.block(x, 0, z, w, .06, .56, COL.woodDark);
  for (const [y, c] of [[.06, 0x6d452a], [.22, 0x7a5032]]) v.block(x, y, z, w, .15, .6, vary(c, .05, r));
  v.block(x, .37, z, w + .06, .05, .66, 0x8a5e3c); for (const d of [-1, 1]) v.block(x + d * (w / 2 - .06), 0, z, .12, .4, .64, COL.woodDark);
  v.block(x, .36, z, w - .1, .05, .5, 0x2e1f16);
  for (let i = 0, n = Math.round(w / .5); i < n; i++) { const at = x - w / 2 + (i + .5) * w / n; v.plant(i % 2 ? "flowers" : "blooming", at, z + (r() - .5) * .12, { y: .38, size: i % 2 ? 1.25 : .34, shape: bloom, ramp: "green", light: .55 + r() * .2, turn: r() * 6.28 }); }
}
// Straw bales stacked two and one, for the corner by the lane.
function baleStack(v, r, x, z) { bale(v, r, x - .62, z, 1.2); bale(v, r, x + .64, z + .05, 1.2); const high = new Voxels(); bale(high, r, x + .05, z - .02, 1.15); for (const b of high.solid) v.solid.push([b[0], b[1] + .62, ...b.slice(2)]); }

// The farm's front: its fence and gates, lanterns on their posts, and what the crew has set out along it. The
// purchased south field moves the lot down to its own edge (farm-expansion-world.js).
export function farmFront(v, r, f, lights) {
  fenceRun(v, r, -7.6, f, MAP.w - .4, f, (x) => x > 31.2 && x < 34.8 || x > -4.4 && x < -1.6);
  for (const x of [-4.5, -1.5]) lanternPost(v, x, f, lights);
  for (const x of [4, 10, 16, 24, 30.6, 35.4]) lanternPost(v, x, f + .5, lights);
  planter(v, r, 7, f + .62, 2.4, 0); planter(v, r, 20, f + .62, 3, 2); planter(v, r, 27.3, f + .62, 2.2, 1);
  bench(v, 13, f + .85); baleStack(v, r, 37.6, f + 1.1); cask(v, r, 1.6, f + .75); produceCrate(v, r, 2.7, f + .8, 1.1);
  for (const [x, s, c] of [[11.4, .5, 0xf0821e], [11.95, .34, 0xd9d2ff], [18, .42, 0xe8b23a], [22.1, .5, 0xf0821e], [29.2, .4, 0x9d55e6], [36, .46, 0xf0821e], [36.35, .3, 0xd9d2ff]]) pumpkinBlock(v, x, 0, f + .75 + (s < .4 ? .3 : 0), s, c, r);
  for (const [x, s, k] of [[-6.4, 1, 0], [.2, .9, 2], [5, .8, 3], [9.4, 1, 1], [15, .85, 3], [17.2, 1.05, 0], [23.6, .95, 2], [25.4, .8, 0], [29.6, 1.05, 1], [39.4, 1, 3]]) bush(v, r, x, f + 1.9 + r() * .5, s, k);
  undergrowth(v, r, { x0: -7.4, x1: 41, z0: f + 1.5, z1: f + 6.4 }, (x, z, gap) => Math.abs(x - 33) < 1.4 + gap || Math.abs(x + 3) < 1.3 + gap, { bushes: .55 });
  for (let i = 0; i < 170; i++) { const x = -7 + r() * 47, z = f - 1.6 + r() * 5; fallenLeaf(v, r, x, z); }
}

// Wooden picket fences round the sides, and across the back to the arch.
function fence(v, r, lights) {
  const run = (...args) => fenceRun(v, r, ...args), f = 24.6 + DROP;
  run(-7.6, 2.9, -7.6, f);
  run(-7.6, 2.9, 1, 2.9);
  run(39.6, 12.4, 39.6, f, (x, z) => nearPath(x, z, 1.2));
  run(11.2, 2.9, 27.4, 2.9, (x) => x > ARCH.x - 1.6 && x < ARCH.x + 1.6);
  for (const z of [14, 20]) lanternPost(v, -6.9, z + DROP, lights);
  for (const z of [16, 21.6]) lanternPost(v, 39.1, z + DROP, lights);
}

// The leafy arch over the back gate, with lanterns on its posts.
function arch(v, r, lights) {
  const { x, z } = ARCH;
  for (const dx of [-1.5, 1.5]) {
    v.block(x + dx, 0, z, .56, .2, .56, 0x5a5262); v.block(x + dx, .2, z, .44, .12, .44, 0x6b6272); v.block(x + dx, .32, z, .32, 2.3, .32, COL.fence); v.block(x + dx, .4, z + .1, .16, 2.1, .14, COL.fenceLight);
    lantern(v, x + dx, 2.9, z + .55, lights, dx < 0); v.block(x + dx, 2.62, z + .3, .1, .1, .6, COL.iron);
    v.plant("ivy", x + dx * 1.02, z + .17, { size: .62, shape: dx < 0 ? 0 : 2, ramp: "crimson", light: .5 });
  }
  v.plant("arch", x, z, { light: .55, warm: .4 });
}

// String lights draped along the back fence either side of the arch.
function stringLights(v) {
  for (const [ax, bx] of [[11.2, 18.4], [21.6, 27.4]]) for (let x = ax; x < bx; x += 1.6) {
    for (let t = 0.05; t < 1; t += 0.12) {
      const px = x + t * 1.6, y = 1.55 - Math.sin(t * Math.PI) * 0.35;
      if (px > bx) break;
      v.block(px, y + 0.14, 2.9, 0.06, 0.04, 0.06, COL.iron);
      v.block(px, y, 2.9, 0.13, 0.15, 0.13, [0xffa63c, 0xffc65c, 0xff8630, 0xb87cff][Math.round(px * 3) % 4], true);
    }
  }
}

// Builds every static voxel and returns the scene group plus the light points
// the renderer turns into warm lamps.
export function buildWorld() {
  const r = seeded(20261017), v = new Voxels(), front = new Voxels(), patch = new Voxels(), lights = [], serviceTrees = [];
  // Trees crowd every edge, the greatest at the corners to frame the farm, leaving the arch open onto the lake.
  for (const [x, z, s, k] of [
    [-8.9, 1.2, 1.35, 0], [2.6, 0.1, 1.05, 1], [10.4, 0.6, 1.1, 0], [13.6, 1.1, .95, 2], [16.2, 0.5, 0.8, 1],
    [23.8, 0.5, 0.85, 0], [26.5, .9, 1.0, 2], [29.4, 0.3, 0.9, 1], [36.4, 0.2, 1.15, 0], [40, 1.6, 1.2, 1],
    [-9.2, 6.8, 1.15, 1], [-9, 11.5 + DROP, 0.95, 0], [-9.3, 16.4 + DROP, 1.2, 2], [-9, 21.8 + DROP, 1, 1], [-9.2, 26 + DROP, 1.35, 0],
    [42.2, 24 + DROP, 1.3, 0],
    // The lantern-road forecourt stays clear of the former east-edge crowns.
    [42.8, 21.4, 1.05, 2], [45.4, 12.6, 1.15, 0], [40.6, 8, 1.0, 1], [6.8, .8, 0.75, 2],
    [-8.6, 10, 0.8, 2],                                                                    // filling the west edge the yard grew into
    [-13.2, 4.2, 1.25, 1], [-13.8, 11.8, 1.1, 2], [-13.6, 18.4, 1.15, 0], [-13, 25.4, 1.05, 1], [-13.4, 31.4, 1.3, 2],   // and a second row beyond it
    [47, 17.4, 1.2, 1], [48.4, 23.2, 1.1, 0], [47.2, 29.2, 1.25, 2], [51.4, 13, 1.15, 2], [45.6, 2.2, 1.1, 0], [49.8, 1.2, 1.2, 2], [54, 2.6, 1.15, 1],
  ]) {
    const service = (x === 40 && z === 1.6) || (x === 40.6 && z === 8), at = x === 40.6 && z === 8 ? 3.8 : z;
    tree(v, r, x, at, s, k);
    // Buying the service plot takes away the two trees that stood on it, and nothing beside them.
    if (service) serviceTrees.push({ x, z: at });
  }
  tree(front, r, 4.4, 27.2 + DROP, 1.1, 2); tree(front, r, 37.8, 27.4 + DROP, 1.1, 1);   // these two stand where the field will grow
  for (const [x, z, s] of [[-15.4, 7.8, 1], [-11.4, 21.6, .9], [-15, 28.6, 1.1], [43.8, 32.6, 1], [50.6, 26.2, 1.1], [44.4, 15.6, .8], [53, 8.9, 1]]) { v.plant("pine", x, z, { size: s, shape: (r() * 2) | 0, ramp: "pine", light: .4 + r() * .3 }); v.mark("shade", x, s, z); }
  // Low growth knits the trees' feet together along both sides and the lake's bank, plum and rust among the green.
  for (const [x, z, s, k] of [[-9.6, 4.6, 1, 0], [-8.7, 8.4, .8, 2], [-10.8, 13.2, 1.1, 1], [-9.2, 17.6, .9, 0], [-11, 23, 1, 2], [-9, 27.6, .9, 3], [40.8, 19.8, 1, 2], [41.6, 28.6, 1.1, 3], [44.6, 18.6, .9, 0], [45.4, 25.4, 1, 1], [43.6, 10.6, .9, 3], [47.4, 10, 1, 0]]) bush(v, r, x, z, s, k);
  const road = (x, z, gap) => z > 4.9 - gap && z < 8.8 + gap;
  undergrowth(v, r, { x0: -15.6, x1: -8.2, z0: -.6, z1: 34 }, () => false);
  undergrowth(v, r, { x0: 40.4, x1: 53, z0: -.6, z1: 35 }, road, { bushes: .9, tufts: .8 });
  undergrowth(v, r, { x0: -7.4, x1: 39.6, z0: -.7, z1: 2.3 }, (x, z, gap) => Math.abs(x - ARCH.x) < 1.3 + gap || x > 37.6 && x < 40, { bushes: .9, tufts: 1.3 });
  undergrowth(v, r, { x0: -15.8, x1: -7.7, z0: 33.4, z1: 40.4 }, () => false, { bushes: 1.1 }); undergrowth(v, r, { x0: 39.8, x1: 55.4, z0: 34, z1: 40.4 }, () => false, { bushes: 1.1 });
  for (const [x, z, s, k] of [[-12.4, 37.8, 1.2, 0], [-15.2, 35.2, 1.05, 1], [43.6, 38.2, 1.2, 1], [48.6, 36.4, 1.1, 0], [53.2, 38.6, 1.15, 2]]) tree(v, r, x, z, s, k);
  const home = { door: { x: 6.5, y: 1.3, z: 9.5 } };
  bigPumpkinStage(v, r);
  patchBorder(patch, r);
  const stall = shop(v, r, lights);
  // Every lantern marks its own light where it hangs (`v.mark`); only the shop's front is told apart.
  farmFront(front, r, 24.6 + DROP, []); fence(v, r, []);
  arch(v, r, []);
  stringLights(v);
  // Urns line the private way in from the arch, deliberately distinct from the maze gate.
  for (const [z, ramp] of [[4.6, "green"], [6.2, "crimson"], [7.8, "green"]]) for (const x of [18.05, 21.95]) urn(v, r, x, z, ramp);
  for (const [x, z] of [[29.14, 18.2 + DROP], [33.4, 13.2 + DROP], [35.3, 14.2], [10.8, 9.4]]) lanternPost(v, x, z, []);
  // Lamps along the lantern walk, between the buildings and the patch.
  for (const x of [16, 25]) lanternPost(v, x, 9.7, []);
  // Props round the yard: crates along the back fence, hay and a bench by the front, pumpkins everywhere.
  for (const x of [12.9, 14.3, 15.7, 24.5]) produceCrate(v, r, x, 3.8, 1.2);
  cask(v, r, 17, 3.8); cask(v, r, 23.3, 3.8); cask(v, r, 25.8, 3.9);
  well(v, r); harvestCart(v, r); scarecrow(v, r); barrow(v, r); fireRing(v, r);
  bale(v, r, 4.6, 25.8, 1.3); bale(v, r, 36.4, 23.2 + DROP, 1.4); bale(v, r, 37.6, 25.9, 1.1);
  bench(front, 26.6, 23.6 + DROP); produceCrate(v, r, 37.2, 18.8 + DROP); produceCrate(v, r, 2.6, 23.2 + DROP, 0.95);
  for (const [x, z] of [[2.4, 17.6], [35.2, 16], [11.6, 23.4], [21.2, 23.6]].map(([x, z]) => [x, z + DROP])) jackOLantern(z > 23 + DROP ? front : v, r, x, z, 0.6, null);
  for (const [x, z, c] of [[3.4, 18.4 + DROP, 0xd9d2ff], [27.8, 22.5 + DROP, 0x9d55e6], [26.8, 5.5, 0xf0821e], [5.7, 26.1, 0xf0821e]]) pumpkinBlock(v, x, 0, z, 0.55, c, r);
  for (const [x, z] of [[2.2, 12.4 + DROP], [12.4, 23.8 + DROP], [19, 23.8 + DROP], [30, 21 + DROP], [38, 16.6 + DROP], [11.8, 4.2], [28, 4.4], [3.2, 9.4]]) flowers(z > 23 + DROP ? front : v, r, x, z);
  // Leaves the wind has left about the yard, thickest along its edges and never on the patch.
  for (let i = 0; i < 3400; i++) { const x = -7.4 + r() * 47, z = 3 + r() * 24.4; if (r() > leafDrift(x, z) * .62 || inFarmPatch(x, z, 4) || Math.hypot(x - BIG_PUMPKIN.x, z - BIG_PUMPKIN.z) < 3.4 || x > 3 && x < 10 && z < 9.4 || x > 27.6 && x < 36.6 && z < 9) continue; fallenLeaf(v, r, x, z); }
  const group = v.build({ detailShadows: false }), frontBoundary = front.build(), patchBoundary = patch.build(); frontBoundary.name = "Original farm front"; patchBoundary.name = "Original patch rim"; group.add(frontBoundary, patchBoundary);
  const terrain = yardGround(); group.add(terrain, outskirts());
  return { group, serviceTrees, ground: terrain, frontBoundary, patchBoundary, lights: [...lights, ...stall.lights], door: home.door };
}

// Signs carry their lettering on a canvas texture, in the game's display font.
export function signBoard(text, sub, width) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 320;
  const c = canvas.getContext("2d");
  c.fillStyle = "#32231f"; c.fillRect(0, 0, 1024, 320);
  c.strokeStyle = "#bc8b51"; c.lineWidth = 8; c.strokeRect(13, 13, 998, 294);
  c.strokeStyle = "#17131c"; c.lineWidth = 5; c.strokeRect(25, 25, 974, 270);
  c.textAlign = "center"; c.textBaseline = "middle";
  const lettering = (value, y, maxSize, colour) => {
    let size = maxSize;
    do { c.font = `700 ${size}px Georgia, serif`; if (c.measureText(value).width <= 920) break; size -= 2; } while (size > 28);
    c.lineWidth = 5; c.strokeStyle = "#17101b"; c.strokeText(value, 512, y); c.fillStyle = colour; c.fillText(value, 512, y);
  };
  lettering(text, sub ? 122 : 160, 118, "#fff1ce");
  if (sub) lettering(sub.toUpperCase(), 238, 52, "#f4d39e");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(width, width * 160 / 512, 0.12), [
    new THREE.MeshStandardMaterial({ color: 0x3b2618 }), new THREE.MeshStandardMaterial({ color: 0x3b2618 }),
    new THREE.MeshStandardMaterial({ color: 0x3b2618 }), new THREE.MeshStandardMaterial({ color: 0x3b2618 }),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, emissive: 0xffd9a8, emissiveMap: texture, emissiveIntensity: .3 }), new THREE.MeshStandardMaterial({ color: 0x3b2618 }),   // readable by night
  ]);
  board.castShadow = true;
  return board;
}
// Stands a sign on two dark posts that reach the ground from its height, so
// it reads as planted rather than floating. Returns the board.
export function postSign(board, height) {
  if (!board?.geometry?.parameters) return board;
  const w = board.geometry.parameters.width, h = board.geometry.parameters.height, mat = new THREE.MeshStandardMaterial({ color: 0x1c1418, roughness: .9 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.16, height + h / 2, .16), mat);
    post.position.set(side * (w / 2 - .3), -(height + h / 2) / 2 + h / 2, -.1); post.castShadow = true; board.add(post);
  }
  board.position.y = height;
  return board;
}
