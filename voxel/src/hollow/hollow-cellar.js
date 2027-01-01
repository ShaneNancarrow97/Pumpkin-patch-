import * as THREE from "three";
import { GRIPS } from "../ride/ride-hands.js";
import { gallop, posed } from "../ride/ride-puppet.js";
import { BOWED, createLodger } from "./hollow-passage.js";

// The cellar. One lamp on a cord, and somebody has set it going.
//
// It lights one side of the vault and then the other. She is only ever on the
// side that it has just left; and you are given a good deal of time to think
// about that.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, Y = -2.6;
// Metres from the door: the web across the stairs; the tread with somebody under it; and where you stand and watch the lamp.
export const WEB = .95, GRAB = 2.35, WATCH = 6.7;
// And there, in seconds. The lamp is let go at `push` and passes the middle every .93: it lights the far side in the first half of each swing.
const HALF = .93, swings = (n) => 2 + n * HALF;
export const LAMP = Object.freeze({ dim: .7, push: swings(0), looks: swings(1), empty: swings(3), left: swings(5), nobody: swings(7), sheet: swings(8) + .15, gone: swings(9.4), out: swings(10.2), back: 14.1, face: 15.6, scream: 16.5, dark: 17.15, again: 17.6, go: 18.0 });
const SITS = posed(BOWED, { hips: [0, -.43, -.10, 0, 0, 0], spine: [.10, 0, 0], head: [.35, 0, .12], armL: [.05, -.62, .52, .1, -.2, 0, 0, .3, .2, .3], armR: [.05, -.62, .52, .1, -.2, 0, 0, .3, .2, .3], legL: [-.02, 0, .40, 0, 0, 0], legR: [-.02, 0, .40, 0, 0, 0] });
const LISTENS = posed(BOWED, { head: [.45, 0, .30] }), PRESSES = posed(BOWED, { head: [.10, 0, .10], armL: [.30, .10, .62, .2, -1.1, 0, 0, .05, .7, .5] }), STARES = posed(BOWED, { spine: [.12, 0, 0], head: [-.05, 0, .16], jaw: [.05] });

export const CELLAR_SCENE = {
  from: -.6, to: 99,
  play(s) {
    const { set, stage, gentle } = s, L = LAMP, yaw = set.frame.yaw, she = createLodger(stage, s.id), mate = s.mate, eye = V(), p = V(), target = V(), chair = set.rocker, stood = chair.rotation.y, turn = stood + (gentle ? 2.6 : 0), chairAt = s.at(chair.position.x, Y, chair.position.z), lampAt = s.at(.12, Y + 1.8, -8.25), next = stage.doors.find((q) => q.at > set.along + 1), level = set.beam.level, haze = set.haze.level, out = s.at(0, Y + 1.3, -13.2);
    const hand = s.arm({ parent: set.group, side: -1, build: "m", skin: 1, shoulder: V(.02, -2.10, -2.98), size: 1.0 }); hand.wild = .5; let angle = 0, rock = 0, rocks = 0, amp = .10, clock = 0, last = 0, away = 0; const bright = (v) => { set.beam.level = level * v; set.haze.level = haze * v; };
    s.undo(() => { she.show(false); she.a.bare = 0; hand.show(false); bright(1); set.swing(0, .1); chair.rotation.set(0, stood, 0); if (s.own) s.own.left = s.own.right = null; if (set.web) set.web.visible = true; }); she.show(false);
    // the chair, and whoever is in it
    const rocking = (dt, much, quick) => { rock += dt * quick; const a = much * Math.sin(rock); chair.rotation.set(-a, turn, 0, "YXZ"); const n = Math.floor(rock / PI); if (n !== rocks) { rocks = n; if (much > .02) s.say("rock", { at: chairAt, gain: .5 + much * 3 }); } return a; };
    return (d, dt, t) => {
      eye.copy(stage.camera.position); s.dread(.35); s.walk(d < 4.4 ? .74 : .82); clock += dt; if (s.first("behind", d > -.5)) mate?.go({ ahead: -.95, side: .12 });
      // "Mind the step." He is not there when you look, of course.
      if (s.first("step", d > .25)) s.say("butler-step", { at: s.at(-.2, 1.6, .5), gain: .8 }); if (s.first("web", d > WEB - .35)) { s.act("brush"); s.say("web", { own: true, gain: .8 }); } if (s.on("web", .55) && set.web) set.web.visible = false; if (s.on("web", .8)) s.mine("whimper", .4);
      // "Mind the step." There is one missing; and somebody is under the stairs.
      const G = s.halt("grab", GRAB, gentle ? 1.6 : 5.5); if (G >= 0 && G < 40) {
        const hole = s.at(-.10, -1.60, -2.70), own = s.own; s.look(hole, .96, G < 2.5 ? 2.6 : 5, .8); if (own) { own.left = [0, -.17, .10, .05, 0, 0]; own.right = [0, .03, -.07, 0, 0, 0]; }
        if (!gentle) {
          // its fingers first, over the edge of the tread you are on, one after another; then the rest of it
          const come = smooth(.95, 1.9, G), u = smooth(2.5, 2.62, G) * smooth(5.25, 4.9, G), tug = G > 2.7 && G < 4.8 ? .5 + .5 * Math.sin(G * 17) * Math.exp(-1.2 * ((G * 1.4) % 1)) : 0; if (s.first("hand", G > .9)) hand.show(true); hand.stiff = G < 2.5 ? 2 : G < 2.9 ? 7 : 2.6; hand.goal.at.set(lerp(-.13, -.10, u), lerp(lerp(-1.80, -1.50, come), -1.33 - .02 * tug, u), lerp(lerp(-2.78, -2.655, come), -2.57 - .03 * tug, u)); hand.goal.along.set(.06, lerp(lerp(.9, .55, come), .10, u), lerp(lerp(.4, .84, come), .99, u)); hand.goal.across.set(1, .05, .05); hand.goal.grip = u > .3 ? GRIPS.clutch : GRIPS.edge; if (s.first("nails", G > 1.35)) s.say("knuckles", { at: hole, gain: .35 });
          s.zoom(30 * smooth(.3, 1.6, G) * smooth(5.3, 4.9, G)); s.hush(.7 * smooth(.2, 1.2, G) * smooth(2.5, 2.4, G)); if (s.first("caught", G > 2.52)) { s.say("grab", { at: hole, gain: 1.1 }); s.say("hit", { own: true, gain: .8 }); s.fright(.7, { at: hole, left: false }); s.mine("scream", .9); } for (const [i, at] of [[0, 3.2], [1, 3.8], [2, 4.4]]) if (s.first(`tug ${i}`, G > at)) { s.jerk(.35); s.say("creak", { at: hole, gain: .8 }); } if (s.first("free", G > 4.9)) { s.say("cloth", { own: true, gain: .8 }); s.partner("go", .2); } if (G > 5.4) hand.show(false);
        }
      } else if (G >= 40 || d > GRAB + .05) { if (s.own) s.own.left = s.own.right = null; }
      const T = s.halt("watch", WATCH, gentle ? 12 : L.go), far = Math.sin((T - L.push) / HALF * PI);
      // the lamp
      amp += ((gentle ? .16 : T > L.push ? (T > L.again ? .75 : .60) : .10) - amp) * (1 - Math.exp(-dt * 6)); if (T > L.push && T < L.out) angle = amp * far; else angle += (amp * Math.sin(clock * PI / HALF) - angle) * (1 - Math.exp(-dt * 8)); set.swing(angle * .90, angle * .42); { const k = gentle ? 0 : smooth(L.nobody, L.sheet - .3, T) * smooth(L.out + .1, L.out, T); if (k) { set.beam.at.add(p.set(.95, .05, -.62).multiplyScalar(k)); set.beam.aim.lerp(target.set(.42, -.30, .86).normalize(), k).normalize(); } } { const n = Math.floor(clock / HALF); if (n !== last) { last = n; if (amp > .3 && set.beam.level > 1) s.say("creak", { at: lampAt, gain: .30, rate: 1.4 }); } }
      if (d > WATCH - 2.2 && T < 0) s.look(lampAt, .75, 1.3); if (s.first("shine", d > WATCH - 1.4)) s.partner("what-is-that"); if (s.first("sits", d > 3.2)) { she.tone = .60; she.put(chairAt, yaw + turn, SITS); she.a.bare = 0; } const face = V();
      if (gentle) {
        if (she.shown) { she.tip = rocking(dt, .10, 2.4); she.a.look.at = eye; she.a.look.reach = 1.5; she.a.look.head = .9 * smooth(4, 5.5, T); if (T > 0 && T < 11.5) { s.look(p.copy(chairAt).setY(chairAt.y + 1.0), .9, 1.4); s.zoom(18 * smooth(.6, 2, T)); if (T > 5.8) she.a.to({ armL: [.42, .30, .1, .3, 0, .3 * Math.sin(t * 7), 0, .1, .4, .4] }, 2.4, .9); } if (s.first("hi", T > 6.4)) s.mine("relief", .7); she.tick(); } if (T > 11) s.first("on", true); return;
      }
      if (T >= 0 && T < L.go) {
        if (s.first("dim", T > L.dim)) { s.torch(.05, .8); mate?.light(.25, .8); s.say("buzz", { own: true, gain: .4 }); } if (s.first("push", T > L.push - .1)) { s.say("gust", { at: lampAt, gain: .7 }); s.say("creak", { at: lampAt }); }
        s.dread(.45 + .4 * smooth(L.push, L.out, T)); s.hush(.5 * smooth(L.push, L.empty, T)); const lookAt = T < L.left - .5 ? p.copy(chairAt).setY(chairAt.y + .95) : T < L.nobody + .2 ? s.at(-1.15, Y + 1.25, -9.3) : T < L.gone + .4 ? s.at(1.62, Y + 1.25, -7.7) : null; if (lookAt && T > .6 && T < L.out + .2) { s.look(lookAt, .95, 1.8, .5); s.zoom(16 * smooth(1.4, 2.4, T) * smooth(L.sheet, L.sheet - .8, T)); }
        // on the far side, once each time: in her chair; looking round; not in her chair
        if (T < L.empty - HALF * .4) she.tip = rocking(dt, T < L.looks + .3 ? .13 : .13 * smooth(L.looks + .8, L.looks + .3, T), 3.4); else if (T < L.nobody) { rocking(dt, .16 * smooth(L.nobody, L.empty, T), 5.2); }
        if (s.first("looks", T > L.looks + .25)) { she.a.look.at = eye; she.a.look.reach = 2.75; she.a.look.head = 1; she.a.to({ spine: [.05, .5, 0], head: [.0, 0, .32] }, 5, 1); } if (s.first("empty", T > L.empty - HALF * .45)) { she.show(false); she.a.look.head = 0; she.a.look.reach = 1.3; s.say("step-water", { at: s.at(1.4, Y, -10.6), gain: .6 }); s.say("step-water", { at: s.at(.5, Y, -10), gain: .5, wait: .5 }); }
        if (s.on("push", .7)) s.mine("gasp", .7); if (s.first("back turned", T > swings(2) + .35)) s.mine("whimper", .7);
        if (s.first("left", T > L.left - .3)) { she.put(s.at(-1.18, Y, -9.34), yaw + Math.atan2(1.4, 2.6), LISTENS); she.tone = .62; } if (s.first("nobody", T > L.nobody - .35)) { she.show(false); s.say("step-water", { at: s.at(-.2, Y, -9), gain: .7 }); s.say("step-water", { at: s.at(.9, Y, -8.3), gain: .7, wait: .45 }); s.partner("moved", .1); }
        if (s.first("sheet", T > L.sheet - .5)) { she.put(s.at(1.52, Y, -8.24), yaw - .10, LISTENS); she.tone = .4; } if (s.has("sheet") && T < L.gone) { she.a.to(T > L.sheet + 1.0 ? PRESSES : LISTENS, 1.6, 1); if (s.first("touch", T > L.sheet + 1.25)) s.say("cloth", { at: s.at(1.6, Y + 1.3, -7.7), gain: .9 }); }
        // and then it is dark
        if (s.first("out", T > L.out)) { bright(0); she.show(false); s.say("glass", { at: lampAt, gain: .8 }); s.say("buzz", { at: lampAt, gain: .7 }); stage.sparks?.burst(lampAt, { count: 20, speed: 1.2, wild: 1, life: .7 }); s.fright(.3, { at: lampAt, left: false }); mate?.light(0, .1); s.torch(0, .06); }
        if (T > L.out && T < L.face) { s.hush(1); s.dread(.95); if (s.first("click", T > L.out + .7)) s.say("click", { own: true }); if (s.first("back", T > L.back)) { s.torch(.45, .1); s.say("click", { own: true }); } if (T > L.back && T < L.face - .25) s.look(T < L.back + .55 ? s.at(1.6, Y + 1.3, -7.7) : s.at(-1.5, Y + 1.3, -7.8), .9, 2.0, .5); if (s.first("drip", T > L.out + 1.0)) s.say("step-water", { at: C(.3, -1.5, .6), gain: .8 }); }
        if (s.first("off", T > L.face - .28)) { s.torch(0, .03); s.say("buzz", { own: true, gain: .6 }); }
        if (s.first("face", T > L.face)) { away = Math.atan2(s.at(.30, 0, -8).x - eye.x, s.at(.30, 0, -8).z - eye.z); she.put(s.at(.3, Y, -7.3), away + PI, STARES); she.a.bare = 0; she.a.look.at = eye; she.a.look.eyes = 1; she.a.look.head = 0; s.torch(.55, .04); s.mine("gasp", 1); stage.nerves.wide?.(1.5); }
        if (T > L.face && T < L.dark) { const near = lerp(.46, .25, smooth(L.scream - .03, L.scream + .12, T)); target.set(Math.sin(away), 0, Math.cos(away)); p.copy(eye).addScaledVector(target, near); p.y += .005; she.a.bare = smooth(L.face + .35, L.scream - .15, T); she.a.to({ jaw: [T > L.scream - .1 ? 1.15 : .06 + .06 * Math.sin(t * 20) * smooth(L.face + .5, L.scream, T)], head: [T > L.scream - .1 ? -.18 : -.05, 0, .16 + .06 * Math.sin(t * 31) * smooth(L.face + .5, L.scream, T)] }, 8, .8); she.tick(); she.faceTo(p); she.tone = 1.0; s.look(p.clone(), .985, 9, .9); s.stare(.3); s.hush(.9); s.strike(() => stage.camera.position.clone().add(V(.05, -.16, 0)), [1, .90, .76], T > L.scream ? 1.5 : .95, .05, .02); if (s.first("scream", T > L.scream)) { s.say("shriek", { at: s.eyes(she.a), gain: 1.2 }); s.say("hit", { own: true, gain: .9 }); s.fright(1, { at: s.eyes(she.a), burn: .4, left: false }); s.mine("scream", 1, .1); } }
        if (s.first("dark", T > L.dark)) { she.show(false); s.torch(0, .03); s.say("whoosh", { own: true, gain: .6 }); mate?.go({ ahead: 3.6, side: -.30, file: false }); mate?.settle(stage.along); } if (s.first("again", T > L.again)) { bright(1); s.torch(1, .2); mate?.light(1, .3); s.partner("just-run"); s.jerk(.3); }
      }
      // Now go. She is quicker on four than on two.
      if (T > L.go && s.has("again")) {
        const D = d - WATCH, since = s.since("again") - .4; s.run(2.15, 3); s.dread(.95); if (s.first("ahead", true)) { mate?.go({ ahead: 2.2, side: -.30, file: false }); next.push(3); she.put(s.at(-1.0, Y, -4.9), yaw + PI, gallop(0, { low: .40, reach: .50, lift: .28, long: .66 })); she.a.bare = .7; she.tone = .7; she.a.look.at = eye; she.a.look.head = .6; }
        if (she.shown) { const m = set.group.worldToLocal(she.at.clone()), to = set.group.worldToLocal(eye.clone()), dx = to.x - m.x, dz = to.z + .55 - m.z, l = Math.hypot(dx, dz), v = Math.min(3.3, 1.2 + l * .9); she.yaw = yaw + Math.atan2(dx, dz); she.phase += dt * v / 1.15; she.a.to(gallop(she.phase, { low: .40, reach: .50, lift: .28, long: .66 }), 9, .9); she.at.addScaledVector(p.set(Math.sin(she.yaw), 0, Math.cos(she.yaw)), Math.min(v * dt, Math.max(0, l - .5))); she.tick(); const n = Math.floor(she.phase * 2); if (s.first(`splash ${n}`)) s.say("step-water", { at: she.at.clone(), gain: 1, rate: 1.25 }); }
        if (since > .5 && since < 1.7) s.look(she.at.clone().setY(she.at.y + .6), .97, 5, .8); else s.look(out, .9, 3); if (s.first("growl", since > .55)) { s.say("snarl", { at: she.at.clone(), gain: 1 }); s.mine("scream", .8); }
      }
    };
    function C(x, y, z) { return V(x, y, z).applyQuaternion(stage.camera.quaternion).add(stage.camera.position); }
  },
};
