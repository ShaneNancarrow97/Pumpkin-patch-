import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildWater, spreadVillage, LAYOUT_DESIGN } from "../src/village-world.js";
import { createVillageWaterClock, createVillageWaterMaterial, VILLAGE_WATER, WATER_BODIES } from "../src/village-water-material.js";
import { GROUND_REALM, groundBed, groundHeight, groundIsWater } from "../src/village-terrain.js";
import { FIXTURES, PLAN_SCALE as K } from "../src/content/village.js";
import { spread } from "../src/rules/village-spread.js";

// The Square's static paving texture needs a canvas; these tests inspect its
// actual water geometry and materials, so no browser drawing is required here.
const context = new Proxy({}, { get: (target, key) => key in target ? target[key] : () => {}, set: (target, key, value) => { target[key] = value; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
const { buildTownSquare } = await import("../src/village-town-square.js");

// Small pools the walking rules do not call open water, where they lie now: x, z and how wide, in design units.
const PONDS = [...["pond", "well"].map((id) => { const f = FIXTURES[id]; return [f.x / K, f.z / K, Math.max(f.w ?? 0, f.d ?? 0, (f.r ?? 1) * 2) / 2 / K]; }), ...LAYOUT_DESIGN.fountains.map((f) => [...spread(f.x, f.z), f.r])];
const waterMeshes = root => {
  const meshes = []; root.traverse(mesh => { if (mesh.isMesh && mesh.material?.userData.villageWater) meshes.push(mesh); }); return meshes;
};
const compile = material => {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.phong.vertexShader, fragmentShader: THREE.ShaderLib.phong.fragmentShader };
  material.onBeforeCompile(shader, null); return shader;
};
function dispose(root) {
  const materials = new Set(), geometries = new Set();
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (!mesh.isInstancedMesh) geometries.add(mesh.geometry);
    else mesh.dispose(); // Instanced voxels share the global cube.
    for (const material of [].concat(mesh.material)) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) { material.map?.dispose(); material.dispose(); }
}

test("one water clock advances by elapsed time, ignores bad deltas and freezes the held ripple for reduced motion", () => {
  const clock = createVillageWaterClock(); assert.equal(clock.uniform.value, 0);
  clock.tick(.1); assert.equal(clock.uniform.value, .1);
  clock.tick(.1, { reducedMotion: true }); assert.equal(clock.uniform.value, .1);
  for (const invalid of [NaN, Infinity, -1, 0]) clock.tick(invalid);
  assert.equal(clock.uniform.value, .1);
  clock.tick(5); assert.equal(clock.uniform.value, .35, "a long suspended frame cannot jump the water ahead");
  clock.tick(.05); assert.ok(Math.abs(clock.uniform.value - .4) < 1e-12, "motion resumes from the held surface");
  const thirty = createVillageWaterClock(), sixty = createVillageWaterClock();
  for (let i = 0; i < 30; i++) thirty.tick(1 / 30);
  for (let i = 0; i < 60; i++) sixty.tick(1 / 60);
  assert.ok(Math.abs(thirty.uniform.value - sixty.uniform.value) < 1e-12, "frame rate does not change the water's speed");
});

test("the Phong patch uses transformed world positions and filtered waves while preserving ordinary render chunks", () => {
  const clock = createVillageWaterClock(), material = createVillageWaterMaterial({ clock }), shader = compile(material);
  assert.equal(shader.uniforms.villageWaterTime, clock.uniform);
  assert.match(shader.vertexShader, /vVillageWaterWorld = \(modelMatrix \* vec4\(transformed, 1\.\)\)\.xyz/);
  assert.match(shader.vertexShader, /attribute vec2 shore;/, "each point carries how far it is from the waterline");
  assert.doesNotMatch(shader.vertexShader, /vVillageWaterWorld = position/, "rotated discs must not use a degenerate local XZ plane");
  assert.match(shader.fragmentShader, /mat3\(viewMatrix\) \* villageWaterNormal\(vVillageWaterWorld\.xz\)/);
  const waves = VILLAGE_WATER.waves.length;
  assert.equal((shader.fragmentShader.match(/cos\(q\)/g) ?? []).length, waves, "one ripple to a wave");
  assert.equal((shader.fragmentShader.match(/fwidth\(q\)/g) ?? []).length, waves, "each softens before it is smaller than a pixel");
  assert.match(shader.fragmentShader, /clamp\(dot\(wUp, wEye\), 0\., 1\.\)/, "Fresnel stays finite at round-off limits");
  assert.match(shader.fragmentShader, /wRay\.y = max\(\.004, wRay\.y\)/, "a mirrored line of sight never looks under the horizon");
  for (const chunk of ["lights_phong_fragment", "lights_fragment_begin", "shadowmap_pars_fragment", "fog_fragment", "tonemapping_fragment", "colorspace_fragment"])
    assert.ok(shader.fragmentShader.includes(`#include <${chunk}>`), `${chunk} remains owned by Three`);
  assert.equal(material.normalMap, null); assert.equal(material.envMap, null); assert.equal(material.map, null);
  const { body, worldUnits, octaves, textures } = material.userData.villageWater;
  assert.deepEqual({ body, worldUnits, octaves, textures }, { body: "moat", worldUnits: true, octaves: waves, textures: 0 });
  assert.ok(VILLAGE_WATER.waves.reduce((sum, wave) => sum + wave[4], 0) < .13, "water normals stay within eight degrees of the surface");
  assert.ok(VILLAGE_WATER.mirror.most < 1 && VILLAGE_WATER.mirror.least < .2, "looking straight down you see into it");
  material.dispose();
});

test("each body of water has colours and calm of its own, on one shared program", () => {
  const all = Object.keys(WATER_BODIES).map((body) => createVillageWaterMaterial({ body }));
  assert.equal(new Set(all.map((m) => m.color.getHex())).size, all.length);
  assert.equal(new Set(all.map((m) => m.customProgramCacheKey())).size, 1, "colour and calm are uniforms, never another program");
  for (const material of all) { const { uniforms } = material.userData.villageWater; assert.ok(uniforms.villageStir.value > 0 && uniforms.villageStir.value <= 1); material.dispose(); }
});

test("water composes existing material hooks and cache keys without changing transparency or fog", () => {
  let previousCalls = 0;
  const material = createVillageWaterMaterial({ opacity: .9, onBeforeCompile(shader) { previousCalls++; shader.uniforms.authoredUniform = { value: 7 }; }, customProgramCacheKey: () => "authored-water" });
  const shader = compile(material);
  assert.equal(previousCalls, 1); assert.equal(shader.uniforms.authoredUniform.value, 7);
  assert.match(material.customProgramCacheKey(), /^authored-water\|village-water-\d+$/);
  assert.equal(material.isMeshPhongMaterial, true); assert.equal(material.transparent, true); assert.equal(material.opacity, .9);
  assert.equal(material.fog, true); assert.equal(material.depthWrite, true); assert.equal(material.side, THREE.FrontSide);
  material.dispose();
});

test("every village pool and fall shares the view's exact water clock, in few draws, with no texture or light", () => {
  const clock = createVillageWaterClock(), world = buildWater({ waterClock: clock }), square = buildTownSquare({ waterClock: clock }), pools = [...waterMeshes(world), ...waterMeshes(square)], falls = [];
  for (const root of [world, square]) root.traverse(mesh => { if (mesh.isMesh && mesh.material?.userData?.villageFall) falls.push(mesh); });
  assert.deepEqual(waterMeshes(world).map((mesh) => mesh.name), ["village-water", "marsh-water"], "the moat, the pond, the well and the basins are one mesh, the Marsh another");
  assert.equal(waterMeshes(square).length, 3, "the fountain's three bowls"); assert.equal(falls.length, 2);
  const materials = new Set([...pools, ...falls].map((mesh) => mesh.material)); assert.ok(materials.size <= 5);
  for (const material of materials) { assert.equal(material.userData.waterClock, clock); const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" }; material.onBeforeCompile(shader, null); assert.equal(shader.uniforms.villageWaterTime, clock.uniform); }
  let lights = 0; for (const root of [world, square]) root.traverse(mesh => { if (mesh.isLight) lights++; }); assert.equal(lights, 0);
  const before = pools.map(mesh => ({ matrix: mesh.matrix.toArray(), positions: Array.from(mesh.geometry.attributes.position.array) }));
  clock.tick(.12);
  assert.deepEqual(pools.map(mesh => ({ matrix: mesh.matrix.toArray(), positions: Array.from(mesh.geometry.attributes.position.array) })), before, "clock updates never rewrite geometry");
  assert.ok(waterMeshes(world).every(mesh => mesh.receiveShadow), "surface water receives the moon's shadows");
  for (const mesh of falls) { assert.equal(mesh.material.depthWrite, false); assert.ok(mesh.geometry.attributes.fall); }
  dispose(world); dispose(square);
});

// The drawn water, asked at a point: its height there, or null. Triangles are sorted into two-unit squares first.
function surfaceOf(meshes) {
  const squares = new Map(), key = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  for (const mesh of meshes) {
    mesh.updateMatrixWorld(true); const p = mesh.geometry.attributes.position, index = mesh.geometry.index, v = new THREE.Vector3();
    const points = Array.from({ length: p.count }, (_, i) => { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); return [v.x, -v.z, v.y]; });
    for (let i = 0; i < index.count; i += 3) {
      const tri = [0, 1, 2].map((j) => points[index.getX(i + j)]), xs = tri.map((q) => q[0]), zs = tri.map((q) => q[1]);
      for (let a = Math.floor(Math.min(...xs) / 2); a <= Math.floor(Math.max(...xs) / 2); a++) for (let b = Math.floor(Math.min(...zs) / 2); b <= Math.floor(Math.max(...zs) / 2); b++) { const k = `${a},${b}`; if (!squares.has(k)) squares.set(k, []); squares.get(k).push(tri); }
    }
  }
  return (x, z) => { for (const [a, b, c] of squares.get(key(x, z)) ?? []) {
    const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]), s = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / d, t = ((b[0] - a[0]) * (z - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
    if (s >= -1e-6 && t >= -1e-6 && s + t <= 1 + 1e-6) return a[2] + (b[2] - a[2]) * s + (c[2] - a[2]) * t;
  } return null; };
}

test("water is drawn wherever the walking rules find it, above its bed, and nowhere far from it", () => {
  const world = buildWater(), at = surfaceOf(waterMeshes(world)); let wet = 0, dry = 0;
  for (const mesh of waterMeshes(world)) for (const name of ["position", "normal", "shore"]) assert.ok(mesh.geometry.attributes[name].array.every(Number.isFinite));
  const near = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]].map(([a, b]) => groundIsWater(x + a, z + b));
  for (let x = GROUND_REALM.x0 + 1.13; x < GROUND_REALM.x1 - 1; x += 1.1) for (let z = GROUND_REALM.z0 + 1.13; z < GROUND_REALM.z1 - 1; z += 1.1) {
    const y = at(x, z);
    if (near(x, z, .8).every(Boolean)) { wet++; assert.ok(y !== null, `open water at ${x.toFixed(1)}, ${z.toFixed(1)} is drawn`); assert.ok(y > groundBed(x, z), "and stands above its bed"); }
    else if (y !== null && !near(x, z, 2.6).some(Boolean)) {
      dry++; assert.ok(PONDS.some(([px, pz, r]) => Math.hypot(x - px, z - pz) <= r + 1) || y < groundHeight(x, z), `water at ${x.toFixed(1)}, ${z.toFixed(1)} lies under the bank or in a pond`);
    }
  }
  assert.ok(wet > 400, `${wet} open places asked`);
  const clock = waterMeshes(world)[0].material.userData.waterClock; spreadVillage(world);
  assert.equal(waterMeshes(world)[0].material.userData.waterClock, clock, "spreading water does not replace its clock");
  const second = buildWater();
  assert.notEqual(waterMeshes(second)[0].material.userData.waterClock, clock, "standalone builders do not share mutable global clocks");
  dispose(world); dispose(second);
});

test("water animation leaves the Moonclock's existing Date tick contract intact", () => {
  const clock = createVillageWaterClock(), square = buildTownSquare({ waterClock: clock }), hands = [];
  square.traverse(mesh => { if (mesh.userData.kind && mesh.userData.face === 1) hands.push(mesh); });
  clock.tick(.2); square.userData.tick(new Date(2026, 9, 31, 3, 30, 0));
  assert.equal(clock.uniform.value, .2);
  assert.ok(Math.abs(hands.find(mesh => mesh.userData.kind === "m").rotation.z + Math.PI) < 1e-9);
  assert.ok(Math.abs(hands.find(mesh => mesh.userData.kind === "h").rotation.z + 7 * Math.PI / 12) < 1e-9);
  dispose(square);
});
