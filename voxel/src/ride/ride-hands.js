import * as THREE from "three";
import { createKit } from "./ride-kit.js";

// Your own two arms: the bones of them, what they wear, and the springs that
// make them flinch before you have thought about it.
//
// A hand is set by where its wrist is, which way its fingers point (`along`)
// and which way its thumb lies (`across`). All in the wagon's own space, x to
// the right, y up, -z ahead. Fingers bend by [knuckle, middle, end, spread].
const FINGERS = ["thumb", "index", "middle", "ring", "pinky"], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const all = (a, b, c, spread = 0, thumb = [.2, .25, .2, 0]) => [thumb, [a, b, c, spread], [a, b, c, spread * .3], [a, b, c, -spread * .4], [a, b, c, -spread]];
export const GRIPS = Object.freeze({
  loose: [[.12, .2, .2, .1], [.22, .42, .25, .05], [.3, .5, .28, 0], [.36, .55, .3, -.03], [.42, .55, .3, -.08]],
  flat: all(-.05, .12, .06, .06, [.0, .1, .1, .12]),
  splay: all(-.34, .08, .03, .3, [-.28, -.1, -.05, .5]),
  claw: all(-.1, .95, .62, .16, [.1, .45, .5, .2]),
  fist: all(1.35, 1.5, .95, 0, [.75, .7, .6, -.15]),
  clutch: all(1.02, 1.32, .8, .04, [.62, .5, .45, -.1]),
  torch: [[.42, .18, .18, -.12], [.78, .98, .5, .03], [.92, 1.08, .55, .01], [1.0, 1.12, .6, -.01], [1.08, 1.12, .6, -.04]],
  edge: all(.5, 1.12, .55, .05, [.35, .3, .2, .05]),
});

const frameOf = (along, across, hand, out = new THREE.Matrix4()) => { const a = along.clone().normalize(), c = across.clone().addScaledVector(a, -across.dot(a)).normalize(), b = a.clone().cross(c).multiplyScalar(hand); return out.makeBasis(a, c, b); };

// One arm. `side` is -1 for the left, 1 for the right, which is the left's mirror image.
export function createArm({ side, model, geometry, skin, sleeve, cuff, build, materialOf }) {
  const right = side > 0, m = (p) => V(right ? -p[0] : p[0], p[1], p[2]), turn = (a) => V(a[0], right ? -a[1] : a[1], right ? -a[2] : a[2]);   // a turn mirrors the other way about
  const at = build.at.map(m), rest = { along: m(build.along), across: m(build.across), back: m(build.back) }, hand = Math.sign(rest.along.clone().cross(rest.across).dot(rest.back)) || 1, restFrame = frameOf(rest.along, rest.across, hand), restInverse = restFrame.clone().invert();
  let g = geometry; if (right) { g = geometry.clone(); const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)); } const I = g.index.array.slice(); for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(new THREE.BufferAttribute(I, 1)); }
  const bones = model.bones.map(([name, parent], i) => { const b = new THREE.Bone(); b.name = name; b.position.copy(at[i]); if (parent >= 0) b.position.sub(at[parent]); return b; }); model.bones.forEach(([, parent], i) => { if (parence(parent)) bones[parent].add(bones[i]); });
  const root = new THREE.Group(), inverses = at.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); root.add(bones[0]);
  const mesh = new THREE.SkinnedMesh(g, skin); mesh.bindMode = "detached"; mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4()); mesh.frustumCulled = false; mesh.name = right ? "right hand" : "left hand";
  const reach = at[1].clone().sub(at[0]), forearm = reach.length(), upper = forearm * 1.12, way = reach.clone().normalize();
  // the sleeve, in the forearm's own space (y runs down it to the wrist), and the one above the elbow
  const wear = new THREE.Group(), high = new THREE.Group(), dress = createKit({ seed: right ? 41 : 52 }), over = createKit({ seed: right ? 43 : 54 });
  const crease = (a, t, s) => .0032 * Math.sin(t * 34 + a * 2 + Math.sin(a * 3 + s) * 1.3) * Math.sin(t * 11 + a + s) + .0026 * Math.sin(t * 57 - a * 3 + s * 2), end = forearm - (cuff.gap ?? .012);
  dress.sheet(sleeve, 26, 34, (u, v) => { const a = u * Math.PI * 2, y = -.03 + v * (end + .03), t = v, slack = Math.exp(-(((v - .9) / .09) ** 2)) * .006, r = .058 - .022 * t + slack + crease(a, y * 1.9, side) * (1 - .5 * smooth(.93, 1, v)) - .009 * smooth(.965, 1, v); return [Math.cos(a) * r * 1.06, y, Math.sin(a) * r * .94]; }, { flip: true, tone: cuff.tone });
  dress.sheet(cuff.band, 26, 10, (u, v) => { const a = u * Math.PI * 2, y = end - .036 + v * .052, lip = Math.sin(v * Math.PI) ** .4, r = .0305 + .0045 * lip + .0009 * Math.sin(a * (cuff.ribs ?? 34)) * lip + .0012 * Math.sin(a * 2 + side); return [Math.cos(a) * r * 1.1, y, Math.sin(a) * r * .92]; }, { flip: true, tone: cuff.bandTone, per: 5 });
  dress.sheet(cuff.band, 26, 3, (u, v) => { const a = u * Math.PI * 2, r = .031 - .006 * v; return [Math.cos(a) * r * 1.1, end + .0165 - v * .012, Math.sin(a) * r * .92]; }, { flip: true, tone: cuff.bandTone.map((x) => x * .3), per: 5 });
  over.sheet(sleeve, 22, 20, (u, v) => { const a = u * Math.PI * 2, r = .066 + crease(a, v * .5, side + 3) * 1.4 - .008 * smooth(.8, 1, v); return [Math.cos(a) * r, -.02 + v * (upper + .05), Math.sin(a) * r]; }, { flip: true, tone: cuff.tone });
  wear.add(dress.build(materialOf, { name: "sleeve" })); high.add(over.build(materialOf, { name: "upper sleeve" }));
  const now = { at: V(side * .2, 1.7, .9), v: V(), along: V(0, 0, -1), across: V(-side, 0, 0), va: V(), vc: V(), f: GRIPS.loose.map((r) => [...r]), vf: GRIPS.loose.map(() => [0, 0, 0, 0]) };
  const axes = Object.fromEntries(FINGERS.map((f) => [f, turn(build.axes[f])])), backTurn = turn(build.back), q = new THREE.Quaternion(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), elbow = V(), t1 = V(), t2 = V(), t3 = V();
  return {
    mesh, root, wear, high, bones, now, elbow, side,
    // Spring towards a goal { at, along, across, grip }: `stiff` in turns a second, `ring` under 1 lets it overshoot.
    chase(goal, dt, stiff = 3.2, ring = .8) {
      const w = stiff * Math.PI * 2, n = Math.max(1, Math.ceil(dt * w / .5)), h = dt / n;
      for (let i = 0; i < n; i++) {
        for (const [x, v, to] of [[now.at, now.v, goal.at], [now.along, now.va, goal.along], [now.across, now.vc, goal.across]]) { t1.copy(to).sub(x).multiplyScalar(w * w).addScaledVector(v, -2 * ring * w); v.addScaledVector(t1, h); x.addScaledVector(v, h); }
        const wf = w * 1.25; for (let f = 0; f < 5; f++) for (let k = 0; k < 4; k++) { const a = (goal.grip[f][k] - now.f[f][k]) * wf * wf - 2 * ring * wf * now.vf[f][k]; now.vf[f][k] += a * h; now.f[f][k] += now.vf[f][k] * h; }
      }
    },
    jump(goal) { now.at.copy(goal.at); now.along.copy(goal.along); now.across.copy(goal.across); now.v.set(0, 0, 0); now.va.set(0, 0, 0); now.vc.set(0, 0, 0); now.f = goal.grip.map((r) => [...r]); now.vf = goal.grip.map(() => [0, 0, 0, 0]); },
    // Lay the bones: the shoulder's place decides where the elbow goes. `shake` moves the drawn hand only.
    lay(shoulder, shake = null) {
      const wrist = t1.copy(now.at); if (shake) wrist.add(shake.at); frameOf(shake ? t2.copy(now.along).add(shake.along) : now.along, now.across, hand, M).multiply(restInverse); Q.setFromRotationMatrix(M);
      // the elbow hangs down and out, on whichever circle the two bones allow it
      const span = t2.copy(wrist).sub(shoulder), d = clamp(span.length(), .06, forearm + upper - .004); span.normalize(); const c = (upper * upper - forearm * forearm + d * d) / (2 * d), h = Math.sqrt(Math.max(1e-6, upper * upper - c * c)); t3.set(side * .55, -1, .28); t3.addScaledVector(span, -t3.dot(span)).normalize(); elbow.copy(shoulder).addScaledVector(span, c).addScaledVector(t3, h);
      const dir = t2.copy(wrist).sub(elbow).normalize(); q.setFromUnitVectors(way, dir); // half the hand's roll is taken up by the forearm, as it is in life
      const own = t3.copy(rest.across).applyQuaternion(q), want = V().copy(rest.across).applyQuaternion(Q), roll = Math.atan2(V().copy(own).cross(want).dot(dir), own.addScaledVector(dir, -own.dot(dir)).dot(want.addScaledVector(dir, -want.dot(dir)))); const half = new THREE.Quaternion().setFromAxisAngle(dir, clamp(roll * .55, -1.2, 1.2)); q.premultiply(half);
      bones[0].quaternion.copy(q); bones[0].position.copy(wrist).sub(t3.copy(reach).applyQuaternion(q)); bones[1].quaternion.copy(q).invert().multiply(Q);
      for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) { const b = bones[2 + f * 3 + k]; b.quaternion.setFromAxisAngle(axes[FINGERS[f]], now.f[f][k]); if (k === 0) b.quaternion.premultiply(half.setFromAxisAngle(backTurn, now.f[f][3] * (hand > 0 ? 1 : -1) * side * -1)); }
      wear.quaternion.setFromUnitVectors(UP, dir).premultiply(half.setFromAxisAngle(dir, roll * .4)); wear.position.copy(elbow).addScaledVector(dir, wrist.distanceTo(elbow) - forearm); high.quaternion.setFromUnitVectors(UP, t3.copy(elbow).sub(shoulder).normalize()); high.position.copy(shoulder).addScaledVector(t3, elbow.distanceTo(shoulder) - upper);
    },
    // A place on the hand: `along` its fingers, `across` to the thumb, `up` out of its back, from the wrist; in the space of `root`'s parent.
    spot(along, across, up, out = V()) { root.updateWorldMatrix(true, true); return out.copy(rest.along).multiplyScalar(along).addScaledVector(rest.across, across).addScaledVector(rest.back, up).applyMatrix4(bones[1].matrixWorld); },
    dispose() { if (right) g.dispose(); },
  };
}
const UP = V(0, 1, 0), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, parence = (p) => p >= 0;

// What each of the two wears on the ride.
export const WEAR = Object.freeze({
  natalie: { build: "f", sleeve: "knit", tone: [.95, .82, .62], band: "knit", bandTone: [.86, .74, .56], ribs: 30 },
  shane: { build: "m", sleeve: "denim", tone: [.34, .34, .38], band: "knit", bandTone: [1.15, 1.2, 1.5], ribs: 34, gap: .004 },
});

export function createHands({ models, materialOf, skin, who = "natalie" }) {
  const wear = WEAR[who] ?? WEAR.natalie, model = models.of("hands"), geometry = models.geometry("hands", wear.build), make = (side) => createArm({ side, model, geometry, skin, sleeve: wear.sleeve, cuff: wear, build: model.builds[wear.build], materialOf });
  const left = make(-1), right = make(1), bones = new THREE.Group(), meshes = new THREE.Group(); bones.add(left.root, right.root, left.wear, right.wear, left.high, right.high); meshes.add(left.mesh, right.mesh);
  // `bones` belongs to the wagon; `meshes` stays at the middle of the world, since the bones carry it.
  return { left, right, bones, meshes, dispose() { left.dispose(); right.dispose(); } };
}
