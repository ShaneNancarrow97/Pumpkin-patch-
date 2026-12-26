// The farm's evening light, gathered from what stands on it: every lantern built into the scene marks itself
// (`v.mark("glow")` in world.js) and every tree its shade, so a bought field, the meadow or Maisie's plot lights
// up with no list to keep. Looked over twice a second or so and repainted only when something came or went.
import * as THREE from "three";
import { bakeGroundLight, createFarmHalos } from "./ground-light.js";
import { SHOP, BIG_PUMPKIN, MAP } from "./world.js";
import { HOLLOW_PROPERTY } from "./content/hollow-house.js";

const LOOK_EVERY = 40, WARM = [1, .5, .17], EMBER = [1, .4, .1];

export function createFarmAtmosphere({ scene, lamps, still = () => false }) {
  const halos = createFarmHalos(scene), at = new THREE.Vector3();
  let ticks = 0, key = "", baked = null;
  function gather() {
    const glows = [], shades = [];
    scene.traverseVisible((o) => {
      const marks = o.userData.marks; if (!marks?.glow && !marks?.shade) return;
      for (const p of marks.glow ?? []) { o.localToWorld(at.set(...p)); glows.push({ x: at.x, y: at.y, z: at.z }); }
      for (const [x, size, z] of marks.shade ?? []) { o.localToWorld(at.set(x, 0, z)); shades.push({ x: at.x, z: at.z, r: 2.3 * size, depth: .5 }); }
    });
    for (const l of lamps) if (l.active !== false && !glows.some((g) => Math.hypot(g.x - l.x, g.z - l.z) < .4)) glows.push({ x: l.x, y: l.y, z: l.z, soft: true });
    return { glows, shades };
  }
  function look() {
    const { glows, shades } = gather(), next = glows.map((g) => `${g.x.toFixed(1)},${g.z.toFixed(1)}`).join(";") + "|" + shades.length;
    if (next === key) return; key = next;
    const x1 = Math.max(MAP.w + 16, ...glows.map((g) => g.x + 6)), z1 = Math.max(MAP.d + 12, ...glows.map((g) => g.z + 6));
    // The lamp stands on its post, so its pool falls a little in front of it as the farm camera sees it.
    const pools = glows.map((g) => ({ x: g.x, z: g.z + .25, r: g.soft ? 3.6 : 4.3, power: g.soft ? .7 : 1, colour: WARM }));
    pools.push({ x0: SHOP.x - 4, x1: SHOP.x + 4, z0: SHOP.counterZ, z1: SHOP.counterZ + .5, r: 4.6, power: 1.15, colour: WARM },
      { x: BIG_PUMPKIN.x, z: BIG_PUMPKIN.z + 1.6, r: 5.6, power: 1.2, colour: EMBER },
      { x0: 11.2, x1: 27.4, z0: 3, z1: 3.3, r: 2.2, power: .5, colour: WARM });                 // the string lights on the back fence
    const h = HOLLOW_PROPERTY;
    shades.push({ x0: SHOP.x - 4.6, x1: SHOP.x + 4.6, z0: 2.6, z1: SHOP.counterZ - .1, r: 1, depth: .5 }, { x0: h.x - 3.6, x1: h.x + 3.6, z0: h.z - 3.6, z1: h.z + 2.6, r: 1.3, depth: .55 }, { x: BIG_PUMPKIN.x, z: BIG_PUMPKIN.z, r: 3.4, depth: .4 });
    baked = bakeGroundLight({ x0: -18, z0: -2, x1, z1 }, pools, shades);
    halos.set(glows.map((g) => ({ ...g, halo: g.soft ? 2.2 : 3 })));
  }
  look();
  return { tick(time) { if (++ticks % LOOK_EVERY === 0) look(); halos.tick(time, still()); }, look, get status() { return { baked, lamps: key.split("|")[0].split(";").length }; } };
}
