import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { paintGroundLight, heightGrid, TEXEL } from "../src/content/ground-light.js";
import { buildTerrain, paintZones, LAYER } from "../src/farm-terrain.js";
import { dressFarm, farmLightUniforms } from "../src/ground-light.js";
import { gatherHeights } from "../src/farm-atmosphere.js";
import { Voxels, seeded } from "../src/voxels.js";
import { tree, bush, lanternPost, leafDrift, buildWorld, BIG_PUMPKIN, MAP } from "../src/world.js";
import { inFarmPatch } from "../src/content/farm-layout.js";

const at = ({ data, w }, bounds, x, z) => { const n = (Math.floor((z - bounds.z0) * TEXEL) * w + Math.floor((x - bounds.x0) * TEXEL)) * 4; return [...data.slice(n, n + 4)]; };

test("a lamp's light is brightest beneath it, warm, and gone at its reach; shade only darkens", () => {
  const b = { x0: -10, z0: -10, x1: 30, z1: 20 }, p = paintGroundLight(b, [{ x: 0, z: 0, r: 4 }], [{ x0: 10, z0: 0, x1: 14, z1: 4, r: 1, depth: .5 }]);
  const under = at(p, b, 0, 0), near = at(p, b, 2, 0), far = at(p, b, 4.6, 0);
  assert.ok(under[0] > near[0] && near[0] > 0 && far[0] === 0); assert.ok(under[0] > under[1] && under[1] > under[2], "amber, not white");
  assert.equal(under[3], 255); assert.ok(at(p, b, 12, 2)[3] < 140); assert.equal(at(p, b, 20, 10)[3], 255);
  const two = paintGroundLight(b, Array.from({ length: 40 }, () => ({ x: 0, z: 0, r: 4 })), []);
  assert.ok(at(two, b, 0, 0)[0] <= 255 && at(two, b, 0, 0)[0] > under[0], "many lamps ease towards full");
});

test("something standing by a lamp throws its shadow away from it, and never towards it", () => {
  const b = { x0: -10, z0: -10, x1: 10, z1: 10 }, grid = heightGrid(b); grid.stand(2, 0, .4, .4, 0, 2.6);
  const lamp = [{ x: 0, z: 0, y: 2.2, r: 6 }], open = paintGroundLight(b, lamp, []), shut = paintGroundLight(b, lamp, [], grid.heights);
  assert.ok(at(shut, b, 3.6, 0)[0] < at(open, b, 3.6, 0)[0] * .6, "dark behind the post");
  assert.equal(at(shut, b, -3.6, 0)[0], at(open, b, -3.6, 0)[0], "the far side of the lamp is untouched");
});

test("lamps, trees and bushes mark their light and shade, and every lit material takes the light once", () => {
  const v = new Voxels(), r = seeded(3);
  lanternPost(v, 5, 6, [], false); assert.equal(v.marks.glow.length, 1); assert.equal(v.marks.glow[0][0], 5);
  tree(v, r, 0, 0, 1.2, 0); bush(v, r, 3, 0, 1, 3); assert.ok(v.marks.shade.length >= 1); assert.deepEqual(v.planting.plants.map((p) => p.kind).filter((k) => k === "tree" || k === "bush" || k === "blooming").length, 2, "grown, not built of boxes");
  const group = v.build(); dressFarm(group);
  const lit = new Set(); group.traverse((o) => { if (o.material?.isMeshStandardMaterial) lit.add(o.material); });
  for (const m of lit) { assert.equal(m.userData.farmLight, true); const key = m.customProgramCacheKey(); dressFarm(group); assert.equal(m.customProgramCacheKey(), key, "dressed once however often it is asked"); }
  assert.ok(farmLightUniforms.farmLightMap.value, "there is a picture to read before the first bake");
});

test("what stands on the farm is seen from above for the lamps' shadows; what moves is not", () => {
  const scene = new THREE.Scene(), v = new Voxels(); v.block(4, 0, 4, 1, 2, 1, 0xffffff); const still = v.build(); scene.add(still);
  const w = new Voxels(); w.block(8, 0, 8, 1, 2, 1, 0xffffff); const cart = w.build(); cart.userData.moves = true; scene.add(cart);
  const { boxes } = gatherHeights(scene, { x0: 0, z0: 0, x1: 12, z1: 12 }); assert.equal(boxes, 1);
});

test("ground left out is left out, and flat ground costs a handful of quads however it is painted", () => {
  const m = buildTerrain({ x0: 0, x1: 12, z0: 0, z1: 12 }, () => LAYER.grass, { hole: (x, z) => x > 4 && x < 8 && z > 4 && z < 8 });
  const pos = m.geometry.getAttribute("position"); assert.ok(pos.count / 4 < 30, `${pos.count / 4} quads`);
  const ray = new THREE.Raycaster(); ray.set(new THREE.Vector3(6, 2, 6), new THREE.Vector3(0, -1, 0)); assert.equal(ray.intersectObject(m).length, 0);
  ray.set(new THREE.Vector3(1.05, 2, 1.05), new THREE.Vector3(0, -1, 0)); assert.equal(ray.intersectObject(m).length, 1);
});

test("the ground's picture says which stone, grass or soil lies where, and two pieces agree where they meet", () => {
  const zone = (x) => (x < 5 ? LAYER.path : LAYER.grass), whole = paintZones({ x0: 0, x1: 10, z0: 0, z1: 4 }, zone), right = paintZones({ x0: 4, x1: 10, z0: 0, z1: 4 }, zone), read = (p, x0, x, z) => [...p.zones.slice((Math.floor(z * p.perUnit) * p.w + Math.floor((x - x0) * p.perUnit)) * 4).slice(0, 3)];
  assert.ok(read(whole, 0, 1, 2)[0] > 240 && read(whole, 0, 1, 2)[1] < 16); assert.ok(read(whole, 0, 9, 2)[1] > 240 && read(whole, 0, 9, 2)[0] < 16);
  for (const x of [4.1, 4.9, 5.1, 6.5]) assert.deepEqual(read(whole, 0, x, 2), read(right, 4, x, 2), `at ${x}`);
});

test("leaves lie thickest by the fences, and never on the pumpkins or the plinth", () => {
  assert.ok(leafDrift(-7, 14) > leafDrift(20, 14) * 3); assert.ok(leafDrift(MAP.w - 1, 20) > leafDrift(20, 14));
  const world = buildWorld(), m = new THREE.Matrix4(); let n = 0;
  world.group.traverse((o) => { if (o.userData.planting !== "leaf") return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const [x, z] = [m.elements[12], m.elements[14]]; n++; assert.equal(inFarmPatch(x, z, 0), false, `a leaf in the patch at ${x},${z}`); assert.ok(Math.hypot(x - BIG_PUMPKIN.x, z - BIG_PUMPKIN.z) > 2.4, "a leaf in the big pumpkin's candles"); } });
  assert.ok(n > 250 && n < 2600, `${n} leaves`);
});
