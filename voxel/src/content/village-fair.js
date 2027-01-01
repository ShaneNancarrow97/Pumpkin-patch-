// Where the Carnival stands on the Moor, on the design grid as first drawn (the district is moved out afterwards:
// DISTRICT_SHIFT.moor). village-world.js builds it here, village-life.js turns what turns, and village-navigation.js
// keeps walkers out of it.
const at = (x, z, more = {}) => Object.freeze({ x, z, ...more });
export const FAIR = Object.freeze({
  arch: at(83.6, 30, { facing: "west", span: 7 }),
  tents: Object.freeze([
    at(97, 42, { facing: "east", R: 4.6, H: 7.6, gores: 20, colours: [0x7d4fa3, 0xe0a93c], lining: 0xa8172c, name: "BIG TOP", kings: 4 }),
    at(94, 31.5, { facing: "south", R: 3.4, H: 5.9, gores: 16, colours: [0xa8172c, 0xf3e6c8], lining: 0x3a2a6a, name: "MAGIC", kings: 0 }),
    at(114, 16, { facing: "north", R: 2.8, H: 5.2, gores: 14, colours: [0x2f6a7a, 0xf3e6c8], lining: 0x6a2a6a, name: "FORTUNES", kings: 0 }),
  ]),
  caravan: at(100.2, 49.6, { facing: "east", w: 3, d: 4.6 }),
  booths: Object.freeze(["shy", "hoopla", "wheel", "darts", "hook"].map((kind, i) => at(88 + i * 3.25, 15.6, { facing: "north", kind, w: 2.9, d: 2 }))),
  stalls: Object.freeze([[24, "pumpkins"], [28.5, "sweets"], [33, "apples"], [37.5, "potions"]].map(([z, goods]) => at(116.6, z, { facing: "west", goods, w: 3.3, d: 2 }))),
  carousel: at(102, 35, { r: 3 }),
  wheel: at(116.6, 52.5),
  mirror: at(103.1, 45.3, { facing: "east", w: 1.9, d: .9 }),
  striker: at(103.6, 38.9, { facing: "east", w: 1.3, d: 1.2 }),
  popcorn: at(103.3, 30.6, { facing: "east", w: 1.6, d: 1.1 }),
  hay: Object.freeze([at(98.6, 32.4, { r: .6 }), at(98.2, 37.7, { r: .6, high: true })]),
});
// Every solid body of it: a circle { x, z, r } or a rectangle { x, z, w (east to west), d }.
export const FAIR_BODIES = Object.freeze([
  ...[-1, 1].map((s) => at(FAIR.arch.x, FAIR.arch.z + s * FAIR.arch.span / 2, { r: .62 })),
  ...FAIR.tents.map((t) => at(t.x, t.z, { r: t.R + .1 })),
  at(FAIR.carousel.x, FAIR.carousel.z, { r: FAIR.carousel.r }),
  ...[FAIR.caravan, ...FAIR.booths, ...FAIR.stalls, FAIR.mirror, FAIR.striker, FAIR.popcorn].map((p) => { const turned = p.facing === "east" || p.facing === "west"; return at(p.x, p.z, turned ? { w: p.d, d: p.w } : { w: p.w, d: p.d }); }),
  // The wheel's deck with its steps, the kiosk beside it, and the feet of its legs.
  at(FAIR.wheel.x, FAIR.wheel.z - .45, { w: 3.5, d: 4.8 }), at(FAIR.wheel.x - 2.55, FAIR.wheel.z + 3.5, { w: 1.5, d: 1.5 }),
  ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => at(FAIR.wheel.x + a * 1.27, FAIR.wheel.z + b * 3.5, { r: .28 })),
  ...FAIR.hay.map((h) => at(h.x, h.z, { r: h.r })),
]);
