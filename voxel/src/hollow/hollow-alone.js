import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";
import { reaching } from "../ride/ride-puppet.js";
import { GRIPS } from "../ride/ride-hands.js";
import { AS_A_STAND, FOLDED } from "./hollow-caller.js";

// Your friend is taken from you.
//
// "I think that's the worst of it," they say, and they have turned round to say
// it, so it is you who can see the passage behind them: that the floor of it is
// not empty. Then their foot is caught. You have them by the hands, for a
// while. They keep hold of the lantern, so that you can see how far away they
// are; and then you cannot.
//
// After that you are by yourself, and something behind a door has their voice.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// Where you both stop. And from there, in seconds: what they hear; the lamp at the far end; they turn round, and say that; what comes along the floor, and has them; they notice; you look down, and along it, and up again; it pulls. You take hold; three times it hauls, and the second time you see the whole of it. They beg you. Your fingers give. They are gone down the passage, hold on at the corner, and do not; and their light goes out. The lamps come back as if nothing had been. You get up, and call.
export const TAKES = 2.75, TAKEN = Object.freeze({ hear: .4, lamp: 2.3, turn: 3.0, worst: 3.6, hand: 4.2, holds: 6.9, caught: 7.3, look: 9.0, along: 9.6, eyes: 10.5, yank: 11.2, mine: 11.6, grab: 12.1, haul: Object.freeze([12.9, 14.0, 15.4]), whole: 14.0, plead: 14.5, slip: 17.4, gone: 17.8, corner: 19.9, lost: 21.0, out: 21.8, up: 23.2, lamps: 24.0, hello: 25.6, go: 27.0 });
// And in the gentle house: a glove from behind the door, that does up their lace for them.
export const LACE = Object.freeze({ glove: 8.0, look: 9.0, tie: 9.3, pat: 11.6, home: 12.6, relief: 13.1, go: 14.0 });
// Where the door is that somebody is behind; and from there: a knock; what they say; the door tried; your hand, on its way to it; who it is that calls from the other end of the house; you look back, and the door is not as it was; what comes round the edge of it, and what is said then; you have the knob, and it does not want to give it you; you have it shut; you turn round; and when you can bring yourself to go on.
export const CALLS = 4.72, VOICE = Object.freeze({ knock: .6, says: 2.0, tries: 4.2, hand: 5.4, help: 7.5, open: 8.9, back: 9.6, fingers: 10.8, low: 12.9, knob: 15.0, shut: 16.4, turn: 17.6, go: 20.3 });
// From the soles of their feet to their face; how fast it goes off with them; and how far you crawl after them without noticing.
const LONG = 1.50, FAST = 3.5, AFTER = 1.25;
// It lies along the floor; and it stands over them, with a foot in either hand.
const FLAT = Object.freeze({ hips: [0, 0, 0, 0, 0, 0], spine: [-.10, 0, 0], head: [-.95, 0, .12], jaw: [.05], armL: [.12, .90, .20, .1, 0, 0, 0, .1, .6, .3], armR: [.40, .35, .30, .5, 0, 0, 0, .2, .6, .3], legL: [.04, 0, -.02, 1.1, .2, 0], legR: [.07, 0, -.05, 1.1, .3, 0], lids: [0] });
const HAUL = Object.freeze({ hips: [0, -.22, -.20, .18, 0, 0], spine: [.98, 0, .06], head: [-.50, 0, .30], jaw: [.2], legL: [.24, 0, .34, 0, .45, .3], legR: [.28, 0, -.30, 0, .55, .3], lids: [0] });
// Four fingers on the edge of a door: straight out past it, and closed on the face of it.
const PAST = [[.1, .1, .1, .12], [.02, .10, .06, .05], [0, .10, .06, .01], [.02, .10, .06, -.03], [.05, .12, .08, -.08]], ROUND = [[.35, .3, .2, .05], [1.30, .42, .22, .07], [1.34, .38, .20, .02], [1.34, .40, .22, -.03], [1.28, .46, .26, -.09]];
// Them: on their front, looking up at you.
const DOWN = Object.freeze({ hips: [0, 0, 0, 0, 0, 0], spine: [-.46, 0, 0], head: [-1.0, 0, 0], legL: [.05, 0, -.03, 1.1, .12, 0], legR: [.07, .03, -.06, 1.1, .25, .1] });

// The marks of ten fingers, all the way along the carpet.
function scratched(stage) {
  const k = createKit({ seed: 881 }); let r = 7; const n = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const [x0, z0] of [[-.20, -4.15], [.12, -4.30]]) for (let f = 0; f < 4; f++) {
    const x = (z) => x0 + (f - 1.5) * .021 * (1 + .25 * Math.sin(z * 2.1)) + .07 * Math.sin(z * 1.3 + x0 * 9) + .012 * Math.sin(z * 7 + f); let z = z0 - .05 * Math.abs(f - 1.2) - .04 * n();
    while (z > -8.75) { const long = .16 + .62 * n(), a = z, b = Math.max(-8.8, z - long), wide = .0028 + .0026 * n(); k.sheet("linen", 1, 6, (u, v) => { const q = lerp(a, b, v); return [x(q) + (u - .5) * wide * 2 * Math.sin(PI * clamp(v * .9 + .08)) ** .5, .0165, q]; }, { tone: [.62, .50, .42], per: 2, flip: true }); z = b - .03 - .20 * n(); }
  }
  return k.build((m) => stage.wardrobe.of(m), { name: "the marks of their fingers", casts: false });
}

// `it` is whoever stands in this passage as a coat stand. Gives a function for every moment of it, which says whether it still has need of you, and of it.
export function taken(s, it) {
  const { set, stage, gentle } = s, L = TAKEN, mate = s.mate, yaw = set.frame.yaw, back = yaw + PI, cam = stage.camera; if (!mate) return () => false;
  const f = mate.a, { a } = it, eye = V(), p = V(), q = V(), target = V(), palm = V(), head = V(), turns = new THREE.Euler(0, 0, 0, "YXZ"), lamp = (i) => set.lamps[i].at.clone().applyMatrix4(set.group.matrixWorld), seat = (v) => stage.seat.worldToLocal(v.clone()), way = (x, y, z) => V(x, y, z).normalize().applyAxisAngle(V(0, 1, 0), yaw), marks = scratched(stage), glove = gentle ? s.arm({ parent: set.group, side: 1, build: "m", skin: "glove", shoulder: V(-1.30, .30, -5.14), size: 1 }) : null;
  set.group.add(marks); marks.visible = false; glove?.show(false); let glow = 1, dim = 1, pace = 1; const torch = (v, seconds) => { dim = v; pace = Math.abs(v - glow) / seconds; }; let clock = 0, fell = null, ran = 0, leapt = false, from = 0, hers = null; const claw = { armL: null, armR: null };
  s.undo(() => { stage.power.torch = 1; marks.removeFromParent(); marks.traverse((o) => o.geometry?.dispose()); mate.puppet = null; if (!mate.away) { mate.putDown(null); mate.light(1); } stage.lean = null; if (s.own) s.own.hidden = false; it.tip = 0; it.hands.armL.rest = it.hands.armR.rest = null; glove?.show(false); set.dummies[2].open(0); });

  // --- them, when it is no longer their own feet that take them anywhere: where their feet are, how far over, and which way their head lies from there
  const lies = { feet: V(-.30, 0, -4.25), tip: 0, turn: .08 }, last = V();
  const lay = () => { f.root.position.copy(s.at(lies.feet.x, lies.feet.y, lies.feet.z)); f.root.rotation.set(lies.tip, yaw + lies.turn, 0, "YXZ"); f.root.updateWorldMatrix(true, false); last.copy(f.root.position); };
  const span = (feet, top) => { p.copy(top).sub(feet); lies.feet.copy(feet); lies.tip = Math.acos(clamp(p.y / p.length(), -1, 1)); lies.turn = Math.atan2(p.x, p.z); };
  // a hand of theirs, exactly there, or nearly (an arm is measured from where its shoulder was a moment ago)
  const puts = (arm, place, rest, sure = 1) => { const o = reaching(f, arm, q.copy(place).sub(s.at(lies.feet.x, lies.feet.y, lies.feet.z)).add(last)); f.to({ [arm]: [...o, ...rest] }, 9, 1, [arm]); for (let i = 0; i < 3; i++) f.add(arm, i, sure * (o[i] - f.get(arm, i))); };
  // the way they are taken: metres along this passage and round its corner; and which way that goes
  const road = (x) => { const o = stage.walk.on(set.along + x, 0); return [set.group.worldToLocal(V(o.x, o.y, o.z)), Math.atan2(o.dx, o.dz)]; };

  // Politely: it was only that their lace had come undone.
  function politely(T, t, now) {
    const G = LACE, boot = V(-.40, .09, -4.74); s.dread(.25); if (now("they stop", 0)) mate.stand(s.at(-.36, 0, -4.90), back, 1.1); if (now("hear", L.hear)) s.partner("hear"); if (now("they turn", L.turn)) mate.stand(s.at(-.36, 0, -4.90), yaw, 1); if (now("worst", L.worst)) s.partner("worst-of-it"); if (now("caught", L.caught)) { s.partner("foot-caught"); mate.watch(s.at(boot.x, boot.y, boot.z), 5.4); }
    const out = smooth(G.glove, G.look + .2, T) * smooth(G.home + .5, G.home, T), tie = smooth(G.tie, G.tie + .2, T) * smooth(G.pat, G.pat - .3, T), pat = T > G.pat && T < G.home ? Math.max(0, Math.sin((T - G.pat) * 11)) : 0; set.dummies[2].open(.42 * smooth(G.glove - .6, G.glove, T) * smooth(G.home + .9, G.home + .5, T)); if (now("door", G.glove - .6)) s.say("door-creak", { at: s.at(-.95, 1, -5.1), gain: .5 });
    glove.show(out > .01); glove.stiff = 4; glove.goal.at.set(lerp(-1.14, boot.x - .17 + .03 * Math.sin(t * 5) * tie, out), lerp(.26, .15 + .035 * Math.sin(t * 9) * tie + .05 * pat, out), lerp(-5.12, boot.z - .07 + .03 * Math.cos(t * 5) * tie, out)); glove.goal.along.set(.88, -.34, .30); glove.goal.across.set(-.2, .3, .9); glove.goal.grip = tie > .5 ? GRIPS.claw : GRIPS.loose;
    if (T < G.look - .6) s.look(T < L.turn ? s.at(0, 1.3, -8) : mate.face, .8, 1.4); else if (T < G.home + .3) { s.look(s.at(boot.x, boot.y, boot.z), .95, 1.6, .5); s.zoom(16); } for (let i = 0; i < 3; i++) if (now(`loop ${i}`, G.tie + .3 + i * .6)) s.say("cloth", { at: s.at(boot.x, boot.y, boot.z), gain: .4, rate: 1.3 }); if (now("pat", G.pat + .1)) s.say("step-carpet", { at: s.at(boot.x, boot.y, boot.z), gain: .5, rate: 1.5 }); if (now("shut", G.home + .9)) s.say("latch", { at: s.at(-.95, 1, -5.1), gain: .5 }); if (now("relief", G.relief)) { s.mine("relief", .7); mate.go(null); }
  }

  // Along the floor: a hand, a good deal of arm, and behind that, as far back as the light goes, two small brass studs.
  function creeps(T, t, now) {
    if (s.first("it lies down", true)) { it.put(s.at(.16, .11, -10.0), yaw - .05, FLAT, 1); it.tone = .62; a.settle(); } const u = clamp((T - L.hand) / (L.holds - L.hand)) * 4, n = Math.min(3, Math.floor(u)), e = T < L.hand ? 0 : n + smooth(.15, .85, u - n), reach = lerp(-6.75, -4.60, e / 4), body = lerp(-6.75, -4.60, clamp(e - .35, 0, 4) / 4), held = smooth(L.holds - .1, L.holds + .25, T);
    it.tip = PI / 2 - .02; it.at.copy(s.at(lerp(.20, .13, e / 4), .11, body - 3.30)); it.glint = .75 * smooth(L.hand + 1.5, L.look, T) * (1 - .9 * smooth(.9, 1, Math.sin(t * .9))); a.look.at = eye; a.look.head = .35; a.to(FLAT, 3, 1, ["hips", "spine", "head", "jaw", "armR", "legL", "legR"]);
    const lift = T > L.hand && T < L.holds ? Math.sin(PI * clamp(u - n)) : 0; s.reach(a, "armL", s.at(lerp(.06 + .02 * Math.sin(e * 5), -.05, held), lerp(.055 + .05 * lift, .125, held), reach + .24 * held), [.10, ...a.wrist("armL", way(-.10 - 1.1 * held, -.08, 1 - .55 * held), way(.15 + .35 * held, 1 - .5 * held, .75 * held)), lerp(.10 + .16 * lift, .88, held), lerp(.75, .30, held), lerp(.3, .6, held)], 8, 1);
    for (let i = 0; i < 4; i++) if (now(`creeps ${i}`, L.hand + .30 + i * .675)) s.say(i % 2 ? "knuckles" : "cloth", { at: s.at(.05, .05, lerp(-6.2, -4.7, i / 3)), gain: .22, rate: .8 });
  }

  return (d, dt, t) => {
    const T = clock = s.halt("taken", TAKES, gentle ? LACE.go : L.go), now = (name, when) => s.first(name, T >= when && T < when + 1.2); if (T > 900) { marks.visible = mate.away; return false; } eye.copy(cam.position);
    glow += clamp(dim - glow, -pace * dt, pace * dt); stage.power.torch = glow;
    // --- the two of you, after all that; and they go first
    if (s.first("they lead", d > -.5)) mate.go({ ahead: 1.55, side: -.30, file: false });
    if (T < 0) { s.dread(.16); s.walk(.86); if (gentle) return false; if (s.first("its place", true)) { it.show(true); it.put(s.at(-.58, 0, -8.42), yaw + .2, AS_A_STAND, FOLDED); it.tone = .5; } it.tick(); return true; }
    if (gentle) { if (T < LACE.go) politely(T, t, now); return false; } if (T > L.go) { stage.lean = null; return false; }

    // --- "Did you hear that?" At the end of the passage there is a lamp, a clock, and somebody's coat stand; and then there is no lamp
    if (now("they stop", 0)) mate.stand(s.at(-.30, 0, -4.25), back, 1.1); if (now("noise", .05)) s.say("creak", { at: s.at(-.5, .2, -8.4), gain: .7, rate: .8 }); if (now("hear", L.hear)) s.partner("hear"); if (now("the lamp", L.lamp)) { set.lamps[4].now(0, .9); s.say("gas-out", { at: lamp(4), gain: .7 }); } if (now("darker", L.turn)) { set.lamps[2].now(.55, 1.6); set.lamps[3].now(1.15, 1.6); }
    if (now("they turn", L.turn)) mate.stand(s.at(-.30, 0, -4.25), yaw + .08, 1); if (now("worst", L.worst)) s.partner("worst-of-it"); if (now("caught", L.caught)) { s.partner("foot-caught"); mate.watch(s.at(-.2, .1, -4.3), 1.7); } if (now("up again", L.eyes - .35)) { mate.watch(eye, 1.4); mate.gape(1.4); } if (T > L.caught + .5 && T < L.caught + 1.7) f.add("legL", 4, .10 * Math.sin(t * 21));
    s.dread(T < L.hand ? .22 : T < L.look ? .34 : T < L.yank ? .78 : T < L.out ? 1 : .8); if (T > L.look - .1 && T < L.yank) { s.hush(smooth(L.look - .1, L.look + .5, T)); s.hold(.4); } if (T > L.out + .2 && T < L.hello + 1) s.hush(.95);
    if (T < L.lamp + .7) it.tick(); else if (T < L.yank) { creeps(T, t, now); it.tick(); }

    // --- you: standing; on your knees; flat on your face after them; and up again. (Meanwhile the way goes on under you, and you do not see it do so.)
    const hauls = L.haul.map((h) => T - h), pulled = hauls.reduce((v, h, i) => v + [.20, .24, .26][i] * (smooth(0, .13, h) - .30 * smooth(.25, .95, h)), 0), jerk = hauls.reduce((v, h) => Math.max(v, h > 0 && h < .6 ? Math.exp(-h * 6) : 0), 0), kneel = smooth(L.yank + .15, L.grab - .05, T), dive = smooth(L.gone, L.gone + .50, T), rise = smooth(L.up, L.up + 2.3, T), here = V(lerp(.06 * kneel, 0, rise), lerp(lerp(lerp(1.58, .93, kneel) - .05 * jerk, .38, dive), 1.58, rise), lerp(-TAKES - .42 * kneel - pulled - .60 * dive, -TAKES - AFTER, rise));
    if (T > L.look - .3 && T <= L.yank) { const u = smooth(L.look - .3, L.look + .5, T) * (1 - smooth(L.eyes, L.eyes + .6, T)); stage.lean = { at: s.at(.10, 1.58 - .30 * u, -TAKES - .30 * u), yaw, weight: 1, roll: .05 * u }; }
    if (T > L.yank) { stage.lean = { at: s.at(here.x, here.y, here.z), yaw, weight: smooth(L.yank, L.yank + .2, T) * (1 - smooth(L.up + 2.4, L.up + 2.9, T)), roll: .05 * Math.sin(t * 31) * jerk + .16 * dive * (1 - rise) }; if (s.own) s.own.hidden = T < L.up + 2.2; if (!leapt && T > L.gone + .7) { leapt = true; stage.leap = AFTER; } }

    // --- it pulls
    if (T > L.yank && T < L.out) {
      const Y = T - L.yank, slip = smooth(L.slip, L.gone, T);
      if (s.first("yank", true)) {
        fell = set.group.worldToLocal(mate.lantern.position.clone()); mate.puppet = lay; f.twitch = 0; f.look.reach = 2.2; for (const i of [0, 1]) set.lamps[i].now(.20, .15); for (const i of [2, 3]) set.lamps[i].now(0, .08); stage.nerves.wide(1.2); stage.nerves.keen(1.2); s.fright(.6, { at: mate.face, left: false, act: null }); s.say("grab", { at: s.at(-.2, .1, -4.4), gain: 1.3 }); s.say("lunge", { at: s.at(0, .4, -5.2), gain: .9 }); s.partner("gasp"); torch(.8, .25); mate.light(1.35, .1); it.glint = 1;
      }
      if (now("gasp", L.yank + .18)) s.mine("gasp", 1); if (now("thud", L.yank + .34)) { s.say("fall", { at: s.at(-.2, .1, -4.2), gain: 1.3 }); s.say("thud", { at: s.at(-.2, .1, -4.2), gain: 1 }); s.rattle(.8); } if (now("lantern", L.yank + .38)) s.say("clank", { at: s.at(-.45, .1, -3.9), gain: .5, rate: 1.5 }); if (now("my leg", L.mine)) s.partner("my-leg"); if (now("hold me", L.plead)) s.partner("hold-me");
      if (now("reach", L.yank + .45)) s.act("reach", { to: () => seat(palm), far: .60, long: (L.out - L.yank + .9) / 2, shut: () => clock > L.grab && clock < L.slip + .15 }); if (now("got", L.grab)) { s.say("grab", { own: true, gain: 1.1 }); s.jerk(.5); } L.haul.forEach((h, i) => { if (now(`haul ${i}`, h)) { s.say("drag", { at: mate.face, gain: 1 }); s.say("sleeve", { own: true }); s.say("creak", { at: s.at(0, .1, -5), gain: .8, rate: 1.1 }); s.rattle(.75); s.jerk(.5); if (i !== 1) s.mine("yelp", .8); } }); if (now("slips", L.slip)) { s.say("sleeve", { own: true, gain: 1.1 }); stage.nerves.wide(1); }

      // where you have them by the hands; and after that, your hand, by itself
      palm.copy(s.at(here.x - .08, here.y - lerp(.25, .07, dive), here.z - lerp(.52, .60, dive))); const grip = smooth(L.grab - .35, L.grab, T);
      // them: down; held between the two of you, off the floor; and away, on their face, with their feet in the air
      const far = Math.max(0, T - L.gone); if (T > L.gone) { const v = FAST * smooth(0, .35, far); ran += v * dt; } if (T < L.yank + .42) { const u = clamp(Y / .42) ** 2; lies.feet.set(lerp(-.30, -.18, u), .17 * u, lerp(-4.25, -5.44, u)); lies.tip = PI / 2 * u; lies.turn = .08 * (1 - u); f.to({ hips: [0, 0, 0, 0, 0, 0], spine: [-.15, 0, 0], head: [-.35, 0, 0], jaw: [.8], legL: DOWN.legL, legR: DOWN.legR, armL: [.30, .45, .75, .3, -.5, 0, 0, .05, .8, .3], armR: [.30, .55, .70, .3, -.5, 0, 0, .05, .8, .3] }, 7, .8); }
      else {
        const up = lerp(.17, .60, smooth(L.grab + .2, L.whole, T)) + .22 * smooth(L.whole - .05, L.whole + .45, T) * smooth(L.whole + 1.5, L.whole + .9, T), near = V(here.x - .05 + .04 * Math.sin(t * 5.3), lerp(.26, lerp(.74, .66, slip), grip) - .05 * jerk, here.z - lerp(.86, .90, grip) - .30 * slip); if (T < L.gone) { from = -near.z; hers = near.clone(); }
        const x = Math.min(10.55, from + ran), high = T < L.gone ? up : lerp(.60, .50, smooth(0, .5, far)), low = T < L.gone ? near.y : lerp(hers.y, .34, smooth(0, .22, far)), flat = Math.sqrt(LONG * LONG - (high - low) ** 2);
        if (T < L.gone) head.copy(near); else { head.copy(road(x)[0]); head.x += hers.x * smooth(.5, 0, far); head.y = low; } const feet = T < L.gone ? V(near.x - .10 + .05 * Math.sin(t * 6.1), high, near.z - flat) : road(x + flat)[0].setY(high);
        // round the corner; where they have hold of the wall, for as long as that is
        const c = smooth(9.5, 10.5, x), w = Math.max(0, T - L.lost), off = Math.min(2.2, 9 * w * w); if (c > 0) { head.lerp(V(-.955 - off, .50, -9.28 - .4 * clamp(off)), c); feet.lerp(V(-2.38 - off, .36, -9.72), c); } span(feet, head);
        f.look.at = eye; f.look.head = .55; f.look.eyes = 1; const cry = T < L.plead ? .28 + .50 * Math.abs(Math.sin(t * 9.7)) * (.5 + .5 * Math.sin(t * 4.3)) : T < L.slip ? .08 + .46 * Math.abs(Math.sin(t * 11.3)) * (.55 + .45 * Math.sin(t * 5.1)) : T < L.gone ? .22 : 1, kick = T < L.whole ? 1 : .35;
        f.to({ hips: [0, 0, 0, 0, .28 * Math.sin(t * 8.3) * (T > L.gone ? 1 : .4), 0], spine: [DOWN.spine[0], .12 * Math.sin(t * 7.1), .10 * Math.sin(t * 5.7)], head: [DOWN.head[0], 0, .10 * Math.sin(t * 4.1)], legL: DOWN.legL, legR: [.09, .22 * kick * Math.max(0, Math.sin(t * 13)), -.06, 1.0, .25, .2 * kick] }, 6, .9); f.to({ jaw: [cry], lids: [-.35] }, 12, 1);
        // their hands: on yours; on the carpet, and not for long anywhere; on the corner of the wall, one finger after another
        for (const [arm, k, sgn] of [["armL", "l", 1], ["armR", "r", -1]]) {
          if (T < L.gone) { const mine = palm.clone().add(way(sgn * .05, 0, 0).multiplyScalar(.05)); mine.add(p.copy(s.at(0, 0, 0)).sub(s.at(0, 0, .28)).multiplyScalar(slip)); const floor = s.at(head.x + sgn * .24, .05, head.z + .22); const on = arm === "armR" ? smooth(L.yank + .50, L.grab, T) : smooth(L.grab + .15, L.grab + .55, T); puts(arm, floor.lerp(mine, on), [.15, -.7 * (1 - on), 0, 0, lerp(.06, lerp(.9, .35, slip), on), lerp(.7, .15, on), .5], .7); }
          else if (c < .9) { const sh = f.spot(`upperarm_${k}`, V()), at = claw[arm]; if (!at || sh.distanceTo(at) > .62) { claw[arm] = set.group.worldToLocal(sh.clone()).setY(.035); claw[arm].x += sgn * .10; claw[arm] = s.at(claw[arm].x, claw[arm].y, claw[arm].z); if (s.age % .3 < .1) s.say("claws", { at: claw[arm].clone(), gain: .5 }); } puts(arm, claw[arm], [.1, -.35, 0, 0, .55, .7, .4], .55); }
          else puts(arm, (arm === "armR" ? s.at(-.825 - .5 * off, .84, -8.98 - off) : s.at(-.845 - .5 * off, .59, -9.03 - off)), [.1, ...f.wrist(arm, way(.10, arm === "armR" ? .20 : -.05, 1), way(1, .15, -.1)), lerp(.62, .12, smooth(L.lost - .7, L.lost, T)), .25, .5], .9);
        }
      }
      // their lantern: out of their hand, and over; and when they go, it goes, by the ring of it
      const g = clamp(Y / .38), lying = V(lerp(fell.x, -.47, g), lerp(fell.y, .085, g * g) + (g < 1 ? 0 : .07 * Math.abs(Math.sin((Y - .38) * 11)) * Math.exp(-(Y - .38) * 5)), lerp(fell.z, -3.92, g) + .12 * smooth(.38, 1.5, Y)), hook = smooth(.06, .20, far); turns.set(lerp(1.48 * g, -1.40 + .22 * Math.sin(t * 19), hook), yaw + lerp(.9, .25 * Math.sin(t * 13), hook), .9 * smooth(.3, 1.5, Y) + .5 * Math.sin(t * 23) * hook); if (T > L.gone) { const h = set.group.worldToLocal(f.spot("middle_01_l", V())), dir = road(Math.min(12, from + ran))[1] - yaw; if (hook === 1) turns.y = yaw + dir + PI + .25 * Math.sin(t * 13); lying.lerp(h.setY(Math.max(.07, h.y * .6)).addScaledVector(V(Math.sin(dir), 0, Math.cos(dir)), -.36), hook); } mate.putDown(s.at(lying.x, Math.max(.07, lying.y), lying.z), turns);

      // it: up off the floor, hand over hand; the whole of it; and then it has what it came for, and goes
      const ankle = (k) => f.spot(`foot_${k}`, V()), stands = smooth(.1, 1.5, Y), tall = smooth(L.whole - .05, L.whole + .45, T) * smooth(L.whole + 1.5, L.whole + .9, T), turned = smooth(L.slip - .1, L.gone + .25, T); a.look.at = eye; it.tone = lerp(.50, 1.25, smooth(L.whole + .06, L.whole + .12, T) * smooth(L.whole + .80, L.whole + .70, T)); it.hands.armL.rest = it.hands.armR.rest = [.25, -.25, 0, 0, .95, .15, .5];
      if (T < L.gone) {
        it.tip = lerp(PI / 2 - .02, 0, stands); it.at.copy(s.at(lerp(.10, .04, stands), lerp(.11, 0, stands), lerp(-8.22, lies.feet.z - 1.12, stands))); it.yaw = yaw + lerp(-.05, 0, stands) + PI * turned; a.to({ ...(stands < .3 ? FLAT : HAUL), armL: undefined, armR: undefined, spine: stands < .3 ? FLAT.spine : [lerp(HAUL.spine[0], .34, tall), 0, HAUL.spine[2]], hips: stands < .3 ? FLAT.hips : [.05 * Math.sin(t * 3), lerp(HAUL.hips[1], -.02, tall) - .06 * jerk, HAUL.hips[2] - .22 * jerk, HAUL.hips[3], 0, 0], jaw: [T > L.whole + .12 && T < L.slip ? 1.05 : .15] }, 4, .85, ["hips", "spine", "head", "jaw", "legL", "legR"]); a.look.head = .9 * stands * (1 - turned); a.look.square = .4; a.look.tilt = .35 * Math.sin(t * 1.3);
        it.hands.armL.at = ankle("l"); it.hands.armL.t = 1; if (Y > .7) { it.hands.armR.at = ankle("r"); it.hands.armR.t = 1; }
      } else {
        const x = from + ran + LONG * .93 + .62, [at, heading] = road(Math.min(12.2, x)); if (s.first("it goes", true)) { it.tip = 0; it.letGo(); } if (x < 11.6) { it.run(dt, FAST, { heading, half: .95, low: .55 }); it.at.copy(s.at(at.x, 0, at.z)); it.glint = 0; it.hands.armL.at = ankle("l"); it.hands.armL.t = 1; } else if (it.shown) it.show(false);
      }
      if (it.shown) it.tick();
      // the second time there is light enough, for a moment, to see it by
      if (now("whole", L.whole + .06)) { set.lamps[3].now(2.0, .04); s.say("joints", { at: s.eyes(a), gain: 1.1, rate: 1.1 }); s.say("bowed", { gain: .7 }); stage.nerves.wide(1.0); s.fright(.35, { at: s.eyes(a), left: false, act: null }); } if (T > L.whole + .06 && T < L.whole + .76) { const v = .8 + .2 * Math.sin(t * 47); s.strike(() => s.at(.52, 1.55, -4.95 - pulled), [1, .74, .42], 2.1 * v, .05, .02); } if (now("dark again", L.whole + .70)) set.lamps[3].now(0, .10); if (now("flares", L.gone + 1.05)) set.lamps[4].now(1.7, .04); if (now("out too", L.gone + 1.40)) { set.lamps[4].now(0, .08); s.say("gas-out", { at: lamp(4), gain: .8 }); }
      if (now("gone", L.gone)) { const at = mate.face; at.of = f; s.say("dragged", { at, gain: 1.3 }); s.partner("scream", .15); s.mine("no-no", 1); s.jerk(.8); s.rattle(.6); torch(.03, .25); mate.light(1.9, .3); } if (now("the corner", L.corner)) { s.say("grab", { at: s.at(-.9, .7, -9.05), gain: 1.4 }); s.cease("dragged", .1); s.partner("whimper", .35); } if (now("lets go", L.lost)) { s.say("claws", { at: s.at(-.9, .7, -9.05), gain: 1.1 }); s.say("dragged", { at: s.at(-1.8, .3, -9.9), gain: 1 }); s.partner("scream"); }
    }
    // --- a door, somewhere; and it is as quiet as if they had never been
    if (now("out", L.out)) { s.cease("dragged", .05); s.cease(`scream-${stage.voice === "f" ? "m" : "f"}`, .05); s.say("door-slam", { at: s.at(-3.1, 1, -10), gain: 1.2 }); mate.light(0, .05); it.show(false); it.tip = 0; it.hands.armL.rest = it.hands.armR.rest = null; it.letGo(); marks.visible = true; } if (now("nobody", L.out + .08)) mate.lose(); if (now("torch", L.up + .4)) torch(1, 1.8); [1, 0, 3, 2, 4].forEach((l, i) => { if (now(`lit ${l}`, L.lamps + i * .38)) { set.lamps[l].now(.72, .8); s.say("gas-out", { at: lamp(l), gain: .30, rate: 1.45 }); } });
    if (now("breath", L.out + 1.0)) s.mine("whimper", .6); if (now("hello", L.hello)) s.mine("hello", .9);

    // --- what your eyes are on
    const there = T > L.yank && T < L.out ? f.spot("head", target).add(p.set(0, .03, 0)) : null;
    if (T < L.turn - .1) { s.look(s.at(-.42, 1.25, -8.4), .9, 1.1); s.zoom(12 * smooth(.6, 1.8, T) * smooth(L.lamp + .7, L.lamp + .1, T)); } else if (T < L.look) s.look(target.copy(mate.face).add(p.set(0, -.34, 0)), .92, 1.5); else if (T < L.along) { s.look(s.at(-.16, .14, -4.42), .96, 2.2, .5); s.zoom(20); } else if (T < L.eyes) { const u = smooth(L.along, L.eyes - .25, T); s.look(s.at(lerp(-.16, .13, u), lerp(.14, .22, u), lerp(-4.42, -5.9, u)), .96, 1.9, .6); s.zoom(20); } else if (T < L.yank) { s.look(mate.face, .97, 2.4, .6); s.zoom(9); s.stare(.3); }
    else if (T < L.out) { if (T > L.whole + .10 && T < L.whole + .85) { s.look(it.face(target).lerp(f.spot("head", p), .42), .97, 5, .7); s.zoom(6); } else s.look(there, .97, T < L.grab ? 3.6 : 2.6, .85); s.zoom(T > L.gone ? 42 * smooth(L.gone + .3, L.corner - .7, T) : 0); s.stare(.3); }
    else if (T < L.up + 1.6) { s.look(s.at(-.8, .55, -9.1), .95, 1.5, .5); s.zoom(42 * smooth(L.up + .4, L.out + .2, T)); } else s.look(s.at(-.3, 1.2, -8.6), .8, 1.0);
    return true;
  };
}

// Somebody knocks, from inside. `stands` puts the coat stand where it will be when you turn round.
export function called(s, it, stands) {
  const { set, stage, gentle } = s, L = VOICE, mate = s.mate, yaw = set.frame.yaw, leaf = set.dummies[2], theirs = (line) => `${line}-${stage.voice === "f" ? "m" : "f"}`, seat = (x, y, z) => stage.seat.worldToLocal(s.at(x, y, z)), door = s.at(-1.0, 1.35, -5.0), edge = new THREE.Vector3(); let clock = 0, ajar = 0;
  // where its edge is, as far as it stands open: so high up, so far out from the face of it, and so far in from the edge (the knob is .062 in)
  const brink = (y, out = 0, into = 0) => { const w = .828 - into, v = ajar * 1.5, o = out + .022; return [-.985 - Math.sin(v) * w + Math.cos(v) * o, y, -5.514 + Math.cos(v) * w + Math.sin(v) * o]; }, hand = gentle ? null : s.arm({ parent: set.group, side: -1, build: "m", skin: 2, shoulder: V(-1.80, 1.02, -5.10) }); if (hand) { hand.wild = .25; hand.stiff = 2.2; hand.show(false); }
  // one finger comes down on the wood after another; and then they do so once more, as somebody's will who is waiting
  const drums = (T, f) => { const a = L.fingers + 1.05 + .14 * f, b = L.fingers + 2.9 + .12 * f; return smooth(a, a + .16, T) * (1 - .55 * Math.sin(PI * clamp((T - b) / .24))); };
  s.undo(() => { leaf.open(0); leaf.try(0); stage.lean = null; hand?.show(false); });
  return (d, dt, t) => {
    if (gentle || !mate?.away) return false; const T = clock = s.halt("voice", CALLS, L.go), now = (name, when) => s.first(name, T >= when && T < when + 1.2); if (T > L.go) { if (T < 900) stage.lean = null; hand.show(false); return false; } if (T < L.back + .9 && it.shown) it.show(false);
    if (T < 0) { s.walk(.46); s.dread(.55); s.hush(.8); s.look(s.at(-.3, 1.0, -8.8), .7, .8); return true; }
    // you go close to it; then half a step towards who is calling; and from there you can see past the edge of it
    const to = smooth(.9, 2.2, T) * (1 - smooth(L.turn, L.turn + .9, T)), close = smooth(L.hand - .3, L.hand + .8, T) * (1 - .8 * smooth(L.help, L.help + .5, T)) + smooth(L.knob - .5, L.knob + .1, T) * (1 - smooth(L.shut + .4, L.shut + 1.2, T)) * .8, step = smooth(L.help + .1, L.help + 1.1, T) * (1 - smooth(L.turn, L.turn + .9, T)), leans = smooth(L.back + .2, L.fingers + .2, T) * (1 - .45 * smooth(L.fingers + .5, L.fingers + .75, T)) * (1 - smooth(L.turn - .2, L.turn + .6, T)), tug = T > L.knob && T < L.shut + .2 ? 1 : 0;
    stage.lean = { at: s.at(lerp(0, lerp(lerp(-.14, -.40, close), -.66, leans), to), lerp(lerp(1.58, 1.50, close), 1.40, leans), lerp(-CALLS, lerp(-4.62, lerp(-5.22, -5.06, Math.max(close, leans)), step), to)), yaw: yaw + lerp(1.25, 2.0, step * smooth(L.open + .3, L.back + .3, T)), weight: to, roll: .03 * Math.sin(t * 27) * tug }; s.dread(T < L.help ? .5 : T < L.turn ? .85 : .95); s.hush(T < L.help ? .7 : .95);
    // what is behind it says what they would say
    for (const [i, w] of [.6, .95, 1.3].entries()) if (now(`knock ${i}`, w)) { s.say("knuckles", { at: door, gain: .75, rate: .95 }); leaf.try(.5); } if (now("still", 1.5)) leaf.try(0); if (now("says", L.says)) s.say(theirs("only-me"), { at: door, gain: .95, through: 900 }); if (T > L.tries && T < L.tries + 1.1) leaf.try(.5 + .5 * Math.sin(t * 17)); if (now("tries", L.tries)) s.say("knob", { at: s.at(...brink(1.0)), gain: .55 });
    if (now("hand", L.hand)) s.act("reach", { to: () => seat(...brink(1.0, .05, .062)), far: .60, long: (L.help - L.hand + .75) / 2, shut: () => false });
    // and then they say something themselves, a long way off
    if (now("help", L.help)) { s.say(theirs("help-me"), { at: s.at(-3.0, 1.2, -10), gain: 1.2, through: 1500 }); stage.nerves.wide(1.2); } if (now("gasp", L.help + .75)) s.mine("gasp", .7); if (now("opens", L.open)) s.say("door-creak", { at: door, gain: .35, rate: .8 });
    // the door, that you left shut; you pull at it, and so does whoever that is
    const pull = smooth(L.knob + .1, L.knob + .35, T) * .55 - smooth(L.knob + .40, L.knob + .60, T) * .45 + smooth(L.knob + .75, L.knob + 1.0, T) * .55 - smooth(L.knob + 1.02, L.knob + 1.15, T) * .25; ajar = T > L.open ? .24 * smooth(L.open, L.open + 1.1, T) * (T > L.shut ? 1 - smooth(L.shut, L.shut + .10, T) : 1) * (1 - clamp(pull)) : 0; leaf.open(ajar);
    // four fingers, one after another, round the edge of it
    const out = smooth(L.fingers, L.fingers + .9, T), holds = smooth(L.fingers + 1.0, L.fingers + 1.5, T), slip = smooth(L.shut - .12, L.shut, T); if (T > L.fingers && T < L.shut + .02) { hand.show(true); const v = ajar * 1.5; hand.goal.at.set(...brink(1.25 + .03 * out, lerp(lerp(-.34, -.085, out), -.062, holds) - .24 * slip, -.016)); hand.goal.along.set(Math.cos(v), .10 * (1 - holds), Math.sin(v) - .15 * (1 - holds)); hand.goal.across.set(.1 * (1 - holds), 1, 0); hand.goal.grip = PAST.map((g, f) => { const on = f ? drums(T, f) * (1 - slip) : holds; return g.map((n, j) => lerp(n, ROUND[f][j], on)); }); } else hand.show(false); if (T > L.back && T < L.turn) s.strike(() => V(-.14, .05, -.10).applyQuaternion(stage.camera.quaternion).add(stage.camera.position), [.84, .92, 1], .36 * smooth(L.back, L.fingers, T) * smooth(L.turn, L.turn - .5, T), .05, .02); if (now("fingers", L.fingers + .2)) s.say("joints", { at: s.at(...brink(1.3)), gain: .35, rate: 1.2 }); for (let f = 1; f < 5; f++) { if (now(`down ${f}`, L.fingers + 1.19 + .14 * f)) s.say("nail", { at: s.at(...brink(1.27)), gain: .55 }); if (now(`again ${f}`, L.fingers + 3.1 + .12 * f)) s.say("nail", { at: s.at(...brink(1.27)), gain: .45, rate: 1.1 }); }
    if (now("low", L.low)) s.say(theirs("only-me"), { at: s.at(...brink(1.4)), gain: 1.1, rate: .58 }); if (now("enough", L.shut)) s.cease(theirs("only-me"), .05); if (now("the knob", L.knob - .55)) s.act("reach", { to: () => seat(...brink(1.0, .05, .062)), far: .60, long: (L.shut - L.knob + 1.3) / 2, shut: () => clock > L.knob && clock < L.shut + .5 }); if (now("pulls", L.knob + .1)) { s.say("sleeve", { own: true }); s.jerk(.25); } if (now("pulled", L.knob + .42)) { s.say("creak", { at: door, gain: .9, rate: 1.3 }); s.jerk(.35); s.mine("gasp", .8); } if (now("again", L.knob + .78)) s.say("sleeve", { own: true });
    if (now("shut", L.shut + .06)) { s.say("door-shut", { at: door, gain: 1.1 }); s.jerk(.4); s.rattle(.4); } if (T > L.shut + .35 && T < L.shut + .95) leaf.try(1.6 * Math.abs(Math.sin(t * 19))); else if (T > L.shut + .95) leaf.try(0); if (now("wants out", L.shut + .36)) s.say("pound", { at: door, gain: .6 }); if (now("stops", L.shut + 1.0)) s.cease("pound", .08);
    // behind your back, meanwhile, somebody has put their hat and coat
    if (now("stands", L.back + 1.0)) { stands(); s.say("clack", { at: s.at(.66, 1.2, -6.05), gain: .28 }); } if (it.shown) { it.a.look.at = stage.camera.position; it.tick(); } if (now("there", L.turn + .35)) { stage.nerves.wide(1.6); stage.nerves.keen(1.4); } if (now("whimper", L.turn + 1.3)) s.mine("whimper", .5); if (T > L.turn) s.hold(.3);
    if (T < .8) s.look(s.at(-.2, 1.3, -8), .8, 1); else if (T < L.help + .12) s.look(T < L.tries - .2 ? door : s.at(-.95, T < L.hand ? 1.1 : 1.02, -4.76), .96, 1.4, .5); else if (T < L.back) { s.look(s.at(-.35, 1.25, -8.9), .97, 3.0, .7); s.zoom(12 * smooth(L.help + .3, L.help + 1.2, T)); }
    else if (T < L.turn) { s.look(edge.copy(s.at(...brink(lerp(1.30, 1.18, close), .02, lerp(-.07, .02, close)))), .97, 1.9, .6); s.zoom(28 * smooth(L.back + .4, L.fingers + .6, T) * smooth(L.knob, L.knob - .6, T)); if (T > L.fingers) s.stare(.3); } else { s.look(s.at(.60, 1.35, -6.05), .97, 1.9, .6); s.zoom(8); s.stare(.3); }
    return true;
  };
}
