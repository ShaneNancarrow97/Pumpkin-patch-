import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { KINDS, Planting, clearPlanting, clearShared, plantGeometry, foliageMaterial } from "../src/farm-foliage.js";
import { RAMP_ROWS } from "../src/content/foliage.js";
import { paintTile, LAYERS, TILE } from "../src/content/ground-tiles.js";
import { paintFarShore, paintClouds, CLOUDS, SHORE, MARK } from "../src/content/far-shore.js";
import { FARM_FURNITURE, farmFurniture, inFarmPatch, ROUTE_IN, ROUTE_OUT, HEDGE_ARCH } from "../src/content/farm-layout.js";
import { farmPlayerGeometry, playerPointFree } from "../src/player-control.js";
import { createReadyGlow } from "../src/ready-glow.js";
import { createFarmAir } from "../src/farm-air.js";
import { buildJetty } from "../src/farm-lake.js";
import { buildHollowGrounds, disposeHollowGrounds } from "../src/hollow-grounds.js";
import { freshState } from "../src/model.js";

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

test("every plant grows whole, the same each time, and within its budget", () => {
  let largest = 0;
  for (const [kind, { shapes, grow }] of Object.entries(KINDS)) for (let i = 0; i < shapes; i++) {
    const a = grow(i), b = grow(i), quads = a.position.length / 12; largest = Math.max(largest, quads);
    assert.ok(same(a.position, b.position) && same(a.leaf, b.leaf), `${kind} ${i} grows the same twice`);
    assert.ok(a.position.every(Number.isFinite) && a.normal.every(Number.isFinite), kind); assert.equal(a.index.length, quads * 6);
    assert.ok(quads > 4 && quads < 9000, `${kind} ${i}: ${quads} quads`);
    for (let k = 0; k < a.normal.length; k += 3) assert.ok(Math.abs(Math.hypot(a.normal[k], a.normal[k + 1], a.normal[k + 2]) - 1) < 1e-3, `${kind} faces are square`);
  }
  assert.ok(largest > 800, "the maples are worth looking at"); for (const ramp of ["crimson", "amber", "gold", "rust", "plum", "green", "pine"]) assert.ok(RAMP_ROWS.includes(ramp), ramp);
});

test("planting shares one model and one material a kind, clears a plot by the foot, and lets go only of its own", () => {
  const planting = new Planting(); planting.add("bush", 2, 2).add("bush", 9, 9).add("tree", 2.5, 2.5, { size: 1.2 }).add("tuft", 20, 2);
  const group = planting.build(); const [bush] = group.children.filter((m) => m.userData.planting === "bush");
  assert.equal(bush.geometry, plantGeometry("bush", 0)); assert.equal(bush.material, foliageMaterial(KINDS.bush.sway));
  assert.equal(clearPlanting(group, [{ x0: 0, x1: 4, z0: 0, z1: 4 }]), 2); assert.equal(bush.count, 1);
  const m = new THREE.Matrix4(); bush.getMatrixAt(0, m); assert.equal(m.elements[12], 9, "the neighbour stays");
  let gone = 0; bush.material.addEventListener("dispose", () => gone++); bush.geometry.addEventListener("dispose", () => gone++); clearShared(group); assert.equal(gone, 0, "other bushes still use them");
});

test("the five kinds of ground are painted alike each time and join edge to edge", () => {
  for (const layer of LAYERS) {
    const a = paintTile(layer), b = paintTile(layer); assert.ok(same(a.colour, b.colour), layer);
    // Across the seam texels differ no more than across the sharpest column inside, where a row of joints runs.
    const step = (i) => { let d = 0; const n = (i + 1) % TILE; for (let j = 0; j < TILE; j++) for (let q = 0; q < 3; q++) d += Math.abs(a.colour[(j * TILE + i) * 4 + q] - a.colour[(j * TILE + n) * 4 + q]); return d; };
    const sharpest = Math.max(...Array.from({ length: TILE - 1 }, (_, i) => step(i))); assert.ok(step(TILE - 1) <= sharpest * 1.15, `${layer}: seam ${step(TILE - 1)}, sharpest ${sharpest}`);
  }
});

test("the far shore is one round picture: water, lamps, stars and open sky where the shader looks for them", () => {
  const art = paintFarShore(4.3), kinds = new Map(); for (let i = 3; i < art.data.length; i += 4) kinds.set(art.data[i], (kinds.get(art.data[i]) ?? 0) + 1);
  assert.deepEqual([art.width, art.height], [SHORE.WIDE * SHORE.U, SHORE.HIGH * SHORE.U]);
  for (const name of ["sky", "smoke", "star", "water", "glint", "lamp"]) assert.ok(kinds.get(MARK[name]) > 40, `${name}: ${kinds.get(MARK[name])}`);
  let seam = 0, inside = 0; for (let y = 0; y < art.height; y++) for (let q = 0; q < 3; q++) { const row = y * art.width; seam += Math.abs(art.data[row * 4 + q] - art.data[(row + art.width - 1) * 4 + q]); inside += Math.abs(art.data[(row + 300) * 4 + q] - art.data[(row + 301) * 4 + q]); }
  assert.ok(seam < inside * 2.5 + art.height * 3, `seam ${seam}, inside ${inside}`);
  // The water kept aside for the walker's view has no jetty in it: plain lake where the canvas has boards and lamps.
  const { open } = art; let lamps = 0, differs = 0; for (let j = 0; j < open.h; j++) for (let i = 0; i < open.w; i++) { const o = (j * open.w + i) * 4, p = ((j + open.y) * art.width + open.x + i) * 4; if (j < open.h - 18 && open.data[o + 3] === MARK.lamp) lamps++; if (open.data[o] !== art.data[p]) differs++; }
  assert.equal(lamps, 0); assert.ok(differs > 300, "the jetty is on the canvas alone");
  const cloud = paintClouds(); assert.equal(cloud.data.length, CLOUDS.wide * CLOUDS.high * 4); let solid = 0; for (let i = 3; i < cloud.data.length; i += 4) if (cloud.data[i] > 128) solid++; const share = solid / (CLOUDS.wide * CLOUDS.high); assert.ok(share > .04 && share < .6, `${share} of the sky is cloud`);
});

test("the yard's furniture keeps off the pumpkins and the lanes, and the owner walks round it", () => {
  const state = freshState(), near = (points, x, z) => { let d = 99; for (let i = 1; i < points.length; i++) { const [ax, az] = points[i - 1], [bx, bz] = points[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1))); d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)); } return d; };
  for (const tier of [0, 3, 4]) {
    state.upgrades.plots = tier; const { bounds, obstacles } = farmPlayerGeometry(state);
    for (const { x, z, w, d } of farmFurniture(state)) {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) assert.equal(inFarmPatch(x + a * w / 2, z + b * d / 2, tier), false, `furniture at ${x},${z} stands in the patch at tier ${tier}`);
      assert.ok(near(ROUTE_OUT, x, z) > Math.min(w, d) / 2 + .5 && near(ROUTE_IN, x, z) > Math.min(w, d) / 2 + .5, `furniture at ${x},${z} blocks a lane`);
      assert.equal(playerPointFree(x, z, bounds, obstacles), false, `the owner walks through ${x},${z}`);
    }
  }
  assert.equal(farmFurniture({ ...state, upgrades: { ...state.upgrades, plots: 0 } }).length, Object.keys(FARM_FURNITURE).length - 2, "the heap and the lantern tree come with the south field");
});

test("ripe pumpkins glow in one draw, and only while they are ripe", () => {
  const scene = new THREE.Scene(), glow = createReadyGlow(scene, [{ x: 1, z: 1 }, { x: 4, z: 1 }]), [mesh] = scene.children, tint = mesh.geometry.getAttribute("tint");
  assert.equal(scene.children.length, 1); glow.set(1, 0x9d55e6); assert.equal(mesh.visible, true); const lit = () => [...tint.array].filter((v) => v > 0).length, some = lit(); assert.ok(some > 0 && some <= tint.array.length / 2);
  glow.set(1, 0); assert.equal(lit(), 0); assert.equal(mesh.visible, false); glow.tick(5, true); assert.equal(mesh.material.uniforms.time.value, 0, "held still"); glow.tick(5); assert.equal(mesh.material.uniforms.time.value, 5);
});

test("the farm's air costs a few draws, finds the lamps, smokes where it is told and settles for less motion", () => {
  const scene = new THREE.Scene(), air = createFarmAir(scene, { fire: FARM_FURNITURE.fire, bounds: { x0: -8, x1: 42, z0: 1, z1: 28 } }), draws = () => { let n = 0; scene.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };
  assert.ok(draws() <= 6, `${draws()} draws`); scene.traverse((o) => { assert.ok(!o.isLight); if (o.isMesh) { const hits = []; o.raycast(null, hits); assert.equal(hits.length, 0, "nothing in the air takes a tap"); } });
  const before = draws(); air.chimneys([{ x: 4, y: 8, z: 5 }]); assert.equal(draws(), before + 1); air.chimneys([{ x: 4, y: 8, z: 5 }]); assert.equal(draws(), before + 1, "the same chimney is not built twice"); air.chimneys([]); assert.equal(draws(), before);
  const spots = scene.getObjectByName("Fireflies, moths and sparks").geometry.getAttribute("spot"), moths = () => { const at = []; for (let i = 0; i < spots.count; i++) if (spots.getW(i) === 1) at.push([spots.getX(i), spots.getZ(i)]); return at; };
  assert.ok(moths().every(([x]) => x === 0)); air.lamps([{ x: 9, y: 2, z: 9 }]); assert.ok(moths().some(([x, z]) => x === 9 && z === 9));
  air.tick(true); assert.equal(scene.getObjectByName("Leaves in the air").visible, false); assert.equal(scene.getObjectByName("Bats").visible, false); assert.equal(scene.getObjectByName("Fireflies, moths and sparks").visible, true); air.tick(false); assert.equal(scene.getObjectByName("Bats").visible, true);
});

test("the real jetty runs out from the arch, over the water, for the walker's view alone", () => {
  const jetty = buildJetty(); assert.equal(jetty.visible, false); assert.equal(jetty.userData.groundFar, true); jetty.updateMatrixWorld(true);
  const wood = new THREE.Box3().setFromObject(jetty.getObjectByName("The jetty")); assert.ok(wood.max.z < -.5, "it starts at the bank"); assert.ok(wood.min.z < -10); assert.ok(wood.min.x < HEDGE_ARCH.x - 1 && wood.max.x > HEDGE_ARCH.x + 1);
});

test("the Hollow House's garden suits its keeper, keeps the door clear and is given back whole", () => {
  for (const [status, tier] of [["derelict", 1], ["restoring", 1], ["ready", 1], ["ready", 5]]) {
    const a = buildHollowGrounds(status, tier), b = buildHollowGrounds(status, tier), list = (g) => { const out = []; g.traverse((o) => { if (o.isInstancedMesh) out.push(o.count, ...o.instanceMatrix.array.slice(0, 32)); }); return out; };
    assert.deepEqual(list(a), list(b), "the same garden for the same save"); let lights = 0; a.traverse((o) => { if (o.isLight) lights++; }); assert.equal(lights, 0);
    const m = new THREE.Matrix4(); a.traverse((o) => { if (!o.isInstancedMesh || o.userData.planting === "leaf") return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const [x, y, z] = m.elements.slice(12, 15); assert.ok(!(Math.abs(x) < .7 && z > 2.5 && y > .2 && y < 2), `something at ${x},${y},${z} stands in the doorway`); } });
    const scene = new THREE.Scene(); scene.add(a); disposeHollowGrounds(a); assert.equal(scene.children.length, 0);
  }
});
