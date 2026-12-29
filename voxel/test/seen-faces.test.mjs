import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { Voxels, seeded } from "../src/voxels.js";
import { FACING, PLANT_ORDER, facedBox, facesMet } from "../src/seen-faces.js";
import { KINDS, Planting, plantGeometry } from "../src/farm-foliage.js";

const NOTHING = { isScene: true };
// The faces a hook leaves in the draw, read back from the index it chose.
function drawn(mesh, camera, shadow = false) {
  const g = mesh.geometry, material = { side: shadow ? THREE.BackSide : THREE.FrontSide }, faces = new Set(); mesh.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  if (shadow) mesh.onBeforeShadow(null, mesh, camera, camera, g, material); else mesh.onBeforeRender(null, NOTHING, camera, g, material);
  const { start, count } = g.drawRange, n = g.getAttribute("normal"); for (let i = start; i < start + count; i += 6) { const v = g.index.array[i]; faces.add(FACING.findIndex(([a, b, c]) => n.getX(v) === a && n.getY(v) === b && n.getZ(v) === c)); }
  if (shadow) mesh.onAfterShadow(null, mesh, camera, camera, g, material); else mesh.onAfterRender(null, NOTHING, camera, g, material);
  return { faces, count };
}

test("a box's index holds every choice of faces and is a plain box when nobody is choosing", () => {
  const box = facedBox(); assert.deepEqual([box.drawRange.start, box.drawRange.count], [0, 36]); assert.ok(box.index.count < 1200);
  assert.deepEqual([...box.index.array.slice(0, 36)], [...new THREE.BoxGeometry(1, 1, 1).index.array]);
});

test("no face that could be seen is left out, from anywhere, for boxes in moved, turned and flipped groups", () => {
  const r = seeded(77), v = new Voxels(); for (let i = 0; i < 40; i++) v.block((r() - .5) * 8, r() * 5, (r() - .5) * 8, .2 + r(), .2 + r(), .2 + r(), 0xffffff);
  const group = v.build(), [mesh] = group.children, m = new THREE.Matrix4(), w = new THREE.Matrix4(), normal = new THREE.Matrix3(), p = new THREE.Vector3(), q = new THREE.Vector3(), e = new THREE.Vector3(); let saved = 0, looks = 0;
  for (let k = 0; k < 160; k++) {
    group.position.set(r() * 20 - 10, r() * 4, r() * 20 - 10); group.rotation.y = k % 3 ? r() * 6.28 : 0; group.scale.set(k % 5 ? 1 : -1.3, 1, 1 + r()); group.updateMatrixWorld(true);
    const camera = k % 2 ? new THREE.PerspectiveCamera(50, 1, .1, 100) : new THREE.OrthographicCamera(-20, 20, 20, -20, .1, 100); camera.position.set(r() * 40 - 20, r() * 20 - 4, r() * 40 - 20); camera.lookAt(r() * 6, r() * 3, r() * 6);
    for (const away of [false, true]) {
      const { faces, count } = drawn(mesh, camera, away); saved += 36 - count; looks++;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m); w.multiplyMatrices(mesh.matrixWorld, m); normal.getNormalMatrix(w);
        FACING.forEach((f, n) => {
          p.set(...f).multiplyScalar(.5).applyMatrix4(w); q.set(...f).applyMatrix3(normal).normalize(); if (camera.isOrthographicCamera) e.set(0, 0, 1).transformDirection(camera.matrixWorld); else e.copy(camera.position).sub(p);
          if (q.dot(e) * (away ? -1 : 1) > 1e-4) assert.ok(faces.has(n), `look ${k}: face ${n} of box ${i} can be seen${away ? " from behind" : ""}`);
        });
      }
    }
  }
  assert.ok(saved / looks > 9, `only ${saved / looks} of 36 corners spared a look`); assert.deepEqual([mesh.geometry.drawRange.start, mesh.geometry.drawRange.count], [0, 36], "left whole for whoever draws it next");
});

test("the manager's view of the farm draws two faces of a box, and its moon three", () => {
  const v = new Voxels().block(0, 0, 0, 1, 1, 1, 0xffffff), [mesh] = v.build().children, manager = new THREE.OrthographicCamera(), moon = new THREE.OrthographicCamera();
  manager.position.set(5, 40, 60); manager.lookAt(5, 0, 5); moon.position.set(34, 32, -14); moon.lookAt(20, 0, 13);
  assert.deepEqual([...drawn(mesh, manager).faces].sort(), [2, 4]); assert.deepEqual([...drawn(mesh.clone(), manager).faces].sort(), [2, 4], "a copy knows them too"); assert.deepEqual([...drawn(mesh, moon, true).faces].sort(), [1, 3, 4]);
});

test("a batch that spins or never settles gets every face", () => {
  const camera = new THREE.OrthographicCamera(); camera.position.set(0, 10, 10); camera.lookAt(0, 0, 0);
  const one = () => new Voxels().block(0, 0, 0, 1, 1, 1, 0xffffff).build().children[0], spun = one(), restless = one();
  spun.setMatrixAt(0, new THREE.Matrix4().makeRotationY(.4)); assert.equal(drawn(spun, camera).count, 36);
  for (let i = 0; i < 9; i++) { restless.setMatrixAt(0, new THREE.Matrix4().makeTranslation(i, 0, 0)); restless.instanceMatrix.needsUpdate = true; drawn(restless, camera); } assert.equal(drawn(restless, camera).count, 36);
});

test("plants keep the half that shows for the manager, a coarse copy for the moon and the whole for a walker", () => {
  const manager = new THREE.OrthographicCamera(), walker = new THREE.PerspectiveCamera(); manager.position.set(5, 40, 60); manager.lookAt(5, 0, 5); walker.position.set(3, 1, 9); walker.lookAt(0, 1, 0);
  const planting = new Planting(); for (let i = 0; i < 24; i++) planting.add("tree", i * 5, 0, { turn: i * 1.3 }).add("tuft", i, 3, { turn: i }); planting.add("vine", 0, 9, { turn: Math.PI });
  for (const mesh of planting.build().children) {
    const { runs } = mesh.geometry.userData, kind = mesh.userData.planting, m = new THREE.Matrix4(), n = new THREE.Vector3(); const seen = drawn(mesh, manager), whole = drawn(mesh, walker), shade = drawn(mesh, manager, true);
    assert.equal(whole.count, runs.all); assert.equal(shade.count, kind === "tree" ? runs.coarse : runs.all); if (kind === "vine") { assert.equal(seen.count, runs.all); continue; }
    assert.ok(seen.count < runs.all * .75, `${kind}: ${seen.count} of ${runs.all}`); if (kind === "tree") assert.ok(runs.coarse < runs.all * .36);
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); FACING.forEach((f, k) => { n.set(...f).transformDirection(m); if (n.z > 1e-6 || n.y > 1e-6) assert.ok(seen.faces.has(k), `${kind} ${i} shows its face ${k}`); }); }
  }
  assert.deepEqual(PLANT_ORDER.slice().sort(), [0, 1, 2, 3, 4, 5]); const box = plantGeometry("tree", 0).boundingBox; assert.ok(box.max.y > 4 && box.max.y < 8);
  for (const kind of Object.keys(KINDS)) { const g = plantGeometry(kind, 0); assert.equal(g.drawRange.count, g.userData.runs.all); assert.ok(g.index.array.every((i) => i < g.getAttribute("position").count)); }
});

test("a pumpkin's shadow is a few plain boxes that never show through its rind", async () => {
  const { lobeShape, pumpkinTemplate, bigPumpkin, shadowRounds, shapedForm } = await import("../src/pumpkins.js"), { PUMPKIN_SHAPES } = await import("../src/content/pumpkin-shapes.js");
  const R = 13;
  for (let variety = 0; variety < 5; variety++) for (const { id } of PUMPKIN_SHAPES) {
    const f = shapedForm(variety, id), H = Math.round(f.tall * 2 * R), { inside } = lobeShape({ ...f, R, H, seed: variety + 1 });
    for (const [x, y, z, w, h, d] of shadowRounds({ ...f, s: 1, R, H, seed: variety + 1 })) for (const a of [x, x + w]) for (const b of [y, y + h - 1]) for (const c of [z, z + d]) assert.ok(inside(Math.floor(a), Math.floor(b), Math.floor(c)), `${variety} ${id}: ${a.toFixed(1)},${b.toFixed(1)},${c.toFixed(1)}`);
  }
  const widest = Math.max(...shadowRounds({ ...shapedForm(0), s: 1, R, H: 18 }).map(([, , , w, , d]) => Math.hypot(w, d) / 2)); assert.ok(widest > R * .84, `nearly as wide as the pumpkin: ${widest}`);
  for (const [model, most] of [[pumpkinTemplate(0), 21], [pumpkinTemplate(1, .62, "tall").clone(), 21], [bigPumpkin(), 21]]) {
    const body = model.children.find((o) => o.castShadow), all = body.count; assert.equal(body.userData.casts, most); assert.ok(all > 1000);
    const light = new THREE.OrthographicCamera(-5, 5, 5, -5); light.position.set(4, 9, 5); light.lookAt(0, 0, 0); light.updateMatrixWorld();
    body.onBeforeShadow(null, body, light, light, body.geometry, { side: THREE.BackSide }); assert.equal(body.count, most); body.onAfterShadow(null, body, light, light, body.geometry); assert.equal(body.count, all);
  }
});
