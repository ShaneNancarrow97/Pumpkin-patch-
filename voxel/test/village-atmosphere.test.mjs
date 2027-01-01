import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createVillageAtmosphere, VILLAGE_ATMOSPHERE_BUDGET } from "../src/village-atmosphere.js";
import { mothTree, workshop, conservatory, mothBanner } from "../src/village-models.js";
import { buildGreen, buildHomes } from "../src/village-world.js";
import { glows, modelBounds, pieces, recordModel, sound } from "./support/model-record.mjs";

const matrices = atmosphere => atmosphere.group.children.map(mesh => Array.from(mesh.instanceMatrix.array));

// The ground each one is given: walking rules, paths and planting all keep to it. x0, x1, z0, z1, floor, top.
test("the hero tree and restored houses stay within their own ground, budget and height", () => {
  const models = [
    { name: "the Moth Tree", draw: f => mothTree(f, 0, 0), most: 800, plants: 90, within: [-5.6, 5.3, -5.1, 4.1, 0, 10] },
    { name: "Rowan's workshop", draw: f => workshop(f, true), most: 2300, plants: 60, within: [-4.8, 6.05, -7.65, 2.25, 0, 9] },
    { name: "Elowen's library", draw: f => conservatory(f, true), most: 2750, plants: 60, within: [-4.3, 9.65, -7.65, 1.35, 0, 9.1], lamp: [6.2, -3.5] },
  ];
  for (const { name, draw, most, plants, within, lamp } of models) {
    const made = recordModel(draw), b = modelBounds(made);
    assert.deepEqual(made, recordModel(draw), `${name}: a repeated build uses the same geometry and colour seed`);
    assert.ok(pieces(made) <= most && made.grown.length <= plants, `${name}: ${pieces(made)} pieces, ${made.grown.length} plants`);
    for (let i = 0; i < 6; i++) assert.ok(i % 2 ? b[i] <= within[i] : b[i] >= within[i], `${name} reaches ${b[i].toFixed(2)} (${["west", "east", "south", "north", "floor", "top"][i]})`);
    for (const piece of [...made.blocks, ...made.slabs]) assert.ok(sound(piece));
    // The glasshouse keeps one large lamp, behind its own coloured glass.
    for (const box of made.blocks) if (box[7] && !(lamp && box[0] === lamp[0] && box[2] === lamp[1])) assert.ok(box[3] * box[4] * box[5] < .12, "only small panes/votives emit, never broad roof or emblem surfaces");
  }
  const banner = recordModel(f => mothBanner(f, 0, 2.22, 0, .78));
  assert.ok(modelBounds(banner)[4] > 2.2, "banners hang above the owner's walking clearance");
  for (const draw of [f => workshop(f, false), f => conservatory(f, false)]) assert.equal(glows(recordModel(draw)).length, 0, "an unrestored house is dark");
});

test("the Green and its two homes stay in a few batches, with no lights of their own", () => {
  for (const [group, maxBoxes, maxMeshes] of [[buildGreen(), 16000, 50], [buildHomes({ "rowan-workshop": true, "elowen-conservatory": true }), 6000, 6]]) {
    let boxes = 0, meshes = 0, lights = 0;
    group.traverse(object => { if (object.isInstancedMesh) boxes += object.count; if (object.isMesh) meshes++; if (object.isLight) lights++; });
    assert.ok(boxes <= maxBoxes, `${boxes} pieces`); assert.ok(meshes <= maxMeshes, `${meshes} batches`); assert.equal(lights, 0);
    assert.equal(group.userData.visualBudget.boxes, boxes);
  }
});

test("atmosphere has two bounded batches, fixed resources and a smaller TV budget", () => {
  const atmosphere = createVillageAtmosphere(), repeat = createVillageAtmosphere();
  assert.deepEqual(matrices(atmosphere), matrices(repeat));
  const meshes = atmosphere.group.children, geometry = meshes.map(mesh => mesh.geometry), materials = meshes.map(mesh => mesh.material);
  assert.equal(meshes.length, 2); assert.equal(atmosphere.stats().instances, 46); assert.equal(atmosphere.stats().triangles, 552);
  assert.ok(meshes.every(mesh => mesh.isInstancedMesh && !mesh.castShadow && !mesh.receiveShadow && mesh.frustumCulled));
  assert.ok(meshes.every(mesh => !mesh.material.map && !mesh.material.transparent));
  assert.equal(VILLAGE_ATMOSPHERE_BUDGET.lights, 0);
  const emissive = meshes[1].material.color;
  assert.ok(Math.max(emissive.r, emissive.g, emissive.b) <= VILLAGE_ATMOSPHERE_BUDGET.maxEmissiveChannel);
  for (let i = 0; i < 600; i++) atmosphere.tick(.1);
  const matrix = new THREE.Matrix4(), corner = new THREE.Vector3();
  for (const [index, mesh] of meshes.entries()) {
    assert.equal(mesh.geometry, geometry[index]); assert.equal(mesh.material, materials[index]);
    assert.ok(Array.from(mesh.instanceMatrix.array).every(Number.isFinite));
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [-.5, .5]) {
        corner.set(x, y, z).applyMatrix4(matrix);
        assert.ok(mesh.boundingSphere.containsPoint(corner), "animation stays inside its fixed culling sphere");
      }
    }
  }
  atmosphere.tick(0, { budget: "tv" });
  assert.equal(atmosphere.stats().instances, 23); assert.equal(atmosphere.stats().triangles, 276);
  atmosphere.tick(0, { budget: "full" }); assert.equal(atmosphere.stats().instances, 46);
});

test("reduced motion freezes animation and buffer uploads; invalid deltas stay finite", () => {
  const atmosphere = createVillageAtmosphere(); atmosphere.tick(.05);
  const before = matrices(atmosphere), stats = atmosphere.stats();
  for (let i = 0; i < 20; i++) atmosphere.tick(.1, { reducedMotion: true });
  assert.deepEqual(matrices(atmosphere), before); assert.equal(atmosphere.stats().time, stats.time);
  assert.equal(atmosphere.stats().bufferUpdates, stats.bufferUpdates);
  for (const dt of [NaN, Infinity, -1, -Infinity]) atmosphere.tick(dt);
  assert.deepEqual(matrices(atmosphere), before);
  atmosphere.tick(.05); assert.notDeepEqual(matrices(atmosphere), before);
});
