// Mothlight's voxel models (handover 73): buildings, the square's fixtures and
// gardens, trees and lamps, and the village's own decor pieces. Most are written
// straight into a district's shared batch through a frame (frame(v, x, z,
// facing)), so the whole Green is a few draws; decor pieces, which move, are
// built on their own (buildVillageDecor). Realm coordinates (x east, z north)
// become three's x and -z; a model's local +z is its front. The look is an
// autumn evening: limestone, brick and black iron, lush clipped greens, crimson
// and gold trees, and every lamp and window already lit.
import { gableRoof, hipRoof, spireRoof, hood, strut } from "./village-roofs.js";
import { Voxels, seeded, vary } from "./voxels.js";
import { cursedFungus } from "./village-blight.js";
import { rampOf } from "./village-foliage.js";
import { mothTreeEnds } from "./content/village-plants.js";

export const C = Object.freeze({
  stone: [0xc2baae, 0xd0c8bc, 0xb1a99d, 0xdcd5ca], stoneDark: [0x8f887f, 0x9c958b, 0x7f786f], cobble: [0x8d8995, 0x9b97a2, 0x7f7b87, 0xa8a4ad],
  brick: [0xa04a33, 0xad5a40, 0x8e402d, 0xb8664a], mortar: 0xd9cbbb, timber: 0x5a3a2a, beam: 0x3e2a20, wood: 0x8c5c3b, woodLight: 0xb07c50,
  plaster: 0xf3e5ca, plasterWarm: 0xecd3ae, plasterLilac: 0xdfd0ea, plasterRose: 0xf0d3c6, plasterSage: 0xd9e0c6,
  slate: [0x4c5079, 0x575b87, 0x444870], slatePlum: [0x5f4879, 0x6b5387, 0x533e6b], terracotta: [0xb5583a, 0xc46a48, 0xa24c32], roofMoss: [0x5a6b4a, 0x667a52],
  iron: 0x27242d, gold: 0xdcab4c, brass: 0xc9973f, glow: 0xff9632, glowSoft: 0xffb45a, window: 0xffb860, glass: 0xd8c4ff,
  leaves: [0xb3352a, 0xd0532c, 0xe8873a, 0x9c2a2a, 0xc8432e], crimson: [0xa8172c, 0xbe2135, 0x8f1226, 0xd2364b], golden: [0xe2a83a, 0xf0c252, 0xcf8f2c, 0xf6d56b],
  green: [0x4c8c3c, 0x5b9f45, 0x417a34, 0x6db250], pine: [0x2f5d46, 0x386c51, 0x29503e], violet: [0x7d4fa3, 0x9461bb, 0x6a4190, 0xa979cf], magenta: [0xb0306a, 0xc8407a, 0x9a2a5e, 0xd85a8a], teal: [0x2a7a6a, 0x3a8a7a, 0x226a5a, 0x4a9a88],
  hedge: [0x3b7733, 0x45853a, 0x336a2d], hedgeTop: [0x5c9f44, 0x68ab4b, 0x52923f], grass: [0x5e9440, 0x6aa047, 0x548838],
  flowers: [0xf28fb5, 0xd6407a, 0xf5d04a, 0xf08a3a, 0x9a6ae0, 0x6a8ef0, 0xf6f0f5, 0xe0403a],
  plum: 0x6a2f58, plumDeep: 0x4a1f3f, cream: 0xf3e6c8, moth: 0xe6d6b0, water: 0x4aa3d8,
});
const pick = (list, r) => list[(r() * list.length) | 0];
// A colour lightened or darkened in place (sRGB channels), for shading by height and side.
export const shade = (hex, k) => ((Math.min(255, ((hex >> 16) & 255) * k) | 0) << 16) | ((Math.min(255, ((hex >> 8) & 255) * k) | 0) << 8) | (Math.min(255, (hex & 255) * k) | 0);

// A frame: a model's local coordinates (x right, z towards its front) placed at
// realm (x, z) facing south, east, north or west, writing into a shared batch.
const FACING = { south: 0, east: 90, north: 180, west: 270 };
export function frame(v, rx, rz, facing = "south", base = 0) {
  const deg = typeof facing === "number" ? facing : FACING[facing] ?? 0, a = deg * Math.PI / 180, c = Math.round(Math.cos(a) * 1e6) / 1e6, s = Math.round(Math.sin(a) * 1e6) / 1e6, X0 = rx, Z0 = -rz, swap = Math.abs(s) > .5;
  return {
    block(x, y, z, w, h, d, colour, glow = false) { v.block(X0 + x * c + z * s, y + base, Z0 - x * s + z * c, swap ? d : w, h, swap ? w : d, colour, glow); return this; },
    at(x, z) { return { x: X0 + x * c + z * s, z: Z0 - x * s + z * c }; },
    slab: v.slab && function (x, y, z, w, h, d, colour, o = {}) { v.slab(X0 + x * c + z * s, y + base, Z0 - x * s + z * c, w, h, d, colour, { ...o, yaw: (o.yaw ?? 0) + a }); return this; },
    mark(kind, x, y, z) { v.mark?.(kind, X0 + x * c + z * s, y + base, Z0 - x * s + z * c); return this; },
    grow: v.grow && function (kind, x, z, o = {}) { v.grow(kind, X0 + x * c + z * s, Z0 - x * s + z * c, { ...o, y: (o.y ?? 0) + base, turn: (o.turn ?? 0) + a }); return this; },
  };
}
// A writer whose z runs north sees everything mirrored: a slab turned one way there is turned the other way here.
export const northward = (o = {}) => ({ ...o, yaw: Math.PI - (o.yaw ?? 0), roll: -(o.roll ?? 0) });
// Writes in realm coordinates directly (x east, z north), for things laid out on the map.
export const realm = (v) => ({ block(x, y, z, w, h, d, colour, glow = false) { v.block(x, y, -z, w, h, d, colour, glow); return this; }, slab: v.slab && function (x, y, z, w, h, d, c, o) { v.slab(x, y, -z, w, h, d, c, northward(o)); return this; }, mark(kind, x, y, z) { v.mark?.(kind, x, y, -z); return this; }, grow: v.grow && function (kind, x, z, o) { v.grow(kind, x, -z, o); return this; } });
// The same writer, a step up (a planter's earth, a sill).
export const raised = (f, up) => ({ block(x, y, z, w, h, d, c, g) { f.block(x, y + up, z, w, h, d, c, g); return this; }, slab: f.slab && function (x, y, z, ...rest) { f.slab(x, y + up, z, ...rest); return this; }, mark(kind, x, y, z) { f.mark?.(kind, x, y + up, z); return this; }, grow: f.grow && function (kind, x, z, o = {}) { f.grow(kind, x, z, { ...o, y: (o.y ?? 0) + up }); return this; } });

// The Quarry's own stone: pale beside the village's, yet dark enough for a lamp to warm it without bleaching it.
export const QUARRY = Object.freeze([0xb8ad9f, 0xaba092, 0xc3b8a8, 0x9e9488]);

// ---- Things that grow --------------------------------------------------------
// A writer that can plant takes grown plants (village-foliage.js); one that cannot (a model on a shelf, a hall's
// potted palm) keeps the boxes further down. Each plant draws the same few numbers whatever it is, so changing how
// one grows never moves its neighbours.
const grown = (f, kind, x, z, r, { ramp = "green", size = 1, y = 0, turn, shape } = {}) => { const any = (r() * 64) | 0, spin = r() * 6.2832; f.grow(kind, x, z, { ramp: rampOf(ramp), size, y, shape: shape ?? any, turn: turn ?? spin, light: .32 + r() * .36, warm: r() }); };
// Leaves on a wall. `turn`: which way the wall looks, 0 being the writer's front (wallTurn for one laid out on the map,
// where z runs north). "creeper" climbs from its foot, "climber" is one in flower, "trail" hangs from y down.
export const wallTurn = (nx, nz) => Math.atan2(nx, -nz);
export function onWall(f, kind, x, z, r, { turn = 0, y = 0, size = 1, ramp = "hedge" } = {}) { if (f.grow) grown(f, kind, x, z, r, { ramp, size, y, turn }); return !!f.grow; }

// ---- Small things -----------------------------------------------------------
export function lantern(f, x, y, z, size = 1, lit = true) {
  const k = size;
  f.block(x, y, z, .34 * k, .07 * k, .34 * k, C.iron);
  f.block(x, y + .07 * k, z, .26 * k, .32 * k, .26 * k, lit ? C.glow : 0x4a3f3a, lit);
  for (const dx of [-.14, .14]) for (const dz of [-.14, .14]) f.block(x + dx * k, y + .05 * k, z + dz * k, .04 * k, .36 * k, .04 * k, C.iron);
  f.block(x, y + .4 * k, z, .38 * k, .07 * k, .38 * k, C.iron); f.block(x, y + .47 * k, z, .22 * k, .08 * k, .22 * k, C.iron); f.block(x, y + .55 * k, z, .06 * k, .1 * k, .06 * k, C.gold);
}
// A glass globe on an iron collar, lit.
function globe(f, x, y, z, k = 1) {
  f.block(x, y, z, .2 * k, .08 * k, .2 * k, C.iron);
  f.block(x, y + .08 * k, z, .2 * k, .42 * k, .2 * k, C.glowSoft, true); f.block(x, y + .14 * k, z, .3 * k, .3 * k, .3 * k, C.glow, true); f.block(x, y + .2 * k, z, .34 * k, .18 * k, .34 * k, C.glow, true);
  for (const [dx, dz] of [[.17, 0], [-.17, 0], [0, .17], [0, -.17]]) f.block(x + dx * k, y + .08 * k, z + dz * k, (dx ? .03 : .05) * k, .42 * k, (dz ? .03 : .05) * k, C.iron);
  f.block(x, y + .5 * k, z, .34 * k, .06 * k, .34 * k, C.iron); f.block(x, y + .56 * k, z, .14 * k, .1 * k, .14 * k, C.iron); f.block(x, y + .66 * k, z, .05 * k, .12 * k, .05 * k, C.gold);
}
// The Green's shared heraldry: carved ivory wings, brass veins and a dark body.
// A shallow relief, so it can dress an existing wall, banner or tree without
// extending a building's footprint. All pieces join its existing voxel batch.
export function mothRelief(f, x, y, z, k = 1, wing = C.moth) {
  for (const side of [-1, 1]) {
    f.block(x + side * .28 * k, y + .35 * k, z, .4 * k, .34 * k, .07 * k, wing);
    f.block(x + side * .55 * k, y + .49 * k, z, .2 * k, .28 * k, .07 * k, wing);
    f.block(x + side * .27 * k, y + .08 * k, z, .34 * k, .22 * k, .07 * k, wing);
    f.block(x + side * .41 * k, y + .44 * k, z - .045 * k, .13 * k, .12 * k, .025 * k, C.plumDeep);
    f.block(x + side * .22 * k, y + .32 * k, z - .05 * k, .28 * k, .035 * k, .025 * k, C.brass);
    f.block(x + side * .1 * k, y + .72 * k, z, .04 * k, .17 * k, .06 * k, C.brass);
  }
  f.block(x, y + .13 * k, z - .04 * k, .1 * k, .57 * k, .12 * k, C.brass);
}

// Banners hang from the existing lamp posts, well above walking height.
export function mothBanner(f, x, y, z, k = 1) {
  f.block(x, y + 1.26 * k, z, 1.12 * k, .065 * k, .065 * k, C.brass);
  f.block(x, y + .22 * k, z, .92 * k, 1.04 * k, .045 * k, C.plumDeep);
  for (const side of [-1, 1]) {
    f.block(x + side * .43 * k, y + .22 * k, z - .026 * k, .045 * k, 1.04 * k, .02 * k, C.gold);
    f.block(x + side * .23 * k, y + .11 * k, z, .43 * k, .14 * k, .045 * k, C.plumDeep);
    f.block(x + side * .34 * k, y + .03 * k, z, .2 * k, .12 * k, .045 * k, C.plumDeep);
  }
  mothRelief(f, x, y + .48 * k, z - .06 * k, .62 * k);
}
// The village's lamp post: a stone foot, a fluted iron post with gilt rings and one or two globes on scrolled arms.
export function lampPost(f, x, z, h = 3.2, r = seeded(1), heads = 2) {
  f.block(x, 0, z, .64, .2, .64, C.stone[1]); f.block(x, .2, z, .46, .46, .46, C.iron); f.block(x, .66, z, .34, .1, .34, C.iron);
  f.block(x, .76, z, .15, h - .76, .15, C.iron); for (const y of [1.1, h * .62]) f.block(x, y, z, .24, .08, .24, C.gold);
  if (heads === 1) { f.block(x, h, z, .22, .1, .22, C.iron); globe(f, x, h + .1, z, 1.15); return; }
  f.block(x, h - .1, z, 1.36, .08, .08, C.iron);
  for (const s of [-1, 1]) { f.block(x + s * .36, h - .32, z, .08, .24, .08, C.iron); f.block(x + s * .52, h - .4, z, .3, .08, .08, C.iron); globe(f, x + s * .64, h - .02, z, 1); }
  f.block(x, h - .02, z, .16, .5, .16, C.iron); f.block(x, h + .48, z, .3, .08, .1, C.gold); f.block(x, h + .56, z, .06, .14, .06, C.gold);
}
// A flower: a stalk, and either a spire of florets or an open bloom of four petals round a gold eye.
export function flower(f, x, z, shade_, r, scale = 1) {
  if (f.grow) { const k = r(); grown(f, k < .36 ? "star" : k < .6 ? "cup" : k < .8 ? "peony" : "spire", x, z, r, { ramp: shade_, size: scale * (.6 + r() * .3) }); return; }
  const k = scale, tall = r() < .3;
  f.block(x, 0, z, .05 * k, (tall ? .5 : .3) * k, .05 * k, 0x3f7a35);
  if (tall) for (let i = 0; i < 3; i++) f.block(x + (i % 2 ? .02 : -.02) * k, (.28 + i * .1) * k, z, (.15 - i * .03) * k, .1 * k, (.15 - i * .03) * k, i ? shade(shade_, 1 + i * .08) : shade(shade_, .9));
  else { f.block(x, .28 * k, z, .24 * k, .05 * k, .1 * k, shade_); f.block(x, .28 * k, z, .1 * k, .05 * k, .24 * k, shade_); f.block(x, .31 * k, z, .08 * k, .06 * k, .08 * k, 0xf6dc8a); }
}
export function bush(f, x, z, size, r, palette = C.green) {
  if (f.grow) { const k = r(); grown(f, k < .26 ? "blooming" : "bush", x, z, r, { ramp: pick(palette, r), size: size * (.56 + r() * .2) }); return; }
  for (let i = 0; i < 6; i++) { const s = size * (.45 + r() * .4), y = s * .25; f.block(x + (r() - .5) * size * .8, y, z + (r() - .5) * size * .8, s, s * .8, s, vary(shade(pick(palette, r), .8 + y * .5), .06, r)); }
}
export function grassTuft(f, x, z, r) { if (f.grow) { grown(f, "tuft", x, z, r, { ramp: r() < .3 ? "straw" : "green", size: .5 + r() * .3 }); return; } for (let i = 0; i < 3; i++) f.block(x + (r() - .5) * .3, 0, z + (r() - .5) * .3, .06, .2 + r() * .25, .06, vary(pick(C.grass, r), .15, r)); }

// A clipped hedge: dark sides, a sunlit top, and leafy knobs so it isn't a plain box.
export function hedge(f, x, z, w, d, h = .7, r = seeded(5)) {
  // Runs of clipped box, end to end and as many abreast as the hedge is thick.
  if (f.grow) {
    const along = w >= d, long = Math.max(w, d), thick = Math.min(w, d), size = h / .94, n = Math.max(1, Math.round(long / (1.42 * size))), m = Math.max(1, Math.round(thick / (.6 * size)));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const s = ((i + .5) / n - .5) * (long - Math.min(long, 1.5 * size) + long / n) * (n > 1 ? 1 : 0), t = ((j + .5) / m - .5) * thick; grown(f, "row", x + (along ? s : t), z + (along ? t : s), r, { ramp: "hedge", size: size * (.97 + r() * .06), turn: (along ? 0 : Math.PI / 2) + (r() < .5 ? Math.PI : 0) }); }
    return;
  }
  f.block(x, 0, z, w, h - .12, d, vary(pick(C.hedge, r), .05, r));
  f.block(x, h - .14, z, w + .05, .16, d + .05, vary(pick(C.hedgeTop, r), .05, r));
  const n = Math.round((w + d) * 1.2);
  for (let i = 0; i < n; i++) f.block(x + (r() - .5) * (w - .25), h - .02, z + (r() - .5) * (d - .25), .2, .04, .2, vary(pick(C.hedgeTop, r), .08, r));
}
// A topiary ball (or cone) in a stone pot.
export function topiary(f, x, z, size = 1, r = seeded(7), cone = false) {
  const k = size;
  f.block(x, 0, z, .62 * k, .12 * k, .62 * k, C.stone[2]); f.block(x, .12 * k, z, .5 * k, .42 * k, .5 * k, C.stone[1]); f.block(x, .54 * k, z, .62 * k, .1 * k, .62 * k, C.stone[3]);
  if (f.grow) { grown(f, cone ? "cone" : "ball", x, z, r, { ramp: "hedge", size: k * (cone ? .92 : 1.04), y: .6 * k }); return; }
  f.block(x, .64 * k, z, .1 * k, .3 * k, .1 * k, C.timber);
  if (cone) { for (let i = 0; i < 6; i++) { const w = (.9 - i * .14) * k; f.block(x, (.8 + i * .24) * k, z, w, .26 * k, w, vary(shade(pick(C.hedge, r), .9 + i * .06), .05, r)); } return; }
  for (const [w, y] of [[.6, .8], [.9, .95], [1, 1.15], [.9, 1.38], [.56, 1.58]]) f.block(x, y * k, z, w * k, .24 * k, w * k, vary(shade(pick(C.hedge, r), .85 + y * .2), .05, r));
}
// A brick pier with mortar courses, a stone cap and a ball on top.
export function brickPier(f, x, z, h = 1.5, r = seeded(9), top = "ball") {
  const rows = Math.round((h - .3) / .17);
  f.block(x, 0, z, .78, .18, .78, C.stone[0]);
  for (let k = 0; k < rows; k++) { f.block(x, .18 + k * .17, z, .62, .15, .62, vary(pick(C.brick, r), .06, r)); f.block(x, .33 + k * .17, z, .6, .02, .6, C.mortar); }
  const y = .18 + rows * .17; f.block(x, y, z, .8, .1, .8, C.stone[3]); f.block(x, y + .1, z, .66, .08, .66, C.stone[1]);
  if (top === "ball") { f.block(x, y + .18, z, .2, .1, .2, C.stone[2]); f.block(x, y + .28, z, .3, .26, .3, C.stone[3]); f.block(x, y + .34, z, .36, .14, .36, C.stone[3]); }
  else if (top === "lamp") lantern(f, x, y + .18, z, 1);
}
// Black iron railings between two points (along x or z): bars with gilt spear tips, two rails and a band of rings.
export function railing(f, x0, z0, x1, z1, h = 1.05) {
  const along = Math.abs(x1 - x0) >= Math.abs(z1 - z0), len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / .17)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const y of [.12, h - .14]) f.block(cx, y, cz, along ? len : .05, .05, along ? .05 : len, C.iron);
  f.block(cx, h * .55, cz, along ? len : .04, .04, along ? .04 : len, C.iron);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    f.block(x, 0, z, .04, h, .04, C.iron);
    if (i % 2) f.block(x, h, z, .07, .1, .07, C.gold); else f.block(x, h * .55 + .03, z, along ? .1 : .03, .1, along ? .03 : .1, C.iron);
  }
}
// A park bench: slatted seat and back on cast iron ends. Local front is +z.
export function parkBench(f, x, z, r = seeded(11)) {
  for (const s of [-1, 1]) {
    const ex = x + s * 1.02;
    f.block(ex, 0, z + .3, .1, .46, .1, C.iron); f.block(ex, 0, z - .28, .1, .46, .1, C.iron); f.block(ex, .44, z, .1, .06, .72, C.iron);
    f.block(ex, .46, z - .36, .1, .62, .08, C.iron); f.block(ex, .66, z + .22, .1, .06, .38, C.iron); f.block(ex, .6, z + .38, .1, .08, .08, C.iron);
  }
  for (const dz of [-.22, 0, .22]) f.block(x, .48, z + dz, 2.2, .07, .18, vary(C.woodLight, .07, r));
  for (const dy of [.66, .84, 1.0]) f.block(x, dy, z - .38, 2.2, .12, .05, vary(C.woodLight, .07, r));
}
// A planted bed with a low stone kerb, dark soil and close-set flowers.
export function flowerBed(f, x0, z0, x1, z1, r = seeded(13), palette = C.flowers, density = 5) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  f.block(cx, 0, cz, w - .1, .14, d - .1, 0x4a3426);
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
    const along = Math.abs(bx - ax) > .01, len = along ? bx - ax : bz - az, n = Math.max(1, Math.round(len / .55));
    for (let i = 0; i < n; i++) { const t = (i + .5) / n; f.block(ax + (bx - ax) * t, 0, az + (bz - az) * t, along ? len / n - .03 : .22, .22, along ? .22 : len / n - .03, vary(pick(C.stone, r), .05, r)); }
  }
  const count = Math.round(w * d * density), group = palette.length > 2 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const x = x0 + .25 + r() * (w - .5), z = z0 + .25 + r() * (d - .5), band = Math.floor(((x - x0) / w) * 3 + ((z - z0) / d) * 2) % palette.length;
    flower(f, x, z + 0, palette[(band + (r() < .25 ? group : 0)) % palette.length], r, .9 + r() * .4);
  }
}
// A raised round planter of stone, brimming with flowers, a topiary at its heart.
export function roundPlanter(f, x, z, R = 1, r = seeded(15), palette = C.flowers, heart = "topiary") {
  const n = Math.max(10, Math.round(R * 14));
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; f.block(x + Math.cos(a) * R, 0, z + Math.sin(a) * R, .44, .5, .44, vary(pick(C.stone, r), .05, r)); f.block(x + Math.cos(a) * R, .5, z + Math.sin(a) * R, .5, .08, .5, C.stone[3]); }
  f.block(x, 0, z, R * 1.6, .46, R * 1.6, 0x4a3426);
  const up = raised(f, .46); for (let i = 0; i < R * R * 14; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (R - .3); flower(up, x + Math.cos(a) * d, z + Math.sin(a) * d, pick(palette, r), r, 1.05); }
  if (heart === "topiary") topiary(up, x, z, R * .7, r);
}

// ---- Trees ------------------------------------------------------------------
// A broadleaf with a full, lumpy crown: overlapping blobs of leaf cells, shaded
// darker underneath and brighter on top and on the sunny (west) side.
export function canopyTree(f, x, z, size = 1, r = seeded(17), palette = C.green, opts = {}) {
  // Gold and orange crowns are birches as often as not.
  if (f.grow) { const ramp = rampOf(Array.isArray(palette) ? pick(palette, r) : palette), slim = r(), kind = opts.kind ?? (slim < .42 && (ramp === "gold" || ramp === "ember") ? "birch" : "tree"); grown(f, kind, x, z, r, { ramp: ramp === "ember" ? "amber" : ramp, size: size * (kind === "birch" ? .82 : .86) }); return; }
  const k = size, h = (opts.trunk ?? 2.2) * k, cell = (opts.cell ?? .44) * k, R = 1.45 * k;
  f.block(x, 0, z, .62 * k, .22 * k, .62 * k, 0x4a3426);
  f.block(x, 0, z, .44 * k, h * .55, .44 * k, vary(0x5a4030, .06, r)); f.block(x, h * .5, z, .36 * k, h * .6, .36 * k, vary(0x5a4030, .06, r));
  for (const [dx, dz] of [[.32, 0], [-.3, .08], [0, .32]]) f.block(x + dx * k, 0, z + dz * k, .18 * k, .3 * k, .18 * k, 0x4f3828);
  for (const [dx, dz, by] of [[1, .3, .78], [-.9, -.4, .86], [.2, -1, .92]]) f.block(x + dx * k * .45, h * by, z + dz * k * .45, Math.abs(dx) > .5 ? .9 * k : .16 * k, .16 * k, Math.abs(dx) > .5 ? .16 * k : .9 * k, 0x5a4030);
  const blobs = [[0, h + R * .55, 0, R]], nb = 3 + ((r() * 3) | 0);
  for (let i = 0; i < nb; i++) { const a = i / nb * Math.PI * 2 + r(), d = R * (.55 + r() * .3); blobs.push([Math.cos(a) * d, h + R * (.2 + r() * .55), Math.sin(a) * d, R * (.6 + r() * .25)]); }
  const top = h + R * 1.6, bottom = h - R * .2, seen = new Set(), base = pick(palette, r), second = pick(palette, r);
  for (const [bx, by, bz, br] of blobs) {
    const n = Math.ceil(br / cell);
    for (let ix = -n; ix <= n; ix++) for (let iy = -n; iy <= n; iy++) for (let iz = -n; iz <= n; iz++) {
      const px = Math.round((bx + ix * cell) / cell), py = Math.round((by + iy * cell * .9) / (cell * .9)), pz = Math.round((bz + iz * cell) / cell), key = (px + 500) * 1e6 + (py + 500) * 1e3 + pz + 500;
      if (seen.has(key)) continue;
      const cx = px * cell, cy = py * cell * .9, cz = pz * cell, q = ((cx - bx) ** 2 + (cy - by) ** 2 * 1.15 + (cz - bz) ** 2) / (br * br);
      if (q > 1 + (r() - .5) * .3 || q < .42) continue; seen.add(key);
      const up = (cy - bottom) / (top - bottom), sun = (-cx / (R * 2)) * .14 - (cz / (R * 2)) * .06;
      const c = shade(r() < .22 ? second : base, .66 + up * .5 + sun + (r() - .5) * .1);
      f.block(x + cx, cy, z + cz, cell * 1.02, cell * .92, cell * 1.02, c);
    }
  }
  if (opts.litter === true) for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = .9 + r() * 1.8 * k; f.block(x + Math.cos(a) * d, .01, z + Math.sin(a) * d, .22, .03, .22, pick(palette, r)); }
}
// The old autumn tree used across the realm: a crown in reds, oranges and gold.
export function autumnTree(f, x, z, size = 1, r = seeded(7), palette = C.leaves) { canopyTree(f, x, z, size, r, palette); }
export function pine(f, x, z, size = 1, r = seeded(9)) {
  if (f.grow) { grown(f, "pine", x, z, r, { ramp: "pine", size: size * .8 }); return; }
  const k = size; f.block(x, 0, z, .32 * k, 1.2 * k, .32 * k, 0x4a3426);
  for (let i = 0; i < 7; i++) { const w = (2.5 - i * .33) * k, y = (.8 + i * .62) * k, c = shade(pick(C.pine, r), .8 + i * .06); f.block(x, y, z, w, .5 * k, w * .62, c); f.block(x, y, z, w * .62, .5 * k, w, c); f.block(x, y + .22 * k, z, w * .78, .3 * k, w * .78, shade(c, 1.12)); }
  f.block(x, 5.1 * k, z, .26 * k, .45 * k, .26 * k, C.pine[1]);
}
// The Copse's moonroot tree: a twisting trunk and a crown in plum, violet and teal.
export function twistedTree(f, x, z, size = 1, r = seeded(11)) {
  if (f.grow) { grown(f, "moonroot", x, z, r, { ramp: r() < .6 ? "violet" : "teal", size: size * .95 }); return; }
  let px = x, pz = z, y = 0; const k = size;
  for (let i = 0; i < 6; i++) { const nx = px + (r() - .5) * .45 * k, nz = pz + (r() - .5) * .45 * k; f.block(nx, y, nz, .42 * k, .6 * k, .42 * k, vary(0x4e3a44, .08, r)); px = nx; pz = nz; y += .52 * k; }
  canopyTree({ block: (bx, by, bz, w, hh, d, c, g) => f.block(bx, by, bz, w, hh, d, c, g) }, px, pz, k * .85, r, r() < .6 ? C.violet : [0x2f7a72, 0x3a8e84, 0x276660, 0x4aa396], { trunk: y / (k * .85) - .6, litter: false, cell: .5 });
}
export function deadTree(f, x, z, size = 1, r = seeded(13)) {
  if (f.grow) { grown(f, "dead", x, z, r, { size: size * .92 }); return; }
  const k = size; f.block(x, 0, z, .34 * k, 3 * k, .34 * k, 0x4a4450);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + r(), y = (1.2 + r() * 1.6) * k, l = (.6 + r() * .6) * k; f.block(x + Math.cos(a) * l / 2, y, z + Math.sin(a) * l / 2, Math.abs(Math.cos(a)) > .7 ? l : .12 * k, .12 * k, Math.abs(Math.cos(a)) > .7 ? .12 * k : l, 0x4a4450); }
}
// What only grows, with no boxes to fall back on: reeds at the water's edge, ferns in the shade, leaves blown down
// under a tree, and the kitchen garden's rows. A writer that cannot plant leaves the ground bare.
export function reeds(f, x, z, r, size = 1) { if (f.grow) grown(f, "reeds", x, z, r, { ramp: r() < .3 ? "straw" : "green", size: size * (.75 + r() * .4) }); }
export function fern(f, x, z, r, ramp = "green", size = 1) { if (f.grow) grown(f, "fern", x, z, r, { ramp, size: size * (.7 + r() * .5) }); }
export function fallenLeaves(f, x, z, r, ramp, n = 5, spread = 2.4) { if (f.grow) for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * spread; grown(f, "litter", x + Math.cos(a) * d, z + Math.sin(a) * d, r, { ramp, size: .8 + r() * .5 }); } }
export function vegetable(f, x, z, r, kind = "cabbage") { if (f.grow) grown(f, kind, x, z, r, { ramp: r() < .7 ? "green" : "hedge", size: .9 + r() * .4 }); }
export function fruitTree(f, x, z, r, size = 1) { if (f.grow) grown(f, "apple", x, z, r, { ramp: r() < .5 ? "green" : "hedge", size: size * 1.04 }); }

export function glowShroom(f, x, z, r, colour = 0x7fe8d0) {
  if (f.grow) { grown(f, "glowcap", x, z, r, { ramp: ((colour >> 8) & 255) > (colour >> 16) ? "moonleaf" : "wisp", size: .8 + r() * .7 }); return; }
  const s = .8 + r() * .7; f.block(x, 0, z, .09 * s, .26 * s, .09 * s, 0xe8e0d0); f.block(x, .26 * s, z, .3 * s, .1 * s, .3 * s, colour, true); f.block(x, .36 * s, z, .16 * s, .06 * s, .16 * s, colour, true);
}

// ---- Walls, fences and the gate ---------------------------------------------
export function stoneWall(f, x0, z0, x1, z1, h = 1.1, r = seeded(17)) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / .7)), along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    for (let k = 0; k < 3; k++) { const o = (k % 2) * .18; f.block(x + (along ? o : 0), k * h / 3, z + (along ? 0 : o), along ? .7 : .52, h / 3 - .02, along ? .52 : .7, vary(pick(C.stone, r), .07, r)); }
    f.block(x, h, z, along ? .74 : .62, .1, along ? .62 : .74, C.stone[3]);
    const mossy = r() < .3, u = r(), q = r(), tone = r();
    if (mossy) { const side = q < .5 ? 1 : -1; if (!onWall(f, "trail", x + (along ? (u - .5) * .4 : side * .3), z + (along ? side * .3 : (u - .5) * .4), r, { y: h + .14, size: .34 + tone * .3, turn: along ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2 })) f.block(x + (u - .5) * .5, h + .1, z + (q - .5) * .3, .3, .12, .3, vary(C.hedgeTop[0], .1, r)); }
  }
}
export function picketFence(f, x0, z0, x1, z1, r = seeded(19)) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / .3));
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; f.block(x, 0, z, .1, .8, .1, vary(0xf0e8dc, .03, r)); f.block(x, .8, z, .06, .06, .06, 0xf0e8dc); }
  for (const y of [.25, .6]) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, along = Math.abs(x1 - x0) > Math.abs(z1 - z0); f.block(cx, y, cz, along ? len : .05, .07, along ? .05 : len, 0xe2d8c8); }
}
// A gate pillar of dressed stone with a stone moth on top, a plum banner and a lantern.
export function mothPillar(f, x, z, r = seeded(21)) {
  f.block(x, 0, z, 1.4, .3, 1.4, C.stone[2]);
  for (let k = 0; k < 6; k++) f.block(x, .3 + k * .48, z, 1.12, .46, 1.12, vary(pick(C.stone, r), .04, r));
  f.block(x, 3.18, z, 1.36, .18, 1.36, C.stone[3]); f.block(x, 3.36, z, 1.1, .12, 1.1, C.stone[1]);
  f.block(x, 3.48, z, .3, .7, .3, C.brass);
  for (const s of [-1, 1]) { f.block(x + s * .42, 3.9, z, .62, .6, .1, C.brass); f.block(x + s * .64, 3.62, z, .34, .34, .08, shade(C.brass, .9)); f.block(x + s * .44, 4.02, z + .06, .16, .16, .02, C.glow, true); }
  f.block(x - .07, 4.18, z, .04, .3, .04, C.brass); f.block(x + .07, 4.18, z, .04, .3, .04, C.brass);
  f.block(x, 1.1, z + .58, .86, 1.9, .05, C.plum); f.block(x, 1.05, z + .6, .86, .12, .05, C.gold); f.block(x, 1.7, z + .62, .34, .34, .03, C.gold);
  lantern(f, x, 2.45, z + .7, .9);
}

// The carriage: a black lacquered coach with gold trim and lamps, drawn by a pale ghost horse.
export function carriage(f, x, z, r = seeded(23)) {
  const body = 0x2a2030, trim = C.gold;
  for (const s of [-1, 1]) for (const t of [-1, 1]) { f.block(x + s * 1.18, .05, z + t * 1.05, .14, 1.1, 1.1, 0x6a4a34); f.block(x + s * 1.18, .5, z + t * 1.05, .18, .2, .2, trim); for (let i = 0; i < 4; i++) f.block(x + s * 1.18, .55, z + t * 1.05, .1, .04, .9, 0x4a3426); }
  f.block(x, .75, z, 2.0, .3, 3.1, body); f.block(x, 1.05, z, 2.1, 1.5, 2.7, body); f.block(x, 2.55, z, 2.3, .16, 3.0, 0x1e1724); f.block(x, 2.71, z, 1.8, .2, 2.5, body);
  for (const s of [-1, 1]) { f.block(x + s * 1.06, 1.35, z, .04, .9, 1.4, C.window, true); f.block(x + s * 1.07, 1.35, z, .04, .9, .08, trim); f.block(x + s * 1.07, 1.78, z, .04, .06, 1.5, trim); f.block(x + s * 1.07, 1.04, z, .04, .06, 2.6, trim); }
  for (const s of [-1, 1]) lantern(f, x + s * 1.2, 2.0, z + 1.45, .8);
  f.block(x, 1.5, z + 1.95, 1.2, .14, 1, body); f.block(x, 1.64, z + 2.05, 1, .5, .55, 0x5a2a48);
  for (const s of [-.45, .45]) f.block(x + s, .95, z + 3, .08, .08, 2.4, 0x4a3530);
  const hz = z + 4.4, horse = 0xd8e8ff, mane = 0x9fd0ff;
  f.block(x, 1.15, hz, .9, .85, 2.1, horse); f.block(x, 1.3, hz - .9, .8, .7, .5, shade(horse, .95));
  for (let i = 0; i < 4; i++) f.block(x, 1.8 + i * .22, hz + .8 + i * .16, .5, .32, .5, horse);
  f.block(x, 2.55, hz + 1.55, .46, .4, .9, horse); f.block(x, 2.42, hz + 1.95, .4, .3, .4, shade(horse, .92));
  for (const s of [-1, 1]) { f.block(x + s * .16, 2.98, hz + 1.3, .1, .2, .1, horse); f.block(x + s * .24, 2.72, hz + 1.7, .03, .08, .08, 0x7fe0ff, true); }
  for (let i = 0; i < 5; i++) f.block(x, 2.1 + i * .2, hz + .62 + i * .17, .14, .28, .2, mane, true);
  for (let i = 0; i < 4; i++) f.block(x, 1.6 - i * .22, hz - 1.15 - i * .12, .16, .3, .16, mane, true);
  for (const s of [-1, 1]) for (const t of [-1, 1]) { f.block(x + s * .3, 0, hz + t * .72, .2, 1.2, .2, horse); f.block(x + s * .3, 0, hz + t * .72, .24, .14, .26, 0x9fb6d8); }
  f.block(x, 1.5, hz + .2, 1, .12, .5, 0x5a2a48); f.block(x, 1.62, hz + .2, .2, .2, .2, trim);
}

// ---- The square's fixtures ---------------------------------------------------
// The Moth Fountain: a ring basin, a pedestal and an upper bowl, a brass moth on
// top and falling water in glowing beads. Its two pools are glossy discs added by the world (fountainWater).
export function fountain(f, x, z, R = 2.4, r = seeded(29)) {
  const k = R / 2.4, n = Math.max(14, Math.round(30 * k)), q = (dx, y, dz, w, h, d, c, g) => f.block(x + dx * k, y * k, z + dz * k, w * k, h * k, d * k, c, g);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; q(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4, .66, .5, .66, vary(pick(C.stone, r), .04, r)); q(Math.cos(a) * 2.4, .5, Math.sin(a) * 2.4, .74, .1, .74, C.stone[3]); }
  f.block(x, 0, z, R * 1.5, .3 * k, R * 1.5, 0x3d5a66);
  q(0, 0, 0, 1.1, .5, 1.1, C.stone[2]); q(0, .5, 0, .8, .7, .8, C.stone[1]); q(0, 1.2, 0, .56, .3, .56, C.stone[3]);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; q(Math.cos(a) * .95, 1.42, Math.sin(a) * .95, .4, .22, .4, C.stone[3]); q(Math.cos(a) * .7, 1.32, Math.sin(a) * .7, .4, .14, .4, C.stone[1]); }
  q(0, 1.5, 0, .36, .6, .36, C.stone[1]); q(0, 2.1, 0, .5, .1, .5, C.stone[3]);
  q(0, 2.2, 0, .18, .62, .18, C.brass); q(0, 2.82, 0, .14, .14, .14, shade(C.brass, 1.1));
  for (const s of [-1, 1]) { q(s * .38, 2.52, 0, .56, .5, .06, C.brass); q(s * .62, 2.7, 0, .2, .28, .05, shade(C.brass, 1.08)); q(s * .3, 2.26, 0, .36, .34, .05, shade(C.brass, .88)); q(s * .42, 2.72, .04, .14, .14, .02, C.glowSoft, true); }
}
export function well(f, x, z, r = seeded(31)) {
  const n = 18, R = 1.15;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; for (let k = 0; k < 2; k++) f.block(x + Math.cos(a) * R, k * .38, z + Math.sin(a) * R, .5, .38, .5, vary(pick(C.stone, r), .06, r)); f.block(x + Math.cos(a) * R, .76, z + Math.sin(a) * R, .56, .08, .56, C.stone[3]); }
  f.block(x, 0, z, 1.7, .5, 1.7, 0x2a3640);
  for (const s of [-1, 1]) { f.block(x + s * 1.1, .4, z, .2, 2.1, .2, C.timber); f.block(x + s * 1.1, .4, z, .3, .3, .3, C.timber); }
  gableRoof(f, r, { x, z, y: 2.44, run: 1.16, rise: .9, long: 3.0, wall: 1.18, deep: .82, far: .3, course: .27, lift: .1, slates: C.terracotta, trim: C.woodLight, gable: C.wood, tails: false, finials: C.gold });
  f.block(x, 2.15, z, 2.2, .1, .1, C.timber); f.block(x + 1.25, 2.15, z, .08, .3, .08, C.iron); f.block(x + 1.25, 2.0, z + .2, .08, .08, .3, C.iron);
  f.block(x, 1.45, z, .32, .36, .32, C.wood); f.block(x, 1.81, z, .04, .34, .04, 0x9a8a7a); f.block(x, 1.45, z, .36, .04, .36, C.iron);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + .3; flower(f, x + Math.cos(a) * 1.65, z + Math.sin(a) * 1.65, pick(C.flowers, r), r, 1); }
  lantern(f, x - 1.1, 2.5, z + .2, .7);
}
export function noticeboard(f, x, z, r = seeded(33)) {
  for (const s of [-1, 1]) { f.block(x + s * .95, 0, z, .18, 2.5, .18, C.timber); f.block(x + s * .95, 0, z, .3, .2, .3, C.stone[2]); }
  f.block(x, .95, z, 2.1, 1.35, .12, C.wood); f.block(x, .95, z + .02, 2.2, .1, .14, C.beam); f.block(x, 2.25, z + .02, 2.2, .1, .14, C.beam);
  gableRoof(f, r, { x, z, y: 2.42, run: .56, rise: .42, long: 2.9, wall: 1.1, deep: .3, far: .26, course: .2, lift: .08, slates: C.slatePlum, trim: C.woodLight, tails: false, finials: null, drops: false });
  for (const [dx, dy, w, h, c] of [[-.6, 1.5, .5, .5, C.cream], [.02, 1.62, .46, .52, 0xe6d6f2], [.6, 1.3, .44, .54, C.cream], [-.18, 1.08, .56, .34, 0xf2d79a], [.55, 1.92, .3, .22, 0xf6c0c8]]) { f.block(x + dx, dy, z + .08, w, h, .03, c); f.block(x + dx, dy + h - .08, z + .1, .06, .06, .03, 0xd23a3a); }
  lantern(f, x + 1.1, 2.0, z + .28, .7);
}
// Rowan's stall, local front +z: a heap of boards until it's mended, then a market stall with a striped awning.
export function stall(f, x, z, open, r = seeded(35)) {
  if (!open) {
    for (const sx of [-1.55, 1.55]) for (const sz of [-1.2, 1.2]) f.block(x + sx, 0, z + sz, .16, 2.2, .16, C.timber);
    f.block(x, 0, z + 1.05, 3.1, .95, .5, C.wood); f.block(x, .95, z + 1.05, 3.3, .1, .62, C.woodLight);
    for (let i = 0; i < 6; i++) f.block(x - 1.4 + i * .56, 1.05, z + .1, .56, 1.1 - (i % 2) * .08, 2.6, i % 2 ? 0x7a3550 : 0x8a3f5e);
    for (const sz of [-.6, .6]) f.block(x, 1.4, z + sz, 3.2, .04, .04, 0xc9b88a);
    for (const [dx, dy, dz] of [[-1, 0, -1.7], [-.3, 0, -1.7], [-.65, .5, -1.7]]) { f.block(x + dx, dy, z + dz, .62, .5, .62, C.wood); f.block(x + dx, dy + .5, z + dz, .64, .04, .64, C.woodLight); }
    f.block(x + 1.4, 0, z + 1.7, .1, 1.1, .7, C.timber); f.block(x + 1.4, .4, z + 1.7, .12, .7, .6, 0x2a2a2e); f.block(x + 1.4, .7, z + 1.7, .13, .05, .4, C.cream);
    return;
  }
  for (const sx of [-1.55, 1.55]) for (const sz of [-1.2, 1.2]) f.block(x + sx, 0, z + sz, .16, 2.7 + (sz < 0 ? .4 : 0), .16, C.timber);
  f.block(x, 0, z + 1.05, 3.1, .95, .5, C.wood); f.block(x, .95, z + 1.05, 3.3, .1, .62, C.woodLight); for (let i = 0; i < 6; i++) f.block(x - 1.3 + i * .52, .1, z + 1.31, .04, .8, .02, C.beam);
  for (const [dx, c] of [[-1.1, 0xe2702a], [-.38, 0xd23a2a], [.38, 0x8ab04a], [1.1, 0xf0c050]]) { f.block(x + dx, 1.05, z + 1.05, .62, .22, .5, C.wood); for (let i = 0; i < 6; i++) f.block(x + dx - .18 + (i % 3) * .18, 1.27 + (i >> 1 & 1) * .06, z + .9 + (i % 2) * .26, .16, .16, .16, vary(c, .1, r)); }
  f.block(x, 0, z - .9, 3.1, 1.6, .4, C.wood); for (let k = 0; k < 3; k++) for (let i = 0; i < 7; i++) f.block(x - 1.3 + i * .43, .2 + k * .5, z - .66, .3, .3, .2, vary(pick([0xe2702a, 0xf0c050, 0x7d4fa3, 0xd6407a, 0x8ab04a], r), .08, r));
  for (let i = 0; i < 8; i++) { const sx = x - 1.65 + i * .47 + .235, c = i % 2 ? 0xf3e6c8 : C.plum; for (let k = 0; k < 4; k++) f.block(sx, 3.02 - k * .16, z - 1.0 + k * .78, .47, .1, .84, c); f.block(sx, 2.44, z + 1.62, .47, .26, .05, c); f.block(sx, 2.36, z + 1.62, .2, .08, .05, c); }
  for (let i = 0; i < 9; i++) f.block(x - 1.6 + i * .4, 2.12 - Math.sin(i / 8 * Math.PI) * .2, z + 1.7, .2, .2, .03, [C.gold, 0xd6407a, 0x6a8ef0][i % 3]);
  f.block(x, 3.18, z - 1.2, 1.8, .44, .1, C.beam); f.block(x, 3.24, z - 1.14, 1.5, .3, .04, C.gold);
  lantern(f, x + 1.55, 2.0, z + 1.45, .75); lantern(f, x - 1.55, 2.0, z + 1.45, .75);
}
// The bench by the well (local front +z): broken boards until it's mended, then a park bench.
export function bench(f, x, z, mended, r = seeded(37)) {
  if (!mended) {
    for (const s of [-1, 1]) { f.block(x + s * 1.02, 0, z + .3, .1, .46, .1, C.iron); f.block(x + s * 1.02, 0, z - .28, .1, .46, .1, C.iron); f.block(x + s * 1.02, .44, z, .1, .06, .72, C.iron); f.block(x + s * 1.02, .46, z - .36, .1, .62, .08, C.iron); }
    f.block(x - .55, .48, z - .22, 1.1, .07, .18, 0x7a6a5a); f.block(x + .55, .44, z - .22, 1.05, .07, .18, 0x6a5a4a); f.block(x, .48, z, 2.2, .07, .18, 0x7a6a5a); f.block(x, .48, z + .22, 2.2, .07, .18, 0x6e5e4e);
    f.block(x, .84, z - .38, 2.2, .12, .05, 0x6e5e4e); f.block(x + .3, .02, z - .7, 1.6, .08, .12, 0x6a5a4a); return;
  }
  parkBench(f, x, z, r);
}

// ---- Homes ---------------------------------------------------------------------
// Small projecting details share the wall's frame, so a side window receives
// the same joinery as the front without extending the house's garden reserve.
function cottageWindow(f, x, y, z, { side = 0, face = 1, wide = 1.05, tall = 1.2, lit = true, shutter, flowers = false, r }) {
  const block = (u, dy, out, w, h, d, c, glow = false) => side
    ? f.block(x + side * out, y + dy, z + u, d, h, w, c, glow)
    : f.block(x + u, y + dy, z + face * out, w, h, d, c, glow);
  block(0, 0, .07, wide + .16, tall + .16, .06, C.cream);
  block(0, .055, .115, wide + .04, tall + .05, .035, C.wood);
  // Four separate panes keep their warm tint at dusk; only glass glows.
  for (const col of [-1, 1]) for (let row = 0; row < 2; row++) {
    block(col * wide / 4, .08 + row * tall / 2, .145, wide / 2 - .035, tall / 2 - .03, .025,
      lit ? row ? 0xffc582 : C.window : row ? 0x494052 : 0x383241, lit);
  }
  block(0, .08, .173, .06, tall, .035, C.cream);
  block(0, .08 + tall / 2, .173, wide, .06, .035, C.cream);
  block(0, tall + .13, .15, wide + .26, .07, .13, C.stone[3]);
  block(0, tall + .16, .18, .14, .1, .06, C.cream);
  block(0, -.08, .2, wide + .3, .1, .2, C.stone[3]);
  block(0, -.105, .19, wide + .2, .035, .18, C.stoneDark[1]);
  for (const s of [-1, 1]) {
    block(s * (wide / 2 + .28), 0, .07, .32, tall + .1, .05, shutter);
    block(s * (wide / 2 + .28), .15, .105, .28, .045, .025, shade(shutter, .65));
    block(s * (wide / 2 + .28), tall - .1, .105, .28, .045, .025, shade(shutter, .65));
    block(s * (wide / 2 + .37), .16, .127, .035, .035, .012, C.brass);
  }
  if (!flowers) return;
  block(0, -.36, .29, wide + .1, .28, .3, C.wood);
  block(0, -.12, .29, wide + .16, .055, .34, C.woodLight);
  block(0, -.12, .29, wide - .06, .025, .2, C.timber);
  block(0, -.32, .448, wide + .07, .045, .022, C.woodLight);
  for (const s of [-1, 1]) {
    block(s * wide * .3, -.48, .2, .07, .22, .08, C.iron);
    block(s * wide * .3, -.29, .46, .045, .045, .018, C.brass);
  }
  if (f.grow) {
    const turn = side ? side * Math.PI / 2 : face > 0 ? 0 : Math.PI, plant = (kind, u, dy, out, o) => grown(f, kind, side ? x + side * out : x + u, side ? z + u : z + face * out, r, { y: y + dy, ...o });
    const colours = pick([[0xd6407a, 0xf6f0f5], [0x9a6ae0, 0xf6f0f5], [0xf5d04a, 0xf08a3a], [0xe0403a, 0xf5d04a]], r);
    for (let i = 0; i < 6; i++) plant(i % 3 === 1 ? "peony" : "star", -wide * .42 + i * wide * .168, -.12, .28 + (i % 2) * .07, { ramp: colours[i % 2], size: .42 + r() * .14 });
    for (const s of [-1, 1]) plant("trail", s * wide * .3, -.1, .44, { ramp: "hedge", size: .22 + r() * .06, turn });
    return;
  }
  for (let i = 0; i < 5; i++) {
    const u = -wide * .38 + i * wide * .19, height = .1 + (i % 2) * .07, colour = pick(C.flowers, r);
    block(u, -.1, .28 + (i % 2) * .06, .035, height, .035, C.hedge[1]);
    block(u, -.1 + height, .28 + (i % 2) * .06, .14, .075, .14, colour);
    block(u, -.055 + height, .28 + (i % 2) * .06, .055, .045, .055, C.cream);
  }
  for (const s of [-1, 1]) {
    block(s * wide * .36, -.39, .46, .09, .27, .045, C.hedge[0]);
    block(s * wide * .36 - .04, -.35, .47, .12, .08, .04, C.hedge[1]);
  }
}

// A cottage: a stone footing, plaster walls between dark beams, mullioned windows
// lit warm with shutters and window boxes, a steep tiled roof with bargeboards and
// a brick chimney. Its local origin is the front wall's middle; it runs back to
// z = -d. ridge "x" turns its eaves to the front (with a dormer), "z" its gable.
export function cottage(f, opts = {}) {
  const { w = 8, d = 7, h = 3.2, roof = C.slate, r = seeded(41), chimney = 1, door = 0, doorColour = C.plum, dormer = true, sign = null, ridge = "x", rose = true, shabby = false } = opts;
  // A shabby home is whole but run down: dark boarded windows, faded walls, a patched roof and ivy.
  const lit = shabby ? false : opts.lit ?? true, boxes = shabby ? false : opts.boxes ?? true, plaster = shabby ? shade(opts.plaster ?? C.plaster, .78) : opts.plaster ?? C.plaster, shutter = shabby ? 0x4a4048 : opts.shutter ?? 0x4f6a8a;
  const hw = w / 2, top = .44 + h, win = lit ? C.window : 0x3a3346;
  // Footing: dressed stones round the base.
  for (const [x0, z0, x1, z1] of [[-hw - .2, .2, hw + .2, .2], [-hw - .2, -d - .2, hw + .2, -d - .2], [-hw - .2, .2, -hw - .2, -d - .2], [hw + .2, .2, hw + .2, -d - .2]]) {
    const along = Math.abs(x1 - x0) > .1, len = Math.abs(along ? x1 - x0 : z1 - z0), n = Math.max(2, Math.round(len / .62));
    for (let i = 0; i < n; i++) { const t = (i + .5) / n; f.block(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, along ? len / n - .04 : .42, .44, along ? .42 : len / n - .04, vary(pick(C.stone, r), .06, r)); }
  }
  f.block(0, 0, -d / 2, w, .44, d, C.stone[2]);
  // Walls in vertical panels, each a touch different, so the plaster isn't one flat sheet.
  const panels = Math.max(2, Math.round(w / 1.1)), pw = w / panels;
  for (let i = 0; i < panels; i++) f.block(-hw + pw * (i + .5), .44, -d / 2, pw, h, d, vary(plaster, .025, r));
  // Openings, so beams stand clear of the door and windows.
  const front = [-hw * .6, hw * .6].filter((x) => Math.abs(x - door) >= 1), back = [-hw * .5, hw * .5];
  const clear = (x, list, half) => list.every((o) => Math.abs(x - o) > half);
  for (const t of [-1, -.25, .25, 1]) {
    const x = t * hw, corner = Math.abs(t) === 1;
    if (corner || (clear(x, front, 1.0) && Math.abs(x - door) > .78)) f.block(x, .44, .03, .2, h, .1, C.beam);
    if (corner || clear(x, back, .95)) f.block(x, .44, -d - .03, .2, h, .1, C.beam);
  }
  for (const z of [0, -d * .22, -d * .78, -d]) { f.block(-hw - .03, .44, z, .1, h, .2, C.beam); f.block(hw + .03, .44, z, .1, h, .2, C.beam); }
  for (const sx of [-1, 1]) for (const zz of [0, -d]) for (let y = .44, k = 0; y < .44 + h - .2; y += .42, k++) f.block(sx * (hw - (k % 2 ? .18 : .26)), y, zz + (zz ? -.02 : .02), k % 2 ? .4 : .56, .4, .26, vary(pick(C.stone, r), .05, r));
  for (const sx of [-1, 1]) { f.block(sx * (hw + .05), .44 + h * .52, -d / 2, .08, .14, d, C.beam); for (const zz of [-d * .5]) f.block(sx * (hw + .05), .44, zz, .08, h, .18, C.beam); }
  for (const y of [.44, top - .16]) { f.block(0, y, .04, w + .12, .18, .1, C.beam); f.block(0, y, -d - .04, w + .12, .18, .1, C.beam); f.block(-hw - .04, y, -d / 2, .1, .18, d + .12, C.beam); f.block(hw + .04, y, -d / 2, .1, .18, d + .12, C.beam); }
  // Windows: a frame, four lit panes, a sill, shutters and (in front) a box of flowers.
  const window = (x, y, z, face = 1, wide = 1.05, tall = 1.2, withBox = false) => cottageWindow(f, x, y, z, { face, wide, tall, lit, shutter, flowers: withBox && boxes, r });
  const wy = .44 + h * .3;
  for (const x of front) window(x, wy, 0, 1, 1.05, 1.2, true);
  if (shabby) for (const x of front) for (let i = 0; i < 5; i++) { f.block(x - .45 + i * .22, wy + .15 + i * .2, .16, .3, .12, .04, vary(C.woodLight, .12, r)); f.block(x + .45 - i * .22, wy + .15 + i * .2, .17, .3, .12, .04, vary(C.wood, .12, r)); }
  for (const x of back) window(x, wy, -d, -1, 1, 1.1);
  for (const side of [-1, 1]) for (const zz of [-d * .27, -d * .73]) {
    cottageWindow(f, side * hw, wy, zz, { side, wide: .9, tall: 1.05, lit, shutter, flowers: !shabby && boxes, r });
    if (shabby) for (let i = 0; i < 4; i++) f.block(side * (hw + .15), wy + .15 + i * .26, zz - .3 + i * .2, .04, .12, .34, vary(C.woodLight, .1, r));
  }
  // The door: planks in a stone surround, a fanlight, a step, a knocker and a lamp beside it.
  f.block(door, .44, .06, 1.24, 2.15, .1, C.stone[3]); f.block(door, .44, .1, 1.04, 1.95, .08, doorColour);
  for (let i = 0; i < 3; i++) f.block(door - .34 + i * .34, .5, .15, .04, 1.8, .03, shade(doorColour, .8));
  f.block(door + .32, 1.3, .17, .08, .08, .05, C.gold); f.block(door, 2.02, .16, .62, .2, .03, win, lit); f.block(door, 2.62, .14, 1.4, .1, .24, C.stone[3]);
  f.block(door, 0, .6, 1.7, .22, .7, C.stone[1]); f.block(door, 0, 1.0, 1.3, .1, .3, C.stone[0]);
  lantern(f, door + .95, 1.95, .26, .75, !shabby);
  // A little gabled porch on two curved brackets over the door.
  for (const sx of [-1, 1]) { f.block(door + sx * .84, 2.62, .5, .12, .12, 1.0, C.beam); f.block(door + sx * .84, 2.02, .12, .12, .6, .12, C.beam); for (let k = 0; k < 4; k++) f.block(door + sx * .84, 2.12 + k * .13, .2 + k * .09, .1, .16, .12, C.timber); }
  gableRoof(f, r, { along: "z", x: door, z: .5, y: 2.74, run: 1.16, rise: .92, long: 1.2, wall: .46, deep: .8, far: .27, course: .24, lift: .07, slates: roof, trim: shabby ? 0xa89c88 : C.cream, ridge: shade(roof[0], .72), gable: C.woodLight, tails: false, finials: null, moss: shabby ? .2 : .04 });
  if (!shabby) mothRelief(f, door, 2.9, 1.04, .34);
  for (let i = 0; i < 6; i++) f.block(hw + .6, i < 3 ? 0 : .32, -d * .5 - .9 + (i % 3) * .62, .5, .3, .58, vary(0x6a4a34, .1, r)); for (let i = 0; i < 6; i++) f.block(hw + .45, .05 + (i % 3) * .3, -d * .5 + .5 + (i / 3 | 0) * .45, .36, .28, .36, vary(0x8a6040, .1, r));
  f.block(-hw - .45, 0, -1, .55, .75, .55, 0x6a4a34); for (const y of [.15, .55]) f.block(-hw - .45, y, -1, .6, .06, .6, C.iron);
  if (shabby) {
    for (const y of [.8, 1.6]) f.block(door, y, .24, 1.3, .16, .05, vary(C.woodLight, .1, r));
    if (f.grow) { for (const [x, size, kind] of [[-hw + .8, 1.25, "creeper"], [-hw + 2.1, .8, "creeper"], [hw - .8, 1.12, "creeper"]]) onWall(f, kind, x, .1, r, { y: .1, size }); for (const [sx, zz, size] of [[-1, -1.2, 1.2], [-1, -d + 1.4, 1], [1, -d * .5, 1.15]]) onWall(f, "creeper", sx * (hw + .08), zz, r, { y: .1, size, turn: sx * Math.PI / 2 }); }
    else for (const sx of [-1, 1]) for (let i = 0; i < 10; i++) { const y = .5 + i * (h - .3) / 10, spread = Math.sin(i / 9 * Math.PI) * .3; f.block(sx * (hw - .1 - spread / 2), y, .12, .3 + spread, (h - .3) / 10 + .02, .08, vary(C.hedge[i % 2], .1, r)); }
    for (const sx of [-1, 1]) bush(f, sx * (hw - .4), .9, .8, r, C.hedge);
  }
  if (sign) { const sx = door + (door > 0 ? -1.6 : 1.6); f.block(sx, 2.6, .5, .08, .08, .9, C.iron); f.block(sx, 1.95, .9, .1, .64, .84, sign); f.block(sx, 2.07, .9, .12, .4, .6, C.gold); }
  const eave = .55, look = { slates: roof, trim: shabby ? 0xa89c88 : C.cream, ridge: shade(roof[0], .72), gable: plaster, worn: shabby ? 1 : 0, finials: shabby ? C.iron : C.gold };
  for (const x of front) { hood(f, r, { x, y: wy + 1.3, z: .06, w: 1.62, depth: .42, rise: .26, slates: roof }); for (const sx of [-1, 1]) f.block(x + sx * .66, wy + 1.2, .24, .08, .16, .3, C.beam); }
  if (ridge === "z") {
    // Its gable to the front, with a lit window in it.
    const rise = w * .54; gableRoof(f, r, { ...look, along: "z", y: top, z: -d / 2, run: hw + eave, rise, long: d + eave * 2, wall: d / 2, deep: hw });
    for (const [zz, o] of [[0, 1], [-d, -1]]) { const y = top + rise * .16; f.block(0, y, zz + o * .08, .98, 1.02, .08, C.cream); f.block(0, y + .1, zz + o * .11, .78, .82, .06, win, lit); f.block(0, y + .1, zz + o * .14, .05, .82, .04, C.cream); f.block(0, y + .48, zz + o * .14, .78, .05, .04, C.cream); f.block(0, y - .06, zz + o * .16, 1.16, .08, .2, C.cream);
      for (const s of [-1, 1]) { f.block(s * hw * .52, top, zz + o * .07, .14, rise * .38, .08, C.beam); f.block(s * hw * .26, top, zz + o * .07, .12, rise * .1, .08, C.beam); } f.block(0, top + rise * .52, zz + o * .07, hw * .62, .12, .08, C.beam); f.block(0, top + rise * .52, zz + o * .07, .12, rise * .3, .08, C.beam); }
    if (chimney) chimneyStack(f, hw * .5, top + rise * .35, -d * .65, r);
  } else {
    // Its eaves to the front, gables at the sides and a dormer looking out over the door.
    const rise = d * .6, hd = d / 2; gableRoof(f, r, { ...look, y: top, z: -hd, run: hd + eave, rise, long: w + eave * 2, wall: hw, deep: hd });
    for (const o of [-1, 1]) { const x = o * (hw + .08), y = top + rise * .18; f.block(x, y, -hd, .08, .94, .94, C.cream); f.block(x + o * .03, y + .1, -hd, .06, .74, .74, win, lit); f.block(x + o * .06, y + .1, -hd, .04, .74, .05, C.cream); f.block(x + o * .06, y + .44, -hd, .04, .05, .74, C.cream); f.block(x + o * .08, y - .06, -hd, .2, .08, 1.1, C.cream);
      for (const s of [-1, 1]) f.block(x - o * .01, top, -hd + s * hd * .5, .08, rise * .4, .14, C.beam); f.block(x - o * .01, top + rise * .52, -hd, .08, .12, hd * .62, C.beam); f.block(x - o * .01, top + rise * .52, -hd, .08, rise * .3, .12, C.beam); }
    if (dormer) {
      const dx = door > 0 ? -hw * .45 : hw * .45, base = top + .16, dz = -.62;
      f.block(dx, base, dz, 1.44, 1.2, 1.5, plaster); for (const s of [-1, 1]) f.block(dx + s * .68, base, dz + .74, .12, 1.2, .1, C.beam); f.block(dx, base + .24, dz + .75, .94, .88, .06, C.cream); f.block(dx, base + .3, dz + .78, .78, .74, .05, win, lit); f.block(dx, base + .3, dz + .81, .05, .74, .04, C.cream); f.block(dx, base + .64, dz + .81, .78, .05, .04, C.cream); f.block(dx, base + .16, dz + .86, 1.1, .08, .2, C.cream);
      gableRoof(f, r, { ...look, along: "z", x: dx, z: dz - .3, y: base + 1.16, run: 1.0, rise: .98, long: 2.5, wall: 1.04, deep: .72, far: .27, course: .25, lift: .08, tails: false, finials: null, worn: 0 }); f.block(dx, base + 1.3, dz + .8, .3, .3, .05, C.cream); f.block(dx, base + 1.35, dz + .83, .2, .2, .04, win, lit);
    }
    if (chimney) chimneyStack(f, -hw * .55 * (door > 0 ? -1 : 1), top + rise * .45, -hd - .6, r);
  }

  if (rose && f.grow) { onWall(f, "climber", -hw + .52, .1, r, { y: .05, size: h / 2.9, ramp: "green" }); onWall(f, "climber", -hw - .08, -.86, r, { y: .05, size: h / 3.2, ramp: "green", turn: -Math.PI / 2 }); }
  else if (rose) for (let i = 0; i < 9; i++) { f.block(-hw - .1 + (i % 2) * .12, .5 + i * (h - .4) / 9, .14, .26, .3, .1, vary(C.hedge[1], .1, r)); if (i % 2) f.block(-hw - .05, .6 + i * (h - .4) / 9, .2, .1, .1, .06, 0xe85a8a); }
}
function chimneyStack(f, x, y, z, r, { tall = 2.5, wide = .84, bricks = C.brick } = {}) {
  // Courses of brick, two to a side and turned at every other course, corbelled out under a stone cap and two pots.
  const n = Math.round(tall / .19), h = tall / n; f.block(x, y, z, wide - .1, tall, wide - .1, C.mortar);
  for (let k = 0; k < n; k++) { const out = k === n - 2 ? .08 : k === n - 1 ? .16 : 0, w = wide + out, long = k % 2 ? .62 : .38; for (const s of [-1, 1]) for (const [a, b] of [[-w / 2, -w / 2 + w * long], [-w / 2 + w * long, w / 2]]) { const m = (a + b) / 2 * s, q = b - a - .022; f.block(x + m, y + k * h, z + s * (w / 2 - .07), q, h - .022, .14, vary(pick(bricks, r), .09, r)); f.block(x + s * (w / 2 - .07), y + k * h, z - m, .14, h - .022, q, vary(pick(bricks, r), .09, r)); } }
  f.block(x, y + tall, z, wide + .26, .1, wide + .26, C.stone[3]); f.block(x, y + tall + .1, z, wide, .08, wide, C.stone[1]);
  for (const s of [-1, 1]) { f.block(x + s * .2, y + tall + .18, z, .24, .3, .24, 0xa0583a); f.block(x + s * .2, y + tall + .42, z, .3, .07, .3, 0xb0644a); f.block(x + s * .2, y + tall + .49, z, .16, .02, .16, 0x241a1c); }
  f.mark?.("smoke", x, y + tall + .5, z);
}
// A narrow three-storey townhouse with a shopfront, for the backdrop beyond the Green.
export function townhouse(f, opts = {}) {
  const { w = 6, d = 6, storeys = 3, h = 2.4, plaster = C.plasterWarm, roof = C.slatePlum, awning = [C.plum, C.cream], r = seeded(45), shop = true, lit = true } = opts;
  const hw = w / 2, top = .4 + storeys * h, win = lit ? C.window : 0x3a3346;
  f.block(0, 0, -d / 2, w + .2, .4, d + .2, C.stone[2]);
  for (let s = 0; s < storeys; s++) f.block(0, .4 + s * h, -d / 2, w, h, d, vary(s ? plaster : C.stone[0], .02, r));
  for (let s = 1; s <= storeys; s++) f.block(0, .4 + s * h - .12, -d / 2, w + .2, .14, d + .2, C.stone[3]);
  for (const x of [-hw, hw]) f.block(x, .4, .02, .3, storeys * h, .14, C.stone[3]);
  if (shop) {
    f.block(0, .5, .06, w - .8, 1.9, .06, win, lit); for (let i = 0; i < 5; i++) f.block(-hw + .4 + i * (w - .8) / 4, .5, .1, .08, 1.9, .05, C.iron);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) f.block(-hw + .35 + i * (w - .7) / 7, 2.5 - k * .12, .4 + k * .36, (w - .7) / 7, .1, .38, i % 2 ? awning[1] : awning[0]);
    f.block(0, 2.55, .06, w - .4, .4, .08, C.beam); f.block(0, 2.6, .1, w * .55, .3, .04, C.gold);
  }
  for (let s = shop ? 1 : 0; s < storeys; s++) for (let i = 0; i < 3; i++) {
    const x = -hw + w * (i + .5) / 3, y = .4 + s * h + .45;
    f.block(x, y - .08, .05, 1, 1.45, .06, C.cream); f.block(x, y, .08, .8, 1.3, .05, win, lit); f.block(x, y + .6, .11, .8, .05, .03, C.cream); f.block(x, y, .11, .05, 1.3, .03, C.cream);
    f.block(x, y - .2, .2, 1.1, .1, .3, C.iron); if (s === 1) for (let k = 0; k < 4; k++) f.block(x - .4 + k * .27, y - .1, .3, .14, .16, .14, pick(C.flowers, r));
  }
  for (let s = 0; s < storeys; s++) for (const side of [-1, 1]) for (let i = 0; i < 2; i++) {
    const z = -d * (i + .5) / 2, y = .4 + s * h + .45, x = side * (hw + .05);
    f.block(x, y - .08, z, .06, 1.45, 1, C.cream); f.block(x + side * .03, y, z, .05, 1.3, .8, s === 0 && !shop ? win : win, lit); f.block(x + side * .06, y, z, .03, 1.3, .05, C.cream); f.block(x + side * .06, y + .6, z, .03, .05, .8, C.cream);
    f.block(x + side * .12, y - .16, z, .2, .1, 1.1, C.stone[3]); for (const k of [-1, 1]) f.block(x + side * .03, y - .04, z + k * .62, .05, 1.38, .28, 0x4f5a7a);
  }
  for (let s = 0; s < storeys; s++) for (let i = 0; i < 3; i++) { const x = -hw + w * (i + .5) / 3, y = .4 + s * h + .45; f.block(x, y - .08, -d - .05, 1, 1.45, .06, C.cream); f.block(x, y, -d - .08, .8, 1.3, .05, win, lit); }
  for (let i = 0; i < 6; i++) { const t = i / 6; f.block(0, top + i * .32, -d / 2, w + .5 - t * 3, .32, d + .5 - t * 3, vary(pick(roof, r), .04, r)); }
  for (const x of [-hw * .5, hw * .5]) { f.block(x, top + .2, .08, .9, 1.2, .5, plaster); f.block(x, top + .35, .34, .55, .7, .04, win, lit); f.block(x, top + 1.4, .08, 1.1, .16, .7, pick(roof, r)); }
  f.block(hw * .7, top + 1.6, -d * .6, .7, 1.2, .7, pick(C.brick, r)); f.block(hw * .7, top + 2.8, -d * .6, .84, .12, .84, C.stone[3]);
}
// Rowan's workshop cottage: built, or a half-raised frame under a tarp with timber piled ready.
export function workshop(f, built, r = seeded(43)) {
  cottage(f, { w: 8, d: 7, h: 3.2, roof: C.terracotta, plaster: C.plasterWarm, r, chimney: 1, doorColour: 0x4a6a3a, shutter: 0x4a6a3a, sign: 0x5a3a2a, shabby: !built });
  if (built) {
    f.block(4.9, 0, -2.2, 1.8, 1.0, 3.6, C.wood); for (let i = 0; i < 9; i++) f.block(4.9 + ((i % 3) - 1) * .5, 1 + (i / 3 | 0) * .32, -2.2, .34, .34, 3.2, vary(0x8a6040, .1, r)); for (const z of [-.6, -3.8]) f.block(5.8, 0, z, .14, 2.3, .14, C.timber); f.block(5.3, 2.3, -2.2, 1.4, .1, 3.8, pick(C.terracotta, r));
    f.block(-2.6, 0, 1.7, 2.2, 1.0, .9, C.wood); f.block(-2.6, 1.0, 1.7, 2.3, .1, 1, C.woodLight); f.block(-3.1, 1.1, 1.7, .5, .3, .3, 0x9a9aa2); f.block(-2.2, 1.1, 1.6, .7, .08, .2, 0xc9c9cf);
    // Rowan's repairs have a visible craft signature: pegged oak fascias,
    // a carved moth in the gable, and a chair taking shape on the old bench.
    for (const x of [-3.5, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.5]) {
      f.block(x, 3.13, .12, .09, .18, .04, C.gold);
      f.block(x, 3.05, .14, .32, .06, .04, C.woodLight);
    }
    // The gable faces sideways; a writer rotates the relief onto that wall.
    mothRelief({ block(x, y, z, w, h, d, c, g) { f.block(-4.12 + z, y, -3.5 + x, d, h, w, c, g); } }, 0, 4.25, 0, .95, C.woodLight);
    f.block(-2.1, 1.1, 1.8, .52, .07, .47, C.woodLight);
    for (const dx of [-.21, .21]) f.block(-2.1 + dx, 1.16, 1.62, .06, .61, .06, C.wood);
    for (const y of [1.4, 1.64]) f.block(-2.1, y, 1.62, .48, .09, .06, C.woodLight);
    for (let i = 0; i < 8; i++) f.block(-3.5 + i * .19, 1.105, 1.45 + (i % 3) * .19, .11, .025, .06, C.cream);
    return;
  }
  // Not yet his own: the lean-to fallen in, timber stacked ready under a tarp, a sawhorse and a sign asking for help.
  for (let i = 0; i < 8; i++) f.block(5, .05 + (i >> 1) * .14, -1.4 - (i % 2) * .34, 2.2, .12, .3, vary(C.woodLight, .08, r));
  f.block(4.8, 0, -4.4, 1.6, .9, 2.2, C.woodLight); for (let i = 0; i < 3; i++) f.block(4.8 + (i - 1) * .55, .9, -4.4, .56, .4 - i * .06, 2.4, 0x3f6aa8);
  for (const s2 of [-1, 1]) f.block(-2.6 + s2 * .6, 0, 2.2, .12, .8, .12, C.timber); f.block(-2.6, .8, 2.2, 1.6, .1, .36, C.wood); f.block(-2.6, .9, 2.2, 2.4, .1, .28, C.woodLight);
  f.block(1.8, 0, 1.6, .12, 1.4, .12, C.timber); f.block(1.8, 1.1, 1.66, .9, .6, .05, C.cream); f.block(1.8, 1.2, 1.7, .6, .1, .02, 0x8a3a2a);
}
// A round house of glass: panes between iron ribs on a kerb of dressed stone, a leaded dome, and a cupola with a moth
// for a weathervane. Restored, a lamp burns among its palms, so the panes run from amber low down, with leaves dark
// against them, to the lilac of the sky at the crown. Before that they are dark, cracked or gone.
function glasshouse(f, cx, cz, R, r, built) {
  const N = 16, wide = Math.tan(Math.PI / N) * R * 2, foot = .92, wall = 2.52, eave = foot + wall, rise = 2.3, iron = built ? 0x2c3a3a : 0x3a3036, gilt = built ? C.brass : 0x5a4a3c;
  const amber = [0x9c6a3a, 0x8c5c38, 0xac7844, 0x7c5240], leaves = [0x33502e, 0x42633a, 0x274234], dusk = [0x5a4c86, 0x665a98, 0x4c4274], dead = [0x3a3a52, 0x2c2c40, 0x343048];
  const glass = (warm, green) => { const k = r(); return k < green ? pick(leaves, r) : k < green + (1 - green) * warm ? pick(amber, r) : pick(dusk, r); };
  if (!f.slab) { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; f.block(cx + Math.sin(a) * R, .44, cz + Math.cos(a) * R, .6, 3, .6, built ? pick(dusk, r) : pick(dead, r)); } for (let k = 0; k < 6; k++) f.block(cx, eave + k * .36, cz, (R - k * .45) * 1.6, .38, (R - k * .45) * 1.6, pick(dusk, r)); return; }
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; f.slab(cx + Math.sin(a) * R, .68, cz + Math.cos(a) * R, .64, .48, .36, vary(pick(C.stone, r), .06, r), { yaw: a, whole: true }); }
  const side = (a, o, y, across, w, h, d, c, on) => f.slab(cx + Math.sin(a) * o + Math.cos(a) * across, y, cz + Math.cos(a) * o - Math.sin(a) * across, w, h, d, c, { yaw: a, whole: true, glow: on });
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, corner = a + Math.PI / N, rib = i % 4 === 1 ? gilt : iron, at = R / Math.cos(Math.PI / N);
    side(a, R, foot + .03, 0, wide + .04, .1, .16, iron); side(a, R, eave, 0, wide + .06, .14, .2, gilt); side(a, R + .01, foot + wall * .66, 0, wide, .05, .09, iron);
    f.slab(cx + Math.sin(corner) * at, foot + wall / 2, cz + Math.cos(corner) * at, .1, wall, .14, rib, { yaw: corner, whole: true });
    const door = built && i === 0; if (door) continue;
    for (let row = 0; row < 3; row++) for (const s of [-1, 1]) { if (!built && r() < .22) continue; const h = wall / 3; side(a, R - .03, foot + h * (row + .5), s * wide / 4, wide / 2 - .06, h - .06, .04, built ? glass([.95, .8, .5][row], [.62, .34, .1][row]) : vary(pick(dead, r), .1, r), built); }
    side(a, R, foot + wall / 2, 0, .045, wall, .08, iron);
  }
  // The dome, row on row of narrowing panes between ribs that bend with it.
  const K = 5, arc = (k) => k / K * Math.PI * .43, out = (k) => R * Math.cos(arc(k)), up = (k) => eave + .06 + rise * Math.sin(arc(k)) / Math.sin(Math.PI * .43);
  for (let k = 0; k < K; k++) { const o0 = out(k), o1 = out(k + 1), y0 = up(k), y1 = up(k + 1), o = (o0 + o1) / 2, y = (y0 + y1) / 2, long = Math.hypot(o0 - o1, y1 - y0), pitch = Math.atan2(y1 - y0, o0 - o1);
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, corner = a + Math.PI / N, w = o * Math.tan(Math.PI / N) * 2, at = o / Math.cos(Math.PI / N), put = (q, m, l, h, d, c, on) => f.slab(cx + Math.sin(q) * m, y + .02, cz + Math.cos(q) * m, l, h, d, c, { yaw: q, pitch, whole: true, glow: on });
      if (built || r() > .26) put(a, o, w - .05, .04, long - .05, built ? glass([.55, .3, .16, .08, .04][k], k ? 0 : .12) : vary(pick(dead, r), .1, r), built); put(corner, at, .09, .1, long + .04, i % 4 === 1 ? gilt : iron); f.slab(cx + Math.sin(a) * o1, y1 + .02, cz + Math.cos(a) * o1, o1 * Math.tan(Math.PI / N) * 2, .06, .06, iron, { yaw: a, whole: true }); } }
  const crown = up(K), q = out(K); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; side(a, q, crown + .28, 0, q * .828, .5, .05, built ? pick(amber, r) : pick(dead, r), built); f.slab(cx + Math.sin(a + .39) * q * 1.08, crown + .28, cz + Math.cos(a + .39) * q * 1.08, .07, .56, .07, gilt, { yaw: a + .39, whole: true }); }
  spireRoof(f, r, { x: cx, z: cz, y: crown + .56, R: q + .16, rise: .86, kick: .3, slates: built ? C.teal ?? C.slatePlum : [0x4a4a4a, 0x55504c], ridge: gilt, far: .2, course: .17, lift: .05 });
  const tip = crown + 1.36; f.block(cx, tip, cz, .06, .72, .06, gilt); f.block(cx, tip + .1, cz, .16, .14, .16, gilt); if (!built) return;
  for (const s of [-1, 1]) { f.slab(cx + s * .2, tip + .68, cz, .36, .035, .26, C.gold, { roll: s * .42, whole: true }); f.slab(cx + s * .15, tip + .6, cz + .16, .22, .035, .18, shade(C.gold, .86), { roll: s * .36, whole: true }); }
  // Its doors, under a pointed iron arch, and the lamp within that lights the lawn.
  f.block(cx, .44, cz + R + .04, 1.42, 2.52, .12, iron); for (const s of [-1, 1]) { f.block(cx + s * .33, .52, cz + R + .1, .58, .62, .06, 0x3d4a7a); for (const y of [1.2, 1.78, 2.34]) f.block(cx + s * .33, y, cz + R + .1, .52, .52, .05, pick(amber, r), true); f.block(cx + s * .09, 1.44, cz + R + .16, .05, .22, .05, C.gold); }
  for (const s of [-1, 1]) f.slab(cx + s * .4, 3.2, cz + R + .08, .98, .1, .2, C.brass, { roll: -s * .62, whole: true }); mothRelief(f, cx, 2.98, cz + R + .16, .34);
  f.block(cx, 1.5, cz, .8, .8, .8, C.glow, true); f.block(cx, .3, cz + R + .5, 1.7, .16, .6, C.stone[3]);
}
// A lean-to of glass for pots and seedlings: a kerb, iron ribs, panes lit from within and a pitched glass roof. (0, 0) is
// the middle of its front.
export function pottingHouse(f, r, { w = 6, d = 2.1, low = 1.94, high = 2.72 } = {}) {
  const iron = 0x2c3a3a, amber = [0x8c5c34, 0x7a4e30, 0x9a6a3c], leaves = [0x33502e, 0x42633a, 0x274234], dusk = [0x4a4478, 0x56508a], n = Math.round(w), bay = w / n, glass = (warm, green) => { const k = r(); return pick(k < green ? leaves : k < green + (1 - green) * warm ? amber : dusk, r); };
  if (!f.slab) { f.block(0, 0, -d / 2, w, low, d, 0x4a6a4a); f.block(0, low, -d / 2, w, .4, d, iron); return; }
  for (let i = 0; i < n * 2; i++) f.block(-w / 2 + (i + .5) * bay / 2, 0, 0, bay / 2 - .02, .5, .26, vary(pick(C.stone, r), .06, r)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.block(s * w / 2, 0, -(i + .5) * d / 4, .26, .5, d / 4 - .02, vary(pick(C.stone, r), .06, r));
  const rows = [[.5, .98], [.98, 1.46], [1.46, low]], slope = Math.atan2(high - low, d), long = Math.hypot(high - low, d);
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * bay; rows.forEach(([a, b], k) => { for (const s of [-1, 1]) f.slab(x + s * bay / 4, (a + b) / 2, 0, bay / 2 - .05, b - a - .05, .04, glass([.95, .8, .5][k], [.66, .42, .16][k]), { whole: true, glow: true }); });
    for (let k = 0; k < 3; k++) { const t = (k + .5) / 3; f.slab(x, low + (high - low) * t + .04, -d * t, bay - .06, .04, long / 3 - .05, glass([.6, .4, .2][k], .14), { pitch: slope, whole: true, glow: true }); } }
  for (let i = 0; i <= n; i++) { const x = -w / 2 + i * bay; f.block(x, .5, 0, .09, low - .5, .12, iron); f.slab(x, (low + high) / 2 + .06, -d / 2, .08, .1, long + .2, iron, { pitch: slope, whole: true }); }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const z = -(k + .5) * d / 3, top = low + (high - low) * (k + .5) / 3; f.slab(s * w / 2, (.5 + top) / 2, z, .04, top - .54, d / 3 - .06, glass(.85, .4), { whole: true, glow: true }); f.block(s * w / 2, .5, -k * d / 3, .11, top - .5, .09, iron); }
  f.block(0, low - .04, .02, w + .16, .1, .18, C.brass); f.block(0, .94, 0, w, .05, .08, iron); f.block(0, high + .02, -d, w + .2, .1, .14, iron); f.block(0, 1, -d / 2, 1, .5, .5, C.glow, true);
}
export function conservatory(f, built, r = seeded(47)) {
  cottage(f, { w: 7, d: 7, h: 3.3, roof: C.slatePlum, plaster: C.plasterLilac, r, chimney: 1, door: -1.4, doorColour: 0x3d4a7a, shutter: 0x6a4a8a, sign: 0x3d4a7a, shabby: !built });
  const cx = 6.2, cz = -3.5, R = 3;
  f.block(cx, 0, cz, 6.8, .44, 6.8, C.stone[1]);
  glasshouse(f, cx, cz, R, r, built);
  if (built) {
    for (let i = 0; i < 8; i++) bush(f, cx - 3.6 + (i % 4) * 2.4, cz + (i < 4 ? 3.7 : -3.7), .8, r, C.green);
      }
  else { if (f.grow) { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + r() * .3; onWall(f, "creeper", cx + Math.cos(a) * (R + .3), cz + Math.sin(a) * (R + .3), r, { y: .4, size: .95 + r() * .5, turn: Math.PI / 2 - a }); } for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .5; onWall(f, "trail", cx + Math.cos(a) * 2.1, cz + Math.sin(a) * 2.1, r, { y: 5.35, size: .9 + r() * .3, turn: Math.PI / 2 - a }); } }
    else for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, y = .5 + r() * 4.5, rr = R * Math.cos(Math.max(0, y - 3.44) / 2.3 * Math.PI / 2) + .15; f.block(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr, .3, .3, .3, vary(C.hedge[r() < .5 ? 0 : 1], .14, r)); } for (let i = 0; i < 12; i++) bush(f, cx - 3.4 + r() * 6.8, cz - 3.6 + r() * 7.2, .8, r, C.hedge); for (let i = 0; i < 14; i++) f.block(cx + (r() - .5) * 5, .45, cz + 3 + r() * 1.2, .2, .04, .16, 0x5a5a7a); }
}

// ---- Gathering spots: full, then spent until they grow back --------------------
export function node(f, material, ready, r = seeded(51)) {
  // A gathered pile disappears completely; only its save timer remains.
  if (!ready) return;
  if (material === "cursed-spores") cursedFungus(f, r);
  else if (material === "logs") {
    // One fallen log, about 66cm long: bright end grain, bark plates and a twig knot.
    f.block(0,0,0,.13,.12,.42,vary(0x795039,.08,r));
    for(const end of [-1,1]){
      f.block(0,.009,end*.214,.112,.1,.008,0xdfbd88);
      f.block(.004,.026,end*.219,.076,.064,.004,0xad7c4a);
      f.block(.004,.039,end*.222,.047,.038,.003,0xe5c797);
      f.block(.008,.048,end*.224,.019,.02,.002,0x9c6c45);
    }
    for(let i=0;i<5;i++){
      const z=-.165+i*.082;
      f.block(-.068,.018,z,.011,.075,.067,vary(i%2?0x4b3328:0x66432e,.07,r));
      f.block(.068,.012,z,.011,.082,.067,vary(i%2?0x8e6644:0x573a2b,.07,r));
      f.block(-.018,.117,z,.035,.009,.071,vary(0xa17d53,.07,r));
    }
    f.block(.024,.12,-.025,.012,.006,.29,0x4d3829);
    f.block(.074,.065,.07,.035,.045,.043,0x65432d);
    f.block(.093,.073,.07,.007,.027,.028,0xd6b783);
  } else if (material === "stone") {
    // A loose, half-metre rock: stepped faces, pale seams and weathered moss.
    f.block(0,0,0,.31,.16,.28,vary(0x646471,.055,r));
    f.block(.012,.15,-.008,.25,.075,.22,0x878594);
    f.block(-.022,.22,.008,.16,.025,.14,0xaaa6ac);
    f.block(-.158,.035,-.025,.011,.075,.14,0x555664);
    f.block(.159,.04,.036,.012,.05,.07,0x727785);
    for(let i=0;i<4;i++)f.block(-.093+i*.047,.06+i*.019,.143,.041,.013,.009,0xb9b7c0);
    for(const [x,z] of [[-.105,-.056],[.07,.054],[-.04,.08]])f.block(x,.229,z,.03,.008,.027,0x8b9c78);
    f.block(-.083,.015,.11,.075,.014,.05,0x4c624b);
  } else if (material === "fibre") {
    for (let i = 0; i < 14; i++) f.block((r() - .5) * .8, 0, (r() - .5) * .8, .06, .8 + r() * .6, .06, vary(0xd2be6a, .1, r));
    f.block(0, .5, 0, .5, .08, .5, 0x8a5a3a);
  } else if (material === "herbs") {
    // Distinct leafy sprigs, a pale midrib and tiny moonflower buds.
    for(let i=0;i<7;i++){
      const a=i/7*Math.PI*2,reach=.19+r()*.13,x=Math.cos(a)*reach,z=Math.sin(a)*reach,h=.42+r()*.13;
      f.block(x,0,z,.025,h,.025,0x49764b);
      for(let k=0;k<2;k++)for(const side of [-1,1]){
        const y=.12+k*.16,dx=Math.cos(a)*side,dz=Math.sin(a)*side;
        f.block(x+dx*.074,y,z+dz*.074,.13,.045,.09,vary(k?0x83ad60:0x5c8c50,.08,r));
        f.block(x+dx*.07,y+.043,z+dz*.07,.076,.008,.018,0xb1c181);
      }
      if(i%2===0){const c=pick([0xc39ce0,0xf3e3ac,0xe3adc5],r);f.block(x,h,z,.09,.06,.09,c);f.block(x+.026,h+.055,z-.012,.045,.04,.045,0xf4e8c1);}
    }

  }
}

// A page of Elowen's letter, lying where the wind left it (the view flutters it).
export function letterPage() {
  const v = new Voxels(), f = frame(v, 0, 0);
  f.block(0, .05, 0, .5, .02, .66, C.cream); for (let i = 0; i < 5; i++) f.block(-.02, .07, -.22 + i * .11, .36 - (i % 2) * .1, .01, .03, 0x5a3d6a);
  f.block(.18, .1, .25, .14, .05, .08, C.moth); f.block(.18, .13, .25, .05, .05, .14, 0x8a6a4a);
  f.block(0, .09, 0, .1, .01, .1, 0xfff0c0, true);
  return v.build({ shadows: false });
}

// ---- Mothlight's own decor pieces (each its own group, as they move) -----------
export function buildVillageDecor(id) {
  const v = new Voxels(), f = frame(v, 0, 0), r = seeded(id.length * 97 + 13);
  if (id === "moth-lamp") { f.block(0, 0, 0, .5, .25, .5, C.iron); f.block(0, .25, 0, .16, 2.3, .16, C.iron); f.block(0, 2.5, 0, .3, .6, .3, C.glow, true); for (const s of [-1, 1]) { f.block(s * .35, 2.55, 0, .45, .5, .06, 0xe8d6ff, true); f.block(s * .55, 2.4, 0, .25, .25, .05, 0xd8c6ff, true); } f.block(0, 3.1, 0, .12, .2, .12, C.gold); }
  else if (id === "lantern-post") { lampPost(f, 0, 0, 2.6, r, 1); }
  else if (id === "toadstool-lamp") { f.block(0, 0, 0, .26, .6, .26, 0xe8dcc8); f.block(0, .6, 0, .8, .22, .8, 0xc0394a); f.block(0, .82, 0, .5, .14, .5, 0xc0394a); for (const [x, z] of [[-.2, .2], [.25, -.1], [0, -.28]]) f.block(x, .84, z, .1, .06, .1, 0xfff2d8); f.block(0, .45, 0, .32, .12, .32, C.glow, true); }
  else if (id === "moth-lantern-string") { for (const s of [-1, 1]) f.block(s * 1.6, 0, 0, .14, 2.5, .14, C.timber); f.block(0, 2.3, 0, 3.2, .04, .04, 0x2b2630); for (let i = 0; i < 6; i++) { const x = -1.25 + i * .5, y = 2.1 - Math.sin(i / 5 * Math.PI) * .25; f.block(x, y, 0, .26, .26, .26, i % 2 ? 0xffc06a : 0xe8b0ff, true); f.block(x, y + .1, 0, .4, .12, .05, C.moth); } }
  else if (id === "signpost") { f.block(0, 0, 0, .16, 2.3, .16, C.timber); for (const [y, dir, len] of [[1.9, 1, 1], [1.55, -1, .9], [1.2, 1, .8]]) { f.block(dir * len / 2, y, 0, len, .22, .08, C.woodLight); f.block(dir * (len + .05), y, 0, .14, .14, .08, C.woodLight); } lantern(f, 0, 2.3, 0, .6); }
  else if (id === "market-crates") { for (const [x, y, z] of [[-.4, 0, 0], [.4, 0, 0], [0, .5, 0]]) { f.block(x, y, z, .7, .5, .9, C.wood); f.block(x, y + .5, z, .62, .08, .82, pick([0xd8763a, 0xb83a2a, 0x8a9a4a, 0xe8c25a], r)); } f.block(.4, 1, .1, .25, .25, .25, 0xe08a3c); }
  else if (id === "reading-stand") { f.block(0, 0, 0, .5, .1, .4, C.timber); f.block(0, .1, 0, .12, 1, .12, C.timber); f.block(0, 1.05, 0, .7, .08, .5, C.wood); f.block(0, 1.13, 0, .62, .05, .42, C.cream); f.block(0, 1.14, 0, .04, .06, .42, 0x8a6a4a); for (let i = 0; i < 4; i++) f.block(.4, i * .12, .1, .3, .12, .42, pick([0x7a3d4a, 0x3d4a6a, 0x5a4a2a, 0x6a4a7a], r)); }
  else if (id === "book-cart") { f.block(0, .35, 0, 1.3, .1, .8, C.timber); for (const s of [-1, 1]) { f.block(s * .55, 0, .3, .1, .4, .4, 0x2b2630); } f.block(-.6, .35, -.35, .06, .7, .06, C.timber); for (let i = 0; i < 8; i++) f.block(-.5 + i * .14, .45, 0, .12, .45 + (i % 3) * .08, .55, pick([0x7a3d4a, 0x3d4a6a, 0x5a4a2a, 0x6a4a7a, 0x8a5a3a], r)); }
  else if (id === "stool") { for (const [x, z] of [[-.2, -.2], [.22, -.15], [0, .24]]) f.block(x, 0, z, .08, .62, .08, C.timber); f.block(0, .62, 0, .62, .1, .62, C.woodLight); }
  else if (id === "timber-gate") { for (const s of [-1, 1]) { f.block(s * 1.1, 0, 0, .22, 1.6, .22, C.timber); f.block(s * 1.1, 1.6, 0, .3, .1, .3, C.timber); } for (let i = 0; i < 6; i++) f.block(-.75 + i * .3, .1, 0, .14, 1.1 + Math.sin(i / 5 * Math.PI) * .2, .08, C.woodLight); for (const y of [.35, .9]) f.block(0, y, .02, 1.9, .1, .06, C.wood); }
  else if (id === "flower-barrow") { f.block(0, .35, 0, 1.2, .4, .8, C.wood); f.block(.75, .15, 0, .3, .3, .1, 0x3a2a25); for (const s of [-1, 1]) f.block(-.75, .35, s * .3, .7, .06, .06, C.timber); for (let i = 0; i < 12; i++) f.block((r() - .5) * 1, .78, (r() - .5) * .6, .16, .16, .16, pick(C.flowers, r)); }
  else if (id === "sundial") { f.block(0, 0, 0, .9, .3, .9, C.stone[1]); f.block(0, .3, 0, .4, .5, .4, C.stone[0]); f.block(0, .8, 0, .8, .1, .8, C.stone[3]); f.block(0, .9, 0, .06, .25, .5, C.gold); f.block(0, .9, -.2, .3, .02, .02, 0xd8c6ff, true); }
  else if (id === "bunting-posts") { for (const s of [-1, 1]) f.block(s * 1.6, 0, 0, .14, 2.5, .14, C.timber); for (let i = 0; i < 9; i++) { const x = -1.4 + i * .35, y = 2.25 - Math.sin(i / 8 * Math.PI) * .3; f.block(x, y - .2, 0, .22, .25, .03, i % 2 ? 0xe08a3c : C.plum); } }
  else if (id === "workbench") { for (const [x, z] of [[-.85, -.35], [.85, -.35], [-.85, .35], [.85, .35]]) f.block(x, 0, z, .14, .95, .14, C.timber); f.block(0, .95, 0, 2, .14, 1, C.woodLight); f.block(.7, 1.09, .3, .3, .2, .3, 0x6a6a72); f.block(-.5, 1.09, 0, .5, .12, .2, 0x9a9aa2); f.block(-.1, 1.09, -.25, .2, .2, .2, 0xd8b06a); }
  else if (id === "wheelbarrow") { f.block(0, .35, 0, 1.1, .4, .75, 0x4a7a4a); f.block(.65, .15, 0, .3, .3, .1, 0x3a2a25); for (const s of [-1, 1]) f.block(-.7, .35, s * .28, .7, .06, .06, C.timber); for (const [x, z] of [[-.2, -.15], [.2, .15], [0, -.05]]) f.block(x, .75, z, .38, .32, .38, 0xe0782c); }
  else if (id === "moth-statue") { f.block(0, 0, 0, 1.1, .5, 1.1, C.stone[0]); f.block(0, .5, 0, .7, .7, .7, C.stone[1]); f.block(0, 1.2, 0, .25, .7, .25, C.stone[3]); for (const s of [-1, 1]) { f.block(s * .4, 1.3, 0, .6, .7, .12, C.stone[3]); f.block(s * .45, 1.05, 0, .4, .4, .1, C.stone[1]); } f.block(-.08, 1.95, .1, .05, .25, .05, C.stone[3]); f.block(.08, 1.95, .1, .05, .25, .05, C.stone[3]); }
  else if (id === "scarecrow-statue") { f.block(0, 0, 0, .14, 2, .14, C.timber); f.block(0, 1.5, 0, 1.4, .12, .12, C.timber); f.block(0, .9, 0, .6, .8, .35, 0x6a5a3a); f.block(0, 1.75, 0, .45, .45, .4, 0xc9a86a); f.block(0, 2.2, 0, .8, .08, .8, 0x5a4232); f.block(0, 2.28, 0, .4, .3, .4, 0x5a4232); for (const s of [-1, 1]) f.block(s * .1, 1.9, .21, .06, .06, .02, 0x2a1d1b); f.block(0, 1.78, .21, .2, .03, .02, 0x2a1d1b); f.block(.75, 1.4, 0, .2, .35, .12, 0xd8b06a); }
  else if (id === "pumpkin-arch") { for (let i = 0; i < 11; i++) { const a = i / 10 * Math.PI, x = Math.cos(a) * 1.25, y = Math.sin(a) * 2.3; f.block(x, y, 0, .55, .5, .55, i % 2 ? 0xe0782c : 0xc95f24); if (i % 3 === 0) f.block(x, y + .1, .28, .2, .12, .04, C.glow, true); } for (const s of [-1, 1]) f.block(s * 1.25, 0, 0, .6, .5, .6, 0xd8682a); }
  else if (id === "moon-gate") { for (let i = 0; i < 18; i++) { const a = i / 17 * Math.PI, x = Math.cos(a) * 1.1, y = 1.4 + Math.sin(a) * 1.5; f.block(x, y, 0, .38, .38, .4, C.stone[3]); } for (const s of [-1, 1]) f.block(s * 1.1, 0, 0, .4, 1.5, .4, C.stone[3]); f.block(0, 3, .2, .5, .5, .05, 0xe8e0ff, true); }
  else if (id === "garden-bench") { parkBench(f, 0, 0, r); }
  else if (id === "round-planter") { roundPlanter(f, 0, 0, .8, r); }
  return v.build();
}

// ---- Pumpkins and the Halloween dressing ------------------------------------------
const PUMPKIN = { orange: [0xe8771f, 0xf08a2a, 0xd9661a], white: [0xece4d4, 0xf4ecdc, 0xddd3c2], green: [0x5f7a3a, 0x6f8a44, 0x4f6a30], gold: [0xd9962a, 0xe6a83a, 0xc9861f] };
// A ribbed pumpkin, round in the middle and drawn in at its foot and shoulder: a core with a lobe each way,
// a darker foot, a lit shoulder and a bent stem. Seven boxes, so a patch of them stays cheap.
const GOURDS = { orange: "ember", gold: "gold", white: "cream", green: "hedge" };
export function pumpkin(f, x, z, size = .6, r = seeded(61), kind = "orange", y = 0) {
  if (f.grow) { grown(f, "gourd", x, z, r, { ramp: GOURDS[kind] ?? "pumpkin", size: size * 1.02, y }); return; }
  const k = size, cols = PUMPKIN[kind] ?? PUMPKIN.orange, c = pick(cols, r);
  f.block(x, y, z, .62 * k, .18 * k, .62 * k, shade(c, .84)); f.block(x, y + .08 * k, z, .9 * k, .56 * k, .9 * k, c);
  f.block(x, y + .14 * k, z, 1.04 * k, .44 * k, .7 * k, shade(c, .93)); f.block(x, y + .14 * k, z, .7 * k, .44 * k, 1.04 * k, shade(c, .93));
  f.block(x, y + .6 * k, z, .64 * k, .14 * k, .64 * k, shade(c, 1.07));
  f.block(x, y + .74 * k, z, .1 * k, .17 * k, .1 * k, 0x5a4a2a); f.block(x + .04 * k, y + .88 * k, z, .15 * k, .07 * k, .09 * k, 0x6a5630);
  if (r() < .5) f.block(x + .18 * k, y + .78 * k, z + .04 * k, .2 * k, .04 * k, .12 * k, 0x5a7a3a);
}
// A jack-o'-lantern, its face carved on its front (local +z) and lit from inside.
export function jackOLantern(f, x, z, size = .7, r = seeded(63), face = 0, y = 0) {
  if (f.grow) { grown(f, "jack", x, z, r, { ramp: "pumpkin", size: size * 1.06, y, shape: face, turn: (r() - .5) * .5 }); return; }
  pumpkin(f, x, z, size, r, "orange", y);
  const k = size, zz = z + .53 * k, g = 0xffa83a, G = (dx, dy, w, h) => f.block(x + dx * k, y + dy * k, zz, w * k, h * k, .03, g, true);
  if (face % 3 === 0) { for (const s of [-1, 1]) { G(s * .2, .42, .16, .1); G(s * .2, .5, .08, .07); } G(0, .34, .07, .07); G(0, .18, .44, .08); for (const s of [-1, 1]) G(s * .26, .23, .08, .08); }
  else if (face % 3 === 1) { for (const s of [-1, 1]) G(s * .19, .42, .14, .14); G(0, .17, .34, .1); G(-.1, .14, .08, .05); G(.12, .14, .08, .05); }
  else { for (const s of [-1, 1]) { G(s * .2, .44, .18, .07); G(s * .17, .38, .1, .07); } G(0, .2, .46, .06); G(-.13, .25, .07, .06); G(.13, .25, .07, .06); G(0, .14, .07, .06); }
}
// A bale of hay with twine, straw poking out.
export function hayBale(f, x, z, r = seeded(65), along = true, y = 0) {
  const w = along ? 1.1 : .6, d = along ? .6 : 1.1;
  f.block(x, y, z, w, .55, d, vary(0xd8b25a, .05, r)); f.block(x, y + .52, z, w - .06, .06, d - .06, vary(0xe6c66e, .05, r));
  for (const t of [-.25, .25]) f.block(x + (along ? t * w : 0), y, z + (along ? 0 : t * d), along ? .04 : d + .02, .57, along ? d + .02 : .04, 0x8a6a3a);
  for (let i = 0; i < 5; i++) f.block(x + (r() - .5) * w, y + .45 + r() * .14, z + (r() - .5) * d, .05, .14, .05, 0xf0d488);
}
// A sheaf of dried corn stalks tied round the middle.
export function cornSheaf(f, x, z, h = 1.8, r = seeded(67)) {
  if (f.grow) { grown(f, "sheaf", x, z, r, { ramp: ["crimson", "plum", "gold"][(r() * 3) | 0], size: h / 1.75 }); return; }
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, d = .12 + r() * .1, lean = .1; f.block(x + Math.cos(a) * d, 0, z + Math.sin(a) * d, .07, h * (.8 + r() * .3), .07, vary(0xc9a868, .08, r)); f.block(x + Math.cos(a) * (d + lean * 2), h * (.55 + r() * .3), z + Math.sin(a) * (d + lean * 2), .05, .4, .05, vary(0xb89858, .08, r)); }
  f.block(x, h * .4, z, .42, .1, .42, 0x8a5a2a); f.block(x, h * .72, z, .5, .06, .5, 0xd9b870);
}
// A scarecrow on its post: a plaid shirt, straw cuffs, a jack-o'-lantern head and a pointed hat.
export function scarecrow(f, x, z, r = seeded(69), face = 1) {
  f.block(x, 0, z, .14, 2.3, .14, C.timber); f.block(x, 1.55, z, 1.6, .12, .12, C.timber);
  f.block(x, 1.0, z, .62, .7, .34, 0x8a3a2a); for (let i = 0; i < 3; i++) f.block(x, 1.05 + i * .22, z + .18, .64, .04, .02, 0x3a2a4a); f.block(x, 1.0, z + .18, .04, .7, .02, 0x3a2a4a);
  for (const s of [-1, 1]) { f.block(x + s * .55, 1.42, z, .5, .3, .3, 0x8a3a2a); f.block(x + s * .86, 1.36, z, .14, .3, .14, 0xe6c66e); }
  f.block(x, .78, z, .5, .24, .3, 0x4a3a6a); for (const s of [-1, 1]) f.block(x + s * .14, .5, z, .12, .3, .12, 0xe6c66e);
  jackOLantern(f, x, z, .62, r, face, 1.7);
  f.block(x, 2.26, z, .9, .06, .9, 0x2a2238); for (let i = 0; i < 5; i++) f.block(x + i * .03, 2.32 + i * .14, z, .5 - i * .09, .14, .5 - i * .09, 0x2a2238); f.block(x, 2.3, z, .54, .08, .54, 0x7d4fa3);
}
// A string of lights between two points (with a sag), in pumpkin orange, violet and warm white.
export function festoon(f, ax, ay, az, bx, by, bz, n = 12, sag = .5, colours = [0xff9a30, 0xffb84a, 0xd86a2a], cables = null) {
  const at = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * sag, az + (bz - az) * t];
  // The wire itself is a smooth cable built by the world (cables); without a list, a fine dotted line stands in.
  if (cables) cables.push({ ax, ay, az, bx, by, bz, sag });
  else { const len = Math.hypot(bx - ax, by - ay, bz - az), steps = Math.max(n * 2, Math.round(len / .1)); for (let i = 0; i < steps; i++) { const [x, y, z] = at((i + .5) / steps); f.block(x, y + .02, z, .03, .03, .03, 0x1e1a24); } }
  for (let i = 1; i < n; i++) { const [x, y, z] = at(i / n); f.block(x, y - .05, z, .02, .05, .02, 0x1e1a24); f.block(x, y - .14, z, .08, .1, .08, colours[i % colours.length], true); f.block(x, y - .06, z, .05, .03, .05, 0x2a2430); }
}
// The Velvet Bat's hall, inside. Front +z is the door, and the front wall is cut away to a low sill so the camera
// sees in, as the farm's rooms are. Oak boards and a red runner lead from the door to a long bar with a gothic
// mirror and shelves of bottles. Velvet booths stand along one wall, a hearth with wing chairs along the other,
// with a candle chandelier overhead and bats roosting in the rafters. Pointed windows, sconces, banners,
// portraits, an upright coffin and the crypt's trapdoor complete it. Its lights are marked "lamp" for the
// light pool. The floor is 14 by 12, from x -7 to 7 and z 0 back to -12.
export const VELVET_HALL = Object.freeze({ w: 14, d: 12, host: [0, -10.5], spawn: [0, -1.8],
  // Where a walker can't go (x0, z0, x1, z1): the bar, the hearth, the chairs, the booths, the coffin, the trapdoor.
  blocks: Object.freeze([[-4.85, -12, 4.85, -8.75], [-7, -7.7, -5.4, -4.3], [-4.9, -7.8, -3.5, -4.2], [5, -8.3, 7, -1.5], [-6.7, -2, -5.2, -.6], [4.5, -2, 6.2, -.4]]) });
export function velvetBatHall(f, r = seeded(173)) {
  const W = 14, D = 12, hw = W / 2, H = 6.4;
  hallFinery(f,W,D,H,0x5a203b);
  const stone = [0x3a3444, 0x433c4e, 0x352f40, 0x4a4256], trim = [0x6a6276, 0x5e566a], oak = [0x3a2418, 0x45291b, 0x2f1d14, 0x50301f];
  const velvet = 0x7a1424, plush = 0x951c30, dark = 0x22140e, iron = 0x1a1418, glass = 0x3a3070;
  const candle = (x, y, z, lamp = false) => { f.block(x, y, z, .1, .26, .1, 0xf0e6d8); f.block(x, y + .26, z, .04, .05, .04, 0xffb347, true); f.mark?.("candle", x, y + .27, z); if (lamp) f.mark?.("lamp", x, y + .5, z); };
  // Floor: oak boards in staggered rows; a red runner with gold edges from the door to the bar; the door's step.
  for (let k = 0, z = -D + .25; z < 0; z += .5, k++) for (let x = -hw - (k % 2); x < hw; x += 2) { const x0 = Math.max(-hw, x), x1 = Math.min(hw, x + 2); if (x1 - x0 > .05) f.block((x0 + x1) / 2, 0, z, x1 - x0 - .03, .12, .47, vary(pick(oak, r), .05, r)); }
  f.block(0, .12, -4.4, 1.7, .02, 8.6, velvet); for (const s of [-1, 1]) f.block(s * .82, .13, -4.4, .07, .02, 8.6, C.gold);
  f.block(0, 0, .35, 2.4, .1, .7, trim[0]);
  // Walls in courses of dark stone; the front only a sill with stone posts at the doorway.
  for (let y = 0, k = 0; y < H; y += .42, k++) {
    for (let x = -hw + (k % 2) * .45; x < hw - .05; x += .9) { const w = Math.min(.9, hw - x); f.block(x + w / 2, y, -D, w - .03, .4, .3, vary(pick(stone, r), .06, r)); }
    for (const sx of [-1, 1]) for (let z = -(k % 2) * .45; z > -D + .05; z -= .9) { const d = Math.min(.9, z + D); f.block(sx * hw, y, z - d / 2, .3, .4, d - .03, vary(pick(stone, r), .06, r)); }
  }
  for (const sx of [-1, 1]) { for (let x = 1.35; x < hw; x += .9) f.block(sx * Math.min(hw - .45, x + .45), 0, 0, .87, .8, .3, vary(pick(stone, r), .06, r)); f.block(sx * (1.35 + (hw - 1.35) / 2), .8, 0, hw - 1.35, .1, .4, trim[0]); for (let y = 0; y < 1.6; y += .4) f.block(sx * 1.4, y, 0, .5, .38, .4, vary(pick(trim, r), .05, r)); f.block(sx * 1.4, 1.6, 0, .6, .1, .5, trim[0]); lantern(f, sx * 1.4, 1.7, 0, .7); f.mark?.("lamp", sx * 1.4, 2.3, .2); }
  for (const z of [0, -D]) f.block(0, 0, z + (z ? .2 : -.2), W, .2, .1, trim[1]);
  // Pointed windows on the side walls: moonlit glass in lead, a stone frame and a sill.
  const win = (sx, z) => { const x = sx * (hw - .17); for (let i = 0; i < 12; i++) { const t = i / 12, half = t < .6 ? .55 : .55 * Math.cos((t - .6) / .4 * Math.PI / 2); if (half < .05) break; f.block(x, 2 + i * .2, z, .04, .2, half * 2, i % 3 === 2 ? iron : glass, i % 3 !== 2); f.block(x - sx * .03, 2 + i * .2, z - half - .07, .08, .2, .12, trim[0]); f.block(x - sx * .03, 2 + i * .2, z + half + .07, .08, .2, .12, trim[0]); } f.block(x - sx * .1, 1.88, z, .26, .12, 1.4, trim[1]); f.block(x - sx * .02, 2, z, .03, 1.7, .04, iron); };
  for (const [sx, z] of [[-1, -2.4], [-1, -9.6], [1, -3.2], [1, -6.8], [1, -10.2]]) win(sx, z);
  // Sconces between the windows: an iron bracket and a candle.
  for (const [sx, z] of [[-1, -1.2], [-1, -10.9], [1, -1.4], [1, -5], [1, -8.6]]) { const x = sx * (hw - .3); f.block(x, 2.7, z, .3, .06, .06, iron); f.block(x - sx * .1, 2.62, z, .16, .08, .16, iron); candle(x - sx * .1, 2.7, z, true); }
  // The bar: dark oak with velvet panels and a brass rail, a polished top, stools, glasses, a bell and two lamps.
  f.block(0, 0, -9.4, 9.2, 1.1, .9, dark); for (let i = 0; i < 8; i++) { f.block(-4 + i * 1.143, .22, -8.93, .86, .66, .03, velvet); f.block(-4 + i * 1.143, .88, -8.93, .9, .04, .04, C.gold); }
  f.block(0, 1.1, -9.4, 9.5, .1, 1.12, 0x1a0e08); f.block(0, 1.08, -8.83, 9.5, .06, .06, C.brass); f.block(0, .24, -8.68, 9, .06, .06, C.brass); for (let x = -4.4; x <= 4.4; x += 2.2) f.block(x, 0, -8.7, .06, .26, .06, C.brass);
  for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) { f.block(x, 0, -8.1, .36, .05, .36, iron); f.block(x, 0, -8.1, .08, .78, .08, C.brass); f.block(x, .78, -8.1, .48, .14, .48, plush); f.block(x, .5, -8.1, .3, .04, .3, C.brass); }
  for (const x of [-2.6, -2.3, 1.2, 1.5, 3.9]) { f.block(x, 1.2, -9.3, .12, .2, .12, 0xd8dce8); f.block(x, 1.24, -9.3, .08, .1, .08, pick([0x7a1424, 0xa8203a, 0x3a1a4a], r)); }
  f.block(-.6, 1.2, -9.5, .2, .12, .2, C.gold); f.block(-.6, 1.32, -9.5, .04, .08, .04, C.gold);
  for (const x of [-3.4, 3.4]) { f.block(x, 1.2, -9.5, .26, .08, .26, C.brass); f.block(x, 1.28, -9.5, .16, .3, .16, 0xffc06a, true); f.block(x, 1.58, -9.5, .2, .06, .2, C.brass); f.mark?.("lamp", x, 2, -9.3); }
  // Behind it: shelves of bottles either side of a tall gothic mirror, a gilded bat above, banners and barrels.
  for (const sx of [-1, 1]) for (const y of [1.6, 2.45, 3.3]) { f.block(sx * 3.55, y, -11.6, 3.9, .08, .5, oak[2]); for (let x = 1.75; x < 5.4; x += .3) { if (r() < .18) continue; const h = .32 + r() * .22, c = pick([0x7a1424, 0x2a5a3a, 0x4a2a6a, 0xb07a2a, 0x1a3a5a, 0xa8203a], r), lit = r() < .3; f.block(sx * x, y + .08, -11.6 + (r() - .5) * .2, .14, h, .14, c, lit); f.block(sx * x, y + .08 + h, -11.6, .06, .1, .06, 0x2a1a14); } }
  for (let i = 0; i < 17; i++) { const t = i / 16, half = t < .7 ? 1.1 : 1.1 * Math.cos((t - .7) / .3 * Math.PI / 2); if (half < .05) break; f.block(0, 1.5 + i * .2, -11.8, half * 2, .2, .04, 0x8a90b8); f.block(-half - .1, 1.5 + i * .2, -11.75, .16, .2, .08, C.gold); f.block(half + .1, 1.5 + i * .2, -11.75, .16, .2, .08, C.gold); }
  f.block(0, 1.4, -11.7, 2.6, .14, .14, C.gold);
  { const y = 5.1, z = -11.78; f.block(0, y, z, .4, .5, .06, C.gold); for (const s of [-1, 1]) { f.block(s * .55, y + .15, z, .7, .3, .05, C.gold); f.block(s * .95, y + .05, z, .3, .2, .05, C.gold); f.block(s * .1, y + .5, z, .08, .14, .05, C.gold); } f.block(-.07, y + .32, z + .03, .05, .05, .02, 0xff3a2a, true); f.block(.07, y + .32, z + .03, .05, .05, .02, 0xff3a2a, true); }
  for (const sx of [-1, 1]) { f.block(sx * 6.2, 2.4, -11.78, .9, 2.8, .05, velvet); for (let k = 0; k < 3; k++) f.block(sx * 6.2 + (k - 1) * .3, 2.4 - .14 * (1 - Math.abs(k - 1)), -11.76, .3, .16, .04, velvet); f.block(sx * 6.2, 4.5, -11.75, 1.1, .1, .1, C.gold); f.block(sx * 6.2, 3.6, -11.74, .3, .2, .02, C.gold); for (const s of [-1, 1]) f.block(sx * 6.2 + s * .22, 3.66, -11.74, .2, .1, .02, C.gold); }
  for (const sx of [-1, 1]) { const x = sx * 5.7; f.block(x, 0, -10.7, .2, .5, .2, dark); f.block(x, .5, -10.7, 1, .9, .9, 0x5a3a24); for (const y of [.62, 1.2]) f.block(x, y, -10.7, 1.04, .06, .94, iron); f.block(x - sx * .52, .9, -10.7, .1, .12, .1, C.brass); }
  // The hearth on the left wall: a chimney breast, a dark mouth with logs and flames, a mantel with candles, a skull
  // and a clock, a portrait above, and two wing chairs on a rug before it with a little table between.
  const hx = -hw + .65;
  f.block(hx, 0, -6, 1, H, 3.2, stone[3]); for (let y = 0, k = 0; y < H; y += .42, k++) f.block(hx + .5, y, -6, .04, .4, 3.2, vary(pick(stone, r), .06, r));
  f.block(hx + .53, .2, -6, .04, 1.7, 2.1, 0x0a0608); f.block(hx + .9, 0, -6, .8, .14, 3.2, trim[0]);
  for (const dz of [-.35, .35]) f.block(hx + .6, .3, -6 + dz, .5, .2, .7, 0x3a2418);
  for (const [dz, h, c] of [[-.4, .16, 0xff8a2a], [0, .2, 0xffc04a], [.38, .14, 0xff6a1a]]) f.block(hx + .6, .48, -6 + dz, .14, h, .22, c, true);
  f.mark?.("fire", hx + .62, .5, -6.3); f.mark?.("fire", hx + .62, .5, -5.7); f.mark?.("motes", -3.6, 2.6, -6); f.mark?.("sparkle", 3.5, 2.6, -11.5); f.mark?.("sparkle", -3.5, 2.6, -11.5);
  f.mark?.("lamp", hx + 1.4, 1.1, -6);
  f.block(hx + .7, 2.15, -6, .5, .2, 3.6, dark); candle(hx + .75, 2.35, -7.4); candle(hx + .75, 2.35, -4.6);
  f.block(hx + .75, 2.35, -6.5, .26, .24, .26, 0xe8e0cc); f.block(hx + .89, 2.45, -6.56, .02, .06, .06, 0x1a1418); f.block(hx + .89, 2.45, -6.44, .02, .06, .06, 0x1a1418);
  f.block(hx + .72, 2.35, -5.5, .2, .5, .3, 0x3a2418); f.block(hx + .83, 2.55, -5.5, .02, .2, .2, 0xe8dcc0);
  f.block(hx + .54, 3.1, -6, .06, 1.9, 1.5, C.gold); f.block(hx + .57, 3.25, -6, .04, 1.6, 1.2, 0x2a1820); f.block(hx + .59, 3.95, -6, .03, .4, .32, 0xe0d8e0); f.block(hx + .6, 3.6, -6, .03, .5, .5, 0x1a1418);
  f.block(hx + .6, 4.05, -6.08, .02, .05, .05, 0xff3a2a, true); f.block(hx + .6, 4.05, -5.92, .02, .05, .05, 0xff3a2a, true);
  f.block(-4.4, .12, -6, 2.6, .02, 3.4, 0x5a1020); for (const s of [-1, 1]) { f.block(-4.4, .13, -6 + s * 1.62, 2.6, .02, .08, C.gold); f.block(-4.4 + s * 1.26, .13, -6, .08, .02, 3.4, C.gold); }
  for (const z of [-4.9, -7.1]) { f.block(-4.2, 0, z, .7, .45, .7, dark); f.block(-4.25, .45, z, .7, .16, .7, plush); f.block(-3.85, .45, z, .16, 1.4, .8, plush); f.block(-3.8, 1.85, z, .2, .2, .9, plush); for (const s of [-1, 1]) f.block(-4.25, .6, z + s * .36, .7, .32, .12, plush); }
  f.block(-4.2, 0, -6, .08, .6, .08, dark); f.block(-4.2, .6, -6, .5, .06, .5, dark); candle(-4.2, .66, -6.1, true); f.block(-4.1, .66, -5.9, .26, .06, .2, 0x4a2a5a);
  // Booths along the right wall: high-backed velvet benches either side of a candlelit table.
  for (const zc of [-3.2, -6.7]) { const x = hw - 1.5;
    f.block(x, 0, zc, .12, .74, .12, iron); f.block(x, .74, zc, 1.5, .08, 1, dark); f.block(x, .82, zc, 1.1, .01, .7, 0xa8122a); candle(x, .83, zc, true);
    for (const s of [-1, 1]) { const z = zc + s * 1.15; f.block(x + .15, 0, z, 1.8, .42, .5, dark); f.block(x + .15, .42, z, 1.8, .14, .5, plush); f.block(x + .15, .42, z + s * .28, 1.8, 1.7, .14, dark); f.block(x + .15, .6, z + s * .2, 1.6, 1.2, .04, plush); f.block(x + .15, 2.12, z + s * .28, .5, .3, .14, dark); f.block(x + .15, 2.42, z + s * .28, .2, .2, .14, C.gold); } }
  // The chandelier: an iron ring of candles hung on chains from the rafters.
  { const y = 4.6, z = -5.6; for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; f.block(Math.cos(t) * 1.3, y, z + Math.sin(t) * 1.3, .32, .08, .32, iron); if (i % 2 === 0) candle(Math.cos(t) * 1.3, y + .08, z + Math.sin(t) * 1.3); }
    for (let i = 0; i < 4; i++) { const t = i / 4 * Math.PI * 2 + .4; for (let k = 0; k < 6; k++) { const u = k / 6; f.block(Math.cos(t) * 1.3 * (1 - u), y + .1 + u * 1.6, z + Math.sin(t) * 1.3 * (1 - u), .05, .26, .05, iron); } }
    f.block(0, y + 1.7, z, .08, H - y - 1.7, .08, iron); f.block(0, y - .2, z, .3, .3, .3, iron); f.mark?.("lamp", 0, y - .3, z); }
  // Rafters, with bats roosting upside down along them.
  for (const z of [-1.6, -4.4, -7.2, -10]) { f.block(0, H, z, W, .28, .28, dark); for (const sx of [-1, 1]) f.block(sx * (hw - .3), H - 1, z, .24, 1, .24, dark); }
  f.block(0, H + .28, -D / 2, .3, .3, D, dark);
  for (let i = 0; i < 10; i++) { const z = [-1.6, -4.4, -7.2, -10][i % 4], x = -5.5 + i * 1.2 + (r() - .5) * .4, y = H - .3; f.block(x, y, z, .12, .26, .1, 0x15121a); for (const s of [-1, 1]) f.block(x + s * .09, y + .02, z, .06, .22, .08, 0x221a2a); f.block(x - .03, y + .02, z + .05, .03, .03, .01, 0xff3a2a, true); f.block(x + .03, y + .02, z + .05, .03, .03, .01, 0xff3a2a, true); }
  // A portrait on the right wall by the bar, and an upright coffin and the crypt's trapdoor by the door.
  { const x = hw - .2, z = -10.4; f.block(x, 2.5, z, .06, 2, 1.5, C.gold); f.block(x - .03, 2.65, z, .04, 1.7, 1.2, 0x2a1820); f.block(x - .05, 3.6, z, .03, .4, .32, 0xe0d8e0); f.block(x - .05, 3.1, z, .03, .5, .6, 0x1a1418); f.block(x - .06, 3.72, z - .07, .02, .05, .05, 0xff3a2a, true); f.block(x - .06, 3.72, z + .07, .02, .05, .05, 0xff3a2a, true); }
  { const x = -5.95, z = -1.3; for (let i = 0; i < 12; i++) { const t = i / 11, w = t < .25 ? .5 + t * 1.6 : .9 - (t - .25) * .6; f.block(x, i * .2, z, .5, .2, w, 0x2a1810); } f.block(x + .27, .6, z, .02, 1.4, .06, C.brass); f.block(x + .27, 1.6, z, .02, .06, .4, C.brass); f.block(x, 2.4, z, .5, .1, .7, 0x15121a); f.block(x, 2.5, z, .36, .36, .4, 0x15121a); }
  { const x = 5.35, z = -1.2; f.block(x, .12, z, 1.3, .02, 1.3, 0x050306); for (let k = -2; k <= 2; k++) { f.block(x + k * .26, .14, z, .05, .05, 1.3, iron); f.block(x, .14, z + k * .26, 1.3, .05, .05, iron); } for (const s of [-1, 1]) candle(x + s * .85, .12, z + .8, true); f.block(x, .14, z - .78, 1.4, .3, .1, iron); }
}

// The shell of a front-open hall (front +z is the door): boards in staggered rows, plaster walls in a timber frame,
// beams overhead, and the front cut to a sill with lanterns on posts either side of the doorway. Halls are a little
// roomier than the cottages outside them, as game rooms are.
// Low-relief panelling and ceiling-height carving enrich the rooms without occupying their walkways.
function hallFinery(f, w, d, h, accent = C.plum) {
  const hw=w/2;
  for(const side of [-1,1]) {
    const x=side*(hw-.14);
    f.block(x,.2,-d/2,.045,.72,d-.4,accent);f.block(x,.9,-d/2,.06,.045,d-.4,C.brass);
    for(let z=-.7;z>-d+.5;z-=.65){f.block(x,.25,z,.06,.6,.035,C.brass);f.block(x,h-.45,z,.09,.08,.17,C.gold);}
    for(const z of [-d*.3,-d*.67]) {
      f.block(x,2.1,z,.1,.8,.58,C.wood);f.block(x-side*.06,2.18,z,.03,.64,.46,accent);
      f.block(x-side*.09,2.35,z,.03,.2,.2,C.gold);f.block(x-side*.09,2.62,z,.03,.1,.12,C.moth);
    }
    // Thin brass floor inlay follows the wall, not the central route through the room.
    f.block(side*(hw-.4),.125,-d/2,.035,.012,d-.8,C.gold);
  }
  f.block(0,h-.43,-d+.2,w-.3,.09,.08,C.brass);
  for(let x=-hw+.4;x<hw-.3;x+=.7)f.block(x,h-.32,-d+.22,.16,.1,.08,C.gold);
}

export function hallShell(f, r, { w, d, h = 4.8, boards, wall, beam = C.beam, doorLamps = false }) {
  const hw = w / 2;
  hallFinery(f,w,d,h,wall===0x9a86a8?0x5c355e:0x4f392c);
  for (let k = 0, z = -d + .25; z < 0; z += .5, k++) for (let x = -hw - (k % 2); x < hw; x += 2) { const x0 = Math.max(-hw, x), x1 = Math.min(hw, x + 2); if (x1 - x0 > .05) f.block((x0 + x1) / 2, 0, z, x1 - x0 - .03, .12, .47, vary(pick(boards, r), .05, r)); }
  f.block(0, 0, -d, w, h, .26, wall); for (const sx of [-1, 1]) f.block(sx * hw, 0, -d / 2, .26, h, d, wall);
  for (let x = -hw; x <= hw + .01; x += 2.2) f.block(Math.max(-hw + .1, Math.min(hw - .1, x)), 0, -d + .16, .22, h, .1, beam);
  for (const sx of [-1, 1]) for (let z = -d; z <= .01; z += 2.25) f.block(sx * (hw - .16), 0, Math.min(-.12, z), .1, h, .22, beam);
  for (const y of [.9, h - .16]) { f.block(0, y, -d + .17, w, .16, .08, beam); for (const sx of [-1, 1]) f.block(sx * (hw - .17), y, -d / 2, .08, .16, d, beam); }
  for (let z = -1.3; z > -d; z -= 2.2) f.block(0, h, z, w, .24, .26, beam);
  for (const sx of [-1, 1]) { const len = hw - 1.15; f.block(sx * (1.15 + len / 2), 0, 0, len, .7, .26, wall); f.block(sx * (1.15 + len / 2), .7, 0, len + .1, .08, .34, beam); f.block(sx * 1.2, 0, 0, .3, 1.3, .3, beam); lantern(f, sx * 1.2, 1.3, 0, .6); if (doorLamps) f.mark?.("lamp", sx * 1.2, 1.9, .3); }
  f.block(0, 0, .3, 2.2, .1, .6, C.stone[1]);
}
// Books packed along a shelf from x0 to x1 at height y, their spines facing +z (or leaning now and then).
export function bookRow(f, r, x0, x1, y, z, depth = .3) {
  const spines = [0x6a2f58, 0x2a5a6a, 0xc8a03a, 0x8a1a2a, 0x2a3a6a, 0x5a6a2a, 0x6a4028, 0x3a2a4a, 0xa85a2a];
  for (let x = x0; x < x1 - .06;) { const t = .08 + r() * .07, h = .3 + r() * .2; if (r() < .06) { x += .12; continue; } f.block(x + t / 2, y, z, t - .01, h, depth, vary(pick(spines, r), .08, r)); if (r() < .3) f.block(x + t / 2, y + h * .7, z + depth / 2 + .005, t - .03, .03, .01, C.gold); x += t; }
}
// Elowen's library, inside: shelves of books to the ceiling with a rolling ladder, a window seat under a round
// moon window with a telescope by it, her writing desk with the almanac open under candles, a bookbinding bench
// with its press, a stove with a kettle, herbs drying from the beams, a jar of glowing moths and a round rug.
export const ELOWEN_HALL = Object.freeze({ w: 11, d: 9, host: [.9, -5.4], spawn: [0, -1.4], light: .46, exposure: 1.08,
  blocks: Object.freeze([[-5.5, -9, 5.5, -8.1], [-2.3, -5.2, .3, -3.6], [3.9, -4.6, 5.5, -1.6], [3.9, -7.6, 5.5, -5.8], [-5.5, -5.8, -4.2, -3.2], [-5.5, -7.4, -4, -6.2], [-1.1, -7, .5, -6.2]]) });
export function elowenLibrary(f, r = seeded(177)) {
  const W = 11, D = 9, hw = W / 2, H = 4.8, dark = 0x3a2418, plum = C.plum;
  hallShell(f, r, { w: W, d: D, h: H, boards: [0x4a3020, 0x553826, 0x3e281a], wall: 0x9a86a8 });
  // Shelves to the ceiling across the back wall, packed with books, and a rolling ladder.
  for (let x = -hw + .3; x <= hw - .3; x += 2.08) f.block(x, 0, -D + .5, .1, H - .2, .6, dark);
  for (const y of [.05, .9, 1.75, 2.6, 3.45]) { f.block(0, y, -D + .5, W - .4, .07, .62, dark); bookRow(f, r, -hw + .4, hw - .4, y + .07, -D + .5); }
  for (const sx of [-1, 1]) f.block(2.6 + sx * .3, 0, -D + 1.05, .06, 4.2, .06, C.wood); for (let y = .4; y < 4.1; y += .4) f.block(2.6, y, -D + 1.05, .6, .05, .06, C.wood); f.block(2.6, 4.15, -D + .9, .7, .06, .3, C.brass);
  // A round moon window on the left wall with a cushioned seat beneath, a telescope and a star chart.
  { const x = -hw + .15, z = -4.5; for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; f.block(x + .02, 2.5 + Math.sin(t) * 1.05, z + Math.cos(t) * 1.05, .12, .26, .26, C.beam); } for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { if (Math.hypot(i, j) > 4.2) continue; f.block(x, 2.5 + j * .22, z + i * .22, .04, .22, .22, (i + j) % 2 ? 0x4a4a9a : 0x5a5ab0, true); }
    f.block(x + .03, 2.5, z, .05, 2, .05, C.beam); f.block(x + .03, 2.5, z, .05, .05, 2, C.beam);
    f.block(x + .6, 0, z, 1.1, .5, 2.4, dark); f.block(x + .6, .5, z, 1.1, .18, 2.4, plum); for (const dz of [-.8, .1, .9]) f.block(x + .45, .68, z + dz, .4, .32, .5, pick([0x8a5a9a, 0xc8a03a, 0x5a3a6a], r)); }
  { const x = -hw + 1, z = -6.8; for (const [a, b] of [[-.25, -.2], [.25, -.2], [0, .3]]) f.block(x + a, 0, z + b, .05, 1.3, .05, C.brass); f.block(x, 1.3, z, .16, .16, .16, C.brass); for (let k = 0; k < 6; k++) f.block(x + .1 + k * .1, 1.4 + k * .09, z, .14 - k * .01, .14 - k * .01, .14 - k * .01, k ? C.brass : 0x2a2a3a); }
  { const x = -hw + .15, z = -7.6; f.block(x + .02, 1.6, z, .04, 1.4, 1.1, 0x1a1a3a); for (let i = 0; i < 14; i++) f.block(x + .05, 1.7 + r() * 1.2, z - .5 + r(), .02, .05, .05, 0xf0e8c0, r() < .5); f.block(x + .04, 1.55, z, .05, .08, 1.2, C.gold); f.block(x + .04, 3.02, z, .05, .08, 1.2, C.gold); }
  // The writing desk: the almanac open under two candles, a quill and ink, a globe, and books stacked about.
  { const x = -1, z = -4.4; f.block(x, 0, z, 2.2, .78, 1.1, dark); f.block(x, .78, z, 2.4, .08, 1.2, 0x2a1810); for (const sx of [-1, 1]) f.block(x + sx * .9, 0, z, .3, .78, 1, 0x2a1810);
    f.block(x, .86, z + .1, .9, .05, .6, 0xe8dcc0, true); f.block(x, .88, z + .1, .04, .04, .62, 0x6a2f58); for (let i = 0; i < 4; i++) f.block(x - .3 + (i % 2) * .6, .9, z - .05 + (i >> 1) * .25, .3, .01, .02, 0x6a5a7a);
    for (const dx of [-.95, .95]) { f.block(x + dx, .86, z - .3, .1, .3, .1, 0xf0e6d8); f.block(x + dx, 1.16, z - .3, .04, .05, .04, 0xffb347, true); f.mark?.("candle", x + dx, 1.17, z - .3); }
    f.mark?.("lamp", x, 1.6, z); f.block(x + .7, .86, z + .3, .12, .14, .12, 0x1a1a2a); f.block(x + .78, .95, z + .28, .02, .4, .02, 0xe8e0d0);
    f.block(x - .75, .86, z + .25, .08, .3, .08, C.brass); f.block(x - .75, 1.16, z + .25, .36, .36, .36, 0x3a6a8a); f.block(x - .75, 1.2, z + .25, .3, .28, .38, 0x6a8a4a);
    for (const [dx, dz, n] of [[1.6, .4, 5], [-1.9, .7, 3], [1.4, -.6, 4]]) for (let k = 0; k < n; k++) f.block(x + dx + (r() - .5) * .08, k * .12, z + dz, .5, .11, .38, vary(pick([0x6a2f58, 0x2a5a6a, 0xc8a03a, 0x8a1a2a], r), .08, r)); }
  f.block(-1, .12, -4.4, 3.6, .02, 3.2, 0x4a2a5a); for (const s of [-1, 1]) { f.block(-1, .13, -4.4 + s * 1.55, 3.6, .02, .08, C.gold); f.block(-1 + s * 1.75, .13, -4.4, .08, .02, 3.2, C.gold); } for (const s of [-1, 1]) f.block(-1 + s * .3, .14, -2.2, .5, .01, .3, C.moth); f.block(-1, .14, -2.2, .12, .01, .4, 0x8a6a4a);
  // The bookbinding bench on the right wall: a screw press, leather, spools of thread and a stack of loose pages.
  { const x = hw - .8, z = -3.1; f.block(x, 0, z, 1.2, .82, 2.8, dark); f.block(x, .82, z, 1.3, .08, 3, 0x2a1810);
    f.block(x, .9, z - .8, .6, .5, .6, C.iron); f.block(x, 1.4, z - .8, .1, .5, .1, C.iron); f.block(x, 1.9, z - .8, .8, .08, .08, C.iron); f.block(x, .9, z + .3, .7, .02, .6, 0x8a4a2a); f.block(x, .92, z + .3, .5, .02, .4, 0x6a3a1a);
    for (const [dz, c] of [[.9, 0xc8302a], [1.1, 0x2a5a8a], [1.25, 0xd8b03a]]) f.block(x - .3, .9, z + dz, .14, .16, .14, c); for (let k = 0; k < 6; k++) f.block(x + .25, .9 + k * .03, z + 1, .4, .03, .5, 0xf0e8d4); }
  // A little iron stove with a kettle and its pipe, and herbs and dried flowers hung from the beam above it.
  { const x = hw - .9, z = -6.7; f.block(x, 0, z, .9, .9, .9, C.iron); f.block(x - .46, .3, z, .02, .3, .4, 0xff8a3a, true); f.block(x, .9, z, 1, .08, 1, 0x1a1a22); f.block(x + .2, .98, z, .14, H - 1, .14, C.iron); f.block(x - .2, .98, z, .3, .24, .3, 0x6a6a7a); f.block(x - .38, 1.1, z, .14, .04, .04, 0x6a6a7a); f.mark?.("lamp", x - .6, .8, z); f.mark?.("fire", x - .5, .32, z); f.mark?.("steam", x - .4, 1.16, z); }
  for (let i = 0; i < 9; i++) { const x = hw - 2.6 + i * .28, z = -6.1, len = .5 + r() * .5; f.block(x, H - len - .05, z, .02, len, .02, 0x5a4a3a); f.block(x, H - len - .35, z, .16, .32, .12, pick([0x5a7a3a, 0x8a6a9a, 0xb89a4a, 0x7a3a4a], r)); }
  // The moth jar: a glass lantern hung from a beam with moths glowing in it, and moths resting on the walls.
  { const x = 1.6, z = -3.4, y = 3.2; f.block(x, y + .6, z, .03, H - y - .6, .03, C.iron); f.block(x, y + .5, z, .5, .1, .5, C.brass); f.block(x, y, z, .44, .5, .44, 0x9a9ad0); for (let i = 0; i < 6; i++) f.block(x + (r() - .5) * .3, y + .08 + r() * .34, z + (r() - .5) * .3, .08, .04, .06, 0xfff0b0, true); f.mark?.("lamp", x, y, z); f.mark?.("motes", x, y - .2, z); f.mark?.("motes", -4.3, 2.6, -4.5); }
  for (let i = 0; i < 16; i++) { const left = i % 2, x = left ? -hw + .15 : hw - .15, z = -1 - r() * 7, y = 1.2 + r() * 3; f.block(x, y, z, .02, .06, .1, C.moth); f.block(x, y, z - .07, .02, .1, .07, C.moth); f.block(x, y, z + .07, .02, .1, .07, C.moth); }
  // Ferns in pots by the door.
  for (const sx of [-1, 1]) { const x = sx * (hw - .7), z = -.8; f.block(x, 0, z, .5, .45, .5, 0xa05a3a); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; f.block(x + Math.cos(a) * .25, .45 + (i % 3) * .1, z + Math.sin(a) * .25, .28, .1, .1, vary(0x4a7a3a, .1, r)); } }
}
// Rowan's workshop, inside: a heavy workbench with a vice, a plank and shavings, a pegboard of tools, a lathe,
// stacked timber, sawhorses, a door on trestles and a chair waiting for its seat, a potbelly stove, his straw
// bed with a patched quilt, a nail barrel, a broom, and crows watching from the beam.
export const ROWAN_HALL = Object.freeze({ w: 11, d: 9, host: [-.4, -5.1], spawn: [0, -1.4], light: .5, exposure: 1.05,
  blocks: Object.freeze([[-2.6, -7, 2.6, -5.5], [-5.5, -7.6, -3.8, -5.2], [-5.5, -4.6, -4.5, -.8], [3.8, -9, 5.5, -7], [3.2, -3.8, 5.5, -.6], [-3.8, -2.8, -1.6, -1.5], [1, -5, 3.2, -3.6], [-5.5, -9, 5.5, -8.4]]) });
export function rowanWorkshop(f, r = seeded(179)) {
  const W = 11, D = 9, hw = W / 2, H = 4.6, pine = [0x9a7a52, 0xa8885e, 0x8c6c46], dark = 0x4a3020, steel = 0x8a8a96, shaving = 0xe8c890;
  hallShell(f, r, { w: W, d: D, h: H, boards: pine, wall: 0x6a4a32, beam: 0x3a2618 });
  for (let i = 0; i < 26; i++) f.block((r() - .5) * 9, .12, -1 - r() * 7, .3 + r() * .4, .015, .2 + r() * .3, 0xd8b884);
  // The pegboard of tools across the back wall: saws, hammers, chisels, a mallet, a square and clamps.
  f.block(0, 1.2, -D + .2, 7, 2.2, .06, 0xc8a878); for (let x = -3.3; x <= 3.3; x += .3) for (let y = 1.35; y < 3.3; y += .3) f.block(x, y, -D + .24, .03, .03, .02, 0x6a5038);
  for (const x of [-2.9, -1.6]) { f.block(x, 1.6, -D + .27, .9, .5, .02, steel); f.block(x + .5, 1.65, -D + .28, .25, .4, .04, C.wood); }
  for (const x of [-.6, -.25, .1]) { f.block(x, 2.2, -D + .28, .06, .6, .04, C.wood); f.block(x, 2.75, -D + .28, .22, .1, .06, steel); }
  for (const x of [.6, .8, 1, 1.2]) { f.block(x, 1.5, -D + .28, .04, .4, .03, C.woodLight); f.block(x, 1.38, -D + .28, .03, .14, .02, steel); }
  f.block(1.9, 2.4, -D + .28, .1, .5, .04, C.wood); f.block(1.9, 2.9, -D + .28, .36, .26, .2, 0x8a6a46); f.block(2.7, 1.6, -D + .28, .08, .7, .03, steel); f.block(2.94, 2.26, -D + .28, .5, .06, .03, steel);
  for (const x of [-.5, 2.4]) { f.block(x, 3.0, -D + .28, .5, .06, .06, 0x8a2a2a); f.block(x - .22, 2.8, -D + .28, .06, .26, .06, steel); }
  // The workbench: a thick top on stout legs, a vice, a plank with curls of shavings, a plane, a square and a lantern.
  { const z = -6.25; f.block(0, 0, z, 4.8, .9, 1.4, dark); f.block(0, .9, z, 5, .16, 1.5, 0x6a4a2e); for (const sx of [-1, 1]) f.block(sx * 2.2, 0, z, .3, .9, 1.3, 0x3a2418); f.block(0, .3, z, 4.2, .08, 1.1, 0x5a3a24);
    f.block(2.2, 1.06, z + .55, .5, .3, .3, steel); f.block(2.2, 1.2, z + .82, .06, .06, .4, steel);
    f.block(-.4, 1.06, z, 2.6, .08, .5, C.woodLight); for (let i = 0; i < 12; i++) f.block(-1.6 + r() * 3.2, 1.06 + (r() < .5 ? .08 : 0), z - .4 + r() * .8, .12, .06, .08, shaving);
    f.block(.6, 1.14, z + .05, .4, .1, .14, C.wood); f.block(.6, 1.24, z + .05, .1, .08, .1, steel); f.block(-1.9, 1.06, z + .4, .5, .02, .08, steel); f.block(-1.66, 1.06, z + .2, .02, .02, .4, steel);
    lantern(f, -2.1, 1.06, z - .3, .7); f.mark?.("lamp", -2.1, 1.8, z); }
  // A lathe on the left, a spindle half turned in it, and timber stacked on a rack along the wall.
  { const x = -hw + .9, z = -6.4; f.block(x, 0, z, .8, .8, 2.2, dark); f.block(x, .8, z, .5, .3, 2.2, C.iron); for (const dz of [-.9, .9]) f.block(x, 1.1, z + dz, .4, .4, .3, C.iron); f.block(x, 1.26, z, .14, .14, 1.5, C.woodLight); for (let k = -3; k <= 3; k++) f.block(x, 1.26, z + k * .2, .2 - Math.abs(k) * .02, .2 - Math.abs(k) * .02, .1, C.woodLight); }
  for (const y of [.2, 1.2, 2.2]) { f.block(-hw + .25, y, -2.7, .4, .06, 3.8, C.iron); for (let k = 0; k < 4; k++) f.block(-hw + .5, y + .06 + (k % 2) * .1, -2.7, .2 + k * .05, .1, 3.6 - k * .2, vary(pick(pine, r), .06, r)); }
  // Sawhorses with a plank across them, a door on trestles, and a chair waiting for its seat.
  for (const x of [-3.4, -2]) { for (const s of [-1, 1]) f.block(x, 0, -2.15 + s * .3, .08, .72, .08, C.wood); f.block(x, .7, -2.15, .12, .08, .8, C.wood); } f.block(-2.7, .78, -2.15, 2.2, .1, .5, C.woodLight);
  for (const x of [1.3, 2.9]) { for (const s of [-1, 1]) f.block(x, 0, -4.3 + s * .4, .08, .76, .08, C.wood); f.block(x, .76, -4.3, .12, .06, 1, C.wood); } f.block(2.1, .82, -4.3, 2, .1, 1.1, 0x5a7a5a); for (const dx of [-.5, .5]) f.block(2.1 + dx, .92, -4.3, .7, .02, .8, 0x4a6a4a); f.block(2.9, .94, -4.1, .12, .04, .12, C.brass);
  { const x = .2, z = -2.6; for (const [a, b] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) f.block(x + a, 0, z + b, .07, .5, .07, C.woodLight); f.block(x, .5, z + .25, .56, .06, .06, C.woodLight); f.block(x, .5, z - .25, .56, .06, .06, C.woodLight); for (const a of [-.25, .25]) f.block(x + a, .5, z - .25, .07, .8, .07, C.woodLight); f.block(x, 1.2, z - .25, .56, .1, .06, C.woodLight); }
  // The potbelly stove in the back corner, its door aglow, a kettle on top and the pipe up through the roof.
  { const x = hw - .9, z = -7.9; f.block(x, 0, z, .7, .3, .7, C.iron); f.block(x, .3, z, .9, .8, .9, C.iron); f.block(x - .46, .5, z, .02, .35, .35, 0xff7a2a, true); f.block(x, 1.1, z, .7, .12, .7, C.iron); f.block(x, 1.22, z, .18, H - 1.2, .18, C.iron); f.block(x - .1, 1.22, z + .2, .28, .22, .28, 0x6a6a7a); f.mark?.("lamp", x - .7, .7, z); f.mark?.("fire", x - .5, .52, z); f.mark?.("steam", x - .1, 1.46, z + .2); f.mark?.("motes", 0, 2.2, -6); f.mark?.("motes", -2.7, 1.6, -2.2); }
  // His bed: a straw-stuffed frame with a patched quilt, a pumpkin for a pillow, and his boots beside it.
  { const x = hw - 1.1, z = -2.2; f.block(x, 0, z, 1.6, .5, 2.6, 0x6a4a2e); f.block(x, .5, z, 1.5, .18, 2.5, 0xd8b85a); for (let i = 0; i < 12; i++) f.block(x - .6 + (i % 3) * .6, .68, z - 1.05 + Math.floor(i / 3) * .5, .58, .05, .48, pick([0x8a3a4a, 0x3a6a8a, 0xc8a03a, 0x5a7a3a, 0x8a6a9a], r)); f.block(x, .73, z - .9, .5, .34, .44, 0xe8771f); f.block(x, 1.07, z - .9, .06, .1, .06, 0x5a7a3a);
    for (const dz of [.6, .85]) f.block(x - 1, 0, z + dz, .2, .3, .14, 0x3a2a1a); }
  // A nail barrel, a broom against the wall, a pile of sawdust, and crows on the beam watching him work.
  f.block(-hw + .9, 0, -.9, .6, .7, .6, 0x6a4a2e); for (const y of [.12, .55]) f.block(-hw + .9, y, -.9, .64, .05, .64, C.iron); for (let i = 0; i < 8; i++) f.block(-hw + .9 + (r() - .5) * .4, .7, -.9 + (r() - .5) * .4, .02, .14, .02, steel);
  f.block(hw - .3, 0, -5, .06, 1.8, .06, C.wood); f.block(hw - .3, 0, -5, .3, .4, .14, 0xc8a048); f.block(-1, .12, -7.6, .9, .14, .5, 0xd8b884);
  for (const [x, z] of [[-2.5, -3.5], [-1.9, -3.5], [3.1, -5.7]]) { const y = H + .24; f.block(x, y, z, .26, .22, .16, 0x17141d); f.block(x + .13, y + .16, z, .14, .14, .14, 0x17141d); f.block(x + .22, y + .17, z, .1, .04, .05, 0x3a3a3a); f.block(x + .14, y + .22, z + .07, .03, .03, .02, 0xffd060, true); f.block(x - .15, y + .06, z, .12, .08, .12, 0x17141d); }
}

// A fair's market stall (front +z): a timber counter with a striped skirt under a striped awning
// with a scalloped edge, goods on the counter and shelf, a lantern under the awning and a sign.
export function marketStall(f, a, b, goods = "pumpkins", r = seeded(171)) {
  const w = 3.2, d = 1.8, n = 7, sw = (w + .3) / n;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.block(sx * (w / 2 - .1), 0, sz * (d / 2 - .1), .14, sz > 0 ? 2.45 : 2.95, .14, C.timber);
  f.block(0, 0, .45, w, .95, .62, C.wood); f.block(0, .95, .45, w + .12, .08, .74, C.woodLight); f.block(0, 1.55, -.62, w - .2, .08, .4, C.woodLight);
  for (let i = 0; i < 6; i++) f.block(-w / 2 + .27 + i * .53, .18, .77, .5, .62, .02, i % 2 ? a : b);
  // The awning slopes from the back posts down over the counter; its front edge hangs in scallops.
  for (let i = 0; i < n; i++) { const x = -w / 2 - .15 + (i + .5) * sw; for (let k = 0; k < 4; k++) f.block(x, 2.98 - k * .15, -d / 2 - .1 + k * .66, sw, .1, .68, i % 2 ? a : b); f.block(x, 2.3, d / 2 + .52, sw - .03, .2, .05, i % 2 ? a : b); f.block(x, 2.2, d / 2 + .52, sw * .5, .1, .05, i % 2 ? a : b); }
  // Goods on the counter and the shelf behind.
  const lay = (y, z, k) => { for (let i = 0; i < k; i++) { const x = -w / 2 + .4 + i * (w - .8) / (k - 1); if (goods === "pumpkins") { const p = pick([0xe8771f, 0xf08a2a, 0xd9962a, 0xece4d4], r), sz = .26 + r() * .14; f.block(x, y, z, sz, sz * .8, sz, p); f.block(x, y + sz * .8, z, .05, .08, .05, 0x5a7a3a); } else if (goods === "apples") { f.block(x, y, z, .36, .16, .3, C.wood); for (const o of [-.08, .08]) f.block(x + o, y + .16, z, .12, .12, .12, pick([0xc8302a, 0xa8202a, 0xd8b03a], r)); } else if (goods === "sweets") { f.block(x, y, z, .16, .3, .16, 0xd8e4f0); f.block(x, y + .3, z, .18, .05, .18, C.gold); f.block(x, y + .05, z, .12, .18, .12, pick([0xe85a9a, 0x8ad86a, 0xf0c252, 0x9a6ae0], r), true); } else { f.block(x, y, z, .14, .3, .14, pick([0x3a8a5a, 0x7a3aa0, 0xa8203a], r), true); f.block(x, y + .3, z, .06, .1, .06, 0x5a3a2a); } } };
  lay(1.03, .4, 6); lay(1.63, -.62, 5);
  lantern(f, 0, 2.05, .75, .6);
  f.block(0, 3.08, -.95, 1.5, .48, .08, C.woodLight); f.block(0, 3.16, -.9, 1.2, .3, .02, a); f.block(0, 3.22, -.88, .6, .14, .01, C.cream);
}

// A leaning gravestone with moss, sometimes a candle at its foot.
export function gravestone(f, x, z, r = seeded(71), kind = 0) {
  const c = vary(pick(C.stoneDark, r), .06, r);
  if (kind % 3 === 0) { f.block(x, 0, z, .7, .9, .18, c); f.block(x, .9, z, .5, .12, .18, c); f.block(x, 1.02, z, .3, .08, .18, c); }
  else if (kind % 3 === 1) { f.block(x, 0, z, .16, 1.2, .16, c); f.block(x, .78, z, .6, .16, .16, c); }
  else { f.block(x, 0, z, .8, .6, .22, c); f.block(x, .6, z, .6, .14, .22, c); }
  f.block(x - .16, .02, z + .1, .3, .12, .06, 0x4f7a3a); f.block(x, 0, z + .5, .6, .04, .7, 0x3f5a35);
  if (r() < .45) { f.block(x + .28, 0, z + .3, .08, .2, .08, 0xf0e6d0); f.block(x + .28, .2, z + .3, .05, .07, .05, 0xffb347, true); }
}
// A twisted bare tree: crooked limbs reaching out, black against the moon.
export function spookyTree(f, x, z, size = 1, r = seeded(73)) {
  if (f.grow) { grown(f, "dead", x, z, r, { size: size * 1.08 }); return; }
  const k = size, bark = 0x2e2630;
  f.block(x, 0, z, .7 * k, .3 * k, .7 * k, bark);
  let px = x, pz = z, y = 0;
  for (let i = 0; i < 6; i++) { const nx = px + (r() - .5) * .3 * k, nz = pz + (r() - .5) * .3 * k; f.block(nx, y, nz, (.46 - i * .04) * k, .62 * k, (.46 - i * .04) * k, vary(bark, .08, r)); px = nx; pz = nz; y += .58 * k; }
  for (let b = 0; b < 6; b++) {
    let a = b / 6 * Math.PI * 2 + r() * .6, bx = px, bz = pz, by = y * (.55 + b * .08);
    for (let s = 0; s < 5; s++) { a += (r() - .5) * .8; bx += Math.cos(a) * .32 * k; bz += Math.sin(a) * .32 * k; by += (.1 + r() * .16) * k; f.block(bx, by, bz, (.16 - s * .02) * k, .14 * k, (.16 - s * .02) * k, bark); }
    if (r() < .4) f.block(bx, by - .3 * k, bz, .05, .3 * k, .05, 0x1e1a24);
  }
  if (r() < .5) { const s2 = r() < .5 ? -1 : 1; f.block(px + s2 * .4 * k, y * .7, pz, .22, .2, .22, 0x1a1620); f.block(px + s2 * .4 * k, y * .7 + .02, pz + .12, .05, .05, .03, 0xffd060, true); }
}
// A crow perched on something, y its height.
export function crow(f, x, z, y = 0, r = seeded(75)) { const c = 0x1a1820; f.block(x, y, z, .14, .16, .3, c); f.block(x, y + .12, z + .14, .12, .12, .12, c); f.block(x, y + .14, z + .23, .04, .04, .08, 0xd9a43a); f.block(x, y + .04, z - .2, .1, .04, .14, c); f.block(x - .05, y + .16, z + .19, .03, .03, .02, 0xffd060, true); }
// A witch's cauldron on three legs, its brew glowing green.
export function cauldron(f, x, z, r = seeded(77)) {
  for (const [dx, dz] of [[-.3, -.2], [.3, -.2], [0, .32]]) f.block(x + dx, 0, z + dz, .08, .3, .08, 0x1e1a24);
  f.block(x, .2, z, .8, .5, .8, 0x26222c); f.block(x, .14, z, .6, .1, .6, 0x26222c); f.block(x, .7, z, .9, .08, .9, 0x2e2a34);
  f.block(x, .72, z, .66, .04, .66, 0x7af06a, true); for (let i = 0; i < 4; i++) f.block(x + (r() - .5) * .4, .78 + i * .12, z + (r() - .5) * .4, .1, .1, .1, 0xa8ff9a, true);
  for (let i = 0; i < 5; i++) f.block(x + (r() - .5) * .5, 0, z + (r() - .5) * .5 + .5, .14, .1, .1, 0xffa83a, true);
}

// The Moth Tree at the heart of the square: a vast old tree on a round stone bed.
// A gnarled trunk in grooved bark twists up from roots that spill over the bed's rim,
// thick limbs fork outwards, and its crown is a cloud of separate clumps of leaves,
// each jittered so it never reads as a grid, deep crimson beneath and lit orange and
// gold on top, with lanterns hung through it.
export function mothTree(f, x, z, r = seeded(81)) {
  const R = 2.7;
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; f.block(x + Math.cos(a) * R, 0, z + Math.sin(a) * R, .52, .56, .52, vary(pick(C.stone, r), .06, r)); f.block(x + Math.cos(a) * R, .56, z + Math.sin(a) * R, .6, .1, .6, vary(C.stone[3], .03, r)); if (i % 5 === 0) f.block(x + Math.cos(a) * (R + .05), .2, z + Math.sin(a) * (R + .05), .2, .2, .2, vary(C.hedge[1], .1, r)); }
  for (let i = 0; i < 40; i++) { const a = (i + .5) / 40 * Math.PI * 2; f.block(x + Math.cos(a) * (R + .55), 0, z + Math.sin(a) * (R + .55), .46, .2, .46, C.stone[2]); }
  f.block(x, 0, z, R * 1.75, .5, R * 1.75, 0x3a2a1e);
  for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, d = 1.3 + r() * 1.15; flower(raised(f, .5), x + Math.cos(a) * d, z + Math.sin(a) * d, pick([0xf08a3a, 0x9a6ae0, 0xf5d04a, 0xf6f0f5, 0xd6407a], r), r, 1.1); }
  // Grown whole where it can be (village-plants.js), its lanterns hung from its own boughs.
  if (f.grow) {
    f.grow("moth", x, z, { ramp: "crimson", light: .5, warm: .5 }); const spots = mothTreeEnds();
    f.block(x, .84, z - .98, .3, .42, .24, C.glow, true); f.block(x, 1.26, z - .98, .36, .06, .3, C.brass);
    for (let i = 0; i < 18; i++) { const [ex, ey, ez] = spots[(i * 5 + 1) % spots.length], len = .5 + r() * .9, lx = x + ex + (r() - .5) * .5, lz = z - ez + (r() - .5) * .5; f.block(lx, ey - len, lz, .03, len + .5, .03, 0x2a2228); lantern(f, lx, ey - len - .62, lz, .9); }
    for (let i = 0; i < 52; i++) { const a = i / 52 * Math.PI * 2; f.block(x + Math.cos(a) * 1.36, 3.18 + Math.sin(a) * 1.36, z - 1.3, .12, .12, .14, i % 4 ? C.brass : C.cream); if (i % 2) f.block(x + Math.cos(a) * 1.24, 3.2 + Math.sin(a) * 1.24, z - 1.27, .07, .07, .06, C.gold); }
    mothRelief(f, x, 2.38, z - 1.4, 1.8); wishes(f, x, z); fallenLeaves(f, x, z, r, "crimson", 16, 6.4); fallenLeaves(f, x, z, r, "amber", 14, 6.8); return;
  }
  const bark = (ang, y) => { const groove = Math.sin(ang * 7 + y * 1.3) > .55, knot = Math.sin(ang * 3 + y * 2.1) > .97; return shade(knot ? 0x3a2618 : groove ? 0x47301f : pick([0x5c4030, 0x664834, 0x543a2a], r), .92 + Math.min(.25, y * .03)); };
  // Roots: they leave the trunk's foot, arch over the rim and dive into the ground beyond.
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + r() * .3;
    for (let k = 0; k < 9; k++) { const t = k / 8, d = .7 + t * 2.6, y = .5 + Math.sin(t * Math.PI) * .45 - t * .5, w = .62 - t * .4; f.block(x + Math.cos(a) * d, y, z + Math.sin(a) * d, w, .34, w, bark(a, y)); }
  }
  // The trunk: rings of bark round a twisting centre, thinning as it climbs.
  let tx = x, tz = z;
  const top = 4.6;
  for (let y = .5; y < top; y += .3) {
    const t = (y - .5) / (top - .5), rad = 1.05 - t * .35 + (y < 1.2 ? (1.2 - y) * .5 : 0), cx = tx + Math.sin(y * .9) * .22, cz = tz + Math.cos(y * .7) * .18, n = Math.round(rad * 12);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; f.block(cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad, .42, .32, .42, bark(a, y)); }
    f.block(cx, y, cz, rad * 1.5, .32, rad * 1.5, 0x3a2618);
  }
  // A hollow at the trunk's foot with a moth lantern glowing inside.
  f.block(x + .9, 1.1, z + .5, .3, .7, .5, 0x1e140e); f.block(x + .82, 1.25, z + .5, .12, .32, .24, C.glow, true);
  // Limbs: thick boughs that rise and fork, ending where the crown's clumps hang.
  const ends = [];
  for (let b = 0; b < 7; b++) {
    const a0 = b / 7 * Math.PI * 2 + r() * .4, rise = .35 + r() * .25;
    let bx = x + Math.cos(a0) * .4, bz = z + Math.sin(a0) * .4, by = top - .6 + r() * .6, a = a0, w = .62;
    for (let k = 0; k < 8; k++) { a += (r() - .5) * .25; bx += Math.cos(a) * .42; bz += Math.sin(a) * .42; by += rise * .42; w = Math.max(.2, w - .05); f.block(bx, by, bz, w, w * .9, w, bark(a, by)); }
    ends.push([bx, by, bz, 1.6 + r() * .5]);
    for (const s2 of [-1, 1]) { let fx = bx, fz = bz, fy = by, fa = a + s2 * (.5 + r() * .3); for (let k = 0; k < 5; k++) { fx += Math.cos(fa) * .4; fz += Math.sin(fa) * .4; fy += .2 + r() * .1; f.block(fx, fy, fz, .22, .2, .22, bark(fa, fy)); } ends.push([fx, fy, fz, 1.2 + r() * .4]); }
  }
  ends.push([x, top + 3.1, z, 2.4]);
  // The crown: a clump of leaves at every bough's end, each leaf jittered and shaded by its height and side.
  const leafs = [0x6a0f1c, 0x8a1424, 0xa8172c, 0xbf2232, 0xd0402a, 0xe0602e, 0xe8873a, 0xf0a442];
  const seen = new Set(), cell = .3, lowY = top - .2, highY = top + 5.6;
  for (const [cx, cy, cz, cr] of ends) {
    const n = Math.ceil(cr / cell);
    for (let ix = -n; ix <= n; ix++) for (let iy = -n; iy <= n; iy++) for (let iz = -n; iz <= n; iz++) {
      const px = Math.round((cx + ix * cell - x) / cell), py = Math.round((cy + iy * cell * .85) / (cell * .85)), pz = Math.round((cz + iz * cell - z) / cell), key = (px + 500) * 1e6 + (py + 500) * 1e3 + pz + 500;
      if (seen.has(key)) continue;
      const lx = x + px * cell, ly = py * cell * .85, lz = z + pz * cell, q = ((lx - cx) ** 2 + ((ly - cy) * 1.25) ** 2 + (lz - cz) ** 2) / (cr * cr);
      if (q > 1 + (r() - .5) * .35 || q < .5) continue; seen.add(key);
      const up = Math.min(1, Math.max(0, (ly - lowY) / (highY - lowY))), sun = ((lx - x) * -.04 + (lz - z) * -.02), shadeIdx = Math.max(0, Math.min(leafs.length - 1, Math.round(up * 5.2 + sun * 3 + (q > .82 ? 1.4 : 0) + (r() - .5) * 2)));
      const c = r() < .012 && up > .5 ? 0xf6c45a : leafs[shadeIdx], sz = cell * (.86 + r() * .32);
      f.block(lx + (r() - .5) * .08, ly + (r() - .5) * .06, lz + (r() - .5) * .08, sz, sz * .8, sz, vary(c, .05, r));
    }
  }
  // Lanterns hung from the boughs, moths of brass among them.
  for (let i = 0; i < 14; i++) { const e = ends[(i * 3) % ends.length], len = .25 + r() * .5, lx = e[0] + (r() - .5) * 1.4, lz = e[2] + (r() - .5) * 1.4, ly = e[1] - e[3] * .5; f.block(lx, ly - len, lz, .03, len, .03, 0x2a2228); lantern(f, lx, ly - len - .62, lz, .9); }
  // The village's heart: a great ivory moth in a brass moon. It sits against
  // the existing trunk, inside the tree's collision circle, facing the avenue.
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2;
    f.block(x + Math.cos(a) * 1.36, 3.18 + Math.sin(a) * 1.36, z - 1.28, .13, .13, .13, i % 4 ? C.brass : C.cream);
  }
  mothRelief(f, x, 2.38, z - 1.38, 1.8); wishes(f, x, z);
}
// Narrow wish ribbons and warm votives hang in the clear below the crown.
// Their tiny glass cores use the existing emissive batch, never new lights.
function wishes(f, x, z) {
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + .18, lx = x + Math.cos(a) * 2.35, lz = z + Math.sin(a) * 2.35, y = 2.35 + (i % 3) * .32;
    f.block(lx, y + .5, lz, .025, 2.45 - (i % 3) * .32, .025, C.brass);
    lantern(f, lx, y, lz, .55);
    for (let k = 0; k < 3; k++) f.block(lx + .15 + (k % 2) * .05, y + .76 + k * .22, lz, .12, .23, .045, i % 2 ? C.plum : C.cream);
  }
}

// ---- The districts' venues (after the concept sheets) ---------------------------------
// Opal's quarry studio: pale dressed stone, two tall arched windows of stained glass,
// a crenellated parapet, a carving yard with statues, and a bell on a timber jib.
export function studio(f, r = seeded(91)) {
  const pale = QUARRY, w = 7.4, d = 7, h = 5.2, hw = w / 2;
  for (let y = 0; y < h; y += .5) for (let x = -hw; x < hw - .01; x += .9) { f.block(x + .45 + (y * 2 % 2) * .2 - .1, y, -.02, .9, .5, .2, vary(pick(pale, r), .05, r)); f.block(x + .45, y, -d + .02, .9, .5, .2, vary(pick(pale, r), .05, r)); }
  f.block(0, 0, -d / 2, w - .1, h, d - .1, pale[0]);
  for (const side of [-1, 1]) for (let y = 0; y < h; y += .5) f.block(side * hw, y, -d / 2, .22, .5, d, vary(pick(pale, r), .05, r));
  for (let i = 0; i < 9; i++) if (i % 2 === 0) for (const z of [0, -d]) f.block(-hw + .4 + i * .82, h, z, .62, .55, .3, vary(pick(pale, r), .05, r)); else for (const z of [0, -d]) f.block(-hw + .4 + i * .82, h, z, .62, .18, .3, pale[1]);
  f.block(0, h, -d / 2, w - .3, .18, d - .3, 0x8a8478);
  const glass = [0xd84a6a, 0x4a8ad8, 0xe8c25a, 0x6ad89a, 0xb77ad8, 0x4ad8c8];
  for (const wx of [-1.9, 1.9]) {
    for (let k = 0; k < 9; k++) { const y = .9 + k * .38, half = k < 6 ? .62 : .62 * Math.cos((k - 5) / 4 * Math.PI / 2); for (let i = -2; i <= 2; i++) { const x = wx + i * half / 2.2; if (Math.abs(i) * half / 2.2 > half) continue; f.block(x, y, .13, half / 2.2 - .02, .36, .04, glass[(k + i + 5) % glass.length], true); } }
    f.block(wx, .8, .15, 1.5, .12, .14, C.stone[3]); for (let k = 0; k < 10; k++) { const t = k / 9, a = t * Math.PI; f.block(wx + Math.cos(a) * .72, 3.2 + Math.sin(a) * .62, .16, .16, .16, .14, C.stone[3]); }
    f.block(wx, .9, .16, .06, 3.2, .06, 0x27242d); f.block(wx, 2.3, .16, 1.24, .05, .06, 0x27242d);
  }
  f.block(0, 0, .14, 1.4, 2.6, .12, C.stone[3]); f.block(0, 0, .2, 1.1, 2.3, .08, 0x5a3a4a); for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI; f.block(Math.cos(a) * .55, 2.3 + Math.sin(a) * .4, .2, .2, .2, .08, C.stone[2]); } lantern(f, .95, 1.9, .3, .7);
  for (let k = 0; k < 4; k++) f.block(0, k * .18 - .7, .7 + k * .32, 2.2 - k * .1, .18, .4, vary(pick(pale, r), .04, r));
  f.block(hw + .9, 0, -1.5, .3, 3.6, .3, C.timber); f.block(hw + .9, 3.4, -.4, .2, .2, 2.4, C.timber); f.block(hw + .9, 2.4, .7, .03, 1, .03, 0x27242d); f.block(hw + .9, 1.9, .7, .5, .55, .5, C.brass); f.block(hw + .9, 1.82, .7, .62, .1, .62, C.brass);
  for (const [x, z, k] of [[-2.2, 2.4, 1], [2.4, 2.6, .8], [-3.4, 1.4, .7]]) { f.block(x, 0, z, .8 * k, .5 * k, .8 * k, C.stone[2]); f.block(x, .5 * k, z, .4 * k, 1.1 * k, .34 * k, C.stone[3]); f.block(x, 1.6 * k, z, .3 * k, .32 * k, .3 * k, C.stone[3]); for (const s of [-1, 1]) f.block(x + s * .32 * k, 1.1 * k, z - .05, .3 * k, .8 * k, .08, C.stone[1]); }
  for (let i = 0; i < 2; i++) { const t = frame({ block: (x, y, z, w2, h2, d2, c, g) => f.block(x, y, z, w2, h2, d2, c, g) }, 0, 0); t.block(-1.2 + i * 2.6, 0, 3.6, 1.6, .8, .7, C.wood); t.block(-1.2 + i * 2.6, .8, 3.6, 1.7, .08, .8, C.woodLight); t.block(-1.4 + i * 2.6, .88, 3.6, .4, .5, .3, C.stone[3]); }
  f.block(-hw - .6, 0, -2, 1.2, 2.4, .1, 0x3d5a8a); f.block(-hw - .6, 2.4, -2, 1.4, .1, .12, C.gold); f.block(-hw - .6, 1.2, -1.94, .5, .5, .03, C.cream);
  if (f.grow) { for (const [x, size] of [[-hw + .9, 1.3], [-hw + 2.3, .85], [hw - .8, 1.15]]) onWall(f, "creeper", x, .1, r, { size }); onWall(f, "climber", hw + .08, -1.6, r, { size: 1.2, turn: Math.PI / 2 }); }
  else for (let i = 0; i < 10; i++) f.block(-hw + r() * w, r() * h, .14, .14, .3 + r() * .6, .1, vary(C.hedge[1], .1, r));
}
// The Lantern Spire: an eight-sided tower of quarried stone, wide at its foot and drawn in as it climbs, string courses
// between its storeys, slit windows under hoods, a gallery on corbels, and a glazed lamp under a swept cap with a moth
// for its vane.
export function lanternSpire(f, r = seeded(71)) {
  const tall = 17.6, rows = 32, h = tall / rows, N = 8, step = Math.PI * 2 / N, radius = (t) => 1.46 + .92 * (1 - t) ** 1.7, reach = Math.tan(Math.PI / N) * 2;
  if (!f.slab) { for (let k = 0; k < 16; k++) { const w = 4.2 - k * .1; f.block(0, k * 1.1, 0, w, 1.1, w, vary(pick(QUARRY, r), .04, r)); } f.block(0, 17.6, 0, 2.2, 2.7, 2.2, 0xffc060, true); return; }
  const wall = (a, out, y, across, w, high, deep, c, o) => f.slab(Math.sin(a) * out + Math.cos(a) * across, y, Math.cos(a) * out - Math.sin(a) * across, w, high, deep, c, { yaw: a, whole: true, ...o });
  for (let k = 0; k < rows; k++) {
    const t = (k + .5) / rows, R = radius(t), w = R * reach, string = k % 8 === 7 || k === 0, y = (k + .5) * h; f.block(0, k * h, 0, R * 1.5, h + .01, R * 1.5, 0x3a3440);
    for (let i = 0; i < N; i++) { const a = i * step;
      if (string) { wall(a, R + (k ? .07 : .2), y, 0, w + (k ? .06 : .2), h * (k ? .62 : 1.02), .34, vary(k ? 0x8f8579 : QUARRY[3], .04, r)); continue; }
      const cut = (k + i) % 2 ? .37 : .63; for (const [from, to] of [[0, cut], [cut, 1]]) wall(a, R - .06 + r() * .05, y, ((from + to) / 2 - .5) * w, w * (to - from) - .015, h - .015, .3, vary(pick(QUARRY, r), .06, r)); }
  }
  // Windows climb it by a turn a storey, each with a sill, a hood and a lamp behind.
  for (let s = 0; s < 4; s++) for (const o of [0, 4]) { const a = ((s * 2 + o) % N) * step, y = 2.6 + s * 4.4, R = radius(y / tall) + .1; wall(a, R, y, 0, .56, 1.24, .06, 0x2c2630); wall(a, R + .035, y - .02, 0, .36, 1.02, .05, C.window, { glow: true }); wall(a, R + .06, y - .02, 0, .045, 1.02, .05, C.iron); wall(a, R + .06, y + .14, 0, .36, .045, .05, C.iron); wall(a, R + .07, y - .68, 0, .74, .12, .26, 0x8f8579);
    for (const e of [-1, 1]) wall(a, R + .08, y + .78, e * .19, .48, .12, .26, 0x8f8579, { roll: -e * .62 }); }
  // Stepped buttresses on its four corners.
  for (const a of [1, 3, 5, 7].map((i) => i * step)) for (let k = 0; k < 3; k++) { const high = [2.5, 1.7, 1.2][k], from = [0, 2.5, 4.2][k], out = radius((from + high / 2) / tall) + [.42, .3, .18][k]; wall(a, out, from + high / 2, 0, .72 - k * .1, high, .8, vary(pick(QUARRY, r), .05, r)); wall(a, out + .12, from + high + .06, 0, .8 - k * .1, .12, .86, 0x8f8579, { pitch: .5 }); }
  // The door at its foot, up two steps, between lanterns.
  f.block(0, 0, 2.62, 1.9, .16, 1.3, QUARRY[3]); f.block(0, .16, 2.5, 1.6, .16, 1, QUARRY[1]); f.block(0, .32, 2.44, 1.24, 2.1, .3, 0x8f8579); f.block(0, .32, 2.58, .94, 1.86, .12, 0x4a2f48); f.block(.28, 1.16, 2.66, .08, .16, .06, C.gold); for (const y of [.62, 1.7]) f.block(-.16, y, 2.65, .6, .07, .04, C.iron);
  for (const e of [-1, 1]) { f.slab(e * .34, 2.62, 2.5, .84, .16, .5, 0x8f8579, { roll: -e * .56, whole: true }); lantern(f, e * .98, 1.5, 2.44, .62); }
  // The gallery: corbels, a flagged deck, an iron railing.
  const G = 1.98; for (let i = 0; i < 16; i++) { const a = i * step / 2; f.slab(Math.sin(a) * 1.72, 17.36, Math.cos(a) * 1.72, .22, .5, .62, vary(QUARRY[1], .05, r), { yaw: a, whole: true, pitch: -.42 }); }
  for (let i = 0; i < N; i++) { const a = i * step, c = a + step / 2, at = G / Math.cos(step / 2); wall(a, G / 2, 17.74, 0, G * reach, .2, G + .04, vary(QUARRY[3], .04, r)); wall(a, G - .06, 18.6, 0, G * reach, .07, .07, C.iron); wall(a, G - .06, 18.02, 0, G * reach, .045, .045, C.iron); for (const u of [-.32, -.11, .11, .32]) wall(a, G - .06, 18.2, u * G * reach, .04, .76, .04, C.iron); f.slab(Math.sin(c) * (at - .08), 18.28, Math.cos(c) * (at - .08), .1, .98, .1, C.iron, { yaw: c, whole: true }); f.slab(Math.sin(c) * (at - .08), 18.82, Math.cos(c) * (at - .08), .15, .12, .15, C.gold, { yaw: c, whole: true }); }
  // The lamp: leaded panes round a bright heart.
  f.block(0, 18.3, 0, .82, 1.4, .82, 0xffd07a, true); for (let i = 0; i < N; i++) { const a = i * step, c = a + step / 2, R = 1.12, at = R / Math.cos(step / 2); wall(a, R, 19.06, 0, R * reach - .1, 2.1, .04, i % 2 ? 0xffb348 : 0xffc466, { glow: true }); wall(a, R + .03, 19.06, 0, R * reach, .06, .06, C.iron); wall(a, R, 17.94, 0, R * reach + .06, .18, .2, C.brass); wall(a, R, 20.16, 0, R * reach + .08, .16, .24, C.brass); f.slab(Math.sin(c) * at, 19.06, Math.cos(c) * at, .11, 2.2, .13, C.iron, { yaw: c, whole: true }); }
  spireRoof(f, r, { y: 20.22, R: 1.66, rise: 2.6, kick: .28, lift: .1, slates: C.slatePlum, ridge: C.brass, far: .3, course: .28, moss: 0 });
  f.block(0, 22.6, 0, .1, 1.3, .1, C.brass); f.block(0, 22.85, 0, .24, .2, .24, C.brass); for (const s of [-1, 1]) { f.slab(s * .3, 23.62, 0, .5, .05, .34, C.brass, { roll: s * .35, whole: true }); f.slab(s * .24, 23.5, .22, .32, .05, .24, shade(C.brass, .85), { roll: s * .3, whole: true }); }
}
// The Quarry's derrick: a mast on crossed sleepers held by raking struts, a jib out over the drop, a winch, and a cut
// block hanging in its chains. The jib reaches along the writer's left.
export function derrick(f, r = seeded(73)) {
  const wood = () => vary(C.timber, .07, r), pole = (a, b, w, c = wood()) => strut(f, a, b, w, c);
  for (const [x, z, w, d] of [[0, 0, 3.8, .36], [0, 0, .36, 3.8]]) f.block(x, 0, z, w, .28, d, wood()); f.block(0, .28, 0, 1, .34, 1, QUARRY[3]);
  for (let k = 0; k < 6; k++) f.block(0, .5 + k * 1.62, 0, .4, 1.62, .4, wood()); for (const y of [1.6, 4.7, 7.9, 9.9]) f.block(0, y, 0, .47, .13, .47, C.iron);
  for (const [x, z] of [[1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]]) { pole([x, .2, z], [x * .1, 5.2, z * .1], .2); f.block(x, .26, z, .3, .12, .3, C.iron); }
  const tip = [-5.9, 10.6, 0], heel = [-.2, 6.1, 0]; pole(heel, tip, .3); pole([-.1, 10.1, 0], [-3.4, 8.9, 0], .13, C.iron); pole([0, 10.1, 0], tip, .05, 0x7a6a54); pole([0, 10.1, 0], [3.4, .3, 0], .05, 0x7a6a54);
  for (const t of [.3, .55, .8]) { const x = heel[0] + (tip[0] - heel[0]) * t, y = heel[1] + (tip[1] - heel[1]) * t; f.block(x, y - .2, 0, .14, .4, .4, C.iron); }
  // The winch, its crank and the rope up over the wheels.
  for (const s of [-1, 1]) f.block(.75, .28, s * .5, .3, 1.2, .16, wood()); f.block(.75, .92, 0, .42, .42, .84, 0x8a765a); f.block(.75, 1.02, 0, .16, .2, 1.4, C.iron); f.block(.75, .8, .78, .1, .62, .1, C.iron); pole([.75, 1.34, 0], [-.1, 9.9, 0], .045, 0x8a765a);
  const x = tip[0] + .1; pole([x, 10.4, 0], [x, 7.5, 0], .045, 0x8a765a); f.block(x, 7.2, 0, .24, .34, .16, C.iron); for (const s of [-1, 1]) for (const e of [-1, 1]) pole([x, 7.24, 0], [x + s * .5, 6.46, e * .36], .04, C.iron);
  f.block(x, 5.66, 0, 1.24, .8, .9, vary(QUARRY[2], .03, r)); for (const s of [-1, 1]) f.block(x + s * .36, 5.63, 0, .07, .86, .96, C.iron); lantern(f, -.02, 6.7, .36, .7);
}
// A dressed block on its skids, a stack of them, or one half cut: what stands about in the Quarry's yard.
export function cutStone(f, x, z, r, { high = 1, w = 1.3, h = .74, d = 1, moss = .3 } = {}) {
  for (const s of [-1, 1]) f.block(x + s * w * .3, 0, z, .16, .12, d + .2, vary(C.timber, .08, r)); let y = .12;
  for (let k = 0; k < high; k++) { const s = 1 - k * .1; f.block(x + (r() - .5) * .16, y, z + (r() - .5) * .16, w * s, h, d * s, vary(pick(QUARRY, r), .05, r)); f.block(x, y + h - .02, z, .16, .04, .06, 0x5c544c); y += h + .01; }
  if (r() < moss) onWall(f, "trail", x + (r() - .5) * w * .5, z + d * .5 + .04, r, { y: y + .02, size: .5 + r() * .35 });
}
// Moonstones breaking out of the rock: leaning shards with a cold light in them.
export function moonstones(f, x, z, r, size = 1, y = 0) {
  if (!f.slab) return; const n = 5 + ((r() * 3) | 0); f.block(x, y + .04, z, .2 * size, .26 * size, .2 * size, 0x9ff0ff, true);
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), d = (.08 + r() * .3) * size, tall = (.5 + r() * .85) * size, w = (.13 + r() * .1) * size, lean = .16 + r() * .42, c = pick([0x4f8fc0, 0x6a7fd0, 0x7a6ad0, 0x5fb0c8], r), o = { yaw: a, pitch: lean, whole: true, glow: true };
    f.slab(x + Math.sin(a) * (d + Math.sin(lean) * tall / 2), y + Math.cos(lean) * tall / 2, z + Math.cos(a) * (d + Math.sin(lean) * tall / 2), w, tall, w, c, o); f.slab(x + Math.sin(a) * (d + Math.sin(lean) * tall), y + Math.cos(lean) * tall, z + Math.cos(a) * (d + Math.sin(lean) * tall), w * .6, tall * .2, w * .6, 0xc8ecff, o); }
}
// Cinder's restaurant: a two-storey timber inn, stone below and jettied plaster above,
// a steep dark roof with dormers and two chimneys, a red awning, a sign and tables outside.
export function tavern(f, r = seeded(93)) {
  const w = 9, d = 7, hw = w / 2, g = 2.7, u = 2.5, slate = [0x2e2c3a, 0x363444, 0x2a2834], win = C.window;
  for (let y = 0; y < g; y += .45) for (let x = -hw; x < hw - .01; x += .8) { f.block(x + .4, y, -.02, .8, .45, .2, vary(pick(C.stone, r), .06, r)); f.block(x + .4, y, -d + .02, .8, .45, .2, vary(pick(C.stone, r), .06, r)); }
  f.block(0, 0, -d / 2, w - .1, g, d - .1, C.stone[1]); for (const s of [-1, 1]) for (let y = 0; y < g; y += .45) f.block(s * hw, y, -d / 2, .22, .45, d, vary(pick(C.stone, r), .06, r));
  f.block(0, g, -d / 2 + .3, w + .6, u, d + .2, vary(C.plasterWarm, .02, r));
  for (const x of [-hw - .3, -hw / 2, 0, hw / 2, hw + .3]) f.block(x, g, .45, .2, u, .1, C.beam); for (const y of [g, g + u - .14]) f.block(0, y, .46, w + .7, .16, .12, C.beam);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) f.block(s * (hw * .75 - i * .3), g + .2 + i * .42, .47, .24, .4, .08, C.beam);
  for (const x of [-3.2, -1.1, 1.1, 3.2]) { f.block(x, .5, .1, 1, 1.4, .06, C.cream); f.block(x, .58, .13, .84, 1.24, .05, win, true); f.block(x, 1.18, .16, .84, .05, .03, C.cream); f.block(x, .58, .16, .05, 1.24, .03, C.cream); }
  for (const x of [-2.6, 0, 2.6]) { f.block(x, g + .55, .52, 1, 1.25, .06, C.cream); f.block(x, g + .62, .55, .84, 1.1, .05, win, true); f.block(x, g + .4, .66, 1.1, .1, .3, C.wood); for (let i = 0; i < 4; i++) f.block(x - .36 + i * .24, g + .5, .72, .14, .16, .14, pick([0xe0403a, 0xf08a3a, 0xf5d04a], r)); }
  f.block(-hw + 1.6, 0, .12, 1.4, 2.3, .1, C.stone[3]); f.block(-hw + 1.6, 0, .17, 1.15, 2.1, .08, 0x7a2a28); f.block(-hw + 1.9, 1.1, .22, .08, .08, .04, C.gold);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) f.block(-hw + .7 + i * .38, 2.45 - k * .12, .5 + k * .34, .38, .1, .36, i % 2 ? C.cream : 0xa8172c);
  f.block(-hw + 1.6, 3.0, .9, .08, .08, 1.2, C.iron); f.block(-hw + 1.6, 2.3, 1.45, .1, .62, .7, 0x3a2a24); f.block(-hw + 1.6, 2.42, 1.45, .12, .38, .44, C.gold);
  const top = g + u, rise = 4, roofs = { slates: [0x423f5a, 0x4c496b, 0x393650], trim: 0x7a3f2c, ridge: 0x8a3f2c, gable: C.plasterWarm };
  gableRoof(f, r, { ...roofs, y: top, z: -d / 2 + .3, run: d / 2 + .95, rise, long: w + 2.1, wall: hw + .3, deep: d / 2 + .1, band: [5, 6], accent: [0x8a4634, 0x4c496b] });
  for (const s of [-1, 1]) { const x = s * (hw + .38), y = top + rise * .16; f.block(x, y, -d / 2 + .3, .08, 1.0, 1.0, C.beam); f.block(x + s * .03, y + .1, -d / 2 + .3, .06, .8, .8, win, true); f.block(x + s * .06, y + .1, -d / 2 + .3, .04, .8, .05, C.beam); f.block(x, top + rise * .54, -d / 2 + .3, .1, .14, d * .42, C.beam); for (const e of [-1, 1]) f.block(x, top, -d / 2 + .3 + e * d * .24, .1, rise * .46, .15, C.beam); }
  for (const dx of [-2.9, 0, 2.9]) { const b = top + .3; f.block(dx, b, -.15, 1.3, 1.2, 1.5, C.plasterWarm); for (const s of [-1, 1]) f.block(dx + s * .6, b, .6, .12, 1.2, .1, C.beam); f.block(dx, b + .22, .6, .86, .86, .06, C.cream); f.block(dx, b + .28, .63, .7, .74, .05, win, true); f.block(dx, b + .28, .66, .05, .74, .03, C.cream); f.block(dx, b + .6, .66, .7, .05, .03, C.cream);
    gableRoof(f, r, { ...roofs, along: "z", x: dx, z: -.42, y: b + 1.14, run: .94, rise: .94, long: 2.4, wall: 1.02, deep: .65, far: .27, course: .25, lift: .07, tails: false, finials: null }); }
  for (const cx of [-hw + 1, hw - 1.2]) chimneyStack(f, cx, top + 1.1, -d * .62, r, { tall: 3.4, wide: .96 });
  for (const s of [-1, 1]) lantern(f, s * (hw - .3), 2.0, .4, .8);
  for (let i = 0; i < 4; i++) { const x = -2.6 + (i % 2) * 3.4, z = 2.2 + (i >> 1) * 1.9; f.block(x, 0, z, .14, .7, .14, C.timber); f.block(x, .7, z, 1.1, .08, 1.1, 0xf0e6d8); f.block(x, .78, z, .12, .2, .12, 0xf6f0e0); f.block(x, .98, z, .06, .08, .06, 0xffb347, true); for (const s of [-1, 1]) { f.block(x + s * .8, 0, z, .4, .42, .4, C.wood); f.block(x + s * .97, .42, z, .06, .5, .4, C.wood); } }
  f.block(hw + .4, 0, -1.2, 1.4, 1.6, 2.4, 0x6a4a34); f.block(hw + .4, 1.6, -1.2, 1.7, .14, 2.7, pick(slate, r));
  f.block(-hw - .4, 0, 1.2, .5, 1.3, .1, 0x2a2228); f.block(-hw - .4, .35, 1.26, .38, .8, .02, 0xf0e8d8);
}
// A pointed window in a stone surround: two lights under an arch that steps in to a point, a transom and a
// sill. It faces ±z (face) or, with side set, ±x.
export function lancet(f, x, y, z, { face = 1, side = 0, wide = .74, tall = 1.25, glass = C.window, lit = true, stone = C.stone[2], dark = 0x2a1a24 } = {}) {
  const put = (u, dy, out, w, h, d, c, g = false) => side ? f.block(x + side * out, y + dy, z + u, d, h, w, c, g) : f.block(x + u, y + dy, z + face * out, w, h, d, c, g);
  const g = lit ? glass : dark;
  put(0, -.12, .1, wide + .34, .12, .22, stone); put(0, 0, .05, wide + .22, tall, .08, stone);
  for (const s of [-1, 1]) put(s * wide / 4, .06, .1, wide / 2 - .07, tall - .06, .05, g, lit);
  put(0, tall * .55, .13, wide, .05, .04, stone);
  let yy = tall; for (const [k, h] of [[1, .26], [.72, .22], [.4, .2]]) { put(0, yy, .05, wide * k + .22, h, .08, stone); put(0, yy, .1, Math.max(.08, wide * k - .06), h - .05, .05, g, lit); yy += h; }
  put(0, yy, .06, .16, .16, .1, stone);
}
// A big striped circus tent: a kickboard, panelled walls under a scalloped valance, a roof that swoops up to a
// gilt crown with a pennant, bulbs down its seams, and a curtained doorway under a lit marquee board.
export function bigTent(f, x, z, R = 4.2, H = 6.8, a = 0xa8172c, b = 0xf3e6c8, r = seeded(95)) {
  const n = 36, wall = 2, seg = R * 6.283 / n * 1.16, rings = 16, stripe = (i) => (i >> 1) % 2 ? a : b;
  f.block(x, 0, z, R * 1.72, wall - .05, R * 1.72, shade(a, .5));
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n * Math.PI * 2, cx = Math.cos(t), sz = Math.sin(t), c = stripe(i);
    f.block(x + cx * R, 0, z + sz * R, seg, .22, seg, 0x4a3324); f.block(x + cx * R, .22, z + sz * R, seg * .96, wall - .22, seg * .96, vary(c, .03, r));
    // The valance: a gilt band, and a scallop that hangs lower on every other panel.
    f.block(x + cx * (R + .08), wall - .1, z + sz * (R + .08), seg, .16, seg, C.gold); f.block(x + cx * (R + .1), wall - (i % 2 ? .42 : .3), z + sz * (R + .1), seg * .8, i % 2 ? .32 : .2, seg * .8, stripe(i + 2));
  }
  for (let k = 0; k < rings; k++) {
    const t = k / rings, rr = .3 + (R - .1) * (1 - t) ** 1.55, y = wall + (H - wall) * (1 - (1 - t) ** 1.25), y1 = wall + (H - wall) * (1 - (1 - (k + 1) / rings) ** 1.25), s2 = Math.max(.24, rr * 6.283 / n * 1.2);
    const count = rr < 1 ? 12 : rr < 2 ? 18 : n;
    for (let i = 0; i < count; i++) {
      const j = Math.floor(i * n / count), ang = (j + .5) / n * Math.PI * 2;
      f.block(x + Math.cos(ang) * rr, y, z + Math.sin(ang) * rr, s2 * n / count * (count === n ? 1 : .62), y1 - y + .04, s2 * n / count * (count === n ? 1 : .62), shade(stripe(j), .84 + t * .22));
      if (count === n && j % 6 === 0 && k % 2 && k < rings - 3) f.block(x + Math.cos(ang) * (rr + s2 * .5), y + .1, z + Math.sin(ang) * (rr + s2 * .5), .12, .12, .12, k % 4 === 1 ? 0xffc06a : 0xe8b0ff, true);
    }
    if (k) f.block(x, y - .2, z, rr * 1.5, y1 - y + .2, rr * 1.5, shade(a, .45));
  }
  // The crown: a gilt collar and ball, and a pennant on its pole.
  f.block(x, H - .12, z, .7, .2, .7, C.gold); f.block(x, H + .08, z, .44, .16, .44, shade(C.gold, .8)); f.block(x, H + .2, z, .12, 1.7, .12, C.iron); f.block(x, H + 1.9, z, .26, .26, .26, C.gold);
  for (let i = 0; i < 4; i++) f.block(x + .22 + i * .2, H + 1.42 - i * .04, z, .22, .44 - i * .09, .04, i % 2 ? b : a);
  // Flag poles round the shoulder of the roof.
  for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2 + .2, px = x + Math.cos(t) * R * .62, pz = z + Math.sin(t) * R * .62, py = wall + (H - wall) * .42; f.block(px, py, pz, .08, 1.3, .08, C.iron); f.block(px + .2, py + 1.02, pz, .36, .24, .03, [0xf0c252, 0xd6407a, 0x6a8ef0][i % 3]); f.block(px + .44, py + 1.06, pz, .14, .14, .03, [0xf0c252, 0xd6407a, 0x6a8ef0][i % 3]); f.block(px, py + 1.3, pz, .12, .12, .12, C.gold); }
  // The doorway: lamplight within, curtains drawn back in folds, a scalloped awning and a board of bulbs.
  const zz = z + R;
  f.block(x, .1, zz + .5, 2.6, .12, 1.1, 0x5a3f2c); f.block(x, 0, zz + 1.1, 2.2, .1, .4, 0x4a3324);
  f.block(x, .22, zz + .06, 1.7, 2.3, .1, 0xffc070, true);
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) f.block(x + s * (.5 + k * .09), .22 + k * .4, zz + .14, .7 - k * .1, .42, .14, shade(a, .78 + (k % 2) * .14)); f.block(x + s * 1.04, .22, zz + .16, .2, 2.7, .22, 0x4a3324); f.block(x + s * 1.04, 2.92, zz + .16, .28, .12, .3, C.gold); f.block(x + s * .82, 1.02, zz + .22, .2, .1, .08, C.gold); }
  for (let i = 0; i < 7; i++) f.block(x - .96 + i * .32, 2.5 - (i % 2) * .1, zz + .5, .32, .14 + (i % 2) * .1, .7, i % 2 ? b : a);
  f.block(x, 2.66, zz + .5, 2.4, .08, .8, C.gold); f.block(x, 2.98, zz + .2, 2.2, .62, .12, shade(a, .6)); f.block(x, 3.04, zz + .27, 1.96, .5, .04, b);
  for (let i = 0; i < 8; i++) { f.block(x - .98 + i * .28, 3.62, zz + .27, .1, .1, .1, i % 2 ? 0xffc06a : 0xff8a5a, true); f.block(x - .98 + i * .28, 2.96, zz + .27, .1, .1, .1, i % 2 ? 0xff8a5a : 0xffc06a, true); }
  for (let i = 0; i < 5; i++) f.block(x - .6 + i * .3, 3.16 + (i % 2) * .08, zz + .3, .16, .22, .03, shade(a, .7));
}
// Corvus's living wagon: a bow-topped caravan on spoked wheels, panelled and gilded, with a shuttered window
// and a box of flowers each side, a stable door over folding steps, a porch lantern and a little stovepipe.
export function caravan(f, r = seeded(97)) {
  const body = 0x4b3a8a, deep = shade(body, .72), red = 0xa8172c, gilt = C.gold, w = 2.2, len = 4, hw = w / 2, hl = len / 2, base = .95;
  // Underframe, axles and shafts.
  f.block(0, base - .16, 0, w - .5, .16, len + .2, 0x3a2a24); for (const t of [-1.3, 1.3]) f.block(0, .5, t, w + .3, .12, .12, C.iron);
  for (const s of [-1, 1]) f.block(s * .5, base - .3, hl + 1.2, .1, .1, 2.2, 0x6a4a34);
  // The body: its sides lean out a little towards the eaves, in framed panels.
  f.block(0, base, 0, w, 1.0, len, body); f.block(0, base + 1.0, 0, w + .16, .9, len, shade(body, 1.08));
  for (const s of [-1, 1]) {
    for (const y of [base + .04, base + .98, base + 1.82]) f.block(s * (hw + .09), y, 0, .06, .08, len + .04, gilt);
    for (let i = 0; i <= 4; i++) f.block(s * (hw + .09), base, -hl + i * len / 4, .06, 1.9, .08, i % 4 ? deep : gilt);
    for (let i = 0; i < 4; i++) { const zc = -hl + (i + .5) * len / 4; f.block(s * (hw + .04), base + .2, zc, .05, .62, len / 4 - .28, i % 2 ? red : shade(body, 1.25)); f.block(s * (hw + .07), base + .44, zc, .04, .14, .14, gilt); }
    // A window with shutters and a flower box.
    f.block(s * (hw + .12), base + 1.12, -.5, .05, .62, .86, C.cream); f.block(s * (hw + .15), base + 1.17, -.5, .04, .52, .74, C.window, true);
    f.block(s * (hw + .18), base + 1.17, -.5, .03, .52, .05, C.cream); f.block(s * (hw + .18), base + 1.41, -.5, .03, .05, .74, C.cream);
    for (const e of [-1, 1]) f.block(s * (hw + .14), base + 1.14, -.5 + e * .56, .05, .58, .22, red);
    f.block(s * (hw + .24), base + .98, -.5, .2, .16, .9, 0x6a4a34); for (let i = 0; i < 5; i++) f.block(s * (hw + .26), base + 1.14, -.86 + i * .18, .1, .12, .1, pick(C.flowers, r));
    // Wheels: an iron-shod rim of twelve felloes, spokes and a brass hub; the back pair is larger.
    for (const [t, rad] of [[-1.3, .62], [1.3, .5]]) {
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; f.block(s * (hw + .22), rad + Math.sin(a) * rad - .09, t + Math.cos(a) * rad, .12, .18, .2, i % 2 ? 0xd9a441 : 0xc9942f); }
      f.block(s * (hw + .22), rad - .04, t, .08, .08, rad * 1.8, 0x8a6a3a); f.block(s * (hw + .22), .1, t, .08, rad * 1.8, .08, 0x8a6a3a);
      for (const e of [-1, 1]) f.block(s * (hw + .22), rad - .04 + e * rad * .32, t + e * rad * .32, .07, .08, rad * .9, 0x8a6a3a);
      f.block(s * (hw + .26), rad - .12, t, .14, .24, .24, C.brass);
    }
  }
  // The bow top: ribs of canvas in two reds over deep eaves, a gilt bargeboard at each end.
  f.block(0, base + 1.9, 0, w + .5, .1, len + .5, deep);
  for (let k = 0; k < 9; k++) { const t = k / 8, half = Math.cos(t * Math.PI / 2) * (hw + .22) + .06; f.block(0, base + 2.0 + Math.sin(t * Math.PI / 2) * .86, 0, half * 2, .14, len + .4, k % 2 ? red : 0x8a1426); }
  for (const e of [-1, 1]) for (let k = 0; k < 8; k++) { const t = k / 8, half = Math.cos(t * Math.PI / 2) * (hw + .2); f.block(0, base + 1.98 + Math.sin(t * Math.PI / 2) * .86, e * (hl + .24), half * 2 + .1, .12, .08, gilt); f.block(0, base + 1.9 + Math.sin(t * Math.PI / 2) * .8, e * (hl + .02), Math.max(.1, half * 2 - .2), .14, .06, shade(body, 1.2)); }
  // The front: a porch board, a stable door with a lit top light, a lantern and folding steps.
  f.block(0, base - .06, hl + .34, w + .1, .1, .7, 0x6a4a34); for (const s of [-1, 1]) { f.block(s * (hw - .06), base, hl + .62, .08, .7, .08, gilt); f.block(s * (hw - .06), base + 1.2, hl + .3, .08, .08, .7, deep); }
  f.block(0, base + .02, hl + .05, 1.0, 1.72, .08, gilt); f.block(0, base + .06, hl + .09, .84, .8, .06, 0x6a2a4a); f.block(0, base + .9, hl + .09, .84, .76, .06, shade(0x6a2a4a, 1.2));
  f.block(0, base + 1.1, hl + .13, .5, .44, .03, C.window, true); f.block(0, base + 1.3, hl + .15, .5, .04, .03, gilt); f.block(.3, base + .62, hl + .14, .07, .07, .05, C.brass);
  for (let k = 0; k < 4; k++) { f.block(0, base - .3 - k * .22, hl + .82 + k * .3, .9, .08, .3, C.wood); for (const s of [-1, 1]) f.block(s * .46, base - .36 - k * .22, hl + .82 + k * .3, .06, .2, .34, 0x6a4a34); }
  lantern(f, .86, base + 1.05, hl + .3, .7);
  // The back: framed panels, a small round-topped window and a rack with a trunk.
  for (const sx of [-1, 0, 1]) f.block(sx * (hw - .04), base, -hl - .03, .08, 1.9, .06, sx ? gilt : deep); for (const y of [base + .04, base + .98, base + 1.82]) f.block(0, y, -hl - .03, w + .1, .08, .06, gilt);
  for (const sx of [-1, 1]) f.block(sx * hw / 2, base + .2, -hl - .02, hw - .34, .62, .05, sx > 0 ? red : shade(body, 1.25));
  f.block(0, base + 1.14, -hl - .05, .7, .5, .05, C.cream); f.block(0, base + 1.19, -hl - .08, .58, .4, .04, C.window, true); f.block(0, base + 1.59, -hl - .08, .36, .12, .04, C.window, true); f.block(0, base + 1.19, -hl - .11, .05, .52, .03, C.cream);
  f.block(0, base - .1, -hl - .4, 1.5, .08, .6, 0x6a4a34); f.block(-.2, base - .02, -hl - .4, .8, .46, .46, 0x7a4a2c); for (const e of [-1, 1]) f.block(-.2 + e * .28, base - .02, -hl - .4, .06, .48, .5, C.brass); f.block(.5, base - .02, -hl - .42, .36, .36, .36, 0x5a6a3a);
  // The stovepipe, with a rain cap.
  f.block(-.6, base + 2.6, -1.2, .26, 1.0, .26, C.iron); f.block(-.6, base + 3.1, -1.2, .32, .06, .32, C.brass); f.block(-.6, base + 3.6, -1.2, .1, .14, .1, C.iron); f.block(-.6, base + 3.74, -1.2, .46, .08, .46, C.iron); f.mark?.("smoke", -.6, base + 3.84, -1.2);
}
// The Baron's velvet manor: three storeys of dark stone between pilasters, rows of pointed windows lit red, a
// columned porch under a balcony and a rose window, a mansard of plum slate with dormers and iron cresting, a
// brass observatory dome, and two towers with battlements and tall spires. A red carpet runs up its steps.
export function manor(f, r = seeded(99)) {
  const w = 12, d = 8, hw = w / 2, hd = d / 2, wall = [0x3d2a4a, 0x46324f, 0x352540], trim = 0x5a4a62, pale = 0x7d6c8a, slate = C.slatePlum, red = 0xff7a5a, amber = 0xffb06a, top = 9;
  // A plinth, three storeys, and a moulded course between them.
  f.block(0, 0, -hd, w + .36, .5, d + .36, C.stoneDark[1]); f.block(0, .5, -hd, w + .2, .12, d + .2, trim);
  for (let k = 0; k < 3; k++) f.block(0, k * 3, -hd, w, 3, d, vary(pick(wall, r), .03, r));
  for (let k = 1; k < 3; k++) { f.block(0, k * 3 - .12, -hd, w + .24, .14, d + .24, trim); f.block(0, k * 3 + .02, -hd, w + .14, .08, d + .14, pale); }
  // Pilasters between the bays, front and back, with bases and capitals; rusticated corners.
  const bay = (w - 2) / 6;
  for (let i = 0; i <= 7; i++) { const x = Math.max(-hw + .16, Math.min(hw - .16, -hw + 1 - bay / 2 + i * bay)); for (const [z, s] of [[0, 1], [-d, -1]]) { f.block(x, .62, z + s * .07, .26, top - .92, .14, trim); f.block(x, .62, z + s * .09, .4, .18, .18, pale); f.block(x, top - .5, z + s * .09, .4, .16, .18, pale); } }
  for (const sx of [-1, 1]) for (const zz of [0, -d]) for (let k = 0; k < 20; k++) f.block(sx * (hw - (k % 2 ? .1 : .2)), .62 + k * .41, zz + (zz ? .08 : -.08) * (k % 2 ? 1 : 2), k % 2 ? .34 : .52, .38, k % 2 ? .5 : .34, vary(trim, .06, r));
  // Windows: seven bays on three floors; the middle of the front is kept for the porch, balcony and rose.
  for (let k = 0; k < 3; k++) for (let i = 0; i < 7; i++) {
    const x = -hw + 1 + i * bay, y = .74 + k * 3, lit = (i + k) % 4 !== 1;
    for (const [z, s] of [[0, 1], [-d, -1]]) {
      if (s > 0 && i === 3) continue;
      lancet(f, x, y, z, { face: s, glass: red, lit, stone: pale });
      if (k === 1 && s > 0) { f.block(x, y - .26, z + .3, 1.14, .08, .34, trim); for (let b = 0; b < 5; b++) f.block(x - .5 + b * .25, y - .18, z + .44, .05, .34, .05, C.iron); f.block(x, y + .16, z + .44, 1.14, .05, .07, C.iron); }
    }
  }
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) for (const z of [-1.35, -d + 1.35]) lancet(f, s * hw, .74 + k * 3, z, { side: s, glass: red, lit: (k + (z < -4 ? 1 : 0)) % 3 > 0, stone: pale });
  // The steps and their carpet, between low walls with urns.
  for (let k = 0; k < 6; k++) { f.block(0, -k * .22 - .05, .6 + k * .4, 3.4 + k * .3, .22, .4, C.stone[1]); f.block(0, -k * .22 + .17, .6 + k * .4, 1.4, .03, .4, 0xa8172c); for (const s of [-1, 1]) { f.block(s * .72, -k * .22 + .17, .6 + k * .4, .05, .035, .4, C.gold); f.block(s * (1.9 + k * .15), -k * .22 - .05, .6 + k * .4, .3, .62, .42, pale); } }
  for (const s of [-1, 1]) { f.block(s * 2.75, -1.4, 3.0, .5, 1.1, .5, trim); f.block(s * 2.75, -.3, 3.0, .62, .12, .62, pale); topiary(raised(f, -.18), s * 2.75, 3.0, .72, r); }
  // The porch: four columns, an entablature, a balustraded balcony; double doors under a lit fanlight.
  f.block(0, 0, .1, 1.96, 2.95, .16, pale); for (const s of [-1, 1]) { f.block(s * .37, 0, .18, .7, 2.3, .08, 0x5a1a28); f.block(s * .37, .3, .23, .46, .7, .03, 0x74202f); f.block(s * .37, 1.25, .23, .46, .8, .03, 0x74202f); f.block(s * .1, 1.15, .25, .06, .2, .05, C.gold); }
  f.block(0, 2.32, .18, 1.42, .3, .06, amber, true); f.block(0, 2.62, .18, .96, .22, .06, amber, true); f.block(0, 2.32, .22, .05, .52, .03, pale);
  for (const s of [-1, 1]) for (const zc of [.42, 1.12]) { f.block(s * 1.45, .12, zc, .42, .16, .42, pale); f.block(s * 1.45, .28, zc, .26, 2.5, .26, C.stone[2]); f.block(s * 1.45, 2.78, zc, .42, .16, .42, pale); }
  f.block(0, 2.94, .76, 3.5, .3, 1.16, trim); f.block(0, 3.24, .76, 3.76, .1, 1.36, pale); for (let i = 0; i < 9; i++) f.block(-1.6 + i * .4, 2.82, 1.36, .14, .12, .1, pale);
  for (let i = 0; i < 9; i++) f.block(-1.6 + i * .4, 3.34, 1.36, .1, .4, .1, pale); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) f.block(s * 1.78, 3.34, .4 + i * .4, .1, .4, .1, pale);
  f.block(0, 3.74, 1.36, 3.7, .08, .16, pale); for (const s of [-1, 1]) { f.block(s * 1.78, 3.74, .78, .16, .08, 1.3, pale); lantern(f, s * 1.45, 1.9, 1.36, .75); }
  lancet(f, 0, 3.5, 0, { wide: 1.1, tall: 1.5, glass: amber, stone: pale });
  // The rose window: a wheel of red and amber lights in a stone ring.
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; f.block(Math.cos(a) * 1.02, 7.3 + Math.sin(a) * 1.02 - .11, .08, .24, .22, .1, pale); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; f.block(Math.cos(a) * .64, 7.3 + Math.sin(a) * .64 - .15, .09, .3, .3, .05, i % 2 ? red : amber, true); }
  f.block(0, 7.14, .1, .34, .32, .05, amber, true); f.block(0, 6.3, .06, 2.3, 2.1, .04, shade(wall[0], .8));
  // The cornice, with dentils and a gargoyle at each front corner.
  f.block(0, top - .22, -hd, w + .3, .16, d + .3, trim); f.block(0, top - .06, -hd, w + .56, .14, d + .56, pale);
  for (let i = 0; i < 25; i++) for (const zz of [.2, -d - .2]) f.block(-hw + i * .5, top - .36, zz, .18, .14, .12, pale);
  for (const s of [-1, 1]) { f.block(s * (hw - .9), top - .5, .5, .3, .26, .7, 0x4a3c56); f.block(s * (hw - .9), top - .36, .9, .22, .2, .22, 0x4a3c56); for (const e of [-1, 1]) f.block(s * (hw - .9) + e * .26, top - .3, .44, .3, .06, .3, 0x3d3148); }
  // The mansard: a swept skirt of slate round a flat deck, within iron cresting.
  hipRoof(f, r, { y: top + .1, z: -hd, w: w + .5, d: d + .5, rise: 2.5, inset: 1.56, kick: .24, lift: .14, slates: slate, ridge: 0x3d3148, band: [3, 4], accent: [0x8a5a86, slate[1]] });
  const deck = top + 2.6, dw = w - 2.7, dd = d - 2.7;
  f.block(0, deck, -hd, dw, .14, dd, trim);
  for (let i = 0; i <= 18; i++) for (const zz of [-hd + dd / 2, -hd - dd / 2]) { const x = -dw / 2 + i * dw / 18; f.block(x, deck + .14, zz, .06, i % 3 ? .34 : .56, .06, C.iron); if (i % 3 === 0) f.block(x, deck + .7, zz, .12, .12, .12, C.gold); }
  for (let i = 0; i <= 10; i++) for (const xx of [-dw / 2, dw / 2]) f.block(xx, deck + .14, -hd - dd / 2 + i * dd / 10, .06, i % 3 ? .34 : .56, .06, C.iron);
  f.block(0, deck + .3, -hd + dd / 2, dw, .04, .04, C.iron); f.block(0, deck + .3, -hd - dd / 2, dw, .04, .04, C.iron);
  // Dormers in the mansard, lit amber: two in front beside the gable, three behind.
  for (const [x, s] of [[-3.7, 1], [3.7, 1], [-3.4, -1], [0, -1], [3.4, -1]]) {
    const zf = s > 0 ? -.1 : -d + .1;
    f.block(x, top + .3, zf, 1.04, 1.2, 1.0, wall[1]); f.block(x, top + .46, zf + s * .51, .64, .8, .05, amber, true); f.block(x, top + .46, zf + s * .54, .05, .8, .03, pale); f.block(x, top + .84, zf + s * .54, .64, .05, .03, pale); f.block(x, top + .36, zf + s * .56, .84, .08, .12, pale);
    gableRoof(f, r, { along: "z", x, z: zf - s * .14, y: top + 1.46, run: .74, rise: .74, long: 1.5, wall: .5, deep: .52, far: .24, course: .22, lift: .06, slates: slate, trim: pale, ridge: 0x3d3148, gable: wall[1], tails: false, finials: null, drops: false });
  }
  // A stepped gable over the middle of the front, with a lit oculus and a finial.
  for (let i = 0; i < 6; i++) { f.block(0, top + .08 + i * .44, -.14, 3.6 - i * .6, .45, .62, vary(wall[1], .03, r)); f.block(0, top + .5 + i * .44, .14, 3.76 - i * .6, .07, .14, pale); }
  f.block(0, top + .7, .2, .56, .56, .05, amber, true); f.block(0, top + .94, .23, .56, .05, .03, pale); f.block(0, top + .7, .23, .05, .56, .03, pale);
  f.block(0, top + 2.72, -.14, .16, .7, .16, C.iron); f.block(0, top + 3.4, -.14, .26, .26, .26, C.gold);
  // The observatory dome on the deck: brass ribs, and a telescope looking out of its slot.
  for (let k = 0; k < 8; k++) { const t = k / 8, rr = 1.7 * Math.cos(t * Math.PI / 2) + .1, y = deck + .14 + Math.sin(t * Math.PI / 2) * 1.7; for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2; if (i === 3 && k > 1 && k < 6) continue; f.block(Math.cos(a) * rr, y, -hd - .4 + Math.sin(a) * rr, rr * .46 + .1, .34, rr * .46 + .1, i % 4 ? (k % 2 ? 0xa87a3a : 0x9a6c30) : C.brass); } }
  f.block(0, deck + .14, -hd - .4, 2.6, .5, 2.6, shade(trim, .8)); f.block(0, deck + 1.92, -hd - .4, .3, .2, .3, C.brass);
  f.block(.7, deck + 1.1, -hd + .7, .34, .34, 1.5, C.brass); f.block(.7, deck + 1.06, -hd + 1.4, .44, .42, .16, shade(C.brass, .75));
  // Chimneys with banded tops and pots.
  for (const cx of [-4.1, 4.1]) { for (let k = 0; k < 10; k++) f.block(cx, top + .9 + k * .36, -hd - 1.1, .86, .36, .86, vary(pick(C.brick, r), .05, r)); f.block(cx, top + 4.5, -hd - 1.1, 1.06, .14, 1.06, trim); f.block(cx, top + 4.64, -hd - 1.1, .9, .1, .9, pale); for (const s of [-1, 1]) f.block(cx + s * .2, top + 4.74, -hd - 1.1, .24, .34, .24, 0xa0583a); f.mark?.("smoke", cx, top + 5.08, -hd - 1.1); }
  // The towers: chamfered shafts with a band at every floor, pointed windows on three faces, battlements on
  // corbels, and a spire with lit lucarnes, a finial and a pennant.
  for (const s of [-1, 1]) {
    const tx = s * (hw + .4);
    for (let k = 0; k < 16; k++) { const c = vary(pick(wall, r), .03, r); f.block(tx, k * .8, -hd, 2.6, .8, 2.04, c); f.block(tx, k * .8, -hd, 2.04, .8, 2.6, c); }
    for (const y of [0, 2.9, 5.9, 8.9, 11.9]) { f.block(tx, y, -hd, 2.74, y ? .16 : .5, 2.16, y ? trim : C.stoneDark[1]); f.block(tx, y, -hd, 2.16, y ? .16 : .5, 2.74, y ? trim : C.stoneDark[1]); }
    for (let k = 0; k < 4; k++) { const y = 1.0 + k * 3, glass = k % 2 ? red : amber; lancet(f, tx, y, -hd + 1.3, { wide: .5, tall: 1.0, glass, stone: pale }); lancet(f, tx, y, -hd - 1.3, { face: -1, wide: .5, tall: 1.0, glass, lit: k !== 1, stone: pale }); lancet(f, tx + s * 1.3, y, -hd, { side: s, wide: .5, tall: 1.0, glass, stone: pale }); }
    f.block(tx, 12.5, -hd, 2.9, .2, 2.3, trim); f.block(tx, 12.5, -hd, 2.3, .2, 2.9, trim); f.block(tx, 12.7, -hd, 3.1, .22, 2.5, pale); f.block(tx, 12.7, -hd, 2.5, .22, 3.1, pale);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; f.block(tx + Math.cos(a) * 1.36, 12.92, -hd + Math.sin(a) * 1.36, .4, .46, .4, i % 2 ? pale : trim); }
    spireRoof(f, r, { x: tx, z: -hd, y: 12.92, R: 1.34, rise: 7.1, kick: .16, slates: slate, ridge: 0x3d3148, far: .32, course: .36, band: [4, 5, 12], accent: [0x8a5a86, slate[1]] });
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { f.block(tx + dx * 1.02, 13.5, -hd + dz * 1.02, dx ? .34 : .5, .62, dz ? .34 : .5, wall[1]); f.block(tx + dx * 1.2, 13.58, -hd + dz * 1.2, dx ? .05 : .3, .4, dz ? .05 : .3, amber, true); f.block(tx + dx * 1.02, 14.12, -hd + dz * 1.02, dx ? .44 : .6, .14, dz ? .44 : .6, slate[0]); }
    f.block(tx, 19.9, -hd, .12, 1.5, .12, C.iron); f.block(tx, 20.5, -hd, .28, .28, .28, C.gold); for (let i = 0; i < 3; i++) f.block(tx + .22 + i * .2, 21.0 - i * .03, -hd, .22, .34 - i * .08, .04, 0xa8172c);
  }
}
// A marsh hut on braced stilts: a railed deck, weathered board walls, a shuttered lit window and a plank door,
// a deep thatch with a ridge pole, a ladder, drying fish on a line and a lantern on a leaning pole.
export function stiltHut(f, r = seeded(101)) {
  const board = [0x6a5444, 0x5e4a3c, 0x75604e], thatch = [0x4a5a3a, 0x56663f, 0x414f33];
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) { f.block(x, -1.4, z, .2, 2.6, .2, C.timber); f.block(x, -1.4, z, .34, .3, .34, 0x3d4a3a); f.block(x, 1.0, z, .3, .2, .3, C.wood); }
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { f.block(s * 1.1, -.9 + k * .32, -.9 + k * .36, .08, .1, .44, C.wood); f.block(-.9 + k * .36, -.9 + k * .32, s * 1.1, .44, .1, .08, C.wood); } }
  // The deck, wider than the hut, with a rail on three sides.
  f.block(0, 1.2, .2, 3.2, .14, 3.4, C.wood); for (let i = 0; i < 8; i++) f.block(-1.4 + i * .4, 1.34, .2, .03, .012, 3.4, shade(C.wood, .7));
  for (const [x, z] of [[-1.5, 1.8], [-.5, 1.8], [.5, 1.8], [1.5, 1.8], [-1.5, .6], [1.5, .6]]) f.block(x, 1.34, z, .1, .7, .1, C.timber);
  f.block(-1, 2.0, 1.8, 1.1, .08, .1, C.woodLight); f.block(1.3, 2.0, 1.8, .5, .08, .1, C.woodLight); for (const s of [-1, 1]) f.block(s * 1.5, 2.0, 1.2, .1, .08, 1.3, C.woodLight);
  // Board walls, each plank its own weathered tone.
  f.block(0, 1.34, -.3, 2.1, 1.8, 2.1, board[1]);
  for (let i = 0; i < 8; i++) { const u = -.92 + i * .263; for (const s of [-1, 1]) { f.block(u, 1.34, -.3 + s * 1.06, .24, 1.8, .06, vary(pick(board, r), .08, r)); f.block(s * 1.06, 1.34, -.3 + u, .06, 1.8, .24, vary(pick(board, r), .08, r)); } }
  f.block(.45, 1.9, .8, .7, .7, .05, C.cream); f.block(.45, 1.96, .83, .56, .58, .04, C.window, true); f.block(.45, 1.96, .86, .05, .58, .03, C.cream); f.block(.45, 2.22, .86, .56, .05, .03, C.cream);
  for (const s of [-1, 1]) f.block(.45 + s * .47, 1.92, .82, .2, .64, .04, 0x4f6a5a); f.block(.45, 1.82, .88, .8, .07, .14, C.woodLight);
  f.block(-.5, 1.34, .8, .62, 1.25, .06, 0x3a2a24); for (let i = 0; i < 3; i++) f.block(-.7 + i * .2, 1.38, .84, .03, 1.16, .02, 0x2a1e1a); f.block(-.3, 1.9, .85, .06, .06, .04, C.brass); f.block(-.5, 2.6, .82, .8, .08, .12, C.woodLight);
  // Thatch in seven layers under a ridge pole, shaggy at the eaves.
  hipRoof(f, r, { y: 3.06, z: -.3, w: 3.3, d: 3.3, rise: 1.86, kick: .52, lift: .05, slates: thatch, ridge: 0x2f3a26, far: .2, course: .24, moss: .1 });
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; f.block(Math.cos(a) * 1.46, 2.94, -.3 + Math.sin(a) * 1.46, .22, .2 + r() * .14, .22, vary(thatch[2], .1, r)); }
  f.block(0, 4.86, -.3, .34, .1, .34, 0x39452e); f.block(0, 4.9, -.3, .12, .34, .12, C.timber);
  // The ladder, a line of fish, and the lantern pole.
  for (let k = 0; k < 9; k++) f.block(1.2, -1.2 + k * .28, 2.0, .5, .05, .08, C.wood); for (const s of [-1, 1]) f.block(1.2 + s * .24, -1.4, 2.0, .06, 2.7, .06, C.wood);
  f.block(-.9, 2.5, 1.82, 1.3, .02, .02, 0x2a2228); for (let i = 0; i < 4; i++) { f.block(-1.4 + i * .32, 2.24, 1.82, .08, .26, .04, 0xa9b6c0); f.block(-1.4 + i * .32, 2.18, 1.82, .12, .08, .04, 0x8795a0); }
  f.block(-1.75, -1, -1.3, .1, 4.2, .1, C.timber); f.block(-1.55, 3.1, -1.3, .5, .07, .07, C.timber); lantern(f, -1.4, 2.6, -1.3, .7);
  for (let i = 0; i < 8; i++) f.block(-1.6 + r() * 3.2, -1.4, -1.6 + r() * 3.2, .05, .7 + r() * .9, .05, vary(0x55703f, .12, r));
}

// The Velvet Bat: an old gothic tavern kept by a vampire. Dark stone in courses
// with stepped buttresses, tall pointed windows and a rose window glowing red,
// a steep slate roof with iron cresting and gargoyles, a belfry tower with a
// spire and a bat for a weathervane, a bat sign on an iron bracket, a candlelit
// terrace behind railings and a crypt stair at its side. Its front is local +z.
export function velvetBat(f, r = seeded(131)) {
  const W = 14, D = 12, hw = W / 2, g = 3.4, u = 3, top = .5 + g + u;
  const stone = [0x3a3444, 0x433c4e, 0x352f40, 0x4a4256], trim = [0x6a6276, 0x5e566a], slate = [0x24202e, 0x2a2536, 0x201c28], red = 0xa8122a, red2 = 0xd84a26;
  // Plinth and walls in courses of dark stone, each course offset from the last.
  for (const [z, face] of [[0, 1], [-D, -1]]) for (let x = -hw; x < hw; x += .7) f.block(x + .35, 0, z + face * .05, .7, .5, .3, vary(pick(trim, r), .05, r));
  for (let y = .5, k = 0; y < top; y += .42, k++) for (let x = -hw + (k % 2) * .45; x < hw - .05; x += .9) { const w = Math.min(.9, hw - x); for (const z of [0, -D]) f.block(x + w / 2, y, z, w - .03, .4, .22, vary(pick(stone, r), .06, r)); }
  for (const sx of [-1, 1]) for (let y = .5, k = 0; y < top; y += .42, k++) for (let z = -(k % 2) * .45; z > -D + .05; z -= .9) { const d = Math.min(.9, z + D); f.block(sx * hw, y, z - d / 2, .22, .4, d - .03, vary(pick(stone, r), .06, r)); }
  f.block(0, .5, -D / 2, W - .3, top - .5, D - .3, 0x2a2532);
  for (const y of [.5 + g, top]) { f.block(0, y - .12, .1, W + .2, .2, .2, pick(trim, r)); f.block(0, y - .12, -D - .1, W + .2, .2, .2, pick(trim, r)); for (const sx of [-1, 1]) f.block(sx * (hw + .1), y - .12, -D / 2, .2, .2, D + .2, pick(trim, r)); }
  // Stepped buttresses beside the door and at the corners.
  for (const bx of [-hw, -1.7, 1.7, hw]) for (let k = 0; k < 4; k++) { const depth = .9 - k * .2; f.block(bx, k * 1.6, .1 + depth / 2, .7 - k * .05, 1.6, depth, vary(pick(trim, r), .05, r)); f.block(bx, k * 1.6 + 1.5, .1 + depth / 2, .76 - k * .05, .12, depth + .06, trim[0]); }
  // A pointed window: stepped glass narrowing to a point, lead lines, a stone frame and sill.
  const pointed = (x, y, z, w, h, face = 1) => {
    const rows = Math.round(h / .2);
    for (let i = 0; i < rows; i++) { const t = i / rows, half = t < .62 ? w / 2 : w / 2 * Math.cos((t - .62) / .38 * Math.PI / 2); if (half < .05) break; f.block(x, y + i * .2, z + face * .13, half * 2, .2, .05, i % 4 === 3 ? 0x2a1a20 : (i + Math.round(x)) % 3 ? red : red2, i % 4 !== 3); f.block(x - half - .08, y + i * .2, z + face * .15, .14, .2, .08, trim[0]); f.block(x + half + .08, y + i * .2, z + face * .15, .14, .2, .08, trim[0]); }
    f.block(x, y, z + face * .17, .05, h * .7, .04, 0x1a1418); f.block(x, y - .12, z + face * .2, w + .4, .12, .26, trim[1]);
    f.block(x, y + h + .02, z + face * .16, .16, .16, .08, trim[0]);
  };
  for (const x of [-4.4, 4.4]) { pointed(x, 1.1, 0, 1.5, 2.4); pointed(x, .5 + g + .5, 0, 1.2, 1.9); }
  for (const z of [-3, -6.5, -10]) for (const sx of [-1, 1]) { f.block(sx * (hw + .13), 1.2, z, .05, 2.2, 1.1, red, true); f.block(sx * (hw + .16), 1.2, z, .04, 2.2, .06, 0x1a1418); f.block(sx * (hw + .13), .5 + g + .5, z, .05, 1.7, .9, red2, true); f.block(sx * (hw + .16), 1.05, z, .2, .12, 1.3, trim[1]); for (const y of [1.2, .5 + g + .5]) for (const e of [-1, 1]) f.block(sx * (hw + .15), y, z + e * .6, .08, y < 2 ? 2.2 : 1.7, .12, trim[0]); }
  // The great door: a pointed arch of stone, two leaves of oxblood oak strapped with iron, a glow at the crack, steps and lanterns.
  for (let i = 0; i < 18; i++) { const t = i / 17, half = t < .6 ? 1.15 : 1.15 * Math.cos((t - .6) / .4 * Math.PI / 2); f.block(0, .5 + i * .19, .12, half * 2, .19, .06, 0x4a1420); f.block(-half - .12, .5 + i * .19, .16, .24, .19, .14, trim[0]); f.block(half + .12, .5 + i * .19, .16, .24, .19, .14, trim[0]); }
  f.block(0, .5, .16, .05, 3.2, .05, 0xff8a4a, true); for (const y of [1, 1.9, 2.7]) for (const s of [-1, 1]) f.block(s * .55, .5 + y, .17, .9, .08, .03, 0x1a1418); for (const s of [-1, 1]) f.block(s * .35, 1.9, .2, .1, .1, .05, C.gold);
  for (let k = 0; k < 3; k++) f.block(0, k * .17, .6 + (2 - k) * .3, 3.4 - k * .3, .17, .32, vary(pick(trim, r), .04, r));
  for (const s of [-1, 1]) lantern(f, s * 1.45, 2.4, .5, 1);
  // The front gable with its rose window, rising above the door.
  for (let i = 0; i < 16; i++) { const t = i / 16, half = (1 - t) * 3; f.block(0, top + i * .32, 0, half * 2, .32, .3, vary(pick(stone, r), .06, r)); }
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; f.block(Math.cos(a) * .95, top + 1.6 + Math.sin(a) * .95, .17, .26, .26, .06, trim[0]); }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = (i - 4) * .2, y = (j - 4) * .2, d = Math.hypot(x, y); if (d > .82) continue; f.block(x, top + 1.6 + y, .15, .19, .19, .04, d < .2 ? 0xffb84a : (Math.round(Math.atan2(y, x) * 2.6) % 2 ? red : 0x8a3ab0), true); }
  // The roof: steep courses of dark slate, iron cresting on the ridge, dormers and gargoyles.
  const rise = 5.2, eave = .5, slates = [0x3a3452, 0x433c60, 0x322d47], roofs = { slates, trim: 0x5c5068, ridge: 0x221c2c, gable: 0x3a3444, finials: null };
  gableRoof(f, r, { ...roofs, y: top, z: -D / 2, run: D / 2 + eave, rise, long: W + 1.4, wall: hw, deep: D / 2 - .05, kick: .38, lift: .26, far: .5, course: .43, band: [6, 7, 8], accent: [0x6a2c48, 0x433c60] });
  for (let i = 0; i <= 28; i++) { const x = -hw - .5 + i * (W + 1) / 28, up = .26 * (x / (hw + .7)) ** 2; f.block(x, top + rise + up + .06, -D / 2, .05, .36 + (i % 2) * .2, .05, 0x1a1418); if (i % 4 === 0) f.block(x, top + rise + up + .46, -D / 2, .12, .12, .12, C.gold); }
  // Copings up the front gable's rakes.
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const t = (k + .5) / 9; f.slab ? f.slab(s * 3.12 * (1 - t), top + 5.12 * t + .1, .02, .69, .15, .52, vary(trim[0], .05, r), { roll: -s * Math.atan2(5.12, 3), whole: true }) : 0; }
  for (const sx of [-1, 1]) { f.block(sx * (hw + .56), top + rise + .1, -D / 2, .16, 1.5, .16, 0x1a1418); f.block(sx * (hw + .56), top + rise + .8, -D / 2, .3, .08, .3, 0x1a1418); f.block(sx * (hw + .56), top + rise + 1.6, -D / 2, .2, .2, .2, C.gold); f.block(sx * (hw + .56), top + rise + 1.8, -D / 2, .08, .4, .08, C.gold); }
  for (const dx of [-4.4, 4.4]) { const b = top + .5, dz = -1.5; f.block(dx, b, dz, 1.4, 2.1, 1.6, vary(pick(stone, r), .05, r)); pointed(dx, b + .62, dz + .8, .62, 1.2); gableRoof(f, r, { ...roofs, along: "z", x: dx, z: dz - .5, y: b + 2.04, run: 1.0, rise: 1.4, long: 2.9, wall: 1.28, deep: .7, kick: .3, far: .27, course: .26, lift: .08, tails: false }); f.block(dx, b + 3.4, dz + .9, .06, .5, .06, 0x1a1418); }
  const gargoyle = (x, y, z, face) => { f.block(x, y, z, .5, .4, .7, trim[1]); f.block(x, y + .3, z + face * .4, .32, .3, .3, trim[0]); for (const s of [-1, 1]) f.block(x + s * .32, y + .3, z - face * .05, .3, .4, .1, trim[1]); f.block(x - .07, y + .45, z + face * .56, .05, .05, .02, 0xff3a2a, true); f.block(x + .07, y + .45, z + face * .56, .05, .05, .02, 0xff3a2a, true); };
  for (const sx of [-1, 1]) { gargoyle(sx * (hw + .1), top - .1, .5, 1); gargoyle(sx * (hw + .1), top - .1, -D - .5, -1); }
  // Tall chimneys of dark brick with clay pots.
  for (const cx of [-hw + 1.6, hw - 3.6]) chimneyStack(f, cx, top + 1.4, -D * .64, r, { tall: 4.2, wide: .96, bricks: [0x5a3334, 0x4c2b2c, 0x663a38] });
  // The belfry tower at the front right: windows like slits, open arches with a bell, an eight-sided spire and a bat on top.
  const tx = hw + 1.4, tz = -2.2, th = 12;
  for (let y = 0, k = 0; y < th; y += .45, k++) for (const [dx, dz, w, d] of [[0, 1.6, 3.2, .24], [0, -1.6, 3.2, .24], [1.6, 0, .24, 3.2], [-1.6, 0, .24, 3.2]]) f.block(tx + dx, y, tz + dz, w + (k % 2) * .06, .43, d + (k % 2) * .06, vary(pick(stone, r), .06, r));
  f.block(tx, 0, tz, 3, th, 3, 0x2a2532);
  for (const y of [2.6, 5.6]) for (const [dx, dz, w, d] of [[0, 1.66, .3, .05], [1.66, 0, .05, .3]]) f.block(tx + dx, y, tz + dz, w, 1.2, d, red, true);
  for (const [dx, dz, w, d] of [[0, 1.68, 1.4, .06], [0, -1.68, 1.4, .06], [1.68, 0, .06, 1.4], [-1.68, 0, .06, 1.4]]) { f.block(tx + dx, th - 2.4, tz + dz, w, 1.8, d, 0x0e0c12); }
  f.block(tx, th - 2.2, tz, .9, .9, .9, C.brass); f.block(tx, th - 1.3, tz, .14, .4, .14, 0x1a1418);
  f.block(tx, th, tz, 3.6, .3, 3.6, trim[0]); for (const [dx, dz] of [[1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]]) { f.block(tx + dx, th + .3, tz + dz, .4, .9, .4, trim[1]); f.block(tx + dx, th + 1.2, tz + dz, .14, .5, .14, trim[0]); }
  spireRoof(f, r, { x: tx, z: tz, y: th + .3, R: 1.7, rise: 5.6, kick: .16, slates, ridge: 0x221c2c, far: .36, course: .36 });
  f.block(tx, th + 5.7, tz, .1, 1.2, .1, 0x1a1418); for (const s of [-1, 1]) { f.block(tx + s * .35, th + 6.7, tz, .55, .3, .05, 0x1a1418); f.block(tx + s * .62, th + 6.55, tz, .25, .2, .05, 0x1a1418); }
  for (const s of [-1, 1]) lantern(f, s * hw, 2.9, 1.15, .85);
  lantern(f, tx, 2.6, tz + 1.85, .8);
  // The bat sign on its iron bracket, gilded at the edge, red-eyed.
  f.block(-2.6, 3.3, .7, .08, .08, 1.3, 0x1a1418); f.block(-2.6, 2.95, .2, .06, .4, .06, 0x1a1418);
  { const sx = -2.6, sy = 2.35, sz = 1.25; f.block(sx, sy, sz, .1, .7, .3, 0x15121a); for (const s of [-1, 1]) { f.block(sx, sy + .2, sz + s * .45, .08, .45, .6, 0x15121a); f.block(sx, sy + .05, sz + s * .8, .08, .3, .3, 0x15121a); f.block(sx, sy + .65, sz + s * .3, .1, .05, .5, C.gold); } f.block(sx, sy + .5, sz + .07, .11, .06, .05, 0xff3a2a, true); f.block(sx, sy + .5, sz - .07, .11, .06, .05, 0xff3a2a, true); for (const s of [-1, 1]) f.block(sx, sy + .74, sz + s * .1, .06, .12, .05, 0x15121a); }
  // Little bats roosting over the ground-floor windows.
  for (const x of [-4.4, 4.4]) { const y = 3.95; f.block(x, y, .3, .14, .14, .1, 0x15121a); for (const s of [-1, 1]) f.block(x + s * .18, y + .02, .3, .22, .1, .05, 0x15121a); }
  // Ivy up the left side.
  if (f.grow) { for (const [z, size] of [[-1.1, 1.9], [-3, 1.4], [-5.2, 2.2], [-7.4, 1.5]]) onWall(f, "creeper", -hw - .06, z, r, { y: .3, size, turn: -Math.PI / 2 }); onWall(f, "creeper", -hw + 1.1, .16, r, { y: .3, size: 1.5 }); onWall(f, "trail", hw - 1.4, .2, r, { y: top - .1, size: .9 }); }
  else for (let i = 0; i < 26; i++) f.block(-hw - .1, .5 + (i % 13) * .48, -1 - (i / 13 | 0) * 4 - r() * 2, .12, .45, .5 + r() * .4, vary(C.hedge[i % 2], .12, r));
  // The terrace: railings and lit piers along the front, tables with red cloths and candles, a red carpet, barrels and a coffin bench.
  for (const s of [-1, 1]) { railing(f, s * 1.6, 5.2, s * 7, 5.2, 1.1); brickPier(f, s * 7, 5.2, 1.5, r, "lamp"); brickPier(f, s * 1.6, 5.2, 1.6, r, "lamp"); }
  for (let z = .9; z < 5.2; z += .4) f.block(0, .02, z, 1.6, .03, .4, 0x7a1424);
  for (const [x, z] of [[-4.6, 2.2], [-4.6, 4], [4.6, 2.2], [4.6, 4]]) { f.block(x, 0, z, .14, .72, .14, 0x1a1418); f.block(x, .72, z, 1.3, .06, 1, 0x2a1a20); f.block(x, .66, z, 1.36, .06, 1.06, 0x8a1428); f.block(x, .78, z, .1, .3, .1, 0xf0e6d8); f.block(x, 1.08, z, .05, .08, .05, 0xffb347, true); for (const s of [-1, 1]) { f.block(x + s * .85, 0, z, .44, .45, .44, 0x2a1a20); f.block(x + s * 1.02, .45, z, .08, .62, .44, 0x2a1a20); } }
  for (const [x, z] of [[-6.4, .8], [-5.8, .8], [6.4, .8]]) { f.block(x, 0, z, .62, .8, .62, 0x5a3a2a); for (const y of [.15, .6]) f.block(x, y, z, .66, .06, .66, 0x1a1418); }
  f.block(-2.6, 0, 4.2, 1.8, .5, .7, 0x2a1a20); f.block(-2.6, .5, 4.2, 1.9, .08, .76, 0x3a2430); f.block(-2.6, .2, 4.56, .3, .3, .02, C.gold);
  // The crypt stair at the left side: steps down behind an iron gate, candles either side.
  for (let k = 0; k < 4; k++) f.block(-hw - 1.4, -k * .28, -7 - k * .5, 1.6, .2, .5, vary(pick(trim, r), .05, r));
  for (const s of [-1, 1]) { f.block(-hw - 1.4 + s * .95, 0, -7.6, .3, 1.4, 2.4, vary(pick(stone, r), .05, r)); f.block(-hw - 1.4 + s * .95, 1.4, -6.6, .1, .2, .1, 0xf0e6d8); f.block(-hw - 1.4 + s * .95, 1.6, -6.6, .06, .1, .06, 0xffb347, true); }
  for (let i = 0; i < 6; i++) f.block(-hw - 2 + i * .24, 0, -6.4, .04, 1.3, .04, 0x1a1418);
}
