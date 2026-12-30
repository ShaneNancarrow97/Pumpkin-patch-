import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { OPENING, SHOTS, TITLE, shotAt, heard } from "../src/ride/ride-intro.js";

const listen = (calm, step = 1 / 60) => {
  const done = new Set(), beds = new Map(), said = []; const once = (k, when) => when && !done.has(k) && !!done.add(k);
  for (let T = 0; T < OPENING.end; T += step) heard({ T, calm, once, beds, camera: new THREE.PerspectiveCamera(), shot: shotAt(T), say: (name, o) => said.push([T, name, o]) }); return said;
};
test("the opening's shots come one after another, each long enough to see", () => {
  let last = -1; for (const s of SHOTS) { assert.ok(OPENING[s] > last, s); if (last >= 0) assert.ok(OPENING[s] - last >= 2, `${s} is cut to too soon`); last = OPENING[s]; assert.equal(shotAt(OPENING[s] + .01), s); }
  assert.ok(OPENING.end < 25, "it is an opening, not a film"); assert.ok(OPENING.fade > OPENING.title + 2.5, "the title can be read");
});
test("its words are its own", () => { assert.doesNotMatch(TITLE.join(" "), /afraid/i); assert.ok(TITLE.length === 3); });
test("everything is heard once, whatever the frame rate, and gently nothing bangs", () => {
  const loud = listen(false), slow = listen(false, .2), calm = listen(true); assert.deepEqual(loud.map((s) => s[1]).sort(), slow.map((s) => s[1]).sort());
  assert.equal(loud.filter((s) => s[1] === "music-box").length, 1); for (const n of ["shutter", "giggle", "neck", "thunder-far"]) { assert.ok(loud.some((s) => s[1] === n)); assert.ok(!calm.some((s) => s[1] === n), n); }
});
