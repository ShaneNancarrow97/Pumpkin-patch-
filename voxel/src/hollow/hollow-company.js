import * as THREE from "three";
import { gait, posed, reaching, STAND } from "../ride/ride-puppet.js";
import { belowTheWaist } from "../ride/ride-taken.js";
import { TAKES } from "./hollow-alone.js";

// Who goes through the house with you. They walk at your shoulder with the
// lantern, drop behind you for a door or a stair, catch you up again, look at
// what you look at, and are as frightened as you are. They are never quite
// where the floor plan would have them: a place is only ever made for.
//
// And the rest of yourself: your own legs, for when you look down.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, round = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Where they like to be: so far ahead of you, and so far to your right.
export const SLOT = Object.freeze({ ahead: 1.30, side: -.50 }), FILE = Object.freeze({ ahead: -.98, side: -.12 });

// What they do with their arms and back by the way they feel: `lamp` is the arm that has the lantern, `free` the other one.
export const HELD = [.10, -.30, .62, .42, .30, 0, -.35, 1.42, -.1, .9], RAISED = [.12, .42, .66, .30, .10, 0, -.35, 1.45, -.1, .9], HUNG = [.10, -.84, .20, .30, .10, 0, -.2, 1.42, -.1, .9];
export const FEELS = Object.freeze({
  easy: { spine: [.05, 0, 0], lamp: HELD, free: null },
  tense: { spine: [.17, 0, .03], lamp: [.10, -.12, .68, .5, .2, 0, -.35, 1.45, -.1, .9], free: [-.14, -.60, .46, .5, .1, 0, .3, .95, .0, .6] },
  startled: { spine: [-.13, 0, .08], lamp: [.22, .02, .60, .6, -.1, 0, -.3, 1.45, 0, .9], free: [.12, .06, .48, .6, -.6, 0, 0, .28, .6, .2] },
  hiding: { spine: [.42, 0, .06], lamp: [.02, -.40, .52, .5, .2, 0, -.3, 1.45, 0, .9], free: [-.04, .46, .34, .9, .5, 0, 0, .8, .1, .5] },
});

// A walk seen from near: down on the heel, over the flat of the foot, up on the ball of it and off the toes. What stands on the floor stands still.
// `phase` counts pairs of steps, `stride` is one pair in metres; the left foot comes down at every whole number.
export function stroll(phase, { stride = 1.2, sway = .022, swing = .16, hunch = 0, hips = 1 } = {}) {
  const S = clamp(stride / 1.2, 0, 1.25), A = .31 * stride, on = .62, ball = .125, tall = .075, ease = (u) => u * u * (3 - 2 * u);
  const foot = (p) => {
    const t = ((p % 1) + 1) % 1, roll = (q) => [ball - ball * Math.cos(q) + tall * Math.sin(q), ball * Math.sin(q) + tall * Math.cos(q) - tall];
    if (t < on) { const q = .95 * S * smooth(.34, on, t) ** 1.3, [z, y] = roll(q); return [0, y, A - 2 * A * t / on + z, q - .32 * S * smooth(.10, 0, t), 0, 0]; }
    const u = (t - on) / (1 - on), [z, y] = roll(.95 * S), e = ease(u); return [0, lerp(y, 0, ease(clamp(u * 1.12))) + S * .052 * Math.sin(u * Math.PI) ** 1.2, lerp(-A + z, A, e), S * (lerp(.95, -.32, ease(clamp(u * 1.25))) + .30 * Math.sin(clamp(u * 2.2) * Math.PI)), 0, 0];
  };
  const c = Math.cos(phase * 6.2832), w = Math.sin(phase * 6.2832);
  return { hips: [sway * w * S, -(.026 + .016 * Math.cos(phase * 12.566 - .7)) * S * hips, 0, hunch * .4, -.085 * c * S, .035 * w * S], spine: [hunch, .10 * c * S, -.03 * w * S], legL: foot(phase), legR: foot(phase + .5), armL: [.15, -.95, .06 - swing * c * S, 0, 0, 0, 0, .28 + .14 * Math.max(0, -c) * S, .1, .3], armR: [.15, -.95, .06 + swing * c * S, 0, 0, 0, 0, .28 + .14 * Math.max(0, c) * S, .1, .3] };
}

export function createWalker(stage, name, key = "mate") {
  const a = stage.actor(name, key), { walk, desk, flames, wood, wardrobe, models } = stage, gaze = V(), want = V(), p = V(), q = V(), pos = V(), was = V(), vel = V(), hand = V(), grip = V();
  const me = { a, along: 0, side: SLOT.side, slot: SLOT, post: null, free: 0, pace: 0, phase: 0, yaw: 0, mood: null, until: 0, high: 0, low: false, fear: 0, jump: 0, near: 0, nearTo: 0, look: null, talk: null, hold: null, scan: 0, over: 0, lit: 1, level: 1, set: null, swap: 0, swapTo: 0, wrong: null, still: null, hidden: false, /* not by their own feet: what they stand on is taking them somewhere */ carried: false, /* not by themselves at all: (dt, t) => what has hold of them does all of it */ puppet: null, /* somewhere else in the house */ away: false, /* without the lantern; which ought to tell you something */ unlit: false, /* an arm that a scene has use for: { armL, armR, until } */ pose: null, /* nothing in this house frightens them, and they do not breathe */ calm: false };
  a.look.at = gaze; a.look.head = .8; a.look.reach = 1.35; a.twitch = 0;
  // the lantern: it hangs from the fist, and swings
  const lantern = models.has("lantern") ? new THREE.Mesh(models.geometry("lantern", "near"), wardrobe.scan("lantern")) : new THREE.Group(); lantern.frustumCulled = false; lantern.name = "their lantern"; wood.add(lantern); const swing = V(), wasHand = V(), v = V();
  const lamp = desk.lamp({ colour: [1, .60, .28], level: 0, flick: "candle", reach: 24, seed: .3 }), flame = flames.light(V(), { high: .075, wide: .034, level: 1 });
  const floorAt = (along, side, out) => { const o = walk.on(along, side); return out.set(o.x, o.y, o.z); };

  // Where the plan has them now: at your shoulder, or in single file wherever it is narrow.
  function slotted() {
    const you = stage.along, here = walk.in(you); let { ahead, side } = me.slot, k = 0; if (me.slot === SLOT) ahead += .28 * Math.sin(stage.time * .37) + .16 * Math.sin(stage.time * .83 + 1); const near = (gap, from, to) => smooth(from, from - .9, gap) * smooth(to, to + .8, gap);
    for (const d of stage.doors) if (d.phase !== "done" || d.at > you - 2.4) k = Math.max(k, near(d.at - you, 2.9, -2.1)); for (const [from, to] of here.tight ?? []) { const x = you - here.at; k = Math.max(k, smooth(from - 1.6, from - .6, x) * smooth(to + .9, to + .2, x)); }
    if (me.slot.file !== false) { ahead = lerp(ahead, Math.min(ahead, FILE.ahead), k); side = lerp(side, FILE.side * Math.sign(-side || 1), k); }
    if (me.near > .01) { ahead = lerp(ahead, -.12, me.near); side = lerp(side, .40 * Math.sign(side || -1), me.near); }
    let to = you + ahead; const by = me.along - you, wide = Math.abs(me.side) > .47; if (me.near < .01) { if (by > -.62 && by < .62) side = .56 * Math.sign(me.side || -1); else if (!wide && by <= -.62 && to > you - .62) { to = you - .64; side = .56 * Math.sign(side || -1); } else if (!wide && by >= .62 && to < you + .62) { to = you + .64; side = .56 * Math.sign(side || -1); } }
    const next = stage.doors.find((d) => d.at > me.along + .02 && d.phase !== "done" && d.open < .62); const shut = !!next && to > next.at - .55; if (shut) to = next.at - .55; return { to, side, shut };
  }
  Object.defineProperties(me, Object.getOwnPropertyDescriptors({
    get face() { return a.spot("head", V()).addScaledVector(a.facing("head", V()), .08); }, get shown() { return a.mesh.visible; }, get at() { return pos; }, lantern, lamp,
    show(on) { a.show(on); me.hidden = !on; }, feel(mood, seconds = 2) { me.mood = mood; me.until = stage.time + seconds; }, watch(at, seconds = 1.5) { me.look = { at: at.clone(), to: stage.time + seconds }; }, gape(seconds, wide = .42) { me.agape = stage.time + seconds; me.wide = wide; }, rescue() {},
    say(from, long = 1.25, loud = 1) { me.talk = { from, to: from + long, loud }; }, take(at, seconds = 2, arm = null, /* () => the rest of the arm's pose: elbow, wrist, fingers */ rest = null, turns = 0) { me.hold = { at, to: stage.time + seconds, arm, rest, turns }; },
    // Be here or there, from your place on the way: `file: false` keeps to it even through a narrow place. Nothing brings them back to your shoulder.
    // (from a post they go on from where they stand, not from where they left the way)
    go(slot = null) { if (me.post) { let least = 9; for (let x = -3; x <= 3; x += .05) { const o = walk.on(stage.along + x, 0), q = Math.hypot(o.x - pos.x, o.z - pos.z); if (q < least) { least = q; me.along = stage.along + x; } } } me.slot = slot ? { ...SLOT, ...slot } : SLOT; me.post = null; }, stand(at, yaw = null, pace = 1.1) { me.post = { at: at.clone(), yaw, pace }; me.from = me.back = null; me.free = 0; },
    // Up against you, with a hand on your arm.
    clutch(v) { me.nearTo = v; }, light(level, seconds = 0) { me.level = level; if (!seconds) me.lit = level; else me.fade = seconds; }, /* (`lean`: an Euler, for when it was not put but dropped) */ putDown(at, lean = null) { me.set = at ? at.clone() : null; me.lies = lean; },
    // Taken from you, and given back: nothing of them is to be seen or heard until they stand here, facing so.
    lose() { me.away = true; me.puppet = null; me.still = null; me.hold = null; me.set = null; me.show(false); }, found(at, yaw) { me.away = false; me.puppet = null; me.still = null; me.set = null; me.show(true); me.settle(stage.along); me.post = { at: at.clone(), yaw, pace: 1.1 }; me.from = at.clone(); me.free = 1; pos.copy(at); was.copy(at); me.yaw = yaw; gaze.copy(at).add(V(Math.sin(yaw) * 3, 1.5, Math.cos(yaw) * 3)); },
    /* the lantern held up as high as an arm goes, to see what that is; or let hang */ lift(seconds) { me.high = stage.time + seconds; }, lower(v) { me.low = v; },
    /* as they are this moment, to the last hair; and the lantern in the air, as far out as it was on its way */ freeze(on, out = null) { if (on && out) { swing.copy(out); me.after(0, 0); } me.ice = a.frozen = on; },
    startle(power, at) { if (me.ice) return; me.jump = Math.max(me.jump, power); me.shock = stage.time; if (at) me.look = { at: at.clone(), to: stage.time + .5 }; swing.x += (Math.sin(stage.time * 91) > 0 ? 1 : -1) * 1.6 * power; if (power > .7) { me.grab = stage.time + .45; } },
    // Straight there: when you are put down somewhere, and not walked.
    settle(along) { me.freeze(false); me.along = along + SLOT.ahead; me.side = me.slot.side; me.post = null; me.free = 0; me.pace = 0; me.near = me.nearTo = 0; const { to, side } = slotted(); me.along = to; me.side = side; floorAt(to, side, pos); was.copy(pos); vel.set(0, 0, 0); const o = walk.on(to); me.yaw = Math.atan2(o.dx, o.dz); gaze.copy(pos).add(V(o.dx * 6, 1.5, o.dz * 6)); swing.set(0, 0, 0); wasHand.set(0, 0, 0); a.set(STAND); a.settle(); },
    tick(dt, t, { dread = .3, you } = {}) {
      if (!a.mesh.visible && !me.hidden) a.show(true); if (me.ice) return; if (me.puppet) { me.puppet(dt, t); pos.copy(a.root.position); was.copy(pos); vel.set(0, 0, 0); return; } const T = stage.time; me.near += (me.nearTo - me.near) * (1 - Math.exp(-dt * 3.2));
      // --- the feet
      // (up against a door that is shut nobody keeps step with you: they wait)
      const { to, side, shut } = slotted(), short = to - me.along, fast = Math.max(1.55, stage.speed + 1.0); me.pace += clamp(clamp(stage.speed * (Math.abs(short) < 2 && !shut ? 1 : 0) + short * 2.1, -.7, fast) - me.pace, -6 * dt, 5 * dt); me.along += me.pace * dt; me.side += clamp((side - me.side) * 2.4, -.75, .75) * dt; floorAt(me.along, me.side, p);
      const post = me.post; if (post) { me.from ??= pos.clone(); const long = Math.max(.05, me.from.distanceTo(post.at)); me.free = Math.min(1, me.free + dt * post.pace / long); const e = smooth(0, 1, me.free); q.lerpVectors(me.from, post.at, e); if (me.free >= 1) me.along = clamp(me.along, stage.along - 1.2, stage.along + 1.2); } else if (me.free > 0) { me.back ??= pos.clone(); me.free = Math.max(0, me.free - dt * 1.2 / Math.max(.3, me.back.distanceTo(p))); q.lerpVectors(p, me.back, smooth(0, 1, me.free)); if (!me.free) me.back = me.from = null; } else { q.copy(p); me.from = me.back = null; } if (post) me.back = null; else me.from = null; pos.copy(q);
      if (dt > 0) { v.copy(pos).sub(was).divideScalar(dt); if (me.carried || v.length() > 6) v.set(0, 0, 0); v.y = 0; vel.lerp(v, 1 - Math.exp(-dt * 9)); was.copy(pos); } const go = vel.length(), run = smooth(.03, .16, go), stride = lerp(.52, 1.42, clamp(go / 1.6)), way = Math.sign(vel.x * Math.sin(me.yaw) + vel.z * Math.cos(me.yaw)) || 1; me.phase += way * dt * go / stride;
      const yours = stage.seat.rotation.y + Math.PI, face = post?.yaw ?? null, turn = go > .3 && way > 0 ? Math.atan2(vel.x, vel.z) : face !== null && me.free > .7 ? face : go > .3 ? me.yaw : yours, off = round(turn - me.yaw); me.over += (off * 5 - me.over) * (1 - Math.exp(-dt * 7)); me.yaw += clamp(me.over, -3.4, 3.4) * dt; if (run < .5 && Math.abs(me.over) > .5) me.phase += dt * .55;
      a.root.position.copy(pos); a.root.rotation.set(0, me.yaw, 0); if (me.still) { a.to(me.still, 3, .95); a.root.updateWorldMatrix(true, false); return; }
      // --- the rest of them
      me.fear += ((me.calm ? 0 : dread) - me.fear) * (1 - Math.exp(-dt * (dread > me.fear || me.calm ? 1.4 : .25))); me.jump *= me.calm ? 0 : Math.exp(-dt * .5); me.scan += dt * (.42 + 1.5 * me.jump + .6 * me.fear); const since = T - (me.shock ?? -9); if (me.grab && T > me.grab) { me.grab = 0; if (me.nearTo < .1 && !post) { me.nearTo = 1; me.let = T + 3.2; } } if (me.let && T > me.let) { me.let = 0; me.nearTo = 0; }
      const mood = T < me.until ? me.mood : since < .7 && me.jump > .25 ? "startled" : me.jump > .6 && since < 2.6 ? "hiding" : me.fear > .5 || me.jump > .3 ? "tense" : "easy", F = FEELS[mood], step = run > .5 || Math.abs(me.over) > .5 ? 1 : 0, g = stroll(me.phase, { stride: Math.max(.16 * step, run * stride) }), breath = me.calm ? 0 : Math.sin(t * lerp(1.7, 4.4, me.fear)) * lerp(.010, .030, me.fear), shiver = me.fear * .008 * Math.sin(t * 43) + .018 * me.jump * Math.sin(t * 51);
      let at = null; if (me.look && T < me.look.to) at = me.look.at; else if (me.talk && T > me.talk.from - .3 && T < me.talk.to + .2 && you) at = you; else if (stage.gaze.weight > .45) at = stage.gaze.at; if (!at) { const k = Math.floor(me.scan), h = Math.sin(k * 12.9898 + 4.1) * 43758.5453, u = h - Math.floor(h), c = u < .2 && you ? 9 : (u - .5) * 2.5; if (c === 9) at = you; else at = want.set(pos.x + Math.sin(me.yaw + c) * 6, pos.y + .9 + 1.3 * ((u * 7) % 1), pos.z + Math.cos(me.yaw + c) * 6); }
      gaze.lerp(at, 1 - Math.exp(-dt * (mood === "startled" ? 14 : 4 + 7 * me.jump))); const s = round(Math.atan2(gaze.x - pos.x, gaze.z - pos.z) - me.yaw), twist = mood === "hiding" ? 0 : clamp(s * .40, -.7, .7); me.bent = lerp(me.bent ?? 0, twist, 1 - Math.exp(-dt * 3));
      const far = me.side < 0 ? "armL" : "armR", nigh = me.side < 0 ? "armR" : "armL"; me.swapTo = me.near > .3 || me.hold?.arm === nigh ? 1 : 0; me.swap += clamp(me.swapTo - me.swap, -dt * 3.4, dt * 3.4); const mine = me.swapTo ? far : nigh, spare = me.swapTo ? nigh : far, empty = !!me.set || me.unlit;
      const pose = { hips: [...g.hips], spine: [F.spine[0] + breath + shiver, g.spine[1] + me.bent, F.spine[2]], legL: g.legL, legR: g.legR }; pose[mine] = empty ? F.free ?? g[mine] : T < me.high ? RAISED : me.low && mood !== "startled" ? HUNG : F.lamp; pose[spare] = F.free ?? g[spare]; pose.hips[1] -= .05 * (mood === "hiding" ? 1 : 0);
      if (me.near > .35 && you && stage.crouch < .3) { p.set(.13 + .23 * Math.sign(me.side || -1), 1.86, 1.26); stage.seat.localToWorld(p); pose[spare] = [...reaching(a, spare, p), .5, .1, 0, 0, .8, .1, .5]; } if (me.hold && T < me.hold.to) { const arm = me.hold.arm ?? spare; pose[arm] = [...reaching(a, arm, typeof me.hold.at === "function" ? me.hold.at() : me.hold.at), ...(me.hold.rest?.() ?? [.35, .1, 0, 0, .75, .15, .4])]; }
      if (me.pose && T < me.pose.until) for (const arm of ["armL", "armR"]) if (me.pose[arm]) pose[arm] = me.pose[arm];
      a.look.head = mood === "hiding" ? .15 : .82; a.look.eyes = 1; const m = me.agape !== undefined && T < me.agape ? me.wide : me.talk && T > me.talk.from && T < me.talk.to ? -.16 + .20 * me.talk.loud + (.10 + .18 * me.talk.loud) * Math.abs(Math.sin(t * 11.3)) * (.55 + .45 * Math.sin(t * 5.1 + 1)) : mood === "startled" ? .7 * me.jump : -.10 + .06 * me.fear + breath * .6;
      a.to({ hips: pose.hips, legL: pose.legL, legR: pose.legR }, 9, 1); a.to({ spine: pose.spine, armL: pose.armL, armR: pose.armR }, mood === "startled" ? 6 : 2.6, mood === "startled" ? .6 : .9); if (me.hold?.turns && T < me.hold.to) { const arm = me.hold.arm ?? spare; a.to({ [arm]: pose[arm] }, me.hold.turns, 1); } a.to({ jaw: [m] }, 9, .9);
    },
    // Once everybody has moved: the lantern, from whichever hand has it.
    after(dt, t) {
      if (me.ice) return; me.lit += clamp(me.level - me.lit, -dt / (me.fade || .3), dt / (me.fade || .3)); const on = (a.mesh.visible && !me.unlit) || !!me.set; lantern.visible = on; const near = me.side < 0 ? "r" : "l", other = near === "r" ? "l" : "r";
      if (me.set) { lantern.position.copy(me.set); if (me.lies) lantern.rotation.copy(me.lies); else lantern.rotation.set(0, .4, 0); hand.copy(me.set).y += .4; wasHand.set(0, 0, 0); }
      else if (a.at[`middle_01_${near}`] !== undefined && a.mesh.visible) { a.spot(`middle_01_${near}`, hand).lerp(a.spot(`hand_${near}`, q), .25); a.spot(`middle_01_${other}`, grip).lerp(a.spot(`hand_${other}`, q), .25); hand.lerp(grip, smooth(0, 1, me.swap)); hand.y -= .015; if (wasHand.lengthSq() && dt > 0 && !me.carried) { v.copy(hand).sub(wasHand).divideScalar(Math.max(dt, .008)).clampLength(0, 3); swing.addScaledVector(v, -dt * 6.5); } const n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; for (let i = 0; i < n; i++) { v.copy(swing).multiplyScalar(-26 * h); me.vs ??= V(); me.vs.add(v).multiplyScalar(Math.exp(-h * 1.5)); swing.addScaledVector(me.vs, h); } swing.clampLength(0, .6); wasHand.copy(hand); lantern.rotation.set(clamp(swing.z, -.6, .6), me.yaw, clamp(-swing.x, -.6, .6)); lantern.position.copy(V(0, -.40, 0).applyEuler(lantern.rotation)).add(hand); }
      lantern.updateMatrixWorld(true); q.set(0, .10, 0); lantern.localToWorld(q); flame.at.copy(q); flame.level = on ? me.lit : 0; lamp.at.copy(q).y += .05; lamp.level = on ? .62 * me.lit : 0;
    },
  }));
  return me;
}

// Your own legs, which you only see when you look for them. They go as you go. And when you look straight down there is nothing of you in the way: only your boots, and what you are standing on.
function booted(geometry, bones, { high = .30, over = .09 } = {}) {
  const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geometry.attributes)) g.setAttribute(n, n === "uv" ? a : a.clone()); const { position: P, normal: N, shade: S, skinIndex: J, skinWeight: W } = g.attributes, I = geometry.index.array, keep = [], gone = new Uint8Array(P.count), leg = ["l", "r"].map((k) => { const i = bones.findIndex(([n]) => n === `calf_${k}`), a = bones[i][2], b = bones.find(([n]) => n === `foot_${k}`)[2], t = clamp((high - b[1]) / (a[1] - b[1])); return { i, x: lerp(b[0], a[0], t), z: lerp(b[2], a[2], t) }; });
  for (let i = 0; i < P.count; i++) { const t = (P.getY(i) - high) / over; if (t <= 0) continue; if (t > 1.3) gone[i] = 1; const c = leg[P.getX(i) > 0 ? 0 : 1], a = Math.min(1, t) * Math.PI / 2, x = P.getX(i) - c.x, z = P.getZ(i) - c.z, r = Math.hypot(x, z) || 1, k = Math.max(0, 1 - t * 3); P.setXYZ(i, c.x + x * Math.cos(a), high + .03 * Math.sin(a), c.z + z * Math.cos(a)); N.setXYZ(i, x / r * Math.cos(a), Math.sin(a), z / r * Math.cos(a)); S.setXYZ(i, S.getX(i) * k, S.getY(i) * k, S.getZ(i) * k); J.setXYZW(i, c.i, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); }
  for (let i = 0; i < I.length; i += 3) if (!gone[I[i]] && !gone[I[i + 1]] && !gone[I[i + 2]]) keep.push(I[i], I[i + 1], I[i + 2]); g.setIndex(keep); g.boundingSphere = geometry.boundingSphere; return g;
}
// And your own shoulders, for when there is something on one of them: the coat you have on, as far as the sleeves, with nothing where your head is, since you are in it.
function shouldered(geometry, bones, { arm = .21 } = {}) {
  const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geometry.attributes)) g.setAttribute(n, a); const { position: P, skinIndex: J, skinWeight: W } = geometry.attributes, I = geometry.index.array, off = bones.map(([n]) => /^(neck|head|jaw|eye|lid|hair|lowerarm|hand|thumb|index|middle|ring|pinky|thigh|calf|foot|ball)/.test(n)), at = (n) => bones.find(([m]) => m === n)[2], ends = ["l", "r"].map((k) => { const a = V(...at(`upperarm_${k}`)), b = V(...at(`lowerarm_${k}`)); return { a, way: b.sub(a).normalize() }; }), p = V(), gone = new Uint8Array(P.count), keep = [];
  for (let i = 0; i < P.count; i++) { let w = 0; for (let q = 0; q < 4; q++) if (off[J.getComponent(i, q)]) w += W.getComponent(i, q); const { a, way } = ends[P.getX(i) > 0 ? 0 : 1]; if (w > .45 || p.fromBufferAttribute(P, i).sub(a).dot(way) > arm && Math.abs(P.getX(i)) > Math.abs(a.x)) gone[i] = 1; }
  for (let i = 0; i < I.length; i += 3) if (!gone[I[i]] && !gone[I[i + 1]] && !gone[I[i + 2]]) keep.push(I[i], I[i + 1], I[i + 2]); g.setIndex(keep); g.boundingSphere = geometry.boundingSphere; return g;
}
export function createOwnLegs(stage) {
  const kin = stage.voice === "f" ? "mate-f" : "mate-m"; if (!stage.models.has(kin)) return null; const a = stage.actor(kin, "own"), b = a.info.bones, F = V(), whole = a.mesh.geometry, boots = booted(whole, b), eyes = b.filter(([n]) => /^eye_/.test(n)).map(([, , p]) => V(...p)), sees = eyes.reduce((s, p) => s.add(p), V()).divideScalar(eyes.length || 1).add(V(0, 0, .045)); let chest = null; const legs = belowTheWaist(whole, b, b.find(([n]) => n === "pelvis")[2][1] - .01, { over: .17, rise: .055, dark: true }); a.mesh.geometry = legs; a.mesh.material.defines.SHADED = 1; a.mesh.material.needsUpdate = true; a.twitch = 0;
  return { a, hidden: false, left: null, right: null, /* to be seen as far up as your collar */ shoulders: false, tick() {
    const on = !this.hidden && stage.crouch < .12 && !stage.dream; if (a.mesh.visible !== on) { a.show(on); a.settle(); } if (!on) return; if (this.shoulders) { chest ??= shouldered(whole, b); a.mesh.geometry = chest; const yaw = stage.out.yaw + Math.PI; a.root.rotation.set(0, yaw, 0); a.root.position.copy(stage.camera.position).sub(F.copy(sees).applyAxisAngle(V(0, 1, 0), yaw)); a.root.position.y += .004 * Math.sin(stage.time * 1.9); a.to(STAND, 12, 1); return; } const { out, going: speed } = stage, steep = stage.camera.getWorldDirection(F).y < -.74, run = smooth(.05, .5, Math.abs(speed)), o = stage.walk.on(stage.along); a.mesh.geometry = steep ? boots : legs; F.set(-Math.sin(out.yaw), 0, -Math.cos(out.yaw)); a.root.position.copy(out.at).addScaledVector(F, steep ? -.08 : -.14); a.root.position.y = o.y; a.root.rotation.set(0, out.yaw + Math.PI, 0);
    const g = gait(stage.stride, { stride: run * 1.42 * (1 + .35 * clamp(speed - 1.2)), lift: run * lerp(.09, .20, clamp(speed - 1.2)), hunch: .06 }); a.to(posed(STAND, { hips: g.hips, spine: g.spine, legL: this.left ?? g.legL, legR: this.right ?? g.legR }), 12, 1);
  } };
}

// How long a line takes them, and how wide they open their mouth for it: most of it is said under the breath.
const SPOKEN = { "wash-this": [2.0, .45], "in-corner": [1.45, .35], "her-back": [1.5, .35], "by-the-bath": [1.45, .35], "her-feet": [1.8, .35], "where-she": [1.0, .55], stopped: [1.5, .45], "wasnt-me": [1.0, .45], "is-it-over": [3.4, .45], "worst-of-it": [2.5, .45], "my-leg": [3.0, 1], "hold-me": [3.3, 1], "got-you": [.9, 1], "lost-it": [1.2, .5], "breath-back": [2.3, .5], "a-branch": [1.1, .45], "come-on": [1.8, 1], "what-room": [2.1, .5], "you-fell": [1.6, .5], "foot-caught": [1.9, .5], "try-that": [1.0, .45], "still-moving": [1.5, .35], "dont-move": [.7, .3], "behind-us": [1.3, .35], "the-mirror": [1.0, .35], "dont-look-up": [.8, .3], hide: [1.4, .4], "lost-you": [1.3, .6], "shut-it": [1.9, 1], "where-are-you": [.9, .7], hear: [1.1, .4], "been-here": [1.5, .45], "thats-us": [.9, .3], "over-here": [1.1, .7], "butler-who": [1.2, .45], "coat-stand": [1.4, .45], "only-a-toy": [1.2, .45], "a-dummy": [1.5, .4], "stand-moved": [1.5, .45], "lights-gone": [1.2, .6], "whos-that": [1.0, .5], "still-sitting": [1.8, .4], "letter-s": [.6, .35], "letter-t": [.5, .35], "letter-a": [.5, .35], "letter-y": [.55, .35], "letters-stay": [.7, .35], "on-ceiling": [1.6, .5], anybody: [1.3, .45], breathing: [1.2, .3], "off-table": [1.8, .35], "help-us": [1.9, .3], "with-you": [2.8, 1], "let-go": [3.0, 1] };
export function createHouseCompany(stage) {
  const other = stage.voice === "f" ? "mate-m" : "mate-f", mate = stage.models.has(other) ? createWalker(stage, other) : null, own = createOwnLegs(stage), you = V(); mate?.show(true);
  // From where they are taken from you to where you have them back (hollow-alone.js): somebody who begins in between begins alone.
  const alone = () => { const at = (id) => stage.places.find((p) => p.id === id), a = at("passage-4"), b = at("passage-5"); return a && b && !stage.gentle ? [a.at + TAKES + 1.2, b.at + b.long - 1.6] : null; };
  return {
    mate, own, driver: null, hat: null, mouth: V(), gone: true, away() {}, round() {},
    speak(line, wait = 0, more = null) { if (mate?.away) return; const at = mate ? mate.face : stage.camera.position.clone(); at.of = mate?.a; stage.say(`${line}-${stage.voice === "f" ? "m" : "f"}`, { at, wait, partner: true, ...more }); const [long, loud] = SPOKEN[line] ?? [/scream|gasp|relief|whimper|yelp/.test(line) ? .7 : 1.4, 1]; mate?.say(stage.time + wait, long, loud); },
    startled(power, at) { mate?.startle(power, at); }, settle(along) { if (!mate) return; mate.unlit = mate.calm = false; mate.pose = null; const gone = alone(); if (gone && along > gone[0] && along < gone[1]) mate.lose(); else if (mate.away || mate.puppet) { mate.away = false; mate.puppet = mate.set = mate.still = null; mate.show(true); } mate.settle(along); },
    tick(dt, t, dread = .3) { you.copy(stage.camera.position); mate?.tick(dt, t, { dread, you }); own?.tick(); stage.tail = mate && !mate.hidden && !mate.post ? mate.along : null; }, after(dt, t) { mate?.after(dt, t); }, dispose() {},
  };
}

// What a scene in the house can ask for besides (ride/ride-cues.js has the rest): to have you walk slower, or stand still somewhere for a while; a door; and whatever your friend can do.
export function houseHelpers(s, set) {
  const { stage } = s, halts = new Map(), low = { to: 0 };
  return {
    mate: s.company?.mate ?? stage.cues?.company?.mate ?? null, own: s.company?.own ?? stage.cues?.company?.own ?? null,
    // Metres past the threshold, and how long ago you came to stand at `at`: -1 until you do. You go on again after so many seconds, or when `done(T)` says so.
    get past() { return stage.along - set.along; },
    halt(name, at, done) { let h = halts.get(name); const d = stage.along - set.along; if (!h) { h = { from: null, over: false }; halts.set(name, h); if (d > at + .35) { h.over = true; h.from = stage.time - 999; } } if (!h.over) stage.way.stand = Math.min(stage.way.stand ?? Infinity, set.along + at); if (h.from === null && d > at - .03) h.from = stage.time; const T = h.from === null ? -1 : stage.time - h.from; if (!h.over && T >= 0 && (typeof done === "function" ? done(T) : T >= done)) h.over = true; return T; },
    walk(v, quick = 1) { stage.way.pace = Math.min(stage.way.pace ?? Infinity, v); stage.way.quick = Math.max(stage.way.quick, quick); }, run(v, quick = 2) { stage.way.pace = v; stage.way.quick = quick; },
    // How often you have pressed, all told; and the asking for it.
    get taps() { return stage.taps; }, ask(what) { stage.ask = what; }, door: (id) => stage.door(id), crouch(v, dt, speed = 2.4) { stage.crouch += (v - stage.crouch) * (1 - Math.exp(-dt * speed)); },
  };
}
