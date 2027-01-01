import * as THREE from "three";
import { AS_A_STAND, FOLDED, LET_DOWN, createCaller } from "./hollow-caller.js";
import { called, taken } from "./hollow-alone.js";

// The dying torch. The lamps go out behind you, one after another and nearer
// each time; then the lantern; then the torch. It comes on again for as long as
// you hit it for, which is not very long, and there is somebody's coat stand in
// the passage that only ever moves while you cannot see it.
//
// You do the hitting. If you do not, your hand will: nobody stands in the dark
// for ever. By then there is nobody beside you to tell you to; what happens in
// this passage before that is in hollow-alone.js.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// Where you stop, and where it stands until then. Then, in seconds from there: when each lamp goes, when the lantern does, and when your torch does.
export const HALT = 8.45, PLACE = Object.freeze([.66, -6.05]), LAMPS = Object.freeze([[1, .7], [3, 1.9], [2, 2.7], [4, 3.4]]), LANTERN = 4.2, DIES = 6.3;
// Every time it is hit: how long it burns, and how long the dark before it lasts if you leave it to your own hand. The dark is never shorter than LEAST, however hard you hit it: that is when things happen. (It also keeps it under two flashes a second.)
export const LIGHTS = Object.freeze([{ burn: 1.05, wait: 2.7 }, { burn: .70, wait: 2.3 }, { burn: .06, wait: 2.2 }, { burn: .56, wait: 1.2 }, { burn: .42, wait: 1.9 }, { burn: 3.55, wait: 1.7 }]), LEAST = .55, STRIKE = .13, DROP = 2.86;
// How it stands when it has nearly got to you: hooks down, and its head coming up.
const NEARLY = Object.freeze({ ...LET_DOWN, spine: [.10, 0, .04], head: [.30, 0, .22], jaw: [.18], armL: [.16, -.90, .22, 0, 0, 0, 0, .25, .6, .3], armR: [.14, -.92, .18, 0, 0, 0, 0, .3, .6, .3] });
// And folded up under the ceiling: its hips over your head and its feet flat to the plaster, a hand on either wall. `u` is how far it has let itself down from there, until it hangs before you by its feet.
const HIPS = 1.614, ROOST = [0, 2.60, -HALT + .47], above = (u) => ({ hips: [0, 0, 0, 0, 0, 0], spine: [lerp(.16, .05, u), 0, 0], legL: [.36, lerp(1.19, 1.27, u), lerp(-.27, -.02, u), .3, .5, 1.25], legR: [.30, lerp(1.13, 1.25, u), lerp(-.27, -.02, u), .3, .4, 1.15] });

export const TORCH = {
  with: [taken, called], from: -.6, to: 14.4,
  play(s) {
    const { set, stage, gentle } = s, it = createCaller(stage, s.id), { a } = it, mate = s.mate, next = stage.doors.find((q) => q.at > set.along + 1), yaw = set.frame.yaw, back = yaw + PI, you = s.at(0, 1.58, -HALT), eye = V(), p = V(), target = V(), hits = [];
    let n = 0, on = false, since = 0, due = null, taps = 0, over = null, begun = null, fell = null, looked = 0;
    const burns = (l, v, seconds) => set.lamps[l].now(v, seconds), put = (x, z, turn, pose, size) => { if (!it.shown) it.show(true); it.put(s.at(x, 0, z), turn, pose, size); };
    for (const l of set.lamps) l.now(.72); const stands = () => { put(...PLACE, yaw - .30); it.tip = it.glint = 0; it.tone = .5; }; stands(); const before = taken(s, it), behind = called(s, it, stands); s.undo(() => { it.show(false); it.hatOn(); stage.lean = null; stage.power.torch = 1; stage.mood.sky = 1; for (const l of set.lamps) l.now(1); });
    s.late(() => it.after());

    // --- what it does while it is dark
    const steps = (list) => { for (const [wait, x, y, z, name, gain, rate] of list) s.say(name, { at: s.at(x, y, z), wait, gain, rate }); };
    function move() {
      const mild = [[.60, -6.05], [.50, -6.45], [.50, -6.45], [.34, -6.95], [.26, -7.35], [.26, -7.35]][n]; if (gentle && mild) { put(...mild, back - .25); if (n) steps([[.3, mild[0], .1, mild[1], "step-boards", .8, .8]]); return; }
      if (n === 0) put(...PLACE, back - .35);
      if (n === 1) { it.show(false); steps([[.55, .6, .4, -6.0, "creak", 1, .72], [1.45, .3, .1, -5.6, "step-boards", .8, .8]]); s.partner("moved", 9); }
      if (n === 2) steps([[1.25, .1, 1.2, -4.6, "joints", .42, .9]]);
      if (n === 3) { p.copy(stage.camera.position); s.say("gap-breath", { at: p.clone().lerp(s.at(1.0, 1.75, -HALT - .5), .45), wait: .35, gain: 1.5, rate: .8 }); put(-.04, -HALT + 2.15, back + .05); }
      if (n === 4) { steps([[.22, -.05, .1, -6.4, "step-boards", 1.3, 1.15], [.40, .05, .1, -6.9, "step-boards", 1.5, 1.2], [.56, 0, .1, -7.4, "step-boards", 1.7, 1.25], [.95, 0, 1.9, -7.6, "clack", 1, 1]]); put(.03, -HALT + .92, back, NEARLY, .77); it.hatAt(s.at(.42, .002, -6.75), 2.1); a.look.head = .9; }
      if (n === 5) { steps([[.24, -.93, 1.2, -7.7, "wall-slap", 1, 1], [.46, .93, 2.0, -7.9, "wall-slap", 1.1, .95], [.72, -.3, 2.9, -8.1, "wall-slap", 1.2, .85]]); overhead(); }
    }
    const roost = (u) => { const f = lerp(PI / 2, PI, u), [x, y, z] = ROOST; it.tip = f; it.yaw = yaw; it.size = 1; it.at.copy(s.at(x, y - HIPS * Math.cos(f), z - HIPS * Math.sin(f))); };
    function overhead() { put(ROOST[0], ROOST[2], yaw, { ...above(0), head: [.2, 0, 0], jaw: [.05] }, 1); roost(0); it.hatAt(s.at(.42, .002, -6.75), 2.1); it.hands.armL.at = s.at(.93, 2.40, ROOST[2] + .36); it.hands.armR.at = s.at(-.93, 2.46, ROOST[2] + .22); a.root.position.copy(it.at); a.root.rotation.set(it.tip, it.yaw, 0, "YXZ"); a.settle(); it.tick(); a.settle(); }
    const hit = (t) => { const P = stage.body.acts.get("slap"); if (P) hits.push(P.t + STRIKE - .01); due = t + STRIKE; };

    return (d, dt, t) => {
      if (before(d, dt, t) || behind(d, dt, t)) return; const alone = !!mate?.away;
      const T = s.halt("dark", HALT, () => over !== null && t - over > (gentle ? 2.2 : 3.0)), past = T > 900, now = (name, when) => s.first(name, T >= when && T < when + 1.2); if (past) { it.show(false); return; }
      const tapped = s.taps - taps; taps = s.taps; eye.copy(stage.camera.position);

      // --- on the way there: past it, near enough to touch
      if (T < 0) {
        s.dread(.22 + .22 * smooth(3, 7.6, d)); s.walk(d < 2.6 ? .95 : .66); if (s.first("wasn't it", d > 3.0 && d < 5)) s.partner("stand-moved"); if (s.pulse("wasn't it", .2, 2.6)) s.look(s.at(PLACE[0], 1.45, PLACE[1]), .8, 1); if (d > 5.0 && d < 6.4) s.look(s.at(PLACE[0], 1.7, PLACE[1]), .45, .8);
        // its empty sleeve lifts in the wind of you; and its hat goes after you a little way, when you have gone by
        a.wind.set(0, 0, 0).addScaledVector(p.set(-Math.sin(yaw), 0, -Math.cos(yaw)), 5 * Math.exp(-(((d - 6.3) / .5) ** 2))); a.look.at = stage.camera.position; a.look.head = .30 * smooth(6.5, 7.8, d); a.look.reach = 2.4;
        if (s.first("pop", d > 7.3)) { burns(0, 0, .3); s.say("gas-out", { at: set.lamps[0].at.clone().applyMatrix4(set.group.matrixWorld), gain: 1.2 }); } it.tick(); return;
      }

      // --- you turn round, with all of you
      it.tone = lerp(.5, .33, smooth(3, 6, T)); const turned = smooth(.45, 1.75, T), away = over === null ? 0 : smooth(over + (gentle ? 1.6 : 2.5), over + (gentle ? 2.8 : 3.5), t); stage.lean = { at: you, yaw: back, weight: turned * (1 - away), roll: 0 };
      s.dread(T < LANTERN ? .5 : over === null ? .72 + .2 * (n / 6) : lerp(.75, .5, smooth(over, over + 3, t))); s.hush(T < 3.4 ? .4 : over === null ? .92 : .6);
      if (now("behind", .55)) mate?.stand(s.at(-.44, 0, -HALT - .72), back, .9); if (T > LANTERN) mate?.feel("hiding", .5);
      for (const [l, when] of LAMPS) if (now(`lamp ${l}`, when)) { burns(l, gentle && l > 2 ? .16 : gentle ? .05 : 0, .22); s.say("gas-out", { at: set.lamps[l].at.clone().applyMatrix4(set.group.matrixWorld), gain: 1.1 + .25 * (when / 3.4) }); }
      if (now("lantern", LANTERN)) { if (alone) s.say("clack", { at: s.at(PLACE[0], 1.3, PLACE[1]), gain: .8 }); else { mate?.light(0, .14); s.say("puff", { at: mate?.face ?? you }); } } if (now("gone", LANTERN + .45)) { if (alone) s.mine("whimper", .7); else s.partner("lights-gone"); }

      // --- the torch
      const lit = T < DIES; stage.mood.sky = gentle ? 1 : lerp(1, .10, smooth(3.4, 4.4, T) * (1 - (over === null ? 0 : smooth(over, over + 2, t)))); let level = 1;
      if (lit) { if (now("buzz", DIES - 1.35)) s.say("buzz", { own: true, gain: .9 }); const q = DIES - T; level = q > 1.3 ? 1 : q > 1.16 ? .35 : q > .74 ? .9 : q > .62 ? .22 : q > .34 ? .7 : .7 * smooth(0, .34, q) + .06; if (now("get ready", DIES - .5)) s.act("slap", { hits, long: 99, tilt: .1, sound: "tap-torch" }); }
      else if (over === null) {
        if (begun === null) { begun = since = t; s.say("click", { own: true }); move(); s.partner("hit-it", .75); } if (alone && s.first("come on", t - begun > .75)) s.mine("come-on", .8); s.ask("tap"); const L = LIGHTS[n], q = t - since;
        if (!on) {
          level = 0; if (due === null && n < 6 && q > LEAST && (tapped > 0 || q > L.wait + (n ? 0 : .5))) hit(t);
          if (n === 6) { fell ??= t; const quick = [.62, .80, .97, 1.13, 1.30, 1.47]; const k = quick.findIndex((w, i) => q > w && !s.has(`quick ${i}`)); if (k >= 0) { s.first(`quick ${k}`); const P = stage.body.acts.get("slap"); if (P) hits.push(P.t); if (k === 3) level = .12; } if (q > 1.66 || (q > 1.0 && tapped > 1)) { over = t; s.say("click", { own: true, gain: 1.3 }); } }
          else if (due !== null && t >= due) { due = null; on = true; since = t; looked = 0; stage.nerves.wide(.5 + L.burn * .6); }
        } else {
          level = q < .05 ? .55 : q > L.burn - .10 ? .45 : 1; if (n === 2) level = .22;
          if (q > L.burn) { on = false; since = t; n++; s.say("click", { own: true, gain: .7 }); if (n < 6) move(); }
        }
      } else level = t - over < .05 ? .5 : 1;
      stage.power.torch = level;

      // --- what your eyes are on, and what is there
      const q = t - since; target.copy(s.at(0, 1.45, -5.6)); if (T < LANTERN + .6) target.copy(s.at(T > 1.6 ? .35 : 0, 1.5, T < 2.4 ? -4.2 : -6)); else if (over === null) { if (n === 0) target.copy(s.at(.45, 1.45, -6.1)); if (n === 3) target.copy(s.at(-.02, 1.5, -HALT + 2.15)); if (n === 4) it.face(target); if (gentle && it.shown) target.copy(it.at).setY(it.at.y + 1.5); }
      let speed = 1.2, strict = on ? .7 : 0;
      if (!gentle && on && n === 5) {
        // nobody. And then a little plaster comes down past your eyes
        if (s.first("nobody", q > .42)) s.mine("relief", .8); if (s.first("above", q > 1.05)) { s.say("creak", { at: s.at(0, 2.8, -HALT + .5), gain: 1.1, rate: .9 }); s.say("crumbs", { at: s.at(0, 2.7, -HALT + .4), gain: .9 }); stage.smoke.puff(s.at(0, 2.62, -HALT + .42), { way: V(0, -.5, 0), size: .03, grow: .18, thick: 1.1, life: 1.6 }); }
        // it is over you, and has been. It looks at you the wrong way up; and lets go of the walls
        if (q > 1.28) { it.face(target); speed = 1.15; strict = .95; } const g = q - DROP, u = smooth(0, .15, g); a.look.at = eye; a.look.head = .95 * smooth(1.7, 2.2, q); a.look.square = lerp(.35 * smooth(2.0, 2.6, q), 1, u); a.look.tilt = PI + .24 * smooth(2.1, 2.7, q) + .10 * Math.sin(t * 31) * u; it.glint = smooth(1.7, 2.2, q); a.to({ ...above(u), jaw: [g < 0 ? .06 + .34 * smooth(2.3, 2.8, q) : 1.08] }, g < 0 ? 3 : 14, .8);
        if (g > 0) {
          roost(u); if (s.first("now", true)) { it.hands.armL.at = it.hands.armR.at = null; s.say("caller-scream", { at: s.eyes(a) }); s.say("hit", { own: true, gain: .7 }); s.fright(1, { at: s.at(0, 1.6, -HALT + .4), burn: .5, left: false }); } for (const [arm, x] of [["armL", .17], ["armR", -.17]]) s.reach(a, arm, p.set(x, -.10 + .02 * Math.sin(t * 23 + x), .10).applyAxisAngle(V(0, 1, 0), yaw).add(eye).clone(), [.3, -.4, 0, 0, .28, 1.1, .3], 9, .8);
          if (s.on("now", .22)) s.mine("scream"); speed = 6; strict = 1; s.rattle(.9 * smooth(.6, .1, g)); it.tone = 1.15; s.zoom(14 * u); s.strike(() => stage.camera.position.clone().add(V(.07, .17, 0)), [1, .86, .66], 1.5, .05, .02); if (s.on("now", .58)) s.say("grab", { own: true });
        }
      }
      if (over !== null) { const g = t - over; if (g > .55 && g < 2.3 && !gentle) { target.copy(s.at(-.12, .06, -7.75)); speed = 1.5; } if (g < 2.6) strict = .6; }
      if (T > .5 && away < .5) s.look(target, .96, speed, strict); if (n > 2 && on) s.stare(.3);

      // --- it
      if (gentle) { a.look.at = eye; a.look.head = 0; if (it.shown) a.to({ head: [1.25 - .55 * (n > 3 ? .5 + .5 * Math.sin(t * 3.2) : 0), 0, 0] }, 3, .9); } else if (n === 3 || n === 4) { a.look.at = eye; a.look.square = 0; it.glint = n === 4 ? 1 : 0; }
      if (!gentle && n === 6 && it.shown) { it.show(false); it.tip = 0; it.glint = 0; steps([[.12, .9, 2.7, -7.2, "wall-slap", .9, .95], [.34, -.9, 2.7, -5.4, "wall-slap", .7, .95], [.60, .9, 2.7, -3.4, "wall-slap", .5, .95], [.95, 0, 1.5, -.3, "door-slam", .5, .9]]); if (alone) s.mine("whimper", .8); else s.partner("whimper", .5); it.hatAt(s.at(-.12, .002, -7.75), .7); }
      if (over !== null && !gentle && s.first("its hat", true)) { it.hatAt(s.at(-.12, .002, -7.75), .7, true); }
      it.tick(); if (!gentle && on && n === 5 && q > DROP + .06) { const u = smooth(DROP + .06, DROP + .17, q), to = eye.clone().add(p.set(0, .015, .315).applyAxisAngle(V(0, 1, 0), yaw)); it.faceTo(it.face(V()).lerp(to, u)); }

      // --- and on
      if (over !== null) { const g = t - over; if (s.first("light again", g > .02)) { stage.body.stop("slap"); if (gentle) { mate?.light(1, .6); s.mine("relief", .7); } } if (s.first("run", g > (gentle ? 1.0 : 1.75))) s.partner(gentle ? "is-it-over" : "just-run"); if (s.first("they go", g > (gentle ? 1.8 : 2.3))) { mate?.go({ ahead: 1.35 }); mate?.light(1, 1.2); } if (g > 2) s.walk(gentle ? .95 : 1.75, 1.6); if (s.first("on we go", d > 11.4)) mate?.go(null); }
    };
  },
};
