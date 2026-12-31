import * as THREE from "three";
import { createButler, BENT, BOWS, WAITS } from "./hollow-butler.js";
import { AS_A_STAND, FOLDED, createCaller } from "./hollow-caller.js";

// The front hall. Back in five minutes, says the card on the counter.
//
// Two things have stood at the back of the hall since you came in, and neither
// of them is lit: a coat stand by the way out, and he.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// Where you wait to be seen to; and in seconds from there: the bell, the bell again, his candles, his bow, the dark, he, the dark again, and when you may go on.
export const DESK = 2.55, HALL = Object.freeze({ bell: 1.2, again: 2.7, lit: 4.3, bow: 5.5, dark: 8.7, near: 9.25, point: 9.9, gone: 12.4, go: 13.4 });
const OUT = V(-4.0, 1.1, -6.5);          // the door on, in the left wall

export const FOYER = {
  from: -.6, to: 11.5,
  play(s) {
    const { set, stage, gentle } = s, H = HALL, yaw = set.frame.yaw, b = createButler(stage, s.id), it = createCaller(stage, s.id), stairs = set.steps, spot = stairs ? stairs.at(4, -8.0) : V(1.35, 0, -8.05), coat = [V(-1.75, 0, -8.25), V(-2.95, 0, -7.75)], eye = V(), p = V(), bell = s.at(1.76, 1.14, -4.18), seat = set.seat, was = seat.rotation.y, wicks = [set.fire, set.mantel, set.counter, ...set.jets, set.great].filter((w) => w?.lamp), all = () => wicks.map((w) => w.lamp), mate = s.mate;
    const facing = (v, to = V(0, 0, -DESK)) => yaw + Math.atan2(to.x - v.x, to.z - v.z), dark = (seconds) => { s.out(all(), seconds); s.torch(0, seconds); mate?.light(0, .06); s.say("gas-out", { own: true, gain: .8 }); for (const w of wicks) w.now(0, .05); }, light = (quick = .35) => { mate?.light(1, .5); for (const w of wicks) w.now(1, quick); };
    s.undo(() => { b.show(false); it.show(false); seat.rotation.y = was; for (const w of wicks) w.now(1); }); s.late((dt, t) => { b.after(dt, t); it.after(); });
    return (d, dt, t) => {
      eye.copy(stage.camera.position); b.a.look.at = it.a.look.at = eye; s.dread(.26); s.walk(.98);
      if (s.first("there", true)) { it.tone = .40; it.show(true); it.put(s.at(...coat[0].toArray()), facing(coat[0]), AS_A_STAND, FOLDED); b.tone = .55; b.a.look.head = 0; b.put(s.at(...spot.toArray()), facing(spot), WAITS); }
      // the door you came in by does not wait for you
      if (!gentle && s.first("slam", d > 1.15)) { set.door.slam(7); s.say("door-slam", { at: set.door.knob, gain: 1.1 }); s.say("hit", { own: true, gain: .35 }); s.fright(.4, { at: set.door.knob, left: false }); for (const w of wicks) w.now(.35, .05); } if (s.on("slam", .4)) for (const w of wicks) w.now(1, .8);
      const T = s.halt("desk", DESK, gentle ? 11 : H.go);
      if (T >= 0 && T < 100) {
        if (s.first("aside", true)) mate?.stand(s.at(-1.02, 0, -2.45), yaw + PI * .86, 1.0); s.dread(T > H.lit ? .55 : .36); if (T > .3 && T < H.lit - .1) s.look(bell, .92, 1.3); if (T < H.lit) s.zoom(14 * smooth(.4, 1.6, T) * smooth(H.lit, H.lit - .6, T)); s.hush(.55 * smooth(.6, 1.2, T));
        for (const [n, at] of [["bell", H.bell], ["again", H.again]]) { if (s.first(n, T >= at)) s.say("desk-bell", { at: bell, gain: n === "again" ? 1.1 : .9 }); set.bell.position.y = 1.092 - .004 * Math.max(s.pulse("bell", 0, .12), s.pulse("again", 0, .12)); } if (s.first("who", T > H.again + .5)) s.partner("wasnt-me"); if (s.first("chair", T > H.again + .9)) s.say("scrape", { at: s.at(-2.15, .2, -2.75), gain: .7 }); if (s.has("chair")) seat.rotation.y = lerp(was, was + 1.9, smooth(0, 1.2, s.since("chair")));
        // his candles
        if (s.first("lit", T > H.lit)) { b.light(1, .55); s.say("match", { at: s.eyes(b.a), gain: .8 }); } if (T > H.lit && T < (gentle ? 10.6 : H.dark)) { s.look(b.face(V()), .97, 1.9, .5); s.zoom(26 * smooth(H.lit + .3, H.bow + 1, T)); b.tone = .72; b.a.look.head = .75; }
        if (T > H.lit + .5 && T < H.dark) { const u = T > H.bow && T < H.bow + 1.9; b.a.to(u ? BOWS : WAITS, 1.5, 1); if (s.first("expecting", T > H.bow + .1)) s.say("butler-expecting", { at: s.eyes(b.a) }); }
        if (gentle) { if (T > H.bow + 3) { b.shows(s.at(-2.2, 1.5, -7.2)); if (s.first("way", true)) s.say("butler-way", { at: s.eyes(b.a) }); } if (s.first("line", T > H.bow + 5)) { s.partner("butler-who"); mate?.go(null); } b.tick(dt); it.tick(); return; }
        // out, all of it; and he is not there; he is here
        if (s.first("dark", T > H.dark)) { dark(H.near - H.dark); b.light(0, 0); b.show(false); }
        if (s.first("near", T > H.near)) { light(.10); const z = -DESK - .62; b.tone = .80; b.strong = .50; b.put(s.at(.04, 0, z), yaw, BENT); b.light(1, 0); b.a.look.head = 1; s.say("hit", { own: true, gain: .7 }); s.say("butler-way", { at: s.eyes(b.a), wait: .28 }); s.fright(.85, { at: b.at, burn: .25, left: false }); }
        if (b.shown && T > H.near && T < H.gone) { b.at.copy(eye).setY(s.at(0, 0, 0).y).addScaledVector(p.set(Math.sin(yaw + PI), 0, Math.cos(yaw + PI)), .80); b.yaw = yaw; b.a.to(BENT, 3, 1); if (T > H.point) b.shows(s.at(-1.4, 1.35, -DESK - .85), 2.4); b.a.look.square = .6; b.a.look.tilt = .16 * smooth(H.point + .4, H.point + 1.6, T); b.a.to({ jaw: [T > H.near + .28 && T < H.near + 1.7 ? .06 + .22 * Math.abs(Math.sin(t * 9)) : .02] }, 8, 1); b.tick(dt); b.faceTo(eye.clone().addScaledVector(p.set(Math.sin(yaw + PI), 0, Math.cos(yaw + PI)), lerp(.50, .40, smooth(H.point + .5, H.gone - .3, T))).add(V(0, .035, 0))); s.look(b.face(V()), .98, 6, .85); s.stare(.3); s.hush(.8); if (s.first("breath", T > H.point + .8)) s.say("behind", { at: s.eyes(b.a), gain: .5 }); }
        if (s.first("gone", T > H.gone)) { dark(.42); b.light(0, 0); b.show(false); s.say("whoosh", { own: true, gain: .5 }); it.show(true); it.put(s.at(...coat[1].toArray()), facing(coat[1], V(-1.2, 0, -5.4)), AS_A_STAND, FOLDED); } if (s.on("gone", .42)) { light(.3); s.mine("gasp", .8); } if (s.on("gone", .75)) { s.partner("butler-who"); mate?.go(null); } if (T > H.gone + .3) s.look(s.at(OUT.x, OUT.y, OUT.z), .6, 1.4);
      }
      // it was by the stairs
      if (T > 100 || s.since("gone") > .8 || gentle) { if (s.first("coat", d > 5.0)) s.partner("coat-stand"); if (s.pulse("coat", .2, 1.9)) s.look(it.at.clone().setY(it.at.y + 1.55), .8, 1.5); }
      // (its hat goes round after you)
      it.a.look.head = .55 * smooth(5.2, 6.2, d); it.tick(); if (b.shown && T < H.near) b.tick(dt);
    };
  },
};
