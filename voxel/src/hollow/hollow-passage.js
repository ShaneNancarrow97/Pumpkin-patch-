import * as THREE from "three";
import { GRIPS } from "../ride/ride-hands.js";
import { posed, STAND } from "../ride/ride-puppet.js";
import { guessWho } from "./hollow-clown.js";
import { createFigure } from "./hollow-figure.js";

// The long passage. You are brought through it again and again, and it is never
// quite the one you left.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// She takes a room here. Nobody has ever seen her face, for she is looking at the floor.
export const BOWED = posed(STAND, { spine: [.16, 0, 0], head: [.62, 0, .05], jaw: [.05], armL: [.10, -.96, .05, 0, .1, 0, 0, .25, .2, .3], armR: [.10, -.96, .05, 0, .1, 0, 0, .25, .2, .3] });
export const createLodger = (stage, key) => createFigure(stage, "lodger", key, { brow: [0, .035, .085], tone: .62 });

// The passage as it is found, this time round: which lamps, which pictures, where the chair is.
export function found(s, { lamps = [1, 1, 1, 1, 1], pictures = {}, chair = null } = {}) {
  const { set } = s; set.lamps.forEach((l, i) => l.now(lamps[i])); set.frames.forEach((f, i) => { const p = pictures[i] ?? {}; if (p.show) f.show(p.show); f.hang(p); }); const c = set.chair, home = [c.position.clone(), c.rotation.clone()]; if (chair) { c.position.set(...chair.at); c.rotation.set(chair.lean ?? 0, chair.turn ?? 0, chair.roll ?? 0, "YXZ"); } s.undo(() => { c.position.copy(home[0]); c.rotation.copy(home[1]); }); s.undo(() => { set.lamps.forEach((l) => l.now(1)); set.dummies.forEach((q) => { q.open(0); q.try(0); }); });
}

// ---- the first time ----------------------------------------------------------------------------------------------
// Where you stand still for her; and in seconds there: the far lamp goes; it is back, and she is not where she was; dark; she crosses; and she is in.
export const CROSS = Object.freeze({ at: 2.1, dark: 1.3, near: 2.0, again: 3.3, cross: 3.8, in: 6.3, go: 6.8 });
// Before that door: it shuts; she knocks, being well brought up; and then she does not.
export const SLAM = Object.freeze({ at: 3.95, shut: .55, knock: 2.5, pound: 5.1, quiet: 7.4, go: 8.2 });
// The next door: a crack; a hand; it waves; and shuts.
export const WAVE = Object.freeze({ at: 5.95, ajar: .3, hand: 1.2, wave: 2.0, away: 3.5, shut: 3.9, go: 4.7 });

export const PASSAGE_1 = {
  with: [found, guessWho], from: -.6, to: 99,
  play(s) {
    const { set, stage, gentle } = s, yaw = set.frame.yaw, she = createLodger(stage, s.id), [, shut, ajar] = set.dummies, guess = guessWho(s), mate = s.mate, door = s.at(-.95, 1.2, -5.1), other = s.at(.95, 1.25, -7.42), eye = V(), p = V(), lamps = set.lamps; let steps = 0;
    const glove = s.arm({ parent: set.group, side: 1, build: "m", skin: "glove", sleeve: "linen", tone: [1.35, .82, .20], band: [1.9, 1.75, 1.45], shoulder: V(1.35, 1.0, -7.62) }); glove.wild = .2; glove.stiff = 2.2;
    found(s, { pictures: { 0: { show: "lawn4" }, 1: { show: "butler" }, 2: { show: "lawn4" }, 3: { show: "chair" } }, chair: { at: [.62, 0, -10.42], turn: -.75 } }); ajar.open(.62); she.show(false); s.undo(() => { she.show(false); glove.show(false); });
    const only = (...on) => lamps.forEach((l, i) => l.now(on.includes(i) ? 1 : 0, .06)), all = (v = 1, q = .5) => lamps.forEach((l) => l.now(v, q)), shake = () => { const u = s.since("pound"); return u > 0 && u < 2.3 ? Math.sin(u * 95) * Math.abs(Math.sin(u * 9.4)) ** 6 : 0; };
    return (d, dt, t) => {
      eye.copy(stage.camera.position); s.dread(.3); s.walk(d < 9 ? .84 : .74); const T = d > 9 ? guess(d, dt, t) : -1; if (T >= 0) return;
      // Somebody at the far end, with her back to you.
      if (s.first("behind", d > -.55)) mate?.go({ ahead: -.95, side: .16 }); if (s.first("she", d > -.5)) { she.tone = .46; she.put(s.at(gentle ? .46 : .02, 0, -9.92), yaw + PI, BOWED); } const X = s.halt("cross", CROSS.at, CROSS.go);
      if (d > .3 && d < CROSS.at + .2 && X < CROSS.in) s.look(she.shown ? she.at.clone().setY(she.at.y + 1.35) : s.at(0, 1.3, -8), .9, 1.6, .4); if (s.first("shine", d > .9)) s.partner("shine");
      if (X >= 0 && X < 40) {
        s.zoom(18 * smooth(.2, 1.2, X) * smooth(CROSS.in + .3, CROSS.in - .5, X)); s.hush(.6); s.dread(.55);
        if (gentle) { if (s.first("turn", X > 1.4)) she.a.to({ head: [.2, 0, .1] }, 1.2, 1); if (X > 1.4) { she.yaw = lerp(yaw + PI, yaw, smooth(1.4, 2.8, X)); she.a.look.at = eye; she.a.look.head = .5 * smooth(2.4, 3, X); if (X > 3) she.a.to({ armR: [.42, .34, .24, .3, 0, .3 * Math.sin(t * 7), 0, .1, .4, .4] }, 2.4, .9); } if (s.first("hi", X > 3.4)) s.mine("relief", .7); she.tick(); return; }
        if (s.first("dark", X > CROSS.dark)) { lamps[4].out(.05); lamps[2].out(.05); s.say("gas-out", { at: s.at(.9, 1.7, -8.7), gain: .7 }); } if (s.first("near", X > CROSS.near)) { she.put(s.at(.10, 0, -7.35), yaw, BOWED); she.tone = .50; lamps[4].now(1, .06); lamps[2].now(1, .1); s.mine("gasp", .8); s.say("hit", { own: true, gain: .3 }); }
        if (s.first("again", X > CROSS.again)) { all(0, .05); s.torch(.12, .5); s.say("gas-out", { at: s.at(-.9, 1.7, -4), gain: .9 }); } if (s.first("cross", X > CROSS.cross)) { only(0, 1, 3); she.put(s.at(.62, 0, -5.02), yaw - PI / 2, posed(BOWED, { head: [.30, 0, .10] })); she.tone = .56; s.say("barefoot", { at: she.at.clone(), gain: .6 }); s.say("cloth", { at: she.at.clone(), gain: .6 }); }
        if (X > CROSS.cross && X < CROSS.in) { she.walk(dt, .82, yaw - PI / 2, { stride: .62, lift: .03, hunch: .16, sway: .012 }); const u = smooth(CROSS.cross + .5, CROSS.cross + 1.2, X) * smooth(CROSS.in - .5, CROSS.in - 1, X); she.a.look.at = eye; she.a.look.head = .85 * u; } if (s.first("in", X > CROSS.in)) { she.show(false); all(1, .8); }
      }
      if (gentle) { if (she.shown) she.tick(); if (d > 3) ajar.open(lerp(.62, 0, smooth(3.0, 3.8, d))); }
      if (she.shown && !gentle) she.tick();
      // The door that she went in by.
      const S = gentle ? -1 : s.halt("slam", SLAM.at, SLAM.go);
      if (S >= 0 && S < 40) {
        s.look(door, .96, S > SLAM.shut ? 7 : 1.8, .7); s.dread(.6); s.hush(S > SLAM.shut + .5 && S < SLAM.pound ? .95 : .4);
        if (S > SLAM.shut) ajar.open(.62 * (1 - clamp((S - SLAM.shut) / .11))); if (s.first("shut", S > SLAM.shut + .09)) { s.say("door-slam", { at: door, gain: 1.2 }); s.say("hit", { own: true, gain: .8 }); s.fright(.75, { at: door, left: false }); all(.25, .04); stage.sparks?.burst(s.at(-.9, 1.9, -5.1), { count: 26, speed: .7, wild: .8, life: 1.2 }); s.mine("scream", .8); } if (s.on("shut", .3)) all(1, .6);
        for (let i = 0; i < 3; i++) if (s.first(`knock ${i}`, S > SLAM.knock + i * .62)) { s.say("knock-wood", { at: door, gain: .75 }); ajar.try(.35); } if (s.on("knock 0", 1.9)) s.mine("whimper", .5);
        if (s.first("pound", S > SLAM.pound)) { s.say("pound", { at: door, gain: 1.25 }); s.fright(.65, { at: door, left: false }); s.jerk?.(.4); } const q = shake(); if (q) { ajar.try(1.6 * q); if (Math.abs(q) > .8 && s.first(`dust ${Math.floor(S * 4)}`)) stage.sparks?.burst(s.at(-.9, 2.0, -5.1 + .3 * Math.sin(S * 31)), { count: 8, speed: .5, wild: .7, life: 1 }); all(.6 + .4 * Math.sin(S * 23), .03); } if (s.first("quiet", S > SLAM.quiet)) { all(1, .4); ajar.try(0); mate?.go(null); }
        if (!q && S > SLAM.knock) ajar.try(.35 * Math.exp(-9 * ((S - SLAM.knock) % .62)));
      }
      if (S > 100 && d < SLAM.at + 1.1 && !s.has("wave ajar")) { s.look(door, .7, 1.6); if (s.first("try", d > SLAM.at + .55)) { s.say("knob", { at: door, gain: .6 }); s.mine("gasp", .5); } }
      // And the next one: a white glove round the edge of it, that seems to know you.
      const W = s.halt("wave", WAVE.at, gentle ? 3.4 : WAVE.go);
      if (W >= 0 && W < 40) {
        s.look(other, .95, 1.7, .5); s.dread(.45); s.zoom(12 * smooth(.2, 1.2, W)); if (s.first("wave ajar", W > WAVE.ajar)) s.say("door-creak", { at: other, gain: .8, rate: 1.2 }); shut.open(.17 * smooth(WAVE.ajar, WAVE.hand, W) * (1 - clamp((W - WAVE.shut) / .10)));
        const u = smooth(WAVE.hand, WAVE.hand + .8, W) * smooth(WAVE.shut - .02, WAVE.away, W), f = W - WAVE.wave; if (s.first("glove", W > WAVE.hand)) { glove.show(true); s.say("cloth", { at: other, gain: .5 }); s.mine("gasp", .5); } glove.goal.at.set(lerp(1.20, .985, u), 1.30, lerp(-7.70, -7.50, u)); glove.goal.along.set(-.55, .12 + .35 * Math.max(0, Math.sin(f * 11)) * (f > 0 ? 1 : 0), .82); glove.goal.across.set(-.15, 1, 0); glove.goal.grip = f > 0 && Math.sin(f * 11) > 0 ? GRIPS.splay : GRIPS.edge; if (s.first("giggle", W > WAVE.wave + .3)) s.say("giggle", { at: other, gain: .55 });
        if (s.first("shut again", W > WAVE.shut + .1)) { s.say(gentle ? "door-shut" : "door-slam", { at: other, gain: .7 }); glove.show(false); if (!gentle) s.fright(.3, { at: other, left: false }); }
      }
      // His shoes, behind you: one step after yours, every time; and one more when you stop.
      if (d > 6.9 && d < 9.2 && !gentle) { const n = Math.floor(stage.stride * 2); if (n !== steps) { steps = n; s.say("squeak", { at: s.at(.1, .1, -d + 2.6), gain: .42, wait: .24 }); } } const Q = gentle ? -1 : s.halt("squeak", 8.35, 2.7); if (Q >= 0 && Q < 40) { if (s.first("one more", Q > .75)) s.say("squeak", { at: s.at(.1, .1, -6.4), gain: .8 }); if (Q > 1.15 && Q < 2.5) s.look(s.at(.05, 1.4, -4.5), .9, 2.6, .7); if (s.first("nobody", Q > 1.7)) s.mine("whimper", .4); s.hush(.9); s.dread(.6); }
    };
  },
};
