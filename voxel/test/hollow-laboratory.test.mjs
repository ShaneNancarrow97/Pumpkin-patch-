import test from "node:test";
import assert from "node:assert/strict";
import { DOWN, draped, HIDE, KIND, LIES, STORM, TABLE } from "../src/hollow/hollow-laboratory.js";
import { SLAB } from "../src/hollow/hollow-rooms.js";
import { house, putDown, walkOn } from "./support/walk-the-house.mjs";

// The laboratory, from its door until you are well out of it.
function through({ gentle = false, who = "natalie", scares = ["thunder-chamber"] } = {}) {
  const stage = house({ show: { tier: 4, scares }, gentle, who }), way = putDown(stage, "laboratory", -.5), set = stage.cues.scenes.get("laboratory").set, next = stage.places[stage.places.findIndex((p) => p.id === "laboratory") + 1], said = [], at = {}, seen = { low: 9, lean: 0, one: 0, two: 0, flash: 0 }, mine = (name) => [...stage.actors].some(([k, a]) => k.includes("laboratory") && a.name === name && a.mesh?.visible);
  walkOn(stage, way, { most: 200, done: (s) => s.along > next.at + 3, each(s, list, t) { for (const h of list) said.push([h.name, t]); if (s.along > next.at + .5) at.door ??= { lean: s.lean ?? null, crouch: s.crouch, torch: s.power.torch }; else seen.low = Math.min(seen.low, s.out.at.y - (set.frame.y ?? 0)); if (s.lean) seen.lean++; if (mine("patient")) seen.one++; if (mine(who === "natalie" ? "mate-m" : "mate-f")) seen.two++; seen.flash = Math.max(seen.flash, set.flash.value); } });
  return { stage, at, set, next, seen, said, mine, count: (n) => said.filter(([k]) => k === n).length, when: (n) => said.find(([k]) => k === n)?.[1] };
}

test("the moments in the laboratory are in their order", () => {
  for (const o of [LIES, DOWN, KIND]) Object.values(o).forEach((v, i, a) => assert.ok(!i || v > a[i - 1], `${Object.keys(o)[i]}`)); assert.ok(TABLE < HIDE);
  const at = STORM.flashes.map(([t]) => t); at.slice(1).forEach((t, i) => assert.ok(t - at[i] > 1, "no more than a flash a second")); assert.ok(STORM.dark < at[0] && at.at(-1) < STORM.close && STORM.black < STORM.long); STORM.flashes.slice(1).forEach(([, , z], i) => assert.ok(z > STORM.flashes[i][2], "nearer each time"));
});

test("the sheet lies on whoever is under it and nowhere below them", () => {
  const points = [[0, .30, .5], [.1, .22, 0], [-.1, .10, -.8]], g = draped(points), at = ([x, , z]) => g[Math.round((z / 2.6 + .5) * 40) * 27 + Math.round((x / 1.5 + .5) * 26)]; for (const p of points) assert.ok(at(p) >= p[1], `${at(p)}`); assert.ok(Math.max(...g) < .33); assert.ok(at([0, 0, .3]) > .1, "and is drawn straight between them"); assert.ok(SLAB.w < 1.5);
});

test("it gets up, looks for you under the table, and nothing of it is left behind", () => {
  for (const who of ["natalie", "shane"]) {
    const { stage, at, set, next, seen, mine, count, when } = through({ who }), other = who === "natalie" ? "m" : "f"; assert.ok(stage.along > next.at + 2, "you get out"); assert.ok(seen.low < .75, `you were down behind it: ${seen.low}`); assert.ok(seen.one > 300 && seen.two > 60, `${seen.one} ${seen.two}`);
    for (const line of ["a-dummy", "breathing", "off-table", "is-that-you", "hide", "help-us"]) assert.equal(count(`${line}-${other}`), 1, line); assert.ok(when("bellow") > when(`help-us-${other}`)); assert.ok(!mine("patient") && !mine(`mate-${other}`)); assert.deepEqual(at.door, { lean: null, crouch: 0, torch: 1 }); assert.equal(set.flash.value, 0); assert.equal(stage.cues.company.mate.still, null);
  }
});

test("in the gentle house it only waves", () => { const { stage, next, seen, count } = through({ gentle: true }); assert.ok(stage.along > next.at + 2); for (const n of ["bellow", "boom", "wall-slap", "scream-f"]) assert.equal(count(n), 0, n); assert.ok(seen.one > 100); assert.equal(seen.two, 0); assert.ok(seen.low > 1.3); });

test("who has not bought the thunder does not meet who is in it", () => { const { seen, count } = through({ scares: [] }); assert.equal(count("is-that-you-m"), 0); assert.equal(seen.two, 0); assert.ok(seen.one > 300); });
