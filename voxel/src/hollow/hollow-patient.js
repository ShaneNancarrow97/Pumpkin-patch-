import * as THREE from "three";
import { gait, posed, reaching, STAND } from "../ride/ride-puppet.js";
import { createFigure } from "./hollow-figure.js";

// What came of the laboratory's first try. There are two of them in there. The
// big one goes on two feet and a fist, and is frightened of everything. The
// other one has grown into its back, and sleeps, as a rule.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
export const STOOP = posed(STAND, { hips: [0, -.10, -.05, .14, 0, .03], spine: [.66, .05, .04], head: [-.62, 0, .10], jaw: [.25], armL: [.20, -.90, .40, .3, -.5, 0, 0, .9, .1, .4], armR: [.20, -.78, .36, .2, .3, 0, 0, .55, .2, .3], legL: [.07, 0, .16, 0, .25, .1], legR: [.05, 0, -.12, 0, .35, .1], lids: [0] });
// Flat on its back, with one arm that is too long for the table.
export const LAID = posed(STAND, { spine: [-.04, 0, 0], head: [-.10, 0, .05], jaw: [.30], armL: [.50, -.42, -.70, .2, 0, 0, 0, .55, .25, .4], armR: [.10, -.93, .10, 0, 0, 0, 0, .5, .1, .3], legL: [.05, 0, 0, -.5, .2, 0], legR: [.05, 0, 0, -.5, .2, 0] });

export function createPatient(stage, key = "patient") {
  const me = createFigure(stage, "patient", key, { brow: [0, .045, .115], tone: .70 }), { a } = me, T = a.turns, arm = { p: V(), v: V(), was: V(), on: false }, p = V(), q = V(), planted = V(), from = V(), to = V(), leaf = { lids: 0, jaw: 0 }; let down = false, step = 0;
  a.look.reach = 1.1;
  return Object.assign(me, {
    /* the other one: how far its eyes and its mouth are open, and where it looks */ awake: 0, mouth: 0, eyes: null, onFist: null,
    // Its face: the one behind.
    small(out = V()) { return a.spot("x_face", out); },
    // On two feet and a fist: that way, at so many metres a second.
    go(dt, v, heading = me.yaw) {
      me.yaw = heading; const stride = .98, was = me.phase; me.phase += dt * v / stride; me.at.addScaledVector(p.set(Math.sin(heading), 0, Math.cos(heading)), v * dt); const g = gait(me.phase, { stride, hunch: .3, sway: .05, lift: .09, limp: .9, drag: .55 }), f = ((me.phase + .22) % 1 + 1) % 1, on = f < .60;
      if (Math.floor(was * 2) !== Math.floor(me.phase * 2)) me.onStep?.(Math.floor(me.phase * 2));
      // the fist stands where it was put until the rest of it has gone by; then it is flung ahead
      const ahead = (far, out) => out.set(.44, .17, far).applyAxisAngle(V(0, 1, 0), heading).add(me.at); if (on && !down) { ahead(.74, planted); me.onFist?.(planted); } if (!on && down) from.copy(planted); down = on; const u = on ? 0 : (f - .60) / .40; if (!on) { ahead(.74 + .40 * v * .2, to); planted.lerpVectors(from, to, smooth(0, 1, u)); planted.y = .17 + .26 * Math.sin(u * Math.PI); }
      const weight = on ? Math.sin(f / .60 * Math.PI) : 0; a.to({ hips: [g.hips[0] + .03, g.hips[1] - .13 - .03 * weight, 0, .20, g.hips[4] * 1.5, g.hips[5] + .06 - .07 * weight], spine: [.74 + .08 * weight, -.16 * Math.cos(f * 6.283), .05 - .10 * weight], legL: [.06, g.legL[1] * .7, g.legL[2], g.legL[3], .15, .1], legR: [.05, g.legR[1], g.legR[2], g.legR[3], .3, .1], armR: [.12, -.70, .42 + .10 * Math.sin(me.phase * 6.283), .2, .5, 0, 0, .7, .2, .4] }, 7, 1);
      a.to({ armL: [...reaching(a, "armL", planted), .25, .35, 0, -.2, 1.25, 0, .9] }, 11, 1); step = v;
    },
    stand(pose = STOOP, turns = 2.4) { down = false; a.to(pose, turns, .9); },
    // The arm that nobody uses hangs from it, and swings; the eyes behind come open.
    follow(dt) {
      const top = a.spot("x_arm1", p); if (!arm.on || arm.was.distanceTo(top) > .6) { arm.p.set(0, 0, 0); arm.v.set(0, 0, 0); arm.on = true; } else if (dt > 0) { q.copy(top).sub(arm.was).divideScalar(dt).clampLength(0, 3); arm.v.addScaledVector(q, -dt * 9); const n = Math.ceil(dt / .012), h = dt / n; for (let i = 0; i < n; i++) { arm.v.addScaledVector(arm.p, -34 * h).multiplyScalar(Math.exp(-2.1 * h)); arm.p.addScaledVector(arm.v, h); } arm.p.clampLength(0, .8); } arm.was.copy(top);
      const local = q.copy(arm.p).applyAxisAngle(V(0, 1, 0), -me.yaw), back = -a.get("spine") * .9 - a.get("hips", 3); if (me.tip) { T.x_arm1 = T.x_arm2 = T.x_hand = [0, 0, 0]; } else { T.x_arm1 = [back - local.z, 0, local.x]; T.x_arm2 = [-.10 - local.z * .8, 0, local.x * .6]; T.x_hand = [-.1 - local.z, 0, 0]; }
      leaf.lids += (me.awake - leaf.lids) * (1 - Math.exp(-dt * 7)); leaf.jaw += (me.mouth - leaf.jaw) * (1 - Math.exp(-dt * 12)); T.x_lids = [.75 * leaf.lids, 0, 0]; T.x_jaw = [-.34 * leaf.jaw, 0, 0];
      if (me.eyes) for (const k of ["x_eye_l", "x_eye_r"]) { a.spot(k, p); const g = q.copy(me.eyes).sub(p).applyQuaternion(a.turned("x_face").invert()), y = clamp(Math.atan2(-g.x, -g.z), -.5, .5), x = clamp(Math.atan2(g.y, Math.hypot(g.x, g.z)), -.4, .4); T[k] = [x, y, 0]; }
    },
  });
}
