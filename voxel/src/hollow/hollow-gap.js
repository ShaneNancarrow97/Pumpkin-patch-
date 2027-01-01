import * as THREE from "three";
import { STAND } from "../ride/ride-puppet.js";
import { HOLE, EYED, PASSAGE, WALL_BELL } from "./hollow-servants.js";

// The gap in the wall. Nothing in here is hidden from you: he is in front of
// your eyes from the moment you look in, and you look straight at him, and past
// him, because he is laths and plaster like all the rest of it. The second time
// you look the stripes do not quite meet. That is all; and then they open.
//
// What frightens is not the hand. It is the breath of relief before it.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
// Where you stop. Then, counted from there in seconds: when you put your eye to it, when you have looked round and come back, when he opens his, when every light goes, when they come back, and when the wall does what it does.
export const STOP = 4.1, AT = Object.freeze({ in: 1.5, there: 3.5, back: 9.9, open: 12.0, dark: 14.7, light: 15.8, burst: 17.6, off: 19.05, paper: 21.6, go: 22.5 });
// Where he stands: in the wall of the next room, with nothing out of it but his face; come out of it; and at the hole. `LOW` puts his eyes at the height of the lath that goes over them.
const DEEP = [-1.150, -4.235], NEARER = [-1.048, -4.185], HERE = [-.778, -4.105], LOW = EYED - 1.717, FACING = Math.PI / 2;
// What you look at in there, one after another: [when, height, how far along], on the far side of it. The seventh of them is him.
const ROUND = [[3.2, 1.585, -4.03], [4.3, 1.630, -3.83], [5.4, 1.600, -3.80], [6.3, 1.440, -3.90], [7.2, 1.500, -4.06], [8.0, 1.560, -4.22], [8.7, 1.570, -4.37], [9.7, 1.540, -4.39]];
const through = (list, t) => { if (t <= list[0][0]) return list[0].slice(1); for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, ...p] = list[i - 1], [b, ...q] = list[i], u = smooth(a, b, t); return p.map((v, k) => lerp(v, q[k], u)); } return list.at(-1).slice(1); };

// Your head and shoulders, on a spring of their own: `to` is where your eyes are to be, in the passage's own space.
function leaning(s) {
  const at = V(0, 1.58, -STOP), v = V(), to = V(0, 1.58, -STOP), own = V(), was = V(0, 1.58, -STOP); return {
    at, to, own, roll: 0,
    // (what your eyes see now is where this had them a tick ago)
    allow(eyes) { own.copy(eyes).sub(was); },
    tick(dt, weight, turns = .55, bounce = 1) { was.copy(at); const w = turns * 6.2832, n = Math.max(1, Math.ceil(dt * w / .4)), h = dt / n; for (let i = 0; i < n; i++) { v.addScaledVector(to, w * w * h).addScaledVector(at, -w * w * h).multiplyScalar(1 / (1 + 2 * bounce * w * h)); at.addScaledVector(v, h); } const most = PASSAGE.half - .135 - own.x; if (at.x > most) { at.x = most; v.x = Math.min(0, v.x); } s.stage.lean = weight > .001 ? { at: s.at(at.x, at.y, at.z), yaw: s.set.frame.yaw + FACING, weight, roll: this.roll } : null; },
    jump(x, y, z) { to.set(x, y, z); at.copy(to); was.copy(to); own.set(0, 0, 0); v.set(0, 0, 0); },
  };
}

export const GAP = {
  from: -.6, to: PASSAGE.long + 1.0,
  play(s) {
    const { set, stage, gentle } = s, he = s.actor("neighbour"), you = leaning(s), hole = s.at(HOLE.x, HOLE.y, HOLE.z), bell = s.at(...WALL_BELL), seat = (x, y, z) => stage.seat.worldToLocal(s.at(x, y, z)), next = stage.doors.find((q) => q.at > set.along + 1), eye = V(), wrist = V(), far = V(), mine = V(), U = he.mesh.material.uniforms; let hand = 0, T1 = 0;
    he.twitch = 0; he.look.head = 0; he.look.eyes = 1; he.set({ ...STAND }); const way = (x, y, z) => V(x, y, z).normalize().applyAxisAngle(V(0, 1, 0), set.frame.yaw), torch = [.150, .020, .130]; s.undo(() => { set.burst.lay(); set.paper.lay(.06, .3); stage.lean = null; });
    const put = ([x, z], lean = 0) => { s.stand(he, x, LOW, z, FACING); he.to({ spine: [lean, 0, 0] }, 5, 1); };
    // his left hand, on your right: at a place in the passage, with its fingers pointing `up` and its back to `back`. `shut`: how far it is closed; `wide`: how far its fingers are apart
    const grope = (x, y, z, { up = [0, 1, 0], back = [-1, 0, 0], shut = .2, wide = .9, elbow = .15, turns = 9, thumb = .3 } = {}) => s.reach(he, "armL", s.at(x, y, z), [elbow, ...he.wrist("armL", way(...up), way(...back)), shut, wide, thumb], turns, .9), mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
    return (d, dt, t) => {
      const T = s.halt("gap", STOP, (q) => q > AT.go), now = (name, when) => s.first(name, T >= when && T < when + 1), past = T > 900; T1 = T;
      U.uWalled.value.copy(set.plane.value); set.burst.lay(gentle ? (T - AT.burst) * .8 : T - AT.burst); mine.copy(s.me()); if (T > 1.6) you.allow(mine);
      // --- in there with you, before you have stopped
      if (d > -.2 && d < STOP) { s.dread(.30 + .25 * smooth(.5, STOP, d)); s.walk(d < 1 ? .95 : .74); }
      if (s.first("bell", d > .85 && d < 2)) { set.bells[5].ring(.8); s.say("servant-bell", { at: bell, gain: .8 }); } if (s.pulse("bell", .15, 1.9)) s.look(bell, .9, 1.4);
      // something goes along behind the plaster, as fast as you do; and it stops when you do
      if (d > 1.7 && d < 3.6 && stage.time > hand) { hand = stage.time + .34 + .3 * Math.abs(Math.sin(d * 17)); s.say(d < 2.7 ? "skitter" : "scrape", { at: s.at(-PASSAGE.half - .2, 1.15 + .3 * Math.sin(d * 5), -d - .5), gain: .35 + .2 * d / 3.6 }); } if (d > 1.9 && d < 3.7) s.look(s.at(-PASSAGE.half, 1.4, -d - .8), .55, .9);
      if (s.first("hear", d > 2.5 && d < 3.4)) s.partner("hear"); if (d > 3.55 && T < AT.burst) s.hush(T > 0 ? .85 : .6);
      if (T < 0) { you.jump(mine.x, mine.y, mine.z); set.paper.lay(.06 + .02 * Math.sin(t * 1.9), .5 + .5 * Math.sin(t * 1.9)); put(DEEP); he.show(d > 1.5); he.tick(dt); return; }

      // --- you
      const inside = T > AT.in && T < AT.burst, out = T > AT.off, weight = past ? 0 : smooth(.15, 1.5, T) * (1 - smooth(AT.go, AT.go + 1.6, T)), breath = Math.sin(t * 1.9);
      s.dread(T < AT.back ? .55 : T < AT.dark ? .55 + .4 * smooth(AT.back, AT.open + .4, T) : T < AT.burst ? .5 : .95 - .3 * smooth(AT.off, AT.go + 2, T));
      if (T < AT.light + .3) { const u = smooth(AT.in, AT.there, T), aside = smooth(7.6, 8.8, T) * (1 - smooth(9.4, 10.6, T)); you.to.set(lerp(-.02, -.405, u) - .010 * breath * u - .012 * smooth(AT.back, AT.open, T), 1.565 + .006 * Math.sin(t * .9), -4.09 + .045 * aside + .008 * Math.sin(t * .63)); you.tick(dt, weight, .6, 1); }
      else if (T < AT.burst + .06) { you.to.set(-.165, 1.565, -4.105); you.tick(dt, weight, .42, 1); }
      else if (gentle) { you.to.set(-.05, 1.56, -4.12); you.tick(dt, weight, .5, 1); }
      // it is over your eyes, it has you by the collar, and you go where it goes; and then you are off it, with your back to the bricks
      else if (T < AT.off) { const k = smooth(AT.burst + .37, AT.burst + .45, T); you.to.set(lerp(-.165, -.390 - you.own.x, k), lerp(1.560, 1.545 - you.own.y, k), lerp(-4.105, -4.105 - you.own.z, k)); you.tick(dt, weight, 3, .95); if (k) s.rattle(.55); }
      else { you.to.set(PASSAGE.half - .175, 1.545, -4.10 - .20 * smooth(AT.off + 1.6, AT.go, T)); you.tick(dt, weight, 2.1, .62); }

      // what your eyes are on
      if (T < AT.in + .9) s.look(hole, .95, 1.4); else if (T < AT.back) { const [y, z] = through(ROUND, T); s.look(s.at(-1.03, y, z), .92, 1.5); } else if (T < AT.dark + .2) s.look(s.at(NEARER[0] + .13, EYED - .012, NEARER[1] - .005), .97, 1.5, .8); else if (T < AT.burst) s.look(s.at(-1.0, 1.555, -4.17 + .06 * Math.sin(T * 1.3)), .8, 1.1);
      else if (T < AT.burst + .34 && !gentle) s.look(he.spot("middle_01_l", far), .95, 4, .6); else if (T < AT.off) s.look(s.at(HERE[0] + .16, 1.535, HERE[1]), .97, 5, .8); else if (T < AT.go + 1.5) s.look(T < AT.paper ? he.spot("hand_l", far).lerp(he.spot("head", eye), .45) : he.spot("hand_l", far), .93, 2.4); s.zoom(T < AT.dark + .3 ? 17 * smooth(AT.in + .6, AT.there + 1.5, T) + 9 * smooth(AT.back, AT.open + 1, T) : T < AT.off ? 8 : 0);
      if (now("light in", AT.in + .15)) s.act("peer", { hold: torch, to: () => T1 > AT.burst && T1 < AT.burst + .34 ? stage.seat.worldToLocal(he.spot("middle_01_l", V())) : null, long: (AT.go + .6 - AT.in) / 3 }); if (now("lean on it", AT.in + .55)) s.act("press", { to: () => seat(-PASSAGE.half + .022, 1.335, -3.815), along: [.16, .98, -.05], long: (AT.light + .9 - AT.in) / 3 }); { const q = smooth(AT.off, AT.off + .4, T); torch[0] = lerp(.150, .215, q); torch[1] = lerp(.020, -.150, q); torch[2] = lerp(.130, -.030, q); } stage.power.torch = inside ? lerp(1, .52, smooth(AT.in, AT.there, T)) : T < AT.off ? .7 : lerp(.7, 1, smooth(AT.go, AT.go + 1, T));

      // --- whoever is with you: "Why have we stopped?" They squeeze by behind your back, and wait
      const mate = s.mate; if (now("stopped", .75)) s.partner("stopped"); if (now("by", 4.2)) mate?.stand(s.at(.36, 0, -4.12), null, .7); if (now("on", 6.6)) { const p = s.at(.10, 0, -5.25), q = s.at(-.12, 0, -4.1); mate?.stand(p, Math.atan2(q.x - p.x, q.z - p.z), .7); }

      // --- him
      const wake = smooth(AT.open, AT.open + .5, T), blink = T > AT.open + 1.35 ? Math.max(0, 1 - Math.abs(T - AT.open - 1.47) / .12) : 0; he.show(!past && (gentle || T < AT.dark + .35 || T > AT.burst - .34) && T < AT.go + 1.1); let lids = -wake * (1 - blink), jaw = 0;
      if (T < (gentle ? AT.burst - .1 : AT.dark + .35)) {
        const u = smooth(8.15, 9.75, T), x = lerp(DEEP[0], NEARER[0], u), z = lerp(DEEP[1], NEARER[1], u); put([x, z], .03 * u + .006 * Math.sin(t * 1.1) * u); he.to({ head: [.02 * u, 0, .10 * u] }, 1.4, 1);
        // awake, he goes on looking straight ahead of him for a moment, the way you do; and then he looks at you
        const on = smooth(AT.open + .75, AT.open + .87, T); he.look.head = .62 * u; he.look.at = far.copy(s.at(.4, EYED, z - .2)).lerp(stage.camera.position, gentle ? 1 : on); jaw = .10 * smooth(AT.open + 1.9, AT.dark, T); if (gentle) { const shy = smooth(AT.dark, AT.dark + .5, T); lids *= 1 - shy; jaw *= 1 - shy; he.look.head *= 1 - shy; }   // with nothing gone dark he cannot be gone either: he shuts his eyes again, and thinks that now you do not see him
      } else if (T > AT.burst - .4) {
        const q = T - AT.burst, k = gentle ? smooth(.2, 1.7, q) : smooth(-.08, .06, q), home = T > AT.paper + .9 ? .05 * smooth(0, .8, T - AT.paper - .9) : 0; lids = gentle ? -.9 * smooth(1.0, 1.4, q) : -1.08; put([lerp(gentle ? NEARER[0] : -.93, HERE[0], k) - home, lerp(gentle ? NEARER[1] : HERE[1], HERE[1], k)], .10 * k); he.look.at = stage.camera.position; he.look.head = .92; he.look.square = .55; he.to({ head: [0, 0, .13 * Math.sin(T * 2.1)] }, 3, .8); jaw = gentle ? .12 + .1 * Math.sin(t * 9) * (q < 2 ? 1 : 0) : lerp(1.02, .25, smooth(2.6, 3.6, q)) * smooth(.50, .70, q);
        eye.copy(mine); let turn = 0; if (gentle) { const wave = Math.sin(q * 7) * smooth(1.6, 2, q) * (1 - smooth(3.2, 3.5, q)); if (T < AT.paper) grope(lerp(-.72, -.36, smooth(.3, 1.6, q)), lerp(1.30, 1.50, smooth(.6, 1.8, q)), -4.29 + .06 * wave, { up: [.15, 1, .5 * wave], shut: .06, wide: .5, turns: 3 }); }
        // out of the wall and open, in front of your eyes, long enough for you to see what it is; over them; and down, to where it can hold you
        else if (q < .37) { const u = smooth(0, .10, q), v = smooth(.25, .33, q), c = smooth(.08, .26, q), w = [lerp(lerp(-.245, -.180, c), -.120, v), lerp(lerp(-.140, -.120, c), -.100, v), lerp(-.035, -.008, v)]; turn = -.55 * u; wrist.set(-.76, 1.29, -4.29).lerp(eye.add(V(...w)), u); grope(wrist.x, wrist.y + .003 * Math.sin(q * 140), wrist.z, { up: mix([1, .15, 0], [lerp(.16, .06, v), 1, .02], u), back: mix([0, 1, -.2], [-1, .12, 0], u), shut: lerp(lerp(.5, .02, u), .10, v), wide: 1.2, turns: 26 }); }
        else if (T < AT.off) { const u = smooth(.37, .46, q); turn = lerp(-.55, -.25, u); grope(eye.x + lerp(-.100, -.125, u) + .005 * Math.sin(q * 60), eye.y + lerp(-.130, -.315, u) + .005 * Math.sin(q * 47), eye.z - .03, { up: [.9, .5, .1], back: [-.3, .4, -.8], shut: lerp(.3, .95, u), wide: lerp(.8, .15, u), turns: 20 }); }
        // it goes on after you, straight at your eyes, as far as an arm will go with a wall round its shoulder; and is a hand's breadth short; and gives up
        else if (T < AT.paper) {
          const g = q - (AT.off - AT.burst), c = .5 + .5 * Math.sin(g * 8.5), low = smooth(1.55, 2.3, g), aim = eye.sub(wrist.set(-.70, 1.32, -4.30)).normalize(), snatch = [.05 * Math.sin(g * 5.1), .07 * Math.sin(g * 3.7 + .6)]; turn = lerp(-.80, -.2, low);
          wrist.addScaledVector(aim, .600 + .012 * Math.sin(g * 13)).add(V(0, snatch[0], snatch[1])).lerp(V(-.33, 1.29, -4.20), low); grope(wrist.x, wrist.y, wrist.z, { up: mix([aim.x, aim.y + lerp(.30, -.12, c), aim.z + snatch[1]], [.5, .3, .6], low), back: mix([-.35, 1, .1], [1, .3, 0], low), shut: lerp(.04, .62, c ** 2) * (1 - .6 * low), wide: lerp(1.0, .55, c), elbow: .1, turns: 7 });
        }
        if (turn) he.to({ spine: [.10, turn, 0] }, 6, 1);
        // and then it feels along the wall for the paper, and puts that back
        if (T >= AT.paper) { const g = T - AT.paper, reach = smooth(0, .55, g), draw = smooth(.62, 1.35, g), home = smooth(1.45, 2.0, g); set.paper.lay(lerp(.06, 1, draw), .25 * (1 - draw) + .5 * Math.max(0, Math.sin(t * 2.3)) * smooth(1.4, 2, g)); wrist.set(-.33, 1.30, -4.24).lerp(V(-.445, 1.44, -4.00), reach).lerp(V(-.455, 1.40, -4.215), draw).lerp(V(-.74, 1.29, -4.29), home); grope(wrist.x, wrist.y, wrist.z, { up: mix([.5, .3, .6], [-.9, 0, -.2], home), back: [1, .3, 0], shut: lerp(.2, .65, reach * (1 - home)), wide: .5, elbow: .3, turns: 6 }); if (now("rustle", AT.paper + .62)) s.say("paper", { at: hole }); }
      }
      he.to({ lids: [lids], jaw: [jaw] }, 13, 1); if (U.uTint) U.uTint.value.setScalar(T > AT.burst ? .82 : .74); he.tick(dt);

      // --- what is to be heard, and what goes wrong
      if (T < AT.paper) set.paper.lay(.06 + .02 * breath, .5 + .5 * breath + (T > AT.burst ? .4 : 0)); if (now("another breath", 8.9)) s.say("gap-breath", { at: s.at(-.95, 1.55, -4.2), gain: .55 }); if (now("and again", 10.9)) s.say("gap-breath", { at: s.at(-.95, 1.55, -4.2), gain: .7, rate: .94 }); if (T > AT.back + .8 && T < AT.dark) s.hold(.5); if (T > AT.open - .2 && T < AT.dark) s.stare(.5);
      if (now("crumbs", AT.open - .12)) s.say("crumbs", { at: s.at(-.95, 1.55, -4.18), gain: .8 }); if (now("seam", AT.open + 1.9)) s.say("crumbs", { at: s.at(-.95, 1.50, -4.18), gain: .6, rate: .8 });
      if (gentle) { if (now("out he comes", AT.burst)) { s.say("crumbs", { at: hole }); s.fright(.25, { at: s.at(-.5, 1.4, -4.29), left: false }); } }
      else {
        if (now("dark", AT.dark)) { s.torch(0, AT.light - AT.dark); mate?.light(0, .12); set.jet.out(.2); s.say("puff", { at: s.at(PASSAGE.half, 1.9, -1.55) }); } if (now("in the dark", AT.dark + .45)) s.say("scrape", { at: s.at(-.7, 1.5, -4.2), gain: .9 }); if (now("light again", AT.light)) { mate?.light(1, .5); }
        if (now("nobody", AT.light + .55)) s.mine("relief", .55);
        if (now("flicker", AT.burst - .36)) s.torch(0, .09); if (now("tick", AT.burst - .38)) s.say("crumbs", { at: s.at(-.55, 1.3, -4.28), gain: .7, rate: 1.2 });
        if (now("burst", AT.burst)) {
          s.say("plaster", { at: s.at(-.5, 1.35, -4.27) }); s.say("split", { at: s.at(-.5, 1.35, -4.27), gain: .8 }); set.bells.forEach((b, i) => b.ring(.9 + .1 * Math.sin(i * 7))); s.say("bells", { at: s.at(0, 2.5, -PASSAGE.long + .1), gain: .8 });
          s.fright(1, { at: s.at(-.3, 1.5, -4.25), burn: .35, left: false }); for (let i = 0; i < 5; i++) stage.smoke.puff(s.at(-.50 + .05 * i, 1.32 + .05 * (i % 3), -4.28 + .04 * (i - 2)), { way: V(...[.9 + .3 * i, .15, .2 * (i - 2)]).applyAxisAngle(V(0, 1, 0), set.frame.yaw), size: .10, grow: .55, thick: 1.5, life: 2.2 });
        }
        if (now("scream", AT.burst + .24)) s.mine("scream"); if (now("clap", AT.burst + .29)) { s.say("grab", { own: true }); stage.nerves.blinkNow(.09); } if (now("his", AT.burst + .52)) s.say("wall-scream", { at: s.eyes(he) }); { const g = T - AT.burst; if (g > -.02 && g < .9) s.strike(() => stage.camera.position.clone().add(V(0, .16, 0)), [1, .86, .66], .55, .06, .02); }
        if (now("brace", AT.burst + .42)) s.act("press", { to: () => seat(-PASSAGE.half + .022, 1.345, -3.865), along: [.10, .97, -.1], long: .42 }); if (now("off me", AT.off)) { s.act("shove", { deep: .5 }); s.say("grab", { own: true }); } if (now("bricks", AT.off + .16)) { s.say("thud", { own: true }); s.jerk(.7); } if (T > AT.off && T < AT.paper - .5 && stage.time > hand) { hand = stage.time + .38; s.say("claws", { at: he.spot("hand_l", V()), gain: .5 }); }
      }
      if (now("go", AT.off + 1.05)) { if (!gentle) s.partner("go"); mate?.go({ ahead: 1.25, side: 0, file: false }); } if (now("the door", AT.off + 2.0)) next?.push(gentle ? 1.3 : 2.4);
      // --- and out
      if (T > AT.go) s.walk(d < STOP + .9 ? .62 : 1.0); if (s.first("bell again", T > AT.go && d > 5.1 && d < 6.6)) { set.bells[5].ring(.55); s.say("servant-bell", { at: bell, gain: .7 }); } if (s.pulse("bell again", .1, .9)) s.look(bell, .85, 2); if (s.first("on we go", d > 6.4)) mate?.go(null);
    };
  },
};
