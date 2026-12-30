import test from "node:test";
import assert from "node:assert/strict";
import { createLane } from "../src/ride/ride-lane.js";
import { driver, BREAKDOWN, LEVEL, PULL, BRAKE } from "../src/ride/ride-player.js";
import { STOPPED } from "../src/ride/ride-scenes.js";
import { castOff } from "../src/ride/ride-stage.js";

const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
test("the lane never asks the tractor to turn on the spot, whichever route is bought", () => {
  for (const level of [0, 1, 2]) {
    const lane = createLane(level), step = .1; let was = lane.on(0).yaw;
    for (let d = step; d <= lane.length + step; d += step) { const yaw = lane.on(d).yaw, radius = step / Math.max(1e-9, Math.abs(turn(was, yaw))); assert.ok(radius > 2.9, `level ${level}: a bend of ${radius.toFixed(2)} m at ${d.toFixed(1)}`); assert.ok(Math.atan(2.5 * Math.abs(lane.bend(d))) < .72, "within the lock of the front wheels"); was = yaw; }
  }
});
test("the tractor gathers way and loses it, eases off in the bends, and still gets everywhere", () => {
  const lane = createLane(LEVEL), places = castOff(lane, { breakdown: BREAKDOWN, guests: { granny: true } }), drive = driver(places, lane.length, lane.bend), dt = 1 / 30; drive.put(-6.98, true); let was = 0, fast = 0, spin = 0, t = 0, yaw = lane.on(drive.along).yaw;
  while (drive.arrived === null && t < 900) { const v = drive.tick(dt); t += dt; if (v > 0 && was > 0) assert.ok(v - was <= PULL * dt + 1e-6 && was - v <= BRAKE * dt + 1e-6, `a jerk at ${drive.along.toFixed(1)}`); if (v === 0 && was > 0) assert.ok(was < .4, `stopped dead from ${was.toFixed(2)} m/s`); fast = Math.max(fast, v); const y = lane.on(drive.along).yaw; spin = Math.max(spin, Math.abs(turn(yaw, y)) / dt); yaw = y; was = v; }
  assert.ok(drive.arrived !== null, "it got home"); assert.ok(drive.stall > STOPPED.hold, "and broke down on the way"); assert.ok(fast < 3.3); assert.ok(spin < .55, `it came round at ${(spin * 57.3).toFixed(0)} degrees a second`);
});
