import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";
import { gait, posed, reaching, STAND } from "../ride/ride-puppet.js";

// Somebody's hat and coat, on a stand in the hall. It is in the corner when
// you come in, and nobody remembers buying it. It is there again further on.
//
// Drawn up as small as it goes it is a coat stand: two thin legs that make one
// post, long toes that make the feet of it, a coat with nothing in the sleeves,
// its fingers for hooks and a hat on top. Then it is a good deal more than
// that. It goes on getting up for longer than there is room for it, and where
// it is too narrow for it to run it goes along the walls.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
export const FOLDED = .74;
const near = (leg) => { leg[0] -= .13; return leg; };   // its feet under it, and not wider apart than its coat

const post = (turn, x) => [x, 0, 0, 0, turn, 0], hook = (o, u, f) => [o, u, f, -.9, 0, 0, 0, .52, .8, .4];
// What it is at rest: the stand; its hooks let down; as tall as it is, and too tall; and how it holds itself once it is after you.
export const AS_A_STAND = Object.freeze({ hips: [0, 0, 0, 0, 0, 0], spine: [.02, 0, 0], head: [1.25, 0, 0], jaw: [-.05], armL: hook(.20, -.05, .02), armR: hook(.19, -.06, .03), legL: post(1.25, -.215), legR: post(1.05, -.215) });
export const LET_DOWN = Object.freeze(posed(AS_A_STAND, { armL: [.07, -.985, .05, 0, 0, 0, 0, .06, .20, .1], armR: [.07, -.98, .03, 0, 0, 0, 0, .08, .20, .1], head: [.95, 0, .10], legL: post(.7, -.15), legR: post(.6, -.15) }));
export const UPRIGHT = Object.freeze({ hips: [0, 0, 0, 0, 0, 0], spine: [.06, 0, 0], head: [.35, 0, .22], jaw: [.05], armL: [.10, -.975, .08, 0, 0, 0, 0, .10, .5, .2], armR: [.10, -.97, .10, 0, 0, 0, 0, .12, .5, .2], legL: [-.16, 0, 0, 0, .25, 0], legR: [-.16, 0, 0, 0, .3, 0] });
export const STOOPED = Object.freeze({ hips: [0, -.10, -.08, .16, 0, 0], spine: [.72, 0, 0], head: [-.55, 0, .20], jaw: [.12], armL: [.34, -.62, .56, .2, .3, 0, 0, .22, .7, .3], armR: [.30, -.70, .50, .2, .3, 0, 0, .25, .7, .3], legL: [-.13, 0, .22, 0, .2, .15], legR: [-.11, 0, -.20, 0, .35, .15] });

// The hat: a bowler, old enough to have gone green.
function bowler(stage) {
  const k = createKit({ seed: 811 }), a = .073, b = .108, felt = [.10, .105, .085];
  k.sheet("velvet", 30, 9, (u, v) => { const q = u * PI * 2, h = Math.sin(v * PI / 2), r = Math.cos(v * PI / 2) ** .62 * (1 + .05 * Math.sin(v * PI)); return [Math.sin(q) * a * r, .004 + h * .122, Math.cos(q) * b * r]; }, { tone: felt, per: .3, shade: (u, v) => .55 + .45 * v });
  for (const s of [1, -1]) k.sheet("velvet", 30, 4, (u, v) => { const q = u * PI * 2, r = 1 + v * .72, side = Math.sin(q) ** 2; return [Math.sin(q) * a * r * 1.02, .003 * s + .034 * side * v ** 2 - .010 * (1 - side) * v ** 2, Math.cos(q) * b * lerp(1, r, .62) * 1.02]; }, { tone: felt, per: .3, flip: s > 0, shade: (u, v) => (s > 0 ? .8 : .28) * (.6 + .4 * v) });
  k.sheet("velvet", 30, 1, (u, v) => { const q = u * PI * 2; return [Math.sin(q) * a * 1.035, .006 + v * .026, Math.cos(q) * b * 1.035]; }, { tone: [.03, .03, .032], per: .2 });
  return k.build((n) => stage.wardrobe.of(n), { name: "a bowler hat" });
}

// `key` tells one from another: every scene has the whole of it to itself.
export function createCaller(stage, key = "caller") {
  const a = stage.actor("caller", key), tint = a.mesh.material.uniforms.uTint.value, at = V(), way = V(), right = V(), last = V(), p = V(), q = V(), e = new THREE.Euler(), turn = new THREE.Quaternion(), m = new THREE.Matrix4();
  // the hat is on its head, or on its own way down
  const hat = new THREE.Group(), worn = new THREE.Matrix4().makeRotationX(-.10).setPosition(0, 2.664, .046); hat.add(bowler(stage)); hat.name = "its hat"; hat.matrixAutoUpdate = false; stage.wood.add(hat); hat.visible = false; let drop = null;
  // two brass tacks at the bottom of their sockets, and what they catch
  const glint = stage.wardrobe.glow(`eyes caller ${key}`, { still: true, soft: 3.0 }), g = new THREE.SphereGeometry(.0034, 12, 8), n = g.attributes.position.count, shade = new Float32Array(n * 4); for (let i = 0; i < n; i++) shade.set([1.5, .86, .26, 1], i * 4); g.setAttribute("shade", new THREE.BufferAttribute(shade, 4)); g.scale(1, 1, .5); glint.level.value = 0;
  for (const [bone, , o] of a.info.bones) if (/^eye_[lr]$/.test(bone)) { const eye = new THREE.Mesh(g, glint); eye.frustumCulled = false; eye.userData.casts = false; stage.wood.add(eye); a.carry(eye, bone, new THREE.Matrix4().makeTranslation(o[0] + Math.sign(o[0]) * .0025, o[1], o[2] - .0062)); }
  a.look.eyes = 1; a.twitch = 0; a.show(false);
  const hands = { armL: { side: -1, at: null, from: V(), t: 1, high: .5, /* how it holds what is not a wall */ rest: null }, armR: { side: 1, at: null, from: V(), t: 1, high: .5, rest: null } };

  // Put a hand exactly there, and not by its spring: it is holding on. An arm is measured from where its shoulder was a moment ago.
  function pin(arm, place, rest) { const o = reaching(a, arm, p.copy(place).sub(at).add(last)); a.to({ [arm]: [...o, ...rest] }, 9, 1, [arm]); for (let i = 0; i < 3; i++) a.add(arm, i, o[i] - a.get(arm, i)); }

  const me = {
    a, hat, at, hands, size: FOLDED, yaw: 0, /* and over, for when it is not on the floor */ tip: 0, pace: 0, phase: 0, wearing: true, glint: 0, tone: .5, onSlap: null,
    show(on) { a.show(on); hat.visible = on; if (on) a.settle(); }, get shown() { return a.mesh.visible; },
    // Here, facing so, as it stood when you last looked.
    put(place, yaw, pose = AS_A_STAND, size = FOLDED) { at.copy(place); last.copy(place); me.yaw = yaw; me.tip = 0; me.size = size; me.pace = 0; for (const h of Object.values(hands)) h.at = null; a.root.position.copy(at); a.root.rotation.set(0, yaw, 0); a.root.scale.setScalar(size); a.look.head = a.look.square = a.look.tilt = 0; a.wind.set(0, 0, 0); a.set(pose); a.settle(); return me; },
    // Where its face is, whichever way up.
    face(out = V()) { return a.spot("head", out).add(q.set(0, .055, .095).applyQuaternion(a.turned("head", turn)).multiplyScalar(me.size)); },
    // All of it shifted, so that its face is at this place, whatever the rest of it is doing.
    faceTo(place) { const now = me.face(V()); at.add(place).sub(now); a.root.position.copy(at); a.root.updateWorldMatrix(true, false); return me; },
    // The hat comes off, goes over once, and rocks on its brim. Or it is on the floor already, for when you come upon it.
    hatOff(v = V(0, .7, 0), floor = at.y) { if (!me.wearing) return; me.wearing = false; const from = V().setFromMatrixPosition(hat.matrixWorld), high = Math.max(.1, from.y - floor); drop = { from, v: v.clone(), floor, on: stage.time, long: (v.y + Math.sqrt(v.y * v.y + 19.6 * high)) / 9.8, yaw: me.yaw }; },
    // (`now`: it has come down there this moment, and is rocking still)
    hatAt(place, yaw = 0, now = false) { me.wearing = false; drop = { from: place.clone(), v: V(), floor: place.y, on: now ? stage.time : -99, long: .01, yaw }; }, hatOn() { me.wearing = true; drop = null; },
    // Get up. `u` from nothing to all of it: the hooks open, the arms come down, it lifts its head, and then it goes on getting up.
    rise(u, stoop = 1) {
      const down = smooth(.08, .34, u), head = smooth(.26, .50, u), tall = smooth(.34, .86, u), bend = smooth(.72, 1, u) * stoop, pose = {};
      for (const k of Object.keys(AS_A_STAND)) pose[k] = AS_A_STAND[k].map((A, i) => lerp(lerp(lerp(A, LET_DOWN[k][i], down), UPRIGHT[k][i], tall), STOOPED[k][i], bend));
      pose.head[0] = lerp(pose.head[0], .1, head); for (const k of ["armL", "armR"]) pose[k][7] = lerp(pose[k][7], .05, smooth(0, .10, u) * (1 - down)); me.size = lerp(FOLDED, 1, tall); a.look.head = head * .9; a.to(pose, 2.2, .85); return me;
    },
    // Along a passage, by its walls. It runs down the middle, `heading` so, and each wall is `half` a passage away; `v` metres a second; `low` brings it down to your height.
    run(dt, v, { heading, half = .95, low = 0 } = {}) {
      const S = 2.35; me.pace += (v - me.pace) * (1 - Math.exp(-dt * 5)); way.set(Math.sin(heading), 0, Math.cos(heading)); right.set(-way.z, 0, way.x); at.addScaledVector(way, me.pace * dt); me.yaw = heading; me.phase += me.pace * dt / S; const c = Math.cos(me.phase * PI * 2), w = Math.sin(me.phase * PI * 2), go = clamp(me.pace / 2.5), G = gait(me.phase, { stride: S * go, lift: .34 * go, hunch: 0, sway: 0 });
      a.to({ hips: [.05 * w, -.30 - .20 * low + .05 * Math.cos(me.phase * PI * 4), -.10, .34, -.16 * c * go, .10 * w], spine: [lerp(.62, .92, low), .18 * c * go, -.14 * w], legL: near(G.legL), legR: near(G.legR) }, 7, .9); a.to({ jaw: [.45 + .55 * Math.abs(Math.sin(me.phase * PI * 4))] }, 10, .7);
      a.look.head = 1; a.look.square = .55; a.look.tilt = .30 * w; a.wind.copy(way).multiplyScalar(-me.pace * 9);
      for (const h of Object.values(hands)) {
        const spot = (ahead, high, out = V()) => out.copy(at).addScaledVector(way, ahead).addScaledVector(right, h.side * half).setY(at.y + high); if (!h.at) { h.at = spot(h.side > 0 ? 1.1 : .45, 1.8); h.t = 1; }
        // it lets go when it has pulled itself past, and takes hold again well ahead
        if (h.t >= 1 && q.copy(h.at).sub(at).dot(way) < .05) { h.t = 0; h.from.copy(h.at); h.high = lerp(1.45, 2.2, .5 + .5 * Math.sin(me.phase * 7.3 + h.side * 2)); }
        if (h.t < 1) { h.t = Math.min(1, h.t + dt / clamp(.62 / Math.max(1.5, me.pace), .09, .30)); const u = smooth(0, 1, h.t), to = spot(1.35, h.high); h.at.lerpVectors(h.from, to, u).addScaledVector(right, -h.side * .34 * Math.sin(u * PI)); if (h.t >= 1) me.onSlap?.(h.at, h.side); }
      }
    },
    // It lets go of the walls, and is on its feet.
    letGo() { me.pace = 0; for (const h of Object.values(hands)) h.at = null; a.wind.set(0, 0, 0); a.look.tilt = 0; },
    tick() {
      a.root.position.copy(at); a.root.rotation.set(me.tip, me.yaw, 0, "YXZ"); a.root.scale.setScalar(me.size); tint.setScalar(me.tone); a.root.updateWorldMatrix(true, false);
      for (const [arm, h] of Object.entries(hands)) if (h.at) pin(arm, h.at, h.rest ?? (h.t >= 1 ? [.35, -1.15, 0, .2, .10, 1.1, .2] : [.2, -.2, 0, 0, .45, .5, .3])); last.copy(at);
    },
    // Once it has moved: the hat, and the light in its eyes.
    after() {
      glint.level.value = a.mesh.visible ? me.glint : 0; hat.visible = me.wearing ? a.mesh.visible : !!drop; if (!hat.visible) return;
      if (me.wearing) { const i = a.at.head, [x, y, z] = a.info.bones[i][2]; hat.matrix.copy(a.bones[i].matrixWorld).multiply(m.makeTranslation(-x, -y, -z)).multiply(worn); }
      else { let t = stage.time - drop.on; const { from, v, floor, long } = drop, fly = Math.min(t, long); p.copy(from).addScaledVector(v, fly); p.y = from.y + v.y * fly - 4.9 * fly * fly; e.set(PI * 2 * smooth(0, 1, fly / long), drop.yaw, 0, "YXZ"); if (t >= long) { t -= long; const rock = .38 * Math.exp(-2.1 * t); if (!drop.hit && t < 1) { drop.hit = true; stage.say("husk", { at: p.clone(), gain: .5 }); } p.addScaledVector(v, .16 * (1 - Math.exp(-4 * t))); p.y = floor + Math.max(0, 1.05 * t - 4.9 * t * t) + .14 * Math.abs(rock * Math.sin(t * 9)) + .002; e.set(rock * Math.sin(t * 9), drop.yaw + .5 * (1 - Math.exp(-2 * t)), .6 * rock * Math.cos(t * 7.4), "YXZ"); } hat.matrix.compose(p, turn.setFromEuler(e), q.setScalar(me.size)); }
      hat.matrixWorld.copy(hat.matrix); hat.updateMatrixWorld(true); hat.matrixWorldNeedsUpdate = true; for (const c of hat.children) c.updateWorldMatrix(false, true);
    },
  };
  return me;
}
