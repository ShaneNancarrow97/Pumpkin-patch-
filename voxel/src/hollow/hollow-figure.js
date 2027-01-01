import * as THREE from "three";
import { gait } from "../ride/ride-puppet.js";

// Somebody in the house: where they are, which way they face and which way up;
// and their face, to be put exactly where it ought not to be.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// `brow` is the middle of the face as seen from the skull's own joint. Every scene has them to itself: that is what `key` is for.
export function createFigure(stage, name, key = name, { brow = [0, .050, .105], tone = .6 } = {}) {
  const a = stage.actor(name, key), at = V(), p = V(), q = new THREE.Quaternion(), tint = a.mesh.material.uniforms.uTint.value; if (!a.root.parent) stage.wood.add(a.root); a.root.rotation.order = "YXZ"; a.twitch = 0; a.look.reach = 1.3;
  const me = {
    a, at, brow, yaw: 0, tip: 0, roll: 0, size: 1, thin: V(1, 1, 1), tone, /* and its colour, if it is not all in the light */ hue: null, pace: 0, phase: 0, onStep: null,
    show(on) { a.show(on); return me; }, get shown() { return a.mesh.visible; },
    lay() { a.root.position.copy(at); a.root.rotation.set(me.tip, me.yaw, me.roll); a.root.scale.copy(me.thin).multiplyScalar(me.size); a.root.updateWorldMatrix(true, false); },
    // Here, and so, as if they had stood like it all the while.
    put(place, yaw, pose) { at.copy(place); me.yaw = yaw; me.tip = me.roll = me.pace = 0; if (!a.mesh.visible) me.show(true); me.lay(); if (pose) a.set(pose); a.settle(); return me; },
    // Where the face is, whichever way up; and the whole of them moved until it is there.
    face(out = V()) { return a.spot("head", out).add(p.set(...me.brow).applyQuaternion(a.turned("head", q)).multiplyScalar(me.size)); }, faceTo(place) { at.add(place).sub(me.face(V())); me.lay(); return me; },
    // On foot, that way, at so many metres a second. `how` goes to the gait (ride/ride-puppet.js); the arms are left alone unless `arms`.
    walk(dt, v, heading = me.yaw, { stride = .9, arms = false, turns = 9, ...how } = {}) { me.yaw = heading; me.pace = v; const was = Math.floor(me.phase * 2); me.phase += dt * v / stride; at.addScaledVector(p.set(Math.sin(heading), 0, Math.cos(heading)), v * dt); const g = gait(me.phase, { stride, ...how }), { hips, spine, legL, legR } = g; a.to(arms ? g : { hips, spine, legL, legR }, turns, 1); if (Math.floor(me.phase * 2) !== was) me.onStep?.(Math.floor(me.phase * 2)); },
    tick() { me.lay(); if (me.hue) tint.set(...me.hue).multiplyScalar(me.tone); else tint.setScalar(me.tone); },
  };
  return me;
}
