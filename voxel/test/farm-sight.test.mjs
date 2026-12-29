import test from "node:test";
import assert from "node:assert/strict";
import { clearYaw, createSightline, farmTall, keepOut, sightRoom } from "../src/farm-sight.js";
import { createFollowCameraRig } from "../src/follow-camera.js";
import { farmPlayerGeometry, playerPointFree } from "../src/player-control.js";
import { freshState } from "../src/model.js";

const grown = () => { const s = freshState(); s.carvingStand = { ...s.carvingStand, built: true }; s.kitchen.purchased = true; s.festival.meadow = true; s.festival.cocoa.level = 4; s.upgrades.plots = 4; return s; };
const at = (x, z) => ({ x, y: 1.3, z }), PITCH = 21 * Math.PI / 180;
const eye = (p, { yaw, pitch, distance }) => ({ x: p.x + Math.sin(yaw) * Math.cos(pitch) * distance, y: p.y + Math.sin(pitch) * distance, z: p.z + Math.cos(yaw) * Math.cos(pitch) * distance });
const within = (p, b) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y < b.h;

test("every building an owner cannot walk through has a height for the camera, and only once it stands", () => {
  const s = freshState(); assert.equal(farmTall(s).length, 4);
  const tall = farmTall(grown()); assert.equal(tall.length, 7);
  const { obstacles } = farmPlayerGeometry(grown());
  for (const o of obstacles.filter((o) => o.w * o.d > 18 && o.w < 12 && o.x !== 20)) assert.ok(tall.some((b) => o.x > b.x0 && o.x < b.x1 && o.z > b.z0 - .5 && o.z < b.z1 + .5), `${o.x},${o.z} ${o.w}x${o.d}`);
});

test("stepping out of a door the camera waits on the side that can see you", () => {
  const tall = farmTall(grown());
  for (const [x, z] of [[6.5, 9.7], [31.8, 10.4], [-2.05, 8.8], [47, 20.4]]) {
    assert.ok(sightRoom(at(x, z), Math.PI, PITCH, tall) < 4, "the building stands behind them");
    const yaw = clearYaw(at(x, z), Math.PI, PITCH, 14, tall);
    assert.ok(sightRoom(at(x, z), yaw, PITCH, tall) >= 14, `${x},${z} seen from ${yaw}`);
    const rig = createFollowCameraRig({ pitch: PITCH, distance: 14, maxDistance: 19, clearYaw: (p, a, b, c) => clearYaw(p, a, b, c, tall) });
    const turned = rig.reset({ x, y: 0, z }, { heading: { x: 0, z: 1 } }); assert.ok(sightRoom(at(x, z), turned.yaw, PITCH, tall) >= 14);
  }
  assert.equal(clearYaw(at(20, 11), 0, PITCH, 14, tall), 0, "an open side is left alone");
});

test("wherever they walk and whichever way it is turned, the camera is never inside a building", () => {
  const s = grown(), tall = farmTall(s), { bounds, obstacles } = farmPlayerGeometry(s); let spots = 0, moved = 0, close = 0;
  for (let x = bounds.x0 + .5; x < bounds.x1; x += 1.5) for (let z = bounds.z0 + .5; z < bounds.z1; z += 1.5) {
    if (!playerPointFree(x, z, bounds, obstacles)) continue; spots++;
    for (let i = 0; i < 24; i++) for (const distance of [7.5, 13, 19]) {
      const pose = { yaw: i * Math.PI / 12, pitch: PITCH, distance }, kept = keepOut(at(x, z), pose, tall), p = eye(at(x, z), { ...pose, ...kept });
      const free = !tall.some((b) => within(p, b)); if (kept.distance !== distance || kept.pitch !== PITCH) moved++; if (kept.distance < 5) close++;
      assert.ok(free, `${x.toFixed(1)},${z.toFixed(1)} yaw ${i} at ${distance}: eye ${JSON.stringify(p)}`);
      assert.ok(kept.distance >= 2.4 && kept.distance <= distance + 1e-9 && kept.pitch >= PITCH - 1e-9);
    }
  }
  assert.ok(spots > 300 && moved > 0 && close < spots * 72 * .004, `${spots} spots, moved ${moved}, close up ${close}`);
});

test("it gets out of the way smoothly and settles back on its own", () => {
  const tall = farmTall(grown()), line = createSightline(); let last = null, most = 0;
  for (let i = 0; i <= 60 * 9; i++) {
    const x = 20 + i / 60 * 3.3, pose = { yaw: 2.6, pitch: PITCH, distance: 13 }, now = line.step(at(Math.min(x, 38), 11), pose, tall, 1 / 60);
    if (last) most = Math.max(most, Math.abs(now.distance - last.distance), Math.abs(now.pitch - last.pitch) * 13); last = now;
  }
  assert.ok(most < 1.3, `the greatest step was ${most.toFixed(2)}`);
  for (let i = 0; i < 300; i++) last = line.step(at(20, 30), { yaw: 0, pitch: PITCH, distance: 13 }, tall, 1 / 60);
  assert.ok(Math.abs(last.distance - 13) < .01 && Math.abs(last.pitch - PITCH) < .001);
});
