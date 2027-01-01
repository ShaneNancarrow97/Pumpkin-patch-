import * as THREE from "three";
import { posed, reaching, STAND } from "../ride/ride-puppet.js";
import { stroll } from "./hollow-company.js";

// Nobody hired him. He has five candles, one hand behind his back, and has been
// expecting you.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const WAITS = posed(STAND, { spine: [.07, 0, 0], head: [.05, 0, .06], armL: [.08, -.40, .54, .30, .35, 0, -.35, 1.45, -.1, .9], armR: [-.10, -.74, -.30, .55, 0, 0, 1.2, .5, .1, .3] });
export const BOWS = posed(WAITS, { hips: [0, -.02, -.14, .30, 0, 0], spine: [.74, 0, 0], head: [-.22, 0, .18] });
// Bent down to you, to be at your height.
export const BENT = posed(WAITS, { hips: [0, -.05, -.16, .22, 0, 0], spine: [.52, 0, .04], head: [-.42, 0, .22], armL: [.16, -.34, .46, .30, .35, 0, -.35, 1.45, -.1, .9] });
const SIZE = .56, WICKS = [[0, .83, 0], [-.115, .74, 0], [.115, .74, 0], [0, .74, .10], [0, .74, -.10]];

export function createButler(stage, key = "butler") {
  const a = stage.actor("butler", key), { wood, models, wardrobe, desk, flames } = stage, at = V(), hand = V(), p = V(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), thin = V(1, 1, 1);
  const stick = new THREE.Mesh(models.geometry("candelabrum", "near"), wardrobe.scan("candelabrum")); stick.frustumCulled = false; stick.visible = false; wood.add(stick); if (!a.root.parent) wood.add(a.root);
  const lamp = desk.lamp({ colour: [1, .60, .28], level: 0, flick: "candle", reach: 22, seed: .7 }), fires = WICKS.map(() => flames.light(V(), { high: .042, wide: .014, level: 0 })); a.twitch = 0; a.look.reach = 1.3;
  const me = {
    a, at, stick, thin, yaw: 0, size: 1, pace: 0, phase: 0, lit: 0, level: 0, fade: .4, tone: .62, hue: null, strong: .55, empty: false, /* which hand has the candles */ hand: "l",
    show(on) { a.show(on); if (!on) { stick.visible = false; me.lit = me.level = 0; } }, get shown() { return a.mesh.visible; },
    put(place, yaw, pose = WAITS) { at.copy(place); me.yaw = yaw; me.pace = 0; if (!a.mesh.visible) me.show(true); place_(); a.set(pose); a.settle(); },
    light(v, seconds = .4) { me.level = v; me.fade = seconds; if (!seconds) me.lit = v; },
    // Candles that burn blue, and by a clock of their own.
    chill(v = 1) { lamp.colour.set(1 - .70 * v, .60, .28 + .72 * v); lamp.free = !!v; for (const f of fires) { f.cold = v; f.free = !!v; } return me; },
    // Where his face is; and the whole of him moved so that it is there.
    face(out = V()) { return a.spot("head", out).add(p.set(0, .055, .095).applyQuaternion(a.turned("head", q)).multiplyScalar(me.size)); }, faceTo(place) { at.add(place.clone().sub(me.face(V()))); place_(); },
    // An open hand, to show you which way.
    shows(place, turns = 2) { a.to({ armR: [...reaching(a, "armR", place), .2, -.1, 0, -.9, .08, .12, .5] }, turns, 1, ["armR"]); },
    // One small step after another.
    walk(dt, v, heading = me.yaw) { me.yaw = heading; me.pace = v; me.phase += dt * v / .8; at.addScaledVector(p.set(Math.sin(heading), 0, Math.cos(heading)), v * dt); const g = stroll(me.phase, { stride: .8, sway: .010, swing: 0 }); a.to({ hips: g.hips, legL: g.legL, legR: g.legR }, 9, 1); },
    tick(dt) { place_(); me.lit += clamp(me.level - me.lit, -dt / me.fade, dt / me.fade); const c = a.mesh.material.uniforms.uTint.value; if (me.hue) c.set(...me.hue).multiplyScalar(me.tone); else c.setScalar(me.tone); },
    // Once he has moved: the candles, upright whatever his hand does.
    after(dt, t) {
      const on = a.mesh.visible && !me.empty; stick.visible = on; if (on) { a.spot(`middle_01_${me.hand}`, hand).lerp(a.spot(`hand_${me.hand}`, p), .3); turn.setFromAxisAngle(V(0, 1, 0), me.yaw); stick.quaternion.copy(turn); stick.scale.copy(thin).multiplyScalar(SIZE * me.size); stick.position.copy(hand).add(V(0, -.24 * SIZE * me.size, 0)); stick.updateMatrixWorld(true); }
      lamp.level = on ? me.strong * me.lit : 0; for (let i = 0; i < fires.length; i++) { fires[i].level = on ? me.lit : 0; if (on) { fires[i].at.set(...WICKS[i]); stick.localToWorld(fires[i].at); } } if (on) lamp.at.copy(fires[0].at).y += .03;
    },
  };
  function place_() { a.root.position.copy(at); a.root.rotation.set(0, me.yaw, 0); a.root.scale.copy(thin).multiplyScalar(me.size); a.root.updateWorldMatrix(true, false); }
  return me;
}
