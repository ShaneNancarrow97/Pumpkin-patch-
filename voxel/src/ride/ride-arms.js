import * as THREE from "three";
import { createArm, GRIPS } from "./ride-hands.js";
import { nightMaterial } from "./ride-night.js";

// Arms with nobody seen to be on the end of them: through a gap in the boards,
// out of a grave, between the bars. The same arm as your own, in another skin.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function createDeadArms({ night, pictures, models, wardrobe, scene }) {
  const model = models.of("hands"), levels = models.levels("hands"), skins = [[.5, .56, .5], [.62, .55, .46], [.42, .47, .5]].map((tint, i) => wardrobe.own(`dead skin ${i}`, () => nightMaterial(night, pictures.surface("hands"), { name: "dead skin", skin: true, tint: new THREE.Color(...tint), rough: [.8, .05], bump: 1.6, wet: .9 }))), all = [];
  const shapeOf = (build) => models.geometry("hands", levels.includes(`${build}far`) ? `${build}far` : build);
  return {
    all,
    // `parent` is what the arm is fixed to; `shoulder` its root there. Hold it out with `hold`.
    make({ parent, shoulder = V(), side = 1, build = "m", skin = 0, tone = [.34, .32, .28], size = 1 }) {
      const arm = createArm({ side, model, geometry: shapeOf(build), skin: skins[skin % skins.length], sleeve: "rags", cuff: { tone, band: "rags", bandTone: tone.map((v) => v * .6), ribs: 7, gap: -.02 }, build: model.builds[build], materialOf: (n) => wardrobe.of(n) });
      const hold = new THREE.Group(); hold.scale.setScalar(size); hold.add(arm.root, arm.wear, arm.high); parent.add(hold); scene.add(arm.mesh); const goal = { at: shoulder.clone(), along: V(0, 0, 1), across: V(side, 0, 0), grip: GRIPS.claw }, one = { arm, hold, goal, shoulder: shoulder.clone(), stiff: 2.4, ring: .6, seed: all.length * 1.7 + 1, wild: 1, on: false,
        show(on) { if (on && !one.on) arm.jump(goal); one.on = on; hold.visible = on; arm.mesh.visible = on; return one; },
        spot: (out = V()) => out.copy(arm.now.at).multiplyScalar(size).applyMatrix4(hold.matrixWorld), dispose() { arm.dispose(); } };
      arm.jump(goal); one.show(false); all.push(one); return one;
    },
    tick(dt, time) { for (const a of all) { if (!a.on) continue; a.arm.chase(a.goal, dt, a.stiff, a.ring); const t = time * 9 + a.seed * 5, w = a.wild; a.arm.lay(a.shoulder, { at: V(Math.sin(t) * .012, Math.sin(t * 1.31 + 1) * .014, Math.sin(t * .83 + 2) * .012).multiplyScalar(w), along: V(Math.sin(t * .71) * .12, Math.sin(t * 1.13 + 4) * .1, 0).multiplyScalar(w) }); } },
    dispose() { for (const a of all) a.dispose(); },
  };
}
export { GRIPS };
