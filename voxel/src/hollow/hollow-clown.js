import * as THREE from "three";
import { GRIPS } from "../ride/ride-hands.js";
import { posed, STAND } from "../ride/ride-puppet.js";
import { createFigure } from "./hollow-figure.js";

// The clown. Nobody booked one. He only knows the one game, and it is the first
// that anybody ever plays with you: now you see me.
//
// His eyes are wide open and blue, and they are painted on the lids.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
export const WAITS = posed(STAND, { spine: [.10, 0, 0], head: [.05, 0, .28], armL: [.10, -.55, .52, .1, -.3, .3, -.5, .25, .5, .4], armR: [.10, -.55, .50, .1, -.3, -.3, .5, .25, .5, .4], legL: [.02, 0, 0, 0, .45, 0], legR: [.02, 0, 0, 0, .45, 0], lids: [0] });
export const COMES = posed(WAITS, { spine: [.34, 0, 0], head: [-.10, 0, .10], jaw: [.75], armL: [.45, .05, .72, .2, -.6, 0, 0, .3, .8, .5], armR: [.45, .05, .72, .2, -.6, 0, 0, .3, .8, .5], lids: [-1] });
// Bent right over, for looking at somebody the wrong way up from behind them.
export const OVER = posed(WAITS, { hips: [0, 0, 0, .25, 0, 0], spine: [.55, 0, 0], head: [.35, 0, 0], armL: [.5, -.2, -.5, .1, 0, 0, 0, .3, .5, .4], armR: [.5, -.2, -.5, .1, 0, 0, 0, .3, .5, .4] });

export function createClown(stage, key = "clown") {
  const me = createFigure(stage, "clown", key, { brow: [0, .042, .118], tone: .74 }); me.a.look.eyes = 1; let lids = 0;
  // 0: shut, and painted wide awake. 1: open.
  Object.defineProperty(me, "awake", { get: () => lids, set(v) { lids = v; me.a.to({ lids: [-v] }, 5, 1, ["lids"]); } }); return me;
}

// ---- Guess who ---------------------------------------------------------------------------------------------------
// Where you stop, and then in seconds: the tune's last note; the lid; when you have got your breath back; hands; "guess
// who"; hands off; the bell; his hat; all of his face; his eyes; and when he has gone.
export const GUESS = Object.freeze({ slow: 2.2, note: 5.0, bang: 6.5, laugh: 7.5, turn: 8.9, hands: 10.0, shut: 10.75, who: 11.9, off: 14.2, bell: 15.1, hat: 15.5, face: 18.3, awake: 19.5, scream: 20.5, gone: 21.2, light: 21.9, go: 23.2 });
export function guessWho(s, { halt = 10.95, name = "guess" } = {}) {
  const { set, stage, gentle } = s, G = GUESS, yaw = set.frame.yaw, west = yaw - PI / 2, toy = set.trunk, him = createClown(stage, s.id), mate = s.mate, cam = stage.camera, eye = V(), p = V(), target = V(), C = (x, y, z, out = V()) => out.set(x, y, z).applyQuaternion(cam.quaternion).add(cam.position), box = s.at(-2.34, .45, -9.42), exit = s.at(-3.1, 1.35, -10), lamps = [set.lamps[4], set.glim];
  const spring = s.arm({ parent: toy.tip, side: 1, build: "m", skin: "glove", sleeve: "linen", tone: [1.5, .95, .22], shoulder: V(.02, -.34, -.02), size: 1.05 }), hands = [1, -1].map((side) => ({ side, arm: s.arm({ parent: stage.wood, side, build: "m", skin: "glove", sleeve: "linen", tone: [1.35, .82, .20], band: [1.9, 1.75, 1.45] }) }));
  spring.arm.wear.visible = spring.arm.high.visible = false; him.show(false); toy.show(true); toy.open = 0; toy.long = .03; toy.nod = toy.sway = 0; toy.lay(); spring.goal.at.set(0, .03, 0); spring.goal.along.set(0, 1, .04); spring.goal.across.set(1, 0, 0); spring.goal.grip = GRIPS.splay; spring.wild = .3; spring.stiff = 4; for (const h of hands) { h.arm.wild = .25; h.arm.stiff = 2.6; h.arm.ring = .9; }
  s.undo(() => { him.show(false); toy.show(false); spring.show(false); for (const h of hands) h.arm.show(false); for (const l of lamps) l.now(1); });
  let turned = 0, squeaks = 0;
  // His hands about your head: `u` 0 beside it, 1 over your eyes; `slit` is how far apart the fingers are.
  function blind(u, slit) { for (const { side: x, arm } of hands) { C(x * .30, -.16, .40, arm.shoulder); C(x * lerp(.34, .150, u), lerp(-.10, -.052, u), lerp(-.02, -.082, u), arm.goal.at); arm.goal.along.set(x * lerp(-.35, -.93, u), lerp(.45, .34, u), lerp(-.8, .02, u)).applyQuaternion(cam.quaternion); arm.goal.across.set(x * lerp(.3, .34, u), .93, 0).applyQuaternion(cam.quaternion); arm.goal.grip = u < .4 ? GRIPS.splay : slit > .5 ? GRIPS.loose : GRIPS.flat; } }
  return (d, dt, t) => {
    const T = s.halt(name, halt, gentle ? 17 : G.go), L = lamps; eye.copy(cam.position); if (T < 0) { if (s.first("tune", d > halt - 1.7)) { s.say("music-box", { at: box, gain: .75, rate: .92 }); s.say("crank", { at: box, gain: .45 }); } if (d > halt - 1.7) { turned += dt * 3.4; toy.wound = -turned; toy.lay(); s.look(box, .85, 1.4); } return T; }
    if (T > 100) { him.tick(); return T; }
    // the tune: slower, and slower; and it does not finish
    if (T < G.bang) { const v = 3.4 * (1 - smooth(G.slow, G.note, T)); turned += dt * v; toy.wound = -turned; toy.lay(); s.look(box, .97, 1.8, .4); s.zoom(16 * smooth(.2, G.note, T)); s.dread(.45); if (s.first("slower", T > G.slow)) s.say("crank", { at: box, rate: .62, gain: .5 }); if (s.first("cut", T > G.note - .25)) { s.cease("music-box", .22); s.cease("crank", .2); } if (s.first("toy", T > .9)) s.partner("only-a-toy"); if (T > G.note) s.hush(.95); }
    // a hand on a spring
    if (T > G.bang && T < 40) toy.pop(T - G.bang, 1.12, .36); if (s.first("bang", T > G.bang)) { spring.show(true); s.say("trunk", { at: box, gain: 1.1 }); s.say("chitter", { at: box, gain: .4 }); s.say("hit", { own: true, gain: .5 }); s.fright(gentle ? .3 : .6, { at: box, left: false }); }
    if (T > G.bang && T < G.turn) { s.look(target.copy(box).setY(box.y + .60), .9, 5, .5); if (s.first("laugh", T > G.laugh)) s.mine("relief", 1); if (s.first("aside", true)) mate?.go({ ahead: 1.15, side: -.22, file: false }); }
    // you turn to go
    if (T > G.turn && T < G.shut) s.look(exit, .95, 1.6, .5); if (s.first("knob", T > G.turn + .5)) s.say("knob", { at: exit, gain: .55 });
    if (gentle) {
      // he has been standing there all the time, as good as gold
      if (s.first("him", T > G.turn - .2)) { him.put(s.at(-2.72, 0, -9.42), Math.atan2(cam.position.x - s.at(-2.72, 0, -9.42).x, cam.position.z - s.at(-2.72, 0, -9.42).z), WAITS); s.say("jingle", { at: s.eyes(him.a) }); }
      if (him.shown) { him.a.look.at = eye; him.a.look.head = .8; const u = T - G.turn, peek = smooth(1.2, 1.8, u) * smooth(4.0, 3.4, u); s.look(him.face(V()), .95, 1.7, .5); him.a.to(peek > .05 ? { armL: [-.02, .14, .62, .1, .5, 0, 1.4, .1, .2, .3], armR: [-.02, .14, .62, .1, .5, 0, -1.4, .1, .2, .3] } : { armL: WAITS.armL, armR: [.42, .34, .24, .3, 0, .35 * Math.sin(t * 8), 0, .1, .5, .4], lids: [-1] }, 2.6, .85); if (s.first("peek", u > 1.4)) s.say("clown-peek", { at: s.eyes(him.a) }); if (s.first("honk", u > 5.0)) { s.say("honk", { at: s.eyes(him.a) }); s.mine("relief", .7); } him.tick(); }
      if (s.on("bang", 1.4)) mate?.go(null); return T;
    }
    // Two white gloves, one from either side.
    if (s.first("hands", T > G.hands)) { for (const h of hands) { blind(0, 1); h.arm.show(true); } s.say("squeak", { at: C(.3, -1.4, .7), gain: .7 }); }
    if (T > G.hands && T < G.off + .8) { const u = smooth(G.hands + .05, G.shut, T) * smooth(G.off + .75, G.off, T); blind(u, u < .9 || T > G.off - .5 ? 1 : 0); s.dread(.8); s.stare(.2); if (s.first("shut", T > G.shut - .3)) { s.mine("gasp", .9); s.say("cloth", { own: true, gain: .7 }); stage.nerves.wide?.(.6); } if (T > G.shut) { s.hush(.8); s.look(exit, .97, 2, .9); } if (T > G.shut && T < G.off) { s.torch(.25, .3); mate?.light(.35, .3); } }
    if (s.first("peek", T > G.shut + .25)) s.say("clown-guess", { at: C(.16, .02, .16), gain: 1.15, wait: G.who - G.shut - .25 }); if (s.first("chuckle", T > G.who + 1.35)) s.say("giggle", { at: C(-.18, .06, .2), gain: .5 });
    if (s.first("off", T > G.off)) { s.torch(1, .3); mate?.light(1, .3); } if (s.first("away", T > G.off + .8)) for (const h of hands) h.arm.show(false);
    // Nobody. A little bell. And down, from over your own head, his hat comes, and he after it.
    if (T > G.off + .3 && T < G.bell + .3) s.look(exit, .92, 1.4); if (s.first("bell", T > G.bell)) s.say("jingle", { at: C(0, .7, .1), gain: .8 });
    if (s.first("hat", T > G.hat)) { him.awake = 0; him.put(s.at(-1, 1, -10), west, OVER); him.tip = 1.75; him.a.look.eyes = 1; }
    if (him.shown && T < G.gone) {
      const down = lerp(.92, 0, .30 * smooth(G.hat, G.hat + .7, T) + .70 * smooth(G.hat + 1.3, G.face, T)), near = lerp(.40, .205, smooth(G.scream - .05, G.scream + .10, T)), sway = .02 * Math.sin(t * 1.7); target.set(Math.sin(west), 0, Math.cos(west)); p.copy(eye).addScaledVector(target, near); p.y += down + .012 + sway * .4 - .5 * smooth(G.gone - .05, G.gone, T) * -1; him.tick(); him.faceTo(p); him.a.look.at = eye; him.tone = lerp(.80, 1.0, smooth(G.face, G.awake, T));
      if (s.first("hat bell", T > G.hat + .3)) s.say("jingle", { at: p.clone(), gain: .5 }); if (s.first("bell again", T > G.hat + 1.7)) s.say("jingle", { at: p.clone(), gain: .5, rate: .9 }); s.hush(.92); s.dread(.85); s.stare(.25); stage.nerves.wide?.(.4); s.look(T < G.face ? target.copy(eye).add(V(Math.sin(west), 0, Math.cos(west))).setY(eye.y + .05) : p, .97, 2.4, .85); s.zoom(8 * smooth(G.face, G.awake, T));
      if (T > G.awake) him.awake = smooth(G.awake, G.awake + .55, T); if (s.first("knuckle", T > G.awake)) s.say("joints", { at: p.clone(), rate: 1.5, gain: .5 }); him.a.to({ jaw: [T > G.scream - .5 ? lerp(.15, 1.18, smooth(G.scream - .5, G.scream + .08, T)) : 0] }, 8, .8); if (T > G.hat + .8) s.strike(() => cam.position.clone().add(V(.04, .11, 0)), [1, .88, .70], T > G.scream ? 1.35 : 1.0, .05, .02);
      if (s.first("scream", T > G.scream)) { s.say("clown-scream", { at: p.clone(), gain: 1.15 }); s.say("hit", { own: true, gain: .9 }); s.fright(1, { at: p.clone(), burn: .4, left: false }); s.mine("scream", 1); }
    }
    // and he is not there; and you hear his shoes
    if (s.first("gone", T > G.gone)) { s.torch(0, G.light - G.gone); mate?.light(0, .05); for (const l of L) l.now(0, .05); him.show(false); s.say("whoosh", { own: true, gain: .6 }); }
    if (T > G.gone + .15 && squeaks < 6 && T > G.gone + .15 + squeaks * .21) { s.say("squeak", { at: s.at(-.6 + squeaks * .22, .1, -9.6 + squeaks * .75), gain: .9 - squeaks * .08, rate: 1.15 }); squeaks++; }
    if (s.first("light", T > G.light)) { for (const l of L) l.now(1, .5); mate?.light(1, .4); s.mine("whimper", .9); } if (s.first("slam", T > G.light + .5)) { s.say("trunk", { at: box, gain: .9 }); s.fright(.2, { at: box, left: false }); } if (s.has("slam")) { toy.shut(s.since("slam")); if (s.on("slam", .1)) spring.show(false); } if (s.on("light", .9)) { s.partner("hear"); mate?.go(null); }
    return T;
  };
}
