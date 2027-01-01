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
// `parent`: what they stand in, if it is not the world; for a house that can be turned over, with them in it.
export function createDouble(stage, key = "double", { who = stage.voice === "f" ? "mate-f" : "mate-m", torch = true, parent = null } = {}) {
  const a = stage.actor(who, key), at = V(), gaze = V(), dir = V(), hand = V(), p = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(); if (!a.root.parent || parent) (parent ?? stage.wood).add(a.root); a.root.rotation.order = "YXZ"; a.twitch = 0; a.look.at = gaze; a.look.head = .9; a.look.reach = 1.35;
  const light = torch && stage.models.has("torch") ? new THREE.Mesh(stage.models.geometry("torch", "near"), stage.wardrobe.scan("torch")) : null; if (light) { light.frustumCulled = false; light.visible = false; light.userData.casts = false; stage.wood.add(light); }
  const me = {
    a, at, gaze, torch: light, yaw: 0, phase: 0, pace: 0, aim: V(0, 0, 1), /* on their head: that is, standing on what is a ceiling to you */ over: false, /* how bright their torch is */ shine: 0,
    show(on) { a.show(on); if (light) light.visible = on; if (!on) { me.shine = 0; dazzle(); } }, get shown() { return a.mesh.visible; }, layer(n) { a.mesh.layers.set(n); light?.layers.set(n); return me; },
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
    after() { if (!light?.visible) return; a.spot("middle_01_r", hand).lerp(a.spot("hand_r", p), .3); m.lookAt(V(), me.aim, V(0, 1, 0)); light.quaternion.setFromRotationMatrix(m); light.position.copy(hand).add(V(0, me.over ? -.012 : .012, 0)); dazzle(); },
  };
  // What comes out of it: a beam like your own; and, when it is turned on you, that is all you can see.
  let rays = null; function dazzle() {
    if (!rays) { if (!(me.shine > 0) || !light) return; rays = a.rays ??= { beam: stage.desk.beam({ colour: [1, .93, .80], level: 0, wide: 25, soft: .92, reach: 30 }), flare: createFlare(stage) }; }
    const { beam, flare } = rays, eye = stage.camera.position, lens = p.copy(light.position).addScaledVector(me.aim, .118 / (me.aim.length() || 1)); beam.at.copy(lens); beam.aim.copy(me.aim); beam.look = null; beam.level = 30 * me.shine; const into = Math.max(0, hand.copy(eye).sub(lens).normalize().dot(dir.copy(me.aim).normalize())); flare.visible = me.shine > .01; const off = lens.distanceTo(eye); flare.material.uniforms.uBright.value = me.shine * (.04 + .20 * into ** 3 + 1.5 * into ** 30) / (1 + (off / 5) ** 2); flare.position.copy(lens).addScaledVector(me.aim, .02); flare.quaternion.copy(stage.camera.quaternion); flare.scale.setScalar(.1 + 1.5 * Math.min(off, .9 + .35 * off));   // (far off it is smaller, and not so bad)
  }
  function stand() { a.root.position.copy(at); a.root.rotation.set(0, me.yaw, me.over ? Math.PI : 0); a.root.updateWorldMatrix(true, false); }
  return me;
}

// A light that somebody is holding in your eyes.
function createFlare(stage) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ name: "flare", glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uBright: { value: 0 } }, vertexShader: "out vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "in vec2 q; layout(location = 0) out highp vec4 pc_out; uniform float uBright; void main() { float r = length(q), v = exp(-r * r * 520.) * 34. + exp(-r * r * 60.) * 1.1 + exp(-r * r * 9.) * .10 + exp(-abs(q.y) * 90.) * exp(-abs(q.x) * 3.4) * .7; pc_out = vec4(vec3(1., .88, .66) * v * uBright * (1. - smoothstep(.6, 1., r)), 1.); }" }));
  m.name = "a torch in your eyes"; m.visible = false; m.frustumCulled = false; m.renderOrder = 50; m.userData.casts = false; stage.wood.add(m); return m;
}

// Their lantern, which hangs from the fist, whichever way down is for them. `parent` as for the double.
export function createLantern(stage, key, parent = stage.wood) {
  const all = stage.spare ??= new Map(), old = all.get(key); if (old) return old; const mesh = stage.models.has("lantern") ? new THREE.Mesh(stage.models.geometry("lantern", "near"), stage.wardrobe.scan("lantern")) : new THREE.Group(), lamp = stage.desk.lamp({ group: parent, colour: [1, .60, .28], level: 0, flick: "candle", reach: 24, seed: .7 }), flame = stage.flames.light(V(), { high: .075, wide: .034, level: 0, group: parent }), h = V(), q = V(); mesh.frustumCulled = false; mesh.visible = false; mesh.name = "another lantern"; parent.add(mesh);
  const me = { mesh, lamp, flame, level: 1, show(on) { mesh.visible = on; if (!on) flame.level = lamp.level = 0; return me; }, hang(a, arm = "r", over = false) { if (!mesh.visible) return; const k = over ? 1 : -1; a.spot(`middle_01_${arm}`, h).lerp(a.spot(`hand_${arm}`, q), .25); parent.worldToLocal(h); mesh.position.set(h.x, h.y + k * .41, h.z); mesh.rotation.set(0, .4, over ? Math.PI : 0); mesh.updateMatrixWorld(true); flame.at.set(h.x, h.y + k * .30, h.z); lamp.at.set(h.x, h.y + k * .25, h.z); flame.high = .075 * (q.set(0, -k, 0).transformDirection(parent.matrixWorld).y < 0 ? -1 : 1); flame.level = me.level; lamp.level = .62 * me.level; } };
  all.set(key, me); return me;
}
