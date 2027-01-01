import * as THREE from "three";
import { posed, reaching, STAND } from "./ride-puppet.js";
import { SEAT } from "./ride-wagon.js";

// Who rides with you: the one at the wheel, who has his back to you, and the
// one beside you, who is as frightened as you are.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const DRIVE = posed(STAND, { hips: [0, -.1, 0, .12, 0, 0], spine: [.34, 0, 0], head: [.12, 0, 0], armL: [.02, -.34, .82, .35, .2, 0, 0, 1.0, 0, .7], armR: [.02, -.34, .82, .35, .2, 0, 0, 1.0, 0, .7], legL: [.09, .34, .46, -.1, .1, .25], legR: [.09, .34, .46, -.1, .1, .25] });
const FLOOR = .985;

// What a body on a bale does, by the way it feels. The seat is taken off the hips when it is put on.
const legs = { legL: [.02, 0, .40, 0, .12, .10], legR: [.0, 0, .47, 0, .08, .06] };
export const MOODS = Object.freeze({
  rest: { hips: [0, 0, 0, -.05, 0, 0], spine: [.20, 0, 0], head: [.04, 0, 0], armL: [.03, -.80, .46, .2, .2, .1, 0, .55, .12, .3], armR: [.0, -.78, .50, .2, .2, .1, 0, .60, .12, .3], ...legs },
  tense: { hips: [0, .01, .02, .02, 0, .05], spine: [.30, 0, .07], head: [-.06, 0, 0], armL: [-.24, -.62, .50, .5, .1, 0, .3, .95, .0, .6], armR: [-.20, -.66, .52, .5, .1, 0, .3, .95, .0, .6], legL: [-.03, 0, .40, 0, -.05, 0], legR: [-.03, 0, .44, 0, -.05, 0] },
  startled: { hips: [0, .03, -.05, -.10, 0, .06], spine: [-.10, 0, .10], head: [-.12, 0, 0], armL: [.10, .02, .46, .6, -.6, 0, 0, .28, .6, .2], armR: [.06, .08, .44, .6, -.6, 0, 0, .28, .6, .2], legL: [.04, .05, .34, -.2, .1, .1], legR: [.02, .04, .38, -.2, .1, .1] },
  hiding: { hips: [0, -.01, .04, .30, 0, .06], spine: [.74, 0, .08], head: [.42, 0, 0], armL: [-.06, .54, .26, .9, .5, 0, 0, .8, .1, .5], armR: [-.02, .58, .20, .9, .5, 0, 0, .8, .1, .5], legL: [-.02, 0, .30, .1, 0, 0], legR: [-.02, 0, .33, .1, 0, 0] },
  shying: { hips: [0, .01, -.04, -.12, 0, .12], spine: [-.04, 0, .24], head: [0, 0, .10], armL: [-.30, -.30, .52, .6, -.2, 0, 0, .7, .2, .4], armR: [-.10, -.50, .50, .5, .0, 0, 0, .8, .1, .5], legL: [-.02, .02, .36, 0, 0, 0], legR: [-.02, .02, .40, 0, 0, 0] },
});

// The one on the bale beside you, or, for the camera behind the wagon, you.
export function createMate(stage, name, key, { x = SEAT.partner, side = 1 } = {}) {
  const a = stage.actor(name, key), bones = a.info.bones, hip = bones.find(([n]) => n === "pelvis")[2][1], low = SEAT.bale + .105 - FLOOR - hip, want = V(), gaze = V(), v = V(), p = V();
  stage.wagon.add(a.root); a.root.position.set(x, FLOOR, SEAT.z - .02); a.root.rotation.y = PI; const mirror = (pose) => side > 0 ? pose : { ...pose, hips: pose.hips.map((n, i) => i === 0 || i > 3 ? -n : n), spine: pose.spine.map((n, i) => i ? -n : n), head: pose.head.map((n, i) => i ? -n : n), armL: pose.armR, armR: pose.armL, legL: pose.legR, legR: pose.legL };
  const seat = (pose) => { const m = mirror(pose), hips = [...m.hips]; hips[1] += low; return { ...m, hips }; };
  const me = { a, mood: "rest", until: 0, turn: 0, fear: 0, jump: 0, talk: null, look: null, hold: null, wrong: null, seed: name.length * 1.7 + x * 3, nod: 0, clear: 0, scan: 0, back: 0, backTo: 0 }; a.set(seat(MOODS.rest)); a.look.at = gaze; a.look.head = .8; a.look.reach = 1.35; gaze.set(0, 2, -40);
  return Object.defineProperties(me, Object.getOwnPropertyDescriptors({
    show: (on) => a.show(on), get shown() { return a.mesh.visible; },
    // Held just so, on the bale: for a photo.
    still(pose) { a.set(seat({ ...MOODS.rest, ...pose })); a.settle(); },
    // For a while: be this, look there, take hold of that. Without a word from the scene they see to themselves.
    get face() { return a.spot("head", V()).addScaledVector(a.facing("head", V()), .08); }, gape(seconds) { me.agape = stage.time + seconds; },
    // Up on the bale and leaning out over the tail, for somebody who is not on the wagon any more.
    rescue(v) { me.backTo = v; },
    feel(mood, seconds = 2) { me.mood = mood; me.until = stage.time + seconds; }, watch(at, seconds = 1.5) { me.look = { at, to: stage.time + seconds }; }, take(at, seconds = 2, arm = side > 0 ? "armR" : "armL") { me.hold = { at, to: stage.time + seconds, arm }; }, say(from, long_ = 1.25) { me.talk = { from, to: from + long_ }; },
    startle(power, at) { me.jump = Math.max(me.jump, power); me.shock = stage.time; if (at) me.look = { at: at.clone(), to: stage.time + .45 }; if (power > .8 && !(stage.time < me.quiet)) { me.quiet = stage.time + 14; me.grab = stage.time + .5; } },
    tick(dt, t, { dread = .3, you = null } = {}) {
      if (!a.mesh.visible) return;
      // Not themselves: bolt upright, and nothing about them moves. The eyes come round to you first, then the head (`turn`: 1 is all the way), and then the rest leans over (ride-fog.js).
      if (me.wrong) { const w = me.wrong, still = seat(MOODS.rest); if (you) gaze.lerp(want.copy(you), w.eyes); if (w.eyes < .01) { want.set(x, 2.2, -40); gaze.copy(stage.wagon.localToWorld(want)); } a.look.head = 0; a.look.eyes = 1; a.look.square = smooth(.72, 1, w.turn); a.look.tilt = w.tilt; me.back = 0; me.jump = 0; a.to({ ...still, hips: [still.hips[0], still.hips[1] + .17 * w.lean, still.hips[2], -.04, 0, .16 * w.lean], spine: [-.02 + .10 * w.lean, -.22 * w.lean, .50 * w.lean], head: [.02, -1.62 * w.turn, 0], jaw: [w.jaw], lids: [-.12 * w.eyes] }, 9, 1); return; }
      if (a.look.square) { a.look.square = a.look.tilt = 0; a.to({ lids: [0] }, 9, 1); }
      const n = me.seed; me.fear += (dread - me.fear) * (1 - Math.exp(-dt * (dread > me.fear ? 1.4 : .25))); me.jump *= Math.exp(-dt * .42); me.scan += dt * (.38 + 1.5 * me.jump + .5 * me.fear); if (me.grab && t > me.grab) { me.grab = 0; me.take(() => stage.wagon.localToWorld(V(-.10, 2.0, 1.12)), 2.6); } const since = t - (me.shock ?? -9);
      let mood = t < me.until ? me.mood : since < .75 && me.jump > .25 ? "startled" : me.jump > .55 && since < 3.4 ? "hiding" : me.fear > .52 || me.jump > .3 ? "tense" : "rest"; const pose = seat(MOODS[mood]), quick = mood === "startled" ? 6 : mood === "hiding" ? 3.2 : 1.5, sway = stage.speed * .5;
      // they keep out of your way: when what you are looking at is past them, they lean back from it, or bend forward once it has gone by
      let clear = 0; if (you && stage.gaze.weight > .4 && mood !== "hiding" && !me.near) { stage.wagon.worldToLocal(v.copy(stage.gaze.at)); stage.wagon.worldToLocal(p.copy(you)); const b = Math.atan2(p.x - v.x, p.z - v.z), own = Math.atan2(p.x - x, p.z - SEAT.z), by = me.clear > .1 ? .16 : me.clear < -.1 ? -.10 : .05; if (p.distanceTo(v) > .95) clear = b < own + by ? clamp((b + .52 - own) / .34) : -clamp((own + .55 - b) / .42); }
      me.clear += (clear - me.clear) * (1 - Math.exp(-dt * 3.6)); const back = Math.max(0, me.clear), bent = Math.max(0, -me.clear);
      const breath = Math.sin(t * lerp(1.7, 4.6, me.fear) + n) * lerp(.012, .035, me.fear), shiver = me.fear * .010 * Math.sin(t * 43 + n) + .02 * me.jump * Math.sin(t * 51);
      // where their eyes go: to what they were told, to you while they speak, to whatever the ride is showing; or round about, for whatever is there
      let to = null; if (me.look && t < me.look.to) to = me.look.at; else if (me.talk && t > me.talk.from - .3 && t < me.talk.to + .2 && you) to = you; else if (stage.gaze.weight > .45) to = stage.gaze.at;
      if (!to) { const k = Math.floor(me.scan + n), h = Math.sin(k * 12.9898 + n) * 43758.5453, u = h - Math.floor(h), c = u < .22 && you ? 9 : (u - .5) * 3.4; if (c === 9) to = you; else { p.set(x + Math.sin(c) * 9, 1.6 + u, SEAT.z - Math.cos(c) * 9); to = stage.wagon.localToWorld(p); } }
      gaze.lerp(want.copy(to), 1 - Math.exp(-dt * (mood === "startled" ? 14 : 4.2 + 7 * me.jump))); v.copy(gaze); a.root.updateWorldMatrix(true, false); a.root.worldToLocal(v); const off = Math.atan2(v.x, v.z), turn = mood === "hiding" ? 0 : clamp(off * .42, -.85, .85); me.turn += (turn - me.turn) * (1 - Math.exp(-dt * 3));
      pose.hips = [...pose.hips]; pose.spine = [...pose.spine]; pose.head = [...pose.head]; pose.hips[1] += .004 * Math.sin(t * 8.3 + n) * sway; pose.hips[5] += .012 * Math.sin(t * 1.7 + n) * sway; pose.spine[0] += breath + shiver; pose.spine[1] += me.turn; pose.spine[2] += .015 * Math.sin(t * 1.3 + n); pose.hips[3] += .16 * bent - .30 * back; pose.spine[0] += .24 * bent - .26 * back; a.look.head = mood === "hiding" ? .12 : .82; a.look.eyes = 1;
      const m = me.talk && t > me.talk.from && t < me.talk.to ? .04 + .26 * Math.abs(Math.sin(t * 11.3)) * (.55 + .45 * Math.sin(t * 5.1 + 1)) : me.agape !== undefined && t < me.agape ? .42 : mood === "startled" ? .7 * me.jump : -.10 + .06 * me.fear + breath * .6; pose.jaw = [m];
      // a hand on something: worked out from where the shoulder has got to
      if (me.hold && t < me.hold.to) pose[me.hold.arm] = [...reaching(a, me.hold.arm, typeof me.hold.at === "function" ? me.hold.at() : me.hold.at), .35, .1, 0, 0, .75, .15, .4];
      me.back += (me.backTo - me.back) * (1 - Math.exp(-dt * 3.4)); if (me.back > .003) { const b = me.back; a.root.rotation.y = PI * (1 - b * 1.0); a.root.position.set(x + .42 * b, FLOOR + .06 * b, SEAT.z - .02 + .10 * b); pose.hips = [pose.hips[0], pose.hips[1] + .02 * b, pose.hips[2], pose.hips[3] * (1 - b) + .42 * b, pose.hips[4], pose.hips[5]]; pose.spine = [.42 * b + pose.spine[0] * (1 - b) + .05 * Math.sin(t * 7) * b, pose.spine[1] * .4, pose.spine[2]]; if (!(me.hold && t < me.hold.to)) pose.armR = [.05, .05 + .12 * Math.sin(t * 8), .93, .1, 0, 0, 0, .2, .4, .3]; pose.armL = [.30, -.5, .55, .5, 0, 0, 0, .9, .1, .5]; } else if (me.back) { me.back = 0; a.root.rotation.y = PI; a.root.position.set(x, FLOOR, SEAT.z - .02); }
      a.to(pose, quick, mood === "startled" ? .6 : .9); a.to({ jaw: pose.jaw }, 9, .9, ["jaw"]);
    },
  }));
}
const lerp = (a, b, t) => a + (b - a) * t;

export function createCompany(stage) {
  const { tractor, wagon, models, wardrobe, wood } = stage, driver = stage.actor("scarecrow", "driver"); let gone = false, round = 0, turnTo = 0;
  tractor.add(driver.root); driver.root.position.set(0, .53, -.24); driver.root.rotation.y = PI; driver.set(DRIVE); driver.twitch = 0; driver.show(true);
  let hat = null; if (models.has("hat")) { hat = new THREE.Mesh(models.geometry("hat", "near"), wardrobe.scan("hat")); hat.frustumCulled = false; const top = models.of("scarecrow").bones.find(([n]) => n === "head")[2]; driver.carry(hat, "head", new THREE.Matrix4().compose(V(top[0], top[1] + .115, top[2] + .02), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16, .3, .05)), V(1.3, 1.25, 1.3))); wood.add(hat); }
  const other = stage.voice === "f" ? "mate-m" : "mate-f", mate = models.has(other) ? createMate(stage, other, "mate") : null, mouth = V(-.62, 2.2, 1.3), you = V(); mate?.show(true);
  return {
    driver, hat, mate, mouth,
    away(v) { gone = v; driver.show(!v); }, get gone() { return gone; },
    // He looks round, slowly: 0 the road, 1 you.
    round(v) { turnTo = v; },
    speak(line, wait = 0) { const at = wagon.localToWorld(mouth.clone()); at.aboard = mouth.clone(); stage.say(`${line}-${stage.voice === "f" ? "m" : "f"}`, { at, wait, partner: true }); mate?.say(stage.time + wait, /scream|gasp|relief|whimper|yelp/.test(line) ? .7 : 1.3); },
    startled(power, at) { mate?.startle(power, at); },
    tick(dt, t, dread = .3) {
      if (mate) { you.copy(stage.camera.position); mate.tick(dt, t, { dread, you }); }
      if (gone) return; round += (turnTo - round) * (1 - Math.exp(-dt * 1.1)); const j = stage.speed * .5, steer = .06 * Math.sin(t * .8) + .03 * Math.sin(t * 2.3);
      driver.to({ hips: [0, -.1 + .006 * Math.sin(t * 9) * j, 0, .12, .5 * round, 0], spine: [.34 - .2 * round, 1.0 * round, .03 * Math.sin(t * 1.3)], head: [.12 - .1 * round + .03 * Math.sin(t * 1.7), 1.35 * round, .04 * Math.sin(t * .9) + .3 * round], armL: [.02, -.34 + steer, .82, .35, .2, 0, 0, 1.0, 0, .7], armR: [.02, -.34 - steer, .82 - .3 * round, .35, .2, 0, 0, 1.0, 0, .7] }, 2.2, .8);
    },
    after() { if (mate) { const at = mate.a.spot("jaw", V()); wagon.worldToLocal(at); mouth.copy(at); } }, dispose() {},
  };
}
