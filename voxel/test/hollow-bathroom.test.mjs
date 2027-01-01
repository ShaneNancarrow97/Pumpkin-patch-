import test from "node:test";
import assert from "node:assert/strict";
import { BASIN, BEFORE, PARTS, STANDS, WASH } from "../src/hollow/hollow-bather.js";
import { house, putDown, walkOn } from "./support/walk-the-house.mjs";

// The bathroom, from its door until you are well out of it; and where she is in it, and which way she faces, at every moment.
function through({ gentle = false, who = "natalie", steady = false } = {}) {
  const stage = house({ show: { tier: 2, scares: [] }, gentle, who }); stage.steady = steady; const way = putDown(stage, "bathroom", -.5), { set } = stage.cues.scenes.get("bathroom"), next = stage.places[stage.places.findIndex((p) => p.id === "bathroom") + 1], said = [], moves = [], moon = set.moon.level; let was = null, turned = 1, least = 1, near = 9, left = null;
  walkOn(stage, way, { most: 200, done: (s) => s.along > next.at + 3, each(s, list, t) {
    for (const h of list) said.push([h.name, t]); least = Math.min(least, s.power.torch); const she = [...s.actors.values()].find((a) => a.name === "bather"), here = s.along - set.along;
    if (she?.mesh.visible && she.mesh.layers.mask === 1) { const at = she.root.position, to = s.camera.position.clone().sub(at).setY(0), far = to.length(), on = (to.x * Math.sin(she.root.rotation.y) + to.z * Math.cos(she.root.rotation.y)) / far; if (here > BASIN - .1 && far > .6 && here < BEFORE + .1) turned = Math.min(turned, on); if (was && was.distanceTo(at) > .2) moves.push({ t, torch: s.power.torch, by: was.distanceTo(at) }); was = at.clone(); near = Math.min(near, she.spot("head").distanceTo(s.camera.position)); }
    if (s.along > next.at + 2.2) left ??= { torch: s.power.torch, lean: s.lean ?? null, sky: s.mood.sky, moon: set.moon.level, she: !!she?.mesh.visible, layer: she?.mesh.layers.mask, bare: she?.bare, own: !!s.cues.company.own?.hidden };
  } });
  return { stage, next, moon, moves, turned, least, near, left, count: (n) => said.filter(([k]) => k === n).length, when: (n, i = 0) => said.filter(([k]) => k === n)[i]?.[1] };
}

test("the moments in the bathroom are in their order, and she is nearer each time", () => {
  for (const [name, o, out] of [["at the basin", WASH, []], ["before her", PARTS, ["hands"]]]) { const v = Object.entries(o).filter(([k]) => !out.includes(k)); v.slice(1).forEach(([k, t], i) => assert.ok(t > v[i][1], `${name}: ${k}`)); } assert.ok(PARTS.down < PARTS.hands && PARTS.hands < PARTS.part); assert.ok(BASIN < BEFORE);
  const off = STANDS.map(([x, z]) => Math.hypot(x - .70, z + 3.33)); off.slice(1).forEach((d, i) => assert.ok(d < off[i] - .15, `${i}: ${off}`)); assert.ok(off.at(-1) > 1, "and never within reach");
});

test("she never has her back to you, and she only moves when there is nothing to see her by", () => {
  for (const who of ["natalie", "shane"]) {
    const r = through({ who }), o = who === "natalie" ? "m" : "f", me = who === "natalie" ? "f" : "m"; assert.ok(r.stage.along > r.next.at + 2, "you get out"); assert.ok(r.turned > .9, `she faces you all along: ${r.turned}`);
    const steps = r.moves.filter((m) => m.t < r.when("drowned")); assert.equal(steps.length, 3, JSON.stringify(steps)); for (const m of steps) assert.ok(m.torch < .25, `in the dark: ${m.torch}`);
    const lines = ["wash-this", "in-corner", "her-back", "by-the-bath", "her-feet", "where-she"]; lines.forEach((l, i) => { assert.equal(r.count(`${l}-${o}`), 1, l); if (i) assert.ok(r.when(`${l}-${o}`) > r.when(`${lines[i - 1]}-${o}`), l); }); assert.ok(r.when(`her-feet-${o}`) < r.when("wet-hair") && r.when("wet-hair") < r.when("drowned") && r.when("drowned") < r.when(`where-she-${o}`)); assert.equal(r.count(`scream-${me}`), 1); assert.ok(r.near < .45, `${r.near}`);
    assert.deepEqual(r.left, { torch: 1, lean: null, sky: r.left.sky, moon: r.moon, she: false, layer: 1, bare: 0, own: false }); assert.ok(r.left.sky > .9);
  }
});

test("with less movement she is suddenly there, and does not fly at you", () => { const r = through({ steady: true }); assert.ok(r.stage.along > r.next.at + 2); assert.ok(r.count("drowned") > 0); assert.ok(r.near > .45, `${r.near}`); });

test("in the gentle house she shows you the door", () => { const r = through({ gentle: true }); assert.ok(r.stage.along > r.next.at + 2); assert.equal(r.least, 1, "the torch never fails"); assert.equal(r.moves.length, 0); for (const n of ["drowned", "hit", "scream-f", "wet-lungs"]) assert.equal(r.count(n), 0, n); assert.equal(r.count("her-feet-m"), 1); assert.ok(r.count("relief-f") > 0); assert.equal(r.left.she, false); });
