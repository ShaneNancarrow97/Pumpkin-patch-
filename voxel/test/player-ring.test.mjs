import test from "node:test";
import assert from "node:assert/strict";
import { ringGlow } from "../src/player-control.js";

const run = (from, wanted, seconds, dt = 1 / 60) => { let v = from; for (let t = 0; t < seconds; t += dt) v = ringGlow(v, wanted, dt); return v; };

test("the ring at the owner's feet comes up beside something and fades away in the open", () => {
  assert.equal(run(0, false, 2), 0);
  assert.equal(run(0, true, .6), 1);
  const half = run(1, false, .15); assert.ok(half > .3 && half < .7, `it fades rather than vanishes: ${half}`);
  assert.equal(run(1, false, 1.2), 0);
});

test("the fade takes the same time at any frame rate and never leaves its range", () => {
  const slow = run(1, false, .4, 1 / 10), fast = run(1, false, .4, 1 / 120); assert.ok(Math.abs(slow - fast) < .06);
  for (const dt of [0, -1, NaN, 9]) for (const on of [true, false]) { const v = ringGlow(.5, on, dt); assert.ok(v >= 0 && v <= 1); }
});
