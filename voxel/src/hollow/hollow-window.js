import * as THREE from "three";
import { nightMaterial } from "../ride/ride-night.js";
import { STOOPED, UPRIGHT, createCaller } from "./hollow-caller.js";
import { glimmer } from "./hollow-fx.js";
import { UPSTAIRS } from "./hollow-plan.js";
import { spiders } from "./hollow-spiders.js";
import { ROOM } from "./hollow-upstairs.js";

// Upstairs: a marble, a window and a door.
//
// Somebody is walking about up there until you stop to listen. Then there is
// the room at the head of the stairs, where you get your breath back; and there
// is a figure outside the window of it from the very first, only nobody has
// said so. When you have both seen it you run for the door. It is not four
// steps away. It is not four steps away the whole time that you are running.
//
// And then you are lying on the landing, outside, and you have only just got
// there. Ask your friend.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, Y = V(0, 1, 0);
const { high: U, head: HEAD } = UPSTAIRS, TOP = HEAD + .26;   // (the edge of the top step)

// ---- the stairs -------------------------------------------------------------------------------------------------
// Where you stop; and then, in seconds: when the steps over your head stop too, when you have both heard them, when something is let go of up there, when it has got to your foot, when you look up again, and when there is no hand there any more.
export const FOOT = .22, STEPS = Object.freeze({ still: .50, hear: 1.0, marble: 3.3, boot: 7.1, up: 8.2, slide: 9.8, go: 11.3 });
// It comes down a tread at a time. When it strikes each of them, in the recording (take 0), and how much slower than that it is played.
const STRUCK = [.065, .195, .335, .63, .795, .95, 1.125, 1.33, 1.525, 1.68, 2.145, 2.85], SLOW = .75, BALL = .0135;
// Where it is, so long after it was let go: over the edge, down nine treads, across the floor and up against your boot.
export function marbleAt(u, out = V()) {
  const n = 9, rise = U / n, going = (-.7 - HEAD) / n, stop = [-.095, BALL, -.40], at = (i) => i < n ? [.16 * Math.sin(i * 2.3) * (1 - i / n) - .06, (n - i) * rise + BALL, -.7 - (n - i - .5) * going] : i === n ? [-.05, BALL, -.64] : i === n + 1 ? [-.075, BALL, -.55] : stop, q = u * SLOW;
  let i = STRUCK.length - 1; while (i > 0 && STRUCK[i] > q) i--; const a = at(i), b = at(i + 1); if (i >= STRUCK.length - 1) return out.set(...stop); if (q < STRUCK[0]) return out.set(a[0], a[1], lerp(a[2] - .5, a[2], q / STRUCK[0]));
  const long = (STRUCK[i + 1] - STRUCK[i]) / SLOW, t = (q - STRUCK[i]) / SLOW, k = t / long, g = i >= n + 1 ? 0 : 4.9, v = (b[1] - a[1] + g * long * long) / long; return out.set(lerp(a[0], b[0], k), Math.max(a[1] + v * t - g * t * t, Math.min(a[1], b[1])), lerp(a[2], b[2], i >= n ? 1 - (1 - k) ** 2 : k));
}
function marble(stage) {
  const g = new THREE.SphereGeometry(BALL, 28, 20), p = g.attributes.position, shade = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / BALL, y = p.getY(i) / BALL, z = p.getZ(i) / BALL, a = Math.sin(Math.atan2(z, x) * 2 + y * 3.4), c = smooth(.35, .75, a), e = smooth(.35, .75, -a); shade.set([.07 + .75 * c + .55 * e, .20 + .60 * c - .10 * e, .20 + .42 * c - .14 * e, 1], i * 4); } g.setAttribute("shade", new THREE.BufferAttribute(shade, 4));
  const m = new THREE.Mesh(g, stage.wardrobe.own("glass marble", () => nightMaterial(stage.night, null, { name: "marble", shaded: true, rough: [0, .05], paint: "F0 = vec3(.09);" }))); m.name = "a marble"; m.visible = false; stage.wood.add(m); return m;
}

export const STAIRS = {
  from: -.9, to: 99,
  play(s) {
    const { set, stage, gentle } = s, L = STEPS, mate = s.mate, yaw = set.frame.yaw, it = createCaller(stage, s.id), { a } = it, ball = marble(stage), p = V(), q = V(), was = V(), way = (x, y, z) => V(x, y, z).normalize().applyAxisAngle(Y, yaw), edge = s.at(.36, U - .02, TOP); it.show(false);
    s.undo(() => { it.show(false); ball.visible = false; ball.rotation.set(0, 0, 0); if (s.own) s.own.left = s.own.right = null; }); s.late(() => it.after());
    return (d, dt, t) => {
      s.walk(d < FOOT + .05 ? .9 : d < 3.3 ? .58 : .72); s.dread(.34); const over = s.at(.2, U + 3.4, -4.6);
      // somebody is up there. They stand still when you do; or one step after
      if (s.first("steps", d > -.75)) s.say("above", { at: over, gain: 1.1, take: 0 }); if (d > 3.6 && s.first("no more")) s.cease("above", .3);
      const T = s.halt("foot", FOOT, gentle ? L.boot + 1.6 : L.go); if (T >= 0 && T < 90) {
        if (s.first("still", T > L.still)) s.cease("above", .07); s.hush(.75 * smooth(L.still, L.still + .5, T) * smooth(L.go, L.go - .5, T)); if (T > .1 && T < L.marble) s.look(T < 1.6 ? p.copy(over).setY(over.y - 1.2) : s.at(0, U + .9, HEAD - .4), .9, 1.2, .3);
        if (s.first("hear", T > L.hear)) s.partner("hear"); if (s.first("held", T > L.hear + 1.5)) s.hold(1.4);
        // and then it has something for you
        const u = T - L.marble; if (s.first("let go", u > 0)) { ball.visible = true; marbleAt(0, p); was.copy(p); s.say("marble", { at: s.at(0, 1.2, -1.6), gain: 1.1, rate: SLOW, take: 0 }); }
        if (ball.visible) { marbleAt(Math.max(0, u), p); q.copy(p).sub(was); ball.rotateOnWorldAxis(way(1, 0, 0), -q.z / BALL * -1); was.copy(p); ball.position.copy(s.at(p.x, p.y, p.z)); if (u < L.boot - L.marble + .9) { s.look(ball.position, .97, u < 2.4 ? 2.6 : 1.5, .6); s.zoom(20 * smooth(0, .8, u)); } }
        if (s.own) { s.own.left = [0, 0, .05, 0, 0, 0]; s.own.right = [0, 0, -.03, 0, 0, 0]; } if (gentle) { if (s.first("nice", T > L.boot)) s.mine("relief", .7); return; }
        // you look up to see who it was. There is a hand over the edge of the top step, and the fingers of it are a good deal too long. It has all the time in the world
        const v = T - L.up, back = smooth(L.slide, L.slide + 1.15, T); if (T > L.boot - .3) { if (s.first("there", true)) { it.show(true); it.put(s.at(1.4, U - 1.8, TOP - .72), yaw - .7, { ...STOOPED, hips: [0, 0, 0, 0, 0, 0], spine: [.05, 0, 0], head: [0, 0, 0] }, 1); it.tone = .8; it.glint = 0; }
          s.reach(a, "armR", s.at(lerp(.34, .80, back), U + .045 + .02 * back, TOP - lerp(.17, .86, back)), [0, ...a.wrist("armR", way(.1, -.10, 1), way(0, 1, .1)), .46 - .30 * smooth(L.slide - .1, L.slide + .5, T) + .05 * Math.sin(t * 2.1), .62, .4], 6, 1); it.tick(); if (T > L.slide + 1.25) it.show(false); }
        if (v > 0) { s.look(edge, .97, 1.0, .5); s.zoom(40 * smooth(.3, 1.6, v)); s.stare(.3); if (s.first("who", T > L.slide - .55)) s.mine("gasp", .6); if (s.first("whose", T > L.slide + .35)) s.partner("whos-that"); if (s.first("nails", T > L.slide)) s.say("nails", { at: edge, gain: .6 }); }
        return;
      }
      // up you go; and nobody is standing where somebody must have stood
      if (s.own && d > FOOT + .05) s.own.left = s.own.right = null; if (!gentle) { if (d > 2.0 && d < 3.7) s.look(s.at(.84, U + 1.35, HEAD - .2), .85 * smooth(2.0, 2.4, d), 1.1); if (s.first("no one", d > 3.15)) { s.say("gap-breath", { at: s.at(0, U + 2.4, HEAD - 1.2), gain: .5, rate: .9 }); s.mine("whimper", .5); } }
      if (s.first("creak", d > 3.9)) s.say("board", { at: s.at(0, U, -7.4), gain: .8 });
    };
  },
};

// ---- the room with the window -----------------------------------------------------------------------------------
// Where you stop; and where your friend does. Then what is said there, and when; and what goes on behind it.
export const REST = 2.7, CHAT = Object.freeze({ lost: .9, home: 2.9, breath: 4.6, bed: 7.0, nail: 9.0, again: 10.2, twice: 11.3, you: 12.3, branch: 13.5, what: 15.1, turn: 16.3, go: 17.1 });
// You go and see. Where you stop; and from there: when a twig taps and you see it do that, when you look up from it, when the eyes find you, when its head goes over, when there is a palm on the glass, and two, and a face, and what the face does.
export const PANE = 5.42, GLASS = Object.freeze({ twig: 1.1, up: 2.0, eyes: 2.7, tilt: 3.9, palm: 5.2, drum: 5.9, face: 6.6, mouth: 7.7, run: 8.2 });
// And from when you run: the hand held out to you, and how long you nearly have it; when the lamps begin to go out behind you, when that has come to where you are, and when it has got to the other end; who is in the doorway then; and how it is shut. Then three taps on the glass, very near; and you fall.
export const RUNS = 9.3, AWAY = Object.freeze({ there: 1.25, hand: 2.1, slips: 3.3, dim: 5.5, you: 6.6, last: 9.1, snatch: 9.5, bows: 9.9, off: 11.3, shut: 12.9, taps: 14.6, breath: 16.0, falls: 16.9, leap: 17.7 });
// How far off the door is, `u` seconds after it has begun: from where it was, and faster and faster.
export const recedes = (u, from = 1.5) => u <= 0 ? from : from + .9 * u * u + .55 * (Math.exp(1.05 * u) - 1);

export const BEDROOM = {
  from: -.6, to: 12.3,
  play(s) {
    const { set, stage, gentle } = s, C = CHAT, G = GLASS, A = AWAY, mate = s.mate, it = createCaller(stage, s.id), { a } = it, f = set.frame, yaw = f.yaw, in_ = V(Math.sin(yaw), 0, Math.cos(yaw)), places = stage.places, here = places.findIndex((q) => q.id === s.id), came = set.door, way = stage.door(places[here + 1].id), home = way.group.position.clone(), eye = V(), p = V(), q = V(), target = V(), pane = ROOM.far - .14, sill = ROOM.window, { lamps } = stage.desk;
    let S = 0, E = 0, D = 9, pace = 0, front = -99, run = null, gone = 0, thuds = 0, next = 0; const breath = glimmer(18, 18, (u, v) => [sill.x - .17 + (u - .5) * .66, 1.49 + (v - .5) * .5, pane + .012], { colour: [.34, .44, .52], name: "his breath on the glass" }); set.group.add(breath.mesh); breath.lay((u, v) => smooth(.5, .05, Math.hypot(u - .5, (v - .55) * 1.1)) * (.75 + .25 * Math.sin(u * 31 + 3 * Math.sin(v * 17))));
    // The room taken by so much past you, and its door so much further off than it was.
    const lay = (level) => { set.group.position.set(f.x, f.y, f.z).addScaledVector(in_, -S); set.group.updateMatrixWorld(true); const me = set.group.worldToLocal(p.copy(stage.camera.position)); set.lay(E, me.z, level, [me.x, me.y]); set.group.localToWorld(way.group.position.copy(set.end.position)); way.group.scale.setScalar(set.small); way.group.updateMatrixWorld(true); return me.z; };
    const doorway = (x, y, z, out = V()) => set.group.localToWorld(out.set(x, y, z).multiplyScalar(set.small).add(set.end.position)), glow = (v, spill = v) => { set.beyond.value = v; set.spilt.value = spill; };
    s.undo(() => { S = E = 0; it.show(false); breath.mesh.visible = false; set.group.position.set(f.x, f.y, f.z); way.group.position.copy(home); way.group.scale.setScalar(1); way.group.updateMatrixWorld(true); way.hands.lay(); came.gone = false; glow(0); set.lay(); set.sky.value = 1; set.empty.visible = false; set.sleeper.visible = true; stage.power.torch = 1; stage.mood.sky = stage.mood.fog = 1; if (mate) { mate.carried = false; mate.still = null; mate.a.root.scale.setScalar(1); if (mate.hidden) mate.show(true); } }); s.late(() => it.after());
    const stood = (x, y, z, pose = UPRIGHT, turn = 0) => { if (!it.shown) it.show(true); it.put(s.at(x, y, z), yaw + turn, pose, 1); }, tap = (when, T) => Math.exp(-(((T - when) / .05) ** 2)), face = () => mate?.face ?? s.at(.35, 1.6, -4.3); it.show(false);

    // Gently: he only wanted to say good evening; and it is a little further to the door than it was.
    const wave = (d, dt, t, T) => {
      const W = { lost: .8, breath: 2.6, nail: 5.4, branch: 6.8, turn: 8.2, him: 9.0, wave: 10.0, go: 13.2 }; if (s.first("lost", T > W.lost)) s.partner("lost-it"); if (s.first("breath", T > W.breath)) s.partner("breath-back"); for (const w of [0, .5, 1.1]) if (s.first(`nail ${w}`, T > W.nail + w)) s.say("nail", { at: s.at(sill.x, 1.4, pane), gain: .7 }); if (s.first("branch", T > W.branch)) s.partner("a-branch"); set.shine.value = .0035;
      if (s.first("he is there", T > W.breath)) { stood(sill.x - .30, -.86, pane - .52); it.tone = .6; it.glint = .3; } if (it.shown) { a.look.at = eye; a.look.head = .5; if (T > W.wave) a.to({ armL: [.40, .16, .30, .4, 0, .34 * Math.sin(t * 7), 0, .1, .5, .4] }, 3, .9); it.tick(); }
      if (T > 0 && T < W.turn) s.look(p.copy(face()).addScaledVector(V(Math.cos(yaw), 0, -Math.sin(yaw)), -.28), .9, 1); else if (T > 0 && d < 4.6) { s.look(it.face(p), .95, 1.2, .3); s.zoom(24 * smooth(W.him, W.him + 1, T) * smooth(3.6, 2.9, d)); mate?.watch(it.face(V()), .5); } if (s.first("oh", T > W.wave + .9)) s.mine("relief", .8);
      // and it is a few steps more to the door than it was; but it waits for you
      if (T > W.go) { if (s.first("off", d > 4.4)) mate?.stand(s.at(.12, 0, -.62), yaw, 1.5); came.gone = true; s.walk(d < RUNS - .1 ? .8 : .035); if (s.first("near", d > RUNS - .6)) s.say("stretch", { at: s.at(0, 1.5, 0), gain: .3 }); const g = s.since("near"), on = g > 0 ? 1.1 * smooth(0, .5, g) * smooth(8.6, 7.6, g) : 0; if (g > 0) { const v = Math.max(0, on - stage.speed); stage.tread = v; S += v * dt; }
        const me = lay(() => 1); E = g > 0 ? Math.max(0, S + 5 * smooth(.3, 3.6, g) * smooth(8.0, 5.2, g)) : 0; lay(() => 1); if (mate && mate.free >= 1 && d > 7) mate.carried = true; if (mate?.carried) { mate.post.at.copy(doorway(.12, 0, -.62)); mate.post.yaw = yaw + PI; } if (d > 6) s.look(doorway(.1, 1.4, 0, target), .9, 1.6); if (me && s.first("blink", g > 8.5)) stage.nerves.shut(.8); if (s.first("leap", g > 8.8)) { if (mate) mate.carried = false; stage.leap = way.at + .95 - stage.along; } }
    };

    return (d, dt, t) => {
      eye.copy(stage.camera.position); s.dread(.30); s.walk(d < 1.2 ? .8 : .7); if (d > .5 && came.phase === "done") came.gone = true; if (d < .1) { S = E = 0; }
      if (s.first("in", d > .55)) { mate?.stand(s.at(.38, 0, -4.30), yaw - .37, 1.25); } if (d > .1 && d < 2.0) s.look(s.at(sill.x + .2, 1.2, -5.8), .8, .9); s.bed("rain-glass", .42 * smooth(0, 1.2, d) * (run === null ? 1 : Math.exp(-.5 * (t - run))), { at: s.at(sill.x, 1.6, pane) });
      const T = s.halt("rest", REST, gentle ? 13.2 : C.go); if (gentle) { wave(d, dt, t, T); return; }
      // he is there already; he is only a good way back from it. Each time you look away he is not so far
      if (s.first("out there", d > -.2)) { stood(sill.x - .26, -1.05, pane - 1.25); it.tone = .10; it.glint = 0; }
      if (T < 0) { it.tick(); return; } const say = (name, when, f) => { if (s.first(name, T >= when)) f(); };
      if (T < C.turn) {
        const near = p.copy(face()).addScaledVector(V(Math.cos(yaw), 0, -Math.sin(yaw)), -.30); s.hush(.35 * smooth(C.breath + 2, C.bed, T)); s.look(T > C.bed - .7 && T < C.nail - .55 ? s.at(1.0, .62, -5.1) : near, .93, T > C.nail - .55 && T < C.nail + .6 ? 2.0 : .9, .3); s.zoom(9 * smooth(0, 3, T));
        say("lost", C.lost, () => s.partner("lost-it")); say("home", C.home, () => s.mine("go-home", .9)); say("breath", C.breath, () => s.partner("breath-back")); say("you", C.you, () => s.mine("is-that-you", .9)); say("branch", C.branch, () => s.partner("a-branch")); say("what", C.what, () => s.mine("what-branch", 1));
        set.sleeper.scale.y = 1 + .012 * Math.sin(t * 1.9); if (T > C.branch + .5 && T < C.branch + 1.4) mate?.watch(s.at(-3, 1.4, -4), .2);
      }
      // what taps
      const W = s.halt("glass", PANE, G.run + .28), at = s.at(sill.x + .06, 1.44, pane + .01), stir = [C.nail, C.again, C.twice, C.twice + .27, C.what + .75].reduce((v, w) => v + tap(w, T), 0) + tap(G.twig, W) + tap(G.twig + .32, W); [C.nail, C.again, C.twice, C.twice + .27, C.what + .75].forEach((w, i) => say(`nail ${i}`, w - .03, () => s.say("nail", { at, gain: [.55, .75, .8, .9, 1.1][i] }))); if (s.first("nail 5", d > 3.5)) s.say("nail", { at, gain: 1 }); if (s.first("nail 6", W > G.twig - .03)) s.say("nail", { at, gain: 1.2 }); if (s.first("nail 7", W > G.twig + .29)) s.say("nail", { at, gain: 1.3 });
      if (run === null || t - run < 4) {
        a.look.at = eye; a.look.reach = 2; const hand = it.hands, twig = s.at(sill.x + .10, 1.36, pane - .055 + .030 * stir); say("nearer", C.bed + .1, () => { stood(sill.x - .28, -.86, pane - .66); it.tone = .14; hand.armL.at = twig.clone(); }); if (hand.armL.at && W < G.palm) hand.armL.at.copy(twig);
        // you go and see. Your torch is in the glass until you are nearly there
        say("turned", C.turn, () => { stage.nerves.blinkNow(.08); set.sleeper.visible = false; set.empty.visible = true; mate?.stand(s.at(.52, 0, -4.16), yaw + PI + .25, .6); }); if (T > C.go && run === null) { s.walk(d < 4.1 ? .66 : .5); mate?.watch(it.face(V()), .3); } set.shine.value = .05 * (1 - smooth(3.3, 4.7, d)) + .0035;
        if (T > C.turn && run === null) { s.look(W < 0 ? at : W < G.up ? q.copy(twig).setY(twig.y + .06) : it.face(target), W < 0 ? .9 : .97, W < G.up ? 1.1 : W < G.tilt ? .8 : 1.6, .5); s.zoom(9 + 15 * smooth(.2, G.up, W) + 6 * smooth(G.up, G.tilt, W) - 10 * smooth(G.palm, G.palm + .15, W) + 14 * smooth(G.drum, G.face + .6, W)); s.dread(.45 + .5 * smooth(.3, G.drum, W)); s.hush(.9 * smooth(3.2, 4.6, d) * smooth(G.drum + .2, G.drum, W)); s.stare(.3); }
        // it is not a branch
        it.tone = lerp(it.tone, W < G.up ? .14 : .62, 1 - Math.exp(-dt * 1.2)); it.glint = smooth(G.eyes, G.eyes + .7, W); a.look.head = .75 * smooth(G.up + .2, G.eyes + .5, W); if (W > 0 && W < G.eyes) a.to({ head: [lerp(.55, 0, smooth(G.up + .1, G.eyes + .4, W)), 0, 0] }, 2, 1); if (s.first("gasp", W > G.twig + .55)) { s.mine("gasp", .9); s.hold(1.6); } if (s.first("joints", W > G.tilt - .1)) s.say("joints", { at: s.eyes(a), gain: .6, rate: .8 });
        if (W > G.up) { const k = smooth(G.tilt, G.tilt + 1.0, W), c = smooth(G.face, G.face + .5, W); a.look.square = .7 * k; a.look.tilt = -.62 * k; it.at.copy(s.at(lerp(sill.x - .28, sill.x - .30, k), -.86, pane - lerp(.66, .46, k))); a.to({ spine: [lerp(.06, .17, c), 0, 0], jaw: [lerp(.05, 1.15, smooth(G.mouth, G.run - .05, W))] }, 3, .9); if (c > 0) it.faceTo(q.copy(it.face(p)).lerp(s.at(sill.x - .28, 1.60, pane - .035), c)); }
        if (W > G.palm) { const low = smooth(G.palm + .3, G.face + .6, W); hand.armL.at.copy(s.at(sill.x + .28, 1.70 - .30 * low, pane - .035)); if (s.first("slap", W > G.palm + .06)) { s.say("wall-slap", { at, gain: .9 }); s.say("glass-sing", { at, gain: .8, wait: .25 }); stage.nerves.wide(1.2); stage.nerves.keen(1.5); s.fright(.5, { at, left: false }); } if (W > G.drum) { hand.armR.at ??= V(); hand.armR.at.copy(s.at(sill.x - .50, 1.83 + .012 * Math.sin(t * 33), pane - .04 + .012 * Math.sin(t * 41))); } }
        if (s.first("drum", W > G.drum)) s.say("nail-drum", { at, gain: 1.1 }); breath.mesh.visible = W > G.face; breath.level.value = smooth(G.face, G.face + .7, W) * (.7 + .3 * Math.sin(t * 3.4)); it.tick();
        if (W > G.up && run === null) s.strike(() => stage.camera.position.clone().add(V(-.12, -.22, 0)), [1, .86, .66], .16 * smooth(G.up, G.tilt, W) + .2 * smooth(G.palm, G.face, W), .05, .02);
        if (s.first("run", W > G.run)) { run = t; stage.nerves.keen(.8); s.say("caller-scream", { at: s.eyes(a), gain: 1.1 }); s.fright(.9, { at: s.eyes(a), left: false }); s.mine("scream", 1, .1); s.partner("come-on", .35); mate?.startle(1, s.eyes(a)); mate?.stand(s.at(.10, 0, -.60), yaw, 3.6); s.rattle(.6); }
      }
      if (run === null) return;

      // --- the door
      const R = t - run, now = (name, when) => s.first(name, R >= when && R < when + 1.5), beat = stage.steady ? 0 : 1, lamp = (i, z) => z > front ? smooth(front, front + .5, z) * (z < front + 3 ? .55 + .45 * Math.sin(t * 47 + i * 2) : 1) : 0; came.gone = true; stage.nerves.wide(.3);
      if (d < RUNS - .1) s.run(2.6, 3); else s.walk(.035, 3); if (R > 4 && R < A.bows - .2) it.show(false); const me = lay(lamp); D = -.1 + E - me; const ahead = R < A.slips ? clamp((D - 1.62) * 2.4, 0, 2.6) : R < A.off ? 3.1 : 3.1 * smooth(A.shut - .6, A.off, R); pace += (ahead - pace) * (1 - Math.exp(-dt * 7)); if (d > RUNS - .7) { const v = Math.max(0, pace - stage.speed); stage.tread = v; S += v * dt; }
      s.dread(.95); s.rattle(.10 * smooth(.4, 1, R) * smooth(A.off, A.last, R));
      // it lets you get as near as that
      if (R >= A.slips) { if (s.first("slips", true)) gone = D; const u = R - A.slips, far = recedes(u, gone); E = (R < A.off ? Math.min(far, 46) : 46 * Math.exp(1.55 * (R - A.off))) + .1 + me; }
      if (now("latch", A.there)) { s.say("latch", { at: way.knob }); s.say("door-creak", { at: way.knob, gain: .7, rate: 1.3 }); } const wide = R < A.off ? .80 * smooth(A.there, A.there + .5, R) : .80 * smooth(A.shut, A.shut - .5, R); way.hands.lay(wide); { const v = smooth(A.there, A.there + .5, R) * (R < A.shut ? 1 : 0) * (R > A.shut - .55 ? .55 + .45 * Math.sin(t * 60) : 1); glow(v * lerp(.62, 1.5, smooth(4, 40, D)), v * .8 * smooth(46, 20, D)); }
      // somebody has it open, and a hand out to you
      if (mate && R > .5 && R < A.snatch + .2) { if (!mate.carried && mate.free >= 1) mate.carried = true; if (mate.carried) { const u = smooth(A.snatch, A.snatch + .12, R); mate.post.at.copy(doorway(.06 + 1.6 * u, 0, -.34)); mate.post.yaw = R > A.there + .25 ? yaw + PI : yaw; } if (R > A.hand && R < A.slips + 2.6) mate.take(() => V(0, -.14, -.66).applyQuaternion(stage.camera.quaternion).add(stage.camera.position), .2, mate.side < 0 ? "armR" : "armL"); }
      if (now("hand", A.hand - .1)) { s.partner("take-my-hand"); s.act("reach", { to: () => V(-.05, -.17, -.62).applyQuaternion(stage.camera.quaternion).add(stage.camera.position).sub(stage.seat.position).applyQuaternion(stage.seat.quaternion.clone().invert()), far: .60, long: 1.55 }); }
      if (now("going", A.slips)) { s.say("stretch", { own: true, gain: .9 }); mate?.feel("startled", 1.4); mate?.gape(3); s.mine("gasp", 1); } if (now("no", A.slips + 1.1)) s.mine("no-no", 1); const from = (line, gain) => s.say(`${line}-${stage.voice === "f" ? "m" : "f"}`, { at: eye.clone().addScaledVector(in_, 6).setY(eye.y), gain }); if (now("on", A.slips + 1.7)) from("come-on", .55); if (now("here", A.you + .5)) from("over-here", .22);
      // the whole of it is drawn out; and then you are looking down a very long hole
      { const u = R - A.slips; if (u > -.35 && u < .25) s.zoom(7 * beat); else if (R < A.last) stage.lens = beat * 22 * smooth(.2, 2.4, u); else s.zoom(54 * smooth(A.last - .3, A.snatch + .1, R) * smooth(A.off + 1.0, A.off, R)); }
      if (R > .2 && R < A.shut + .4) s.look(R < .9 ? doorway(.1, 1.45, -.3, target) : R < A.slips + .6 ? doorway(.05, 1.42, -.3, target) : doorway(0, lerp(1.3, 1.05, smooth(A.last, A.snatch, R)), 0, target), .985, R < 1 ? 2.8 : 2, .9);

      // --- and out they go, from behind you, and past you, and on
      if (R > A.dim) {
        front = R < A.you ? me - lerp(4.2, 0, (R - A.dim) / (A.you - A.dim)) : me + 47 * ((R - A.you) / (A.last - A.you)) ** 1.7; const n = Math.floor(front / ROOM.bay); if (n > thuds && t > next && R < A.last + .1) { next = t + .085; const off = Math.abs(front - me); s.say("lamp-off", { at: eye.clone().addScaledVector(in_, clamp(front - me, -4, 16)), gain: 1.15 / (1 + off * .07), rate: 1 + .012 * off }); } thuds = n;
        const night = smooth(A.you - .5, A.you + .1, R); set.sky.value = set.moon.level = 1e-4; set.candle.now?.(0); stage.mood.sky = lerp(1, .04, night); stage.mood.fog = lerp(1, .3, night); if (now("torch", A.you)) { s.say("click", { own: true }); s.say("buzz", { own: true, gain: .7 }); } stage.power.torch = R < A.you ? 1 : R < A.you + .3 ? (Math.sin(R * 90) > 0 ? .5 : .1) : 0; s.hush(.7 * smooth(A.last - .6, A.last + .6, R)); if (mate) mate.light(R > A.snatch ? 0 : .8, .1);
      }
      // there was somebody there, holding the door for you. There still is
      if (mate && now("snatched", A.snatch + .14)) { mate.show(false); s.say("cut-off", { at: eye.clone().addScaledVector(in_, 11), gain: .5 }); } if (R > A.bows - .1 && R < A.shut + .05) { const k = set.small, bow = smooth(A.bows, A.bows + .9, R); if (s.first("him again", true)) { it.show(true); it.put(eye, yaw + PI, STOOPED, 1); it.tone = .02; it.glint = 0; a.look.head = 0; for (const h of Object.values(it.hands)) h.at = null; } it.size = k; it.at.copy(doorway(lerp(1.15, .04, bow), 0, .16)); a.to({ spine: [.78, 0, .05], head: [-.30, 0, .30], armL: [.30, -.72, .46, .2, .3, 0, 0, .25, .8, .3], armR: [.26, -.78, .42, .2, .3, 0, 0, .25, .8, .3] }, 4, 1); it.tick(); }
      if (now("shut", A.shut)) { it.show(false); s.say("door-shut", { at: eye.clone().addScaledVector(in_, 14), gain: .28 }); } if (R > A.shut) { s.hush(1); s.stare(.4); if (now("held", A.shut + .05)) s.hold(3.0); }
      // very near
      [0, .62, 1.0].forEach((w, i) => { if (now(`tap ${i}`, A.taps + w)) s.say("nail", { at: V(.16, .02, .10).applyQuaternion(stage.camera.quaternion).add(eye), gain: 1 + .15 * i, rate: .96 }); }); if (now("at your ear", A.breath)) { s.say("gap-breath", { at: V(.18, .02, .12).applyQuaternion(stage.camera.quaternion).add(eye), gain: 1.5, rate: .8 }); } if (now("falls", A.falls)) { s.mine("gasp", 1.1); s.say("fall", { own: true, gain: 1.2, wait: .34 }); s.fright(.9, { left: false }); stage.nerves.shut(1.7); }
      if (s.first("leap", R > A.leap)) { if (mate) { mate.carried = false; mate.show(false); } stage.leap = way.at + .95 - stage.along; }
    };
  },
};

// ---- outside ----------------------------------------------------------------------------------------------------
// Where you are lying, metres out of that door. Then: your eyes, twice; whose feet those are; when they go, and the light with them; who has found you; and what you had better not say.
export const LIES = .95, WAKE = Object.freeze({ once: 1.5, again: 2.9, shift: 4.5, away: 5.5, dark: 6.2, boots: 6.9, fell: 7.5, hand: 9.0, up: 9.6, stands: 11.4, said: 11.7, what: 13.3, tap: 16.2, light: 16.5, hear: 17.3, go: 18.4 });

export const waking = (s) => {
  const { set, stage, gentle } = s, L = WAKE, mate = s.mate, f = set.place.frame, at = (x, y, z, out = V()) => stage.walk.world(f, x, y, z, out), look = f.yaw + PI, p = V(), target = V(), lying = at(-.10, .17, -1.22), lean = { at: lying.clone(), yaw: look, weight: 1, roll: .62 }, wide = .43, feet = [-.10, .075];
  const space = new THREE.Group(), slit = glimmer(44, 1, (u, v) => [(u - .5) * 2 * wide, .003 + .011 * v, -.030], { name: "under the door" }), floor = glimmer(44, 10, (u, v) => [(u - .5) * 2 * wide * (1 + .25 * v), .006, lerp(-.032, -.62, v)], { name: "on the floor before it" }); space.position.set(f.x, f.y, f.z); space.rotation.y = f.yaw; space.add(slit.mesh, floor.mesh); stage.wood.add(space);
  s.undo(() => { slit.mesh.visible = floor.mesh.visible = false; stage.lean = null; stage.power.torch = 1; if (s.own) s.own.hidden = false; if (mate) { mate.still = null; if (mate.hidden) mate.show(true); } });
  // as much light as comes under it, past whoever is standing there
  const shows = (level, x = feet) => { slit.mesh.visible = floor.mesh.visible = level > .002; if (level <= .002) return; slit.level.value = 2.2 * level; floor.level.value = .42 * level; const dark = (u, q) => x.reduce((v, c) => v * smooth(.030 + .030 * q, .046 + .11 * q, Math.abs((u - .5) * 2 * wide * (1 + .25 * q) - c * (1 + .55 * q))), 1); slit.lay((u) => dark(u, 0)); floor.lay((u, v) => dark(u, v) * Math.exp(-3.1 * v) * smooth(0, .10, Math.min(u, 1 - u)) * (1 - v)); };

  return (d, dt, t) => {
    const T = s.halt("wake", LIES, gentle ? 5.5 : L.go); if (T > (gentle ? 5.5 : L.go) + 1.4 || T < 0) { stage.lean = null; if (s.own) s.own.hidden = false; if (d > LIES + .3) shows(0); return T; } const say = (name, when, run) => { if (s.first(name, T >= when)) run(); };
    if (gentle) { say("there", 0, () => { mate?.show(true); mate?.stand(at(.95, 0, -1.25), look - .9, 9); stage.nerves.shut(.5); }); if (T < 4) s.look(T < 1.4 ? at(0, 1.3, 0) : mate?.face ?? at(1, 1.5, -1.2), .9, 1.4); say("that", 1.2, () => s.mine("that-room", .9)); say("what", 2.9, () => s.partner("what-room")); return T; }
    // on your face, on the carpet; and it is only the landing
    if (T < L.stands + .4) { const up = smooth(L.up, L.stands, T); lean.weight = 1 - up; lean.roll = .62 * (1 - smooth(L.up, L.up + 1.1, T)) + .03 * Math.sin(t * .9); lean.at.copy(lying); lean.at.y += .02 * Math.sin(t * 1.4) + .5 * smooth(L.up, L.up + .9, T); stage.lean = up < 1 ? lean : null; if (s.own) s.own.hidden = up < .9; } else { stage.lean = null; if (s.own) s.own.hidden = false; }
    if (T < .1) { stage.nerves.shut(L.once); if (mate) { mate.show(false); mate.light(0); } stage.power.torch = 0; } s.dread(T < L.boots ? .6 : .42); s.hush(T < L.once ? .95 : T < L.boots ? .8 : .3);
    say("lids", L.once + .75, () => stage.nerves.shut(L.again - L.once - .75)); if (T > L.again) s.stare(.3);
    // there is a light on in there; and two feet. They have been there for some time
    const walks = smooth(L.shift, L.shift + .35, T), off = smooth(L.away, L.dark - .1, T), left = smooth(L.away - .25, L.dark - .3, T), level = T < L.dark ? 1 : T < L.dark + .12 ? .4 : T > L.light ? (T < L.light + .10 ? .5 : 1) * .9 : 0; shows(level, T > L.light ? [-.085, .085] : [feet[0] + .025 * walks - .75 * left, feet[1] + .03 * walks - .75 * off]);
    if (T > L.once && T < L.boots) { s.look(at(0, .03, 0), .97, 1.3, .6); s.zoom(24 * smooth(L.again, L.shift, T)); } say("shift", L.shift + .1, () => s.say("board", { at: at(0, .1, .4), gain: .5 })); say("one", L.away, () => s.say("step-boards", { at: at(-.3, 0, .4), gain: .5 })); say("two", L.away + .42, () => s.say("step-boards", { at: at(-.9, 0, .5), gain: .4 })); say("lamp", L.dark, () => s.say("lamp-off", { at: at(0, 1.5, 1.2), gain: .35 })); if (T > L.shift - .2 && T < L.dark) s.hold(.4);
    // somebody else's, and these have laces
    say("boots", L.dark + .35, () => { if (mate) { mate.show(true); mate.settle(stage.along); mate.stand(at(2.6, 0, -1.2), look, 30); mate.tick(0, t, {}); mate.light(1, .5); mate.stand(at(.94, 0, -.66), f.yaw - 2.0, 1.9); } s.torch(.0, .01); stage.power.torch = 0; }); say("fell", L.fell, () => s.partner("you-fell")); say("light again", L.hand + .2, () => { stage.power.torch = 1; s.say("click", { own: true }); }); say("hand", L.hand, () => { s.partner("take-my-hand"); mate?.take(() => at(.22, .74, -1.02), 2.0); }); say("breath", L.up + .5, () => s.mine("relief", .8));
    if (T > L.boots && T < L.said) s.look(T < L.hand - .4 ? at(.80, .30, -.68) : mate ? target.copy(mate.face) : at(.6, 1.5, -.7), .95, 1.4, .4); say("that", L.said, () => s.mine("that-room", 1)); if (T > L.said && T < L.what - .2) s.look(at(0, 1.2, 0), .9, 1.5); say("what", L.what, () => s.partner("what-room")); if (T > L.what - .2 && T < L.tap) s.look(mate ? target.copy(mate.face) : at(.6, 1.5, -.7), .92, 1.1);
    // and from the inside of it
    [0, .62, .98].forEach((w, i) => say(`tap ${i}`, L.tap + w, () => s.say(i < 2 ? "knuckles" : "knock-wood", { at: at(.05, 1.5, .04), gain: .7 + .1 * i }))); if (T > L.tap + .25) { s.look(at(0, T < L.light + .9 ? 1.3 : .15, 0), .95, 2.2, .3); mate?.watch(at(0, 1.2, 0), .4); } say("hear", L.hear, () => s.partner("hear")); return T;
  };
};

export const LANDING = {
  with: [waking, spiders], from: .5, to: 99,
  play(s) { const wake = waking(s), last = spiders(s); return (d, dt, t) => { s.walk(.62); wake(d, dt, t); last(d, dt, t); }; },
};
