// What each district keeps once its story is told, and where: set out on the design grid as drawn, each spot moved with
// its district afterwards. village-scenes.js builds them and village-navigation.js keeps walkers out of what is solid.
// solids: { x, z, w, d } or { x, z, r } in the scene's own frame, its front towards local +z.
const freeze = (v) => { if (v && typeof v === "object" && !Object.isFrozen(v)) { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const ring = (n, R, r) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: Math.sin(a) * R, z: Math.cos(a) * R, r }; });
export const VILLAGE_SCENES = freeze([
  // Twelve lantern-houses on posts, one for every window that will be lit.
  { id: "copse-restored", x: -8, z: 96, facing: "south", solids: ring(12, 2.8, .16) },
  // Cinder's first supper, laid for six under paper lanterns.
  { id: "restaurant-opening", x: 64, z: 74, facing: "south", solids: [{ x: 0, z: 0, w: 3.5, d: 2.5 }, { x: -2.45, z: 0, r: .25 }, { x: 2.45, z: 0, r: .25 }] },
  // The little theatre: its stage looks over two rows of benches to the lane, a festival pole at either end of them.
  { id: "moor-restored", x: 159, z: 48, facing: "west", solids: [{ x: 0, z: 0, w: 6, d: 4 }, ...[-1.25, 1.25].flatMap((x) => [3.15, 4.2].map((z) => ({ x, z, w: 2.1, d: .42 }))), { x: -3, z: 4.75, r: .25 }, { x: 3, z: 4.75, r: .25 }] },
  // The observatory's great window, thrown open.
  { id: "marsh-restored", x: 85, z: 122.5, facing: "south", solids: [] },
  // Lantern Night's table on the Green, its lights strung to the square's own lamps.
  { id: "lantern-night", x: 52, z: 34, facing: "south", solids: [{ x: 0, z: 0, w: 3.5, d: 2.5 }, { x: -2.45, z: 0, r: .25 }, { x: 2.45, z: 0, r: .25 }] },
]);
// The Marsh's observatory, a round tower: the middle of it on the old grid, and how far out its wall stands.
export const OBSERVATORY = Object.freeze({ x: 85, z: 88.5, r: 4.2 });
