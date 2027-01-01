// What the crew keeps about the yard: the old well, a cart of the day's picking, the scarecrow and its crow, a
// barrow, a kettle over the fire, urns by the arch, and, once the field has grown, a heap of the harvest and the
// lantern tree. Where each stands is in content/farm-layout.js FARM_FURNITURE, which whoever walks the farm goes round.
import { vary } from "./voxels.js";
import { COL, gourd, lantern, fallenLeaf } from "./world.js";
import { FARM_FURNITURE as AT } from "./content/farm-layout.js";

const STONE = [0x7d7388, 0x6d6478, 0x8b8095, 0x5f576b], OAK = [0x6d452a, 0x7a5032, 0x623c24], pick = (list, r) => list[(r() * list.length) | 0];
const HARVEST = [0xf0821e, 0xe8b23a, 0xf0821e, 0xd9d2ff, 0x9d55e6, 0xe0701a, 0xf0821e];
// A spoked wheel standing across z, its tyre in iron.
function wheel(v, x, y, z, radius, thick = .1) {
  const n = Math.round(radius * 34); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; v.block(x + Math.cos(a) * radius, y + Math.sin(a) * radius - .05, z, .11, .11, thick, i % 3 ? COL.woodLight : COL.wood); v.block(x + Math.cos(a) * (radius + .06), y + Math.sin(a) * (radius + .06) - .03, z, .07, .07, thick * .8, COL.iron); }
  for (let i = 0; i < 8; i++) { const a = i * .7854; for (let q = .14; q < radius; q += .09) v.block(x + Math.cos(a) * q, y + Math.sin(a) * q - .035, z, .07, .07, thick * .6, COL.wood); }
  v.block(x, y - .12, z, .24, .24, thick * 1.5, COL.woodDark); v.block(x, y - .05, z, .1, .1, thick * 1.9, COL.iron);
}

export function well(v, r) {
  const { x, z } = AT.well;
  for (let row = 0; row < 5; row++) { const n = 15, y = row * .17; for (let i = 0; i < n; i++) { const a = (i + (row % 2) * .5) / n * 6.2832, q = .82 - (row === 4 ? -.03 : 0); v.block(x + Math.cos(a) * q, y, z + Math.sin(a) * q * .92, .33 + r() * .04, .165, .3, vary(row === 4 ? 0x968b9f : pick(STONE, r), .07, r)); } }
  for (let i = 0; i < 9; i++) { const a = r() * 6.28; v.block(x + Math.cos(a) * .97, r() * .3, z + Math.sin(a) * .9, .12, .1 + r() * .16, .1, r() < .5 ? 0x4a5a2a : 0x3c4a24); }
  v.block(x, .3, z, 1.36, .1, 1.24, 0x14102a); v.block(x + .12, .4, z + .1, .5, .012, .1, 0x4a3f86); v.block(x - .2, .4, z - .18, .3, .012, .07, 0x6a5cb0);
  for (const d of [-1, 1]) { v.block(x + d * .92, 0, z, .3, .16, .3, 0x5a5262); v.block(x + d * .92, .16, z, .18, 1.86, .18, COL.wood); v.block(x + d * .92, .3, z + .06, .09, 1.6, .1, COL.woodLight); for (let k = 0; k < 4; k++) v.block(x + d * (.8 - k * .08), 1.62 + k * .09, z, .1, .11, .12, COL.woodDark); }
  v.block(x, 1.5, z, 1.75, .14, .14, 0x8a5e3c); for (let k = 0; k < 7; k++) v.block(x - .2 + k * .065, 1.47, z, .05, .2, .2, k % 2 ? 0xb59a6a : 0x9a7f52); v.block(x + 1.08, 1.5, z, .1, .1, .1, COL.iron); v.block(x + 1.13, 1.36, z + .1, .06, .3, .06, COL.iron); v.block(x + 1.13, 1.32, z + .2, .06, .06, .2, COL.woodLight);
  v.block(x, .96, z, .035, .56, .035, 0xb59a6a); v.block(x, .62, z, .34, .06, .34, COL.iron); v.block(x, .66, z, .31, .3, .31, COL.woodLight); v.block(x, .8, z, .33, .04, .33, COL.iron); v.block(x, .95, z, .24, .02, .24, 0x2a2250);
  // Its roof: fine courses of shingle to a ridge, swept up a little at the eaves.
  for (let k = 0; k < 12; k++) for (const side of [-1, 1]) { const t = k / 12, y = 1.98 + .9 * (t * .82 + t * t * .18), zz = z + side * .86 * (1 - t); for (let i = 0; i < 8; i++) v.block(x - 1.19 + i * .34 + (k % 2) * .06, y, zz, .335, .075, .15, vary(r() < .12 ? 0x5e5a32 : [0x7a3a2c, 0x8a4630, 0x6a3028][(i + k) % 3], .08, r)); }
  v.block(x, 2.9, z, 2.72, .09, .16, COL.woodDark); for (const d of [-1, 1]) { v.block(x + d * 1.38, 2.92, z, .08, .2, .1, 0xc8954a); for (let k = 0; k < 6; k++) v.block(x + d * 1.18, 2.02 + k * .13, z, .06, .14, 1.36 - k * .24, OAK[k % 3]); }
  lantern(v, x - .92, 1.02, z + .38, [], false); v.block(x - .92, 1.86, z + .22, .05, .05, .4, COL.iron);
  for (const [dx, dz, ramp] of [[-1.15, .55, "green"], [1.2, .5, "green"], [.5, 1.05, "straw"]]) v.plant("tuft", x + dx, z + dz, { size: .85, shape: (r() * 4) | 0, ramp, light: .45, turn: r() * 6 }); v.plant("flowers", x + .95, z + .9, { size: 1.1, shape: 1, ramp: "green", light: .6 });
}

export function harvestCart(v, r) {
  const { x, z } = AT.cart;
  for (let i = 0; i < 6; i++) v.block(x, .74, z - .6 + i * .24, 2.5, .08, .225, vary(pick(OAK, r), .06, r)); v.block(x, .62, z, 2.4, .12, .16, COL.woodDark); v.block(x + .25, .55, z, .14, .14, 1.6, COL.iron);
  for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) v.block(x, .84 + k * .19, z + s * .7, 2.56, .15, .07, vary(OAK[k], .06, r)); for (const dx of [-1.18, -.4, .4, 1.18]) v.block(x + dx, .8, z + s * .74, .1, .66, .07, COL.woodDark); wheel(v, x + .25, .58, z + s * .86, .5); }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) v.block(x + s * 1.24, .84 + k * .24, z, .07, .18, 1.36, OAK[k]);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) v.block(x - 1.3 - i * .13, .68 - i * .062, z + s * .4, .15, .085, .085, COL.wood); v.block(x - 2.42, .1, z, .08, .1, .92, COL.woodLight);
  for (let i = 0; i < 46; i++) v.block(x + (r() - .5) * 2.3, .96 + r() * .16, z + (r() - .5) * 1.2, .1 + r() * .4, .05, .05 + r() * .08, vary(pick([0xd8b25c, 0xc49a44, 0xe6c878], r), .06, r));
  const load = [[-.85, -.32, .5], [-.3, -.34, .56], [.3, -.32, .52], [.86, -.3, .54], [-.88, .3, .54], [-.32, .28, .5], [.26, .3, .56], [.84, .3, .5]]; load.forEach(([dx, dz, s], i) => gourd(v, x + dx, 1.06, z + dz, s, HARVEST[i % 7]));
  [[-.56, 0, .5], [.02, .02, .54], [.58, -.02, .48]].forEach(([dx, dz, s], i) => gourd(v, x + dx, 1.42, z + dz, s, HARVEST[(i * 3 + 1) % 7])); gourd(v, x + .02, 1.82, z, .4, 0xd9d2ff);
  gourd(v, x + 1.75, 0, z + .5, .44, 0xf0821e); gourd(v, x + 1.5, 0, z + .95, .3, 0xe8b23a); lantern(v, x + 1.36, 1.02, z + .5, [], false); v.block(x + 1.3, 1.0, z + .5, .2, .06, .06, COL.iron);
  for (let i = 0; i < 9; i++) fallenLeaf(v, r, x - 1.6 + r() * 3.6, z + 1 + r() * .7);
}

// A coat on two poles, stuffed with straw, a sack for a head and a hat gone soft in the rain. The crow is not afraid.
export function scarecrow(v, r) {
  const { x, z } = AT.scarecrow, c = .075, STRAW = [0xd8b25c, 0xe6c878, 0xb98f3e], cloth = (i, j) => (Math.abs(i) < 1 ? 0x5a3218 : j % 6 === 0 || i % 5 === 0 ? 0x6e3c1c : (i + j) % 11 === 3 ? 0x5f7f7a : 0xb8702e);
  v.block(x, 0, z - .06, .14, 2.3, .12, COL.woodDark); v.block(x, 1.62, z - .06, 1.9, .11, .11, COL.wood);
  for (let j = 0; j < 12; j++) { const w = j < 3 ? 5 - (j === 0 ? 1 : 0) : j > 9 ? 4 : 4; for (let i = -w; i <= w; i++) { const d = j < 3 ? .34 : .3; if (j === 0 && r() < .4) continue; v.block(x + i * c, .8 + j * c, z, c, c, d, vary(cloth(i, j), .06, r)); } }
  for (let j = 2; j < 11; j += 3) v.block(x + .01, .82 + j * c, z + .17, .06, .06, .03, 0xe8c070);
  for (const s of [-1, 1]) { for (let i = 5; i < 12; i++) for (let j = 0; j < 3; j++) v.block(x + s * i * c, 1.53 + j * c - (i > 9 ? .03 : 0), z, c, c, .24, vary(cloth(i, j), .06, r)); for (let k = 0; k < 12; k++) v.block(x + s * (.92 + r() * .2), 1.42 + r() * .26, z + (r() - .5) * .22, .12, .035, .035, pick(STRAW, r)); }
  for (let k = 0; k < 20; k++) v.block(x + (r() - .5) * .62, .56 + r() * .24, z + (r() - .5) * .3, .035, .16 + r() * .14, .035, pick(STRAW, r)); for (let k = 0; k < 14; k++) v.block(x + (r() - .5) * .4, 1.66 + r() * .06, z + .12 + (r() - .5) * .2, .12, .04, .04, pick(STRAW, r));
  v.block(x, 1.68, z + .05, .62, .1, .34, 0x7a3a94); v.block(x + .16, 1.42, z + .17, .15, .3, .05, 0x8c4aa8); v.block(x + .16, 1.38, z + .17, .15, .05, .05, 0xe8b23a);
  for (let j = 0; j < 7; j++) { const w = [.36, .46, .5, .52, .5, .46, .38][j]; v.block(x, 1.76 + j * c, z + .02, w, c, w * .88, vary(0xc9a878, .05, r)); }
  for (const dx of [-.12, .12]) { v.block(x + dx, 1.99, z + .245, .1, .1, .03, 0x1e1420); v.block(x + dx + .02, 2.03, z + .262, .03, .03, .01, 0xf0e6d0); } v.block(x, 1.93, z + .25, .06, .07, .04, 0xc8642a);
  [[-.15, 1.87], [-.09, 1.845], [-.03, 1.835], [.03, 1.835], [.09, 1.845], [.15, 1.87]].forEach(([dx, y]) => { v.block(x + dx, y, z + .245, .05, .025, .03, 0x3a2230); v.block(x + dx, y - .02, z + .25, .015, .065, .03, 0x3a2230); });
  for (let k = 0; k < 9; k++) v.block(x + (k % 2 ? .25 : -.25) + (r() - .5) * .05, 2.04 + r() * .2, z + (r() - .5) * .3, .05, .05, .14, pick(STRAW, r));
  v.block(x, 2.27, z + .02, .92, .05, .82, 0x5a3a72); v.block(x - .04, 2.31, z + .02, .8, .03, .7, 0x6c4a86); [[.5, .1], [.46, .1], [.42, .1], [.34, .1], [.26, .09], [.18, .09], [.1, .08]].reduce((y, [w, h], i) => (v.block(x + i * i * .012, y, z + .02 - i * .012, w, h, w * .9, i ? 0x62407c : 0xe8923a), y + h), 2.33); v.block(x + .02, 2.35, z + .26, .11, .08, .02, 0xe8c070);
  // The crow, one eye on the pumpkins.
  const bx = x + .72, by = 1.73; for (const [dx, y, dz, w, h, d, col] of [[0, .05, 0, .24, .17, .17, 0x1c1a2e], [-.02, .2, 0, .17, .06, .14, 0x26233e], [-.13, .17, 0, .15, .15, .14, 0x211f36], [-.23, .19, 0, .1, .05, .05, 0xc88a3a], [.17, .1, 0, .18, .06, .11, 0x15132a], [.27, .13, 0, .1, .04, .08, 0x15132a], [.02, .08, .09, .2, .11, .03, 0x2e2a4c]]) v.block(bx + dx, by + y, z + dz, w, h, d, col); v.block(bx - .15, by + .26, z + .075, .03, .03, .015, 0xffd36a, true); for (const dz of [-.04, .04]) v.block(bx, by - .02, z + dz, .025, .08, .025, 0x8a5a2a);
  hung(v, x - 1.02, .92, z + .12, .28, .74); v.mark("glow", x - 1.02, 1.15, z + .2);
  v.plant("tuft", x - .35, z + .25, { size: .9, shape: 1, ramp: "straw", light: .5 }); v.plant("tuft", x + .3, z + .2, { size: .75, shape: 3, ramp: "green", light: .4 }); gourd(v, x - .55, 0, z + .5, .34, 0xf0821e);
}

export function barrow(v, r) {
  const { x, z } = AT.barrow; wheel(v, x - .72, .27, z, .2, .1); for (const s of [-1, 1]) { for (let i = 0; i < 13; i++) v.block(x - .66 + i * .14, .3 + i * .017, z + s * .3, .16, .07, .07, COL.wood); v.block(x + .55, 0, z + s * .3, .08, .4, .08, COL.woodDark); v.block(x + 1.1, .5, z + s * .3, .2, .08, .08, 0x3a2a34); }
  for (let j = 0; j < 4; j++) { const g = j * .06; for (const s of [-1, 1]) { v.block(x + .02, .42 + j * .09, z + s * (.32 + g), 1.0 + g * 2, .09, .06, vary(OAK[j % 3], .06, r)); v.block(x + .02 + s * (.5 + g), .42 + j * .09, z, .06, .09, .64 + g * 2, vary(OAK[j % 3], .06, r)); } } v.block(x + .02, .38, z, 1, .06, .64, COL.woodDark);
  [[-.24, -.14, .42, 0], [.24, .1, .46, 3], [-.16, .2, .32, 1], [.3, -.2, .3, 4]].forEach(([dx, dz, s, c]) => gourd(v, x + dx, .62, z + dz, s, HARVEST[c])); gourd(v, x - 1.3, 0, z + .3, .32, 0xe8b23a);
}

// Stones round a fire, a kettle on its tripod, and split logs to sit on.
export function fireRing(v, r) {
  const { x, z } = AT.fire; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.2832; v.block(x + Math.cos(a) * .66, 0, z + Math.sin(a) * .58, .28, .16 + r() * .08, .24, vary(pick(STONE, r), .08, r)); } v.block(x, 0, z, 1.0, .04, .86, 0x241a1c);
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + .3; for (let q = 0; q < 5; q++) v.block(x + Math.cos(a) * q * .1, .06 + (5 - q) * .045, z + Math.sin(a) * q * .1, .13, .1, .13, q > 2 ? 0x3a241c : 0x2a1614); }
  for (const [dx, dz, w, h, c] of [[0, 0, .3, .07, 0xd8481a], [-.12, .06, .12, .1, 0xe86a22], [.12, -.02, .12, .09, 0xe86a22], [.2, .1, .1, .06, 0xb83a14], [-.22, -.04, .1, .06, 0xb83a14]]) v.block(x + dx, .12, z + dz, w, h, w, c, true);
  for (const [dx, dz] of [[-.62, .4], [.62, .4], [0, -.62]]) for (let q = 0; q < 14; q++) { const t = q / 13; v.block(x + dx * (1 - t), t * 1.5, z + dz * (1 - t), .06, .13, .06, COL.iron); } v.block(x, 1.08, z, .03, .42, .03, 0x3a3038);
  v.block(x, .8, z, .34, .05, .34, 0x2a2430); v.block(x, .85, z, .42, .2, .42, 0x3a3240); v.block(x, 1.05, z, .32, .05, .32, 0x4a4050); v.block(x, 1.1, z, .08, .06, .08, 0xc8954a); v.block(x + .27, .92, z, .16, .06, .07, 0x3a3240); v.mark("glow", x, .8, z + .1);
  for (const s of [-1, 1]) { const lx = x + s * 1.24; for (let q = 0; q < 3; q++) v.block(lx, .08 + q * .1, z + .1, .4 - (q === 2 ? .02 : q === 0 ? .1 : 0), .1, 1.15, vary(q === 2 ? 0xb58a58 : 0x4a3024, .06, r)); for (const dz of [-.46, .66]) v.block(lx, .06, z + dz, .28, .28, .03, 0xa87c4c); }
}

// A stone urn with a clipped ball of box and late flowers in it.
export function urn(v, r, x, z, ramp = "green") {
  for (const [y, w, h, c] of [[0, .56, .1, 0x5e5669], [.1, .34, .1, 0x766c82], [.2, .5, .1, 0x82788e], [.3, .6, .16, 0x8f8498], [.46, .68, .07, 0xa094a8]]) v.block(x, y, z, w, h, w, vary(c, .04, r)); v.block(x, .5, z, .54, .05, .54, 0x2e1f16);
  v.plant(ramp === "green" ? "blooming" : "bush", x, z, { y: .5, size: .58, shape: (r() * 3) | 0, ramp, light: .55, turn: r() * 6 });
}

// Once the field has grown: the day's harvest heaped among barrels and sacks, and an old bare tree hung with lanterns.
export function harvestHeap(v, r, front) {
  const x = AT.heap.x, z = front + AT.heap.back; let i = 0;
  for (const [y, rings] of [[0, [[1.28, 12, .56], [.68, 7, .56], [0, 1, .5]]], [.42, [[.92, 9, .52], [.36, 4, .5]]], [.82, [[.54, 6, .48], [0, 1, .5]]], [1.18, [[.2, 3, .42]]], [1.5, [[0, 1, .4]]]]) for (const [q, n, s] of rings) for (let k = 0; k < n; k++) { const a = k / n * 6.2832 + y * 2; gourd(v, x + Math.cos(a) * q * 1.12, y, z + Math.sin(a) * q * .82, s * (.92 + r() * .16), HARVEST[(i++ * 3 + (r() * 2 | 0)) % 7]); }
  for (const [dx, dz] of [[-2.05, -.2], [-1.8, .68]]) { [.5, .58, .62, .58, .5].forEach((w, k) => v.block(x + dx, k * .16, z + dz, w, .16, w, vary(0x6e4228, .05, r))); for (const y of [.14, .6]) v.block(x + dx, y, z + dz, .63, .045, .63, 0x2a2020); gourd(v, x + dx, .8, z + dz, .34, dz > 0 ? 0xe8b23a : 0xd9d2ff); }
  for (const [dx, dz, c] of [[1.9, .3, 0xb59a72], [2.02, -.42, 0xa3885f]]) { [[.52, .16], [.6, .18], [.58, .16], [.46, .12], [.3, .08]].reduce((y, [w, h], k) => (v.block(x + dx, y, z + dz, w, h, w * .86, vary(c, .04, r)), y + h), 0); v.block(x + dx, .66, z + dz, .2, .07, .2, 0x7a3a2a); v.block(x + dx, .73, z + dz, .3, .1, .26, vary(c, .05, r)); }
  for (let k = 0; k < 16; k++) fallenLeaf(v, r, x - 2.4 + r() * 4.8, z + .8 + r() * 1.1);
}
// A small lantern on a chain; the tree they hang in marks one light for them all.
function hung(v, x, y, z, long, s = .62) {
  v.block(x, y + .5 * s, z, .025, long, .025, COL.iron); v.block(x, y, z, .4 * s, .07 * s, .4 * s, COL.iron); v.block(x, y + .07 * s, z, .28 * s, .4 * s, .28 * s, 0xffa640, true); v.block(x, y + .13 * s, z + .01, .12 * s, .2 * s, .28 * s, 0xffdc8e, true);
  for (const dx of [-.16, .16]) for (const dz of [-.16, .16]) v.block(x + dx * s, y + .06 * s, z + dz * s, .05 * s, .43 * s, .05 * s, COL.iron); v.block(x, y + .48 * s, z, .44 * s, .08 * s, .44 * s, COL.iron); v.block(x, y + .56 * s, z, .2 * s, .1 * s, .2 * s, 0xc8954a);
}
export function lanternTree(v, r, front) {
  const x = AT.tree.x, z = front + AT.tree.back; v.plant("tree", x, z, { size: .72, shape: 3, ramp: "amber", light: .4, turn: 0, warm: .3 }); v.mark("shade", x, .8, z); v.mark("glow", x + .1, 1.6, z + 1.15);
  for (const [dx, y, dz, long] of [[-1.25, 1.05, .55, .7], [-.55, .78, 1.15, .9], [.3, 1.12, 1.3, .6], [1.0, .86, .85, .85], [1.45, 1.25, .1, .6]]) hung(v, x + dx, y, z + dz, long);
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.2832; v.block(x + Math.cos(a) * 1.02, 0, z + Math.sin(a) * .88, .36, .17 + r() * .07, .3, vary(pick(STONE, r), .07, r)); } v.block(x, 0, z, 1.75, .09, 1.45, 0x35261c);
  for (let i = 0; i < 8; i++) { const a = r() * 6.28, q = .5 + r() * .35; v.plant(i % 3 ? "tuft" : "flowers", x + Math.cos(a) * q, z + Math.sin(a) * q * .85, { y: .07, size: .7 + r() * .25, shape: (r() * 3) | 0, ramp: "green", light: .45, turn: r() * 6 }); } gourd(v, x - .6, .08, z + .62, .36, 0xf0821e); gourd(v, x + .55, .08, z + .66, .3, 0xd9d2ff);
}
