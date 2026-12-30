import test from "node:test";
import assert from "node:assert/strict";
import { createNerves } from "../src/ride/ride-nerves.js";

const run = (n, seconds, dread, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { n.tick(1 / 30, dread); each(t); } };

test("a fright sends the eyes everywhere, and then they settle", () => {
  const n = createNerves({ seed: 4 }), seen = new Set(); run(n, 1, .2); assert.equal(n.dart, null);
  n.startle(1); run(n, 3, .3, () => { if (n.dart) seen.add(n.dart.yaw); });
  assert.ok(seen.size >= 3, `looked ${seen.size} ways`); assert.ok([...seen].some((y) => y > 0) && [...seen].some((y) => y < 0), "both sides");
  run(n, 12, .1); assert.equal(n.dart, null); assert.equal(n.panic, 0);
});

test("the eyes stay on what did it before they start to search", () => {
  const n = createNerves({ seed: 4 }); n.startle(1); run(n, .4, .3, () => assert.equal(n.dart, null));
});

test("Gentle mode never panics", () => {
  const n = createNerves({ seed: 4, gentle: true }); n.startle(1); run(n, 5, .6, () => { assert.equal(n.panic, 0); assert.equal(n.dart, null); });
});
