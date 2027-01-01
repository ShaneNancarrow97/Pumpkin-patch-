import * as THREE from "three";
import { GRIPS } from "../ride/ride-hands.js";
import { posed, STAND } from "../ride/ride-puppet.js";
import { createDouble, LIT } from "./hollow-double.js";
import { createPatient, LAID, STOOP } from "./hollow-patient.js";
import { SLAB } from "./hollow-rooms.js";

// The storm laboratory. Somebody is lying on the table under a sheet, and one
// hand of theirs reaches as far as the floor.
//
// It is the dummy, of course. Then a hand slaps the glass behind you; and when
// you look back at the table, the dummy is holding on to the edge of it.
//
// What gets up is two people. The big one cannot see you, as long as you are
// down behind the table and quiet. The other one is on its back, and is asleep.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// Metres from the door: where you look at it, and where you hide from it.
export const TABLE = 2.85, HIDE = 4.25;
// Seconds from when you stop at the table.
export const LIES = Object.freeze({ dummy: .9, slap: 3.0, back: 4.7, says: 6.5, starts: 8.0, fails: 10.2, flash: 11.4, torch: 12.2, clank: 13.3, go: 14.6 });
// The thunder chamber, which goes between `torch` and `clank`: what stands there in each flash, and what is under it.
export const STORM = Object.freeze({ dark: 1.9, flashes: [[2.6, -.42, -7.15], [4.5, -.50, -5.75], [6.2, -.36, -4.75]], close: 8.1, who: 9.4, falls: 10.6, asks: 11.5, black: 13.1, long: 13.9 });
// And from when you are down behind it: it stops, and what feels for you under the table; then you look over the top.
export const DOWN = Object.freeze({ sets: .5, stops: 3.9, hand: 4.9, near: 7.7, sniff: 8.7, leaves: 9.5, turns: 10.2, up: 11.2, lids: 12.9, sees: 13.8, help: 14.7, still: 16.4, blow: 17.5, black: 18.3, run: 18.8 });
export const KIND = Object.freeze({ flash: 3.2, falls: 5.6, wave: 7.2, go: 11.4 });
/* the hand in the tank, next to one of yours */
const BIG = 1.35, DOWNED = [.14, -.97, .04, 0, 0, 0, 0, .25, .1, .3], UNDER = posed(LIT, { spine: [.02, 0, 0], armR: DOWNED, armL: DOWNED, jaw: [-.16] });
const CROUCHED = posed(STAND, { hips: [0, -.52, -.10, .25, 0, 0], spine: [.42, 0, 0], head: [-.25, 0, .05], jaw: [-.05], armL: [-.06, .28, .40, .9, .6, 0, 0, .8, .1, .5], armR: [.04, -.50, .50, .4, .2, 0, -.3, 1.4, -.1, .9], legL: [.05, 0, .26, 0, .2, .2], legR: [.05, .02, -.24, .5, .2, .2] });

// How cloth lies over whoever is on the table: nowhere lower than they are, and drawn straight from each place where it touches to the next. `points` are theirs, from the middle of the table top.
const NU = 26, NV = 40, WIDE = 1.5, LONG = 2.6;
export function draped(points) {
  const W = NU + 1, G = new Float32Array(W * (NV + 1)), edgeX = SLAB.w / 2 + .03, edgeZ = SLAB.l / 2 + .03; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) if (Math.abs(i / NU - .5) * WIDE < edgeX && Math.abs(j / NV - .5) * LONG < edgeZ) G[j * W + i] = .014;
  for (const [x, y, z] of points) { if (y < 0 || Math.abs(x) > edgeX || Math.abs(z) > edgeZ) continue; const i = (x / WIDE + .5) * NU, j = (z / LONG + .5) * NV; for (const a of [Math.floor(i), Math.ceil(i)]) for (const b of [Math.floor(j), Math.ceil(j)]) { const o = b * W + a; if (G[o] !== undefined) G[o] = Math.max(G[o], y + .014); } }
  const H = G.slice(); for (let n = 0; n < 60; n++) for (let j = 1; j < NV; j++) for (let i = 1; i < NU; i++) { const o = j * W + i; G[o] = Math.max(H[o], G[o] + 1.2 * ((G[o - 1] + G[o + 1] + G[o - W] + G[o + W]) / 4 - G[o])); } return G;
}

export const LABORATORY = {
  from: -.6, to: 14,
  play(s) {
    const { set, stage, gentle } = s, L = LIES, K = STORM, D = DOWN, S = SLAB, yaw = set.frame.yaw, mate = s.mate, it = createPatient(stage, s.id), { a } = it, sheet = set.sheet, storm = s.bought("thunder-chamber") && !gentle, wait = storm ? K.long : 0, go = gentle ? KIND.go : L.go + wait, eye = V(), p = V(), q = V(), target = V(), next = stage.doors.find((d) => d.at > set.along + 1), home = set.storm.level;
    const other = storm ? createDouble(stage, `${s.id} other`, { who: mate?.a.name ?? (stage.voice === "f" ? "mate-m" : "mate-f"), torch: false }) : null, hand = s.arm({ parent: set.group, side: 1, build: "m", skin: 2, shoulder: V(-2.45, .75, -3.52).divideScalar(BIG), size: BIG }), low = s.lamp({ colour: [.50, .72, 1.0], level: 0, at: V(), reach: 9 }), sneer = s.lamp({ colour: [.95, .90, 1.0], level: 0, at: V(), reach: 7 }), at = (x, y, z, out = V()) => set.group.localToWorld(out.set(x, y, z));
    const under = { tall: (mate?.a.name ?? "mate-m") === "mate-m" ? 1.97 : 1.82, broad: .36, deep: .27 }, pale = s.lamp({ colour: [.62, .78, 1.15], level: 0, at: V(), reach: 12 });
    let G = null, flat = null, lean = 0, rise = 0, crack = -9, power = 0, steps = 0, struck = false, shown = "none";
    hand.wild = .25; hand.stiff = 5; it.show(false); other?.show(false); it.onFist = (w) => s.say("thud", { at: w.clone(), gain: .38, rate: .8 }); it.onStep = (n) => s.say(n % 2 ? "clank" : "barefoot", { at: it.at.clone(), gain: n % 2 ? .8 : .55 });
    const arc = (v, high = 0) => { set.ladder.level = v; set.ladder.a.y = set.ladder.b.y = lerp(1.35, 2.15, high); set.ladder.a.x = 2.18 - .12 * high * high; set.ladder.b.x = 2.49 + .12 * high * high; set.spark.level = 2.4 * v; }, lit = { arc: 1 };
    s.undo(() => { it.show(false); it.awake = it.mouth = 0; other?.show(false); hand.show(false); stage.lean = null; stage.power.torch = 1; stage.crouch = 0; set.flash.value = 0; arc(1, 0); set.ladder.level = 1; if (mate) mate.still = null; lay(null); next.hold = false; });
    s.late(() => { if (it.shown) it.follow(1 / 60); });

    // --- the sheet: over somebody, or over nothing, or standing up
    function lay(grid, breath = 0, slide = 0) {
      shown = grid ? "over" : "flat"; sheet.mesh.visible = true; sheet.lay((u, v) => {
        const sx = (u - .5) * WIDE, sz = (v - .5) * LONG, ex = S.w / 2, ez = S.l / 2, ox = Math.max(0, Math.abs(sx) - ex), oz = Math.max(0, Math.abs(sz) - ez), x = clamp(sx, -ex, ex), z = clamp(sz, -ez, ez), i = clamp((x / WIDE + .5) * NU, 0, NU - .001), j = clamp((z / LONG + .5) * NV, 0, NV - .001), I = Math.floor(i), J = Math.floor(j), f = i - I, h = j - J, o = J * (NU + 1) + I, w = NU + 1;
        const up = grid ? (grid[o] * (1 - f) + grid[o + 1] * f) * (1 - h) + (grid[o + w] * (1 - f) + grid[o + w + 1] * f) * h : .016 + .018 * (.5 + .5 * Math.sin(sx * 13 + sz * 5)) * (.5 + .5 * Math.sin(sz * 9 - sx * 4)), chest = breath * .035 * Math.exp(-(((sz - .35) / .30) ** 2) - (sx / .26) ** 2), mouth = -breath * .030 * Math.exp(-(((sz - .88) / .055) ** 2) - ((sx + .0) / .055) ** 2), fall = ox + oz, fold = Math.min(1, fall * 6) * .020;
        return [S.x + Math.sign(sx) * ((ox > 0 ? ex + .016 + .04 * ox : Math.abs(x)) + (ox > 0 ? fold * (1 + Math.sin(sz * 15 + 1)) : 0)) - slide * .1, Math.max(.012, S.y + Math.max(.012, up + chest + mouth) - fall), S.z + Math.sign(sz) * ((oz > 0 ? ez + .016 + .04 * oz : Math.abs(z)) + (oz > 0 ? fold * (1 + Math.sin(sx * 15)) : 0))];
      });
    }
    // over somebody on their feet, so tall and so broad; `off` 0 to 1: it slides from them
    function cover(x, z, { tall = 1.66, broad = .25, deep = .17, turn = 0, off = 0, time = 0, tail = 1 }) {
      shown = "up"; const c = Math.cos(turn), n = Math.sin(turn), e = off * off; sheet.mesh.visible = true; sheet.lay((u, v) => {
        const sx = (u - .5) * WIDE, sz = (v - .5) * LONG, r = Math.hypot(sx, sz), A = Math.atan2(sz, sx), crown = smooth(0, .20, r), shoulder = smooth(.18, .46, r), drop = Math.max(0, r - .46), fold = .030 * Math.min(1, drop * 2.4) * Math.sin(A * 9 + 1.3 * Math.sin(A * 2)) + .012 * drop * Math.sin(time * 1.3 + A * 3);
        let R = .105 * crown + shoulder * .06 + .10 * drop, y = tall - .15 * crown ** 2 - .17 * shoulder - drop; let px = Math.cos(A) * (R + shoulder * (broad - .165) + fold), pz = Math.sin(A) * (R + shoulder * (deep - .165) + fold); if (y < .012) { const over = .012 - y; px += Math.cos(A) * over * .8 * tail; pz += Math.sin(A) * over * .8 * tail; y = .012 + .012 * (1 + Math.sin(A * 9)); }
        if (e) { const heap = .03 + .11 * Math.exp(-r * 2.2) * (1 + .5 * Math.sin(A * 5 + r * 9)); y = lerp(y, heap, clamp(e * 1.25 - .25 * (1 - r / 1.5))); px = lerp(px, Math.cos(A) * (.25 + .28 * r) + .05 * Math.sin(r * 14), e); pz = lerp(pz, Math.sin(A) * (.22 + .25 * r) + .30, e); }
        return [x + px * c + pz * n, y, z - px * n + pz * c];
      });
    }
    // Who it is, to the last crease.
    function bodied() { const P = a.mesh.geometry.attributes.position, out = []; for (let i = 0; i < P.count; i++) { a.mesh.applyBoneTransform(i, p.fromBufferAttribute(P, i)); set.group.worldToLocal(p); if (p.y > S.y) out.push([p.x - S.x, p.y - S.y, p.z - S.z]); } return draped(out); }
    const putDown = () => { it.put(at(S.x + .15, S.y + .235, S.z - .93), yaw + PI, LAID); it.tip = -PI / 2; it.tone = .62; a.look.head = 0; a.look.eyes = 0; it.lay(); a.tick(0, { still: true }); G = bodied(); lay(G); };
    const lightning = (v) => { crack = stage.time; power = v * (gentle ? .4 : 1); s.say("thunder", { at: at(.3, 6, -4.4), gain: .45 + .5 * v, wait: .12 }); };
    const weather = (t) => { const u = t - crack, f = u < 0 || u > 1.6 ? 0 : power * (Math.exp(-u * 7) + .6 * Math.exp(-(((u - .42) / .09) ** 2))); set.flash.value = .05 + 1.5 * f; set.storm.level = home * (.55 + 13 * f); return f; };

    // Gently: it is shy. It has only the one sheet, and is under it.
    const kindly = (d, dt, t) => {
      const W = KIND, x = 1.02, z = -6.35; s.dread(.25); s.walk(.9); const T = s.halt("table", TABLE, W.go); weather(t); arc(lit.arc * .7, .5 + .5 * Math.sin(t * 1.3)); if (T < 0) { if (s.first("flat", true)) lay(null); return; } if (T > 200) return;
      mate?.stand(at(-.95, 0, -2.75), yaw + PI - .5, 1.0); if (T < 1.0) s.look(at(S.x, 1.1, -3.8), .9, 1.5); if (s.first("dummy", T > L.dummy)) s.partner("what-is-that"); if (s.first("flash", T > W.flash)) { lightning(.7); it.tone = .75; it.put(at(x, 0, z), yaw, posed(STAND, { spine: [.16, 0, 0], head: [.12, 0, 0] })); it.awake = 0; }
      if (T > W.flash) { const off = smooth(W.falls, W.falls + .7, T), y = a.mesh.visible ? .10 * smooth(W.falls - 1.3, W.falls - .8, T) * smooth(W.falls - .1, W.falls - .5, T) : 0; if (off < 1 || !s.has("lies")) cover(x, z + .16, { tall: 2.24 - y, broad: .52, deep: .46, off, time: t }); if (off >= 1) s.first("lies"); s.look(it.face(p), .95, 1.7, .5); s.zoom(12 * smooth(W.flash, W.flash + 1, T)); s.torch(1, .1); if (s.first("off", T > W.falls)) { s.say("cloth", { at: it.at.clone(), gain: .8 }); s.say("sparks", { at: at(2.3, 1.6, -6.7), gain: .3 }); } a.look.at = eye; a.look.head = .8 * smooth(W.falls, W.falls + 1, T);
        if (T > W.wave) { const u = Math.sin(t * 6.5); a.to({ armR: [.45, .15, .45, .3, -.1, .3 * u, 0, .15, .45, .4], spine: [.38, 0, .04], head: [-.3, 0, .22], jaw: [.12] }, 2.6, .9); it.awake = 1; it.eyes = eye; } if (s.first("relief", T > W.wave + .8)) s.mine("relief", .8); if (s.first("bye", T > W.go - 1.1)) { s.partner("come-on"); mate?.go(null); } it.tick(); }
    };

    return (d, dt, t) => {
      eye.copy(stage.camera.position); if (gentle) { kindly(d, dt, t); if (d > TABLE + .3 && it.shown) { a.look.at = eye; if (d < 7.4) s.look(it.face(p), .6, 1.2, .3); it.tick(); } return; }
      if (d > HIDE + .6 && !s.has("down")) { if (s.first("late", true)) { it.show(false); lay(null); } weather(t); return; }
      if (s.first("laid", true)) putDown(); weather(t); const T = s.halt("table", TABLE, go), now = (name, when, clock = T) => s.first(name, clock >= when && clock < when + 1.2); s.walk(.85); s.dread(.45);

      if (T < L.fails) arc(lit.arc * (T < L.starts ? .30 : 1), T < L.starts ? .5 + .5 * Math.sin(t * .9) : ((T - L.starts) * .62) % 1); else if (!struck) arc(0);
      if (T < L.torch) { s.bed("rain-glass", .30, { at: at(.3, 3.4, -4.4) }); if (d > .4) s.bed("buzz", .10, { at: at(2.3, 1.6, -6.7) }); }
      if (T < 0) { if (d > 1.1) s.look(at(S.x, 1.15, -3.9), .9, 1.3); if (shown !== "over") lay(G); it.tick(); return; }

      // --- the table
      if (T < L.flash) {
        if (s.first("beside", true)) mate?.stand(at(-.62, 0, -2.10), yaw + PI - .45, 1.0); const head = at(S.x, 1.20, -3.62), edge = at(S.x - .42, .96, -4.02);
        if (T < L.slap) { s.look(T < 1.7 ? head : at(.30, .55, -3.95), .96, 1.5, .5); s.zoom(12 * smooth(.3, 1.6, T)); } if (now("dummy", L.dummy)) s.partner("a-dummy");
        // somebody in the second tank would like you to know that they are not one
        if (now("slap", L.slap)) { hand.show(true); s.say("wall-slap", { at: at(-2.04, 1.35, -3.4), gain: 1.15, rate: 1.25 }); s.say("hit", { own: true, gain: .5 }); s.say("glass-sing", { at: at(-2.04, 1.35, -3.4), gain: .4 }); stage.nerves.wide(1.2); s.fright(.55, { at: at(-2, 1.3, -3.4) }); mate?.startle(.8, at(-2, 1.3, -3.4)); s.mine("gasp", .9, .1); }
        if (s.has("slap")) { const u = T - L.slap, slip = smooth(.5, 2.0, u); hand.goal.at.set(-2.42 + lerp(.10, .305, smooth(-.02, .05, u)), lerp(1.30, .80, slip), -3.5 + .085).divideScalar(BIG); hand.goal.along.set(.10, 1, .28); hand.goal.across.set(-.27, 0, .96); hand.goal.grip = slip > .3 ? GRIPS.loose : GRIPS.splay; if (u < L.back - L.slap) s.look(at(-2.05, lerp(1.45, 1.15, slip), -3.42), .97, 5, .8); s.zoom(26 * smooth(.05, .25, u) * smooth(1.7, 1.3, u), 5); if (u > 2.4) hand.show(false); if (now("squeak", L.slap + .6)) s.say("squeak", { at: at(-2.05, 1.2, -3.4), gain: .35, rate: .7 }); set.tanks[1].lamp.level = .40 + 1.1 * smooth(0, .06, u) * smooth(2.4, 1.4, u); }
        // and the one on the table has got hold of it
        if (s.has("slap") && T > L.slap + .3) { s.reach(a, "armL", edge, [.55, -.25, 0, .6, 1.05, .12, .7], 5, 1); if (T > L.back && T < L.starts + .3) { s.look(T < L.says ? edge : head, .97, 2.1, .6); s.zoom(20 * smooth(L.back, L.says, T)); s.hush(.7 * smooth(L.back, L.back + 1, T)); } }
        const breath = T > L.back ? smooth(L.back, L.back + 1.2, T) * (.5 + .5 * Math.sin((T - L.back) * 2.3 - 1.3)) : 0; if (T > L.back) lay(G, breath * 1.25); if (T > L.back) s.bed("wet-breath", .55 * smooth(L.back, L.says, T), { at: head }); if (now("says", L.says)) s.partner("breathing"); if (now("nails", L.back + .9)) s.say("scrape", { at: edge, gain: .5 });
        // The machine does the rest by itself.
        if (now("starts", L.starts)) { s.say("crank", { at: at(1.6, 1.3, -8), rate: .7 }); s.say("lamp-off", { at: at(1.6, 1.3, -8), gain: .8, rate: 1.3 }); s.say("arc", { at: at(2.3, 1.6, -6.7), gain: 1 }); set.surgery.level *= 1.25; } if (T > L.starts) { s.dread(.8); s.rattle(.10 * smooth(L.starts, L.fails, T)); if (T > L.starts + .3) s.look(T < L.starts + 1.3 ? at(2.2, 1.7, -6.7) : head, .95, 2.2, .5); if (now("arc 2", L.starts + 1.1)) { s.say("arc", { at: at(2.3, 1.6, -6.7), gain: 1.1, rate: 1.2 }); s.partner("no-no"); } if (now("sits", L.fails - .55)) s.say("cloth", { at: head, gain: 1 }); const u = smooth(L.fails - .6, L.fails, T); if (u) { a.to({ spine: [.55 * u, 0, 0], head: [.35 * u, 0, 0] }, 4, 1); for (const k of [0]) lay(G.map((y, i) => { const z = Math.floor(i / (NU + 1)) / NV - .5; return y + .34 * u * smooth(.06, .36, z) * smooth(.56, .40, Math.abs(i % (NU + 1) / NU - .5) * 1.6 + k); }), 0); } }
        if (now("fails", L.fails)) { s.say("sparks", { at: at(2.3, 1.6, -6.7), gain: 1.1 }); s.say("lamp-off", { at: at(S.x, 2.5, S.z), gain: 1.1 }); stage.sparks?.burst(at(2.3, 1.9, -6.7), { count: 34, speed: 2.6, wild: 1, life: .9 }); s.fright(.35, { at: head }); set.surgery.level = 0; lit.arc = 0; for (const k of set.tanks) k.lamp.level *= .25; s.torch(0, L.torch - L.fails); mate?.light(.06, .1); it.show(false); hand.show(false); }
        if (T > L.fails) { s.hush(.95); s.dread(.9); if (now("off it", L.fails + .45)) s.say("barefoot", { at: at(1.4, 0, -4.8), gain: .9 }); if (s.has("off it") && shown !== "flat") lay(null); s.look(head, .96, 2); } else it.tick(); return;
      }
      // --- nobody
      if (T < go && !s.has("down")) {
        if (now("flash", L.flash)) { lay(null); lightning(.75); } if (now("torch", L.torch)) { s.torch(.6, .1); mate?.light(.55, .5); s.partner("off-table", .1); } const W = T - L.torch; s.hush(.6); s.dread(.8); if (W < 1.3) s.look(at(S.x, 1.0, -4.0), .97, 1.9, .5);
        if (storm && W > 0) thunder(W, now, t); const N = T - wait; if (N > L.clank - .1) { const over = at(1.9, .9, -6.9); if (now("clank", L.clank, N)) { s.say("clank", { at: over, gain: 1 }); mate?.startle(.4, over); } s.look(over, .95, 2.4, .5); if (now("hide", L.clank + .55, N)) s.partner("hide"); } return;
      }

      // --- down behind it
      const H = s.halt("down", HIDE, D.run); if (H > 200) return; if (s.first("down", true)) { mate?.stand(at(-.42, 0, -4.98), yaw + PI - 1.2, 1.9); mate?.light(.05, .6); lay(null); other?.show(false); } if (H < 0) { s.run(1.5, 3); s.look(at(S.x, .6, -4.3), .9, 2); stage.power.torch = lerp(stage.power.torch, .30, 1 - Math.exp(-dt * 4)); return; }
      if (H < D.run) {
        if (s.first("crouched", H > .15)) { if (mate) mate.still = CROUCHED; s.say("cloth", { own: true, gain: .6 }); } rise = smooth(D.up, D.up + 1.5, H); lean = smooth(0, .9, H) * smooth(D.run, D.black + .1, H);
        const jump = smooth(D.blow - .02, D.blow + .10, H), shake = .004 * Math.sin(t * 21) * smooth(D.hand, D.near, H) * (1 - rise); stage.lean = lean > .001 ? { at: at(lerp(.13, .16, rise) - .30 * jump, lerp(.56, 1.33, rise) + shake, lerp(-4.0, -4.2, rise)), yaw: yaw - PI / 2, weight: lean, roll: .06 * (1 - rise) } : null; stage.power.torch = lerp(.22, .55, rise); s.hush(.55); s.dread(H > D.hand ? .95 : .8);
        // two bare feet, an iron brace, and a fist
        if (s.first("sets", H > D.sets)) { it.tone = .62; it.put(at(1.62, 0, -6.95), yaw, STOOP); it.tip = 0; it.awake = it.mouth = 0; a.look.at = null; a.look.head = 0; }
        if (it.shown) {
          const spot = at(1.60, .28, -3.9, p).clone(); low.at.copy(at(2.02, .42, -4.9)); low.level = 2.1 * smooth(D.sets, D.sets + .8, H) * (1 - .7 * rise);
          if (H < D.stops) { it.go(dt, .90 * smooth(D.stops, D.stops - .5, H), yaw); s.look(q.copy(it.at).setY(it.at.y + .18).lerp(spot, .2), .92, 1.8, .5); s.hold(.3); }
          else if (H < D.turns) {
            if (s.first("stops", true)) s.cease("clank", .1); const turn = smooth(D.stops + .1, D.stops + .9, H); it.yaw = yaw - PI / 2 * turn; it.at.lerp(at(1.90, 0, -4.10, q), 1 - Math.exp(-dt * 2.4));
            const down = smooth(D.hand - .5, D.hand + .1, H) * smooth(D.leaves + .5, D.leaves, H), far = smooth(D.hand + .2, D.near, H), pat = Math.abs(Math.sin((H - D.hand) * 3.1)) * (1 - smooth(D.near - .7, D.near, H)); a.to({ ...STOOP, hips: [0, lerp(-.12, -.52, down), lerp(0, .12, down), lerp(.14, .42, down), 0, 0], spine: [lerp(.66, .98, down), -.35 * down, 0], legL: [.10, 0, .24, 0, .3, .3], legR: [.10, 0, -.18, .2, .4, .3] }, 3, 1, ["hips", "spine", "head", "legL", "legR", "jaw"]);
            if (down > .05) { s.reach(a, "armL", at(lerp(1.20, .60, far), .115 + .07 * pat, lerp(-4.0, -3.98, far) + .10 * Math.sin((H - D.hand) * 1.5) * (1 - far), target), [.3, ...a.wrist("armL", p.set(-1, -.05, 0).applyAxisAngle(V(0, 1, 0), yaw), q.set(0, 1, 0)), lerp(.45, .10, far), .35 + .2 * Math.sin(t * 4), .3], 6, 1); const n = Math.floor((H - D.hand) * 3.1 / PI); if (n > steps) { steps = n; if (H < D.near - .3) s.say("slap", { at: target.clone(), gain: .5, rate: .7 }); } } else a.to({ armL: STOOP.armL }, 3, 1);
            if (H > D.hand - .2 && H < D.leaves + .4) { s.look(at(lerp(1.1, .42, far), lerp(.14, .04, far), -3.98), .96, 1.9, .5); s.zoom(16 * smooth(D.hand, D.near, H)); s.hold(.4); s.stare(.3); } s.bed("wet-breath", .8, { at: s.eyes(a) }); if (s.first("sniff", H > D.sniff)) s.say("snuffle", { at: s.eyes(a), gain: 1 }); if (s.first("nails on tile", H > D.near - .5)) s.say("scrape", { at: target.clone(), gain: .55 }); if (s.first("gone by", H > D.leaves)) s.say("clank", { at: it.at.clone(), gain: .9 });
          } else {
            // It has its back to you; and you look over the top.
            const turn = smooth(D.turns, D.turns + .9, H), B = H - D.still, face = it.small(V()); if (H < D.blow) { it.yaw = yaw - PI / 2 - PI * turn; it.at.lerp(at(1.46, 0, -4.16, q), 1 - Math.exp(-dt * 2)); a.to({ ...STOOP, spine: [.60 + .03 * Math.sin(t * 1.9), 0, .03] }, 2.2, 1); if (s.first("turned", true)) s.say("clank", { at: it.at.clone(), gain: .6 }); }
            s.look(face, .97, H < D.up + .6 ? 1.4 : 2.4, .6); s.zoom(38 * smooth(D.up + .8, D.sees, H) * (H < D.blow ? 1 : 0)); sneer.at.copy(eye).add(q.set(0, -.12, 0)); sneer.level = .55 * smooth(D.up + .5, D.lids, H) * (H < D.blow ? 1 : 0);
            it.eyes = H > D.sees ? eye : face.clone().add(q.set(-1, -.6, .5).applyAxisAngle(V(0, 1, 0), yaw)); it.awake = smooth(D.lids, D.lids + .7, H); if (s.first("sees", H > D.sees)) { s.say("knuckles", { at: face, gain: .25 }); stage.nerves.wide(1.2); s.stare(.8); mate?.feel("hiding", 4); } it.mouth = H > D.help && H < D.help + 1.9 ? .35 + .5 * Math.abs(Math.sin((H - D.help) * 5.2)) : H > D.blow ? 1 : .05;
            // in the voice of whoever is crouching beside you, who has not said a word
            if (s.first("help", H > D.help)) s.say(stage.voice === "f" ? "help-us-m" : "help-us-f", { at: face, gain: 1.05 }); if (H > D.help - .4 && H < D.blow) s.hush(.95); if (s.first("hears", B > 0)) { s.say("joints", { at: s.eyes(a), gain: .7 }); s.cease("wet-breath", .1); } if (B > 0 && H < D.blow) { a.to({ spine: [.34, .5 * smooth(0, .9, B), 0], head: [-.25, .95 * smooth(.1, .8, B), .1] }, 3, 1); s.hold(.5); s.hush(1); }
            if (H >= D.blow) {
              const g = H - D.blow, u = smooth(0, .12, g); if (s.first("blow", true)) { it.show(true); s.say("bellow", { at: eye.clone().add(q.set(.4, 0, 0)), gain: 1.25 }); s.say("boom", { own: true, gain: .8 }); s.say("pound", { at: at(.5, .95, -4), gain: 1.2 }); stage.nerves.wide(.7); s.fright(1, { at: eye.clone(), burn: .35, left: false }); s.mine("scream", 1); s.jerk(.5); it.yaw = yaw - PI / 2; a.settle(); a.look.at = eye; a.look.head = 1; a.look.square = .9; a.look.eyes = 1; }
              if (H < D.black) { target.copy(at(1, 0, 0)).sub(at(0, 0, 0)).setY(0).normalize(); a.look.tilt = -.18 + .08 * Math.sin(t * 33); a.to({ ...STOOP, hips: [0, -.22, .10, .40, 0, 0], spine: [.92, 0, 0], jaw: [1.15], armR: [.5, .1, .6, .2, -.6, 0, 0, .3, .7, .4] }, 16, .8); s.reach(a, "armL", at(.30, .99, -3.66), [.4, -.3, 0, 0, .2, .6, .3], 16, .8); it.tick(); it.faceTo(q.copy(eye).addScaledVector(target, lerp(.95, .37, u)).add(V(0, .01, 0))); it.tone = .9; s.look(it.face(V()), .99, 8, 1); s.rattle(.9 * smooth(.8, .1, g)); s.strike(() => stage.camera.position.clone().add(V(0, -.15, 0)), [.86, .92, 1], 1.5, .05, .02); if (s.first("bolt", g > .03)) lightning(.9); }
              else if (s.first("black", true)) { it.show(false); s.torch(0, D.run - D.black); mate && (mate.still = null); mate?.light(1, .2); mate?.go({ ahead: 2.0, side: -.3, file: false }); a.look.square = a.look.tilt = 0; s.say("glass", { at: at(1.4, 1, -3.4), gain: .9 }); s.partner("just-run", .2); }
            }
          }
          if (it.shown && !(H >= D.blow && H < D.black)) it.tick();
        }
        return;
      }

      // --- run. It comes round the table; and it is rather large for where it is going.
      stage.lean = null; stage.power.torch = 1; const R = H - D.run; if (d < 7.5) s.run(2.35, 3); s.dread(1); if (s.first("runs", true)) { stage.crouch = 0; it.tone = .7; it.put(at(1.50, 0, -4.1), yaw + PI, STOOP); a.look.at = eye; a.look.head = .8; a.look.square = 0; it.awake = 1; it.eyes = null; lit.arc = 1; s.say("arc", { at: at(2.3, 1.6, -6.7), gain: 1 }); next.push(2.2); }
      const hit = at(1.93, 1.72, -6.72); if (!struck) { arc(.9, ((R * .9) % 1)); set.surgery.level = 0; const m = set.group.worldToLocal(p.copy(it.at)); if (m.z > -5.95) { it.go(dt, 2.5, yaw + PI + .05); if (s.first("roar", R > .25)) s.say("snarl", { at: it.at.clone(), gain: 1.1 }); } else { struck = true; s.first("struck", true); } s.look(it.face(V()), R > .25 && R < 1.5 ? .95 : .2, 4, .5); it.tick(); }
      if (struck) {
        // what it takes hold of is the wrong thing to take hold of
        const U = s.since("struck"), live = smooth(2.3, 1.9, U); if (s.first("caught", true)) { s.say("sparks", { at: hit, gain: 1.3 }); s.say("bellow", { at: it.at.clone(), gain: .8, rate: .92 }); stage.sparks?.burst(hit, { count: 50, speed: 3.4, wild: 1, life: 1.1 }); s.fright(.5, { at: hit, left: false }); }
        it.yaw += (yaw + PI - .55 - it.yaw) * (1 - Math.exp(-dt * 5)); set.ladder.level = 1.6 * live; set.ladder.a.copy(set.group.worldToLocal(a.spot("hand_l", p))); set.ladder.b.set(2.49, 1.9, -6.75); set.spark.level = live * (5 + 2 * Math.sin(t * 8)); set.spark.at?.set?.(1.9, 1.7, -6.45); const tremble = .05 * live * Math.sin(t * 57);
        a.to({ hips: [tremble, lerp(-.30, -.10, live), 0, .05, 0, tremble], spine: [lerp(.9, .10, live) + tremble, .15, tremble], head: [lerp(.5, -.5, live), 0, tremble * 3], jaw: [1.0 * live], armR: [.7, .35 * live - .6 * (1 - live), .2, 0, 0, 0, 0, .1, .6, .3], legL: [.08, 0, .1, 0, .2, .2], legR: [.08, 0, -.1, 0, .2, .2] }, 8, .8); if (live > .1) s.reach(a, "armL", hit, [.2, 0, 0, 0, .9, .3, .5], 9, .9); else a.to({ armL: STOOP.armL }, 2, 1); it.mouth = live; it.tick();
        if (U < 1.9) { s.look(it.face(V()), .9, 3, .6); } if (s.pulse("struck", .5, .01)) s.say("arc", { at: hit, gain: 1 }); if (s.first("again", U > .8)) { s.say("sparks", { at: hit, gain: .8 }); stage.sparks?.burst(hit, { count: 30, speed: 2.6, wild: 1, life: .9 }); } if (s.first("dies", U > 2.3)) { s.say("lamp-off", { at: hit, gain: 1 }); s.say("thud", { at: it.at.clone(), gain: .9 }); set.ladder.level = 0; set.spark.level = 0; lit.arc = 0; }
      }
      if (s.first("out", d > 7.55)) { s.mine("whimper", .8); mate?.go(null); }
    };

    // Whoever is under it, standing as still as they can.
    function stood(x, z) { const o = at(x, 0, z); if (!other.shown) { other.put(o, yaw, posed(STAND, { jaw: [-.16] })); other.a.look.head = 0; } other.rest(o, yaw, UNDER, 6); }
    // Nearer with each flash; and then right before you, and you know the boots.
    function thunder(W, now, t) {
      const dark = W > K.dark && W < K.close, last = W >= K.close && W < K.black; if (now("storm out", K.dark, W)) { s.torch(0, K.close - K.dark); s.say("buzz", { own: true, gain: .5 }); mate?.light(0, .1); s.mine("whimper", .6); }
      pale.level = dark ? 9 * weather(t) : 0; if (dark) { s.hush(.9); s.dread(.95); s.look(at(-.42, 1.4, -6.6), .97, 2.2, .7); { K.flashes.forEach(([when, x, z], i) => { if (now(`flash ${i}`, when, W)) { lightning(.6); pale.at.copy(at(x + .7, 2.5, z + 1.5)); stage.nerves.wide(.8); if (i) s.mine("gasp", .5 + .2 * i); } if (W > when - .5 && W < (K.flashes[i + 1]?.[0] ?? K.close) - .5) { cover(x, z, { time: t, turn: .1 * i, ...under }); stood(x, z); s.zoom(14 - 6 * i); } }); for (const [i, w] of [[0, 3.6], [1, 5.3], [2, 7.0]]) if (now(`slides ${i}`, w, W)) s.say("dragged", { at: at(-.4, 0, -6 + i), gain: .35, rate: .7 }); if (W > K.close - .5) { cover(-.30, -3.86, { time: t, ...under }); stood(-.30, -3.86); } } }
      if (last || (dark && W > K.close - .5)) {
        const off = smooth(K.falls, K.falls + .55, W), x = -.30, z = -3.86; if (s.first("there", true)) { stood(x, z); other.a.look.eyes = 1; } other.gaze.copy(W > K.asks - .4 ? eye : at(x, 1.3, z + 3)); other.a.look.head = .9 * smooth(K.falls + .5, K.asks, W); other.rest(at(x, 0, z), yaw, posed(LIT, { spine: [.02, 0, 0], head: [0, 0, .26 * smooth(K.asks + .6, K.asks + 1.2, W)], armR: [.14, -.97, .04, 0, 0, 0, 0, .25, .1, .3], armL: [.14, -.97, .04, 0, 0, 0, 0, .25, .1, .3], jaw: [W > K.asks && W < K.asks + .9 ? -.16 + .13 * Math.abs(Math.sin(W * 11)) : W > K.black - .55 ? .9 : -.16] }), 6);
        if (off < 1) cover(x, z, { time: t, off, ...under }); else if (s.first("heap", true)) cover(x, z, { off: 1 }); if (last) { s.hush(.9); s.dread(.95); if (now("close", K.close, W)) { s.torch(.7, .05); mate?.light(.4, .4); s.fright(.45, { at: at(x, 1.5, z) }); stage.nerves.wide(.7); s.mine("gasp", 1); } s.look(at(x, 1.50, z), .97, 4, .7); s.zoom(8 * smooth(K.close, K.falls, W)); if (now("who", K.who, W)) s.partner("whos-that"); if (now("falls", K.falls, W)) s.say("cloth", { at: at(x, 1.2, z), gain: 1 }); if (now("asks", K.asks, W)) s.say(stage.voice === "f" ? "is-that-you-m" : "is-that-you-f", { at: other.face(), gain: .9 }); if (now("gape", K.black - .55, W)) { s.say("wraith", { at: other.face(), gain: .8 }); s.fright(.7, { at: other.face(), left: false }); } if (W > K.black - .55) { s.rattle(.4); s.zoom(20, 4); } }
      }
      if (now("storm over", K.black, W)) { s.torch(0, .6); s.say("lamp-off", { own: true, gain: .8 }); mate?.light(0, .05); other.show(false); lay(null); mate?.light(.5, .8); }
    }
  },
};
