import * as THREE from "three";
import { Voxels, seeded, vary } from "./voxels.js";
import { cocoaProp, takeawayCup } from "./cocoa-props.js";
import { COL, yardGround, fenceRun, tree, lanternPost, postSign, undergrowth, garland } from "./world.js";
import { plankBench } from "./village-furniture.js";
import { gableRoof, strut } from "./village-roofs.js";
import { valance } from "./village-canvas.js";
import { MEADOW, CHAT_SPOTS, cocoaKioskWidth } from "./content/festival-meadow.js";
import { createMoth } from "./moth.js";
import { DROP } from "./content/farm-layout.js";

// A proper little timber kiosk, grown into a lantern pavilion at later tiers.
// Everything uses the existing voxel palette and two material batches.
export function cocoaKiosk(level) {
  const v = new Voxels(), r = seeded(716 + level), wood = 0x68402b, dark = 0x30212b, brass = 0xc39b61;
  const w = cocoaKioskWidth(level), left = -w / 2, right = w / 2;
  v.box(left - .2, 0, -1.5, w + .4, .18, 3.4, 0x625161);
  for (let x = left; x < right; x += .24) v.box(x, .18, -1.45, .22, .1, 3.25, vary(wood, .08, r));
  // Rear cupboard, raised panels and glass-fronted cocoa jars.
  v.box(left, .28, -1.4, w, 2.55, .18, dark);
  // The back, for whoever walks round it: weathered boards between two rails, sacks of beans, a barrel and a mop.
  for (let x = left; x < right - .05; x += .34) v.box(x, .24, -1.49, Math.min(.31, right - x), 2.5 + r() * .1, .1, vary(0x7c5338, .1, r));
  for (const y of [.62, 2.3]) v.box(left - .04, y, -1.56, w + .08, .13, .08, 0x5a3a28); for (const x of [left + .02, right - .02]) v.block(x, .18, -1.5, .16, 2.72, .16, dark);
  for (const [x, y, s] of [[left + .62, .18, 1], [left + 1.22, .18, .9], [left + .92, .62, .84]]) { v.block(x, y, -1.88, .56 * s, .4 * s, .42 * s, vary(0xb08a58, .06, r)); v.block(x, y + .4 * s, -1.88, .3 * s, .1, .24 * s, 0x9a7646); v.block(x, y + .12, -1.88 - .215 * s, .2, .16, .02, 0x6b3a26); }
  for (const [dw, dd] of [[.62, .4], [.4, .62], [.54, .54]]) v.block(right - .72, .1, -1.92, dw, .82, dd, 0x8a5a36); for (const y of [.22, .74]) for (const [dw, dd] of [[.65, .43], [.43, .65], [.57, .57]]) v.block(right - .72, y, -1.92, dw, .06, dd, 0x4c4350);
  v.block(right - .72, .92, -1.92, .5, .03, .5, 0x5f3d28); v.slab(right - 1.42, .98, -1.68, .05, 1.7, .05, 0xa67c4c, { pitch: .12, whole: true }); v.block(right - 1.42, .1, -1.82, .26, .2, .12, 0xd9c9a4);
  for (let x = left + .12; x < right; x += .36) v.box(x, .34, -1.18, .31, 2.28, .08, vary(wood, .1, r));
  for (const y of [1.65, 2.4]) {
    v.box(left + .2, y, -1.12, w - .4, .1, .55, dark);
    for (let i = 0; i < (level + 3); i++) {
      const x = left + .5 + i * (w - 1) / (level + 2);
      v.block(x, y + .1, -.9, .28, .33 + (i % 2) * .1, .26, [0x754531, 0xd6b98a, 0xbba48b, 0x6c4839][i % 4]);
      v.block(x, y + .43 + (i % 2) * .1, -.9, .31, .06, .29, brass);
      v.block(x, y + .2, -.755, .18, .1, .015, 0xe8d6b4);
    }
  }
  // Counter with turned feet, individual doors and a warm copper urn.
  for (const x of [left + .22, right - .22]) for (const z of [.45, 1.35]) {
    v.block(x, .2, z, .18, 1.05, .18, dark); v.block(x, .2, z, .28, .12, .28, brass);
  }
  v.box(left, .5, .42, w, .83, 1.02, wood);
  for (let x = left + .13; x < right; x += .58) {
    v.box(x, .62, 1.45, .46, .58, .05, dark); v.box(x + .055, .67, 1.5, .35, .48, .025, wood);
    v.block(x + .24, .92, 1.54, .065, .06, .04, brass);
  }
  v.box(left - .12, 1.33, .32, w + .24, .18, 1.22, 0x9a6845);
  v.box(left - .12, 1.51, .32, w + .24, .035, 1.22, 0xc08e60);
  for (const [width, height, y] of [[.68, .1, 1.55], [.58, .8, 1.65], [.72, .12, 2.45]]) v.block(-1.1, y, .72, width, height, width, 0xb67745);
  v.block(-1.1, 2.58, .72, .3, .1, .3, brass); v.block(-1.1, 1.82, 1.08, .12, .1, .3, brass);
  // Menu board, cups and a tray of star-shaped biscuits.
  v.block(.7, 1.56, .5, .86, .62, .09, dark); v.block(.7, 1.65, .56, .7, .43, .035, 0x1e2026);
  for (let i = 0; i < 3; i++) v.block(.7, 1.72 + i * .1, .59, .5 - (i % 2) * .12, .025, .01, 0xe9d9b5);
  v.block(1.6, 1.55, .9, .56, .05, .4, brass);
  for (let i = 0; i < 3; i++) { v.block(1.43 + i * .17, 1.6, .9, .13, .045, .13, 0xdca85d); v.block(1.43 + i * .17, 1.65, .9, .03, .02, .03, 0x68412c); }
  for (const x of [left + .14, right - .14]) {
    v.block(x, .28, .15, .2, 3.3, .2, dark);
    for (const y of [.5, 2.85]) v.block(x, y, .15, .28, .13, .28, brass);
    v.block(x, 2.3, .38, .33, .08, .33, 0x211b22); v.block(x, 2.38, .38, .25, .35, .25, 0xffbf6b, true); v.block(x, 2.73, .38, .35, .1, .35, dark);
  }
  // Slated and swept like the farm's other roofs (farm-barn.js), high enough to show the shelves: a striped valance along
  // the eaves, a gable in the middle for the sign, and a great mug of cocoa on the ridge that says from afar what is sold.
  const roofs = { slates: COL.slates, ridge: COL.ridge, trim: COL.cream, moss: .05, lift: .12 }, eave = .86, n = Math.round((w + .5) / .5);
  for (const x of [left + .14, right - .14]) strut(v, [x, 2.95, .2], [x, 3.5, eave - .06], .13, dark);
  v.box(left, 3.42, .06, w, .16, .18, dark); v.box(left, 3.42, -1.4, w, .16, .18, dark); v.box(left - .1, 3.44, eave - .12, w + .2, .14, .12, dark);
  gableRoof(v, r, { ...roofs, x: 0, y: 3.62, z: -.62, along: "x", run: 1.44, rise: 1.3, long: w + .72, wall: w / 2 - .05, deep: .9, gable: 0x7c5338, kick: .44 });
  valance(v, r, { points: Array.from({ length: n + 1 }, (_, i) => [left - .25 + i * (w + .5) / n, 3.54, eave + .02]), drop: .3, colours: [0xb76833, 0x583245], trim: 0xd9a84a, lit: .5 });
  v.block(0, 3.72, eave - .74, 3.7, 1.02, 1.3, COL.cream); for (const x of [-1.8, 1.8]) v.block(x, 3.72, eave - .08, .15, 1.02, .1, 0x3b2618);
  const hood = gableRoof(v, r, { ...roofs, x: 0, y: 4.72, z: eave - .78, along: "z", run: 2.24, rise: 1.06, long: 1.9, wall: .74, deep: 1.86, gable: COL.cream, kick: .52, lift: .09 });
  cocoaMug(v, 0, hood.top + .14, eave - .2);
  for (const x of [left + .5, right - .5]) v.mark("glow", x, 2.4, .7); v.mark("glow", 0, 1.9, .9);
  if (level >= 2) {
    const px = -w / 2 + .8; v.block(px, 4, -1.5, .26, 1.6, .26, 0x2a2226); for (const y of [4.7, 5.3]) v.block(px, y, -1.5, .32, .06, .32, 0x3a3238); v.block(px, 5.6, -1.5, .14, .1, .14, 0x1a1214); v.block(px, 5.7, -1.5, .5, .06, .5, 0x2a2226); v.block(px, 5.76, -1.5, .28, .08, .28, 0x2a2226);
    for (let i = 0; i <= n; i++) v.block(left - .25 + i * (w + .5) / n, 3.14, eave + .06, .08, .1, .08, i % 2 ? 0xcba2ed : 0xffd28b, true);
  }
  if (level >= 3) for (const x of [left - .34, right + .34]) {                                 // a tall lamp at each side
    v.block(x, 0, 1.3, .36, .18, .36, 0x8b8095); v.block(x, .18, 1.3, .16, 2.5, .16, dark); v.block(x, 2.68, 1.3, .3, .08, .3, 0x211b22); v.block(x, 2.76, 1.3, .24, .36, .24, 0xffbf6b, true); v.block(x, 3.12, 1.3, .36, .1, .36, 0x211b22); v.block(x, 3.22, 1.3, .16, .08, .16, brass); v.mark("glow", x, 2.9, 1.5);
  }
  if (level >= 4) {
    for (const x of [left + .45, right - .45]) {
      v.block(x, 2.86, -.25, .48, .6, .1, 0x413246);v.block(x, 2.94, -.18, .33, .4, .035, 0xd3aa63);
      v.block(x, 3.05, -.155, .18, .18, .02, 0x8e6a9f);v.block(x, 3.12, -.14, .1, .045, .015, 0xf5d5a1, true);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const t = (k + .3) / 4; v.plant("garland", s * 2.24 * (1 - t), eave + .24, { y: hood.at(t) - .02, size: .54 + (k % 2) * .08, shape: k % 3, turn: s * -.5, light: .52, warm: .4 }); }
  }
  if (level >= 5) {
    for (let x=left+.2;x<right;x+=.32) {v.block(x,.85,1.515,.13,.36,.025,0xc79b56);v.block(x,1.18,1.53,.09,.06,.015,0x6d4f37);}
    for (const x of [left+.38,right-.38]) {v.block(x,2.0,-.78,.38,.64,.36,0x443147);v.block(x,2.1,-.57,.27,.36,.025,0xf0cd85,true);v.block(x,2.64,-.78,.48,.1,.46,brass);}
  }
  return v.build();
}

// The mug: cream, banded in plum, with a ghost of a marshmallow riding in the cocoa.
function cocoaMug(v, x, y, z) {
  const cream = 0xf3e6c8, band = 0x7a4a86; v.block(x, y - .1, z, .5, .1, .42, 0x3b2618);
  for (const [w, h, y0, c] of [[.56, .12, 0, cream], [.68, .2, .12, cream], [.7, .14, .32, band], [.7, .22, .46, cream], [.76, .07, .68, 0xfffaf0]]) { v.block(x, y + y0, z, w, h, w * .74, c); v.block(x, y + y0, z, w * .74, h, w, c); }
  v.block(x, y + .73, z, .56, .03, .56, 0x6c3a24); for (const [dx, dy, w, h] of [[.42, .5, .2, .09], [.49, .22, .09, .34], [.42, .16, .2, .09]]) v.block(x + dx, y + dy, z, w, h, .14, cream);
  v.block(x - .1, y + .74, z + .04, .28, .26, .24, 0xfffaf2); v.block(x - .1, y + 1, z + .04, .2, .08, .18, 0xfffaf2); for (const s of [-1, 1]) v.block(x - .1 + s * .055, y + .88, z + .165, .045, .07, .02, 0x3a2430); v.block(x + .17, y + .74, z - .06, .16, .12, .16, 0xffe9ee);
}

// A hired helper floats behind the counter, with no extra point light.
function ghostBarista() {
  const v = new Voxels();
  for (let i=0;i<4;i++) v.block(0,.08+i*.16,0,.23+i*.075,.18,.29,0xa3b5aa);
  v.block(0,.74,0,.38,.38,.32,0xc2d0ba);v.block(0,1.12,0,.46,.1,.39,0x583e68);
  v.block(0,1.22,0,.32,.19,.31,0x7f6691);v.block(0,1.22,.17,.32,.04,.015,0xc59a5f);
  for(const x of [-.09,.09])v.block(x,.95,.17,.045,.055,.025,0xe3c78b,true);
  for(const x of [-.34,.34])v.block(x,.59,.04,.19,.13,.32,0xa3b5aa);
  v.block(0,.38,.17,.3,.34,.035,0xe3d9b9);v.block(0,.7,.18,.29,.07,.035,0x67506b);
  return v.build();
}
function courierCrate() {
  const v=new Voxels();v.block(0,0,0,.68,.46,.56,0x755435);
  for(const y of [.08,.34])v.block(0,y,.29,.72,.055,.045,0xa27b4b);
  for(const x of [-.28,.28])v.block(x,.02,.3,.055,.42,.045,0x4c3627);
  v.block(0,.46,0,.72,.07,.6,0x967144);v.block(0,.16,.315,.27,.19,.018,0xe1d1ae);
  for(const x of [-.055,.055])v.block(x,.26,.329,.035,.035,.012,0x58436a);
  return v.build();
}

// Where guests stop to chat (rules/meadow-chat.js), dressed as each cocoa tier
// opens it: a standing table by the benches, a lantern with hay bales to perch
// on, and an iron brazier. Then the comforts bought for the meadow
// (MEADOW_COMFORTS): bunting round the edge, blankets on the benches and bales,
// souvenir mugs under the awning, a dance floor with a gramophone, and Sandy's
// trolley. The brazier's flames and the gramophone's notes are returned to animate.
const TARTAN = [0x7a2a3a, 0x3a5a4a, 0xc9a24e], BRASS_RAIL = 0xc39b61;
function blanket(v, x, y, z, w, d, hang = 0) {
  v.block(x, y, z, w, .03, d, TARTAN[0]);
  for (const k of [-.3, .3]) { v.block(x + k * w, y + .005, z, .05, .03, d + .01, TARTAN[1]); v.block(x, y + .006, z + k * d, w + .01, .03, .04, TARTAN[2]); }
  if (hang) v.block(x, y - hang, z + d / 2, w, hang, .03, TARTAN[0]);
}
export function chatDressing(level, comforts = []) {
  const v = new Voxels(), r = seeded(733), iron = 0x2b2630, oak = 0x6a442e, has = (id) => comforts.includes(id);
  const [benches, lantern, brazier, floor] = CHAT_SPOTS.map((p) => [p.x, p.z]);
  if (level >= 1) {
    const [x, z] = benches;
    for (const [dx, dz] of [[-.22, 0], [.22, 0], [0, -.22], [0, .22]]) v.block(x + dx, 0, z + dz, dx ? .34 : .08, .05, dz ? .34 : .08, iron);
    v.block(x, .05, z, .1, .95, .1, iron); v.block(x, 1, z, .62, .06, .5, oak); v.block(x, 1, z, .5, .06, .62, oak); v.block(x, 1.06, z, .56, .02, .56, 0x8a5e3c);
    v.block(x - .12, 1.08, z + .06, .12, .14, .12, 0xd8c6a0); v.block(x - .12, 1.22, z + .06, .04, .05, .04, 0xffc56e, true);
    v.block(x + .14, 1.08, z - .08, .11, .12, .11, 0x7a3a2c); v.block(x + .14, 1.2, z - .08, .09, .015, .09, 0x4a2a1e);
  }
  const bales = level >= 2 ? [[lantern[0] + 1.4, lantern[1], .45, .8], [lantern[0] - 1.6, lantern[1] - 2, .8, .45]] : [];
  if (level >= 2) {
    lanternPost(v, ...lantern, [], false);
    // Hay bales to perch on, clear of every walk to and from the ring.
    for (const [bx, bz, w, d] of bales) { v.block(bx, 0, bz, w, .38, d, vary(0xc9a24e, .08, r)); for (let i = -1; i <= 1; i++) v.block(bx + (w > d ? i * .26 : 0), .38, bz + (w > d ? 0 : i * .26), w > d ? .06 : w + .02, .02, w > d ? d + .02 : .06, 0x8a6a2a); }
  }
  const flames = new Voxels();
  if (level >= 3) {
    const [x, z] = brazier;
    for (const a of [0, 2.1, 4.2]) v.block(x + Math.cos(a) * .26, 0, z + Math.sin(a) * .26, .07, .62, .07, iron);
    v.block(x, .6, z, .5, .12, .5, iron); v.block(x, .72, z, .62, .2, .62, iron); v.block(x, .74, z, .5, .2, .5, 0x1a1418);
    for (let i = 0; i < 7; i++) v.block(x + (r() - .5) * .38, .9, z + (r() - .5) * .38, .1, .06, .1, [0xff7a2a, 0xffb84a, 0xc8401e][i % 3], true);
    for (const [dx, dz, h, c] of [[0, 0, .42, 0xffb44a], [-.1, .06, .3, 0xff8a2e], [.1, -.05, .34, 0xff9a3a], [.02, -.1, .24, 0xffe08a]]) flames.block(dx, 0, dz, .12, h, .12, c, true);
  }
  if (has("bunting")) {
    // Strung between the lantern posts round the meadow's edge (see buildLand), sagging a little.
    const f = 24.6 + DROP + .5;
    for (const [a, b] of [[[41, f], [47, f]], [[47, f], [53.4, f]], [[43, 3.2], [49, 3.2]], [[53.1, 16], [53.4, f]]]) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.round(len / .14);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = 2.2 - Math.sin(Math.PI * t) * .45;
        v.block(x, y, z, .03, .03, .03, 0x2a2228);
        if (i % 4 === 2) v.block(x, y - .1, z, .09, .1, .09, [0xffd28b, 0xcba2ed, 0xff9a5a, 0x9fe0c0][(i / 4 | 0) % 4], true);
      }
    }
  }
  if (has("blankets")) {
    for (const x of [42, 44]) { blanket(v, x + .15, .62, 21.5, .8, .42, .32); v.block(x - .6, .62, 21.5, .3, .12, .28, 0xd8b46a); }
    for (const [bx, bz, w, d] of bales) blanket(v, bx, .4, bz, w - .05, d - .1);
  }
  if (has("mugs") && level >= 1) {
    // Hung from the beam behind the awning, at the end of the counter away from Sandy.
    const front = MEADOW.stand[1] + .8, x0 = MEADOW.stand[0] - (level >= 3 ? 2.6 : 2.1);
    for (let i = 0; i < 5; i++) {
      const x = x0 + i * .26, y = 2.78 - (i % 2) * .08;
      v.block(x, y + .14, front, .012, 3.46 - y - .14, .012, 0x3a3030);
      v.block(x, y, front, .13, .14, .13, [0xe8dcc4, 0x7a3a5a, 0x3a5a6a, 0xd88a3a, 0x5a3a7a][i]); v.block(x + .085, y + .03, front, .04, .08, .03, [0xe8dcc4, 0x7a3a5a, 0x3a5a6a, 0xd88a3a, 0x5a3a7a][i]);
      for (const d of [-.025, .025]) v.block(x + d, y + .08, front + .066, .02, .02, .005, 0x1e1a22);
    }
  }
  // The dance floor (handover 65): a low round dais of cream and plum boards
  // edged in brass, which reads from the farm's camera; a ring of bulbs that
  // chase round its edge; a maypole of festoon lights under a turning mirror
  // ball; and a big brass gramophone at its back edge. Notes rise from the horn.
  const notes = [], chase = [], spin = [];
  if (has("dancefloor")) {
    const [x, z] = floor, R = 1.5;
    for (let dz = -R - .12; dz <= R + .12 + 1e-9; dz += .12) { const half = Math.sqrt(Math.max(0, (R + .12) ** 2 - dz ** 2)); if (half > .05) v.block(x, 0, z + dz, half * 2, .07, .12, 0x3b2620); }
    for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
      const cx = x + (i + .5) * .29, cz = z + (j + .5) * .29;
      if (Math.hypot(cx - x, cz - z) <= R - .1) v.block(cx, .07, cz, .28, .025, .28, (i + j) & 1 ? 0x4a2446 : 0xe9d9b8);
    }
    for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; v.block(x + Math.cos(a) * (R + .03), .07, z + Math.sin(a) * (R + .03), .2, .035, .2, BRASS_RAIL); }
    const ring = [new Voxels(), new Voxels()];
    for (let k = 0; k < 24; k++) { const a = (k + .5) / 24 * Math.PI * 2; ring[k % 2].block(x + Math.cos(a) * (R + .05), .105, z + Math.sin(a) * (R + .05), .09, .05, .09, k % 2 ? 0xcba2ed : 0xffc46b, true); }
    for (const r of ring) chase.push(r.build({ shadows: false }));
    // The maypole: an iron pole, and ten strands of bulbs sagging out and down from its top.
    v.block(x, .07, z, .2, .06, .2, iron); v.block(x, .13, z, .07, 3.25, .07, iron); v.block(x, 3.32, z, .14, .05, .14, BRASS_RAIL);
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2 + .3, steps = 16;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, rr = .08 + t * 1.78, y = 3.3 - t * .95 - Math.sin(Math.PI * t) * .28;
        v.block(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, .03, .03, .03, 0x2a2228);
        if (i % 3 === 0) v.block(x + Math.cos(a) * rr, y - .09, z + Math.sin(a) * rr, .08, .09, .08, [0xffd28b, 0xcba2ed, 0xff9a5a, 0x9fe0c0][(k + i / 3) % 4], true);
      }
    }
    // A mirror ball that turns at the top of the pole.
    const ball = new Voxels();
    for (let la = -2; la <= 2; la++) for (let lo = 0; lo < 10; lo++) {
      const phi = la / 2.6 * Math.PI / 2, th = lo / 10 * Math.PI * 2, rr = .17 * Math.cos(phi);
      ball.block(Math.cos(th) * rr, Math.sin(phi) * .17, Math.sin(th) * rr, .065, .065, .065, (la + lo) % 4 === 0 ? 0xf2f6ff : (la + lo) % 2 ? 0x9aa6c0 : 0xc8d2e6, (la + lo) % 7 === 0);
    }
    const mirror = ball.build({ shadows: false }); mirror.position.set(x, 3.08, z); spin.push(mirror);
    // The gramophone on a little round table, its big brass horn turned to the floor.
    const gx = x + 1.05, gz = z - 1.45;
    v.block(gx, 0, gz, .1, .62, .1, 0x3b2620); v.block(gx, 0, gz, .34, .04, .34, 0x3b2620);
    v.block(gx, .62, gz, .5, .05, .5, 0x553829); v.block(gx, .67, gz, .36, .18, .34, 0x4a2e1c); v.block(gx, .85, gz, .3, .02, .3, 0x141014); v.block(gx, .87, gz, .06, .02, .06, 0xd8b06a);
    v.block(gx + .11, .89, gz + .02, .03, .03, .2, BRASS_RAIL);
    for (let i = 0; i < 8; i++) { const size = .05 + i * .065, d = i * .085; v.block(gx - .04 - d * .9, .92 + d * .95, gz + d * .25, size * .55, size, size, i >= 6 ? 0xe2bd6e : BRASS_RAIL); }
    v.block(gx - .04 - 7 * .085 * .9 - .02, .92 + 7 * .085 * .95, gz + 7 * .085 * .25, .05, .3, .3, 0x2a1a12);
    for (let i = 0; i < 5; i++) { const n = new Voxels(); n.block(0, 0, 0, .12, .1, .03, 0xffe0a0, true); n.block(.05, .05, 0, .025, .2, .025, 0xffe0a0, true); const g = n.build(); g.userData.base = [gx - .7, 1.65, gz + .15]; g.userData.phase = i / 5; notes.push(g); }
  }
  if (has("trolley")) {
    const x = 45.3, z = 24.4;
    for (const dx of [-.32, .32]) for (const dz of [-.26, .26]) v.block(x + dx, 0, z + dz, .2, .2, .05, 0x1e1a22);
    v.block(x, .14, z, .9, .1, .5, oak); v.block(x, .24, z, .86, .3, .46, 0x553829); v.block(x, .54, z, .92, .05, .52, 0x8a5e3c);
    v.block(x + .5, .5, z, .06, .4, .4, BRASS_RAIL);
    v.block(x - .15, .59, z, .3, .38, .3, 0xb67745); v.block(x - .15, .97, z, .22, .05, .22, 0xc39b61); v.block(x - .15, .64, z + .16, .05, .05, .05, 0xc39b61);
    for (let i = 0; i < 3; i++) v.block(x + .15 + i * .09 - .09, .59, z + .1 - (i % 2) * .16, .08, .1, .08, 0xe8dcc4);
    // A striped canopy on two brass poles, with a scalloped fringe and a lantern, so it reads from afar.
    for (const dx of [-.42, .42]) v.block(x + dx, .54, z - .2, .04, 1.05, .04, BRASS_RAIL);
    for (let i = 0; i < 6; i++) v.block(x - .45 + .09 + i * .155, 1.58, z - .02, .155, .05, .62, i % 2 ? 0xe8dcc4 : 0x7a3a5a);
    for (let i = 0; i < 6; i++) v.block(x - .45 + .09 + i * .155, 1.5, z + .3, .1, .08, .03, i % 2 ? 0xe8dcc4 : 0x7a3a5a);
    v.block(x, 1.3, z + .05, .03, .2, .03, 0x2a2228); v.block(x, 1.16, z + .05, .1, .14, .1, 0xffc46b, true); v.block(x, 1.3, z + .05, .13, .03, .13, 0x2a2228);
  }
  const group = v.build(), fire = flames.build();
  if (level >= 3) { fire.position.set(brazier[0], .92, brazier[1]); group.add(fire); }
  for (const n of [...notes, ...chase, ...spin]) group.add(n);
  return { group, flames: level >= 3 ? fire : null, notes, chase, spin };
}
// Open a connection through the old fence/trees without changing world.js.
// Compact positive, nonzero instances in place; keep the shared geometry alive.
const clearRegions = [[39, 10.7, 57, 34 + DROP], [38.4, 5.8, 43.4, 10.7], [35.3, 24.7 + DROP, 40.3, 29.7 + DROP], [34, 22.6 + DROP, 42, 25.3 + DROP]];
export function openMeadowEdge(world) {
  const matrix = new THREE.Matrix4(), colour = new THREE.Color(); let removed = 0;
  const batches = []; world.traverse(m => { if (m.isInstancedMesh) batches.push(m); });
  for (const source of batches) {
    let write = 0; const original = source.count;
    for (let i = 0; i < original; i++) {
      source.getMatrixAt(i, matrix); const a = matrix.elements, x = a[12], z = a[14], w = Math.abs(a[0]), d = Math.abs(a[10]), top = a[13] + Math.abs(a[5]) / 2;
      const clear = top > 0 && clearRegions.some(([x0, z0, x1, z1]) => x + w / 2 > x0 && x - w / 2 < x1 && z + d / 2 > z0 && z - d / 2 < z1);
      if (clear) { removed++; continue; }
      source.getColorAt(i, colour); source.setMatrixAt(write, matrix); source.setColorAt(write, colour); write++;
    }
    source.count = write; source.instanceMatrix.needsUpdate = true;
    if (source.instanceColor) source.instanceColor.needsUpdate = true;
    source.computeBoundingBox(); source.computeBoundingSphere();
  }
  return removed;
}

// Signs use six face materials, whereas voxel batches use a single material.
// Dispose owned buffers/materials, retaining the global shared voxel cube.
function disposeObject(object) {
  object.traverse((m) => {
    if (m.geometry && !m.isInstancedMesh) m.geometry.dispose();
    if (m.isInstancedMesh) m.dispose();
    for (const material of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      if (material.userData.sharedCocoa) continue;
      if (material.map?.isTexture) material.map.dispose();
      material.dispose();
    }
  });
}

export function createFestivalWorld({ scene, state, world, signBoard, createCashier }) {
  const root = new THREE.Group(); scene.add(root);
  let builtLand = false, tier = -1, booth = null, cups = [], specials = [], pickables = [], marker = null, courier = null, sandy = null, barista = null, crate = null, chatProps = null, dressed = "";
  const makeHit = (x, y, z, w, h, d, type) => { const hit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(x, y, z); hit.userData = { type }; root.add(hit); pickables.push(hit); };
  const preview = new Voxels();
  // By the road out, where the land it speaks of begins.
  for (const x of [37.85, 39.15]) { preview.block(x, 0, 12.75, .13, 1.95, .13, 0x5a3a26); preview.block(x, 1.95, 12.75, .2, .07, .2, 0x7a5236); preview.block(x, 0, 12.75, .3, .1, .3, 0x5e5564); }
  marker = preview.build(); const forSale = signBoard("The Far Meadow", "land for sale", 1.75); forSale.position.set(38.5, 1.42, 12.86); marker.add(forSale); root.add(marker);
  makeHit(38.5, 1.2, 12.8, 2.8, 2.4, .6, "meadow-land");
  function buildLand() {
    builtLand = true; openMeadowEdge(world.group); root.remove(marker); disposeObject(marker);
    pickables.forEach((h) => { root.remove(h); h.geometry.dispose(); h.material.dispose(); }); pickables = [];
    // Rebuild once from the original farm generator: one palette, height and
    // cobble seed across the old boundary. No overlaid connector or seam.
    const ground = yardGround({ width: MEADOW.width });
    world.group.remove(world.ground); world.ground.geometry.dispose(); world.ground.material.dispose();
    world.ground = ground; world.group.add(ground);
    const v = new Voxels(), r = seeded(819);
    const f = 24.6 + DROP;                                                       // the farm's front fence line
    fenceRun(v, r, 35.6, f, 53.6, f);
    fenceRun(v, r, 53.6, 2.9, 53.6, f, (x, z) => z > 5.1 && z < 8.1);
    fenceRun(v, r, 40, 2.9, 53.6, 2.9);
    // Same pickets, post caps, lanterns, tree crowns and leaf colours as the farm. The village road's own lamps light
    // the north-east corner (farm-village-gate.js), and nothing tall stands before its gate.
    for (const [x, z] of [[41, f + .5], [47, f + .5], [53.4, f + .5], [53.1, 16], [43, 3.2], [49, 3.2]]) lanternPost(v, x, z, [], false);
    for (const [x, z, size, kind] of [[44.4, .6, 1, 2], [49, .8, 1.1, 0], [52.6, .2, 1, 1], [57.6, -.2, 1, 2], [60.6, 2.4, 1.05, 0], [55.8, 21.8 + DROP, 1, 1]]) tree(v, r, x, z, size, kind);
    // A hedge along its front like the farm's own, garlands on the pickets, and drifts of flowers on the grass.
    undergrowth(v, r, { x0: 35.8, x1: 54.4, z0: f + .9, z1: f + 3.6 }, () => false, { bushes: 1.7, tufts: 1.1 });
    for (const x of [38.4, 43.8, 50.4]) garland(v, r, x, f + .06, x + 2.2, f + .06, .98, .95);
    for (const [x, z, ramp, reach] of [[45.7, 9.4, "azure", .8], [50.4, 9.8, "rose", .8], [40.9, 9.8, "gold", .7], [52.2, 25.6, "violet", .9], [40.6, 25.8, "rose", .8], [51.8, 14.2, "cream", .7], [41.3, 17.6, "azure", .7]])
      for (let i = 0; i < 8; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * reach; v.plant(i % 4 === 3 ? "tuft" : i % 2 ? "peony" : "star", x + Math.cos(a) * d * 1.3, z + Math.sin(a) * d * .8, { size: .72 + r() * .35, shape: (r() * 3) | 0, turn: r() * 6.28, ramp: i % 4 === 3 ? "green" : ramp, light: .5 + r() * .2 }); }
    for (const x of [42, 44]) plankBench(v, x, 21.5, { long: 1.8, wood: 0x8a5a38, high: .52, cushion: 0x7a3f6a, r });
    root.add(v.build());
    makeHit(47, 1.4, 17.9, 5.5, 3, 4, "cocoa-stand");
  }
  function sync() {
    if (state.festival.meadow && !builtLand) buildLand();
    if (!builtLand) return;
    if (state.festival.cocoa.barista && !barista) { barista=ghostBarista();barista.position.set(46.8,1.55,17.45);root.add(barista); }
    if (state.festival.cocoa.bulkCourier && !crate) { crate=courierCrate();crate.position.set(43.7,0,20.1);root.add(crate); }
    if(barista)barista.visible=!!state.festival.cocoa.barista;
    if(crate)crate.visible=!!state.festival.cocoa.bulkCourier;
    const comforts = state.festival.comforts ?? [], key = state.festival.cocoa.level + ":" + comforts.join(",");
    if (key !== dressed) {
      dressed = key;
      if (chatProps) { root.remove(chatProps.group); disposeObject(chatProps.group); }
      chatProps = chatDressing(state.festival.cocoa.level, comforts); root.add(chatProps.group);
    }
    if (tier === state.festival.cocoa.level) return;
    tier = state.festival.cocoa.level;
    if (booth) { pickables = pickables.filter(p => !p.userData.festivalRoof); root.remove(booth); disposeObject(booth); }
    booth = tier ? cocoaKiosk(tier) : new THREE.Group(); cups = []; specials = [];
    if (!tier) {
      const stake = new Voxels(); for (const x of [-2, 2]) stake.block(x, 0, 0, .14, .6, .14, 0x7a5236); booth.add(stake.build());
      const sign = signBoard("Cocoa stand", "build a warm welcome here", 3); sign.position.set(0, 1.3, .5); booth.add(sign);
    } else {
      const label = signBoard("Haunted Cocoa", "Sandy’s cocoa & s’mores", 3.4); label.position.set(0, 4.24, .92); label.userData = { type: "cocoa-stand", festivalRoof: true }; booth.add(label); pickables.push(label);
      for (let i = 0; i < 3; i++) {
        const cup = takeawayCup("cocoa"); cup.position.set(-2.05 + i * .24, 1.55, 1.05); booth.add(cup); cups.push(cup);
      }
    }
    if (tier && !sandy && createCashier) { sandy = createCashier(); sandy.group.position.set(48.1, 1.55, 19.35); root.add(sandy.group); }
    for (const [id, needed, x, z=1.16] of [["flake", 2, -.65], ["deluxe", 2, -1.15], ["midnight", 3, -.15], ["smores", 3, .45], ["ghost-wafer", 4, -2.7], ["caramel-flake", 4, 2.75], ["smores-platter", 5, 2.6,.45]]) if (tier >= needed) {
      const prop = cocoaProp(id); prop.position.set(x, 1.55, z); booth.add(prop); specials.push({ prop, id });
    }
    booth.position.set(...[MEADOW.stand[0], 0, MEADOW.stand[1]]); root.add(booth);
  }
  const steamGeo = new THREE.BufferGeometry(), steam = new Float32Array(8 * 3);
  steamGeo.setAttribute("position", new THREE.BufferAttribute(steam, 3));
  const wisps = new THREE.Points(steamGeo, new THREE.PointsMaterial({ color: 0xe9d8c7, size: .1, transparent: true, opacity: .38, depthWrite: false, toneMapped: false })); root.add(wisps);
  sync();
  return { get pickables() { return pickables; }, get status() { return { cashier: !!sandy, ready: sandy?.ready ?? false, frame: sandy?.group.userData.frame ?? null, tier, barista: !!barista?.visible, bulkCrate: !!crate?.visible, displayed: specials.filter(p => p.prop.visible).map(p => p.id) }; }, sync,
    tick(time) {
      // The courier is a moth (moth.js): it flutters about the booth and rests on the free end of Sandy's counter.
      if (state.festival.cocoa.courier && !courier) {
        const [x, z] = MEADOW.stand;
        courier = createMoth({ home: [x, 3.4, z + 2.1], perch: [x + 2.25, 1.65, z + 1.15] }); root.add(courier.group);
      }
      courier?.tick(time);
      sync(); const c = state.festival.cocoa;
      if (sandy) { sandy.group.visible = c.level > 0; sandy.tick(time, c.level, state.visitors.some(v => v.festival?.phase === "serving" || v.social?.phase === "cocoa-serving") || state.time - c.lastSaleAt < 1.1); }
      // The dance floor's edge bulbs chase round (two sets in turn) and the mirror ball turns.
      if (chatProps?.chase?.length) { const on = Math.floor(time * 2.5) % 2; chatProps.chase.forEach((g, i) => { g.visible = i === on; }); }
      for (const g of chatProps?.spin ?? []) g.rotation.y = time * .9;
      for (const n of chatProps?.notes ?? []) { const t = (time * .45 + n.userData.phase) % 1, [x, y, z] = n.userData.base; n.position.set(x - t * .5 + Math.sin(t * 9) * .08, y + t * 1.1, z); n.scale.setScalar(Math.sin(t * Math.PI) * 1.2 + .01); }
      if (barista) {barista.position.y=1.55+Math.sin(time*2)*.05;barista.rotation.y=Math.sin(time*.8)*.1;}
      if (chatProps?.flames) { const f = chatProps.flames; f.scale.set(1 + Math.sin(time * 9) * .08, .85 + Math.abs(Math.sin(time * 7.3)) * .35 + Math.sin(time * 13) * .05, 1 + Math.cos(time * 8) * .08); f.rotation.y = time * .7; } cups.forEach((m, i) => m.visible = c.stock > i); specials.forEach(({ prop, id }) => prop.visible = c.extras[id].stock > 0); wisps.visible = !!c.level && c.open && (c.stock > 0 || ["flake", "deluxe", "midnight", "ghost-wafer", "caramel-flake"].some(id => c.extras[id].stock > 0));
      for (let i = 0; i < 8; i++) { const t = (time * .35 + i / 8) % 1; steam[i * 3] = 45.9 + Math.sin(t * 7 + i) * .14; steam[i * 3 + 1] = 2.7 + t * 1.4; steam[i * 3 + 2] = 18.6 + Math.cos(t * 6 + i) * .12; }
      steamGeo.attributes.position.needsUpdate = true;
    },
  };
}
