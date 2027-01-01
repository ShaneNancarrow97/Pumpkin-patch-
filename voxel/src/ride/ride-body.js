import * as THREE from "three";
import { createHands, GRIPS } from "./ride-hands.js";
import { SEAT, RAIL } from "./ride-wagon.js";

// You, on the bale: head, shoulders, two arms and a torch. The camera only ever
// asks this where its eyes are. Nothing here is a filmed movement: each act
// sets where the hands would like to be, and the springs in ride-hands.js get
// them there, late and too far, the way a frightened body does it.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const wave = (t, s) => Math.sin(t * 1 + s) * .5 + Math.sin(t * 2.3 + s * 1.7) * .3 + Math.sin(t * 3.9 + s * .6) * .2;
const mixGrip = (a, b, t) => a.map((f, i) => f.map((v, k) => v + (b[i][k] - v) * t));
const FEELS = mixGrip(GRIPS.loose, GRIPS.splay, .48);
export const EYE = Object.freeze({ x: SEAT.x, y: SEAT.eye, z: SEAT.z - .1 });
// How long each act lasts, in seconds, for the hands it uses.
export const ACTS = Object.freeze({ startle: 1.5, cover: 2.6, ward: 1.7, brush: 1.5, slap: 1.5, shake: 1.7, clutch: 3.5, pulled: 1.6, wipe: 1.5, hush: 2.4, see: 2.6, reach: 2, press: 3, peer: 3, shove: 1.3, held: 2 });

export function createBody({ models, materialOf, skin, torchMaterial, who = "natalie" }) {
  const hands = createHands({ models, materialOf, skin, who }), { left, right } = hands, torch = new THREE.Mesh(models.geometry("torch", "near"), torchMaterial), turn = new THREE.Quaternion(), head = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ");
  torch.name = "torch"; hands.bones.add(torch);
  const now = { yaw: 0, pitch: 0, torso: 0, lean: V(), leanV: V(), aim: V(0, -.12, -1).normalize(), aimV: V(), focus: 8, roll: 0, rollV: 0, lit: 1 }, acts = new Map(), eye = V(EYE.x, EYE.y, EYE.z), torchAt = V(), torchAim = V(0, 0, -1), first = { done: false };
  const L = { at: V(), along: V(), across: V(), grip: GRIPS.edge }, R = { at: V(), along: V(), across: V(), grip: GRIPS.torch }, seen = (x, y, z, out = V()) => out.set(x, y, z).applyQuaternion(head).add(eye), way = (x, y, z, out = V()) => out.set(x, y, z).applyQuaternion(head);
  const blend = (hand, to, k) => { hand.at.lerp(to.at, k); hand.along.lerp(to.along, k).normalize(); hand.across.lerp(to.across, k).normalize(); if (to.grip) hand.grip = mixGrip(hand.grip, to.grip, k); };
  const envelope = (t, up, hold, down) => t < up ? smooth(0, up, t) : t < up + hold ? 1 : 1 - smooth(up + hold, up + hold + down, t);
  return {
    hands, torch, eye, torchAt, torchAim, now, acts, get lean() { return now.lean; }, /* 0 to 1: it is not a torch that you have in your hand, but something that is held upright; and where your fist is, in the wagon's space */ upright: 0, /* 0 to 1: that hand hangs down beside you, for its torch is no use */ low: 0, fist: V(),
    // Begin an act: `side` or `at` (in the wagon's space) say where the fright is.
    act(name, options = {}) { if (!ACTS[name]) throw new Error(`no such act: ${name}`); acts.set(name, { t: 0, power: 1, ...options }); if (name === "startle") { for (const k of ["wipe", "hush", "clutch"]) acts.delete(k); } },
    stop(name) { acts.delete(name); },
    // `look` {yaw, pitch} within the wagon; `nerves` from ride-nerves.js; `jolt` {x, y, z} moves the seat under you; `offset` how far the ride's own boarding still has you from it;
    // `focus` how far off the thing is that you are looking at: the hand turns the beam in on what is near.
    tick(dt, time, { look, nerves, jolt = null, still = false, offset = null, focus = 8, loose = 0, swing = 0 }) {
      const fear = nerves.fear, k = (r) => 1 - Math.exp(-dt * r); for (const [n, a] of acts) { a.t += dt; if (a.t > ACTS[n] * (a.long ?? 1)) acts.delete(n); }
      now.yaw = look.yaw; now.pitch = look.pitch; const back = Math.sign(look.yaw) * .55 * smooth(1.5, 2.6, Math.abs(look.yaw)); now.torso += (clamp(look.yaw * .62 + back, -2.5, 2.5) - now.torso) * k(2.6); // to look right behind you, you turn round on the bale
      const S = acts.get("startle"), jump = S ? envelope(S.t - .05, .07, .3 + .5 * S.power, .75) * S.power : 0, away = S?.at ? V(EYE.x - S.at.x, 0, EYE.z - S.at.z).normalize() : V(0, 0, 1);
      // the head: pulled in and back from a fright, sinking into the shoulders with dread, rising with each breath
      const lean = away.multiplyScalar(.13 * jump).add(V(0, -.05 * jump - .035 * fear + (.006 + .017 * nerves.panic) * nerves.breathing + (still ? 0 : .004 * wave(time * 2.2, 1)), .03 * fear)); if (!still) lean.add(V(.006 * wave(time * 1.3, 4), 0, .005 * wave(time * 1.1, 2)));
      const wl = 15, n = Math.max(1, Math.ceil(dt * wl / .4)); for (let i = 0; i < n; i++) { const h = dt / n; now.leanV.addScaledVector(lean.clone().sub(now.lean), wl * wl * h).addScaledVector(now.leanV, -2 * .62 * wl * h); now.lean.addScaledVector(now.leanV, h); }
      eye.set(EYE.x, EYE.y, EYE.z).add(now.lean); if (jolt) eye.add(jolt); if (offset) eye.add(offset);
      e.set(look.pitch, look.yaw, 0); head.setFromEuler(e); turn.setFromAxisAngle(V(0, 1, 0), now.torso);
      const shoulder = (s) => V(s * .185, -.235 + .045 * jump + .02 * fear + .008 * nerves.breathing, .07).applyQuaternion(turn).add(eye);
      // --- the torch hand, low on the right, its beam a moment behind the eyes
      const drop = clamp(-look.pitch, -.6, 1), sway = still ? 0 : 1, hx = .2 + .012 * wave(time * .9, 3) * sway, hy = -.29 + .012 * wave(time * 1.2, 7) * sway + .007 * nerves.breathing; R.at.copy(way(hx, hy - .03 * drop, -.36)).add(eye); R.grip = GRIPS.torch; const close = smooth(.8, .42, now.focus); if (close) R.at.lerp(seen(.215, -.275, -.125), close * .92);
      const aim = way(-.012 + .02 * wave(time * 1.7, 5) * (.4 + fear) * sway + .05 * wave(time * 9, 2) * nerves.panic * sway, .02 + .02 * wave(time * 1.4, 9) * (.4 + fear) * sway + .045 * wave(time * 8, 6) * nerves.panic * sway, -1).normalize(); now.focus += (focus - now.focus) * k(focus < now.focus ? 9 : 2); aim.multiplyScalar(now.focus).add(eye).sub(first.done ? torchAt : R.at).normalize(); let stiffR = 2.6, ringR = .85;
      // held up beside your temple, to see into something by it; `to` is what it is on, when that is not what you are looking at
      const Q = acts.get("peer"); if (Q) { const c = envelope(Q.t, .5, ACTS.peer * (Q.long ?? 1) - 1.1, .6), [x, y, z] = Q.hold ?? [.150, .020, .130]; R.at.lerp(seen(x, y, z), c); const to = typeof Q.to === "function" ? Q.to() : Q.to; if (to) aim.lerp(V().copy(to).sub(torchAt).normalize(), c).normalize(); stiffR = 4; }
      if (jump) { if (!Q) { R.at.lerp(seen(.13 + .08 * close, -.13 - .11 * close, -.27 + .15 * close), jump * .8); aim.addScaledVector(way(.32, .42, 0), jump * smooth(.42, .1, S.t)).normalize(); } stiffR = 6; ringR = .55; }
      const C = acts.get("cover"); if (C) { const c = envelope(C.t, .16, 1.3, .8) * C.power; R.at.lerp(seen(.1, -.16, -.2), c * .8); aim.addScaledVector(way(-.06, -.2, 0), c * .6).normalize(); stiffR = Math.max(stiffR, 4); }
      // (`hits`: when the blows fall, and more may be added while it goes on; `tilt`: how far the beam is off what you look at meanwhile; `sound`: what they sound like)
      const P = acts.get("slap"), beats = P ? ACTS.slap * (P.long ?? 1) - .7 : 0; if (P) { const c = envelope(P.t, .3, beats, .35); R.at.lerp(seen(.07, -.17, -.33), c); aim.addScaledVector(way(-.40, .34, 0), c * (P.tilt ?? 1)).normalize(); }
      const hangs = this.low; if (hangs) R.at.lerp(V(.27, -.66, .03).applyQuaternion(turn).add(eye), hangs); const U = this.upright; if (U) { R.at.lerp(seen(.150, -.235, -.400), U); stiffR = Math.max(stiffR, 3.4); }
      const wa = jump ? 26 : 9.5; for (let i = 0; i < n; i++) { const h = dt / n; now.aimV.addScaledVector(aim.clone().sub(now.aim), wa * wa * h).addScaledVector(now.aimV, -2 * .72 * wa * h); now.aim.addScaledVector(now.aimV, h); }
      const A = V().copy(now.aim).normalize(), up = way(0, 1, 0); up.addScaledVector(A, -up.dot(A)).normalize(); R.along.copy(A).multiplyScalar(.74).addScaledVector(up, -.67); R.across.copy(A).multiplyScalar(.67).addScaledVector(up, .74); if (U) { R.along.lerp(way(-.42, .04, -.90), U).normalize(); R.across.lerp(V(.10, 1, .05), U).normalize(); } torch.visible = U < .5;
      // --- the other hand: on the bar, and tighter there the worse it gets
      const reach = clamp(look.yaw, -1.4, 1.4); L.at.set(clamp(EYE.x - .235 - reach * .06, -.9, .4), RAIL.y + .052, RAIL.z + .055); L.along.set(.1, -.18, -1).normalize(); L.across.set(1, .05, .12).normalize(); L.grip = mixGrip(GRIPS.edge, GRIPS.fist, smooth(.2, .9, fear) * .55); if (jolt) L.at.addScaledVector(jolt, .15);
      let stiffL = 3, ringL = .85;
      const behind = smooth(1.5, 2.3, Math.abs(look.yaw)); if (behind) blend(L, { at: seen(-.2, -.3, -.34), along: way(.35, .1, -1), across: way(.9, .3, .2), grip: GRIPS.claw }, behind);
      // off the wagon there is no bar to hold: the arm goes with the legs, or is out in front of you
      if (loose) { const p = Math.sin(swing * Math.PI * 2); blend(L, { at: seen(-.21 + .03 * p, -.27 + .07 * p, -.36 - .12 * p), along: way(.3, .5 + .3 * p, -.9), across: way(.9, .1, .3), /* (half open, and the thumb well out: closed on the finger it would be telling somebody that all was well) */ grip: FEELS }, loose); R.at.addScaledVector(way(-.02, .06, .11), -p * loose * .8); stiffL = 4; }
      const O = acts.get("reach"); if (O) { const c = envelope(O.t, .22, ACTS.reach * (O.long ?? 1) - .6, .3), to = typeof O.to === "function" ? O.to() : O.to, w = V().copy(to).sub(eye), far = Math.min(O.far ?? .62, w.length()); w.normalize(); blend(L, { at: V().copy(eye).addScaledVector(w, far - .1).add(V(0, -.05, 0)), along: w, across: O.across ? way(...O.across) : way(.75, .6, .1), grip: O.grip ?? (O.shut?.() ? GRIPS.fist : GRIPS.splay) }, c); stiffL = 6; ringL = .6; }
      // laid flat against something, or its fingers over the edge of it: `to` is where the wrist is, `out` the way out of the wall, `along` the way the fingers point
      const D = acts.get("press"); if (D) { const c = envelope(D.t, .4, ACTS.press * (D.long ?? 1) - .95, .55), a = V(...(D.along ?? [.55, .8, -.1])).normalize(), out = V(...(D.out ?? [0, 0, 1])); blend(L, { at: V().copy(typeof D.to === "function" ? D.to() : D.to), along: a, across: a.clone().cross(out).normalize(), grip: D.over ? GRIPS.edge : GRIPS.flat }, c); stiffL = 4; ringL = .8; }
      // in somebody else's: `as()` says where the wrist is, which way it lies and how it is shut, all in the wagon's space
      const N = acts.get("held"); if (N) { const up = N.up ?? .4; blend(L, N.as(), envelope(N.t, up, ACTS.held * (N.long ?? 1) - up - .3, .3)); stiffL = 7; ringL = .9; }
      const K = acts.get("clutch"); if (K) { const c = envelope(K.t, .35, ACTS.clutch * (K.long ?? 1) - 1.4, .9); blend(L, { at: seen(-.05, -.165, -.25), along: way(.88, .42, -.2), across: way(-.4, .9, .1), grip: GRIPS.clutch }, c); }
      const H = acts.get("hush"); if (H) { const c = envelope(H.t, .3, 1.5, .5); blend(L, { at: seen(-.085, -.125, -.135), along: way(.86, .42, -.22), across: way(-.25, .75, .62), grip: GRIPS.flat }, c); }
      // held up before your face, its back to you: a place in the wagon, not one that moves with the head, or the head would follow it for ever
      const Y = acts.get("see"); if (Y) { const c = envelope(Y.t, .5, ACTS.see * (Y.long ?? 1) - 1.4, .9), o = .16 * Math.sin(Y.t * 1.3); blend(L, { at: V(EYE.x - .055, EYE.y - .145, EYE.z - .285), along: V(.30, .84, -.40), across: V(.93, -.30 + o, .10 + o), grip: mixGrip(GRIPS.loose, GRIPS.flat, .6) }, c); }
      const Z = acts.get("wipe"); if (Z) { const t = Z.t / ACTS.wipe, c = envelope(Z.t, .3, .75, .4); blend(L, { at: seen(lerp(.02, -.15, smooth(.25, .75, t)), -.035, -.15), along: way(.75, .62, -.1), across: way(-.55, .72, .42), grip: GRIPS.flat }, c); }
      const B = acts.get("brush"); if (B) { const c = envelope(B.t, .1, 1.05, .3), s = Math.sin(B.t * 13); blend(L, { at: seen(-.02 + .15 * s, -.05 + .07 * Math.cos(B.t * 13 + .6), -.24), along: way(.35 + .55 * s, .85, -.25), across: way(.75, -.4 * s, .4), grip: GRIPS.splay }, c); stiffL = 6; ringL = .7; }
      const W = acts.get("ward"); if (W) { const c = envelope(W.t, .13, .75, .7), to = (W.at ? V().copy(W.at) : seen(0, -.1, -1)).sub(eye).normalize(), side = V().crossVectors(to, V(0, 1, 0)).normalize(), at = V().copy(eye).addScaledVector(to, .47).addScaledVector(side, -.1).add(V(0, -.14, 0)); blend(L, { at, along: V(0, 1, 0).addScaledVector(to, .25).addScaledVector(side, -.12), across: side, grip: GRIPS.splay }, c); stiffL = 5; ringL = .6; }
      if (P) { const hits = P.hits ?? [.42, .66, .9], c = envelope(P.t, .24, beats, .35), near = Math.min(1, ...hits.map((h) => Math.abs(P.t - h))), off = smooth(0, .13, near), t = V().copy(right.now.at).addScaledVector(A, .085); blend(L, { at: t.add(way(-.058 - .115 * off, -.012 - .02 * off, .070)), along: way(.30 - .45 * off, .26, -.92), across: way(.12, .95, .28), grip: GRIPS.flat }, c); stiffL = 9; ringL = .8; for (const [i, h] of hits.entries()) if (P.t >= h && !(P.hit > i)) { P.hit = i + 1; now.aimV.addScaledVector(up, -3.2); P.struck = true; } }
      const X = acts.get("shake"); if (X) { const c = envelope(X.t, .12, 1.15, .35), s = Math.sin(X.t * 34); blend(L, { at: seen(-.1 + .05 * s, -.17 + .03 * Math.cos(X.t * 29), -.36), along: way(.2 + .5 * s, .35, -.9), across: way(.9, .4 * s, .2), grip: GRIPS.splay }, c); stiffL = 9; ringL = .6; }
      const G = acts.get("pulled"); if (G) { const c = envelope(G.t, .1, .95, .5), tug = Math.sin(G.t * 17) * .03, to = G.at ?? V(EYE.x - .5, RAIL.y - .2, RAIL.z - .5); blend(L, { at: V().copy(L.at).lerp(to, .42).add(V(0, tug, -tug)), along: V().copy(to).sub(eye).normalize(), across: way(1, .2, 0), grip: GRIPS.splay }, c); stiffL = 6; ringL = .5; }
      // both hands against whatever has hold of you, and away from it
      const J = acts.get("shove"); if (J) { const c = envelope(J.t, .10, .55, .6), p = smooth(.08, .34, J.t) * (J.deep ?? 1); blend(L, { at: seen(-.13, -.12, lerp(-.14, -.50, p)), along: way(.12, .95, -.25), across: way(.97, -.1, .1), grip: GRIPS.splay }, c); R.at.lerp(seen(.17, -.17, lerp(-.10, -.34, p)), c); stiffL = 8; stiffR = Math.max(stiffR, 6); ringL = .6; }
      if (C) { const c = envelope(C.t, .15, 1.35, .75) * C.power, peek = smooth(.75, 1.25, C.t); blend(L, { at: seen(-.105 - .02 * peek, -.045, -.115), along: way(.95, .26, -.16), across: way(-.24, .95, .1), grip: mixGrip(all4(.22, .3, .2, .02), all4(.16, .26, .16, .42), peek) }, c); stiffL = Math.max(stiffL, 5.5); ringL = .75; }
      if (jump && S?.left !== false) { blend(L, { at: seen(-.12, -.12, -.25), along: way(.22, .96, -.1), across: way(.95, -.2, .12), grip: mixGrip(GRIPS.splay, GRIPS.claw, smooth(.3, .9, S.t)) }, jump); stiffL = Math.max(stiffL, 6.5); ringL = .5; }
      if (!first.done) { first.done = true; left.jump(L); right.jump(R); }
      const wrist = V().copy(R.at).addScaledVector(R.along, -.045); left.chase(L, dt, stiffL, ringL); right.chase({ ...R, at: wrist }, dt, stiffR, ringR);
      // the shake in them: quick, small, and never quite the same in both
      const shake = (s, amount) => { const t = time * 61, a = amount * nerves.tremble; return { at: V(Math.sin(t + s) + .6 * Math.sin(t * 1.37 + s * 3), Math.sin(t * 1.13 + s * 2) + .5 * Math.sin(t * .71 + s), Math.sin(t * .93 + s * 5)).multiplyScalar(.0011 * a), along: V(Math.sin(t * .87 + s * 4), Math.sin(t * 1.21 + s * 7), 0).multiplyScalar(.013 * a) }; };
      left.lay(shoulder(-1), still ? null : shake(1, 1)); right.lay(shoulder(1), still ? null : shake(4, .8));
      // the torch lies aslant in the fist
      right.root.updateWorldMatrix(true, true); const q = V(), inv = new THREE.Matrix4().copy(hands.bones.matrixWorld).invert(); right.spot(.078, .004, -.031, q).applyMatrix4(inv); this.fist.copy(q); const lit = V().copy(right.now.along).normalize().multiplyScalar(.74).addScaledVector(right.now.across, .67).normalize(); torch.position.copy(q).addScaledVector(lit, .012); torch.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(lit, V(), up)); torchAim.copy(lit); torchAt.copy(torch.position).addScaledVector(lit, .125);
      return P?.struck ? (P.struck = false, P.sound ?? "slap") : null;
    },
    dispose() { hands.dispose(); },
  };
}
const all4 = (a, b, c, s) => [[.05, .1, .1, .3], [a, b, c, s], [a, b, c, s * .3], [a, b, c, -s * .4], [a, b, c, -s]];
