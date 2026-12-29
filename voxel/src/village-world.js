// Mothlight Village in voxels (handover 73): the painted ground and its cobbled
// roads, the Green with its square (the Moth Fountain, the well, the stall, the
// noticeboard), the avenue's knot gardens, homes and gathering spots, the four
// districts beyond it (seen on the grand tour, their gates shut until they
// open), and the woods, mountains and evening sky round it all. Static parts are
// built once in a few batches; the parts that change (the stall, the bench, the
// homes, the gathering spots) are rebuilt from their own keys by village-view.js.
// Realm (x east, z north) → three (x, -z).
import { buildMountains } from "./village-mountains.js";
import * as THREE from "three";
import { VILLAGE_SKY_HIGHLIGHTS } from "./village-dusk-sky.js";
import { villageTreeVisibility } from "./village-visibility.js";
import { villageEntrance, entranceAutumnTree } from "./village-entrance-dressing.js";
import { createVillageWaterClock, createVillageWaterMaterial, createVillageFallMaterial } from "./village-water-material.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Voxels, GardenVoxels, ChunkedVoxels, seeded, vary } from "./voxels.js";
import * as LAYOUT from "./content/village.js";
import { villageNodePosition, villageNodeCandidates } from "./content/village-node-sites.js";
import { terrainHeight as H, groundHeight as HN, TERRACES, RAMPS, WATERS, REALM, GROUND_REALM, groundBed, marshEdge, isWater, rampAt, terraceAt, MARSH_ISLANDS } from "./village-terrain.js";
import { spread, gather, spreadRect, spreadBox, pieceAt, pieceOfBox, PIECES, SPREAD, isGap, inTownSquare, TOWN_SQUARE } from "./rules/village-spread.js";
import { TOWN, inTownPlaza, inTownGate } from "./content/village-town-square.js";
import { VILLAGE_NEIGHBOURHOODS, inVillageNeighbourhood } from "./content/village-neighbourhoods.js";
import { paintVillageGround } from "./content/village-ground.js";
import { SETTS, paintLane, paintRings, squareInlay } from "./content/village-paving.js";
import { setVillageGround, villageGroundMaterial, villagePavingMaterial } from "./village-ground-shader.js";
import { FAIR, FAIR_BODIES } from "./content/village-fair.js";
import { OBSERVATORY } from "./content/village-scenes.js";
import { waterGrid, waterDisc, stirredBy, fallingSheets } from "./village-water.js";
import { onMarshWalk, inMarshBody } from "./content/village-marsh.js";
import { buildMarsh, rockFace, boulder } from "./village-marsh.js";
import { observatory } from "./village-observatory.js";
import { restaurant } from "./village-restaurant.js";
import { pumpkinCoach } from "./village-coach.js";
import { bigTop, fairBooth, fairArch, carouselSteps, ringmastersMirror, highStriker, popcornCart } from "./village-carnival.js";
const SHIFT = LAYOUT.DISTRICT_SHIFT;
import {
  C, shade, frame, realm, lampPost, studio, caravan, manor, canopyTree, pine, twistedTree, deadTree, glowShroom, stoneWall, picketFence, mothPillar, fountain, well, noticeboard, stall, bench,
  workshop, conservatory, node, bush, flower, grassTuft, lantern, cottage, townhouse, hedge, topiary, brickPier, railing, parkBench, flowerBed, roundPlanter,
  raised, onWall, wallTurn, reeds, fern, fallenLeaves, vegetable, pumpkin, jackOLantern, hayBale, cornSheaf, scarecrow, festoon, gravestone, spookyTree, crow, cauldron, mothTree, mothBanner, velvetBat, marketStall, northward, laidOn, QUARRY, lanternSpire, derrick, cutStone, moonstones, pottingHouse
} from "./village-models.js";
// Writers that stand things on the terraced ground: onGround puts each block's foot
// on the ground beneath it; at() stands a whole model at the height of its origin.
const onGround = (v) => ({ block(x, y, z, w, h, d, c, g) { v.block(x, y + H(x, z), -z, w, h, d, c, g); return this; }, slab: v.slab && function (x, y, z, w, h, d, c, o) { v.slab(x, y + H(x, z), -z, w, h, d, c, northward(o)); return this; }, sheet: laidOn(v, H), mark(k, x, y, z) { v.mark(k, x, y + H(x, z), -z); return this; }, grow: v.grow && function (k, x, z, o = {}) { v.grow(k, x, -z, { ...o, y: (o.y ?? 0) + H(x, z) }); return this; } });
const at = (v, x, z, facing = "south") => frame(v, x, z, facing, H(x, z));
// The village is drawn on its old tight grid and then spread apart (rules/village-spread.js, spreadVillage below).
// A few things are drawn straight onto the spread ground instead, because they run across the gaps or fill them:
// the ground and its paint, the paving, the outer walls and hedgerow, the scattered trees, bushes and flowers,
// the woods and the horizon. Their writers stand blocks on the spread ground, and their batches say so.
const onSpread = (v) => ({ block(x, y, z, w, h, d, c, g) { v.block(x, y + HN(x, z), -z, w, h, d, c, g); return this; }, slab: v.slab && function (x, y, z, w, h, d, c, o) { v.slab(x, y + HN(x, z), -z, w, h, d, c, northward(o)); return this; }, sheet: laidOn(v, HN), mark(k, x, y, z) { v.mark(k, x, y + HN(x, z), -z); return this; }, grow: v.grow && function (k, x, z, o = {}) { v.grow(k, x, -z, { ...o, y: (o.y ?? 0) + HN(x, z) }); return this; } });
const atSpread = (v, x, z, facing = "south") => frame(v, x, z, facing, HN(x, z));
const spreadVoxels = (size = 24) => { const v = new ChunkedVoxels(size); v.native = true; return v; };
const native = (group) => { group.userData.spread = "native"; return group; };
// Draws on the old grid into a batch on the spread ground: each box lands where its piece now stands (a long one
// stretched across the gap), as spreadVillage would move it after building, but written straight into the spread
// batch so the moved village shares one set of chunks with what was drawn there already.
// How far the piece under a sheet's middle was moved: [dx, dz].
function pieceUnder(corners) { let x = 0, y = Infinity, z = 0; for (const p of corners) { x += p[0] / corners.length; z -= p[2] / corners.length; y = Math.min(y, p[1]); } return PIECES[pieceOfBox(x, y - H(x, z), z, .5, .5)]; }
export class SpreadingVoxels {
  constructor(target) { this.target = target; }
  block(x, y, z3, w, h, d, c, g) {
    const z = -z3, aw = Math.abs(w), ad = Math.abs(d), above = Math.min(y, y + h) - H(x, z);
    let nx, nz, nw = aw, nd = ad;
    if (aw >= SPREAD.long || ad >= SPREAD.long) [nx, nz, nw, nd] = spreadBox(x, z, aw, ad);
    else { const [dx, dz] = PIECES[pieceOfBox(x, above, z, aw, ad)]; nx = x + dx; nz = z + dz; }
    this.target.block(nx, y, -nz, nw, h, nd, c, g); return this;
  }
  box(x, y, z, w, h, d, c, g) { return this.block(x + w / 2, y, z + d / 2, w, h, d, c, g); }
  // A leaning board, a rope or a sheet of cloth is never stretched: it goes whole, with the piece its middle lies over.
  slab(x, y, z3, w, h, d, c, o) { const z = -z3, [dx, dz] = PIECES[pieceOfBox(x, y - H(x, z), z, .5, .5)]; this.target.slab(x + dx, y, z3 - dz, w, h, d, c, o); return this; }
  sheet(corners, c, o) { const [dx, dz] = pieceUnder(corners); this.target.sheet(corners.map(([x, y, z3, loose]) => [x + dx, y, z3 - dz, loose]), c, o); return this; }
  mark(k, x, y, z3) { const [nx, nz] = spread(x, -z3); this.target.mark(k, nx, y, -nz); return this; }
  grow(k, x, z3, o = {}) { const z = -z3, [dx, dz] = PIECES[pieceOfBox(x, (o.y ?? 0) - H(x, z), z, .5, .5)]; this.target.grow(k, x + dx, -(z + dz), o); return this; }
}
const sx = (x, z) => spread(x, z)[0], sz = (x, z) => spread(x, z)[1];
// How much brighter than painted the glowing voxels are drawn, so the bloom catches lamps, windows and faces.
const GLOW = 1.6;
// Boxes no longer than this on any side (flowers, ivy leaves, bulbs, trim) stay out of the moon's shadow pass:
// their shadows would be a pixel or two, and the village has tens of thousands of them.
const SMALL = .3;
// Everything here is drawn on the design grid; the view scales the whole village by
// PLAN_SCALE into world units, where the owners are 2.3 units tall. So the layout
// (in world units) is read back onto the grid.
export const PLAN_SCALE = LAYOUT.PLAN_SCALE;
const dv = (n) => n / PLAN_SCALE;
// The layout is stored spread (in world units); the builders want it on the old grid, so it is gathered back.
const gp = ([x, z]) => gather(dv(x), dv(z));
const GREEN_NORTH = Math.max(...LAYOUT.DISTRICT_BY_ID.green.polygon.map(p => gp(p)[1]));
const ROADS = LAYOUT.ROADS.map((r) => ({ ...r, width: dv(r.width), points: r.points.map(gp) }));
// The same roads as they now lie, for what is drawn on the spread ground.
const ROADS_SPREAD = LAYOUT.ROADS.map((r) => ({ ...r, width: dv(r.width), points: r.points.map(([x, z]) => [dv(x), dv(z)]) }));
const PLOTS = LAYOUT.PLOTS.map((p) => { const [x0, z0] = gp([p.x0, p.z0]), [x1, z1] = gp([p.x1, p.z1]); return { ...p, x0, z0, x1, z1, door: gp(p.door) }; });
const NODES = LAYOUT.NODES.map((n) => { const [x, z] = gp([n.x, n.z]); return { ...n, x, z }; });
const NODE_SITES = LAYOUT.NODES.filter(n=>n.district==="green").flatMap(n=>villageNodeCandidates(n).map(p=>{const[x,z]=gp([p.x,p.z]);return{x,z};}));
// A small spatial index keeps meadow grass sampling independent of the total site count.
const SITE_BUCKETS = new Map();
for(const p of NODE_SITES){const key=Math.floor(p.x/2)+","+Math.floor(p.z/2);if(!SITE_BUCKETS.has(key))SITE_BUCKETS.set(key,[]);SITE_BUCKETS.get(key).push(p);}
function nearNodeSite(x,z,r){
  for(let a=Math.floor((x-r)/2);a<=Math.floor((x+r)/2);a++)for(let b=Math.floor((z-r)/2);b<=Math.floor((z+r)/2);b++)for(const p of SITE_BUCKETS.get(a+","+b)??[])if((p.x-x)**2+(p.z-z)**2<r*r)return true;
  return false;
}
const GATES = LAYOUT.GATES.map((g) => { const [x, z] = gp([g.x, g.z]); return { ...g, x, z }; });
const FIXTURES = Object.fromEntries(Object.entries(LAYOUT.FIXTURES).map(([k, f]) => [k, { ...f, ...(([x, z]) => ({ x, z }))(gp([f.x, f.z])), ...(f.w ? { w: dv(f.w), d: dv(f.d) } : {}), ...(f.r ? { r: dv(f.r) } : {}) }]));
// The fairy lights' cables: each string a smooth tube along its sag, all of a build's in one mesh.
// Points are on the design grid relative to the ground (as onGround writes them).
function cableMesh(list) {
  if (!list.length) return null;
  const parts = list.map(({ ax, ay, az, bx, by, bz, sag }) => {
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t - Math.sin(t * Math.PI) * sag; pts.push(new THREE.Vector3(x, y + H(x, z), -z)); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .022, 4, false);
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0x1e1a24, roughness: .55, metalness: .2 }));
  parts.forEach((g) => g.dispose()); mesh.castShadow = false; return mesh;
}
// The knot gardens' two small fountains (the life layer sets their water falling).
const FOUNTAINS = [{ x: 51.5, z: 11.8, r: 1.05 }, { x: 64, z: 11.8, r: .85 }];

// The ground's extent: the realm and a margin of woods all round.
export const GROUND = Object.freeze({ x0: -124, x1: 210, z0: -40, z1: 176, scale: 2, step: 1.5 });
// The same, where it now lies.
export const GROUND_SPREAD = Object.freeze({ ...spreadRect(GROUND), scale: GROUND.scale, step: GROUND.step });
// The round square, set in rings round the Moth Tree, reaching both doors and the roads.
export const SQUARE = Object.freeze({ x0: 49.2, z0: 15.8, x1: 66.8, z1: 33.4, cx: FIXTURES.tree.x, cz: FIXTURES.tree.z, r: 8.8 });
// Where the waterfalls tumble off the Quarry's island into the moat (design grid: x, z, top, foot, facing x).
// Falls off the Quarry's island (design grid): two down its east and west cliffs, and two pouring from arched
// culverts in its south face into the moat, as in the concept painting. nx, nz point the way the water leaves; w is its width.
const CULVERTS = [48.5, 67.5].map((x) => ({ x, z: 43 + SHIFT.quarry[1] - .7 }));
const FALLS = [{ x: 82.3, z: 51 + SHIFT.quarry[1], top: 5, foot: -1.6, nx: 1, nz: 0, w: 2.2 }, { x: 43.7, z: 62 + SHIFT.quarry[1], top: 5, foot: -1.6, nx: -1, nz: 0, w: 2.2 },
  ...CULVERTS.map((c) => ({ x: c.x, z: c.z, top: .5, foot: -1.6, nx: 0, nz: -1, w: 1.3 }))];
const pick = (list, r) => list[(r() * list.length) | 0];

// ---- Ground ----------------------------------------------------------------------
// What the ground is, district by district, for content/village-ground.js to paint: given on the old grid and laid
// where each piece now stands, a long one (a lawn, the woods' floor) stretched across the gaps, so the new ground
// is painted too. Roads and trails are worn to earth beside their paving, so a gap in it never shows green.
export function villageGroundPlan() {
  const country = (kind, x0, z0, x1, z1, blend) => ({ kind, blend, ...spreadRect({ x0, z0, x1, z1 }) }), at = (d, kind, x0, z0, x1, z1, blend) => country(kind, x0 + SHIFT[d][0], z0 + SHIFT[d][1], x1 + SHIFT[d][0], z1 + SHIFT[d][1], blend);
  const g = GROUND_SPREAD, realm = GROUND_REALM, regions = [
    // Heather and bracken on the hills all round.
    ...[[g.x0, realm.z1 + 1, g.x1, g.z1], [g.x0, g.z0, realm.x0 - 1, g.z1], [realm.x1 + 1, g.z0, g.x1, g.z1]].map(([x0, z0, x1, z1]) => ({ kind: "heath", blend: 5, x0: x0 - 9, z0, x1: x1 + 9, z1: z1 + 9 })),
    country("meadow", 0, -22, 120, 8, 4), country("lawn", 0, 0, 120, GREEN_NORTH, 3), { kind: "lawn", blend: 3, x0: TOWN_SQUARE.x0, z0: TOWN_SQUARE.z0 - 4, x1: TOWN_SQUARE.x1, z1: TOWN_SQUARE.z1 },
    at("copse", "copse", -2, 40, 39, 98, 6), at("moor", "moor", 82.5, 12, 122, 76, 5), at("marsh", "marsh", 38, 76, 122, 98, 5),
    // The fair's trodden ground, strewn with straw: before the booths, down the market row, between the tents and rides.
    ...[[86.2, 16.4, 103.4, 19.2], [112.9, 21.4, 115.6, 40.4], [97.4, 30.2, 105, 40.4], [101.2, 40.2, 105, 49.6], [90.6, 26.4, 97.2, 29], [112.6, 47.4, 118.6, 57.6], [111, 18.2, 117, 21]].map((q) => at("moor", "fair", ...q, 1.1)),
    at("quarry", "bed", 39, 37, 87, 76, 1.2), at("quarry", "flags", 44, 43, 82, 71, 0),
  ];
  const trails = [], rounds = [], legs = (road, bare) => { const h = road.width / 2; for (let i = 1; i < road.points.length; i++) { const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i]; trails.push({ x0: Math.min(ax, bx) - h, z0: Math.min(az, bz) - h, x1: Math.max(ax, bx) + h, z1: Math.max(az, bz) + h, bare }); } };
  for (const road of ROADS_SPREAD) if (road.kind === "forage") legs({ ...road, width: road.width * .7 }, .75); else if (road.kind !== "future-spur") legs(road, .5); else if (road.plot === "R1") legs({ ...road, width: road.width * .6 }, .9);
  const round = (x, z, r, bare) => { const [a, b] = spread(x, z); rounds.push({ x: a, z: b, r, bare }); };
  round(SQUARE.cx, SQUARE.cz, SQUARE.r, .5); rounds.push({ x: TOWN.cx, z: TOWN.cz, r: TOWN.r, bare: .55 }); round(FIXTURES.pond.x, FIXTURES.pond.z, Math.max(FIXTURES.pond.w, FIXTURES.pond.d) / 2 - .2, .5);
  for (const [x, z, r] of MOOR_CLEAR) round(x, z, r - .9, .8);
  // The gardens' own walks, already laid out where they lie: earth between their flags, and round a table.
  const lines = VILLAGE_NEIGHBOURHOODS.flatMap((c) => (c.paths ?? []).flatMap((p) => p.points.slice(1).map(([bx, bz], i) => ({ ax: p.points[i][0], az: p.points[i][1], bx, bz, r: p.width / 2 - .45, bare: .42 }))));
  for (const c of VILLAGE_NEIGHBOURHOODS) if (["pergola", "reading", "workyard", "garden"].includes(c.kind)) { const w = c.w / 2 - 1, d = c.d / 2 - 1; trails.push({ x0: c.x - w, z0: c.z - d, x1: c.x + w, z1: c.z + d, bare: .8 }); }
  return { base: "woods", regions, trails, rounds, lines };
}
export const villageGroundPicture = () => paintVillageGround(GROUND_SPREAD, villageGroundPlan());
// Stone stair solids replace the ground inside their actual tread envelope.
// A coarse terrain triangle can otherwise borrow height from the neighbouring
// terrace and cut through several risers, even though HN's walking slope is right.
const STAIR_TREAD_INSET = .05, STAIR_TREAD_OVERHANG = .01;
const STAIR_GROUND_CUTS = RAMPS.filter(r => !r.bridge && r.id !== "moor-ramp").map(r => {
  const q = spreadRect(r), along = r.axis === "z", seam = .00001;
  return { x0: q.x0 + (along ? STAIR_TREAD_INSET : -STAIR_TREAD_OVERHANG) - seam,
    x1: q.x1 + (along ? -STAIR_TREAD_INSET : STAIR_TREAD_OVERHANG) + seam,
    z0: q.z0 + (along ? -STAIR_TREAD_OVERHANG : STAIR_TREAD_INSET) - seam,
    z1: q.z1 + (along ? STAIR_TREAD_OVERHANG : -STAIR_TREAD_INSET) + seam };
});
// Convex half-plane clipping carries the original position, UV and smooth
// normal through each cut. Vertex index8 is assigned only when a piece survives.
function groundHalfPlane(polygon, axis, edge, greater) {
  if (!polygon.length) return [];
  const out = []; let a = polygon[polygon.length - 1], aIn = greater ? a[axis] >= edge : a[axis] <= edge;
  for (const b of polygon) {
    const bIn = greater ? b[axis] >= edge : b[axis] <= edge;
    if (aIn !== bIn) {
      const t = (edge - a[axis]) / (b[axis] - a[axis]), cut = new Array(9);
      for (let k = 0; k < 8; k++) cut[k] = a[k] + (b[k] - a[k]) * t;
      cut[axis] = edge; cut[8] = -1; out.push(cut);
    }
    if (bIn) out.push(b);
    a = b; aIn = bIn;
  }
  return out;
}
function groundOutsideStair(polygon, cut) {
  let remainder = polygon; const outside = [];
  for (const [axis, edge, greater] of [[0, cut.x0, true], [0, cut.x1, false], [2, cut.z0, true], [2, cut.z1, false]]) {
    const piece = groundHalfPlane(remainder, axis, edge, !greater);
    if (piece.length >= 3) outside.push(piece);
    remainder = groundHalfPlane(remainder, axis, edge, greater);
    if (remainder.length < 3) break;
  }
  return outside;
}

// The Marsh's banks curve, so its ground is drawn on a grid three times finer: whole cells of the coarse one, from its
// road to the far bank and between its two sides, where the ground is level.
export const MARSH_PATCH = (() => {
  const g = GROUND_SPREAD, st = g.step, [dx, dz] = SHIFT.marsh, [x0, z0] = spread(38 + dx, 111.4), [x1, z1] = spread(118.6 + dx, 98 + dz), i0 = Math.ceil((x0 - g.x0) / st), j0 = Math.ceil((z0 - g.z0) / st), i1 = Math.ceil((x1 - g.x0) / st), j1 = Math.floor((z1 - g.z0) / st);
  return Object.freeze({ i0, j0, i1, j1, by: 3, step: st / 3, x0: g.x0 + i0 * st, z0: g.z0 + j0 * st, nx: (i1 - i0) * 3, nz: (j1 - j0) * 3 });
})();
// Where the land drops sheer, the grid's nearest lines are drawn up to either side of the edge: cliffs stand upright
// behind their walls, and never lean out through them.
const SHEER = TERRACES.map((t) => ({ id: t.id, ...spreadRect(t) })), HAIR = .02;
function drawnUp(x, z, i, j, x0, z0, st, edges) {
  let a = x, b = z; const reach = st + 1e-6, line = (e, from) => Math.ceil((e - from) / st - 1e-9), to = (e, k, from) => { const high = line(e, from); return k === high ? e + HAIR : k === high - 1 ? e - HAIR : null; };
  for (const q of edges) {
    if (a === x && z > q.z0 - reach && z < q.z1 + reach) a = to(q.x0, i, x0) ?? to(q.x1, i, x0) ?? x;
    if (b === z && x > q.x0 - reach && x < q.x1 + reach) b = to(q.z0, j, z0) ?? to(q.z1, j, z0) ?? z;
  }
  return [a, b];
}
// How the land leans between two neighbours, a sheer drop on either side left out of it.
const lean = (here, low, dl, high, dh) => { const p = (here - low) / dl, q = (high - here) / dh, P = Math.abs(p) < 1.5, Q = Math.abs(q) < 1.5; return P && Q ? (p + q) / 2 : P ? p : Q ? q : 0; };
// DOM-free, so the triangles as drawn can be checked against the real treads.
export function buildGroundGeometry() {
  const g = GROUND_SPREAD, st = g.step, nx = Math.round((g.x1 - g.x0) / st), nz = Math.round((g.z1 - g.z0) / st), count = (nx + 1) * (nz + 1), P = MARSH_PATCH, at = (i, j) => j * (nx + 1) + i, positions = [], uvs = [], normals = [], kept = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const [x, z] = drawnUp(g.x0 + i * st, g.z0 + j * st, i, j, g.x0, g.z0, st, SHEER); positions.push(x, groundBed(x, z), -z); }
  const px = (k) => positions[k * 3], py = (k) => positions[k * 3 + 1], pz = (k) => -positions[k * 3 + 2], face = (sx, sz) => { const long = Math.hypot(sx, 1, sz); normals.push(-sx / long, 1 / long, sz / long); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = at(i, j), w = at(Math.max(0, i - 1), j), e = at(Math.min(nx, i + 1), j), s = at(i, Math.max(0, j - 1)), n = at(i, Math.min(nz, j + 1)); face(lean(py(k), py(w), px(k) - px(w) || 1, py(e), px(e) - px(k) || 1), lean(py(k), py(s), pz(k) - pz(s) || 1, py(n), pz(n) - pz(k) || 1)); }
  // The Marsh's finer patch. Along its rim it keeps to the coarse grid's own straight edges, so nothing shows between them.
  const inner = SHEER.filter((q) => q.id === "observatory"), rim = (a, b, t) => positions.push(px(a) + (px(b) - px(a)) * t, py(a) + (py(b) - py(a)) * t, -(pz(a) + (pz(b) - pz(a)) * t));
  for (let j = 0; j <= P.nz; j++) for (let i = 0; i <= P.nx; i++) {
    const u = i % P.by, v = j % P.by, a = P.i0 + (i - u) / P.by, b = P.j0 + (j - v) / P.by;
    if (j === 0 || j === P.nz) rim(at(a, b), at(u ? a + 1 : a, b), u / P.by); else if (i === 0 || i === P.nx) rim(at(a, b), at(a, v ? b + 1 : b), v / P.by);
    else { const [x, z] = drawnUp(P.x0 + i * P.step, P.z0 + j * P.step, i, j, P.x0, P.z0, P.step, inner); positions.push(x, groundBed(x, z), -z); }
    const k = positions.length / 3 - 1, x = px(k), z = pz(k), h = py(k), d = .3; face(lean(h, groundBed(x - d, z), d, groundBed(x + d, z), d), lean(h, groundBed(x, z - d), d, groundBed(x, z + d), d));
  }
  for (let k = 0; k < positions.length / 3; k++) uvs.push((px(k) - g.x0) / (nx * st), (pz(k) - g.z0) / (nz * st));
  const vertex = (i) => [px(i), py(i), pz(i), uvs[i * 2], uvs[i * 2 + 1], normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2], i];
  const index = v => {
    if (v[8] >= 0) return v[8];
    v[8] = positions.length / 3; positions.push(v[0], v[1], -v[2]); uvs.push(v[3], v[4]);
    const length = Math.hypot(v[5], v[6], v[7]) || 1; normals.push(v[5] / length, v[6] / length, v[7] / length); return v[8];
  };
  let cells = 0; const cell = (a, b, c, d) => {
    cells++; const x = Math.min(px(a), px(c)), z = Math.min(pz(a), pz(b)), x1 = Math.max(px(b), px(d)), z1 = Math.max(pz(c), pz(d)); let cuts = null;
    for (const cut of STAIR_GROUND_CUTS) if (x < cut.x1 && x1 > cut.x0 && z < cut.z1 && z1 > cut.z0) (cuts ??= []).push(cut);
    if (!cuts) { kept.push(a, b, c, b, d, c); return; }
    for (const triangle of [[a, b, c], [b, d, c]]) {
      let pieces = [triangle.map(vertex)];
      for (const cut of cuts) pieces = pieces.flatMap(piece => groundOutsideStair(piece, cut));
      for (const polygon of pieces) for (let k = 1; k < polygon.length - 1; k++) {
        const v = polygon[0], w = polygon[k], q = polygon[k + 1], area = (w[0] - v[0]) * (q[2] - v[2]) - (w[2] - v[2]) * (q[0] - v[0]);
        if (Math.abs(area) > 1e-10) kept.push(index(v), index(w), index(q));
      }
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (!(i >= P.i0 && i < P.i1 && j >= P.j0 && j < P.j1)) cell(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
  for (let j = 0; j < P.nz; j++) for (let i = 0; i < P.nx; i++) { const a = count + j * (P.nx + 1) + i; cell(a, a + 1, a + P.nx + 1, a + P.nx + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3)); geo.setIndex(kept);
  geo.userData.stairCutouts = { count: STAIR_GROUND_CUTS.length, originalVertices: count + (P.nx + 1) * (P.nz + 1), originalTriangles: cells * 2 };
  return geo;
}
export function buildGround() {
  setVillageGround(villageGroundPicture(), GROUND_SPREAD, PLAN_SCALE);
  const mesh = new THREE.Mesh(buildGroundGeometry(), villageGroundMaterial()); mesh.receiveShadow = true; mesh.name = "village-ground"; return native(mesh);
}

// ---- Paving -----------------------------------------------------------------------
// Every road's paving as one mesh (courses laid across the way you walk), and the square on top.
// The paving writes no depth and draws after the ground, so overlapping quads never flicker.
export function buildPaving() {
  const group = new THREE.Group(), pos = [], uv = [], idx = [], quads = [];
  for (const road of ROADS_SPREAD.filter((x) => !["future-spur", "forage"].includes(x.kind))) {
    const h = road.width / 2;
    for (let i = 1; i < road.points.length; i++) { const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i]; quads.push({ x0: Math.min(ax, bx) - h, z0: Math.min(az, bz) - h, x1: Math.max(ax, bx) + h, z1: Math.max(az, bz) + h, ns: Math.abs(bz - az) > Math.abs(bx - ax) }); }
  }
  quads.push({ x0: 55, z0: -16, x1: 61, z1: 0, ns: true });
  // Its roads and square are drawn where they now lie; what the ground is there is asked of the old grid.
  const rampHere = (x, z) => rampAt(...gather(x, z)), waterHere = (x, z) => isWater(...gather(x, z));
  const stairs = (x, z) => { const r = rampHere(x, z); return r && !r.bridge && r.id !== "moor-ramp"; };
  // Each road in short strips along its length, each strip at the ground's height there.
  for (const q of quads) {
    const len = q.ns ? q.z1 - q.z0 : q.x1 - q.x0, n = Math.max(1, Math.ceil(len / .5));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, a = (q.ns ? q.z0 : q.x0) + len * t0, b = (q.ns ? q.z0 : q.x0) + len * t1, m = (a + b) / 2, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
      if (q.ns ? stairs(cx, m) : stairs(m, cz)) continue;
      if (q.ns ? waterHere(cx, m) && !rampHere(cx, m) : waterHere(m, cz) && !rampHere(m, cz)) continue;
      const base = pos.length / 3;
      const corners = q.ns ? [[q.x0, a], [q.x1, a], [q.x1, b], [q.x0, b]] : [[a, q.z0], [b, q.z0], [b, q.z1], [a, q.z1]];
      for (const [x, z] of corners) { const y = HN(q.ns ? cx : x, q.ns ? z : cz) + .03; pos.push(x, y, -z); uv.push((q.ns ? x : z) / SETTS.lane, (q.ns ? z : x) / SETTS.lane); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const roads = new THREE.Mesh(geo, villagePavingMaterial(paintLane(), { repeat: true })); roads.receiveShadow = true; roads.renderOrder = 1; group.add(roads);
  // The round square: a disc of setts in rings with two bands of rose granite, laid flat on the Green, brass and
  // moonstone set into it to point back to the tree.
  const sq = SQUARE, disc = new THREE.CircleGeometry(sq.r, 64), du = disc.attributes.uv, dp = disc.attributes.position;
  for (let i = 0; i < du.count; i++) { const x = sq.cx + dp.getX(i), z = sq.cz + dp.getY(i); du.setXY(i, (x - sq.x0) / (sq.x1 - sq.x0), (z - sq.z0) / (sq.z1 - sq.z0)); }
  const plaza = new THREE.Mesh(disc, villagePavingMaterial(paintRings({ width: sq.x1 - sq.x0, height: sq.z1 - sq.z0, cx: sq.cx - sq.x0, cy: sq.cz - sq.z0, from: 2.72, step: .33, wide: .36, rose: [2, 13], seed: 1, inlay: squareInlay() }))); plaza.rotation.x = -Math.PI / 2; plaza.position.set(sq.cx, .045, -sq.cz); plaza.receiveShadow = true; plaza.renderOrder = 2; group.add(plaza);
  // Kerb-stones along every paved edge that meets the grass, and a ring of them round the square.
  const v = new Voxels(), R = onSpread(v), r = seeded(829), inside = (x, z) => quads.some((q) => x > q.x0 + .05 && x < q.x1 - .05 && z > q.z0 + .05 && z < q.z1 - .05) || Math.hypot(x - sq.cx, z - sq.cz) < sq.r - .05 || inTownPlaza(x, z) || inTownGate(x, z);
  for (const q of quads) for (const [ax, az, bx, bz, nx, nz] of [[q.x0, q.z0, q.x1, q.z0, 0, -1], [q.x0, q.z1, q.x1, q.z1, 0, 1], [q.x0, q.z0, q.x0, q.z1, -1, 0], [q.x1, q.z0, q.x1, q.z1, 1, 0]]) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / .56)), along = Math.abs(bx - ax) > .01;
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      if (inside(x + nx * .3, z + nz * .3) || stairs(x, z) || waterHere(x, z) || rampHere(x, z)?.bridge) continue;
      R.block(x - nx * .1, 0, z - nz * .1, along ? len / n - .04 : .26, .12, along ? .26 : len / n - .04, vary(pick(C.stone, r), .05, r));
    }
  }
  for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2, x = sq.cx + Math.cos(a) * (sq.r - .1), z = sq.cz + Math.sin(a) * (sq.r - .1); if (quads.some((q) => x > q.x0 - .2 && x < q.x1 + .2 && z > q.z0 - .2 && z < q.z1 + .2)) continue; R.block(x, 0, z, .3, .14, .3, vary(pick(C.stone, r), .05, r)); }
  group.add(v.build({ detailShadows: false }));
  return native(group);
}

// How far a point lies outside a rectangle, and far less than none within it.
const beyond = (q, x, z) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 ? -9 : Math.hypot(Math.max(q.x0 - x, x - q.x1, 0), Math.max(q.z0 - z, z - q.z1, 0));
// The moat round the Quarry's island and its falls, the Marsh's pools, the pond, the well and the knot gardens'
// fountains, laid straight onto the spread ground (village-water.js): one mesh for each kind of water, and one that falls.
export function buildWater({ waterClock = createVillageWaterClock() } = {}) {
  const group = new THREE.Group(), add = (name, geometry, material) => { const mesh = new THREE.Mesh(geometry, material); mesh.name = name; group.add(mesh); return native(mesh); };
  const pool = (o, rx, rz, y) => { const g = waterDisc(rx, rz), [x, z] = spread(o.x, o.z); g.translate(x, y, -z); return g; }, p = FIXTURES.pond, wl = FIXTURES.well, w = WATERS.find((q) => q.id === "moat"), i = w.inner;
  const parts = [
    // The moat laps at its walls' faces, which stand a little out from its edge.
    waterGrid({ x0: w.x0, z0: w.z0, nx: (w.x1 - w.x0) * 2, nz: (w.z1 - w.z0) * 2, step: .5, y: w.y, place: spread, stir: stirredBy(FALLS), under: -.01,
      edge: (x, z) => Math.min(x - w.x0 - .62, w.x1 - x - .62, z - w.z0 - .62, w.z1 - z - .62, beyond(i, x, z) - .46) }),
    pool(p, p.w / 2, p.d / 2, .06), pool(wl, .8, .8, .5), ...FOUNTAINS.flatMap((o) => [pool(o, o.r - .18, o.r - .18, .38), pool(o, .38, .38, 1.12)]),
  ];
  const still = add("village-water", mergeGeometries(parts), createVillageWaterMaterial({ clock: waterClock })); still.receiveShadow = true; for (const g of parts) g.dispose();
  // The Marsh's lie on its ground's own grid, and a little south of it, to the wall where the land steps down.
  const m = WATERS.find((q) => q.id === "marsh"), P = MARSH_PATCH, south = 6, rock = TERRACES.find((q) => q.id === "observatory");
  const marsh = add("marsh-water", waterGrid({ x0: P.x0, z0: P.z0 - south * P.step, nx: P.nx, nz: P.nz + south, step: P.step, y: m.y, edge: (x, z) => { const [a, b] = gather(x, z); return Math.min(marshEdge(a, b), b - m.z0 - .62, beyond(rock, a, b) - .5); } }), createVillageWaterMaterial({ clock: waterClock, body: "marsh" })); marsh.receiveShadow = true;
  const falls = add("village-falls", fallingSheets(FALLS.map((q) => ({ ...q, lip: q.nx ? .72 : .5, top: q.top + (q.nx ? .16 : .02) })), spread), createVillageFallMaterial({ clock: waterClock })); falls.renderOrder = 2;
  return group;
}

// Where grass grows (and which grass), on the design grid: lawns, the Copse's moss and the Moor's heather,
// never on paving, stairs, water, gardens, under buildings or on the Quarry's stone.
const NO_GRASS = [
  [40, 16.2, 47.8, 29.8], [66.2, 15.6, 75.4, 24.6], [48.6, 8, 54.4, 15.6], [61.6, 8, 66.4, 15.6], [48.8, 16.1, 54.2, 16.9], [61.8, 16.1, 65, 16.9],
  [67.6, 2.4, 81.4, 8.4], [29.6, 5.6, 46.6, 9.4], [85.5, 1.5, 94.5, 10.5], [74.8, 14.5, 81.4, 20], [91.4, 11.6, 111.8, 30], [52.4, -6, 63.6, 1.4], [96, 1.6, 108.6, 10.4],
  // The Copse's cottages and gardens, drawn in its own place and moved with it.
  ...[[17, 43.6, 24.4, 52.4], [16.6, 63.6, 24.4, 76.2], [8, 42.6, 20.4, 46.4], [8, 62.4, 21, 72.4]].map(([a, b, c, d]) => [a + SHIFT.copse[0], b + SHIFT.copse[1], c + SHIFT.copse[0], d + SHIFT.copse[1]]),
];
// The Moor's big top, tents, wheel and caravan stand on bare ground (in the Moor's own place, moved with it).
// The fair's own ground: a circle round everything that stands on it.
const MOOR_CLEAR = FAIR_BODIES.map((b) => [b.x + SHIFT.moor[0], b.z + SHIFT.moor[1], (b.r ?? Math.hypot(b.w, b.d) / 2) + .35]);
const GRASS = {
  meadow: { h: .22, flowers: true, colours: [0x557b48,0x6b8853,0x74975a,0x4a734c] },
  lawn: { h: .32, flowers: true, colours: [0x4f8a36, 0x5b9a3e, 0x67a644, 0x46802f, 0x76ad4a, 0x84b04e, 0x9aa848] },
  park: { h: .14, flowers: false, colours: [0x496f3b, 0x557b43, 0x63884b, 0x416737] },
  moss: { h: .26, flowers: true, colours: [0x3a6a52, 0x467a5c, 0x52866a, 0x356048, 0x5a7a5a] },
  heather: { h: .4, flowers: true, colours: [0x6a4a7a, 0x7d5a8a, 0x8a6a9a, 0x9a8a50, 0x5a4a6a, 0xa88ab8] },
};
// Where grass grows, asked on the spread ground. On a piece the old grid decides. Ground let in between the pieces
// is open: lawn (the town square, the Green), the meadow's tussocks south of the wall, or the moss or heather of the
// side it opened from, except where a road drawn across it runs or water lies.
const onRoad = (roads, x, z) => roads.some((rd) => rd.points.some((p, i) => i && Math.abs(x - (p[0] + rd.points[i - 1][0]) / 2) < Math.abs(p[0] - rd.points[i - 1][0]) / 2 + rd.width / 2 + .25 && Math.abs(z - (p[1] + rd.points[i - 1][1]) / 2) < Math.abs(p[1] - rd.points[i - 1][1]) / 2 + rd.width / 2 + .25));
export function grassAt(x, z) {
  if (inVillageNeighbourhood(x, z)) return null;
  const [gx, gz] = gather(x, z);
  if (!isGap(x, z)) return grassOnGrid(gx, gz);
  if (onRoad(ROADS_SPREAD, x, z) || isWater(gx, gz) || inTownPlaza(x, z) || inTownGate(x, z)) return null;
  if (inTownSquare(x, z)) return GRASS.park;
  if (gz < 0) return Math.sin(x * 3.11 + z * 7.01) > 0 ? null : GRASS.meadow;
  return grassOnGrid(gx, gz) ?? (gx > -1 && gx < 121 && gz < GREEN_NORTH + 1.5 ? GRASS.lawn : GRASS.moss);
}
function grassOnGrid(x, z) {
  if (x < REALM.x0 + .5 || x > REALM.x1 - .5 || z < REALM.z0 + .5 || z > REALM.z1 - .5 || isWater(x, z) || rampAt(x, z)) return null;
  if (Math.hypot(x - SQUARE.cx, z - SQUARE.cz) < SQUARE.r + .3) return null;
  if (onRoad(ROADS, x, z)) return null;
  if (NO_GRASS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) return null;
  if(nearNodeSite(x,z,.45))return null;
  if(z<0)return Math.sin(x*3.11+z*7.01)>0 ? null : GRASS.meadow;
  const t = terraceAt(x, z)?.id;
  if (t === "quarry" || t === "quarry-top" || t === "manor" || t === "observatory" || t === "moat") return null;
  if (t === "marsh") return !inMarshBody(x, z, .15) && !onMarshWalk(x, z, .1) && MARSH_ISLANDS.some((I) => ((x - I.x) / I.rx) ** 2 + ((z - I.z) / I.rz) ** 2 < .8) ? GRASS.moss : null;
  if (t === "moor") return MOOR_CLEAR.some(([a, b, rr]) => Math.hypot(x - a, z - b) < rr) ? null : GRASS.heather;
  if (t === "copse") return GRASS.moss;
  // Lawn on the Green; the woods between the districts grow moss.
  return x > -1 && x < 121 && z < GREEN_NORTH+1.5 ? GRASS.lawn : GRASS.moss;
}

// What the life layer animates, on the design grid.
// (On the old grid: the life layer places what it works out there where it now stands.)
export const LAYOUT_DESIGN = Object.freeze({ tree: FIXTURES.tree, fountains: FOUNTAINS, falls: FALLS, height: H });

// ---- The Green ------------------------------------------------------------------
// Lamp heads (realm x, z and height): where the view's pooled lights go.
export const LAMPS = Object.freeze([
  [54.5, 21.1, 3.4], [61.5, 21.1, 3.4], [54.5, 28.1, 3.4], [61.5, 28.1, 3.4],
  [55.3, 9.0, 3.6], [60.7, 9.0, 3.6], [55.3, 14.6, 3.6], [60.7, 14.6, 3.6], [54, 1.3, 3], [62, 1.3, 3],
  [46, 30.6, 3.6], [38, 30.6, 3.6], [70, 30.6, 3.6], [78, 30.6, 3.6], [54.4, 36.6, 3.6], [61.6, 36.6, 3.6],
  [54.4, 63, 3.4], [61.6, 63, 3.4], [52.6, 74, 7.4], [64.8, 70, 7.4], [-5, 62, 5.4], [-5, 82, 5.4], [148, 46, 5.4], [148, 68, 9.5], [86, 114, 2.6],
  [10, 30.6, 3.6], [22, 30.6, 3.6], [94, 30.6, 3.6], [106, 30.6, 3.6], [118, 30.6, 3.6], [3.4, 44, 3.6], [61.4, 46, 3.6], [61.4, 52, 3.6], [148.6, 92, 3.6], [61.4, 104, 3.6], [148.6, 100, 3.6], [88, 109.4, 3.6], [118, 109.4, 3.6], [3.4, 70, 6.6],
  // The Velvet Bat: its door lanterns, and the lit piers along its terrace.
  [102, 25.4, 2.8], [96.8, 29.6, 2.4], [107.2, 29.6, 2.4], [97.6, 27.4, 5.8], [106.4, 27.4, 5.8],
  [53,-18,3], [63,-18,3], [53,-7,3], [63,-7,3],
].map(([x, z, y]) => Object.freeze({ x, z, y })));
// A knot garden behind railings: a hedge border, a ring with four arms, flowers
// in each quarter, a cone of topiary at its heart and balls at its corners.
function knotGarden(v, x0, z0, x1, z1, roadSide, r, scheme, fountainR = 1) {
  const R = onGround(v), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, t = .4, h = .6;
  R.block(cx, 0, cz, w, .05, d, 0x5b923e);
  const rail = roadSide === "east" ? x1 : x0, other = roadSide === "east" ? x0 : x1;
  // Brick piers with railings on the road side; a hedge on the other three.
  for (const z of [z0, cz, z1]) brickPier(R, rail, z, 1.45, r, z === cz ? "ball" : "lamp");
  railing(R, rail, z0 + .4, rail, cz - .4, 1.0); railing(R, rail, cz + .4, rail, z1 - .4, 1.0);
  hedge(R, other + (roadSide === "east" ? t / 2 : -t / 2), cz, t, d, .95, r); hedge(R, cx + (roadSide === "east" ? -.3 : .3), z0 + t / 2, w - .6, t, .95, r); hedge(R, cx + (roadSide === "east" ? -.3 : .3), z1 - t / 2, w - .6, t, .95, r);
  // The knot: an inner border, a ring and four arms.
  const ix0 = x0 + .75, ix1 = x1 - .75, iz0 = z0 + .75, iz1 = z1 - .75, iw = ix1 - ix0, id = iz1 - iz0;
  hedge(R, cx, iz0, iw, t, h, r); hedge(R, cx, iz1, iw, t, h, r); hedge(R, ix0, cz, t, id, h, r); hedge(R, ix1, cz, t, id, h, r);
  const ring = Math.max(fountainR + .35, Math.min(iw, id) * .26);
  if (R.grow) { const n = Math.max(8, Math.round(Math.PI * 2 * ring / (1.28 * h / .94))); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; R.grow("row", cx + Math.cos(a) * ring, cz + Math.sin(a) * ring, { ramp: "hedge", size: h / .94 * (.96 + r() * .06), shape: i, turn: a + Math.PI / 2, light: .36 + r() * .28, warm: r() }); } }
  else for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; R.block(cx + Math.cos(a) * ring, 0, cz + Math.sin(a) * ring, .42, h * .9, .42, vary(pick(C.hedge, r), .05, r)); R.block(cx + Math.cos(a) * ring, h * .9 - .1, cz + Math.sin(a) * ring, .46, .14, .46, vary(pick(C.hedgeTop, r), .05, r)); }
  hedge(R, cx, (iz0 + cz - ring) / 2, t, cz - ring - iz0 - .2, h, r); hedge(R, cx, (iz1 + cz + ring) / 2, t, iz1 - cz - ring - .2, h, r);
  hedge(R, (ix0 + cx - ring) / 2, cz, cx - ring - ix0 - .2, t, h, r); hedge(R, (ix1 + cx + ring) / 2, cz, ix1 - cx - ring - .2, t, h, r);
  // Flowers in the quarters, each its own colour; lavender inside the ring.
  const quarters = [[ix0, iz0, cx, cz], [cx, iz0, ix1, cz], [ix0, cz, cx, iz1], [cx, cz, ix1, iz1]];
  quarters.forEach(([a, b, c, e], q) => { for (let i = 0; i < (c - a) * (e - b) * 7; i++) { const x = a + .35 + r() * (c - a - .7), z = b + .35 + r() * (e - b - .7); if (Math.hypot(x - cx, z - cz) < ring + .45) continue; flower(R, x, z, scheme[q % scheme.length], r, 1.05); } });
  fountain(R, cx, cz, fountainR, r);
  for (const [x, z] of [[ix0, iz0], [ix1, iz0], [ix0, iz1], [ix1, iz1]]) topiary(R, x, z, .55, r);
}
const visibilityRigs = new WeakMap();
// Only the upper hero tree dissolves. Its planted rim remains visible and solid.
export function tickVillageVisibility(green, player, camera, dt = 0) {
  const rig=visibilityRigs.get(green);if(!rig)return;
  const wanted=villageTreeVisibility(player,camera?.position??camera,rig.centre);
  const elapsed=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;
  rig.opacity+=(wanted-rig.opacity)*(1-Math.exp(-elapsed*11));
  if(Math.abs(rig.opacity-wanted)<.003)rig.opacity=wanted;
  rig.tree.visible=rig.opacity>.004;
  for(const mesh of rig.meshes){mesh.material.opacity=rig.opacity;mesh.castShadow=rig.opacity>.985&&mesh.userData.fullShadow;}
  const status=green.userData.treeVisibility;status.opacity=rig.opacity;status.target=wanted;status.upperVisible=rig.tree.visible;
}
export function resetVillageVisibility(green) {
  const rig=visibilityRigs.get(green);if(!rig)return;
  rig.opacity=1;rig.tree.visible=true;for(const mesh of rig.meshes){mesh.material.opacity=1;mesh.castShadow=mesh.userData.fullShadow;}
  const status=green.userData.treeVisibility;status.opacity=1;status.target=1;status.upperVisible=true;
}
export function buildGreen() {
  // Drawn straight onto the spread ground: the outer walls, the hedgerow and the scattered trees and flowers. The
  // rest is drawn on the old grid and lands where its piece now stands, in the same chunks.
  const vn = spreadVoxels(32), Rn = onSpread(vn), place = (x, z) => spread(x, z);
  const v = new SpreadingVoxels(vn), R = onGround(v), r = seeded(101), fr = (x, z, facing) => at(v, x, z, facing), cables = [];
  // The south wall with the moth gate, and the carriage waiting inside it. The walls run the Green's new width.
  stoneWall(Rn, sx(0, .6), .6, 53.3, .6, 1.2, r); stoneWall(Rn, 62.7, .6, sx(120, .6), .6, 1.2, r);
  stoneWall(Rn, sx(.6, 0), -22, sx(.6, 0), 30, 1.2, r); stoneWall(Rn, sx(119.4, 0), -22, sx(119.4, 0), 30, 1.2, r);
  stoneWall(Rn, sx(0, -22), -22, 53.3, -22, .85, r); stoneWall(Rn, 62.7, -22, sx(120, -22), -22, .85, r);
  // Retain the old pillars' random draws before replacing their geometry, so
  // every later tree, garden and festival detail keeps its authored seed.
  const consumePillar = { block() {} };
  mothPillar(consumePillar, 0, 0, r); mothPillar(consumePillar, 0, 0, r);
  villageEntrance(Rn);
  { const c = FIXTURES.carriage; pumpkinCoach(fr(c.x - 2.2, c.z, c.facing), r); }
  // The open arrival meadow gives the camera room to breathe and leads to four forage clearings.
  for (const [x,z] of [[53,-18],[63,-18],[53,-7],[63,-7]]) { lampPost(R,x,z,3,r,1); jackOLantern(fr(x,z),0,0,.4,r,0,.7); }
  // Trees about the arrival meadow, each drawn whole where its spot now stands.
  for (const [x,z] of [[4,-17],[4,-4],[31,-2],[48,-20],[68,-20],[92,-2],[117,-18],[117,-5]]) canopyTree(Rn,...place(x,z),1.05,r,pick([C.crimson,C.golden,C.violet],r),{cell:.5});
  for (const a of LAYOUT.FORAGE_AREAS) {
    const [x,z]=gp([a.x,a.z]);
    for(let i=0;i<26;i++){const angle=r()*Math.PI*2,rx=x+Math.cos(angle)*(4+r()*4),rz=z+Math.sin(angle)*(3+r()*3);if(nearNodeSite(rx,rz,.7)||ROADS.some(rd=>rd.points.some(p=>Math.hypot(p[0]-rx,p[1]-rz)<2)))continue;flower(R,rx,rz,pick([0x9a6ae0,0xffcf77,0xdec6fa],r),r,.65);}
  }
  // The square: the Moth Tree at its heart, its lamps, the well, planters, flowers round the edges.
  const F = FIXTURES.tree, upperTree=new Voxels(), crown=onGround(upperTree);
  // Its high boxes (lanterns, the brass moon) go into an isolated material that can clear with its crown; its
  // planter stays in the static world. The tree itself is grown (village-foliage.js) and clears the same way.
  mothTree({block(x,y,z,w,h,d,c,g){(y>=1.05?crown:R).block(x,y,z,w,h,d,c,g);return this;},grow:R.grow},F.x,F.z,r);
  for (const l of LAMPS.slice(0, 4)) lampPost(R, l.x, l.z, 3.4, r, 2);
  const W2 = FIXTURES.well; well(R, W2.x, W2.z, r);
  roundPlanter(R, 49.2, 30.3, .7, r, [0xf08a3a, 0xf6f0f5, 0x9a6ae0], "none"); roundPlanter(R, 65.8, 30.3, .7, r, [0xf5d04a, 0xf08a3a, 0x9a6ae0], "none");
  jackOLantern(fr(49.2, 30.3, "south"), 0, 0, .62, r, 0, .46); jackOLantern(fr(65.8, 30.3, "south"), 0, 0, .62, r, 2, .46);
  noticeboard(fr(FIXTURES.noticeboard.x, FIXTURES.noticeboard.z, "south"), 0, 0, r);
  // The avenue: knot gardens behind railings, lamps and benches facing the road.
  knotGarden(v, 48.6, 8, 54.4, 15.6, "east", r, [0xd6407a, 0xf5d04a, 0xf6f0f5, 0xf08a3a], FOUNTAINS[0].r);
  knotGarden(v, 61.6, 8, 66.4, 15.6, "west", r, [0xf5d04a, 0xd6407a, 0xf08a3a, 0xf6f0f5], FOUNTAINS[1].r);
  for (const l of LAMPS.slice(4, 8)) lampPost(R, l.x, l.z, 3.2, r, 1);
  // The same moth marks the route from carriage to plaza, mounted on the
  // existing lamps. The cloth starts above 2.2 design units (3.3 world units).
  // The square's lamps hang theirs away from the tree; the avenue's over the road, clear of the gardens.
  LAMPS.slice(0, 8).forEach((l, i) => mothBanner(R, l.x + (l.x < F.x ? -.55 : .55) * (i < 4 ? 1 : -1), 2.22, l.z - .05, .78));
  parkBench(fr(55.6, 11.5, "east"), 0, 0, r); parkBench(fr(60.4, 11.5, "west"), 0, 0, r);
  // Copper/gold maples flanking the gate, the old oak, and a feature maple in Rowan's garden.
  entranceAutumnTree(R, 52.2, 4, 1.25, r); entranceAutumnTree(R, 63.8, 4, 1.25, r);
  for (const [x, z] of [[55.3, 3.2], [60.7, 3.2]]) lampPost(R, x, z, 3.2, r, 1);
  flowerBed(R, 48.8, 16.1, 50.3, 16.9, r, [0xf28fb5, 0xf6f0f5, 0x9a6ae0], 6); flowerBed(R, 61.8, 16.1, 65, 16.9, r, [0xf5d04a, 0xf08a3a, 0xf6f0f5], 6);
  canopyTree(R, FIXTURES.oak.x, FIXTURES.oak.z, 1.75, r, [0x4c8c3c, 0x5b9f45, 0x6db250, 0xd9a441], { cell: .34 });
  // Lamps along the cross road and at the ravine's edge.
  for (const l of LAMPS.slice(10, 16)) lampPost(R, l.x, l.z, 3.4, r, 1);
  // Trees round the Green's edges, kept off roads, plots, nodes, the square, the gardens and your plot.
  const roadClear = (x, z, pad) => ROADS.some((rd) => rd.points.some((p, i) => i && Math.abs(x - (p[0] + rd.points[i - 1][0]) / 2) < Math.abs(p[0] - rd.points[i - 1][0]) / 2 + rd.width / 2 + pad && Math.abs(z - (p[1] + rd.points[i - 1][1]) / 2) < Math.abs(p[1] - rd.points[i - 1][1]) / 2 + rd.width / 2 + pad));
  const pondClear = (x, z) => Math.abs(x - FIXTURES.pond.x) < FIXTURES.pond.w / 2 + 1.6 && Math.abs(z - FIXTURES.pond.z) < FIXTURES.pond.d / 2 + 1.6;
  const keepClear = (x, z, pad = 2.2) => roadClear(x, z, pad) || PLOTS.some((p) => p.kind === "resident" && x > p.x0 - 1 && x < p.x1 + 1 && z > p.z0 - 1 && z < p.z1 + 1) || nearNodeSite(x,z,1.2)
    || x > SQUARE.x0 - 1.5 && x < SQUARE.x1 + 1.5 && z > 2 && z < SQUARE.z1 + 1 || x > 3 && x < 23 && z > 7 && z < 27 || pondClear(x, z) || Math.hypot(x - FIXTURES.oak.x, z - FIXTURES.oak.z) < 4
    || x > 89.6 - pad && x < 113.6 + pad && z > 10.4 - pad && z < 31;
  const palettes = [C.crimson, C.golden, C.magenta, C.leaves, C.violet, C.violet, C.teal, C.green];
  let planted = 0;
  for (let i = 0; i < 3000 && planted < 115; i++) {
    const band = i % 5, x = band === 0 ? 1.5 + r() * 2.5 : band === 1 ? 84 + r() * 34 : band === 2 ? 2 + r() * 116 : band === 3 ? 23 + r() * 4.5 : 84 + r() * 34;
    const z = band === 0 ? 2 + r() * 33 : band === 1 ? 1.5 + r() * 9.5 : band === 2 ? 1.6 + r() * 1.8 : band === 3 ? 3 + r() * 28 : 12 + r() * 18;
    if (keepClear(x, z)) continue;
    planted++; const kind = r(), [px, pz] = place(x, z); kind < .7 ? canopyTree(Rn, px, pz, .85 + r() * .5, r, pick(palettes, r), { cell: .56 }) : kind < .86 ? spookyTree(Rn, px, pz, .8 + r() * .5, r) : pine(Rn, px, pz, .7 + r() * .4, r);
  }
  for (let i = 0; i < 1300; i++) { const x = 1 + r() * 118, z = 1 + r() * 34; if (keepClear(x, z, .6)) continue; const [px, pz] = place(x, z); r() < .3 ? bush(Rn, px, pz, .9, r) : flower(Rn, px, pz, pick(C.flowers, r), r); }
  // A hedgerow inside the south wall, and wild flowers along it.
  // (It runs the wall's new length, so it is laid on the spread ground and asks the old grid where the gate and pond are.)
  for (let x = sx(2, 1.7); x < sx(118, 1.7); x += .9) { const [gx] = gather(x, 1.7); if (Math.abs(gx - 58) < 7.5 || pondClear(gx, 2)) continue; bush(Rn, x, 1.7, .9, r, C.hedge); if (r() < .5) flower(Rn, x + .4, 2.6, pick(C.flowers, r), r); }
  // The pond: a stone rim, reeds, lily pads and a little arched footbridge.
  const P2 = FIXTURES.pond;
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; R.block(P2.x + Math.cos(a) * (P2.w / 2 + .3), 0, P2.z + Math.sin(a) * (P2.d / 2 + .3), .7, .26 + r() * .2, .7, vary(pick(C.stone, r), .06, r)); }
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, k = .82 + r() * .16; reeds(R, P2.x + Math.cos(a) * P2.w / 2 * k, P2.z + Math.sin(a) * P2.d / 2 * k, r); }
  for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, k = 1.2 + r() * .22; fern(R, P2.x + Math.cos(a) * P2.w / 2 * k, P2.z + Math.sin(a) * P2.d / 2 * k, r); }
  for (let i = 0; i < 12; i++) { const x = P2.x + (r() - .5) * P2.w * .6, z = P2.z + (r() - .5) * P2.d * .5; R.block(x, .07, z, .55, .03, .55, 0x4f8a3a); if (i % 3 === 0) R.block(x + .1, .1, z, .18, .12, .18, 0xf6c8e0); }
  for (let i = 0; i < 9; i++) { const t = i / 8, y = .35 + Math.sin(t * Math.PI) * .7; R.block(P2.x - 1.4 + t * 2.8, y, P2.z + .2, .4, .14, 1.6, vary(C.wood, .06, r)); }
  for (const s of [-1, 1]) { R.block(P2.x, .95, P2.z + .2 + s * .78, 2.8, .08, .08, C.timber); for (const t of [0, .5, 1]) R.block(P2.x - 1.4 + t * 2.8, .4, P2.z + .2 + s * .78, .08, .6 + Math.sin(t * Math.PI) * .7, .08, C.timber); }
  // Your plot: a white picket fence with a gate gap, a painted sign and a meadow waiting to be filled.
  picketFence(R, 4, 8, 22, 8, r); picketFence(R, 4, 26, 22, 26, r); picketFence(R, 4, 8, 4, 26, r); picketFence(R, 22, 8, 22, 15.6, r); picketFence(R, 22, 18.4, 22, 26, r);
  for (const z of [15.6, 18.4]) brickPier(R, 22, z, 1.1, r, "lamp");
  const sign = fr(23.2, 19.4, "east"); sign.block(0, 0, 0, .14, 1.8, .14, C.timber); sign.block(0, 1.3, .12, 1.4, .6, .1, C.woodLight); sign.block(0, 1.36, .18, 1.1, .34, .03, C.cream); sign.block(0, 1.42, .2, .5, .14, .02, C.plum);
  for (let i = 0; i < 60; i++) flower(R, 5 + r() * 16, 9 + r() * 16, pick([0xf6f0f5, 0xf5d04a, 0x9a6ae0], r), r, .8);
  scarecrow(fr(19.5, 23, "east"), 0, 0, r, 2); for (let i = 0; i < 7; i++) pumpkin(R, 17 + r() * 3.5, 20 + r() * 2.5, .34 + r() * .2, r, pick(["orange", "orange", "gold", "white"], r));
  // The Moor's corner and the roads north are shut by gates for now.
  // ---- Lantern Night on the Green: pumpkins everywhere, lights strung across the square and the avenue.
  let face = 0;
  for (const z of [1.9, 4.6, 6.2, 7.7, 13.2, 15.6]) { jackOLantern(fr(55.45, z, "east"), 0, 0, .46 + r() * .16, r, face++); jackOLantern(fr(60.55, z, "west"), 0, 0, .46 + r() * .16, r, face++); }
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2, x = F.x + Math.cos(a) * 2.7, z = F.z + Math.sin(a) * 2.7, facing = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? "east" : "west") : (Math.sin(a) > 0 ? "north" : "south"); jackOLantern(fr(x, z, facing), 0, 0, .5, r, face++, .6); }
  const ring = LAMPS.slice(0, 4), head = (l) => [l.x, l.y + .25, l.z];
  for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { const [ax, ay, az] = head(ring[a]), [bx, by, bz] = head(ring[b]); festoon(R, ax, ay, az, bx, by, bz, 14, .55, undefined, cables); }
  for (const l of ring) { const dx = l.x - F.x, dz = l.z - F.z, d = Math.hypot(dx, dz); festoon(R, l.x, l.y + .25, l.z, F.x + dx / d * 1.8, 5.6, F.z + dz / d * 1.8, 9, .3, undefined, cables); }
  for (const z of [3.2, 9, 14.6]) festoon(R, 55.3, z === 3.2 ? 3.3 : 3.5, z, 60.7, z === 3.2 ? 3.3 : 3.5, z, 12, .6, undefined, cables);
  for (const [x, z] of [[55.3, 3.2], [60.7, 3.2], [55.3, 9], [60.7, 9], [55.3, 14.6], [60.7, 14.6]]) cornSheaf(R, x + (x < 58 ? -.05 : .05), z + .3, 1.7, r);
  for (const [x, s] of [[52.6, -1], [63.4, 1]]) { hayBale(R, x, 2.3, r, false); hayBale(R, x + s * .9, 2.3, r, false); hayBale(R, x + s * .45, 2.3, r, false, .55); jackOLantern(fr(x + s * .45, 2.1, "north"), 0, 0, .55, r, face++, 1.1); pumpkin(R, x - s * .8, 3.2, .5, r, "white"); pumpkin(R, x - s * .2, 3.5, .62, r); pumpkin(R, x + s * .5, 3.4, .42, r, "green"); cornSheaf(R, x + s * 1.6, 2.2, 1.9, r); }
  for (const [x0, z0, x1, z1] of [[48.6, 8, 54.4, 15.6], [61.6, 8, 66.4, 15.6]]) for (let i = 0; i < 7; i++) { const x = x0 + 1.2 + r() * (x1 - x0 - 2.4), z = z0 + 1.2 + r() * (z1 - z0 - 2.4); if (Math.hypot(x - (x0 + x1) / 2, z - (z0 + z1) / 2) < 1.6) continue; pumpkin(R, x, z, .32 + r() * .14, r, pick(["orange", "orange", "white", "gold"], r)); }
  pumpkin(R, W2.x + 1.3, W2.z - 1.5, .55, r); pumpkin(R, W2.x + 1.8, W2.z - 1.1, .38, r, "white"); crow(R, W2.x + .4, W2.z, 3.05, r);
  for (const [dx, k] of [[-.7, .5], [-.1, .38], [.5, .46]]) pumpkin(R, FIXTURES.noticeboard.x + dx, FIXTURES.noticeboard.z - .8, k, r, dx > 0 ? "gold" : "orange");
  for (let i = 0; i < 8; i++) crow(Rn, sx(10 + i * 13.7 + r() * 3, .7), .7, 1.32, r);
  // The Green's own pumpkin patch, east of the avenue: vines in rows, pumpkins of every size, a scarecrow and a barrow.
  for (let row = 0; row < 4; row++) {
    const z = 3.2 + row * 1.5;
    R.block(74.5, 0, z, 13.2, .1, 1.1, 0x4a3828);
    if (R.grow) for (let x = 68.7; x < 81; x += 1.02) for (const s of [-1, 1]) R.grow("vine", x + (r() - .5) * .3, z + s * .26, { y: .1, ramp: r() < .7 ? "green" : "hedge", size: .8 + r() * .3, shape: (r() * 9) | 0, turn: (r() - .5) * .5 + (s > 0 ? Math.PI : 0), light: .3 + r() * .4, warm: r() });
    else for (let x = 68.2; x < 81; x += .42) { R.block(x, .1, z + Math.sin(x * 2.1 + row) * .25, .44, .1, .22, vary(0x3f6a2f, .12, r)); if (r() < .45) R.block(x + (r() - .5) * .3, .12, z + (r() - .5) * .7, .3, .14, .3, vary(pick([0x4f7a35, 0x5a8a3c, 0x3f6a2f], r), .1, r)); }
    for (let i = 0; i < 8; i++) { const x = 68.6 + i * 1.6 + r() * .8; r() < .18 ? jackOLantern(fr(x, z, "south"), 0, 0, .5 + r() * .25, r, face++, .1) : pumpkin(R, x, z + (r() - .5) * .3, .32 + r() * .45, r, pick(["orange", "orange", "orange", "gold", "white", "green"], r), .1); }
  }
  scarecrow(fr(80.6, 5.4, "south"), 0, 0, r, 1); crow(R, 80.1, 5.4, 2.66, r); crow(R, 81.3, 5.4, 2.6, r);
  { const b = fr(67.2, 5, "east"); b.block(0, .35, 0, 1.1, .4, .75, 0x4a6a8a); b.block(.65, .15, 0, .3, .3, .1, 0x2a2228); for (const s of [-1, 1]) b.block(-.7, .35, s * .28, .7, .06, .06, C.timber); pumpkin(b, -.15, -.1, .38, r, "orange", .75); pumpkin(b, .2, .15, .3, r, "white", .75); }
  // Rows of dry corn west of the avenue, rustling in the dark, with a scarecrow keeping watch.
  if (R.grow) for (const z of [6.1, 7.6, 9.1]) for (let x = 30.4; x < 46.2; x += .78) { if (r() < .07) continue; R.grow("corn", x + (r() - .5) * .2, z + (r() - .5) * .3, { ramp: r() < .75 ? "straw" : "rust", size: .84 + r() * .26, shape: (r() * 16) | 0, turn: r() * 6.28, light: .3 + r() * .4, warm: r() }); }
  else for (const z of [6.2, 7.6, 9.0]) for (let x = 30.2; x < 46.2; x += .48) { if (r() < .12) continue; const h = 1.7 + r() * .7; R.block(x, 0, z, .08, h, .08, vary(0xc0a060, .1, r)); R.block(x + .12, h * .55, z, .3, .05, .06, vary(0xb09050, .1, r)); R.block(x - .1, h * .75, z + .05, .26, .05, .06, vary(0xb09050, .1, r)); if (r() < .25) R.block(x + .08, h * .5, z + .08, .1, .26, .1, 0xd8b050); }
  scarecrow(fr(38, 7.6, "south"), 0, 0, r, 0); crow(R, 37.4, 7.6, 2.66, r);
  for (let i = 0; i < 5; i++) pumpkin(R, 31 + i * 3.4 + r(), 5.5 + r() * .3, .3 + r() * .2, r, pick(["orange", "gold"], r));
  // The Velvet Bat: an old gothic tavern for bats and night folk, facing the Moor road, its host at the door.
  // Flagstones from its terrace gate to the road, crooked trees round it, crows on the ridge and roses at its feet.
  velvetBat(fr(102, 24.4, "north"), r);
  for (let z = 29.8; z < 31.2; z += .46) for (const dx of [-.8, 0, .8]) R.block(102 + dx + (r() - .5) * .1, 0, z, .74, .06, .42, vary(pick(C.stone, r), .05, r));
  for (const [x, z, k] of [[92.6, 28.6, 1.15], [111.4, 27.8, 1.05], [112.4, 20.8, 1.2], [91.4, 14.4, .95], [112.2, 12.8, .9]]) spookyTree(R, x, z, k, r);
  for (const dx of [-3.6, 1.2, 4.6]) crow(R, 102 + dx, 18.4, 12.3, r);
  for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, x = 102 + side * (2.3 + r() * 3.2), z = 24.9 + r() * .5; flower(R, x, z, pick([0xb01a32, 0x7a1028, 0x2a1a2a, 0xd84060], r), r, .7); }
  for (const s of [-1, 1]) jackOLantern(fr(102 + s * 1.15, 30.1, "north"), 0, 0, .5, r, 7 + s, 0);
  // The old moth-yard in the south-east corner: leaning stones, candles, a crooked railing and a lamp.
  const MY = { x0: 85.5, z0: 1.5, x1: 94.5, z1: 10.5 };
  for (const [a, b, c, d] of [[MY.x0, MY.z0, MY.x1, MY.z0], [MY.x0, MY.z1, MY.x1, MY.z1], [MY.x0, MY.z0, MY.x0, MY.z1]]) railing(R, a, b, c, d, .95);
  railing(R, MY.x1, MY.z0, MY.x1, 5, .95); railing(R, MY.x1, 7, MY.x1, MY.z1, .95); for (const [x, z] of [[MY.x0, MY.z0], [MY.x1, MY.z0], [MY.x0, MY.z1], [MY.x1, MY.z1], [MY.x1, 5], [MY.x1, 7]]) brickPier(R, x, z, 1.25, r, "lamp");
  for (let i = 0; i < 12; i++) { const gx = MY.x0 + 1.4 + (i % 4) * 2, gz = MY.z0 + 1.8 + (i >> 2) * 2.6; gravestone(fr(gx + (r() - .5) * .4, gz, "east"), 0, 0, r, i); }
  spookyTree(R, 87.2, 9, 1.15, r); spookyTree(R, 93, 2.8, .9, r);
  lampPost(R, 95.4, 6, 3.2, r, 1);
  // The cables and the tree's crown belong to the tree, which stays where it was: they need no moving either.
  const group = native(vn.build({ detailShadows: false, small: SMALL, glow: GLOW })), wire = cableMesh(cables); if (wire) group.add(wire);
  const tree=upperTree.build({detailShadows:false,small:SMALL,glow:GLOW});tree.name="moth-tree-upper";group.add(tree);
  const meshes=[];tree.traverse(mesh=>{if(!mesh.isMesh)return;mesh.material.alphaHash=true;mesh.userData.fullShadow=mesh.castShadow;meshes.push(mesh);});
  visibilityRigs.set(group,{tree,meshes,opacity:1,centre:{x:F.x*PLAN_SCALE,y:H(F.x,F.z)*PLAN_SCALE,z:-F.z*PLAN_SCALE}});
  group.userData.treeVisibility={opacity:1,target:1,upperVisible:true};
  group.userData.visualBudget = { boxes: vn.count+upperTree.solid.length+upperTree.glow.length, addedLights: 0, textureBytes: 0 };
  return group;
}

// ---- The terraces' walls, stairs, the moat's bridge and the waterfalls -------------
// The Marsh is built of its own cool, dark stone.
const MARSH_STONE = [0x716a7c, 0x7c7586, 0x655e70, 0x878090];
const WALL_STYLE = { "quarry": "cliff", "quarry-top": "cliff", manor: "crag", observatory: "crag", copse: "wall", moor: "wall", moat: "bank", marsh: "bank" };
export function buildTerrainWorks({ gates = true } = {}) {
  const v = new ChunkedVoxels(30), r = seeded(613), R = onGround(v);
  // A strand of ivy hanging from a wall's top down its face (out along the wall's normal by `face`), wandering a little.
  const rv = seeded(619), strand = (kind, x, z, nx, nz, y, size, face) => v.grow(kind, x + nx * face, -(z + nz * face), { y, size, ramp: rv() < .7 ? "hedge" : "green", shape: (rv() * 16) | 0, turn: wallTurn(nx, nz), light: .3 + rv() * .36, warm: rv() });
  const ivy = (x, z, nx, nz, along, top, len, face) => { if (v.grow) { strand("trail", x, z, nx, nz, top, Math.max(.6, Math.min(1.7, len / 2.1)), face - .04); return; } const off = (r() - .5) * .6; for (let y = 0; y < len; y += .22) { const wob = Math.sin(y * 2.6 + x) * .1 + off; v.block(x + (along ? wob : 0) + nx * face, top - y, -(z + (along ? 0 : wob) + nz * face), along ? .2 + r() * .16 : .08, .22, along ? .08 : .2 + r() * .16, vary(pick(C.hedge, r), .1, r)); if (r() < .25) v.block(x + (along ? wob + .14 : 0) + nx * (face + .03), top - y - .05, -(z + (along ? 0 : wob + .14) + nz * (face + .03)), .12, .12, .12, vary(pick(C.hedgeTop, r), .1, r)); } };
  const pale = QUARRY, dark = [0x4a4250, 0x3e3846, 0x564c5c], stone = C.stone;
  // Walls along every terrace edge that drops to lower ground: pale cliffs on the Quarry's island,
  // dark crags under the manor and the observatory, dressed retaining walls round the Copse and the Moor.
  for (const T of TERRACES) {
    for (const [ax, az, bx, bz, nx, nz] of [[T.x0, T.z0, T.x1, T.z0, 0, -1], [T.x0, T.z1, T.x1, T.z1, 0, 1], [T.x0, T.z0, T.x0, T.z1, -1, 0], [T.x1, T.z0, T.x1, T.z1, 1, 0]]) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / .8)), along = Math.abs(bx - ax) > .01;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const inY = H(x - nx * .4, z - nz * .4), outY = H(x + nx * .6, z + nz * .6), outT = terraceAt(x + nx * .6, z + nz * .6);
        if (Math.abs(inY - T.y) > .05 || rampAt(x + nx * .6, z + nz * .6) || rampAt(x - nx * .4, z - nz * .4)) continue;
        const hi = Math.max(inY, outY), lo = Math.min(inY, outY);
        if (hi - lo < .3 || (inY < outY && outT)) continue;
        const style = inY > outY ? WALL_STYLE[T.id] : WALL_STYLE[outT?.id] ?? "bank", seg = len / n;
        const put = (dx, y0, y1, w, d, c) => v.block(x + dx * nx, y0, -(z + dx * nz), along ? w : d, y1 - y0, along ? d : w, c);
        if (style === "crag" && v.slab) rockFace(v, { x, z, nx, nz, lo, hi, seg }, r);
        else if (style === "cliff" || style === "crag") {
          // Rough cliff: stacked blocks that jut and recess, with ledges, ivy and the odd lantern.
          const pal = style === "cliff" ? pale : dark;
          for (let y = lo - .6; y < hi; y += .7) { const j = (r() - .5) * .3, top = Math.min(hi, y + .7); put(j * .5 - .1, y, top + (top >= hi ? 0 : .02), seg + .08, 1.15 + j, vary(pick(pal, r), .06, r)); }
          if (style === "cliff" && inY > outY && r() < .22) ivy(x, z, nx, nz, along, hi + .1, Math.min(hi - lo, .8 + r() * (hi - lo) * .7), .66);
          if (style === "cliff" && r() < .08) { const c = frame(v, x + nx * .75, z + nz * .75, nx ? (nx > 0 ? "east" : "west") : (nz > 0 ? "north" : "south"), hi - 1.4); lantern(c, 0, 0, 0, .8); }
          if (style === "cliff" && inY > outY && rv() < .14) strand("creeper", x, z, nx, nz, lo, Math.min(1.6, (hi - lo) / 3.1) * (.7 + rv() * .4), .62);
          put(-.1, hi - .02, hi + .14, seg + .1, 1.2, vary(style === "cliff" ? 0xb2a798 : 0x3a3442, .05, r));
        } else if (style === "wall") {
          // Dressed retaining wall in courses, a coping on top, moss and ivy, lanterns now and then.
          for (let y = lo - .4, k = 0; y < hi; y += .45, k++) put(-.05 + (k % 2) * .04, y, Math.min(hi, y + .45) - .02, seg - .03, 1.0, vary(pick(stone, r), .06, r));
          put(0, hi, hi + .22, seg + .04, 1.15, C.stone[3]);
          if (inY > outY && rv() < .16) strand(rv() < .3 ? "climber" : "creeper", x, z, nx, nz, lo, Math.min(1.5, (hi - lo) / 3) * (.7 + rv() * .4), .5);
          if (i % 9 === 4) { const c = frame(v, x + nx * .2, z + nz * .2, "south", hi + .22); c.block(0, 0, 0, .34, .5, .34, C.stone[1]); lantern(c, 0, .5, 0, .9); }
          if (inY > outY && r() < .32) ivy(x, z, nx, nz, along, hi + .1, Math.min(hi - lo, 1 + r() * (hi - lo) * .8), .53);
          if (inY > outY && r() < .2) for (let k = 0; k < 3; k++) v.block(x + (along ? (r() - .5) * seg : 0) + nx * .1, hi + .22, -(z + (along ? 0 : (r() - .5) * seg) + nz * .1), .14, .14, .14, pick(C.flowers, r));
          if (T.id === "moor" && inY > outY) for (let k = 0; k < 3; k++) put(-.25, hi + .22, hi + 1.1, .04, .04, C.iron);
        } else {
          // A stone bank down to the water.
          for (let y = lo - .6; y < hi; y += .5) put(-.1, y, Math.min(hi, y + .5), seg + .04, 1.1, vary(pick(C.stoneDark, r), .06, r));
          put(0, hi - .02, hi + .14, seg + .06, 1.2, C.stone[2]);
        }
      }
    }
  }
  // Stairs: steps in stone across every slope but the Moor's ramp, with balustrades and a lamp at each end.
  for (const S of RAMPS) {
    if (S.bridge || S.id === "moor-ramp") continue;
    const along = S.axis === "z", len = along ? S.z1 - S.z0 : S.x1 - S.x0, wid = along ? S.x1 - S.x0 : S.z1 - S.z0, steps = Math.max(2, Math.round(Math.abs(S.to - S.from) / .28)), base = Math.min(S.from, S.to) - 2.4;
    const pal = S.id.startsWith("quarry") ? pale : /^(marsh|observatory)/.test(S.id) ? MARSH_STONE : stone;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps, a = (along ? S.z0 : S.x0) + len * t0, b = (along ? S.z0 : S.x0) + len * t1, y = S.from + (S.to - S.from) * ((t0 + t1) / 2) + Math.abs(S.to - S.from) / steps / 2, m = (a + b) / 2;
      const cx = along ? (S.x0 + S.x1) / 2 : m, cz = along ? m : (S.z0 + S.z1) / 2;
      v.block(cx, base, -cz, along ? wid - STAIR_TREAD_INSET * 2 : b - a + STAIR_TREAD_OVERHANG * 2, y - base, along ? b - a + STAIR_TREAD_OVERHANG * 2 : wid - STAIR_TREAD_INSET * 2, vary(pick(pal, r), .04, r));
      if (S.id === "manor-stairs" && v.slab) { const rise = Math.abs(S.to - S.from) / steps, on = Math.sign(S.to - S.from), edge = on > 0 ? a : b, back = on > 0 ? b : a; // along x: up towards the house
        for (const [wide, c, up] of [[1.9, 0x8a6a2a, .005], [1.62, 0x5a1428, .011]]) { v.block(m, y + .02, -cz, b - a + .02, .012 + up, wide, c); v.block(edge - on * (.012 + up / 2), y - rise + .02, -cz, .02 + up, rise + .012 + up, wide, c); } v.block(back - on * .05, y + .035, -cz, .05, .05, 2.05, C.brass); }
      v.block(cx, y - .04, -cz, along ? wid - STAIR_TREAD_INSET * 2 : b - a + STAIR_TREAD_OVERHANG * 2, .06, along ? b - a + STAIR_TREAD_OVERHANG * 2 : wid - STAIR_TREAD_INSET * 2, vary(pick(pal, r), .03, r));
    }
    for (const side of [-1, 1]) {
      for (let k = 0; k <= Math.round(len / .7); k++) { const t = k / Math.round(len / .7), y = S.from + (S.to - S.from) * t, x = along ? (side < 0 ? S.x0 : S.x1) : S.x0 + len * t, z = along ? S.z0 + len * t : (side < 0 ? S.z0 : S.z1); v.block(x, base, -z, .5, y + .9 - base, .5, vary(pick(pal, r), .05, r)); v.block(x, y + .9, -z, .58, .1, .58, C.stone[3]); }
      for (const t of [0, 1]) { const y = t ? S.to : S.from, x = along ? (side < 0 ? S.x0 : S.x1) : (t ? S.x1 : S.x0), z = along ? (t ? S.z1 : S.z0) : (side < 0 ? S.z0 : S.z1); lampPost(frame(v, x, z, "south", y + 1), 0, 0, 2.4, r, 1); }
    }
  }
  // The moat's bridge: a stone deck on two arches, parapets, and an iron gate at the island's end.
  { const B = RAMPS.find((x) => x.bridge), cx = (B.x0 + B.x1) / 2, w = B.x1 - B.x0;
    for (let z = B.z0; z < B.z1; z += .5) v.block(cx, -.55, -(z + .25), w + .3, .55, .5, vary(pick(pale, r), .04, r));
    for (const side of [-1, 1]) for (let z = B.z0; z < B.z1; z += .5) { v.block(cx + side * (w / 2 + .1), 0, -(z + .25), .4, .85, .5, vary(pick(pale, r), .05, r)); v.block(cx + side * (w / 2 + .1), .85, -(z + .25), .5, .1, .52, C.stone[3]); }
    for (const pz of [B.z0 + 1.6, B.z1 - 1.6]) for (const side of [-1, 0, 1]) v.block(cx + side * 2.2, -2.4, -pz, 1.2, 1.9, 1.2, vary(pick(pale, r), .04, r));
    for (let a = 0; a <= 8; a++) { const t = a / 8, z = B.z0 + .6 + t * (B.z1 - B.z0 - 1.2), y = -.55 - Math.sin(t * Math.PI) * 0 - (1 - Math.sin(t * Math.PI)) * 1.4; v.block(cx, y - .4, -z, w + .2, .4, .8, vary(pick(pale, r), .05, r)); }
    for (const side of [-1, 1]) { const p = frame(v, cx + side * 3.3, B.z1 - .3, "south", H(cx, B.z1 + .5)); for (let k = 0; k < 6; k++) p.block(0, k * .5, 0, .95, .5, .95, vary(pick(pale, r), .04, r)); p.block(0, 3, 0, 1.15, .16, 1.15, C.stone[3]); lantern(p, 0, 3.16, 0, .9); }
    if(gates)for (let i = 0; i < 15; i++) { const x = cx - 2.8 + i * .4, top = 2.3 + Math.sin(i / 14 * Math.PI) * .5; v.block(x, H(cx, B.z1) + .1, -(B.z1 - .3), .05, top, .05, C.iron); if (i % 2) v.block(x, H(cx, B.z1) + .1 + top, -(B.z1 - .3), .08, .12, .08, C.gold); }
    if(gates)for (const y of [.5, 1.4, 2.2]) v.block(cx, H(cx, B.z1) + .1 + y, -(B.z1 - .3), 5.8, .05, .05, C.iron); }
  // The moat's railing along the Green's side of the water, gapped for the bridge.
  { const mz = 37.25 + SHIFT.quarry[1]; for (const [a, b] of [[39.5, 54.6], [61.4, 86.4]]) { railing(R, a, mz, b, mz, 1.0); for (let x = a; x <= b; x += 5) brickPier(R, x, mz, 1.3, r, "lamp"); } }
  // Wet boulders where each fall lands, across its width (the water itself is buildWater's).
  { const M = realm(v), wet = [0x857c90, 0x746c80, 0x938a9a]; for (const f of FALLS) for (let i = 0; i < 9; i++) { const out = .75 + r() * 1.5, across = (r() < .5 ? -1 : 1) * (f.w * .3 + r() * f.w * .55), size = .45 + r() * .5; boulder(M, f.x + f.nx * out + f.nz * across, f.foot - .3 * size, f.z + f.nz * out - f.nx * across, size, r, wet); } }
  // The culverts: arches of pale voussoirs round dark mouths in the island's south face, a keystone, a sill and ivy.
  for (const c of CULVERTS) { const R2 = frame(v, c.x, c.z, "south", 0), sill = .5, spring = 1.9, rad = 1.05;
    R2.block(0, sill, .05, 1.8, spring - sill + rad * .9, .3, 0x0e0c14);
    for (const s of [-1, 1]) for (let y = -1.7; y < spring; y += .45) R2.block(s * (rad + .1), y, .1, .42, .44, .5, vary(pick(pale, r), .05, r));
    for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI; R2.block(Math.cos(a) * (rad + .1), spring + Math.sin(a) * (rad + .1) - .2, .12, .42, .42, .54, vary(k === 4 ? 0xbcb399 : pick(pale, r), .04, r)); }
    R2.block(0, spring + rad + .1, .16, .56, .5, .58, 0xbcb399); R2.block(0, sill - .14, .2, 2.1, .16, .6, QUARRY[1]);
    if (R2.grow) for (const [x, size] of [[-2.1, .5], [-1.3, .2], [1.9, .56]]) onWall(R2, "trail", x + (rv() - .5) * .3, .36, rv, { y: spring + rad + .55, size: size * (.85 + rv() * .3) });
    else for (let k = 0; k < 9; k++) { const x = (r() - .5) * 3.4, len = .8 + r() * 1.8; for (let y = 0; y < len; y += .2) R2.block(x + Math.sin(y * 3 + k) * .08, spring + rad + .5 - y, .42, .18 + r() * .14, .2, .06, vary(pick(C.hedge, r), .1, r)); } }
  return v.build({ detailShadows: false, small: SMALL, glow: GLOW });
}

// The parts that change: Rowan's stall, the bench, the two homes, the gathering spots.
export function buildStall(open) {
  const v = new Voxels(), s = FIXTURES.stall, f = at(v, s.x, s.z, s.facing), r = seeded(223); stall(f, 0, 0, open);
  // Pumpkins by the stall: a display when it's open, a few waiting when it isn't.
  if (open) { for (const [x, z, k, kind] of [[-1.3, 2, .5, "orange"], [-.7, 2.2, .38, "white"], [1.3, 2.1, .46, "gold"], [.8, 2.3, .34, "green"]]) pumpkin(f, x, z, k, r, kind); jackOLantern(f, -1.3, 2, .4, r, 1, .5); }
  else for (const [x, z, k] of [[-1.4, 1.8, .45], [1.2, 1.6, .36]]) pumpkin(f, x, z, k, r);
  return v.build({ glow: GLOW });
}
export function buildBench(mended) { const v = new Voxels(), b = FIXTURES.bench; bench(at(v, b.x, b.z, b.facing), 0, 0, mended); return v.build(); }
export function buildHomes(built) {
  const v = new GardenVoxels(), r = seeded(211), R = onGround(v);
  // Rowan's plot (02: x 66-82, z 8-28, door at x 66 facing west); Elowen's (01: x 28-48, door at x 48 facing east).
  workshop(at(v, 66.6, 20, "west"), !!built["rowan-workshop"], r);
  conservatory(at(v, 47.4, 20, "east"), !!built["elowen-conservatory"], r);
  for (const [x0, z0, x1, z1] of [[67, 9, 81.5, 9], [67, 27, 81.5, 27], [81.5, 9, 81.5, 27]]) picketFence(R, x0, z0, x1, z1, r);
  for (const [x0, z0, x1, z1] of [[28.5, 11, 46.5, 11], [28.5, 29, 46.5, 29], [28.5, 11, 28.5, 29]]) picketFence(R, x0, z0, x1, z1, r);
  // Borders along the fences, and each garden's trees.
  flowerBed(R, 67.6, 9.6, 81, 10.6, r, [0xf08a3a, 0xf5d04a, 0xe0403a]); flowerBed(R, 75, 25.4, 81, 26.4, r, [0xf08a3a, 0xf5d04a]);
  flowerBed(R, 29.2, 11.6, 39, 12.6, r, [0x9a6ae0, 0xf28fb5, 0xf6f0f5]); flowerBed(R, 29.2, 27.4, 38.5, 28.4, r, [0x9a6ae0, 0x6a8ef0, 0xf6f0f5]);
  canopyTree(R, 70.6, 25.4, 1.5, r, C.crimson, { cell: .32 }); canopyTree(R, 79, 21, 1.1, r, C.golden); canopyTree(R, 78.6, 13.4, 1, r, C.green);
  canopyTree(R, 31, 25.5, 1.25, r, C.golden); canopyTree(R, 31.5, 14.5, 1, r, C.crimson); canopyTree(R, 35.5, 20, .9, r, C.green);
  // A vegetable patch behind the workshop; a herb bed by the library.
  for (let i = 0; i < 4; i++) { R.block(76 + i * 1.3, 0, 17, .9, .12, 5, 0x4c3324); R.block(76 + i * 1.3, .12, 17, .62, .07, 4.8, 0x5a3e2a); for (let k = 0; k < 9; k++) vegetable(raised(R, .17), 76 + i * 1.3 + (r() - .5) * .16, 14.85 + k * .54, r, i % 2 ? "cabbage" : "tops"); }
  for (let k = 0; k < 8; k++) flower(R, 34 + (k % 4) * .6, 16 + (k >> 2) * .6, 0x9a6ae0, r, 1.2);
  // Doorstep lanterns, and a scarecrow in Rowan's vegetables.
  jackOLantern(at(v, 47.95, 17.6, "east"), 0, 0, .5, r, 0); jackOLantern(at(v, 47.95, 22.2, "east"), 0, 0, .42, r, 2); pumpkin(R, 48, 22.9, .34, r, "white");
  jackOLantern(at(v, 66.05, 18.4, "west"), 0, 0, .5, r, 1); jackOLantern(at(v, 66.05, 21.6, "west"), 0, 0, .44, r, 0); pumpkin(R, 66, 17.7, .36, r, "gold");
  scarecrow(at(v, 80.6, 17.5, "west"), 0, 0, r, 0);
  const group = v.build({ glow: GLOW });
  group.userData.visualBudget = { boxes: v.solid.length + v.glow.length, addedLights: 0 };
  return group;
}
export function buildNodes(ready, state) {
  const v = new Voxels(), live=[];
  for (const n of LAYOUT.NODES.filter(n=>n.district==="green")) {
    const p=villageNodePosition(state,n),x=dv(p.x),z=dv(p.z),on=ready(n.id),[ox,oz]=gather(x,z);
    const r=seeded([...n.id].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0),307)>>>0);
    node(atSpread(v,x,z,["south","east","north","west"][Math.round(ox+oz)%4]),n.material,on,r);
    if(on)live.push({id:n.id,x:p.x,z:p.z});
  }
  const built=native(v.build({glow:GLOW}));built.userData.resourceSites=live;
  built.userData.blightSites=live.filter(p=>LAYOUT.NODE_BY_ID[p.id]?.kind==="blight");
  return built;
}

// ---- Beyond the Green: the four districts, after the concept atlas -----------------
export function buildBeyond({ closedGates = true } = {}) {
  const v = new ChunkedVoxels(28), r = seeded(401), base = onGround(v), cables = [];
  // Each district is drawn in its own place on the grid and moved to where it now stands (SHIFT).
  const district = (d) => { const [dx, dz] = SHIFT[d]; return { R: { block: (x, y, z, w, h, dd, c, g) => { base.block(x + dx, y, z + dz, w, h, dd, c, g); }, mark: (k, x, y, z) => base.mark(k, x + dx, y, z + dz), grow: (k, x, z, o) => base.grow(k, x + dx, z + dz, o) }, fr: (x, z, facing) => at(v, x + dx, z + dz, facing), road: (x, z, pad) => onRoad(x + dx, z + dz, pad), dx, dz }; };
  const near = (x, z, list, d) => list.some(([a, b]) => Math.hypot(x - a, z - b) < d);
  const onRoad = (x, z, pad = 1.2) => ROADS.some((rd) => rd.points.some((p, i) => i && Math.abs(x - (p[0] + rd.points[i - 1][0]) / 2) < Math.abs(p[0] - rd.points[i - 1][0]) / 2 + rd.width / 2 + pad && Math.abs(z - (p[1] + rd.points[i - 1][1]) / 2) < Math.abs(p[1] - rd.points[i - 1][1]) / 2 + rd.width / 2 + pad));

  {
  const { R, fr, road } = district("copse");
  // ---- Moonroot Copse (west, on its shelf): a deep wood of moonroots, autumn crowns and dark pines,
  // glowing toadstools, Mabel's haberdashery and Tansy's herb cottage in fenced gardens, a moonstone circle.
  const copseKeep = (x, z) => road(x, z, 1.4) || (x > 4 && x < 27.5 && (z > 40.5 && z < 57 || z > 59 && z < 79.5)) || x > 3 && x < 23 && z > 79 && z < 93 || Math.hypot(x - 32, z - 90) < 4.5 || x > 37.4 || z < 41;
  for (let i = 0, n = 0; i < 1600 && n < 95; i++) { const x = 0 + r() * 38.5, z = 41 + r() * 56; if (copseKeep(x, z)) continue; n++; const k = r(); k < .45 ? twistedTree(R, x, z, 1 + r() * .7, r) : k < .68 ? canopyTree(R, x, z, 1 + r() * .5, r, pick([C.crimson, C.golden, C.violet], r), { cell: .5 }) : k < .86 ? pine(R, x, z, 1 + r() * .5, r) : spookyTree(R, x, z, .9 + r() * .4, r); }
  for (let i = 0; i < 160; i++) { const x = r() * 38, z = 41 + r() * 56; if (road(x, z, .6)) continue; r() < .55 ? glowShroom(R, x, z, r, r() < .5 ? 0x7fe8d0 : 0xd59cff) : r() < .6 ? bush(R, x, z, .9, r, [0x3f5a4a, 0x4a6a52, 0x5a3a5a]) : flower(R, x, z, pick([0x9a6ae0, 0xd6a6ff, 0xf6f0f5], r), r); }
  cottage(fr(24, 48, "east"), { w: 8, d: 7, h: 3.2, roof: C.slatePlum, plaster: C.plasterRose, r, doorColour: 0x6a2f58, shutter: 0x8a4a6a, sign: C.plum, ridge: "z" });
  { const aw = fr(24, 48, "east"); for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) aw.block(-3.6 + i * .44 + .22, 2.6 - k * .14, .5 + k * .4, .44, .1, .42, i % 2 ? C.cream : 0x6a2f58);
    for (const dx of [-2.4, 2.4]) { aw.block(dx, 0, 1.4, .5, 1.6, .5, 0xf0e6d8); aw.block(dx, 1.6, 1.4, .3, .3, .3, 0xd8c8b0); aw.block(dx, .5, 1.4, .7, .9, .5, pick([0x6a2f58, 0x3d4a7a, 0xa8172c], r)); } }
  for (const [x0, z0, x1, z1] of [[6, 41, 23, 41], [6, 56, 23, 56], [6, 41, 6, 56], [6, 60, 23, 60], [6, 78, 23, 78], [6, 60, 6, 78]]) picketFence(R, x0, z0, x1, z1, r);
  for (let i = 0; i < 4; i++) flowerBed(R, 8 + i * 3.4, 43, 10.4 + i * 3.4, 46, r, [[0xd6407a, 0xf6f0f5], [0x9a6ae0, 0xf5d04a], [0xf28fb5, 0xd6407a], [0xf08a3a, 0x9a6ae0]][i], 6);
  cottage(fr(24, 68, "east"), { w: 8, d: 7, h: 3, roof: C.roofMoss, plaster: C.plasterSage, r, doorColour: 0x4a6a3a, shutter: 0x4a6a3a });
  pottingHouse(fr(20, 74.5, "east"), r);
  for (let i = 0; i < 6; i++) { const x = 9 + (i % 3) * 4, z = 63 + (i >> 1 & 1) * 0 + Math.floor(i / 3) * 5; R.block(x, 0, z, 3, .45, 1.6, C.wood); const bed = raised(R, .45); for (let k = 0; k < 9; k++) flower(bed, x - 1.2 + (k % 3) * 1.2, z - .5 + (k / 3 | 0) * .5, pick([0x6aa84f, 0x9a6ae0, 0x5d9440, 0xf6f0f5], r), r, 1.3); }
  if (R.grow) R.grow("arch", 17, 61, { shape: 0, size: .94, light: .5, warm: .4 });
  else for (let k = 0; k < 9; k++) { const a = k / 8 * Math.PI; R.block(17 + Math.cos(a) * 1.4, Math.sin(a) * 2.6, 61, .3, .3, .3, k % 2 ? 0xf6f0f5 : C.hedge[1]); }
  cauldron(R, 27.4, 65.4, r); for (const [x, z] of [[26.6, 50.4], [26.4, 45.4], [26.4, 70.4], [26.6, 65.8]]) jackOLantern(fr(x, z, "east"), 0, 0, .46, r, (x * 3) | 0);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; R.block(32 + Math.cos(a) * 3.2, 0, 90 + Math.sin(a) * 3.2, .8, 2.2 + (i % 3) * .5, .6, vary(0x9a9aac, .08, r)); R.block(32 + Math.cos(a) * 3.2, 1.2, 90 + Math.sin(a) * 3.2 + .32, .3, .3, .03, 0x9ff8e8, true); }
  for (let i = 0; i < 10; i++) gravestone(fr(8 + (i % 5) * 2.6, 84 + (i / 5 | 0) * 3, "east"), 0, 0, r, i);
  // The bramble arch at the top of the Copse stairs.
  if (R.grow) R.grow("bramble", 30, 40.6, { ramp: "hedge", light: .46, warm: .3 });
  else for (let i = 0; i < 17; i++) { const a = i / 16 * Math.PI; R.block(30 + Math.cos(a) * 3.4, Math.sin(a) * 3.8, 40.6, .8, .8, .8, vary(0x3f5a3a, .12, r)); if (i % 2) R.block(30 + Math.cos(a) * 3.4, Math.sin(a) * 3.8 + .5, 40.2, .2, .2, .2, 0x7a2a6a); }
  if (closedGates && R.grow) for (let i = 0; i < 11; i++) R.grow("bush", 27.3 + (i % 6) * 1.1 + (i > 5 ? .5 : 0), 40.6 + (r() - .5) * .3, { y: i > 5 ? .95 : 0, ramp: i % 3 ? "hedge" : "plum", size: .66 + r() * .14, shape: i, turn: r() * 6.28, light: .3 + r() * .3, warm: r() });
  else if(closedGates)for (let i = 0; i < 40; i++) R.block(27 + r() * 6, r() * 2.4, 40.2 + r() * .8, .3, .3, .3, pick([0x3f5a3a, 0x2f4a32, 0x7a2a6a, 0x5a2a4a], r));

  }
  {
  const { R, fr, road } = district("quarry");
  // ---- Lantern Quarry (its island): Opal's studio and Cinder's restaurant on the lower tier,
  // the cut terraces, a crane, block stacks, a mine cart and the Lantern Spire on the upper.
  studio(fr(51.6, 54, "east"), r);
  restaurant(fr(66.6, 50, "west"), r);
  for (const [x, z, k] of [[47.6, 46, 1], [76.6, 46, .9], [79, 56, 1.1], [46.6, 67, .9], [75.4, 69.4, 1]]) canopyTree(R, x, z, k, r, pick([C.crimson, C.golden], r), { cell: .4 });
  // The cut face at the back, stepped where the blocks came out, moonstones in its seams and green creeping back.
  for (let k = 0; k < 4; k++) for (let i = 0; i < 6 - k; i++) { const x = 48 + i * 1.6 + k * .8, z = 66 + k * 1.2; R.block(x, k * .9, z, 1.6, .9, 1.6, vary(pick(QUARRY, r), .05, r)); if (k < 3 && r() < .4) onWall(R, r() < .5 ? "trail" : "creeper", x, z - .84, r, { y: k * .9 + (r() < .5 ? .86 : 0), size: .5 + r() * .3 }); }
  for (const [x, z, k, y] of [[47.4, 64.4, 1, 0], [52.7, 65, .8, 0], [55, 66.9, .7, .9], [49.6, 66.4, .6, .9], [74.2, 67.6, 1.15, 0], [79, 61, .9, 0]]) moonstones(R, x, z, r, k, y);
  for (const [x, z, high] of [[70.3, 60.3, 2], [72.2, 60.6, 3], [71.2, 62.3, 1], [73.8, 61.9, 2], [69.4, 68.8, 1], [76.6, 60.2, 1], [79, 68.6, 2], [47.2, 60.4, 2], [49.2, 59.9, 1]]) cutStone(R, x, z, r, { high });
  derrick(fr(77.5, 65.5, "west"), r);
  // The masons' bench under its awning: a moth half carved out of its block, mallets, a barrel and coiled rope.
  { const b = fr(69.6, 65.8, "south"); for (const sx of [-1.5, 1.5]) for (const sz of [-.9, .9]) b.block(sx, 0, sz, .14, 2.5 + (sz < 0 ? .4 : 0), .14, C.timber); for (let i = 0; i < 8; i++) b.slab?.(-1.55 + i * .443, 2.76, 0, .44, .05, 2.3, i % 2 ? C.cream : 0x6a4a7a, { pitch: .21, whole: true });
    b.block(0, 0, 0, 2.2, .72, .9, C.wood); b.block(0, .72, 0, 2.4, .1, 1.06, C.woodLight); b.block(-.5, .82, 0, .74, .5, .6, QUARRY[2]); b.slab?.(-.72, 1.46, 0, .46, .1, .34, QUARRY[2], { roll: -.4, whole: true }); b.slab?.(-.28, 1.46, 0, .46, .1, .34, QUARRY[0], { roll: .4, whole: true }); b.block(-.5, 1.3, 0, .16, .34, .16, QUARRY[0]);
    b.block(.42, .82, .2, .1, .1, .5, C.woodLight); b.block(.42, .82, -.1, .3, .2, .2, 0x5a4636); b.block(.86, .82, .1, .05, .05, .42, C.iron); lantern(b, .95, .82, -.3, .6); b.block(1.9, 0, .4, .62, .82, .62, C.wood); b.block(1.9, .2, .4, .68, .07, .68, C.iron); b.block(1.9, .6, .4, .68, .07, .68, C.iron); b.block(1.9, .8, .4, .5, .04, .5, 0x3c5a74); for (let k = 0; k < 3; k++) b.block(-1.8, k * .12, .6, .62 - k * .06, .12, .62 - k * .06, 0x9a835c); }
  for (let x = 47; x < 70; x += .6) { R.block(x, .02, 62.6, .5, .04, .1, C.iron); R.block(x, .02, 63.6, .5, .04, .1, C.iron); R.block(x, 0, 63.1, .16, .06, 1.3, C.timber); }
  // Its ore cart: planks in an iron frame on round wheels, stone and a moonstone in the load.
  { const c = fr(56, 63.1, "east"); c.block(0, .36, 0, .96, .12, 1.7, C.iron); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) c.slab?.(s * (.5 + k * .035), .62 + k * .24, 0, .07, .23, 1.66 + k * .06, vary(0x6a4a34, .08, r), { roll: s * -.14, whole: true }); c.block(0, .48, s * .84, .98, .72, .08, vary(0x6a4a34, .08, r)); for (const t of [-.5, .5]) { for (const a of [0, .785]) c.slab?.(s * .6, .28, t, .09, .46, .46, C.iron, { pitch: a, whole: true }); c.block(s * .62, .2, t, .12, .16, .16, C.brass); } for (const y of [.5, 1.12]) c.block(0, y, s * .9, 1.12, .07, .06, C.iron); }
    for (const [x, z, k] of [[-.2, -.4, .5], [.2, .1, .44], [-.12, .5, .4], [.22, -.5, .34]]) c.block(x, .84, z, k, k * .9, k, vary(pick(QUARRY, r), .05, r)); moonstones(c, .02, .2, r, .5, 1.16); }
  for (const [x, z] of [[61.4, 44.6], [61.4, 52], [54.6, 51], [54.6, 57.4], [61.4, 59.6], [54.6, 64]]) jackOLantern(fr(x, z, x > 58 ? "west" : "east"), 0, 0, .5, r, (z * 7) | 0);
  lanternSpire(fr(64, 66.5), r);
  for (let i = 0; i < 30; i++) { const x = 45 + r() * 36, z = 44 + r() * 26; if (road(x, z, .8) || (x > 44 && x < 53 && z > 49 && z < 59) || (x > 60 && x < 76 && z > 44 && z < 56) || Math.hypot(x - 64, z - 66.5) < 3.5) continue; bush(R, x, z, .8, r, C.green); }

  }
  {
  const { R, fr, road, dx, dz } = district("moor");
  // ---- Carnival Moor (east, raised): an arch over the road in, Corvus's big top and his caravan, two smaller tents,
  // game booths, a market row under lights, the carousel's steps, and the Baron's velvet manor on its own crag.
  fairArch(fr(FAIR.arch.x, FAIR.arch.z, FAIR.arch.facing), { span: FAIR.arch.span, r });
  for (const t of FAIR.tents) bigTop(fr(t.x, t.z, t.facing), { ...t, r });
  caravan(fr(FAIR.caravan.x, FAIR.caravan.z, FAIR.caravan.facing), r);
  FAIR.booths.forEach((b, i) => fairBooth(fr(b.x, b.z, b.facing), b.kind, [0xa8172c, 0x4b3a8a, 0x2a7a6a, 0xc8407a, 0x2f5a9a][i], C.cream, r));
  [[0xa8172c, C.cream], [0x3a5a9a, C.cream], [0x3f7a4a, 0xf0c252], [0x6a3a8a, 0xf0c252]].forEach(([a, b], i) => { const s = FAIR.stalls[i]; marketStall(fr(s.x, s.z, s.facing), a, b, s.goods, r); });
  carouselSteps(fr(FAIR.carousel.x, FAIR.carousel.z, "south"), 0, 0, r);
  ringmastersMirror(fr(FAIR.mirror.x, FAIR.mirror.z, FAIR.mirror.facing), r); highStriker(fr(FAIR.striker.x, FAIR.striker.z, FAIR.striker.facing), r); popcornCart(fr(FAIR.popcorn.x, FAIR.popcorn.z, FAIR.popcorn.facing), r);
  for (const h of FAIR.hay) { hayBale(R, h.x, h.z, r, h.high); pumpkin(R, h.x + .75, h.z + .4, .4, r, h.high ? "gold" : "orange"); }
  // Fairy lights: along the booths, over the midway and down the market row.
  for (const [ax, az, bx, bz] of [[86, 40, 90, 52], [88, 26, 88, 22], [86.4, 18.6, 102.6, 18.6]]) { if (road(ax, az, .4) || road(bx, bz, .4)) continue; for (const [x, z] of [[ax, az], [bx, bz]]) { R.block(x, 0, z, .16, 3.6, .16, C.timber); R.block(x, 3.6, z, .24, .24, .24, C.gold); } festoon(base, ax + dx, 3.5, az + dz, bx + dx, 3.5, bz + dz, 18, .7, undefined, cables); }
  for (const z of [21.8, 39.8]) { R.block(113.4, 0, z, .18, 4, .18, C.timber); R.block(113.4, 4, z, .3, .3, .3, C.gold); }
  festoon(base, 113.4 + dx, 3.9, 21.8 + dz, 113.4 + dx, 3.9, 39.8 + dz, 26, .9, [0xff9a30, 0xe85a9a, 0xffd06a, 0x9a8aff], cables);
  for (const [z0, z1] of [[21.8, 30.8], [30.8, 39.8]]) festoon(base, 113.4 + dx, 3.9, z0 + dz, 118.2 + dx, 3.2, (z0 + z1) / 2 + dz, 10, .4, [0xffb84a, 0xe85a9a], cables);
  const fair = (x, z, more) => FAIR_BODIES.some((b) => b.r ? Math.hypot(x - b.x, z - b.z) < b.r + more : Math.abs(x - b.x) < b.w / 2 + more && Math.abs(z - b.z) < b.d / 2 + more) || z < 19 && x < 104 || x > 112.6 && z > 21 && z < 40.6 || x > 105.6 && z > 39.4 && z < 48.8;
  for (let i = 0; i < 46; i++) { const x = 86 + r() * 34, z = 13 + r() * 40; if (road(x, z, 1) || fair(x, z, 1.4)) continue; const k = r(); k < .35 ? bush(R, x, z, .9, r, [0x6a4a7a, 0x7d5a8a, 0x5a4a3a]) : k < .55 ? pumpkin(R, x, z, .35 + r() * .3, r, pick(["orange", "gold", "white"], r)) : k < .7 ? jackOLantern(fr(x, z, "west"), 0, 0, .45, r, i) : k < .85 ? spookyTree(R, x, z, .9 + r() * .4, r) : canopyTree(R, x, z, 1 + r() * .4, r, pick([C.crimson, C.golden, C.violet], r), { cell: .42 }); }
  manor(fr(97, 64, "east"), r);
  for (const [x0, z0, x1, z1] of [[90, 56, 104.6, 56], [90, 72, 104.6, 72], [104.6, 56, 104.6, 61.4], [104.6, 66.6, 104.6, 72]]) { railing(R, x0, z0, x1, z1, 1.4); for (const [x, z] of [[x0, z0], [x1, z1]]) brickPier(R, x, z, 1.8, r, "lamp"); }
  for (const [x, z] of [[101, 58], [101, 70], [92, 58.5], [92, 70]]) topiary(R, x, z, 1.1, r, true);
  fountain(R, 101.5, 64, .9, r); for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, d = 2 + r() * 1.4; bush(R, 101.5 + Math.cos(a) * d * .6, 64 + Math.sin(a) * d, .7, r, [0x7a1a2a, 0x8a2236, 0x3f5a35]); }

  }
  {
  const { fr, dz } = district("marsh");
  // ---- Mirror Marsh (low, behind it all): village-marsh.js, and the observatory's tower on its own island.
  buildMarsh({ v, R: base, H, isWater, islands: MARSH_ISLANDS, road: onRoad, tower: { x: OBSERVATORY.x, z: OBSERVATORY.z + dz, r: OBSERVATORY.r } });
  observatory(fr(OBSERVATORY.x, OBSERVATORY.z, "south"));
  }
  // The districts' gates, shut for now: lantern-topped pillars.
  for (const g of GATES) if (g.id !== "copse-gate" && g.id !== "quarry-bridge") for (const s of [-1, 1]) { const moor = g.id.startsWith("moor"), p = at(v, g.x + (moor ? 0 : s * 3.6), g.z + (moor ? s * 3.6 : 0)); for (let k = 0; k < 5; k++) p.block(0, k * .6, 0, .9, .6, .9, C.stone[k % 4]); p.block(0, 3, 0, 1.1, .14, 1.1, C.stone[3]); lantern(p, 0, 3.14, 0, .8); }
  const group = v.build({ glow: GLOW }), wire = cableMesh(cables); if (wire) group.add(wire);
  return group;
}

// ---- The horizon: woods, mountains and the night sky --------------------------------
// Lantern Night: a deep indigo sky with a plum glow low down, stars and a big moon over the woods.
export const SKY = Object.freeze({ top: 0x03030c, middle: 0x0b0a24, horizon: 0x241838, low: 0x180f22, fog: 0x150f26 });
// ---- The woods between the districts ----------------------------------------------
// Open ground inside the valley that isn't the Green, a district, a road or water grows
// woods: autumn crowns in patches of one colour (violet, magenta, gold, crimson, teal), as
// in the concept painting, pines thickening towards the hills, bushes and glowing toadstools
// underneath, lamps along the roads through them and a signpost where the roads part.
const nearRoad = (x, z, pad) => ROADS.some((rd) => rd.points.some((p, i) => i && Math.abs(x - (p[0] + rd.points[i - 1][0]) / 2) < Math.abs(p[0] - rd.points[i - 1][0]) / 2 + rd.width / 2 + pad && Math.abs(z - (p[1] + rd.points[i - 1][1]) / 2) < Math.abs(p[1] - rd.points[i - 1][1]) / 2 + rd.width / 2 + pad));
export function buildWoods() {
  const v = spreadVoxels(30), R = onSpread(v), r = seeded(611), RL = GROUND_REALM;
  const clear = (x, z) => !(x>-101&&x<-30&&z>44&&z<118)&&!(x>-37&&x<3&&z>94&&z<109)&&!terraceAt(x, z) && !rampAt(x, z) && !isWater(x, z) && !(x > -1 && x < 121 && z < GREEN_NORTH+1.5);
  const open = (x, z, pad) => clear(x, z) && !nearRoad(x, z, pad) && !GATES.some((g) => Math.hypot(g.x - x, g.z - z) < 7) && [[pad, 0], [-pad, 0], [0, pad], [0, -pad]].every(([a, b]) => clear(x + a, z + b));
  const crowns = [C.violet, C.magenta, C.golden, C.crimson, C.teal, C.leaves, C.violet, C.golden];
  // Nothing tall between the lanes and the falls.
  const glade = (x, z) => FALLS.some((f) => f.nx && Math.abs(z - f.z) < 6.5 && (x - f.x) * f.nx > 0 && (x - f.x) * f.nx < 22);
  const patch = (x, z) => crowns[Math.floor((Math.sin(x * .085 + z * .047) + Math.sin(z * .103 - x * .041 + 1.3) + 2) * 2) % crowns.length];
  let trees = 0;
  // Grown over the spread realm, each spot asking the old grid whether it is woodland; the town square stays open.
  for (let gx = RL.x0 + 1.5; gx < RL.x1 - 1; gx += 4.2) for (let gz = RL.z0 + 1.5; gz < RL.z1 - 1; gz += 4.2) {
    const x = gx + (r() - .5) * 3.4, z = gz + (r() - .5) * 3.4, [ox, oz] = gather(x, z);
    if (inTownSquare(x, z) || !open(ox, oz, 2.8) || glade(ox, oz)) continue;
    const edge = Math.min(x - RL.x0, RL.x1 - x, z - RL.z0, RL.z1 - z), k = r();
    if (k < (edge < 14 ? .5 : .2)) pine(R, x, z, .95 + r() * .7, r);
    else if (k < .93) canopyTree(R, x, z, 1 + r() * .65, r, r() < .82 ? patch(x, z) : pick(crowns, r), { cell: .8, litter: false });
    else spookyTree(R, x, z, 1 + r() * .5, r);
    trees++;
    if (r() < .45) { const a = r() * 6.28, d = 1.4 + r(); if (clear(ox + Math.cos(a) * d, oz + Math.sin(a) * d)) bush(R, x + Math.cos(a) * d, z + Math.sin(a) * d, .8 + r() * .5, r); }
    if (r() < .05) glowShroom(R, x + 1, z + .6, r);
  }
  // Lamps along the roads through the woods and the Green's cross road (LAMPS 25 to 38).
  for (const l of LAMPS.slice(25, 39)) lampPost(R, sx(l.x, l.z), sz(l.x, l.z), 3.4, r, 1);
  // A signpost where the roads part north of the Green: the Quarry ahead, the Copse west, the Moor east.
  { const [x, z] = spread(62.6, 38.4); R.block(x, 0, z, .18, 2.7, .18, C.timber); R.block(x, 2.7, z, .26, .12, .26, C.iron);
    for (const [y, dx, dz, col] of [[2.3, 0, .55, 0xc9a25f], [1.9, -.6, 0, 0x5a8a5a], [1.5, .6, 0, 0x9a3a5a]]) { R.block(x + dx, y, z + dz, dx ? 1.1 : .14, .26, dz ? 1.1 : .14, col); R.block(x + dx * 1.55, y + .04, z + dz * 1.55, dx ? .2 : .1, .18, dz ? .2 : .1, col); } }
  const group = native(v.build({ detailShadows: false, small: SMALL })); group.userData.trees = trees; return group;
}

export function buildHorizon() {
  const group = new THREE.Group(), v = spreadVoxels(70), r = seeded(503), R = onSpread(v), REALM = GROUND_REALM;
  // A ring of woods round the realm: dark pines, autumn crowns and bare trees.
  for (let i = 0; i < 360; i++) {
    const side = i % 4, x = side === 0 ? REALM.x0 - 46 + r() * 44 : side === 1 ? REALM.x1 + 2 + r() * 44 : REALM.x0 - 46 + r() * (REALM.x1 - REALM.x0 + 92);
    const z = side === 2 ? REALM.z0 - 40 + r() * 38 : side === 3 ? REALM.z1 + 2 + r() * 40 : REALM.z0 - 40 + r() * (REALM.z1 - REALM.z0 + 80);
    if (x > sx(-2, 0) && x < sx(122, 0) && z > -32 && z < 1) continue;
    const k = r(); k < .55 ? pine(R, x, z, 1.1 + r() * 1.3, r) : k < .8 ? canopyTree(R, x, z, 1 + r() * .6, r, pick([C.crimson, C.golden, C.violet], r), { cell: .8, litter: false }) : spookyTree(R, x, z, 1.2 + r() * .8, r);
  }
  // The slopes nearest the valley: copses of pine and autumn trees with glades between them, stones breaking through the
  // turf, and ferns and gorse about their feet.
  for (let i = 0; i < 420; i++) {
    const side = i % 5, along = r(), out = 1.6 + r() * r() * 27, x = side < 3 ? REALM.x0 - 6 + along * (REALM.x1 - REALM.x0 + 12) : side === 3 ? REALM.x0 - out : REALM.x1 + out, z = side < 3 ? REALM.z1 + out : REALM.z0 + 14 + along * (REALM.z1 - REALM.z0 - 14), k = r(), wood = Math.sin(x * .11 + 1.3) * Math.cos(z * .13 - x * .04) + Math.sin(x * .27 - z * .19) * .4, size = r();
    if (wood > -.12) k < .56 ? pine(R, x, z, .9 + size * 1.2, r) : k < .9 ? canopyTree(R, x, z, .9 + size * .7, r, pick([C.crimson, C.golden, C.violet, C.magenta, C.teal, C.leaves], r), { cell: .8, litter: false }) : spookyTree(R, x, z, 1.1 + size * .7, r);
    else if (k < .3) boulder(R, x, -.1, z, .7 + size * 1.3, r); else if (k < .7) fern(R, x, z, r, size < .5 ? "rust" : "pine", 1.1 + size * .8); else bush(R, x, z, .8 + size * .5, r, size < .3 ? [0x6a4a8a, 0x7a58a0] : undefined);
  }
  group.add(native(v.build({ shadows: false })), native(buildMountains()));
  // The sky: a dome shaded from near-black overhead to plum at the horizon, with stars in it.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(SKY.top) }, middle: { value: new THREE.Color(SKY.middle) }, horizon: { value: new THREE.Color(SKY.horizon) }, low: { value: new THREE.Color(SKY.low) }, moon: { value: new THREE.Vector3(.36, .42, -.83).normalize() } },
    vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "uniform vec3 top, middle, horizon, low, moon; varying vec3 vDir;",
      "float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
      "float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(vec3(i, 1.)), hash(vec3(i + vec2(1., 0.), 1.)), f.x), mix(hash(vec3(i + vec2(0., 1.), 1.)), hash(vec3(i + vec2(1., 1.), 1.)), f.x), f.y); }",
      "float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= .5; } return s; }",
      "void main() { vec3 d = normalize(vDir); float y = d.y;",
      "  vec3 c = y > .3 ? mix(middle, top, smoothstep(.3, .95, y)) : y > 0. ? mix(horizon, middle, smoothstep(0., .3, y)) : mix(horizon, low, smoothstep(0., -.2, y));",
      // Twilight lingering at the horizon: a rose-plum band under the indigo, as in the concept painting.
      "  float yy = max(y, 0.); c += vec3(.19, .05, .16) * exp(-pow(yy / .07, 2.)) + vec3(.07, .03, .12) * exp(-pow(yy / .22, 2.));",
      // Low banks of cloud: dark plum bodies with rose rims near the horizon, thinning upwards; they hide the stars.
      "  float cl = 0.; vec3 cc = vec3(0.); if (y > 0.) { vec2 q = d.xz / (y + .2) * 1.5; float k = fbm(q + vec2(3.7, 1.3)); float band = smoothstep(.0, .05, y) * (1. - smoothstep(.14, .4, y));",
      "    cl = smoothstep(.5, .74, k) * band; cc = mix(vec3(.07, .045, .12), vec3(.5, .2, .4), smoothstep(.62, .9, k) * (1. - smoothstep(.02, .3, y))); }",
      "  vec3 cell = floor(d * 170.); float h = hash(cell); if (h > .993 && y > .04) { vec3 f = fract(d * 170.) - .5; float s = 1. - smoothstep(.08, .42, length(f)); c += vec3(.92, .9, 1.) * s * (.35 + (h - .993) * 140.) * smoothstep(.04, .3, y) * (1. - cl); }",
      "  c = mix(c, cc, cl * .9);",
      "  float m = max(dot(d, moon), 0.); c += vec3(.55, .5, .85) * (pow(m, 18.) * .35 + pow(m, 90.) * .4) * (1. - cl * .5) + vec3(.6, .5, .8) * pow(m, 6.) * cl * .25;",
      "  gl_FragColor = vec4(c, 1.); }",
    ].join("\n"),
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; group.add(sky); group.userData.sky = sky;
  // The moon: a pale disc with grey seas, and a soft halo.
  const mc = document.createElement("canvas"); mc.width = mc.height = 128; const m = mc.getContext("2d"), mr = seeded(509);
  m.fillStyle = "#fff4e2"; m.beginPath(); m.arc(64, 64, 62, 0, Math.PI * 2); m.fill();
  for (let i = 0; i < 14; i++) { m.fillStyle = `rgba(150,140,170,${.12 + mr() * .18})`; m.beginPath(); m.arc(30 + mr() * 70, 30 + mr() * 70, 6 + mr() * 16, 0, Math.PI * 2); m.fill(); }
  const moonTex = new THREE.CanvasTexture(mc); moonTex.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshBasicMaterial({ map: moonTex, toneMapped: false, fog: false, color: new THREE.Color(1.5, 1.5, 1.5) }));
  const dir = new THREE.Vector3(.36, .42, -.83).normalize(); moon.position.copy(dir).multiplyScalar(420).add(new THREE.Vector3(60, 0, -40)); moon.lookAt(60, 0, -40); group.add(moon);
  const hc = document.createElement("canvas"); hc.width = hc.height = 128; const h2 = hc.getContext("2d"), grad = h2.createRadialGradient(64, 64, 10, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,240,220,.5)"); grad.addColorStop(.35, "rgba(190,170,255,.16)"); grad.addColorStop(1, "rgba(90,70,160,0)"); h2.fillStyle = grad; h2.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, opacity: VILLAGE_SKY_HIGHLIGHTS.haloOpacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.name = "village-moon-halo";
  halo.scale.set(VILLAGE_SKY_HIGHLIGHTS.haloSize, VILLAGE_SKY_HIGHLIGHTS.haloSize, 1); halo.position.copy(moon.position).addScaledVector(dir, -2); group.add(halo);
  return group;
}
// ---- Spreading what was drawn on the old grid ------------------------------------------------------------------
// Every voxel of a group built on the old grid moves with the piece it belongs to (rules/village-spread.js): a small
// box whole, a long one (a road's edge, a rail) stretched across the gap. Plain meshes (water, the fairy-light
// cables) move point by point, or whole if they carry their own placement. Marks (chimney smoke and the like) move
// with their spot. Batches already drawn on the spread ground say so and are left alone; so is a group done once.
const unitBox = (mesh) => { const p = mesh.geometry?.parameters; return mesh.geometry?.type === "BoxGeometry" && p.width === 1 && p.height === 1 && p.depth === 1; };
export function spreadVillage(root) {
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3();
  const walk = (o) => {
    if (o.userData?.spread) return;
    if (o.userData?.slabs) {
      // Slates and boards lean, so none is stretched: each goes with the piece it lies over.
      const a = o.instanceMatrix.array; for (let i = 0; i < a.length; i += 16) { const x = a[i + 12], z = -a[i + 14], [dx, dz] = PIECES[pieceOfBox(x, a[i + 13] - H(x, z), z, .5, .5)]; a[i + 12] += dx; a[i + 14] -= dz; }
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); o.computeBoundingBox?.();
    } else if (o.isInstancedMesh && unitBox(o)) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); m.decompose(pos, quat, scale);
        const w = Math.abs(scale.x), h = Math.abs(scale.y), d = Math.abs(scale.z), x = pos.x, z = -pos.z, y = pos.y - h / 2 - H(x, z);
        let nx, nz, nw = w, nd = d;
        if (w >= SPREAD.long || d >= SPREAD.long) [nx, nz, nw, nd] = spreadBox(x, z, w, d);
        else { const [dx, dz] = PIECES[pieceOfBox(x, y, z, w, d)]; nx = x + dx; nz = z + dz; }
        pos.set(nx, pos.y, -nz); scale.set(Math.sign(scale.x || 1) * nw, scale.y, Math.sign(scale.z || 1) * nd);
        o.setMatrixAt(i, m.compose(pos, quat, scale));
      }
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); o.computeBoundingBox?.();
    } else if (o.userData?.cloth) {
      // Cloth is sewn sheet by sheet, four corners each: every sheet moves whole.
      const a = o.geometry.attributes.position, corner = (i) => [a.getX(i), a.getY(i), a.getZ(i)];
      for (let i = 0; i < a.count; i += 4) { const [dx, dz] = pieceUnder([corner(i), corner(i + 1), corner(i + 2), corner(i + 3)]); for (let k = i; k < i + 4; k++) { a.setX(k, a.getX(k) + dx); a.setZ(k, a.getZ(k) - dz); } }
      a.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
    } else if (o.isMesh && !o.isInstancedMesh) {
      const at = o.position, still = !at.x && !at.y && !at.z && !o.rotation.x && !o.rotation.y && !o.rotation.z;
      if (still) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const [nx, nz] = spread(a.getX(i), -a.getZ(i)); a.setX(i, nx); a.setZ(i, -nz); } a.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox(); }
      else { const [nx, nz] = spread(at.x, -at.z); at.x = nx; at.z = -nz; }
    }
    for (const plant of o.userData?.plants ?? []) { const x = plant.x, z = -plant.z, [dx, dz] = PIECES[pieceOfBox(x, (plant.y ?? 0) - H(x, z), z, .5, .5)]; plant.x += dx; plant.z -= dz; }
    const marks = o.userData?.marks; if (marks && !marks.spread) { for (const list of Object.values(marks)) for (const p of list) { const [nx, nz] = spread(p[0], -p[2]); p[0] = nx; p[2] = -nz; } Object.defineProperty(marks, "spread", { value: true }); }
    for (const c of o.children) walk(c);
  };
  walk(root); root.userData.spread = "done"; return root;
}
// A whole object drawn on the old grid (the stall, the bench) moved with the piece its spot belongs to.
export function spreadWhole(group, x, z) { const [dx, dz] = PIECES[pieceAt(x, z)]; for (const plant of group.userData.plants ?? []) { plant.x += dx; plant.z -= dz; } group.position.x += dx; group.position.z -= dz; group.userData.spread = "done"; return group; }
