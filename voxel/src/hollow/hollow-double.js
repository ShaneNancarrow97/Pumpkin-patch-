import * as THREE from "three";
import { posed, STAND } from "../ride/ride-puppet.js";
import { stroll } from "./hollow-company.js";

// You, as anybody else would see you. The house has been at it since you came
// in by the front door: there is one of you on a canvas, one in a looking-glass,
// one on the ceiling. They do what you do, until they do not.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
// Arms: the torch held out before you, and the other hand not quite knowing where to go.
export const TORCH = [.02, -.40, .60, .35, .15, 0, .25, 1.35, -.1, .9], FREE = [-.02, -.62, .40, .4, .1, 0, .3, .8, .1, .5];
export const LIT = posed(STAND, { spine: [.06, 0, 0], armR: TORCH, armL: FREE });

// `who`: whose double it is; yours if you do not say. `torch`: with one in the right hand.
export function createDouble(stage, key = "double", { who = stage.voice === "f" ? "mate-f" : "mate-m", torch = true } = {}) {
  const a = stage.actor(who, key), at = V(), gaze = V(), dir = V(), hand = V(), p = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(); if (!a.root.parent) stage.wood.add(a.root); a.twitch = 0; a.look.at = gaze; a.look.head = .9; a.look.reach = 1.35;
  const light = torch && stage.models.has("torch") ? new THREE.Mesh(stage.models.geometry("torch", "near"), stage.wardrobe.scan("torch")) : null; if (light) { light.frustumCulled = false; light.visible = false; light.userData.casts = false; stage.wood.add(light); }
  const me = {
    a, at, gaze, torch: light, yaw: 0, phase: 0, pace: 0, aim: V(0, 0, 1),
    show(on) { a.show(on); if (light) light.visible = on; }, get shown() { return a.mesh.visible; }, layer(n) { a.mesh.layers.set(n); light?.layers.set(n); return me; },
    put(place, yaw, pose = LIT) { at.copy(place); me.yaw = yaw; if (!a.mesh.visible) me.show(true); stand(); a.set(pose); a.settle(); return me; }, face(out = V()) { return a.spot("head", out).addScaledVector(a.facing("head", p), .085); },
    // Just as you are, now: where you stand, as you go, and looking where you look.
    follow(dt) {
      const { out, camera, walk, looking } = stage, o = walk.on(stage.along), turn = looking?.yaw ?? 0, round = Math.sign(turn) * Math.max(0, Math.abs(turn) - .7); at.set(out.at.x, o.y, out.at.z); me.yaw = out.yaw + Math.PI + round * .8; camera.getWorldDirection(dir); gaze.copy(camera.position).addScaledVector(dir, 4); me.aim.copy(dir); me.step(stage.stride, Math.abs(stage.going), { twist: clamp(turn - round, -.7, .7) * .35, low: stage.crouch });
    },
    step(phase, speed, { twist = 0, low = 0 } = {}) { const g = stroll(phase, { stride: 1.42 * smooth(.05, .9, speed) }); stand(); a.to({ hips: [g.hips[0], g.hips[1] - low, ...g.hips.slice(2)], legL: g.legL, legR: g.legR }, 9, 1); a.to({ spine: [.07 + .02 * Math.sin(stage.time * 1.9) + .5 * low, twist, g.spine[2]], armR: TORCH, armL: FREE }, 3, .95); },
    // Not on its feet: somewhere, in a pose.
    rest(place, yaw, pose, turns = 4) { at.copy(place); me.yaw = yaw; stand(); a.to(pose, turns, 1); },
    // By itself: on, this fast, this way.
    walk(dt, v, heading = me.yaw) { me.yaw = heading; me.phase += dt * v / lerp(.5, 1.42, clamp(v / 1.3)); at.addScaledVector(p.set(Math.sin(heading), 0, Math.cos(heading)), v * dt); me.step(me.phase, v); }, still() { me.step(me.phase, 0); },
    // Once they have moved: the torch, in the fist, along `aim`.
    after() { if (!light?.visible) return; a.spot("middle_01_r", hand).lerp(a.spot("hand_r", p), .3); m.lookAt(V(), me.aim, V(0, 1, 0)); light.quaternion.setFromRotationMatrix(m); light.position.copy(hand).add(V(0, .012, 0)); },
  };
  function stand() { a.root.position.copy(at); a.root.rotation.set(0, me.yaw, 0); a.root.updateWorldMatrix(true, false); }
  return me;
}
