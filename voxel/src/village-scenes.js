// What each district keeps once its story is told (content/village-scenes.js says where): the Copse's ring of
// lantern-houses, Cinder's laid supper, the Moor's little theatre, the observatory's window thrown open, and Lantern
// Night's table on the Green. Each is built round its own middle, its front towards +z, in the village's own units.
import { seeded, vary } from "./voxels.js";
import { strut } from "./village-roofs.js";
import { hang, curtain, valance, GILT } from "./village-canvas.js";
import { C, shade, lantern, pumpkin, jackOLantern, flower, fern, mothRelief } from "./village-models.js";
import { turned, chair, plankBench, supperTable, festivalPole, lanternLine, paperLantern, PAPER } from "./village-furniture.js";
import { lettering, barber } from "./village-carnival.js";
import { GREAT_WINDOW } from "./village-observatory.js";
import { OBSERVATORY } from "./content/village-scenes.js";

const TAU = Math.PI * 2, pick = (list, r) => list[(r() * list.length) | 0];
const board = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);
const lit = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, glow: true }) : f.block(x, y - h / 2, z, w, h, d, c, true);

// ---- Every Window a Welcome: twelve little houses, a lamp in each ------------------------------------------------------
const WALLS = [0xd8c7a8, 0x8fa08a, 0xc08a76, 0x8a86ac, 0xcdb27e, 0x7f9aa6], ROOFS = [0x5a3f6e, 0x7a3440, 0x2f5560, 0x6a4a34];
// A house no bigger than a hatbox: its gable towards +z, a lit door-light and windows, a slate roof and a chimney.
export function lanternHouse(f, y, r, i = 0) {
  const w = .46, d = .52, h = .38, wall = WALLS[i % WALLS.length], roof = ROOFS[(i * 3 + 1) % ROOFS.length], oak = 0x4a3226, glow = 0xe2a24e, rise = .34;
  f.block(0, y - .07, 0, w + .2, .07, d + .2, oak); f.block(0, y, 0, w, h, d, wall); for (const s of [-1, 1]) for (const e of [-1, 1]) f.block(s * w / 2, y, e * d / 2, .05, h, .05, oak);
  for (const e of [-1, 1]) { for (let k = 0; k < 4; k++) f.block(0, y + h + k * rise / 4, e * (d / 2 - .02), w * (1 - (k + .2) / 4), rise / 4, .04, shade(wall, .95)); f.block(0, y + h - .03, e * d / 2, w + .04, .045, .05, oak); }
  // Lit all round, so every way you come from there is a window.
  for (const e of [-1, 1]) { for (const s of [-1, 1]) f.block(s * .11, y + .12, e * (d / 2 + .006), .13, .17, .02, glow, true); f.block(0, y + h + .06, e * (d / 2 + .004), .1, .11, .02, glow, true); f.block(0, y + .19, e * (d / 2 + .016), .37, .02, .02, oak); }
  for (const s of [-1, 1]) for (const z of [-.12, .12]) { f.block(s * (w / 2 + .006), y + .13, z, .02, .15, .12, glow, true); f.block(s * (w / 2 + .016), y + .195, z, .02, .02, .15, oak); }
  const pitch = Math.atan2(rise + .06, w / 2 + .11), long = Math.hypot(rise + .06, w / 2 + .11);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const t = (k + .5) / 4, x = s * (w / 2 + .11) * (1 - t), yy = y + h - .03 + (rise + .08) * t; board(f, x, yy, 0, long / 4 + .03, .05, d + .2, vary(roof, .1, r), { roll: -s * pitch }); }
  f.block(0, y + h + rise + .04, 0, .07, .05, d + .22, shade(roof, .7)); f.block(.12, y + h + .16, -.1, .09, .3, .09, 0x8a5a4a); f.block(.12, y + h + .45, -.1, .12, .035, .12, 0x6a4238);
}
function copse(f, r) {
  // Pebbles in rings round a moth laid in pale stone, petals of flowers between.
  for (const [R, n, c] of [[.95, 20, 0x8f8a96], [1.2, 26, 0xb6aea4], [1.98, 40, 0x7d7888], [2.2, 44, 0xa79f9a]]) for (let i = 0; i < n; i++) { const a = (i + r() * .3) / n * TAU; board(f, Math.sin(a) * R, .02, Math.cos(a) * R, TAU * R / n * .82, .045, .19, vary(c, .08, r), { yaw: a }); }
  const wing = [0xe6d9bd, 0xcdb98f, 0xf0e6cc], feather = (s, a, from, long, wide, c, up) => board(f, s * Math.cos(a) * (from + long / 2) + s * .05, .024 + up, .06 - Math.sin(a) * (from + long / 2), long, .04, wide, c, { yaw: s * a });
  for (const s of [-1, 1]) { [[.95, .62], [.62, .74], [.3, .7], [-.32, .5], [-.72, .54]].forEach(([a, long], i) => { feather(s, a, .02, long, .19, wing[i % 3], i * .003); feather(s, a, long - .06, .08, .17, 0x8a6a9a, .012 + i * .003); }); board(f, s * .33, .05, -.2, .13, .03, .13, 0x6a4a8a, { yaw: .7 }); }
  f.block(0, .012, .08, .1, .06, .56, 0x7a5a8a); f.block(0, .012, -.2, .13, .07, .13, 0x8a6a9a);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; for (let k = 0; k < 3; k++) { const q = 1.5 + k * .13, b = a + (r() - .5) * .22; flower(f, Math.sin(b) * q, Math.cos(b) * q, [0xf0dfa0, 0xb59ae0, 0xe89ab0, 0xf4eee0][(i + k) % 4], r, .62); } if (i % 2) fern(f, Math.sin(a + .2) * 1.62, Math.cos(a + .2) * 1.62, r, "green", .4); }
  // The houses on their posts, each looking in, no two the same height.
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) / 12 * TAU, x = Math.sin(a) * 2.8, z = Math.cos(a) * 2.8, g = turned(f, x, z, a + Math.PI, 0, true), high = 1.02 + [0, .24, .1, .34][i % 4], oak = vary(0x5c4030, .08, r);
    g.block(0, 0, 0, .3, .1, .3, C.stone[1]); g.block(0, .1, 0, .11, high - .14, .11, oak); for (const s of [-1, 1]) strut(g, [0, high - .34, 0], [s * .22, high - .08, 0], .05, shade(oak, .85)); lanternHouse(g, high, r, i);
    if (i % 3 === 0) g.grow?.("creeper", 0, .07, { size: .42, ramp: "green", shape: i, turn: 0, light: .5, warm: r() });
  }
  // A string of small paper lanterns from house to house, left open at the front and the back.
  for (let i = 0; i < 12; i++) if (i % 6 !== 5) { const a = (i + .5) / 12 * TAU, b = (i + 1.5) / 12 * TAU, y = (k) => 1.02 + [0, .24, .1, .34][k % 4] + .3; const p = [Math.sin(a) * 2.8, y(i), Math.cos(a) * 2.8], q = [Math.sin(b) * 2.8, y(i + 1), Math.cos(b) * 2.8]; for (let k = 0; k < 5; k++) { const at = (t) => [0, 1, 2].map((d) => p[d] + (q[d] - p[d]) * t - (d === 1 ? .7 * t * (1 - t) : 0)); strut(f, at(k / 5), at((k + 1) / 5), .02, 0x2a2430); } }
}

// ---- Two suppers -----------------------------------------------------------------------------------------------------
function supper(f, r, { cloth, hem, runner, cushion, wood, ribbon, colours, seats = [-1.05, 0, 1.05] }) {
  supperTable(f, r, { w: 3.3, d: 1.15, high: .74, cloth, hem, runner, places: seats.length, napkin: cushion });
  for (const s of [-1, 1]) for (const x of seats) chair(f, x + (r() - .5) * .06, s * .88, { yaw: (s > 0 ? Math.PI : 0) + (r() - .5) * .16, wood, cushion });
  for (const s of [-1, 1]) festivalPole(f, s * 2.45, 0, 3.7, { ribbon, wood });
  // Three lines from pole to pole: the middle one hangs low over the food, the others swing out over the chairs.
  for (const [out, sag, n, from] of [[0, .5, 5, 0], [.9, .34, 6, 2], [-.9, .34, 6, 1]]) { const at = (t) => [(t * 2 - 1) * 2.4, 3.5 - sag * 4 * t * (1 - t), out * 4 * t * (1 - t)]; for (let i = 0; i < 16; i++) strut(f, at(i / 16), at((i + 1) / 16), .024, 0x2a2430); for (let i = 0; i < n; i++) paperLantern(f, ...at((i + .5) / n), i % 2 ? .82 : 1, colours[(i + from) % colours.length], .06 + (i % 2) * .1); }
}
const restaurant = (f, r) => supper(f, r, { cloth: 0xe6d9c0, hem: 0xa84a22, runner: 0x7a2c1e, cushion: 0xa84a2a, wood: 0x5c3a28, ribbon: 0xa84a2a, colours: [PAPER[0], PAPER[2], PAPER[4]] });
const lanternNight = (f, r) => supper(f, r, { cloth: 0x4a3a78, hem: GILT, runner: 0xc9973f, cushion: 0x6a4a9a, wood: 0x6a4430, ribbon: 0x6a4a9a, colours: PAPER });

// ---- The Last Bow: a travelling theatre --------------------------------------------------------------------------------
const VELVET = 0x8c1a30, PLUM = 0x4a3478, NIGHT = 0x1e2450;
function theatre(f, r) {
  const X = 2.62, F = 1.2, TOP = 3.35, wood = 0x7a4e36, dark = 0x3a2430;
  // The deck on its trestle, its front panelled in plum and gilt.
  f.block(0, 0, -.1, 5.9, .42, 3.7, dark); for (let i = 0; i < 20; i++) f.block(-2.85 + i * .3, .42, -.02, .285, .08, 3.92, vary(wood, .1, r));
  f.block(0, .02, 1.84, 5.96, .4, .1, PLUM); f.block(0, .42, 1.93, 6, .1, .12, GILT); f.block(0, 0, 1.9, 6, .07, .1, shade(GILT, .8)); for (let i = 0; i < 9; i++) { const x = -2.64 + i * .66; f.block(x, .1, 1.9, .5, .26, .03, i % 2 ? VELVET : shade(PLUM, 1.35)); f.block(x - .33, .07, 1.91, .05, .35, .05, GILT); board(f, x, .23, 1.925, .13, .13, .03, GILT, { roll: Math.PI / 4 }); } f.block(2.97, .07, 1.91, .05, .35, .05, GILT);
  // Shell footlights along its lip.
  for (let i = 0; i < 7; i++) { const x = -1.95 + i * .65; f.block(x, .5, 1.66, .16, .11, .06, 0xf0bd68, true); for (const s of [-1, 0, 1]) board(f, x + s * .1, .6, 1.77 - Math.abs(s) * .03, .13, .24 - Math.abs(s) * .05, .04, s ? shade(GILT, .85) : GILT, { yaw: s * .5, roll: -s * .18 }); }
  // Two pilasters and an arch between them.
  for (const s of [-1, 1]) {
    const x = s * X; f.block(x, .5, F, .56, .24, .5, GILT); f.block(x, .74, F, .42, 2.5, .36, PLUM); for (const e of [-1, 1]) f.block(x + e * .17, .8, F + .19, .04, 2.36, .03, GILT); barber(f, x, F + .22, .82, 3.12, .13, VELVET, 0xe9dcc0); f.block(x, 3.16, F, .52, .12, .46, GILT); f.block(x, 3.28, F, .64, .12, .56, shade(GILT, 1.12));
    f.block(x, 3.4, F, .4, .16, .4, PLUM); pumpkin(f, x, F, .3, r, "gold", 3.56); f.block(x + s * .24, 2.42, F + .3, .05, .05, .3, C.iron); lantern(f, x + s * .24, 1.9, F + .42, .72);
  }
  const arch = (t) => [(t * 2 - 1) * (X - .16), 3.02 + Math.sin(t * Math.PI) * .52], N = 18;
  for (let i = 0; i < N; i++) { const [a, b] = arch(i / N), [c, d] = arch((i + 1) / N), t = (i + .5) / N, [mx, my] = arch(t); strut(f, [a, b, F + .16], [c, d, F + .16], .13, GILT, .2); const head = 3.98 + Math.sin(t * Math.PI) * .2; f.block(mx, my + .04, F, (X - .16) * 2 / N + .01, Math.max(.05, head - my), .22, PLUM); strut(f, [a, 3.98 + Math.sin(i / N * Math.PI) * .2, F + .06], [c, 3.98 + Math.sin((i + 1) / N * Math.PI) * .2, F + .06], .1, shade(GILT, 1.1), .3); if (i % 3 === 1) f.block(mx, my - .02, F + .3, .09, .09, .09, 0xe8b45e, true); }
  lettering(f, "THE LAST BOW", { y: 3.92, z: F + .2, R: 9, size: .066, tiles: [VELVET, 0x2c2a5c], bulbs: false });
  // Over it a sunburst and the village's moth.
  for (let i = 0; i < 11; i++) { const a = -1.32 + i * .264, q = .62 + (i % 2 ? 0 : .16); board(f, Math.sin(a) * (q / 2 + .16), 4.22 + Math.cos(a) * (q / 2 + .16), F, .1, q, .09, i % 2 ? shade(GILT, .82) : 0xf0c868, { roll: -a }); } mothRelief(f, 0, 4.22, F + .1, .66, 0xefe2c4);
  // Velvet: a pelmet in swags, and the curtains drawn back to their cords.
  valance(f, r, { points: Array.from({ length: 8 }, (_, i) => { const t = i / 7, [x, y] = arch(t); return [x * .97, y - .02, F + .04]; }), drop: .5, colours: [VELVET, shade(VELVET, .82)], lit: .55, loose: .1 });
  for (const s of [-1, 1]) curtain(f, r, { x0: s * 2.42, x1: s * .62, z: F - .12, y0: .52, y1: 3.36, tie: s * 2.3, colour: VELVET, lit: .55, folds: 8, deep: .06, out: .05 });
  // The painted night: a deep blue sky with a moon and gilt stars, hills, and a street of little houses with lit windows.
  f.block(0, .5, -1.72, 5.5, 3.1, .08, NIGHT); for (let i = 0; i < 26; i++) { const x = (r() - .5) * 5, y = 1.7 + r() * 1.7, k = .04 + r() * .05; board(f, x, y, -1.66, k, k, .02, 0xf0dca0, { roll: r() < .5 ? Math.PI / 4 : 0 }); }
  for (let i = 0; i < 4; i++) board(f, 1.15, 2.6, -1.64 + i * .003, .8, .32, .03, 0xf2e2b4, { roll: i * Math.PI / 4 }); for (const [dx, dy, k] of [[-.12, .1, .12], [.14, -.08, .09], [.02, -.2, .07]]) board(f, 1.15 + dx, 2.6 + dy, -1.61, k, k, .01, 0xd6c08c, { roll: .5 });
  for (const [z, base, amp, c] of [[-1.5, 1.35, .34, 0x333a78], [-1.2, 1.0, .24, 0x2a2c5e]]) for (let i = 0; i < 14; i++) { const x = -2.6 + (i + .5) * 5.2 / 14, h = base + Math.sin(i * .9 + z * 4) * amp + Math.sin(i * 2.1) * amp * .3; f.block(x, .5, z, 5.2 / 14 + .005, h, .05, vary(c, .04, r)); }
  [[-2.05, .8, .62], [-1.3, 1.1, .54], [-.62, .72, .66], [.75, .92, .6], [1.48, .7, .56], [2.1, 1.12, .58]].forEach(([x, h, w], i) => {
    const c = [0x6a4a78, 0x7a4a52, 0x4f5a80, 0x7a5a48, 0x5a4a80, 0x6f4060][i]; f.block(x, .5, -.92, w, h, .06, c); const pitch = .86, half = w / 2 + .06, long = half / Math.cos(pitch); for (const s of [-1, 1]) board(f, x + s * half / 2, .5 + h + Math.tan(pitch) * half / 2, -.92, long + .04, .07, .09, 0x241c40, { roll: -s * pitch });
    for (let k = 0; k < 4; k++) f.block(x, .5 + h + k * .09, -.93, Math.max(.04, w * (1 - (k + .5) / 4.4)), .09, .05, c); for (const s of [-1, 1]) f.block(x + s * w * .22, .5 + h * .55, -.885, w * .2, .18, .02, 0xe6aa58, true); f.block(x, .5 + h + .05, -.9, w * .18, .13, .02, 0xe6aa58, true); if (i % 2) f.block(x + w * .3, .5 + h + .16, -.93, .09, .34, .06, 0x3a2438);
  });
  // Its back and sides, and a hooped canvas roof over the lot.
  for (let i = 0; i < 16; i++) f.block(-2.625 + i * .35, .5, -1.84, .34, 2.78 + Math.sin((i + .5) / 16 * Math.PI) * .7, .08, vary(i % 4 === 0 ? 0x6a3f4a : 0x5a3850, .06, r)); for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) f.block(s * 2.78, .5, -1.68 + i * .35, .08, 2.8, .34, vary(i % 4 === 0 ? 0x6a3f4a : 0x5a3850, .06, r)); f.block(s * 2.84, 1.0, -.45, .03, 1.7, 1.5, PLUM); for (const z of [-1.2, .3]) f.block(s * 2.86, 1.0, z, .04, 1.7, .05, GILT); for (const y of [1.0, 2.66]) f.block(s * 2.86, y, -.45, .04, .05, 1.55, GILT); board(f, s * 2.87, 1.86, -.45, .03, .5, .5, GILT, { pitch: Math.PI / 4 }); board(f, s * 2.88, 1.86, -.45, .03, .3, .3, VELVET, { pitch: Math.PI / 4 }); }
  const hoop = (t) => [(t * 2 - 1) * 2.98, 3.2 + Math.sin(t * Math.PI) ** .8 * .92], M = 12; for (let i = 0; i < M; i++) { const [a, y0] = hoop(i / M), [b, y1] = hoop((i + 1) / M); hang(f, [[a, y0, F - .02], [b, y1, F - .02], [b, y1, -1.98], [a, y0, -1.98]], i % 2 ? 0xd8c49a : PLUM, { thin: .5, at: [i * .5, 0] }); strut(f, [a, y0, -1.98], [b, y1, -1.98], .07, GILT); }
  // The turn itself: the Moor's old scarecrow, one arm across and its hat swept out, bowing to a front row of pumpkins.
  { const g = turned(f, 0, .42, -.12, .5), coat = 0x7a2e3e, straw = 0xe0be6a, patch = 0x3f5a78; for (const s of [-1, 1]) { g.block(s * .12, 0, s * .06, .15, .08, .26, 0x2a1e24); g.block(s * .12, .08, 0, .12, .52, .13, 0x4a3a62); g.block(s * .12, .06, 0, .16, .07, .16, straw); } g.block(-.12, .3, .07, .09, .1, .02, patch);
    board(g, 0, .86, .13, .38, .56, .24, coat, { pitch: .72 }); board(g, 0, .87, .26, .06, .5, .02, GILT, { pitch: .72 }); for (const s of [-1, 1]) board(g, s * .12, .54, -.12, .14, .3, .05, shade(coat, .8), { pitch: -.3 });
    strut(g, [.2, .98, .3], [.12, .82, .5], .12, coat); strut(g, [.12, .82, .5], [-.1, .8, .52], .11, coat); g.block(-.15, .75, .52, .1, .1, .08, straw); strut(g, [-.2, 1.0, .28], [-.5, 1.02, .16], .12, coat); strut(g, [-.5, 1.02, .16], [-.76, 1.16, .16], .11, coat); g.block(-.82, 1.12, .16, .1, .1, .08, straw);
    jackOLantern(g, 0, .47, .44, r, 1, .93); board(g, 0, 1.0, .33, .4, .07, .3, 0xd8a83a, { pitch: .72 }); board(g, -.98, 1.2, .16, .44, .04, .4, 0x2a2238, { roll: .5 }); board(g, -1.04, 1.31, .16, .24, .24, .24, 0x2a2238, { roll: .5 }); board(g, -1.02, 1.25, .16, .26, .06, .26, 0xc89a3e, { roll: .5 }); }
  for (const s of [-1, 1]) { f.block(s * 1.62, .5, -.3, .3, .3, .3, wood); f.block(s * 1.62, .8, -.3, .36, .05, .36, GILT); jackOLantern(f, s * 1.62, -.3, .36, r, s > 0 ? 0 : 2, .85); }
  // The house: benches with cushions, the best-behaved audience on the Moor in its Sunday hats, and lights out over it.
  for (const z of [3.15, 4.2]) for (const x of [-1.25, 1.25]) plankBench(f, x, z, { long: 2.1, yaw: Math.PI, cushion: z < 4 ? VELVET : PLUM, r });
  const hats = {
    top(g, y) { g.block(0, y, 0, .36, .03, .36, 0x2a2438); g.block(0, y + .03, 0, .23, .24, .23, 0x2a2438); g.block(0, y + .05, 0, .24, .05, .24, 0xa8172c); },
    witch(g, y) { g.block(0, y, 0, .44, .03, .44, 0x4a2f6a); for (let i = 0; i < 4; i++) g.block(i * .025, y + .03 + i * .1, 0, .26 - i * .065, .11, .26 - i * .065, 0x4a2f6a); g.block(0, y + .03, 0, .275, .045, .275, GILT); },
    bonnet(g, y) { board(g, 0, y + .08, -.1, .4, .26, .06, 0xe2c988, { pitch: .4 }); g.block(0, y, .02, .3, .12, .22, 0xd8b870); for (const s of [-1, 1]) g.block(s * .12, y + .1, -.02, .09, .09, .09, s > 0 ? 0xe87a9a : 0xf0e6d0); },
    crown(g, y) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; board(g, Math.sin(a) * .13, y + .07 + (i % 2) * .02, Math.cos(a) * .13, .1, .15, .02, 0xe8b85a, { yaw: a }); } },
  };
  [[-1.9, 3.15, .52, "orange", "top"], [-1.22, 3.15, .44, "white", "bonnet"], [-.55, 3.15, .5, "gold", null], [.62, 3.15, .54, "orange", "witch"], [1.32, 3.15, .42, "gold", "crown"], [1.92, 3.15, .5, "orange", null], [-1.62, 4.2, .5, "gold", "witch"], [-.8, 4.2, .46, "orange", null], [.7, 4.2, .48, "white", "top"], [1.6, 4.2, .54, "orange", "bonnet"]].forEach(([x, z, k, kind, hat]) => { pumpkin(f, x, z, k, r, kind, .5); if (hat) hats[hat](turned(f, x, z, (r() - .5) * .5, .5), k * .74); });
  for (const s of [-1, 1]) { festivalPole(f, s * 3.0, 4.75, 3.3, { ribbon: s > 0 ? PLUM : VELVET }); lanternLine(f, [s * 2.7, 3.5, F + .2], [s * 3.0, 3.16, 4.75], { n: 4, sag: .3, k: .8, from: s + 1 }); }
}

// ---- A Window for Every Light ------------------------------------------------------------------------------------------
// The tower's great window with its shutters folded back, three mirrors carrying the beam up to it, and a small stained
// pane for every door in the village hung round under the gallery.
function openWindow(f, r) {
  const R = OBSERVATORY.r, { y, wide, tall } = GREAT_WINDOW, half = wide / 2, z = R + .1, glass = [0xe8b45e, 0x7fb0c4, 0xc98aa8, 0xe8b45e, 0x9a86d0, 0x86b89a];
  // Lit glass in leaded bars, an eight-pointed star in the head of the arch.
  const cols = 5, rows = 6; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const w = (wide - .12) / cols, h = (tall + .02) / rows; lit(f, -wide / 2 + .06 + (i + .5) * w, y + .03 + (j + .5) * h, z, w - .035, h - .035, .03, (i === 2 || j === 3) ? 0xf0c878 : glass[(i * 2 + j) % glass.length]); }
  for (let k = 0; k < 9; k++) { const t = Math.PI * (k + .5) / 9; lit(f, Math.cos(t) * half * .66, y + tall + .04 + Math.sin(t) * half * .66, z, .2, half * .5, .03, glass[k % glass.length], { roll: t - Math.PI / 2 }); } for (const q of [0, Math.PI / 4]) lit(f, 0, y + tall + .22, z + .02, .3, .3, .03, 0xf6d898, { roll: q });
  // The leaves stand open against the wall either side.
  for (const s of [-1, 1]) { const g = turned(f, s * (half + .1), R + .04, s * .62); for (let i = 0; i < 12; i++) { const h = y + .06 + i * .185, top = h + .15 - (y + tall), w = top > 0 ? Math.sqrt(Math.max(0, half * half - top * top)) - .05 : half - .05; if (w > .12) board(g, s * (w / 2 + .04), h + .075, .12, w, .17, .05, vary(0x35487c, .08, r), { pitch: -.3 }); } for (const x of [.06, half - .04]) g.block(s * x, y, .15, .07, tall, .05, 0x27345a); mothRelief(g, s * half * .52, y + .5, .2, .4, GILT); }
  // A little coloured pane on a chain for every door in Mothlight.
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU, q = R + .92, g = turned(f, Math.sin(a) * q, Math.cos(a) * q, a, 0, true), top = 5.72, c = glass[(i * 5 + 1) % glass.length], h = .42 + (i % 3) * .06; if (Math.abs(Math.sin(a)) < .3 && Math.cos(a) > 0) continue; g.block(0, top - .16, 0, .02, .2, .02, C.iron); g.block(0, top - .2 - h, 0, .34, h + .04, .05, 0x2c2636); g.block(0, top - .17 - h, 0, .28, h - .02, .07, c, true); g.block(0, top - .19 - h * .5, 0, .3, .025, .09, 0x2c2636); g.block(0, top - .17 - h, 0, .025, h - .02, .09, 0x2c2636); g.block(0, top - .3 - h, 0, .05, .1, .05, GILT); }
}

const SCENES = { "copse-restored": copse, "restaurant-opening": restaurant, "moor-restored": theatre, "marsh-restored": openWindow, "lantern-night": lanternNight };
export function buildVillageScene(f, id, r = seeded(401 + id.length * 13)) { SCENES[id]?.(f, r); }
