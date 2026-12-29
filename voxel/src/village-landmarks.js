// What a story step looks like in the world, chosen from what its name says it is. Each stands on a small ring of worn
// flags so it reads as placed there, its front towards +z, and none is over a metre and a half: it never hides a door.
// Sizes are design units.
import { seeded, vary } from "./voxels.js";
import { strut } from "./village-roofs.js";
import { hang, valance, GILT } from "./village-canvas.js";
import { C, shade, lantern, mothRelief, pumpkin, jackOLantern } from "./village-models.js";
import { tableCloth, candle } from "./village-furniture.js";

const TAU = Math.PI * 2, pick = (list, r) => list[(r() * list.length) | 0];
const board = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);
const OAK = 0x5a3d30, DEEP = 0x3c2a2c, IRON = 0x2b2630, BRASS = 0xc9973f, FLAG = [0x8a8494, 0x7b7486, 0x968f9c], STRAW = [0xc9a45a, 0xb8914a, 0xd8b76c];
const KINDS = [[/bell/i, "bell"], [/banner|curtain|pattern|thread|coat|keepsake/i, "banner"], [/table|supper|seat|guest|card|cook|basket|flavour|menu/i, "table"], [/frame|window|collection|object|constellation|inscription/i, "frame"], [/scarecrow|watcher|rhyme/i, "scarecrow"], [/gate|door|knock|invit|walk/i, "gate"], [/stone|brace|bridge|anchor|stepping|route/i, "cairn"], [/lantern|light|programme|stage|cue|sequence|performance|night|promise/i, "lanterns"], [/page|read|mark|recipe|leaf|study|listen|examine|find/i, "lectern"]];
export const landmarkKind = (activity) => KINDS.find(([re]) => re.test(activity.name))?.[1] ?? (activity.type === "puzzle" ? "lanterns" : activity.type === "restore" ? "cairn" : "lectern");
const flags = (f, r) => { f.block(0, 0, 0, .8, .03, .8, 0x4b4453); for (let i = 0; i < 9; i++) { const a = (i + r() * .3) / 9 * TAU; board(f, Math.sin(a) * .52, .035, Math.cos(a) * .52, .36, .07, .34, vary(pick(FLAG, r), .1, r), { yaw: a + (r() - .5) * .2 }); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5; board(f, Math.sin(a) * .2, .04, Math.cos(a) * .2, .34, .07, .34, vary(pick(FLAG, r), .1, r), { yaw: a }); } };
const gem = (f, x, y, z, k, c) => { for (const yaw of [0, TAU / 6, TAU / 3]) f.slab?.(x, y, z, .16 * k, .34 * k, .09 * k, shade(c, yaw ? yaw > 1.2 ? .55 : .8 : 1.1), { yaw, glow: true }); for (const s of [-1, 1]) f.block(x, y + s * .2 * k - .03 * k, z, .08 * k, .07 * k, .08 * k, shade(c, 1.2), true); };

const BUILD = {
  // A bell in a little roofed frame, its rope tied back.
  bell(f, r) {
    for (const s of [-1, 1]) { strut(f, [s * .48, .04, 0], [s * .4, 1.18, 0], .11, OAK); strut(f, [s * .47, .3, 0], [s * .47, .06, .26], .07, DEEP); strut(f, [s * .47, .3, 0], [s * .47, .06, -.26], .07, DEEP); strut(f, [s * .42, .92, 0], [s * .18, 1.13, 0], .06, DEEP); }
    strut(f, [-.56, 1.17, 0], [.56, 1.17, 0], .12, OAK); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) board(f, -.5 + i * .25, 1.3 + k * .09 - .02, s * (.2 - k * .12), .235, .035, .19, vary(pick([0x5a4a72, 0x67557f, 0x4d3f63], r), .08, r), { pitch: s * .62 }); board(f, 0, 1.44, 0, 1.28, .05, .08, 0x3c3150);
    for (const [w, y, h] of [[.13, 1.05, .07], [.22, .98, .09], [.28, .88, .12], [.33, .76, .13], [.42, .68, .07]]) for (const yaw of [0, TAU / 8]) board(f, 0, y, 0, w, h, w, vary(BRASS, .05, r), { yaw }); board(f, 0, .6, 0, .08, .1, .08, 0x6a4a24); strut(f, [.0, .58, 0], [.36, .4, .06], .025, 0xd8bd84); f.block(0, 1.08, 0, .05, .1, .05, IRON);
  },
  // An embroidered cloth on two gilt-headed poles.
  banner(f, r) {
    for (const s of [-1, 1]) { strut(f, [s * .52, .04, 0], [s * .5, 1.42, 0], .075, DEEP); board(f, s * .5, 1.47, 0, .12, .12, .12, GILT, { roll: TAU / 8 }); } strut(f, [-.6, 1.34, 0], [.6, 1.34, 0], .06, DEEP); const c = pick([0x7a2a52, 0x4b3478, 0x7d2b33], r);
    for (let i = 0; i < 6; i++) { const a = -.45 + i * .15, b = a + .15, z = (q) => .03 + Math.sin(q * 17) * .025; hang(f, [[a, .42 + Math.abs(a + .075) * .2, z(a) + .05, .7], [b, .42 + Math.abs(b - .075) * .2, z(b) + .05, .7], [b, 1.33, z(b)], [a, 1.33, z(a)]], shade(c, i % 2 ? 1.06 : .92), { thin: .3 }); }
    for (const y of [.62, 1.24]) board(f, 0, y, .075, .9, .035, .02, GILT); mothRelief(f, 0, .74, .1, .46); for (let i = 0; i < 6; i++) board(f, -.375 + i * .15, .38, .08, .05, .1, .05, GILT);
  },
  // A small table laid for company.
  table(f, r) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) strut(f, [x * .4, .04, z * .26], [x * .34, .62, z * .2], .08, DEEP); board(f, 0, .64, 0, 1.0, .06, .68, OAK); tableCloth(f, { y: .67, w: .94, d: .62, drop: .24, colour: 0xe0d2bb, hem: 0x8a2f52 }); board(f, 0, .69, 0, .26, .015, .64, 0x7a2a52);
    for (const s of [-1, 1]) { for (const yaw of [0, TAU / 8]) board(f, s * .3, .7, .08, .2, .025, .2, 0xf2eadb, { yaw }); board(f, s * .3, .73, .08, .11, .05, .11, s > 0 ? 0xb5613a : 0xd0a24a, { yaw: .6 }); board(f, s * .45, .7, .1, .02, .015, .16, BRASS); for (const yaw of [0, TAU / 8]) board(f, s * .2, .77, -.17, .07, .13, .07, 0x8a4a6e, { yaw }); }
    candle(f, 0, .69, -.1, .2, 1.4); pumpkin(f, 0, .16, .2, r, "white", .69);
  },
  // An easel with a night sky in a gilt frame.
  frame(f, r) {
    for (const s of [-1, 1]) strut(f, [s * .4, .04, .22], [s * .07, 1.46, -.06], .06, OAK); strut(f, [0, .04, -.42], [0, 1.4, -.08], .06, OAK); strut(f, [-.42, .42, .17], [.42, .42, .17], .07, OAK, .12); const lean = { pitch: -.2 }, Y = 1.0, P = (u, v, out) => [u, .47 + v * Math.cos(.2), .17 - v * Math.sin(.2) + out];
    { const [x, y, z] = P(0, .37, .0); board(f, x, y, z, .8, .72, .03, 0x261d3a, lean); } for (const s of [-1, 1]) { const [x, y, z] = P(s * .42, .37, .02); board(f, x, y, z, .09, .84, .07, GILT, lean); board(f, x - s * .055, y, z + .012, .03, .72, .06, shade(GILT, .66), lean); } for (const v of [-.02, .76]) { const [x, y, z] = P(0, v, .02); board(f, x, y, z, .93, .09, .07, GILT, lean); }
    for (const [u, v, w, h, c] of [[0, .1, .8, .2, 0x3a3158], [-.18, .22, .5, .14, 0x4b3c6b], [.2, .25, .36, .1, 0x5b4678]]) { const [x, y, z] = P(u, v + .02, .02); board(f, x, y, z, w * .94, h, .012, c, lean); }
    { const [x, y, z] = P(.17, .55, .03); for (const roll of [0, TAU / 8]) f.slab?.(x, y, z, .15, .15, .02, 0xd8cfa8, { ...lean, roll, glow: true }); } for (let i = 0; i < 9; i++) { const [x, y, z] = P((r() - .5) * .66, .36 + r() * .32, .026); f.slab?.(x, y, z, .022, .022, .012, 0xb9b0e8, { ...lean, glow: true }); } board(f, .3, .5, .24, .2, .03, .13, OAK, { yaw: .3 }); for (const [x, c] of [[.25, 0xb5333f], [.31, 0xd0a24a], [.36, 0x4f7f9a]]) f.block(x, .51, .24, .04, .02, .04, c);
  },
  // A knee-high scarecrow, cousin to the Acre's three.
  scarecrow(f, r) {
    strut(f, [0, .03, -.03], [.02, 1.1, -.02], .07, OAK); strut(f, [-.52, .84, 0], [.52, .9, 0], .055, OAK); board(f, 0, .7, 0, .34, .4, .2, 0x7a4a34); for (const s of [-1, 1]) { hang(f, [[s * .34, .3, .16, 1], [s * .05, .28, .18, 1], [s * .04, .86, .12], [s * .22, .88, .12]], 0x8a5a2e, { thin: 0 }); hang(f, [[s * .34, .3, -.16, 1], [s * .02, .28, -.18, 1], [s * .02, .86, -.12], [s * .22, .88, -.12]], 0x754a28, { thin: 0 }); strut(f, [s * .16, .86, 0], [s * .44, .88, 0], .15, 0x8a5a2e); for (let i = 0; i < 5; i++) strut(f, [s * .44, .88, 0], [s * (.56 + r() * .08), .88 + (r() - .5) * .18, (r() - .5) * .14], .025, vary(pick(STRAW, r), .1, r)); }
    board(f, 0, .56, .12, .36, .05, .03, DEEP); board(f, .1, .72, .13, .1, .11, .02, 0xb06a3a, { roll: .2 }); jackOLantern(f, 0, 0, .42, r, 0, .92); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; board(f, Math.sin(a) * .2, 1.25, Math.cos(a) * .2, .16, .03, .22, vary(0x38293b, .06, r), { yaw: a, pitch: .16 }); } for (let k = 0; k < 3; k++) board(f, .01 * k * k, 1.29 + k * .08, 0, .24 - k * .07, .09, .24 - k * .07, 0x38293b, { yaw: k * .4 });
  },
  // Two small piers and an iron wicket, a light on each.
  gate(f, r) {
    for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) board(f, s * .5, .13 + k * .19, 0, .26 + (k === 0 ? .08 : 0), .185, .26 + (k === 0 ? .08 : 0), vary(pick(FLAG, r), .1, r), { yaw: (r() - .5) * .08 }); board(f, s * .5, 1.03, 0, .36, .06, .36, shade(FLAG[2], 1.1)); lantern(f, s * .5, 1.06, 0, .58); }
    const top = (t) => .74 + Math.sin(t * Math.PI) * .2; for (let i = 0; i < 7; i++) { const t = (i + .5) / 7, x = -.34 + t * .68; f.block(x, .1, 0, .03, top(t) - .06, .03, IRON); board(f, x, top(t) + .06, 0, .05, .07, .05, GILT, { roll: TAU / 8 }); } for (let i = 0; i < 8; i++) strut(f, [-.36 + i * .09, top(i / 8), 0], [-.36 + (i + 1) * .09, top((i + 1) / 8), 0], .035, IRON); for (const y of [.18, .5]) f.block(0, y, 0, .74, .035, .035, IRON); board(f, .24, .56, .03, .09, .11, .04, GILT);
  },
  // Stones balanced one on another, a moonstone set on top.
  cairn(f, r) {
    let x = 0, z = 0, y = .05; for (const [w, h] of [[.66, .24], [.54, .2], [.42, .18], [.32, .14], [.2, .1]]) { for (let i = 0; i < 2; i++) board(f, x + (r() - .5) * .04, y + h / 2, z + (r() - .5) * .04, w * (1 - i * .08), h * (1 - i * .16), w * (.8 + i * .12), vary(pick(FLAG, r), .12, r), { yaw: r() * TAU, roll: (r() - .5) * .14, pitch: (r() - .5) * .14 }); y += h * .94; x += (r() - .5) * .07; z += (r() - .5) * .06; } gem(f, x, y + .16, z, 1, 0xa98be6);
    for (const [a, d, w] of [[.6, .5, .24], [2.4, .48, .2], [4.4, .52, .27]]) board(f, Math.sin(a) * d, .1, Math.cos(a) * d, w, .16, w * .8, vary(pick(FLAG, r), .12, r), { yaw: a, roll: .1 }); for (let i = 0; i < 6; i++) { const a = r() * TAU; board(f, Math.sin(a) * .42, .08, Math.cos(a) * .42, .09, .05, .09, vary(0x5d6b46, .14, r), { yaw: a }); }
  },
  // Three lanterns of different heights on a sawn stump.
  lanterns(f, r) {
    for (const yaw of [0, TAU / 8]) { board(f, 0, .15, 0, .62, .24, .62, vary(0x54402f, .06, r), { yaw }); board(f, 0, .28, 0, .58, .03, .58, 0xb08a5a, { yaw }); } board(f, 0, .297, 0, .3, .01, .3, 0x8f6a42, { yaw: .4 });
    lantern(f, -.06, .29, -.1, 1.15); lantern(f, .24, .29, .16, .8); lantern(f, -.46, .06, .34, .9); f.block(.5, .06, -.12, .05, .9, .05, IRON); strut(f, [.5, .94, -.12], [.26, 1.12, -.12], .04, IRON); f.block(.26, 1.02, -.12, .02, .1, .02, IRON); lantern(f, .26, .64, -.12, .62);
  },
  // An open book on a carved stand, a ribbon marking the place and a candle to read by.
  lectern(f, r) {
    for (const yaw of [0, TAU / 8]) { board(f, 0, .08, 0, .42, .08, .42, DEEP, { yaw }); board(f, 0, .16, 0, .3, .08, .3, OAK, { yaw }); board(f, 0, .5, 0, .11, .62, .11, OAK, { yaw }); board(f, 0, .5, 0, .17, .06, .17, GILT, { yaw }); board(f, 0, .8, 0, .2, .06, .2, DEEP, { yaw }); } const t = .5, P = (v, up) => [.94 + v * Math.sin(-t) + up * Math.cos(t), v * Math.cos(t) + up * Math.sin(t)];
    { const [y, z] = P(0, 0); board(f, 0, y, z, .84, .05, .56, OAK, { pitch: t }); } { const [y, z] = P(.28, .035); board(f, 0, y, z, .84, .07, .05, DEEP, { pitch: t }); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const [y, z] = P(0, .045 + k * .014); board(f, s * (.175 - k * .008), y, z, .33 - k * .012, .014, .43 - k * .012, k === 2 ? 0xf0e4cb : 0xd9c8a6, { pitch: t, roll: s * .06 }); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const [y, z] = P(-.14 + i * .066, .092); board(f, s * .175, y + s * .0, z, .2 + r() * .06, .006, .016, i || s > 0 ? 0x6a5870 : 0x8a2f52, { pitch: t, roll: s * .06 }); }
    { const [y, z] = P(.2, .1); board(f, .02, y, z, .035, .01, .24, 0xa5304a, { pitch: t }); } candle(f, .52, .06, .3, .3, 1.5); candle(f, -.5, .06, .34, .18, 1.5); valance(f, r, { points: [[-.4, .9, .31], [-.13, .9, .31], [.13, .9, .31], [.4, .9, .31]], drop: .12, colours: [0x7a2a52, 0x8e3460], lit: .3 });
  },
};
export function buildLandmark(f, activity) { const r = seeded(911 + activity.id.length * 37 + activity.order * 101 + activity.x * 7 + activity.z * 13); flags(f, r); BUILD[landmarkKind(activity)](f, r); }
export const LANDMARK_KINDS = Object.freeze(Object.keys(BUILD));
export { gem };
