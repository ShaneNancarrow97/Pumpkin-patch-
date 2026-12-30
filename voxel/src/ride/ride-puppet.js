import * as THREE from "three";

// What moves the figures. Nothing here is filmed: a pose is a short list of
// numbers (where the hips are, how the back bends, where each hand and foot
// is), every number is on a spring, and the arms and legs work out for
// themselves how to get there. Hair, veils and hems hang on chains that are
// simulated in the world, so they drag, swing and lag behind.
//
// Models stand at the middle of their own space, facing +z, their left at +x.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, UP = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
const PARTS = [["hips", 6], ["spine", 3], ["head", 3], ["jaw", 1], ["armL", 10], ["armR", 10], ["legL", 6], ["legR", 6], ["lids", 1]], AT = {}, SIZE = PARTS.reduce((n, [k, m]) => { AT[k] = n; return n + m; }, 0);
// hips: right-left, up, forward (metres), then pitch, yaw, roll. spine and head: pitch, yaw, roll. jaw: 0 shut, 1 as far as it goes.
// arm: the hand's place from the shoulder in arm's lengths (outward, up, forward), the elbow's swing, the wrist's bend, tilt and twist, curl, spread, thumb.
// leg: the foot's place from where it stands (outward, up, forward), its pitch and turn, the knee's swing.
export const STAND = Object.freeze({ hips: [0, 0, 0, 0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], jaw: [0], armL: [.16, -.96, .06, 0, 0, 0, 0, .35, .1, .3], armR: [.16, -.96, .06, 0, 0, 0, 0, .35, .1, .3], legL: [0, 0, 0, 0, 0, 0], legR: [0, 0, 0, 0, 0, 0], lids: [0] });
export function flat(pose, out = new Float32Array(SIZE)) { for (const [k, m] of PARTS) { const from = pose[k] ?? STAND[k]; for (let i = 0; i < m; i++) out[AT[k] + i] = (typeof from === "number" ? from : from[i]) ?? STAND[k][i]; } return out; }
// A pose with some of its parts changed, and one part way between two others.
export const posed = (base, change) => ({ ...base, ...change });
export function between(a, b, t) { const A = flat(a), B = flat(b), out = {}; for (const [k, m] of PARTS) out[k] = Array.from({ length: m }, (_, i) => A[AT[k] + i] + (B[AT[k] + i] - A[AT[k] + i]) * t); return out; }

const FINGERS = ["index", "middle", "ring", "pinky"], e1 = V(), e2 = V(), e3 = V(), e4 = V(), e5 = V(), e6 = V(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), eul = new THREE.Euler();
// The turn that takes the pair of directions (a, b) to (c, d): a onto c exactly, b as near d as it can be.
function pair(a, b, c, d, out) {
  const ax = e4.copy(a).normalize(), ay = e5.copy(b).addScaledVector(ax, -b.dot(ax)).normalize(); m1.makeBasis(ax, ay, e6.copy(ax).cross(ay)); const cx = e4.copy(c).normalize(), cy = e5.copy(d).addScaledVector(cx, -d.dot(cx)); if (cy.lengthSq() < 1e-8) cy.set(cx.y, -cx.x, cx.z); cy.normalize(); m2.makeBasis(cx, cy, e6.copy(cx).cross(cy)); return out.setFromRotationMatrix(m2.multiply(m1.transpose()));
}

// Where an arm has to be put, in its own lengths and its chest's own frame, for its hand to be at a place in the world.
const at0 = V(), at1 = V(), at2 = V(), was = Q();
export function reaching(a, arm, place) {
  const b = arm === "armR" ? "r" : "l", bone = (n) => a.bones[a.at[n]].matrixWorld; a.spans ??= (() => { const at = (n) => V(...a.info.bones.find(([k]) => k === n)[2]); return at("lowerarm_l").distanceTo(at("upperarm_l")) + at("hand_l").distanceTo(at("lowerarm_l")); })();
  bone("spine_03").decompose(at1, was, at2); at0.copy(place).sub(at1.setFromMatrixPosition(bone(`upperarm_${b}`))).applyQuaternion(was.invert()).divideScalar(a.spans * a.root.scale.x); const far = at0.length(); if (far > .97) at0.multiplyScalar(.97 / far); return [b === "r" ? -at0.x : at0.x, at0.y, at0.z];
}

export function createPuppet({ models, material, name, level = "near", size = 1 }) {
  const info = models.of(name), bones = info.bones.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }), parent = info.bones.map(([, p]) => p), rest = info.bones.map(([, , p]) => V(...p)), at = Object.fromEntries(info.bones.map(([n], i) => [n, i])), count = bones.length;
  const mesh = new THREE.SkinnedMesh(models.geometry(name, level), material); mesh.bindMode = "detached"; mesh.bind(new THREE.Skeleton(bones, rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.name = name;
  const root = new THREE.Group(); root.name = `${name} stands here`; root.scale.setScalar(size);
  const G = bones.map(() => Q()), P = rest.map((p) => p.clone()), now = flat(STAND), speed = new Float32Array(SIZE), goal = flat(STAND), stiff = new Float32Array(SIZE).fill(3), ring = new Float32Array(SIZE).fill(.9), has = (n) => at[n] !== undefined, R = (n) => rest[at[n]], ends = info.ends ?? {}, held = [];
  const place = (i) => { const p = parent[i]; if (p < 0) return; P[i].copy(rest[i]).sub(rest[p]).applyQuaternion(G[p]).add(P[p]); };
  const spine = ["spine_01", "spine_02", "spine_03"].filter(has), chest = spine.at(-1), limb = {};
  for (const [s, x] of [["l", 1], ["r", -1]]) {
    if (has(`hand_${s}`)) {
      const a = R(`upperarm_${s}`), b = R(`lowerarm_${s}`), c = R(`hand_${s}`), u = b.clone().sub(a), f = c.clone().sub(b); const L = limb[`arm${s.toUpperCase()}`] = { s, x, u, f, up: u.length(), low: f.length(), n: u.clone().cross(f).normalize() }; L.long = L.up + L.low;
      if (has(`middle_01_${s}`)) { L.along = R(`middle_01_${s}`).clone().sub(c).normalize(); L.across = R(`index_01_${s}`).clone().sub(R(`pinky_01_${s}`)); L.across.addScaledVector(L.along, -L.across.dot(L.along)).normalize(); L.back = L.along.clone().cross(L.across); if (L.back.dot(R(`thumb_03_${s}`).clone().sub(c)) > 0) L.back.negate(); L.curl = L.back.clone().cross(L.along).normalize(); if (L.curl.clone().cross(L.along).dot(L.back) > 0) L.curl.negate(); const t = R(`thumb_02_${s}`).clone().sub(R(`thumb_01_${s}`)).normalize(); L.thumb = L.back.clone().cross(t).normalize(); if (L.thumb.clone().cross(t).dot(L.back) > 0) L.thumb.negate(); }
      else { L.along = f.clone().normalize(); L.back = L.n.clone().cross(L.along).normalize(); L.across = L.along.clone().cross(L.back); }
    }
    if (has(`foot_${s}`)) { const a = R(`thigh_${s}`), b = R(`calf_${s}`), c = R(`foot_${s}`), u = b.clone().sub(a), f = c.clone().sub(b); limb[`leg${s.toUpperCase()}`] = { s, x, u, f, up: u.length(), low: f.length(), n: V(1, 0, 0), foot: c.clone() }; }
  }
  // chains: names that end in 1, 2, 3; each knows where its last bone ends
  const chains = Object.entries(info.bones.reduce((m, [n]) => { const k = /^(hair_\w|veil|hem_\w)(\d)$/.exec(n); if (k) (m[k[1]] ??= [])[k[2] - 1] = at[n]; return m; }, {})).map(([key, ids]) => { const pts = ids.map((i) => rest[i].clone()), d = pts.at(-1).clone().sub(pts.at(-2) ?? pts[0]); pts.push(pts.at(-1).clone().add(d)); return { key, ids, pts, long: pts.slice(1).map((p, i) => p.distanceTo(pts[i])), x: null, old: null, hem: key.startsWith("hem"), hair: key.startsWith("hair"), front: { hair_f: 1, hair_g: -1 }[key] ?? 0, side: { f: Z, b: Z.clone().negate(), l: X, r: X.clone().negate() }[key.at(-1)] }; });
  const world = new THREE.Matrix4(), inverse = new THREE.Matrix4(), wind = V(), look = { at: null, eyes: 1, head: 0, square: 0, tilt: 0 }, shoulder = V(), hand = V(), elbow = V(), dir = V(), pole = V(), nq = Q();
  const twist = (i, p, y, r) => { eul.set(p, y, r, "YXZ"); return G[i].copy(G[parent[i]]).multiply(q1.setFromEuler(eul)); };

  function arm(key) {
    const L = limb[key], o = AT[key], S = at[`upperarm_${L.s}`], E = at[`lowerarm_${L.s}`], H = at[`hand_${L.s}`], C = G[parent[S]] ?? G[0]; if (has(`clavicle_${L.s}`)) { const k = at[`clavicle_${L.s}`]; const lift = clamp((now[o + 1] + .2) * .32, 0, .4); G[k].copy(G[parent[k]]).multiply(q1.setFromAxisAngle(Z, lift * L.x)); place(k); } place(S); shoulder.copy(P[S]);
    dir.set(now[o] * L.x, now[o + 1], now[o + 2]).applyQuaternion(chest ? G[at[chest]] : G[0]); let d = clamp(dir.length(), .16, .998) * L.long; dir.normalize(); hand.copy(shoulder).addScaledVector(dir, d);
    // the elbow falls outward and back unless it is swung
    pole.set(L.x * .55, -.55, -.75).applyQuaternion(chest ? G[at[chest]] : G[0]); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, -1); pole.normalize().applyAxisAngle(dir, now[o + 3] * L.x); const c = (L.up * L.up - L.low * L.low + d * d) / (2 * d), h = Math.sqrt(Math.max(1e-7, L.up * L.up - c * c)); elbow.copy(shoulder).addScaledVector(dir, c).addScaledVector(pole, h);
    e1.copy(elbow).sub(shoulder); e2.copy(hand).sub(elbow); e3.copy(dir).cross(pole).negate(); if (h < .012) e3.copy(dir).cross(pole).negate(); pair(L.u, L.n, e1.clone(), e3, G[S]); P[E].copy(elbow); pair(L.f, L.n, e2.clone(), e3, G[E]); P[H].copy(hand);
    G[H].copy(G[E]).multiply(q1.setFromAxisAngle(L.along, now[o + 6] * L.x)).multiply(q2.setFromAxisAngle(L.curl ?? L.n, now[o + 4])).multiply(q3.setFromAxisAngle(L.back, now[o + 5] * L.x));
    if (L.curl) { const curl = now[o + 7], spread = now[o + 8]; FINGERS.forEach((f, i) => { let p = H; for (let k = 1; k <= 3; k++) { const b = at[`${f}_0${k}_${L.s}`]; if (b === undefined) return; G[b].copy(G[p]).multiply(q1.setFromAxisAngle(L.curl, curl * [1.25, 1.45, .95][k - 1] * (1 + .06 * i) - .35)); if (k === 1) G[b].multiply(q2.setFromAxisAngle(L.back, (1.5 - i) * spread * .42 * L.x * (L.x > 0 ? 1 : 1))); p = b; } }); let p = H; for (let k = 1; k <= 3; k++) { const b = at[`thumb_0${k}_${L.s}`]; if (b === undefined) break; G[b].copy(G[p]).multiply(q1.setFromAxisAngle(L.thumb, now[o + 9] * [.5, .8, .8][k - 1] - .12)); p = b; } }
  }
  function leg(key) {
    const L = limb[key], o = AT[key], T = at[`thigh_${L.s}`], K = at[`calf_${L.s}`], F = at[`foot_${L.s}`]; place(T); hand.copy(L.foot); hand.x += now[o] * L.x; hand.y += now[o + 1]; hand.z += now[o + 2]; dir.copy(hand).sub(P[T]); let d = clamp(dir.length(), .1, (L.up + L.low) * .9985); dir.normalize(); hand.copy(P[T]).addScaledVector(dir, d);
    pole.set(L.x * .12, 0, 1).applyQuaternion(q1.setFromAxisAngle(UP, now[AT.hips + 4])); pole.addScaledVector(dir, -pole.dot(dir)).normalize().applyAxisAngle(dir, now[o + 5] * L.x); const c = (L.up * L.up - L.low * L.low + d * d) / (2 * d), h = Math.sqrt(Math.max(1e-7, L.up * L.up - c * c)); elbow.copy(P[T]).addScaledVector(dir, c).addScaledVector(pole, h); e3.copy(dir).cross(pole).negate();
    pair(L.u, L.n, e1.copy(elbow).sub(P[T]).clone(), e3, G[T]); P[K].copy(elbow); pair(L.f, L.n, e2.copy(hand).sub(elbow).clone(), e3, G[K]); P[F].copy(hand); eul.set(now[o + 3], now[AT.hips + 4] * .6 + now[o + 4] * L.x, 0, "YXZ"); G[F].setFromEuler(eul); const B = at[`ball_${L.s}`]; if (B !== undefined) { G[B].copy(G[F]).multiply(q1.setFromAxisAngle(X, -clamp(now[o + 3], 0, .7))); place(B); }
  }
  // A face held square to you, whatever the body under it is doing, and leaning to one side by `tilt`.
  function facingYou(from) { const z = e1.copy(look.at).applyMatrix4(inverse).sub(from).normalize(), x = e2.set(0, 1, 0).transformDirection(inverse).cross(z).normalize(), y = e3.copy(z).cross(x); return q2.setFromRotationMatrix(m1.makeBasis(x, y, z)).multiply(q1.setFromAxisAngle(Z, look.tilt)); }
  // Hanging things, in the world: they keep their length, are drawn towards how they hang at rest, and are kept off the legs.
  function hang(dt, still) {
    const n = Math.max(1, Math.min(4, Math.ceil(dt / .017))), h = dt / n;
    for (const c of chains) {
      const top = parent[c.ids[0]], want = c.pts.map((p) => V().copy(p).sub(rest[top]).applyQuaternion(G[top]).add(P[top])); const real = want.map((p) => p.clone().applyMatrix4(root.matrixWorld));
      if (!c.x || still || c.x[0].distanceToSquared(real[0]) > 4) { c.x = real.map((p) => p.clone()); c.old = real.map((p) => p.clone()); }
      const pull = c.hem ? [.10, .055] : c.hair ? [.20, .075, .035] : [.12, .05, .03], drag = c.hair ? .965 : .95, scale = root.scale.x;
      for (let s = 0; s < n; s++) {
        c.x[0].lerpVectors(c.x[0], real[0], (s + 1) / n);
        for (let i = 1; i < c.x.length; i++) { const p = c.x[i], o = c.old[i]; e1.copy(p).sub(o).multiplyScalar(drag); o.copy(p); p.add(e1); p.y -= 9.8 * h * h * (c.hem ? .55 : .8); p.addScaledVector(wind, h * h * (c.hair ? 1.4 : 2.6) * i); p.lerp(real[i], pull[i - 1] ?? pull.at(-1)); e2.copy(p).sub(c.x[i - 1]); const L = c.long[i - 1] * scale; p.copy(c.x[i - 1]).addScaledVector(e2.normalize(), L); }
      }
      const local = c.x.map((p) => p.clone().applyMatrix4(inverse));
      // The hair over a face, fallen open: out over the temple, and down beside the cheek.
      if (api.bare > .001 && c.front) { let far = 0; for (let i = 1; i < local.length; i++) { far += c.long[i - 1]; const u = clamp(far / .19); e1.set(c.front * .090 * u ** .8, -.055 * u - Math.max(0, far - .19), -.120 * u).add(c.pts[0]).sub(rest[top]).applyQuaternion(G[top]).add(P[top]); local[i].lerp(e1, api.bare); } }
      // and what hangs at its sides stays at its sides, however the head lies
      else if (api.bare > .001 && c.hair && c.side.x) for (let i = 1; i < local.length; i++) { const u = i / (local.length - 1); e1.copy(c.pts[i]); e1.x += c.side.x * .030 * u; e1.z -= .055 * Math.min(1, u * 1.6); e1.sub(rest[top]).applyQuaternion(G[top]).add(P[top]); local[i].lerp(e1, api.bare * .9); }
      if (c.hem) for (let i = 1; i < local.length; i++) { const p = local[i]; let need = -9; const a = e3.copy(c.side).applyQuaternion(G[0]); a.y = 0; a.normalize(); for (const s of ["l", "r"]) for (const [b, f] of [["thigh", "calf"], ["calf", "foot"]]) { const A = P[at[`${b}_${s}`]], B = P[at[`${f}_${s}`]]; if (!A || !B) continue; const lo = Math.min(A.y, B.y), hi = Math.max(A.y, B.y), y = clamp(p.y, lo, hi), t = Math.abs(B.y - A.y) < 1e-4 ? .5 : (y - A.y) / (B.y - A.y); e4.lerpVectors(A, B, t); if (Math.abs(p.y - y) < .12) need = Math.max(need, e4.dot(a) + .085); } const d = p.dot(a); if (d < need) { p.addScaledVector(a, need - d); c.x[i].copy(p).applyMatrix4(root.matrixWorld); } }
      let base = G[top]; c.ids.forEach((b, i) => { P[b].copy(local[i]); e1.copy(c.pts[i + 1]).sub(c.pts[i]).applyQuaternion(base).normalize(); e2.copy(local[i + 1]).sub(local[i]).normalize(); G[b].copy(q1.setFromUnitVectors(e1, e2)).multiply(base); base = G[b]; });
    }
  }
  // What is wrong with them: the neck goes, all at once, two or three times running, and then nothing for a while.
  const TWITCH = { convict: 1, bride: .75, hollow: .9, scarecrow: .7, granny: .5, hood: .45 }, tic = V(), ticTo = V(); let ticIn = 1.2, ticks = 0, ticSeed = name.length * 7919;
  const chance = () => { ticSeed = (ticSeed * 16807 + 11) % 2147483647; return ticSeed / 2147483647; };
  const api = {
    name, mesh, root, bones, at, now, goal, look, wind, info, bare: 0, twitch: TWITCH[name] ?? 0,
    // Make for a pose: `turns` a second, `bounce` under 1 to go too far. `only` names the parts it is for.
    to(pose, turns = 3, bounce = .9, only = null) { const f = flat(pose); for (const [k, m] of PARTS) if ((only ?? Object.keys(pose)).includes(k)) for (let i = AT[k]; i < AT[k] + m; i++) { goal[i] = f[i]; stiff[i] = turns; ring[i] = bounce; } return api; },
    // Hair and cloth hang where they would have come to rest: for a player who is suddenly somewhere else.
    settle() { for (const c of chains) c.x = null; return api; },
    // Be in it, now.
    set(pose) { flat(pose, goal); now.set(goal); speed.fill(0); return api; },
    add(key, i, by) { now[AT[key] + i] += by; return api; }, get: (key, i = 0) => now[AT[key] + i],
    // Fix a thing to a bone: `offset` is its place in the model's own space at rest.
    carry(object, bone, offset = new THREE.Matrix4()) { object.matrixAutoUpdate = false; held.push({ object, bone: at[bone], offset: offset.clone(), from: new THREE.Matrix4().makeTranslation(-rest[at[bone]].x, -rest[at[bone]].y, -rest[at[bone]].z) }); return object; },
    spot(bone, out = V()) { return out.copy(P[at[bone]]).applyMatrix4(root.matrixWorld); }, facing(bone, out = V()) { return out.copy(Z).applyQuaternion(G[at[bone]]).transformDirection(root.matrixWorld); },
    tick(dt, { still = false } = {}) {
      if (dt > 0 && !still && api.twitch) { if ((ticIn -= dt) <= 0) { if (!ticks) ticks = 1 + Math.floor(chance() * 3); ticTo.set((chance() - .4) * .22, (chance() - .5) * .5, (chance() - .5) * .62).multiplyScalar(api.twitch); speed[AT.spine + 2] += (chance() - .5) * 3 * api.twitch; ticIn = --ticks > 0 ? .06 + chance() * .08 : .5 + chance() * 2.4; } tic.lerp(ticTo, 1 - Math.exp(-dt * 45)); if (!ticks) ticTo.multiplyScalar(Math.exp(-dt * 5)); }
      if (dt > 0) for (let i = 0; i < SIZE; i++) { const w = stiff[i] * 6.2832, n = Math.max(1, Math.ceil(dt * w / .6)), h = dt / n; for (let k = 0; k < n; k++) { speed[i] += ((goal[i] - now[i]) * w * w - 2 * ring[i] * w * speed[i]) * h; now[i] += speed[i] * h; } }
      root.updateWorldMatrix(true, false); world.copy(root.matrixWorld); inverse.copy(world).invert(); const o = AT.hips; P[0].copy(rest[0]); P[0].x += now[o]; P[0].y += now[o + 1]; P[0].z += now[o + 2]; eul.set(now[o + 3], now[o + 4], now[o + 5], "YXZ"); G[0].setFromEuler(eul);
      for (const n of spine) { const i = at[n], k = 1 / spine.length; twist(i, now[AT.spine] * k, now[AT.spine + 1] * k, now[AT.spine + 2] * k); place(i); }
      const neck = at.neck_01, skull = at.head; let hp = now[AT.head], hy = now[AT.head + 1], hr = now[AT.head + 2];
      if (look.at && look.head > 0 && skull !== undefined) { place(neck); e1.copy(look.at).applyMatrix4(inverse).sub(P[neck]); e1.y -= .1; q1.copy(G[parent[neck]]).invert(); e1.applyQuaternion(q1); const y = Math.atan2(e1.x, e1.z), p = -Math.atan2(e1.y, Math.hypot(e1.x, e1.z)); hy += (clamp(y, -(look.reach ?? 1.3), look.reach ?? 1.3) - hy) * look.head; hp += (clamp(p, -.8, .8) - hp) * look.head; }
      hp += tic.x; hy += tic.y; hr += tic.z; if (neck !== undefined) { twist(neck, hp * .4, hy * .45, hr * .35); place(neck); if (look.square > 0 && look.at) G[neck].slerp(facingYou(P[neck]), look.square * .45); twist(skull, hp * .6, hy * .55, hr * .65); place(skull); if (look.square > 0 && look.at) { G[skull].slerp(facingYou(P[skull]), look.square); if (api.twitch) G[skull].multiply(q1.setFromEuler(eul.set(tic.x * .8, tic.y * .7, tic.z * .9, "YXZ"))); } }
      if (has("jaw")) {
        // past 1 it comes off its hinge: straight down, and to one side
        place(at.jaw); const j = now[AT.jaw], off = Math.max(0, j - 1); G[at.jaw].copy(G[skull]).multiply(q1.setFromAxisAngle(X, Math.min(1, j) * .62)); if (off) { P[at.jaw].add(e1.set(.010 * off, -.046 * off, -.004 * off).applyQuaternion(G[skull])); G[at.jaw].multiply(q1.setFromAxisAngle(Z, .13 * off)); }
      }
      if (has("lids")) { place(at.lids); G[at.lids].copy(G[skull]).multiply(q1.setFromAxisAngle(X, 1.9 * now[AT.lids])); }
      for (const s of ["l", "r"]) { const i = at[`eye_${s}`]; if (i === undefined) continue; place(i); G[i].copy(G[skull]); if (look.at && look.eyes > 0) { e1.copy(look.at).applyMatrix4(inverse).sub(P[i]).applyQuaternion(q1.copy(G[skull]).invert()); const y = clamp(Math.atan2(e1.x, e1.z), -.6, .6) * look.eyes, p = clamp(-Math.atan2(e1.y, Math.hypot(e1.x, e1.z)), -.42, .42) * look.eyes; eul.set(p, y, 0, "YXZ"); G[i].multiply(q2.setFromEuler(eul)); } }
      for (const k of Object.keys(limb)) (k[0] === "a" ? arm : leg)(k);
      for (let i = 1; i < count; i++) { const n = info.bones[i][0]; if (/^(thumb|index|middle|ring|pinky)/.test(n)) place(i); }
      if (chains.length) hang(dt, still || dt === 0);
      for (let i = 0; i < count; i++) bones[i].matrixWorld.compose(P[i], G[i], ONE).premultiply(world);
      for (const h of held) { h.object.matrix.copy(bones[h.bone].matrixWorld).multiply(h.from).multiply(h.offset); h.object.matrixWorld.copy(h.object.matrix); h.object.matrixWorldNeedsUpdate = true; }
      return api;
    },
    show(on) { mesh.visible = on; for (const h of held) h.object.visible = on; if (!on) for (const c of chains) c.x = null; return api; },
    dispose() { mesh.skeleton.dispose(); },
  };
  return api;
}
const ONE = V(1, 1, 1);

// Walking, by the clock of the feet: `phase` counts steps in turns, `stride` is a whole step pair in metres.
export function gait(phase, { stride = 1.1, lift = .10, hunch = .12, sway = .03, limp = 0, swing = .18, drag = 0 } = {}) {
  const foot = (p) => { const t = ((p % 1) + 1) % 1, on = .62; return t < on ? [0, 0, stride * .5 * (.5 - t / on) * 1.24, 0] : (() => { const u = (t - on) / (1 - on), s = u * u * (3 - 2 * u); return [0, lift * Math.sin(u * Math.PI), stride * .62 * (s - .5), .55 * Math.sin(u * Math.PI) * (1 - u) * 1.6 - .25 * u * u * (1 - u) * 4]; })(); };
  const a = foot(phase), b = foot(phase + .5 + limp * .12), w = Math.sin(phase * 6.2832); b[1] *= 1 - drag; b[3] += drag * .5;
  return { hips: [sway * w, -.030 - .018 * Math.cos(phase * 12.566) - limp * .03 * Math.max(0, w), 0, hunch * .4, .07 * w, .04 * w + limp * .06 * w], spine: [hunch, -.12 * w, -.05 * w], legL: [0, a[1], a[2], a[3], 0, 0], legR: [0, b[1], b[2], b[3], 0, 0], armL: [.16, -.95, .05 - swing * w, 0, 0, 0, 0, .4, .1, .3], armR: [.16, -.95, .05 + swing * w, 0, 0, 0, 0, .4, .1, .3] };
}

// Running on hands and feet, by whole bounds: down on the hands one after the other, the back rounded; then off the feet, all of it stretched out.
// `tall` is how high the hips are carried at rest, `low` how far they come down, `long` an arm's length, `reach` how far the feet swing, all in metres.
export function gallop(phase, { low = .46, reach = .62, lift = .34, long = .78 } = {}) {
  const TAU = Math.PI * 2, at = (p) => ((p % 1) + 1) % 1, wave = Math.cos(phase * TAU), up = Math.sin(phase * TAU);
  // in the chest's own frame, and the chest lies level: `up` is ahead, `forward` is down
  const hand = (p, side) => { const t = at(p), on = .40; if (t < on) { const a = lerp(.60, -.52, t / on); return [.20, a, Math.sqrt(1 - a * a) * .97, .3, lerp(.9, -.1, t / on), 0, 0, .12, .55, .1]; } const u = (t - on) / (1 - on), s = u * u * (3 - 2 * u); return [.20 + .14 * Math.sin(u * Math.PI), lerp(-.52, .64, s), .80 - .34 * Math.sin(u * Math.PI), .5, lerp(-.5, 1.0, s), 0, .1 * side, .45 - .3 * s, .55, .1]; };
  const foot = (p) => { const t = at(p), on = .34; if (t < on) return [.05, 0, lerp(reach, -reach * 1.1, t / on), .5 * (t / on), 0, .1]; const u = (t - on) / (1 - on), s = u * u * (3 - 2 * u); return [.05 + .08 * Math.sin(u * Math.PI), lift * Math.sin(u * Math.PI), lerp(-reach * 1.1, reach, s), 1.1 * (1 - s), 0, .25]; };
  return { hips: [.03 * up, -low + .09 * Math.sin(phase * TAU * 1 + .9), 0, 1.02 + .17 * wave, .05 * up, .06 * up], spine: [.34 - .34 * wave, 0, .05 * up], head: [-1.0, 0, .1 * up], armL: hand(phase, 1), armR: hand(phase - .13, -1), legL: foot(phase - .52), legR: foot(phase - .62) };
}

// A spider: eight legs that each keep a footing until it is too far behind, then take a step.
export function createSpider({ models, material, size = 1, seed = 1, level = "near" }) {
  const info = models.of("spider"), rest = info.bones.map(([, , p]) => V(...p)), at = Object.fromEntries(info.bones.map(([n], i) => [n, i])), parent = info.bones.map(([, p]) => p), bones = info.bones.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  const mesh = new THREE.SkinnedMesh(models.geometry("spider", level), material); mesh.bindMode = "detached"; mesh.bind(new THREE.Skeleton(bones, rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.name = "spider";
  const root = new THREE.Group(); root.scale.setScalar(size); const G = bones.map(() => Q()), P = rest.map((p) => p.clone()), body = at.body, legs = []; let r = seed * 7919 % 1000 / 1000;
  for (const s of ["l", "r"]) for (let k = 1; k <= 4; k++) { const [a, b, c] = ["a", "b", "c"].map((x) => at[`${s}${k}${x}`]), hip = rest[a], out = V(hip.x - rest[body].x, 0, hip.z - rest[body].z).normalize(), end = V(...hip.toArray()).addScaledVector(out, (rest[c].clone().sub(hip).setY(0).length()) * 1.32).setY(0); legs.push({ a, b, c, out, home: end, u: rest[b].clone().sub(rest[a]), m: rest[c].clone().sub(rest[b]), t: end.clone().sub(rest[c]), foot: null, from: V(), to: V(), step: 1, order: (k + (s === "l" ? 0 : 1)) % 2 }); }
  const inverse = new THREE.Matrix4(), foot = V(), dir = V(), pole = V(), knee = V(), ankle = V(), want = V();
  const api = { mesh, root, at, curl: 0, rear: 0, twitch: 0, feel: 0, show(on) { mesh.visible = on; if (!on) for (const l of legs) l.foot = null; },
    // `ground(p)` puts a point of the world on whatever the spider walks on; without it the legs go with the body.
    tick(dt, time, { ground = null, hurry = 1 } = {}) {
      root.updateWorldMatrix(true, false); inverse.copy(root.matrixWorld).invert(); const s = root.scale.x, bob = Math.sin(time * 9 * hurry) * .004; P[body].copy(rest[body]); P[body].y += bob; eul.set(-.75 * api.rear, 0, 0); G[body].setFromEuler(eul); for (const n of ["belly", "fang_l", "fang_r", "palp_l", "palp_r"]) { const i = at[n]; P[i].copy(rest[i]).sub(rest[body]).applyQuaternion(G[body]).add(P[body]); const w = n === "belly" ? .05 * Math.sin(time * 2.1 + r) + .16 * api.rear : n[0] === "f" ? -.12 * Math.max(0, Math.sin(time * 5 + r)) - .8 * api.rear : .25 * Math.sin(time * 11 + (n.endsWith("l") ? 0 : 2.4) + r); G[i].copy(G[body]).multiply(q1.setFromAxisAngle(X, w)); }
      for (const l of legs) {
        want.copy(l.home).applyMatrix4(root.matrixWorld); if (ground) ground(want); if (!l.foot || !ground) { l.foot = want.clone(); l.step = 1; }
        const away = l.foot.distanceTo(want); if (l.step >= 1 && away > .17 * s && (Math.floor(time * 9 * hurry) % 2 === l.order || away > .4 * s)) { l.from.copy(l.foot); l.to.copy(want).addScaledVector(dir.copy(want).sub(l.foot), .55); if (ground) ground(l.to); l.step = 0; }
        if (l.step < 1) { l.step = Math.min(1, l.step + dt * 9 * hurry); l.foot.lerpVectors(l.from, l.to, l.step); l.foot.addScaledVector(want.set(0, 1, 0).transformDirection(root.matrixWorld), .09 * s * Math.sin(l.step * Math.PI)); }
        foot.copy(l.foot).applyMatrix4(inverse); const curl = api.curl, up = api.rear * (l.out.z > .5 ? 1 : 0); if (curl) foot.lerp(want.copy(l.out).multiplyScalar(.10).add(P[body]).setY(.0), curl); if (up) foot.lerp(want.copy(l.out).multiplyScalar(.42).add(P[body]).setY(.52 + .05 * Math.sin(time * 14 + l.a)), up); if (api.twitch) foot.y += api.twitch * .05 * Math.max(0, Math.sin(time * 23 + l.a * 3)); if (api.feel) foot.add(want.set(Math.sin(time * 1.9 + l.a * 2.1) * .07, Math.sin(time * 2.6 + l.a) * .1 + .05 * Math.sin(time * 6.1 + l.a * 1.7), Math.cos(time * 2.2 + l.a * 1.3) * .08).multiplyScalar(api.feel));
        const hip = P[l.a].copy(rest[l.a]).sub(rest[body]).applyQuaternion(G[body]).add(P[body]), A = l.u.length(), B = l.m.length(), C = l.t.length(); ankle.copy(foot).addScaledVector(l.out, -.26 * C).add(e1.set(0, .95 * C, 0)); dir.copy(ankle).sub(hip); const d = clamp(dir.length(), .05, (A + B) * .995); dir.normalize(); ankle.copy(hip).addScaledVector(dir, d); pole.set(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); const c = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(1e-7, A * A - c * c)); knee.copy(hip).addScaledVector(dir, c).addScaledVector(pole, h);
        e1.copy(l.out).cross(UP); e2.copy(e1); pair(l.u, e1.clone(), knee.clone().sub(hip), e2.clone(), G[l.a]); P[l.b].copy(knee); pair(l.m, e1.clone(), ankle.clone().sub(knee), e2.clone(), G[l.b]); P[l.c].copy(ankle); pair(l.t, e1.clone(), foot.clone().sub(ankle), e2.clone(), G[l.c]);
      }
      for (let i = 0; i < bones.length; i++) bones[i].matrixWorld.compose(P[i], G[i], ONE).premultiply(root.matrixWorld);
    }, dispose() { mesh.skeleton.dispose(); } };
  return api;
}
