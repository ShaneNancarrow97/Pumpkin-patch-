// What stands and grows between the farm's streets (content/farm-plan.js says where): the pond and its jetty, the
// kitchen garden in its wattle, flower borders, strings of lights along Market Row, the posts at the patch's gates,
// corn by the west lane. The barn and the mill that go with them are in farm-barn.js.
import { vary } from "./voxels.js";
import { COL, lantern, fallenLeaf } from "./world.js";
import { POND, KITCHEN_BEDS, BEDS, GATE_HALF, patchGates, runDistance } from "./content/farm-plan.js";
import { ROUTE_IN, ROUTE_OUT } from "./content/farm-layout.js";

const pick = (list, r) => list[(r() * list.length) | 0], STONE = [0x8b8095, 0x7d7388, 0x9a8ea2, 0x6d6478, 0x8f8498], OAK = [0x7a5032, 0x6d452a, 0x845a38];
const BULBS = [0xffa63c, 0xffd06a, 0xff8630, 0xb87cff];
const plant = (v, r, kind, x, z, o = {}) => v.plant(kind, x, z, { shape: (r() * 6) | 0, turn: r() * 6.28, light: .45 + r() * .2, warm: r() * .5, ...o });

// Water with a stone lip, lilies, reeds where it is quiet, and a jetty with a lamp for whoever comes to look in.
export function pond(v, r) {
  const { x, z, rx, rz } = POND, jetty = Math.PI;
  for (const [out, tall, deep] of [[.16, .15, .36], [-.12, .02, .2]]) for (let a = r() * .2, end = a + 6.24; a < end;) {
    const long = (out > 0 ? .4 : .3) + r() * .28, R = Math.hypot(Math.sin(a) * (rx + out), Math.cos(a) * (rz + out)), m = a + long / R / 2; a += long / R + .03;
    if (Math.abs(Math.atan2(Math.sin(m - jetty), Math.cos(m - jetty))) < .27) continue;
    const h = tall + r() * .09, tx = -Math.sin(m) * rx, tz = Math.cos(m) * rz; v.slab(x + Math.cos(m) * (rx + out), h / 2 - .05, z + Math.sin(m) * (rz + out), long, h + .1, deep + r() * .1, vary(pick(STONE, r), .07, r), { yaw: Math.atan2(-tz, tx), pitch: (r() - .5) * .12, whole: true });
    if (out > 0 && r() < .3) plant(v, r, r() < .6 ? "tuft" : "flowers", x + Math.cos(m) * (rx + .55), z + Math.sin(m) * (rz + .55), { size: .8 + r() * .4, ramp: "green" });
  }
  for (const [dx, dz, size, shape] of [[.75, -.95, 1.05, 0], [-.45, 1.25, .9, 1], [1.35, .7, .95, 2], [-.7, -1.35, .78, 0], [.6, 1.6, .7, 2]]) plant(v, r, "lily", x + dx, z + dz, { y: -.07, size, shape, ramp: "green", light: .6 });
  for (const [dx, dz, size] of [[1.62, -1.5, 1.05], [1.98, -1, .85], [1.16, -1.95, .9], [1.75, 1.5, .95], [1.35, 1.9, .78], [-1.3, -1.9, .74], [2.12, -.4, .7]]) plant(v, r, "reeds", x + dx, z + dz, { y: -.14, size, ramp: size > .85 ? "straw" : "green" });
  const x0 = x - rx - .62, long = 1.85; for (let i = 0; i < 8; i++) v.slab(x0 + (i + .5) * long / 8, .17 + r() * .012, z, long / 8 - .025, .07, 1.02 + r() * .06, vary(pick(OAK, r), .08, r), { yaw: (r() - .5) * .04, whole: true });
  for (const s of [-1, 1]) { v.block(x0 + long / 2, .04, z + s * .4, long, .1, .1, COL.woodDark); for (const t of [.42, 1]) v.block(x0 + long * t - .08, -.24, z + s * .5, .13, t === 1 && s < 0 ? 1.06 : .56, .13, COL.fence); }
  lantern(v, x0 + long - .08, .82, z - .5, [], false);
}

// A run of woven withies between short stakes, in and out by turns.
function wattle(v, r, ax, az, bx, bz) {
  const long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / .56)), along = Math.abs(bx - ax) > Math.abs(bz - az), step = long / n;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; v.block(x, 0, z, .1, .6 + r() * .1, .1, vary(0x5a3d28, .08, r));
    if (i < n) for (let k = 0; k < 4; k++) { const m = (i + .5) / n, off = (i + k) % 2 ? .045 : -.045, c = vary(pick([0x9a7648, 0x86643c, 0xab8856], r), .07, r); v.block(ax + (bx - ax) * m + (along ? 0 : off), .08 + k * .115, az + (bz - az) * m + (along ? off : 0), along ? step + .03 : .05, .1, along ? .05 : step + .03, c); }
  }
}
// Three board-edged beds in a wattle fence with its wicket on the lane: corn at the back, cabbages, carrots.
export function kitchenGarden(v, r) {
  const { x0, x1, z0, z1 } = KITCHEN_BEDS, gate = [z0 + 1.55, z0 + 2.5];
  wattle(v, r, x0, z0, x1, z0); wattle(v, r, x1, z0, x1, z1); wattle(v, r, x0, z1, x1, z1); wattle(v, r, x0, z0, x0, gate[0]); wattle(v, r, x0, gate[1], x0, z1);
  for (const z of gate) { v.block(x0, 0, z, .16, .92, .16, COL.fence); v.block(x0, .92, z, .22, .06, .22, COL.woodLight); }
  for (const b of BEDS.filter((b) => b.kind !== "border")) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
    v.block(x, 0, z, w - .06, .12, d - .06, 0x4a2c1e); for (let k = 0; k < 2; k++) v.block(x, .12, z - d * .22 + k * d * .44, w - .2, .035, .14, 0x5c3a28);
    for (const s of [-1, 1]) { v.block(x, 0, z + s * d / 2, w + .08, .17, .07, vary(pick(OAK, r), .05, r)); v.block(x + s * w / 2, 0, z, .07, .17, d, vary(pick(OAK, r), .05, r)); }
    const n = b.kind === "corn" ? 5 : b.kind === "cabbage" ? 5 : 8; for (let i = 0; i < n; i++) plant(v, r, b.kind, b.x0 + (i + .5) * w / n + (r() - .5) * .06, z + (b.kind === "tops" ? (i % 2 - .5) * .26 : (r() - .5) * .08), { y: .13, size: b.kind === "corn" ? .62 + r() * .1 : b.kind === "cabbage" ? .74 + r() * .14 : .8 + r() * .2, ramp: b.kind === "cabbage" && i % 3 === 1 ? "plum" : "green", light: .58 });
  }
  // A can and a trug left on the path between.
  const cx = x1 - .5, cz = z0 + 2; v.block(cx, .02, cz, .24, .26, .2, 0x6a8f92); v.block(cx, .28, cz, .16, .04, .14, 0x4a6a6e); v.block(cx + .2, .14, cz, .2, .06, .06, 0x6a8f92); v.block(cx + .3, .18, cz, .08, .1, .1, 0x86acae); v.block(cx - .16, .1, cz, .05, .2, .06, 0x4a6a6e);
}

// Flowers under the back fence, tall ones behind, with a kerb of small stones: whatever is blue, rose and cream, since
// the trees above have all the red there is.
export function borders(v, r) {
  for (const b of BEDS.filter((b) => b.kind === "border")) {
    for (let x = b.x0 + .2, i = 0; x < b.x1; x += .36 + r() * .08, i++) {
      plant(v, r, "spire", x, b.z0 + .22 + r() * .12, { size: 1.15 + r() * .35, ramp: ["azure", "violet", "rose", "cream"][(i * 3 + (r() * 2 | 0)) % 4], light: .6 });
      plant(v, r, i % 3 === 2 ? "star" : "peony", x + .16, b.z0 + .66 + r() * .1, { size: .92 + r() * .25, ramp: ["rose", "cream", "gold", "azure"][(i + (r() * 2 | 0)) % 4], light: .6 });
    }
    for (let x = b.x0; x < b.x1 - .1;) { const w = .26 + r() * .16; v.block(x + w / 2, 0, b.z1 + .02, w - .02, .12 + r() * .05, .17, vary(pick(STONE, r), .07, r)); x += w; }
  }
}
// Drifts at the edges of the lawns: a handful of one colour, thinning outwards.
const DRIFTS = [[34.3, 13.6, "azure", .8], [38.7, 13.6, "rose", .7], [33.4, 20.4, "violet", .8], [38.5, 19.9, "gold", .9], [36.2, 20.2, "azure", .7], [28.9, 13.6, "rose", .8], [28.6, 18.9, "azure", .7], [11.7, 21.8, "violet", .8], [9.6, 13.4, "gold", .7], [4.6, 13.2, "azure", .8],
  [2.9, 21.7, "rose", .7], [-4.6, 13, "gold", .7], [-5.4, 22.2, "azure", .8], [16.6, 5.4, "rose", .8], [24.4, 6.2, "violet", .9], [23.1, 8.4, "rose", .6], [-6.6, 14.9, "rose", .8], [38.4, 25.9, "azure", .7]];
const inLane = (x, z) => Math.min(runDistance(ROUTE_IN, x, z), runDistance(ROUTE_OUT, x, z)) < 1.4;      // where guests walk, and a stem's width more
export function drifts(v, r) {
  for (const [x, z, ramp, reach] of DRIFTS) for (let i = 0, n = Math.round(9 * reach); i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * reach, px = x + Math.cos(a) * d * 1.3, pz = z + Math.sin(a) * d * .8; if (!inLane(px, pz)) plant(v, r, i % 4 === 3 ? "tuft" : ["star", "peony", "star"][i % 3], px, pz, { size: .72 + r() * .35, ramp: i % 4 === 3 ? "green" : ramp, light: .58 }); }
}

// Strings of little lamps from pole to pole along Market Row, slack between them.
export function festoon(v, xs, z, high = 3.2) {
  xs.forEach((x) => { v.block(x, 0, z, .4, .16, .4, 0x6b6272); v.block(x, .16, z, .15, high - .1, .15, COL.fence); v.block(x, .3, z + .05, .07, high - .4, .08, COL.fenceLight); v.block(x, high, z, .24, .07, .24, 0xb18a59); v.block(x, high + .07, z, .12, .16, .12, 0xd9a441); });
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i], n = Math.max(6, Math.round((b - a) / .42)), at = (t) => [a + (b - a) * t, high - .06 - Math.sin(t * Math.PI) * (.2 + (b - a) * .1), z];
    for (let k = 0; k < n; k++) { const p = at(k / n), q = at((k + 1) / n), [mx, my] = at((k + .5) / n); v.slab((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z, Math.hypot(q[0] - p[0], q[1] - p[1]) + .01, .03, .03, 0x2a2230, { roll: Math.atan2(q[1] - p[1], q[0] - p[0]) }); v.block(mx, my - .09, z, .05, .06, .05, 0x2a2230); v.block(mx, my - .22, z, .12, .14, .12, BULBS[(k + i) % 4], true); }
    v.mark("glow", ...at(.5));
  }
}

// Two posts and a lamp on each where the patch's kerb opens, with a worn slab to step over.
export function patchGatePosts(v, r, tier = 0) {
  for (const g of patchGates(tier)) {
    const on = (u, w) => (g.along === "x" ? [g.x + u, g.z + w] : [g.x + w, g.z + u]);
    for (const s of [-1, 1]) { const [x, z] = on(s * (GATE_HALF + .14), 0); v.block(x, 0, z, .44, .2, .44, vary(0x82788e, .05, r)); v.block(x, .2, z, .26, .62, .26, COL.fence); v.block(x, .26, z + .08, .12, .52, .12, COL.fenceLight); v.block(x, .82, z, .38, .07, .38, 0x8a5e3c); lantern(v, x, .9, z, [], false); }
    for (let k = -1; k <= 1; k++) { const [x, z] = on(k * .56, (r() - .5) * .08), long = .5 + r() * .04; v.block(x, 0, z, g.along === "x" ? long : .46, .055, g.along === "x" ? .46 : long, vary(pick(STONE, r), .06, r)); }
  }
}

// Corn between the west lane and its fence, with gourds left at its feet.
export function cornRows(v, r, rows, z0, z1) {
  for (const x of rows) for (let z = z0; z < z1; z += .72) plant(v, r, "corn", x + (r() - .5) * .16, z + (r() - .5) * .2, { size: .86 + r() * .2, ramp: r() < .3 ? "straw" : "green", light: .5 });
  for (let i = 0; i < 7; i++) fallenLeaf(v, r, rows[0] + r() * 2, z0 + r() * (z1 - z0));
}

// A bench of two halves of a log, turned to face `yaw`.
export function logSeat(v, r, x, z, yaw, long = 1.5) {
  const c = Math.cos(yaw), s = Math.sin(yaw); for (const d of [-1, 1]) v.slab(x + c * d * long * .32, .13, z - s * d * long * .32, .22, .26, .34, 0x4a3024, { yaw, whole: true });
  v.slab(x, .33, z, long, .15, .4, vary(0xa87e50, .05, r), { yaw, whole: true }); v.slab(x, .25, z, long + .04, .08, .44, 0x4e3428, { yaw, whole: true });
}

