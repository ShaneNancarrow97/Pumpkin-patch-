import test from "node:test";
import assert from "node:assert/strict";
import { KINDLY, MORE, ON, ROW, route, STANDS, STILL } from "../src/hollow/hollow-parade.js";
import { house, putDown, walkOn } from "./support/walk-the-house.mjs";

const round = (v) => Math.round(v * 1e3) / 1e3 + 0;

// The passage from where the parade comes, until you are well into the next room.
function along(gentle, { who = "natalie", scares = ["spectral-parade"] } = {}) {
  const stage = house({ show: { tier: 3, scares }, gentle, who }), way = putDown(stage, "passage-3", 2), set = stage.cues.scenes.get("passage-3").set, i = stage.places.findIndex((p) => p.id === "passage-3"), next = stage.places[i + 1], said = [], seen = { crowd: 0, still: 0, black: 0, torch: 1, lamps: 9 };
  const row = () => [...stage.actors].filter(([k]) => /passage-3/.test(k)).map(([, a]) => a).filter((a) => a.mesh?.visible), looks = () => ({ lamps: set.lamps.map((l) => [round(l.level / l.full) > .99, l.lamp.free ?? false, ...l.lamp.colour.toArray().map(round), ...l.fires.map((f) => f.cold ?? 0)]), torch: stage.power.torch, lean: stage.lean ?? null, blank: !!set.door.blank });
  let before = null, left = null;
  walkOn(stage, way, { most: 200, done: (s) => s.along > next.at + 2.65, each(s, list, t) {
    for (const h of list) said.push([h.name, t]); left = looks(); before ??= { ...left, lamps: left.lamps.map((l) => [true, ...l.slice(1)]) }; if (s.along >= next.at) return; seen.crowd = Math.max(seen.crowd, row().length); if (s.stopped) seen.still++; if (set.door.blank) seen.black++; seen.torch = Math.min(seen.torch, s.power.torch); seen.lamps = Math.min(seen.lamps, ...set.lamps.map((l) => l.level));
  } });
  return { stage, next, before, left, row, seen, said, count: (name) => said.filter(([n]) => n === name).length };
}

test("there is room in the row for exactly one more, and it is before you", () => {
  const at = ROW.map((r) => r.ahead), gaps = at.slice(1).map((a, i) => at[i] - a); assert.ok(gaps.every((g) => g > .6 && g < .8), gaps.join(" ")); assert.ok(at.at(-1) > .6, "nobody stands on your place");
  for (let l = -3; l < 9; l += .05) { const a = route(l), b = route(l + .05), d = Math.hypot(b.x - a.x, b.z - a.z); assert.ok(Math.abs(d - .05) < .002, `they walk evenly round the corner: ${l.toFixed(2)} ${d}`); }
});

test("the moments of the parade are in their order", () => {
  const up = (list, what) => list.forEach((v, i) => assert.ok(!i || v >= list[i - 1], `${what} ${i}`));
  up([STILL.lantern, STILL.face, STILL.touch, STILL.drum, STILL.wall, STILL.torch, ...STILL.read, ...STILL.friend, STANDS], "still"); up([MORE.turn, MORE.all, MORE.glove, MORE.way, MORE.door, MORE.go], "more"); up([...MORE.back, MORE.step, MORE.gone], "on the march"); up([ON.word, ON.turns, ON.why, ON.again, ON.blown, ON.notme, ON.torch, ON.come, ON.go], "on"); assert.ok(KINDLY.bows < KINDLY.go);
});

test("time stands still and goes on, and nothing of it is left behind", () => {
  for (const who of ["natalie", "shane"]) {
    const { stage, next, before, left, row, seen, count } = along(false, { who }); assert.ok(stage.along > next.at, "you get out of it");
    assert.ok(seen.still > 600 && seen.black > 60, `${seen.still} ${seen.black}`); assert.ok(seen.crowd >= 6, `${seen.crowd} in the row`); assert.ok(seen.torch < .05 && seen.lamps < .05); assert.equal(count("blow"), 1);
    assert.ok(!stage.stopped, "the clock runs"); assert.deepEqual(left, before); assert.equal(stage.power.torch, 1); assert.equal(row().length, 0); assert.equal(stage.body.low, 0); assert.equal(stage.body.upright, 0); for (const k of ["the drum", "nothing"]) { const o = stage.spare.get(k); assert.ok(!(o.root ?? o).visible, k); }
  }
});

test("in the gentle house the lamps stay lit and nobody takes you along", () => {
  const { stage, next, before, left, row, seen, count } = along(true); assert.ok(stage.along > next.at); assert.equal(seen.still, 0, "time goes on"); assert.ok(seen.lamps > .5, `${seen.lamps}`); assert.ok(seen.crowd >= 6); assert.equal(count("blow"), 0); assert.ok(count("lullaby") >= 1); assert.deepEqual(left, before); assert.equal(row().length, 0);
});

test("whoever has not bought it does not meet it", () => { const { seen, count } = along(false, { scares: [] }); assert.equal(count("drum"), 0); assert.equal(seen.still, 0); });
