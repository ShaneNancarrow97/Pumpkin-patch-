// The wilds round the farm: terraced hills under a thick autumn treeline and
// dark pines, rising away from every side but the lake and fading into the
// night, so the farm never ends at an edge of nothing. The roads the guests use
// run on into the hills, and the hayride's track runs into the trees. Rebuilt
// whenever the farm grows (the meadow, the hayride, a new field), always just
// outside it.
import * as THREE from "three";
import { MAP, PITCH } from "./world.js";
import { seeded } from "./voxels.js";
import { noise } from "./ground.js";
import { fieldWidth } from "./content/festival-meadow.js";
import { fieldDepth } from "./content/farm-layout.js";
import { HAYRIDE_SITE, HAYRIDE_HILLS } from "./content/hayride-layout.js";
import { COOKING_SITE } from "./content/cooking-layout.js";
import { villageGateway } from "./content/village-gateway.js";
import { groundMaterial, LAYER } from "./farm-terrain.js";
import { Planting, plantGeometry, KINDS } from "./farm-foliage.js";

// How far the wilds reach past the farm's edge, and where they fade: fully
// into the night by FADE[1] units out, so their far edge never shows.
export const WILDS = Object.freeze({ reach: 46, fade: [8, 32], chunk: 26, haze: 0x150f24 });
// The farm camera looks north and down at PITCH, so anything standing h tall
// covers the ground up to h * REACH_BACK units north of it on screen.
export const REACH_BACK = 1 / Math.tan(PITCH), CROWN = 1.8;
// A narrow sightline protects the last stretch of the public road and its low
// roadside board. Unlike a ground footprint, this never removes the floor.
export function villageExitViewWindow(state) {
  const g = villageGateway(state);
  return { x0: g.x - 3.5, x1: g.x + 1.2, z0: g.z - 1.2, z1: g.z + 2.2 };
}
export function blocksVillageExitView(view, box) {
  const north = box.z - box.d / 2 - (box.y + box.h / 2) * REACH_BACK;
  const south = box.z + box.d / 2 - (box.y - box.h / 2) * REACH_BACK;
  return box.x + box.w / 2 > view.x0 && box.x - box.w / 2 < view.x1 && north < view.z1 && south > view.z0;
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Where the farm's own ground lies: the rough grass round the first map, the
// yard as it is now, and the hayride station once bought. The wilds start
// beyond all of them.
export function wildsFootprint(state) {
  const rects = [{ x0: -16, x1: MAP.w + 16, z0: -1, z1: MAP.d + 12 }, { x0: -8, x1: fieldWidth(state), z0: -1, z1: fieldDepth(state) + 5 }];
  if (state.hayride?.purchased) { const b = HAYRIDE_SITE.bounds; rects.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, ...HAYRIDE_HILLS.map((h) => ({ ...h }))); }
  if (state.kitchen?.purchased) { rects.push({ ...COOKING_SITE.bounds }, { ...COOKING_SITE.pavingBounds }, { x0: 37.8, x1: 39.8, z0: -6.8, z1: 5.4 }); }
  // Only the strip actually built by farm-village-gate replaces wilds ground.
  rects.push({ ...villageGateway(state).extension });
  return rects;
}
// The roads that carry on into the wilds: the visitors' lane and the west lane
// south, the village road east, and the hayride's track north and south.
export function wildsRoads(state) {
  const roads = [{ x: 33, from: 30, axis: "z" }, { x: -3, from: 30, axis: "z" }, { z: 6.6, from: 50, axis: "x" }];
  if (state.hayride?.purchased) roads.push({ x: HAYRIDE_SITE.departurePortal.x, to: HAYRIDE_SITE.bounds.z0, axis: "z" }, { x: HAYRIDE_SITE.returnPortal.x, from: HAYRIDE_SITE.bounds.z1, axis: "z" });
  if (state.kitchen?.purchased) roads.push({ x: 38.8, to: 5.4, axis: "z" });
  return roads;
}
const outside = (rects, x, z) => {
  let d = Infinity;
  for (const r of rects) {
    const dx = Math.max(r.x0 - x, x - r.x1, 0), dz = Math.max(r.z0 - z, z - r.z1, 0);
    if (!dx && !dz) return -1;
    d = Math.min(d, Math.hypot(dx, dz));
  }
  return d;
};
const roadDistance = (roads, x, z) => Math.min(...roads.map((r) => r.axis === "z"
  ? (z < (r.from ?? -Infinity) || z > (r.to ?? Infinity) ? Infinity : Math.abs(x - r.x))
  : (x < (r.from ?? -Infinity) ? Infinity : Math.abs(z - r.z))));

// The height of the wilds: flat by the farm, rising in terraces to about seven
// units, rolling, and sloping down to the lake at the north. Roads run level.
export function wildsHeight(d, x, z, road) {
  const roll = Math.sin(x * .21 + z * .07) * 1.2 + Math.sin(z * .17 - x * .05) * 1.0 + Math.sin((x + z) * .11) * .8;
  let h = 7 * smooth(2, 26, d) + roll * smooth(3, 12, d);
  h *= smooth(-1, 8, z) * smooth(1.6, 5, road);
  return Math.max(0, Math.round(h * 2) / 2);
}

// What stands in the wilds: how it is grown (farm-foliage.js), and its reach and height at a size of one, from the
// model itself, so nothing is planted where it would hide the farm.
const STANDS = { round: ["farTree", .95], crown: ["dimTree", .92], pine: ["farPine", .72], dead: ["dead", .85] }, SECTOR = 52;
function silhouette(type) {
  const [kind, size] = STANDS[type]; let reach = 0, tall = 0;
  for (let i = 0; i < KINDS[kind].shapes; i++) { const { min, max } = plantGeometry(kind, i).boundingBox; reach = Math.max(reach, -min.x, max.x, -min.z, max.z); tall = Math.max(tall, max.y); }
  return { kind, size, reach: reach * size, tall: tall * size };
}

export function createWilds(scene, state) {
  const group = new THREE.Group(); group.name = "The wilds round the farm"; scene.add(group);
  // What only the play camera can see, since it turns about: the terraces' other sides, and the trees that would
  // stand before the farm in the management view. scene.js shows it while the owner walks.
  const beyond = new THREE.Group(); beyond.name = "The wilds from inside"; beyond.visible = false; beyond.userData.groundFar = true; scene.add(beyond);
  const uniforms = { uHazeRect: { value: new THREE.Vector4() }, uHazeFade: { value: new THREE.Vector2(...WILDS.fade) }, uHazeColour: { value: new THREE.Color(WILDS.haze) } };
  let floor = null;                                                                       // the woodland's ground, painted for the land as it is now
  const shapes = Object.fromEntries(Object.keys(STANDS).map((type) => [type, silhouette(type)]));
  let key = "", diagnostics = null;

  function clear() {
    for (const into of [group, beyond]) for (const child of [...into.children]) { into.remove(child); if (child.isInstancedMesh) child.dispose(); else child.geometry.dispose(); }
    floor?.dispose(); floor = null;
  }
  function build() {
    const rects = wildsFootprint(state), roads = wildsRoads(state), view = villageExitViewWindow(state), r = seeded(9137), inside = seeded(4421);
    const fx0 = Math.min(...rects.map((q) => q.x0)), fx1 = Math.max(...rects.map((q) => q.x1)), fz1 = Math.max(...rects.map((q) => q.z1));
    uniforms.uHazeRect.value.set(fx0, -1, fx1, fz1);
    const X0 = Math.floor(fx0 - WILDS.reach), X1 = Math.ceil(fx1 + WILDS.reach), Z0 = -1, Z1 = Math.ceil(fz1 + WILDS.reach);
    const nx = X1 - X0, nz = Z1 - Z0, hgt = new Float32Array(nx * nz).fill(NaN);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i + .5, z = Z0 + j + .5, d = outside(rects, x, z), k = j * nx + i;
      if (d < 0) continue;
      const road = roadDistance(roads, x, z);
      // Never so tall that, seen from the farm camera, it covers the farm.
      let h = wildsHeight(d, x, z, road);
      while (h > 0 && outside(rects, x, z - h * REACH_BACK) < 0) h -= .5;
      // Keep any foreground terrace below the road's projected sightline;
      // a flat floor remains here, avoiding a black cut-out in the wilds.
      while (h > 0 && blocksVillageExitView(view, { x, y: h / 2, z, w: 1, h, d: 1 })) h -= .5;
      hgt[k] = h;
    }
    // Leaves and moss under the trees, thinning to open grass by the farm; the roads run on in worn stone.
    floor = groundMaterial({ x0: X0, x1: X1, z0: Z0, z1: Z1 }, (x, z) => (roadDistance(roads, x, z) < .95 ? LAYER.path : noise(x * .16, z * .16, 21) * 1.3 + smooth(0, 9, outside(rects, x, z)) > .85 ? LAYER.litter : LAYER.grass),
      { haze: uniforms, perUnit: 2, litter: (x, z) => (roadDistance(roads, x, z) < .95 ? .45 : .7) });
    // The ground, in squares so the renderer skips those out of view: tops in
    // runs of equal height, and the south faces, the only sides the
    // farm camera sees.
    const chunks = new Map(), backs = { pos: [], nor: [], rgb: [], idx: [] };
    const chunk = (x, z) => { const id = `${Math.floor(x / WILDS.chunk)},${Math.floor(z / WILDS.chunk)}`; let c = chunks.get(id); if (!c) chunks.set(id, c = { pos: [], nor: [], rgb: [], idx: [] }); return c; };
    const beside = (i, j) => { const h = i < 0 || i >= nx || j >= nz ? NaN : j < 0 ? -.6 : hgt[j * nx + i]; return Number.isNaN(h) ? 0 : h; };    // the bank drops to the water at the north
    const quad = (c, corners, normal, shade) => {
      const n = c.pos.length / 3;
      for (const p of corners) { c.pos.push(...p); c.nor.push(...normal); c.rgb.push(shade, shade, shade); }
      c.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    let tops = 0;
    for (let j = 0; j < nz; j++) {
      const za = Z0 + j, zb = za + 1;
      for (let i = 0; i < nx;) {
        const k = j * nx + i, h = hgt[k];
        if (Number.isNaN(h)) { i++; continue; }
        let e = i + 1;
        while (e < nx && hgt[j * nx + e] === h && Math.floor((X0 + e) / WILDS.chunk) === Math.floor((X0 + i) / WILDS.chunk)) e++;
        quad(chunk(X0 + i, za), [[X0 + i, h, za], [X0 + i, h, zb], [X0 + e, h, zb], [X0 + e, h, za]], [0, 1, 0], 1); tops++;
        i = e;
      }
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, h = hgt[k], below = j + 1 < nz ? hgt[k + nx] : NaN, south = Number.isNaN(below) ? 0 : below;
        if (Number.isNaN(h) || south >= h || (j + 1 >= nz)) continue;
        const xa = X0 + i;
        quad(chunk(xa, za), [[xa, south, zb], [xa + 1, south, zb], [xa + 1, h, zb], [xa, h, zb]], [0, 0, 1], .62);
      }
      for (let i = 0; i < nx; i++) {
        const h = hgt[j * nx + i]; if (Number.isNaN(h)) continue;
        const xa = X0 + i, xb = xa + 1, north = beside(i, j - 1), west = beside(i - 1, j), east = beside(i + 1, j);
        if (north < h) quad(backs, [[xb, north, za], [xa, north, za], [xa, h, za], [xb, h, za]], [0, 0, -1], .62);
        if (west < h) quad(backs, [[xa, west, za], [xa, west, zb], [xa, h, zb], [xa, h, za]], [-1, 0, 0], .7);
        if (east < h) quad(backs, [[xb, east, zb], [xb, east, za], [xb, h, za], [xb, h, zb]], [1, 0, 0], .7);
      }
    }
    for (const c of [...chunks.values(), backs]) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(c.pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(c.nor, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(c.rgb, 3));
      geo.setIndex(c.idx.length > 65535 ? new THREE.Uint32BufferAttribute(c.idx, 1) : new THREE.Uint16BufferAttribute(c.idx, 1));
      const mesh = new THREE.Mesh(geo, floor); mesh.receiveShadow = true; mesh.name = "Wilds ground"; (c === backs ? beyond : group).add(mesh);
    }

    // The treeline: autumn trees in the first rows, then their simpler kin, dark pines and the odd dead tree over the
    // hills, thinning into the fog. Planted by the sector, so what is out of view is not drawn.
    const hidden = new Planting(), sectors = new Map(), sector = (x, z) => { const id = `${Math.floor(x / SECTOR)},${Math.floor(z / SECTOR)}`; let p = sectors.get(id); if (!p) sectors.set(id, p = new Planting()); return p; };
    const ground = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= nx || j >= nz ? NaN : hgt[j * nx + i]; };
    let trees = 0;
    for (let gx = X0; gx < X1; gx += 2.5) for (let gz = Z0; gz < Z1; gz += 2.5) {
      const x = gx + r() * 2, z = gz + r() * 2, h = ground(x, z), d = outside(rects, x, z), roll = r();
      if (Number.isNaN(h) || d < .8 || d > WILDS.fade[1] - 1 || roadDistance(roads, x, z) < 2.6) continue;
      if (roll > (d < 6 ? .6 : .8 - d / 80)) continue;
      const pick = r(), scale = .85 + r() * .4;
      const type = d < 10 ? (pick < .64 ? "round" : pick < .92 ? "pine" : "dead") : (pick < .5 ? "pine" : pick < .94 ? "crown" : "dead"), like = shapes[type];
      // Reject the whole projected crown, including larger scaled trees; sampling only its northern centre misses
      // corners over service plots.
      const box = { x, y: h + like.tall * scale / 2, z, w: like.reach * scale * 2, h: like.tall * scale, d: like.reach * scale * 2 };
      const covers = rects.some((rect) => blocksVillageExitView(rect, box)) || blocksVillageExitView(view, box);
      if (covers && d < 2.4) continue;
      const pick2 = covers ? inside : r, ramp = type === "pine" ? "pine" : ["crimson", "amber", "plum", "rust", "gold"][(pick2() * 4.6) | 0];
      (covers ? hidden : sector(x, z)).add(like.kind, x, z, { y: h, size: like.size * scale, shape: (pick2() * 6) | 0, turn: ((pick2() * 4) | 0) * Math.PI / 2, ramp, light: .25 + pick2() * .4, warm: pick2() });
      if (!covers) trees++;
    }
    hidden.build(beyond, { place: "wilds", haze: uniforms });
    for (const planting of sectors.values()) planting.build(group, { place: "wilds", haze: uniforms });
    diagnostics = { tops, chunks: chunks.size, trees, hidden: hidden.plants.length, backs: backs.idx.length / 3, bounds: { x0: X0, x1: X1, z0: Z0, z1: Z1 } };
  }
  function sync() {
    const next = wildsFootprint(state).map((q) => `${q.x0},${q.x1},${q.z0},${q.z1}`).join("|") + (state.hayride?.purchased ? "|h" : "");
    if (next === key) return;
    key = next; clear(); build();
  }
  sync();
  return { group, beyond, sync, get diagnostics() { return diagnostics; }, uniforms };
}
