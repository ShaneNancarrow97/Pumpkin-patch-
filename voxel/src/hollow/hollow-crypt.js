import * as THREE from "three";
import { posed, reaching, STAND } from "../ride/ride-puppet.js";
import { createClown, WAITS } from "./hollow-clown.js";
import { createFigure } from "./hollow-figure.js";
import { relief } from "./hollow-fx.js";
import { BOWED, createLodger } from "./hollow-passage.js";
import { createPatient, STOOP } from "./hollow-patient.js";

// The velvet crypt: where the dead of the house are kept, behind curtains, and
// the curtains breathe. At the end of it, of all things, is the front door.
//
// Somebody behind the velvet keeps step with you, with one hand flat against
// it. Somebody in stone stands by the door, until the candles there go out.
//
// And if the finale has been paid for: who pulled you out of the passage, and
// has you by the hand? They look like your friend, and sound like your friend,
// and say what your friend has said to you tonight, word for word. They have
// not got the lantern.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, UP = V(0, 1, 0);
// Metres from the door, and from there in seconds. First: a hand is held out to you, and you take it (`early`: as far in as this begins, for somebody who has not just been running).
export const HAND = Object.freeze({ at: 1.65, early: 3.4, turns: 2.6, offers: 4.2, takes: 5.0, says: 5.7, squeezes: 7.2, go: 8.3 });
// The velvet on your right: the hand in it stops, and goes; then a face, and its mouth; what it calls out, what you ask, who answers, and when it is pulled back in.
export const VELVET = Object.freeze({ at: 3.05, stays: .6, away: 1.7, face: 2.9, mouth: 3.7, help: 3.85, asks: 5.7, branch: 6.7, back: 8.2, tug: 8.9, go: 9.3 });
// The worst of it. What goes out, and when; who puts out the last of them; what you hear then; a door, a light, a voice from over there; and whose hand it is.
export const STOP = Object.freeze({ at: 5.75, worst: .3, looks: 2.5, statue: 3.0, far: 4.2, near: 5.3, behind: 6.3, pinch: 7.2, out: 8.35, ear: 9.1, grips: 9.8, says: 10.2, lids: 11.3, door: 12.6, calls: 14.0, torch: 16.7, down: 17.1, lets: 17.9, sleeve: 19.3, mask: 20.5, tilts: 21.1, slips: 21.9, now: 22.35, black: 22.95, run: 23.5 });
// Without it: a curtain goes aside, a lid, fingers; then all the lights, from the far end; and by the torch, when it comes back, it is not by the door any more.
export const PLAIN = Object.freeze({ lid: .5, veil: 1.7, fingers: 3.3, far: 5.2, near: 5.9, here: 6.6, behind: 7.3, lantern: 8.2, steps: 9.0, torch: 11.0, now: 11.5, black: 12.1, run: 12.7 });
// Out on the step you look round. Everybody takes a bow.
export const CALL = Object.freeze({ at: .95, bow: 1.0, up: 2.3, slam: 3.1, go: 3.8 });
export const KIND = Object.freeze({ wave: .6, go: 4.6, opens: .5, bow: 3.2, end: 7.6 });

// Made once, however often the scene is set up again.
const kept = (stage, key, make) => { const all = stage.spare ??= new Map(); if (!all.has(key)) all.set(key, make()); return all.get(key); };
// Somebody as velvet has them: their face, with the mouth shut and wide open (`high`: how far it is pushed out at (x, y), from the middle of them and from the floor), and an open hand, pressed flat (`hand`: x towards its thumb, y along its fingers, from the wrist).
function inVelvet(stage, name) {
  return kept(stage, `${name} in velvet`, () => {
    const a = stage.actor(name, "velvet"), { bones } = a.info, { skinIndex: J, skinWeight: W } = a.mesh.geometry.attributes, off = bones.map(([n]) => /^(hair|x_|spine|clav|upper|neck)/.test(n)), held = bones.map(([n]) => /^(hand|thumb|index|middle|ring|pinky).*_r$/.test(n)), head = bones.find(([n]) => n === "head")[2], box = [-.13, .13, head[1] - .14, head[1] + .20], mid = (box[2] + box[3]) / 2, S = name === "mate-f" ? 1.28 : 1.12;
    const main = (i) => { let b = 0; for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, b)) b = k; return J.getComponent(i, b); }, only = (on) => (i, v) => { if (!on(main(i))) return false; a.mesh.applyBoneTransform(i, v); }; a.show(false); a.twitch = 0; a.look.at = null; a.root.position.set(0, 0, 0); a.root.rotation.set(0, 0, 0);
    const [shut, open] = [0, 1].map((jaw) => { a.set({ ...STAND, jaw: [jaw] }); a.tick(0, { still: true }); return relief(a.mesh.geometry, { box, base: head[2] - .01, cells: 130, margin: .55, hug: .8, posed: only((b) => !off[b]) }); });
    a.set({ ...STAND, armR: [.5, .1, .7, 0, 0, 0, 0, .35, .6, .2] }); a.tick(0, { still: true }); const wrist = a.spot("hand_r"), along = a.spot("middle_01_r").sub(wrist).normalize(), thumb = a.spot("index_01_r").sub(a.spot("pinky_01_r")); thumb.addScaledVector(along, -thumb.dot(along)).normalize();
    const palm = relief(a.mesh.geometry, { box: [-.14, .16, -.08, .22], base: -.020, cells: 130, margin: .35, hug: 1, frame: new THREE.Matrix4().makeBasis(thumb, along, thumb.clone().cross(along)).invert().multiply(new THREE.Matrix4().makeTranslation(-wrist.x, -wrist.y, -wrist.z)), posed: only((b) => held[b]) });
    return { mid, high: (x, y, jaw) => (Math.abs(x) > .28 ? 0 : lerp(shut.high(x, y - mid), open.high(x, y - mid), jaw)), hand: (x, y) => (Math.abs(x) > .32 ? 0 : S * palm.high(x / S - .01, y / S - .07) * smooth(-.16, -.03, y)) };
  });
}
// A likeness in wax of whoever is with you: the front of a face, and nothing behind the eyes.
function waxen(stage, name) {
  const from = stage.models.geometry(name, "near"), head = stage.models.of(name).bones.find(([n]) => n === "head")[2], P = from.attributes.position, I = from.index.array, same = new Map(), joint = new Int32Array(P.count), up = [], x = (i) => P.getX(i), y = (i) => P.getY(i) - head[1], z = (i) => P.getZ(i) - head[2]; for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`; if (!same.has(k)) { same.set(k, same.size); up.push(up.length); } joint[i] = same.get(k); }
  // (the face is the largest of all the pieces that are in front there: not the spectacles, the fringe or the teeth)
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, inside = (i) => z(i) > .022 && y(i) > -.125 && y(i) < .125, tris = []; for (let t = 0; t < I.length; t += 3) { const q = [I[t], I[t + 1], I[t + 2]]; if (!q.every(inside)) continue; tris.push(q); const a = root(joint[q[0]]); up[root(joint[q[1]])] = a; up[root(joint[q[2]])] = a; }
  const size = new Map(); for (const q of tris) { const r = root(joint[q[0]]); size.set(r, (size.get(r) ?? 0) + 1); } const best = [...size].sort((a, b) => b[1] - a[1])[0]?.[0], g = new THREE.BufferGeometry(), at = P.clone(), S = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) { at.setXYZ(i, x(i), y(i), z(i)); const d = smooth(.024, .060, z(i)) * smooth(.125, .095, Math.abs(y(i))); S.set([d, d, d, 1], i * 4); }
  g.setAttribute("position", at); g.setAttribute("normal", from.attributes.normal); g.setAttribute("uv", from.attributes.uv); g.setAttribute("shade", new THREE.BufferAttribute(S, 4)); g.setIndex(tris.filter((q) => root(joint[q[0]]) === best).flat());
  const skin = stage.wardrobe.figure(name); skin.defines.SHADED = 1; skin.side = THREE.DoubleSide; skin.uniforms.uTint.value.setRGB(.86, .92, .90); skin.uniforms.uLook.value.set(.7, .30, .25); const mesh = new THREE.Mesh(g, skin); mesh.name = "a likeness"; mesh.frustumCulled = false; return mesh;
}

// Under the cowl, and as the stone it is taken for; holding on to you; and coming for you. What you take for your friend, pinching out a candle behind it.
const STONE = posed(STAND, { spine: [.10, 0, 0], head: [.50, 0, 0], armL: [-.30, -.34, .46, .5, .9, 0, 0, .6, .1, .4], armR: [-.30, -.38, .44, .5, .9, 0, 0, .6, .1, .4] }), BESIDE = posed(STAND, { spine: [.10, 0, 0], head: [.05, 0, 0], jaw: [-.05], armL: [.06, -.93, .08, 0, 0, 0, 0, .3, .1, .3] }), LUNGES = posed(STAND, { hips: [0, -.10, .10, .20, 0, 0], spine: [.42, 0, 0], jaw: [1.15], armL: [.30, .05, .82, .2, -.6, 0, 0, .25, .8, .4], armR: [.30, .05, .82, .2, -.6, 0, 0, .25, .8, .4] });
const AROUND = [[.55, .50, .30, .15], [.60, .78, .40, .05], [.66, .82, .42, 0], [.72, .84, .42, -.03], [.78, .84, .42, -.06]];
const bends = (pose, u) => posed(pose, { hips: [0, -.03 * u, -.14 * u, .30 * u, 0, 0], spine: [lerp(pose.spine[0], .92, u), pose.spine[1], pose.spine[2]], head: [lerp(pose.head[0], .25, u), pose.head[1] * (1 - u), pose.head[2]] });

export const CRYPT = {
  with: [], from: -1.6, to: 99,
  play(s) {
    const { set, stage, gentle } = s, mate = s.mate, yaw = set.frame.yaw, back = yaw + PI, cam = stage.camera, body = stage.body, haunted = s.bought("phantom-finale") && !gentle && !!mate, next = stage.doors.find((q) => q.at > set.along + 1), long = next.at - set.along, theirs = mate?.a.name ?? (stage.voice === "f" ? "mate-m" : "mate-f"), eye = V(), p = V(), q = V(), target = V();
    const at = (x, y, z, out = V()) => set.group.localToWorld(out.set(x, y, z)), way = (x, y, z) => V(x, y, z).normalize().applyAxisAngle(UP, yaw), lights = set.candlelight, tombs = set.tombs, veil = tombs[1], face = inVelvet(stage, haunted || gentle ? theirs : "lodger"), him = createFigure(stage, "hood", s.id, { brow: [0, .030, .125], tone: .62 }), cold = s.lamp({ colour: [.46, .62, 1.0], level: 0, at: V(), reach: 18 }), pale = s.lamp({ colour: [1, .80, .58], level: 0, at: V(), reach: 7 }), fill = s.lamp({ colour: [1, .72, .46], level: 0, at: V(), reach: 7 });
    const cast = haunted || gentle ? [{ who: createClown(stage, s.id), pose: WAITS, tomb: 4, out: [-.66, -8.35] }, { who: createLodger(stage, s.id), pose: BOWED, tomb: 5, out: [.70, -8.55] }, { who: createPatient(stage, s.id), pose: STOOP, tomb: 2, out: [.52, -6.25] }] : [], mask = haunted ? waxen(stage, theirs) : null, claw = haunted || gentle ? null : s.arm({ parent: set.group, side: 1, build: "m", skin: 2, shoulder: V(-2.66, .36, -5.66), size: 1.05 });
    let fake = false, late = false, torch = 1, frame = 0, fallen = null; const open = tombs.map(() => 0), lids = tombs.map(() => 0), want = tombs.map(() => 0), slid = tombs.map(() => 0), palms = [{ z: -2.84, y: 1.36, k: 0, turn: 1 }, { z: -3.05, y: 1.40, k: 0, turn: -1 }], shape = { k: 0, jaw: 0, z: -3.23, y: 0, tilt: 0 };
    him.show(false); for (const c of cast) c.who.show(false); claw?.show(false); if (mask) { mask.visible = false; stage.wood.add(mask); }
    const relight = (v, seconds = 0) => { for (const c of lights) { for (const f of c.fires) f.own = 1; c.now(v, seconds); } }, where = (c) => c.at.clone().applyMatrix4(set.group.matrixWorld), snuff = (list, gain = .55) => { for (const i of list) { const c = lights[i]; if (c.level > .01) { c.out(.22); s.say("puff", { at: where(c), gain, rate: 1 + .06 * (i % 3) }); } } };
    s.undo(() => { him.show(false); him.hue = null; for (const c of cast) c.who.show(false); claw?.show(false); if (mask) { mask.visible = false; mask.removeFromParent(); mask.geometry.dispose(); mask.material.dispose(); } relight(1); for (const o of tombs) { o.slide(0); o.breathe(0); } stage.lean = null; stage.power.torch = 1; body.stop("held"); next.keep = false; if (mate) { mate.unlit = mate.calm = false; mate.a.look.reach = 1.35; } });

    // --- hand in hand. Theirs leads; and yours is where theirs is, to the millimetre, since you are looking at them both.
    const HOLD = V(-.20, -.33, -.56), held = { who: null, tight: 0, side: 0, from: V() }, W = V(), K = V();
    const point = (out = V()) => { stage.seat.localToWorld(out.copy(body.eye).add(HOLD)); return held.side ? out.lerp(at(.45, 1.05, -3.74, q), held.side) : out; };
    const wrist = () => point().addScaledVector(way(.50, -.20, .85), -.075).add(q.set(0, .022, 0)), rest = (a) => () => [.25, ...a.wrist("armR", way(.50, -.24, .85), way(.05, 1, .22)), lerp(.34, .74, held.tight), .14, lerp(.35, .7, held.tight)];
    const yours = () => { const { a } = held.who, step = q.copy(a.root.position).sub(held.from).clone(); a.spot("hand_r", W).add(step); a.spot("middle_01_r", K).add(step).sub(W).normalize(); const mid = W.clone().addScaledVector(K, .070).add(V(0, -.030, 0)); stage.seat.worldToLocal(mid); const along = mid.clone().sub(V(-.185, -.235, .07).add(body.eye)).normalize().add(V(.18, .10, 0)).normalize(); return { at: mid.addScaledVector(along, -.088), along, across: V(0, 1, 0).cross(along).normalize(), grip: AROUND.map((f) => f.map((v) => v * lerp(.75, 1.05, held.tight))) }; };
    s.late(() => { if (held.who) held.from.copy(held.who.a.root.position); if (mask?.visible) hangs(); });
    // The likeness, over a face; and when it comes off, it goes the way of all wax.
    function hangs() { const a = him.a, Q = a.turned("head"), k = theirs === "mate-f" ? [1.10, .018, .038] : [1.02, .002, .024]; if (fallen === null) { mask.position.copy(a.spot("head")).add(V(0, k[1], k[2]).applyQuaternion(Q)); mask.quaternion.copy(Q); mask.scale.setScalar(k[0]); return; } const u = stage.time - fallen, tip = smooth(0, .42, u), f = Math.max(0, u - .36); mask.position.copy(a.spot("head")).add(V(.03 * tip, k[1] - .055 * tip, k[2] + .02 * tip).applyQuaternion(Q)); mask.position.y -= 4.9 * f * f; mask.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.35 * tip + 3 * f, 0, -.55 * tip - 2 * f))); if (f > .6) mask.visible = false; }

    // --- the velvet: it breathes; and somebody pushes against it
    const out = [0, 0], tight = (z, y, across, k) => k * Math.exp(-((z / across) ** 2)) * (y > 0 ? 1 - .55 * smooth(.25, .6, y) : Math.exp(-((y / .34) ** 2)));
    const pushed = (u, v) => {
      const y = 1.96 - v * 1.93, z = veil.z + (u - .5) * veil.wide; let n = 0, flat = 0; for (const o of palms) if (o.k > .002) { n = Math.max(n, o.k * face.hand((z - o.z) * o.turn, y - o.y)); flat = Math.max(flat, tight(z - o.z, y - o.y - .09, .17, .92 * o.k)); }
      if (shape.k > .002) { const a = z - shape.z, b = y - face.mid - shape.y; n = Math.max(n, shape.k * (face.high(a - shape.tilt * b, face.mid + b + shape.tilt * a, shape.jaw) + .035 * Math.exp(-(((z - shape.z) / .30) ** 2) - ((y - 1.18) / .30) ** 2))); flat = Math.max(flat, tight(z - shape.z, y - face.mid, .24, .95 * shape.k)); } out[0] = n; out[1] = flat; return out;
    };
    const velvet = (d, dt, t) => { frame++; tombs.forEach((o, i) => { open[i] += clamp(want[i] - open[i], -dt / 1.1, dt / 1.1); lids[i] += clamp(slid[i] - lids[i], -dt / 1.6, dt / 1.6); o.slide(smooth(0, 1, lids[i])); const close = Math.abs(d + o.z) < 2.4; if (close || open[i] !== want[i] || (frame + i) % 4 === 0) { const mine = o === veil && (shape.k > .002 || palms.some((h) => h.k > .002)); o.breathe(t, (.35 + .65 * (1 - s.stillness)) * (mine ? .35 : 1), mine ? pushed : null, open[i]); } }); };
    s.stillness = 0;
    const statue = () => { him.hue = [.62, .66, .74]; him.tone = .42; him.put(at(-1.34, 0, -10.28), yaw + .22, STONE); him.a.look.at = null; him.a.twitch = 0; him.tick(); };
    const press = (k, dt, i = 0) => { palms[i].k += (k - palms[i].k) * (1 - Math.exp(-dt * (k > palms[i].k ? 5 : 3))); };
    const keepsStep = (d, dt, t) => { const o = palms[0], z = clamp(-(d + .40), -3.24, -2.84); if (d > 1.62 && d < VELVET.at + .2) { o.z += (z - o.z) * (1 - Math.exp(-dt * 4)); o.y = 1.37 + .02 * Math.sin(d * 7); } };

    // Gently: everybody has come down to see you off, and has put on their best.
    const kindly = (d, dt, t) => {
      const G = KIND, v = s.halt("velvet", VELVET.at, G.go), m = s.halt("stop", STOP.at, G.end); s.dread(.2); s.walk(.85); if (d > .15) s.bed("velvet", .22, { at: at(1.9, 1.2, -3.3) }); if (s.first("stands", true)) { him.tone = .6; him.put(at(-1.34, 0, -10.0), yaw + .22, STONE); }
      keepsStep(d, dt, t); press(d > 1.9 && v < G.go - .5 ? 1 : 0, dt); if (v > 0 && v < G.go) { palms[0].z = -3.15 + .10 * Math.sin(v * 5.2) * smooth(G.wave, G.wave + .4, v); s.look(at(1.72, 1.42, -3.2), .95, 1.5, .5); s.zoom(18); if (s.first("what", v > .5)) s.partner("what-is-that"); mate?.lift(2); }
      { const u = smooth(1.85, 2.3, d) * (v >= 200 ? 0 : 1) * (v > 0 ? smooth(G.go, G.go - .6, v) : 1); torch = lerp(1, .05, u); pale.at.copy(at(1.54, 1.70, -2.55)); pale.level = 2 * u; stage.power.torch = !late && d < 2.6 ? Math.min(stage.power.torch, torch) : torch; }
      if (m >= 0 && m < 200) {
        if (s.first("aside", true)) mate?.stand(at(-.80, 0, -5.60), back, .9);
        for (const [i, c] of cast.entries()) { if (s.first(`up ${i}`, m > G.opens + .55 * i)) { const o = tombs[c.tomb]; want[c.tomb] = slid[c.tomb] = 1; s.say("cloth", { at: at(o.x, 1.4, o.z), gain: .7 }); c.who.tone = .68; c.who.put(at(...[[-1.02, 0, -7.9], [1.02, 0, -7.8], [1.10, 0, -9.1]][i]), yaw, c.pose); } if (!c.who.shown) continue; const u = smooth(G.bow, G.bow + .8, m) * smooth(G.bow + 2.2, G.bow + 1.4, m); c.who.a.look.at = eye; c.who.a.look.head = .8 * (1 - u); c.who.a.to(bends(c.pose, u), 2.2, 1); if (m > G.bow + 2.2) c.who.a.to({ armR: [.42, .30, .20, .3, 0, .34 * Math.sin(t * 7 + i), 0, .1, .4, .3] }, 2.4, .9); if (c.tomb === 4) c.who.awake = 1; if (c.who.follow) c.who.awake = 1; }
        const u = smooth(G.bow, G.bow + .8, m) * smooth(G.bow + 2.2, G.bow + 1.4, m); him.a.to(bends(STONE, u), 2.2, 1); s.look(at(0, 1.25, -8.3), .92, 1.5, .5); s.zoom(10); if (s.first("bell", m > G.bow)) s.say("bell", { at: at(-.7, 1, -8.4), gain: .5 }); if (s.first("relief", m > G.bow + 2.4)) s.mine("relief", .8); if (s.first("bye", m > G.end - 1)) { s.partner("come-on"); mate?.go(null); }
      }
      if (d > STOP.at + .4) for (const c of cast) if (c.who.shown) { c.who.a.look.at = eye; c.who.a.to({ armR: [.42, .30, .20, .3, 0, .34 * Math.sin(t * 7), 0, .1, .4, .3] }, 2.4, .9); } for (const c of cast) if (c.who.shown) c.who.tick(); if (him.shown) him.tick();
    };

    return (d, dt, t) => {
      eye.copy(cam.position); s.stillness = 0; if (gentle) { if (s.first("chased", true)) late = !mate?.away; kindly(d, dt, t); velvet(d, dt, t); return; }
      if (s.first("begin", true)) { fake = haunted && d < HAND.at; late = !mate?.away; if (fake) mate.unlit = mate.calm = true; if (d < STOP.at) statue(); }
      const S = STOP, N = PLAIN, E = VELVET, shift = late ? HAND.early : 0, h0 = fake ? s.halt("hand", HAND.at, (T) => T + shift >= HAND.go) : 999, h = h0 < 0 ? -1 : h0 + shift, v = s.halt("velvet", E.at, E.go), m = s.halt("stop", S.at, fake ? S.run : N.run), now = (name, when, clock) => s.first(name, clock >= when && clock < when + 1.2), past = m >= (fake ? S.run : N.run);
      s.dread(fake && h < 0 ? .3 : .5); if (!past) s.walk(.74); if (m < 0) torch = 1; if (d > .15 && m < S.statue) s.bed("velvet", .30 * smooth(.15, 1.2, d), { at: at(1.9, 1.2, -3.3) }); if (fake && !past && m < S.ear) { mate.look = { at: eye, to: stage.time + .3 }; }

      // --- a hand, held out
      if (fake && h >= HAND.turns && h < HAND.go) {
        if (s.first("turns")) mate.stand(at(-.34, 0, -2.62), yaw + .34, 1.3); if (h > HAND.offers) { held.tight = smooth(HAND.takes + .2, HAND.takes + .7, h) * .72 + .28 * smooth(HAND.squeezes, HAND.squeezes + .15, h); if (now("takes", HAND.takes, h)) { held.who = mate; held.from.copy(mate.a.root.position); s.act("held", { as: yours, up: .5, long: 60 }); } if (now("sleeve", HAND.takes + .35, h)) s.say("cloth", { own: true, gain: .35 }); }
        if (h > HAND.turns + .3) torch = lerp(1, .40, smooth(HAND.turns + .3, HAND.turns + 1, h) * smooth(HAND.go, HAND.go - .5, h)); if (h > HAND.offers - .2) s.look(h > HAND.offers + .3 && h < HAND.says ? point(target) : mate.face, .96, 1.7, .6); if (now("says", HAND.says, h)) s.partner("dont-let-go", 0, { take: 0 }); if (now("squeezes", HAND.squeezes, h)) { s.say("knuckles", { own: true, gain: .18 }); s.jerk(.06); }
      }
      if (fake && !past && h > HAND.offers && m < S.ear) mate.take(wrist, .3, "armR", rest(mate.a), 7); if (fake && s.first("leads", h >= HAND.go && !past)) { mate.go({ ahead: 1.04, side: -.42, file: false }); held.tight = .8; }

      // --- the velvet
      if (!past && v < 200 && m < 0) {
        if (v < E.away) keepsStep(d, dt, t); press(d > 1.85 && v < E.away ? 1 : v > E.face - .2 && v < E.back ? .9 : 0, dt); press(v > E.face + .1 && v < E.back ? .9 : 0, dt, 1); if (s.first("brushes", d > 1.9)) s.say("cloth", { at: at(1.78, 1.4, -2.7), gain: .5 }); if (v < 0 && d > 2.0) s.look(at(1.75, 1.45, palms[0].z), .8, 1.5, .3);
        // (the torch sinks as soon as there is something to be seen, and what is left comes from the side: cloth shows nothing to a light that looks straight at it)
        const dusk = (v < 0 ? .8 * smooth(1.85, 2.3, d) : lerp(.8, 1, smooth(0, .6, v))) * smooth(E.tug + .5, E.tug - .2, v), above = smooth(E.away + .1, E.face, v); torch = lerp(1, .03, dusk); pale.at.copy(at(lerp(1.54, 1.45, above), lerp(1.70, 1.95, above), lerp(palms[0].z + .58, -2.70, above))); pale.level = 2 * dusk; fill.at.copy(at(1.35, 1.30, -3.95)); fill.level = .45 * dusk;
        if (v >= 0 && v < E.go) {
          const over = smooth(.1, 1.5, v) * smooth(E.tug + .5, E.tug - .2, v), jump = smooth(E.back - .02, E.back + .10, v); held.side = smooth(.1, 1.2, v) * smooth(E.go, E.tug, v); stage.lean = over > .001 ? { at: at(lerp(1.20, .52, jump), 1.52, -3.20), yaw: yaw - PI / 2, weight: over, roll: -.03 } : null;  s.stillness = smooth(E.away - .4, E.away + .2, v) * smooth(E.back + .2, E.back, v); s.hush(.9 * smooth(E.away, E.away + .6, v)); s.dread(.75); if (fake && s.first("waits", true)) mate.stand(at(.05, 0, -4.05), back, .9);
          if (v > E.face - .2) { const drag = smooth(E.face, E.back, v), pull = Math.sin(v * 7.3) * smooth(E.face + .6, E.mouth, v); if (s.first("both hands", true)) palms[0].z = -3.48; palms[0].y = 1.37 - .05 * drag + .010 * pull; palms[1].z = -2.99; palms[1].y = 1.39 - .03 * drag - .012 * pull; shape.tilt = .10 * Math.sin(v * 4.1 + .6) * smooth(E.face, E.mouth, v); shape.z = -3.23 + .014 * Math.sin(v * 4.1); shape.y = .008 * Math.sin(v * 6.7); } shape.k = smooth(E.face, E.face + .95, v) * smooth(E.back + .07, E.back, v); shape.jaw = smooth(E.mouth, E.mouth + .35, v) * (1 - .55 * Math.max(0, Math.sin((v - E.help) * 7.5)) * smooth(E.asks, E.asks - .6, v)); const cry = at(1.70, 1.5, -3.22);
          if (now("stretch", E.face, v)) s.say("cloth", { at: cry, gain: .6, rate: .7 }); if (now("help", E.help, v)) { if (fake) s.say(stage.voice === "f" ? "help-me-m" : "help-me-f", { at: cry, gain: 1.5, through: 560 }); else s.say("moans", { at: cry, gain: 1.1, through: 620 }); s.fright(.25, { at: cry, left: false }); }
          if (fake) { if (now("asks", E.asks, v)) s.mine("is-that-you", .8); if (now("branch", E.branch, v)) s.partner("a-branch", 0, { take: 0 }); } else if (now("who", E.asks, v)) s.partner("what-is-that");
          const aside = fake && v > E.branch - .1 && v < E.back - .15; s.look(aside ? mate.face : v < E.face - .3 ? at(1.72, 1.45, palms[0].z) : at(1.68, face.mid - .03, shape.z), .97, aside ? 2.3 : 1.9, .7); s.zoom(aside ? 12 : 22 * smooth(.1, 1.3, v) * smooth(E.back + .6, E.back + .1, v)); if (v > E.face) s.stare(.3);
          if (now("back", E.back, v)) { s.say("whoosh", { at: cry, gain: .7 }); s.say("cloth", { at: cry, gain: 1.2, rate: 1.25 }); s.say("thud", { at: at(2.4, .8, -3.3), gain: .8 }); s.fright(.5, { at: cry, left: false }); s.mine("gasp", .9, .05); } if (now("tug", E.tug, v)) { s.jerk(.12); if (fake) s.say("cloth", { own: true, gain: .4 }); } if (fake && v > E.tug && s.first("on", true)) mate.go({ ahead: 1.04, side: -.42, file: false });
        }
      } else if (v >= 200 || m >= 0) { shape.k = fill.level = 0; if (m < 0) pale.level = 0; press(0, dt); press(0, dt, 1); held.side = 0; if (s.has("waits") && s.first("straight", true)) stage.lean = null; }

      if (!past && m >= 0) { if (fake) finale(m, dt, t, now); else plainly(m, dt, t, now); }
      if (past && s.has("stopped")) flight(d, dt, t, now); velvet(d, dt, t); if (him.shown) him.tick(); stage.power.torch = !late && d < 2.6 ? Math.min(stage.power.torch, torch) : torch;
    };

    // --- the worst of it: who has your hand
    function finale(m, dt, t, now) {
      const S = STOP, at2 = target; if (s.first("stopped", true)) { mate.stand(at(-.66, 0, -6.50), back, .9); mate.a.look.reach = 2.05; torch = 1; } s.dread(lerp(.55, 1, smooth(S.statue, S.out, m))); const far = at(.1, 1.45, -10.6), knob = next.knob;
      // the last thing that they said to you before they were dragged away
      if (now("worst", S.worst, m)) s.partner("worst-of-it"); if (m < S.looks) s.look(mate.face, .96, 1.6, .6); else if (m < S.pinch - .5) { s.look(m < S.far ? at(-1.0, 1.35, -10.3) : far, .97, 1.5, .6); s.zoom(22 * smooth(S.looks, S.statue, m) * smooth(S.pinch - .5, S.behind, m)); }
      if (now("statue", S.statue, m)) { snuff([8, 9], .5); him.show(false); } if (now("far", S.far, m)) { snuff([3, 7]); torch = .0; s.say("lamp-off", { own: true, gain: .5 }); s.mine("gasp", .6); } if (now("near", S.near, m)) snuff([6], .7); if (now("behind", S.behind, m)) snuff([0, 1, 4, 5], .7); s.hush(.75 * smooth(S.far, S.near, m));
      // one stand left, and of that one candle after another; and the last is put out by somebody who does not take their eyes off you
      const last = lights[2], fires = last.fires, order = [5, 4, 0, 3, 6, 1]; order.forEach((n, i) => { if (now(`flame ${i}`, S.near + .25 + .27 * i, m)) { fires[n].own = 0; last.now(1 - .10 * (i + 1), .2); s.say("gas-out", { at: where(last), gain: .25, rate: 1.3 + .05 * i }); } });
      if (m > S.pinch - .5 && m < S.out + .3) { const flame = at(-1.18, 1.44, -6.577), u = smooth(S.pinch, S.out - .25, m), a = mate.a; s.look(at2.copy(mate.face).lerp(flame, .38), .98, 2.1, .7); s.zoom(20 * smooth(S.pinch - .4, S.pinch + .3, m)); s.stare(.3); const o = [...reaching(a, "armL", p.copy(flame).add(way(.085, -.02, .06).multiplyScalar(.13)).addScaledVector(way(.6, .5, .3), .10 * (1 - u))), .3, ...a.wrist("armL", way(-.92, .05, -.25), way(0, .45, .9)), lerp(.35, .62, smooth(S.out - .2, S.out, m)), .1, lerp(.2, .9, smooth(S.out - .2, S.out, m))]; mate.pose = { armL: o, until: stage.time + .2 }; }
      pale.level = 0; if (m > S.near && m < S.out) { pale.at.copy(at(-1.02, 1.52, -6.22)); pale.level = .55 * smooth(S.behind, S.pinch, m) * (1 + .12 * Math.sin(t * 17)); }
      if (now("out", S.out, m)) { fires[2].own = 0; last.out(.06); s.say("gas-out", { at: where(last), gain: .5 }); s.fright(.3, { at: mate.face, left: false }); }

      // black. It is very close to your ear.
      if (m > S.out && m < S.door) { s.hush(.97); s.dread(1); s.hold(.5); s.look(far, .9, 1.2, .4); } const ear = () => cam.position.clone().add(way(-.9, .05, .2).multiplyScalar(.34));
      if (now("swaps", S.out + .35, m)) { mate.lose(); mate.unlit = mate.calm = false; him.hue = null; him.tone = .64; him.put(at(-.52, 0, -6.04), yaw + .97, BESIDE); him.a.look.reach = 1.3; held.who = him; held.from.copy(him.a.root.position); mask.visible = true; fallen = null; }
      if (now("ear", S.ear, m)) s.say("gap-breath", { at: ear(), gain: .9 }); if (now("grips", S.grips, m)) { s.say("knuckles", { at: point(), gain: .7, rate: .8 }); s.jerk(.05); held.tight = 1; } if (now("again", S.says, m)) s.say(stage.voice === "f" ? "dont-let-go-m" : "dont-let-go-f", { at: ear(), gain: 1, take: 0 }); if (now("lid 1", S.lids, m)) { s.say("slab", { at: at(-2.3, .8, -7.8), gain: .8 }); slid[4] = slid[2] = 1; } if (now("lid 2", S.lids + .55, m)) { s.say("slab", { at: at(2.3, .8, -7.8), gain: .7, rate: 1.1 }); slid[5] = slid[3] = 1; }

      // a door; and somebody in it, with a lantern
      if (now("door", S.door, m)) { next.keep = true; next.push(1.15); s.say("bolt", { at: knob, gain: 1 }); const o = stage.walk.on(next.at + .34, -.08); mate.found(V(o.x, o.y, o.z), Math.atan2(-o.dx, -o.dz)); mate.light(0); } if (m > S.door) { cold.at.copy(at(.2, 2.5, -long - 1.1)); cold.level = 7 * next.open * (m < S.run ? 1 : 1); if (now("raises", S.door + .5, m)) { mate.light(1.7, .6); mate.lift(8); } }
      if (m > S.door && m < S.down) { s.look(at2.copy(mate.face), .97, 2.0, .6); s.zoom(30 * smooth(S.door + .2, S.calls + .4, m)); s.hush(.5); } if (now("calls", S.calls, m)) s.partner("with-you"); if (m > S.torch) torch = .30 + .05 * Math.sin(t * 31) * smooth(S.torch + .5, S.torch, m);

      // whose hand
      if (m > S.out + .35 && m < S.black) {
        const a = him.a; a.look.at = eye; a.look.head = .9 * smooth(S.sleeve, S.mask - .2, m); a.look.square = .8 * smooth(S.sleeve, S.mask - .2, m); a.look.tilt = .34 * smooth(S.tilts, S.tilts + .5, m) + .10 * Math.sin(t * 23) * smooth(S.now, S.now + .1, m); const u = smooth(S.now, S.now + .13, m);
        if (m < S.now) { him.faceTo(at2.copy(eye).add(way(-.44, .01, -.34).multiplyScalar(.57))); a.to(BESIDE, 3, 1, ["hips", "spine", "jaw", "armL", "legL", "legR"]); } const w = wrist(); a.to({ armR: [...reaching(a, "armR", w), ...rest(a)()] }, 7, 1, ["armR"]);
        if (m > S.down && m < S.now) { const x = smooth(S.sleeve, S.mask - .1, m), hand = point(V()), cowl = him.face(V()); at2.copy(hand).lerp(p.copy(hand).lerp(cowl, .5).add(V(0, -.10, 0)), clamp(x * 2)).lerp(cowl, clamp(x * 2 - 1)); s.look(at2, .985, 2.4, .8); s.zoom(lerp(34, 15, x)); s.stare(.4); stage.nerves.wide(.5); s.hush(.5 + .5 * smooth(S.mask, S.mask + .5, m)); pale.at.copy(eye).add(q.set(0, -.22, 0)); pale.level = lerp(.95, .24, x) * smooth(S.down, S.down + .6, m); }
        if (now("lets", S.lets, m)) s.partner("let-go"); if (now("slips", S.slips, m)) { fallen = stage.time; s.say("cloth", { at: him.face(V()), gain: .4, rate: 1.5 }); } if (now("tilts", S.tilts, m)) s.say("joints", { at: him.face(V()), gain: .35 });
        if (m >= S.now) {
          if (s.first("now", true)) { s.say("shriek", { at: eye.clone().add(way(-.5, 0, -.4)), gain: 1.3 }); s.say("hit", { own: true, gain: .9 }); s.fright(1, { at: him.face(V()), burn: .5, left: false }); s.mine("scream", 1, .12); s.jerk(.5); } const from = way(-.44, 0, -.34); a.to(LUNGES, 15, .8, ["hips", "spine", "jaw", "armL"]); him.lay(); him.faceTo(at2.copy(eye).addScaledVector(from, lerp(.56, .30, u)).add(V(0, -.01, 0))); him.tone = 1.05; s.look(him.face(at2), .99, 8, 1); s.zoom(6); s.rattle(.9 * smooth(.6, .1, m - S.now)); s.strike(() => cam.position.clone().add(V(.02, -.16, 0)), [1, .88, .70], 4.5, .05, .25); stage.nerves.wide(.3);
        }
      }
      if (m >= S.black) { if (s.first("torn", true)) { him.show(false); mask.visible = false; held.who = null; body.stop("held"); s.act("shove", { deep: 1 }); s.say("grab", { own: true }); s.cease("shriek", .25); } torch = 0; mate.light(0, .01); cold.level = 0; s.look(at(0, 1.4, -9), .9, 3); }
    }

    // --- without all that: one of them is awake
    function plainly(m, dt, t, now) {
      const N = PLAIN, tomb = tombs[2]; if (s.first("stopped", true)) { mate?.stand(at(.86, 0, -5.95), yaw - PI / 2 - .4, .9); torch = 1; } s.dread(lerp(.55, .95, smooth(N.veil, N.lantern, m))); const rim = at(-2.26, .93, -5.50), far = at(0, 1.4, -10.6);
      if (now("lid", N.lid, m)) { s.say("slab", { at: at(-2.4, .8, -5.55), gain: 1.1 }); slid[2] = 1; } if (now("veil", N.veil, m)) { want[2] = 1; s.say("cloth", { at: at(-1.8, 1.5, -5.5), gain: 1 }); mate?.lift(5); } if (now("what", N.fingers - .5, m)) s.partner("what-is-that"); if (now("nails", N.fingers + .2, m)) s.say("scrape", { at: rim, gain: .7 });
      if (m > N.fingers && m < N.lantern + .6) { const u = smooth(N.fingers, N.fingers + 1.1, m); claw.show(true); claw.stiff = 3.2; claw.goal.at.set(lerp(-2.62, -2.42, u), lerp(.62, .965, smooth(0, .6, u)), -5.50 + .03 * Math.sin(m * 1.7)); claw.goal.along.set(1, lerp(.55, -.12, u), .08); claw.goal.across.set(.08, 0, 1); claw.goal.grip = u < .6 ? SPREAD : OVER; } else claw.show(false);
      if (m < N.far - .1) { s.look(m < N.fingers ? at(-1.9, 1.05, -5.55) : rim, .96, 1.7, .5); s.zoom(26 * smooth(N.veil, N.fingers + .6, m)); } else if (m < N.torch) s.look(m < N.here ? far : m < N.lantern + .3 ? mate?.face ?? far : far, .95, 1.8, .5);
      if (now("far", N.far, m)) { snuff([8, 9, 3]); him.show(false); } if (now("near", N.near, m)) { snuff([7, 6]); s.partner("lights-gone", .2); } if (now("here", N.here, m)) snuff([2, 5], .8); if (now("behind", N.behind, m)) snuff([0, 1, 4], .8); if (now("lantern", N.lantern, m)) { mate?.light(0, .12); s.say("gas-out", { at: mate?.face ?? far, gain: .8 }); torch = 0; s.say("lamp-off", { own: true, gain: .5 }); s.fright(.3, { at: far, left: false }); }
      if (m > N.lantern) { s.hush(.9); for (let i = 0; i < 4; i++) if (now(`step ${i}`, N.steps + .45 * i, m)) s.say("barefoot", { at: at(-.1, 0, lerp(-9.2, -6.9, i / 3)), gain: .55 + .1 * i }); }
      if (m > N.torch - .1 && m < N.black) {
        if (s.first("there", true)) { him.hue = null; him.tone = .8; him.put(at(0, 0, -6.45), yaw, BESIDE); } const u = smooth(N.now, N.now + .13, m), a = him.a; torch = m > N.torch ? .5 : 0; pale.at.copy(eye).add(q.set(0, -.26, 0)); pale.level = m > N.torch ? .55 : 0; if (now("click", N.torch, m)) s.say("click", { own: true }); a.look.at = eye; a.look.head = .9; a.look.square = .9; a.look.tilt = .16 + .1 * Math.sin(t * 31) * u; him.faceTo(target.copy(eye).add(way(0, -.02, -1).multiplyScalar(lerp(.66, .31, u)))); stage.nerves.wide(.4); s.look(him.face(target), .99, 6, 1); if (now("gasp", N.torch + .08, m)) { s.mine("gasp", 1); s.fright(.5, { at: target.clone(), left: false }); }
        if (m >= N.now) { if (s.first("now", true)) { s.say("shriek", { at: eye.clone().add(way(0, 0, -.5)), gain: 1.3 }); s.say("hit", { own: true, gain: .9 }); s.fright(1, { at: target.clone(), burn: .5, left: false }); s.mine("scream", 1, .1); s.jerk(.5); mate?.startle(1, him.at); } a.to(LUNGES, 15, .8); s.rattle(.9 * smooth(.6, .1, m - N.now)); s.strike(() => cam.position.clone().add(V(.03, -.16, 0)), [1, .88, .70], 4.5, .05, .25); }
      }
      if (m >= N.black) { pale.level = 0; if (s.first("torn", true)) { him.show(false); claw.show(false); s.act("shove", {}); s.say("grab", { own: true }); s.cease("shriek", .25); mate?.go({ ahead: 1.6, side: -.4, file: false }); } torch = 0; if (now("just run", N.black + .2, m)) s.partner("just-run"); }
    }

    // --- out. And what there is to be seen, if you have paid for it: everybody, in their places.
    function flight(d, dt, t, now) {
      const R = s.since("runs"); if (s.first("runs", d < long)) { torch = 1; mate?.light(1.2, .15); next.keep = true; if (!fake) next.push(2.4); else { relight(1.25, .18); s.say("whump", { at: at(0, 1, -7), gain: 1 }); s.partner("come-on"); tombs.forEach((o, i) => { want[i] = slid[i] = 1; }); s.say("cloth", { at: at(-1.8, 1.4, -7.8), gain: 1.1 }); s.say("cloth", { at: at(1.8, 1.4, -7.8), gain: 1.1, wait: .15 }); for (const c of cast) { const o = tombs[c.tomb]; c.who.tone = .66; c.who.put(at(o.s * 2.56, .24, o.z), yaw - o.s * PI / 2, c.pose); if (c.tomb !== 5) c.who.awake = 1; } const o = stage.walk.on(next.at + 1.75, .56); mate.stand(V(o.x, o.y, o.z), Math.atan2(-o.dx, -o.dz), 1.5); cold.at.copy(at(.2, 2.5, -long - 1.1)); cold.level = 5; } }
      if (!s.has("runs")) return; s.dread(d < long ? 1 : .6); if (d < long + .4) s.run(fake ? 1.95 : 2.6, 3);
      if (fake) {
        const b = s.halt("call", long + CALL.at, CALL.go), T = R; for (const [n, from, to, x, z] of [[4, .30, 1.05, -2.3, -7.8], [5, 1.05, 1.75, 2.3, -7.8]]) if (T > from && T < to) s.look(at(x, 1.45, z), .93, 3.0, .5); if (d > long - .2 && s.first("places", true)) { him.hue = null; him.tone = .66; him.put(at(0, 0, -7.15), back, BESIDE); him.a.settle(); for (const c of cast) { c.who.put(at(c.out[0], 0, c.out[1]), back, c.pose); c.who.a.settle(); } s.cease("whump", .6); }
        const all = [...cast.map((c) => [c.who, c.pose]), [him, BESIDE]], u = smooth(CALL.bow, CALL.bow + .75, b) * smooth(CALL.up + .7, CALL.up, b); for (const [f, pose] of all) if (f.shown) { f.a.look.at = eye; f.a.look.head = .85 * (1 - u); f.a.look.square = 0; f.a.look.tilt = 0; if (b > 0) f.a.to(bends(pose, u), 2.4, 1); if (f !== him) f.tick(); }
        if (b >= 0 && b < CALL.go) { s.hush(.9 * smooth(0, .5, b)); if (b < CALL.slam + .3) { s.look(at(0, 1.30, -8.6), .98, 2.8, .8); s.zoom(20 * smooth(.2, 1.1, b)); } s.hold(.4); if (now("slam", CALL.slam, b)) { next.slam(8); s.say("door-slam", { at: next.knob, gain: 1.4 }); s.fright(.45, { at: next.knob, left: false }); s.out(lights.map((c) => c.lamp), .1); } } if (b > CALL.slam + .2 && s.first("off", true)) { for (const [f] of all) f.show(false); mate.go(null); }
      } else if (s.first("shuts", d > long + 1.0)) { next.slam(7); s.say("door-slam", { at: next.knob, gain: 1.3 }); }
    }
  },
};
const SPREAD = [[-.1, .1, .1, .5], [-.10, .35, .25, .22], [-.08, .38, .26, .05], [-.06, .36, .26, -.08], [-.04, .34, .24, -.22]], OVER = [[.2, .2, .2, .3], [.35, 1.05, .55, .12], [.40, 1.10, .55, .03], [.42, 1.08, .55, -.05], [.45, 1.0, .5, -.14]];
