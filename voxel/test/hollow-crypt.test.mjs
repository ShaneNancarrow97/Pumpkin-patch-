import test from "node:test";
import assert from "node:assert/strict";
import { CALL, CRYPT, HAND, KIND, PLAIN, STOP, VELVET } from "../src/hollow/hollow-crypt.js";
import { house, putDown, walkOn } from "./support/walk-the-house.mjs";

// The crypt, from its door until you are well out of it.
function through({ gentle = false, who = "natalie", scares = ["phantom-finale"] } = {}) {
  const stage = house({ show: { tier: 5, scares }, gentle, who }), way = putDown(stage, "crypt", -.5), set = stage.cues.scenes.get("crypt").set, next = stage.places[stage.places.findIndex((p) => p.id === "crypt") + 1], mate = stage.cues.company.mate, said = [], at = {}, seen = { unlit: 0, lantern: 0, bulge: 0, apart: 0, flat: 0 }, mine = () => [...stage.actors].filter(([k, a]) => k.includes("crypt") && a.mesh?.visible).map(([, a]) => a.name), veil = set.tombs[1].veil.positions;
  walkOn(stage, way, { most: 200, done: (s) => s.along > next.at + 3, each(s, list, t) {
    for (const h of list) said.push([h.name, t]); if (mate.unlit) seen.unlit++; else if (seen.unlit && mate.lamp.level > 0) seen.lantern++;
    const cry = said.find(([k]) => k.startsWith("help-me") || k === "moans")?.[1]; if (t - cry < 1.5) for (let i = 0; i < veil.length; i += 3) seen.bulge = Math.max(seen.bulge, 1.78 - veil[i]);
    if (s.along > next.at + 2.2) at.door ??= { lean: s.lean ?? null, torch: s.power.torch, left: mine(), unlit: mate.unlit, calm: mate.calm, lids: set.tombs.map((o) => o.open) };
  } });
  return { stage, at, next, seen, said, mate, count: (n) => said.filter(([k]) => k === n).length, when: (n, i = 0) => said.filter(([k]) => k === n)[i]?.[1] };
}

test("the moments in the crypt are in their order", () => {
  for (const [name, o, skip] of [["velvet", VELVET, ["at"]], ["stop", STOP, ["at"]], ["plain", PLAIN, []], ["call", CALL, ["at"]]]) { const v = Object.entries(o).filter(([k]) => !skip.includes(k)); v.slice(1).forEach(([k, t], i) => assert.ok(t > v[i][1], `${name}: ${k}`)); }
  assert.ok(HAND.early < HAND.offers && HAND.offers < HAND.takes && HAND.takes < HAND.says && HAND.squeezes < HAND.go); assert.ok(HAND.at < VELVET.at && VELVET.at < STOP.at); assert.ok(KIND.bow < KIND.end); assert.ok(CRYPT.from < -.9, "it begins before they pull you in");
});

test("who has your hand is not your friend: no lantern, and only words that you have heard before", () => {
  for (const who of ["natalie", "shane"]) {
    const { stage, at, next, seen, count, when } = through({ who }), o = who === "natalie" ? "m" : "f", me = who === "natalie" ? "f" : "m"; assert.ok(stage.along > next.at + 2, "you get out"); assert.ok(seen.unlit > 600, `${seen.unlit}`); assert.ok(seen.lantern > 60, "and then there is one who has it");
    assert.equal(count(`dont-let-go-${o}`), 2); assert.ok(when(`help-me-${o}`) < when(`is-that-you-${me}`) && when(`is-that-you-${me}`) < when(`a-branch-${o}`)); assert.ok(when(`dont-let-go-${o}`, 1) < when(`with-you-${o}`) && when(`with-you-${o}`) < when(`let-go-${o}`) && when(`let-go-${o}`) < when("shriek")); assert.ok(seen.bulge > .12, `a face in the velvet: ${seen.bulge}`);
    assert.deepEqual([at.door.lean, at.door.torch, at.door.unlit, at.door.calm], [null, 1, false, false]); assert.deepEqual(at.door.left, [], "nobody is left standing in there");
  }
});

test("without the finale your friend is your friend, and somebody comes out of the dark", () => { const { stage, next, seen, count, when } = through({ scares: [] }); assert.ok(stage.along > next.at + 2); assert.equal(seen.unlit, 0); assert.equal(count("with-you-m"), 0); assert.ok(when("scrape") < when("barefoot") && when("barefoot") < when("shriek")); assert.ok(seen.bulge > .1); });

test("in the gentle house they only see you off", () => { const { stage, next, seen, count } = through({ gentle: true }); assert.ok(stage.along > next.at + 2); assert.equal(seen.unlit, 0); for (const n of ["shriek", "scream-f", "door-slam", "moans", "help-me-m"]) assert.equal(count(n), 0, n); assert.equal(count("bell"), 1); });
