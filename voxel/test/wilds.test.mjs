import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import * as M from "../src/model.js";
import { createWilds, wildsFootprint, wildsRoads, WILDS, REACH_BACK, CROWN, villageExitViewWindow, blocksVillageExitView } from "../src/wilds.js";
import { HAYRIDE_SITE } from "../src/content/hayride-layout.js";

const inside = (rects, x, z) => rects.some((r) => x > r.x0 + 1e-6 && x < r.x1 - 1e-6 && z > r.z0 + 1e-6 && z < r.z1 - 1e-6);
// Every tree as the box its whole model fills (foot at x, z), and the squares of the ground.
function contents(wilds, from = wilds.group) {
  const tops = [], boxes = [], m = new THREE.Matrix4(), size = new THREE.Vector3(), centre = new THREE.Vector3();
  for (const mesh of from.children) {
    if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); const b = mesh.geometry.boundingBox.clone().applyMatrix4(m); b.getSize(size); b.getCenter(centre); boxes.push({ foot: [m.elements[12], m.elements[14]], x: centre.x, y: centre.y, z: centre.z, w: size.x, h: size.y, d: size.z }); }
    else {
      const pos = mesh.geometry.getAttribute("position"), nor = mesh.geometry.getAttribute("normal");
      for (let i = 0; i < pos.count; i += 4) if (nor.getY(i) > .3) tops.push({ x0: Math.min(pos.getX(i), pos.getX(i + 2)), x1: Math.max(pos.getX(i), pos.getX(i + 2)), z0: Math.min(pos.getZ(i), pos.getZ(i + 1)), z1: Math.max(pos.getZ(i), pos.getZ(i + 1)), y: Math.max(pos.getY(i), pos.getY(i + 1), pos.getY(i + 2), pos.getY(i + 3)) });
    }
  }
  return { tops, boxes };
}

test("the wilds lie outside the farm, grow back when it grows, and stay within budget", () => {
  const s = M.freshState(), scene = new THREE.Scene(), wilds = createWilds(scene, s);
  for (const stage of ["fresh", "grown"]) {
    if (stage === "grown") { s.festival.meadow = true; s.hayride.purchased = true; s.upgrades.plots = 4; wilds.sync(); }
    const rects = wildsFootprint(s), { tops, boxes } = contents(wilds);
    assert.ok(tops.length > 2500 && boxes.length > 300, `${stage}: ${tops.length} tops, ${boxes.length} trees`);
    for (const t of tops) for (const x of [t.x0 + .25, t.x1 - .25]) assert.equal(inside(rects, x, (t.z0 + t.z1) / 2), false, `${stage}: ground at ${x},${t.z0}`);
    // Trees stand outside; their leaves may overhang the edge by a crown's reach.
    const core = rects.map((r) => ({ x0: r.x0 + CROWN, x1: r.x1 - CROWN, z0: r.z0 + CROWN, z1: r.z1 - CROWN }));
    for (const b of boxes) assert.equal(inside(core, ...b.foot), false, `${stage}: a tree in the farm at ${b.x},${b.z}`);
    assert.ok(boxes.length < 900 && wilds.diagnostics.chunks < 60, `${stage}: ${boxes.length} boxes in ${wilds.diagnostics.chunks} squares`);
  }
  // The station's ground replaced the trees that stood there before the hayride.
  const b = HAYRIDE_SITE.bounds, { boxes } = contents(wilds);
  assert.equal(boxes.some(({ foot: [x, z] }) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1), false);
  const before = wilds.group.children.length; wilds.sync(); assert.equal(wilds.group.children.length, before, "nothing rebuilds while the farm stays the same");
});

test("nothing in the wilds hides the farm from its camera, and the roads run level into them", () => {
  const s = M.freshState(), scene = new THREE.Scene(); Object.assign(s, {}); s.festival.meadow = true; s.hayride.purchased = true; s.upgrades.plots = 4;
  const wilds = createWilds(scene, s), rects = wildsFootprint(s), { tops, boxes } = contents(wilds);
  // A thing standing h tall covers the ground h * REACH_BACK north of it on screen.
  for (const t of tops) if (t.y > 0) assert.equal(inside(rects, (t.x0 + t.x1) / 2, t.z0 - t.y * REACH_BACK + .01), false, `a hill at ${t.x0},${t.z0} hides the farm`);
  for (const q of boxes) assert.equal(inside(rects, q.x, q.z - q.d / 2 - (q.y + q.h / 2) * REACH_BACK), false, `a tree at ${q.x.toFixed(1)},${q.z.toFixed(1)} hides the farm`);
  for (const road of wildsRoads(s)) for (let k = 0; k < 30; k++) {
    const x = road.axis === "z" ? road.x : 60 + k, z = road.axis === "z" ? (road.from ?? -1) + (road.from === undefined ? k * .3 : 3 + k) : road.z;
    const at = tops.find((t) => x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1);
    if (at) assert.equal(at.y, 0, `the road at ${x},${z} runs level`);
    assert.equal(boxes.some(({ foot }) => Math.abs(foot[0] - x) < 1 && Math.abs(foot[1] - z) < 1), false, `no tree stands in the road at ${x},${z}`);
  }
  // Everything fades into the night by the far edge of the fade.
  const far = wilds.uniforms.uHazeFade.value.y; assert.equal(far, WILDS.fade[1]);
  assert.deepEqual(wilds.uniforms.uHazeColour.value.getHex(), new THREE.Color(WILDS.haze).getHex());
});


test("the shared village exit keeps a narrow clear sightline without removing wilds floor", () => {
  const state = M.freshState(), wilds = createWilds(new THREE.Scene(), state);
  for (const stage of ["base", "kitchen", "meadow"]) {
    if (stage === "kitchen") state.kitchen.purchased = true;
    if (stage === "meadow") state.festival.meadow = true;
    wilds.sync();
    const view = villageExitViewWindow(state), { tops, boxes } = contents(wilds);
    for (const box of boxes) assert.equal(blocksVillageExitView(view, box), false, `${stage}: a crown hides the exit at ${box.x},${box.z}`);
    for (const top of tops) if (top.y > 0) {
      const box = { x: (top.x0 + top.x1) / 2, y: top.y / 2, z: (top.z0 + top.z1) / 2, w: top.x1 - top.x0, h: top.y, d: top.z1 - top.z0 };
      assert.equal(blocksVillageExitView(view, box), false, `${stage}: a hill hides the exit at ${box.x},${box.z}`);
    }
    if (stage !== "base") {
      // The extra visual clearance is NOT ground ownership: terrain immediately
      // south of the real extension must still fill the forest floor.
      assert.equal(inside(wildsFootprint(state), 57.5, 10.5), false);
      assert.ok(tops.some((top) => top.x0 <= 57.5 && top.x1 >= 57.5 && top.z0 <= 10.5 && top.z1 >= 10.5), `${stage}: sightline clearance retains its floor`);
    }
  }
});

test("the wilds have another side for whoever walks the farm, hidden from the camera above it", () => {
  const state = M.freshState(), scene = new THREE.Scene(), wilds = createWilds(scene, state);
  assert.equal(wilds.beyond.visible, false); assert.equal(wilds.beyond.userData.groundFar, true, "scene.js shows it with the play camera"); assert.equal(wilds.beyond.parent, scene);
  const { boxes } = contents(wilds, wilds.beyond), rects = wildsFootprint(state); assert.ok(boxes.length > 30 && boxes.length < 200, `${boxes.length} trees`);
  for (const { foot } of boxes) { assert.equal(inside(rects, ...foot), false, "still outside the farm"); assert.ok(Math.min(...wildsRoads(state).filter((road) => road.axis === "z" && foot[1] > road.from).map((road) => Math.abs(foot[0] - road.x)), 9) >= 2.6, "and off the roads"); }
  const sides = wilds.beyond.children.find((o) => !o.isInstancedMesh).geometry.getAttribute("normal"); let up = 0; for (let i = 0; i < sides.count; i++) if (sides.getY(i) > .5 || sides.getZ(i) > .5) up++;
  assert.equal(up, 0, "only the sides the camera above never sees");
  // It keeps to what the scene last asked for when the farm grows.
  wilds.beyond.visible = true; state.upgrades.plots = 4; wilds.sync(); assert.equal(wilds.beyond.visible, true);
});

test("the ground is one rolling sheet: neighbouring squares meet, no slope is a wall, and it is cheap", () => {
  const s = M.freshState(), wilds = createWilds(new THREE.Scene(), s);
  for (const stage of ["fresh", "grown"]) {
    if (stage === "grown") { s.festival.meadow = true; s.hayride.purchased = true; s.upgrades.plots = 4; wilds.sync(); }
    const at = new Map(); let faces = 0, steepest = 0, highest = 0;
    for (const mesh of wilds.group.children) {
      if (mesh.isInstancedMesh) continue; const p = mesh.geometry.getAttribute("position"); faces += mesh.geometry.index.count / 3;
      for (let i = 0; i < p.count; i++) { const k = `${p.getX(i)},${p.getZ(i)}`, y = p.getY(i); highest = Math.max(highest, y); if (at.has(k)) assert.ok(Math.abs(at.get(k) - y) < 1e-4, `${stage}: a gap at ${k}`); else at.set(k, y); }
      for (let i = 0; i < p.count; i += 4) for (const [a, b] of [[i, i + 1], [i + 1, i + 2], [i + 2, i + 3], [i + 3, i]]) steepest = Math.max(steepest, Math.abs(p.getY(a) - p.getY(b)) / Math.hypot(p.getX(a) - p.getX(b), p.getZ(a) - p.getZ(b)));
    }
    assert.ok(highest > 5 && steepest < .7, `${stage}: ${highest.toFixed(1)} high, slope ${steepest.toFixed(2)}`); assert.ok(faces < 14000, `${stage}: ${faces} triangles`);
  }
});
