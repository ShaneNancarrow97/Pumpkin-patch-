import * as THREE from "three";
import { createArm, GRIPS } from "./ride-hands.js";
import { nightMaterial } from "./ride-night.js";

// Arms with nobody seen to be on the end of them: through a gap in the boards,
// out of a grave, between the bars. The same arm as your own, in another skin.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// What is left of a hand after a year or two: the fingers longer, thin between the joints, and the nails still growing.
export function gaunt(geometry, build, { long = 1.2, thin = .32, nail = .013 } = {}) {
  const g = geometry.clone(), P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, at = build.at.map((p) => V(...p)), to = at.map((p) => p.clone()), ends = [], v = V(), o = V(), axis = V(), moved = V();
  for (let f = 0; f < 5; f++) { const k = 2 + f * 3; for (let j = 1; j < 3; j++) to[k + j].copy(to[k + j - 1]).add(at[k + j].clone().sub(at[k + j - 1]).multiplyScalar(f ? long : 1 + (long - 1) * .5)); const way = at[k + 2].clone().sub(at[k + 1]).normalize(); let far = 0; for (let i = 0; i < P.count; i++) for (let q = 0; q < 4; q++) if (I.getComponent(i, q) === k + 2 && W.getComponent(i, q) > .6) far = Math.max(far, v.fromBufferAttribute(P, i).sub(at[k + 2]).dot(way)); ends.push({ way, far }); }
  const mean = V(), whole = [];
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); mean.set(0, 0, 0); let sum = 0;
    for (let q = 0; q < 4; q++) {
      const b = I.getComponent(i, q), w = W.getComponent(i, q); if (b < 2 || !w) continue; const f = Math.floor((b - 2) / 3), j = (b - 2) % 3, last = j === 2, { way, far } = ends[f], a = last ? way : axis.copy(at[b + 1]).sub(at[b]).normalize(), span = last ? far : at[b + 1].distanceTo(at[b]), t = o.copy(v).sub(at[b]).dot(a) / span, slim = 1 - thin * Math.sin(Math.PI * clamp(t * .92 + .04)) ** .7 * (last ? .55 : 1) - .06;
      o.addScaledVector(a, -t * span); const tip = last ? smooth(.60, 1.02, t) : 0; moved.copy(to[b]).addScaledVector(a, t * span * (last ? 1 + (long - 1) * .5 : long) + nail * tip ** 1.6).addScaledVector(o, slim * (1 - .46 * tip ** 2)); if (j === 0) moved.lerpVectors(v, moved, smooth(-.25, .3, t)); mean.addScaledVector(moved, w); sum += w;
    }
    if (sum) v.multiplyScalar(1 - sum).add(mean); whole.push(v.x, v.y, v.z);
  }
  P.array.set(whole); P.needsUpdate = true; return { geometry: g, build: { ...build, at: to.map((p) => p.toArray()) } };
}

export function createDeadArms({ night, pictures, models, wardrobe, scene }) {
  const model = models.of("hands"), levels = models.levels("hands"), skins = [[.5, .56, .5], [.62, .55, .46], [.42, .47, .5]].map((tint, i) => wardrobe.own(`dead skin ${i}`, () => nightMaterial(night, pictures.surface("hands"), { name: "dead skin", skin: true, tint: new THREE.Color(...tint), rough: [.8, .05], bump: 1.6, wet: .9 }))), all = [];
  const made = new Map(), shapeOf = (build) => { if (!made.has(build)) made.set(build, gaunt(models.geometry("hands", levels.includes(`${build}far`) ? `${build}far` : build), model.builds[build])); return made.get(build); };
  // ...or not dead at all, but in white gloves a size too big, with a frill at the wrist.
  const gloves = { shape: (build) => { const id = `gloved ${build}`; if (!made.has(id)) { const g = models.geometry("hands", build).clone(), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * .0034, P.getY(i) + N.getY(i) * .0034, P.getZ(i) + N.getZ(i) * .0034); made.set(id, { geometry: g, build: model.builds[build] }); } return made.get(id); }, get skin() { return wardrobe.own("white glove", () => nightMaterial(night, pictures.surface("linen"), { name: "white glove", tint: new THREE.Color(2.0, 1.92, 1.78), rough: [.8, .1], bump: .7, wet: 0 })); } };
  return {
    all,
    // `parent` is what the arm is fixed to; `shoulder` its root there. Hold it out with `hold`.
    make({ parent, shoulder = V(), side = 1, build = "m", skin = 0, tone = [.34, .32, .28], sleeve = "rags", band = tone.map((v) => v * .6), size = 1 }) {
      const glove = skin === "glove", shape = glove ? gloves.shape(build) : shapeOf(build), arm = createArm({ side, model, geometry: shape.geometry, skin: glove ? gloves.skin : skins[skin % skins.length], sleeve, cuff: { tone, band: sleeve, bandTone: band, ribs: 7, gap: -.02 }, build: shape.build, materialOf: (n) => wardrobe.of(n) });
      const hold = new THREE.Group(); hold.scale.setScalar(size); hold.add(arm.root, arm.wear, arm.high); parent.add(hold); scene.add(arm.mesh); const goal = { at: shoulder.clone(), along: V(0, 0, 1), across: V(side, 0, 0), grip: GRIPS.claw }, one = { arm, hold, goal, shoulder: shoulder.clone(), stiff: 2.4, ring: .6, seed: all.length * 1.7 + 1, wild: 1, on: false,
        show(on) { if (on && !one.on) arm.jump(goal); one.on = on; hold.visible = on; arm.mesh.visible = on; return one; },
        spot: (out = V()) => out.copy(arm.now.at).multiplyScalar(size).applyMatrix4(hold.matrixWorld), dispose() { arm.dispose(); } };
      arm.jump(goal); one.show(false); all.push(one); return one;
    },
    tick(dt, time) { for (const a of all) { if (!a.on) continue; a.arm.chase(a.goal, dt, a.stiff, a.ring); const t = time * 9 + a.seed * 5, w = a.wild; a.arm.lay(a.shoulder, { at: V(Math.sin(t) * .012, Math.sin(t * 1.31 + 1) * .014, Math.sin(t * .83 + 2) * .012).multiplyScalar(w), along: V(Math.sin(t * .71) * .12, Math.sin(t * 1.13 + 4) * .1, 0).multiplyScalar(w) }); } },
    dispose() { for (const a of all) a.dispose(); for (const m of made.values()) m.geometry.dispose(); },
  };
}
export { GRIPS };
