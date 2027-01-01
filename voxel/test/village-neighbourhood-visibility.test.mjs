import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { Voxels } from "../src/voxels.js";
import { VILLAGE_NEIGHBOURHOODS } from "../src/content/village-neighbourhoods.js";
import { buildVillageNeighbourhoods } from "../src/village-neighbourhoods.js";
import { finishVoxels } from "../src/voxel-finish.js";
import { installVillageNeighbourhoodVisibility, tickVillageNeighbourhoodVisibility, villageNeighbourhoodVisibility, withVillageNeighbourhoodVisibilityRestored } from "../src/village-neighbourhood-visibility.js";

const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
const point = (x, y, z) => ({ x, y, z });
const cameraAt = (x, y, z) => ({ position: new THREE.Vector3(x, y, z) });
const shaderFor = material => {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, null); return shader;
};
const install = clusters => { const group = buildVillageNeighbourhoods(clusters); finishVoxels(group); installVillageNeighbourhoodVisibility(group); return group; };
const uniforms = group => shaderFor(group.children.find(mesh => mesh.geometry.hasAttribute("neighbourhoodBlocker")).material).uniforms;
// Two of the lantern pergola, 24 apart: the only thing here that still hangs over a lane (trees fade by themselves,
// village-foliage.js).
const pergola = VILLAGE_NEIGHBOURHOODS.find(c => c.id === "lantern-pergola"), twoRoofs = [0, 24].map((x, i) => ({ ...pergola, id: `roof-${i}`, x, z: 0 }));

test("finite camera-to-owner segments reject distant, overhead and malformed blockers", () => {
  const bounds = box(-1, 3, -1, 1, 5, 1), player = point(6, 0, 0);
  assert.equal(villageNeighbourhoodVisibility(player, point(-6, 6, 0), bounds, 0), 0, "raised lens crosses the crown on the way to the owner");
  assert.equal(villageNeighbourhoodVisibility(player, point(-6, 1.7, 0), bounds, 0), 1, "crown stays overhead from the street");
  assert.equal(villageNeighbourhoodVisibility(player, point(3, 4, 0), bounds, 0), 1, "crown behind the lens stays whole");
  assert.equal(villageNeighbourhoodVisibility(point(-3, 0, 0), point(-6, 4, 0), bounds, 0), 1, "crown beyond the owner stays whole");
  assert.equal(villageNeighbourhoodVisibility(player, point(0, 4, 0), bounds, 0), 0, "lens inside foliage clears that foliage");
  assert.equal(villageNeighbourhoodVisibility(point(0, 2.3, 0), point(0, 4, 0), bounds, 0), 0, "zero-length head ray and parallel axes stay finite");
  assert.equal(villageNeighbourhoodVisibility(player, point(-6, 6, 4), bounds, 0), 1, "a neighbouring lane is not hidden");
  for (const invalid of [null, point(NaN, 0, 0), point(1, Infinity, 0), point(0, 0, undefined)]) assert.equal(villageNeighbourhoodVisibility(invalid, point(-6, 6, 0), bounds), 1);
  assert.equal(villageNeighbourhoodVisibility(player, point(-6, 6, 0), { min: { x: -1, z: -1 }, max: point(1, 5, 1) }), 1);
  assert.equal(villageNeighbourhoodVisibility(player, point(-6, 6, 0), box(1, 5, 1, -1, 3, -1)), 1);
  assert.equal(villageNeighbourhoodVisibility(player, point(-6, 6, 0), bounds, NaN), 1);
});

test("sightline visibility agrees with independent Three camera rays throughout a full orbit", () => {
  const bounds = box(-1, 3, -1, 1, 5, 1), player = point(6, 0, 0), lens = new THREE.PerspectiveCamera(48, 1.6, .2, 900), raycaster = new THREE.Raycaster(), hit = new THREE.Vector3();
  for (const elevation of [2.4, 6, 10]) for (let step = 0; step < 24; step++) {
    const angle = step / 24 * Math.PI * 2;
    lens.position.set(player.x + Math.cos(angle) * 9, elevation, Math.sin(angle) * 9);
    let crosses = false;
    for (const height of [1.7, .85]) {
      const target = new THREE.Vector3(player.x, height, player.z);
      lens.lookAt(target); lens.updateMatrixWorld(true); raycaster.setFromCamera(new THREE.Vector2(0, 0), lens);
      const contact = raycaster.ray.intersectBox(bounds, hit);
      crosses ||= !!contact && (bounds.containsPoint(lens.position) || lens.position.distanceTo(contact) <= lens.position.distanceTo(target));
    }
    assert.equal(villageNeighbourhoodVisibility(player, lens.position, bounds, 0), crosses ? 0 : 1, `orbit ${step}, elevation ${elevation}`);
    lens.fov = 66; lens.updateProjectionMatrix();
    assert.equal(villageNeighbourhoodVisibility(player, lens.position, bounds, 0), crosses ? 0 : 1, "field of view cannot change a world sightline");
  }
});

test("what hangs overhead is tagged for its own roof, and nothing on the ground is", () => {
  const group = buildVillageNeighbourhoods(VILLAGE_NEIGHBOURHOODS), blockers = group.userData.viewBlockers, m = new THREE.Matrix4(), at = new THREE.Vector3(), tagged = new Map();
  assert.deepEqual(blockers.map(b => b.kind), ["pavilion"]);
  for (const b of blockers) assert.ok(b.bounds.min.every(Number.isFinite) && b.bounds.max.every(Number.isFinite));
  for (const mesh of group.children.filter(o => o.isInstancedMesh)) {
    const ids = mesh.userData.neighbourhoodVisibilityIDs; assert.equal(ids.length, mesh.count, "every box, slate and pane knows which roof it belongs to");
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); at.setFromMatrixPosition(m); const { min, max } = blockers[0].bounds, over = at.x > min[0] && at.x < max[0] && at.z > min[2] && at.z < max[2];
      if (ids[i]) { tagged.set(ids[i], (tagged.get(ids[i]) ?? 0) + 1); assert.ok(over && at.y >= min[1] - .05 && at.y <= max[1], "a tagged piece lies in its roof"); }
      else assert.ok(!over || at.y < 3.1, "nothing over the owner's head is left out of the roof that fades");
    }
  }
  assert.deepEqual([...tagged.keys()], blockers.map(b => b.id)); assert.ok(tagged.get(1) > 300);
  group.userData.dispose();
});

test("per-instance alpha hashing composes with the voxel finish and preserves physical shadows", () => {
  const group = install(VILLAGE_NEIGHBOURHOODS), material = group.children[0].material, shader = shaderFor(material);
  assert.equal(material.transparent, false); assert.equal(material.alphaHash, true); assert.equal(material.opacity, 1);
  assert.match(material.customProgramCacheKey(), /^voxel-finish-[\w-]+\|native-neighbourhood-visibility-2$/);
  assert.ok(shader.uniforms.finNear, "the finish's own uniforms remain installed"); assert.match(shader.fragmentShader, /finTone/);
  assert.match(shader.vertexShader, /neighbourhoodVisibility\[2\]/);
  assert.match(shader.fragmentShader, /diffuseColor\.a \*= vNeighbourhoodVisibility;\n#include <alphahash_fragment>/);
  assert.doesNotMatch(shader.fragmentShader, /neighbourhoodVisibility\[/, "group lookup happens once per vertex");
  assert.equal(shader.uniforms.neighbourhoodVisibility.value[0], 1);
  assert.equal(group.children[0].castShadow, true); assert.equal(group.children[1].castShadow, false);
  assert.ok(group.children.every(mesh => mesh.customDepthMaterial === undefined && mesh.customDistanceMaterial === undefined));
  const ids = group.children[0].geometry.getAttribute("neighbourhoodBlocker");
  assert.equal(ids.count, group.children[0].count); assert.equal(ids.isInstancedBufferAttribute, true);
  group.userData.dispose();
});

test("only the crossed roof eases away, hysteresis holds its edge, and reduced motion and look mode restore", () => {
  const group = install(twoRoofs), u = uniforms(group), player = point(9, 0, 0), camera = cameraAt(-9, 6, 0), batches = group.children.filter(mesh => mesh.isInstancedMesh), matrices = batches.map(mesh => Array.from(mesh.instanceMatrix.array));
  tickVillageNeighbourhoodVisibility(group, player, camera, .1);
  assert.ok(u.neighbourhoodVisibility.value[1] > 0 && u.neighbourhoodVisibility.value[1] < .5, "first frame eases into the cutout");
  assert.equal(u.neighbourhoodVisibility.value[2], 1, "the next roof stays whole");
  for (let i = 0; i < 7; i++) tickVillageNeighbourhoodVisibility(group, player, camera, .1);
  assert.equal(u.neighbourhoodVisibility.value[1], 0);
  const edge = group.userData.viewBlockers[0].bounds.max[2] + .35;
  player.z = edge; camera.position.z = edge;
  tickVillageNeighbourhoodVisibility(group, player, camera, .1, { reducedMotion: true });
  assert.equal(u.neighbourhoodVisibility.value[1], 0, "existing cutout holds through the wider leave margin");
  tickVillageNeighbourhoodVisibility(group, null, camera, .1);
  assert.equal(u.neighbourhoodVisibility.value[1], 1, "look mode resets immediately");
  tickVillageNeighbourhoodVisibility(group, player, camera, .1, { reducedMotion: true });
  assert.equal(u.neighbourhoodVisibility.value[1], 1, "same edge does not enter a fresh cutout");
  player.z = 0; camera.position.z = 0;
  tickVillageNeighbourhoodVisibility(group, player, camera, .1, { reducedMotion: true });
  assert.equal(u.neighbourhoodVisibility.value[1], 0, "reduced motion changes the settled state without an animated dissolve");
  player.z = 9; camera.position.z = 9;
  tickVillageNeighbourhoodVisibility(group, player, camera, .1);
  assert.ok(u.neighbourhoodVisibility.value[1] > .1 && u.neighbourhoodVisibility.value[1] < 1, "moving clear gently restores the roof");
  for (let i = 0; i < 10; i++) tickVillageNeighbourhoodVisibility(group, player, camera, .1);
  assert.equal(u.neighbourhoodVisibility.value[1], 1); assert.equal(group.userData.neighbourhoodVisibility.faded, 0);
  assert.deepEqual(batches.map(mesh => Array.from(mesh.instanceMatrix.array)), matrices, "frame updates never rewrite boxes");
  group.userData.dispose();
});

test("world-space blockers follow terrain, orientation and root scaling, including later matrix changes", () => {
  const cluster = VILLAGE_NEIGHBOURHOODS.find(c => c.id === "lantern-pergola"), group = install([{ ...cluster, facing: "east" }]), parent = new THREE.Group();
  parent.scale.setScalar(1.5); parent.position.set(7, 3, 11); parent.add(group); parent.updateMatrixWorld(true);
  const b = group.userData.viewBlockers[0], local = box(...b.bounds.min, ...b.bounds.max), world = local.clone().applyMatrix4(group.matrixWorld), center = world.getCenter(new THREE.Vector3());
  assert.ok(center.x > 180 && center.z < -70, "native spread positions are scaled once with world z reversed");
  const player = point(center.x, world.min.y - 3, center.z), camera = cameraAt(center.x, world.max.y + 2, center.z), u = uniforms(group);
  tickVillageNeighbourhoodVisibility(group, player, camera, 0, { reducedMotion: true });
  assert.equal(u.neighbourhoodVisibility.value[1], 0, "raised lens and owner under this rotated roof clear it");
  parent.position.x += 30;
  tickVillageNeighbourhoodVisibility(group, player, camera, 0, { reducedMotion: true });
  assert.equal(u.neighbourhoodVisibility.value[1], 1, "changed parent matrix invalidates cached world bounds");
  group.userData.dispose();
});

test("atlas scopes disable only view fades and restore exact uniforms through nested throws", () => {
  const group = install(twoRoofs), u = uniforms(group);
  tickVillageNeighbourhoodVisibility(group, point(9, 0, 0), cameraAt(-9, 6, 0), .1);
  assert.equal(group.userData.neighbourhoodVisibility.faded, 1);
  const values = u.neighbourhoodVisibility.value, before = Array.from(values);
  assert.throws(() => withVillageNeighbourhoodVisibilityRestored(group, () => {
    assert.equal(u.neighbourhoodFadeEnabled.value, 0);
    assert.throws(() => withVillageNeighbourhoodVisibilityRestored(group, () => { assert.equal(u.neighbourhoodFadeEnabled.value, 0); throw new Error("inner capture"); }), /inner capture/);
    assert.equal(u.neighbourhoodFadeEnabled.value, 0, "inner failure preserves outer atlas state");
    throw new Error("outer capture");
  }), /outer capture/);
  assert.equal(u.neighbourhoodFadeEnabled.value, 1); assert.equal(u.neighbourhoodVisibility.value, values); assert.deepEqual(Array.from(values), before);
  assert.equal(withVillageNeighbourhoodVisibilityRestored(group, () => "atlas result"), "atlas result");
  group.userData.dispose();
});

test("owned visibility geometries dispose once while the global cube and unrelated scenery remain valid", () => {
  const group = buildVillageNeighbourhoods(VILLAGE_NEIGHBOURHOODS), globalBox = group.children[0].geometry, clones = [], batches = group.children.filter(mesh => mesh.isInstancedMesh), materials = new Set(group.children.map(mesh => mesh.material));
  let sharedDisposals = 0, ownDisposals = 0, meshDisposals = 0, materialDisposals = 0;
  const sharedDisposed = () => sharedDisposals++; globalBox.addEventListener("dispose", sharedDisposed);
  finishVoxels(group); installVillageNeighbourhoodVisibility(group); installVillageNeighbourhoodVisibility(group);
  for (const mesh of batches) {
    if (mesh.geometry !== globalBox) { clones.push(mesh.geometry); mesh.geometry.addEventListener("dispose", () => ownDisposals++); }
    mesh.addEventListener("dispose", () => meshDisposals++);
  }
  for (const material of materials) material.addEventListener("dispose", () => materialDisposals++);
  assert.equal(clones.length, batches.length); assert.equal(new Set(clones).size, clones.length); assert.equal(globalBox.hasAttribute("neighbourhoodBlocker"), false);
  group.userData.dispose(); group.userData.dispose();
  assert.equal(sharedDisposals, 0); assert.equal(ownDisposals, clones.length); assert.equal(meshDisposals, batches.length); assert.equal(materialDisposals, materials.size);
  const voxels = new Voxels(); voxels.block(0, 0, 0, 1, 1, 1, 0xffffff); const sibling = voxels.build();
  assert.equal(sibling.children[0].geometry, globalBox); assert.equal(sibling.children[0].geometry.hasAttribute("neighbourhoodBlocker"), false);
  sibling.children[0].dispose(); sibling.children[0].material.dispose(); globalBox.removeEventListener("dispose", sharedDisposed);
});

test("empty or replaced scenery stays valid and future blocker growth fails explicitly at its budget", () => {
  const empty = install([]); tickVillageNeighbourhoodVisibility(empty, point(0, 0, 0), cameraAt(1, 2, 3), .1);
  assert.equal(empty.userData.neighbourhoodVisibility.blockers, 0); assert.equal(empty.userData.neighbourhoodVisibility.faded, 0);
  assert.equal(withVillageNeighbourhoodVisibilityRestored(empty, () => 12), 12); empty.userData.dispose();
  const noCrown = install([{ id: "meadow-only", kind: "meadow", x: 0, z: 0, w: 3, d: 3, count: 2 }]);
  assert.ok(noCrown.children.every(mesh => !mesh.material.alphaHash)); noCrown.userData.dispose();
  const tooMany = new THREE.Group(); tooMany.userData.viewBlockers = Array.from({ length: 65 }, () => ({}));
  assert.throws(() => installVillageNeighbourhoodVisibility(tooMany), /at most 64 blockers/);
});
