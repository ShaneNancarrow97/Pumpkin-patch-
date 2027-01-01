import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildBarn, buildMill, createFarmBarn } from "../src/farm-barn.js";
import { BARN, MILL, POND, pondDepth } from "../src/content/farm-plan.js";
import { solidBoxes } from "./support/solid-boxes.mjs";

const count = (root) => { let n = 0; root.traverse((o) => { if (o.isInstancedMesh) n += o.count; }); return n; };

test("the barn shows how much it holds: every storage upgrade adds something to it", () => {
  let last = 0; const seen = [];
  for (let level = 0; level <= 6; level++) { const n = count(buildBarn(level)); assert.ok(n > last, `level ${level}: ${n} after ${last}`); last = n; seen.push(n); }
  assert.ok(seen[0] > 300, "a proper barn from the start"); assert.ok(seen[6] < 3200, `and still cheap at its grandest: ${seen[6]}`);
});

test("barn and mill stand on their own ground", () => {
  for (const level of [0, 3, 6]) {
    const box = new THREE.Box3(); for (const b of solidBoxes(buildBarn(level))) if (b.min.y < 2 && !b.planting) box.union(b);
    assert.ok(box.min.x > BARN.x - BARN.w / 2 - 1.2 && box.max.x < BARN.x + BARN.w / 2 + 1.2, `sideways ${box.min.x.toFixed(2)} to ${box.max.x.toFixed(2)}`);
    assert.ok(box.min.z > 2.4 && box.max.z < BARN.door[1] + .9, `front to back ${box.min.z.toFixed(2)} to ${box.max.z.toFixed(2)}`);
  }
  const mill = new THREE.Box3(); for (const b of solidBoxes(buildMill())) if (b.min.y < 2 && !b.planting) mill.union(b); assert.ok(mill.min.x > MILL.x - 2 && mill.max.x < MILL.x + 2 && mill.min.y > -.2);
});

test("the barn keeps up with the farm, its sails with the patch, and both rest when less motion is asked for", () => {
  const scene = new THREE.Scene(), state = { upgrades: { storage: 0 } }, farm = createFarmBarn(scene, state), sails = () => farm.root.getObjectByName("The mill's sails").rotation.z;
  assert.equal(farm.hit.userData.type, "barn"); farm.tick(0); assert.equal(farm.level, 0); state.upgrades.storage = 4; farm.tick(.1); assert.equal(farm.level, 4);
  const turned = (options) => { const a = sails(); for (let i = 1; i <= 10; i++) farm.tick((clock += .05), options); return a - sails(); }; let clock = .1;
  const slow = turned({}), fast = turned({ speed: 3 }); assert.ok(slow > .05, "they turn"); assert.ok(fast > slow * 2.5, "and faster under the great pumpkin's spell");
  assert.equal(turned({ still: true }), 0); const ducks = () => ["The white duck", "The dark duck"].map((n) => farm.root.getObjectByName(n).position.clone());
  for (let i = 0; i < 60; i++) { farm.tick((clock += .8)); for (const p of ducks()) assert.ok(pondDepth(p.x, p.z) < -.2, "the ducks stay on the water"); }
  const a = ducks(); farm.tick((clock += .8), { still: true }); farm.tick((clock += .8), { still: true }); const b = ducks(); farm.tick((clock += .8), { still: true }); assert.deepEqual(ducks().map((p) => p.toArray()), b.map((p) => p.toArray())); assert.equal(a.length, 2); assert.ok(POND.rx > 2);
});
