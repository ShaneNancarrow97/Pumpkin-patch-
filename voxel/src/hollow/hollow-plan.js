// The plan of the Hollow House: which places there are, how you walk through
// each, what its floor is, and how light it is where no lamp reaches. No
// drawing here and nothing of three.js: the bill, the walk and the tests all
// read it. Each is in its own space (hollow-walk.js): you come in at the
// origin, x is to your right, -z straight ahead; [x, z, y, r].
// A corner is as round as `round` says, or as its own fourth number does. `tight` is where two cannot walk side by side; `echo` how much of a wood, of stone and of a papered room there is in what you hear.
//
// The passage is one passage, and you are led through it again and again;
// something about it is different each time. On the way out it opens on to
// itself, which is why there are two of it: `copy` is the other one. And the
// garden is the porch: you go out by the door you came in at, for there is only
// one.
export const SILL = .62, CELLAR = -2.6;          // how high the front door is over the garden, and how deep the cellar
const STAIRS = [[0, 0, 0], [0, -.75, 0], [0, -4.13, CELLAR]];
export const PLACES = Object.freeze({
  porch: { set: "front", path: [[0, 0, -SILL], [0, -5.9, -SILL], [0, -7.3, 0], [0, -9, 0]], round: 1.2, floor: "slab", sky: [.012, .016, .026], ground: [.005, .005, .006], out: 1, fog: .8, wet: .6, echo: [.5, 0, 0], tight: [[5.6, 9]] },
  foyer: { set: "foyer", path: [[0, 0], [0, -2.5], [.35, -4.3], [-.7, -6.5], [-4.1, -6.5]], round: 1.1, floor: "boards", sky: [.0090, .0078, .0072], ground: [.0100, .0076, .0062] },
  "passage-1": { set: "passage", visit: 1 }, "passage-2": { set: "passage", visit: 2 }, "passage-3": { set: "passage", visit: 3 }, "passage-4": { set: "passage", copy: "passage again", visit: 4 }, "passage-5": { set: "passage", visit: 5 },
  // behind the walls: how the servants went about, and whatever else does
  servants: { set: "servants", path: [[0, 0], [0, -6.8]], floor: "boards", sky: [.0056, .0047, .0043], ground: [.0060, .0046, .0038], echo: [0, .10, .60], tight: [[-1, 9]] },
  cellar: { set: "cellar", path: [...STAIRS, [0, -5.2, CELLAR], [.55, -8.2, CELLAR], [0, -11.2, CELLAR], [0, -13.35, CELLAR]], round: .9, floor: "water", sky: [.0060, .0062, .0064], ground: [.0052, .0054, .0052], fog: 1.1, wet: .95, echo: [0, .75, .1], tight: [[-1, 4.9]] },
  parlour: { set: "parlour", path: [[0, 0], [0, -2.16, 0, .10], [1.5, -2.36, 0, .45], [1.58, -4.6], [0, -5.6], [0, -6.7]], round: .75, floor: "carpet", sky: [.0078, .0056, .0054], ground: [.0078, .0052, .0046] },
  laboratory: { set: "laboratory", path: [[0, 0], [0, -2.6], [-.85, -4.7], [0, -6.9], [0, -8.2]], round: .9, floor: "tiles", sky: [.0072, .0084, .0086], ground: [.0064, .0074, .0074], wet: .5, echo: [0, .35, .4] },
  crypt: { set: "crypt", path: [[0, 0], [0, -11.2]], floor: "stone", sky: [.0060, .0060, .0072], ground: [.0052, .0050, .0056], fog: 1.3, wet: .8, echo: [0, 1, 0] },
  garden: { set: "front", visit: 2, path: [[0, 0, 0], [0, -1.7, 0], [0, -3.1, -SILL], [0, -9, -SILL]], round: 1.2, floor: "slab", sky: [.012, .016, .026], ground: [.005, .005, .006], out: 1, fog: .8, wet: .6, echo: [.5, 0, 0], tight: [[-1, 3.4]] },
});
const PASSAGE = { path: [[0, 0], [0, -10], [-3.2, -10]], round: .85, floor: "runner", sky: [.0070, .0056, .0052], ground: [.0076, .0056, .0048] };
export const placeOf = (id) => ({ id, fog: .55, wet: .12, out: 0, visit: 1, echo: [0, .06, .55], ...(PLACES[id]?.set === "passage" ? PASSAGE : null), ...PLACES[id] });
// What the door is that each is come into by: they are all one size (hollow-doors.js), for the passage has only the one hole for them. `out` opens into the night.
export const DOORS = Object.freeze({ foyer: { kind: "front" }, "passage-1": { kind: "entrance" }, servants: { kind: "planks", full: 1.55 }, cellar: { kind: "planks" }, laboratory: { kind: "ward" }, crypt: { kind: "iron" }, garden: { kind: "front", out: true }, any: { kind: "panel" } });
export const doorOf = (id) => id === "porch" ? null : DOORS[id] ?? DOORS.any;
