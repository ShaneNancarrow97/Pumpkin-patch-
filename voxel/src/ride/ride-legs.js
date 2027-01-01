import * as THREE from "three";
import { nightMaterial } from "./ride-night.js";
import { SHADOW } from "./ride-picture.js";

// Spiders' legs, by the hundred.
//
// A leg is told whose it is, where it starts and where its foot is wanted, and
// takes the pose that a living spider's could: `stance` works the joints, and
// where they will not go the foot stops short. It is never longer than it is, its
// knee and ankle fold one way only, and its hip has an end to its socket.
//
// The card does the folding, a whole leg at a time, so that all the legs in the
// ride are three drawings, a fine one for those at your face, one with fewer
// hairs for those about you and a plain one for the rest. All of them cast the
// plain one's shadow.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), PI = Math.PI;

// ---- what a spider's leg can do ----------------------------------------------------------------------------------
// The four parts of a leg a metre long, from the hip: the thigh, the shin (with the knee-cap, which does not bend on it), the foot and the toe.
export const JOINTS = Object.freeze([.315, .335, .225, .125]);
// The knee, the ankle and the toe are hinges. They fold under the leg, never the other way: there is no muscle in a spider that opens them, only the pressure of its blood. Running, the ankle goes half as far as the knee (70 and 36 degrees in a tarantula's foreleg); this is how far each part has turned from the thigh for one turn of the knee. And as far as a knee goes, and how nearly straight it gets.
export const BENT = Object.freeze([0, 1, 1.5, 1.75]), KNEE = Object.freeze([.06, 2.2]);
// The hip is a ball in a socket. It swings the thigh fore and aft (0 is straight ahead, a quarter turn straight out to its own side), for the four pairs, front to back: a tube spider carries three of them forward, where others carry two. It raises and lowers it from the level of the body; and it rolls it a little about its own length.
export const SWING = Object.freeze([[-.35, 1.40], [-.10, 1.80], [.12, 2.30], [1.35, 3.00]].map(Object.freeze)), RAISE = Object.freeze([-1.10, 1.45]), ROLL = .95;

const STEPS = 256, ALONG = new Float64Array(STEPS + 1), UNDER = new Float64Array(STEPS + 1), FAR = new Float64Array(STEPS + 1);
for (let i = 0; i <= STEPS; i++) { const b = KNEE[0] + i / STEPS * (KNEE[1] - KNEE[0]); let x = 0, y = 0; for (let k = 0; k < 4; k++) { x += JOINTS[k] * Math.cos(BENT[k] * b); y += JOINTS[k] * Math.sin(BENT[k] * b); } ALONG[i] = x; UNDER[i] = y; FAR[i] = Math.hypot(x, y); }
// The nearest to its own hip that a foot can come, and the furthest, in lengths of the leg.
export const FOLDED = FAR[STEPS], REACH = FAR[0];

// How steeply over its back a foot can be held (the sine of it) when it is `r` lengths of the leg from its hip: the more the knee is bent, the further the thigh has to be raised for it.
export function highest(r) { const q = clamp(r, FOLDED, REACH); let i = 0, j = STEPS; while (j - i > 1) { const m = (i + j) >> 1; if (FAR[m] >= q) i = m; else j = m; } return Math.sin(clamp(RAISE[1] - Math.atan2(UNDER[i], ALONG[i]), -PI / 2, PI / 2)); }

// The pose that brings the foot of a leg of this `pair` (0 the front one) to a place: `f` ahead of its hip, `o` out to its own side and `v` up its back, in lengths of the leg. The leg stands upright on the body, its knee up, unless it has to roll to get there or `knee` (the same three) asks it to; neither rolls it further than it goes. `after`: the swing of the leg before it, which it does not cross.
// It tells the swing, the raise and the roll of the thigh, the bend of the knee, where the foot has really got to, and by how much it `missed`.
export function stance(pair, f, o, v, knee = null, after = -9, out = { swing: 0, raise: 0, roll: 0, bend: 0, f: 0, o: 0, v: 0, missed: 0 }) {
  const far = Math.hypot(f, o, v) || 1e-9, r = clamp(far, FOLDED, REACH), k = r / far, tf = f * k, to = o * k, tv = v * k; let i = 0, j = STEPS; while (j - i > 1) { const m = (i + j) >> 1; if (FAR[m] >= r) i = m; else j = m; }
  let at = i + clamp((FAR[i] - r) / Math.max(1e-9, FAR[i] - FAR[j])), x = 0, y = 0, roll = 0, raise = 0, swing = 0, H = 0; const read = () => { const n = Math.min(STEPS - 1, Math.floor(at)), t = at - n; x = ALONG[n] + (ALONG[n + 1] - ALONG[n]) * t; y = UNDER[n] + (UNDER[n + 1] - UNDER[n]) * t; }; read();
  const lo = Math.max(SWING[pair][0], Math.min(after, SWING[pair][1])), hi = SWING[pair][1], mid = (lo + hi) / 2; let way = Math.atan2(to, tf); while (way < mid - PI) way += 2 * PI; while (way > mid + PI) way -= 2 * PI;
  // the thigh, for a given roll: as a gun is laid, raised first and then swung
  const lay = () => { const c = y * Math.cos(roll), A = Math.hypot(x, c), q = clamp(tv / A, -1, 1); raise = Math.asin(q) + Math.atan2(c, x); H = A * Math.sqrt(1 - q * q); swing = way + Math.atan2(y * Math.sin(roll), H); }; lay();
  if (knee) {
    // The leg turned about the line from hip to foot until its knee is on that side; what that comes to as a roll of the thigh, and as much of it as the hip allows. A wish along the line itself says nothing, and one shorter than 1 is only partly followed: so a knee can be brought round, and need not jump.
    const px = tf / r, py = to / r, pz = tv / r, l = Math.hypot(px, py), a0 = Math.atan2(y, x), c0 = Math.cos(a0), s0 = Math.sin(a0), m = Math.hypot(knee[0], knee[1], knee[2]);
    if (l > .02 && m > 1e-6) {
      const ex = -py / l, ey = px / l, dx = -pz * px / l, dy = -pz * py / l, side = (ex * knee[0] + ey * knee[1]) / m, up = (dx * knee[0] + dy * knee[1] + l * knee[2]) / m, clear = clamp((Math.hypot(side, up) - .10) / .30), psi = (up >= 0 ? clamp(Math.atan2(side, up), -1.35, 1.35) : 1.35 * clamp(side / Math.hypot(side, up) / Math.sin(1.35), -1, 1)) * clear * clear * (3 - 2 * clear);
      const cp = Math.cos(psi), sp = Math.sin(psi), qx = dx * cp + ex * sp, qy = dy * cp + ey * sp, qz = l * cp, ux = c0 * px + s0 * qx, uy = c0 * py + s0 * qy, uz = c0 * pz + s0 * qz, kx = c0 * qx - s0 * px, ky = c0 * qy - s0 * py, kz = c0 * qz - s0 * pz, h = Math.hypot(ux, uy);
      if (h > 1e-4) { const wish = Math.min(1, m) * clamp(Math.atan2((-uy * kx + ux * ky) / h, (-uz * (ux * kx + uy * ky) / h) + h * kz), -ROLL, ROLL); roll = wish; lay();
        // the further it rolls, the less it has to be raised
        if (raise > RAISE[1] || raise < RAISE[0]) { const end = raise > RAISE[1] ? Math.sign(wish) * ROLL : 0, fits = () => raise <= RAISE[1] && raise >= RAISE[0]; roll = end; lay(); if (fits()) { let no = wish, yes = end; for (let n = 0; n < 9; n++) { roll = (no + yes) / 2; lay(); if (fits()) yes = roll; else no = roll; } roll = yes; lay(); } } }
    }
  }
  // Too steep for it to stand upright: then its knee goes out to the side, as far as it must (the last pair's forward, the others' back).
  if (raise > RAISE[1] && Math.abs(roll) < ROLL) { const no0 = roll, end = roll ? Math.sign(roll) * ROLL : pair < 3 ? ROLL : -ROLL; roll = end; lay(); if (raise <= RAISE[1]) { let no = no0, yes = end; for (let n = 0; n < 9; n++) { roll = (no + yes) / 2; lay(); if (raise <= RAISE[1]) yes = roll; else no = roll; } roll = yes; lay(); } }
  if (swing < lo || swing > hi) { const end = swing < lo ? lo : hi, need = end - way, most = Math.sqrt(Math.max(0, x * x + y * y - tv * tv)); roll = Math.abs(need) >= PI / 2 ? Math.sign(need) * ROLL : clamp(Math.asin(clamp(Math.sin(need) * most / Math.max(1e-6, y), -1, 1)), -ROLL, ROLL); lay(); swing = clamp(swing, lo, hi); }
  if (raise < RAISE[0] || raise > RAISE[1]) {
    // it cannot be carried so high, or so low: then as near as folding it more or less will bring it
    raise = clamp(raise, RAISE[0], RAISE[1]); const cr = Math.cos(raise), sr = Math.sin(raise), cq = Math.cos(roll), sq = Math.sin(roll), flat = Math.hypot(tf, to), miss = (n) => { at = n; read(); const c = y * cq, h = x * cr + c * sr, e = Math.hypot(h, y * sq) * Math.sign(h) - flat, g = x * sr - c * cr - tv; return e * e + g * g; };
    let best = 0, least = 9; for (let n = 0; n <= 16; n++) { const e = miss(n * STEPS / 16); if (e < least) { least = e; best = n * STEPS / 16; } } for (let step = STEPS / 32; step > .4; step /= 2) for (const n of [best - step, best + step]) if (n >= 0 && n <= STEPS) { const e = miss(n); if (e < least) { least = e; best = n; } } miss(best); H = x * cr + y * cq * sr; swing = clamp(way + Math.atan2(y * sq, H), lo, hi);
  }
  const cs = Math.cos(swing), ss = Math.sin(swing), cr = Math.cos(raise), sr = Math.sin(raise), cq = Math.cos(roll), sq = Math.sin(roll), h = x * cr + y * cq * sr, w = -y * sq; out.swing = swing; out.raise = raise; out.roll = roll; out.bend = KNEE[0] + at / STEPS * (KNEE[1] - KNEE[0]); out.f = h * cs - w * ss; out.o = h * ss + w * cs; out.v = x * sr - y * cq * cr; out.missed = Math.hypot(out.f - f, out.o - o, out.v - v); return out;
}

// Where the joints of such a pose are, from the hip, in the same three directions and in lengths of the leg: [knee, ankle, toe, foot], twelve numbers.
export function joints(pose, out = new Float64Array(12)) {
  const cs = Math.cos(pose.swing), ss = Math.sin(pose.swing), cr = Math.cos(pose.raise), sr = Math.sin(pose.raise), cq = Math.cos(pose.roll), sq = Math.sin(pose.roll), a = [cr * cs, cr * ss, sr], b = [-sr * cs * cq - ss * sq, -sr * ss * cq + cs * sq, cr * cq]; let x = 0, y = 0;
  for (let k = 0; k < 4; k++) { x += JOINTS[k] * Math.cos(BENT[k] * pose.bend); y -= JOINTS[k] * Math.sin(BENT[k] * pose.bend); for (let i = 0; i < 3; i++) out[k * 3 + i] = a[i] * x + b[i] * y; } return out;
}

// What a spider is made of, told by the fourth part of its shade: 0 its shell, a third the velvet of its belly, two thirds the jaws, 1 its eyes.
const SPIDER = /* glsl */`
  float stuff = vShade.a, belly = smoothstep(.08, .28, stuff) * (1. - smoothstep(.40, .54, stuff)), jaws = smoothstep(.52, .62, stuff) * (1. - smoothstep(.72, .84, stuff)), eyes = smoothstep(.86, .97, stuff);
  dark = 1.; float edge = 1. - max(dot(N, V), 0.);
  // velvet takes the light at its edges, where the hairs stand up into it
  body *= mix(1., .55 + 1.9 * edge * edge, belly); body += vec3(.013, .009, .024) * belly * edge; rough = mix(rough, .82, belly);
  // two stripes down each jaw shine as a beetle's back does: yellow-green looked at squarely, then green, then blue as they turn away
  float stripe = jaws * smoothstep(.030, .110, body.g); F0 = mix(F0, mix(mix(vec3(.46, .66, .06), vec3(.05, .62, .20), smoothstep(.03, .34, edge)), vec3(.04, .30, .46), smoothstep(.46, .92, edge)), stripe * .92); rough = mix(rough, .24, stripe * .6);
  body *= mix(1., .07, eyes); F0 = mix(F0, vec3(.07), eyes); rough = mix(rough, .10, eyes);`;
// An animal's eyes throw a torch straight back at whoever is holding it: a spark in the middle of a black bead.
const SPIDER_EYES = /* glsl */`
  if (stripe > .01) { sum += stripe * body * STRIPES; if (uTorchColour.x > 0.) { vec3 to = uTorchAt - vAt; float d = length(to); to /= d; sum += stripe * (body * 2.2 + F0 * .10) * uTorchColour * max(dot(N, to), 0.) * pow(max(dot(to, V), 0.), 12.) * beam(dot(-to, uTorchAim)) * .016 / (1. + d * d * .10); } }
  if (stuff > .8 && uTorchColour.x > 0.) { vec3 to = uTorchAt - vAt; float d = length(to); to /= d; sum += eyes * uTorchColour * vec3(.55, .95, .80) * (.03 + 1.5 * pow(max(dot(N, V), 0.), 22.)) * pow(max(dot(to, V), 0.), 90.) * (beam(dot(-to, uTorchAim)) + .012) * .042 / (1. + d * .10); }`;
export const spiderMaterial = (night, surface, o = {}) => { const m = nightMaterial(night, surface, { name: "spider", shaded: true, bump: 1.1, rough: [.86, 0], ...o, paint: SPIDER, extra: SPIDER_EYES.replace("STRIPES", ".045") }); m.side = THREE.DoubleSide; if (m.userData.depth) m.userData.depth.side = THREE.DoubleSide; return m; };
// The legs': the same, and what is deep in a hole is black.
export const legMaterial = (night, surface) => { const m = nightMaterial(night, surface, { name: "legs", shaded: true, joints: true, tint: 1.35, bump: 1.1, rough: [.80, 0], pars: "in float vDeep;", paint: SPIDER, extra: "sum *= mix(1., .012, smoothstep(0., 1., -vDeep));" }); m.side = THREE.DoubleSide; m.userData.depth.side = THREE.DoubleSide; return m; };

// All the legs there are. Each moment begins with begin(eye), then every leg is put(), then end().
export function createLegs({ models, material, near = 28, mid = 170, far = 1000 }) {
  const group = new THREE.Group(); group.name = "legs";
  const levels = [["near", near], ["mid", mid], ["far", far]].map(([level, most]) => {
    const each = (size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); return a; }, joints = each(4), den = each(4), make = each(2);
    const drawn = (level) => { const from = models.geometry("leg", level), g = new THREE.BufferGeometry(); g.setIndex(from.index); for (const n of ["position", "normal", "uv", "shade", "skinIndex", "skinWeight"]) g.setAttribute(n, from.getAttribute(n)); g.setAttribute("joints", joints); g.setAttribute("den", den); g.setAttribute("make", make); const mesh = new THREE.InstancedMesh(g, material, most); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.name = `legs ${level}`; mesh.matrixAutoUpdate = false; group.add(mesh); return mesh; };
    const mesh = drawn(level), shadow = level === "far" ? mesh : drawn("far"); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (shadow !== mesh) { shadow.instanceMatrix = mesh.instanceMatrix; shadow.layers.set(SHADOW); shadow.name = `legs ${level} shadow`; mesh.userData.casts = false; } return { mesh, shadow, joints, den, make, most, n: 0 };
  });
  const eye = new THREE.Vector3(), ahead = new THREE.Vector3(), foot = new THREE.Vector3(), pose = { swing: 0, raise: 0, roll: 0, bend: 0, f: 0, o: 0, v: 0, missed: 0 }, want = [0, 0, 0]; let all = false, lost = 0;
  const api = {
    // `foot`: where the last one put really has its foot. `pose`: how it is standing. `heed`, for checking: told of every leg, drawn or not.
    group, foot, pose, heed: null, get count() { return levels.reduce((n, l) => n + l.n, 0); }, get near() { return levels[0].n; }, get lost() { return lost; },
    begin(from, aim = null) { eye.copy(from); all = !aim; if (aim) ahead.copy(aim); lost = 0; for (const l of levels) l.n = 0; },
    // One leg of a spider whose head is towards `body.f`, its back towards `body.u` and its left side towards `body.x`: which `pair` it is (0 the front one), which `side` it is on (1 left, -1 right), its `hip` and the place its foot is `wanted`, and how `long` it is. `thick` makes it stouter. `knee` is where it would carry its knee, and `after` how far round the leg before it is.
    // `hole` {n, c, deep}: the mouth of the hole it comes out of, and how far down that is black.
    put(body, pair, side, hip, wanted, long, { thick = 1, hole = null, knee = null, after = -9 } = {}) {
      const { f, u, x } = body, dx = (wanted.x - hip.x) / long, dy = (wanted.y - hip.y) / long, dz = (wanted.z - hip.z) / long; if (!(long > 1e-4)) return pose; if (knee) { want[0] = knee.x * f.x + knee.y * f.y + knee.z * f.z; want[1] = side * (knee.x * x.x + knee.y * x.y + knee.z * x.z); want[2] = knee.x * u.x + knee.y * u.y + knee.z * u.z; }
      stance(pair, dx * f.x + dy * f.y + dz * f.z, side * (dx * x.x + dy * x.y + dz * x.z), dx * u.x + dy * u.y + dz * u.z, knee ? want : null, after, pose);
      const of = pose.f * long, oo = pose.o * side * long, ov = pose.v * long; foot.set(hip.x + f.x * of + x.x * oo + u.x * ov, hip.y + f.y * of + x.y * oo + u.y * ov, hip.z + f.z * of + x.z * oo + u.z * ov); if (api.heed) api.heed({ body, pair, side, hip, wanted, foot, long, hole, pose });
      const ex = (hip.x + foot.x) * .5 - eye.x, ey = (hip.y + foot.y) * .5 - eye.y, ez = (hip.z + foot.z) * .5 - eye.z, off = Math.hypot(ex, ey, ez); if (!all && ex * ahead.x + ey * ahead.y + ez * ahead.z < -.5 - long) return pose;
      let i = off < .55 + .75 * long ? 0 : off < 1.7 + 2.2 * long ? 1 : 2; while (i < 3 && levels[i].n >= levels[i].most) i++; if (i > 2) { lost++; return pose; } const l = levels[i];
      // which way its thigh goes (z) and which way the outside of its knee is (y), in the body's own three directions, and then in the world's
      const cs = Math.cos(pose.swing), ss = Math.sin(pose.swing), cr = Math.cos(pose.raise), sr = Math.sin(pose.raise), cq = Math.cos(pose.roll), sq = Math.sin(pose.roll), a0 = cr * cs, a1 = cr * ss * side, a2 = sr, b0 = -sr * cs * cq - ss * sq, b1 = (-sr * ss * cq + cs * sq) * side, b2 = cr * cq;
      const zx = f.x * a0 + x.x * a1 + u.x * a2, zy = f.y * a0 + x.y * a1 + u.y * a2, zz = f.z * a0 + x.z * a1 + u.z * a2, yx = f.x * b0 + x.x * b1 + u.x * b2, yy = f.y * b0 + x.y * b1 + u.y * b2, yz = f.z * b0 + x.z * b1 + u.z * b2;
      const M = l.mesh.instanceMatrix.array, o = l.n * 16, p = l.n * 4; M[o] = (yy * zz - yz * zy) * long; M[o + 1] = (yz * zx - yx * zz) * long; M[o + 2] = (yx * zy - yy * zx) * long; M[o + 3] = 0; M[o + 4] = yx * long; M[o + 5] = yy * long; M[o + 6] = yz * long; M[o + 7] = 0; M[o + 8] = zx * long; M[o + 9] = zy * long; M[o + 10] = zz * long; M[o + 11] = 0; M[o + 12] = hip.x; M[o + 13] = hip.y; M[o + 14] = hip.z; M[o + 15] = 1;
      const J = l.joints.array, D = l.den.array; for (let n = 0; n < 4; n++) J[p + n] = -BENT[n] * pose.bend;
      if (hole) { D[p] = hole.n.x / hole.deep; D[p + 1] = hole.n.y / hole.deep; D[p + 2] = hole.n.z / hole.deep; D[p + 3] = (hole.n.x * hole.c.x + hole.n.y * hole.c.y + hole.n.z * hole.c.z) / hole.deep; } else { D[p] = D[p + 1] = D[p + 2] = 0; D[p + 3] = -1; }
      l.make.array[l.n * 2] = thick; l.make.array[l.n * 2 + 1] = 0; l.n++; return pose;
    },
    end() { for (const l of levels) { l.mesh.count = l.shadow.count = l.n; l.mesh.visible = l.shadow.visible = l.n > 0; if (!l.n) continue; for (const [a, size] of [[l.mesh.instanceMatrix, 16], [l.joints, 4], [l.den, 4], [l.make, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * size); a.needsUpdate = true; } } },
    dispose() { for (const l of levels) for (const m of new Set([l.mesh, l.shadow])) { m.geometry.dispose(); m.dispose(); } },
  };
  return api;
}
