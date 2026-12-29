// The wilds round the farm: rolling hills under a thick autumn treeline and
// dark pines, rising away from every side but the lake and fading into the
// dusk, so the farm never ends at an edge of nothing. The roads the guests use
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
// into the dusk by FADE[1] units out, so their far edge never shows.
export const WILDS = Object.freeze({ reach: 46, fade: [5, 31], chunk: 52, haze: 0x33285c });
// The farm camera looks north and down at PITCH, so anything standing h tall
// covers the ground up to h * REACH_BACK units north of it on screen.
export const REACH_BACK = 1 / Math.tan(PITCH), CROWN = 1.8;
// A narrow sightline protects the last stretch of the public road and its low
// roadside board. Unlike a ground footprint, this never removes the floor. The
// gate stands `tall` over it: whatever is in front of that is kept below it too.
export function villageExitViewWindow(state) {
  const g = villageGateway(state);
  return { x0: g.x - 3.5, x1: g.x + 2.8, z0: g.z - 1.2, z1: g.z + 2.4, gate: g.z + 1.4, tall: 5.4 };
}
export function blocksVillageExitView(view, box) {
  const north = box.z - box.d / 2 - (box.y + box.h / 2) * REACH_BACK;
  const south = box.z + box.d / 2 - (box.y - box.h / 2) * REACH_BACK;
  const z0 = view.tall && box.z > view.gate ? view.z0 - view.tall * REACH_BACK : view.z0;
  return box.x + box.w / 2 > view.x0 && box.x - box.w / 2 < view.x1 && north < view.z1 && south > z0;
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

// The height of the wilds: flat by the farm, rising to about seven units, rolling, and sloping down to the lake at
// the north. Roads run level.
export function wildsHeight(d, x, z, road) {
  const roll = Math.sin(x * .21 + z * .07) * 1.2 + Math.sin(z * .17 - x * .05) * 1.0 + Math.sin((x + z) * .11) * .8;
  return Math.max(0, (7 * smooth(3, 26, d) + roll * smooth(4, 13, d)) * smooth(-1, 8, z) * smooth(2.2, 6, road));
}
// How steeply it may climb, a unit up for each along, wherever a hill had to be kept low beside one that need not be.
const STEEPEST = .62;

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
    // Heights stand at the corners of two-unit squares; a square the farm's edge crosses is laid by its four units.
    const nx = Math.ceil((X1 - X0) / 2), nz = Math.ceil((Z1 - Z0) / 2), wide = nx + 1, high = new Float32Array(wide * (nz + 1)), open = (x, z) => outside(rects, x, z) >= 0;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + i * 2, z = Z0 + j * 2, d = outside(rects, x, z); if (d < 0) continue;
      let h = wildsHeight(d, x, z, roadDistance(roads, x, z));
      // Never so tall that, seen from the farm camera, it covers the farm, nor the road's own way out of it.
      while (h > 0 && (outside(rects, x, z - 2 - h * REACH_BACK) < 0 || outside(rects, x - 2, z - 2 - h * REACH_BACK) < 0 || outside(rects, x + 2, z - 2 - h * REACH_BACK) < 0 || blocksVillageExitView(view, { x, y: h / 2, z, w: 4, h, d: 4 }))) h = Math.max(0, h - .25);
      high[j * wide + i] = h;
    }
    // Two sweeps each way ease what was cut into a slope.
    for (let pass = 0; pass < 2; pass++) for (const s of [1, -1]) for (let j = s > 0 ? 0 : nz; j >= 0 && j <= nz; j += s) for (let i = s > 0 ? 0 : nx; i >= 0 && i <= nx; i += s) {
      const k = j * wide + i;
      for (const [di, dj] of [[-s, 0], [0, -s], [-s, -s], [s, -s]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a > nx || b > nz) continue; high[k] = Math.min(high[k], high[b * wide + a] + 2 * Math.hypot(di, dj) * STEEPEST); }
    }
    const height = (x, z) => {
      const u = Math.max(0, Math.min(nx - 1e-4, (x - X0) / 2)), v = Math.max(0, Math.min(nz - 1e-4, (z - Z0) / 2)), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * wide + i;
      return (high[k] * (1 - p) + high[k + 1] * p) * (1 - q) + (high[k + wide] * (1 - p) + high[k + wide + 1] * p) * q;
    };
    const lie = (x, z) => { const a = height(x + 1, z) - height(x - 1, z), b = height(x, z + 1) - height(x, z - 1), n = Math.hypot(a, 2, b); return [-a / n, 2 / n, -b / n]; };
    // Leaves and moss under the trees, thinning to open grass by the farm; the roads run on in worn stone.
    floor = groundMaterial({ x0: X0, x1: X1, z0: Z0, z1: Z1 }, (x, z) => (roadDistance(roads, x, z) < .95 ? LAYER.path : noise(x * .16, z * .16, 21) * 1.3 + smooth(0, 9, outside(rects, x, z)) > .85 ? LAYER.litter : LAYER.grass),
      { haze: uniforms, perUnit: 2, litter: (x, z) => (roadDistance(roads, x, z) < .95 ? .45 : .7) });
    // The ground, in squares so the renderer skips those out of view. The farm camera sees every slope that faces it
    // and the play camera all of them: one mesh serves both. Only the bank down to the water is the walker's alone.
    const chunks = new Map(), backs = { pos: [], nor: [], rgb: [], idx: [] };
    const chunk = (x, z) => { const id = `${Math.floor(x / WILDS.chunk)},${Math.floor(z / WILDS.chunk)}`; let c = chunks.get(id); if (!c) chunks.set(id, c = { pos: [], nor: [], rgb: [], idx: [] }); return c; };
    const quad = (c, corners, normals, shade) => {
      const n = c.pos.length / 3;
      corners.forEach((p, i) => { c.pos.push(...p); c.nor.push(...normals[i]); c.rgb.push(shade, shade, shade); });
      c.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    let tops = 0;
    const lay = (xa, za, w, d) => { const at = [[xa, za], [xa, za + d], [xa + w, za + d], [xa + w, za]]; quad(chunk(xa, za), at.map(([x, z]) => [x, height(x, z), z]), at.map(([x, z]) => lie(x, z)), 1); tops++; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i * 2, z = Z0 + j * 2, whole = open(x + .5, z + .5) && open(x + 1.5, z + .5) && open(x + .5, z + 1.5) && open(x + 1.5, z + 1.5);
      if (whole) lay(x, z, 2, 2);
      else for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (open(x + a + .5, z + b + .5)) lay(x + a, z + b, 1, 1);
    }
    for (let x = X0; x < X0 + nx * 2; x += 2) if (open(x + 1, Z0 + .5)) quad(backs, [[x + 2, -.6, Z0], [x, -.6, Z0], [x, height(x, Z0), Z0], [x + 2, height(x + 2, Z0), Z0]], Array(4).fill([0, 0, -1]), .62);
    for (const c of [...chunks.values(), backs]) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(c.pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(c.nor, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(c.rgb, 3));
      geo.setIndex(c.idx.length > 65535 ? new THREE.Uint32BufferAttribute(c.idx, 1) : new THREE.Uint16BufferAttribute(c.idx, 1));
      const mesh = new THREE.Mesh(geo, floor); mesh.receiveShadow = true; mesh.name = "Wilds ground"; (c === backs ? beyond : group).add(mesh);
    }

    // The treeline: autumn trees in the first rows, then their simpler kin, dark pines and the odd dead tree over the
    // hills, thinning into the fog. Planted by the sector, so what is out of view is not drawn.
    const hidden = new Planting(), sectors = new Map(), sector = (x, z) => { const id = `${Math.floor(x / SECTOR)},${Math.floor(z / SECTOR)}`; let p = sectors.get(id); if (!p) sectors.set(id, p = new Planting()); return p; };
    let trees = 0;
    for (let gx = X0; gx < X1; gx += 2.5) for (let gz = Z0; gz < Z1; gz += 2.5) {
      const x = gx + r() * 2, z = gz + r() * 2, h = height(x, z), d = outside(rects, x, z), roll = r();
      if (d < .8 || d > WILDS.fade[1] - 1 || roadDistance(roads, x, z) < 2.6) continue;
      if (roll > (d < 6 ? .6 : .8 - d / 80)) continue;
      const pick = r(), scale = .85 + r() * .4;
      const type = d < 10 ? (pick < .64 ? "round" : pick < .92 ? "pine" : "dead") : (pick < .5 ? "pine" : pick < .94 ? "crown" : "dead"), like = shapes[type];
      // Reject the whole projected crown, including larger scaled trees; sampling only its northern centre misses
      // corners over service plots.
      const box = { x, y: h + like.tall * scale / 2, z, w: like.reach * scale * 2, h: like.tall * scale, d: like.reach * scale * 2 };
      const covers = rects.some((rect) => blocksVillageExitView(rect, box)) || blocksVillageExitView(view, box);
      if (covers && d < 2.4) continue;
      const pick2 = covers ? inside : r, ramp = type === "pine" ? "pine" : ["crimson", "amber", "plum", "rust", "gold"][(pick2() * 4.6) | 0];
      // Those only the walker sees stand among nearer trees: past the first row their simpler kin will do.
      const kin = covers && type === "round" && d > 5 ? shapes.crown : like;
      (covers ? hidden : sector(x, z)).add(kin.kind, x, z, { y: h - .08, size: kin.size * scale, shape: (pick2() * 6) | 0, turn: ((pick2() * 4) | 0) * Math.PI / 2, ramp, light: .25 + pick2() * .4, warm: pick2() });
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
