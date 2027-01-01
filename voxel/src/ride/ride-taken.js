import * as THREE from "three";
import { gait, posed, STAND } from "./ride-puppet.js";
import { GRIPS } from "./ride-hands.js";

// Pulled off the back of the wagon. The one scene that is not watched from the
// bale: two hands come over your shoulders, and for a quarter of a minute the
// ride goes on without you, down a lane that is full of hands.
//
// `stage.out` is where your eye is while you are off the wagon; your hands, the
// torch and your gaze all go with it. Your place is kept as metres along the
// lane, and the gap to the tail of the wagon is what every run is measured by.
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

// Seconds from the moment they have you.
export const TAKEN = Object.freeze({ scrape: -5.4, back: -4.5, front: -2.5, gape: -1.7, over: -.42, off: 0, land: .74, open: 1.3, burst: 2.6, second: 4.3, loose: 6.2, run: 6.8, caught: 8.5, face: 9.3, behind: 10.0, him: 10.25, up: 11.4, reach: 12.3, tail: 13.4, touch: 13.7, snag: 14.4, kick: 15.5, haul: 16.2, seat: 17.0, last: 20.2, fling: 21.7, end: 23.6 });
// How far behind the tractor the tail is, how fast the wagon crawls meanwhile, and how close to the tail you can get on foot.
const TAIL = 5.8, CRAWL = .7, NEAR = .92, ARMS = 11, SIZE = 1.1;

// Your own body from the waist down, which is what you see of it when you look at your boots.
// What was above is drawn in to a round of jumper, so that you never look into an empty sleeve of yourself.
// (`dark`: and that is lost in your own shadow)
export function belowTheWaist(geometry, bones, waist, { over = .20, rise = .07, dark = false } = {}) {
  const g = new THREE.BufferGeometry(), own = ["position", "normal", "skinIndex", "skinWeight", ...dark ? ["shade"] : []]; for (const [n, a] of Object.entries(geometry.attributes)) g.setAttribute(n, own.includes(n) ? a.clone() : a);
  const I = geometry.index.array, { position: P, normal: N, skinIndex: J, skinWeight: W } = g.attributes, off = bones.map(([n]) => /^(upperarm|lowerarm|hand|neck|head|jaw|eye|lid|hair|thumb|index|middle|ring|pinky)/.test(n)), hip = bones.findIndex(([n]) => n === "pelvis"), gone = new Uint8Array(P.count), keep = [];
  for (let i = 0; i < P.count; i++) { let w = 0; for (let q = 0; q < 4; q++) if (off[J.getComponent(i, q)]) w += W.getComponent(i, q); if (w > .3) gone[i] = 1; const t = (P.getY(i) - waist) / over; if (t <= 0) continue; if (t > 1.25) gone[i] = 1; const a = Math.min(1, t) * Math.PI / 2, x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z) || 1; P.setXYZ(i, x * Math.cos(a), waist + rise * Math.sin(a), z * Math.cos(a)); N.setXYZ(i, x / r * Math.cos(a), Math.sin(a), z / r * Math.cos(a)); J.setXYZW(i, hip, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); if (dark) { const S = g.attributes.shade, k = Math.max(0, 1 - t * 3); S.setXYZ(i, S.getX(i) * k, S.getY(i) * k, S.getZ(i) * k); } }
  for (let i = 0; i < I.length; i += 3) if (!gone[I[i]] && !gone[I[i + 1]] && !gone[I[i + 2]]) keep.push(I[i], I[i + 1], I[i + 2]);
  g.setIndex(keep); g.boundingSphere = geometry.boundingSphere; return g;
}

export function taken(s) {
  const { set, stage } = s, { wagon, lane, seat } = stage, C = TAKEN, L = set.light, kin = stage.voice === "f" ? "mate-f" : "mate-m", me = stage.models.has(kin) ? s.actor(kin, "own") : null, it = s.actor("convict", "buried"), tone = it.mesh.material.uniforms.uTint.value, own = tone.clone();
  if (me && !me.cut) { me.cut = true; const b = me.info.bones; me.mesh.geometry = belowTheWaist(me.mesh.geometry, b, b.find(([n]) => n === "pelvis")[2][1] - .01, { over: .17, rise: .055 }); } const rest = me && Object.fromEntries(["l", "r"].map((k) => [k, V(...me.info.bones.find(([n]) => n === `foot_${k}`)[2])])), hip = me ? me.info.bones.find(([n]) => n === "pelvis")[2][1] : .9;
  const on = (al, side = 0, h = 0, out = V()) => { const p = lane.on(al, side); return out.set(p.x, lane.height(p.x, p.z) + h, p.z); }, F = V(), U = V(0, 1, 0), R = V(), eye = V(), a = V(), b = V(), c = V(), m = new THREE.Matrix4(), feet = { l: V(), r: V() };
  const dead = Array.from({ length: ARMS }, (_, i) => ({ arm: s.arm({ parent: stage.wood, side: i % 2 ? 1 : -1, build: i % 3 ? "m" : "f", skin: i, size: SIZE }), key: "", up: 0, al: 0, side: 0, heap: set.heaps[i] })), grab = [-1, 1].map((k) => s.arm({ parent: seat, side: -k, build: "m", skin: k + 1, size: 1.12 })), cling = s.arm({ parent: wagon, side: -1, build: "m", skin: 1, size: 1 });
  for (const h of set.heaps) { stage.wood.add(h); h.visible = false; } const cold = s.lamp({ colour: [.5, .78, 1.1], level: 0, reach: 9 }), rim = s.lamp({ colour: [.62, .9, 1], level: 0, reach: 6 });
  const you = { at: 0, v: 0, h: 0, vh: 0, pitch: 0, roll: 0, side: 0, phase: 0, foot: 0, pose: "" }, from = { at: V(), yaw: 0 }, out = { at: V(), yaw: 0, pitch: 0, roll: 0, loose: 0, swing: 0 };
  s.undo(() => { tone.copy(own); stage.out = null; stage.crawl = null; s.mate?.rescue(0); for (const h of set.heaps) stage.wood.remove(h); });

  // --- your legs: on your back, on your feet, on your face
  function lie(pose, T, t) {
    if (!me) return; if (!pose) { if (me.mesh.visible) me.show(false); you.pose = ""; return; } const fresh = you.pose !== pose; you.pose = pose; const r = me.root; if (r.parent !== stage.wood) stage.wood.add(r); const ground = (p) => lane.height(p.x, p.z);
    if (pose === "up") { r.position.copy(eye).addScaledVector(F, T > C.snag && T < C.haul ? -.34 : -.13); r.position.y = ground(r.position); r.rotation.set(0, Math.atan2(F.x, F.z), 0); r.updateWorldMatrix(true, false); const run = clamp(you.v / 2.4), g = gait(you.phase, { stride: lerp(.3, 1.15, run), lift: lerp(.04, .22, run), hunch: .1 }); if (T > C.snag && T < C.haul) { a.copy(feet.r); g.legR = step("r", a, .5); } me[fresh ? "set" : "to"](posed(STAND, { hips: g.hips, spine: g.spine, legL: g.legL, legR: g.legR }), 12, 1); }
    else {
      const back = pose === "back", k = back ? 1 : -1; b.copy(F).multiplyScalar(-k * .92).addScaledVector(U, back ? .39 : .12).normalize(); c.copy(U).multiplyScalar(k).addScaledVector(b, -b.dot(U) * k).normalize(); a.crossVectors(b, c); m.makeBasis(a, b, c); r.quaternion.setFromRotationMatrix(m); a.copy(eye).addScaledVector(F, k * .50); a.y = ground(a) + .13; r.position.copy(a).addScaledVector(b, -hip); r.updateWorldMatrix(true, false);
      // kicking, one and then the other, against whatever has hold of them
      const wild = back ? smooth(C.burst, C.burst + .3, T) * (1 - smooth(C.loose, C.loose + .4, T)) : .8, legs = {}; for (const [q, x] of [["l", -1], ["r", 1]]) { const w = Math.sin(t * 8.5 + (x > 0 ? 2.6 : 0)), out_ = .98 - .25 * wild * (.5 + .5 * w) - .12 * (x > 0 ? 1 : 0) * (1 - wild), p = feet[q]; p.copy(a).addScaledVector(F, k * (out_ - .17)).addScaledVector(R, x * (.13 + .05 * wild * Math.sin(t * 5 + x))); p.y = ground(p) + .10 + (back ? .10 * wild * (.5 + .5 * Math.sin(t * 8.5 + (x > 0 ? 1.2 : -1.4))) : .02); legs[q === "l" ? "legL" : "legR"] = step(q, p, back ? -.25 : .7); }
      me[fresh ? "set" : "to"](posed(STAND, { spine: [back ? .3 : 0, 0, 0], ...legs }), 14, .9);
    }
    if (fresh) { me.settle(); me.show(true); }
  }
  const step = (q, p, tip) => { c.copy(p); me.root.worldToLocal(c).sub(rest[q]); return [(q === "l" ? 1 : -1) * c.x, c.y, c.z, tip, 0, 0]; };

  // --- hands out of the ground. `where(i)`: { key, al, side, to?, high? }, or nothing
  function hands(where, dt, t) {
    dead.forEach((d, i) => {
      const w = where(i); if (w && w.key !== d.key) { d.key = w.key; d.up = 0; d.al = w.al; d.side = w.side; const p = on(d.al, d.side); d.arm.goal.at.copy(p).setY(p.y - .4).divideScalar(SIZE); d.arm.shoulder.copy(d.arm.goal.at).setY((p.y - .55) / SIZE); d.arm.show(false); d.arm.show(true); d.heap.position.copy(p); d.heap.rotation.y = i * 1.7; d.heap.visible = true; stage.smoke.puff(p.clone().setY(p.y + .1), { size: .14, grow: .5, thick: .9, life: 1.1, way: V(0, .35, 0) }); if (i < 3 || i % 3 === 0) s.say("soil", { at: p.clone(), gain: 1.1 }); }
      d.up += ((w ? 1 : 0) - d.up) * (1 - Math.exp(-dt * (w ? 9 : 5))); if (!w && d.up < .04) { if (d.arm.on) d.arm.show(false); if (d.key) d.heap.visible = false; d.key = ""; return; } if (!d.arm.on) return; d.heap.scale.setScalar(.4 + .6 * d.up); const p = on(d.al, d.side, 0, a), n = i * 2.3, high = w?.high ?? .46, G = d.arm.goal; d.arm.shoulder.set(p.x, p.y - .34 + .12 * d.up, p.z).divideScalar(SIZE);
      if (w?.to) { b.copy(w.to); b.y += .05; c.copy(b).sub(p).setY(b.y - p.y + .1); const far = c.length(); c.normalize(); G.at.copy(b).addScaledVector(c, -.12 - .35 * (1 - d.up) * far).divideScalar(SIZE); G.along.copy(c); G.across.set(-c.z, .15, c.x).normalize(); G.grip = d.up > .55 ? GRIPS.clutch : GRIPS.splay; d.arm.stiff = 5; }
      else { const e = eye.clone().sub(p).setY(0).normalize(), sway = Math.sin(t * 5.3 + n); G.at.set(p.x + e.x * .13 + .10 * sway, p.y - .28 + (high + .28) * d.up + .05 * Math.sin(t * 6.1 + n * 2), p.z + e.z * .13 + .10 * Math.cos(t * 4.7 + n)).divideScalar(SIZE); G.along.set(e.x * .55 + .3 * sway, 1, e.z * .55 + .25 * Math.cos(t * 4.1 + n)).normalize(); G.across.set(-e.z, .1, e.x).normalize(); G.grip = Math.sin(t * 7 + n) > 0 ? GRIPS.claw : GRIPS.splay; d.arm.stiff = 3.4; }
    });
  }

  return (d, dt, t) => {
    const T = s.since("lane") < 0 ? -99 : s.since("lane") + C.scrape, tail = stage.along - TAIL, calm = stage.steady ? .25 : 1; s.dread(T < C.off ? .3 + .35 * smooth(C.scrape, C.over, T) : T < C.seat ? 1 : .6); if (s.first("lane", d > -7.4)) s.say("claws", { at: s.beside(.2, .9, 2.2), gain: .8 }); if (T < C.scrape) { if (d > -11.6 && d < -7.5) s.look(s.at(set.sign.x + .1, 2.02, set.sign.z), .95, 1.2, .3), s.zoom(38 * smooth(-11.6, -10, d)); return; }
    const at = (name) => s.on("lane", C[name] - C.scrape), after = (name, by) => s.on("lane", C[name] + by - C.scrape);
    stage.crawl = T < C.over ? lerp(1.1, CRAWL, smooth(C.scrape, C.over, T)) : T < C.seat ? CRAWL : T < C.end ? lerp(CRAWL, 1.5, smooth(C.seat, C.end, T)) : null;
    // --- something at the tail. You look, and there is only the lane
    if (T < C.front) { if (T > C.back) { s.look(s.beside(.1, 1.5, 4.2), 1, 1.9, .5); s.zoom(12); s.hush(.7); } if (after("scrape", .35)) { s.partner("hear"); s.hold(1.5); } }
    // you turn round to say so, and see a face that is looking past you
    if (T > C.front && T < C.off) { s.look(s.eyes(s.mate.a), 1, 2.2, .7); s.zoom(20); s.hush(1); s.mate.watch(s.beside(.2, 2.2, 2.6), .3); if (T > C.gape) s.mate.gape?.(1); } if (at("gape")) { s.say("bowed", { gain: .6 }); s.partner("gasp"); s.hold(1.4); }
    // --- over your shoulders
    grab.forEach((h, i) => { const k = i ? 1 : -1, w = T > C.over && T < C.land + .1; if (w !== h.on) h.show(w); if (!w) return; const u = smooth(C.over, C.over + .2, T); const see = (x, y, z, o) => o.set(x, y, z).applyQuaternion(stage.camera.quaternion).applyQuaternion(turn), turn = seat.quaternion.clone().invert(), e = stage.body.eye; see(k * .36, -.12, .30, h.shoulder).add(e).divideScalar(1.12); see(k * lerp(.42, .145, u), lerp(.06, -.085, u) - .02 * i, lerp(.10, -.25, u), h.goal.at).add(e).divideScalar(1.12); see(-k * .22, -.30, -.92, h.goal.along).normalize(); see(-k, .25, .1, h.goal.across).normalize(); h.goal.grip = u > .85 ? GRIPS.claw : GRIPS.splay; h.stiff = 9; h.wild = .5; });
    if (at("over")) { stage.nerves.wide(C.seat - C.over + 1); s.say("grab", { own: true, gain: 1.3 }); s.say("snarl", { at: s.beside(.13, 2.2, 1.9), gain: 1.1 }); s.rattle(1); s.mine("gasp"); }
    if (at("off")) { from.at.copy(stage.body.eye); wagon.localToWorld(from.at); from.yaw = seat.rotation.y; you.at = tail + .68; s.say("whoosh", { gain: 1.2 }); s.say("chains", { at: s.beside(0, 1.4, 2) }); s.say("shriek", { gain: .7 }); s.say("boom", {}); s.fright(1, { act: null }); s.mine("scream"); s.partner("scream", .25); s.jerk(1); }
    if (T > C.off && T < C.land) { s.look(s.eyes(s.mate.a), .9, 2.4, .6); } if (T < C.off) return;

    // --- where you are, while you are not on the wagon
    if (T < C.seat) {
      const lying = T < C.loose, fallen = T > C.caught && T < C.up, p = lane.on(you.at, you.side), gap = tail - you.at, held = T > C.snag && T < C.haul; F.set(p.dx, 0, p.dz).normalize(); R.set(p.rx ?? -p.dz, 0, p.rz ?? p.dx).normalize();
      let want = 0, k = 9; if (T < C.land) { you.at = tail + .68 - (.68 + 2.5) * smooth(0, C.land, T) ** .8; } else if (T > C.burst && T < C.loose) want = -.16 * Math.max(0, Math.sin(t * 7.3)); else if (T > C.run && T < C.caught) want = 2.9; else if (fallen) want = T > C.him && T < C.up ? -.22 : 0; else if (T > C.up && T < C.tail) want = clamp(CRAWL + (gap - NEAR) / Math.max(.25, C.tail - T), 0, 4.4); else if (held) { want = CRAWL - (gap < 1.34 ? .8 : 0) + .35 * Math.sin(t * 8); k = 14; } else if (T > C.tail) want = CRAWL + (gap - NEAR) * 4;
      if (T > C.caught && T < C.caught + .45) want = 1.7; you.v += (want - you.v) * (1 - Math.exp(-dt * (T > C.run && !fallen ? 4.5 : k))); if (T > C.land) you.at += you.v * dt; you.phase += dt * clamp(you.v / 1.35, 0, 2.5); const beat = Math.floor(you.phase * 2); if (beat !== you.foot) { you.foot = beat; if (!lying && !fallen) s.say("step", { own: true, gain: .9 }); }
      // how high your eyes are, and which way up
      const bob = (lying || fallen ? 0 : clamp(you.v / 2.4)) * calm, tall = lying ? .66 + .05 * Math.sin(t * 6) * smooth(C.burst, C.burst + .5, T) : fallen ? (T < C.face + .5 ? .30 : .46) : held ? 1.28 : 1.50; const hk = T > C.caught && T < C.caught + .5 ? 9 : 4.6; you.h += (tall - you.h) * (1 - Math.exp(-dt * hk)); if (T < C.land) you.h = lerp(from.at.y - lane.height(from.at.x, from.at.z), .34, smooth(.12, C.land, T)) + .32 * Math.sin(clamp(T / C.land) * PI);
      const sky = T < C.open ? smooth(0, .3, T) * .42 * (1 - .75 * smooth(C.land, C.open, T)) : 0, face = T > C.caught && T < C.face ? -.75 * smooth(C.caught, C.caught + .25, T) * (1 - smooth(C.caught + .45, C.face, T)) : 0; you.pitch += (sky + face - you.pitch) * (1 - Math.exp(-dt * 16)); const roll = T < C.land ? .42 * Math.sin(clamp(T / C.land) * PI) : lying ? .10 * Math.sin(t * 4.3) * smooth(C.burst, C.burst + .4, T) : fallen ? -.22 * (1 - smooth(C.behind, C.up, T)) - .07 : .035 * Math.sin(you.phase * 2 * PI) * bob; you.roll += (roll * calm - you.roll) * (1 - Math.exp(-dt * 12));
      on(you.at, you.side + .05 * bob * Math.sin(you.phase * 2 * PI), you.h - .055 * bob * Math.abs(Math.sin(you.phase * 2 * PI)), eye); if (T < C.land) { const u = smooth(0, .3, T); eye.x = lerp(from.at.x, eye.x, u); eye.z = lerp(from.at.z, eye.z, u); }
      out.at.copy(eye); out.yaw = Math.atan2(-F.x, -F.z); out.pitch = you.pitch; out.roll = you.roll; out.swing = you.phase; out.loose = lying || fallen ? 1 : clamp(you.v / 1.2);
      // and over the tail again, head first
      if (T > C.haul) { const u = smooth(0, 1, (T - C.haul) / (C.seat - C.haul)); a.copy(stage.body.eye); wagon.localToWorld(a); out.at.lerp(a, u); out.at.y += .30 * Math.sin(u * PI); a.set(1, 0, 0).applyQuaternion(wagon.quaternion); out.at.addScaledVector(a, .55 * Math.sin(u * PI) ** .8); out.pitch = -.5 * Math.sin(u * PI); out.roll = .4 * Math.sin(u * PI) * calm; out.loose = 1 - u; } stage.out = out; seat.updateMatrixWorld(true);
      lie(T < C.land || T > C.haul + .15 ? "" : lying || T < C.run - .25 ? "back" : fallen ? "prone" : "up", T, t);
    }
    if (at("land")) { s.say("thud", { own: true, gain: 1.6 }); s.say("ringing", { own: true, gain: .8 }); s.cease("whoosh", .1); s.rattle(1); stage.nerves.shut(C.open - C.land); s.torch(.12, 1.1); }
    const near = tail - you.at; s.mate?.rescue(T > .35 && T < C.seat ? 1 : 0);
    // --- on your back. The lantern is going away
    if (after("open", .1)) { s.partner("get-up"); stage.nerves.panic = 1; s.mine("whimper", .8); } if (T > C.open && T < C.burst - .1) { s.look(s.beside(-.2, 2.0, 2), 1, 1.5, .7); s.zoom(16); }
    if (at("burst")) { s.say("earth-fall", { own: true, gain: 1.2 }); s.say("stab", {}); s.say("moans", { at: on(you.at + 1, 0, .2), gain: .1 }); s.fright(.85, { at: feet.l.clone(), act: null }); s.mine("scream"); s.rattle(.8); }
    for (let i = 0; i < 5; i++) if (after("burst", .35 + i * .62)) { s.say(i % 2 ? "drag" : "grab", { at: feet[i % 2 ? "l" : "r"].clone(), gain: 1.1 }); s.rattle(.55); s.jerk(.3); if (i === 1) { s.partner("get-up"); s.say("snarl", { at: on(you.at + 1.3, .4, .1) }); } if (i === 2) s.mine("yelp"); if (i === 3) s.act("slap"); }
    if (T > C.burst && T < C.loose) { a.copy(feet.l).lerp(feet.r, .5 + .4 * Math.sin(t * 2.6)); a.y += .06; s.look(a, 1, 3.2, .8); s.zoom(9); s.bed("moans", .5, { at: on(you.at + 1.2, 0, .1) }); cold.at.copy(on(you.at + 2.4, -.9, .8, b)); cold.level = 3.4; rim.at.copy(on(you.at + .5, .9, .9, b)); rim.level = 1.2; } else if (T > C.loose) { rim.level *= Math.exp(-dt * 5); if (T < C.behind) cold.level *= Math.exp(-dt * 3); }
    if (at("loose")) { s.say("rope", { at: feet.r.clone(), gain: .8 }); s.mine("yelp"); s.rattle(.6); }
    // --- up, and after it
    const running = (T > C.loose + .1 && T < C.caught) || (T > C.up && T < C.snag); if (running) { s.look(s.beside(-.35, 1.95, 1.8), .95, 2.1, .6); s.zoom(4 + 6 * smooth(5, 1.5, near)); } if (at("run")) { s.say("sleeve", { own: true }); }
    if (at("caught")) { s.say("grab", { own: true, gain: 1.4 }); s.say("hit", { own: true, gain: .5 }); s.mine("yelp"); s.fright(.6, { act: null }); s.rattle(.9); s.partner("scream", .3); } if (after("caught", .36)) { s.say("thud", { own: true, gain: 1.4 }); s.say("soil", { own: true }); s.rattle(1); }
    // a hand, up out of the lane, where your face is
    if (T > C.caught + .3 && T < C.behind) { on(you.at + .62, .03, .30, a); s.look(a, 1, 3.4, .9); s.zoom(8); } if (at("face")) { s.say("earth-fall", { own: true, gain: 1.4 }); s.say("shriek", { gain: .8 }); s.say("stab", {}); s.strike(() => eye.clone().addScaledVector(R, .3).setY(eye.y + .25), [.8, .95, 1], .5, .3, .5); s.fright(.95, { at: on(you.at + .5, 0, .3), act: null }); s.mine("scream"); s.rattle(1); }
    // --- do not look back
    if (after("behind", -.15)) s.partner("just-run"); if (T > C.behind && T < C.up - .1) { s.look(T > C.him ? s.eyes(it) : on(you.at - 2.4, 0, .5, a), 1, 2.6, .9); s.zoom(12); cold.at.copy(on(you.at - 4.6, .5, 1.3, b)); cold.level = 5; s.bed("moans", .9, { at: on(you.at - 2.5, 0, .3) }); }
    if (at("behind")) { tone.copy(own).multiplyScalar(.8); stage.wood.add(it.root); it.look.at = stage.camera.position; it.look.head = 1; it.look.reach = 2; it.look.square = .75; it.look.tilt = .35; s.first("him"); s.say("strings", { gain: .8 }); }
    if (T > C.behind && T < C.up + .7) { const u = smooth(C.him - .1, C.him + .45, T), come = smooth(C.him + .45, C.up - .05, T); on(you.at - lerp(2.7, 1.35, come), .1, -1.05 + .52 * u, it.root.position); it.root.rotation.set(0, Math.atan2(F.x, F.z), 0); const w = Math.sin(t * 9), pose = posed(STAND, { hips: [0, 0, 0, .25 + .55 * come, .12 * w, 0], spine: [.3 + .2 * come, 0, .1 * w], head: [-.5, 0, .3], jaw: [1.7], armL: [.14, .1 + .25 * w - .3 * come, .9, .5, -.5, 0, 0, .5, .5, .2], armR: [.14, .1 - .25 * w - .3 * come, .9, .5, -.5, 0, 0, .5, .5, .2] }); if (s.first("rise")) { it.set(pose); it.settle(); it.show(true); } else it.to(pose, 7, .8); } else if (it.mesh.visible) it.show(false);
    if (at("him")) { s.say("wraith", { at: on(you.at - 2.4, 0, .6), gain: 1.3 }); s.say("roar", { at: on(you.at - 2.4, 0, .6), gain: 1 }); s.say("soil", { at: on(you.at - 2.4, 0, .1), gain: 1.3 }); s.fright(.9, { at: on(you.at - 2.4, 0, .6), act: null }); s.mine("scream", .8); s.rattle(.7); }
    // --- and again; faster. Somebody is holding out a hand
    if (at("up")) { stage.nerves.panic = 1; s.mine("whimper"); s.say("snarl", { at: on(you.at - 1.2, 0, .5) }); s.rattle(.5); } if (at("reach")) s.partner("take-my-hand"); const palm = () => { s.mate.a.spot("hand_r", c); return seat.worldToLocal(c.clone()); };
    if (after("reach", .2)) s.act("reach", { to: palm, long: 2.0, shut: () => s.has("got") }); if (at("touch")) { s.say("slap", { own: true, gain: .7 }); s.first("got"); }
    if (at("snag")) { s.say("grab", { own: true, gain: 1.5 }); s.say("roar", { at: on(you.at, 0, .1), gain: .8 }); s.fright(.8, { act: null }); s.mine("scream"); s.partner("scream", .2); s.rattle(1); s.jerk(.8); s.act("reach", { to: palm, long: 1.5, shut: () => true }); }
    if (T > C.snag && T < C.haul) { feet.r.copy(eye).addScaledVector(F, .06 + .05 * Math.sin(t * 9)).addScaledVector(R, .12); feet.r.y = lane.height(feet.r.x, feet.r.z) + .11 + .06 * Math.max(0, Math.sin(t * 9)); const down = smooth(C.snag + .1, C.snag + .3, T) * (1 - smooth(C.kick - .25, C.kick, T)); if (down > .3) { a.copy(feet.r).addScaledVector(F, .10); s.look(a, 1, 3, .9); cold.at.copy(on(you.at - 1.6, -.6, .8, b)); cold.level = 3; } else s.look(s.eyes(s.mate.a), 1, 3, .8); s.rattle(.22); }
    for (let i = 0; i < 3; i++) if (after("snag", .35 + i * .3)) { s.say(i ? "drag" : "claws", { at: feet.r.clone(), gain: 1 }); s.rattle(.6); } if (at("kick")) { s.say("hit", { own: true, gain: .8 }); s.say("bones", { at: feet.r.clone(), gain: 1 }); s.mine("yelp"); }
    if (at("haul")) { s.say("lunge", { own: true }); s.say("sleeve", { own: true }); s.say("straw", { own: true, wait: .45 }); s.say("thud", { own: true, wait: .6 }); s.act("reach", { to: palm, long: .6, shut: () => true }); } if (after("haul", .5)) stage.nerves.shut(.16);

    // --- the hands, wherever you are
    const ring = (i) => { const q = i / 8 * PI * 2 + .3, r = .24 + .16 * ((i * 5) % 3) / 2; return [Math.cos(q) * r, Math.sin(q) * r * .8]; };
    hands((i) => {
      if (T > C.burst + i * .17 && T < C.loose + .25 + i * .03 && i < 8) { const [x, z] = ring(i), foot = feet[x > 0 ? "r" : "l"]; you.mark ??= you.at; return { key: "boots", al: you.mark + 1.40 + z, side: you.side + x, to: i < 5 ? foot : null, high: .42 }; }
      if (T > C.run && T < C.caught) { const al = you.at + 1.5; const n = i + 1, spot = (you.start ??= you.at) + .7 + n * .62; return spot < al + .9 && spot > you.at - 2 ? { key: "lane", al: spot, side: (i % 2 ? 1 : -1) * (.42 + .16 * (i % 3)), high: .55 } : null; }
      if (T > C.caught && T < C.up) { if (i === 0) return { key: "ankle", al: (you.trip ??= you.at) + .15, side: .16, to: feet.r }; if (i === 1) return T > C.face ? { key: "face", al: (you.nose ??= you.at) + .56, side: you.side + .04, high: .34 } : null; return T > C.face + .3 ? { key: "crowd", al: (you.crowd ??= you.at) - 1.0 - (i - 2) * .42, side: (i % 2 ? 1 : -1) * (.40 + .24 * ((i * 5) % 3)), high: .5 } : null; }
      if (T > C.up && T < C.snag) { const spot = (you.again ??= you.at) + .9 + i * .78; return spot < you.at + 2.1 && spot > you.at - 1.6 ? { key: "lane2", al: spot, side: (i % 2 ? -1 : 1) * (.4 + .18 * (i % 3)), high: .58 } : null; }
      if (T > C.snag && T < C.kick + .1 && i < 6) { const [x, z] = ring(i); you.last ??= you.at; return { key: "last", al: you.last + .1 + z * .8, side: .12 + x, to: i < 4 ? feet.r : null, high: .5 }; }
      return null;
    }, dt, t);

    // --- back on the bale
    if (at("seat")) { stage.out = null; cold.level = 0; lie("", T, t); s.partner("got-you", .25); s.mine("gasp"); stage.nerves.panic = .8; s.mate.take(() => s.beside(-.1, 2.0, 1.12), 3.2); } if (after("seat", .7)) s.act("shake");
    if (T > C.seat + .5 && T < C.last - .9) { s.look(s.beside(.1, 1.35, 4.6), .95, 1.8, .4); s.zoom(8); } if (after("seat", 1.9)) s.mine("whimper", .7);
    // and one of them has come with you
    const with_ = T > C.last - 1.1 && T < C.fling + .35; if (with_ !== cling.on) { cling.show(with_); if (with_) s.act("clutch", { long: 0 }); }
    if (with_) { const k = T > C.last ? 1 : 0, go = smooth(C.fling + .08, C.fling + .3, T), tw = k * Math.max(0, Math.sin(t * 5)); cling.shoulder.set(.02 + .25 * go, 1.36 - .5 * go, .50 - .3 * go); cling.goal.at.set(.03 + .3 * go, 1.765 - .5 * go, .60 - .35 * go); cling.goal.along.set(-.15, .62 - 1.2 * go, .75).normalize(); cling.goal.across.set(-1, 0, .1).normalize(); cling.goal.grip = tw > .55 ? GRIPS.claw : GRIPS.edge; cling.wild = .25 + .8 * tw; if (T > C.last - .7) { s.look(s.beside(.02, 1.76, .66), 1, 2, .8); s.zoom(26); s.hush(.8); } }
    if (at("last")) { s.partner("on-your-hand"); s.say("bones", { at: s.beside(0, 1.76, .66), gain: .8 }); s.fright(.55, { at: s.beside(0, 1.76, .66), act: null }); s.mine("gasp", .8); } if (at("fling")) { s.act("brush"); s.say("slap", { own: true }); s.mine("yelp"); s.say("thud", { at: s.beside(.3, .4, 1.9), wait: .45, gain: .6 }); } if (at("end")) { s.mine("relief", .7); s.act("shake"); }
  };
}
