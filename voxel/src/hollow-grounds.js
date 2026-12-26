// What grows and stands about the Hollow House, a group of its own beside the building: ivy up its walls, two beds
// behind low crooked railings, headstones, a bare tree with a crow in it. Neglect lets it all run; each restoration
// clips it back and lights another lamp. The way to the door and both walks in front stay clear.
import { Voxels, seeded, vary } from "./voxels.js";
import { hollowExteriorSpec } from "./hollow-exterior.js";
import { clearShared } from "./farm-foliage.js";

const IRON = 0x2e2a38, STONE = [0x8b8298, 0x7a7186, 0x988fa4, 0x6c6478];
// The two beds, either side of the door, in the house's own coordinates (content/farm-layout.js walks round them).
export const HOLLOW_BEDS = Object.freeze([{ x0: -4.1, x1: -1.45 }, { x0: 1.45, x1: 3.75 }]);
const BED = { z0: 2.55, z1: 3.45 };

function headstone(v, r, x, z, w, tall, kind, lean) {
  const n = Math.round(tall / .09), tone = STONE[(r() * 3) | 0];
  for (let k = 0; k < n; k++) { const t = (k + .5) / n, q = kind === 1 && t > .3 && t < .5 ? w * 1.45 : kind === 1 ? w * .42 : t > .7 ? w * Math.sqrt(Math.max(.05, 1 - ((t - .7) / .32) ** 2)) : w; v.block(x + lean * k * .012, k * .09, z, q, .092, .15, vary(r() < .1 && t < .4 ? 0x5c6a36 : tone, .06, r)); }
  if (kind !== 1) { v.block(x + lean * n * .006, tall * .56, z + .08, w * .5, .03, .02, 0x4a4256); v.block(x + lean * n * .005, tall * .44, z + .08, w * .36, .03, .02, 0x4a4256); if (kind === 2) { v.block(x + lean * n * .007, tall * .7, z + .08, .1, .1, .02, 0x4a4256); } }
  v.block(x, 0, z + .22, w * 1.15, .09, .34, 0x3a2a20);
}
// Low iron railings, spear-headed, that lean where the ground has gone from under them.
function railing(v, r, x0, x1, z, worn) {
  const n = Math.round((x1 - x0) / .19); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; if (worn && r() < .12) continue; const lean = worn ? (r() - .5) * .09 : 0, tall = i % 5 ? .56 : .7; for (let k = 0; k < 4; k++) v.block(x + lean * k * .3, k * tall / 4, z, .045, tall / 4 + .01, .045, IRON); v.block(x + lean, tall, z, .09, .09, .06, worn ? IRON : 0xc99a52); }
  for (const y of [.16, .46]) { const k = 8; for (let i = 0; i < k; i++) v.block(x0 + (x1 - x0) * (i + .5) / k, y + (worn ? Math.sin(i * 1.1) * .025 : 0), z, (x1 - x0) / k + .01, .04, .04, IRON); }
}
// A stone gate pier with a lantern on it; the forgotten house keeps one of its two lit.
function pier(v, r, x, z, lit) {
  for (let k = 0; k < 5; k++) v.block(x + (r() - .5) * .02, k * .19, z, .4, .185, .4, vary(STONE[(r() * 4) | 0], .07, r)); v.block(x, .95, z, .52, .09, .52, 0xa298ae); v.block(x, 1.04, z, .38, .07, .38, 0x8b8298);
  v.block(x, 1.11, z, .34, .05, .34, IRON); if (lit) { v.block(x, 1.16, z, .24, .32, .24, 0xffa640, true); v.block(x, 1.21, z + .01, .1, .17, .24, 0xffdc8e, true); v.mark("glow", x, 1.75, z); } else v.block(x, 1.16, z, .22, .3, .22, 0x3a3450);
  for (const dx of [-.14, .14]) for (const dz of [-.14, .14]) v.block(x + dx, 1.14, z + dz, .04, .37, .04, IRON); v.block(x, 1.5, z, .4, .06, .4, IRON); v.block(x, 1.56, z, .24, .08, .24, IRON); v.block(x, 1.64, z, .08, .1, .08, 0xc99a52);
}
function crow(v, x, y, z, d) {
  for (const [dx, dy, w, h, q, c] of [[0, .05, .26, .18, .18, 0x25233c], [d * .13, .18, .16, .15, .15, 0x2c2a46], [d * .24, .2, .12, .05, .05, 0xc88a3a], [-d * .18, .1, .2, .07, .12, 0x1a182c]]) v.block(x + dx, y + dy, z, w, h, q, c); v.block(x + d * .15, y + .25, z + .08, .035, .035, .02, 0xffd36a, true);
}

export function buildHollowGrounds(status = "derelict", tier = 1) {
  const spec = hollowExteriorSpec(status, tier), v = new Voxels(), r = seeded(6021), worn = !spec.restored && !spec.working, wild = worn ? 1 : spec.working ? .7 : Math.max(.2, .55 - spec.tier * .07);
  // Ivy: over half the front when nobody lives there, kept to the corners once somebody does.
  const climbs = worn ? [[-3.25, .1, 1.05], [-3.4, 1.5, .95], [-1.3, .1, .8], [3.3, .1, 1.05], [3.35, 1.6, .9], [1.3, .1, .6]] : [[-3.35, .1, 1.15], [3.35, .1, 1.05]];
  climbs.forEach(([x, y, s], i) => v.plant("ivy", x, 2.1, { y, size: s, shape: i % 3, ramp: i % 3 === 1 && worn ? "crimson" : "green", light: .45 + r() * .2 }));
  HOLLOW_BEDS.forEach(({ x0, x1 }, side) => {
    const mid = (x0 + x1) / 2; v.block(mid, 0, (BED.z0 + BED.z1) / 2, x1 - x0, .07, BED.z1 - BED.z0, 0x3a2a20);
    for (let x = x0 + .15; x < x1; x += .27) v.block(x, 0, BED.z1, .25, .1 + r() * .05, .16, vary(STONE[(r() * 4) | 0], .08, r));
    railing(v, r, x0 + .05, x1 - .3, BED.z1 - .02, worn);
    const stones = side ? [[.55, 0, .4, .62, -1.5], [1.45, 2, .44, .5, 1]] : [[.6, 1, .44, .82, 1], [1.45, 0, .42, .58, -2]]; for (const [dx, kind, w, tall, lean] of stones) headstone(v, r, x0 + dx, BED.z0 + .3, w, tall, kind, worn ? lean : lean * .25);
    for (let i = 0; i < 4 + wild * 5; i++) v.plant("tuft", x0 + .15 + r() * (x1 - x0 - .3), BED.z0 + .1 + r() * .75, { size: .6 + wild * .5 + r() * .2, shape: (r() * 4) | 0, turn: r() * 6.28, ramp: worn && r() < .45 ? "straw" : "green", light: .4 + r() * .3 });
    for (let i = 0; i < (worn ? 1 : 4); i++) v.plant("flowers", x0 + .3 + r() * (x1 - x0 - .6), BED.z0 + .35 + r() * .4, { size: 1.05, shape: 2, turn: r() * 6.28, ramp: "green", light: .6 }); if (wild > .5) v.plant("toadstools", side ? x1 - .4 : x0 + .35, BED.z1 - .3, { size: 1.15, shape: side });
    pier(v, r, side ? 1.3 : -1.3, BED.z1 - .06, side === 1 || !worn);
  });
  // Bushes crowd its corners, and an old bare tree leans over the west side with the only tenant in it.
  for (const [x, z, s, ramp] of [[-4.35, 1.9, 1, "green"], [-4.6, .4, 1.15, "plum"], [4.35, .7, 1, "green"], [4.3, -.7, .9, "rust"]]) { v.plant("bush", x, z, { size: s * (.7 + wild * .35), shape: 1, turn: r() * 6, ramp, light: .4 + r() * .2, warm: r() * .5 }); v.mark("shade", x, s * .5, z); }
  if (spec.tier < 4 || !spec.restored) { v.plant("dead", -4.5, 2.2, { size: .95, shape: 2, ramp: "bark", light: .75, turn: .6 }); crow(v, -4.1, 3.05, 2.3, 1); }
  const group = v.build({ detailShadows: false }); group.name = "The Hollow House's grounds";
  return group;
}
export function disposeHollowGrounds(group) { group.removeFromParent(); clearShared(group); }
