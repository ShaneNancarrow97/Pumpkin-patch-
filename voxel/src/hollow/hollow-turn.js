import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";
import { posed, reaching, STAND } from "../ride/ride-puppet.js";
import { HELD, HUNG, stroll } from "./hollow-company.js";
import { createDouble, createLantern, FREE, LIT } from "./hollow-double.js";
import { parade } from "./hollow-parade.js";
import { found } from "./hollow-passage.js";

// The passage, once more. This time the pictures hang on their heads, there is
// a chair on the ceiling, and up there, one on either side of the door that you
// have just come in by, there are two people, who keep quite still.
//
// Then the house turns over. You are on the ceiling now, the door opens, and
// two people come in by it, along the floor, over your heads. They stop. They
// say what you said. It is all to the second, and it is all the other way up:
// whoever plays it twice, and looks round as soon as they are in, will see
// themselves standing there, waiting for it. And whoever looks straight on, past
// their friend, to where it turns the corner, will see who is looking back.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const H = 2.95, W = .95;
// Where you stop, metres past the threshold; where there is a breath, above you; and where they stand, up there: you in the one corner, your friend in the other, behind the open door.
export const HERE = 1.12, BREATH = .12, CORNER = Object.freeze([-.72, -.28]), BEHIND = Object.freeze([.80, -.44]);
// What happens twice. In seconds from where you stop: your friend goes by; turns; has you two not been here before?; the door shuts itself; something knocks, up behind you; they see it; you are not to look up; the lamps; you turn round; there is a wet print; they go up the wall; there are shoes in them; down from the shoes; it has a hand over its face; you are looking at it; it takes the hand away; and it is you; it has a torch too; you scream; and dark.
export const LOOP = Object.freeze({ pass: -.2, turns: 2.5, here: 3.0, shut: 3.8, knock: 5.2, sees: 5.5, dont: 6.7, lamps: Object.freeze([7.8, 8.3, 8.8, 9.4, 10.0]), round: 10.7, print: 11.3, up: 12.3, shoes: 14.9, down: 16.1, cover: 16.5, face: 17.6, open: 18.7, own: 19.2, lit: 19.9, scream: 20.0, dark: 21.0 });
// And between the two: there is light, and nobody; the house gives a groan; over it goes; you are on the ceiling; the door; you reach for it; it is turned from the other side; hide; your lights are out; and then you come in. How long you lie there afterwards, and who is asked what.
export const ROLL = Object.freeze({ light: 22.2, lost: 23.1, groans: 24.6, starts: 25.0, lurches: Object.freeze([2.41, 3.40, 4.22, 4.96, 6.09]), rolled: 32.8, ceiling: 33.3, door: 35.2, reach: 37.4, turned: 38.3, hide: 39.2, out: 40.2, again: 44.8 });
export const FALL = Object.freeze({ falls: .25, lands: .95, light: 1.9, you: 3.0, up: 4.0, go: 6.4 });
// The third time, from the far end of it: how far along you hear the latch, and where you look round; and then, by the clock of those two: you know who they are; and you do not stay for the rest.
export const BACK = Object.freeze({ hears: 7.15, at: 7.9, us: 4.85, off: 6.1, you: Object.freeze([-.40, -7.9]), them: Object.freeze([.14, -7.66]) });
// The gentle house: they wave, as anybody would; they go for a walk on the ceiling; it goes over as a boat does; and the next time it is you that waves from up there.
export const GENTLY = Object.freeze({ us: 6.2, round: 6.5, waves: 7.5, you: 8.8, off: 10.8, tune: 12.2, over: Object.freeze([13.6, 21.2]), ceiling: 21.8, aside: 23.2, again: 28.2, up: 5.0, on: 8.8, back: Object.freeze([38.4, 44.2]), go: 45 });
// What you find, one after another, with the torch: on the boards, up the wall, and over on to the ceiling.
const TURNS = [.14, -2.14], TRAIL = [[-.66, .01, -1.52], [-W, .34, -1.44], [-W, 1.02, -1.38], [-W, 1.72, -1.30], [-W, 2.44, -1.22], [-.78, H, -1.02], [CORNER[0], H - .04, CORNER[1] - .02]];

// How they stand: with their backs to the wall, as flat as they will go; your friend with the lantern hanging.
const PRESSED = posed(LIT, { hips: [0, 0, -.02, -.02, 0, 0], spine: [-.04, 0, 0], armR: [.02, -.70, .36, .30, .10, 0, .2, 1.35, -.1, .9], armL: [.14, -.96, -.06, 0, -.4, 0, .2, .10, .35, .3] }), FLAT = posed(PRESSED, { armR: HUNG, armL: [.08, -.97, .02, 0, 0, 0, 0, .25, .1, .3] });

// Wet shoes: a sole and a heel each. `at` where, `along` the way the toes point, `out` the way off what it is on.
function treads(stage, parent) {
  const k = createKit({ seed: 771 }), put = (at, along, out, side, size = 1, tone = .05) => { const a = V(...along).normalize(), n = V(...out), c = V().copy(a).cross(n).multiplyScalar(1), o = V(...at).addScaledVector(c, side * .075); for (const [from, to, wide] of [[-.5, -.19, .060], [-.13, .5, .080]]) k.sheet("enamel", 7, 7, (u, v) => { const t = lerp(from, to, v), e = Math.sin(PI * clamp(v * .96 + .02)) ** .32 * (from > -.2 ? lerp(.82, 1, Math.sin(v * 2.4)) : 1), x = (u - .5) * wide * e * size; return o.clone().addScaledVector(a, t * .27 * size).addScaledVector(c, x).addScaledVector(n, .0015 * Math.sin(u * PI)).toArray(); }, { tone: [tone, tone * .9, tone * .8] }); };
  const walk = (list, size) => list.forEach(([at, along, out], i) => put(at, along, out, i % 2 ? 1 : -1, size, .03 + .05 * ((i * 7) % 5) / 5)), floor = [0, 1, 0], wall = [1, 0, 0], above = [0, -1, 0], x = -W + .027, z = -W + .006;
  // yours: to the wall, up it, and along to the corner
  walk([[[-.60, .004, -1.56], [-1, 0, .25], floor], [[-.80, .004, -1.50], [-1, 0, .2], floor], [[x, .36, -1.45], [0, 1, .08], wall], [[x, .68, -1.42], [0, 1, .1], wall], [[z, 1.12, -1.37], [0, 1, .1], wall], [[z, 1.50, -1.33], [0, 1, .12], wall], [[z, 1.88, -1.28], [0, 1, .15], wall], [[z, 2.17, -1.25], [0, 1, .2], wall], [[z, 2.53, -1.20], [.1, 1, .3], wall], [[-.72, H - .006, -1.08], [.5, 0, 1], above], [[-.66, H - .006, -.82], [.05, 0, 1], above]], .98);
  // your friend's: farther along, and all the way across
  walk([[[-.62, .004, -2.50], [-1, 0, .1], floor], [[x, .30, -2.44], [0, 1, .05], wall], [[x, .66, -2.42], [0, 1, .05], wall], [[z, 1.06, -2.38], [0, 1, .1], wall], [[z, 1.46, -2.35], [0, 1, .1], wall], [[z, 1.88, -2.32], [0, 1, .1], wall], [[z, 2.16, -2.28], [0, 1, .1], wall], [[z, 2.54, -2.24], [0, 1, .2], wall], [[-.66, H - .006, -2.08], [.8, 0, .9], above], [[-.34, H - .006, -1.78], [.7, 0, 1], above], [[.0, H - .006, -1.44], [.7, 0, 1], above], [[.34, H - .006, -1.08], [.7, 0, 1], above], [[.62, H - .006, -.76], [.5, 0, 1], above]], 1.06);
  const m = k.build((n) => stage.wardrobe.of(n), { name: "wet prints", casts: false }); m.visible = false; parent.add(m); return m;
}

export const PASSAGE_3 = {
  with: [found, parade], from: -.6, to: 99,
  play(s) {
    const { set, stage, gentle, mate } = s, yaw = set.frame.yaw, on = yaw + PI, L = LOOP, R = ROLL, other = stage.voice === "f" ? "mate-m" : "mate-f", lamps = set.lamps, door = set.door, place = (x, y, z) => s.at(x, y, z), within = (x, y, z) => set.group.localToWorld(V(x, y, z)), lampAt = (i) => lamps[i].at.clone().applyMatrix4(set.group.matrixWorld);
    // you two, as the house has you: in it, and not in the world. And you two, as it has had you before, or will
    const twos = (name) => [createDouble(stage, `${s.id}${name}`, { parent: set.group }), stage.models.has(other) ? createDouble(stage, `${s.id}${name} friend`, { who: other, torch: false, parent: set.group }) : null, createLantern(stage, `the other lantern${name}`, set.group)], [twin, pal, theirs] = twos(""), [later, friend, last] = twos(" again"), all = [twin, pal, later, friend].filter(Boolean);
    const march = s.bought("spectral-parade") ? parade(s) : null;
    const prints = (stage.spare ??= new Map()).get("wet prints") ?? treads(stage, set.group); stage.spare.set("wet prints", prints);
    const eye = V(), p = V(), q = V(), g = V(), c = V(); let T_ = 0, angle = 0, spin = 0, tilt = 0, palm = [0, 1, 0];
    const his = (line) => `${line}-${stage.voice === "f" ? "m" : "f"}`, away = (list = [twin, pal], light = theirs) => { for (const o of list) if (o) { o.show(false); o.over = false; } light.show(false); };
    const rolled = (v) => { angle = v; stage.turn(v, v ? Math.min(H / 2 / Math.max(.01, Math.abs(Math.cos(v))), W / Math.max(.01, Math.abs(Math.sin(v)))) : H / 2); };
    s.undo(() => { rolled(0); spin = 0; away(); away([later, friend], last); for (const o of all) o.a.fall = 1; prints.visible = false; stage.lean = null; stage.power.torch = 1; stage.mood.sky = 1; stage.crouch = 0; mate?.light(1); mate?.lower(false); if (mate) mate.still = null; for (const l of lamps) l.now(1); });
    s.late(() => { for (const o of all) o.after(); if (pal) theirs.hang(pal.a, "r", pal.over); if (friend) last.hang(friend.a, "r", friend.over); });

    // Where the torch is, and the eyes, from the first print to the last; in the house's own measure.
    const trail = (K, out) => { const n = TRAIL.length - 1, u = clamp((K - L.up) / (L.shoes - L.up)) * n, i = Math.min(n - 1, Math.floor(u)), a = TRAIL[i], b = TRAIL[i + 1], t = smooth(0, 1, u - i); out.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)); const d = smooth(L.down, L.face, K); if (d > 0) out.lerp(c.set(CORNER[0] + .09, H - twin.a.info.bones.find(([m]) => m === "head")[2][1] - .06, CORNER[1] - .10), d); return out; };
    // How they stand up there, and where they look: at you. `K` is the clock that every time goes by; `hand` what the left one is doing, if it is not hanging.
    const waiting = (K, o = twin, f = pal, whom = eye, hand = null) => {
      const cover = K > L.cover && K < L.open, own = smooth(L.own, L.lit, K), jump = K > L.scream ? smooth(L.scream, L.scream + .16, K) : 0; o.over = true; o.a.look.at = o.gaze; o.gaze.copy(whom); o.a.look.head = .9;
      o.rest(p.set(CORNER[0], H, CORNER[1]), lerp(PI * .94, 2.45, hand ? 1 : smooth(L.round, L.up, K)), { ...PRESSED, hips: [0, 0, -.02 + .17 * jump, .10 * jump, 0, 0], spine: [-.04 + .34 * jump, 0, 0], armR: K > L.lit - .25 ? [.02, .02, .62, .5, .2, 0, .1, 1.35, -.1, .9] : PRESSED.armR, armL: hand ?? PRESSED.armL, jaw: [K > L.scream ? 1.05 : .10 + .35 * own], head: [cover ? .12 : 0, 0, 0] }, K > L.lit - .25 ? 8 : 3.4); if (cover) shield(o.a);
      if (K > L.lit) { o.aim.copy(eye).sub(o.torch?.position ?? o.at); o.shine = smooth(L.lit, L.lit + .07, K); } else { o.aim.copy(o.a.facing("spine_03", q)).multiplyScalar(.5); q.set(0, -1, 0); o.aim.addScaledVector(q, .8); o.shine = 0; }
      if (f) { f.over = true; f.gaze.copy(whom); f.a.look.at = f.gaze; f.rest(p.set(BEHIND[0], H, BEHIND[1]), hand ? -2.27 : -PI / 2, hand ? { ...FLAT, armL: hand } : FLAT, 3); const l = f === pal ? theirs : last; l.level = gentle ? .8 : 0; l.show(true); }
    };
    // A hand before the face: flat over the eyes, from the left, the fingers a little apart.
    const shield = (a) => { const up = V(0, 1, 0).transformDirection(a.root.matrixWorld), front = a.facing("head", V()), left = up.clone().cross(front), at = a.spot("head", V()).addScaledVector(front, .155).addScaledVector(up, .012).addScaledVector(left, .085); a.to({ armL: [...reaching(a, "armL", at), .55, ...a.wrist("armL", left.clone().multiplyScalar(-1).addScaledVector(up, .30), front), .14, .5, .4] }, 5, .95); };
    const now = (T, which = "") => (name, when) => s.first(which + name, T >= when && T < when + 1.2);
    // Off they go, down the middle of it and round the corner; and that is the last of them.
    const strolls = (dt, v, ...list) => { for (const o of list) { if (!o?.shown) continue; if (o.at.z > -9.45) c.set(-.42, 0, o.at.z - 1.1); else c.set(-4, 0, o.at.z); const way = Math.atan2(c.x - o.at.x, c.z - o.at.z) - o.yaw; o.walk(dt, v, o.yaw + clamp(Math.atan2(Math.sin(way), Math.cos(way)), -4 * dt, 4 * dt)); o.a.look.at = o.gaze; o.gaze.copy(within(o.at.x + 3 * Math.sin(o.yaw), o.over ? H - 1.4 : 1.5, o.at.z + 3 * Math.cos(o.yaw))); o.aim.copy(o.a.facing("spine_03", q)); if (o === pal || o === friend) o.a.to({ armR: HELD, armL: FREE }, 3, .95); if (o.at.x < -1.7) { o.show(false); if (o === pal) theirs.show(false); if (o === friend) last.show(false); } } };
    // At the very end of it, past your friend's shoulder, and only for as long as it takes those two to understand what they are looking at: somebody with a light, who has looked round.
    const beyond = (K, dt, at) => {
      const B = BACK, far = within(B.them[0], 1.5, B.them[1]); if (at("beyond", K)) { later.put(V(B.you[0], 0, B.you[1]), 0, LIT); friend?.put(V(B.them[0], 0, B.them[1]), 0, { ...LIT, armR: HELD }); last.level = .8; last.show(!!friend); } if (!later.shown && !friend?.shown) return;
      if (K < B.off) { for (const o of [later, friend]) if (o) { o.a.look.at = o.gaze; o.gaze.copy(eye); o.still(); } friend?.a.to({ armR: HELD, armL: FREE }, 3, .95); later.aim.copy(eye).sub(later.torch?.position ?? far).normalize(); later.shine = .022; } else { later.shine = 0; strolls(dt, 2.7, friend, later); for (const [i, when] of [0, .28, .55, .84, 1.12].entries()) if (at(`off ${i}`, B.off + when)) s.say("step-boards", { at: within(-.5, 0, -8.6), gain: .45, through: 1400 }); }
      if (at("whose", B.us)) s.say(his("thats-us"), { at: far, gain: .55, through: 850 }); if (at("whoever", B.off - .3)) s.say(his("come-on"), { at: far, gain: .45, through: 850 });
    };
    // The lamps go, one after another, towards whoever is standing there.
    const darkens = (K, name, at) => [4, 2, 3, 1, 0].forEach((i, n) => { if (at(`${name} ${n}`, L.lamps[n])) { lamps[i].now(0, .10); s.say("gas-out", { at: lampAt(i), gain: .55 + .12 * n }); } });

    return (d, dt, t) => {
      eye.copy(stage.camera.position); for (const o of all) o.a.fall = (o.over ? -1 : 1) * Math.cos(angle);   // (hair hangs to where their feet are)
      if (s.first("hung", true)) { found(s, { pictures: { 0: { show: "lawn1", roll: PI }, 1: { show: "caller", roll: PI }, 2: { show: "lawn5", roll: PI - .04 }, 3: { show: "chair", roll: PI } }, chair: { at: [.60, H, -3.35], turn: -.5, roll: PI }, lamps: [.9, .9, 1, 1, 1] }); set.dummies.forEach((o) => { o.open(0); o.try(0); }); prints.visible = true; twin.show(true); pal?.show(true); waiting(-9); twin.put(twin.at.clone(), twin.yaw, PRESSED); pal?.put(pal.at.clone(), pal.yaw, FLAT); }
      const ends = gentle ? GENTLY.go : R.again + L.dark + FALL.go, T = s.halt("here", HERE, (v) => v > ends), K = T < 0 ? (d - HERE) / .8 : T, at = now(T); s.dread(.3 + .3 * smooth(0, 1, d)); if (T > ends) return after(d, dt, t);
      if (T < 0) s.walk(.80); if (gentle) return softly(K, T, d, dt, t, at); if (T < L.dark + .1) return first(K, T, d, dt, t, at); if (T < R.again - 3.5) return turning(T, dt, t, at); if (T < R.again + L.dark) return second(T - R.again, T, dt, t, at); return falls(T - R.again - L.dark, dt, t);
    };

    // Your friend goes by, on the side where there is nothing; looks at what there is to look at; and turns round to you. And the door has shut.
    function opening(K, T, d, at) {
      if (s.first("behind", d > -.55)) mate?.go({ ahead: -.98, side: .14, file: false }); if (s.first("by", T > .05)) mate?.stand(place(.50, 0, -1.25), on, 1.35); if (s.first("before you", T > 1.15)) mate?.stand(place(TURNS[0], 0, TURNS[1]), yaw, 1.05); if (at("looks at it", 1.0)) mate?.watch(place(.60, 2.2, -3.35), 1.5);
      if (K < L.turns) s.look(place(d < .2 ? .75 : .32, 2.0, -3.9), .9, 1.3, .3); else if (K < (gentle ? GENTLY.round : L.round)) { s.look(mate?.face ?? place(0, 1.5, -2), .97, 1.5, .6); stage.power.torch = lerp(1, .30, smooth(L.turns, L.turns + .8, K)); }
      if (at("before", L.here)) s.partner("been-here"); if (at("shuts", L.shut)) { door.force(0, 1.15); s.say("door-creak", { at: door.knob, gain: .55 }); } if (at("shut", L.shut + 1.15)) s.say("latch", { at: door.knob, gain: .8 });
    }
    // ---- the first time: from below
    function first(K, T, d, dt, t, at) {
      waiting(K); beyond(K, dt, now(K, "first ")); opening(K, T, d, at); s.hush(K < L.sees ? .3 : .85); if (K > L.sees) s.dread(.55 + .4 * smooth(L.round, L.face, K)); if (K > L.turns && K < L.round) s.zoom(11 * smooth(L.here, L.dont, K));
      if (s.first("held", d > BREATH)) s.say("gap-breath", { at: within(CORNER[0], 1.5, CORNER[1]), gain: .34, rate: .9 });   // (it is you that breathes there)
      if (at("knock", L.knock)) s.say("knock-wood", { at: within(CORNER[0], 2.3, -.15), gain: .75 }); if (at("sees", L.sees)) { mate?.watch(twin.face(V()), 9); mate?.feel("tense", 9); mate?.startle(.28); } if (at("gasp", L.sees + .5)) s.partner("gasp"); if (at("don't", L.dont)) s.partner("dont-look-up");
      darkens(K, "lamp", at); if (at("lower", L.lamps[4])) mate?.light(.55, .6);
      // round you go: and there is a print; and where it is going
      if (K > L.round) {
        const u = smooth(L.round, L.round + 1.5, K), near = smooth(L.shoes - 1.2, L.face, K); stage.lean = { at: place(lerp(0, -.37, near), 1.58 - .02 * near, lerp(-HERE, -.73, near)), yaw: yaw + lerp(1.35, 1.95, smooth(L.up + 1, L.shoes, K)), weight: u, roll: 0 }; stage.power.torch = lerp(.30, .8, smooth(L.round, L.round + .8, K)) * (K > L.face - .6 ? lerp(1, .55, smooth(L.face - .6, L.face + .2, K)) : 1);
        s.look(trail(K, g).clone().applyMatrix4(set.group.matrixWorld), .98, K < L.up ? 1.25 : 1.7, .85); s.zoom(6 * smooth(L.print, L.up, K) + 8 * smooth(L.face, L.open, K)); stage.nerves.keen?.(.4);
        if (at("a print", L.print)) s.say("drip", { at: place(-.7, .1, -1.5), gain: .9 }); if (at("another", L.up + 1.1)) s.say("drip", { at: place(-.9, 1.6, -1.3), gain: .8, rate: 1.1 }); if (at("breathes", L.shoes - .4)) s.say("gap-breath", { at: within(CORNER[0], 1.5, CORNER[1]), gain: .9, rate: .86 }); if (at("shoes", L.shoes)) { s.mine("gasp", .55); s.hold(3.4); stage.nerves.wide(9); } if (at("creak", L.down + .5)) s.say("groan", { at: within(CORNER[0], H, CORNER[1]), gain: .5 });
        if (at("own", L.own)) s.mine("whimper", .5); if (K > L.face) s.rattle(.10 * smooth(L.own, L.lit, K));
      }
      if (at("click", L.lit)) s.say("click", { at: twin.face(V()), gain: 1.3 }); if (at("scream", L.scream)) screams(twin, .75);
    }
    // It is one scream, out of two mouths. (And, the other time, it is you that is in the corner.)
    function screams(o, power) { const f = o.face(V()); stage.nerves.wide(1.4); s.say("hit", { own: true, gain: 1.15 }); s.say("bowed", { own: true, gain: .85 }); s.say(stage.voice === "f" ? "scream-f" : "scream-m", { at: f, gain: 1.15, rate: .94 }); s.mine("scream", 1); s.fright(power, { at: f, left: false }); mate?.startle(1, f); s.partner("scream", .2); }

    // ---- over it goes
    function turning(T, dt, t, at) {
      const u = T - R.starts;
      if (T < R.light) { stage.power.torch = 0; stage.mood.sky = .05; stage.lean = null; if (at("dark", L.dark)) { s.say("click", { own: true, gain: .8 }); mate?.light(0, .05); away(); mate?.stand(place(0, 0, -3.2), on, 2.4); } return; }
      // light: and there is nobody in the corner. There is nothing but shoe prints
      if (at("light", R.light)) { mate?.light(1, .4); lamps.forEach((l, i) => l.now(1, .5 + .2 * i)); s.say("puff", { at: lampAt(0), gain: .6 }); stage.nerves.wide(3); } const f = T - R.light; stage.power.torch = f < .07 ? 1 : f < .16 ? .1 : f < .22 ? .8 : f < .34 ? .15 : 1; stage.mood.sky = smooth(0, 1, f);
      const looks = 1 - smooth(R.lost + .6, R.groans + .1, T); if (looks > .01) { stage.lean = { at: place(-.05, 1.58, -HERE), yaw: yaw + 1.9, weight: looks, roll: 0 }; s.look(place(CORNER[0], lerp(1.5, 2.9, smooth(.2, 1.2, f)), CORNER[1]), .95, 2, .6); }
      if (at("lost", R.lost)) s.partner("lost-it"); if (at("groans", R.groans)) { s.say("groan", { at: place(0, 1.5, -6), gain: 1.3, rate: .8 }); mate?.startle(.4); }
      if (T > R.starts) {
        if (at("turns", R.starts)) s.say("house-turns", { own: true, gain: 1.2, take: 0 }); if (mate) { tilt += (clamp(spin / 1.3, -1, 1) - tilt) * (1 - Math.exp(-dt * 5)); mate.still = u > 1.9 && u < 8.0 ? keeps(t, mate.side < 0) : null; mate.a.look.at?.copy(u < 5 ? place(.6 * Math.sin(t * .9), 1.9, -7) : eye); }
        // (whoever has asked for stillness is spared the sight of it: the lamps go, and when they come back it has been done)
        if (stage.steady) { const dark = smooth(.6, 1.0, u) * (1 - smooth(6.9, 7.4, u)); stage.power.torch = 1 - dark; stage.mood.sky = 1 - .95 * dark; for (const l of lamps) l.now(1 - dark); mate?.light(1 - dark); if (u > 2) angle = PI; }
        else if (u < 7.9) { const to = PI * R.lurches.filter((b) => u > b - .10).length / 5 + .05 * smooth(.2, 2.3, u) * (u < 2.3 ? 1 : 0), w = 4.1, n = Math.max(1, Math.ceil(dt * 60)), h = dt / n; for (let i = 0; i < n; i++) { spin += ((to - angle) * w * w - 2 * .62 * w * spin) * h; angle += spin * h; } } else angle = PI;
        R.lurches.forEach((b, i) => { if (at(`lurch ${i}`, R.starts + b - .05)) { s.say("thud", { at: place(0, 1, -5), gain: .8 }); s.say(["creak", "groan", "chair", "creak", "groan"][i], { at: place([-.9, .9, .3, -.9, .5][i], 2.2, -3 - i), gain: .9, rate: .8 }); s.fright(.24, { act: "startle", left: true }); mate?.startle(.5); stage.smoke.puff(place(0, 2.6, -3.5 - i * .6), { way: V(0, -.3, 0), size: .35, grow: .5, thick: .25, life: 2.6 }); } });
        if (u < 7.9) { s.rattle(.05 + .10 * clamp(Math.abs(spin) / 1.5)); s.look(place(0, 1.5, -8.5), .9, 1.1, .2); stage.lens = Math.max(stage.lens, 9 * smooth(1.8, 2.6, u) * (1 - smooth(6.6, 7.9, u))); stage.tread = .45 * smooth(2.2, 2.6, u) * (1 - smooth(6.3, 6.9, u)); stage.lean = { at: place(.07 * clamp(spin / 1.2, -1, 1), 1.58 - .05 * clamp(Math.abs(spin)), -HERE), yaw, weight: 1, roll: -.085 * clamp(spin / 1.4, -1, 1) }; if (at("hold", R.starts + 3.0)) s.partner("dont-let-go"); } else stage.lean = null;
      }
      rolled(angle);
      if (T < R.rolled) return;
      // a look at what you are standing on; and up, to where the carpet is
      if (T < R.door) s.look(T < R.ceiling + .9 ? place(-.05, .1, -2.1) : place(0, 2.9, -3.6), .9, 1.4, .4); if (at("ceiling", R.ceiling)) s.partner("on-ceiling"); if (at("breath", R.ceiling + 1.3)) s.mine("gasp", .4);
      if (mate) mate.still = null;
      if (T > R.door) {
        const w = smooth(R.door, R.door + .9, T), aside = smooth(R.door + .1, R.door + 1.2, T), back = smooth(R.hide + .25, R.out + .5, T), knob = within(-.39, .98, -.06), r = T - R.turned; if (at("the door", R.door)) { s.partner("try-that"); mate?.stand(place(-.36, 0, -1.25), yaw, 1.9); } if (at("to it", R.door + 1.25)) mate?.stand(place(.02, 0, -.56), yaw, 1.3); if (at("reach", R.reach)) mate?.take(() => T_ < R.turned + .12 ? within(-.36, .98, -.13) : place(.1, 1.1, -.7), 1.6);
        T_ = T; stage.lean = corner(w, lerp(0, .30, aside), lerp(-HERE, -1.18, aside), yaw + PI * .92, back); stage.tread = aside > .03 && aside < .95 ? .55 : back > .05 && back < .92 ? .8 : 0;
        // the knob is over your heads, and on the wrong side; and before the hand is on it, it turns
        if (T < R.hide + .3) s.look(T < R.reach - .5 ? mate?.face ?? knob : knob, .95, 1.5, .6); if (at("turned", R.turned)) { s.say("knob", { at: knob, gain: 1.25 }); stage.nerves.wide(3); s.fright(.35, { at: knob, left: true }); s.mine("gasp", .6); mate?.startle(.6, knob); } if (r > 0 && r < 2.6) door.latch = .9 * Math.sin(r * 38) * Math.abs(Math.sin(r * 5.2)) ** 3;
        if (at("hide", R.hide)) { s.partner("hide"); mate?.stand(place(-BEHIND[0], 0, BEHIND[1]), yaw + PI / 2, 1.9); } if (at("out", R.out)) { s.say("click", { own: true }); mate?.light(0, .12); s.say("gap-breath", { own: true, gain: .5, rate: .9 }); stage.nerves.wide(9); stage.nerves.keen?.(6); } if (T > R.out) { stage.power.torch = 0; flattened(); s.look(within(-.1, 1.2, .1), .9, 1.5, .5); }
      }
    }
    // Your friend, behind where the door will open: flat to the wall, and not a sound.
    function flattened() { if (!mate) return; mate.lower(true); if (mate.free > .8) { mate.still = mate.side < 0 ? FLAT : posed(FLAT, { armL: FLAT.armR, armR: FLAT.armL }); mate.a.look.at?.copy(eye); } }
    // Nobody falls. You keep your feet as you would in a boat: arms out, and a step to the side whenever it goes.
    function keeps(t, right) { const g = stroll(t * .55, { stride: .42 }), l = tilt, arm = (x, held) => held ? [.34, -.62 - .22 * l * x, .34, .3, .2, 0, -.2, 1.42, -.1, .9] : [.66, -.36 - .30 * l * x + .05 * Math.sin(t * 7), .24, .25, -.35, 0, 0, .25, .5, .3]; return posed(STAND, { hips: [.06 * l, -.05, 0, .04, 0, .10 * l], spine: [.12, .10 * Math.sin(t * 1.3), .20 * l], legL: [.07 + .05 * l, ...g.legL.slice(1)], legR: [.07 - .05 * l, ...g.legR.slice(1)], armL: arm(-1, !right), armR: arm(1, right), jaw: [.12] }); }
    // Before the door, and then back into the corner beside it: how much of you is where.
    function corner(weight, x, z, face, back) { return { at: place(lerp(x, -CORNER[0] - .03, back), 1.58, lerp(z, CORNER[1] - .14, back)), yaw: lerp(face, yaw + PI * .34, back), weight, roll: 0 }; }

    // ---- somebody comes in by the door, as you did
    // You, with the torch before you; and after you your friend with the lantern, who goes by, and turns round. `K` is the clock of it, `say` how it is heard.
    function enter(K, dt, t, tag, { gain = 1, through = null } = {}) {
      const hear = (name, at, loud = 1) => s.say(name, { at, gain: loud * gain, ...(through ? { through } : {}) }), knob = within(-.39, .98, .05);
      if (tag("latch", -3.4)) { hear("latch", knob, 1.1); hear("door-creak", knob, .9); door.force(1, 1.5); } if (tag("shuts", L.shut)) { door.force(0, 1.15); hear("door-creak", within(.4, 1, -.5), .7); } if (tag("shut", L.shut + 1.15)) hear("latch", knob, .9);
      if (tag("in", -3.3)) { twin.over = false; twin.put(V(0, 0, .72), PI, LIT); twin.a.look.at = twin.gaze; if (pal) { pal.over = false; pal.put(V(.14, 0, 1.70), PI, { ...LIT, armR: HELD }); } theirs.level = 1; theirs.show(!!pal); } if (K > L.round) return;
      if (K > -2.35 && K < 1 && twin.at.z > -HERE + .02) { const was = Math.floor(twin.phase * 2); twin.walk(dt, .80 * smooth(-HERE - .02, -HERE + .22, twin.at.z) + .02, PI); if (Math.floor(twin.phase * 2) !== was) hear("step-carpet", within(0, .05, twin.at.z), .8); } else { twin.yaw = PI; twin.still(); }
      // what they look at, and with what
      if (K < L.turns) twin.gaze.copy(within(.32, 2.1, -3.9)); else twin.gaze.copy(pal ? pal.face(q) : within(0, 1.5, -2)); twin.shine = lerp(through ? .45 : 1, through ? .05 : .14, smooth(L.turns, L.turns + .8, K)); aims(dt);
      if (pal) {
        const a = smooth(-.1, 1.2, K), b = smooth(1.15, 2.5, K), z = K < -.1 ? twin.at.z + .98 : lerp(lerp(-.14, -1.25, a), TURNS[1], b), x = lerp(lerp(.14, .50, a), TURNS[0], b), v = clamp(Math.hypot(x - pal.at.x, z - pal.at.z) / Math.max(dt, 1e-3), 0, 1.6), turns = K > L.turns - .3 && K < L.turns + .6; pal.at.set(x, 0, Math.min(z, 1.7)); pal.yaw = lerp(PI, 2 * PI, smooth(L.turns - .3, L.turns + .6, K)); pal.step(pal.phase += dt * Math.max(v, turns ? .5 : 0) / 1.1, v);
        const talks = K > L.here && K < L.here + 1.5 || K > L.dont && K < L.dont + .8; pal.a.to({ armR: HELD, armL: FREE, jaw: [talks ? .08 + .28 * Math.abs(Math.sin(t * 11.3)) : K > L.sees ? .30 : .04] }, 5, .95); pal.gaze.copy(K < 1 ? within(0, 1.4, -5) : K < L.turns ? within(.6, 2.2, -3.35) : K < L.sees ? twin.face(q) : K < L.sees + 40 && through ? later.face(q) : eye); pal.a.look.at = pal.gaze;
      }
      // what is said: in your voices, from over there, at the same moments
      const says = pal ? pal.face(c.clone()) : within(0, 1.5, -2); if (tag("before", L.here)) hear(his("been-here"), says, 1.05); if (gentle) return; if (tag("gasp", L.sees + .5)) hear(his("gasp"), says, .8); if (tag("don't", L.dont)) hear(his("dont-look-up"), says, 1.1);
    }
    function aims(dt) { q.copy(twin.gaze).sub(twin.torch?.position ?? within(0, 1.2, -1)).normalize(); twin.aim.lerp(q, 1 - Math.exp(-dt * 5)).normalize(); }

    // ---- the second time: from above. It is all as it was
    function second(K, T, dt, t, at) {
      const again = now(K, "again "), turned = smooth(L.round, L.round + 1.5, K), near = smooth(L.shoes - 1.2, L.face, K), goes = near > 0 && near < 1 || turned > 0 && turned < 1; stage.power.torch = 0; s.dread(.6 + .35 * smooth(L.round, L.face, K)); s.hush(.8);
      enter(K, dt, t, again); beyond(K, dt, again); darkens(K, "again", again); if (again("dim", L.lamps[4])) theirs.level = .55;
      if (K > L.round) { twin.yaw = lerp(PI, PI + 2.30, turned); twin.at.set(lerp(0, -.27, near), 0, lerp(-HERE, -.83, near)); if (goes) twin.phase += dt * .55; twin.step(twin.phase, goes ? .5 : 0); twin.gaze.copy(within(...trail(K, g).toArray())); twin.shine = K > L.dark - .05 ? 0 : lerp(.14, 1, smooth(L.round, L.round + .8, K)) * lerp(1, .34, smooth(L.cover + .8, L.open, K)); aims(dt); if (pal) { pal.still(); pal.gaze.copy(eye); pal.a.to({ armR: HELD, armL: FREE, jaw: [.3] }, 5, .95); } }
      const jump = smooth(L.scream, L.scream + .16, K); if (K > L.open) twin.a.to({ jaw: [K > L.scream ? 1.05 : .15 + .4 * smooth(L.own, L.lit, K)], spine: [.10 + .14 * jump, 0, 0] }, 7, .8);
      // and you, in the corner: that breath was yours, and so was that knock
      flattened(); stage.lean = corner(1, 0, 0, yaw, 1); if (jump > 0) stage.lean.at.lerp(twin.face(V()), .46 * jump); if (again("held", (BREATH - HERE) / .8)) s.say("gap-breath", { own: true, gain: .55, rate: .9 }); if (again("knock", L.knock)) { s.say("knock-wood", { at: place(-CORNER[0] + .1, 1.0, -.2), gain: 1.1 }); s.fright(.30, { at: place(.9, 1, -.1), left: true }); } if (again("still", L.sees + .9)) s.hold(3.5);
      const friendly = pal ? pal.face(c).clone() : within(0, 1.5, -2); if (K < -1.6) s.look(within(0, 1.25, .1), .92, 1.5, .5); else if (K < .5) s.look(twin.face(V()), .96, 1.9, .6); else if (K < L.round) { s.look(friendly, .96, 1.5, .6); s.zoom(18 * smooth(L.sees, L.dont, K)); } else if (K < L.up + .7) s.look(twin.face(V()), .96, 1.5, .6); else if (K < L.down + .2) s.look(K < L.up + 1.6 ? twin.gaze.clone() : place(-CORNER[0] - .06, .05, CORNER[1] - .26), .97, 1.5, .8); else s.look(twin.face(V()), .97, 1.9, .9);
      if (again("drip", L.print)) s.say("drip", { at: within(-.7, .1, -1.5), gain: .6 }); if (again("steps", L.shoes - .9)) s.say("step-boards", { at: within(-.15, .05, -1.0), gain: 1 }); if (again("nearer", L.shoes + .5)) s.say("step-boards", { at: within(-.2, .05, -.95), gain: 1.1 }); if (again("its breath", L.down + .7)) s.say("gap-breath", { at: twin.face(V()), gain: .9 });
      // the light is on your shoes; on your coat; you put up a hand, and shut your eyes, and that is how you have seen yourself before
      if (again("cover", L.cover)) { s.act("cover"); s.mine("whimper", .35); } if (again("shut eyes", L.cover + .35)) stage.nerves.shut(L.open - L.cover - .45); if (again("open", L.open - .1)) { stage.nerves.wide(5); stage.nerves.keen?.(4); } if (K > L.open - .2) s.zoom(K > L.lit ? 13 : 7);
      if (again("click", L.lit)) s.say("click", { own: true, gain: 1.2 }); if (K > L.lit && K < L.dark) stage.power.torch = .80; if (again("scream", L.scream)) screams(twin, .6);
    }

    // ---- and down
    function falls(F, dt, t) {
      const at = (name, when) => s.first(name, F >= when && F < when + 1.2), dark = F < FALL.light, low = 1 - smooth(FALL.up - .5, FALL.up + 1.5, F); if (at("dark again", 0)) { s.say("click", { own: true }); away(); lamps.forEach((l) => l.now(0)); mate?.light(0, 0); if (mate) mate.still = null; } if (at("falls", FALL.falls)) { stage.turn(0); angle = spin = 0; s.say("whoosh", { own: true, gain: 1.1 }); mate?.stand(place(.10, 0, -1.92), yaw + .1, 5); } if (at("lands", FALL.lands)) { s.say("fall", { own: true, gain: 1.3 }); s.say("thud", { own: true, gain: 1 }); s.fright(.5, { act: "startle", left: true }); s.rattle(1); }
      stage.power.torch = dark ? 0 : 1; stage.mood.sky = dark ? .04 : smooth(FALL.light, FALL.light + 1, F); stage.crouch = low > .05 && !dark ? .2 * low + .0 : 0; stage.lean = F < FALL.falls ? corner(1, 0, 0, yaw, 1) : { at: place(-.06 * low, lerp(1.58, .46, low), -HERE + .12 * low), yaw: yaw + .30 * low, weight: smooth(0, .1, low), roll: .22 * low };
      if (at("light again", FALL.light)) { mate?.light(1, .5); mate?.lower(false); mate?.lift(3.2); mate?.feel("tense", 4); [3, 2, 4].forEach((i, n) => lamps[i].now(.8, .6 + .4 * n)); stage.nerves.wide(3); } if (!dark) { s.look(F < FALL.light + .9 ? place(CORNER[0] + .3, 2.9, -.95) : mate?.face ?? place(0, 1.5, -2), .96, 2, .7); } if (at("is it", FALL.you)) s.partner("is-that-you"); if (at("yes", FALL.you + 1.5)) s.mine("relief", .6); if (F > FALL.go - .9 && s.first("on we go", true)) mate?.go(null);
    }
    // ---- the third time: from the far end. You are nearly out of it; and there is that latch again, a long way behind you
    function after(d, dt, t) {
      if (s.first("come", true)) { mate?.go(null); stage.lean = null; } if (march?.(d, dt, t)) return; if (gentle) { s.walk(.9); s.dread(.2); return; }
      const B = BACK; s.first("somebody", d > B.hears && d < B.at + .35); const K = s.has("somebody") ? s.since("somebody") - 3.45 : -9, tag = now(K, "third "); s.halt("look back", B.at, () => K > B.off || K < -8); if (K < -8) return s.walk(.85);
      const back = smooth(-2.6, -1.5, K) * (1 - smooth(B.off, B.off + .8, K)), down = within(0, 1.5, -.9); s.dread(.35 + .5 * smooth(1, B.us, K)); s.hush(.6 * back);
      if (tag("lamps", -3.35)) { later.show(true); friend?.show(true); waiting(-9, later, friend, down); later.put(later.at.clone(), later.yaw, PRESSED); friend?.put(friend.at.clone(), friend.yaw, FLAT); lamps[0].now(.9, .5); lamps[1].now(.9, .9); mate?.startle(.3); } if (d < 10.4) { enter(K, dt, t, tag, { through: 1700, gain: 1.35 }); waiting(Math.min(K, 4), later, friend, twin.shown ? twin.face(g) : down); } else if (s.first("out of it", true)) { away(); away([later, friend], last); }
      if (tag("beside", -2.6)) { mate?.stand(place(B.them[0], 0, B.them[1]), yaw, 1.5); mate?.watch(down, 9); } if (tag("who", -1.9)) s.partner("gasp"); stage.lean = back > .001 ? { at: place(B.you[0], 1.58, B.you[1]), yaw: yaw + PI * .98, weight: back, roll: 0 } : null;
      if (back > .01 && K < B.off) { s.look(K < L.shut + .5 ? down : within(.06, 1.9, -.9), .97, 1.7, .7); s.zoom(38 * smooth(-1.2, 3.6, K)); stage.nerves.keen?.(.5); } if (tag("whose", B.us)) s.partner("thats-us"); if (tag("knock", L.knock)) s.say("knock-wood", { at: within(CORNER[0], 2.3, -.15), gain: 1.1, through: 1700 }); if (tag("no", L.knock + .35)) s.mine("gasp", .6); if (tag("off", B.off - .3)) s.partner("come-on"); if (tag("with you", B.off - .1)) mate?.go({ ahead: 1.25, side: .46, file: false }); if (d > 10.4 && s.first("as ever", true)) mate?.go(null);
      darkens(K, "third", tag); if (K > B.off) s.run(1.75, 1.8); else s.walk(.85);
    }

    // ---- and for those who would rather not
    function softly(K, T, d, dt, t, at) {
      const G = GENTLY, N = T - G.again, again = now(N, "again "), arm = (k) => [.40, .18, .30, .4, 0, .34 * Math.sin(t * 7 + k), 0, .1, .5, .4], hello = () => { palm[0] = .32 * Math.sin(t * 8); return stage.seat.worldToLocal(V(-.21 + .05 * Math.sin(t * 8), .0, -.50).applyQuaternion(stage.camera.quaternion).add(stage.camera.position)); }, wave = () => s.act("press", { to: hello, along: palm, long: 1.05 }); s.dread(.2); stage.power.torch = T > G.round ? .6 : 1;
      if (T < G.round) opening(K, T, d, at); if (T < G.off) waiting(Math.min(K, 4), twin, pal, eye, T > G.waves ? arm(0) : null);
      if (at("knock", L.knock)) { s.say("knock-wood", { at: within(CORNER[0], 2.3, -.15), gain: .5 }); mate?.watch(twin.face(V()), 7); } if (at("us", G.us)) s.partner("thats-us"); if (at("laugh", G.waves + .3)) s.say("giggle", { at: twin.face(V()), gain: .6 }); if (at("you too", G.you)) wave(); if (at("so that is all", G.you + .8)) s.mine("relief", .7);
      // up there, and off for a walk; and over goes the house, to a tune
      const over = T < (G.over[1] + G.back[0]) / 2 ? smooth(G.over[0], G.over[1], T) : 1 - smooth(G.back[0], G.back[1], T); if (stage.steady) { for (const when of [G.over[0] + .6, G.back[0] + .6]) { if (at(`blink ${when}`, when - .5)) stage.nerves.shut(1.3); } rolled(T > G.over[0] + .6 && T < G.back[0] + .6 ? PI : 0); } else rolled(PI * over);
      if (T > G.off && N < -3.6) strolls(dt, 1.3, T > G.off + .9 ? pal : null, twin); if (at("tune", G.tune)) s.say("lullaby", { at: place(0, 1.6, -6), gain: .55 }); if (at("turns", G.over[0])) s.say("house-turns", { own: true, gain: .35, take: 1 });
      const swings = over > 0 && over < 1; if (mate) { tilt = swings ? .45 * Math.sin(t * 1.1) : tilt * .9; mate.still = swings ? keeps(t, mate.side < 0) : null; } if (at("ceiling", G.ceiling)) s.partner("on-ceiling");
      const turned = smooth(G.round, G.round + 1.1, T) * (1 - smooth(G.off + 1.6, G.off + 3, T)), back = smooth(G.aside, G.aside + 1.5, T) * (1 - smooth(G.back[0] - .2, G.back[0] + 1.6, T)); stage.lean = turned > .001 ? { at: place(-.02, 1.58, -HERE + .02), yaw: yaw + 2.0, weight: turned, roll: 0 } : back > .001 ? corner(back, 0, -HERE, yaw, 1) : swings ? { at: place(0, 1.58, -HERE), yaw, weight: 1, roll: .035 * Math.sin(t * 1.1) } : null; stage.tread = back > .03 && back < .97 ? .6 : swings ? .25 : 0;
      if (at("aside", G.aside)) mate?.stand(place(-BEHIND[0], 0, BEHIND[1]), yaw + PI / 2, 1.3); if (T > G.round && T < G.off + .6) s.look(twin.face(V()), .96, 1.6, .7); else if (T > G.off && N < -4.6) s.look(T < G.over[0] + 2.4 && twin.shown ? twin.face(V()) : T < G.ceiling ? place(0, 1.5, -8) : place(0, 2.9, -3.4), .9, 1.1, .3);
      // and there you are, coming in
      if (N > -3.45 && T < G.back[0] + 7) { if (N < G.on) enter(N, dt, t, again, { gain: .8 }); else strolls(dt, 1.3, pal, N > G.on + .8 ? twin : null); if (N > G.up - .9 && N < G.on) { const u = smooth(G.up - .9, G.up + .3, N); twin.yaw = PI + 2.3 * u; twin.step(twin.phase += u < 1 ? dt * .5 : 0, u < 1 ? .4 : 0); for (const [i, o] of [twin, pal].entries()) if (o) { o.gaze.copy(eye); if (N > G.up) o.a.to({ armL: arm(i) }, 6, .95); } } if (T < G.back[0]) s.look(N < -1.4 ? within(0, 1.25, .1) : N < .6 || !pal ? twin.face(V()) : pal.face(V()), .96, 1.5, .6); else s.look(place(-.1, 1.5, -6), .9, 1.1, .3); }
      if (again("laugh too", G.up + .4)) s.say("giggle", { at: twin.face(V()), gain: .6 }); if (again("and you", G.up + 1.1)) wave(); if (at("come", G.go - .6)) { mate?.go(null); s.partner("come-on"); }
    }
  },
};
