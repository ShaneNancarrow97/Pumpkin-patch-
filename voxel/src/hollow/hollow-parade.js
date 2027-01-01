import * as THREE from "three";
import { lettering } from "../ride/ride-fx.js";
import { GRIPS } from "../ride/ride-hands.js";
import { createKit } from "../ride/ride-kit.js";
import { posed, reaching, STAND } from "../ride/ride-puppet.js";
import { createButler } from "./hollow-butler.js";
import { createClown } from "./hollow-clown.js";
import { stroll } from "./hollow-company.js";
import { createFigure } from "./hollow-figure.js";

// The spectral parade, for a house that has bought it. It comes through the
// third passage when you think that it is over: your friend is just saying so.
//
// Time stands still: for the clock, for the dust, for the flames, and for your
// friend, in the middle of a step and of a word. It does not stand still for
// you; and not for those who come round the corner now, one behind the other,
// with a hand on the next one's shoulder, to a drum. There is something on the
// drum for you to read. And behind the fifth of them nobody walks, though the
// one after that has his hand on a shoulder there.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
// They all keep step: metres to a pair of steps, metres a second, and so the time from one beat of the drum to the next. Where they go: out of the side arm, round the corner, and along the middle.
const PAIR = .94, PACE = .75, BEAT = PAIR / PACE, LANE = .02, CORNER = .6, FAR = -10, ARC = CORNER * PI / 2;
export function route(l) {
  if (l >= 0) return { x: LANE, z: FAR + CORNER + l, yaw: 0 }; if (l < -ARC) return { x: LANE - CORNER + l + ARC, z: FAR, yaw: PI / 2 }; const q = -l / CORNER; return { x: LANE - CORNER + CORNER * Math.cos(q), z: FAR + CORNER - CORNER * Math.sin(q), yaw: q };
}
// Who walks there, and how far before the place that is free; how low they hold their heads; and how far each has to lean out to see past the one behind.
export const ROW = Object.freeze([
  { who: "clown", ahead: 3.38, bow: .20, out: .52, tone: .70 }, { who: "bride", ahead: 2.66, bow: .42, out: .40, tone: .60, bare: .95 }, { who: "convict", ahead: 2.00, bow: .46, out: .27, tone: .80, limp: .4 }, { who: "granny", ahead: 1.34, bow: .30, out: .14, tone: .58 }, { who: "lodger", ahead: .68, bow: .44, out: 0, tone: .62, bare: .8 },
]);
const LAST = -.68;
// Metres in: where your friend begins to say it, and where you come to a stand. Then in seconds from the moment that everything stops: you put a hand on them; the drum, far off; you get out of the way, and your light goes out; and the drum stops too, and the free place is before you.
export const STILL = Object.freeze({ says: 2.0, at: 5.35, lantern: 1.0, face: 1.9, touch: 2.3, drum: 4.3, beats: 12, wall: 6.0, torch: 6.9, gas: Object.freeze([[4, 1], [2, 3], [0, 4], [1, 5], [3, 8]]), read: Object.freeze([12.0, 13.85]), friend: Object.freeze([17.1, 18.0]) });
export const STANDS = STILL.drum + STILL.beats * BEAT;
// From there: every head comes round; the glove; what he has to say; the door; and the drum goes on, with you. How far along you hear him say the rest; and when you are through.
export const MORE = Object.freeze({ turn: 1.5, all: 3.0, glove: 4.5, way: 5.2, door: 6.3, go: 7.1, hand: .55, friend: 6.3, back: Object.freeze([1.15, 2.0]), burn: Object.freeze([1.75, 2.15]), step: 5.15, gone: 6.72 });
// And then it goes on, from the very word; they turn round; why have we stopped?; you see what you have in your hand; somebody blows it out; it was not them.
export const ON = Object.freeze({ word: .42, turns: 1.3, why: 2.0, candle: Object.freeze([1.0, 2.0]), again: 3.7, blown: 4.9, notme: 5.9, torch: 6.2, come: 7.3, go: 8.0 });
// The gentle house: a walk with a drum, and everybody in a good mood.
export const KINDLY = Object.freeze({ pace: .95, from: -2.2, tune: .6, bows: 2.6, go: 17.5 });
const COLD = [.26, .56, 1], WARM = [1, .60, .28], GRIP = .075, WICK = .345;
const CANDLE = [.02, -.36, .56, .30, .35, 0, .35, 1.45, -.1, .9], LIES = [.34, .12, .35];

// A candle in a fist. It stands upright whatever the hand does.
function candle(stage, key, strong = .34) {
  const all = stage.spare ??= new Map(), old = all.get(key); if (old) return old;
  const mesh = new THREE.Mesh(stage.models.geometry("candlestick", "near"), stage.wardrobe.scan("candlestick")), flame = stage.flames.light(V(), { high: .046, wide: .015, level: 0 }), lamp = stage.desk.lamp({ colour: [...WARM], level: 0, flick: "candle", reach: 14 }); mesh.name = key; mesh.frustumCulled = false; mesh.visible = false; stage.wood.add(mesh);
  const me = {
    mesh, flame, lamp, lit: 0, show(on) { mesh.visible = on; if (!on) me.lit = flame.level = lamp.level = 0; return me; },
    cold(v) { flame.cold = v; flame.free = lamp.free = !!v; lamp.colour.set(...(v ? COLD : WARM)); return me; },
    at(fist, yaw = 0, tip = 0) { mesh.rotation.set(tip, yaw, 0, "YXZ"); mesh.position.copy(V(0, -GRIP, 0).applyEuler(mesh.rotation)).add(fist); mesh.updateMatrixWorld(true); mesh.localToWorld(flame.at.set(0, WICK, 0)); lamp.at.copy(flame.at).y += .03; flame.level = me.lit; lamp.level = strong * me.lit; },
  };
  all.set(key, me); return me;
}

// The drum: it hangs before his belly with its two skins to either side, and on the one that you see something is written. `root` is the middle of it, and the one who carries it looks along z.
const R = .29, D = .135, RED = [1.25, .16, .12], CREAM = [1.55, 1.42, 1.15], GILT = [1.9, 1.25, .30];
function drum(stage) {
  const all = stage.spare ??= new Map(), old = all.get("the drum"); if (old) return old; const root = new THREE.Group(), stick = new THREE.Group(), k = createKit({ seed: 791 }), b = createKit({ seed: 792 }), round = (i, n, r, x) => [x, Math.cos(i / n * 2 * PI) * r, Math.sin(i / n * 2 * PI) * r];
  stage.wardrobe.own("sign drum", () => lettering(stage.night, [["ROOM", 1], ["FOR ONE", .74], ["MORE", 1]], { w: 512, h: 512, colour: "#4a120c", worn: .34, weight: 800, seed: 77, font: "'Rockwell', 'Playbill', 'Bodoni MT Black', Georgia, serif" }));
  k.at({ roll: PI / 2 }, () => { k.turned("linen", [[R - .006, -D], [R - .006, D]], { sides: 30, tone: RED }); for (const s of [-1, 1]) { k.turned("walnut", [[R - .004, s * (D - .040)], [R + .010, s * (D - .038)], [R + .012, s * (D - .002)], [R - .002, s * (D + .004)]].sort((p, q) => p[1] - q[1]), { sides: 30, tone: GILT, crisp: true }); } });
  for (const s of [-1, 1]) k.sheet("linen", 30, 5, (u, v) => { const a = u * 2 * PI * s, r = v * (R - .004); return [s * (D - .004 - .006 * (1 - v) ** 2), Math.cos(a) * r, -Math.sin(a) * r]; }, { tone: CREAM, per: .5 });
  k.sheet("sign drum", 1, 1, (u, v) => [D + .0022, (v - .5) * .40, (.5 - u) * .40], { fit: (u, v) => [u, v], tone: 1 });
  for (let i = 0; i < 9; i++) for (const e of [-.5, .5]) k.tube("sack", [round(i + .5 + e, 9, R + .006, -D + .03), round(i + .5, 9, R + .006, D - .03)], .0052, { sides: 5, tone: 1.9 });
  for (const s of [-1, 1]) k.tube("rust", [[s * .09, R + .004, -.04], [s * .12, R + .10, -.26], [s * .15, .55, -.52], [s * .13, .58, -.62]], .013, { sides: 5, tone: [.5, .30, .18] });
  b.tube("walnut", [[0, 0, -.05], [0, 0, .10], [0, 0, .235]], .0078, { sides: 7, tone: 1.2 }); b.at({ z: .262, lean: PI / 2 }, () => b.turned("linen", Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI; return [Math.sin(a) * .046, -Math.cos(a) * .040]; }), { sides: 14, tone: [1.1, 1.0, .82] }));
  const of = (n) => stage.wardrobe.of(n); root.add(k.build(of, { name: "the drum" })); stick.add(b.build(of, { name: "drumstick" })); for (const g of [root, stick]) { g.visible = false; stage.wood.add(g); }
  const me = { root, stick, show(on) { root.visible = stick.visible = on; } }; all.set("the drum", me); return me;
}

// What is on the other side of the door: nothing. It is as black as that from wherever you look, and whoever goes in is not seen any farther than they have gone.
function nothing(stage, parent) {
  const all = stage.spare ??= new Map(), old = all.get("nothing"); if (old) return old;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 2.2), new THREE.ShaderMaterial({ name: "nothing", glslVersion: THREE.GLSL3, vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "layout(location = 0) out highp vec4 pc_out; void main() { pc_out = vec4(0., 0., 0., 1.); }", side: THREE.DoubleSide }));
  m.name = "nothing"; m.position.set(0, 1.08, .03); m.userData.casts = false; m.visible = false; parent.add(m); all.set("nothing", m); return m;
}

// It is given the walk down the passage after you have got up (hollow-turn.js), every tick of it, and says whether it is going on.
export function parade(s) {
  const { set, stage, gentle, mate } = s, yaw = set.frame.yaw, lamps = set.lamps, door = set.door, eye = V(), p = V(), q = V(), c = V(), place = (x, y, z) => s.at(x, y, z), seat = (v) => stage.seat.worldToLocal(v), C = (x, y, z, out = V()) => out.set(x, y, z).applyQuaternion(stage.camera.quaternion).add(stage.camera.position), friend = stage.voice === "f" ? "m" : "f", cut = friend === "m" ? 3.40 : 3.20;
  const row = ROW.filter((w) => stage.models.has(w.who)).map((w) => ({ ...w, f: w.who === "clown" ? createClown(stage, `${s.id} parade`) : createFigure(stage, w.who, `${s.id} parade`), light: w.who === "clown" ? null : candle(stage, `candle of the ${w.who}`), fist: V() })), him = createButler(stage, `${s.id} parade`), box = drum(stage), dark = nothing(stage, set.group), own = candle(stage, "your candle", .30), leader = row.find((w) => w.who === "clown"), maid = row.find((w) => w.who === "lodger");
  const HERE = -STILL.at - FAR - CORNER; let tap = 1, chest = null, line = null, mine = false;
  // A gas lamp that burns for them, and not for you: blue, whatever the clock does. Or as it was.
  const blue = (i, on) => { const w = lamps[i], tint = stage.wardrobe.glow(`gas passage ${i}`).uniforms.uTint.value; w.warm ??= w.lamp.colour.clone(); on ? w.lamp.colour.set(...COLD) : w.lamp.colour.copy(w.warm); w.lamp.free = on; for (const f of w.fires) { f.cold = on ? 1 : 0; f.free = on; } on ? tint.setRGB(.20, .66, 2.3) : tint.setRGB(1, 1, 1); };
  const away = () => { for (const w of row) { w.f.show(false); w.f.a.bare = 0; w.light?.show(false); } him.show(false); box.show(false); line = null; };
  const lit = () => { for (const [i, l] of lamps.entries()) { if (i < 2) blue(i, false); l.now(1); } };
  const over = () => { stage.stopped = false; mate?.freeze(false); away(); own.show(false); mine = false; stage.body.upright = stage.body.low = 0; stage.lean = null; dark.visible = false; if (door) { if (door.blank) door.force(0, 60); door.blank = false; } stage.power.torch = 1; lit(); };
  s.undo(over); away(); own.show(false);
  s.late((dt, t) => { carry(t); him.after(dt, t); if (mine) own.at(stage.seat.localToWorld(stage.body.fist.clone()), yaw, 0); });

  // What they hold, once they have moved.
  function carry(t) {
    for (const w of row) { if (!w.light?.mesh.visible) continue; const a = w.f.a; a.spot("hand_r", p); if (a.at.middle_01_r !== undefined) { a.spot("middle_01_r", w.fist).lerp(p, .3); } else w.fist.copy(p); w.light.at(w.fist, w.f.yaw, .03 * Math.sin(t * 1.3 + w.ahead)); }
    if (!leader?.f.shown || !chest) return; const a = leader.f.a; box.root.position.copy(chest.at); box.root.rotation.set(chest.lean, chest.yaw, chest.roll, "YXZ"); box.root.updateMatrixWorld(true);
    a.spot("middle_01_l", p).lerp(a.spot("hand_l", q), .3); box.stick.position.copy(p); box.stick.up.set(0, 1, 0); box.stick.lookAt(box.root.localToWorld(c.set(D + .030 + .20 * tap, -.02, .03))); box.stick.updateMatrixWorld(true);
  }

  // All of them, when the free place is so far along, at so many metres a second. `round` 0 to 1: they have all turned their heads to you. `free`: whoever walks in it, or nobody.
  function march(dt, t, L, v, { round = 0, up = 1, shoulder = null, butler = true } = {}) {
    line ??= { u: 0 }; line.u += clamp((v > .05 ? 1 : 0) - line.u, -dt * 3.2, dt * 3.2); const phase = (L - HERE) / PAIR, g = stroll(phase, { stride: PAIR, sway: .020, swing: 0, hunch: .09 }), still = { hips: STAND.hips, legL: STAND.legL, legR: STAND.legR }, beat = phase - Math.floor(phase), cold = gentle ? 0 : 1;
    tap = v > .05 ? smooth(.03, .24, beat) * (1 - smooth(.80, 1, beat)) : 1; let front = null;
    for (const [i, w] of row.entries()) {
      const { f, light } = w, a = f.a, l = L + w.ahead, r = route(l), here = l > -3.5 && r.z < .42; if (f.shown !== here) { if (here) { f.put(place(r.x, 0, r.z), yaw + r.yaw, posed(STAND, { head: [w.bow, 0, 0], armR: CANDLE })); light?.cold(cold).show(true); if (w === leader) { box.show(true); f.awake = gentle ? 1 : 0; } } else { f.show(false); light?.show(false); if (w === leader) box.show(false); } }
      if (!here) { front = w; continue; } f.at.copy(place(r.x, 0, r.z)); f.yaw = yaw + r.yaw; f.pace = v; f.tone = w.tone; const walks = line.u > .5, out = w.out * round, limp = w.limp ? .03 * Math.max(0, Math.sin(phase * 6.283)) : 0;
      a.to({ hips: walks ? [g.hips[0], g.hips[1] - limp, g.hips[2], g.hips[3], g.hips[4], g.hips[5]] : [out * .42, -.01 * out, 0, 0, .30 * round, -out * .16], legL: walks ? g.legL : still.legL, legR: walks ? g.legR : still.legR }, walks ? 9 : 4, 1);
      a.to({ spine: [(w === leader ? .02 : .16) + g.spine[0] * line.u, .62 * round + g.spine[1] * line.u, -out * .52], head: [w.bow * (1 - round), 0, 0] }, 3.4, .9); a.look.at = eye; a.look.head = round; a.look.eyes = round; a.look.reach = 2.45; a.bare = (w.bare ?? 0) * round;
      // one hand for the candle, and one for whoever goes before you
      if (w === leader) { const h = f.a.at; chest = { at: p.set(0, 1.045 + .6 * a.get("hips", 1), .635).applyAxisAngle(V(0, 1, 0), f.yaw).add(f.at).clone(), yaw: f.yaw, lean: .02, roll: .3 * a.get("hips", 5) }; c.set(D + .17 + .17 * tap, .10 + .05 * tap, -.15).applyAxisAngle(V(0, 1, 0), f.yaw).add(chest.at); const b = [...reaching(a, "armL", c), .30, ...a.wrist("armL", p.set(-.55, -.45, .70).applyAxisAngle(V(0, 1, 0), f.yaw).clone(), q.set(.45, .55, .70).applyAxisAngle(V(0, 1, 0), f.yaw).clone()), 1.45, -.1, .9]; a.to({ armL: b }, beat > .78 ? 9 : 5, .9); c.set(-.02, R - .03, -.09).applyAxisAngle(V(0, 1, 0), f.yaw).add(chest.at); a.to({ armR: [...reaching(a, "armR", c), .5, .1, 0, 0, .8, .2, .5] }, 4, .9); void h; }
      else {
        a.to({ armR: CANDLE }, 4, .9); const at = front?.f.shown ? front.f.a.spot("upperarm_l", c).clone() : null; if (gentle) { const wave = smooth(1.6, .9, Math.abs(r.z + STILL.at + .25)); a.to({ armL: wave > .2 ? [.42, .30, .28, .4, 0, .30 * Math.sin(t * 7 + i), 0, .1, .5, .4] : g.armL }, 3, .9); }
        else if (at) { at.y += .055; at.addScaledVector(p.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)), -.16); a.to({ armL: [...reaching(a, "armL", at), .25, ...a.wrist("armL", p.clone().setY(-.18).normalize(), V(0, 1, 0)), ...LIES] }, 4, .95); }
      }
      if (light) light.lit = setAt(light.flame.at) > -.06 ? Math.max(0, light.lit - dt * 9) : light.lit + clamp(up - light.lit, -dt * 1.6, dt * 1.6); f.tick(); front = w;
    }
    // and he who walks behind nobody
    if (!butler) return; const r = route(L + LAST), here = L + LAST > -3.5 && r.z < .42; if (him.shown !== here) { if (here) { him.hand = "r"; him.chill(cold); him.put(place(r.x, 0, r.z), yaw + r.yaw, posed(STAND, { armR: CANDLE })); him.light(1, .8); } else him.show(false); } if (!here) return;
    him.at.copy(place(r.x, 0, r.z)); him.yaw = yaw + r.yaw; const walks = line.u > .5; him.a.to({ hips: walks ? g.hips : still.hips, legL: walks ? g.legL : still.legL, legR: walks ? g.legR : still.legR }, walks ? 9 : 4, 1); him.a.to({ spine: [.06, .5 * round, 0], head: [.16 * (1 - round), 0, 0], armR: CANDLE }, 3.2, .9); him.a.look.at = eye; him.a.look.head = him.a.look.eyes = round; him.a.look.reach = 2.2; him.strong += ((shoulder ? 1.5 : .55) - him.strong) * (1 - Math.exp(-dt * 1.5));
    const e = route(L), at = shoulder ?? place(e.x + .18 * Math.cos(e.yaw), 1.40, e.z - .18 * Math.sin(e.yaw) - .06); if (!gentle) lays(at, 4); him.tick(dt);
  }
  // His free hand, on a shoulder there.
  function lays(at, turns) { const a = him.a; p.copy(at).sub(him.at).setY(0).normalize(); a.to({ armL: [...reaching(a, "armL", c.copy(at).addScaledVector(p, -.13).setY(at.y + .035)), .2, ...a.wrist("armL", p.clone().setY(-.22).normalize(), V(0, 1, 0)), ...LIES] }, turns, .95); }
  // Your own shoulders; and where you stand when you have got out of their way.
  const shoulder = (side) => { const e = stage.lean?.at ?? eye, a = stage.lean?.yaw ?? yaw; return V(side * .17, -.215, .05).applyAxisAngle(V(0, 1, 0), a).add(e); };
  const wall = (w) => ({ at: place(.60, 1.56, -STILL.at), yaw: yaw + .95, weight: w, roll: 0 });
  const setAt = (v) => set.group.worldToLocal(q.copy(v)).z;
  const gas = (beat) => { for (const [i, n] of STILL.gas) if (s.first(`gas ${i}`, beat >= n)) { lamps[i].out(.35); s.say("gas-out", { at: lamps[i].at.clone().applyMatrix4(set.group.matrixWorld), gain: .6 }); } };

  return (d, dt, t) => {
    eye.copy(stage.camera.position); if (s.has("over")) return false; if (gentle) return kindly(d, dt, t);
    // ---- you think that it is over; and so does your friend
    if (s.first("says", d > STILL.says && d < STILL.at - 1.2)) { s.partner("is-it-over", 0, { take: 0 }); mate?.go({ ahead: 1.25, side: -.50, file: false }); mate?.say(stage.time, cut - .14, .9); } if (!s.has("says")) return d < STILL.at && (s.walk(.82), s.dread(.2), ticks(), true);
    const W = s.since("says"); if (W > cut - .2 && !s.has("stops")) mate?.gape(.4, -.02);
    if (s.first("stops", W >= cut)) { s.cease(`is-it-over-${friend}`, .012); stage.stopped = true; mate?.freeze(true, V(.34, 0, -.42)); stage.nerves.keen?.(3); }
    if (!s.has("stops")) { s.walk(.82); s.dread(.2); ticks(); return true; }
    const P = s.since("stops"), S = P - STANDS, M = S - MORE.go, O = M - MORE.gone, at = (name, T, when) => s.first(name, T >= when && T < when + 1.2); s.halt("parade", STILL.at, () => O > ON.go); s.walk(.82); s.hush(O > ON.word ? 0 : P < STILL.drum ? 1 : .75);
    if (O < 0) before(dt, t, P, S, M, at); else after(dt, t, O, at); if (O > ON.go && s.first("over", true)) { over(); mate?.go(null); } return true;
  };
  // The clock at the far end. It loses as much time as everything else does.
  function ticks() { if (s.first(`tick ${Math.floor(stage.time - stage.night.lag)}`, true)) s.say("tick", { at: place(0, 1.7, -10.69), gain: 1 }); }

  // ---- while nothing moves but you, and they
  function before(dt, t, P, S, M, at) {
    const W = STILL, whose = mate?.face ?? place(-.5, 1.5, -6); s.dread(P < W.drum ? .35 : S < 0 ? lerp(.45, .75, smooth(W.drum, 15, P)) : .8);
    // your friend: the face; the lantern, out at the end of its swing, and the flame in it like glass; a hand on the shoulder
    if (at("gasp", P, .9)) s.mine("gasp", .45); if (P < W.drum + .4) s.look(P > W.lantern && P < W.face && mate ? mate.lamp.at : whose, .96, 2.2, .7); s.zoom(10 * smooth(.5, 1.6, P) * (1 - smooth(W.drum, W.drum + .6, P)));
    if (at("touch", P, W.touch - .3) && mate) { const on = mate.a.spot("upperarm_r", V()); on.y += .115; on.add(p.copy(eye).sub(on).setY(0).setLength(.07)); s.act("press", { to: () => seat(on.clone()), along: [-.26, -.46, -.85], out: [.12, .97, .20], long: .66 }); s.say("sleeve", { own: true, gain: .4, wait: .35 }); } if (at("no answer", P, W.touch + 1.0)) s.mine("whimper", .5);
    // the drum: a long way off, and round the corner; and it is coming
    const beats = (P - W.drum) / BEAT, n = Math.floor(beats + 1e-6), m = M / BEAT, k = Math.floor(m + 1e-6), from = route(HERE + (leader?.ahead ?? 3) - PACE * Math.max(0, W.beats - beats) * BEAT), hides = from.yaw > .9; if (n >= 0 && n < W.beats && s.first(`beat ${n}`, true)) s.say("drum", { at: place(from.x, 1.1, from.z), gain: 1.05, ...(hides ? { through: lerp(520, 1500, n / W.beats) } : {}) });
    gas(beats); if (P > W.drum && M < MORE.gone) { const mid = route(HERE - PACE * Math.max(0, -S) + PACE * Math.max(0, M) + 1.4); s.bed("shuffle", S > 0 && M < 0 ? 0 : .55 * smooth(W.drum, W.drum + 4, P), { at: place(mid.x, .1, Math.min(-.2, mid.z)) }); }
    if (at("light", P, W.torch)) { s.say("click", { own: true }); } if (P > W.torch) { stage.power.torch = 0; stage.body.low = smooth(.4, 1.9, P - W.torch); }
    const back = smooth(W.wall, W.wall + 1.5, P), near = smooth(W.lantern + .5, W.touch, P) * (1 - smooth(W.touch + 1.3, W.drum + .6, P)); stage.tread = P > W.wall && P < W.wall + 1.5 ? .35 : 0;
    // here they come
    const L = HERE - PACE * Math.max(0, -S) + PACE * Math.max(0, M), turned = S > 0 && M < .25 ? smooth(MORE.turn, MORE.all, S) * (1 - smooth(-.05, .25, M)) : 0, led = smooth(-.15, 1.0, M); if (P > W.drum && M < MORE.gone) march(dt, t, L, S < 0 || M > 0 ? PACE : 0, { round: turned, up: 1 + 1.1 * turned, butler: S < MORE.glove - 1.1 || M > 0, shoulder: led > .3 ? shoulder(-1) : null });
    if (P > 9 && S < 0 && leader?.f.shown) { const g = Math.floor(P * 1.1); if (s.first(`chain ${g}`, g % 2 === 0)) s.say("clank", { at: s.eyes(row[2]?.f.a ?? leader.f.a), gain: .28 }); }
    if (S < 0) {
      stage.lean = near > .001 ? { at: place(-.02, 1.58, -STILL.at - .12), yaw: yaw + .5, weight: near, roll: 0 } : back > .001 ? wall(back) : null; if (P < W.drum + .4) return;
      const passing = row.find((w) => w.f.shown && setAt(w.f.at) < -STILL.at - .12) ?? null;
      if (P > W.read[0] && P < W.read[1] && chest) s.look(c.copy(chest.at), .97, 2.2, .85); else if (P > W.friend[0] && P < W.friend[1]) s.look(whose, .97, 3, .8); else if (P < 8.4 || !passing) s.look(P < 8.4 ? place(-.35, 1.45, FAR) : him.shown ? him.face(c) : place(0, 1.5, -6), .95, 1.5, .5); else s.look(passing.f.face(c), .97, passing === leader ? 1.6 : 2.8, .8);
      s.stare(.2); return;
    }
    // ---- the drum has stopped
    if (at("stand", S, .05)) s.cease("drum", 1.2); if (S < MORE.glove) { s.look(S < MORE.turn - .5 ? place(-.25, 1.35, -STILL.at) : place(LANE + .12, 1.46, -STILL.at + 1.15), .96, S < MORE.turn - .5 ? 2 : 1.3, .7); s.zoom(12 * smooth(MORE.turn, MORE.glove, S), 1.2); s.hush(1); }
    if (at("necks", S, MORE.turn - .05)) { s.say("joints", { at: maid ? s.eyes(maid.f.a) : undefined, gain: .8 }); stage.nerves.wide?.(2.6); stage.nerves.keen?.(2.6); } if (at("seen", S, MORE.all)) s.mine("gasp", .9);
    // somebody has you by the shoulder; and it is not on the side that you are looking to
    if (S > MORE.glove - 1.1 && M < 0) { if (s.first("bends", true)) { him.hand = "r"; him.chill(1); him.put(place(.20, 0, -STILL.at - .74), yaw + .45, posed(STAND, { hips: [0, -.04, -.12, .20, 0, 0], spine: [.44, 0, .04], head: [-.34, 0, .20], armR: CANDLE })); him.light(1, .1); him.tone = .80; } him.faceTo(c.copy(eye).add(p.set(-.10, .035, -.50).applyAxisAngle(V(0, 1, 0), yaw))); him.a.look.at = eye; him.a.look.head = .9; him.a.look.eyes = 1; lays(shoulder(1), S > MORE.glove - .2 ? 9 : 3); him.a.to({ jaw: [S > MORE.way && S < MORE.way + 1.1 ? .10 + .12 * Math.abs(Math.sin(t * 9)) : 0] }, 8, .9); him.tick(dt); }
    if (at("glove", S, MORE.glove)) { s.say("grab", { at: C(.2, -.25, -.05), gain: .9 }); s.say("hit", { own: true, gain: .35 }); stage.nerves.wide?.(1.6); s.strike(() => C(.02, -.24, -.12), [.60, .80, 1], .75, 2.2, 1.2); s.fright(.5, { at: C(.3, -.2, -.1), left: false }); } if (S > MORE.glove && M < -.1) s.look(S < MORE.friend ? him.face(c) : whose, .97, S < MORE.friend ? 4.2 : 2.6, .9); if (at("way", S, MORE.way)) s.say("butler-way", { at: s.eyes(him.a), gain: 1 });
    if (at("door", S, MORE.door) && door) { door.blank = true; dark.visible = true; door.force(1, .9); s.say("door-creak", { at: place(0, 1, -.1), gain: .9 }); }
    // and now you go with them: your feet do
    if (M > -.15) {
      const z = setAt(place(0, 0, -STILL.at)) + PACE * Math.max(0, M), bob = stage.steady ? 0 : 1, f = (L - HERE) / PAIR; stage.tread = M < MORE.gone ? PACE : 0; stage.lean = { at: place(lerp(.60, LANE + .30 * (1 - smooth(4.9, 6.2, M)) + .012 * bob * Math.sin(f * 2 * PI), led), 1.57 - .016 * bob * Math.abs(Math.sin(f * 2 * PI)), z), yaw: yaw + PI - (1 - led) * 1.5, weight: 1, roll: 0 };
      if (k >= 0 && s.first(`again ${k}`, M < MORE.gone)) { const r = route(L + (leader?.ahead ?? 3)); s.say("drum", { at: place(r.x, 1.1, Math.min(r.z, .6)), gain: 1.1, ...(r.z > -.1 ? { through: 700 } : {}) }); }
      for (const [n, i] of [1, 0].entries()) if (at(`burn ${i}`, M, MORE.burn[n])) { blue(i, true); lamps[i].now(.95, .7); s.say("whump", { at: lamps[i].at.clone().applyMatrix4(set.group.matrixWorld), gain: .5, rate: 1.3 }); } s.zoom(11 * smooth(2.1, 3.3, M) * (1 - smooth(5.0, 6.2, M)));
      if (at("hand", M, MORE.hand) && maid) s.act("reach", { to: () => seat(maid.f.a.spot("upperarm_l", V()).add(V(0, .05, 0))), far: .60, long: (MORE.gone - MORE.hand + .7) / 2, across: [1, .12, 0], grip: GRIPS.loose });
      const [b0, b1] = MORE.back; if (M > b0 && M < b1) s.look(him.face(c), .97, 2.6, .85); else if (M > .05) s.look(M < b0 ? (maid?.f.shown ? c.copy(maid.f.at).setY(maid.f.at.y + 1.44) : place(0, 1.3, .2)) : place(-.04, 1.34, .3), .95, M < b0 ? 1.7 : 2.6, .6); if (at("no", M, b1)) s.mine("whimper", .7);
      if (at("step", M, MORE.step)) s.say("butler-step", { at: C(.10, -.02, .17), gain: 1.1 }); s.hush(.8 * smooth(4.5, 6.4, M) + .2); if (at("through", M, MORE.gone - .09)) { stage.nerves.shut(.56); s.cease("shuffle", .05); s.cease("drum", .05); }
    } else stage.lean = wall(1);
  }

  // ---- and then it goes on
  function after(dt, t, O, at) {
    const back = V(.30, 1.5, 1.4);
    if (s.first("back", true)) { stage.lean = null; away(); dark.visible = false; if (door) { door.force(0, 60); door.blank = false; } lit(); mine = true; stage.body.upright = 1; stage.body.low = 0; stage.body.stop("reach"); own.cold(1).show(true); own.lit = 1; stage.power.torch = 0; s.act("reach", { to: () => seat(C(-.10, -.16, -.62)), far: .56, long: .75, across: [1, .12, 0], grip: GRIPS.loose }); }
    if (O < ON.word) { s.hush(1); stage.nerves.shut(.05); } s.dread(lerp(.6, .3, smooth(0, 3, O)));
    if (at("goes on", O, ON.word)) { stage.stopped = false; mate?.freeze(false); mate?.say(stage.time, .45, .9); const face = mate?.face; if (face) { face.of = mate.a; stage.say(`is-it-over-${friend}`, { at: face, from: cut, take: 0, partner: true }); } } if (O > ON.word) ticks();
    if (at("breath", O, ON.word + .15)) s.mine("gasp", .8); if (at("turns", O, ON.turns)) { mate?.stand(place(-.40, 0, -STILL.at - 1.12), yaw, 1.0); mate?.watch(eye.clone(), 5); } if (at("why", O, ON.why)) s.partner("stopped");
    const held = own.flame.at, [a, b] = ON.candle; if (at("what", O, ON.again - .1)) mate?.watch(held.clone(), 2.5); if (O < ON.blown + .05) s.look((O > a && O < b) || O > ON.again ? held : mate?.face ?? place(0, 1.5, -7), .95, 2.2, .7); s.zoom(8 * smooth(ON.again, ON.blown, O) * (O < ON.blown ? 1 : 0));
    // somebody blows it out; and there is nobody
    if (at("blown", O, ON.blown)) { s.say("blow", { at: C(.20, -.04, .20), gain: 1 }); stage.nerves.wide?.(1.1); own.lit = 0; s.fright(.3, { at: C(.3, 0, .3), left: false }); mate?.startle(.35); }
    if (O > ON.blown + .05 && O < ON.notme + .4) s.look(place(back.x, back.y, -STILL.at + back.z), .96, 3.6, .8); if (at("not me", O, ON.notme)) s.partner("wasnt-me");
    // (and what was it that you had in your hand?)
    if (s.first("torch", O > ON.torch)) { stage.nerves.shut(.16); } if (s.first("as it was", O > ON.torch + .14)) { mine = false; own.show(false); stage.body.upright = 0; stage.power.torch = 1; s.say("click", { own: true, gain: .8 }); }
    if (O > ON.notme + .4) s.look(mate?.face ?? place(0, 1.5, -7), .95, 1.9, .6); if (at("come", O, ON.come)) s.partner("come-on");
  }

  // ---- and for those who would rather not
  function kindly(d, dt, t) {
    const K = KINDLY; if (d > STILL.at + .35 && !s.has("comes")) { s.first("over", true); return false; } s.walk(.85); s.dread(.15); const T = s.halt("parade", STILL.at, K.go); if (T < 0) { ticks(); return true; } const v = K.pace, at = (name, when) => s.first(name, T >= when && T < when + 1.2); s.first("comes", true);
    if (at("aside", .3)) mate?.stand(place(-.64, 0, -STILL.at - .35), yaw + PI / 2, 1.0); if (at("tune", K.tune)) s.say("lullaby", { at: place(0, 1.2, -9), gain: .5 }); const back = smooth(.6, 2.0, T) * (1 - smooth(K.go - 1.4, K.go, T)); stage.lean = back > .001 ? wall(back) : null; stage.tread = back > .02 && back < .98 ? .35 : 0;
    // the last of them stops in front of you, and has something nice to say
    const gone = K.from - (leader?.ahead ?? 3) + v * T, stop = HERE - LAST, when = (stop - (K.from - (leader?.ahead ?? 3))) / v, bows = smooth(when, when + .5, T) * (1 - smooth(when + K.bows - .5, when + K.bows, T)), L = T < when ? gone : gone - v * Math.min(K.bows, T - when), goes = T < when || T > when + K.bows; march(dt, t, gone, v, { butler: false });
    const r = route(L + LAST), here = r.z < .42 && L + LAST > -3.5; if (him.shown !== here) { if (here) { him.hand = "r"; him.chill(0); him.put(place(r.x, 0, r.z), yaw + r.yaw, posed(STAND, { armR: CANDLE })); him.light(1, .8); } else him.show(false); }
    if (here) { const g = stroll((L - HERE) / PAIR, { stride: PAIR, sway: .012, swing: 0 }); him.at.copy(place(r.x, 0, r.z)); him.yaw = yaw + r.yaw + .9 * bows; him.a.to({ hips: goes ? g.hips : [0, -.02, -.10, .20 * bows, 0, 0], legL: goes ? g.legL : STAND.legL, legR: goes ? g.legR : STAND.legR }, 8, 1); him.a.to({ spine: [.06 + .46 * bows, 0, 0], head: [.05 - .2 * bows, 0, 0], armR: CANDLE, armL: bows > .2 ? [-.30, -.48, .48, .5, 0, 0, 0, .3, .1, .4] : g.armL }, 3, .9); him.a.look.at = eye; him.a.look.head = .8 * bows; him.tick(dt); } if (at("again", when + .5)) s.say("butler-again", { at: s.eyes(him.a) });
    const n = Math.floor(T * v / PAIR); if (n >= 0 && s.first(`beat ${n}`, leader?.f.shown)) s.say("drum", { at: s.eyes(leader.f.a), gain: .45 }); s.bed("shuffle", .25 * smooth(0, 3, T) * (1 - smooth(K.go - 3, K.go, T)), { at: place(0, .1, Math.min(-1, route(gone + 1.4).z)) });
    if (at("door", 5.5) && door) { door.blank = true; dark.visible = true; door.force(1, .8); s.say("door-creak", { at: place(0, 1, -.1), gain: .5 }); } const passing = row.find((w) => w.f.shown && setAt(w.f.at) < -STILL.at - .1); s.look(passing ? passing.f.face(c) : him.shown && T < when + K.bows + .6 ? him.face(c) : place(0, 1.3, -2), .95, 1.9, .5); if (at("laugh", 9)) s.mine("relief", .7);
    if (at("shuts", K.go - 1.1) && door) { door.force(0, 1.2); s.say("door-shut", { at: place(0, 1, -.1), gain: .6, wait: 1.0 }); } if (at("come", K.go - .7)) { mate?.go(null); s.partner("come-on"); } if (T > K.go && s.first("over", true)) over(); return true;
  }
}
