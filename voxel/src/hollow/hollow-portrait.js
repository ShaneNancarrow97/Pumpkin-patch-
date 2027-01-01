import * as THREE from "three";
import { reaching } from "../ride/ride-puppet.js";
import { UNSEEN } from "../ride/ride-screen.js";
import { AS_A_STAND, FOLDED, createCaller } from "./hollow-caller.js";
import { BENT, WAITS, createButler } from "./hollow-butler.js";
import { createDouble, FREE } from "./hollow-double.js";
import { living, sheet } from "./hollow-living.js";
import { found } from "./hollow-passage.js";
import { FRAMES, picture } from "./hollow-pictures.js";
import { gallery } from "./hollow-sitters.js";

// The picture of you.
//
// The second time you are brought into the passage there is a picture at the
// end of it where the clock was: a passage, and two people with a lantern, seen
// from behind. They stop when you stop. They lift the lantern when you do. It is
// being painted now, by somebody who is standing behind you; and of the two of
// you only one is done. You have no face yet.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// Where you first stop, seeing them; and where you stand before it.
export const FAR = 1.55, BEFORE = 8.95;
// Before it, in seconds: who that is; he comes nearer, a step at a time; there is somebody behind you; you turn round, and the lamps go, one after another and nearer; you look at the picture again; there is light behind you now; a hand comes up in it; do not move; it is on your shoulder; you look; it drums; it is drawn off; you look where it went; and the picture is of your faces now, and of his; he bends down to your ear, and speaks; he finishes you; you turn; he blows out his candles; and there is light, and nobody.
export const SITS = Object.freeze({ us: 1.3, steps: Object.freeze([2.9, 3.9, 4.9]), behind: 5.5, round: 6.2, lamps: Object.freeze([6.7, 7.3, 7.9]), again: 8.5, glow: 8.9, rise: 10.3, still: 10.8, touch: 11.9, look: 12.2, drum: 12.9, off: 14.1, over: 14.45, face: 16.0, bend: 16.7, voice: 17.5, paint: 19.6, turn: 21.5, blow: 22.45, light: 23.6, go: 25.4 });
// And in the gentle house: you are both done already; he comes up behind you with two fingers; you look round; he is not there; and there he is.
export const EARS = Object.freeze({ us: 1.3, comes: 2.3, ears: 3.4, behind: 5.4, round: 6.1, again: 8.0, relief: 9.0, go: 10.8 });
// How far behind you the picture is seen from: at first, when he stands still to look at you, and when he can put a hand on you.
const AFAR = 3.2, NEAR = 1.34, AT_HAND = .98, SIZE = 2.6, END = -10.95;
// Where the three of you are in the finished one: you, your friend at your elbow, and him, between and behind you with a hand for each.
const POSED = Object.freeze({ you: [0, 0], friend: [.47, .03], him: [.235, .40] });
const LISTENS = [[.5, .3, .2, .1], [.10, .22, .14, .06], [.12, .25, .15, .02], [.14, .26, .16, -.03], [.18, .30, .18, -.07]], TWO = [[.9, .8, .5, -.1], [.02, .05, .03, .16], [.02, .05, .03, -.12], [1.45, 1.5, .9, 0], [1.5, 1.5, .9, -.05]];
// His candles held low, out of his own way; your friend as they would be painted, both hands before them; and a mouth and a pair of eyes that somebody has seen something with.
const LOWERED = Object.freeze({ ...WAITS, armL: [.34, -.62, .40, .30, .35, 0, -.35, 1.45, -.1, .9] }), SAT = Object.freeze({ spine: [.04, .10, .03], head: [0, 0, 0], armL: [-.10, -.86, .16, .4, .1, 0, .3, .9, .1, .5], armR: [-.10, -.86, .18, .4, .1, 0, .3, .9, .1, .5], lids: [-.25], jaw: [.05] }), AGHAST = Object.freeze({ jaw: [.78], lids: [-.75], head: [-.13, 0, .04] });
const blend = (a, b, u) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k].map((v, i) => lerp(v, (b[k] ?? a[k])[i], u))]));

export const PASSAGE_2 = {
  with: [found, gallery], from: -.6, to: 99,
  play(s) {
    const { set, stage, gentle } = s, yaw = set.frame.yaw, on = yaw + PI, L = gentle ? EARS : SITS, { mate, own } = s, other = stage.voice === "f" ? "mate-m" : "mate-f", twin = createDouble(stage, s.id).layer(UNSEEN), pal = stage.models.has(other) ? createDouble(stage, `${s.id} friend`, { who: other, torch: false }).layer(UNSEEN) : null, b = createButler(stage, s.id), it = createCaller(stage, s.id), lamps = set.lamps, place = (x, y, z) => s.at(x, y, z), lampAt = (i) => lamps[i].at.clone().applyMatrix4(set.group.matrixWorld);
    // --- the picture: as wide as you could reach, in the place of the clock
    const art = living(stage, "the picture of you", { wide: 448, high: 552, rate: 11, brush: 1.35 }), pic = picture({ models: stage.models, wardrobe: stage.wardrobe, group: set.group }, { name: "frame-a", wall: [[-.95, END], [.95, END]], x: .95, y: 1.70, size: SIZE }), F = FRAMES["frame-a"], cloth = sheet(art.material, F.w, F.h, "the picture of you"); pic.g.position.z += .055; pic.canvas.visible = false; cloth.position.set(0, F.y, F.z); pic.g.add(cloth); pic.g.visible = false;
    // his hand, the real one; and the light a portrait is done by, which burns in the picture only
    const glove = s.arm({ parent: set.group, side: 1, build: "m", skin: "glove", sleeve: "linen", tone: [.085, .080, .095], band: [1.9, 1.75, 1.45], shoulder: V(.2, 1.5, -7.6) }), north = s.lamp({ at: place(-.62, 2.15, END + .55), colour: [1, .84, .64], level: 0, reach: 9 }); glove.stiff = 3; glove.ring = .8; glove.wild = .1;
    const eye = V(), p = V(), q = V(), mine = V(), face = V(), ear = V(); let gap = AFAR, front = false, done = gentle ? 1 : 0, age = 0, follow = true, fell = null, canvas = 0;
    const unseen = (v) => { for (const m of [b.a.mesh, b.stick]) m.layers.set(v ? UNSEEN : 0); }, both = (x, z) => place(x, 0, -BEFORE + z);
    s.undo(() => { pic.g.removeFromParent(); cloth.geometry.dispose(); set.clock.visible = set.face.visible = true; art.on = art.must = false; art.hides.length = 0; art.aim = art.mark = art.staged = null; twin.show(false); pal?.show(false); glove.show(false); b.show(false); it.show(false); unseen(false); if (own) own.shoulders = false; stage.lean = null; stage.power.torch = 1; stage.mood.sky = 1; mate?.light(1); mate?.lower(false); for (const l of lamps) l.now(1); });
    // Where it is seen from: behind the two of you, as tall as he is; or, once he has come so far with it that he wants your faces, from the front.
    art.aim = () => {
      const d = follow ? stage.along - set.along : BEFORE, T = stage.time; art.alive.value.x = lerp(.16, .62, smooth(2.6, 7.5, cloth.getWorldPosition(p).distanceTo(stage.camera.position)));
      if (front) { p.copy(place(.20 + .008 * Math.sin(T * .7), 1.64, END + .18)); q.copy(place(.20, 1.53, -BEFORE)); art.from(p, q, 41); return; }
      const u = smooth(2.2, AT_HAND, gap); p.copy(place(.02 * Math.sin(T * .8) - .03 * u, 1.86 + .012 * Math.sin(T * 1.7) - .05 * u, -d + gap)); q.copy(place(.10 * u, lerp(1.12, 1.45, u), -d)); art.from(p, q, lerp(38, 48, u));
    };
    // The head that he has not got to yet.
    art.mark = () => { twin.a.spot("head", face).add(V(0, front ? .045 : .055, 0)); const far = face.distanceTo(art.eye.position); if (front) face.addScaledVector(twin.a.facing("head", p), .05); art.lands(face, p); const r = (front ? .122 : .152) / (2 * far * Math.tan(art.eye.fov * PI / 360)); art.bare.value.set(p.x, p.y, Math.min(.205, r * 1.06) * (1 - done), front ? 0 : .5 * (1 - done)); art.alive.value.z = age; };
    // What is only so while it is being taken: from behind, nothing of him who holds the brush; from the front, the light that he does it by, and your friend where he would have them.
    art.staged = (v) => { if (!front) { if (b.lit > 0 && b.a.mesh.layers.mask === 1 << UNSEEN) b.a.mesh.visible = b.stick.visible = !v; } else north.level = v ? (gentle ? 1.5 : 1.15) : 0; };
    const faces = () => { front = true; art.hides.length = 0; art.hides.push(set.door?.hands.group, mate?.a.mesh, mate?.lantern); pal?.show(true); if (pal) { pal.a.look.at = pal.gaze; pal.a.look.head = .7; } };
    const sit = (dt, v) => { if (!pal) return; pal.at.copy(both(POSED.friend[0], POSED.friend[1])); pal.yaw = on + .22; pal.still(); pal.a.to(v > 0 ? { ...SAT, ...blend({ jaw: SAT.jaw, lids: SAT.lids, head: SAT.head }, AGHAST, v) } : SAT, 5, 1); pal.gaze.copy(art.eye.position); };
    s.late(() => { twin.after(); pal?.after(); }); s.late((dt, t) => b.after(dt, t)); s.late(() => it.after());
    const among = s.bought("whispering-portraits") ? gallery(s, it) : null;   // and, if the house has them, the others
    const step = (x, z, gain) => s.say("step-carpet", { at: place(x, .05, z), gain });

    return (d, dt, t) => {
      eye.copy(stage.camera.position); mine.copy(s.me());
      if (s.first("hung", true)) { found(s, { pictures: { 0: { show: "lawn3" }, 1: { show: "lodger" }, 2: { show: "lawn2" }, 3: { show: "chair", roll: .10 } }, lamps: gentle ? [1, 1, 1, 1, 1] : [1, .8, 1, .8, 1] }); set.dummies.forEach((o) => { o.open(0); o.try(0); }); set.clock.visible = set.face.visible = false; pic.g.visible = true; art.sheet = cloth; art.hides.push(set.door?.hands.group); art.on = true; twin.show(true); twin.follow(dt); twin.a.settle(); it.tone = .42; it.show(true); it.put(place(-1.34, 0, -10.58), yaw + .30, AS_A_STAND, FOLDED); }
      const X = s.halt("there", FAR, gentle ? 3.2 : 4.6), T = s.halt("before it", BEFORE, (v) => v > L.go), past = T > L.go, now = (name, when) => s.first(name, T >= when && T < when + 1.2), far = s.at(.0, 1.62, END + .1);
      it.tick(); if (follow) twin.follow(dt); else twin.still(); const held = among?.(d, dt, t);

      // --- two people, a good way ahead
      if (T < 0) {
        s.dread(.22 + .30 * smooth(1, 8, d)); s.walk(d < 2 ? .85 : .72); gap = AFAR; if (s.first("behind", d > -.55)) mate?.go({ ahead: 1.05, side: .50, file: false });
        if (d > -.2 && !held && !(among && d > 1.95 && d < 4.3)) s.look(far, d < 3 ? .95 : .8, 1.3, .3); s.zoom(27 * smooth(.9, FAR, d) * (1 - .7 * smooth(FAR + .4, FAR + 2.4, d))); s.hush(d > .6 ? .55 : .2);
        if (X >= 0 && X < 30) { if (s.first("who", X > .7)) s.partner("whos-that"); if (s.first("lift", X > 1.9)) mate?.lift(1.8); if (s.first("lifted", X > 2.6 && !gentle)) s.mine("gasp", .4); }
        // the lamps behind you go out as you pass them, and do not say so; you can see it in the picture
        if (!gentle) { for (const [i, when] of [[0, 3.6], [1, 4.3], [3, 6.9]]) if (s.first(`lamp ${i}`, d > when)) { lamps[i].now(0, .5); s.say("gas-out", { at: lampAt(i), gain: .30 }); } }
        if (!among && s.first("falls", d > 4.05 && d < 6)) { fell = t; } if (fell !== null && t - fell < 3) { if (set.frames[1].drop(t - fell)) { s.say("picture", { at: place(-.9, .3, -3.45), gain: .9 }); s.fright(gentle ? .25 : .42, { at: place(-.9, .5, -3.45), left: false }); } if (t - fell > .55 && t - fell < 1.9) s.look(place(-.9, .5, -3.45), .9, 2.4, .5); }
        if (s.first("strokes", d > 5.6 && d < 8)) s.say("bristle", { at: place(.1, 1.5, -d + 2.6), gain: 1.1 });
        return;
      }
      if (now("us", L.us)) s.partner("thats-us"); if (now("beside", .02)) { mate?.stand(both(.64, -.50), on + .16, .9); mate?.lower(true); }
      if (gentle) return politely(d, dt, t, T, past, now, far);

      // --- before it
      const ahead = T < L.round || T > L.again, turned = smooth(L.round, L.round + .8, T) * (1 - smooth(L.again - .35, L.again + .45, T)), over = smooth(L.over, L.over + .42, T) * (1 - smooth(L.face - .55, L.face, T));
      s.dread(past ? .5 : .45 + .4 * smooth(L.behind, L.touch, T)); s.hush(T < L.turn ? .85 : .5); if (!past) s.walk(.8);
      // he comes nearer: you can hear it, and you can see it
      const near = L.steps.reduce((v, w) => v + smooth(w, w + .5, T) / 3, 0); gap = lerp(lerp(lerp(AFAR, 1.75, near), NEAR, smooth(L.round + .5, L.again, T)), AT_HAND, smooth(L.glow + .9, L.touch, T)); L.steps.forEach((w, i) => { if (now(`step ${i}`, w + .28)) { step(.05, -BEFORE + [2.75, 2.25, 1.75][i], .95 + .2 * i); if (i === 2) s.say("groan", { at: place(.1, .05, -BEFORE + 1.7), gain: .35 }); } });
      if (now("behind us", L.behind)) s.partner("behind-us"); if (now("gasp", L.behind + .55)) s.mine("gasp", .6);
      // round, with all of you: and there is the passage, and nobody in it
      stage.lean = turned > .001 ? { at: place(0, 1.58, -BEFORE), yaw: yaw + PI, weight: turned, roll: 0 } : over > .001 ? { at: place(.03, 1.57, -BEFORE), yaw: yaw - 2.35, weight: over, roll: -.05 * over } : null;
      L.lamps.forEach((w, i) => { if (now(`out ${i}`, w)) { const k = [[0, 1, 3], [2], [4]][i]; for (const l of k) lamps[l].now(0, .08); s.say("gas-out", { at: lampAt(k.at(-1)), gain: .8 + .35 * i }); } });
      if (ahead && T < L.touch - .12) { s.look(far, .95, T > L.again ? 3.2 : 1.4, .5); s.zoom(T < L.round ? 9 * smooth(1.2, 4.5, T) : 8 * smooth(L.again + .5, L.rise, T)); } else if (turned > .2) s.look(place(0, 1.45, -4.2), .9, 2.4, .4);

      // --- there is light behind you: on the wall, on the gilt; and on your own back, in the picture
      if (T > L.glow - .1 && T < L.off) { if (now("lit", L.glow - .05)) { unseen(true); b.strong = .44; b.put(both(.02, NEAR), on, LOWERED); b.light(1, 1.5); s.say("gap-breath", { at: both(.16, .42).setY(eye.y + .05), gain: .9, wait: .9, rate: .86 }); } b.at.copy(both(.02, gap - .04)); b.yaw = on; b.tick(dt); }
      // --- his hand: first as you see it done, and then as it is; and off again, the way it came
      if (T > L.rise && T < L.over) {
        const up = smooth(L.rise, L.rise + .9, T), down = smooth(L.touch - .42, L.touch, T), slid = smooth(L.off, L.off + .22, T), away = smooth(L.off + .10, L.over, T) ** 1.4 * 1.5, drum = T - L.drum, m = mine; if (!glove.on) glove.show(true); if (own) own.shoulders = T > L.touch - .5;
        glove.shoulder.set(m.x + .235, m.y - .06, m.z + .66 + away); const g = glove.goal; g.at.set(m.x + .27, m.y - .40, m.z + .60).lerp(p.set(m.x + .255, m.y + .05, m.z + .33), up).lerp(p.set(m.x + .176, m.y - .150, m.z + .098), down); g.at.z += .05 * slid + away; g.at.y += .012 * slid; g.along.set(-.05, lerp(.55, -.42, down) + .25 * slid, -1).normalize(); g.across.set(-1, 0, .05);
        g.grip = LISTENS.map((f, i) => { const u = drum - i * .11, k = i && u > 0 && u < .9 ? Math.max(0, Math.sin(u / .22 * PI)) * (u < .22 || u > .55 && u < .77 ? 1 : 0) : 0; return [f[0] - .34 * k + .12 * down * (1 - slid), f[1] + .16 * down, f[2], f[3]]; }); glove.stiff = T > L.touch - .45 && T < L.touch + .2 || slid > 0 ? 7 : 3;
      } else if (glove.on) { glove.show(false); if (own) own.shoulders = false; }
      if (now("don't", L.still)) s.partner("dont-move"); if (now("touched", L.touch)) { s.say("cloth", { at: both(.17, 0).setY(eye.y - .15), gain: 1.1 }); s.say("hit", { own: true, gain: .55 }); stage.nerves.wide(1.6); stage.nerves.keen?.(1.4); s.fright(.42, { at: both(.17, 0).setY(eye.y - .15), left: false }); s.hold(2.2); }
      for (let i = 0; i < 2; i++) if (now(`drum ${i}`, L.drum + i * .55)) s.say("cloth", { at: both(.17, 0).setY(eye.y - .15), gain: .4, rate: 1.5 });
      if (T > L.touch - .12 && T < L.over) s.look(p.copy(eye).add(q.set(.20, -.185, .0).applyAxisAngle(V(0, 1, 0), yaw)).clone(), .97, T < L.look + .3 ? 3.2 : 2, .85);
      if (now("off", L.off)) { b.light(0, .18); s.say("puff", { at: both(.1, .7).setY(1.5), gain: .7 }); s.say("cloth", { at: both(.2, .2).setY(1.4), gain: .9, rate: .8 }); s.mine("whimper", .5); }
      // --- where did it go? There is nowhere that it could have
      if (T > L.over && T < L.face - .4) { s.look(place(.35, 1.45, -5.2), .9, 3, .4); if (b.shown && T > L.over + .2 && T < L.face - .7) b.show(false); }

      // --- and now it is your faces that he is at; and his own is there as well
      if (T > L.face - .6 && T < L.turn) {
        if (now("faces", L.face - .6)) { faces(); unseen(true); b.strong = .30; b.tone = .62; b.put(both(...POSED.him), on, WAITS); b.light(1, .6); } sit(dt, 0); s.look(far, .97, 2.8, .7); s.zoom(15 * smooth(L.face, L.face + 1.4, T)); const u = smooth(L.bend, L.voice, T), v = T - L.voice; ear.copy(place(-.10, 1.6, END)); b.a.look.at = ear; b.a.look.head = .5;
        b.a.to(blend(WAITS, BENT, u), 3, 1); b.at.copy(both(lerp(POSED.him[0], -.20, u), lerp(POSED.him[1], .36, u))); b.a.to({ jaw: [v > .2 && v < 3.5 ? .05 + .20 * Math.abs(Math.sin(v * 9.7)) * (.5 + .5 * Math.sin(v * 4.3)) : .03], lids: [-.25] }, 10, 1); b.tick(dt);
        if (now("voice", L.voice)) s.say("butler-portrait", { at: p.copy(eye).add(q.set(-.20, .01, .10).applyAxisAngle(V(0, 1, 0), yaw)).clone(), gain: 1.15 }); if (T > L.face + .8 && T < L.voice) s.hush(1);
        if (now("quick strokes", L.paint)) s.say("bristle", { at: place(.1, 1.6, END + .2), gain: 1.5, rate: 1.35 }); done = smooth(L.paint + .1, L.paint + 1.5, T); twin.a.to({ jaw: [.05 + .70 * smooth(L.paint + .7, L.turn - .15, T)], lids: [-.6] }, 7, 1);
      }

      // --- he is really there
      if (T > L.turn && T < L.blow + .35) {
        if (now("there he is", L.turn)) { unseen(false); b.strong = .5; b.tone = .92; b.put(both(-.60, .10), yaw + PI / 2 + .25, BENT); b.light(1, 0); s.strike(() => stage.camera.position.clone().add(V(0, -.20, 0)), [1, .80, .56], .9, .8, .35); stage.nerves.wide(1.6); stage.nerves.keen?.(1.2); }
        if (now("fright", L.turn + .30)) { s.say("hit", { own: true, gain: 1.1 }); s.say("bowed", { own: true, gain: .8 }); s.fright(.95, { at: b.face(V()), left: false }); s.mine("scream", 1); mate?.startle(1, b.face(V())); s.partner("scream", .15); }
        ear.copy(eye); b.a.look.at = ear; b.a.look.head = .95; b.a.look.square = .6; const k = T - L.turn, blow = smooth(L.blow - .18, L.blow, T); b.a.to({ jaw: [lerp(.16, .30, blow)], lids: [-.9 + .4 * blow], head: [-.42, 0, .22 + .10 * Math.sin(k * 2)] }, 9, 1);
        q.copy(mine).add(V(-.285, -.008 + .02 * Math.sin(k * 3), .050)); b.faceTo(s.at(q.x, q.y, q.z)); b.tick(dt); s.look(b.face(V()), .99, k < .5 ? 6 : 4, .9); s.zoom(4);
      }
      if (now("blown", L.blow)) { s.say("blow", { at: b.face(V()), gain: 1.4 }); b.light(0, .09); mate?.light(0, .1); stage.power.torch = 0; stage.nerves.wide(1.4); }
      if (T > L.blow && T < L.light) {
        stage.power.torch = 0; stage.mood.sky = lerp(1, .06, smooth(L.blow, L.blow + .2, T)); if (now("the last of it", L.blow + .35)) s.say("bristle", { at: place(0, 1.7, END + .25), gain: 1.9, rate: 1.5 }); s.look(far, .9, 2);
        // It is done while you cannot see it. Two canvases: on the one he has a hand for each of you; and from the other he has gone.
        if (T > L.blow + .36) {
          if (s.first("sat", true)) { faces(); follow = false; done = 1; age = 1; unseen(true); b.empty = true; b.strong = 0; b.tone = 1; twin.put(both(...POSED.you), on); twin.gaze.copy(art.eye.position); twin.a.look.at = twin.gaze; b.put(both(...POSED.him), on, WAITS); b.a.look.at = null; }
          sit(dt, 1); twin.a.to({ ...AGHAST, armR: FREE, armL: [-.10, -.50, .44, .5, .1, 0, .3, .9, .1, .5], spine: [.03, -.08, -.02] }, 9, 1); b.a.to({ armL: [...reaching(b.a, "armL", both(.64, .07).setY(1.43)), .5, .2, .1, .2, .5, .2, .4], armR: [...reaching(b.a, "armR", both(-.17, .07).setY(1.43)), .5, .2, .1, .2, .5, .2, .4], spine: [.10, 0, 0], head: [.10, 0, 0], jaw: [.06], lids: [-.2] }, 12, 1); b.tick(dt);
          if (canvas === 0 && s.first("the one", T > L.blow + .66)) art.must = true; if (canvas === 0 && s.has("the one") && (!art.must || T > L.blow + .84)) { canvas = 1; art.swap(); b.show(false); art.must = true; } else if (canvas === 1 && (!art.must || T > L.blow + 1.02)) { canvas = 2; art.must = art.on = false; art.swap(); }
        }
      }

      // --- finished
      if (T > L.light) {
        const u = T - L.light; if (u < 9) { stage.power.torch = u < .07 ? 1 : u < .16 ? .1 : u < .22 ? .8 : u < .34 ? .15 : 1; stage.mood.sky = smooth(0, 1, u); } if (now("light", L.light)) { s.cease("bristle", .05); s.say("click", { own: true }); mate?.light(1, .5); twin.show(false); pal?.show(false); b.show(false); art.on = false; }
        art.alive.value.x = .12; if (T < L.go + .5) { s.look(far, .95, 2.4, .5); s.zoom(9 * smooth(.3, 1.4, u)); } if (now("go", L.go - .8)) { s.partner("go"); mate?.feel("startled", 1); mate?.lower(false); mate?.go(null); }
        // It is a painting, and old, and nothing moves in it any more. Only that, when you are almost past it, there are two of you in it, and no third.
        if (past && d > BEFORE + .22 && d < BEFORE + 1.5) { if (s.first("he is not in it", true)) { art.swap(); s.say("groan", { at: place(.2, .05, -7.4), gain: .5, wait: .9 }); } s.walk(.5); s.look(place(.02, 1.72, END + .1), .95, 2.4, .5); s.zoom(8); s.hush(1); if (s.first("gone", d > BEFORE + .62)) s.mine("gasp", .5); }
        if (s.first("clack", d > 12.3)) s.say("clack", { at: place(-1.34, 1.6, -10.58), gain: .7 }); if (past) lamps[4].now(.5, 1.5);
      }
    };

    // The gentle house: he only wants to be in the picture too.
    function politely(d, dt, t, T, past, now, far) {
      const E = EARS, u = smooth(E.comes, E.comes + 1.1, T) * (1 - smooth(E.again + 1.5, E.again + 2.4, T)); s.dread(.3); if (!past) s.walk(.8);
      if (now("he", .3)) { faces(); unseen(true); b.strong = 0; b.empty = true; b.put(both(.22, .62), on, WAITS); } const away = T > E.round + .5 && T < E.again;
      if (T > .3 && T < E.go + 2) { sit(dt, 0); b.at.copy(both(.22, .50)); b.at.y -= .95 * (1 - u); b.a.look.at = art.eye.position; b.a.look.head = .9; b.a.to({ jaw: [.12], lids: [-.2], head: [0, 0, .12 * Math.sin(t * 3)] }, 4, 1); b.tick(dt); b.a.mesh.visible = !away && u > .01; }
      // two fingers, behind your friend's head
      const e = smooth(E.ears, E.ears + .6, T) * (1 - smooth(E.again + 1.3, E.again + 1.8, T)); glove.show(e > .01 && !away); if (glove.on) { glove.arm.mesh.layers.set(UNSEEN); glove.hold.traverse((m) => m.layers.set(UNSEEN)); glove.shoulder.set(.44, 1.28, -BEFORE + .46); const g = glove.goal; g.at.set(.49, lerp(1.35, 1.72, e), -BEFORE + .22); g.along.set(.06 * Math.sin(t * 8), 1, 0); g.across.set(-1, 0, 0); g.grip = TWO.map((f, i) => i === 1 || i === 2 ? [f[0] + .25 * Math.max(0, Math.sin(t * 7)), ...f.slice(1)] : f); }
      const turned = smooth(E.round, E.round + .8, T) * (1 - smooth(E.again - .4, E.again + .4, T)); stage.lean = turned > .001 ? { at: place(0, 1.58, -BEFORE), yaw: yaw + PI, weight: turned, roll: 0 } : null; if (now("behind us", E.behind)) s.partner("behind-us"); if (now("step", E.behind - .6)) step(.1, -BEFORE + .9, .8);
      if (turned > .2) s.look(place(0, 1.4, -5), .8, 2); else if (T < E.go + 1) { s.look(far, .9, 1.6); s.zoom(8); } if (now("relief", E.relief)) s.mine("relief", .9); if (now("too", E.relief + .5)) s.partner("relief");
      if (past) { if (s.first("on", true)) { mate?.lower(false); mate?.go(null); } art.on = d < BEFORE + 1.2; if (d > BEFORE + 2.3) { twin.show(false); pal?.show(false); b.show(false); glove.show(false); } } if (s.first("clack", d > 12.3)) s.say("clack", { at: place(-1.34, 1.6, -10.58), gain: .5 });
    }
  },
};
