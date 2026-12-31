import * as THREE from "three";
import { createButler, BOWS, WAITS } from "./hollow-butler.js";
import { AS_A_STAND, FOLDED, createCaller } from "./hollow-caller.js";

// The front steps: once on the way in, and once on the way out.
//
// Every window is lit when you come through the gate, and somebody is standing
// in one of them. By the time you are at the steps it is all dark but for one
// candle, going from room to room, down towards the door. You have not touched
// the knob when it opens.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const WIDE = [7.6, 8.6, 9.2, 10.2, 11.2], PANE = .086;          // how wide the front is, tier by tier; and just behind the glazing bars, where somebody in a window can be seen
// Where you stop to look (metres from the gate), and then in seconds: when the candle comes into the lower window, when it stops, goes on, is gone, and when it is in the hall.
export const LOOK = 3.4, CANDLE = Object.freeze({ in: 1.0, stop: 2.3, on: 3.6, out: 4.9, hall: 5.6, go: 6.3 });

// The house's windows, each going up and down with somebody's candle.
function windows(s) { const { lights } = s.set, to = {}; for (const n in lights) { to[n] = 1; } s.undo(() => { for (const n in lights) lights[n].value = 1; }); return { to, tick(dt, t) { for (const n in lights) lights[n].value += (to[n] * (to[n] < .99 && to[n] > .02 ? .86 + .14 * Math.sin(t * 9 + 2 * Math.sin(t * 5.3)) : 1) - lights[n].value) * (1 - Math.exp(-dt * 13)); } }; }

export const PORCH = {
  from: -.1, to: 10,
  play(s) {
    const { set, stage, gentle } = s, yaw = set.frame.yaw, high = s.tier >= 2, left = -WIDE[s.tier - 1] * .29, b = createButler(stage, s.id), glass = windows(s), next = stage.doors.find((q) => q.at > set.along + 1), mate = s.mate, up = high ? V(0, 3.30, PANE) : V(left, 0, PANE), first = high ? "watch" : "low", pane = (n) => n === "right" ? s.at(-left, 1.9, .2) : n === "hall" ? s.at(0, 2.4, .2) : s.at(up.x, up.y + 1.8, .2);
    b.tone = .02; b.strong = .10; s.undo(() => { b.show(false); mate?.go(null); }); s.late((dt, t) => b.after(dt, t));
    const off = (n) => { glass.to[n] = 0; s.say("gas-out", { at: pane(n), gain: .55 }); };
    return (d, dt, t) => {
      glass.tick(dt, t); s.walk(.92); s.dread(.20 + .035 * d); b.a.look.at = stage.camera.position; b.a.look.head = .9;
      if (s.first("side", true)) mate?.go({ ahead: .95, side: .66 }); if (s.first("there", d < 2)) { b.thin.set(1, 1, .03); b.put(s.at(up.x, up.y, up.z), yaw); }
      if (gentle) { if (d > .5 && d < 2.6) s.look(b.face(V()), .7, 1.1); if (b.shown) b.a.to({ armR: [.42, .30, .20, .3, 0, .3 * Math.sin(t * 7), 0, .1, .4, .3] }, 2.4, .9); if (s.first("push", d > 7.5)) next.push(.5); b.tick(dt); return; }
      if (s.first("gate", d > .5)) s.say("gate", { at: s.at(-.9, -.2, 7.6), gain: .7 }); if (s.first("right", d > .9)) off("right"); if (high && s.first("low", d > 1.5)) off("low"); if (!high && s.first("dark hall", d > 1.5)) off("hall");
      if (d > .55 && d < 2.3) s.look(b.face(V()), .85, 1.1, .3); if (s.first("who", d > 1.0)) s.partner("whos-that"); if (s.first("gone", d > 2.25)) { off(first); if (high) off("hall"); s.say("puff", { at: pane(first), gain: .5 }); b.show(false); }
      // one candle, going from room to room
      const T = s.halt("look", LOOK, CANDLE.go), C = CANDLE; if (T > 100) return;
      if (T > .2 && T < C.go) { s.hush(.75); s.look(T < C.hall ? s.at(lerp(left - .4, left + .2, smooth(C.in, C.on, T)), 1.7, .1) : s.at(0, 1.8, .1), .92, 1.5, .4); s.zoom(24 * smooth(C.in, C.stop, T) * smooth(C.out + .3, C.out, T)); }
      if (s.first("candle", T > C.in)) { b.thin.set(.03, 1, 1); b.put(s.at(left - .95, 0, PANE), yaw + PI / 2); b.light(1, 0); } if (T > C.in && T < C.out) {
        glass.to.low = .62; const go = T < C.stop || T > C.on; b.a.look.head = go ? 0 : 1; if (go) b.walk(dt, .62, yaw + PI / 2); else b.a.to({ hips: [0, 0, 0, 0, 0, 0], legL: [0, 0, .1, 0, 0, 0], legR: [0, 0, -.1, 0, 0, 0] }, 4, 1); b.at.z = s.at(0, 0, PANE).z; b.at.copy(s.at(set.group.worldToLocal(b.at.clone()).x, 0, PANE)); const n = Math.floor(b.phase * 2); if (go && s.first(`step ${n}`)) s.say("step-boards", { at: b.at.clone(), gain: .35 });
      }
      if (s.first("still", T > C.stop + .55)) { s.mine("gasp", .5); s.partner("hear", 1.0); } if (s.first("out", T > C.out)) { glass.to.low = 0; b.show(false); } if (s.first("hall", T > C.hall)) { glass.to.hall = 1.25; s.say("step-boards", { at: s.at(0, .2, -.6), gain: .5 }); s.say("step-boards", { at: s.at(0, .2, -.3), gain: .6, wait: .5 }); }
      // and the lanterns by the door; and the door
      set.lamps.forEach((l, i) => { if (s.first(`lamp ${i}`, d > 5.7 + .75 * i)) { l.out(.2); s.say("puff", { at: s.at(i ? .98 : -.98, 2, .3), gain: .6 }); } });
      if (s.first("push", d > 7.35)) { next.push(.42); s.partner("wasnt-me", 1.1); s.mine("gasp", .7); } b.tick(dt);
    };
  },
};

// Out again. And he sees you off, as is proper; and so does somebody else.
export const FAREWELL = Object.freeze({ stop: 5.3, turn: .5, open: 1.3, bow: 2.6, out: 6.2, shut: 6.7, back: 7.5, hat: 9.0, dark: 10.1 });
export const GARDEN = {
  from: -.6, to: 99,
  play(s) {
    const { set, stage, gentle } = s, yaw = set.frame.yaw, F = FAREWELL, b = createButler(stage, s.id), it = createCaller(stage, s.id), glass = windows(s), door = set.door, mate = s.mate, back = V(), eye = V();
    it.show(false); b.show(false); s.undo(() => { it.show(false); it.hatOn(); b.show(false); set.row.set(1); }); s.late((dt, t) => { b.after(dt, t); it.after(); });
    return (d, dt, t) => {
      if (s.first("dark", true)) for (const n in set.lights) glass.to[n] = set.lights[n].value = n === "hall" && gentle ? 1 : 0;
      glass.tick(dt, t); eye.copy(stage.camera.position); s.dread(d < F.stop - .3 ? .12 : .5); if (d > 1.4) s.walk(.95); if (s.first("air", d > 1.5)) s.mine("relief", .9); if (s.first("never", d > 2.6)) s.partner("never-again");
      const T = s.halt("bye", F.stop, F.dark + .9); if (T < 0 || T > 100) return; it.a.look.at = b.a.look.at = eye;
      // the door again
      if (T > F.turn && T < F.back) s.look(back.copy(s.at(0, 1.35, .1)), .97, 1.7, .6); if (s.first("creak", T > F.open)) { door.force(1, 1.1); s.say("door-creak", { at: s.at(0, 1.2, .1) }); b.tone = .7; b.strong = .55; b.put(s.at(0, 0, -.42), yaw); b.light(1, .8); glass.to.hall = .7; }
      if (b.shown && T < F.back) { b.a.look.head = .8; const u = smooth(F.bow, F.bow + 1.1, T) * smooth(F.bow + 3.0, F.bow + 2.1, T); b.a.to(u > .02 ? BOWS : WAITS, 1.5, 1); if (gentle) b.a.to({ armR: [.42, .30, .20, .3, 0, .3 * Math.sin(t * 7), 0, .1, .4, .3] }, 2.4, .9); if (s.first("again", T > F.bow + .25)) s.say("butler-again", { at: s.eyes(b.a) }); s.zoom(12 * smooth(F.open + .4, F.bow + .6, T) * smooth(F.out, F.out - .5, T)); }
      if (!gentle && s.first("snuff", T > F.out)) { b.light(0, .1); s.say("puff", { at: s.eyes(b.a), gain: .8 }); glass.to.hall = 0; } if (s.first("shut", T > F.shut)) { door.force(0, gentle ? 2 : 8); s.say(gentle ? "door-shut" : "door-slam", { at: s.at(0, 1.2, .1) }); if (!gentle) set.lamps.forEach((l) => l.out(.12)); }
      if (T > F.shut + .3 && b.shown) b.show(false);
      // you turn to go; and there it is, by the gate, holding out both arms for your things
      if (s.first("stand", T > F.back - .35)) { it.show(true); it.put(s.at(.10, -.60, F.stop + 1.95), yaw + PI, AS_A_STAND, FOLDED); it.a.settle(); mate?.stand(s.at(-.78, -.62, F.stop + .75), yaw + PI, 1.4); }
      if (T > F.back) {
        const face = it.face(V()); s.look(face, .97, 2.6, .7); it.tone = .55; if (!gentle && s.first("oh", T > F.back + .35)) { s.mine("gasp", .9); s.say("hit", { own: true, gain: .4 }); s.fright(.35, { at: it.at, left: false }); } it.a.look.head = smooth(F.hat - .5, F.hat, T); const u = smooth(F.hat - .3, F.hat + .5, T); if (s.first("joints", T > F.hat - .4)) s.say("joints", { at: s.eyes(it.a), gain: .8, rate: 1.3 });
        if (gentle) { s.reach(it.a, "armR", it.face(V()).add(V(-.55, .30 + .1 * Math.sin(t * 6), 0)), [.3, 0, 0, 0, .1, .6, .3], 2.4, .9); it.tick(); return; }
        it.glint = u; it.a.to({ head: [lerp(1.2, .1, u), 0, 0], jaw: [1.05 * smooth(F.hat + .4, F.dark, T)] }, 3, .9); if (s.first("hat", T > F.hat + .15)) it.hatOff(V(.25, 1.1, .3), stage.wagon.position.y); set.row.set(1 - u); s.hush(.9 * smooth(F.back + .8, F.hat, T)); it.tick();
        if (T > F.dark - .16) { const w = smooth(F.dark - .16, F.dark, T); it.faceTo(it.face(V()).lerp(eye.clone().add(V(0, -.01, .30).applyAxisAngle(V(0, 1, 0), yaw)), w)); it.tone = 1.1; s.zoom(14 * w); s.strike(() => stage.camera.position.clone().add(V(.06, -.15, 0)), [1, .86, .66], 1.5, .05, .02); } if (s.first("end", T > F.dark - .1)) { s.say("caller-scream", { at: s.eyes(it.a), gain: 1.1 }); s.fright(1, { at: it.at, left: false }); } if (s.first("black", T > F.dark + .42)) { stage.nerves.shut(20); s.cease("caller-scream", .05); }
      }
    };
  },
};
