import * as THREE from "three";
import { gait, gallop, posed } from "./ride-puppet.js";
import { GRIPS } from "./ride-hands.js";
import { SEAT } from "./ride-wagon.js";
import { createMate } from "./ride-company.js";
import { taken } from "./ride-taken.js";
import { tunnel } from "./ride-tunnel.js";
import { fog } from "./ride-fog.js";

// What happens at each of the sets, and when. A scene knows how far you are
// from the middle of its set (`d`, in metres, less than nothing before it) and
// what has already happened in it; it moves its players, works its lights, asks
// for sounds and for a fright, and says what is worth looking at.
//
// Every set has a show of its own from the day the hayride opens. What the farm
// buys for it afterwards (s.bought) brings its players to life; until then they
// are what such a place can afford: straw, a sheet, a light that goes out.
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
  const BIG = 1.5, { set, stage } = s, slots = [...set.slots].sort((a, b) => b[1] - a[1] || a[0] - b[0]).filter((_, i) => i < [5, 6, 99][s.tier - 1]), arms = slots.map(([side, z], i) => s.arm({ parent: set.group, shoulder: V(side * 2.1, 2 + s.under(side * 2.1, z), z), side: i % 2 ? 1 : -1, build: i % 3 === 1 ? "f" : "m", skin: i, size: BIG })), out = slots.map(() => 0), back = home(s);
  return (d, dt, t) => {
    if (stage.along > stage.lane.length * .6) return back(d, dt, t);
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
  const { set, stage } = s, men = set.posts.map((p, i) => s.actor("scarecrow", i ? `${i}` : "")); let run = 0, gone = false; const U = stage.night.uniforms, alive = s.bought("turning-scarecrows");
  men.forEach((m, i) => { const p = set.posts[i]; m.set(posed(POSE.hung, { head: [.9 - i * .06, .2 * (i % 2 ? 1 : -1), .2 - i * .07] })); s.stand(m, p.x, .19, p.z, p.turn); m.show(true); });
  const shut = [set.barn, set.loft, set.glow, set.cold];
  return (d, dt, t) => {
    s.dread(.36 + .4 * smooth(-8, 0, d)); s.bed("crows", .35 * smooth(-16, -9, d) * (1 - smooth(-9, -7, d))); s.bed("strings", .5 * smooth(-7.6, -2, d) * (s.has("leap") ? 0 : 1));
    if (!s.has("dim")) { if (d > -13) s.look(s.at(-9, 2.4, -.8), .8 * smooth(-13, -10, d), .55); } else if (!s.has("dim2")) { s.look(s.eyes(men[2]), 1, .8); s.zoom(12 * smooth(.6, 2.4, s.since("dim"))); } set.door.rotation.y = PI / 2 + 1.1 + .35 * Math.sin(t * .8); set.hung.rotation.set(.1 * Math.sin(t * 1.1), t * .22, .09 * Math.sin(t * .9 + 1));
    if (s.first("creak", d > -11)) s.say("rope", { at: s.at(-10, 5, -1.6), gain: .8 });
    // once: every light goes, and every head has come up
    if (s.first("dim", d > -8.2)) { s.out(shut, .55); s.say("buzz", { at: s.at(-10, 2, -1) }); }
    if (s.on("dim", .3) && alive) { men.forEach((m, i) => { m.set(posed(POSE.hung, { spine: [.05, 0, .02], head: [-.1, 0, i % 2 ? .34 : -.3] })); m.look.at = stage.camera.position; m.look.head = .92; m.look.reach = 1.5; }); s.say("neck", { at: s.at(-5, 1.7, 0) }); }
    if (s.on("dim", 1.5)) s.partner(alive ? "moved" : "hear");
    // twice: and the nearest post has nobody on it
    if (s.first("dim2", d > -4.6)) { s.out(shut, .85); s.torch(0, .85); s.say("click", {}); s.hold(1.1); }
    if (s.on("dim2", .4)) { men[0].show(false); gone = true; s.say("straw", { at: s.at(-3.4, .4, -2.2) }); } if (s.has("dim2") && s.since("dim2") > .8 && s.since("dim2") < 3) { s.look(s.at(-3.75, 1.6, -2.5), 1, 1.1); s.zoom(9); } if (s.on("dim2", 1.7)) s.partner("post");
    if (!alive) { slumped(s.since("dim2"), dt); return; }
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
  // Nobody has paid for them to move. All the same, when the light comes back one of them is lying over the side of the wagon; and it is only straw, however its head rolls round.
  function slumped(q, dt) {
    if (s.gentle || q < 3.0) return; const me = men[0], tint = me.mesh.material.uniforms.uTint.value, limp = { hips: [0, 0, 0, 1.28, 0, 0], spine: [.20, 0, .04], ...both(.10, -.97, .10, .1, .12, .35, .1), jaw: [0] };
    if (s.first("again", q > 3.0)) { s.out(shut, .7); s.torch(0, .7); s.say("click", {}); s.say("thud", { at: s.beside(1.3, 1.5, .5), gain: 1.2 }); s.say("straw", { at: s.beside(1.2, 1.7, .5) }); s.jerk(.45); }
    if (s.on("again", .4)) { s.aboard(me); tint.multiplyScalar(.5); s.undo(() => tint.multiplyScalar(2)); me.root.position.set(1.44, .84, .36); me.root.rotation.y = -1.36; me.look.head = 0; me.look.at = stage.camera.position; me.look.reach = 2.4; me.look.square = 0; me.look.tilt = 0; me.set(posed(POSE.over, { ...limp, head: [.55, 0, .12] })); me.settle(); me.show(true); } const a = s.since("again");
    if (s.on("again", .72)) { s.strike(() => s.beside(.34, 2.50, 1.05), [1, .66, .36], .34, 2.4, .7); s.fright(.7, { at: s.beside(1.2, 1.9, .5), left: false }); s.mine("yelp"); s.partner("gasp", .15); } if (a > .72 && a < 3.6) s.look(s.eyes(me, -.02), 1, 3, .7);
    if (s.on("again", 1.75)) { s.say("neck", { at: s.beside(1.1, 1.9, .6), gain: .7 }); s.say("straw", { at: s.beside(1.1, 1.8, .6), gain: .5 }); } if (a > .4 && a < 4.2) { const off = smooth(3.1, 3.7, a); me.root.position.set(1.44 + .5 * off, .84 + .012 * Math.sin(a * 5.1) - 2.1 * off * off, .36 + .5 * off); me.root.rotation.z = -.5 * off; }
    if (a > 1.75) { s.zoom(20 * smooth(1.8, 2.5, a) * (1 - smooth(3.0, 3.3, a))); me.look.head = smooth(1.75, 2.1, a); me.look.tilt = .55 * smooth(1.85, 2.3, a); }
    if (s.on("again", 3.1)) { s.say("straw", { at: s.beside(1.6, .8, .7) }); s.say("hit", { at: s.beside(1.6, .2, .9), wait: .45, gain: .6 }); } if (s.on("again", 3.9)) me.show(false); if (s.on("again", 4.1)) { s.mine("relief"); s.partner("go", .4); }
  }
}

// ---- 1b. Granny, who only wants to see you home -----------------------------------------------------
// Seconds since the house went dark: her lantern goes out, and every time it is lit again she is nearer.
export const NEARER = Object.freeze({ blow: 1.2, fence: 2.2, out: 3.6, rail: 4.7, lean: 5.9, puff: 8.1, behind: 9.0, light: 9.8, gone: 11.9 });
function granny(s) {
  const { set, stage } = s, { wagon } = stage, N = NEARER, she = s.actor("granny"), lamp = s.lamp({ colour: [1, .5, .18], level: 0, flick: "candle", reach: 26 }), lantern = s.carried("lantern", she, "hand_r", .4, .9), left = s.prop("lantern", wagon, .9), wick = stage.flames.light(V(), { high: .062, wide: .017, level: 0 }), face = V(), p = V(), q = V(), ahead = V(), side = V(), tone = she.mesh.material.uniforms.uTint.value, own = tone.clone(), UP = V(0, 1, 0); let lit = 1, near = 0;
  const holding = { armR: [.25, -.1, .8, .3, 0, 0, 0, 1.1, 0, .7] }, over = posed(POSE.stoop, { hips: [0, 0, 0, .30, 0, 0], spine: [.60, 0, .04], head: [-.34, 0, 0], jaw: [.05], ...both(.30, -.55, .50, .3, .4, .9, .1, .5) });
  s.undo(() => { tone.copy(own); wick.level = 0; }); left.position.set(-1.215, 1.69, 1.78); left.rotation.y = .7; s.late(() => { const m = left.visible ? left : lantern; m.updateWorldMatrix(true, false); m.localToWorld(wick.at.set(0, .085, 0)); lamp.at.copy(wick.at).y += .05; });
  const stand = (x, y, z) => { s.stand(she, x, y, z, 0); she.root.rotation.y = s.towards(she.root.position); }; stand(set.step.x, set.step.y, set.step.z); she.set(posed(POSE.stoop, holding)); she.show(true); she.look.at = stage.camera.position; she.look.head = .95; she.look.reach = 1.5; she.look.square = 0; she.look.tilt = 0;
  return (d, dt, t) => {
    const H = s.since("house"); s.dread(.3 + .15 * smooth(-4, 0, d) + .3 * smooth(N.fence, N.lean, H) * (H < N.light + 1 ? 1 : .3)); s.bed("swing", .5 * smooth(-10, -5, d) * (1 - smooth(4, 8, d)) * (H > N.blow ? .35 : 1), { at: s.at(-7.4, 1, 1) }); lamp.level = lit * 1.5; wick.level = lit > .02 ? .8 + .2 * lit : 0;
    if (H < N.blow + .2) { if (d > -10.4) { s.look(s.eyes(she, -.1), .85 * smooth(-10.4, -9, d), .8); s.zoom(34 * smooth(-9.6, -7, d)); } she.root.rotation.y = s.towards(she.root.position); she.root.rotation.z = .02 * Math.sin(t * 1.4); }
    if (s.first("hum", d > -9.9)) s.say("hum", { at: s.eyes(she) }); if (s.on("hum", 1.9)) s.partner("dont-look");
    if (s.first("house", d > -6.5)) { s.out([set.lamp, set.hall], 30); set.warm.value = 0; s.say("whump", { at: s.at(-8, 1.5, 0), gain: .5 }); lit = .35; }
    if (H < 0) return; if (s.gentle) { kind(H); return; }
    // she blows it out; and your own torch has never been much
    if (s.on("house", N.blow)) { lit = 0; s.torch(.10, N.light - N.blow); s.hold(1.6); s.say("puff", { at: s.eyes(she) }); }
    // at the fence, then: standing there, and looking at you
    if (s.on("house", N.fence - .4)) { stand(-3.9, .05, -d - 4.3); she.root.rotation.z = 0; she.set(posed(POSE.stoop, { spine: [.22, 0, .05], head: [-.16, 0, .10], jaw: [.05], ...holding })); tone.copy(own).multiplyScalar(.6); }
    if (s.on("house", N.fence)) { lit = 1; s.say("lantern", { at: s.eyes(she), gain: .8 }); s.say("bowed", { gain: .7 }); s.mine("gasp", .7); s.act("startle", { left: false, power: .3 }); }
    if (H > N.fence - .3 && H < N.out + .4) { s.look(s.eyes(she, -.1), 1, 2.6, .9); s.zoom(28 * smooth(N.fence, N.out - .4, H)); she.root.rotation.y = s.towards(she.root.position); she.to({ head: [-.16, 0, .10 + .34 * smooth(N.fence + .5, N.out, H)] }, 1, 1, ["head"]); }
    if (s.on("house", N.out)) { lit = 0; s.say("puff", { at: s.eyes(she) }); s.hold(2.2); } if (s.on("house", N.out + .5)) s.say("straw", { at: s.beside(-2.2, 1, .2), gain: .7 });
    // and at the rail. Nobody has ever looked at you so closely
    if (s.first("rail", H > N.rail - .3)) { she.set(over); she.settle(); s.aboard(she); she.root.position.set(-1.5, .8, .4); she.look.square = .8; tone.copy(own).multiplyScalar(.42); near = 0; s.mate.feel("shying", N.puff - N.rail + 1); }
    if (s.has("rail") && H < N.puff + .1) {
      near += (smooth(N.lean, N.puff - .5, H) - near) * Math.min(1, dt * 5); face.set(lerp(-1.06, -.66, near), lerp(2.03, 2.14, near) + .008 * Math.sin(t * 1.9), lerp(.42, .74, near)); p.copy(stage.body.eye); she.root.rotation.y = Math.atan2(p.x - face.x, p.z - face.z); she.look.tilt = .05 + .42 * smooth(N.rail + .9, N.lean + .9, H); s.face(she, wagon.localToWorld(q.copy(face)));
      ahead.copy(p).sub(face).setY(0).normalize(); side.set(ahead.z, 0, -ahead.x); s.reach(she, "armR", wagon.localToWorld(q.copy(face).addScaledVector(side, -.13).addScaledVector(ahead, .10).addScaledVector(UP, -.24)), [.4, .1, 0, 0, 1.1, 0, .7], 4, .8); const blow = smooth(N.puff - .5, N.puff - .1, H); she.to({ jaw: [H > N.rail + 1.2 ? lerp(.18 + .22 * Math.max(0, Math.sin(t * 7.1) * Math.sin(t * 3.3)), .34, blow) : .05] }, 5, 1, ["jaw"]); s.look(wagon.localToWorld(q.copy(face)), 1, 2.8, 1); s.zoom(lerp(14, 27, near));
    }
    if (s.on("house", N.rail)) { lit = 1; s.say("lantern", { at: s.eyes(she) }); s.fright(.5, { at: s.eyes(she), left: false }); s.say("stab", { gain: .45 }); s.mine("gasp"); s.partner("whimper", .5); } if (s.on("house", N.rail + 1.2)) s.say("murmur", { at: s.eyes(she) }); if (s.on("house", N.rail + 1.6)) s.hold(3);
    if (s.on("house", N.puff)) { lit = 0; she.show(false); s.cease("murmur", .08); s.say("puff", { at: s.eyes(she), gain: 1.5 }); s.say("gust", { gain: .25 }); }
    if (H > N.puff && H < N.light) s.hush(H < N.behind ? 1 : .8);
    if (s.on("house", N.behind)) s.say("whisper-behind", { at: s.beside(-.1, 2.35, 2.1), gain: 1.15 }); if (s.on("house", N.behind + 1.3)) s.partner("wasnt-me");
    // she has gone, and left you her lantern: on the corner post, at your friend's shoulder
    if (s.on("house", N.light - .15)) { left.visible = true; lit = .9; s.say("lantern", { at: s.beside(-1.2, 1.8, 1.8), gain: .7 }); }
    if (H > N.light && H < N.gone + .5) { s.look(s.beside(-1.05, 1.95, 1.78), .95, 1.5, .8); left.rotation.z = .10 * Math.sin(t * 3.1) * Math.exp(-(H - N.light) * .8); } if (s.on("house", N.gone)) { lit = 0; s.say("puff", { at: s.beside(-1.2, 1.8, 1.8) }); s.mine("whimper"); }
  };
  // Without the fright: she lifts the lantern, looks at you a long while from the fence, and goes in.
  function kind(H) { if (s.on("house", N.blow)) { lit = 0; s.say("puff", { at: s.eyes(she) }); } if (s.on("house", N.fence - .4)) { stand(-4.4, .05, .4); she.set(posed(POSE.stoop, holding)); } if (s.on("house", N.fence)) lit = 1; if (H > N.fence && H < N.puff) { s.look(s.eyes(she, -.1), .8, 1); she.root.rotation.y = s.towards(she.root.position); } if (s.on("house", N.puff)) { lit = 0; she.show(false); s.say("puff", { at: s.eyes(she) }); } }
}

// ---- 3. The bride, who moves only while you cannot see her -------------------------------------------------
function bride(s) {
  const { set, stage } = s, she = s.actor("bride"), L = set.levels, lights = set.light, all = [lights.moon, lights.hall, lights.porch, lights.rose]; const glow = (v) => { for (const k in L) if (k !== "watch") L[k].value = v * (k === "candle" ? 1 : .8); L.watch.value = 0; }; glow(1); she.look.at = stage.camera.position; she.look.head = 0; let stage3 = 0; const eyes = s.shine(she), walks = s.bought("bride-procession");
  const stand = (p, pose) => { s.stand(she, p.x, p.y, p.z, 0); she.root.rotation.y = s.towards(she.root.position); she.set(pose); she.settle(); she.show(true); eyes.value = 1.3; };
  return (d, dt, t) => {
    s.dread(.34 + .46 * smooth(-9, 0, d)); s.bed("choir", .4 * smooth(-16, -9, d) * (1 - smooth(-6, -4, d)), { at: s.at(-10, 4, 0) }); s.bed("weeping", .7 * smooth(-10, -7, d) * (s.has("lost") ? 0 : 1), { at: she.mesh.visible ? s.eyes(she) : s.at(-10.4, 5, 0) }); s.bed("pulse", .5 * smooth(-5, -1, d) * (s.has("face") ? 0 : 1));
    if (!s.has("lost") && d > -13) s.look(stage3 ? s.eyes(she, .0) : s.at(-10, 4.4, 0), .9 * smooth(-13, -10, d), stage3 ? .95 : .5); if (stage3 && !s.has("lost")) s.zoom([0, 34, 30, 19][stage3]); else if (s.has("shows") && !stage3) s.zoom(10);
    if (s.first("storm", d > -12.5)) { s.flash(1); s.say("thunder", { gain: .9 }); } if (s.first("shows", d > -10.4)) { L.watch.value = 1; s.say("bowed", { gain: .6 }); } if (s.on("shows", 1.2)) s.partner("shine");
    const steps = [["one", -7.6, .5, () => { L.watch.value = 0; L.door.value = 1; stand(set.spots.door, posed(POSE.grieve, {})); }], ["two", -5.4, .6, () => { stand(set.spots.steps, posed(POSE.grieve, { head: [.22, 0, -.4] })); }], ["three", -3.5, .8, () => { stand(V(-4.15, .06, 0), posed(POSE.grieve, { head: [.05, 0, .5], spine: [.02, 0, -.05] })); }]];
    steps.forEach(([id, at, long, go], i) => { if (!walks && i) return; if (s.first(id, d > at && (!i || s.since(steps[i - 1][0]) > 1.9))) { s.out(all, long); glow(0); s.torch(i > 1 ? 0 : .35, long); s.say(i ? "thunder-far" : "buzz", { gain: .8 }); s.hold(long + .4); } if (s.on(id, long * .5)) { stage3 = i + 1; go(); } if (s.on(id, long)) { glow(.8 - i * .3); s.say(["strings", "bowed", "neck"][i] === "strings" ? "whoosh" : ["", "bowed", "neck"][i], { at: s.eyes(she), gain: .7 }); if (i === 1) s.partner("keep-light"); if (i === 2) s.mine("whimper"); } });
    if (s.has("two")) for (const q of set.leaves) q.leaf.rotation.y = (q.side > 0 ? -PI / 2 : PI / 2) + q.side * 1.35 * smooth(0, 2.2, s.since("two")); if (s.on("two", .1)) s.say("gate", { at: s.at(-3.4, 1, 0), gain: .7 });
    // the light goes for good: she is not at the gate. She is not anywhere.
    if (s.first("lost", s.since(walks ? "three" : "one") > (walks ? 2.7 : 3.4))) { s.out(all, 2.2); glow(0); s.torch(0, 1.5); s.say("click", {}); s.hold(1.6); s.say("brush", { at: s.beside(-1.6, 1.6, .6), gain: .6 }); } if (s.on("lost", .3)) she.show(false); const o = s.since("lost"); if (o > 1.4 && o < 3.1) { s.look(s.at(-4.2, 1.5, 0), 1, 1.0); } if (s.on("lost", 1.8)) s.partner("dont-let-go");
    if (!walks) { if (!s.gentle) follows(o); return; }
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
  // Without her procession she never comes near you. She only stands in the lane that you have just come down, once for each time the sky lights up.
  function follows(o) {
    const back = (z, pose) => { const at = s.beside(-.30, 0, z); stage.wood.add(she.root); at.y = stage.lane.height(at.x, at.z); she.root.position.copy(at); she.root.rotation.set(0, s.towards(at), 0); she.set(pose); she.look.head = .6; she.look.square = .7; she.settle(); she.show(true); eyes.value = 0; };
    if (s.on("lost", 2.5)) { s.say("whisper-found", { at: s.beside(-.42, 2.34, 1.62), gain: 1.1 }); s.hold(1.6); } if (o > 3.1 && o < 8.4) { s.look(s.beside(-.30, 1.55, 5.5), 1, 1.7, .8); s.zoom(20 * smooth(3.4, 4.6, o)); }
    if (s.on("lost", 4.5)) back(8.6, posed(POSE.grieve, { head: [.10, 0, .30] })); if (s.on("lost", 4.6)) { s.flash(.8); s.say("thunder", { gain: .9 }); s.fright(.35, { act: null }); s.hold(1.2); } if (s.on("lost", 5.5)) she.show(false);
    if (s.on("lost", 6.5)) { back(4.3, posed(POSE.float, { hips: [0, 0, 0, .12, 0, 0], head: [-.05, 0, .26], jaw: [1.2] })); she.bare = 1; } if (s.on("lost", 6.6)) { s.flash(1); s.say("thunder", { gain: 1.1 }); s.say("wail", { at: s.beside(-.3, 1.7, 4.3), gain: 1.1 }); s.strike(() => s.beside(-.1, 2.4, 2.4), [.66, .92, 1], 1.2, .9, .5); s.fright(.85, { at: s.beside(-.3, 1.8, 4), left: false }); s.mine("scream", .8); s.partner("go", .5); }
    if (o > 6.5 && o < 7.8) eyes.value = 1.6 * smooth(7.7, 7.2, o); if (s.on("lost", 7.4)) { s.torch(.05, .5); s.say("click", {}); } if (s.on("lost", 7.75)) { she.show(false); she.bare = 0; eyes.value = 0; } if (s.on("lost", 9.2)) s.mine("relief");
  }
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

// ---- 5. A sheet between two poles, and on it the lane behind you, as a camera has it. You are in the picture. So is something else.
// Its moments, in seconds from when you have seen what the sheet shows.
export const SHOWN = Object.freeze({ zoom: 1.2, rise: 3.0, seen: 5.9, turn: 6.2, back: 7.7, hands: 8.5, felt: 9.7, lean: 10.1, stare: 11.3, burn: 12.3, dark: 13.05, call: 14.2, round: 14.65, face: 15.7, gone: 16.6, light: 17.2 });
// And as it goes when the pursuit has not been bought: you see it standing over you, and the film burns before it has laid a hand on you.
export const GLIMPSED = Object.freeze({ ...SHOWN, hands: 96, felt: 96.5, lean: 97, stare: 98, burn: 9.9, dark: 10.65, call: 11.9, round: 12.6, face: 13.6, gone: 0, light: 13.6 });
function pursuit(s) {
  const { set, stage } = s, L = set.light, { film } = set, { wagon } = stage, B = s.bought("spectral-burst") ? SHOWN : GLIMPSED, kin = stage.voice === "f" ? "mate-f" : "mate-m", it = s.actor("hood"), you = stage.models.has(kin) ? createMate(stage, kin, "you", { x: SEAT.x, side: -1 }) : null, lens = V(), p = V(), q = V(), way = V(), side = V(), seen = V(), cold = [.78, .93, 1.05], UP = V(0, 1, 0);
  const idle = { ...both(.12, -.97, .1, .1, 0, .5, .1), legL: [0, 0, 0, 0, 0, 0], legR: [0, 0, 0, 0, 0, 0] }, risen = posed(POSE.float, { hips: [0, 0, 0, .05, 0, 0], spine: [.12, 0, 0], head: [.42, 0, 0], jaw: [0], ...idle }), bent = posed(POSE.float, { hips: [0, 0, 0, .12, 0, 0], spine: [.52, 0, .05], head: [.34, 0, .06], jaw: [0], ...both(.35, .15, .7, .5, -.2, .4, .5, .2) });
  // Its hands, as you have them: at the two edges of what you can see.
  const BIG = 1.1, edges = [-1, 1].map((k) => s.inner({ parent: wagon, shoulder: V(SEAT.x + k * .24, 2.40, 1.80).divideScalar(BIG), side: k, build: "m", skin: 1, tone: [.10, .085, .065], size: BIG })), grips = [.25, .85].map((u) => GRIPS.splay.map((f, i) => f.map((v, j) => lerp(v, GRIPS.claw[i][j], u))));
  // a place in the wagon so far beyond another, on the line from the lens through it
  const beyond = (x, z, far, y, out) => { wagon.worldToLocal(lens.copy(film.eye.position)); const a = x - lens.x, b = z - lens.z, l = Math.hypot(a, b); return out.set(x + a / l * far, y, z + b / l * far); }, toLens = (at) => Math.atan2(lens.x - at.x, lens.z - at.z);
  if (you) { s.unseen(you.a); s.undo(() => you.show(false)); } s.undo(() => { film.on = false; film.show.value.set(0, 0, 0, 0); film.roll.value = 0; s.unseen(it, false); for (const e of edges) e.show(false); }); s.unseen(it); it.look.at = seen;
  return (d, dt, t) => {
    const S = s.since("shown"), over = S >= B.dark, live = !over && d > -16 && d < 6, shown = live ? smooth(-15, -13, d) : 0;
    s.dread(.42 + .16 * smooth(-12, -6, d) + .3 * smooth(B.rise, B.hands, S) * (S < B.light ? 1 : .4)); s.bed("radio", .42 * smooth(-15, -11, d) * (S > B.rise ? .4 : 1) * (over ? 0 : 1), { at: s.at(-5, 1, 4.2) }); s.bed("projector", live ? .9 * smooth(-17, -12, d) : 0, { at: s.at(set.projector.x, set.projector.y, set.projector.z) }); if (S < B.rise) s.bed("choir", .28 * smooth(-14, -9, d), { at: s.at(-9, 2, 0) });
    set.arc.level = set.arc2.level = over && S < B.light ? 0 : .5 + .5 * Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 1.1)); if (s.first("bell", d > -14)) s.say("bell", { at: s.at(-9, 5, 2.6), gain: .7 });
    // the camera, its picture, and you in it
    film.on = live; film.show.value.set(shown * (S < 0 ? .8 : 1.02), smooth(B.burn, B.dark + .15, S) * 1.12, S < 0 ? 0 : 1 - smooth(.0, .5, S), .5 * Math.max(s.pulse("shown", .35, .5), S > B.back ? .22 + .3 * smooth(B.stare, B.burn, S) : 0)); film.roll.value = S > 0 ? .5 * s.pulse("shown", .1, .45) + 1.6 * smooth(B.burn - .12, B.burn + .4, S) : 0;
    L.thrown.level = shown; L.glow.level = shown * (1 + 1.2 * smooth(B.burn + .3, B.dark, S)); set.leak.value = shown * (.9 + .1 * Math.sin(t * 50)); set.rec.value = over ? 0 : Math.sin(t * 5.2) > -.2 ? 1 : .15; for (const [i, r] of set.reels.entries()) if (!over) r.children.forEach((m) => { m.rotation.x += dt * (S > B.burn ? 0 : 2.6 + i * .5); });
    if (live) {
      if (S < B.zoom) film.point(p.set(-.1, 1.95, -.6), 5.2, 1.6); else if (S < B.back) film.point(p.set(-.26, 2.26, 1.4), 2.4, 1.7); else if (S < B.lean || !it.face) film.point(p.set(.10, 2.40, 1.4), 1.42, 2.6); else if (S < B.stare) film.point(p.set(-.03, 2.37, 1.34), 1.02, 2.2); else film.point(p.copy(it.face), .54, 3.4); set.follow();
      if (you) { you.show(true); you.watch(q.copy(stage.camera.position).addScaledVector(stage.camera.getWorldDirection(way), 6), .2); you.take(() => wagon.localToWorld(V().copy(stage.body.hands.right.now.at)), .3, "armR"); you.tick(dt, t, { dread: stage.nerves.dread }); }
    } else you?.show(false);
    if (S < 0) { s.look(s.at(-8.6, 2.3, 0), .5 * smooth(-14.6, -13.8, d) * (1 - smooth(-13, -12.4, d)), .5); if (s.first("shown", d > -12.4)) { s.say("buzz", { at: s.at(set.head.position.x, 1.7, set.head.position.z), gain: .8 }); s.say("click", { at: s.at(set.projector.x, 1.4, set.projector.z) }); L.altar.fade(.55, 1.5); } return; }

    // you look where the light is
    if (S > B.turn && S < B.back) s.look(s.beside(.25, 2.2, 5), 1, 1.75, 1); else if (S < B.round) { s.look(s.at(set.screen.x, set.screen.y, set.screen.z), .96, S < B.turn ? 1.1 : 1.6, S > B.back ? 1 : .55); if (S < B.dark) s.zoom(30 * smooth(.1, 1.6, S) + 12 * smooth(1.8, 3.4, S)); }
    if (s.on("shown", 1.5)) s.partner("whos-that"); if (s.on("shown", B.back + .5)) s.stare(B.dark - B.back);
    if (s.gentle) { mild(S); return; }

    // behind the two of you, over the tail of the wagon, something is getting up
    if (s.first("rise", S > B.rise)) { it.look.head = 0; it.look.square = 0; it.look.tilt = 0; it.set(risen); s.aboard(it); it.show(true); s.say("bowed", { gain: 1 }); s.hold(3.2); s.stare(3.2); s.say("drag", { at: s.beside(.2, 1.2, 2.6), gain: .35 }); }
    if (S > B.rise && S < B.turn + .7) { const u = smooth(0, 2.4, S - B.rise); beyond(-.28, 1.36, 1.0, lerp(-1.05, .92, u) + .02 * Math.sin(t * 1.9), it.root.position); it.root.rotation.y = toLens(it.root.position); it.wind.set(.7 * Math.sin(t * .8), .4, .3); it.to({ head: [lerp(.5, .06, smooth(1.4, 2.6, S - B.rise)), 0, .10 * smooth(2.0, 2.9, S - B.rise)] }, 1.2, 1, ["head"]); }
    if (s.on("shown", B.rise + 1.5)) s.partner("what-is-that"); if (s.on("shown", B.seen)) { s.partner("behind-you"); s.jerk(.5); }
    // there is nobody there
    if (s.on("shown", B.turn + .8)) { it.set(bent); it.look.head = 0; }
    // and on the sheet it is over you; and those are its hands
    if (S > B.turn + .8 && S < B.dark) {
      const near = smooth(B.back, B.lean, S), lean = smooth(B.lean, B.stare - .1, S), stare = smooth(B.stare, B.stare + .45, S), jaw = stare * smooth(B.stare + .5, B.burn, S);
      // it puts its face down beside yours, and has all the time in the world; then it finds the lens
      it.look.head = lean; it.look.square = .85 * stare; it.look.tilt = -.24 * lean; seen.copy(stage.wagon.localToWorld(p.set(SEAT.x, 2.28, 1.24))).lerp(film.eye.position, stare); it.to({ hips: [0, 0, 0, lerp(.12, .30, lean), 0, 0], spine: [lerp(.52, .80, lean), 0, .05], head: [lerp(.34, .05, lean), 0, .06], jaw: [.10 * lean + 1.75 * jaw] }, jaw > 0 ? 5 : 2.2, .9, ["hips", "spine", "head", "jaw"]);
      beyond(lerp(SEAT.x, -.135, lean), 1.30, lerp(lerp(.52, .34, near), -.03, lean), lerp(2.60, 2.315, lean) + .02 * Math.sin(t * 1.3) * (1 - stare), it.face ??= V()); it.root.rotation.y = toLens(it.face); s.face(it, wagon.localToWorld(p.copy(it.face)));
      const c = stage.camera; c.getWorldDirection(way); way.y *= .3; way.normalize(); side.crossVectors(way, UP).normalize(); const u = smooth(B.hands, B.lean + .2, S), shut = smooth(B.stare, B.burn, S);
      for (const [arm, k] of [["armL", -1], ["armR", 1]]) { q.copy(c.position).addScaledVector(side, k * lerp(.42, .215 - .035 * shut, u)).addScaledVector(way, lerp(-.30, .10 + .03 * shut, u)); q.y += lerp(-.30, -.02, u) + .012 * Math.sin(t * 2.1 + k) - (k < 0 ? .30 * lean : 0); s.reach(it, arm, q, [.55, -.35 + .06 * Math.sin(t * 1.7 + k), 0, 0, lerp(.75, .22, u) + .08 * Math.sin(t * 2.3 + k * 2), .55, .15], 3.4, .9); }
    }
    // either side of your head, from behind it: at the very edge of what you can see, however wide you look
    if (S > B.felt && S < B.dark + .2) for (const e of edges) {
      const k = e.shoulder.x * BIG > SEAT.x ? 1 : -1, u = smooth(0, 1.9, S - B.felt - (k > 0 ? .4 : 0)), shut = smooth(B.stare, B.burn + .3, S), { yaw, pitch } = stage.looking, half = Math.atan(Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2)) * stage.camera.aspect), a = half * (lerp(1.45, .70, u) - .16 * shut), far = .60; way.set(-Math.sin(yaw), Math.tan(pitch), -Math.cos(yaw)).normalize(); side.set(Math.cos(yaw), 0, -Math.sin(yaw)); if (!e.on) e.show(true);
      e.goal.along.copy(side).multiplyScalar(-k * .90).addScaledVector(way, .16 - .30 * shut).addScaledVector(UP, .30 + .10 * k).normalize(); e.goal.across.copy(UP).addScaledVector(side, k * .30).addScaledVector(way, .22).normalize(); e.goal.grip = shut > .5 ? grips[1] : grips[0]; e.stiff = 3; e.wild = .5;
      e.goal.at.copy(stage.body.eye).addScaledVector(way, Math.cos(a) * far).addScaledVector(side, k * Math.sin(a) * far).addScaledVector(UP, lerp(-.20, -.030 + .025 * k, u)).addScaledVector(e.goal.along, -.225).divideScalar(BIG);
    } else if (S >= B.dark + .2) for (const e of edges) e.show(false);
    if (s.on("shown", B.felt)) { s.say("sleeve", { at: s.beside(.42, 2.2, 1.35), gain: .9 }); s.hold(3.4); } if (s.on("shown", B.lean + .55)) s.say("whisper-turn", { at: s.beside(-.12, 2.33, 1.36), gain: 1.15 });
    if (s.on("shown", B.stare)) { s.say("riser", { gain: .9 }); s.say("neck", { at: s.beside(-.1, 2.35, 1.4), gain: .8 }); }
    if (s.on("shown", B.burn - .1)) s.say("film-burn", { at: s.at(set.projector.x, 1.4, set.projector.z), gain: 1.2 });
    // the film is gone, and every other light with it
    if (s.first("dark", over)) { it.show(false); s.out([L.altar, L.wash, L.side, L.flood, L.arc, L.ring, s.head, s.candle], B.light - B.dark); s.torch(0, B.light - B.dark - .1); set.lit.value = 0; for (const c of set.ring) c.high = 0; s.say("gulp", { own: true }); }
    if (over && S < B.face) s.hush(1);
    if (s.on("shown", B.call)) s.say("whisper-look", { at: s.beside(.46, 2.32, 1.30), gain: 1.2 });
    // it is not on the sheet
    if (S > B.round && S < B.gone + .5) {
      // always so far from your own eyes, however you throw yourself back
      const v = S - B.face, far = lerp(lerp(.95, .43, smooth(0, .15, v)), .32, smooth(.42, .56, v)), at = wagon.localToWorld(q.set(.93, .03, -.37).multiplyScalar(v < 0 ? .65 : far).add(stage.body.eye)); if (v < B.gone - B.face) { s.look(p.copy(at).setY(at.y - .035 * smooth(.2, .5, v)), 1, v < 0 ? 1.25 : 4, 1); if (v > 0) s.zoom(24 * smooth(.30, .56, v)); }
      if (s.first("near", v > -.5)) { s.unseen(it, false); seen.copy(stage.camera.position); it.look.head = 1; it.look.square = 1; it.look.tilt = .2; it.set(posed(POSE.lunge, { hips: [0, 0, 0, .3, 0, 0], spine: [.55, 0, 0], jaw: [.3], ...both(.10, -.95, .10, .2, 0, .4, .2, .2) })); s.aboard(it); it.root.position.set(1.5, .8, .9); it.settle(); }
      if (s.first("face", v > 0)) { it.show(true); it.to({ jaw: [1.95] }, 6, .6, ["jaw"]); s.strike(() => wagon.localToWorld(V(-.10, .22, .02).add(stage.body.eye)), cold, 3, .85, .6); s.fright(1, { at: at.clone(), left: false, burn: .6 }); s.say("wraith", { at: s.beside(.6, 2.3, 1.1), gain: 1.35 }); s.say("stab", {}); s.mine("scream", 1); s.partner("scream", .25); s.jerk(.8); }
      if (v > -.45 && S < B.gone) { seen.copy(stage.camera.position); wagon.worldToLocal(p.copy(at)); it.root.rotation.y = Math.atan2(stage.body.eye.x - p.x, stage.body.eye.z - p.z); at.y += .010 * Math.sin(t * 61); s.face(it, at); }
      if (s.first("off", S >= B.gone)) { it.show(false); s.say("whoosh", { at: s.beside(1.4, 2.6, .8) }); }
    }
    if (s.first("light", S > B.light)) { set.lit.value = 1; L.altar.level = 0; L.altar.fade(.5, 3); L.flood.level = 0; s.mine("whimper"); } if (s.on("light", .9)) s.partner("dont-let-go");
  };
  // Without the fright: it stands in the lane, a long way back, and when you look again it does not.
  function mild(S) {
    if (s.first("rise", S > B.rise)) { it.set(risen); s.aboard(it); it.show(true); } if (S > B.rise && S < B.back) { beyond(-.28, 1.36, 3.0, .92, it.root.position); it.root.rotation.y = toLens(it.root.position); }
    if (s.first("away", S > B.back)) it.show(false); if (s.on("away", .8)) s.partner("dont-let-go");
  }
}

// ---- 6. The prison bus ------------------------------------------------------------------------------------------
// Seconds since the tube in the bus first failed.
export const CROWD = Object.freeze({ back: .8, second: 3.4, empty: 4.3, dark: 6.3, left: 6.6, behind: 7.5, right: 8.4, three: 9.3, more: 10.6, torch: 11.9, grab: 13.3, slip: 15.3, look: 16.4, gone: 18.0, slam: 18.5 });
function bus(s) {
  const { set, stage } = s, { wagon } = stage, C = CROWD, L = set.light, men = [0, 1, 2].map((i) => s.actor("convict", i ? `${i}` : "")), all = [L.beacon, L.beacon2, L.tube, L.head, L.cold, L.hatch, ...set.flares.map((f) => f.lamp), s.head, s.candle], v = V(), q = V(), face = V(), W = set.windows;
  const lane = s.lamp({ colour: [1.5, .16, .08], level: 0, reach: 16 }), wash = s.lamp({ colour: [.8, 1.05, .95], level: 0, reach: 9 }), own = men.map((m) => m.mesh.material.uniforms.uTint.value), was = own.map((c) => c.clone()); s.undo(() => own.forEach((c, i) => c.copy(was[i])));
  const seat = (m, z) => { set.body.add(m.root); m.root.position.set(.76, .52, z); m.root.rotation.set(0, PI / 2, 0); }, AT = [W[4], W[2], W[1]], NEAR = [W[6], W[5], W[4]];
  const wait = posed(POSE.climb, { hips: [0, 0, 0, .04, 0, 0], spine: [.06, 0, 0], head: [.02, 0, 0], jaw: [0], armL: [.12, .22, .95, .2, .5, 0, 0, 1.1, .05, .7], armR: [.12, .26, .95, .2, .5, 0, 0, 1.1, .05, .7] }), press = posed(POSE.climb, { hips: [0, 0, .12, .10, 0, 0], spine: [.12, 0, 0], head: [-.05, 0, .28], jaw: [.9], armL: [.34, .5, .9, .2, -1.1, 0, 0, .05, .6, 0], armR: [.62, .02, .8, .2, -1.1, 0, 0, .05, .6, 0] });
  men.forEach((m, i) => { seat(m, AT[i]); m.set(wait); m.look.at = stage.camera.position; m.look.head = 1; m.look.reach = 1.5; m.look.square = 0; m.look.tilt = 0; m.show(true); });
  // hands along the rails: three on the left, then as many again on the right
  const HANDS = [[-1, -1.25], [-1, -.72], [-1, -.12], [1, -1.05], [1, -.42], [1, .12], [1, .46], [-1, .34]], hands = HANDS.map(([side, z], i) => s.arm({ parent: wagon, shoulder: V(side * 1.72, 1.36, z + .12), side: i % 2 ? side : -side, build: i % 3 === 1 ? "f" : "m", skin: i })), up = HANDS.map(() => 0);
  const grip = (want, dt) => hands.forEach((h, i) => { const [side, z] = HANDS[i], on = want(i, side) ? 1 : 0; if (on && !h.on) h.show(true); up[i] += (on - up[i]) * (1 - Math.exp(-dt * (on ? 16 : 5))); if (!on && up[i] < .03 && h.on) h.show(false); h.goal.at.set(side * lerp(1.5, 1.20, up[i]), lerp(1.30, 1.725, up[i]), z); h.goal.along.set(-side, -.22, .1 * Math.sin(i * 3)).normalize(); h.goal.across.set(0, .1, i % 2 ? 1 : -1).normalize(); h.goal.grip = GRIPS.claw; h.wild = .7; });
  const glow = (v) => { set.red.value = v; for (const f of set.flares) f.flame.level = v; }, feet = (x, z) => { const at = () => s.beside(x, .3, z); for (let i = 0; i < 4; i++) s.say("barefoot", { at: at(), wait: i * .19, gain: 1.2 }); s.say("chains", { at: at(), gain: .6 }); };
  return (d, dt, t) => {
    const a = t * 2.5, r = 9; L.beacon.look.set(-6.35 + Math.cos(a) * r, 1.2, -2.5 + Math.sin(a) * r); L.beacon2.look.set(-6.35 - Math.cos(a) * r, 1.2, -2.5 - Math.sin(a) * r); L.cold.level = 1.7;
    const H = s.since("tube"); s.dread(.4 + .2 * smooth(-10, -7, d) + .25 * smooth(C.dark, C.three, H) * (H < C.look ? 1 : 0)); if (H < C.dark) s.bed("moans", .28 * smooth(-14, -9, d), { at: s.at(-6, 2, 0) });
    // They are not shouting. They stand at the bars, and their heads turn as you go by.
    if (d > -13.6 && H < C.empty) { s.look(s.at(-5.3, 2.05, H > C.back ? 2.7 : .9), .95 * smooth(-13.6, -11.5, d), .7); s.zoom(44 * smooth(-12.8, -9.8, d)); } if (H < C.dark) L.tube.level = 3.4; wash.at.copy(s.at(-3.5, 2.0, H > C.back ? 2.7 : .6)); wash.level = H < 0 ? 1.1 * smooth(-12, -10, d) : H > C.back && H < C.second ? 1.6 : 0; if (s.first("see", d > -11.4)) s.partner("keep-light");
    if (s.first("tube", d > -8.8)) { s.out(all, C.back); s.torch(.05, C.back); s.say("buzz", { at: s.at(-5, 2.5, 1) }); s.hold(1); } if (H < 0) return;
    if (s.on("tube", .4)) men.forEach((m, i) => { seat(m, NEAR[i]); m.set(press); }); if (s.on("tube", C.back)) { s.say("palms", { at: s.at(-5.1, 1.9, 3), gain: 1.3 }); s.say("fists", { at: s.at(-5.1, 1.9, 2.4), gain: .8 }); s.fright(.35, { at: s.at(-5.1, 1.9, 3), left: false }); s.mine("gasp", .7); }
    if (H > C.back && H < C.second) men.forEach((m, i) => m.to({ head: [-.05, 0, .28 + .5 * smooth(1, 3, H) * (i % 2 ? -1 : 1)], jaw: [.9 + .3 * Math.sin(t * 2 + i)] }, 2, 1, ["head", "jaw"]));
    // and then nobody is
    if (s.on("tube", C.second)) { s.out(all, C.empty - C.second); s.torch(.05, C.empty - C.second); s.say("buzz", { at: s.at(-5, 2.5, 1) }); s.hold(1.1); } if (s.on("tube", C.second + .3)) { men.forEach((m) => m.show(false)); s.say("bus-door", { at: s.at(-6, 1.6, 4.6) }); s.say("creak", { at: s.at(-6, 1.6, 4.6), wait: .5 }); s.say("chains", { at: s.at(-6, .4, 5), gain: .8, wait: .5 }); }
    const o = H - C.second - .3, open = o < 0 ? 0 : 1 - Math.exp(-o * 3); for (const k of set.doors) k.leaf.rotation.y = k.side * (2.0 * open + .12 * Math.sin(o * 3) * Math.exp(-Math.max(0, o) * .8)) * (H < C.slam ? 1 : 1 - smooth(C.slam, C.slam + .15, H)); if (s.on("tube", C.empty)) { L.hatch.fade(1, .1); L.tube.fade(.5, .1); }
    if (H > C.empty && H < C.dark) { s.look(s.at(-6, 1.5, 4.6), 1, 1.6, .3); s.zoom(22); }
    if (s.gentle) { if (s.on("tube", C.empty + 1.2)) s.partner("go"); return; }
    if (!s.bought("bus-breakout")) { caged(H); return; }
    // everything goes out, and you can hear how many they are
    if (s.on("tube", C.dark)) { s.out(all, C.torch - C.dark); s.torch(0, C.three - C.dark); s.say("click", {}); s.say("engine-die", { at: s.driver(), gain: .3 }); s.partner("gasp", .3); } const black = H > C.dark && H < C.torch; if (black) s.hush(.9); glow(black || (H < C.back) || (H > C.second && H < C.empty) ? 0 : 1);
    if (s.on("tube", C.left)) feet(-2.4, -.6); if (s.on("tube", C.behind)) { feet(-.6, 3.6); s.partner("go"); } if (s.on("tube", C.right)) { feet(2.3, 1.2); s.jerk(.35); s.say("creak", { at: s.beside(1.2, 1.2, .4) }); }
    if (H > C.dark && H < C.three) s.look(H < C.behind ? s.beside(-2.2, 1.6, -.6) : H < C.right ? s.beside(-1.6, 1.8, 3) : s.beside(-1.2, 1.74, -.5), .9, 2);
    grip((i, side) => (H > C.three - .4 && H < C.torch - .5 && side < 0 && i < 3) || (H > C.more - .6 && H < C.torch - .4) || (H > C.grab - .15 && H < C.slip + i * .07), dt);
    if (s.on("tube", C.three)) { s.torch(0, C.torch - C.three); s.say("slap", {}); s.strike(() => s.beside(-.35, 2.35, -.35), [1, .82, .6], 1.9, .12, .42); s.say("claws", { at: s.beside(-1.2, 1.7, -.5) }); s.mine("whimper"); s.hold(1); } if (H > C.three && H < C.more - .5) (s.look(s.beside(-1.2, 1.74, -.7), 1, 3), s.zoom(16));
    // on both sides; and a head behind the rail
    const him = men[0]; if (s.on("tube", C.more - .5)) { s.aboard(him); own[0].copy(was[0]).multiplyScalar(.55); him.set(posed(POSE.stoop, { spine: [.2, 0, 0], head: [-.2, 0, .3], jaw: [.2] })); him.settle(); him.look.square = .6; him.look.tilt = .3; him.root.rotation.y = -1.2; him.show(true); }
    if (H > C.more - .5 && H < C.more + .5) { s.face(him, s.beside(1.42, 1.96, .10, v)); s.look(s.beside(1.3, 1.92, .05), 1, 3.4); s.zoom(18); }
    if (s.on("tube", C.more)) { s.say("slap", {}); s.strike(() => s.beside(.55, 2.4, .5), [1, .82, .6], 1.7, .12, .45); s.say("neck", { at: s.beside(1.4, 1.9, .1) }); s.fright(.35, { act: null }); s.hold(1.2); } if (s.on("tube", C.more + .6)) him.show(false);
    // the torch comes back: nobody. An empty wagon, and quiet
    if (s.on("tube", C.torch)) { s.say("click", {}); s.mine("relief", .6); L.tube.level = 0; L.hatch.level = 0; } if (H > C.torch && H < C.grab) { s.hush(.8); s.look(s.beside(-.1, 1.8, -2.4), .8, 1.4); if (H > C.grab - .5) s.stare(.6); }
    if (s.on("tube", C.grab - .2)) { him.set(posed(POSE.over, { jaw: [.4] })); him.settle(); him.look.square = .9; him.look.tilt = .25; him.show(true); own[0].copy(was[0]).multiplyScalar(.6); }
    if (H > C.grab - .2 && H < C.slip + .7) {
      const k = 1 - Math.exp(-Math.max(0, H - C.grab) * 11), near = k * .72 + .14 * smooth(C.grab + .6, C.grab + .75, H) + .14 * smooth(C.grab + 1.15, C.grab + 1.3, H), off = smooth(C.slip, C.slip + .6, H), eye = stage.body.eye; face.set(lerp(1.35, eye.x + .34, near), lerp(1.75, eye.y - .01, near), lerp(.75, eye.z - .22, near)); face.x += 1.1 * off; face.y -= 1.5 * off; face.z += .5 * off;
      him.root.rotation.y = Math.atan2(eye.x - face.x, eye.z - face.z); s.face(him, wagon.localToWorld(q.copy(face))); if (H > C.grab) { s.look(wagon.localToWorld(q.copy(face)), 1, 4, 1); s.zoom(26 * (1 - off)); }
    }
    if (s.on("tube", C.grab)) { him.to({ jaw: [1.7], armL: [.1, .5, .9, .5, -.6, 0, 0, .5, .5, .2], armR: [.3, .6, .8, .5, -.6, 0, 0, .5, .5, .2] }, 7, .6); s.say("snarl", { at: s.beside(.6, 2.2, 1), gain: 1.4 }); s.say("shriek", { at: s.beside(.6, 2.2, 1), gain: 1 }); s.say("stab", {}); s.say("grab", { at: s.beside(1.2, 1.7, .6) }); s.strike(() => s.beside(-.12, 2.44, 1.38), [1, .72, .5], .55, .3, C.slip - C.grab); s.fright(1, { at: s.beside(.7, 2.3, .9), left: false, burn: .3 }); s.mine("scream"); s.partner("scream", .2); }
    if (s.on("tube", C.grab + .7)) s.say("roar", { at: s.beside(.6, 2.2, 1), gain: .9 }); if (s.on("tube", C.grab + 1.2)) { s.act("pulled", { at: V(.9, 1.95, .7) }); s.say("sleeve", {}); } if (s.on("tube", C.slip)) { s.say("claws", { at: s.beside(1.2, 1.7, .5), gain: 1.2 }); s.say("hit", { at: s.beside(1.8, .3, 1.4), wait: .5 }); s.jerk(.5); s.mine("whimper", .7); } if (s.on("tube", C.slip + .7)) him.show(false);
    // the last you see of them
    if (s.on("tube", C.look - .4)) { men.forEach((m, i) => { const at = s.beside([-.7, .55, 1.5][i], 0, [4.6, 3.9, 5.2][i]); stage.wood.add(m.root); m.root.rotation.set(0, 0, 0); at.y = stage.lane.height(at.x, at.z); m.root.position.copy(at); m.root.rotation.y = s.towards(at); own[i].copy(was[i]).multiplyScalar(.7); m.set(posed(POSE.stoop, { spine: [.1, 0, 0], head: [-.05, 0, .3 * (i - 1)], jaw: [0] })); m.settle(); m.look.square = 0; m.show(true); }); lane.at.copy(s.beside(-1.4, 2.8, 3.0)); lane.level = 5; }
    if (H > C.look - .4 && H < C.slam + .4) { s.look(s.beside(.3, 1.45, 4.5), 1, 2.6, .7); s.zoom(24 * smooth(C.look, C.look + .8, H)); men.forEach((m) => { m.root.rotation.y = s.towards(m.root.position); }); }
    if (s.on("tube", C.gone)) { s.out(all, .45); s.torch(0, .45); lane.level = 0; men.forEach((m) => m.show(false)); s.say("click", {}); } if (s.on("tube", C.slam)) { s.say("bus-door", { at: s.at(-6, 1.6, 4.6), gain: 1.4 }); L.beacon.fade(0, .4); L.beacon2.fade(0, .4); s.fright(.2, { act: null }); } if (s.on("tube", C.slam + .9)) s.partner("dont-let-go");
  };
  // Until the breakout has been paid for the bars hold: you hear feet, and when there is light again they are all at the windows beside you, reaching.
  function caged(H) {
    const dark = C.dark - .7, hit = dark + 1.7, end = hit + 2.7, e = H - hit; if (s.on("tube", dark)) { s.out(all, 1.7); s.torch(0, 1.7); s.say("click", {}); s.partner("gasp", .3); } if (H > dark && H < hit) { s.hush(.9); s.look(s.at(-5.3, 1.9, -2.6), .9, 2.2); s.zoom(24); } glow((H > dark && H < hit) || H < C.back || (H > C.second && H < C.empty) ? 0 : 1); if (s.on("tube", dark + .3)) feet(-2.6, -.4); if (s.on("tube", dark + 1.1)) s.say("creak", { at: s.at(-5, 1.6, .4), gain: .8 });
    if (s.on("tube", hit - .3)) men.forEach((m, i) => { seat(m, W[[2, 1, 0][i]]); m.root.position.x = .84; m.set(posed(POSE.lunge, { hips: [0, 0, 0, .12, 0, 0], spine: [.14, 0, 0], head: [-.05, 0, .3 * (i - 1)], jaw: [1.2] })); m.settle(); m.look.square = .5; m.show(true); });
    if (s.on("tube", hit)) { s.say("fists", { at: s.at(-5.1, 1.9, -.4), gain: 1.5 }); s.say("palms", { at: s.at(-5.1, 1.9, -1.6), gain: 1.4 }); s.say("roar", { at: s.at(-5.1, 1.9, -1), gain: 1.1 }); s.say("chains", { at: s.at(-5.1, 1.6, .5) }); s.strike(() => s.at(-3.9, 2.2, -2.0), [1, .55, .34], 3.4, end - hit, .4); s.fright(.9, { at: s.at(-5, 1.9, -1), left: false }); s.mine("scream", .8); s.partner("scream", .2); s.jerk(.5); }
    if (e > 0 && H < end) { s.look(s.at(-5.2, 1.95, -1.9), 1, 3.4, .8); s.zoom(40); set.rig.rotation.z = .035 * Math.sin(e * 23) * Math.exp(-(e % 1.3) * 3); men.forEach((m, i) => { m.root.position.x = .84 + .10 * Math.max(0, Math.sin(e * 7 + i * 2.1)); m.to({ jaw: [1.1 + .7 * Math.sin(e * 9 + i * 2)], armL: [.1, .2 + .3 * Math.sin(e * 8 + i), .95, .5, -.7, 0, 0, .4, .6, .2], armR: [.18, .32 + .3 * Math.sin(e * 9 + i * 2 + 1), .9, .5, -.6, 0, 0, .4, .6, .2] }, 9, .7, ["jaw", "armL", "armR"]); }); } if (s.on("tube", hit + 1.3)) s.say("fists", { at: s.at(-5.1, 1.9, -1), gain: 1.2 });
    if (s.on("tube", end)) { s.out(all, .6); s.say("buzz", { at: s.at(-5, 2.5, 1) }); set.rig.rotation.z = 0; } if (s.on("tube", end + .3)) men.forEach((m) => m.show(false)); if (s.on("tube", end + 1.2)) s.partner("dont-let-go");
  }
}

// ---- 7. The forgotten graveyard -------------------------------------------------------------------------------------
// Seconds since he stopped digging. `down`: you are in it; `up`: you are not.
export const BURIED = Object.freeze({ turn: .5, dark: 1.9, down: 2.8, first: 4.1, second: 6.0, lean: 7.0, third: 8.3, up: 8.9, light: 9.6, sat: 9.9, dark2: 11.7, near: 12.2, dark3: 13.3, face: 13.9, gone: 15.4, end: 16.4 });
function graveyard(s) {
  const { set, stage } = s, { wagon } = stage, B = BURIED, L = Object.values(set.light), O = set.open, arms = set.hands.map(([x, z], i) => s.arm({ parent: set.group, shoulder: V(x, s.under(x, z) - .52, z), side: i % 2 ? 1 : -1, skin: i, build: i % 2 ? "f" : "m", size: 1.1 })), up = set.hands.map(() => 0), it = s.actor("hood"), tone = it.mesh.material.uniforms.uTint.value, own = tone.clone(), eye = V(), aim = V(), face = V(), q = V(), R = V(), H2 = V(), way = V(), Y = V(0, 1, 0), moon = s.lamp({ colour: [.55, .8, 1.05], level: 0, reach: 9 }), dream = { at: V(), yaw: 0, pitch: 1.1, roll: 0 };
  stage.wood.add(set.spade); s.undo(() => { tone.copy(own); stage.wood.remove(set.spade); set.spade.visible = false; set.pit.visible = false; stage.dream = null; });
  s.late(() => { set.spade.visible = it.mesh.visible && !s.has("bare"); if (!set.spade.visible) return; it.spot("hand_r", R); it.spot("hand_l", H2); way.copy(R).sub(H2).normalize(); set.spade.quaternion.setFromUnitVectors(Y, way); set.spade.position.copy(R).addScaledVector(way, -1.22); });
  const seen = (p) => { stage.camera.getWorldDirection(aim); eye.copy(p).sub(stage.camera.position); return eye.angleTo(aim) < .72 && stage.power.torch > .3; };
  const dig = (u) => { const push = smooth(0, .3, u) * (1 - smooth(.42, .6, u)), toss = smooth(.5, .68, u) * (1 - smooth(.8, 1, u)); return posed(POSE.stoop, { hips: [0, -.06 - .1 * push, 0, .22 + .26 * push - .12 * toss, 0, 0], spine: [.42 + .3 * push - .3 * toss, .5 * toss, 0], head: [.25, 0, .05], jaw: [0], armR: [.16, -.42 + .1 * toss, .52 - .1 * push, .4, .2, 0, 0, 1.1, 0, .7], armL: [-.05, -.80 + .42 * toss, .66 + .06 * push, .3, .2, 0, 0, 1.1, 0, .7] }); };
  s.stand(it, O.x - .15, .02, O.z - .72, PI - .55); tone.copy(own).multiplyScalar(.7); it.look.at = stage.camera.position; it.look.head = 0; it.look.square = 0; it.look.tilt = 0; it.set(dig(0)); it.show(true); let turn = 0, beat = 0;
  // soil, off the spade and on to your face
  const pour = (u) => set.clods.forEach((m, i) => { const a = i * 2.4, r = .05 + .28 * ((i * 13) % 17) / 17, k = clamp(u * 1.25 - .25 * ((i * 5) % 7) / 7); m.visible = u > 0 && u < 1 && k > 0; m.position.set(Math.cos(a) * r * (1 - .35 * k), lerp(2.1, .5, k * k), lerp(-.85, .5, k) + Math.sin(a) * r); m.rotation.set(a + u * 5, u * 7, a); });
  return (d, dt, t) => {
    const H = s.since("stops"), under = !s.gentle && H > B.down && H < B.up; s.dread(.44 + .3 * smooth(-6, 0, d) * (H < B.end ? 1 : 0)); s.bed("whispers", .4 * smooth(-10, -5, d) * (H < 0 ? 1 : 0)); if (s.first("gates", d > -15.6)) s.say("gate", { at: s.at(0, 1.6, 8.2), gain: 1.1 }); const o = s.since("gates") < 0 ? 0 : smooth(0, 4, s.since("gates")); for (const k of set.leaves) k.leaf.rotation.y = -k.side * (1.75 * o + .03 * Math.sin(t * .9)); set.door.rotation.y = PI / 2 + .35;
    // somebody is digging, a long way off, and does not look up
    if (H < 0) { turn += dt / 2.6; it.to(dig(turn % 1), 3.4, .8); if (Math.floor(turn) !== beat) { beat = Math.floor(turn); s.say("spade", { at: s.at(O.x, .4, O.z), gain: .9, wait: .3 }); } }
    if (d > -13.5 && d < -6.4) { s.look(s.at(O.x + .3, 1.3, O.z), .9 * smooth(-13.5, -12, d), .6); s.zoom(38 * smooth(-12.6, -9, d)); } if (s.first("who", d > -9.6)) s.partner("whos-that");
    // the stones: read them
    for (const [id, from, to, x, z] of [["next", -6.4, -4.4, -3.35, 1], ["soon", -4.4, -2.9, 3.2, .6], ["you", -2.9, 1.5, -3.75, -2.75]]) if (d > from && d < to && H < 0) { s.look(s.at(x, .82, z), 1, 1.05, .3); s.zoom(id === "you" ? 40 : 30); if (s.first(id)) s.say("bowed", { gain: id === "you" ? .7 : .3 }); }
    arms.forEach((a, i) => { const [x, z] = set.hands[i], ahead = -z - d, want = !s.gentle && ahead < 4.6 && ahead > -3 && H < 0 ? 1 : 0; if (want && s.first(`hand${i}`)) { a.show(true); s.say("soil", { at: s.at(x, .1, z), gain: .8 }); } up[i] += (want - up[i]) * (1 - Math.exp(-dt * 2.4)); if (!a.on) return; if (!want && up[i] < .02) { a.show(false); return; } const y = s.under(x, z), w = Math.sin(t * 2.7 + i * 2); a.shoulder.set(x / 1.1, (y - .56) / 1.1, z / 1.1); a.goal.at.set((x + .1 * w) / 1.1, (y - .42 + .56 * up[i] + .05 * w) / 1.1, (z + .1 * Math.cos(t * 2.1 + i)) / 1.1); a.goal.along.set(.35 * w - .3 * Math.sign(x), 1, .4 * Math.sin(t * 1.9 + i)).normalize(); a.goal.across.set(1, 0, .3).normalize(); a.goal.grip = Math.sin(t * 3 + i * 1.4) > 0 ? GRIPS.claw : GRIPS.splay; });
    // the statues have not moved. Every time you look, they have not moved.
    set.statues.forEach((g, i) => { const w = g.hold.getWorldPosition(V()); if (!seen(w) && Math.hypot(w.x - stage.camera.position.x, w.z - stage.camera.position.z) < 13 && H < B.dark) { const y = s.towards(w) - set.group.rotation.y, by = Math.atan2(Math.sin(y - g.hold.rotation.y), Math.cos(y - g.hold.rotation.y)); if (Math.abs(by) > .05) { g.hold.rotation.y += Math.sign(by) * Math.min(Math.abs(by), dt * 1.4); if (s.first(`turn${i}`)) s.say("slab", { at: w, gain: .6 }); } } });
    if (s.first("stops", d > -1.5)) { s.hush(1); s.hold(2.4); } if (H < 0) return;
    // he has heard you
    if (H < B.dark) { s.hush(1); it.to(posed(dig(0), { head: [0, .9 * smooth(.2, B.dark, H), .1], spine: [.34, .3 * smooth(.2, B.dark, H), 0] }), 1.6, 1); it.look.head = smooth(B.turn, B.dark - .2, H); it.look.reach = 2.2; s.look(s.eyes(it), 1, 1.8, .5); s.zoom(44); } if (s.on("stops", B.turn)) s.say("neck", { at: s.eyes(it) });
    if (s.gentle) { if (s.on("stops", B.dark)) { s.out(L, 1.1); s.torch(0, 1); s.say("click", {}); s.partner("dont-let-go", .5); } if (s.on("stops", B.dark + .5)) it.show(false); return; }
    if (s.on("stops", B.dark)) { s.out(L, B.light - B.dark); s.out([s.head, s.candle], B.light - B.dark); s.torch(0, B.light - B.dark); s.say("thud", { gain: 1.3 }); s.fright(.5, { act: null }); stage.nerves.shut(B.down - B.dark + .1); s.say("gulp", { own: true }); s.partner("gasp", .1); }
    // ---- under
    if (s.on("stops", B.down)) { set.pit.visible = true; stage.dream = dream; stage.wood.add(it.root); it.set(posed(POSE.stoop, { spine: [.3, 0, 0], head: [.35, 0, .1] })); it.look.head = .9; it.look.square = .5; tone.copy(own).multiplyScalar(.8); it.show(true); it.settle(); moon.level = 6; }
    if (under) {
      const D = H - B.down, P = set.pit; P.updateWorldMatrix(true, false); const turnY = Math.atan2(P.matrixWorld.elements[8], P.matrixWorld.elements[10]), put = (x, y, z, to) => P.localToWorld(to.set(x, y, z)); s.hush(1); s.dread(.95);
      const heave = .012 * Math.sin(t * 5.2); put(.02, .24 + heave, .72, dream.at); dream.yaw = turnY + .05 * Math.sin(D * 1.3); s.zoom(20 + 12 * smooth(B.lean, B.third, H)); dream.pitch = lerp(1.3, .92, smooth(.2, 1.4, D)) + .02 * Math.sin(t * 2.1); dream.roll = .06 * Math.sin(D * .9); put(.5, 2.7, -.1, moon.at);
      const lean = smooth(B.lean, B.third - .3, H), hit = [B.first, B.second, B.third]; put(.06, 1.72 - .12 * lean, -1.24 + .12 * lean, it.root.position); it.root.rotation.y = turnY; let u = 0; for (const h of hit) { const w = (H - h + .62) / .62; if (w > 0 && w < 1) u = w; } pour(u);
      const c = hit.reduce((m, h) => Math.max(m, smooth(h - 1.4, h - .75, H) * (1 - smooth(h - .6, h - .3, H))), 0); it.to(posed(POSE.stoop, { hips: [0, -.1 * lean, 0, .18 + .3 * lean, 0, 0], spine: [.35 + .3 * lean - .2 * c, .35 * c, 0], head: [.3, 0, .1 + .4 * lean], jaw: [.1 + .7 * lean], armR: [.2, -.35 + .3 * c, .55, .4, .2, 0, 0, 1.1, 0, .7], armL: [0, -.72 + .5 * c, .62, .3, .2, 0, 0, 1.1, 0, .7] }), 4, .8);
      hit.forEach((h, i) => { if (s.on("stops", h - .7)) s.say("spade", { gain: .6 }); if (s.on("stops", h)) { s.say("earth-fall", { own: true, gain: 1.3 }); s.fright(.3 + .1 * i, { act: null }); stage.nerves.shut(i === 2 ? B.up - B.third + .7 : .55); if (i < 2) s.mine(i ? "yelp" : "gasp"); } });
    }
    // ---- and up again. There is soil on your hands
    if (s.on("stops", B.up)) { stage.dream = null; set.pit.visible = false; pour(0); moon.level = 0; it.show(false); }
    if (s.on("stops", B.light)) { s.say("click", {}); s.mine("scream", .5); s.act("see"); stage.nerves.panic = 1; }
    const him = (x, z, k) => { s.aboard(it); it.root.position.set(x, .985, z); it.root.rotation.y = Math.atan2(.13 - x, 1.32 - z); it.set(posed(POSE.stoop, { hips: [0, -.12, 0, .1 + .2 * k, 0, 0], spine: [.3 + .2 * k, 0, 0], head: [-.05, 0, .15 + .3 * k], jaw: [.2 + .6 * k] })); it.look.head = 1; it.look.square = .7; it.look.tilt = .1 + .3 * k; tone.copy(own).multiplyScalar(.45); it.settle(); it.show(true); };
    if (H > B.light && H < B.sat + .9) s.look(s.beside(.1, 1.7, .6), 1, 2.4, .4);
    if (s.on("stops", B.light - .1)) him(-.1, -1.35, 0); if (H > B.sat + .9 && H < B.face - .1) { s.look(s.eyes(it), 1, 1.6, .6); s.zoom(14); } if (s.on("stops", B.sat + 1.0)) { s.say("strings", { gain: .6 }); s.mine("whimper"); s.hold(2); }
    const blink = (at, to) => { if (s.on("stops", at)) { s.torch(0, to - at); s.out([...L, s.head, s.candle], to - at); s.say("click", {}); } if (s.on("stops", to)) s.say("bowed", { at: s.eyes(it), gain: .8 }); }; blink(B.dark2, B.near); if (s.on("stops", B.dark2 + .2)) him(.02, -.35, .5); blink(B.dark3, B.face);
    if (s.on("stops", B.face - .3)) { him(.13, .3, 1); tone.copy(own).multiplyScalar(1.15); s.first("bare"); it.set(posed(POSE.over, { jaw: [.6] })); it.settle(); it.look.square = .95; it.look.tilt = .3; }
    if (H > B.face - .3 && H < B.gone) { const near = (1 - Math.exp(-Math.max(0, H - B.face) * 12)) * .75 + .25 * smooth(B.face + .7, B.face + .85, H), e = stage.body.eye; face.set(e.x - .03, e.y + .03, lerp(.45, e.z - .36, near)); it.root.rotation.y = 0; s.face(it, wagon.localToWorld(q.copy(face))); s.look(wagon.localToWorld(q.copy(face)), 1, 4, 1); if (H > B.face) s.zoom(24); }
    if (s.on("stops", B.face)) { it.to({ jaw: [1.6] }, 8, .6, ["jaw"]); s.say("wraith", { at: s.eyes(it), gain: 1.3 }); s.say("shriek", { at: s.eyes(it), gain: 1.1 }); s.say("boom", {}); s.say("stab", {}); s.strike(() => s.beside(.3, 2.16, 1.36), [.8, .95, .85], 1.5, .3, B.gone - B.face); s.fright(1, { at: s.eyes(it), left: false, burn: .5 }); s.mine("scream"); s.partner("scream", .15); }
    if (s.on("stops", B.gone)) { s.torch(0, .5); s.out([...L, s.head, s.candle], .5); s.say("whoosh", {}); s.say("click", {}); it.show(false); } if (s.on("stops", B.end)) { s.act("shake"); s.mine("whimper"); s.partner("dont-let-go", 1.2); }
  };
}

// ---- 8. The crooked thicket, and who lives in it ----------------------------------------------------------------------
// Seconds since something came down in the wagon.
export const ABOARD = Object.freeze({ see: .55, ask: 1.0, rise: 2.4, up: 4.1, fail: 4.5, again: 5.5, roar: 6.6, come: 7.3, near: 9.0, face: 9.5, swept: 10.8, behind: 11.2, die: 13.4, end: 14.2 });
function thicket(s) {
  const { set, stage } = s, { wagon } = stage, A = ABOARD, L = set.light, he = s.actor("scarecrow", "saw"), tone = he.mesh.material.uniforms.uTint.value, own = tone.clone(), saw = s.saw(he), v = V(), q = V(), e = V(), all = Object.values(L), key = L.key.level;
  tone.copy(own).multiplyScalar(.24); saw.userData.lie = { at: s.at(set.block.x, set.block.y + .1, set.block.z), turn: set.group.rotation.y + 1.1, shake: 1 }; s.undo(() => { tone.copy(own); saw.userData.lie = null; L.key.level = key; set.hook.rotation.set(0, 0, 0); });
  const hold = { armL: [-.12, -.2, .72, .2, 0, 0, 0, 1.1, 0, .7], armR: [.1, -.34, .5, .2, 0, 0, 0, 1.1, 0, .7] }, high = { armL: [-.05, .62, .62, .2, 0, 0, 0, 1.1, 0, .7], armR: [.12, .5, .3, .2, 0, 0, 0, 1.1, 0, .7] };
  he.look.at = stage.camera.position; he.look.head = 0; he.look.square = 0; he.look.tilt = 0; he.set(posed(POSE.hung)); s.stand(he, .05, 2.72, -2.2, PI + .3); he.show(true);
  return (d, dt, t) => {
    const T = s.since("drop"), sway = .05 * Math.sin(t * 1.1); s.dread(.45 + .4 * smooth(-6, 0, d) * (T < A.end ? 1 : 0));
    set.hung.forEach((h, i) => { h.rotation.set(.06 * Math.sin(t * 1.2 + i), t * (.2 + .1 * (i % 3)) * (i % 2 ? 1 : -1), .05 * Math.sin(t * 1.5 + i * 2)); }); set.dolls.forEach((h, i) => { const w = h.getWorldPosition(v), y = s.towards(w) - set.group.rotation.y; h.rotation.y += Math.atan2(Math.sin(y - h.rotation.y), Math.cos(y - h.rotation.y)) * (1 - Math.exp(-dt * .9)); h.rotation.z = .05 * Math.sin(t * 1.3 + i); });
    // his saw is running, and nobody is holding it
    const lie = saw.userData.lie, dead = s.since("dies"); if (lie) { lie.shake = dead < 0 ? 1 : 1 - smooth(0, 1.4, dead); lie.turn += dt * .12 * lie.shake; } if (dead < 0) s.bed("saw-idle", .85 * smooth(-16, -11, d), { at: lie.at });
    if (d > -13 && dead < 1.6 && T < 0) { s.look(s.at(set.block.x, 1.15, set.block.z), .95 * smooth(-13, -11.5, d), .7); s.zoom(42 * smooth(-12, -9, d)); } if (s.first("hear", d > -9.5)) s.partner("hear"); if (s.first("dies", d > -6.6)) s.say("saw-die", { at: lie.at, gain: 1.1 }); if (dead > .8) L.key.level = key * (1 - .85 * smooth(.8, 2, dead));
    // there is a big one among the little ones
    if (T < 0) { if (dead > .6) s.hush(.9); he.root.position.copy(s.at(.05 + sway * 1.4, 2.72, -2.2)); he.root.rotation.z = sway * .5; set.hook.rotation.z = sway * .6; if (dead > 1.6 && d < -1.5) { s.look(s.eyes(he), 1, .8, .3); s.zoom(12); if (s.first("rope")) s.say("rope", { at: s.at(0, 4.6, -2.2), gain: .9 }); } }
    if (s.gentle) { if (s.first("giggle", d > -1.5)) { s.say("giggle", { at: s.at(2.4, 2, -1) }); s.partner("keep-light", .8); } return; }
    // look over there, a moment
    if (s.first("side", d > -1.5)) { s.say("twig", { at: s.beside(3.2, 1, -.4), gain: 1.3 }); s.say("giggle", { at: s.beside(3.2, 1.4, -.6), wait: .35 }); } if (s.has("side") && T < .1) s.look(s.beside(3.4, 1.5, -.7), 1, 1.8, .5);
    if (s.on("side", 1.55)) { s.first("drop"); s.say("thud", { at: s.beside(0, 1, -.8), gain: 1.5 }); s.say("chains", { at: s.beside(0, 1.2, -.8), gain: .7 }); s.jerk(1); s.torch(0, A.see); s.out([s.head, s.candle], A.see); s.fright(.75, { at: s.beside(0, 1.4, -.8), left: false }); s.mine("yelp"); s.partner("gasp", .1); saw.userData.lie = null; s.aboard(he); he.root.rotation.set(0, 0, 0); he.set(posed(POSE.stoop, { hips: [0, -.62, 0, .5, 0, .06], spine: [.75, .1, .1], head: [.6, 0, .25], jaw: [0], ...hold })); he.root.position.set(-.02, .985, -.95); he.settle(); }
    if (!s.has("drop")) return; set.hook.rotation.z = .35 * Math.sin(T * 2.6) * Math.exp(-T * .2); if (T < A.end) s.hush(T < A.roar ? 1 : .6); const { x: ex, y: ey, z: ez } = stage.body.eye;
    if (T < A.swept) {
      const rise = smooth(A.rise, A.up, T), come = smooth(A.come, A.near, T), lift = come * (1 - smooth(A.face - .3, A.face, T)), pull = Math.max(...[A.fail, A.again, A.roar].map((a) => smooth(a - .12, a, T) * (1 - smooth(a + .05, a + .5, T)))), run = T > A.roar ? 1 : 0, shake = run * .02 * Math.sin(t * 61);
      const arm = (k) => hold[k].map((n, i) => lerp(n, high[k][i], lift)); he.look.head = smooth(A.rise + .5, A.up, T); he.look.square = .5 * come; he.look.tilt = .25 * rise;
      he.to(posed(POSE.stoop, { hips: [0, -.62 * (1 - rise) - .16 * come, 0, .5 - .36 * rise + .1 * come, 0, .06], spine: [.75 - .5 * rise + .2 * pull + shake, .1 - .35 * pull, .1 + shake], head: [.6 - .6 * rise, 0, .25], jaw: [.2 * rise + .8 * come], armL: arm("armL"), armR: arm("armR") }), 9, .85); he.root.position.set(lerp(-.02, .1, come), .985, -.95 + .95 * come); he.root.rotation.y = 0;
      if (T > .2 && T < A.face) { s.look(s.eyes(he, -.06), 1, T < A.see ? 3.4 : 1.7, .6); s.zoom(20 * (1 - come)); }
      if (s.on("drop", A.ask)) s.partner("what-is-that"); if (s.on("drop", A.rise)) { s.say("straw", { at: s.eyes(he), gain: 1.2 }); s.say("board", { at: s.beside(0, 1, -.9) }); s.hold(1.6); } for (const a of [A.fail, A.again]) if (s.on("drop", a)) { s.say("saw-fail", { at: s.eyes(he), gain: 1.2 }); s.jerk(.15); } if (s.on("drop", A.again + .4)) s.mine("whimper");
      if (s.on("drop", A.roar)) { s.say("saw-start", { at: s.eyes(he), gain: 1.4 }); s.fright(.6, { at: s.eyes(he), act: null }); s.partner("go", .5); } if (run) s.bed("saw-idle", 1, { at: s.eyes(he) });
      const cut = (at, x, y, z) => { if (!s.on("drop", at)) return; const p = s.beside(x, y, z); stage.sparks.burst(p, { count: 70, way: V(0, .8, 0), speed: 4, life: 1 }); s.say("saw-rev", { at: p, gain: 1.4 }); s.strike(p, [1, .6, .25], 1.4, .8); s.jerk(.6); s.fright(.6, { at: p, act: "ward" }); }; cut(A.come + .6, 1.1, 2.0, -.5); cut(A.near - .1, -.2, 1.85, .62); if (s.on("drop", A.near)) s.mine("scream");
      if (T > A.face - .25) { const near = smooth(A.face - .25, A.face + .1, T); e.set(ex - .04, ey + .06, lerp(ez - 1.05, ez - .5, near)); s.face(he, wagon.localToWorld(q.copy(e))); he.look.square = .9; s.look(wagon.localToWorld(q.copy(e)), 1, 4, 1); s.zoom(14 * near); if (s.on("drop", A.face)) { he.to({ jaw: [1.4] }, 8, .6, ["jaw"]); s.say("saw-rev", { at: s.eyes(he), gain: 1.6 }); s.say("roar", { at: s.eyes(he), gain: 1.3 }); s.say("stab", {}); s.say("boom", {}); s.strike(() => s.beside(.32, 2.2, 1.34), [1, .72, .42], .9, .3, A.swept - A.face); s.fright(1, { at: s.eyes(he), left: false, burn: .4 }); s.partner("scream", .1); } }
    }
    // a limb, low over the lane, takes him off
    if (s.on("drop", A.swept)) { s.say("tree", { at: s.beside(0, 2.8, 1), gain: 1.5 }); s.say("whump", {}); s.jerk(.8); s.torch(0, A.behind - A.swept); s.out([...all, s.head, s.candle], A.behind - A.swept); stage.nerves.shut(.3); stage.wood.add(he.root); const p = s.beside(.1, 0, 3.6, v); he.root.position.set(p.x, stage.lane.height(p.x, p.z) + .95, p.z); he.root.rotation.set(0, s.towards(p), 0); he.look.head = 1; he.look.square = .3; he.set(posed(POSE.hung)); he.settle(); }
    if (T > A.swept && T < A.die + 1.6) { const w = Math.sin(T * 9) * (1 - smooth(A.die - .6, A.die + .3, T)); he.to(posed(POSE.hung, { head: [.1 + .8 * smooth(A.die - .3, A.die + .6, T), 0, .3 * w], spine: [.2, .3 * w, .1 * w], armL: [.2, .1 + .5 * w, .8, .2, 0, 0, 0, 1.1, 0, .7], armR: [.3, -.2 + .4 * w, .7, .2, 0, 0, 0, 1.1, 0, .7], legL: [0, .2, .3 * w, .6, 0, 0], legR: [0, .2, -.3 * w, .6, 0, 0] }), 12, .7); if (T > A.behind - .2) { s.look(s.eyes(he, -.2), 1, 2.4, .5); s.zoom(16); } if (T < A.die) s.bed("saw-idle", 1, { at: s.eyes(he) }); }
    if (s.on("drop", A.behind)) s.strike(() => s.eyes(he, .3).add(q.set(0, .6, 0)), [1, .74, .46], 1.6, .4, A.die - A.behind + .8); if (s.on("drop", A.die)) { s.say("saw-die", { at: s.eyes(he) }); s.mine("relief", .8); } if (s.on("drop", A.end + 1.6)) he.show(false);
  };
}

// ---- Home again ----------------------------------------------------------------------------------
// The same gate, and its doors are shut. You are back, all of you; and the driver counts.
export const HOME = Object.freeze({ stand: -2.98, ask: .9, count: 3.0, round: 6.6, lamps: 8.6, dark: 10.0, there: 10.75, turn: 12.6, dark2: 15.3, near: 16.2, last: 17.55, black: 17.95, over: 19.6 });
const PERCHED = { hips: [0, -.262, 0, -.08, 0, 0], spine: [.10, 0, 0], head: [.06, 0, .05], jaw: [0], armL: [.24, -.84, .30, .15, 0, 0, 0, .3, .1, .3], armR: [.24, -.84, .30, .15, 0, 0, 0, .3, .1, .3], legL: [.02, .06, .20, -.75, 0, 0], legR: [.02, .05, .22, -.75, 0, 0] };
function home(s) {
  const { set, stage } = s, doll = s.actor("doll", "last"), face = V(), H = HOME; let at = -1;
  return (d, dt, t) => {
    s.dread(at < 0 ? .3 : lerp(.3, .72, smooth(H.count, H.dark, at))); for (const q of set.doors) q.leaf.rotation.y = q.side * .03; if (d > -22 && at < H.round) s.look(s.at(0, 2.2, 0), .75 * smooth(-22, -17, d), .5);
    if (at < 0) { if (d > -8.5 && stage.speed < .12) at = 0; return; } at += dt;
    if (s.first("ask", at > H.ask)) s.partner("is-it-over"); if (at > H.ask && at < H.count) s.look(s.mate.face, .8, .8);
    // he has not turned round all night
    if (s.first("count", at > H.count)) s.say("driver-count", { at: s.driver() }); if (at > H.count && at < H.dark) s.look(s.driver(), 1, .8, .2); if (s.first("round", at > H.round)) { s.driverRound(1); s.say("creak", { at: s.driver(), gain: .8 }); s.say("neck", { at: s.driver(), gain: .5, wait: 1.1 }); s.hold(3.2); } s.zoom(20 * smooth(H.count + .4, H.round, at) * (1 - smooth(H.dark, H.dark + .2, at)));
    // the fires go down, one and the other; the engine; the torch
    set.fires.forEach((f, i) => { if (s.first(`fire${i}`, at > H.lamps + i * .55)) { s.say("puff", { at: f.at ? s.at(f.at.x, f.at.y, f.at.z) : s.at(0, 2, 0) }); f.l.fade(0, .25); f.f.level = 0; f.f.high *= .02; } }); if (s.first("engine", at > H.lamps + 1.05)) { stage.dark = true; s.say("engine-die", { at: s.driver(), gain: .8 }); stage.power.head = 0; stage.power.wagon = 0; }
    if (s.first("dark", at > H.dark)) { s.say("click", {}); stage.power.torch = 0; } if (at > H.dark) s.hush(1); if (s.first("sit", at > H.dark + .3)) { s.aboard(doll); doll.root.position.set(-.34, 1.415, -.02); doll.root.rotation.y = PI - .12; doll.set({ ...PERCHED, hips: [0, 0, 0, 0, 0, 0], legL: [0, 0, 0, 0, 0, 0], legR: [0, 0, 0, 0, 0, 0] }); doll.mesh.material.uniforms.uTint.value.setScalar(.42); doll.look.at = stage.camera.position; doll.look.head = 0; doll.look.eyes = 0; doll.show(true); s.say("straw", { at: s.beside(-.7, 1.6, 0), gain: .7 }); s.driverRound(0); }
    // somebody small, on the bale in front, with its back to you
    if (s.first("there", at > H.there)) { stage.power.torch = 1; s.say("slap", {}); s.mine("gasp", .8); } if (at > H.there && at < H.there + .35) stage.power.torch = Math.sin(at * 44) > 0 ? .25 : 1; if (at > H.dark && at < H.dark2) { doll.root.updateWorldMatrix(true, false); doll.spot("head", face); face.y += .05; s.look(face, 1, 1.4, .5); s.zoom(lerp(10, 40, smooth(H.there, H.dark2 - .8, at))); } if (s.first("tune", at > H.there + .5)) s.say("music-box", { at: s.beside(-.7, 1.6, 0), gain: .7 });
    if (at > H.turn - .1) { const u = smooth(H.turn, H.dark2 - .5, at); doll.look.head = u; doll.look.square = .95 * u; doll.look.reach = 3; doll.look.tilt = .25 * u; } if (s.first("creaks", at > H.turn)) { s.say("neck", { at: s.beside(-.7, 1.9, 0), gain: .8 }); s.partner("whimper", .5); s.hold(5); }
    if (s.first("dark2", at > H.dark2)) { s.cease("music-box", .05); s.say("click", {}); stage.power.torch = 0; } if (s.gentle) { if (at > H.dark2) { s.first("shuts") && (stage.nerves.shut(30), s.say("giggle", { at: s.beside(-.7, 1.8, 0), gain: .6 })); } return; }
    if (s.first("steps", at > H.dark2 + .25)) { s.say("nails", { at: s.beside(-.2, 1.5, .3), gain: .8 }); doll.set({ ...PERCHED, hips: [0, 0, 0, .1, 0, 0], spine: [.1, 0, 0], legL: [0, 0, 0, 0, 0, 0], legR: [0, 0, 0, 0, 0, 0], ...both(.35, -.6, .5, .2, -.3, .3, .5) }); doll.root.position.set(.12, 1.80, .70); doll.root.rotation.y = .02; doll.look.head = 1; doll.look.square = 1; doll.look.eyes = 1; }
    // now it is on the rail, and its eyes are level with yours
    if (at > H.dark2 && at < H.near) s.look(s.beside(.12, 2.36, .7), 1, 1.6, .8); if (s.first("near", at > H.near)) { s.say("giggle", { at: s.beside(.12, 2.3, .7), gain: 1 }); s.strike(() => s.beside(.16, 2.42, 1.16), [1, .8, .58], .55, .5, H.black - H.near); } if (at > H.near && at < H.black) { doll.root.updateWorldMatrix(true, false); doll.spot("head", face); face.y += .05; s.look(face, 1, 3, 1); s.zoom(lerp(10, 30, smooth(H.near, H.last, at))); doll.look.tilt = .35 * smooth(H.near + .3, H.last - .1, at); }
    if (s.first("last", at > H.last)) { doll.to({ jaw: [1.7], ...both(.3, .5, .85, .3, -.6, .5, .6) }, 8, .5); s.say("shriek", { at: s.beside(.12, 2.3, .9), gain: 1.4 }); s.say("lunge", { at: s.beside(.12, 2.3, .9), gain: 1.2 }); s.say("stab", { gain: 1.1 }); s.fright(1, { at: s.beside(.12, 2.4, .8), left: false }); s.mine("scream"); } if (at > H.last) { const k = 1 - Math.exp(-(at - H.last) * 12); doll.root.position.set(.12, 1.80 - .02 * k, lerp(.70, 1.02, k)); }
    if (s.first("black", at > H.black)) { stage.nerves.shut(60); for (const n of ["scream-f", "scream-m", "shriek", "lunge", "stab"]) s.cease(n, .10); s.say("boom", { gain: 1.1 }); s.say("ringing", { gain: .8 }); stage.power.torch = 0; doll.show(false); }
  };
}

export const SCENES = Object.freeze({ home: { play: home, from: 0, to: 0 }, gate: { play: gate, from: -40, to: 12 }, scarecrows: { play: scarecrows, from: -15, to: 13 }, granny: { play: granny, from: -11, to: 11 }, spiders: { play: tunnel, from: -20, to: 24 }, bride: { play: bride, from: -16, to: 12 }, clearing: { play: clearing, from: -8, to: 40 }, pursuit: { play: pursuit, from: -15, to: 14 }, bus: { play: bus, from: -16, to: 20 }, taken: { play: taken, from: -12.5, to: 19 }, graveyard: { play: graveyard, from: -17, to: 26 }, thicket: { play: thicket, from: -14, to: 26 }, fog: { play: fog, from: -7, to: 25 } });
