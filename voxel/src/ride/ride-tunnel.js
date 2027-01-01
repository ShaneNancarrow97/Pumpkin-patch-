import * as THREE from "three";
import { FROM, TO, ROUND, findWall } from "./ride-bore.js";

// What happens in the spider tunnel.
//
// It teaches you a rule and then breaks it. Outside: one hole, and six legs that
// draw in when they are lit. Inside: hundreds, and your torch keeps them back.
// Then the wagon runs on to a thread, everything in the walls feels it, and the
// silk stops the tractor. What they do with what they catch; and that they are
// not afraid of the light any more. And when they are all out, and the lamps are
// gone, they hide: from what lives in the shaft over your head.
//
// How long you are held depends on what the farm has paid for (`caughtFor`).
const DOWN = new THREE.Vector3(0, -1, 0), PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, Y = V(0, 1, 0);

// Seconds from the moment you are stopped.
export const LAIR = Object.freeze({
  plea: 2.3, wakes: 4.0, grip: 5.6, haul: 6.3, ear: 7.6, light: 9.3, touch: 10.7, wave: 12.0, still: 14.4, knocks: [15.1, 16.2, 17.0, 17.5, 17.85], drum: 18.1, dark: [18.3, 18.85, 19.4, 19.95, 20.4], hide: 20.8,
  // without the great one it ends with everything in the walls reaching for you
  burst: 21.0, short: 22.6,
  ask: 21.5, shade: 22.2, rim: 22.6, feet: [25.2, 26.1, 26.8, 27.3, 27.7, 28.0, 28.2, 28.35], drip: 29.0, up: 29.5, jaws: 30.7, lunge: 32.3, loose: 32.8,
  // gently: they come out, have a look at you, knock once, and go in again
  calm: 9.5,
});
// How many seconds the wave takes to go a metre, and where the lamps hang.
const WASH = .19, LIT = [-8.1, -4.9, -1.75, 4.85, 8.2];
// How big the great one is, and how long its legs are for that: the same wherever you see it.
const BIG = 4.3, LEGGY = 1.25;
export const GREAT = "spider-drop";
export const caughtFor = ({ scares = null, gentle = false } = {}) => gentle ? LAIR.calm : !scares || scares.includes(GREAT) ? LAIR.loose : LAIR.short;

export function tunnel(s) {
  const { set, stage } = s, { bore, dens, bodies, lamps, web, wrapped, hook, moon, shaft, glow } = set, { first, ear, friend, larder, behind, low } = dens.named, U = stage.night.uniforms, torch = { at: U.uTorchAt.value, aim: U.uTorchAim.value, level: 1 }, calm = s.gentle, held = caughtFor({ scares: stage.show.scares, gentle: calm }), whole = held === LAIR.loose;
  const great = whole ? s.actor("spider", "great") : null, tiny = s.actor("spider", "hand"), runners = Array.from({ length: s.tier > 2 ? 3 : s.tier }, (_, i) => s.actor("spider", `run${i}`)), threads = [s.thread(), s.thread()], wet = great ? s.drops() : null, P = V(), Q = V(), N = V(), X = V(), B = V(), M = new THREE.Matrix4(), W = { s: 0, a: 0 }, seat = V(); let now = 0, whips = 0, taps = 0, strain = 0, pushed = 0, thrown = 7, lands = 0; const chance = () => (thrown = thrown * 16807 % 2147483647) / 2147483647, body = V(), F = V(), U1 = V(), T0 = V(), side = V(); let hour = 0;
  // how many of them are awake: the attraction's tier
  const share = calm ? .55 : [.6, .6, .8, 1][s.tier] ?? 1;

  // --- where things are
  const inner = (at, x, y, out = V()) => bore.inner(at, x, y, out), eye = () => stage.camera.position;
  // What a spider of any size stands on in here.
  const footing = (p, n) => { bore.wall(p, 0, W); bore.point(clamp(W.s, FROM + .1, TO - .1), W.a, 0, p); bore.facing(clamp(W.s, FROM + .1, TO - .1), W.a, n); };
  // Put the middle of a body somewhere, its head towards `f` and its back towards `b`.
  const pose = (a, at, f, b) => { X.crossVectors(b, f).normalize(); B.crossVectors(f, X).normalize(); M.makeBasis(X, B, f); a.root.quaternion.setFromRotationMatrix(M); a.root.position.copy(at).addScaledVector(B, -.1 * a.size); };
  // On the wall at (at, w), going the way `turn` says: 0 along the tunnel, a quarter turn towards greater `a`.
  const cling = (a, at, w, turn) => { bore.point(at, w, .02 * a.size, P); bore.facing(at, w, N); const f = bore.ahead(at); f.addScaledVector(N, -f.dot(N)).normalize(); X.crossVectors(f, N); f.multiplyScalar(Math.cos(turn)).addScaledVector(X, -Math.sin(turn)).normalize(); X.crossVectors(N, f).normalize(); M.makeBasis(X, N, f); a.root.quaternion.setFromRotationMatrix(M); a.root.position.copy(P); a.footing = footing; };
  // The great one between the walls, four feet against each, as high up them as each pair will go; and where they stand too wide for it, on the ground.
  const PROPS = [2.15, 1.15, 1.90, 1.05], span = (p, n, f, hip, long) => { const at = clamp(bore.find(p, W.s).s, FROM + .1, TO - .1); for (const up of [0, .75]) { const w = findWall(at, -f.side, PROPS[f.k] + up); bore.point(at, w, 0, p); if (p.distanceTo(hip) < .93 * long) { bore.facing(at, w, n); return; } } inner(at, -f.side * 1.25, .02, p); n.copy(Y); };
  const braced = (at, x, y, roll, dt, soon = 9) => { inner(at, x, y, P); if (s.first("braced")) body.copy(P); body.lerp(P, 1 - Math.exp(-dt * soon)); F.copy(seat).sub(body); F.y = F.y * .7 - .10; F.normalize(); X.crossVectors(Y, F).normalize(); U1.crossVectors(F, X).addScaledVector(X, Math.sin(roll)).normalize(); pose(great, body, F, U1); };
  // Where each foot of a hole goes when they are all out: straight into the tunnel, opening and shutting on it like a hand, so that it closes like a throat; and those beside you, in front of your face.
  const throat = (q, f, t) => {
    const v = f.aim ??= V(), u = f.phase, open = .52 + .30 * Math.sin(t * (4.6 + 2 * f.order) + q.sway), L = q.long; if (q.s > -.7 && q.s < 2.1 && q.R > .2) return q === low ? s.beside(.86 + .2 * Math.sin(u), 1.95 + .25 * Math.sin(u * 1.7), .5 + .4 * Math.cos(u * 2), v) : inner(clamp(q.s, .62, 1.15) + .16 * Math.cos(u * 2), (q.a > ROUND / 2 ? .34 : -.10) + .26 * Math.sin(u), 2.24 + .36 * Math.sin(u * 1.7), v);
    v.copy(q.c).addScaledVector(q.n, L * (1.14 - .34 * open)).addScaledVector(f.way, L * open * .70); return v.addScaledVector(P.copy(seat).sub(q.c).normalize(), .12 * L);
  };
  // One that runs from hole to hole while you watch: `way` is a curve through [s, a] after [s, a], and it keeps one pace; `u` 0 to 1 along it.
  const curve = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([at, a]) => V(at, a, 0)), false, "centripetal"); c.arcLengthDivisions = 80; return c; }, on2 = V(), to2 = V(), run = (a, way, u) => { way.getPointAt(clamp(u), on2); way.getTangentAt(clamp(u), to2); cling(a, on2.x, on2.y, Math.atan2(to2.y, to2.x)); };
  const path0 = curve([[-1.5, 7.3], [-.9, 6.1], [.2, 4.7], [1.0, 3.2], [1.3, 2.5], [friend.s, friend.a]]);
  // A thread, taut from one place to another.
  const strung = (m, a, b, thick = 1) => { stage.wagon.worldToLocal(P.copy(a)); stage.wagon.worldToLocal(Q.copy(b)); m.position.copy(P); Q.sub(P); const l = Q.length(); m.quaternion.setFromUnitVectors(Y, Q.multiplyScalar(1 / Math.max(l, 1e-5))); m.scale.set(thick, l, thick); m.visible = l > .02; };

  // The back of your left hand, for something to walk on: it rounds off to the sides, and drops to the fingers.
  const palm = new THREE.Matrix4(), unpalm = new THREE.Matrix4(), skin = (p, n) => { p.applyMatrix4(unpalm); const y = clamp(p.y, -.044, .046); p.set(p.x, y, .0165 - 5.2 * y * y - 1.1 * Math.max(0, p.x - .07)).applyMatrix4(palm); n.set(0, clamp(y * 9, -.5, .5), 1).transformDirection(palm); };

  s.undo(() => { tiny.on = tiny.footing = null; tiny.lean = tiny.jaws = tiny.fangs = tiny.tremble = 0; dens.clear(); bodies.begin(); bodies.end(); wrapped.show(false); web.tear(0); web.push(0); stage.crawl = null; stage.strain = 0; moon.level = glow.level = 1; for (const l of lamps) { l.level = 1; l.mute = 0; } if (great) { great.free(); great.footing = great.knees = great.landed = null; } });
  const lampsOut = () => { for (const l of lamps) l.mute = 1; };

  return (d, dt, t, T) => {
    const at = T === null ? -99 : T, on = (name) => s.first(name, at >= LAIR[name]), off = at >= held, run0 = at - held; now = t; seat.copy(eye());
    // somebody who gets on further along has missed it
    if (!s.has("open") && d > 11) s.first("missed"); if (s.has("missed")) return; torch.level = stage.power.torch * stage.power.fail; bodies.begin();
    // how far each leg of the great one has its knee where it was told to carry it: it is brought round while the foot is on its way
    if (great) for (const f of great.feet) { f.over ??= f.edge = 0; if (!(f.task?.wait > 0)) f.edge += clamp(f.over - f.edge, -3.4 * dt, 3.4 * dt); }

    // ---------------------------------------------------------------- the way in: one hole, six legs
    if (s.first("open")) { dens.wake(-99, -98); first.awake = true; first.bold = 1; for (const f of first.feet) f.e = f.want = 1; first.body = 1; wrapped.root.position.copy(s.at(hook.x, hook.y, -hook.s)); wrapped.root.rotation.set(0, set.frame.yaw + .9, 0); wrapped.show(true); web.tear(0); }
    s.dread(.34 + .22 * smooth(-12, -4, d) + (at > 0 && !off ? .16 + .2 * smooth(LAIR.wave, LAIR.hide, at) : 0) + (off && run0 < 7 ? .3 : 0));
    if (d < -11 && d > -18.5) s.look(inner(FROM, 0, 2.9), .62 * smooth(-18.5, -15, d), .5); if (s.first("mind", d > -15.6)) s.say("driver-threads", { at: s.driver() });
    if (d > -12.6 && !s.has("in")) { s.look(first.c, .95, 1.1, .3); s.zoom(20 * smooth(-12.4, -10.6, d)); stage.crawl = .8; }
    if (s.first("lit", d > -8.3 || (d > -11.4 && first.lit > 1.15))) { dens.flee(first, { seconds: calm ? .8 : .42, gap: .34, stay: 99 }); s.partner("are-those-legs", 1.0); s.say("tap", { at: first.c, gain: .7 }); }
    // the last of them comes back, and strokes the edge
    const l0 = s.since("lit"); if (s.on("lit", 2.55)) { const f = first.feet[2]; f.want = .37; f.wait = 0; f.rate = .55; } if (s.on("lit", 3.6)) { first.feet[2].want = 0; first.feet[2].rate = 3.2; s.say("skitter", { at: first.c, gain: .5 }); } if (s.first("in", l0 > 3.7)) { first.awake = false; stage.crawl = null; }

    // ---------------------------------------------------------------- inside: hundreds; and the light keeps them back
    s.bed("swarm", .30 * smooth(-9, -4, d) * (1 - smooth(9, 12, d)) * (s.has("snap") && at < LAIR.wave ? .0 : 1) * (at > LAIR.hide - .2 && !off ? 0 : 1), { at: inner(clamp(d + 2.5, FROM, TO), 0, 3) }); s.bed("drone", .5 * smooth(-8, -2, d) * (1 - smooth(9, 12, d)));
    if (s.first("awake", d > -11.8)) for (const q of dens.dens) if (!q.empty && q.s > -6.4 && (q.i * .618) % 1 < share && q !== first) { q.awake = true; q.pace = calm ? .8 : 1.3; }
    if (!s.has("snap") && s.has("in") && d < -2.4) { const looks = [[-5.6, behind.c], [-4.4, inner(-1.6, -1.9, 2.4)], [-3.2, inner(1.2, 1.9, 2.3)], [-2.3, inner(.9, .5, 3.4)]], q = looks.find(([to]) => d < to); if (q) s.look(q[1], .85, 1.15); } if (s.first("shy", d > -4.9)) s.partner("dont-like-light");
    if (runners[0] && !calm) { const a = runners[0]; if (s.first("run", d > -4.5)) { a.setSize(.80); a.hurry = 2.4; a.show(true); s.say("skitter", { at: behind.c }); } const u = s.since("run") / 2.8; if (u >= 0 && u < 1) run(a, path0, u); else if (s.has("run") && !s.has("ran") && s.first("ran", u >= 1)) a.show(false); }

    // ---------------------------------------------------------------- the thread
    const beam = [s.beside(-.55, 2.60, -1.95), s.beside(.62, 2.60, -1.95)], ends = [inner(.95, -2.2, 2.62), inner(.95, 1.98, 2.56)], caught = d > -2.3 && !s.has("snap");
    if (!s.has("snap") && d > -9) { const b = caught ? beam : [ends[1], ends[0]].map((e, i) => P.clone().lerpVectors(ends[i], e, .5)); strung(threads[0], ends[0], b[0], 1.3); strung(threads[1], ends[1], b[1], 1.3); if (caught && s.first("catches")) { s.say("rope", { at: beam[1], gain: .5 }); } }
    if (caught) { s.look(P.copy(beam[0]).add(beam[1]).multiplyScalar(.5).clone(), .9, 1.6, .3); s.zoom(16); dens.still = smooth(-2.3, -1.9, d); if (d > -2.1) { dens.shy = 0; } }
    if (s.first("snap", d > -1.25)) { s.say("twang", { at: beam[0], gain: 1.2 }); s.jerk(.35); for (const q of dens.dens) { q.awake = false; if (!q.empty) dens.flee(q, { seconds: calm ? .4 : .11, gap: .012, stay: .2 }); } s.say("skitter", { at: inner(1.5, 0, 2.6), gain: 1.3 }); dens.still = 0; } const n0 = s.since("snap");
    if (n0 >= 0 && n0 < .16) { const k = 1 - n0 / .16; strung(threads[0], ends[0], P.lerpVectors(ends[0], beam[0], k).clone(), 1.3); strung(threads[1], ends[1], P.lerpVectors(ends[1], beam[1], k).clone(), 1.3); } else if (n0 >= .16) for (const m of threads) m.visible = false;
    if (n0 >= 0 && at < LAIR.plea) s.hush(.85); if (s.on("snap", 1.1)) s.partner("they-felt-that"); if (n0 > .4 && at < .1) s.look(inner(2.4, 0, 2.4), .7, .9);

    // ---------------------------------------------------------------- and the silk holds
    const nose = d + 8.05, into = clamp(nose - web.s, 0, 1.25); strain += ((at > .05 && at < 1.75 ? 1 : at > held - .9 && at < held ? 1 : 0) - strain) * (1 - Math.exp(-dt * 6)); stage.strain = strain; pushed += ((off ? 0 : into + .16 * strain) - pushed) * (1 - Math.exp(-dt * (off ? 2 : 14))); web.push(pushed, strain * .7 + (dens.dens[1].drum ? .35 : 0), t); if (off) web.tear(smooth(-.05, .55, run0));
    if (s.first("held", at >= 0)) { s.jerk(.8); s.say("strain", { at: s.driver() }); s.say("bump", {}); } if (strain > .2) { s.rattle(.10 * strain); for (const w of stage.tractor.userData.wheels ?? []) if (w.position.z > -1) w.rotation.x -= strain * dt * 7; }
    if (at >= .2 && at < LAIR.plea) s.look(s.driver(), .9, 1.0);

    if (calm) { gently(at, off, dt); } else if (at >= 0) {
      // -------------------------------------------------------------- what they do with what they catch
      if (on("plea")) { s.say(`help-me-${stage.voice}`, { at: wrapped.head(), gain: 1.5, rate: .88, through: 1500 }); s.partner("what-is-that", 1.0); } const head = wrapped.head(Q).clone();
      wrapped.struggle = smooth(LAIR.plea - .2, LAIR.plea + .3, at) * (1 - .9 * smooth(LAIR.grip - .55, LAIR.grip - .25, at)); wrapped.look = smooth(LAIR.plea, LAIR.plea + .8, at); if (at > LAIR.plea - .1 && at < LAIR.wakes + .3) { s.look(head, 1, 1.25, .35); s.zoom(24 * smooth(LAIR.plea, LAIR.plea + 1.6, at)); }
      if (on("wakes")) { larder.bold = 1; dens.come(larder, { seconds: 1.15, gap: .07 }); larder.awake = true; s.say("tap", { at: larder.c, gain: .9 }); s.say("tap", { at: larder.c, gain: 1, wait: .5 }); } if (at > LAIR.wakes + .3 && at < LAIR.haul + .9) { s.look(P.copy(larder.c).lerp(head, .42).clone(), 1, 1.3, .4); s.zoom(14); }
      if (at > LAIR.grip - .8 && !s.has("eaten")) { const w = smooth(LAIR.grip - .8, LAIR.grip, at); larder.lean = .9 * w; larder.grab ??= { w: 0, feel: .03, at: (f) => HOLD[f.k] ? G[f.k].set(...HOLD[f.k]).applyMatrix4(wrapped.root.matrixWorld) : null }; larder.grab.w = w; }
      if (s.first("gripped", at > LAIR.grip)) { s.say("web", { at: head }); s.mine("gasp"); }
      if (on("haul")) { s.say("tear", { at: head }); s.say("cut-off", { at: head, gain: 1.2 }); s.say("bones", { at: larder.c, wait: .45 }); s.partner("scream", .15); s.fright(.6, { at: head, left: false }); }
      if (at > LAIR.haul && !s.has("eaten")) haul(smooth(0, .62, at - LAIR.haul), smooth(.0, .3, at - LAIR.haul)); if (s.first("eaten", at > LAIR.haul + .64)) { wrapped.show(false); s.say("thud", { at: larder.c, gain: .7 }); larder.grab = null; larder.body = larder.lean = larder.sink = 0; for (const f of larder.feet) f.e = f.want = 0; larder.hide = 6; larder.awake = false; }

      // -------------------------------------------------------------- at your ear. It is lit, and it does not mind
      if (s.first("ear", at > LAIR.haul + .2)) { ear.bold = 1; ear.awake = true; dens.come(ear, { seconds: .9, gap: .10 }); }
      if (s.first("tapped", at > LAIR.ear)) { s.say("tap", { at: ear.c, gain: 1.3 }); s.say("tap", { at: ear.c, gain: 1.4, wait: .34 }); s.mine("gasp"); } if (at > LAIR.ear + .1 && at < LAIR.touch + .8) { s.look(ear.c, 1, at < LAIR.ear + .8 ? 3 : 1.4, .5); s.zoom(12 * smooth(LAIR.ear + .5, LAIR.light, at)); }
      if (s.first("unafraid", at > LAIR.light)) s.partner("not-afraid");
      if (at > LAIR.light - .4 && at < LAIR.touch + .6) { const w = smooth(LAIR.light - .4, LAIR.touch, at); ear.lean = .92 * w; ear.grab ??= { w: 0, feel: .035, at: (f) => REACH[f.k] ? s.beside(...REACH[f.k], G[f.k]) : null }; ear.grab.w = w; }
      if (on("touch")) { s.say("sleeve", {}); s.say("tap", { at: s.beside(.5, 2.1, .9), gain: .8 }); } if (s.first("flinch", at > LAIR.touch + .22)) { s.act("slap", { at: V(.42, 2.0, .92) }); s.fright(.72, { at: ear.c, act: null }); s.mine("yelp"); s.torch(.12, .22); ear.grab = null; dens.flee(ear, { seconds: .12, gap: .015, stay: .2 }); ear.awake = false; s.say("skitter", { at: ear.c }); } if (s.has("flinch")) ear.lean = Math.max(0, ear.lean - dt * 6);

      // -------------------------------------------------------------- all of them, from the far end to behind you
      if (on("wave")) { dens.shy = 0; dens.still = 0; for (const q of dens.dens) { if (q.empty) continue; const wake = (q.i * .618) % 1 < share || q.id; q.awake = false; if (!wake) continue; q.bold = 1; q.hide = 0; q.awake = true; const wait = Math.max(0, (7.4 - q.s) * WASH + .16 * ((q.i * .37) % 1)); dens.come(q, { wait, seconds: .30, gap: .02 }); q.comes = at + wait; q.rush = 4; q.grab = { w: 0, feel: .11, at: (f) => throat(q, f, now) }; } s.say("wave", { at: inner(5, 0, 2.6) }); s.say("wave", { at: inner(-3, 0, 2.6), wait: 1.0, gain: .9 }); }
      if (at > LAIR.wave && at < LAIR.still) { const v = at - LAIR.wave; s.look(inner(5.4, .22, lerp(2.72, 2.50, smooth(.6, 1.6, v))), 1, v < .5 ? 3.6 : 1.5, .2); s.zoom(-10 * smooth(.1, .9, v)); lamps.forEach((l, i) => { const by = v - (7.4 - LIT[i]) * WASH; l.level = 1 + 1.5 * smooth(0, .3, by) * (1 - smooth(LAIR.still - .2, LAIR.still, at)); }); for (const q of dens.dens) if (q.comes !== undefined) { const w = smooth(.06, .40, at - q.comes) * (1 - smooth(LAIR.still - .13, LAIR.still, at)); q.lean = w; if (q.grab) q.grab.w = .96 * w; } moon.level = 1 + 1.1 * smooth(.5, 1.5, v); glow.level = 1 + 2.6 * smooth(.3, 1.5, v); } else if (s.first("settled", at >= LAIR.still)) { for (const l of lamps) l.level = 1; for (const q of dens.dens) if (q.comes !== undefined) { q.grab = null; q.lean = 0; q.rush = 1; delete q.comes; } s.say("knock", { gain: 1.2 }); s.jerk(.22); } if (s.on("wave", 1.5)) s.partner("in-the-walls");
      if (at > LAIR.still - .3 && at < LAIR.hide + .4) dens.still = 1; if (at > LAIR.still - .2 && at < LAIR.knocks[0]) s.hush(1);
      LAIR.knocks.forEach((when, i) => { if (s.first(`knock${i}`, at > when)) { for (const q of dens.dens) dens.knock(q, .10 + .02 * i, .13); s.say("knock", { gain: 1 + .08 * i }); s.jerk(.10 + .03 * i); if (!i) s.fright(.35, { act: null }); } }); if (at >= LAIR.still && at < LAIR.still + .45) s.look(inner(5.4, .22, 2.5), 1, 1.2, .2); else if (at > LAIR.still && at < LAIR.hide) s.look([inner(1.5, -2.1, 2.45), inner(1.5, 1.9, 2.5), inner(1.6, .1, 3.4)][Math.floor(clamp((at - LAIR.still) / 2.2, 0, 2.9))], .9, 1.5, .2);
      if (at > LAIR.drum && at < LAIR.hide) { const hz = lerp(3.4, 9.5, smooth(LAIR.drum, LAIR.hide, at)); for (const q of dens.dens) q.drum = hz; s.bed("drumming", lerp(.5, 1.25, smooth(LAIR.drum, LAIR.hide - .3, at)), { at: null }); s.rattle(.05 + .09 * smooth(LAIR.drum, LAIR.hide, at)); }
      if (at > LAIR.drum && at < LAIR.hide) glow.level = lerp(3.6, 1.2, smooth(LAIR.drum, LAIR.hide, at));
      [4, 0, 3, 1, 2].forEach((k, i) => { if (s.first(`dark${i}`, at > LAIR.dark[i])) { s.say("buzz", { at: inner(LIT[k], 0, 3), gain: .6 }); s.first(`out${k}`); } if (s.has(`out${k}`)) lamps[k].mute = s.since(`out${k}`) < .12 ? .5 : 1; }); if (s.first("riser", whole && at > LAIR.drum + .4)) s.say("riser", { gain: .8 });

      if (whole) lair(at, off, dt, t); else burst(at, off);
      if (off) flight(d, run0, dt, t);
    }
    // the last of it is on your hand
    if (s.first("hand", d > 14.6)) { tiny.setSize(.105); tiny.hurry = 1.5; tiny.on = palm; tiny.footing = skin; tiny.palps = 1.4; tiny.show(true); s.partner("on-your-hand", .1); } handed(s.since("hand"));

    // ---------------------------------------------------------------- everybody in the walls
    dens.tick(dt, t, { eye: seat, torch: T === null || T < LAIR.light ? torch : null }); bodies.end(); let told = 0; for (const o of dens.said.splice(0)) { if (o.kind === "whip") { if (t - whips > .1 || whips > t) { whips = t; if (!s.has("snap")) s.say("skitter", { at: o.at, gain: .75 }); } } else if (told++ < 1 && t - taps > .07) { taps = t; s.say("tap", { at: o.at, gain: .20 + .2 * o.den.R / .2 }); } }
    wrapped.tick(dt, t);
  };

  // You lift it to see. It walks a little, finds that it is being looked at, turns round, and stands up to you.
  function handed(h) {
    if (h < 0 || h > 4.6 || s.has("rid")) return; const L = stage.body.hands.left, O = L.spot(0, 0, 0, V()); palm.makeBasis(L.spot(1, 0, 0, V()).sub(O), L.spot(0, 1, 0, V()).sub(O), L.spot(0, 0, 1, V()).sub(O)).setPosition(O); unpalm.copy(palm).invert();
    const turned = calm ? 0 : smooth(1.9, 2.5, h), rears = calm ? 0 : smooth(2.45, 2.75, h), runs = calm ? 0 : clamp((h - 3.25) / .22), along = lerp(.030, .062, smooth(0, 1.3, h)) - .016 * smooth(1.9, 2.5, h) - .11 * runs, way = .25 * Math.sin(h * 1.3) * (1 - turned) + PI * turned;
    P.set(along, .004 + .006 * Math.sin(h * 1.1), .030).applyMatrix4(palm); pose(tiny, P, Q.set(Math.cos(way), Math.sin(way), 0).transformDirection(palm).clone(), N.set(0, 0, 1).transformDirection(palm).clone()); tiny.lean = -.62 * rears * (1 - runs); tiny.jaws = .9 * rears; tiny.fangs = .5 * rears; tiny.tremble = .5 * rears; tiny.palps = 1.4 - rears;
    if (s.first("raises", rears > .05)) { for (const [k, x] of [[0, 1], [4, -1]]) tiny.plant(k, (b) => tiny.place(.16 * x, .52, .34, b), { seconds: .22, lift: .1 }); s.say("chitter", { at: P.clone(), gain: .55, rate: 1.5 }); } if (s.first("bolts", runs > 0)) { tiny.free(); tiny.hurry = 4; s.say("skitter", { at: P.clone(), gain: .8, rate: 1.4 }); }
    if (h > .25) s.look(L.spot(.045, 0, .02, V()), 1, h < 1 ? 2.4 : 1.4, .5); s.zoom(14 * smooth(.3, 1, h) + 17 * smooth(2.2, 2.75, h)); if (s.first("see", h > .85)) { s.act("see", { long: 1.35 }); s.hold(calm ? .6 : 1.9); }
    if (s.first("rid", h > (calm ? 2.3 : 3.45))) { tiny.show(false); tiny.on = tiny.footing = null; tiny.lean = tiny.jaws = tiny.fangs = tiny.tremble = 0; stage.body.stop("see"); s.act("shake"); s.mine("yelp"); s.fright(calm ? .3 : .55, { act: null }); s.say("sleeve", {}); }
  }

  // The one that was hung up is taken by the shoulders, turned, and drawn in head first.
  function haul(u, turn) {
    const c = larder.c, n = larder.n, hang = s.at(hook.x, hook.y, -hook.s), q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, set.frame.yaw + .9, 0)), q1 = new THREE.Quaternion().setFromUnitVectors(Y, n), long = 1.75, out = lerp(long, -1.3, smooth(.42, 1, u)); wrapped.root.quaternion.slerpQuaternions(q0, q1, turn); P.copy(c).addScaledVector(n, out); wrapped.root.position.lerpVectors(hang, P, smooth(0, .42, u)); wrapped.pull = Math.sin(PI * clamp(u * 1.3)); larder.lean = .9 * (1 - smooth(0, .36, u)); larder.sink = .5 * smooth(.05, .42, u) + long - out; for (const f of larder.feet) if (f.pair > 1) f.e = Math.min(f.e, 1 - smooth(0, .30, u));
  }

  // ------------------------------------------------------------------ what they were hiding from
  function lair(at, off, dt, t) {
    const K = LAIR; if (s.first("hide", at > K.hide)) { s.torch(0, .85); for (const q of dens.dens) { q.drum = 0; q.awake = false; if (!q.empty) dens.flee(q, { seconds: .10, gap: .008, stay: 99 }); } s.say("skitter", { gain: 1.5 }); s.say("click", {}); s.hold(1.2); } if (at > K.hide && at < K.up) s.hush(.9); if (s.on("hide", .95)) s.mine("whimper"); if (s.first("ask", at > K.ask)) s.partner("hiding-from");
    if (at > K.hide + .8 && at < K.shade) s.look(inner(1.0, 1.9, 2.4), .9, 1.1, .2);
    // it comes down head first, its back to you, and all the moonlight there was goes round it
    if (s.first("shade", at > K.shade)) { great.setSize(BIG); great.reach = LEGGY; great.thick = .72; great.palps = .6; great.footing = null; great.hurry = 1; great.jaws = great.fangs = 0; great.show(true); great.knees = (v, f) => f.k === 3 ? v.set(shaft.c.x - f.at.x, 0, shaft.c.z - f.at.z).normalize() : f.edge > .002 && v.copy(DOWN).multiplyScalar(f.edge); for (const f of great.feet) f.edge = f.over = f.k === 1 || f.k === 2 ? 1 : 0; s.say("soil", { at: shaft.c, gain: 1 }); s.say("drag", { at: shaft.c, gain: .8 }); for (const f of great.feet) f.set = false; } if (at < K.shade || off) return; glow.level = lerp(1.2, .22, smooth(K.shade, K.rim, at)) + .75 * smooth(K.feet[0] - .2, K.feet[4], at);
    const path = [[K.shade, 2.2, 6.9, 0], [K.rim, 2.2, 6.35, 0], [K.rim + .7, 2.2, 6.12, 0], [K.rim + 1.9, 2.2, 5.40, 0], [K.feet[0] - .3, 2.2, 5.10, 0], [K.feet[0] + .2, 2.16, 4.70, .02], [K.feet[2], 2.05, 4.06, .06], [K.feet[4], 1.90, 3.72, .16], [K.feet[7], 1.84, 3.62, .22], [K.up + .3, 1.80, 3.56, .26], [K.jaws, 1.56, 3.24, .74], [K.jaws + .9, 1.42, 3.08, .90], [K.lunge - .30, 1.48, 3.12, .86], [K.lunge, 1.52, 3.18, .84], [K.lunge + .10, .98, 2.84, .98], [K.loose, .94, 2.82, .98]]; let i = 0; while (i < path.length - 2 && at > path[i + 1][0]) i++; const [t0, s0, y0, f0] = path[i], [t1, s1, y1, f1] = path[i + 1], u = smooth(t0, t1, at), tilt = lerp(f0, f1, u), sway = .02 * Math.sin(t * 1.7);
    const to = V(seat.x, 0, seat.z), mid = inner(lerp(s0, s1, u), lerp(-.17, .13, smooth(K.feet[0], K.jaws, at)) + sway, lerp(y0, y1, u)); to.x -= mid.x; to.z -= mid.z; to.normalize(); const F = to.clone().multiplyScalar(Math.sin(tilt)).addScaledVector(Y, -Math.cos(tilt)), Up = to.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(Y, Math.sin(tilt)); pose(great, mid, F, Up);
    // Its back pair never lets go of the shaft: it is hung on them, and all it does it does with the others. The second and the third come out over the edge like any other's, to its sides and behind its belly; and the first straight down, all their length, feeling for what is there.
    T0.copy(to); side.crossVectors(Y, to).normalize(); hour = at; const lip = shaft.c.y, round = (k, out, up, az = [2.0, 1.9, 2.4, 1.75][k % 4]) => shaft.c.clone().addScaledVector(T0, Math.cos(az) * out).addScaledVector(side, Math.sin(az) * out * (k < 4 ? 1 : -1)).setY(lip + up);
    const over = (k) => { bore.wall(round(k, k % 4 > 1 ? 1.64 : 1.94, 0, [0, 1.80, 2.28][k % 4]), shaft.s, W); return bore.point(W.s, W.a, .02, V()); }, tuck = (k) => (b) => b.copy(round(k, .56, Math.max(.06 + .10 * (k % 4), body.y - lip - [2.15, 1.85, 1.25][k % 4]), [2.8, 2.5, 2.4][k % 4])), hang = (k, out, up, az, wait = 0) => great.plant(k, round(k, out, up, az), { seconds: .3, lift: .06, wait });
    const feel = (k) => (b) => { const m = k ? -1 : 1, w = hour * (k ? 1.7 : 2.0) + k; return b.copy(body).addScaledVector(Y, -2.56 - .12 * Math.sin(w * 1.3)).addScaledVector(side, m * (.44 + .16 * Math.sin(w))).addScaledVector(T0, -.10 + .22 * Math.sin(w * .8 + 1)); };
    body.copy(mid); if (s.first("tucked")) great.feet.forEach((f, k) => { const p = k % 4 === 3 ? round(k, 1.2, 1.80, 2.1) : tuck(k)(V()); f.at.copy(p); f.from.copy(p); f.to.copy(p); f.set = true; f.t = 1; great.plant(k, k % 4 === 3 ? p : tuck(k), { seconds: .01, lift: 0 }); });
    // that pair stands on the hill until the rest of it is inside, then has its claws in the bricks behind its belly; and only comes further down when it has to
    [[K.rim + 1.75, .76, 1.50, 3.0], [K.up + .6, .76, .20, 3.0]].forEach(([when, out, up, az], i) => { if (s.first(`lower${i}`, at > when)) { hang(3, out, up, az); hang(7, out, up, az, .32); } });
    [4, 0, 5, 1, 6, 2].forEach((k, i) => { if (s.first(`rim${i}`, at > K.rim + i * .30)) { if (k % 4) great.plant(k, over(k), { seconds: .62, lift: .16, out: V(0, -1, 0) }); else great.plant(k, feel(k), { seconds: 1.15, lift: .04, out: T0 }); s.say(k % 4 ? "tap" : "soil", { at: shaft.c, gain: k % 4 ? 1.5 : .7, rate: k % 4 ? .55 : 1, wait: k % 4 ? .55 : 0 }); s.say("soil", { at: shaft.c, gain: .4, wait: .5 }); } });
    // then down on to the wagon, one after another, and the last beside your hand
    [[0, .84, 2.655, -1.95], [4, -.80, 2.655, -1.95], [1, 1.2, 1.83, -.45], [5, -1.2, 1.83, -.25], [0, 1.2, 1.83, .98], [4, -1.2, 1.83, 1.2], [2, .62, 2.655, -1.95], [6, -.56, 2.655, -1.95]].forEach(([k, x, y, z], i) => {
      const when = K.feet[i]; if (s.first(`reach${i}`, at > when - .42)) { great.feet[k].over = 0; great.plant(k, (b) => s.beside(x, y, z, b), { seconds: .42, lift: .22, out: V(0, .35, 0).addScaledVector(side, x > 0 ? .9 : -.9), strike: true }); }
      if (s.first(`foot${i}`, at > when)) { const p = s.beside(x, y, z); s.say("knock-wood", { at: p, gain: 1.1 + .06 * i, rate: 1 - .02 * i }); s.jerk(.16 + .03 * i); if (i === 0) { s.mine("gasp"); s.fright(.4, { at: p, act: null }); } if (i === 4) { s.fright(.6, { at: p, left: false }); s.mine("whimper"); } }
    });
    // as it lifts its head the third pair comes after, from the beam to the rails
    [[2, 1.2, 1.83, -1.02], [6, -1.2, 1.83, -.92]].forEach(([k, x, y, z], i) => { if (s.first(`after${i}`, at > K.up + .55 + .32 * i)) { great.plant(k, (b) => s.beside(x, y, z, b), { seconds: .26, lift: .16, out: Y, strike: true }); s.say("knock-wood", { at: s.beside(x, y, z), gain: .9, rate: .8, wait: .25 }); } });
    if (at > K.shade && at < K.feet[0] - .5) s.look(P.copy(shaft.c).lerp(inner(1.6, 0, 3.6), .25 + .2 * smooth(K.rim + 1.5, K.feet[0], at)).clone(), 1, 1.0, .5); else if (at < K.feet[2] - .3) s.look(s.beside(at < K.feet[1] - .45 ? .80 : -.72, 2.62, -1.95), 1, 2.2, .5); else if (at < K.feet[4] - .35) s.look(s.beside(.9, 1.95, -.5), 1, 2, .4); else if (at < K.drip + .2) s.look(s.beside(1.05, 1.86, .74), 1, 2.4, .6);
    if (s.first("drip", at > K.drip)) { wet.fall(0); s.say("tap", { gain: .5, rate: .8 }); } wet.tick(); if (at > K.drip + .1 && at < K.up + .1) s.look(s.beside(-.05, 1.9, .82), .9, 1.6, .4);
    // up: its eyes; and then what is under them
    if (at > K.up) { const face = great.place(0, .108, .15, V()); s.look(face, 1, at < K.jaws ? .85 : 2.4, .75); s.zoom(12 * smooth(K.jaws, K.lunge - .2, at)); } { const bite = smooth(K.lunge + .24, K.lunge + .36, at); great.jaws = (.12 + .34 * smooth(K.jaws - .2, K.jaws + .7, at) + .42 * smooth(K.lunge - .05, K.lunge + .1, at)) * (1 - .95 * bite); great.fangs = (.60 * smooth(K.jaws + .2, K.jaws + 1.2, at) + .3 * smooth(K.lunge - .05, K.lunge + .1, at)) * (1 - bite); } great.tremble = .4 * smooth(K.jaws + .8, K.lunge, at) + .6 * smooth(K.lunge, K.lunge + .1, at); if (s.first("chitter", at > K.up + .5)) s.say("chitter", { at: great.face(), gain: 1.1 });
    if (at > K.jaws && at < K.lunge) s.bed("pulse", .8); if (s.first("under", at > K.up + .25)) s.strike(() => s.beside(.55, 1.75, .72), [.62, .80, 1], .55, 1.2, K.lunge - K.up - .3);
    if (s.first("lunge", at > K.lunge)) { stage.nerves.wide(.44); stage.nerves.keen(.40); s.say("shriek", { at: great.face(), gain: 1.3, rate: .82 }); s.say("lunge", {}); s.say("stab", {}); s.strike(() => s.beside(.44, 2.40, 1.02), [.92, 1, .74], 2.4, 1.6, .25); s.fright(1, { at: great.face(), burn: .35, left: false }); s.partner("scream", .15); s.stare(.5); } if (s.on("lunge", .40)) stage.nerves.shut(.16); if (s.on("lunge", .12)) s.mine("scream"); if (at > K.lunge) s.rattle(.5); if (s.on("lunge", .3)) s.act("ward", { at: V(.02, 2.05, .55) });
  }

  // Nothing in the shaft has been paid for. It is enough that all of them want you: your own light goes, and when it comes back they are there.
  function burst(at, off) {
    const K = LAIR; if (at > K.dark[2] && !off) { s.look(s.beside(.16, 2.24, .30), 1, 1.7, .6); s.zoom(-6 * smooth(K.dark[2], K.burst, at)); } if (s.first("fails", at > K.burst - .5)) { s.torch(0, .95); s.say("click", {}); s.hold(.9); for (const q of dens.dens) q.drum = 0; } if (at > K.dark[2]) { const gone = smooth(K.burst - .55, K.burst - .40, at) * (1 - smooth(K.burst + .36, K.burst + .44, at)); moon.level = glow.level = 1 - .94 * gone; if (gone > .2) s.hush(1); }
    if (s.first("burst", at > K.burst)) { dens.still = 0; for (const q of dens.dens) if (!q.empty && q.s > -2 && q.s < 4 && q.feet[0].want) { q.rush = 4; q.seize = at + .10 * q.feet[0].order; q.grab = { w: 0, feel: .05, at: (f) => upon(q, f) }; } s.say("skitter", { at: ear.c, gain: 1.5 }); }
    if (!off) for (const q of dens.dens) if (q.seize !== undefined) { const w = smooth(0, .26, at - q.seize); q.lean = w; if (q.grab) q.grab.w = .97 * w; }
    if (s.first("seized", at > K.burst + .38)) { stage.nerves.wide(.8); stage.nerves.keen(.8); s.say("stab", {}); s.say("hiss", { gain: 1.2 }); s.strike(() => s.beside(.52, 2.44, 1.10), [.95, 1, .80], 1.5, 1.2, .5); s.fright(.95, { at: ear.c, act: null }); s.mine("scream"); s.partner("scream", .2); } if (s.on("seized", .75)) { s.act("brush"); s.say("sleeve", {}); } if (s.has("seized") && !off) s.rattle(.3);
    if (off && s.first("let go")) { s.torch(1, .01); for (const q of dens.dens) if (q.seize !== undefined) { q.grab = null; q.lean = 0; q.rush = 1; delete q.seize; } }
  }
  // Where the feet of those beside you go then: your face, as near as makes no difference; and those overhead, your hair.
  function upon(q, f) { const u = f.phase, v = f.aim ??= V(); return s.beside(.14 + (q.a > ROUND / 2 ? .10 : -.12) + .24 * Math.sin(u + now * 1.1), 2.27 + (q.hangs ? .22 : 0) + .20 * Math.sin(u * 1.7 + now * .9), .86 - .12 * Math.cos(u * 2), v); }

  // ------------------------------------------------------------------ it gives, and you run for it
  function flight(d, u, dt, t) {
    if (s.first("away")) { s.say("engine-catch", { at: s.driver(), gain: 1.4 }); s.say("tear", { gain: 1.4 }); s.jerk(1); s.partner("go", .5); s.torch(0, whole ? .34 : .16); if (great) { great.free(); great.show(false); great.landed = great.knees = null; } dens.still = 0; lampsOut(); }
    // every hole has something to put out as you go by
    for (const q of dens.dens) { if (q.empty) continue; const by = q.s - d, near = by < 3.4 && by > -1.2; if (near && !q.awake && (q.i * .618) % 1 < share) { q.awake = true; q.bold = 1; q.hide = 0; dens.come(q, { seconds: .20, gap: .015 }); if (q.R > .1) s.say("tap", { at: q.c, gain: .5 }); } q.drum = near ? 6 : 0; const g = q.R > .1 ? smooth(1.9, .5, by) * smooth(-1.3, -.3, by) : 0; if (g > .01) { q.lean = .6 * g; q.grab ??= { w: 0, feel: .10, at: (f) => { const v = q.v ??= V(); return s.beside(q.a > ROUND / 2 ? 1.05 : -1.05, 2.0 + .35 * Math.sin(f.k * 2.1), 1.0 - .5 * Math.sin(f.k * 1.3), v); } }; q.grab.w = g; } else if (q.grab) { q.grab.w = 0; q.lean = 0; } }
    s.rattle(.12 * smooth(0, .4, u) * (1 - smooth(9, 11, d))); if (s.first("swat", d > 2.6 && !whole)) s.mine("yelp");
    runners.slice(whole ? 1 : 0).forEach((a, i) => { if (d > 9.6) { if (a.mesh.visible) a.show(false); return; } if (s.first(`chase${i}`, u > .3 + .25 * i)) { a.setSize(.95 + .22 * i); a.hurry = 3; a.show(true); } if (!s.has(`chase${i}`)) return; const at = clamp(d - .9 + 1.4 * smooth(.4, 3.4, u) + .22 * Math.sin(t * 1.6 + i * 2), FROM + .3, TO - .4), w = i ? 2.35 + .30 * Math.sin(t * 1.5) : ROUND - 2.3 + .26 * Math.sin(t * 1.7); cling(a, at, w, .25 * Math.cos(t * 1.6 + i)); });
    if (!great) { if (d < 8.8) s.look(u < 1.4 ? inner(clamp(d + 2.4, FROM, TO), 1.2, 2.3) : s.beside(0, 2.2, 3.4), .85, 1.9, .3); return; }
    // it is behind you, a foot on either wall, and it is faster
    const m = s.since("away"), out = TO - 1.25, hold = smooth(6.4, 7.3, d) * (1 - smooth(9.5, 9.9, d));
    if (s.on("away", .30)) { great.setSize(BIG); great.reach = LEGGY; great.thick = .72; great.show(true); great.hurry = 2.6; great.tremble = .25; great.footing = span; great.knees = null; great.landed = (f) => { if (t - lands > .10 && f.k < 3 && chance() < .7) { lands = t; s.say("knock-wood", { at: f.at, gain: .75, rate: .62 + .1 * chance() }); s.jerk(.05); } }; for (const f of great.feet) f.set = false; s.say("chitter", { at: great.face(), gain: 1.3 }); }
    if (m > .3 && !s.has("mouth")) {
      const surge = Math.max(0, Math.sin(t * 5.4)) ** 2, gap = lerp(4.4, 2.45, smooth(.3, 3.0, m)) - .30 * surge * (1 - hold) - (.35 + .35 * smooth(7.2, 7.7, d) * (1 - smooth(8.0, 8.6, d))) * hold; moon.level = 2.2; glow.level = 1.6;
      braced(clamp(Math.min(d - gap, out), FROM + 1.2, out), .13 * Math.sin(t * 2.7) * (1 - .6 * hold), lerp(1.86, 1.52, smooth(1.9, 2.7, d - gap) * (1 - smooth(5.0, 5.8, d - gap))) * (1 - hold) + 2.16 * hold + .09 * Math.sin(t * 10.8) * (1 - hold), .13 * Math.sin(t * 5.4 + 1), dt); const snap = Math.max(0, Math.sin(t * 5.4 + .6)); great.jaws = lerp(.12 + .55 * snap * snap, .30 + .62 * smooth(7.0, 7.8, d) * (1 - smooth(8.1, 8.3, d)), hold); great.fangs = lerp(.55 * snap, .8 * smooth(7.0, 7.8, d) * (1 - smooth(8.1, 8.3, d)), hold);
    }
    if (m > .22 && !s.has("mouth")) { s.look(great.mesh.visible ? great.face(V()) : s.beside(0, 2.3, 4), 1, 3.2, .8); s.zoom(-6 + 8 * hold); } if (s.first("again", m > 1.3)) s.say("shriek", { at: great.face(), gain: .8, rate: .75 }); if (s.first("behind-you", m > .8)) s.partner("behind-you");
    // it gets two feet on the tailboard, and looks at you over it; and there the tunnel ends
    if (s.first("tail", d > 6.6)) { stage.nerves.wide(1.6); stage.nerves.keen(1.2); great.plant(0, (b) => s.beside(-1.2, 1.83, 1.18, b), { seconds: .2, lift: .2, strike: true }); great.plant(4, (b) => s.beside(1.2, 1.83, 1.32, b), { seconds: .3, lift: .2, strike: true, wait: .22 }); s.say("knock-wood", { at: s.beside(-1.2, 1.8, 1.18), gain: 1.4, wait: .2 }); s.say("knock-wood", { at: s.beside(1.2, 1.8, 1.32), gain: 1.4, wait: .5 }); s.jerk(-.5); s.fright(.8, { at: s.beside(0, 2, 2), left: false }); s.mine("scream"); }
    if (s.first("spits", d > 7.5)) { s.say("hiss", { at: great.face(), gain: 1.5, rate: .8 }); s.strike(() => s.beside(.30, 2.1, 1.7), [.80, .95, 1], .9, .7, .3); }
    if (s.first("slips", d > 9.7)) { great.free(0); great.free(4); s.say("claws", { at: s.beside(0, 1.8, 2.1) }); s.say("drag", { at: s.beside(0, 1.8, 2.2) }); }
    // and it stays at home. You see what you have been inside of
    if (s.first("mouth", d > 10.5)) { stage.nerves.wide(1.8); great.footing = null; great.hurry = 1; great.jaws = .2; great.fangs = 0; great.tremble = 0; great.landed = null; great.knees = (v, f) => f.edge > .002 && bore.ahead(TO, v).multiplyScalar(f.edge); great.feet.forEach((f, k) => { f.edge = 0; f.over = 1; great.plant(k, rim(k, true), { seconds: .3, lift: .16, out: bore.ahead(TO), wait: .10 + .17 * [0, 2, 4, 6, 1, 3, 5, 6][k] }); }); }
    const q = s.since("mouth"); if (q >= 0 && q < 8) { const deep = lerp(1.25, .55, smooth(0, 1.6, q)) + 1.9 * smooth(4.0, 5.4, q); body.lerp(inner(TO - deep, 0, 1.70, P), 1 - Math.exp(-dt * 6)); pose(great, body, F.lerp(bore.ahead(TO - .2, B), 1 - Math.exp(-dt * 4)).normalize().clone(), Y); moon.level = glow.level = 1; stage.crawl = q < 5.2 ? .95 : null; if (q < 5.4) { s.look(inner(TO + .1, 0, 1.95), 1, 1.7, .6); s.zoom(8 + 14 * smooth(1.2, 3.6, q)); }
      for (let k = 0; k < 8; k++) { const order = [2, 6, 3, 7, 1, 5, 4, 0][k]; if (order % 4 === 3) continue; if (s.first(`in${k}`, q > 2.7 + k * .30 + (k === 7 ? .7 : 0))) { great.plant(order, rim(order, false), { seconds: k === 7 ? .8 : .34, lift: .10, out: bore.ahead(TO) }); s.say("tap", { at: inner(TO, 0, 2), gain: .8, rate: .6 }); } } if (s.first("shut", q > 6.0)) great.show(false); if (s.first("relief", q > 5.2)) s.mine("relief"); }
  }
  // A place on the edge of the way out: over it, or on the wall just inside. Its last pair stays well inside: it holds on with that.
  function rim(k, over) { const right = k > 3, i = k % 4, y = [2.30, 1.86, 1.06, 1.0][i], w = findWall(over && i < 3 ? TO : TO - .8, right ? 1 : -1, y); return i === 3 ? bore.point(TO - 2.5, w, .01, V()) : over ? bore.point(TO + .34, w, -.16, V()) : bore.point(TO - .9 + .15 * i, w, .01, V()); }

  // ------------------------------------------------------------------ gently
  function gently(at, off, dt) {
    if (at < 0) return; if (at > 1.6 && at < 7.4) s.look(inner(1.4, at < 4 ? 1.9 : -2.1, 2.3), .7, .7); if (s.first("peep", at > 1.4)) { dens.shy = 0; for (const q of dens.dens) if (!q.empty && (q.i * .618) % 1 < share) { q.bold = 1; q.awake = true; dens.come(q, { wait: (TO - q.s) * .12, seconds: 1.6, gap: .14 }); } s.say("wave", { gain: .5 }); s.partner("in-the-walls", 1.6); }
    if (at > 5.4 && at < 8) dens.still = 1; if (s.first("knock", at > 6.2)) { for (const q of dens.dens) dens.knock(q, .08, .2); s.say("knock", { gain: .5 }); } if (s.first("bye", at > 7.6)) { dens.still = 0; for (const q of dens.dens) { q.awake = false; if (!q.empty) dens.flee(q, { wait: .5 * ((q.i * .37) % 1), seconds: .6, gap: .1, stay: 99 }); } s.say("skitter", { gain: .5 }); } if (off && s.first("away")) { s.say("tear", { gain: .7 }); s.partner("go", .3); }
  }
}
// Where four feet take hold of somebody, in their own space (its third pair keeps it where it is); and which of the ear's come for you, and to where.
const G = Array.from({ length: 6 }, () => V()), HOLD = { 0: [.17, -1.28, .12], 1: [.18, -.80, .13], 3: [-.17, -1.22, .13], 4: [-.18, -.74, .12] }, REACH = { 0: [.44, 2.18, .74], 1: [.62, 2.02, .80], 3: [.80, 2.30, .62] };
