import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { paintGroundLight, TEXEL } from "../src/content/ground-light.js";
import { buildGround, grounds, leafAt, G } from "../src/ground.js";
import { Voxels, seeded } from "../src/voxels.js";
import { tree, bush, lanternPost, leafDrift, MAP } from "../src/world.js";

const at = ({ data, w }, bounds, x, z) => { const n = (Math.floor((z - bounds.z0) * TEXEL) * w + Math.floor((x - bounds.x0) * TEXEL)) * 4; return [...data.slice(n, n + 4)]; };

test("a lamp's light is brightest beneath it, warm, and gone at its reach; shade only darkens", () => {
  const b = { x0: -10, z0: -10, x1: 30, z1: 20 }, p = paintGroundLight(b, [{ x: 0, z: 0, r: 4 }], [{ x0: 10, z0: 0, x1: 14, z1: 4, r: 1, depth: .5 }]);
  const under = at(p, b, 0, 0), near = at(p, b, 2, 0), far = at(p, b, 4.6, 0);
  assert.ok(under[0] > near[0] && near[0] > 0 && far[0] === 0); assert.ok(under[0] > under[1] && under[1] > under[2], "amber, not white");
  assert.equal(under[3], 255); assert.ok(at(p, b, 12, 2)[3] < 140); assert.equal(at(p, b, 20, 10)[3], 255);
  const two = paintGroundLight(b, Array.from({ length: 40 }, () => ({ x: 0, z: 0, r: 4 })), []);
  assert.ok(at(two, b, 0, 0)[0] <= 255 && at(two, b, 0, 0)[0] > under[0], "many lamps ease towards full");
});

test("lamps, trees and bushes mark their light and shade, and stay within their budgets", () => {
  const v = new Voxels(), r = seeded(3);
  lanternPost(v, 5, 6, [], false); assert.equal(v.marks.glow.length, 1); assert.equal(v.marks.glow[0][0], 5);
  const from = v.solid.length; tree(v, r, 0, 0, 1.2, 0); const boxes = v.solid.length - from;
  assert.ok(boxes > 200 && boxes < 1100, `${boxes} boxes in the largest tree`); assert.equal(v.marks.shade.length, 1);
  const t = new Voxels(); bush(t, r, 0, 0, 1, 3); assert.ok(t.solid.length < 260, `${t.solid.length} boxes in a bush`);
});

test("ground of null is left out, and flat ground costs a handful of quads however it is painted", () => {
  const m = buildGround({ x0: 0, x1: 12, z0: 0, z1: 12 }, (x, z) => (x > 4 && x < 8 && z > 4 && z < 8 ? null : grounds.grass(x, z, .5, true)));
  const pos = m.geometry.getAttribute("position"); assert.ok(pos.count / 4 < 30, `${pos.count / 4} quads`);
  const ray = new THREE.Raycaster(); ray.set(new THREE.Vector3(6, 2, 6), new THREE.Vector3(0, -1, 0)); assert.equal(ray.intersectObject(m).length, 0);
  ray.set(new THREE.Vector3(1.05, 2, 1.05), new THREE.Vector3(0, -1, 0)); assert.equal(ray.intersectObject(m).length, 1);
});

test("leaves lie whole, thickest by the fences, and never where there are none", () => {
  assert.equal(leafAt(3, 3, 0), null);
  let n = 0; for (let x = .05; x < 20; x += G) for (let z = .05; z < 20; z += G) if (leafAt(x, z, 1) !== null) n++;
  assert.ok(n > 3000 && n < 16000);
  assert.ok(leafDrift(-7, 14) > leafDrift(20, 14) * 3); assert.ok(leafDrift(MAP.w - 1, 20) > leafDrift(20, 14));
});
