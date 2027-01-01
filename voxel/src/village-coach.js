// The carriage at the village gate: a pumpkin of dark amber lacquer slung on gilt springs, its windows lit, drawn by a
// pale horse whose mane burns like marsh-light. Its front looks towards +z. Sizes are in the writer's own units.
import { seeded, vary } from "./voxels.js";
import { strut } from "./village-roofs.js";
import { hang, valance, GILT } from "./village-canvas.js";
import { C, shade, lantern, cartWheel, mothRelief } from "./village-models.js";

const TAU = Math.PI * 2, board = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);
const RIND = [0xb05a1e, 0xa24f1a, 0xbc6622, 0x984716], VELVET = 0x5a2452, WALNUT = 0x3a2226;
const path = (f, points, w, colour, deep = w) => { for (let i = 0; i + 1 < points.length; i++) strut(f, points[i], points[i + 1], w, i % 2 ? shade(colour, .9) : colour, deep); };
// A gilt curl from (y, z), wound in on itself, in the plane x = X.
const curl = (f, X, y, z, R, from, dir, w = .07, turns = 1.35, n = 11) => path(f, Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = from + dir * t * TAU * turns, q = R * (1 - t * .8); return [X, y + Math.sin(a) * q, z + Math.cos(a) * q]; }), w, GILT);

export function pumpkinCoach(f, r = seeded(23)) {
  const Y = 2.02, RX = 1.3, RY = 1.12, RZ = 1.42, lobes = 14, rows = 9;
  // The body: fourteen lobes, each two facets that meet in a rounded back, with a dark crease between neighbours.
  f.block(0, Y - .8, 0, 1.6, 1.6, 1.8, 0x2a1418);
  const at = (a, e, k = 1) => { const c = Math.cos(e) ** .82 * k; return [Math.sin(a) * RX * c, Y + Math.sin(e) * RY * k, Math.cos(a) * RZ * c]; };
  for (let i = 0; i < lobes; i++) {
    const a = i / lobes * TAU, half = Math.PI / lobes, side = Math.abs(Math.sin(a)) > .98;
    for (let j = 0; j < rows; j++) {
      const e0 = -1.32 + j / rows * 2.72, e1 = -1.32 + (j + 1) / rows * 2.72, e = (e0 + e1) / 2; if (side && e > -.42 && e < .56) continue;
      for (const s of [-1, 1]) { const b = a + s * half * .5, p = at(b, e0), q = at(b, e1), m = at(b, e, 1.012), long = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), wide = Math.hypot(at(b - half * .5, e)[0] - at(b + half * .5, e)[0], at(b - half * .5, e)[2] - at(b + half * .5, e)[2]), yaw = Math.atan2(m[0] / RX, m[2] / RZ) + s * .2, flat = Math.hypot(p[0] - q[0], p[2] - q[2]) * Math.sign(Math.hypot(p[0], p[2]) - Math.hypot(q[0], q[2]) || 1);
        if (Math.abs(m[0]) > RX * .6 && Math.abs(m[2]) < .5 && m[1] > Y - 1 && m[1] < Y + .5) continue;
        f.slab?.(m[0], m[1], m[2], wide + .05, .1, long + .06, vary(j < 2 ? shade(RIND[(i + j) % 4], .8) : RIND[(i * 3 + j) % 4], .05, r), { yaw, pitch: Math.atan2(q[1] - p[1], flat), whole: true }); }
    }
    const c = a + half; path(f, Array.from({ length: 8 }, (_, j) => at(c, -1.2 + j / 7 * 2.55, 1.005)), .05, 0x6a2c12);
  }
  // Gilt bands at its waist and shoulder, a row of studs, and a stalk with leaves and tendrils on top.
  for (const [e, w] of [[-.5, .07], [.62, .055]]) path(f, Array.from({ length: 33 }, (_, i) => at(i / 32 * TAU, e, 1.05)), w, GILT); for (let i = 0; i < 20; i++) { const [x, y, z] = at((i + .5) / 20 * TAU, -.5, 1.075); f.block(x, y - .04, z, .07, .08, .07, 0xf0cd7c); }
  path(f, [[0, Y + 1.0, 0], [.02, Y + 1.32, -.04], [.1, Y + 1.56, -.16], [.24, Y + 1.72, -.24]], .2, 0x5c6a34); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; board(f, Math.sin(a) * .3, Y + 1.1, Math.cos(a) * .3, .26, .05, .42, i % 2 ? 0x4e6a34 : 0x5f7d3c, { yaw: a, pitch: -.3 }); board(f, Math.sin(a) * .54, Y + 1.0, Math.cos(a) * .54, .15, .045, .22, 0x6e8c46, { yaw: a, pitch: -.7 }); }
  for (const [a, dir] of [[.8, 1], [3.6, -1], [5.2, 1]]) path(f, Array.from({ length: 10 }, (_, i) => { const t = i / 9, q = .22 * (1 - t * .7), w = a + dir * t * 7; return [Math.sin(a) * (.34 + t * .3) + Math.sin(w) * q * t, Y + 1.12 + t * .28 + Math.cos(w) * q * t, Math.cos(a) * (.34 + t * .3)]; }), .028, 0x86a04c);
  // A door each side: a round-headed window with velvet drawn back, a panel below it and a brass handle.
  for (const s of [-1, 1]) {
    const X = s * (RX + .06), H = .3; f.block(X - s * .06, Y - 1.0, 0, .1, 1.62, .84, WALNUT); f.block(X, Y - .92, 0, .05, .46, .68, 0x8c3f1c); board(f, X + s * .03, Y - .69, 0, .03, .22, .22, GILT, { pitch: Math.PI / 4 }); f.block(X, Y - .42, 0, .09, .05, .82, GILT);
    f.block(X, Y - .36, 0, .05, .52, .62, 0xe2a552, true); for (let i = 0; i < 4; i++) f.block(X, Y + .16 + i * .07, 0, .05, .07, .62 * Math.cos(i / 4 * 1.35), 0xe2a552, true);
    path(f, [[X + s * .03, Y - .38, -.34], [X + s * .03, Y + .16, -.34], ...Array.from({ length: 9 }, (_, i) => { const t = Math.PI * (1 - i / 8); return [X + s * .03, Y + .16 + Math.sin(t) * H, Math.cos(t) * .34]; }), [X + s * .03, Y + .16, .34], [X + s * .03, Y - .38, .34]], .055, GILT); f.block(X + s * .02, Y - .36, 0, .03, .78, .035, GILT);
    for (const e of [-1, 1]) { hang(f, [[X + s * .035, Y - .3, e * .32], [X + s * .035, Y - .3, e * .22], [X + s * .035, Y + .34, e * .04], [X + s * .035, Y + .3, e * .3]], VELVET, { thin: .7 }); } f.block(X + s * .07, Y - .58, .26, .06, .05, .12, 0xf0cd7c);
    // A step under each door, and lamps on the shoulders.
    f.block(s * 1.12, .62, 0, .34, .05, .5, WALNUT); f.block(s * 1.12, .59, 0, .36, .03, .54, GILT); for (const e of [-1, 1]) strut(f, [s * 1.0, .64, e * .22], [s * .8, 1.1, e * .3], .04, GILT);
    strut(f, [s * .84, Y + .34, 1.02], [s * 1.16, Y + .42, 1.3], .05, GILT); lantern(f, s * 1.18, Y - .1, 1.32, .72);
  }
  // Below it a gilt perch on two axles, slung from four curled springs.
  for (const s of [-1, 1]) path(f, [[s * .42, 1.02, -1.55], [s * .42, .9, -.8], [s * .42, .86, 0], [s * .42, .94, .9], [s * .42, 1.12, 1.62]], .11, WALNUT, .13); for (const [z, R] of [[-1.28, .76], [1.38, .58]]) { f.block(0, R - .06, z, 2.2, .12, .13, WALNUT); f.block(0, R + .06, z, .9, .2, .16, shade(WALNUT, 1.3)); for (const s of [-1, 1]) cartWheel(f, s * 1.16, R, z, R, { n: 16, spokes: 10, spoke: 0x8a3f1c, w: .1 }); }
  for (const s of [-1, 1]) for (const [z, dir] of [[-1.62, 1], [1.62, -1]]) { path(f, [[s * .62, .98, z], [s * .64, 1.3, z - dir * .12], [s * .66, 1.62, z - dir * .06], [s * .66, 1.86, z + dir * .1]], .085, GILT); curl(f, s * .66, 1.86, z + dir * .28, .19, dir > 0 ? Math.PI : 0, dir > 0 ? -1 : 1); curl(f, s * .62, .98, z - dir * .2, .2, dir > 0 ? 0 : Math.PI, dir > 0 ? -1 : 1); strut(f, [s * .66, 1.72, z + dir * .24], [s * .6, 1.34, z + dir * .62], .05, WALNUT); }
  // The box seat, its footboard and a fringe; behind, a rack with trunks strapped down.
  f.block(0, 1.46, 1.74, 1.24, .1, .56, WALNUT); f.block(0, 1.56, 1.74, 1.16, .13, .5, VELVET); f.block(0, 1.66, 1.74, 1.04, .05, .4, shade(VELVET, 1.3)); for (const s of [-1, 1]) path(f, [[s * .6, 1.5, 1.98], [s * .62, 1.8, 1.92], [s * .62, 1.84, 1.6], [s * .6, 1.98, 1.5]], .05, GILT); board(f, 0, 1.2, 2.18, 1.16, .06, .56, WALNUT, { pitch: -.85 }); board(f, 0, 1.4, 2.37, 1.2, .07, .07, GILT); for (const s of [-1, 1]) strut(f, [s * .42, 1.1, 1.5], [s * .42, 1.04, 2.02], .08, WALNUT);
  valance(f, r, { points: Array.from({ length: 7 }, (_, i) => [-.6 + i * .2, 1.5, 2.03]), drop: .2, colours: [VELVET, shade(VELVET, 1.25)], bobbles: true, lit: .2 });
  f.block(0, .98, -1.95, 1.3, .07, .7, WALNUT); for (const [x, y, w, h, d, c] of [[-.22, 1.05, .76, .36, .5, 0x4a2c34], [.42, 1.05, .4, .3, .46, 0x2e4450], [-.12, 1.41, .52, .22, .4, 0x7a4a2c]]) { f.block(x, y, -1.95, w, h, d, c); f.block(x, y + h * .62, -1.95, w + .02, .03, d + .02, shade(c, .6)); for (const s of [-1, 1]) { f.block(x + s * w * .3, y, -1.95, .05, h + .015, d + .02, GILT); f.block(x + s * w * .3, y + h * .55, -1.95 - d / 2 - .01, .08, .07, .03, 0xf0cd7c); } }
  f.block(.42, 1.35, -1.95, .3, .2, .3, 0x9a7aac); f.block(.42, 1.52, -1.95, .33, .05, .33, 0x7a5a90); mothRelief(f, 0, Y - .1, -RZ - .05, .52, GILT);
  // The shafts run forward either side of the horse.
  for (const s of [-1, 1]) path(f, [[s * .5, .98, 1.5], [s * .52, 1.1, 2.4], [s * .5, 1.3, 3.4], [s * .46, 1.36, 4.5]], .07, WALNUT); f.block(0, .94, 2.34, 1.04, .07, .09, WALNUT);
  ghostHorse(f, r, 3.72);
}

// A horse stepping out, drawn from joint to joint: withers a little over a person's height.
export function ghostHorse(f, r, z0 = 0) {
  const coat = 0xb4c3e2, deep = 0x93a5cc, hoof = 0x5a5f8a, fire = [0x3f93ae, 0x347fa8, 0x62b2be], p = (x, y, z) => [x, y, z0 + z], limb = (a, b, w, c = coat, d = w) => strut(f, p(...a), p(...b), w, c, d);
  // Barrel, quarters and chest, each a rounded pair of beams.
  limb([0, 1.5, -.78], [0, 1.5, .62], .56, coat, .6); limb([0, 1.5, -.7], [0, 1.52, .56], .42, shade(coat, 1.06), .72); limb([0, 1.44, -.6], [0, 1.44, .5], .66, deep, .4); limb([0, 1.62, -.95], [0, 1.38, -.5], .54, coat, .56); limb([0, 1.74, .4], [0, 1.24, .78], .5, coat, .46);
  // The neck arches; the head is tucked, its cheek deep and its muzzle narrow.
  limb([0, 1.66, .6], [0, 2.08, .98], .32, coat, .5); limb([0, 2.0, .92], [0, 2.44, 1.16], .27, coat, .4); limb([0, 2.36, 1.1], [0, 2.52, 1.3], .26, coat, .3); limb([0, 2.5, 1.18], [0, 2.22, 1.58], .25, coat, .29); limb([0, 2.3, 1.5], [0, 2.08, 1.76], .19, deep, .2); f.block(0, 2.02, z0 + 1.76, .2, .13, .14, 0x7c8cb8);
  for (const s of [-1, 1]) { limb([s * .09, 2.55, 1.18], [s * .12, 2.76, 1.16], .07); f.block(s * .13, 2.4, z0 + 1.36, .03, .07, .08, 0x9fe8f4, true); f.block(s * .08, 2.06, z0 + 1.835, .04, .04, .02, hoof); }
  // One foreleg lifted, the others carrying it.
  const leg = (x, joints) => { const n = joints.length; for (let i = 0; i + 1 < n; i++) limb([x, ...joints[i]], [x, ...joints[i + 1]], i ? .15 : .22, i ? deep : coat, i ? .16 : .3); const [y, z] = joints[n - 1]; for (const [dy, w] of [[0, .22], [.1, .19]]) f.block(x, y + dy - .06, z0 + z + .02, w, .1, w + .04, dy ? shade(hoof, 1.3) : hoof); f.block(x, y + .14, z0 + z - .04, .2, .12, .22, 0xc8d6ee); };
  leg(-.19, [[1.36, .6], [1.02, .94], [.66, .74]]); leg(.19, [[1.36, .6], [.72, .62], [.06, .6]]); leg(-.2, [[1.4, -.72], [.78, -1.0], [.06, -.86]]); leg(.2, [[1.4, -.68], [.76, -.72], [.06, -.52]]);
  // Mane, forelock and tail: cold flame, thinning as it streams back.
  for (let i = 0; i < 22; i++) { const t = i / 21, y = 1.86 + t * .78, z = .62 + t * .56 - Math.max(0, t - .8) * .1, k = .06 + Math.sin(t * Math.PI) * .07, s = i % 3 - 1; f.block(s * .035, y, z0 + z - .2 - k, .1, .12 + k, .14 + k, fire[i % 3], true); if (i % 2) f.block(s * .06, y + .1 + k, z0 + z - .36 - k * 1.6, .06, .1 + k, .08, fire[(i + 1) % 3], true); }
  for (let i = 0; i < 4; i++) f.block((i % 2 - .5) * .06, 2.5 - i * .07, z0 + 1.32 + i * .05, .08, .1, .06, fire[i % 3], true); for (let i = 0; i < 16; i++) { const t = i / 15, w = .1 + Math.sin(t * Math.PI) * .1; f.block(Math.sin(i * 1.7) * .05, 1.66 - t * 1.0 - t * t * .1, z0 - 1.06 - Math.sin(t * 2.2) * .34, w, .13, w * 1.1, fire[i % 3], true); }
  // Harness: collar, girth and a saddle-pad in plum and gilt, a bridle, bells and a plume.
  const plum = 0x5a2452; for (const s of [-1, 1]) { limb([s * .27, 1.18, .74], [s * .25, 1.86, .52], .09, plum, .13); limb([s * .3, 1.2, .76], [s * .28, 1.84, .54], .035, GILT, .05); limb([s * .32, 1.22, -.02], [s * .3, 1.8, -.02], .05, plum, .16); f.block(s * .35, 1.42, z0 - .02, .04, .12, .12, GILT); limb([s * .33, 1.4, .6], [s * .33, 1.42, -.7], .035, plum, .07); limb([s * .14, 2.46, 1.24], [s * .12, 2.18, 1.64], .025, plum, .045); limb([s * .14, 2.34, 1.2], [s * .13, 2.24, 1.44], .025, GILT, .04); limb([s * .13, 2.2, 1.56], [s * .34, 1.72, .1], .02, plum); }
  f.block(0, 1.84, z0 - .02, .56, .06, .5, plum); f.block(0, 1.9, z0 - .02, .5, .03, .42, GILT); f.block(0, 1.92, z0 - .02, .4, .06, .32, shade(plum, 1.3)); limb([0, 1.18, .8], [0, 1.14, .74], .56, plum, .1); for (let i = 0; i < 5; i++) f.block(-.2 + i * .1, 1.08, z0 + .84, .07, .08, .07, 0xf0cd7c); f.block(0, 2.62, z0 + 1.16, .08, .1, .08, GILT); for (const [y, w, c] of [[2.7, .12, 0x8a4a90], [2.82, .15, 0xa060a6], [2.96, .11, 0xc08ac4]]) f.block(0, y, z0 + 1.14 - (y - 2.7) * .4, w * .7, .14, w, c);
}
