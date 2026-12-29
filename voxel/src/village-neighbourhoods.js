// Small, inhabited places link the Green's homes to Moonclock Square. They are
// drawn on the spread design grid, so the view only applies PLAN_SCALE once.
import { GardenVoxels, seeded, vary } from "./voxels.js";
import { C, frame, northward, laidOn, raised as lift, flower, bush, hedge, fern, vegetable, fruitTree as grownFruitTree, lantern, parkBench, pumpkin, mothRelief } from "./village-models.js";
import { strut, hipRoof } from "./village-roofs.js";
import { PAPER, turned, plankBench, supperTable, paperLantern, pavilion, herbPot, wheelbarrow, logs } from "./village-furniture.js";
import { groundHeight } from "./village-terrain.js";

const pick = (a, r) => a[(r() * a.length) | 0];
const MOON = [0xe9dfdb, 0xc3b5d7, 0xa28ac2, 0xf2e6b8];
const HERBS = [0x6f9360, 0x7d9b65, 0x567d56, 0x94a777];
const FLAGS = [0x9a948f, 0xa8a099, 0x8c8788, 0xb0a59a, 0x9b8f86];
const seedFor = (id) => [...String(id)].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 1641);
const ground = (v) => ({ block(x, y, z, w, h, d, c, g) { v.block(x, y + groundHeight(x, z), -z, w, h, d, c, g); return this; }, slab: v.slab && function (x, y, z, w, h, d, c, o) { v.slab(x, y + groundHeight(x, z), -z, w, h, d, c, northward(o)); return this; }, sheet: laidOn(v, groundHeight), grow: v.grow && function (k, x, z, o = {}) { v.grow(k, x, -z, { ...o, y: (o.y ?? 0) + groundHeight(x, z) }); return this; } });

// Flagstones set in earth worn bare (content/village-ground.js paints it): rows of two or three across the way, each
// turned a little, none touching another, and the grass creeping in where one is missing at the edge.
const flag = (f, x, z, w, d, r, yaw = 0) => f.slab(x, .028, z, w, .056, d, vary(pick(FLAGS, r), .07, r), { yaw: yaw + (r() - .5) * .14, pitch: (r() - .5) * .035, roll: (r() - .5) * .035 });
function flagPath(f, path, r, laid) {
  const points = path.points ?? [], reach = Math.max(.35, (path.width ?? 1.5) / 2 - .2), cell = 1.1, key = (i, j) => i * 4096 + j;
  const free = (x, z, q) => { const i = Math.floor(x / cell), j = Math.floor(z / cell); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const [px, pz, pq] of laid.get(key(i + a, j + b)) ?? []) if (Math.hypot(px - x, pz - z) < (pq + q) * .96) return false; return true; };
  for (let j = 1; j < points.length; j++) {
    const [ax, az] = points[j - 1], [bx, bz] = points[j], long = Math.hypot(bx - ax, bz - az); if (!long) continue;
    const ux = (bx - ax) / long, uz = (bz - az) / long, yaw = Math.atan2(ux, uz);
    for (let s = 0; s < long + .2;) {
      const deep = .46 + r() * .24;
      for (let t = -reach + r() * .14; t < reach - .1;) {
        const wide = Math.min(.44 + r() * .46, reach - t), c = t + wide / 2, along = s + deep / 2 + (r() - .5) * .08, x = ax + ux * along + uz * c, z = az + uz * along - ux * c, q = Math.min(wide, deep) / 2; t += wide;
        if (wide < .27 || (Math.abs(c) > reach * .6 && r() < .2) || !free(x, z, q)) continue;
        const i = key(Math.floor(x / cell), Math.floor(z / cell)); if (!laid.has(i)) laid.set(i, []); laid.get(i).push([x, z, q]); flag(f, x, z, wide - .07, deep - .07, r, yaw);
      }
      s += deep;
    }
  }
}
// A lantern on an iron crook beside a path, leaning over it the way `turn` looks.
function crook(f, x, z, turn) {
  f.block(x, 0, z, .45, .12, .45, C.stone[1]); f.block(x, .12, z, .32, .12, .32, C.stone[2]); const g = turned(f, x, z, turn); g.block(0, .24, 0, .085, 1.75, .085, C.iron); g.block(0, .5, 0, .14, .05, .14, C.gold); g.block(0, 1.7, 0, .13, .05, .13, C.gold);
  const at = (t) => { const a = Math.PI * (1 - t); return [0, 1.98 + Math.sin(a) * .22, .2 + Math.cos(a) * .2]; }; for (let i = 0; i < 7; i++) strut(g, at(i / 7), at((i + 1) / 7), .06, C.iron); strut(g, [0, 1.62, 0], [0, 1.94, .24], .04, C.iron);
  g.block(0, 1.86, .4, .03, .13, .03, C.iron); lantern(f, x + Math.sin(turn) * .4, 1.36, z + Math.cos(turn) * .4, .82);
}

// A timber crate has slats, corner uprights and a dark open top; produce and
// supplies sit inside instead of balancing on a single coloured cube.
function crate(f, x, y, z, r, goods = "apples") {
  f.block(x, y, z, .7, .08, .58, C.wood);
  f.block(x, y + .08, z, .61, .27, .48, C.beam);
  for (const side of [-1, 1]) {
    for (const h of [.12, .29]) { f.block(x, y + h, z + side * .28, .7, .1, .055, vary(C.woodLight, .1, r)); f.block(x + side * .33, y + h, z, .055, .1, .52, C.wood); }
    for (const dz of [-.25, .25]) f.block(x + side * .31, y, z + dz, .065, .46, .065, C.woodLight);
  }
  for (let i = 0; i < 6; i++) {
    const px = x + (r() - .5) * .45, pz = z + (r() - .5) * .34;
    f.block(px, y + .27 + r() * .08, pz, .15, .15, .15, goods === "apples" ? pick(C.crimson, r) : goods === "herbs" ? pick(HERBS, r) : C.cream);
  }
}

// A galvanised watering can with a handle, long spout and perforated rose.
function wateringCan(f, x, y, z) {
  const metal = 0x7e9b99;
  f.block(x, y, z, .36, .35, .3, metal); f.block(x, y + .34, z, .31, .06, .27, 0xa8bbb0);
  f.block(x, y + .4, z, .18, .015, .14, C.iron);
  for (const dz of [-.19, .19]) f.block(x - .23, y + .1, z + dz * .6, .07, .3, .06, metal);
  f.block(x - .25, y + .37, z, .07, .06, .28, metal);
  f.block(x + .27, y + .16, z, .3, .09, .085, metal); f.block(x + .45, y + .24, z, .12, .14, .09, metal);
  f.block(x + .52, y + .34, z, .13, .06, .19, 0xa8bbb0);
}

// A garden bed has individual stone edging, mixed herbs and moonflowers, and a
// tiny written plant marker. The main cross between the beds stays open.
function plantedBed(f, x, z, w, d, r, moon, produce) {
  f.block(x, .035, z, w - .12, .12, d - .12, 0x68503b);
  for (const side of [-1, 1]) {
    const nx = Math.ceil(w / .62), nz = Math.ceil(d / .62);
    for (let i = 0; i < nx; i++) f.block(x - w / 2 + (i + .5) * w / nx, 0, z + side * d / 2, w / nx - .035, .22, .23, vary(pick(C.stone, r), .07, r));
    for (let i = 0; i < nz; i++) f.block(x + side * w / 2, 0, z - d / 2 + (i + .5) * d / nz, .23, .22, d / nz - .035, vary(pick(C.stone, r), .07, r));
  }
  // Drifts of moonflowers with ferns at their feet, pumpkins among their vines, or kitchen rows, a kind to a row.
  const bed = lift(f, .15), along = w >= d, long = (along ? w : d) - .5, wide = (along ? d : w) - .5;
  if (produce === "pumpkins") for (let i = 0, n = Math.max(4, Math.round(w * d / 1.7)); i < n; i++) { const px = x + ((i + .5) / n - .5) * (w - .9), pz = z + ((i * 7 % n + .5) / n - .5) * (d - .9); if (i % 3 === 2) vegetable(bed, px, pz, r, "vine"); else { pumpkin(bed, px, pz, .4 + r() * .34, r, i % 5 === 3 ? "white" : i % 5 === 1 ? "gold" : "orange"); vegetable(bed, px + .34, pz + .2, r, "vine"); } }
  else if (moon) {
    const drift = MOON.map(() => [(r() - .5) * (w - 1), (r() - .5) * (d - 1)]);
    for (let i = 0, n = Math.min(64, Math.round(w * d * 5)); i < n; i++) { const px = (r() - .5) * (w - .55), pz = (r() - .5) * (d - .55), near = drift.map(([a, b]) => Math.hypot(px - a, pz - b)), k = near.indexOf(Math.min(...near)); flower(bed, x + px, z + pz, MOON[k], r, 1.05 + r() * .35); }
    for (let i = 0; i < 5; i++) fern(bed, x + (r() - .5) * (w - .7), z + (r() - .5) * (d - .7), r);
  } else {
    const rows = Math.max(1, Math.floor(wide / .56)); for (let j = 0; j < rows; j++) for (let i = 0, n = Math.max(1, Math.floor(long / .5)); i < n; i++) { const s = ((i + .5) / n - .5) * long + (r() - .5) * .08, t = ((j + .5) / rows - .5) * wide + (r() - .5) * .08; j % 3 === 2 ? flower(bed, x + (along ? s : t), z + (along ? t : s), MOON[(i + j) % 4], r, 1.1) : vegetable(bed, x + (along ? s : t), z + (along ? t : s), r, j % 3 ? "tops" : "cabbage"); }
  }
  f.block(x - w * .28, .15, z - d * .28, .035, .42, .035, C.woodLight); f.block(x - w * .28, .5, z - d * .28, .25, .13, .04, C.cream);
}

function garden(f, p, r) {
  const w = p.w ?? 10, d = p.d ?? 8, bw = (w - 2.6) / 2, bd = (d - 2.4) / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) plantedBed(f, sx * (bw / 2 + .6), sz * (bd / 2 + .55), bw, bd, r, sx === sz, sx !== sz ? p.produce : null);
  for (let i = -4; i <= 4; i++) flag(f, (i % 2 ? .13 : -.13) + (r() - .5) * .08, i * d / 9.4, .6 + r() * .16, .56, r); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) flag(f, s * (.3 + i * (w / 2 - .5) / 5), (r() - .5) * .1, .6, .5 + r() * .12, r);
  // A working corner: spare terracotta, a seed tray, watering can and twine.
  herbPot(f, w / 2 - .55, 0, 0, r, .85); wateringCan(f, -w / 2 + .55, 0, .05);
  f.block(w / 2 - .6, 0, -.65, .52, .12, .4, C.wood); f.block(w / 2 - .6, .12, -.65, .42, .035, .3, 0x49382d);
  for (let i = 0; i < 4; i++) f.block(w / 2 - .75 + i * .1, .15, -.65, .05, .13, .09, HERBS[i]);
}

// Windfalls lie about each fruit tree, and on the Lantern Commons paper lanterns hang in its boughs.
function fruitTree(f, x, z, r, k = 1, hung = false) {
  grownFruitTree(f, x, z, r, k); for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = .8 + r() * 1.5; f.block(x + Math.cos(a) * d * k, .02, z + Math.sin(a) * d * k, .13, .12, .13, pick(C.crimson, r)); }
  if (hung) for (let i = 0, n = 4, turn = r() * 6.28; i < n; i++) { const a = turn + (i + (r() - .5) * .5) / n * 6.283, q = (1.5 + r() * .35) * k; paperLantern(f, x + Math.cos(a) * q, 2.34 + r() * .3, z + Math.sin(a) * q, .8 + r() * .22, PAPER[(i + Math.round(x)) % PAPER.length], .2 + r() * .14); }
}

function orchard(f, p, r, G) {
  const w = p.w ?? 12, d = p.d ?? 9;
  const trees = p.trees ?? [{ x: -w * .3, z: -d * .24 }, { x: w * .3, z: -d * .24 }, { x: -w * .3, z: d * .24 }, { x: w * .3, z: d * .24 }];
  for (const t of trees) fruitTree(p.trees ? G : f, t.x, t.z, r, t.size ?? .9 + r() * .16, p.hung);
  if (p.props === false) return;
  crate(f, -.4, 0, -d / 2 + .6, r); crate(f, .45, 0, -d / 2 + .65, r);
  // A wooden picking ladder rests on the ground between the trunks.
  for (const side of [-1, 1]) f.block(w / 2 - .6 + side * .25, .02, 0, .075, .08, 2.3, C.woodLight);
  for (let i = 0; i < 6; i++) f.block(w / 2 - .6, .04, -.95 + i * .38, .58, .07, .08, C.wood);
}

// A long table laid for whoever comes, with cushioned benches: under the pavilion, or out on the grass.
function supper(f, r, length) { supperTable(f, r, { z: -.1, w: length, d: 1.12, places: 4, cloth: 0xe6d9c0, runner: 0x6a3a72 }); for (const side of [-1, 1]) plankBench(f, 0, -.1 + side * 1.08, { long: length + .1, cushion: 0x7a3a62, r }); }
function pergola(f, p, r, G, viewBlocker) {
  const w = Math.min(p.w ?? 10, 10), d = Math.min(p.d ?? 8, 8), px = w / 2 - .7, pz = d / 2 - .65; supper(f, r, Math.min(4.6, w - 3));
  if (p.roof === false) { for (const side of [-1, 1]) { herbPot(f, side * (w / 2 - .7), 0, -d / 2 + .7, r, 1.25); herbPot(f, side * (w / 2 - 1.1), 0, -d / 2 + .5, r, .9); } return; }
  pavilion(f, viewBlocker(f, "pavilion"), r, { w, d, px, pz, trellis: p.trellis });
  for (const s of [-1, 1]) { herbPot(f, s * (px - .5), 0, -pz + .42, r, 1.2); herbPot(f, s * (px - .92), 0, -pz + .36, r, .9); }
}

// A workbench, stocked log rack and wheelbarrow give Rowan's approach a useful
// outdoor yard, without adding a second building beside his workshop.
function workyard(f, p, r) {
  const w = p.w ?? 10, d = p.d ?? 7, back = -d / 2 + .65;
  for (const x of [-1.15, 1.15]) for (const z of [back - .35, back + .35]) f.block(x, 0, z, .13, 1.05, .13, C.beam);
  for (let i = 0; i < 4; i++) f.block(0, 1.05, back - .42 + i * .28, 2.9, .14, .25, vary(C.woodLight, .07, r));
  f.block(0, .28, back, 2.6, .09, .75, C.wood); crate(f, -.6, .37, back, r, "supplies");
  for (const x of [-1.35, 1.35]) f.block(x, 1.18, back - .5, .08, 1.0, .08, C.wood);
  for (let i = 0; i < 4; i++) f.block(0, 1.25 + i * .23, back - .52, 2.8, .14, .07, C.wood);
  for (const [x, head] of [[-.85, .32], [-.3, .22], [.3, .4], [.85, .26]]) {
    f.block(x, 1.38, back - .43, .055, .6, .06, C.woodLight); f.block(x + .06, 1.9, back - .42, head, .13, .1, 0xa3a4a0);
  }
  // Vice, timber offcut and curls of pale shavings.
  f.block(1.04, 1.19, back + .25, .3, .19, .3, C.iron); f.block(1.14, 1.19, back + .5, .12, .28, .12, 0x7b7c7c); f.block(1.14, 1.3, back + .57, .36, .045, .045, C.iron);
  f.block(-.3, 1.2, back, .9, .12, .25, C.cream);
  for (let i = 0; i < 8; i++) f.block((r() - .5) * 2, .025, back + .6 + r() * .75, .14, .035, .05, C.woodLight);
  const rx = -w / 2 + 1.25;
  for (const x of [rx - .88, rx + .88]) for (const z of [-.45, .95]) f.block(x, 0, z, .12, 1.5, .12, C.beam);
  logs(f, rx, .06, .25, r, { long: 1.5, wide: 1.62, rows: 4, R: .17 }); hipRoof(f, r, { x: rx, y: 1.5, z: .25, w: 2.3, d: 2.0, rise: .5, far: .3, course: .26, lift: .06, slates: C.slate });
  wheelbarrow(f, w / 2 - 1.4, .7, r);
  pumpkin(f, 1.2, 1, .48, r, "white"); lantern(f, 1.45, 0, 1.3, .75);
}

// Elowen's open-air book cupboard, a cushioned seat and potting shelf make a
// reading court that shares the conservatory's colours without another house.
function reading(f, p, r) {
  const w = p.w ?? 9, d = p.d ?? 7, z = -d / 2 + .65;
  parkBench(f, 0, .5, r);
  f.block(-.55, .56, .35, .7, .11, .48, C.plum); f.block(.43, .56, .35, .65, .11, .48, 0x80739b);
  f.block(-.2, .68, .52, .58, .035, .36, C.cream); f.block(-.2, .72, .52, .025, .025, .36, C.wood);
  // Roofed, front-open book cupboard with individual spines and brass labels.
  const bx = -w / 2 + 1;
  f.block(bx, 0, z, 1.5, .22, .82, C.stone[1]); f.block(bx, .22, z - .3, 1.35, 1.82, .1, C.wood);
  for (const s of [-1, 1]) f.block(bx + s * .65, .22, z, .1, 1.9, .7, C.woodLight);
  for (const y of [.3, .86, 1.43, 2.02]) f.block(bx, y, z, 1.4, .09, .75, C.woodLight);
  for (let shelf = 0; shelf < 3; shelf++) for (let i = 0; i < 7; i++) {
    const x = bx - .5 + i * .165, y = .39 + shelf * .56, h = .31 + r() * .14, c = pick([C.plum, C.teal[0], C.crimson[0], C.slate[1], C.woodLight], r);
    f.block(x, y, z + .11, .13, h, .35, c); f.block(x, y + .11, z + .292, .09, .035, .015, C.gold);
  }
  hipRoof(f, r, { x: bx, y: 2.1, z, w: 1.86, d: 1.1, rise: .46, far: .24, course: .2, lift: .06, slates: C.slatePlum });
  // A compact potting shelf carries seed trays and labelled bottles.
  const tx = w / 2 - 1.25;
  for (const sx of [-1, 1]) f.block(tx + sx * .75, 0, z, .1, .9, .1, C.beam);
  f.block(tx, .86, z, 1.9, .12, .8, C.woodLight); f.block(tx, .27, z, 1.65, .1, .66, C.wood);
  for (const dx of [-.58, 0, .58]) herbPot(f, tx + dx, .98, z, r, .7);
  wateringCan(f, tx, .37, z); crate(f, tx - .35, 0, 1.8, r, "herbs");
  f.block(1.95, 0, .7, .64, .57, .64, C.stone[1]); f.block(1.95, .57, .7, .86, .1, .86, C.stone[3]); lantern(f, 1.95, .67, .7, .85);
}

// Meadow islands are low: seed heads, lilac flowers, pale mushrooms and leaves
// give the lawn a tended edge without replacing its walkable open ground.
function meadow(f, p, r) {
  const w = p.w ?? (p.r ?? 3) * 2, d = p.d ?? (p.r ?? 3) * 2, count = p.count ?? Math.min(70, Math.round(w * d * .6));
  // Tussocks of blooming bush and fern, with flowers thick about them and thinning outwards.
  const clumps = Math.min(9, Math.max(3, Math.round(w * d / (p.soil ? 16 : 34)))), hearts = [], colours = [C.violet[1], C.cream, C.golden[1], 0xb7a8cb, 0xd0c2ca];
  for (let i = 0; i < clumps; i++) { const a = r() * 6.28, q = Math.sqrt(r()), x = Math.cos(a) * q * w * .36, z = Math.sin(a) * q * d * .36; hearts.push([x, z, pick(colours, r)]); if (i % 2) bush(f, x, z, .75 + r() * .25, r, C.green); fern(f, x + .6, z + .35, r); fern(f, x - .5, z - .5, r); }
  for (let i = 0; i < count * 1.3; i++) {
    const [hx, hz, c] = hearts[i % clumps], a = r() * 6.28, q = r() * r() * 2.6 + .35, x = hx + Math.cos(a) * q, z = hz + Math.sin(a) * q; if (Math.hypot(x / (w * .5), z / (d * .5)) > .94) continue;
    flower(f, x, z, r() < .7 ? c : pick(colours, r), r, .85 + r() * .4);
  }
}

const BUILDERS = { garden, orchard, pergola, workyard, reading, meadow, path() {} };

// The view supplies only clusters clear of saved player decorations. Combined here, the whole layer is a few draws.
export function buildVillageNeighbourhoods(selectedClusters = []) {
  const clusters = Array.isArray(selectedClusters) ? selectedClusters : selectedClusters.clusters ?? [], v = new GardenVoxels(), featureBoxes = {}, paths = [], laid = new Map(), viewBlockers = [];
  let blockerID = 0;
  // What may hide the walker carries its view-only number through the build, and its bounds are taken from what was
  // really written, terrain and turning included.
  const count = () => v.solid.length + v.glow.length + Object.values(v.slabs ?? {}).reduce((n, list) => n + list.length, 0);
  const noted = (piece, at, x, y, z) => { const { min, max } = viewBlockers[blockerID - 1].bounds; piece[at] = blockerID; [x, y, z].forEach((half, axis) => { min[axis] = Math.min(min[axis], piece[axis] - half); max[axis] = Math.max(max[axis], piece[axis] + half); }); };
  const writer = {
    block(...args) { const list = args[7] ? v.glow : v.solid, before = list.length; v.block(...args); if (blockerID && list.length > before) { const b = list[list.length - 1]; noted(b, 7, b[3] / 2, b[4] / 2, b[5] / 2); } return this; },
    slab(...args) {
      const o = args[7] ?? {}, kind = o.glow ? "panes" : o.whole ? "boards" : "slates", before = v.slabs?.[kind].length ?? 0; v.slab(...args); const list = v.slabs?.[kind];
      if (blockerID && list?.length > before) { const b = list[list.length - 1], [, , , w, h, d, , yaw, pitch, roll] = b, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)); noted(b, 10, (c * w + s * d) / 2, (h + Math.abs(Math.sin(roll)) * w + Math.abs(Math.sin(pitch)) * d) / 2, (s * w + c * d) / 2); }
      return this;
    },
    sheet(...args) { v.sheet(...args); return this; }, grow(...args) { v.grow(...args); return this; },
  };
  const G = ground(writer), viewBlocker = (f, kind) => {
    const id = viewBlockers.length + 1; viewBlockers.push({ id, kind, bounds: { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] } });
    const tagged = (name) => function (...args) { const previous = blockerID; blockerID = id; try { f[name](...args); } finally { blockerID = previous; } return this; };
    return { block: tagged("block"), slab: tagged("slab"), sheet: f.sheet, grow: f.grow };
  };
  for (let i = 0; i < clusters.length; i++) {
    const p = clusters[i], builder = BUILDERS[p.kind];
    if (!builder) continue;
    const r = seeded(p.seed ?? seedFor(p.id ?? p.kind)), before = count(), x = p.x ?? 0, z = p.z ?? 0, f = frame(writer, x, z, p.facing ?? "south", groundHeight(x, z));
    for (const path of p.paths ?? []) { flagPath(G, path, r, laid); paths.push(path); }
    builder(f, p, r, G, viewBlocker);
    for (const h of p.hedges ?? []) hedge(G, h.x, h.z, h.w, h.d, h.h ?? .68, r);
    for (const l of p.lanterns ?? []) crook(G, l.x, l.z, l.turn ?? 0);
    featureBoxes[p.id ?? `${p.kind}-${i}`] = count() - before;
  }
  const group = v.build({ detailShadows: false, small: .3, glow: 1.6 }), boxes = count(), small = b => Math.max(b[3], b[4], b[5]) < .3;
  const batches = [v.solid.filter(b => !small(b)), v.solid.filter(small), v.glow].filter(list => list.length);
  for (let i = 0; i < batches.length; i++) group.children[i].userData.neighbourhoodVisibilityIDs = Uint16Array.from(batches[i], b => b[7] ?? 0);
  for (const mesh of group.children) if (mesh.userData.slabs) mesh.userData.neighbourhoodVisibilityIDs = Uint16Array.from(v.slabs[mesh.userData.slabs], b => b[10] ?? 0);
  group.name = "village neighbourhoods";
  group.userData.spread = "native";
  group.userData.activeIDs = clusters.filter(p => BUILDERS[p.kind]).map(p => p.id);
  group.userData.paths = paths;
  group.userData.obstacles = clusters.flatMap(p => p.solids ?? []);
  group.userData.featureBoxes = featureBoxes;
  group.userData.viewBlockers = viewBlockers;
  group.userData.visualBudget = { boxes, meshes: group.children.length, addedLights: 0 };
  // The cubes' geometry is everyone's; the instances, the cloth and the materials are this layer's own, and go when
  // the view rebuilds it round a saved decoration.
  let disposed = false;
  group.userData.dispose = () => {
    if (disposed) return;
    disposed = true;
    const materials = new Set();
    group.traverse(mesh => {
      if (!mesh.isMesh) return;
      if (mesh.isInstancedMesh) mesh.dispose(); else mesh.geometry.dispose();
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
    });
    for (const material of materials) material.dispose();
    group.clear();
  };
  return group;
}
