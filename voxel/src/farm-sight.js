// A clear view of whoever is being walked about the farm. The camera follows behind them, so the shop, the barn or
// the Hollow House could stand between the two, or the camera end up inside a roof. Three things keep the walker in
// sight: turning to face them afresh picks the nearest side with nothing in the way, the camera itself never enters a
// building (it draws in or rises, smoothly), and whatever still stands in the line thins out round them (`farmSight`
// in ground-light.js). Pure geometry; scene.js holds the camera.
import { BARN, MILL } from "./content/farm-plan.js";
import { HOLLOW_PROPERTY } from "./content/hollow-house.js";
import { COOKING_SITE } from "./content/cooking-layout.js";
import { MEADOW, cocoaKioskWidth } from "./content/festival-meadow.js";

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const box = (x, z, w, d, h) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });

// The buildings with their eaves, and how high each stands.
export function farmTall(state) {
  const all = [box(32, 6.1, 10.2, 7, 7.6), box(HOLLOW_PROPERTY.x, 6.4, 8.8, 5.8, 7.9), box(BARN.x, 5.3, 7, 6, 7), box(MILL.x, MILL.z, 3.4, 3.4, 7.6)];
  if (state.carvingStand?.built) all.push(box(14.5, 6.3, 7.6, 4.8, 5.2));
  const truck = COOKING_SITE.truck; if (state.kitchen?.purchased) all.push(box(truck.x, truck.z, truck.w, truck.d + .6, 4.4));
  const level = state.festival?.meadow ? state.festival.cocoa?.level ?? 0 : 0;
  if (level) all.push(box(MEADOW.stand[0], MEADOW.stand[1], cocoaKioskWidth(level) + .8, 3.8, 5.6));
  return all;
}

const ray = (yaw, pitch) => ({ x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });
// How far along the line from `at` a camera could stand before it meets a building; Infinity when none is in the way.
// Right up against a wall, or in a doorway under the eaves, only the side the wall is on counts as blocked.
export function sightRoom(at, yaw, pitch, tall, gap = .5) {
  const d = ray(yaw, pitch); let first = Infinity;
  for (const b of tall) {
    const wall = { x0: b.x0 - gap, x1: b.x1 + gap, z0: b.z0 - gap, z1: b.z1 + gap }, near = [["x0", at.x - wall.x0], ["x1", wall.x1 - at.x], ["z0", at.z - wall.z0], ["z1", wall.z1 - at.z]].sort((p, q) => p[1] - q[1]);
    if (near[0][1] >= 0) { const [side] = near[0]; wall[side] = side[0] === "x" ? at.x : at.z; wall[side] += side[1] === "0" ? .01 : -.01; }
    let t0 = 0, t1 = Infinity;
    for (const [o, v, lo, hi] of [[at.x, d.x, wall.x0, wall.x1], [at.z, d.z, wall.z0, wall.z1], [at.y, d.y, -1, b.h + gap]]) {
      if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) { t0 = Infinity; break; } continue; }
      const a = (lo - o) / v, c = (hi - o) / v; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
    }
    if (t0 <= t1 && t0 < first) first = t0;
  }
  return first;
}
const inside = (p, tall, gap) => tall.some((b) => p.x > b.x0 - gap && p.x < b.x1 + gap && p.z > b.z0 - gap && p.z < b.z1 + gap && p.y < b.h + gap);

// The side to look from: the wanted one, or the nearest to it from which the walker can be seen.
export function clearYaw(at, yaw, pitch, distance, tall) {
  for (let i = 0; i <= 18; i++) for (const s of i ? [1, -1] : [1]) if (sightRoom(at, yaw + s * i * Math.PI / 18, pitch, tall) >= distance) return yaw + s * i * Math.PI / 18;
  return yaw;
}
// Where the camera may stand on the side it is on: as asked, or as near to that as keeps it out of every building.
export function keepOut(at, { yaw, pitch, distance }, tall, { nearest = 5, steepest = 1.32, gap = .5 } = {}) {
  let best = { pitch, distance }, cost = Infinity;
  for (let lift = 0; pitch + lift <= Math.max(steepest, pitch) + 1e-6; lift += .06) {
    const p = pitch + lift, room = sightRoom(at, yaw, p, tall, gap), d = ray(yaw, p);
    if (room >= distance) { const c = lift; if (c < cost) { cost = c; best = { pitch: p, distance }; } break; }
    if (room >= 2.4) { const c = lift + (1 - room / distance) * .8 + Math.max(0, nearest - room) * .5; if (c < cost) { cost = c; best = { pitch: p, distance: room }; } }
    if (!inside({ x: at.x + d.x * distance, y: at.y + d.y * distance, z: at.z + d.z * distance }, tall, gap)) { const c = lift + .45; if (c < cost) { cost = c; best = { pitch: p, distance }; } }
  }
  return best;
}

// The camera's own easing towards that: quick to get out of a wall, slow to settle back.
export function createSightline() {
  let lift = 0, pull = 1, ready = false;
  return {
    reset() { ready = false; },
    step(at, pose, tall, dt, limits) {
      const want = keepOut(at, pose, tall, limits), l = want.pitch - pose.pitch, p = want.distance / pose.distance, t = clamp(Number(dt) || 0, 0, .25);
      if (!ready) { lift = l; pull = p; ready = true; }
      else { const k = 1 - Math.exp(-t * (l > lift + .01 || p < pull - .01 ? 9 : 3)); lift += (l - lift) * k; pull += (p - pull) * k; }
      return { pitch: pose.pitch + lift, distance: pose.distance * pull };
    },
    // The last answer, for a frame drawn without a step.
    apply: (pose) => ready ? { pitch: pose.pitch + lift, distance: pose.distance * pull } : { pitch: pose.pitch, distance: pose.distance },
  };
}
