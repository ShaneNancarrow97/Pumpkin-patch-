import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { buildMountains, rangeMaterial, rangeMoon, readRange, RANGE_EDGE } from "../src/village-mountains.js";
import { buildGroundGeometry } from "../src/village-world.js";

const file = (name) => new URL(`../${name}`, import.meta.url), range = readRange(readFileSync(file("assets/mountains/range.bin"))), group = buildMountains({ range });

test("the mountains are a whole ring of real slopes, not blocks, and cost far less than the blocks did", () => {
  assert.equal(group.children.length, 8); assert.ok(group.userData.triangles < 110000, `${group.userData.triangles} triangles; the old blocks took 168,602`);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(); let flat = 0, total = 0, up = 0;
  for (const [k, s] of range.sectors.entries()) {
    const p = group.children[k].geometry.attributes.position, index = group.children[k].geometry.index.array; assert.equal(s.index.length % 3, 0); assert.ok(Math.max(...s.index.subarray(0, 60000)) < s.points.length / 3);
    for (let i = 0; i < s.index.length; i += 3) {
      a.fromBufferAttribute(p, index[i]); b.fromBufferAttribute(p, index[i + 1]).sub(a); c.fromBufferAttribute(p, index[i + 2]).sub(a); n.crossVectors(b, c); const area = n.length(); if (area < 1e-6) continue;
      n.divideScalar(area); total += area; up += n.y > 0 ? area : 0; flat += Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)) > .9999 ? area : 0;
    }
  }
  assert.ok(flat / total < .01, "no stepped blocks: hardly a face lies square to an axis"); assert.ok(up / total > .995, "every slope is turned to the sky, so none is culled from the valley");
});
test("wherever you stand, the skyline runs unbroken above the valley's rim, and two great horns frame the way north", () => {
  // The tallest ground met along each bearing, from the entry, the square, the Moor and the Copse.
  for (const [x, z] of [[58, -8], [58, 50], [150, 60], [-80, 120]]) {
    const top = new Float32Array(180).fill(-1);
    for (const mesh of group.children) { const p = mesh.geometry.attributes.position, wear = mesh.geometry.attributes.wear; for (let i = 0; i < p.count; i++) { if (wear.getY(i) > .5) continue; const dx = p.getX(i) - x, dz = -p.getZ(i) - z, d = Math.hypot(dx, dz), k = Math.floor((Math.atan2(dx, dz) / (Math.PI * 2) + .5) * 180) % 180; top[k] = Math.max(top[k], (p.getY(i) - 4) / d); } }
    assert.ok(Math.min(...top) > .035, `from ${x}, ${z} the lowest gap stands ${(Math.atan(Math.min(...top)) * 57.3).toFixed(1)} degrees up`); assert.ok(Math.max(...top) < .62, "and nothing looms over the village");
  }
  const high = (x0, x1) => { let y = 0; for (const mesh of group.children) { const p = mesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > x0 && p.getX(i) < x1 && -p.getZ(i) > 300) y = Math.max(y, p.getY(i)); } return y; };
  assert.ok(high(-60, 20) > 95 && high(100, 180) > 85, "the horns"); assert.ok(high(50, 72) < high(-60, 20), "with lower ground between them");
});
test("the range rises from under the village's own ground, so no gap can show between them", () => {
  const ground = buildGroundGeometry(), box = new THREE.Box3().setFromBufferAttribute(ground.attributes.position);
  assert.ok(box.min.x < RANGE_EDGE.x0 - 1 && box.max.x > RANGE_EDGE.x1 + 1 && -box.max.z < RANGE_EDGE.z0 - 1 && -box.min.z > RANGE_EDGE.z1 + 1);
  let near = 99, most = 0; for (const mesh of group.children) { const p = mesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = -p.getZ(i), d = Math.max(RANGE_EDGE.x0 - x, x - RANGE_EDGE.x1, RANGE_EDGE.z0 - z, z - RANGE_EDGE.z1); near = Math.min(near, d); if (d < 1.5) most = Math.max(most, p.getY(i)); } }
  assert.ok(near > -1.5 && near < 1.5, "it starts where the ground ends"); assert.ok(most < 13.5, "and lies below the ground's own edge there");
});
test("firs stand on the wooded slopes only, and the paint and the sculptor agree with the game", () => {
  const { low, high, firs } = range; assert.ok(firs.length / 4 > 2000 && firs.length / 4 < 5000);
  for (let i = 0; i < firs.length; i += 4) { const y = low[1] + firs[i + 1] / 65535 * (high[1] - low[1]); assert.ok(y > 10 && y < 44, `a fir at ${y.toFixed(1)}`); }
  const sculpt = readFileSync(file("tools/mountains/sculpt.py"), "utf8"), paint = readFileSync(file("tools/mountains/paint.py"), "utf8"), [, realm] = sculpt.match(/REALM = \(([^)]+)\)/);
  assert.deepEqual(realm.split(",").map(Number), [RANGE_EDGE.x0, RANGE_EDGE.z0, RANGE_EDGE.x1, RANGE_EDGE.z1]);
  assert.match(paint, /lx, lz, ly = dz \* \.86 - dx \* \.24, -dx \* \.86 - dz \* \.24, \.56/);
  const [x, y, z] = rangeMoon(43, 500); assert.ok(x > .7 && y > .4 && z < 0, "looking north, moonlight comes from the right");
});
test("its material needs nothing of the scene's lights or fog, and cuts every edge at the screen's own fineness", () => {
  const m = rangeMaterial(), shader = m.fragmentShader; assert.equal(m.fog, false); assert.equal(m.lights, false); assert.equal(m.userData.villageRange, true);
  assert.equal((shader.match(/texture2D\(/g) ?? []).length, 1); assert.match(shader, /fwidth\(v\)/); assert.match(shader, /tonemapping_fragment/);
  assert.equal(new Set(group.children.map((c) => c.material)).size, 1, "one material for the whole ring");
  assert.equal(buildMountains({ range: null }).children.length, 0, "and without its files the village still opens");
});
