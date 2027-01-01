import * as THREE from "three";
import { AS_A_STAND, FOLDED, LET_DOWN, STOOPED, createCaller } from "./hollow-caller.js";

// The coat stand, once more; and this time it does not wait for the dark.
//
// The same corridor, for the last time, with every lamp alight. The door you
// shut behind you is thrown open; what comes through it has to bend double to
// do it, and then it stands up. You run. And at the end of the passage there is
// a door that will not open, and behind you, suddenly, not a sound.
//
// You are by yourself (hollow-alone.js). You call; and somebody answers, in the
// right voice, from the wrong side. Who opens the door for you in the end is
// the one you called for.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// How far in you are when you are answered, and when the door goes. Then, in seconds from there: when it is through, when it is up, and when you run. And in seconds from the door that is locked: when it goes quiet, when you look, when its hand comes, its face, when it comes for you, and when the door gives.
export const ANSWER = 2.35, BANG = 2.95, IN = .55, UP = 1.05, RUN = 1.75, SHUT = Object.freeze({ quiet: 1.5, look: 2.0, hand: 2.7, face: 4.2, now: 6.1, black: 6.95, open: 7.5 });
// And outside, if it is they who have found you: from where you stop, what they say; and then somebody knocks, on the inside of that door.
export const FOUND = Object.freeze({ says: .55, knocks: 2.5, go: 4.9 });
// Bent double, to get under the lintel.
const DOUBLE = Object.freeze({ hips: [0, -.62, -.25, .30, 0, 0], spine: [1.12, 0, 0], head: [-.9, 0, 0], jaw: [.2], armL: [.42, -.30, .74, .3, .2, 0, 0, .25, .8, .3], armR: [.36, -.42, .70, .3, .2, 0, 0, .3, .8, .3], legL: [.04, 0, .30, 0, .2, .2], legR: [.06, 0, -.26, 0, .3, .2] });

export const CHASE = {
  from: -.6, to: 16,
  play(s) {
    const { set, stage, gentle } = s, it = createCaller(stage, s.id), { a } = it, mate = s.mate, yaw = set.frame.yaw, back = yaw + PI, door = set.door, next = stage.doors.find((q) => q.at > set.along + 1), locked = next.at - set.along - .56, eye = V(), p = V(), target = V(), lit = set.lamps.map(() => true), zs = [-1.82, -1.85, -6.85, -5.2, -8.72];
    const alone = () => !!mate?.away, theirs = (line) => `${line}-${stage.voice === "f" ? "m" : "f"}`; let found = false, d0 = 0, z = 0, stuck = null, tries = 0, slaps = 0, peeks = 0; const put = (x, zz, turn, pose, size) => { if (!it.shown) it.show(true); it.put(s.at(x, 0, zz), turn, pose, size); }, here = () => set.group.worldToLocal(p.copy(it.at)).clone();
    for (const l of set.lamps) l.now(1.15); it.tone = .62; it.show(false); if (!gentle) next.hold = true; s.undo(() => { it.show(false); it.hatOn(); next.hold = false; stage.power.torch = 1; for (const l of set.lamps) l.now(1); }); s.late(() => it.after());
    it.onSlap = (at, side) => { slaps++; s.say("wall-slap", { at: at.clone(), gain: .8, rate: 1 + .06 * side }); };
    const bursts = (i) => { lit[i] = false; set.lamps[i].now(0, .06); const at = set.lamps[i].at.clone().applyMatrix4(set.group.matrixWorld); s.say("glass", { at, gain: .7, rate: 1.05 + .05 * i }); stage.sparks?.burst(at, { count: 26, speed: 2.4, wild: 1, life: .8 }); };

    // Politely: it is behind you every time you look, and nearer; and at the door it raises its hat.
    const politely = (d, dt, t) => {
      s.dread(.35); s.walk(.95); if (s.first("creak", d > BANG)) { door.force(1, 1.2); s.say("door-creak", { at: door.knob }); } const looks = [[3.4, .6], [6.3, -1.9], [8.7, -5.2]], now = looks.findLastIndex(([w]) => d > w); if (now >= 0 && s.first(`look ${now}`)) { const [w, zz] = looks[now]; put(now ? .25 : 0, zz, back, AS_A_STAND, FOLDED); if (now) s.partner(now > 1 ? "moved" : "stand-moved", .9); }
      for (let i = 0; i < 3; i++) if (s.pulse(`look ${i}`, .1, 1.5)) s.look(it.at.clone().setY(it.at.y + 1.4), .97, 1.6, .6); a.look.at = stage.camera.position;
      if (s.first("bye", d > locked - .9)) { put(-1.12, -9.92, yaw - PI / 2, LET_DOWN, FOLDED); mate?.stand(s.at(-2.30, 0, -9.38), yaw + PI / 2, 1.2); } if (s.has("bye")) { const u = s.since("bye"), T = s.halt("bye", locked - .35, 3.4); if (T > .3) s.look(it.at.clone().setY(it.at.y + 1.6), .97, 1.6, .7); a.look.head = .7; if (u > .4) a.to({ hips: [0, -.10 * smooth(.8, 1.6, u) * smooth(3, 2.2, u), 0, .30 * smooth(.8, 1.6, u) * smooth(3, 2.2, u), 0, 0] }, 1.6, 1); s.reach(a, "armR", s.at(-1.42, 1.80 + .06 * Math.sin(u * 6), -9.50 + .13 * Math.sin(u * 6)), [.3, 0, 0, 0, .1, .6, .3], 2.6, .9); if (s.first("relief", T > 1.6)) s.mine("relief", .7); }
      it.tick();
    };

    return (d, dt, t) => {
      eye.copy(stage.camera.position); if (gentle) { politely(d, dt, t); return; } const B = s.since("bang"), past = !s.has("bang") && d > BANG + 1.5; if (past) { next.hold = false; it.show(false); return; }

      // --- it is all over, by the look of it
      if (B < 0) { s.dread(.22); s.walk(.92); if (alone()) { if (s.first("over", d > .55)) s.mine("where-are-you", .8); if (s.first("here", d > ANSWER)) s.say(theirs("over-here"), { at: door.knob, gain: .8, through: 1100 }); if (d > ANSWER - .1) { s.walk(.27, 2); s.dread(.55); if (s.since("here") > .55) s.look(p.copy(door.knob).setY(door.knob.y + .45), .97, 1.9, .6); } } else if (s.first("over", d > 1.0)) { s.mine("relief", .7); s.partner("is-it-over", .9); } if (d > 2.2) s.hush(.7); if (s.first("bang", d > BANG)) { door.force(1, 9); s.say("door-slam", { at: door.knob, gain: 1.5 }); s.say("hit", { own: true, gain: .6 }); s.fright(.8, { at: door.knob, left: false }); s.out(set.lamps.map((l) => l.lamp), .22); put(0, .62, back, DOUBLE, 1); mate?.startle(1, door.knob); mate?.gape(1.2); mate?.go({ ahead: 1.75, side: -.46, file: false }); } return; }

      // --- the door behind you
      const D = stuck === null ? -1 : t - stuck; s.dread(D < 0 ? .95 : D < SHUT.quiet ? .9 : D < SHUT.now ? .8 : 1); a.look.at = eye;
      if (B < RUN && D < 0) {
        s.walk(.0); stage.way.stand = Math.min(stage.way.stand ?? Infinity, set.along + BANG + .35); if (B > .10) s.look(target.copy(it.face(p)), .98, 3.2, .85); if (s.first("behind you", B > .2)) s.partner("behind-you"); s.stare(.3); stage.nerves.wide(.6);
        // under the lintel, a hand on either side of the frame; and up, and up
        const u = smooth(.15, IN + .35, B), up = smooth(UP - .25, RUN, B); it.at.copy(s.at(0, 0, lerp(.62, -.72, u))); for (const [arm, x] of [["armL", -.46], ["armR", .46]]) { const h = it.hands[arm]; if (B > .12 && B < UP - .1) h.at ??= s.at(x, 1.50, -.12); else h.at = null; } it.size = 1; a.look.head = .9; a.to(up > .02 ? { ...STOOPED, hips: [0, lerp(-.55, -.12, up), lerp(-.2, -.08, up), .16, 0, 0], spine: [lerp(1.1, .62, up), .2 * Math.sin(t * 9) * (1 - up), 0], jaw: [lerp(.2, 1.02, smooth(.4, .9, up))] } : DOUBLE, 4.5, .75); it.glint = .9;
        if (s.first("joints", B > .3)) s.say("joints", { at: s.eyes(a), gain: 1.1, rate: 1.5 }); if (s.first("scream", B > UP + .15)) { s.say("caller-scream", { at: s.eyes(a), gain: 1.1 }); s.rattle(.5); } if (s.first("hat", B > .32)) it.hatOff(V(0, 1.2, 0).add(p.set(0, 0, 1.2).applyAxisAngle(V(0, 1, 0), yaw)));
        it.tick(); return;
      }

      // --- run
      if (D < 0) {
        const R = B - RUN; if (s.first("go", true)) { s.partner("go"); s.mine("yelp", 1); } s.run(3.05, 3); s.rattle(.10); const mine = -d; z = here().z; const gap = Math.max(0, d < 9.6 ? z - mine : 3), v = clamp(2.7 + (gap - 2.1) * 1.5, 1.6, 4.6);
        if (z > -7.6) it.run(dt, v, { heading: back, half: .95, low: .25 }); else { it.letGo(); }
        for (let i = 0; i < 5; i++) if (lit[i] && i !== 4 && z < zs[i] + .35) bursts(i);
        // over your shoulder, once and once more: it does the whole of the passage on its hands
        for (const [n, at, long] of [[0, 4.7, .62], [1, 7.4, .5]]) { if (s.first(`peek ${n}`, d > at)) peeks++; if (s.pulse(`peek ${n}`, 0, long)) { s.look(it.face(p), .97, 3.6, .6); s.stare(.2); } } if (s.first("whimper", d > 8.9)) s.mine("whimper", .9);
        if (d > locked - .12) { stuck = t; it.letGo(); }
        it.tick(); return;
      }

      // --- the door that will not open
      const at = next.knob, now = (name, when) => s.first(name, D >= when && D < when + 1.2); if (now("hands", .05)) { s.act("reach", { to: () => stage.seat.worldToLocal(at.clone()), far: .82, long: 2.0, shut: () => true }); mate?.stand(s.at(-2.70, 0, -9.42), yaw + PI / 2 + PI, 2.2); }
      if (D < SHUT.quiet + .5 && t > tries) { tries = t + (D < SHUT.quiet ? .24 + .12 * Math.abs(Math.sin(t * 7)) : .8); next.latch = 1.6; s.say(D < SHUT.quiet ? "knob" : "latch", { at, gain: D < SHUT.quiet ? 1 : .5 }); } if (now("locked", .35)) { if (alone()) s.mine("locked", 1); else s.partner("locked"); } if (D < SHUT.look) s.look(D < .9 ? at : p.copy(at).setY(at.y + .5), .9, 1.8); if (now("pound", .62)) s.say("pound", { at, gain: .8 });
      // not a sound
      if (now("quiet", SHUT.quiet)) { bursts(4); s.cease("pound", .2); it.show(false); } if (D > SHUT.quiet + .1 && D < SHUT.now) { s.hush(.97); s.hold(.4); } if (now("breath", SHUT.quiet + .35)) mate?.feel("hiding", 5);
      if (D > SHUT.look && D < SHUT.now) s.look(D < SHUT.face - .2 ? target.copy(s.at(-1.02, D < SHUT.hand ? 1.45 : 1.85, -9.05)) : it.face(target), .97, D < SHUT.hand ? .9 : 1.3, .55); if (D > SHUT.hand && D < SHUT.now) { s.zoom(26 * smooth(SHUT.hand - .3, SHUT.now - .6, D)); s.stare(.3); }
      if (D > SHUT.hand - .1 && D < SHUT.now) {
        // round the corner: its fingers, one after another; and a good deal higher up than you were looking, on its side, its face
        const h = smooth(SHUT.hand, SHUT.hand + .8, D), f = smooth(SHUT.face, SHUT.face + 1.1, D), lean = lerp(.42, 1.10, f); if (s.first("round", true)) { put(-.30, -8.10, back, { ...STOOPED, hips: [0, 0, 0, 0, 0, 0], spine: [.25, 0, 0], head: [0, 0, 0] }, 1); a.settle(); s.say("knuckles", { at: s.at(-.95, 1.9, -9.0), gain: .5 }); }
        it.at.copy(s.at(lerp(-.30, -.42, f), 0, lerp(-8.10, -8.46, f))); a.to({ spine: [lean, 0, 0], jaw: [lerp(.05, 1.0, smooth(SHUT.now - .75, SHUT.now - .1, D))], legL: [-.13, 0, .12, 0, .2, 0], legR: [-.11, 0, -.22, 0, .3, 0] }, 2.4, 1); a.look.head = .9 * f; a.look.square = .7 * f; a.look.tilt = -1.15 * f; it.glint = smooth(SHUT.face + .6, SHUT.face + 1.3, D);
        const way = (x, y, zz) => V(x, y, zz).normalize().applyAxisAngle(V(0, 1, 0), yaw); s.reach(a, "armL", s.at(lerp(-.70, -.93, h), 1.84, lerp(-8.95, -9.11, h)), [.1, ...a.wrist("armL", way(-1, .22, .30), way(-.25, .12, -1)), lerp(.05, .42, smooth(SHUT.hand + .8, SHUT.hand + 1.4, D)), .75 + .2 * Math.sin(t * 5), .4], 6, 1); if (now("its face", SHUT.face + .1)) s.say("joints", { at: s.at(-.6, 2.2, -8.8), gain: .5, rate: .8 }); it.tick(); return;
      }
      if (D >= SHUT.now) {
        const g = D - SHUT.now, u = smooth(.02, .13, g); if (s.first("it", true)) { for (const w of [0, .07]) s.say("wall-slap", { at: s.at(-1.6, 1.8, -9.4), wait: w, gain: 1.3 }); s.torch(.05, .10); it.letGo(); }
        if (D < SHUT.black) {
          if (s.first("there", g > .09)) { s.say("caller-scream", { at: s.eyes(a), gain: 1.2 }); s.say("hit", { own: true, gain: .8 }); s.fright(1, { at: it.at, burn: .5, left: false }); } const from = s.at(-.95, 1.58, -9.05).sub(eye).setY(0).normalize(), turn = Math.atan2(-from.x, -from.z), side = p.set(-from.z, 0, from.x).clone();
          it.size = 1; it.yaw = turn; it.at.copy(eye).addScaledVector(from, lerp(1.5, 1.05, u)).setY(set.frame.y ?? 0); a.look.head = 1; a.look.square = 1; a.look.tilt = -.25 + .12 * Math.sin(t * 37); a.to({ ...STOOPED, hips: [0, -.45, 0, .30, 0, 0], spine: [.95, 0, 0], jaw: [1.1] }, 14, .8); for (const [arm, x] of [["armL", 1], ["armR", -1]]) s.reach(a, arm, eye.clone().addScaledVector(side, -.30 * x).addScaledVector(from, -.12).add(V(0, .08, 0)), [.4, -1.1, 0, .2, .15, 1.1, .2], 12, .9);
          it.tick(); it.faceTo(eye.clone().addScaledVector(from, lerp(.6, .28, u)).add(V(0, .015, 0))); it.tone = 1.15; it.glint = 1.1; if (g > .05) s.look(it.face(target), .99, 7, 1); s.rattle(.9 * smooth(.7, .1, g)); s.zoom(14); stage.nerves.wide(.4); if (g > .05) s.strike(() => stage.camera.position.clone().add(V(.05, -.17, 0)), [1, .86, .66], 1.4, .05, .02); if (s.on("there", .2)) s.mine("scream"); mate?.feel("startled", 1); return;
        }
        // black. And then the door has been open all the time
        if (s.first("black", true)) { it.show(false); s.torch(0, .85); s.say("grab", { own: true }); mate?.light(0, .08); } if (D < SHUT.open) s.look(at, .95, 3.4, .5);
        // (and it is not you who has opened it: they have been looking for you as well)
        if (alone() && s.first("found", D > SHUT.open - .35)) { const o = stage.walk.on(next.at + 1.10, -.30); found = true; mate.found(V(o.x, o.y, o.z), Math.atan2(-o.dx, -o.dz)); mate.light(1.5); }
        if (s.first("gives", D > SHUT.open - .25)) { next.hold = false; next.push(6); s.say("bolt", { at }); if (found) { const hand = () => V(-.06, -.16, -.62).applyQuaternion(stage.camera.quaternion).add(stage.camera.position); s.partner("got-you", .12); mate.take(hand, 1.5); s.act("reach", { to: () => stage.seat.worldToLocal(hand()), far: .60, long: .9, shut: () => d0 > locked - .1 }); } else { s.partner("go", .15); mate?.light(1, .5); mate?.go({ ahead: 1.2 }); } } d0 = d; if (D > SHUT.open - .2 && d < locked + 3.2) s.run(2.7, 3);
        const beyond = d - locked - .56, H = found ? s.halt("found", locked + .56 + 1.65, FOUND.go) : -1; if (found) { stage.power.torch = 1 - (mate.unlit ? .30 : .62) * smooth(SHUT.open, SHUT.open + .5, D) * smooth(FOUND.knocks + .5, FOUND.knocks, H); if (D > SHUT.open && H < FOUND.knocks) { s.look(mate.face, .97, 3, .7); s.hold(H > .2 ? .3 : 0); s.zoom(8 * smooth(0, .8, H)); } if (s.first("with them", beyond > -.25)) { const o = stage.walk.on(next.at + 2.85, -.20); mate.stand(V(o.x, o.y, o.z), Math.atan2(-o.dx, -o.dz), 2.3); mate.light(1.1, 1); } if (s.first("lost", H > FOUND.says)) s.partner("lost-you"); } if (s.first("shut it", beyond > .95)) next.slam(7); if (s.first("slammed", beyond > 1.2)) s.say("door-slam", { at, gain: 1.2 }); if (s.first("knocks", found ? H > FOUND.knocks : beyond > 1.9)) { if (found) mate.startle(.6, at); s.say("pound", { at, gain: 1.2 }); next.latch = 2; mate?.go(null); } if (s.pulse("knocks", 0, 2.4)) next.latch = Math.max(next.latch, Math.sin(t * 11) > .6 ? 1.4 : 0); if (found ? H > FOUND.knocks && H < FOUND.go + .3 : beyond > .9 && beyond < 2.6) s.look(at, .8, 2); if (s.on("knocks", 2.6)) s.mine("relief", .9);
      }
    };
  },
};
