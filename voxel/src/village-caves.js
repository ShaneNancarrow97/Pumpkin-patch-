// The three caves under the Copse, one hall below another: the Lantern Steps (violet amethyst, warm lamps, a rope down a
// worn flight), the Drowned Workings (ember garnet, a flooded floor, a mine's rails and props) and the Root Cathedral (pale
// opal, the Moth Tree's own roots holding up the roof round a ring of moonstones). All three share their walls, piers and
// ways out (village-expansion-spatial.js), so what stands here is what the walker and the camera go round.
// Written in design units, x east, z the way in, y up; scaled by K.
import * as THREE from "three";
import { PLAN_SCALE as K } from "./content/village.js";
import { paintPlates } from "./content/village-paving.js";
import { GardenVoxels, seeded, vary } from "./voxels.js";
import { strut } from "./village-roofs.js";
import { lantern, shade, cartWheel } from "./village-models.js";
import { boulder, rockFace } from "./village-marsh.js";
import { villagePavingMaterial } from "./village-ground-shader.js";
import { createVillageWaterMaterial } from "./village-water-material.js";
import { waterGrid } from "./village-water.js";
import { CAVE_COLUMNS, CAVE_IDS, CAVE_ROOMS, caveGroundAt } from "./village-expansion-spatial.js";

const TAU = Math.PI * 2, pick = (list, r) => list[(r() * list.length) | 0], OAK = [0x5a4034, 0x4c352d, 0x67493a], IRON = 0x2b2630, BRASS = 0xc9973f, CORD = 0xb99b6a;
const board = (f, x, y, z, w, h, d, c, o = {}) => f.slab(x, y, z, w, h, d, c, { ...o, whole: true });
// Each cave's stone, crystal and lamps, and the air it is seen through.
export const CAVE_LOOK = Object.freeze({
  "cave-shallows": { rock: [0x5b4c6c, 0x6a5980, 0x4c3f5d, 0x776690, 0x5f5074], floor: [0x7c6d8c, 0x8b7b9b, 0x6d5f7d, 0x9787a6, 0x80728c], grout: [[52, 42, 62], [50, 62, 52]], gem: [0x9a4dff, 0xb56bff, 0x7a3ae0], lamp: 0xffb24a, cap: "wisp", fog: 0x1b1129, air: .013, sky: 0xa79bd8, earth: 0x4a3550, hemi: .62 },
  "cave-workings": { rock: [0x44545f, 0x51646f, 0x384751, 0x5f737e, 0x4a5b66], floor: [0x5d6f77, 0x6b7e86, 0x505f68, 0x778b92, 0x62747b], grout: [[34, 44, 50], [40, 58, 50]], gem: [0xff4a26, 0xff6a35, 0xd8321f], lamp: 0x9fe6ea, cap: "moonleaf", fog: 0x0b1a22, air: .015, sky: 0x86b4c8, earth: 0x2e3a42, hemi: .58 },
  "cave-cathedral": { rock: [0x54455f, 0x62526f, 0x463a50, 0x705f80, 0x594a66], floor: [0x776a80, 0x867990, 0x685c72, 0x94869c, 0x7c6f84], grout: [[46, 38, 52], [44, 62, 56]], gem: [0x4fe0d6, 0x86f2ea, 0x37b9c8], lamp: 0xd2b4ff, cap: "moonleaf", fog: 0x140f24, air: .012, sky: 0x9fb2dc, earth: 0x3f3350, hemi: .64 },
});
const level = (id) => CAVE_IDS.indexOf(id), slope = (z) => -Math.min(1, Math.max(0, z / 12)) * 6;
// How far inside the rock a point lies (design units; less than none beyond it), and the walls all round the hall.
const inside = (x, z) => Math.max(...CAVE_ROOMS.map((b) => Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z)));
const WALLS = [[-4, -4, -2.2, -4], [2.2, -4, 4, -4], [4, -4, 4, 3], [4, 3, 14, 3], [14, 3, 14, 13], [14, 13, 15, 13], [15, 13, 15, 39], [15, 39, 17, 39], [17, 39, 17, 55], [17, 55, -17, 55], [-17, 55, -17, 39], [-17, 39, -15, 39], [-15, 39, -15, 13], [-15, 13, -14, 13], [-14, 13, -14, 3], [-14, 3, -4, 3], [-4, 3, -4, -4]];

// A cluster of cut crystal growing out of a broken base. Leans the way (nx, nz) does, away from what it grows on.
export function crystals(v, x, y, z, k, colours, r, { nx = 0, nz = 0, n = 7 } = {}) {
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + r(); board(v, x + Math.sin(a) * .26 * k, y + .06 * k, z + Math.cos(a) * .26 * k, .42 * k, .26 * k, .36 * k, vary(0x3b3148, .16, r), { yaw: a, pitch: (r() - .5) * .5, roll: (r() - .5) * .5 }); }
  for (let i = 0; i < n; i++) {
    const a = i ? i / (n - 1) * TAU + (r() - .5) * .7 : r() * TAU, out = i ? .3 + r() * .5 : .06 + r() * .1, dx = Math.sin(a) * out + nx * .55, dz = Math.cos(a) * out + nz * .55, lean = Math.min(1.15, Math.hypot(dx, dz)), yaw = Math.atan2(dx, dz), h = (i ? .5 + r() * .62 : 1.3 + r() * .4) * k, w = (i ? .17 + r() * .12 : .34) * k;
    const s = Math.sin(lean), c = Math.cos(lean), foot = i ? .17 * k : 0; v.slab(x + Math.sin(a) * foot + Math.sin(yaw) * s * h * .46, y + c * h * .46, z + Math.cos(a) * foot + Math.cos(yaw) * s * h * .46, w, h, w, vary(pick(colours, r), .1, r), { yaw, pitch: lean, gem: true });
  }
}
// The ore in a seam: a boulder split by what it holds. Sits on y 0 about its own middle.
export function buildExpansionOre(v, area, seed = 1) {
  const look = CAVE_LOOK[area] ?? CAVE_LOOK["cave-shallows"], r = seeded(seed), turn = r() * TAU;
  for (let i = 0; i < 9; i++) { const a = turn + i / 9 * TAU, d = i % 3 ? .34 : .2; board(v, Math.sin(a) * d, .13 + (i % 3) * .07, Math.cos(a) * d, .38 + r() * .2, .3 + r() * .16, .34 + r() * .18, vary(pick(look.rock, r), .14, r), { yaw: a + r(), pitch: (r() - .5) * .7, roll: (r() - .5) * .7 }); }
  for (let i = 0; i < 7; i++) { const a = turn + r() * TAU, d = .5 + r() * .3; board(v, Math.sin(a) * d, .05, Math.cos(a) * d, .16 + r() * .14, .12, .14 + r() * .12, vary(pick(look.rock, r), .18, r), { yaw: r() * TAU, roll: (r() - .5) * .5 }); }
  for (let i = 0; i < 8; i++) { const a = turn + i / 8 * TAU * 1.6, out = i ? .28 + r() * .5 : .05, h = i ? .28 + r() * .3 : .62, w = i ? .12 + r() * .07 : .2, s = Math.sin(out), c = Math.cos(out), d = i ? .1 + r() * .1 : 0; v.slab(Math.sin(a) * (d + s * h * .4), .34 + c * h * .4, Math.cos(a) * (d + s * h * .4), w, h, w, vary(pick(look.gem, r), .1, r), { yaw: a, pitch: out, gem: true }); }
}

// ---- What the hall is made of ----------------------------------------------------------------------------------------
function tapering(v, x, y, z, long, w, colours, r, up = 1) { const n = Math.max(3, Math.round(long / .34)); let dx = 0, dz = 0; for (let i = 0; i < n; i++) { const t = (i + .5) / n, s = w * (1 - t) ** .8 + .035; board(v, x + dx, y + up * long * t, z + dz, s * 1.1, long / n * 1.24, s, vary(shade(pick(colours, r), up > 0 ? .9 + t * .25 : .72 + t * .3), .08, r), { yaw: r() * TAU, pitch: (r() - .5) * .12, roll: (r() - .5) * .12 }); dx += (r() - .5) * .05; dz += (r() - .5) * .05; } }
// A lamp on an iron cage, its glass in the cave's own colour.
function lit(v, x, y, z, k, colour) { const n = v.glow.length; lantern(v, x, y, z, k); for (let i = n; i < v.glow.length; i++) v.glow[i][6] = colour; }
function lampPost(v, x, y, z, side, colour, r) { let last = [x, y - .1, z]; for (const [dx, dy, dz] of [[.03, .9, .02], [-.02, 1.75, -.02], [.03, 2.45, 0]]) { const next = [x + dx, y + dy, z + dz]; strut(v, last, next, .15, vary(pick(OAK, r), .08, r)); last = next; } strut(v, last, [x + side * .52, y + 2.6, z], .09, OAK[1]); strut(v, [x, y + 1.95, z], [x + side * .36, y + 2.54, z], .06, OAK[1]); v.block(x + side * .47, y + 2.36, z, .03, .22, .03, IRON); lit(v, x + side * .47, y + 1.78, z, 1.1, colour); for (let i = 0; i < 3; i++) { const a = i * 2.1; board(v, x + Math.sin(a) * .18, y + .07, z + Math.cos(a) * .18, .28, .2, .22, vary(0x4a4058, .12, r), { yaw: a }); } }
// A pier of rock, waisted, from the floor to the roof.
function pier(v, c, y0, y1, look, r) {
  v.block(c.x, y0 - .4, c.z, c.r * 1.3, y1 - y0 + .4, c.r * 1.3, 0x251f30); for (let y = y0 - .2; y < y1; ) {
    const t = (y - y0) / (y1 - y0), h = (.42 + r() * .4) * (1 + t * .5), R = c.r * (.78 + .5 * Math.abs(2 * t - .92) ** 2.4), n = Math.max(6, Math.round(R * 5.4 / (1 + t * .5))), turn = r() * TAU;
    for (let i = 0; i < n; i++) { const a = turn + i / n * TAU + (r() - .5) * .3, w = TAU * R / n * (1.15 + r() * .35), out = R - .3 + (r() - .5) * .2; board(v, c.x + Math.sin(a) * out, y + h / 2, c.z + Math.cos(a) * out, w, h * 1.3, .62, vary(shade(pick(look.rock, r), 1.06 - t * .34), .09, r), { yaw: a + (r() - .5) * .5, pitch: (r() - .5) * .3, roll: (r() - .5) * .34 }); }
    y += h * .94;
  }
}
// A great root come down through the roof: strands wound round one another, spreading over the floor and the vault.
const BARK = [0x4c3540, 0x5a404a, 0x3f2c37, 0x684b52];
function rootBole(v, c, y0, y1, r, spread = 1) {
  v.block(c.x, y0 - .4, c.z, c.r, y1 - y0 + .4, c.r, 0x241a24); const n = 7 + Math.round(c.r * 2);
  for (let i = 0; i < n; i++) {
    let last = null; const from = i / n * TAU, wind = 1.5 + r() * .8, thick = .42 + r() * .2; for (let k = 0; k <= 11; k++) { const t = k / 11, a = from + t * wind, R = c.r * (.52 + .6 * Math.abs(2 * t - .95) ** 2.2) + Math.sin(k * 1.7 + i) * .05, p = [c.x + Math.sin(a) * R, y0 - .15 + (y1 - y0 + .3) * t, c.z + Math.cos(a) * R]; if (last) strut(v, last, p, thick * (1 - .3 * Math.sin(t * Math.PI)), vary(shade(pick(BARK, r), 1.08 - t * .3), .1, r)); last = p; }
    // Over the floor, low enough to step across, and along the vault.
    for (const [y, far, up] of [[y0, 1.5 + r() * 1.7, 0], [y1 - .25, 1.8 + r() * 2.2, 1]]) { let a = from + (up ? wind : 0), R = c.r * 1.05, p = [c.x + Math.sin(a) * R, y + (up ? 0 : .16), c.z + Math.cos(a) * R]; for (let k = 1; k <= 5; k++) { const t = k / 5; a += (r() - .5) * .34; R = c.r * 1.05 + far * t * spread; const q = [c.x + Math.sin(a) * R, y + (up ? .12 * t : .16 * (1 - t) - .02), c.z + Math.cos(a) * R]; if (inside(q[0], q[2]) < .2) break; strut(v, p, q, (up ? .34 : .27) * (1 - t * .7), vary(pick(BARK, r), .1, r)); p = q; } }
  }
}
// Mine timber: two legs, a cap, and lagging boards behind, against a wall whose way out is (nx, nz).
function propSet(v, x, z, nx, nz, y, high, r) { const tx = -nz, tz = nx, at = (s, h, o) => [x + tx * s + nx * o, y + h, z + tz * s + nz * o]; for (const s of [-1, 1]) { strut(v, at(s * 1.15, -.1, .34), at(s * 1.02, high, .3), .24, vary(pick(OAK, r), .1, r)); strut(v, at(s * 1.02, high - .7, .3), at(s * .45, high - .02, .3), .13, OAK[1]); } strut(v, at(-1.35, high + .1, .3), at(1.35, high + .1, .3), .28, vary(pick(OAK, r), .08, r)); for (let i = 0; i < 4; i++) { const h = .5 + i * high / 4.4; strut(v, at(-1.1, h + (r() - .5) * .1, .1), at(1.1, h + (r() - .5) * .1, .1), .26, vary(pick(OAK, r), .16, r), .07); } }
function oreCart(v, x, y, z, yaw, look, r) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], put = (a, h, b, w, t, d, col, o = {}) => { const [p, q] = at(a, b); board(v, p, y + h, q, w, t, d, col, { ...o, yaw: yaw + (o.yaw ?? 0) }); };
  put(0, .34, 0, .92, .12, 1.5, OAK[1]); for (const e of [-1, 1]) { put(0, .8, e * .74, .98, .74, .09, vary(OAK[0], .08, r), { pitch: e * .13 }); put(e * .5, .8, 0, .09, .74, 1.5, vary(OAK[2], .08, r), { roll: -e * .13 }); for (const k of [-.52, .52]) { put(e * .56, .8, k, .05, .78, .1, IRON, { roll: -e * .13 }); put(e * .5, .2, k, .1, .4, .4, IRON); put(e * .56, .2, k, .04, .14, .14, 0x8a7f86); } } for (const e of [-1, 1]) { put(0, 1.15, e * .8, 1.12, .07, .08, IRON); put(e * .56, 1.15, 0, .08, .07, 1.6, IRON); }
  for (let i = 0; i < 12; i++) { const [p, q] = at((r() - .5) * .7, (r() - .5) * 1.2); board(v, p, y + 1.02 + r() * .2, q, .34, .26, .3, vary(pick(look.rock, r), .16, r), { yaw: r() * TAU, pitch: r() - .5, roll: r() - .5 }); } { const [p, q] = at(.05, .1); crystals(v, p, y + 1.12, q, .5, look.gem, r, { n: 6 }); }
}

const FLOORS = new Map();
function floorMesh(id, look) {
  const step = .5, x0 = -18, z0 = -5, nx = 72, nz = 122, pos = [], uv = [], idx = [], at = new Int32Array((nx + 1) * (nz + 1)).fill(-1), lift = -level(id) * 12;
  const high = (x, z) => { const d = inside(x, z), flight = Math.abs(x) < 3.25 && z > -.1 && z < 12.1; return lift + slope(z) + (flight ? -.4 : Math.sin(x * 1.9 + z * .7) * Math.sin(z * 1.3 - x * .4) * .035) + Math.max(0, 1.1 - d) * .16; };
  const vertex = (i, j) => { const k = j * (nx + 1) + i; if (at[k] < 0) { const x = x0 + i * step, z = z0 + j * step; at[k] = pos.length / 3; pos.push(x, high(x, z), z); uv.push(x / 8, z / 8); } return at[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (inside(x0 + (i + .5) * step, z0 + (j + .5) * step) < -.7) continue; const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i, j + 1), d = vertex(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const picture = FLOORS.get(id) ?? FLOORS.set(id, paintPlates(240, { n: 9, tones: look.floor, grout: look.grout, seed: 61 + level(id) * 7 })).get(id), material = villagePavingMaterial(picture, { repeat: true }); material.depthWrite = true; material.polygonOffset = false;
  const mesh = new THREE.Mesh(g, material); mesh.name = id + " floor"; mesh.receiveShadow = true; return mesh;
}

// ---- One cave ----------------------------------------------------------------------------------------------------------
export function buildCave(id, { waterClock } = {}) {
  const look = CAVE_LOOK[id], idx = level(id), base = -idx * 12, v = new GardenVoxels(), r = seeded(7391 + idx * 983), floor = (z) => base + slope(z), roof = (x, z) => floor(z) + 6.1 + Math.max(0, 1 - Math.abs(x) / 18) * 1.2, lamps = [], lampAt = (x, y, z) => lamps.push(new THREE.Vector3(x * K, y * K, z * K)), glowcap = (x, z, k = 1) => v.grow("glowcap", x, z, { y: floor(z) - .02, ramp: look.cap, size: k * (.7 + r() * .7), shape: (r() * 16) | 0, turn: r() * TAU, light: .5, warm: .4 });
  const group = new THREE.Group(), next = CAVE_LOOK[CAVE_IDS[idx + 1]];

  // Rock all round: small stones where people look, great ones above.
  for (const [ax, az, bx, bz] of WALLS) {
    const long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / 2.1)), ux = (bx - ax) / long, uz = (bz - az) / long, nx = -uz, nz = ux;
    for (let i = 0; i < n; i++) {
      const s = (i + .5) * long / n, x = ax + ux * s, z = az + uz * s, foot = Math.min(floor(z - Math.abs(uz) * long / n / 2), floor(z + Math.abs(uz) * long / n / 2)), top = roof(x, z) + .5, mid = foot + 3.1, face = { x: x - nx * .12, z: -(z - nz * .12), nx, nz: -nz, seg: long / n + .1, tones: look.rock, lip: false };
      rockFace(v, { ...face, lo: foot, hi: mid }, r); rockFace(v, { ...face, lo: mid + .3, hi: top, grain: 1.9 }, r);
      // Scree at its foot, and a spur of rock now and then.
      for (let k = 0; k < 3; k++) { const o = .1 + r() * .5, q = (r() - .5) * long / n; board(v, x + ux * q + nx * o, floor(z) + .08, z + uz * q + nz * o, .2 + r() * .4, .16 + r() * .16, .2 + r() * .3, vary(pick(look.rock, r), .16, r), { yaw: r() * TAU, roll: (r() - .5) * .5, pitch: (r() - .5) * .5 }); }
      if (long > 3 && r() < .3) tapering(v, x + nx * .3, floor(z) - .1, z + nz * .3, .6 + r() * .9, .5, look.rock, r);
    }
  }
  // The roof, and what hangs from it: long over the walls and piers, short where a head might meet it.
  for (let x = -17.2; x < 18; x += 2.05) for (let z = -4.2; z < 56; z += 2.05) { if (inside(x, z) < -1.2) continue; board(v, x + (r() - .5) * .5, roof(x, z) + .52 + r() * .3, z + (r() - .5) * .5, 2.5 + r() * .5, .8, 2.4 + r() * .5, vary(shade(pick(look.rock, r), .66), .12, r), { yaw: r() * TAU, pitch: (r() - .5) * .2, roll: (r() - .5) * .2 }); }
  for (let i = 0; i < 130; i++) { const x = (r() - .5) * 33, z = -3 + r() * 57, d = inside(x, z), near = Math.min(d, ...CAVE_COLUMNS.map((c) => Math.hypot(c.x - x, c.z - z) - c.r)); if (d < .15) continue; const long = near < 1 ? .9 + r() * 1.5 : .22 + r() * .1; tapering(v, x, roof(x, z) + .22, z, long, .2 + long * .2, look.rock, r, -1); }

  // The flight down: worn dressed stone between two kerbs, a tread to every pace.
  for (let k = 0; k < 35; k++) { const z = (k + .5) * 12 / 35, y = base - (k + .5) * 6 / 35; let x = -3.2; while (x < 3.19) { const w = Math.min(3.2 - x, 1.1 + r() * .9), c = vary(pick(look.floor, r), .07, r); v.block(x + w / 2, y - .5 + (r() - .5) * .012, z, w - .025, .5, .372, shade(c, 1.02)); board(v, x + w / 2, y - .018, z + .158, w - .05, .04, .05, shade(c, 1.22)); x += w; } }
  for (const s of [-1, 1]) { for (let k = 0; k < 15; k++) { const z = .2 + k * .84; board(v, s * 3.46, floor(z) + .16, z, .42, .5, .92, vary(pick(look.rock, r), .1, r), { yaw: (r() - .5) * .08, pitch: z < 12 ? .4636 : 0 }); }
    for (const z of [.5, 4.2, 7.9, 11.6]) { lampPost(v, s * 3.5, floor(z) + .24, z, -s, look.lamp, r); lampAt(s * 3.02, floor(z) + 2.2, z); }
    for (const [a, b] of [[.5, 4.2], [4.2, 7.9], [7.9, 11.6]]) { let last = null; for (let k = 0; k <= 5; k++) { const t = k / 5, z = a + (b - a) * t, p = [s * 3.5, floor(a) + (floor(b) - floor(a)) * t + 1.32 - Math.sin(t * Math.PI) * .24, z]; if (last) strut(v, last, p, .055, CORD); last = p; } } }

  // The way back up: a broken arch with the dusk behind it.
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) board(v, s * (2.34 + (k % 2) * .05), base + .3 + k * .5, -1.8, .66, .52, .76, vary(pick(look.floor, r), .1, r), { yaw: (r() - .5) * .1, roll: (r() - .5) * .04 });
  for (let k = 0; k < 11; k++) { const a = Math.PI * (k + .5) / 11, R = 2.36; board(v, Math.cos(a) * R, base + 3.1 + Math.sin(a) * 1.5, -1.8, .62, .7, .78, vary(k === 5 ? 0xb9a9c0 : pick(look.floor, r), .08, r), { roll: a - Math.PI / 2 }); }
  [[.0, 1.0, 0x8a4a62], [1.0, .8, 0x74406a], [1.8, .8, 0x57366c], [2.6, .8, 0x3e2d62], [3.4, 1.6, 0x2a2250]].forEach(([y, h, c]) => v.block(0, base + y, -5.1, 5, h, .1, shade(c, .8), true)); for (const [x, h, w] of [[-1.7, 2.6, .24], [-.6, 1.5, .14], [1.2, 3.1, .3], [1.9, 1.8, .16]]) { strut(v, [x, base, -4.8], [x + .2, base + h, -4.8], w, 0x171020); for (let i = 0; i < 4; i++) strut(v, [x + .12, base + h * (.55 + i * .12), -4.8], [x + (i % 2 ? .9 : -.7), base + h * (.8 + i * .14), -4.8], .07, 0x171020); }
  for (let i = 0; i < 9; i++) v.grow("trail", -2 + i * .5 + (r() - .5) * .2, -1.38, { y: base + 4.55 - Math.abs(i - 4) * .24, ramp: "hedge", size: .45 + r() * .4, shape: (r() * 8) | 0, turn: 0, light: .5, warm: .4 });

  // Piers, each to its cave's own nature; a crystal or two on most, and caps at their feet.
  CAVE_COLUMNS.forEach((c, i) => {
    const y0 = floor(c.z), y1 = roof(c.x, c.z) + .3; if (idx === 2 && i !== 3) rootBole(v, c, y0, y1, r); else pier(v, c, y0, y1, look, r);
    const turn = Math.atan2(-c.x, 24 - c.z) + (r() - .5); for (let k = 0; k < (i % 3 ? 2 : 1); k++) { const a = turn + k * 2.4, d = c.r * 1.02; crystals(v, c.x + Math.sin(a) * d, y0 + .1 + k * .55, c.z + Math.cos(a) * d, .82 - k * .2, look.gem, r, { nx: Math.sin(a), nz: Math.cos(a) }); }
    if (i !== 3 && i % 2 === 0) { const a = turn + 1.2, x = c.x + Math.sin(a) * (c.r + .42), z = c.z + Math.cos(a) * (c.r + .42), y = y0 + 2.5; strut(v, [c.x + Math.sin(a) * c.r * .7, y + .5, c.z + Math.cos(a) * c.r * .7], [x, y + .72, z], .08, IRON); v.block(x, y + .52, z, .03, .2, .03, IRON); lit(v, x, y - .1, z, 1.2, look.lamp); lampAt(x, y + .2, z); }
    for (let k = 0; k < 4; k++) { const a = r() * TAU, d = c.r + .15 + r() * .4; glowcap(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, .8); }
  });
  // Crystal along the walls, larger the deeper in, and caps between.
  for (const [ax, az, bx, bz] of WALLS) { const long = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / long, uz = (bz - az) / long; if (long < 5) continue; for (let s = 1.6 + r() * 2; s < long - 1; s += 3.4 + r() * 2.6) { const x = ax + ux * s - uz * .28, z = az + uz * s + ux * .28; if (Math.hypot(x, z + 2) < 5) continue; crystals(v, x, floor(z) + (r() < .3 ? 1.4 + r() : .1), z, .7 + r() * .75 + z * .006, look.gem, r, { nx: -uz, nz: ux, n: 6 + ((r() * 4) | 0) }); for (let k = 0; k < 3; k++) glowcap(x - uz * r() * .5 + ux * (r() - .5) * 2.4, z + ux * r() * .5 + uz * (r() - .5) * 2.4); } }

  // The way further down, cut into the rock behind it, its light the next cave's own.
  if (next) {
    const y = floor(24), z = 24.75; for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) board(v, 10 + s * (1.34 + (k % 2) * .06), y + .27 + k * .48, z, .56, .5, .7, vary(pick(look.floor, r), .1, r), { yaw: (r() - .5) * .1 }); lit(v, 10 + s * 1.98, y + .02, z - .5, 1.25, next.lamp); lampAt(10 + s * 1.98, y + .5, z - .5); }
    for (let k = 0; k < 9; k++) { const a = Math.PI * (k + .5) / 9; board(v, 10 + Math.cos(a) * 1.38, y + 2.85 + Math.sin(a) * .8, z, .54, .6, .72, vary(k === 4 ? 0xb9a9c0 : pick(look.floor, r), .08, r), { roll: a - Math.PI / 2 }); }
    v.block(10, y - .1, z + .55, 2.3, 3.7, .12, 0x0a0711); for (let k = 0; k < 4; k++) v.block(10, y - .02 - k * .01, z - .1 + k * .16, 2.1, .16 - k * .035, .16, shade(look.floor[0], .9 - k * .2)); v.slab(10, y + .9, z + .47, 1.5, 1.5, .02, shade(next.lamp, .22), { glow: true }); v.slab(10, y + .6, z + .455, 1.0, .9, .02, shade(next.lamp, .42), { glow: true });
  }
  // Lamps down the middle of the hall, off the straight way through.
  for (const [x, z] of [[-3.4, 16.4], [3.6, 24.6], [-3.3, 29.5], [3.7, 33.4], [-7.6, 40.8], [11.4, 42.2]]) { lampPost(v, x, floor(z), z, x < 0 ? 1 : -1, look.lamp, r); lampAt(x + (x < 0 ? .47 : -.47), floor(z) + 2, z); }
  EXTRA[idx](v, { look, r, floor, roof, lampAt, glowcap, group, waterClock });

  const built = v.build({ glow: 1.35 }); built.userData.plants = v.plants; group.add(built, floorMesh(id, look)); group.scale.setScalar(K); group.name = id;
  group.userData.plants = v.plants; group.userData.visualBudget = { boxes: v.solid.length + v.glow.length + Object.values(v.slabs).reduce((n, l) => n + l.length, 0), addedLights: 0 };
  return { group, lamps, look };
}

const EXTRA = [
  // The Lantern Steps: a still pool in the far corner, paper lanterns let down on cords, and roots feeling through the roof.
  (v, { look, r, floor, roof, group, waterClock, glowcap }) => {
    pool(group, waterClock, "bowl", { x0: -15.5, z0: 27, nx: 12, nz: 22, y: floor(30) + .035, edge: (x, z) => 1 - Math.hypot((x + 13.2) / 2.5, (z - 34.4) / 4.4) }, 2.4);
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; const x = -13.2 + Math.sin(a) * 2.55, z = 34.4 + Math.cos(a) * 4.45; if (inside(x, z) > .1) board(v, x, floor(z) + .05, z, .5, .2, .4, vary(pick(look.rock, r), .14, r), { yaw: a, roll: (r() - .5) * .3 }); if (i % 3 === 0 && inside(x, z) > .3) glowcap(x + .3, z, 1.3); }
    for (let i = 0; i < 26; i++) { const x = (r() - .5) * 7, z = -3 + r() * 13; let p = [x, roof(x, z) + .4, z]; for (let k = 0; k < 3; k++) { const q = [p[0] + (r() - .5) * .3, p[1] - .16 - r() * .1, p[2] + (r() - .5) * .3]; strut(v, p, q, .07 - k * .015, vary(BARK[0], .1, r)); p = q; } }
  },
  // The Drowned Workings: ankle-deep from wall to wall, a causeway with rails down the middle of it, props, carts and a winding wheel.
  (v, { look, r, floor, group, waterClock, lampAt }) => {
    pool(group, waterClock, "marsh", { x0: -15.5, z0: 12.5, nx: 62, nz: 60, y: floor(20) + .085, edge: (x, z) => Math.min(inside(x, z) - .1 + Math.sin(z * .9 + x * .4) * .35, (z - 13.4) * .8 + Math.sin(x * .8) * .4, (41.4 - z) * .8 + Math.sin(x * .6 + 1) * .5) }, 3);
    const y = floor(20); for (let z = 12.7; z < 53.6; ) { const d = .3 + r() * .1; board(v, (r() - .5) * .1, y + .1 + (r() - .5) * .02, z + d / 2, 2.5 + r() * .3, .1, d, vary(pick(OAK, r), .14, r), { yaw: (r() - .5) * .05 }); z += d + .05; } for (const s of [-1, 1]) { for (let z = 12.8; z < 53; z += 2) board(v, s * .52, y + .2, z + 1, .07, .09, 2.02, 0x6d6a78); for (let z = 13; z < 53; z += 1) board(v, s * .52, y + .165, z, .2, .03, .1, IRON); }
    oreCart(v, 0, y + .2, 52.2, .0, look, r); for (const [x, z, nx, nz] of [[-14.95, 16, 1, 0], [14.95, 20.5, -1, 0], [-14.95, 27.5, 1, 0], [14.95, 30.5, -1, 0], [-14.95, 35.6, 1, 0], [16.95, 45, -1, 0], [-16.95, 50.5, 1, 0], [-8, 54.95, 0, -1], [0, 54.95, 0, -1], [8, 54.95, 0, -1]]) propSet(v, x, z, nx, nz, floor(z), 3.3, r);
    // The winding wheel, on the pier it was bolted to.
    { const c = CAVE_COLUMNS[4], x = c.x + c.r + .3; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; board(v, x, y + 2.3 + Math.sin(a) * 1.15, c.z + Math.cos(a) * 1.15, .16, .14, .44, vary(0x7a4f38, .08, r), { pitch: -a + Math.PI / 2 }); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; strut(v, [x, y + 2.3, c.z], [x, y + 2.3 + Math.sin(a) * 1.1, c.z + Math.cos(a) * 1.1], .08, IRON); } strut(v, [c.x, y + 2.3, c.z], [x + .2, y + 2.3, c.z], .22, IRON); strut(v, [x, y + 3.4, c.z + .2], [x, y + 5.9, c.z + .4], .04, CORD); }
    for (const [x, z] of [[-13.9, 19.6], [-13.3, 20.4], [13.9, 24.2], [14, 36.8], [13.2, 37.4]]) { for (let k = 0; k < 4; k++) for (const yaw of [0, Math.PI / 4]) board(v, x, floor(z) + .14 + k * .24, z, .56 + Math.sin(k / 3 * Math.PI) * .09, .23, .56 + Math.sin(k / 3 * Math.PI) * .09, k === 1 || k === 2 ? vary(0x6b4a38, .08, r) : IRON, { yaw }); }
    for (const z of [20, 34]) { lampAt(0, y + 2.4, z); v.block(0, y + 3.0, z, .03, 3.6, .03, IRON); lit(v, 0, y + 2.4, z, 1.35, 0xffb45a); }
  },
  // The Root Cathedral: a ring of moonstones under a break in the roof, moonlight falling through it, and moth-lamps hung in the roots.
  (v, { look, r, floor, roof, lampAt, glowcap }) => {
    const y = floor(46), X = 0, Z = 46.3; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; board(v, X + Math.sin(a) * 4.2, y + .03, Z + Math.cos(a) * 4.2, .7, .1, .62, vary(pick(look.floor, r), .08, r), { yaw: a }); if (i % 2 === 0) board(v, X + Math.sin(a) * 2.5, y + .03, Z + Math.cos(a) * 2.5, .82, .1, .5, vary(0xa79cb8, .08, r), { yaw: a }); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; v.slab(X + Math.sin(a) * 4.2, y + .088, Z + Math.cos(a) * 4.2, .3, .02, .3, 0x5fd8d2, { yaw: a + Math.PI / 4, glow: true }); v.slab(X + Math.sin(a) * 3.35, y + .06, Z + Math.cos(a) * 3.35, .07, .02, .9, 0x3f8f98, { yaw: a, glow: true }); }
    for (const [w, h] of [[1.5, .16], [1.1, .28]]) for (const yaw of [0, Math.PI / 4]) v.block(X, y, Z, w, h, w, vary(look.floor[3], .05, r)); crystals(v, X, y + .3, Z, 1.15, look.gem, r, { n: 9 });
    for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * TAU, x = X + Math.sin(a) * 6.3, z = Z + Math.cos(a) * 6.3; if (inside(x, z) < 1 || CAVE_COLUMNS.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + .5)) continue; for (let k = 0; k < 3; k++) board(v, x, y + .18 + k * .3, z, .52 - k * .07, .36, .3, vary(0x8d82a0, .08, r), { yaw: a, roll: (r() - .5) * .06 }); v.slab(x - Math.sin(a) * .16, y + .6, z - Math.cos(a) * .16, .16, .3, .03, 0x5fd8d2, { yaw: a, glow: true }); glowcap(x + .4, z + .1); }
    lampAt(X, y + 1.6, Z); for (const [x, z] of [[-7.4, 27.6], [6.6, 33.8], [-2.6, 40.2], [6.9, 46.8], [-8, 43.2]]) { const top = roof(x, z), h = floor(z) + 3.1; strut(v, [x, h + .7, z], [x + .1, top + .3, z], .05, BARK[0]); lit(v, x, h, z, 1.4, look.lamp); lampAt(x, h + .3, z); }
  },
];
function pool(group, clock, body, grid, still) {
  const g = waterGrid({ step: .5, ...grid, z0: -(grid.z0 + grid.nz * .5), edge: (x, z) => grid.edge(x, -z) }), material = createVillageWaterMaterial({ ...(clock && { clock }), body }); if (still) material.userData.villageWater.uniforms.villageStir.value = 1 / still;
  const mesh = new THREE.Mesh(g, material); mesh.name = "cave-water"; mesh.renderOrder = 2; group.add(mesh);
}
export const caveFloor = caveGroundAt, CAVE_LANTERNS = 8;
