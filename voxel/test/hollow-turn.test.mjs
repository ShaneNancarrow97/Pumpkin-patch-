import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BACK, CORNER, FALL, GENTLY, HERE, LOOP, ROLL } from "../src/hollow/hollow-turn.js";
import { house, putDown, walkOn } from "./support/walk-the-house.mjs";

const SHOW = { tier: 3, scares: [] }, PI = Math.PI, round = (v) => Math.round(v * 1e4) / 1e4 + 0;
const placed = (g) => [...g.position.toArray(), ...g.quaternion.toArray(), g.rotation.x, g.rotation.y, g.rotation.z].map(round);

// The third time along the passage, from just before its door to well beyond it.
function along(gentle, { steady = false } = {}) {
  const stage = house({ show: SHOW, gentle }); stage.steady = steady;
  const way = putDown(stage, "passage-3", -.6), set = stage.cues.scenes.get("passage-3").set, i = stage.places.findIndex((p) => p.id === "passage-3"), next = stage.places[i + 1], said = [], seen = { over: 0, half: 0, torch: 1, lamps: 9, crowd: 0, above: 0 };
  const mine = () => [...stage.actors].filter(([k]) => /passage-3/.test(k)).map(([, a]) => a), door = set.door.hands.group, looks = () => ({ lean: stage.lean ?? null, torch: stage.power.torch, set: placed(set.group), door: placed(door), flames: stage.wicks.flatMap((w) => (w.fires ?? []).map((f) => f.high)) }), at = stage.places[i].at; let before = null, left = null;
  walkOn(stage, way, { most: 160, done: (s) => s.along > next.at + 3, each(s, list, t) {
    if (s.along < next.at) { for (const h of list) said.push([h.name, t]); left = looks(); if (s.along > at + .05) before ??= left; } const over = s.over; seen.over = Math.max(seen.over, over); if (over > .01 && over < PI - .01) seen.half++;
    if (s.along < next.at - 1) { seen.torch = Math.min(seen.torch, s.power.torch); seen.lamps = Math.min(seen.lamps, ...set.lamps.map((l) => l.level)); } seen.crowd = Math.max(seen.crowd, mine().filter((a) => a.mesh.visible).length); if (over > PI - .01) seen.above++;
  } });
  const when = (name) => said.filter(([n]) => n === name).map(([, t]) => t);
  return { stage, set, before, left, mine, said, seen, when };
}

test("a house that has been turned over goes back to exactly where it stood", () => {
  const stage = house({ show: SHOW }); putDown(stage, "passage-3", .5); const { set } = stage.cues.scenes.get("passage-3"), p = new THREE.Vector3(), q = new THREE.Vector3(), flames = () => stage.wicks.flatMap((w) => (w.fires ?? []).map((f) => f.high));
  const groups = [set.group, set.door.hands.group], before = groups.map(placed), high = flames(), eye = stage.camera.position.toArray();
  stage.turn(PI); assert.equal(stage.over, PI);
  // what was on your left by the floor is on your right by the ceiling; and it has not come any nearer
  for (const [x, y, z] of [[-.9, 0, -2], [.3, 2.95, -7], [0, 1.475, -4]]) { set.group.localToWorld(p.set(x, y, z)); stage.walk.world(set.frame, -x, 2.95 - y, z, q); assert.ok(p.distanceTo(q) < 1e-4, `${[x, y, z]}: ${p.distanceTo(q)}`); }
  assert.deepEqual(stage.camera.position.toArray(), eye, "you have not moved"); assert.ok(set.lamps[0].fires.every((f) => f.high < 0), "fire burns upwards, whatever the lamp does");
  stage.turn(0); assert.deepEqual(groups.map(placed), before); assert.deepEqual(flames(), high);
  stage.turn(1.1); stage.settle(stage.along); assert.equal(stage.over, 0, "and nobody is ever put down in it while it is over"); assert.deepEqual(placed(set.group), before[0]); stage.dispose?.();
});

test("it is the same evening three times over, to the second", () => {
  const { stage, set, before, left, mine, seen, when } = along(false), near = (a, b, what) => assert.ok(Math.abs(a - b) < .12, `${what}: ${a.toFixed(2)} and ${b.toFixed(2)}`);
  const said = when("been-here-m"), dont = when("dont-look-up-m"), out = when("gas-out"), scream = when("hit"); assert.equal(said.length, 3); assert.equal(dont.length, 3); assert.equal(out.length, 15); assert.equal(scream.length, 2, "(the third time you do not stay for it)");
  for (const i of [1, 2]) { near(dont[i] - said[i], dont[0] - said[0], "what is said"); for (let n = 0; n < 5; n++) near(out[i * 5 + n] - said[i], out[n] - said[0], `lamp ${n}`); } near(scream[1] - said[1], scream[0] - said[0], "the scream");
  near(said[1] - said[0], ROLL.again, "one round"); assert.equal(when("thats-us-m").length, 3, "said behind your back, the first two times");
  assert.ok(seen.over >= PI && seen.over < PI + .08, "(it swings a little past it)"); assert.ok(seen.above > 600, "a good while on the ceiling"); assert.equal(seen.crowd, 4, "all four of you, at once");
  // and it is a passage again
  assert.equal(stage.over, 0); assert.deepEqual(left, before);
  assert.ok(mine().length === 4 && mine().every((a) => !a.mesh.visible && a.fall === 1)); assert.ok(!set.group.getObjectByName("wet prints").visible);
});

test("the gentle house goes over as slowly as a boat, with its lamps lit", () => {
  const { stage, before, left, mine, said, seen, when } = along(true);
  assert.equal(seen.over, PI); assert.ok(seen.half > 300); assert.ok(seen.torch >= .29, `torch ${seen.torch}`); assert.ok(seen.lamps > .5, `lamps ${seen.lamps}`); assert.equal(seen.crowd, 2);
  assert.ok(when("lullaby").length === 1 && when("giggle").length === 2 && when("thats-us-m").length === 1); assert.ok(!said.some(([n]) => /scream|hit|bowed|gas-out|dont-look-up|hide/.test(n)), said.map(([n]) => n).join(" "));
  assert.equal(stage.over, 0); assert.deepEqual(left, before); assert.ok(mine().every((a) => !a.mesh.visible));
});

test("whoever has asked for stillness never sees it turn", () => {
  for (const gentle of [false, true]) { const { seen, stage } = along(gentle, { steady: true }); assert.equal(seen.over, PI); assert.equal(seen.half, 0); assert.equal(stage.over, 0); }
});

test("one thing after another: the moments of the passage are in their order", () => {
  const up = (list, what) => list.forEach((v, i) => assert.ok(!i || v >= list[i - 1], `${what} ${i}: ${list[i - 1]} then ${v}`));
  up(Object.values(LOOP).flat(), "loop"); up(Object.values(ROLL).filter((v) => typeof v === "number"), "roll"); up(Object.values(FALL), "fall"); up(ROLL.lurches, "lurches"); assert.ok(ROLL.light > LOOP.dark && ROLL.starts + ROLL.lurches.at(-1) < ROLL.rolled && ROLL.out < ROLL.again - 3.4, "they come in once you are out of sight");
  assert.ok(BACK.hears < BACK.at && BACK.us > LOOP.shut && BACK.off < LOOP.dont && GENTLY.over[1] < GENTLY.ceiling && GENTLY.back[1] < GENTLY.go); assert.ok(-CORNER[1] < HERE, "they stand behind you");
});
