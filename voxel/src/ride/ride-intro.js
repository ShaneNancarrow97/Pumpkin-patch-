import * as THREE from "three";
import { nightMaterial } from "./ride-night.js";
import { createDesk } from "./ride-desk.js";
import { createFlames } from "./ride-fx.js";
import { createKit } from "./ride-kit.js";
import { createPuppet, STAND } from "./ride-puppet.js";
import { createScatter } from "./ride-wood.js";
import { boarding, chained, sash, panelled } from "./ride-carpentry.js";

// What comes before the ride: a few seconds of something that might have been
// on too late, on an old set, when you were too young for it. Blue, grainy,
// slow; six places with nobody in them, and then the title. It is a nod to the
// way such things used to open. The words, the places and the doll are ours.
//
// It is filmed in the ride's own night, with a desk and a scene of its own.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
// When each shot begins, in seconds; and within them, what happens. The cuts fall on the music box's own notes.
export const OPENING = Object.freeze({ boat: 0, music: 2.2, swings: 4.1, doll: 7.28, eyes: 8.7, window: 9.72, slam: 10.5, room: 11.9, door: 12.4, still: 14.1, match: 15.1, strike: 15.5, smile: 16.6, blow: 17.7, title: 18.6, fade: 22.0, end: 23.2 });
export const SHOTS = Object.freeze(["boat", "swings", "doll", "window", "room", "match", "title"]);
export const shotAt = (T) => SHOTS.findLast((s) => T >= OPENING[s]) ?? SHOTS[0];
export const TITLE = Object.freeze(["Who Rides With You", "in the", "Dark?"]);
const INK = [.10, .27, 1];

// The title as it is painted: the first line on a bow, the last one very large and swelling towards its ends.
function lettered() {
  const w = 1536, h = 1024, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), face = (px) => { x.font = `600 ${px}px Fraunces, "Iowan Old Style", Palatino, Georgia, serif`; }; x.fillStyle = x.strokeStyle = "#fff"; x.textBaseline = "alphabetic"; x.textAlign = "left"; x.lineJoin = "round";
  const row = (text, px, fat, put) => { face(px); x.lineWidth = fat; const wide = [...text].map((_, i) => x.measureText(text.slice(0, i)).width), all = x.measureText(text).width; [...text].forEach((ch, i) => { const own = x.measureText(ch).width; x.save(); put((wide[i] + own / 2) / all * 2 - 1); x.fillText(ch, -own / 2, 0); x.strokeText(ch, -own / 2, 0); x.restore(); }); };
  const R = 1180, open = .56; row(TITLE[0], 150, 9, (t) => { const a = t * open; x.translate(w / 2 + Math.sin(a) * R, 330 + R - Math.cos(a) * R); x.rotate(a); x.scale(1, 1.12 + .22 * t * t); });
  row(TITLE[1], 120, 7, (t) => { x.translate(w / 2 + t * 170, 505); }); row(TITLE[2], 330, 17, (t) => { x.translate(w / 2 + t * 440, 850 + 22 * t * t); x.scale(1, 1 + .26 * t * t); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export function createOpening(stage) {
  const { night, wardrobe, models, pictures } = stage, U = night.uniforms, wood = new THREE.Scene(), desk = createDesk(night), flames = createFlames(night), of = (n) => wardrobe.of(n), camera = new THREE.PerspectiveCamera(46, 16 / 9, .045, 60); camera.rotation.order = "YXZ"; wood.add(flames.mesh);
  const sets = {}, owned = [], kit = (seed) => createKit({ seed }), up = (id, k) => { const g = sets[id] ??= new THREE.Group(); g.name = `opening ${id}`; g.visible = false; if (!g.parent) wood.add(g); if (k) { const built = k.build(of, { name: id }); g.add(built); return built; } return g; };
  const hung = (id, k, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(k.build(of, { name: id })); up(id).add(g); return g; }, own = (m) => { owned.push(m); return m; };
  const wild = (seed) => { const k = kit(seed); return (a, b) => a + k.r() * (b - a); };
  const trees = (id, list) => { const s = createScatter(models, list.map(([x, z, scale = 1, turn = 0], i) => ({ name: ["oak-a", "oak-b", "oak-c"][i % 3], x, y: -.2, z, turn: turn + i * 2.1, scale, tone: .9 })), (n) => wardrobe.wood(n), { near: 0, far: 60, cap: list.length }); up(id).add(s.group); owned.push(s); return s; };
  const hat = () => { const k = kit(31); k.turned("denim", [[.070, .004], [.090, .010], [.097, .019], [.094, .021], [.066, .013], [.0635, .012]], { sides: 30, tone: .7 }); k.turned("denim", [[.0635, .010], [.0645, .026], [.064, .052], [.057, .073], [.040, .088], [.018, .094], [0, .095]], { sides: 30, tone: .7 }); k.turned("linen", [[.0655, .013], [.0665, .016], [.0665, .027], [.0655, .030]], { sides: 30, tone: .55 }); return k.build(of, { name: "hat" }); };
  const doll = (id) => { const a = createPuppet({ models, material: own(wardrobe.figure("doll")), name: "doll" }), h = hat(); up(id).add(a.root); wood.add(a.mesh, h); a.twitch = 0; a.carry(h, "head", new THREE.Matrix4().compose(V(.003, .614, -.008), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.06, 0, .12)), V(1.2, 1.1, 1.2))); a.show(false); return a; };

  const shots = {
    // a rowing boat nobody has tied up, and the mist going by
    boat() {
      const r = wild(41), k = kit(41), shore = (x, z) => .5 * smooth(-.6, 3.4, z + .5 * Math.sin(x * .7) + .25 * Math.sin(x * 1.9 + 1)) - .12 + .02 * Math.sin(x * 5 + z * 4);
      k.sheet("mud", 60, 34, (u, v) => { const x = lerp(-9, 9, u), z = lerp(5, -2.4, v); return [x, shore(x, z), z]; }, { tone: .8 });
      const water = own(nightMaterial(night, null, { name: "lake", rough: [0, .10], casts: false, shaded: true, both: true, paint: "body = vec3(.004, .006, .010); { vec2 q = vAt.xz; float a = texture(uNoise, vec3(q * vec2(.16, .42) + vec2(uTime * .012, -uTime * .02), .3 + uTime * .03)).r, b = texture(uNoise, vec3(q * vec2(.5, 1.3) - vec2(uTime * .03, 0.), .7 + uTime * .05)).r; N = normalize(vec3((a - .5) * .26 + (b - .5) * .10, 1., (b - .5) * .34 + (a - .5) * .2)); }", extra: "{ float g = pow(1. - max(dot(N, V), 0.), 4.); sum += (uAirColour * 2.4 + uSky) * g; }" }));
      const lake = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-PI / 2), water); { const n = lake.geometry.attributes.position.count, a = new Float32Array(n * 4).fill(1); lake.geometry.setAttribute("shade", new THREE.BufferAttribute(a, 4)); } lake.position.set(0, 0, -16); lake.userData.casts = false; up("boat", k); up("boat").add(lake);
      const stones = Array.from({ length: 130 }, () => { const x = r(-4.5, 4.5), z = r(-.3, 2.5), s = r(.10, .34); return { name: `rocks:${[0, 1, 3, 4, 5][Math.floor(r(0, 5))]}`, x, y: shore(x, z) - .04 * s, z, turn: r(0, 6.28), scale: s, lean: [r(-.3, .3), r(-.3, .3)], tone: r(.5, 1) }; }), rocks = createScatter(models, stones, (n) => wardrobe.wood(n), { near: 9, far: 40, cap: 130 }); up("boat").add(rocks.group); owned.push(rocks);
      // the hull: seven strakes a side, lapped, from the keel out to the gunwale
      const b = kit(43), L = 3.5, beam = (t) => .66 * (1 - Math.abs(t) ** 2.5) ** .78, sheer = (t) => .46 + .19 * t * t, keel = (t) => .02 + .22 * Math.max(0, Math.abs(t) - .72) ** 1.3 * 3;
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.sheet("planks", 26, 3, (u, v) => { const t = u * 2 - 1, a = (i + v * 1.12) / 6, w = beam(t), y = keel(t) + (sheer(t) - keel(t)) * a ** 1.5, x = w * Math.sin(Math.min(1, a) * PI / 2) + .014 * (1 - v); return [s * x, y, t * L / 2]; }, { tone: .5 + .16 * (i % 2), flip: s > 0, per: .5 });
      for (const s of [-1, 1]) { b.tube("beam", Array.from({ length: 25 }, (_, i) => { const t = i / 12 - 1; return [s * (beam(t) + .012), sheer(t) + .012, t * L / 2]; }), .024, { sides: 6, tone: .7 }); for (let i = 1; i < 9; i++) { const t = i / 4.5 - 1; b.tube("beam", Array.from({ length: 7 }, (_, j) => { const a = j / 6; return [s * (beam(t) * Math.sin(a * PI / 2) - .018), keel(t) + (sheer(t) - keel(t)) * a ** 1.5 + .012, t * L / 2]; }), .013, { sides: 5, tone: .55 }); } }
      for (const z of [-.85, .05, .95]) b.board("planks", 0, .34, z, beam(z / (L / 2)) * 1.86, .032, .24, { tone: .7 }); b.board("beam", 0, .05, 0, .07, .05, L * .8, { tone: .5 }); for (const z of [-L / 2 + .02, L / 2 - .02]) b.board("beam", 0, .40, z, .06, .62, .07, { tone: .6, lean: Math.sign(z) * .14 });
      b.tube("beam", [[-.25, .37, -1.3], [.12, .43, .3], [.75, .62, 2.0]], .019, { sides: 7, tone: .7 }); b.board("planks", .86, .66, 2.26, .13, .02, .55, { turn: .35, lean: -.1, tone: .7 });
      const g = hung("boat", b, -.15, -.06, -1.15); g.rotation.order = "YXZ"; trees("boat", [[-9, -21, 1.3], [-3.5, -24, 1.5, 1], [3.5, -22, 1.25], [9, -25, 1.6, 2], [14, -21, 1.3], [-15, -23, 1.5], [6.4, -.2, 1.2, 1.2]]);
      const back = desk.beam({ group: up("boat"), at: [3.4, 7.5, -19], look: [-.2, .1, -1.0], colour: [560, 600, 680], wide: 24, soft: .9, shadow: true }); desk.beam({ group: up("boat"), at: [-6, 3.4, 1.5], look: [0, .3, -1.2], colour: [92, 100, 116], wide: 34, soft: .9 });
      return { air: [.085, .55, .5, .020], sky: 2.2, tick(t, u) { g.rotation.set(.018 * Math.sin(t * 1.1 + 1), 1.12 + .05 * Math.sin(t * .34), .05 * Math.sin(t * .9)); g.position.y = -.06 + .018 * Math.sin(t * 1.3); back.level = .92 + .08 * Math.sin(t * .8); aim(.95 - .34 * u, 1.20 - .06 * u, 2.45 - .35 * u, -.10, .34, -1.4, 47, .015); } };
    },
    // four swings, one of which somebody is on
    swings() {
      const r = wild(51), k = kit(51), H = 2.42; k.sheet("litter", 44, 44, (u, v) => { const x = lerp(-9, 9, u), z = lerp(3, -15, v); return [x, .03 * Math.sin(x * 1.3 + z) + .02 * Math.sin(z * 2.7), z]; }, { tone: .8, per: .42 });
      for (const z of [.4, -7.4]) for (const s of [-1, 1]) k.tube("rust", [[0, H, z], [s * 1.15, -.1, z + (z > 0 ? .3 : -.3)]], .038, { sides: 10, tone: .7 }); k.tube("rust", [[0, H, .5], [0, H, -7.5]], .045, { sides: 12, tone: .7 });
      for (let i = 0; i < 12; i++) k.tube("rust", [[-4.4, -.1, 1 - i * 1.5], [-4.4, 1.7, 1 - i * 1.5]], .03, { sides: 6, tone: .5 }); for (const y of [.25, 1.0, 1.66]) k.tube("rust", [[-4.4, y, 1.5], [-4.4, y, -16]], .017, { sides: 5, tone: .5 }); up("swings", k);
      const seats = [-.75, -2.4, -4.0, -5.6].map((z, i) => { const s = kit(60 + i); for (const e of [-.23, .23]) { chained(s, [0, 0, e], [0, -1.86, e], .004, { tone: 1, size: 1.05 }); s.tube("rust", [[0, -1.84, e], [0, -1.92, e]], .008, { sides: 5 }); } s.board("planks", 0, -1.93, 0, .20, .034, .56, { tone: 2.6, worn: .01, along: 2 }); return hung("swings", s, 0, H - .04, z); });
      const leaves = Array.from({ length: 26 }, () => ({ name: `branches:${Math.floor(r(0, 3))}`, x: r(-3, 3), y: .01, z: r(-8, 1), turn: r(0, 6.28), scale: r(.5, 1.1), lean: [r(-.1, .1), 0], tone: r(.5, 1) })), litter = createScatter(models, leaves, (n) => wardrobe.wood(n), { near: 5, far: 30, cap: 26 }); up("swings").add(litter.group); owned.push(litter);
      trees("swings", [[-7, -6, 1.2], [-8, -12, 1.4], [-3, -17, 1.4, 1], [3, -19, 1.6], [8, -14, 1.3], [7.5, -7, 1.2, 2], [-7.4, 1, 1.1]]);
      desk.beam({ group: up("swings"), at: [4.6, 4.9, -12.5], look: [-.5, .5, -3.0], colour: [640, 670, 740], wide: 34, soft: .8, leaves: .45, shadow: true }); desk.beam({ group: up("swings"), at: [1.8, 3.2, 3.2], look: [0, .4, -2], colour: [58, 62, 72], wide: 46, soft: .9 });
      return { air: [.062, .45, 1.2, .024], sky: 2.4, tick(t, u, calm) { seats.forEach((s, i) => { const big = i === 1 ? (calm ? .16 : lerp(.16, .52, smooth(.1, .95, u))) : [.10, 0, .05, .07][i]; s.rotation.z = big * Math.sin(t * 2.28 + i * 1.7); s.rotation.y = .05 * Math.sin(t * .8 + i * 2); }); aim(.98 - .14 * u, 1.02, .55 - .55 * u, -.42, .78, -3.4, 52, -.035); } };
    },
    // the attic, and the one who lives in it
    doll() {
      const r = wild(71), k = kit(71); boarding(k, "planks", -2.6, 2.6, 0, (x) => 2.75 - Math.abs(x) * .92, -3.3, { wide: .2, gap: .02, tone: .55, holes: [[.55, 1.15, .85, 1.55]] }); for (let i = 0; i < 26; i++) k.board("planks", -2.6 + i * .21, -.02, -1, .2, .04, 5, { tone: .55, along: 2 });
      for (const s of [-1, 1]) { for (let i = 0; i < 11; i++) { const h = (i + .5) / 11; k.board("planks", s * (.02 + h * 2.7), 2.78 - h * 2.5, -1, .28, .03, 5, { roll: -s * .743, tone: .5, along: 2 }); } for (const z of [-2.7, -1.9, -1.1, -.3]) k.board("beam", s * 1.32, 1.46, z, 3.55, .10, .08, { roll: -s * .743, tone: .55, along: 0 }); } for (const z of [-2.7, -1.1]) k.board("beam", 0, 1.86, z, 2, .10, .08, { tone: .55 });
      sash(k, .85, .86, .58, .68, -3.26, { panes: [2, 2], tone: .7 }); k.board("planks", -.42, .16, -.78, .74, .32, .44, { tone: .6, worn: .02 }); k.board("rust", -.42, .24, -.56, .76, .035, .01, { tone: .8 }); k.at({ x: .92, y: 0, z: -1.7, turn: .5 }, () => { k.board("planks", 0, .24, 0, .8, .48, .5, { tone: .5, worn: .02 }); k.board("planks", .05, .60, 0, .46, .24, .34, { tone: .6, worn: .02, turn: .3 }); }); for (let i = 0; i < 5; i++) k.board("linen", 1.5 - i * .03, .06 + i * .07, -1.0, .34, .06, .46, { turn: r(-.2, .2), tone: .5 }); up("doll", k);
      const a = doll("doll"), sit = { ...STAND, hips: [0, -.262, 0, -.05, 0, 0], spine: [.12, 0, .06], head: [.30, .5, .16], jaw: [0], lids: [1], armL: [.24, -.84, .30, .15, 0, 0, 0, .3, .1, .3], armR: [.24, -.84, .30, .15, 0, 0, 0, .3, .1, .3], legL: [.03, .06, .20, -.75, 0, 0], legR: [.03, .05, .23, -.75, 0, 0] }; a.root.position.set(-.30, .32 - .04, -.70); a.root.rotation.y = .42; a.set(sit);
      desk.beam({ group: up("doll"), at: [2.1, 2.7, -7.2], look: [-.55, .35, -.75], colour: [420, 440, 480], wide: 22, soft: .4, shadow: true }); const side = desk.lamp({ group: up("doll"), at: [.75, 1.0, .05], colour: [.62, .66, .74], reach: 9 }); let opened = false;
      return { air: [.075, .35, 2, .05], sky: .25, players: [a], begin() { opened = false; a.set(sit); a.look.at = camera.position; a.look.head = a.look.square = 0; }, tick(t, u, calm) { const v = calm ? 0 : smooth(OPENING.eyes, OPENING.eyes + .55, t); a.look.head = v * .9; a.look.square = v * .7; a.look.reach = 2; a.look.tilt = .20 * v; if (!calm && !opened && t > OPENING.eyes + .22) { opened = true; a.to({ lids: [0] }, 9, .8); } side.level = 1 + .7 * v; aim(.22 - .10 * u, .80, .22 - .12 * u, -.17, .70, -.75, 40 - 5 * u, .03); } };
    },
    // a shutter that will not stay shut
    window() {
      const k = kit(81); boarding(k, "planks", -1.7, 2.6, 0, 2.8, -1.45, { wide: .22, gap: .004, tone: .5, holes: [[-.42, .62, .82, 2.22]] }); sash(k, .1, .84, 1.0, 1.36, -1.42, { panes: [2, 3], tone: .8, deep: .13 }); k.board("beam", .1, .62, -1.18, 1.5, .05, .5, { tone: .6 }); k.board("planks", 0, -.02, 0, 6, .04, 4, { tone: .4 });
      for (let i = 0; i < 5; i++) { const x = -1.0 + i * .36, z = -.35 + i * .06; k.at({ x, y: 0, z }, () => k.turned("beam", [[.03, 0], [.03, .2], [.018, .24], [.032, .34], [.02, .5], [.026, .66], [.017, .74], [.03, .8]], { sides: 10, tone: .45 })); } k.tube("beam", [[-1.6, .82, -.42], [.9, .82, 0]], .042, { sides: 10, tone: .5 }); up("window", k);
      const s = kit(83), W = .52, H = 1.36; for (const x of [.03, W - .03]) s.board("beam", x, H / 2, 0, .06, H, .036, { tone: .8 }); for (const y of [.03, H / 2, H - .03]) s.board("beam", W / 2, y, 0, W, .07, .036, { tone: .8 }); for (let i = 0; i < 17; i++) { const y = .10 + i * .0725; if (Math.abs(y - H / 2) > .04 && i !== 5) s.board("beam", W / 2, y, 0, W - .1, .062, .009, { lean: .72, tone: .85, roll: i === 11 ? .12 : 0 }); }
      const fill = desk.lamp({ group: up("window"), at: [.9, 1.5, .3], colour: [.35, .38, .44], reach: 12 }), leaf = hung("window", s, -.42, .84, -1.30); trees("window", [[1.6, -6.4, 1.1], [-2.4, -8, 1.3, 1], [4, -9, 1.3]]);
      const moon = desk.beam({ group: up("window"), at: [2.7, 3.7, -8.4], look: [-.2, 1.1, -.4], colour: [430, 455, 500], wide: 26, soft: .6, shadow: true }), storm = desk.lamp({ group: up("window"), at: [1.2, 2.7, -3.0], colour: [6, 6.6, 7.4], level: 0, reach: 22 }), O = OPENING;
      return { air: [.055, .3, 2, .04], sky: .9, tick(t, u, calm) { const q = t - O.slam, swing = q < 0 ? 1.45 - 1.35 * smooth(-.34, 0, q) ** 2.2 : .10 + 1.0 * Math.exp(-q * 1.2) * Math.abs(Math.sin(q * 3.6)); leaf.rotation.y = -(calm ? .7 + .2 * Math.sin(t * 1.4) : swing); fill.level = 1; storm.level = calm ? 0 : 1.4 * Math.exp(-Math.max(0, q) * 5) * (q > 0 ? 1 : 0); moon.level = 1.3; const j = calm || q < 0 ? 0 : .012 * Math.exp(-q * 7) * Math.sin(q * 60); aim(.78 - .14 * u, 1.18 + j, .72 - .12 * u, -.10, 1.40, -1.4, 45, -.09 + j); } };
    },
    // a room, a chair, and a door that was shut
    room() {
      const k = kit(91); for (let i = 0; i < 24; i++) k.board("planks", -2.5 + i * .215, -.02, -1.4, .21, .04, 6, { tone: .55, along: 2 }); boarding(k, "planks", -2.5, 2.6, 0, 2.7, -3.6, { wide: .24, gap: .004, tone: .5, holes: [[-1.05, -.05, 0, 2.05]] }); k.at({ x: 2.55, turn: -PI / 2 }, () => boarding(k, "planks", -4, 2, 0, 2.7, 0, { wide: .24, gap: .004, tone: .45 })); k.at({ x: -2.5, turn: PI / 2 }, () => boarding(k, "planks", -2, 4, 0, 2.7, 0, { wide: .24, gap: .004, tone: .45 })); k.board("planks", 0, 2.72, -1.4, 5.2, .05, 6, { tone: .35 });
      for (const x of [-1.10, 0]) k.board("beam", x, 1.04, -3.55, .11, 2.1, .12, { tone: .8 }); k.board("beam", -.55, 2.12, -3.55, 1.24, .12, .12, { tone: .8 }); for (let i = 0; i < 4; i++) k.board("planks", .55 - .3 * i, -.02, -5 - i * .2, 3, .04, 1.4, { tone: .4 }); up("room", k);
      const d = kit(93); panelled(d, .98, 2.03, { tone: .75 }); const door = hung("room", d, -1.04, 0, -3.56), c = kit(95), pole = (a, b, w = .017) => c.tube("beam", [a, b], w, { sides: 8, tone: .8 });
      // the rocking chair
      for (const s of [-1, 1]) { c.tube("beam", Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * 1.12; return [s * .24, .86 - Math.cos(a) * .84, Math.sin(a) * .84]; }), .021, { sides: 7, tone: .85 }); pole([s * .24, .06, .24], [s * .24, .40, .23]); pole([s * .24, .06, -.23], [s * .22, .42, -.21]); pole([s * .22, .42, -.21], [s * .20, 1.16, -.36], .02); pole([s * .24, .40, .23], [s * .25, .64, .20]); pole([s * .26, .64, .26], [s * .215, .66, -.25], .023); } c.board("planks", 0, .42, .01, .52, .035, .48, { tone: .9, worn: .012 }); for (const y of [.62, .78, .94, 1.08]) c.board("beam", 0, y, -.255 - (y - .62) * .21, .42, .055, .016, { tone: .85, lean: .2 });
      const chair = hung("room", c, .62, 0, -1.95), rock = new THREE.Group(); up("room").add(rock); const a = doll("room"); rock.add(a.root); a.root.position.set(0, .16, .06); const sit = { ...STAND, hips: [0, 0, 0, -.12, 0, 0], spine: [.05, 0, 0], head: [.10, 0, .10], lids: [0], armL: [.45, -.72, .34, .2, 0, 0, 0, .3, .1, .3], armR: [.45, -.72, .34, .2, 0, 0, 0, .3, .1, .3], legL: [.02, .13, .18, -.6, 0, 0], legR: [.02, .13, .18, -.6, 0, 0] }; a.set(sit);
      const O = OPENING; desk.beam({ group: up("room"), at: [-2.7, 2.6, -8.4], look: [.35, .35, -1.6], colour: [560, 590, 650], wide: 24, soft: .5, shadow: true }); const low = desk.lamp({ group: up("room"), at: [-.4, 1.5, .4], colour: [.42, .45, .52], reach: 12 });
      return { air: [.060, .35, 2, .04], sky: .15, players: [a], begin() { a.set(sit); a.look.at = camera.position; }, tick(t, u, calm) { const v = smooth(O.door, O.still + .3, t); door.rotation.y = -(.015 + 1.75 * v * v * (1 - .25 * v)); low.level = 1; const on = calm ? .3 : 1 - smooth(O.still - .06, O.still, t); chair.rotation.x = rock.rotation.x = .17 * on * Math.sin(t * 3.0); chair.rotation.y = rock.rotation.y = -.22; for (const g of [chair, rock]) g.position.set(.62, .02 * Math.abs(chair.rotation.x), -1.95); const turn = calm ? 0 : smooth(O.still, O.still + .4, t); a.look.head = turn; a.look.square = .5 * turn; a.look.reach = 2; aim(-.30 + .10 * u, 1.02 - .06 * u, .62 - .42 * u, .10, .72, -2.6, 48 - 4 * u, .02); } };
    },
    // somebody strikes a match, close to
    match() {
      up("match"); const a = doll("match"), O = OPENING, stick = kit(97); stick.tube("straw", [[0, 0, 0], [0, .052, 0]], .0019, { sides: 5, tone: 1.2 }); stick.turned("rust", [[.0018, .050], [.0030, .053], [.0026, .058], [0, .060]], { sides: 7, tone: .4 }); const wand = hung("match", stick), tip = V(), fire = flames.light(tip, { high: .052, wide: .017, level: 0 }), lamp = desk.lamp({ group: up("match"), at: [0, 0, 0], colour: [.46, .40, .34], level: 0, reach: 12 }); let lit = false, grin = false;
      const hold = { ...STAND, spine: [.04, 0, 0], head: [.06, 0, 0], jaw: [0], lids: [.25], armL: [.2, -.9, .1, 0, 0, 0, 0, .3, .1, .3], armR: [.12, .42, .80, .25, 0, 0, 0, .3, .1, .3] }; a.root.position.set(0, .5, -.56);
      return { air: [.03, .3, 2, .02], sky: .06, players: [a], begin() { lit = grin = false; fire.level = lamp.level = 0; a.set(hold); a.look.at = camera.position; }, tick(t, u, calm, dt) {
        a.look.head = .7; a.look.square = .6; a.look.tilt = .12 * smooth(O.smile, O.blow, t); if (!grin && t > O.smile) { grin = true; if (!calm) a.to({ jaw: [.55], lids: [0] }, 3, .9); } a.spot("hand_r", tip); wand.position.copy(tip); wand.position.y += .012; wand.rotation.z = .16; tip.copy(wand.position).add(V(-.009, .054, 0)); lamp.at.copy(tip).add(V(0, .03, .05));
        const on = t > O.strike && t < O.blow ? 1 : 0, flare = on * (1 + 1.6 * Math.exp(-(t - O.strike) * 5)); fire.level += (Math.min(1.4, flare) - fire.level) * (1 - Math.exp(-dt * (on ? 16 : 40))); lamp.level = fire.level * (.9 + .1 * Math.sin(t * 17) * Math.sin(t * 11)); if (on !== lit) lit = on; aim(.015, 1.075, .02 - .07 * u, -.012, 1.062, -.56, 30 - 3 * u, 0); } };
    },
    title() {
      const map = typeof document === "undefined" ? null : lettered(), level = { value: 1 }, mat = own(nightMaterial(night, null, { name: "title", casts: false, alpha: "ink", uniforms: { map: { value: map }, uLevel: level }, pars: "uniform float uLevel;", paint: "float ink = smoothstep(.35, .62, texel.a - .30 * (textureLod(uNoise, vec3(vUv * vec2(9., 6.), .4), 0.).r - .35)); if (ink < .02) discard;", extra: "sum = vec3(.125) * uLevel * (.86 + .28 * texture(uNoise, vec3(vUv * 3., uTime * .05)).r);" })); if (map) owned.push(map);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), mat); board.position.set(0, 1, -1.12); board.userData.casts = false; up("title").add(board);
      return { air: [0, .3, 2, 0], sky: 0, tick(t, u) { const v = t - OPENING.title; level.value = smooth(0, .12, v) * (1 + 1.5 * Math.exp(-v * 4)) * (1 - smooth(OPENING.fade, OPENING.end - .3, t)); aim(0, .985, 0, 0, .985, -1, 50 - 3.5 * u, 0); camera.position.z = Math.max(0, .62 / Math.max(.6, camera.aspect) - .36) * 1.35; } };
    },
  };
  const at = V(), aim = (x, y, z, ax, ay, az, fov, roll) => { camera.position.set(x, y, z); camera.lookAt(at.set(ax, ay, az)); camera.rotation.z += roll; camera.fov = fov * (camera.aspect < 1.2 ? 1.25 : 1); };
  const made = {}, eye = stage.picture.eye, before = { tone: eye.tone, grain: eye.grain, exposure: eye.exposure, light: eye.light, open: eye.open, squeeze: eye.squeeze, daze: eye.daze, fringe: eye.fringe, burn: eye.burn, pulse: eye.pulse };
  let T = 0, shot = "", base = 0, clock = 0; const said = [], done = new Set();
  // What the sound desk needs to know of a ride, while there is not one.
  const still = { getWorldPosition: (v) => v.set(0, -40, 0), localToWorld: (v) => v }, ear = { camera, nerves: { fear: 0, dread: .1, held: 1 }, cues: { quiet: .35, beds: new Map() }, along: 0, inside: 0, voice: stage.voice, tractor: still, wagon: still, heard: () => said.splice(0) };
  const say = (name, o = {}) => said.push({ name, at: null, aboard: null, of: null, t: T, ...o }), once = (key, when) => when && !done.has(key) && !!done.add(key);
  const api = {
    wood, camera, ear, get T() { return T; }, get shot() { return shot; }, get over() { return T >= OPENING.end; },
    build() { for (const s of SHOTS) made[s] ??= shots[s](); return api; },
    // Every place in it once, so that nothing is made for the first time while it runs.
    rehearse(renderer, size) { for (const s of SHOTS) { api.start(); T = OPENING[s] + .6; api.tick(.02); api.render(renderer, size); } api.start(); api.close(); said.length = 0; },
    start() { T = 0; shot = ""; for (const s of SHOTS) { sets[s].visible = false; for (const a of made[s].players ?? []) a.show(false); } done.clear(); said.length = 0; ear.cues.beds.clear(); },
    tick(dt) {
      T += dt; const name = shotAt(T), calm = stage.gentle || stage.steady; if (name !== shot) { if (shot) { sets[shot].visible = false; for (const a of made[shot].players ?? []) a.show(false); } shot = name; sets[name].visible = true; for (const a of made[name].players ?? []) a.show(true); made[name].begin?.(); for (const s of owned) s.again?.(); clock -= 60; }
      clock += dt; const m = made[name], from = OPENING[name], to = OPENING[SHOTS[SHOTS.indexOf(name) + 1]] ?? OPENING.end, u = clamp((T - from) / (to - from)); m.tick(T, stage.steady ? .5 : u, calm, dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
      // nothing of the ride's own light here
      U.uTorchColour.value.set(0, 0, 0); U.uHeadColour.value.set(0, 0, 0); U.uNearColour.value.set(0, 0, 0); U.uFlashColour.value.set(0, 0, 0); U.uPuffs.value = 0; const [a, b, c, d] = m.air; U.uAir.value.set(a, b, c, d); U.uAirColour.value.set(.030, .038, .050).multiplyScalar(m.sky); U.uSky.value.set(.014, .016, .020).multiplyScalar(m.sky); U.uMoonColour.value.set(.05, .06, .075).multiplyScalar(m.sky);
      wood.updateMatrixWorld(); for (const p of m.players ?? []) p.tick(dt); const ahead = camera.getWorldDirection(V()); for (const s of owned) if (s.fill && s.group.parent.visible) s.fill(camera.position, ahead, undefined, undefined); desk.tick(dt, clock + 900, camera.position); flames.tick(camera.position);
      const cut = name === "boat" ? smooth(0, 1.3, T) : smooth(from, from + .16, T), dip = name === "title" ? 1 : 1 - smooth(to - .12, to, T); eye.light = cut * dip; eye.tone = [...INK, 1]; eye.grain = .115; eye.exposure = 1.15; eye.open = 1; eye.squeeze = .12; eye.daze = .22; eye.fringe = 2.2; eye.burn = eye.pulse = 0; hear(calm);
    },
    render(renderer, { width, height, to = null }) { const a = width / height; if (Math.abs(camera.aspect - a) > 1e-3) { camera.aspect = a; camera.updateProjectionMatrix(); } stage.picture.render(renderer, wood, camera, { seconds: clock + 900, width, height, to }); },
    // The picture is given back as it was; the ride's own light is put up again by its next moment.
    close() { Object.assign(eye, before); if (shot) { sets[shot].visible = false; for (const a of made[shot].players ?? []) a.show(false); } shot = ""; U.uAir.value.copy(air); },
    dispose() { desk.lamps.length = desk.beams.length = 0; for (const o of owned) { o.userData?.depth?.dispose(); o.dispose?.(); } flames.dispose(); wood.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh) m.geometry.dispose(); }); },
  };
  const air = U.uAir.value.clone();
  // Everything to be heard in it.
  function hear(calm) { heard({ T, calm, say, once, beds: ear.cues.beds, camera, shot }); }
  return api;
}

export function heard({ T, calm, say, once, beds, camera, shot }) {
  const O = OPENING, at = (x, y, z) => V(x, y, z), on = (key, when) => once(key, T >= when && T < when + 1); beds.set("boat", { gain: shot === "boat" ? .9 : 0 }); beds.set("swing", { gain: shot === "swings" ? .8 : 0, at: at(0, 1, -2.4) }); beds.set("whispers", { gain: shot === "room" || shot === "match" ? .22 : 0 });
  if (on("wind", .1)) say("gust", { gain: 1.2 }); if (on("knock", 1.2)) say("creak", { at: at(-.2, .3, -1.2) }); if (on("tune", O.music)) say("music-box", { rate: .85, gain: .8, own: true });
  if (on("swings", O.swings)) say("gust", { gain: 1 }); if (on("attic", O.doll)) say("attic", { at: at(.8, .5, -2.5) }); if (!calm && on("neck", O.eyes)) say("neck", { at: at(-.3, .8, -.7), gain: .5 }); if (!calm && on("giggle", O.eyes + .35)) say("giggle", { at: at(-.3, .8, -.7), gain: .7 });
  if (!calm && on("shutter", O.slam)) { say("shutter", { at: at(-.4, 1.4, -1.4) }); say("thunder-far", { gain: 1.2 }); } if (!calm && on("shutter2", O.slam + .87)) say("shutter", { at: at(-.4, 1.4, -1.4), gain: .4 }); if (on("chair", O.room + .1)) say("creak", { at: at(.6, .2, -2), gain: 1.1 }); if (on("door", O.door)) say("gate", { at: at(-1, 1, -3.5), gain: .5, rate: 1.15 }); if (on("chair2", O.room + 1.2)) say("creak", { at: at(.6, .2, -2), gain: 1.1 });
  if (on("match", O.strike - .12)) say("match", { at: at(0, 1, -.4), gain: 1.4 }); if (!calm && on("breath", O.smile + .2)) say("hum", { at: at(0, 1.05, -.5), gain: .6 }); if (on("blow", O.blow - .1)) say("puff", { at: at(0, 1, -.4), gain: 1.3 }); if (on("title", O.title - .05)) say("title", { gain: calm ? .5 : 1 }); if (on("bell", O.title + 1.6)) say("bell", { gain: .5 });
}
