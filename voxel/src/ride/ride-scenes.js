import * as THREE from "three";
import { gait, gallop, posed } from "./ride-puppet.js";
import { GRIPS } from "./ride-hands.js";

// What happens at each of the sets, and when. A scene knows how far you are
// from the middle of its set (`d`, in metres, less than nothing before it) and
// what has already happened in it; it moves its players, works its lights, asks
// for sounds and for a fright, and says what is worth looking at.
//
// They are played as a scare maze plays them: something to look at on one side,
// the lights to hide a change, a silence, and then the other side. Nothing here
// keeps time by a clock of its own, so the same ride can be run again exactly.
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const both = (o, u, f, swing = 0, bend = 0, curl = .4, spread = .1, thumb = .3) => { const a = [o, u, f, swing, bend, 0, 0, curl, spread, thumb]; return { armL: a, armR: [...a] }; };
export const POSE = {
  hung: { hips: [0, 0, 0, .05, 0, 0], spine: [.24, 0, .06], head: [.9, .12, .22], jaw: [0], ...both(.985, .1, -.05, .2, .75, .55), legL: [-.05, .06, .02, .8, 0, 0], legR: [-.04, .05, -.03, .85, 0, 0] },
  lunge: { hips: [0, -.04, .1, .3, 0, 0], spine: [.42, 0, 0], head: [-.5, 0, .24], jaw: [1], armL: [.1, .2, .95, .5, -.7, 0, 0, .55, .5, .2], armR: [.18, .32, .9, .5, -.6, 0, 0, .5, .55, .2] },
  over: { hips: [0, 0, 0, .62, 0, 0], spine: [.42, 0, 0], head: [-.7, 0, .3], jaw: [1], armL: [.16, .62, .74, .5, -.8, 0, 0, .55, .6, .2], armR: [.34, .78, .5, .6, -.7, 0, 0, .5, .65, .2], legL: [0, .1, -.2, .5, 0, 0], legR: [0, .2, -.35, .6, 0, 0] },
  stoop: { hips: [0, -.06, 0, .1, 0, 0], spine: [.35, 0, .04], head: [-.3, 0, .16], jaw: [.12], ...both(.2, -.93, .16, 0, .2, .6, .2) },
  grieve: { hips: [0, 0, 0, 0, 0, 0], spine: [.14, 0, .05], head: [.3, 0, .32], jaw: [0], ...both(.03, -.62, .42, .2, .3, .5) },
  wail: { hips: [0, 0, .08, .16, 0, 0], spine: [.1, 0, 0], head: [-.22, 0, .1], jaw: [1], armL: [.34, .1, .86, .4, -.8, 0, 0, .4, .6, .1], armR: [.3, .22, .86, .4, -.8, 0, 0, .4, .6, .1] },
  float: { hips: [0, 0, 0, .3, 0, 0], spine: [.1, 0, 0], head: [-.34, 0, 0], jaw: [.3], armL: [.6, -.05, .6, .3, -.5, 0, 0, .45, .5, .1], armR: [.55, .1, .65, .3, -.5, 0, 0, .45, .5, .1] },
  climb: { hips: [0, 0, .05, .2, 0, 0], spine: [.3, 0, .1], head: [-.4, 0, .18], jaw: [.6], armL: [.05, .1, .95, .4, .4, 0, 0, .8, .2, .4], armR: [.1, .3, .9, .4, .4, 0, 0, .8, .2, .4] },
};
const LIFT = (n) => ({ scarecrow: 1.67, bride: 1.5, granny: 1.41, convict: 1.6, hood: 1.6, hollow: 2.18, doll: .57 })[n] ?? 1.6;
export const EYES = LIFT;

// ---- 0. Under the hill -------------------------------------------------------------------------
function gate(s) {
  const BIG = 1.5, { set, stage } = s, slots = [...set.slots].sort((a, b) => b[1] - a[1] || a[0] - b[0]), arms = slots.map(([side, z], i) => s.arm({ parent: set.group, shoulder: V(side * 2.1, 2 + s.under(side * 2.1, z), z), side: i % 2 ? 1 : -1, build: i % 3 === 1 ? "f" : "m", skin: i, size: BIG })), out = slots.map(() => 0);
  return (d, dt, t) => {
    s.dread(.34 + .3 * smooth(-3, 4, d)); s.bed("drone", .35 * smooth(-15, -6, d)); if (d < 0) s.look(s.at(0, 2.3, -3), .5, .5);
    if (s.first("open", s.age > 1.6)) { s.say("gate", { at: s.at(0, 1.6, 0) }); s.say("chains", { at: s.at(-1.6, 2, .3), gain: .5 }); set.back.fade(1, 3.4); set.lamps.forEach((l, i) => l.fade(1, .5 + i * .8)); }
    const o = s.since("open") < 0 ? 0 : smooth(0, 4.6, s.since("open")); for (const q of set.doors) q.leaf.rotation.y = q.side * (.03 + 1.84 * o + .03 * Math.sin(t * 1.3 + q.side) * o);
    if (s.first("rule", d > -9.4)) s.say("driver-hands", { at: s.driver() });
    set.lamps.forEach((l, i) => { const at = 1.416 * (i + 1) + .05; if (s.first(`lamp${i}`, d > at - .5)) { l.fade(0, .04); const w = l.world(V()); stage.sparks.burst(w, { count: 26, way: V(0, -1, 0), speed: 2.2, life: .7 }); s.say("lantern", { at: w }); if (i === 1) s.say("buzz", { at: w, gain: .7 }); } });
    if (s.first("dark", d > 2.2)) { set.red.fade(.35, 2.2); }
    if (s.first("gone", d > 8.6)) { set.back.fade(0, 1); set.red.fade(0, 1.6); }
    // hands: they have been waiting for you to draw level
    slots.forEach(([side, z], i) => {
      const ahead = -z - d, q = arms[i], first = i === 0, want = ahead < (first ? 1.55 : 1.15) + .3 * Math.sin(i * 2.7) && ahead > -1.7 && !s.gentle ? 1 : 0; if (want && s.first(`arm${i}`)) { q.show(true); s.say(first ? "board" : i % 2 ? "claws" : "brush", { at: s.at(side * 2.1, 2, z), gain: first ? 1.2 : .8 }); if (first) { s.say("snarl", { at: s.at(side * 2.1, 2, z) }); s.strike(s.at(side * 1.15, 2.75, z + .55), [1, .56, .26], 1.5, 1.6); s.fright(.8, { at: s.at(side * 1.6, 2, z) }); s.partner("gasp", .25); } else s.fright(.22, { act: null }); }
      out[i] += (want - out[i]) * (1 - Math.exp(-dt * (want ? 11 : 4))); if (!want && out[i] < .02 && q.on) q.show(false); if (!q.on) return;
      const e = s.me(), k = out[i], grope = Math.sin(t * 5.3 + i * 2) * .07, y = 2 + s.under(side * 2.1, z), to = first ? 1.12 : 1.3 + .1 * Math.sin(i * 5); q.goal.at.set(side * lerp(2.15, to, k) / BIG, (y + .06 * k + grope) / BIG, (z + clamp(e.z - z, -.45, .45) * k + grope) / BIG); q.shoulder.set(side * 2.02 / BIG, y / BIG, z / BIG); q.goal.along.set(-side, .12 + grope, clamp((e.z - z) * .5, -.7, .7)).normalize(); q.goal.across.set(.1, 1, .3 * Math.sin(t * 3 + i)).normalize(); q.goal.grip = Math.sin(t * 6 + i * 1.7) > .1 ? GRIPS.claw : GRIPS.splay; q.wild = 1.6; if (first && s.since(`arm${i}`) < 1.4) s.look(s.at(side * 1.3, 2.02, z), 1, 2.6);
    });
    if (s.first("strips", d > 6.7)) { s.act("brush"); s.say("web", { gain: .9 }); s.say("brush", {}); }
  };
}

// ---- 1. The scarecrow field ----------------------------------------------------------------------
function scarecrows(s) {
  const { set, stage } = s, men = set.posts.map((p, i) => s.actor("scarecrow", i ? `${i}` : "")); let run = 0, gone = false; const U = stage.night.uniforms;
  men.forEach((m, i) => { const p = set.posts[i]; m.set(posed(POSE.hung, { head: [.9 - i * .06, .2 * (i % 2 ? 1 : -1), .2 - i * .07] })); s.stand(m, p.x, .19, p.z, p.turn); m.show(true); });
  const shut = [set.barn, set.loft, set.glow, set.cold];
  return (d, dt, t) => {
    s.dread(.36 + .4 * smooth(-8, 0, d)); s.bed("crows", .35 * smooth(-16, -9, d) * (1 - smooth(-9, -7, d))); s.bed("strings", .5 * smooth(-7.6, -2, d) * (s.has("leap") ? 0 : 1));
    if (!s.has("dim")) { if (d > -13) s.look(s.at(-9, 2.4, -.8), .8 * smooth(-13, -10, d), .55); } else if (!s.has("dim2")) { s.look(s.eyes(men[2]), 1, .8); s.zoom(12 * smooth(.6, 2.4, s.since("dim"))); } set.door.rotation.y = PI / 2 + 1.1 + .35 * Math.sin(t * .8); set.hung.rotation.set(.1 * Math.sin(t * 1.1), t * .22, .09 * Math.sin(t * .9 + 1));
    if (s.first("creak", d > -11)) s.say("rope", { at: s.at(-10, 5, -1.6), gain: .8 });
    // once: every light goes, and every head has come up
    if (s.first("dim", d > -8.2)) { s.out(shut, .55); s.say("buzz", { at: s.at(-10, 2, -1) }); }
    if (s.on("dim", .3)) { men.forEach((m, i) => { m.set(posed(POSE.hung, { spine: [.05, 0, .02], head: [-.1, 0, i % 2 ? .34 : -.3] })); m.look.at = stage.camera.position; m.look.head = .92; m.look.reach = 1.5; }); s.say("neck", { at: s.at(-5, 1.7, 0) }); }
    if (s.on("dim", 1.5)) s.partner("moved");
    // twice: and the nearest post has nobody on it
    if (s.first("dim2", d > -4.6)) { s.out(shut, .85); s.torch(0, .85); s.say("click", {}); s.hold(1.1); }
    if (s.on("dim2", .4)) { men[0].show(false); gone = true; s.say("straw", { at: s.at(-3.4, .4, -2.2) }); } if (s.has("dim2") && s.since("dim2") > .8 && s.since("dim2") < 3) { s.look(s.at(-3.75, 1.6, -2.5), 1, 1.1); s.zoom(9); } if (s.on("dim2", 1.7)) s.partner("post");
    // something goes through the corn on the other side, level with you, and stops
    if (s.first("run", s.since("dim2") > 3.2)) { s.say("bushes", { at: s.at(4, 1, -d + 4) }); s.say("legs", { at: s.at(4, .4, -d + 3), gain: .8 }); s.bed("strings", 0); }
    const go = s.since("run"); if (go >= 0 && go < 5) { const e = s.me(), u = clamp(go / 2.3), x = 3.8 + .25 * Math.sin(go * 9), z = lerp(e.z + 3.1, e.z - 1.9, u), at = s.at(x, 0, z); U.uBrush.value.set(at.x, at.y, at.z, go < 2.35 ? 1 : 1 * Math.exp(-(go - 2.35) * 5)); if (go < 3.3) s.look(s.at(3.9, 1.3, z), .95, 1.7); run = z; } else if (go >= 5) U.uBrush.value.w = 0;
    if (s.on("run", 2.5)) { s.hold(1.2); s.partner("whos-that"); }
    // and comes over the side
    if (!s.gentle && s.first("leap", go > 4.05)) { s.say("shriek", { at: s.beside(1.5, 1.5, .7), gain: 1.25 }); s.say("stab", {}); s.say("roar", { at: s.beside(1.5, 1.5, .7), gain: .8 }); men[0].set(posed(POSE.over, { jaw: [.2], spine: [.1, 0, 0] })); men[0].to(POSE.over, 6, .55); men[0].look.head = 1; men[0].look.reach = 1.7; s.aboard(men[0]); men[0].show(true); set.blood.fade(0, 0); s.strike(() => s.beside(.62, 1.95, .7), [1, .3, .1], 1.7, 1.15); s.fright(1, { at: s.beside(1.4, 1.9, .7), burn: .5 }); s.partner("scream", .12); }
    const l = s.since("leap"); if (l >= 0 && l < 1.5) { const k = 1 - Math.exp(-l * 15), pull = .18 * smooth(.3, .38, l) + .19 * smooth(.62, .7, l), off = smooth(1.02, 1.42, l), m = men[0].root; m.position.set(lerp(2.1, 1.38, k) - pull + 1.3 * off, lerp(-.2, .93, k) + .02 * Math.sin(l * 40) * (1 - off) - 1.9 * off * off, .82 + .35 * pull + .3 * off); m.rotation.y = -1.17 + .07 * Math.sin(l * 31) * (1 - off); if (l < 1.1) s.look(s.eyes(men[0], -.04), 1, 3.4, .8); }
    if (s.on("leap", 1.0)) { men[0].to(posed(POSE.over, { spine: [-.3, 0, .3], head: [-.5, 0, -.4], ...both(.6, .5, .4) }), 6, .7); s.torch(.04, .8); } if (s.on("leap", 1.5)) men[0].show(false);
    if (s.on("leap", 1.2)) { s.say("straw", { at: s.beside(1.8, .4, .4) }); s.say("hit", { at: s.beside(1.4, 1, .6), gain: .8 }); }
    if (s.on("leap", 2.6)) { s.mine("relief"); s.partner("go", .4); }
  };
}

// ---- 1b. Granny, who only wants to see you home -----------------------------------------------------
function granny(s) {
  const { set, stage } = s, she = s.actor("granny"), lamp = s.lamp({ colour: [1, .5, .18], level: 0, flick: "candle", reach: 26 }), hand = V(); let lit = 1; s.carried("lantern", she, "hand_r", .4, .9);
  const stand = (x, y, z) => { s.stand(she, x, y, z, 0); she.root.rotation.y = s.towards(she.root.position); }; stand(set.step.x, set.step.y, set.step.z); she.set(posed(POSE.stoop, { armR: [.25, -.1, .8, .3, 0, 0, 0, 1.1, 0, .7] })); she.show(true); she.look.at = stage.camera.position; she.look.head = .95; she.look.reach = 1.5;
  return (d, dt, t) => {
    s.dread(.3 + .3 * smooth(-4, 3, d)); s.bed("weeping", 0); s.bed("swing", .5 * smooth(-10, -5, d) * (1 - smooth(4, 8, d)), { at: s.at(-7.4, 1, 1) }); if (d > -9 && d < 3.4 && !s.has("near")) { s.look(s.eyes(she, -.1), .85 * smooth(-9, -6.5, d), .7); s.zoom(24 * smooth(-7, -4, d)); }
    she.spot("hand_r", hand); lamp.at.copy(hand).y -= .14; if (s.has("near")) { lamp.at.x += .16 * Math.sin(she.root.rotation.y); lamp.at.z += .16 * Math.cos(she.root.rotation.y); } lamp.level = lit * 1.5; if (!s.has("near")) she.root.rotation.y = s.towards(she.root.position); she.root.rotation.z = .02 * Math.sin(t * 1.4);
    if (s.first("hum", d > -8)) s.say("hum", { at: s.eyes(she) }); if (s.on("hum", 2.4)) s.partner("dont-look");
    if (s.first("house", d > -4.7)) { s.out([set.lamp, set.hall], 30); set.warm.value = 0; s.say("whump", { at: s.at(-8, 1.5, 0), gain: .5 }); lit = .35; }
    if (s.first("blow", s.since("house") > 1.4)) { lit = 0; s.torch(.12, 1.5); s.hold(1.4); s.say("puff", { at: s.eyes(she) }); }
    // she has not come down the path; but there she is at the fence, with the lamp under her chin
    if (s.first("near", s.since("blow") > .8)) { stand(-2.2, .5, -2.3); she.set(posed(POSE.stoop, { spine: [.16, 0, .05], head: [-.16, 0, .3], jaw: [.05], armR: [-.06, .1, .52, .3, .3, 0, 0, 1.1, 0, .7] })); } if (s.on("blow", 1.5)) { lit = .8; s.say("lantern", { at: s.eyes(she) }); s.say("bowed", { gain: .9 }); s.fright(.42, { at: s.eyes(she), act: "ward" }); s.mine("gasp"); }
    const n = s.since("near"); if (n > .7 && n < 3.3) { s.look(s.eyes(she, 0), 1, 1.7, .5); s.zoom(12 * smooth(1.2, 2.6, n)); she.root.rotation.y = s.towards(she.root.position); if (n > 1.5) she.to({ jaw: [.6], head: [-.22, 0, .55] }, .7, 1, ["jaw", "head"]); } if (s.on("near", 1.4)) s.say("murmur", { at: s.eyes(she) });
    if (s.on("near", 3.2)) { lit = 0; s.torch(.1, .8); she.show(false); s.say("puff", { at: s.eyes(she) }); } if (s.on("near", 4.3)) s.say("whisper-behind", { at: s.beside(-.2, 2.35, 2.1), gain: 1.1 });
  };
}

// ---- 2. The spider tunnel ------------------------------------------------------------------------------
function spiders(s) {
  const { set, stage } = s, big = s.actor("spider", "big"), tiny = s.actor("spider", "hand"), few = [0, 1, 2].map((i) => s.actor("spider", `rail${i}`)); big.root.scale.setScalar(1.95); tiny.root.scale.setScalar(.19); s.undo(() => { set.shut.visible = false; }); few.forEach((f, i) => f.root.scale.setScalar(.17 + .05 * i)); const thread = s.thread(), hand = V();
  const dark = big.mesh.material.uniforms.uTint.value, own = dark.clone(); s.undo(() => dark.copy(own)); s.aboard(big); s.aboard(tiny); few.forEach((f) => s.aboard(f)); let y = 5, vy = 0; const all = [set.back, ...set.low];
  return (d, dt, t) => {
    s.dread(.42 + .36 * smooth(-6, 1, d)); s.bed("swarm", .55 * smooth(-10, -4, d) * (1 - smooth(6, 10, d)), { at: s.at(0, 3.6, -d - 1) }); s.bed("flies", .3 * smooth(-8, -3, d) * (1 - smooth(5, 9, d)));
    const q = set.moving, w = clamp(1 - Math.abs(d + 2.2) / 5), kick = Math.max(0, Math.sin(t * 2.1)) ** 6 * w; q.rotation.set(.07 * Math.sin(t * 1.9) + .16 * kick * Math.sin(t * 19), .3 * Math.sin(t * .7), .06 * Math.sin(t * 1.4) + .14 * kick * Math.sin(t * 23));
    // ahead of you, on the web that closes the far end, against the light: the biggest prop they have. It moves one leg. The light fails, and the web is empty
    if (s.first("waits", d > -12.6)) { s.stand(big, .05, 1.92, -1.2); set.shut.visible = true; dark.copy(own).multiplyScalar(.16); big.root.scale.setScalar(2.35); big.root.rotation.set(PI / 2, set.frame.yaw, .16, "YXZ"); big.curl = .1; big.rear = 0; big.feel = .05; big.twitch = 0; big.show(true); } const w0 = s.since("waits");
    if (w0 >= 0 && w0 < 5.2 && !s.has("gone")) { big.feel = .05 + .5 * smooth(2.5, 2.65, w0) * (1 - smooth(3.0, 3.3, w0)); big.rear = .42 * smooth(2.5, 2.8, w0); s.look(s.at(0, 1.98, -1.2), .95 * smooth(.2, 1.4, w0), 1.1, .3); s.zoom(35 * smooth(.6, 2.2, w0)); if (s.on("waits", 2.5)) { s.say("legs", { at: s.at(0, 2.2, -1.2), gain: .6 }); s.partner("moved", .35); } if (s.on("waits", 3.7)) { s.out([...all, s.head, s.candle], .62); s.torch(0, .62); s.say("buzz", { at: s.at(.7, 3.5, -8) }); s.first("gone"); } }
    if (s.on("gone", .3)) { big.show(false); set.shut.visible = false; dark.copy(own); big.root.scale.setScalar(1.95); s.say("legs", { at: s.at(-.4, 4, -3), gain: 1.1 }); s.hold(1.3); } const g0 = s.since("gone"); if (g0 >= 0 && g0 < 2.4) { s.look(s.at(0, 1.98, -1.2), .95, 1, .3); s.zoom(35 * (1 - smooth(1.5, 2.4, g0))); } if (s.on("gone", 1.5)) { s.mine("gasp"); s.say("legs", { at: s.beside(.4, 3.9, .2), gain: .8 }); } if (s.on("gone", 2.1)) s.partner("shine");
    if (d > -6 && !s.has("help") && d < 0) s.look(s.at(-1.6, 2.6, -1), .55 * smooth(-6, -5, d), .5);
    if (s.first("help", d > -4.6)) { s.say("help-me", { at: s.at(-2, 2.1, -.2), gain: 1.1 }); s.say("bones", { at: s.at(-2, 2.1, -.2), gain: .5 }); } if (s.has("help") && s.since("help") < 3) s.look(s.at(-2, 2.3, -.2), .95, .9); if (s.on("help", 1.9)) s.partner("what-is-that");
    // look at your hand
    if (s.first("hand", s.since("help") > 3.6)) { tiny.show(true); s.partner("on-your-hand"); } const h = s.since("hand"); if (h >= 0 && h < 3.4) { const L = stage.body.hands.left; L.spot(lerp(-.05, .075, clamp(h / 2)), .012 * Math.sin(h * 3), .026, hand); stage.wagon.worldToLocal(hand); tiny.root.position.copy(hand); tiny.root.rotation.y = PI + .4 * Math.sin(h * 2); if (h > .5 && h < 2.3) s.look(stage.wagon.localToWorld(hand.clone()), 1, 1.5, .5); }
    if (s.on("hand", 2.15)) { s.act("shake"); s.mine("yelp"); s.fright(.5, { act: null }); s.say("sleeve", {}); } if (s.on("hand", 2.35)) tiny.show(false);
    // and up, into its face: seen whole; nearer, after a blink; and then between your own fingers
    if (!s.gentle && s.first("drop", s.since("hand") > 3.7)) { big.show(true); thread.visible = true; y = 5.2; vy = 0; s.aboard(big); big.root.rotation.order = "XYZ"; s.say("hiss", { at: s.beside(.1, 2.6, .6), gain: 1.3 }); s.say("shriek", { at: s.beside(.1, 2.6, .6), gain: .9, rate: 1.25 }); s.say("stab", {}); big.rear = 0; big.feel = 1; }
    const b = s.since("drop"); if (b >= 0 && b < 5.2) {
      // it comes down reared, its legs shut and the marked belly to you; they open; and when you have blinked it is its face that is there
      const up = b > 2.75, down = smooth(.42, .54, b), goal = up ? 6.6 : lerp(2.42, 2.12, down) + .03 * Math.sin(b * 7), k = up ? 11 : 190, near = lerp(.44, .56, down) + .1 * smooth(1.05, 1.5, b) + .02 * Math.sin(b * 5); vy += ((goal - y) * k - vy * (up ? 5 : 15)) * dt; y += vy * dt;
      big.root.position.set(.12 + .03 * Math.sin(b * 3.1), y, near); big.curl = .85 * (1 - smooth(.12, .3, b)) + .7 * smooth(2.75, 3.1, b); big.rear = down * (.8 + .2 * Math.sin(b * 6)) * (up ? 1 - smooth(2.75, 3.1, b) : 1); big.root.rotation.set(lerp(-1.18, .86 * big.rear, down) - (up ? 1.1 * smooth(2.8, 3.2, b) : 0) + .06 * Math.sin(b * 4.4), .1 * Math.sin(b * 2.3), .05 * Math.sin(b * 3.7)); big.twitch = b < .5 ? 1 : .25; big.hurry = 1.6;
      thread.position.set(big.root.position.x, y + .3, big.root.position.z - .22); thread.scale.set(1, 5, 1); if (b < 2.7) s.look(s.beside(.12, 2.3, near), 1, 3.4, .75); else if (b < 3.5) s.look(s.beside(.12, 3.6, near), .8, 1.4, .3); if (b > 5) { big.show(false); thread.visible = false; }
    }
    if (s.on("drop", .13)) { s.strike(() => s.beside(.42, 2.02, 1.02), [.92, 1, .7], 2.2, 3.4); s.fright(1, { at: s.beside(.1, 2.3, .3), burn: .3 }); s.mine("scream"); s.partner("scream", .3); } if (s.on("drop", 1.2)) { s.act("cover"); s.say("legs", { at: s.beside(.1, 2.4, .8) }); s.mine("whimper"); } if (s.on("drop", 2.85)) s.say("legs", { at: s.beside(.1, 3.6, .4) }); if (s.on("drop", 3.9)) { s.act("brush"); s.say("web", {}); }
    // and more of them, along the bar
    if (s.first("few", d > -2)) few.forEach((f) => f.show(true)); few.forEach((f, i) => { if (!s.has("few")) return; const u = (t * (.33 + .07 * i) + i * .37) % 1, side = i % 2 ? 1 : -1; f.root.position.set(side * 1.2, 1.79, lerp(-1.8, 1.4, i === 1 ? 1 - u : u)); f.root.rotation.y = i === 1 ? PI : 0; f.hurry = 1.6; }); if (s.first("fewer", d > 7)) few.forEach((f) => f.show(false));
  };
}

// ---- 3. The bride, who moves only while you cannot see her -------------------------------------------------
function bride(s) {
  const { set, stage } = s, she = s.actor("bride"), L = set.levels, lights = set.light, all = [lights.moon, lights.hall, lights.porch, lights.rose]; const glow = (v) => { for (const k in L) if (k !== "watch") L[k].value = v * (k === "candle" ? 1 : .8); L.watch.value = 0; }; glow(1); she.look.at = stage.camera.position; she.look.head = 0; let stage3 = 0; const eyes = s.shine(she);
  const stand = (p, pose) => { s.stand(she, p.x, p.y, p.z, 0); she.root.rotation.y = s.towards(she.root.position); she.set(pose); she.settle(); she.show(true); eyes.value = 1.3; };
  return (d, dt, t) => {
    s.dread(.34 + .46 * smooth(-9, 0, d)); s.bed("choir", .4 * smooth(-16, -9, d) * (1 - smooth(-6, -4, d)), { at: s.at(-10, 4, 0) }); s.bed("weeping", .7 * smooth(-10, -7, d) * (s.has("lost") ? 0 : 1), { at: she.mesh.visible ? s.eyes(she) : s.at(-10.4, 5, 0) }); s.bed("pulse", .5 * smooth(-5, -1, d) * (s.has("face") ? 0 : 1));
    if (!s.has("lost") && d > -13) s.look(stage3 ? s.eyes(she, .0) : s.at(-10, 4.4, 0), .9 * smooth(-13, -10, d), stage3 ? .95 : .5); if (stage3 && !s.has("lost")) s.zoom([0, 34, 30, 19][stage3]); else if (s.has("shows") && !stage3) s.zoom(10);
    if (s.first("storm", d > -12.5)) { s.flash(1); s.say("thunder", { gain: .9 }); } if (s.first("shows", d > -10.4)) { L.watch.value = 1; s.say("bowed", { gain: .6 }); } if (s.on("shows", 1.2)) s.partner("shine");
    const steps = [["one", -7.6, .5, () => { L.watch.value = 0; L.door.value = 1; stand(set.spots.door, posed(POSE.grieve, {})); }], ["two", -5.4, .6, () => { stand(set.spots.steps, posed(POSE.grieve, { head: [.22, 0, -.4] })); }], ["three", -3.5, .8, () => { stand(V(-4.15, .06, 0), posed(POSE.grieve, { head: [.05, 0, .5], spine: [.02, 0, -.05] })); }]];
    steps.forEach(([id, at, long, go], i) => { if (s.first(id, d > at && (!i || s.since(steps[i - 1][0]) > 1.9))) { s.out(all, long); glow(0); s.torch(i > 1 ? 0 : .35, long); s.say(i ? "thunder-far" : "buzz", { gain: .8 }); s.hold(long + .4); } if (s.on(id, long * .5)) { stage3 = i + 1; go(); } if (s.on(id, long)) { glow(.8 - i * .3); s.say(["strings", "bowed", "neck"][i] === "strings" ? "whoosh" : ["", "bowed", "neck"][i], { at: s.eyes(she), gain: .7 }); if (i === 1) s.partner("keep-light"); if (i === 2) s.mine("whimper"); } });
    if (s.has("two")) for (const q of set.leaves) q.leaf.rotation.y = (q.side > 0 ? -PI / 2 : PI / 2) + q.side * 1.35 * smooth(0, 2.2, s.since("two")); if (s.on("two", .1)) s.say("gate", { at: s.at(-3.4, 1, 0), gain: .7 });
    // the light goes for good: she is not at the gate. She is not anywhere.
    if (s.first("lost", s.since("three") > 2.7)) { s.out(all, 2.2); glow(0); s.torch(0, 1.5); s.say("click", {}); s.hold(1.6); s.say("silk" in stage ? "hush" : "brush", { at: s.beside(-1.6, 1.6, .6), gain: .6 }); } if (s.on("lost", .3)) she.show(false); const o = s.since("lost"); if (o > 1.4 && o < 3.1) { s.look(s.at(-4.2, 1.5, 0), 1, 1.0); } if (s.on("lost", 1.8)) s.partner("dont-let-go");
    if (!s.gentle && s.first("face", o > 3.2)) { s.aboard(she); she.set(posed(POSE.grieve, { head: [.34, 0, .16] })); she.look.head = .3; she.look.square = 0; she.bare = 0; she.settle(); she.show(true); eyes.value = 0; s.hold(.6); } const f = s.since("face");
    if (f >= 0 && f < 2.6) {
      // at your shoulder with her head down; then over the rail with her face in yours; when you have blinked, nearer; and when the light has gone her eyes have not
      eyes.value = f < .5 ? 0 : 2.4 * (f > 2.05 ? smooth(2.5, 2.3, f) : 1);      const j = smooth(.5, .62, f), nearer = smooth(.86, .98, f), off = V(0, 0, -1).applyQuaternion(stage.camera.quaternion); she.root.position.set(lerp(1.52, 1.12, j) - .31 * nearer + .007 * Math.sin(f * 47) * j, lerp(.86, 1.17, j) + .06 * nearer, lerp(1.02, 1.19, j)); she.root.rotation.y = -1.42 + .05 * Math.sin(f * 31) * j;
      she.wind.copy(off).multiplyScalar(15 * j); she.bare = smooth(.54, .7, f); she.look.square = smooth(.5, .62, f); she.look.tilt = .34 - .16 * nearer + .03 * Math.sin(f * 23); s.look(s.eyes(she, -.04), 1, f < .5 ? 2.2 : 3.6, .85);
    }
    if (s.on("face", .5)) { she.look.head = .75; she.to(posed(POSE.over, { head: [-.72, 0, .2], jaw: [1.5], armL: [.42, .82, .62, .7, -.9, 0, 0, .5, .65, .2], armR: [.5, .9, .5, .7, -.9, 0, 0, .5, .65, .2] }), 6.5, .6); s.say("wail", { at: s.eyes(she), gain: 1.3 }); s.say("shriek", { at: s.eyes(she), gain: 1.1 }); s.say("boom", {}); s.strike(() => s.beside(.10, 2.46, 1.40), [.66, .92, .72], .46, .10, 1.45); s.fright(1, { at: s.eyes(she), burn: .6 }); } if (s.on("face", .76)) { s.mine("scream"); s.partner("scream", .15); }
    if (s.on("face", 1.02)) she.to(posed(POSE.over, { head: [-.8, 0, .30], jaw: [2.05], armL: [.42, .9, .5, .7, -.9, 0, 0, .7, .5, .2], armR: [.5, .95, .42, .7, -.9, 0, 0, .7, .5, .2] }), 4, .55);
    if (s.on("face", 2.05)) { s.torch(0, 1.1); s.out(all, 1.4); s.say("click", {}); } if (s.on("face", 2.52)) { she.show(false); she.bare = 0; she.wind.set(0, 0, 0); s.say("whoosh", { at: s.beside(1.4, 2, .8) }); } if (s.on("face", 3.7)) s.mine("relief");
  };
}

// ---- 4. The breakdown: he has been on the wagon all along -------------------------------------------------
// Kept by the seconds since the tractor stopped, not by the road. The notes are those of the recording.
export const NOTES = Object.freeze([.18, .95, 1.6, 2.23, 2.99, 3.64, 4.32, 5.16, 5.79, 6.39, 6.94, 7.57]);
export const STOPPED = Object.freeze({ empty: 5.2, snap: 8.2, dead: 9.0, slap: 9.5, tune: 11.2, hush: 19.2, last: 21.2, torch: 23.4, crank: 25.4, drop: 27.6, stare: 30.9, rise: 32.9, kindle: 35.6, face: 36.9, black: 37.85, wake: 39.0, hold: 39.8 });
function clearing(s) {
  const { set, stage } = s, he = s.actor("hollow"), rows = set.pumpkins.items, P = STOPPED, fire = s.lamp({ colour: [1, .4, .09], level: 0, reach: 40 }), ember = he.mesh.material.uniforms.uEmber.value, full = ember.clone(), glow = { v: 0, to: 0, k: 4 }; ember.multiplyScalar(0); he.mesh.material.uniforms.uTint.value.setScalar(1); he.show(false); const order = rows.map((p, i) => [i, Math.hypot(p.x, p.z) + (i * 7 % 5) * .8]).sort((a, b) => b[1] - a[1]).map(([i]) => i), one = rows.find((p) => p.x < -5 && p.y > 1) ?? rows[5], tilt = rows.map((p) => p.tilt), drops = s.drops(), eye = V(), v = V(), crown = V(), face = V(), run = { phase: 0, pace: 0, beat: -1 };
  // over you: he stands on the tail behind your back and leans out over your head, his fingers either side of it
  const over = (k) => ({ hips: [0, 0, 0, .62, 0, 0], spine: [.95, 0, 0], head: [lerp(.6, .82, k), 0, 0], jaw: [0], armL: [.24, .60, .34, .5, .7, 0, 0, .30, .34, .1], armR: [.24, .60, .34, .5, .7, 0, 0, .30, .34, .1] });
  // The middle of his face, brought to a place `far` from your eyes, up and a little ahead: wherever his spine has got to, that is where it hangs.
  const hang = (far, x = 0, y = 0) => { he.spot("head", v); he.spot("neck_01", crown); crown.sub(v).negate().normalize(); he.facing("head", face); v.addScaledVector(crown, .13).addScaledVector(face, .06); eye.copy(v); stage.wagon.worldToLocal(v); he.root.position.add(crown.set(.13 + x, 2.28 + .80 * far + y, 1.34 - .60 * far).sub(v)); return eye; };
  return (d, dt, t, stall) => {
    if (stall === null) { s.dread(.42); if (!s.has("done")) { rows.forEach((p) => (p.level = 0)); } return; } const T = stall, hold = P.hold;
    if (T < 0) { const u = smooth(-3.6, 0, T); s.dread(.4 + .15 * u); stage.power.head = (1 - .9 * u) * (Math.sin(t * 12) * Math.sin(t * 4.7) > .35 ? .4 : 1); stage.power.wagon = 1 - .93 * u; set.chill.level = 1; return; }
    s.still = T < hold; const before = T < P.face, out = T >= hold;
    if (before) { stage.power.head = 0; stage.power.wagon = 0; const clear = smooth(P.rise - .4, P.kindle - .8, T); stage.mood.sky = lerp(1, .32, smooth(0, 9, T)) + .62 * clear; stage.mood.moon = lerp(1, .5, smooth(0, 9, T)) + .9 * clear; s.hush(smooth(.5, 3, T)); }
    s.dread(before ? lerp(.45, .82, smooth(0, 30, T)) : 1);
    if (s.first("dead")) { s.say("engine-die", { at: s.driver() }); } if (s.first("why", T > 2.1)) s.partner("stopped"); if (s.first("tick", T > 3.2)) s.say("creak", { at: s.beside(0, .8, -2), gain: .35 });
    // the driver is there; the torch stutters; he is not
    if (T > 2.8 && T < 7.4) s.look(s.driver(), 1, T > P.empty ? 1.1 : .6); if (s.first("stutter", T > P.empty)) { s.torch(.03, .5); s.say("buzz", { gain: .5 }); } if (s.first("empty", T > P.empty + .3)) s.driverAway(true); if (s.first("gasp", T > P.empty + 1)) { s.say("bowed", { gain: .8 }); s.partner("gasp", 0); }
    if (T > 7.4 && T < P.snap + .1) s.look(s.at(-4.4, 1, -1.8), 1, .7); if (s.first("snap", T > P.snap)) { s.say("twig", { at: s.at(5.6, .2, 1.2), gain: 1.3 }); s.fright(.3, { act: null }); } if (T > P.snap && T < P.dead + 1.2) s.look(s.at(5.2, 1.2, .8), 1, 2.2);
    // the torch dies, and will not be slapped back to life
    if (s.first("dies", T > P.dead)) { stage.power.torch = 0; s.say("click", {}); } if (T > P.dead && T < P.torch) stage.power.torch = 0; if (s.first("slap", T > P.slap)) s.act("slap"); if (T > P.slap && T < P.tune) s.look(s.beside(.2, 1.9, .2), .9, .9);
    // a music box; and with every note there are more of them
    if (s.first("tune", T > P.tune)) s.say("music-box", { at: s.at(-5.6, 1.4, -.6), gain: 1.5 }); const m = T - P.tune; if (m >= 0 && T < P.hush) { const n = NOTES.filter((q) => m >= q).length; order.forEach((i, j) => { rows[i].level = j < n * Math.ceil(rows.length / NOTES.length) ? .95 : 0; }); const a = lerp(-.5, 2.9, smooth(0, 7.4, m)); v.set(s.me().x - Math.sin(a) * 6, 1.3, s.me().z - Math.cos(a) * 6); s.look(s.at(v.x, v.y, v.z), 1, .38); }
    if (s.first("hush", T > P.hush)) { s.cease("music-box", .05); rows.forEach((p) => (p.level = p === one ? 1 : 0)); s.hold(1.6); } if (T > P.hush && T < P.last + 1) s.look(s.at(one.x, one.y + .2, one.z), 1, 1.0); if (T > P.hush + .9 && T < P.last) { one.tilt = lerp(tilt[rows.indexOf(one)], .1, 0); one.turn += dt * .5 * Math.sin((T - P.hush) * 2); set.pumpkins.pose(one); } if (s.first("last", T > P.last)) { one.level = 0; s.say("puff", { at: s.at(one.x, one.y, one.z) }); }
    for (let i = 0; i < 6; i++) if (s.first(`step${i}`, T > P.last + .5 + i * .27)) { const a = -1.9 + i * .75; s.say("step", { at: s.beside(.1 + Math.sin(a) * 2.6, .1, 1.3 - Math.cos(a) * 2.6), gain: 1.2 }); } if (s.first("husk", T > P.last + 1.7)) s.say("husk", { at: s.beside(.5, 2.4, 1.9), gain: .7 });
    if (s.first("lit", T > P.torch)) { stage.power.torch = 1; s.say("slap", {}); s.mine("gasp"); } if (T > P.torch && T < P.crank) s.look(T < P.torch + 1 ? s.at(1.6, 1.4, -5) : s.at(-4, 1.2, -2.4), 1, 1.4); if (s.first("relief", T > P.torch + 1.3)) s.mine("relief"); if (T > P.torch && T < P.torch + .4) stage.power.torch = Math.sin(T * 40) > 0 ? .3 : 1;
    if (s.first("crank", T > P.crank)) s.say("engine-crank", { at: s.driver(), gain: .9 }); if (T > P.crank && T < P.crank + 1.7) { stage.power.head = .22 * Math.max(0, Math.sin(T * 9)); s.look(s.driver(), .9, .9); }
    // a drop on the back of your hand. Another.
    if (s.first("he", T > P.torch - 1)) { s.aboard(he); he.root.rotation.set(0, PI, 0); he.root.position.set(.13, 1.9, 1.72); he.set(over(0)); he.show(true); he.still = false; } if (T > P.torch - 1 && T < P.face - .45) he.to(over(smooth(P.rise, P.kindle, T)), .8, 1); if (T > P.torch - .9 && T < P.face) hang(.66 + .55 * (1 - smooth(P.drop + 1, P.rise + .4, T)), .012 * Math.sin(T * 1.1));
    for (const [i, at] of [P.drop, P.drop + 1.8].entries()) { if (s.first(`drip${i}`, T > at)) { drops.fall(i); s.say("suck", { gain: .5, rate: 1.5, wait: .26 }); if (!i) s.hold(6); } } if (s.first("see", T > P.drop + .8)) s.act("see", { long: 1.0 }); if (s.first("again", T > P.drop + 2.1)) s.fright(.18, { act: null }); if (T > P.drop + .15 && T < P.stare) { stage.body.hands.left.spot(.05, 0, .02, eye); s.look(eye, 1, 1.3, .9); } drops.tick(T - P.drop);
    // you turn to the one beside you, to show them: and they are looking at something over your head
    if (T > P.stare - 1.2 && T < P.face) { v.copy(s.beside(.13, 3.05, 1.0)); s.mate.watch(v.clone(), .3); s.mate.feel("shying", .3); s.mate.gape(.3); } if (T >= P.stare && T < P.rise) { s.look(s.mate.face, 1, 1.5, .8); s.zoom(9 * smooth(P.stare + .3, P.rise, T)); if (s.first("stares", T > P.stare + .45)) { s.partner("whimper"); s.hold(8); } }
    // up. Slowly. The needles of his fingers first, then the thing itself, against the sky.
    if (T >= P.rise && T < P.face) { const u = smooth(P.rise, P.kindle - 1.1, T); hang(.66, .012 * Math.sin(T * 1.1)); v.copy(s.beside(.09, 2.0, .7)).lerp(eye, u); s.look(v, 1, .85, 1); s.hush(1); s.zoom(4 * u); }
    glow.to = T < P.kindle || glow.off ? 0 : T < P.face ? 1.15 : out ? 1.15 : 2.1; glow.k = T < P.face ? 1.5 : 9; glow.v += (glow.to - glow.v) * (1 - Math.exp(-dt * glow.k)); ember.copy(full).multiplyScalar(glow.v * (1 + .1 * Math.sin(t * 17) * Math.sin(t * 7))); if (he.mesh.visible) { he.spot("head", fire.at); he.facing("head", v); fire.at.addScaledVector(v, .3); } fire.level = he.mesh.visible ? glow.v * (T < P.face ? .16 : .95) : 0; if (s.first("kindle", T > P.kindle)) s.say("whump", { at: s.beside(.1, 3, 1.1), gain: .35 });
    if (s.first("neck", T > P.face - .42)) { he.to({ head: [.86, 0, .60] }, 1.6, .62, ["head"]); s.say("neck", { at: s.beside(.1, 2.8, 1.2), gain: .6 }); }
    // ---- now
    if (s.first("face", T > P.face)) { he.to({ ...over(1), jaw: [1.55], head: [.78, 0, .12], armL: [.10, .62, .46, .3, .9, 0, 0, .62, .5, .1], armR: [.10, .62, .46, .3, .9, 0, 0, .62, .5, .1] }, 7, .5); for (const [n, g, r] of [["lunge", 1.5, 1], ["roar", 1.35, .9], ["shriek", 1.2, .85], ["split", 1.2, 1]]) s.say(n, { at: s.beside(.13, 2.6, .9), gain: g, rate: r }); s.say("boom", { gain: 1.3 }); s.say("stab", { gain: 1.1 }); s.strike(() => s.beside(.13, 2.35, .72), [1, .28, .07], 1.7, 1.2); s.fright(1, { at: s.beside(.13, 2.7, .6), burn: .7, left: false }); } if (s.first("mine", T > P.face + .22)) { s.mine("scream", 1.2); s.partner("scream", .1); }
    if (T >= P.face && T < P.black) { const f = T - P.face, k = 1 - Math.exp(-f * 13), again = smooth(.42, .5, f); hang(lerp(.66, .30, k) - .05 * again, .014 * Math.sin(f * 51), .010 * Math.sin(f * 43)); if (s.first("wider", f > .42)) he.to({ jaw: [2], head: [.84, 0, -.22] }, 8, .5, ["jaw", "head"]); s.look(eye, 1, 4.2, 1); }
    if (s.first("black", T > P.black)) { for (const n of ["scream-f", "scream-m", "roar", "shriek"]) s.cease(n, .12); stage.nerves.shut(P.wake - P.black); stage.power.torch = 0; s.say("ringing", { gain: 1 }); s.say("grab", { gain: .8 }); s.say("teeth", { at: s.beside(-.2, 2.4, 1.6), gain: .8 }); } if (T > P.black && T < P.wake) { stage.power.torch = 0; he.show(false); }
    if (s.first("wake", T > P.wake)) { he.show(false); s.say("engine-crank", { at: s.driver() }); stage.power.torch = .55; s.driverAway(false); } if (T > P.wake && T < hold + .5) s.look(s.beside(.2, 1.7, -2.4), 1, .9);
    // the engine catches. He is still on the end of the wagon.
    if (s.first("catch", out)) { s.say("engine-catch", { at: s.driver(), gain: 1.3 }); stage.power.head = 1; stage.power.wagon = 1; s.jerk(1); s.partner("go"); stage.mood.sky = 1; stage.mood.moon = 1; set.red.fade(.0, 0); }
    if (out) { const u = T - hold; stage.power.torch = 1; stage.power.head = 1 + .8 * Math.exp(-u); chase(u, dt, t); s.bed("pulse", u < 10.4 ? .9 : 0); if (s.first("done", u > 14.4)) { he.show(false); fire.level = 0; glow.v = 0; s.mine("relief"); } if (s.first("never", u > 15.6)) s.partner("never-again"); }
  };
  // hand over hand up the chain across the tail; then off it, and after you
  function chase(u, dt, t) {
    if (s.first("claws", u > .5)) { s.say("claws", { at: s.beside(0, 1.2, 2.3), gain: 1.2 }); s.aboard(he); he.set(posed(POSE.climb, { spine: [.7, 0, 0], head: [-.75, 0, .2] })); he.root.position.set(.1, -.35, 2.95); he.root.rotation.set(0, PI, 0); he.show(true); ember.copy(full); glow.v = 1.1; he.mesh.material.uniforms.uTint.value.setScalar(.5); }
    if (u > .8 && u < 13.6 && he.mesh.visible) s.look(he.spot("head", eye).clone(), 1, u < 1.4 ? 2 : 1.4, .25); he.look.at = stage.camera.position; if (u > 1 && u < 4.65) { he.look.square = .55 + .4 * smooth(3.95, 4.15, u); he.look.tilt = .2 * Math.sin(u * 2.6) - .3 * smooth(4.0, 4.3, u); }
    if (u < 4.6) { const k = smooth(.8, 3.9, u), pull = Math.sin(u * 5.2); he.root.position.set(.1 + .1 * Math.sin(u * 2.6), lerp(-.35, .42, k) + .05 * pull, lerp(3.0, 2.42, k)); he.to(posed(POSE.climb, { spine: [.72 - .2 * k, .18 * pull, 0], head: [-.8, 0, .2 * pull], jaw: [.35 + .3 * k], armL: [.1, .1 + .22 * pull, .95, .4, .3, 0, 0, .9, .2, .4], armR: [.1, .1 - .22 * pull, .95, .4, .3, 0, 0, .9, .2, .4], legL: [0, .2, -.6, 1, 0, 0], legR: [0, .2, -.75, 1, 0, 0] }), 5, .8); if (s.first("snarl", u > 2.2)) { s.say("growl", { at: s.eyes(he) }); s.mine("whimper"); } }
    if (s.first("lunge2", u > 4.05)) { he.to(posed(POSE.lunge, { spine: [.75, 0, 0], head: [-.85, 0, 0] }), 6, .55); s.say("lunge", { at: s.eyes(he), gain: 1.3 }); s.say("roar", { at: s.eyes(he), gain: 1.1 }); s.strike(() => s.beside(.1, 2.3, 1.9), [1, .34, .09], 1.3, 1); s.fright(.95, { at: s.beside(.1, 2.2, 2.4), act: "ward", burn: .4 }); s.mine("scream"); } if (u > 4.05 && u < 4.65) he.root.position.set(.1, lerp(.42, .62, smooth(4.05, 4.2, u)), lerp(2.42, 2.16, smooth(4.05, 4.18, u)));
    // the chain parts, and he goes down in the lane
    if (s.first("snaps", u > 4.65)) { s.say("chains", { at: s.beside(0, 1.4, 2.1), gain: 1.3 }); s.say("hit", { at: s.beside(0, .3, 3.4), gain: 1.2 }); s.jerk(.7); he.look.square = 0; v.copy(he.root.position); stage.wagon.localToWorld(v); he.root.removeFromParent(); stage.wood.add(he.root); he.root.position.copy(v); he.root.rotation.set(0, stage.wagon.rotation.y + PI, 0); stage.sparks.burst(s.beside(0, 1.5, 2.1), { count: 22, way: V(0, .6, 0), speed: 2.4, life: .6 }); run.phase = .1; run.pace = 0; }
    const c = u - 4.65; if (c <= 0 || c > 9.5) return; const at = he.root.position, g = stage.lane.height(at.x, at.z), to = v.copy(stage.camera.position).sub(at).setY(0), far = to.length(); to.normalize(); if (c > .3) he.root.rotation.y = Math.atan2(to.x, to.z);
    // on his face; the head comes up first
    if (c < 1.35) { const down = smooth(0, .3, c); at.y += (g - at.y) * (1 - Math.exp(-dt * 9)); he.to({ hips: [0, -.86 * down, 0, 1.42 * down, 0, .1], spine: [.1, 0, 0], head: [c > .75 ? -1.25 : -.2, 0, c > .75 ? .35 : 0], jaw: [.5], armL: [.5, .55, .5, .3, .9, 0, 0, .15, .6, .1], armR: [.62, .1, .62, .5, .8, 0, 0, .2, .6, .1], legL: [.1, .06, -.75, 1.3, 0, 0], legR: [.2, .06, -.5, 1.3, 0, 0] }, 4, .7); }
    // hands and feet, and gaining
    else if (c < 5.35) { run.pace += (clamp((far - 2.35) * 2.6, 1.2, 7.4) - run.pace) * (1 - Math.exp(-dt * 3.4)); at.addScaledVector(to, run.pace * dt); at.y = g; run.phase += dt * clamp(run.pace / 2.1, 1.25, 2.6); he.look.square = smooth(1.4, 2.4, c) * .8; he.look.tilt = .22 * Math.sin(run.phase * 3.1); he.to({ ...gallop(run.phase), jaw: [.75 + .25 * Math.sin(run.phase * 6.28)] }, 11, .9); const n = Math.floor(run.phase * 2 + .1); if (n !== run.beat) { run.beat = n; s.say("gallop", { at: at.clone(), gain: .9 }); } if (s.first("pant", c > 2)) s.say("snarl", { at: s.eyes(he), gain: .9 }); if (s.first("they", c > 2.6)) s.mine("whimper"); }
    // off the ground, both hands out for the boards: and he is an arm's length short
    else if (c < 6.0) { const l = c - 5.35; if (s.first("leap", true)) { he.to({ hips: [0, .05, 0, 1.02, 0, 0], spine: [-.12, 0, 0], head: [-.8, 0, 0], jaw: [1.5], armL: [.16, .92, .28, .4, -.7, 0, 0, .3, .6, .1], armR: [.12, .86, .40, .4, -.7, 0, 0, .3, .6, .1], legL: [.05, .5, -.85, 1.2, 0, 0], legR: [.1, .4, -.6, 1.2, 0, 0] }, 6, .6); s.say("lunge", { at: at.clone(), gain: 1.4 }); s.say("roar", { at: at.clone(), gain: 1.2, rate: 1.1 }); s.fright(.7, { at: s.beside(0, 1.6, 3.2), act: "startle", burn: .2 }); s.mine("scream", .9); } run.pace += (5.2 - run.pace) * (1 - Math.exp(-dt * 8)); if (far > 1.75) at.addScaledVector(to, run.pace * dt); at.y = g + 1.05 * Math.sin(smooth(0, .75, l) * PI * .8); if (s.first("rake", l > .32)) { s.say("claws", { at: s.beside(0, 1, 2.05), gain: 1.4 }); s.say("board", { at: s.beside(0, 1, 2.05), gain: 1.2 }); s.jerk(.6); stage.sparks.burst(s.beside(-.3, .98, 2.08), { count: 16, way: V(0, .8, 0), speed: 2, life: .5 }); stage.sparks.burst(s.beside(.35, .98, 2.08), { count: 16, way: V(0, .8, 0), speed: 2, life: .5 }); } }
    // left behind. He gets up, slowly, all of him, and calls after you
    else { const l = c - 6.0; at.y += (g - at.y) * (1 - Math.exp(-dt * 8)); if (s.first("falls", true)) s.say("hit", { at: at.clone(), gain: 1.1 }); he.look.square = .5 * (1 - smooth(1.2, 2, l)); if (l < 1.1) he.to({ hips: [0, -.8, 0, 1.35, 0, -.12], spine: [.2, 0, 0], head: [-.5, 0, 0], jaw: [.4], armL: [.3, .8, .4, .3, .5, 0, 0, .3, .6, .1], armR: [.4, .6, .5, .3, .5, 0, 0, .3, .6, .1], legL: [.1, .06, -.75, 1.3, 0, 0], legR: [.2, .06, -.5, 1.3, 0, 0] }, 4, .7); else if (l < 2.1) he.to(posed(POSE.stoop, { head: [-.35, 0, .2], jaw: [.3], spine: [.3, 0, 0], legL: [0, 0, 0, 0, 0, 0], legR: [0, 0, 0, 0, 0, 0] }), 1.2, .9); else he.to({ hips: [0, 0, 0, -.12, 0, 0], spine: [-.38, 0, 0], head: [-.55, 0, 0], jaw: [1.5], ...both(.80, .34, .2, 0, -.4, .4, .6), legL: [0, 0, 0, 0, 0, 0], legR: [0, 0, 0, 0, 0, 0] }, 1.6, .7); if (s.first("howl", l > 2.2)) { s.say("far-scream", { at: at.clone(), gain: 1.2 }); s.say("roar", { at: at.clone(), gain: .8, rate: .8 }); } if (s.first("puts", l > 3.2)) { glow.off = true; } }
  }
}

// ---- 5. The pursuit -------------------------------------------------------------------------------------------
function pursuit(s) {
  const { set, stage } = s, it = s.actor("hood"), L = set.light, at = V(), p = V(), from = V(), near = V(); it.look.at = stage.camera.position; it.look.head = .9;
  const cool = [.75, .25, .95];
  return (d, dt, t) => {
    s.dread(.4 + .4 * smooth(-7, 2, d)); s.bed("radio", .5 * smooth(-14, -9, d) * (1 - smooth(-2, 1, d)), { at: s.at(-5, 1, 4.2) }); s.bed("choir", .45 * smooth(-12, -7, d) * (s.has("over") ? 0 : 1), { at: s.at(-9, 2, 0) }); if (d > -13 && !s.has("rush")) s.look(s.at(-8.6, 2.3, 0), .85 * smooth(-13, -10, d), .55);
    set.arc.level = set.arc2.level = .5 + .5 * Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 1.1)); if (s.first("arc", d > -11)) s.say("buzz", { at: s.at(-5, 1.4, -3) }); if (s.first("bell", d > -10)) s.say("bell", { at: s.at(-9, 5, 2.6) }); if (s.on("bell", 2)) s.partner("what-is-that");
    if (s.first("rise", d > -8.6)) { it.set(posed(POSE.float, { ...both(.95, -.1, .2, .2, -.3, .4, .5), head: [.5, 0, 0], jaw: [0] })); s.stand(it, -9.4, -1.6, .1, PI / 2); it.show(true); s.say("bowed", { at: s.at(-9, 2, 0) }); L.altar.fade(1.7, 1.2); }
    const r = s.since("rise"); if (r >= 0 && !s.has("rush")) { it.root.position.copy(s.at(-9.4 + .8 * smooth(0, 3, r), lerp(-1.6, .55, smooth(0, 2.6, r)) + .06 * Math.sin(t * 1.7), .1)); it.root.rotation.y = s.towards(it.root.position); it.wind.set(.6 * Math.sin(t), 1.3, .4 * Math.cos(t * .7)); if (r > 2) it.to({ head: [-.1, 0, 0] }, .8, 1, ["head"]); }
    // every candle out, and it comes
    if (s.first("rush", r > 4.4)) { from.copy(it.root.position); it.to(posed(POSE.lunge, { jaw: [1] }), 2.4, .8); s.say("wraith", { at: from, gain: 1.3 }); s.say("riser", { gain: .9 }); L.altar.fade(.25, .8); L.ring.fade(0, .2); for (const c of set.ring) c.high = 0; }
    const q = s.since("rush"); if (q >= 0 && q < 1.5) { const u = clamp(q / 1.15) ** 1.7; s.beside(-.2, 1.7, -.7, near); p.lerpVectors(from, near, u); p.y += 1.4 * Math.sin(u * PI); it.root.position.copy(p); it.root.rotation.y = s.towards(p); it.wind.copy(near).sub(from).normalize().multiplyScalar(-9); s.look(s.eyes(it, 0), 1, 2.8, .6); if (!s.gentle && s.first("over", q > 1.0)) { s.strike(() => s.beside(-.1, 2.6, .3), cool, 1.5, 1.2); s.fright(1, { at: s.beside(-.1, 2.6, -.2), act: "cover", burn: .5 }); s.say("shriek", { at: s.beside(-.1, 2.6, 0), gain: 1.1 }); s.say("whump", {}); s.mine("scream"); } }
    if (q >= 1.5 && q < 1.9) it.root.position.copy(s.beside(-.1, lerp(1.7, 3.6, (q - 1.5) / .4), lerp(-.7, 3, (q - 1.5) / .4))); if (s.on("rush", 1.9)) { it.show(false); s.torch(.1, 1); L.altar.fade(.8, 2); s.mine("whimper"); }
    // then alongside, keeping pace, looking ahead as you do; until it does not
    if (s.first("beside", q > 4.6)) { it.set(posed(POSE.float, { ...both(.2, -.9, .1, 0, 0, .5), head: [.1, 0, 0], jaw: [0], spine: [.05, 0, 0] })); it.look.head = 0; s.aboard(it); it.show(true); s.say("whisper-see", { at: s.beside(-2, 2.2, .6), gain: 1.1 }); }
    const b = s.since("beside"); if (b >= 0 && b < 5) { it.root.position.set(lerp(-3.4, -1.75, smooth(0, 2.2, b)), .55 + .05 * Math.sin(t * 2), .55); it.root.rotation.y = PI; it.wind.set(0, .6, 5); if (b < 3.4) s.look(s.eyes(it), .95 * smooth(.3, 1, b), 1.0); }
    if (s.on("beside", 2.5)) { it.look.head = .95; it.look.reach = 1.9; s.say("neck", { at: s.eyes(it) }); s.hold(1); } if (!s.gentle && s.on("beside", 3.45)) { it.to(posed(POSE.lunge, { spine: [.2, 1.1, 0], head: [-.1, .5, .2], jaw: [1] }), 6, .55); it.look.head = 1; s.say("wraith", { at: s.eyes(it), gain: 1.3 }); s.say("stab", {}); s.strike(() => s.beside(-1.0, 2.4, .8), cool, 1.4, 1); s.fright(.9, { at: s.eyes(it), burn: .4 }); s.partner("scream", .05); } if (b > 3.45 && b < 4.3) it.root.position.x = lerp(-1.75, -1.35, smooth(3.45, 3.6, b)); if (s.on("beside", 4.3)) { it.show(false); s.torch(0, .6); L.altar.fade(1, 3); s.say("whoosh", { at: s.beside(-1.4, 2.4, 0) }); }
    void at;
  };
}

// ---- 6. The prison bus ------------------------------------------------------------------------------------------
function bus(s) {
  const { set, stage } = s, men = [0, 1, 2].map((i) => s.actor("convict", i ? `${i}` : "")), B = set.light.beacon, C = set.light.beacon2, v = V(); let k = 0;
  const inside = [[-.55, .95, 1.55], [.35, .95, .2], [-.2, .95, -1.6]]; men.forEach((m, i) => { set.body.add(m.root); m.root.position.set(.62, .78, inside[i][2]); m.root.rotation.y = PI / 2; m.set(posed(POSE.climb, { spine: [.2, 0, 0] })); m.look.at = stage.camera.position; m.look.head = .8; m.show(true); });
  return (d, dt, t) => {
    s.dread(.42 + .36 * smooth(-7, 0, d)); s.bed("moans", .5 * smooth(-14, -9, d) * (1 - smooth(4, 8, d)), { at: s.at(-6, 2, 0) }); if (d > -14 && !s.has("burst")) s.look(s.at(-6, 1.9, .8), .85 * smooth(-14, -11, d), .55);
    const a = t * 2.5, r = 9; B.look.set(-6.35 + Math.cos(a) * r, 1.2, -2.5 + Math.sin(a) * r); C.look.set(-6.35 - Math.cos(a) * r, 1.2, -2.5 - Math.sin(a) * r); if (Math.floor(t * 1.7) !== k) { k = Math.floor(t * 1.7); if (k % 3 === 0 && d < 5) { stage.sparks.burst(s.at(set.torn.x, set.torn.y, set.torn.z), { count: 18, way: V(0, -1, 0), speed: 2.6, life: .9 }); if (k % 2) s.say("buzz", { at: s.at(-5, 3, 1.5), gain: .6 }); } }
    men.forEach((m, i) => { if (i === 0 && s.has("burst")) return; if (i === 1 && s.has("rail")) return; const w = Math.sin(t * (3.1 + i) + i * 2); m.to(posed(POSE.climb, { spine: [.2 + .1 * w, 0, .1 * w], head: [-.1, 0, .3 * w], jaw: [.3 + .4 * Math.max(0, w)], armL: [.1, .1 + .1 * w, .95, .4, -.2, 0, 0, .6 + .3 * w, .4, .2], armR: [.1, .16 - .1 * w, .95, .4, -.2, 0, 0, .7 - .3 * w, .4, .2] }), 4, .7); });
    if (s.first("fists", d > -11)) s.say("fists", { at: s.at(-5, 1.7, 1), gain: 1.1 }); if (s.first("fists2", d > -7.6)) s.say("fists", { at: s.at(-6, 1.5, 4), gain: 1.3 }); const shake = s.has("fists2") && !s.has("burst") ? .05 * Math.max(0, Math.sin(t * 22)) * Math.max(0, Math.sin(t * 3)) : 0;
    // the doors at the back of it go
    if (s.first("burst", d > -5.6)) { s.say("whump", { at: s.at(-6, 1.5, 4.6), gain: 1.3 }); s.say("chains", { at: s.at(-6, 1.5, 4.6), gain: 1.2 }); s.say("snarl", { at: s.at(-6, 1.6, 4.6), gain: 1.1 }); set.light.hatch.fade(1, .15); stage.smoke.jet(s.at(-6.2, 1.4, 5), V(.3, .1, 1).transformDirection(set.group.matrixWorld), { speed: 4 }); s.fright(.6, { at: s.at(-6, 1.6, 4.6) }); men[0].root.removeFromParent(); stage.wood.add(men[0].root); men[0].root.position.copy(s.at(-6.1, .7, 4.8)); men[0].set(posed(POSE.lunge, {})); s.partner("gasp", .1); }
    const b = s.since("burst"), o = b < 0 ? 0 : 1 - Math.exp(-b * 9); for (const q of set.doors) q.leaf.rotation.y = q.side * (2.1 * o + .1 * Math.sin(Math.max(0, b) * 7) * Math.exp(-Math.max(0, b) * 1.5)) + shake * q.side;
    if (b >= 0 && b < 7) { const m = men[0], w = s.beside(-1.75, 0, 2.2, v), p = m.root.position, to = w.clone().sub(p).setY(0), far = to.length(), pace = Math.min(far * 3, 4.6); to.normalize(); p.addScaledVector(to, pace * dt * smooth(.1, .5, b)); const g = stage.lane.height(p.x, p.z); p.y += (g - p.y) * (1 - Math.exp(-dt * 8)); m.root.rotation.y = far > .5 ? Math.atan2(to.x, to.z) : s.towards(p); m.walk = (m.walk ?? 0) + pace * dt / 1.35; const w1 = Math.sin(m.walk * 6.283); m.to(posed(gait(m.walk, { stride: 1.5, lift: .22, hunch: .42, limp: .7 }), { head: [-.3, 0, .2 * w1], jaw: [.7], armL: [.2, .12 + .2 * w1, .9, .4, -.3, 0, 0, .5, .5, .1], armR: [.2, .12 - .2 * w1, .9, .4, -.3, 0, 0, .5, .5, .1] }), 9, .9); if (b < 2.6) s.look(s.eyes(m), 1, 1.8); if (s.on("burst", 1)) s.say("chains", { at: p, gain: .7 }); }
    // while you watch that one, the other side: fingers; then the rest of him
    if (!s.gentle && s.first("rail", b > 3.6)) { const m = men[1]; m.root.removeFromParent(); s.aboard(m); m.set(posed(POSE.climb, {})); m.show(true); s.say("grab", { at: s.beside(1.25, 1.8, .7), gain: 1.3 }); s.say("creak", { at: s.beside(1.25, 1.2, .7) }); s.jerk(.4); } const r1 = s.since("rail"); if (r1 >= 0 && r1 < 3.5) { const m = men[1], u = smooth(.5, 1.0, r1), off = smooth(2.3, 2.7, r1); m.root.position.set(1.5 + .6 * off, lerp(-.35, .52, u) - 1.6 * off, .74); m.root.rotation.y = -1.25; if (r1 > .15 && r1 < 2.4) s.look(r1 < .55 ? s.beside(1.22, 1.8, .74) : s.eyes(m), 1, 2.6, .6); }
    if (s.on("rail", .72)) { men[1].to(posed(POSE.lunge, { spine: [.55, 0, 0] }), 5.5, .55); s.say("snarl", { at: s.eyes(men[1]), gain: 1.4 }); s.say("stab", {}); s.strike(() => s.beside(.75, 2.4, .7), [1, .16, .1], 1.5, 1.2); s.fright(1, { at: s.eyes(men[1]), act: "startle", burn: .4 }); s.mine("scream"); } if (s.on("rail", 1.25)) s.act("pulled", { at: V(.95, 1.9, .62) }); if (s.on("rail", 1.3)) s.say("sleeve", {}); if (s.on("rail", 2.3)) { s.say("branch" in stage ? "hit" : "tree", { at: s.beside(1.4, 2, .4), gain: 1.1 }); s.say("hit", { at: s.beside(1.6, .6, 1), gain: 1.1 }); men[1].to(posed(POSE.stoop, { spine: [-.6, 0, .4], head: [-.6, 0, .4], jaw: [1], ...both(.7, .4, .3) }), 7, .6); s.jerk(.5); } if (s.on("rail", 2.9)) { men[1].show(false); s.partner("wasnt-me", .8); } if (s.on("burst", 7)) men[0].show(false);
  };
}

// ---- 7. The forgotten graveyard -------------------------------------------------------------------------------------
function graveyard(s) {
  const { set, stage } = s, arms = set.hands.map(([x, z], i) => s.arm({ parent: set.group, shoulder: V(x, s.under(x, z) - .52, z), side: i % 2 ? 1 : -1, skin: i, build: i % 2 ? "f" : "m", size: 1.1 })), up = set.hands.map(() => 0), it = s.actor("hood"), eye = V(), aim = V(); let moved = 0;
  const seen = (p) => { stage.camera.getWorldDirection(aim); eye.copy(p).sub(stage.camera.position); return eye.angleTo(aim) < .72 && stage.power.torch > .3; };
  return (d, dt, t) => {
    s.dread(.44 + .36 * smooth(-6, 2, d)); s.bed("whispers", .55 * smooth(-10, -5, d) * (1 - smooth(6, 9, d))); if (s.first("gates", d > -15.6)) s.say("gate", { at: s.at(0, 1.6, 8.2), gain: 1.1 }); const o = s.since("gates") < 0 ? 0 : smooth(0, 4, s.since("gates")); for (const q of set.leaves) q.leaf.rotation.y = -q.side * (1.75 * o + .03 * Math.sin(t * .9));
    if (d > -16 && d < -7) s.look(s.at(0, 2.2, 4), .6, .5); if (d > -6.6 && d < 0 && !s.has("lost")) s.look(s.at(-9.4, 1.9, .4), .85 * smooth(-6.6, -5, d), .6);
    // the vault
    if (s.first("vault", d > -5.4)) { s.say("slab", { at: s.at(-10, 1.6, .4), gain: 1.2 }); set.light.vault.fade(1.3, 2.4); it.set(posed(POSE.float, { ...both(.2, -.92, .1), head: [.4, 0, 0], jaw: [0] })); s.stand(it, -10.6, .56, .4, PI / 2); it.show(true); } set.door.rotation.y = PI / 2 + .35 + 1.1 * (s.has("vault") ? smooth(0, 2.6, s.since("vault")) : 0); if (s.has("vault") && it.mesh.visible) { const u = smooth(1, 5, s.since("vault")); it.root.position.copy(s.at(lerp(-10.6, -7.4, u), lerp(.56, .1, u) + .04 * Math.sin(t * 2), .4)); it.root.rotation.y = s.towards(it.root.position); }
    // hands: out of the ground wherever you are not looking
    arms.forEach((q, i) => { const [x, z] = set.hands[i], ahead = -z - d, want = ahead < 4.6 && ahead > -3 ? 1 : 0; if (want && s.first(`hand${i}`)) { q.show(true); s.say("soil", { at: s.at(x, .1, z), gain: 1.1 }); } up[i] += (want - up[i]) * (1 - Math.exp(-dt * 2.4)); if (!q.on) return; const y = s.under(x, z), w = Math.sin(t * 2.7 + i * 2); q.shoulder.set(x / 1.1, (y - .56) / 1.1, z / 1.1); q.goal.at.set((x + .1 * w) / 1.1, (y - .42 + .56 * up[i] + .05 * w) / 1.1, (z + .1 * Math.cos(t * 2.1 + i)) / 1.1); q.goal.along.set(.35 * w - .3 * Math.sign(x), 1, .4 * Math.sin(t * 1.9 + i)).normalize(); q.goal.across.set(1, 0, .3).normalize(); q.goal.grip = Math.sin(t * 3 + i * 1.4) > 0 ? GRIPS.claw : GRIPS.splay; });
    // the statues have not moved. Every time you look, they have not moved.
    set.statues.forEach((g, i) => { const w = g.hold.getWorldPosition(V()); if (!seen(w) && Math.hypot(w.x - stage.camera.position.x, w.z - stage.camera.position.z) < 13 && !s.has("lost")) { const y = s.towards(w) - set.group.rotation.y, turn = Math.atan2(Math.sin(y - g.hold.rotation.y), Math.cos(y - g.hold.rotation.y)); if (Math.abs(turn) > .05) { g.hold.rotation.y += Math.sign(turn) * Math.min(Math.abs(turn), dt * 1.4); if (s.first(`turn${i}`)) s.say("slab", { at: w, gain: .8 }); } } });
    if (s.first("lost", d > .6)) { s.out(Object.values(set.light), 1.7); s.torch(0, 1.25); s.say("click", {}); s.hold(2.2); s.partner("dont-let-go", .4); it.show(false); moved = 1; } if (s.on("lost", .6)) { const g = set.statues[1].hold; g.removeFromParent(); stage.wagon.add(g); g.position.set(1.62, .30, .78); g.rotation.y = -1.24; s.say("slab", { at: s.beside(1.8, .6, .8), gain: 1.1 }); }
    if (!s.gentle && s.on("lost", 1.3)) { s.say("stab", { gain: 1.3 }); s.say("bowed", { gain: 1.2 }); s.say("boom", {}); s.strike(s.beside(.7, 2.5, .3), [.6, .95, .8], 1.2, 1.6); s.fright(.95, { at: s.beside(1.5, 2, .8), burn: .4 }); s.mine("yelp"); } const l = s.since("lost"); if (l > .9 && l < 3.4) s.look(s.beside(1.5, 1.95, .78), 1, 2.8, .7); if (s.on("lost", 3.5)) { s.torch(0, .6); s.say("slab", { at: s.beside(2, .4, 1), gain: 1 }); } if (s.on("lost", 3.8)) { const g = set.statues[1].hold; set.group.add(g); g.position.set(3, .41, -1.9 + 60); s.mine("whimper"); } void moved;
  };
}

// ---- 8. The crooked thicket, and who lives in it ----------------------------------------------------------------------
function thicket(s) {
  const { set, stage } = s, he = s.actor("scarecrow", "saw"), saw = s.saw(he), v = V(); let pace = 0;
  return (d, dt, t) => {
    s.dread(.5 + .4 * smooth(-6, 1, d)); s.bed("saw-idle", he.mesh.visible ? .8 : 0, { at: he.mesh.visible ? s.eyes(he) : s.at(-7, 1.4, 0) }); if (d > -13 && !s.has("rev") && d < -2) s.look(s.at(-6.8, 1.8, 0), .7 * smooth(-13, -9, d), .5);
    set.hung.forEach((h, i) => { h.rotation.set(.06 * Math.sin(t * 1.2 + i), t * (.2 + .1 * (i % 3)) * (i % 2 ? 1 : -1), .05 * Math.sin(t * 1.5 + i * 2)); }); set.dolls.forEach((h, i) => { const w = h.getWorldPosition(v), y = s.towards(w) - set.group.rotation.y; h.rotation.y += Math.atan2(Math.sin(y - h.rotation.y), Math.cos(y - h.rotation.y)) * (1 - Math.exp(-dt * .9)); h.rotation.z = .05 * Math.sin(t * 1.3 + i); });
    if (s.first("giggle", d > -9)) s.say("giggle", { at: s.at(-1.6, 3, 1.9) }); if (s.first("blade", d > -6.4)) { s.say("blade", { at: s.at(-7, 1, .2) }); } if (s.on("blade", 1.2)) s.partner("hear");
    if (s.first("rev", d > -3.4)) { s.say("saw-start", { at: s.at(-6.6, 1.2, .2), gain: 1.2 }); he.set(posed(POSE.stoop, { armL: [-.1, -.25, .7, .2, 0, 0, 0, 1.1, 0, .7], armR: [.1, -.35, .55, .2, 0, 0, 0, 1.1, 0, .7] })); s.stand(he, -6.4, .05, .2, PI / 2); he.look.at = stage.camera.position; he.look.head = .9; he.show(true); s.hold(.8); }
    const r = s.since("rev"); if (r < 0) return; if (r < 2.4) s.look(s.eyes(he), 1, 1.6);
    if (s.on("rev", 1.7)) { s.say("saw-rev", { at: s.eyes(he), gain: 1.3 }); s.partner("go"); s.fright(.6, { at: s.eyes(he) }); }
    // after you, down the lane, for as long as he can
    if (r > 1.7 && r < 13) { const lunge = Math.max(0, Math.sin((r - 1.7) * .95)) ** 8, goal = s.beside(.35 * Math.sin(r * 1.7), 0, lerp(4.0, 2.75, lunge) + 5 * smooth(10, 13, r), v), p = he.root.position, to = goal.clone().sub(p).setY(0), far = to.length(); pace += (Math.min(far * 3.2, 5.6) - pace) * (1 - Math.exp(-dt * 5)); to.normalize(); p.addScaledVector(to, Math.min(pace * dt, far)); p.y = stage.lane.height(p.x, p.z) + .02; he.root.rotation.y = s.towards(p); he.walk = (he.walk ?? 0) + (pace + stage.speed * .6) * dt / 1.5; const w = Math.sin(he.walk * 6.283);
      he.to(posed(gait(he.walk, { stride: 1.5, lift: .22, hunch: .3 }), { head: [-.25, 0, .2 * w], jaw: [.7], spine: [.3 - .15 * lunge, .1 * w, 0], armL: [-.1, lerp(-.2, .55, lunge), .75, .2, 0, 0, 0, 1.1, 0, .7], armR: [.1, lerp(-.3, .4, lunge), .6, .2, 0, 0, 0, 1.1, 0, .7] }), 9, .85); if (r > 2.4 && r < 11.5) s.look(s.eyes(he, -.1), 1, 1.6, .2);
      if (lunge > .72 && s.first(`cut${Math.floor(r / 3)}`)) { stage.sparks.burst(s.beside(.1, 1.5, 2.1), { count: 60, way: V(0, .7, 0).add(s.beside(0, 0, 1).sub(s.beside(0, 0, 0))), speed: 4, life: 1 }); s.say("saw-rev", { at: s.eyes(he), gain: 1.4 }); s.strike(s.beside(.1, 1.9, 2.3), [1, .6, .25], 1.5, .9); s.jerk(.5); if (!s.gentle) s.fright(.85, { at: s.beside(.1, 1.9, 2.4), act: "ward" }); s.mine("scream"); } }
    if (s.on("rev", 13)) { he.show(false); s.mine("relief"); }
  };
}

export const SCENES = Object.freeze({ gate: { play: gate, from: -40, to: 12 }, scarecrows: { play: scarecrows, from: -15, to: 13 }, granny: { play: granny, from: -11, to: 11 }, spiders: { play: spiders, from: -13, to: 13 }, bride: { play: bride, from: -16, to: 12 }, clearing: { play: clearing, from: -8, to: 40 }, pursuit: { play: pursuit, from: -15, to: 14 }, bus: { play: bus, from: -16, to: 13 }, graveyard: { play: graveyard, from: -17, to: 12 }, thicket: { play: thicket, from: -14, to: 26 } });
