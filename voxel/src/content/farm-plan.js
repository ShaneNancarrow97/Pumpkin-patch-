// The farm's ground plan. Cobbles where people trade: Market Row, from the barn past the Hollow House to Skyla's
// counter and on to the village road, with a forecourt before each door. Flags where they stroll: the lanes from the
// gates, the walk to the lake, the ring about the great pumpkin, a front walk that closes the round. Beds and a pond
// where nobody walks, and mown lawn for all the rest. The ground (world.js), the stones that edge it (farm-garden.js)
// and whoever walks it (player-control.js, farm-ways.js) all read this one plan. World units, as farm-layout.js.
import { pathDistance } from "./festival-meadow.js";
import { DROP, GATE_Z, BIG_PUMPKIN, HEDGE_ARCH, PATCH, ROUTE_IN, ROUTE_OUT, inFarmPatch, patchShape } from "./farm-layout.js";

// How far (x, z) lies from a run of points.
export function runDistance(points, x, z) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}
// Below nought inside an oval, and about how far outside it beyond that.
const oval = (x, z, cx, cz, rx, rz) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
// Two edges meeting run into each other over `k`, so no corner of the paving is ever sharp.
const merge = (a, b, k = .5) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

export const BARN = Object.freeze({ x: -2.05, z: 5.1, w: 5.2, d: 4.4, door: [-2.05, 8.1] });
export const MILL = Object.freeze({ x: -6.15, z: 4.75, r: 1.25, hub: 6, sail: 2.4 });
export const POND = Object.freeze({ x: 35.95, z: 16.75, rx: 2.35, rz: 2.35 });
// The kitchen garden: three beds inside a low wattle fence, its wicket on the lane.
export const KITCHEN_BEDS = Object.freeze({ x0: -1.7, x1: 1.9, z0: 12.9, z1: 16.9 });
// A stand of corn along the west fence.
export const CORN = Object.freeze({ x0: -7.1, x1: -5.4, z0: 19, z1: 26.8 });
const RING = Object.freeze({ inner: 1.06, outer: 1.42, rx: 3.2, rz: 2.9 });

export const MARKET_ROW = [[-3, 10.4], [1.4, 10.8], [6.5, 11], [13, 11.15], [20, 11.15], [28, 11.2], [31.7, 11.2]];
const FRONT_IN = 1.55;
export const frontWalk = (front) => [[-3, front - 2.1], [-.6, front - FRONT_IN], [6, front - 1.35], [20, front - 1.2], [28, front - 1.4], [31, front - 1.9], [33, front - 2.6]];
export const LINKS = [
  [[7, 15.6], [7, 11.4]],                                        // the great pumpkin's ring up to the row
  [[3.4, 18.6], [.4, 18.9], [-3, 18.7]],                         // and across to the west lane
  [[10.8, 17.9], [12.2, 17], [13, 16.6]],                        // and to the patch's west gate
  [[27, 16.6], [28.4, 16.9], [30.4, 17.2]],                      // the patch's east gate to the guests' lane
  [[-3, 23.3], [-1, 23.4], [.8, 23.4]], [[5.6, 21.6], [3.2, 23.2], [1.6, 23.6]],   // the well, from the lane and from the ring
  [[32.7, 25], [34.4, 24.1], [36.4, 23.2]],                      // the fire's circle
  [[31, 16.9], [33.4, 16.75]],                                   // the pond's jetty
  [[-7.6, 17], [-3, 17]],                                        // and the hayride's gate, whether or not it is open yet
];

// The paving's two kinds, as distances: below nought is on it. `end`: how far south the lanes run. `front`: where the
// front fence stands. `meadow`: whether Sandy's meadow is ours.
export function cobbles(x, z, { meadow = false } = {}) {
  let d = runDistance(MARKET_ROW, x, z) - 1.18;
  d = merge(d, runDistance(ROUTE_OUT, x, z) - 1.08, .8);                                   // on to the village road
  d = merge(d, oval(x, z, 31.9, 9.6, 5.7, 3.7), .9);                                       // before Skyla's counter
  d = merge(d, oval(x, z, 6.5, 10.3, 4.3, 1.95), .7);                                      // before the Hollow House
  d = merge(d, oval(x, z, -2.7, 9.1, 3.9, 2.1), .7);                                       // the barn's yard
  if (meadow) d = Math.min(d, oval(x, z, 47, 20.4, 4.7, 2.6));                              // round the cocoa counter
  return d;
}
export function flags(x, z, { tier = 0, front = 27.6, end = GATE_Z, meadow = false } = {}) {
  let d = Math.max(Math.abs(x - HEDGE_ARCH.x) - 1.12, z - 11);                              // the walk down from the lake
  d = Math.min(d, runDistance([[-3, end + 1], [-3, 10.4]], x, z) - .98);                    // the west lane
  d = merge(d, runDistance([[33, end + 1], ...ROUTE_IN.slice(1)], x, z) - 1.02);            // the guests' lane
  d = merge(d, runDistance(frontWalk(front), x, z) - .74);
  const ring = Math.hypot((x - BIG_PUMPKIN.x) / RING.rx, (z - BIG_PUMPKIN.z) / RING.rz); d = merge(d, Math.max(RING.inner - ring, ring - RING.outer) * 3);
  for (const run of LINKS) d = merge(d, runDistance(run, x, z) - .72);
  const p = patchShape(tier); d = merge(d, runDistance([[p.x, p.front + p.rz], [p.x, front - 1.2]], x, z) - .8);   // from the patch's front gate
  d = merge(d, oval(x, z, .8, 23.2, 1.9, 1.75)); d = merge(d, oval(x, z, 36.9, 23, 2.35, 1.75));   // about the well and the fire
  if (meadow) d = Math.min(d, pathDistance(x, z) - .95, runDistance([[43.2, 19.4], [42.3, 16.4], [42.2, 12], [43.4, 7.4]], x, z) - .74);   // its lanes, and the way up to the truck
  return d;
}
export const pondDepth = (x, z) => oval(x, z, POND.x, POND.z, POND.rx, POND.rz);

// Beds of turned earth, planted by farm-garden.js: under the back fence, along the barn, and the kitchen garden's three.
export const BEDS = Object.freeze([
  { x0: 11.4, x1: 18.2, z0: 3.1, z1: 4.05, kind: "border" }, { x0: 21.8, x1: 26.8, z0: 3.1, z1: 4.05, kind: "border" },
  { x0: -1.3, x1: 1.5, z0: 13.3, z1: 14.05, kind: "corn" }, { x0: -1.3, x1: 1.5, z0: 14.8, z1: 15.45, kind: "cabbage" }, { x0: -1.3, x1: 1.5, z0: 15.95, z1: 16.6, kind: "tops" },
]);
export const inBed = (x, z, out = 0) => BEDS.some((b) => x > b.x0 - out && x < b.x1 + out && z > b.z0 - out && z < b.z1 + out);

// Where the patch's kerb opens, so nobody has to step over it: at the row, at each owner's side and at the front.
export const patchGates = (tier = 0) => { const p = patchShape(tier); return [{ x: PATCH.x, z: p.back - p.rz, along: "x" }, { x: PATCH.x - 7.33, z: 13.6 + DROP, along: "z" }, { x: PATCH.x + 7.33, z: 13.6 + DROP, along: "z" }, { x: PATCH.x, z: p.front + p.rz, along: "x" }]; };
export const GATE_HALF = .95;
export const atPatchGate = (x, z, tier = 0, half = GATE_HALF) => patchGates(tier).some((g) => (g.along === "x" ? Math.abs(x - g.x) < half && Math.abs(z - g.z) < 1.1 : Math.abs(z - g.z) < half && Math.abs(x - g.x) < 1.1));

// What lies underfoot at (x, z): "soil", "cobbles", "flags", "pond", "bed", "lawn", or null outside the farm's own land.
export function farmSurface(x, z, { tier = 0, front = 27.6, end = GATE_Z, meadow = false } = {}) {
  if (inFarmPatch(x, z, tier)) return "soil";
  if (cobbles(x, z, { meadow }) < 0) return "cobbles";
  if (flags(x, z, { tier, front, end, meadow }) < 0) return "flags";
  if (pondDepth(x, z) < 0) return "pond";
  if (inBed(x, z)) return "bed";
  return x > -7.3 && z > 2.9 && x < (meadow ? 53.4 : 39.4) && z < (x > 39.4 ? 27.6 : front) ? "lawn" : null;
}

// Solid things the plan adds, for whoever walks (player-control.js): boxes, and for the pond two that make an oval.
export const PLAN_SOLIDS = Object.freeze([
  { x: BARN.x, z: BARN.z, w: BARN.w, d: BARN.d }, { x: MILL.x, z: MILL.z, w: MILL.r * 2, d: MILL.r * 2 },
  { x: POND.x, z: POND.z, w: POND.rx * 1.84, d: POND.rz * 1.16 }, { x: POND.x, z: POND.z, w: POND.rx * 1.16, d: POND.rz * 1.84 },
  { x: (CORN.x0 + CORN.x1) / 2, z: (CORN.z0 + CORN.z1) / 2, w: CORN.x1 - CORN.x0, d: CORN.z1 - CORN.z0 },
  { x: (KITCHEN_BEDS.x0 + KITCHEN_BEDS.x1) / 2, z: (KITCHEN_BEDS.z0 + KITCHEN_BEDS.z1) / 2, w: KITCHEN_BEDS.x1 - KITCHEN_BEDS.x0, d: KITCHEN_BEDS.z1 - KITCHEN_BEDS.z0 },
]);
