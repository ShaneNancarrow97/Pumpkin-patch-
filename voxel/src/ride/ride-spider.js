import * as THREE from "three";
import { BENT, JOINTS } from "./ride-legs.js";

// A tube web spider: its body, which is one skinned mesh, and its eight legs,
// which are eight of the ride's (ride-legs.js).
//
// Left to itself it walks: each foot keeps its hold until it is too far behind, or
// out of the leg's reach, then steps, never while the feet next to it are in the
// air. What it walks on is whatever `footing` says. Any foot can be sent somewhere
// instead, and stays there. The hips are the body's own: where that leans, they do.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
// Where its legs start (left side; the right is its mirror), which way each is carried (0 is ahead), and how long it is, for a body of size 1.
export const HIPS = Object.freeze([[.050, .088, .060, .30, .52], [.061, .086, .027, .66, .49], [.061, .086, -.008, 1.05, .40], [.048, .087, -.042, 2.52, .50]]);

// A dead one, dried up. It is the pressure of its blood that opens a spider's legs; when that is gone they all fold up under it. One plain mesh, of size 1.
export function husk(models) {
  const P = [], N = [], U = [], C = [], F = [], p = V(), n = V(), M = new THREE.Matrix4(), turn = new THREE.Matrix3(), from = [0, 1, 2].map((k) => JOINTS.slice(0, k + 1).reduce((a, b) => a + b, 0));
  const add = (g, M, bent) => {
    const at = P.length / 3, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, c = g.attributes.shade, ji = g.attributes.skinIndex, jw = g.attributes.skinWeight; turn.setFromMatrix4(M);
    const angle = bent && BENT.map((b) => -b * bent), start = bent && [[0, 0]]; if (bent) for (let k = 0; k < 3; k++) start.push([start[k][0] + JOINTS[k] * Math.cos(angle[k]), start[k][1] + JOINTS[k] * Math.sin(angle[k])]);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
      if (bent) { let y = 0, z = 0, ny = 0, nz = 0; for (let k = 0; k < 4; k++) { const w = jw.getComponent(i, k); if (!w) continue; const j = ji.getComponent(i, k), l = p.z - (j ? from[j - 1] : 0), co = Math.cos(angle[j]), si = Math.sin(angle[j]); y += w * (start[j][1] + l * si + p.y * co); z += w * (start[j][0] + l * co - p.y * si); ny += w * (n.z * si + n.y * co); nz += w * (n.z * co - n.y * si); } p.y = y; p.z = z; n.y = ny; n.z = nz; }
      p.applyMatrix4(M); n.applyMatrix3(turn).normalize(); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(uv.getX(i), uv.getY(i)); C.push(c.getX(i), c.getY(i), c.getZ(i), 1);
    }
    for (let i = 0; i < g.index.count; i++) F.push(at + g.index.getX(i));
  };
  // its belly has fallen in
  add(models.geometry("spider", "far"), M.makeScale(.86, .74, .92).setPosition(0, .024, 0));
  for (const side of [1, -1]) HIPS.forEach(([x, y, z, , long], k) => { const swing = [.50, 1.10, 1.80, 2.55][k], raise = .62 + .10 * Math.sin(k * 5 + side), roll = .12 * Math.sin(k * 3 + side * 2), cs = Math.cos(swing), ss = Math.sin(swing), cr = Math.cos(raise), sr = Math.sin(raise), cq = Math.cos(roll), sq = Math.sin(roll), Zl = V(cr * ss * side, sr, cr * cs), Yl = V((-sr * ss * cq + cs * sq) * side, cr * cq, -sr * cs * cq - ss * sq), Xl = V().crossVectors(Yl, Zl); M.makeBasis(Xl.multiplyScalar(long), Yl.multiplyScalar(long), Zl.multiplyScalar(long)); M.setPosition(x * side * .86, y * .9, z * .92); add(models.geometry("leg", "far"), M, 2.02 + .16 * Math.sin(k * 7 + side * 3)); });
  const g = new THREE.BufferGeometry(); for (const [name, a, size] of [["position", P, 3], ["normal", N, 3], ["uv", U, 2], ["shade", C, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, size)); g.setIndex(F); g.computeBoundingSphere(); g.name = "husk"; return g;
}

export function createSpider({ models, material, legs, size = 1, seed = 1, level = "near" }) {
  const info = models.of("spider"), rest = info.bones.map(([, , p]) => V(...p)), at = Object.fromEntries(info.bones.map(([n], i) => [n, i])), parent = info.bones.map(([, p]) => p), bones = info.bones.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  const mesh = new THREE.SkinnedMesh(models.geometry("spider", level), material); mesh.bindMode = "detached"; mesh.bind(new THREE.Skeleton(bones, rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.name = "spider"; mesh.visible = false;
  const root = new THREE.Group(); root.scale.setScalar(size); const G = bones.map(() => new THREE.Quaternion()), P = rest.map((p) => p.clone()), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ"), ONE = V(1, 1, 1), r = (seed * 7919 % 1000) / 1000;
  const feet = []; for (const s of [1, -1]) HIPS.forEach(([x, y, z, turn, long], k) => { const way = V(Math.sin(turn) * s, 0, Math.cos(turn)); feet.push({ i: feet.length, k, side: s, long, way, hip: V(x * s, y, z), home: V(x * s, 0, z).addScaledVector(way, long * (k === 2 ? .74 : .80)), at: V(), from: V(), to: V(), up: V(0, 1, 0), t: 1, seconds: .16, lift: .2, set: false, task: null, tap: 0, short: 0, was: V(), go: V() }); });
  const beside = (f) => [feet[f.i ^ 4], f.k ? feet[f.i - 1] : null, f.k < 3 ? feet[f.i + 1] : null], near = feet.map(beside), up = V(), hip = V(), want = V(), knee = V(), n = V(), a = V(), b = V(), own = { f: V(), u: V(), x: V() }, how = { thick: 1, hole: null, knee: null, after: -9 }, M = new THREE.Matrix4(), moved = new THREE.Matrix4(), was = { on: false, at: new THREE.Matrix4() };
  const api = {
    name: "spider", mesh, root, feet, at, size, jaws: 0, fangs: 0, palps: 1, breath: 1, tremble: 0, lean: 0, roll: 0, turn: 0, belly: 0, crouch: 0, hurry: 1, thick: 1, reach: 1, footing: null, on: null, knees: null, hole: null, legsOn: true, landed: null,
    show(on) { mesh.visible = on; if (!on) { was.on = false; for (const f of feet) { f.set = false; f.task = null; f.t = 1; } } },
    setSize(v) { api.size = v; root.scale.setScalar(v); },
    // Send a foot to a place: `spot` is a point of the world, or gives one each moment if what it stands on moves. It goes over in an arc `lift` leg-lengths high, bowed `out`wards.
    plant(i, spot, { seconds = .3, lift = .25, out = null, wait = 0, strike = false } = {}) { const f = feet[i]; f.from.copy(f.at); f.task = { spot, seconds, lift, out, wait, t: 0, strike, on: true }; },
    // Let it go back to walking.
    free(i = null) { for (const f of i === null ? feet : [feet[i]]) if (f.task) { f.task = null; f.t = 1; } },
    // Lift a foot and put it down again where it is, `n` seconds long.
    knock(i, high = .12, seconds = .16) { feet[i].tap = seconds; feet[i].tapFor = seconds; feet[i].high = high; },
    // Where the place `p` of its own body (size 1) is in the world.
    place: (x, y, z, out = V()) => out.set(x, y, z).sub(rest[0]).applyQuaternion(G[0]).add(P[0]).applyMatrix4(root.matrixWorld),
    face: (out = V()) => api.place(0, .118, .13, out),
    tick(dt, T) {
      if (!mesh.visible) return; root.scale.setScalar(api.size); root.updateMatrix(); root.updateWorldMatrix(true, false); M.copy(root.matrixWorld).invert(); const S = api.size, hurry = api.hurry;
      // the body: it breathes, it trembles, it leans; the belly drags after it
      const shiver = api.tremble * .012, body = at.body; P[body].copy(rest[body]); P[body].y += (.0045 * Math.sin(T * 2.3 + r * 9) - .055 * api.crouch) + shiver * Math.sin(T * 61); P[body].x += shiver * Math.sin(T * 53 + 1); e.set(api.lean + shiver * 2 * Math.sin(T * 47), api.turn, api.roll); G[body].setFromEuler(e);
      const bone = (name, x, y, z, grow = null) => { const i = at[name], p = parent[i]; P[i].copy(rest[i]).sub(rest[p]).applyQuaternion(G[p]).add(P[p]); e.set(x, y, z); G[i].copy(G[p]).multiply(q.setFromEuler(e)); };
      bone("belly", api.belly + .05 * Math.sin(T * 1.7 + r) + shiver * 3 * Math.sin(T * 37), .03 * Math.sin(T * 1.1 + r * 5), 0);
      for (const [s, m] of [["l", 1], ["r", -1]]) {
        const J = clamp(api.jaws + .05 * Math.max(0, Math.sin(T * 1.9 + r * 4))), F = clamp(api.fangs + .3 * api.jaws), work = api.palps * Math.sin(T * 9.3 + (m > 0 ? 0 : 2.1) + r * 6);
        bone(`jaw_${s}`, -.62 * J, m * .74 * J, 0); bone(`fang_${s}`, -.80 * F, m * .10 * F, m * 1.05 * F); bone(`palp_${s}`, .10 * work - .5 * J, m * (.10 + .22 * J), .04 * work); bone(`tip_${s}`, .30 * api.palps * Math.max(0, Math.sin(T * 9.3 + (m > 0 ? .9 : 3.0) + r * 6)), 0, 0);
      }
      for (let i = 0; i < bones.length; i++) { const w = i === at.belly ? 1 + .018 * api.breath * Math.sin(T * 2.3 + r * 9) : 1; bones[i].matrixWorld.compose(P[i], G[i], w === 1 ? ONE : a.set(w, w, w)).premultiply(root.matrixWorld); }
      up.copy(Y).transformDirection(root.matrixWorld); own.x.setFromMatrixColumn(bones[body].matrixWorld, 0).normalize(); own.u.setFromMatrixColumn(bones[body].matrixWorld, 1).normalize(); own.f.setFromMatrixColumn(bones[body].matrixWorld, 2).normalize();
      // what it stands on (`on`, a matrix) has moved, and its feet with it
      if (api.on) { if (was.on) { moved.copy(was.at).invert().premultiply(api.on); for (const f of feet) for (const p of [f.at, f.from, f.to]) p.applyMatrix4(moved); } was.at.copy(api.on); was.on = true; } else was.on = false;
      // four and four, one lot after the other: it is never on fewer than three
      let flying = 0; for (const f of feet) if (!f.task && f.t < 1) flying++;
      for (const f of feet) {
        const long = f.long * S * api.reach; hip.copy(f.hip).sub(rest[body]).applyQuaternion(G[body]).add(P[body]).applyMatrix4(root.matrixWorld); want.copy(f.home).applyMatrix4(root.matrixWorld); n.copy(up); if (api.footing) api.footing(want, n, f, hip, long);
        if (!f.set) { f.set = true; f.at.copy(want); f.up.copy(n); f.from.copy(want); f.was.copy(want); f.go.set(0, 0, 0); f.t = 1; f.room = null; }
        // how fast the ground is going by under it: a step lands as far in front as the leg will then trail behind, and the last pair, which only ever trails, furthest
        if (dt > 0) f.go.lerp(a.copy(want).sub(f.was).divideScalar(dt), 1 - Math.exp(-dt * 30)); f.was.copy(want); const speed = f.go.length();
        const k = f.task;
        if (k) {
          const to = typeof k.spot === "function" ? k.spot(b) ?? b : k.spot; k.wait -= dt; if (k.wait <= 0 && k.t < 1) { k.t = Math.min(1, k.t + dt / k.seconds); if (k.t >= 1) api.landed?.(f, k); }
          const u = k.strike ? k.t ** 1.7 : ease(k.t); f.at.lerpVectors(f.from, to, u).addScaledVector(k.out ?? n, k.lift * long * Math.sin(Math.PI * Math.min(1, k.t * (k.strike ? 1.02 : 1)))); f.up.lerp(n, 1 - Math.exp(-dt * 12));
        } else if (f.t < 1) {
          f.t = Math.min(1, f.t + dt / f.seconds); const u = ease(f.t); { const k = f.go.dot(own.f) >= 0 ? f.k : 3 - f.k; f.to.copy(want).addScaledVector(f.go, Math.min(f.seconds * (.45 + .35 * k), (.10 + .12 * k) * long / Math.max(speed, 1e-6))); } a.copy(f.to).sub(hip); { const l = a.length(); if (l > .94 * long) f.to.copy(hip).addScaledVector(a, .94 * long / l); } if (api.footing) api.footing(f.to, a, f, hip, long); f.at.lerpVectors(f.from, f.to, u).addScaledVector(n, f.lift * long * Math.sin(Math.PI * f.t)); f.up.lerp(n, .3); if (f.t >= 1) api.landed?.(f, null);
        } else {
          const away = f.at.distanceTo(want), far = f.short > .03 || f.at.distanceTo(hip) > .97 * long; if (away > long * 1.5) { f.at.copy(want); f.up.copy(n); }
          else if ((away > long * (speed > long ? .14 : .26) * ((f.k + (f.side > 0 ? 0 : 1)) % 2 ? .6 : 1) || far) && flying < 5 && (away > long * .52 || f.short > .12 || near[f.i].every((o) => !o || o.t >= 1 || o.task))) { flying++; f.from.copy(f.at); f.t = 0; f.seconds = clamp(Math.min(.17 / hurry, .24 * long / Math.max(speed, 1e-6)), .04, .3); f.lift = .13 + .05 * r; }
        }
        if (f.tap > 0) { f.tap = Math.max(0, f.tap - dt); }
        if (!api.legsOn) continue;
        a.copy(f.at); if (f.tap > 0) a.addScaledVector(f.up, f.high * long * Math.sin(Math.PI * f.tap / f.tapFor)); if (api.tremble) a.addScaledVector(up, .02 * long * api.tremble * Math.max(0, Math.sin(T * 57 + f.i * 1.9)) * (k ? .3 : 1));
        // `knees` can ask for them to be carried on some other side; otherwise they stand up from its back
        how.thick = api.thick; how.hole = api.hole; how.knee = api.knees && api.knees(knee, f) ? knee : null; 
        // the leg before it gets out of its way, or into it, in a step; it does not itself jump because of that
        if (!f.k) how.after = -9; else { const v = Math.max(how.after, -.6), w = f.room ?? v; how.after = f.room = v < w ? Math.max(v, w - 9 * dt) : Math.min(v, w + 20 * dt); } const pose = legs.put(own, f.k, f.side, hip, a, long, how); how.after = pose.swing; f.short = pose.missed;
      }
    },
    dispose() { mesh.skeleton.dispose(); },
  };
  return api;
}

// Somebody it has wrapped: they hang by the heels, and are not dead yet.
export function createWrapped({ models, material, level = "near", seed = 3 }) {
  const info = models.of("cocoon"), rest = info.bones.map(([, , p]) => V(...p)), at = Object.fromEntries(info.bones.map(([n], i) => [n, i])), parent = info.bones.map(([, p]) => p), bones = info.bones.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  const mesh = new THREE.SkinnedMesh(models.geometry("cocoon", level), material); mesh.bindMode = "detached"; mesh.bind(new THREE.Skeleton(bones, rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.name = "wrapped"; mesh.visible = false;
  const root = new THREE.Group(), G = bones.map(() => new THREE.Quaternion()), P = rest.map((p) => p.clone()), q = new THREE.Quaternion(), e = new THREE.Euler(), ONE = V(1, 1, 1), a = V();
  const api = {
    name: "wrapped", mesh, root, at, sway: 1, struggle: 0, breath: 1, look: 0, pull: 0, /* sat down somewhere, or with their head turned: added to all that */ bent: { knees: 0, hips: 0, chest: 0, head: 0, turn: 0, tilt: 0 }, show(on) { mesh.visible = on; }, head: (out = V()) => out.copy(P[at.head]).applyMatrix4(root.matrixWorld), mouth: (out = V()) => out.copy(P[at.mouth]).applyMatrix4(root.matrixWorld),
    tick(dt, T) {
      if (!mesh.visible) return; root.updateMatrix(); root.updateWorldMatrix(true, false); const K = api.struggle, w = api.sway, S = api.bent, jerk = K * Math.sin(T * 17 + seed) * Math.max(0, Math.sin(T * 3.1 + seed)), push = (k) => K * Math.max(0, Math.sin(T * 5.3 + k)) ** 3, breath = api.breath * (.5 + .5 * Math.sin(T * (4 + 5 * K)));
      const bone = (name, x, y, z, off = null) => { const i = at[name], p = parent[i]; P[i].copy(rest[i]); if (p >= 0) P[i].sub(rest[p]).applyQuaternion(G[p]).add(P[p]); if (off) P[i].add(a.copy(off).applyQuaternion(p >= 0 ? G[p] : q.identity())); e.set(x, y, z); if (p >= 0) G[i].copy(G[p]).multiply(q.setFromEuler(e)); else G[i].setFromEuler(e); };
      bone("heels", .035 * w * Math.sin(T * 1.3 + seed) + .05 * jerk, .10 * w * Math.sin(T * .47 + seed), .03 * w * Math.sin(T * 1.05 + seed * 2)); bone("knees", .06 * w * Math.sin(T * 1.3 + seed - .5) + .14 * jerk + .3 * api.pull + S.knees, 0, .10 * jerk); bone("hips", .05 * w * Math.sin(T * 1.3 + seed - 1) - .20 * jerk + S.hips, .18 * jerk, .05 * w * Math.sin(T * 1.05 - 1)); bone("chest", .04 * w * Math.sin(T * 1.3 + seed - 1.5) + .22 * jerk - .4 * api.pull + S.chest, .24 * K * Math.sin(T * 2.7 + seed), .12 * jerk);
      bone("head", -.10 * breath - .30 * K * Math.sin(T * 4.1 + seed) - .35 * api.look + S.head, .45 * K * Math.sin(T * 3.3 + 1) + S.turn, .16 * K * Math.sin(T * 5.9) + S.tilt); bone("push_l", 0, 0, 0, V(.02 * push(0), 0, .075 * push(0))); bone("push_r", 0, 0, 0, V(-.02 * push(2.2), 0, .075 * push(2.2))); bone("mouth", 0, 0, 0, V(0, 0, .016 * breath - .010));
      for (let i = 0; i < bones.length; i++) bones[i].matrixWorld.compose(P[i], G[i], ONE).premultiply(root.matrixWorld);
    }, dispose() { mesh.skeleton.dispose(); },
  };
  return api;
}
