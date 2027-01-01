import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";
import { posed, STAND } from "../ride/ride-puppet.js";
import { UNSEEN } from "../ride/ride-screen.js";
import { living, sheet } from "./hollow-living.js";
import { FRAMES, picture } from "./hollow-pictures.js";

// The whispering portraits, for a house that has bought them: four people in
// gilt frames, two to a side. They are paint for as long as you look at them.
// Out of the corner of your eye they turn their heads after you, and talk; and
// then, all at once, it is not you that they are looking at.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Who hangs where: which wall (0 left, 1 right), how far along, and how they sit for it; the first has the frame that was there already.
const SIT = [{ who: "bride", side: 0, z: -3.45, turn: .34, fov: 21 }, { who: "clown", side: 1, z: -4.16, turn: -.30, fov: 31 }, { who: "granny", side: 0, z: -6.20, turn: .26, fov: 20 }, { who: "convict", side: 1, z: -6.04, turn: -.36, fov: 20 }];
// Where you stop among them; and then, in seconds: you look at the one on the left; she looks past you; you look at the one on the right; he says so; they are quiet; their mouths open; the nails let go; you look at what is left; there is something behind you after all; and on.
export const AMONG = 4.95, HANGS = Object.freeze({ left: .4, slide: 1.5, right: 2.6, says: 3.5, quiet: 4.9, gape: 5.2, back: 5.35, drop: 6.1, look: 7.35, hat: 8.35, turn: 8.55, round: 10.1, come: 9.7, go: 11.0 }), NODS = Object.freeze({ left: .4, slide: 99, right: 2.4, says: 99, quiet: 99, gape: 99, back: 99, drop: 99, look: 99, hat: 99, turn: 99, round: 99, come: 99, nod: 1.2, laugh: 3.2, go: 5.6 });
// They sit a long way off, where nobody goes: a stool, a curtain and a lamp each.
const FARAWAY = V(330, -70, 0), OFF = 1.16, GLASS = .34;

export function gallery(s, it) {
  const { set, stage, gentle } = s, L = gentle ? NODS : HANGS, { mate } = s, yaw = set.frame.yaw, eye = V(), p = V(), q = V(), dir = V(), behind = V(), lamps = set.lamps;
  const all = SIT.filter(({ who }) => stage.models.has(who)).map(({ who, side, z, turn, fov }, i) => {
    const a = stage.actor(who, `${s.id} sits`), at = FARAWAY.clone().add(V(i * 9, 0, 0)), art = living(stage, `sitter ${i}`, { wide: 320, high: 394, rate: 8, brush: .66, light: 4.4, glow: .24 }), F = FRAMES["frame-a"], own = i === 0 ? set.frames[1] : null, wall = side ? [[.95, -10.95], [.95, -.1]] : [[-.95, -.1], [-.95, -9.05]];
    const pic = own ?? picture({ models: stage.models, wardrobe: stage.wardrobe, group: set.group }, { name: "frame-a", wall, x: side ? 10.95 + z : -.1 - z, y: 1.61, size: 1.04, roll: [0, .03, -.02, .025][i] }), cloth = sheet(art.material, F.w, F.h, `sitter ${i}`); cloth.position.copy(pic.canvas.position); pic.g.add(cloth); cloth.visible = false; if (!own) pic.g.visible = false;
    const k = createKit({ seed: 770 + i }); k.sheet("velvet", 8, 8, (u, v) => [(u - .5) * 1.7 * (1 - .0 * v), (v - .5) * 1.7, -.46 + .035 * Math.sin(u * 21 + i) * (1.1 - v)], { tone: [.55, .95, .55], per: .8, shade: (u, v) => .35 + .65 * Math.exp(-(((u - .38) / .36) ** 2) - (((v - .55) / .4) ** 2)) }); const drape = k.build((n) => stage.wardrobe.of(n), { name: "behind a sitter" }); drape.traverse((m) => { m.layers.set(UNSEEN); m.userData.casts = false; });
    const lamp = s.lamp({ at: V(), colour: [1, .86, .66], level: 0, reach: 7 }), fill = s.lamp({ at: V(), colour: [.60, .74, 1], level: 0, reach: 7 }); a.mesh.layers.set(UNSEEN); return { i, a, at, art, pic, own, cloth, drape, lamp, fill, fov, side, turn, look: V(), high: 1.5, still: false, off: null, empty: false, mouth: 0, lids: -.1, head: 1, said: false };
  });
  s.undo(() => { for (const o of all) { o.art.on = o.art.must = false; o.art.staged = o.art.aim = null; o.art.hides.length = 0; o.a.show(false); o.a.mesh.layers.set(0); o.drape.removeFromParent(); o.drape.traverse((m) => m.geometry?.dispose()); o.cloth.removeFromParent(); o.cloth.geometry.dispose(); o.pic.canvas.visible = true; if (!o.own) o.pic.g.removeFromParent(); } });
  function hang() {
    for (const o of all) {
      const { a, at, art } = o; a.root.position.copy(at); a.root.rotation.set(0, o.turn, 0); a.root.scale.setScalar(1); a.root.updateWorldMatrix(true, false); a.show(true); a.set(posed(STAND, { spine: [.06, 0, 0] })); a.twitch = 0; a.look.reach = 1.5; a.settle(); o.high = a.spot("head", p).y + .035; const z = p.z;
      o.drape.position.set(at.x, o.high, z); stage.wood.add(o.drape); o.lamp.at.set(at.x - .70, o.high + .46, z + .74); o.fill.at.set(at.x + .80, o.high - .25, z + .70); o.face = V(at.x, o.high, z); a.look.at = o.look; o.look.set(at.x, o.high, z + 3); art.from(V(at.x, o.high - .01, z + OFF), V(at.x, o.high - .035, z), o.fov); art.staged = (v) => { o.lamp.level = v ? 1.25 : 0; o.fill.level = v ? .30 : 0; a.mesh.visible = v ? !o.empty : a.mesh.visible; }; art.hides.push(mate?.a.mesh, mate?.lantern);
      o.cloth.visible = true; o.pic.canvas.visible = false; o.pic.g.visible = true; o.pic.hang(); art.sheet = o.cloth; art.on = true; art.must = true;
    }
  }
  // A place in the house, as they would see it out of the frame they are in.
  const through = (o, place, out) => { o.pic.g.updateWorldMatrix(true, false); q.copy(place); o.pic.g.worldToLocal(q).multiplyScalar(o.pic.g.scale.x); return out.set(o.at.x + q.x, o.high + q.y, o.face.z + GLASS + Math.max(.05, q.z)); };
  const says = (o, line, gain = 1) => { s.say(line, { at: o.cloth.getWorldPosition(V()), gain }); o.talks = stage.time; };

  return (d, dt, t) => {
    if (it && d > 6.6 && s.has("hat") && s.first("back on", true)) it.hatOn();
    if (d < -.55 || d > 10.4) { for (const o of all) o.art.on = false; return false; } if (s.first("hung them", true)) hang(); eye.copy(stage.camera.position); stage.camera.getWorldDirection(dir); behind.copy(s.at(0, 2.85, -d + 1.15));
    const T = s.halt("among them", AMONG, L.go), on = T >= 0 && T < L.go, now = (name, when) => s.first(name, T >= when && T < when + 1.2), all_ = on && T > L.slide + .9, gape = on ? smooth(L.gape, L.gape + .75, T) : 0;
    for (const o of all) {
      const to = o.cloth.getWorldPosition(p).sub(eye), far = to.length(), cos = to.dot(dir) / far; o.still = o.still ? cos > .90 : cos > .955; const force = on, past = all_ || o === all[2] && T > L.slide && on; o.art.on = o.off === null && !(o.still && !force);
      through(o, past ? behind : eye, q); o.look.lerp(q, 1 - Math.exp(-dt * (past ? 2.6 : 4))); o.a.look.head = .85; const talk = t - (o.talks ?? -9), open = talk > .1 && talk < 1.5 ? .10 + .20 * Math.abs(Math.sin(talk * 8.3)) : .02 + .03 * Math.max(0, Math.sin(t * 2.3 + o.i * 2)) * (d > 1.5 ? 1 : 0), nod = gentle && on && T > L.nod ? Math.sin(t * 7 + o.i) * .10 : 0;
      o.a.to({ jaw: [Math.max(open, .95 * gape)], lids: [-.15 - .75 * gape], head: [nod - .12 * gape, 0, .05 * Math.sin(t * .6 + o.i * 2.1)], spine: [.05 + .015 * Math.sin(t * 1.6 + o.i), 0, 0] }, 8, 1);
      // down, off its nail, with nobody in it
      if (o.off !== null) { o.a.show(false); if (o.pic.drop(t - o.off)) { const at = o.cloth.getWorldPosition(V()); s.say("picture", { at, gain: 1.5, rate: .92 + .06 * o.i }); stage.smoke.puff(at, { way: V(0, .2, 0), size: .10, grow: .5, thick: .12, life: 1.2 }); } }
    }
    // on the way in: one after another, always the one you have just stopped looking at
    if (!on && T < 0) { const line = [["whisper-look", 2.55], ["whisper-see", 3.30], ["whisper-turn", 4.15]]; line.forEach(([w, when], i) => { if (s.first(w, d > when && d < when + 1)) says(all[i], gentle ? "giggle" : w, gentle ? .5 : 1.15); }); if (d > 1.9) { s.walk(.62); s.bed("whispers", (gentle ? .10 : .30) * smooth(1.9, 4.6, d)); } if (d > 2.0 && d < 3.1) s.look(s.at(-.93, 1.6, -3.45), .8, 1.6, .2); if (d > 3.2 && d < 4.3) s.look(s.at(.93, 1.6, -4.16), .75, 1.6, .2); return false; }
    if (!on) return false;
    // among them
    if (now("aside", .02)) mate?.stand(s.at(.06, 0, -AMONG - 1.95), yaw, .9); s.bed("whispers", T < L.quiet ? (gentle ? .12 : .34 + .5 * smooth(1, L.quiet, T)) : 0); s.dread(.5 + .4 * smooth(1, L.drop, T)); s.hush(T < L.quiet ? .7 : 1); const l = all[2].cloth.getWorldPosition(V()), r = all.at(-1).cloth.getWorldPosition(V());
    if (T < L.right) s.look(l, .97, 2.2, .5); else if (T < L.back) s.look(r, .97, 2.4, .5); else if (T < L.drop) { s.look(l, .97, 3.2, .5); s.stare?.(.3); } else if (T < L.look) s.look(s.at(-.5, .9, -AMONG - 1.5), .8, 3, .3); else if (T < L.turn) s.look(s.at(-.86, .42, -6.2), .95, 2.4, .5); else if (T < L.round) s.look(s.at(.10, .05, -AMONG + 1.55), .95, 2.6, .5); s.zoom(T < L.drop ? 15 * smooth(.3, 1.8, T) : 0);
    if (gentle) { if (now("they laugh", L.laugh)) for (const o of all) s.say("giggle", { at: o.cloth.getWorldPosition(V()), gain: .6, wait: o.i * .17 }); if (now("so do you", L.laugh + 1)) s.mine("relief", .8); if (now("and on", L.go - .3)) mate?.go(null); return true; }
    if (now("slides", L.slide + .5)) s.mine("gasp", .4); if (now("says", L.says)) says(all.at(-1), "whisper-behind", 1.5); if (now("quiet", L.quiet)) s.cease("whispers", .12); if (T > L.gape && T < L.drop) { for (const k of [2, 3]) lamps[k].now(1 - .45 * smooth(L.gape, L.drop, T), .2); }
    if (T > L.drop) for (const [i, o] of all.entries()) if (o.off === null && T > L.drop + [.05, .03, 0, .02][i]) { o.off = t; o.empty = true; o.art.on = o.art.must = true; }
    if (now("bang", L.drop + .49)) { s.say("hit", { own: true, gain: 1 }); stage.nerves.wide(1.4); stage.nerves.keen?.(1.2); s.fright(.85, { at: s.at(-.5, .6, -AMONG - 1.2), left: false }); s.mine("yelp", 1); mate?.startle(1, eye); s.partner("gasp", .1); for (const k of [2, 3]) lamps[k].now(.08, .04); } if (now("again", L.drop + .95)) for (const k of [2, 3]) lamps[k].now(.85, .5);
    if (now("nobody", L.look + .5)) s.mine("whimper", .5); if (now("hat", L.hat)) { it?.hatAt(s.at(.10, .002, -AMONG + 1.55), 1.2); s.say("clack", { at: s.at(.1, .1, -AMONG + 1.5), gain: .9, rate: .8 }); } const turned = smooth(L.turn, L.turn + .6, T) * (1 - smooth(L.round, L.round + .6, T)); stage.lean = turned > .001 ? { at: s.at(0, 1.57, -AMONG), yaw: yaw + Math.PI, weight: turned, roll: 0 } : null; if (now("whose", L.turn + .7)) s.mine("gasp", .5);
    if (now("come", L.come)) s.partner("come-on"); if (now("and on", L.go - .5)) mate?.go({ ahead: 1.05, side: .50, file: false });
    return true;
  };
}
