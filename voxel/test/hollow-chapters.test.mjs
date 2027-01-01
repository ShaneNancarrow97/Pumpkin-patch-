import test from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS, EVERYTHING, OPENING_NIGHT } from "../src/hollow/hollow-bill.js";
import { house, putDown, walkOn } from "./support/walk-the-house.mjs";

// Whoever chooses a room from the list comes in at that room's own door: nothing that happens in the room before it is played again.
for (const [name, show, gentle] of [["everything", EVERYTHING, false], ["the first night", OPENING_NIGHT, false], ["everything, gently", EVERYTHING, true]]) {
  test(`every chapter begins at its own door: ${name}`, () => {
    const stage = house({ show, gentle }), mate = stage.cues.company.mate;
    for (const { id, from } of CHAPTERS) {
      const place = stage.places.find((p) => p.id === id); if (!place) continue;
      const before = [], way = putDown(stage, id, from);
      const t = walkOn(stage, way, { most: 30, done: (s) => s.along > place.at + .05, each: (s, heard) => before.push(...heard.map((h) => h.name).filter((n) => !/^(heart|breath|step-|latch|door-creak|above)/.test(n))) });
      assert.ok(t < 5, `${id}: ${t.toFixed(1)} s before you are over its threshold`);
      assert.deepEqual(before, [], `${id}: heard before its door is open`);
      // you are by yourself from where your friend is taken to where they find you, and nowhere else
      assert.equal(mate.away, !gentle && id === "passage-5", `${id}: your friend`);
    }
  });
}
