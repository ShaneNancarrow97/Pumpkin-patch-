// The farm's evening light, gathered from what stands on it: every lantern built into the scene marks itself
// (`v.mark("glow")` in world.js), every tree its shade, and every solid model its height, so a bought field, the
// meadow or Maisie's plot lights up, throws its shadows and settles into the ground with no list to keep. Looked
// over twice a second or so, and at once when something has been built; repainted only when a lamp or a tree came or went.
import * as THREE from "three";
import { bakeGroundLight, createFarmHalos, dressFarm, groundLight } from "./ground-light.js";
import { heightGrid } from "./content/ground-light.js";
import { isVoxelBatch } from "./voxel-finish.js";
import { wind } from "./farm-foliage.js";
import { built } from "./voxels.js";
import { SHOP, BIG_PUMPKIN, MAP } from "./world.js";
import { HOLLOW_PROPERTY } from "./content/hollow-house.js";

const LOOK_EVERY = 40, WARM = [1, .44, .115], EMBER = [1, .35, .07];

// How high the farm's solid models stand, seen from above, for the lamps' shadows. Whatever moves about (people,
// wagons, the plots' pumpkins) is marked `moves` and left out: it has the moon's shadow, which follows it.
export function gatherHeights(scene, bounds) {
  const grid = heightGrid(bounds), local = new THREE.Matrix4(), world = new THREE.Matrix4(); let boxes = 0;
  const walk = (o) => {
    if (!o.visible || o.userData.moves || o.userData.ownLight || o.userData.kind) return;
    if (isVoxelBatch(o) && o.material.isMeshStandardMaterial && !o.material.transparent) {
      const array = o.instanceMatrix.array, m = o.matrixWorld.elements, still = m[0] === 1 && m[5] === 1 && m[10] === 1 && !m[1] && !m[2] && !m[4];
      for (let i = 0; i < o.count; i++) {
        const at = i * 16; let e = array, b = at;
        if (!still || array[at + 1] || array[at + 2] || array[at + 4]) { world.multiplyMatrices(o.matrixWorld, local.fromArray(array, at)); e = world.elements; b = 0; }
        const hx = (Math.abs(e[b]) + Math.abs(e[b + 4]) + Math.abs(e[b + 8])) / 2, hy = (Math.abs(e[b + 1]) + Math.abs(e[b + 5]) + Math.abs(e[b + 9])) / 2, hz = (Math.abs(e[b + 2]) + Math.abs(e[b + 6]) + Math.abs(e[b + 10])) / 2;
        const own = e === array, x = e[b + 12] + (own ? m[12] : 0), y = e[b + 13] + (own ? m[13] : 0), z = e[b + 14] + (own ? m[14] : 0);
        grid.stand(x, z, hx, hz, y - hy, y + hy); boxes++;
      }
    }
    for (const child of o.children) walk(child);
  };
  scene.updateMatrixWorld(); walk(scene);
  return { heights: grid.heights, boxes };
}

export function createFarmAtmosphere({ scene, lamps, still = () => false, onLamps = null }) {
  const halos = createFarmHalos(scene), at = new THREE.Vector3();
  // The hayride keeps two lamps on the farm: its station's, baked with the rest, and its wagon's, which travels.
  const kept = scene.children.filter((o) => o.isPointLight && o.userData.farmLamp), standing = kept.filter((l) => l.userData.farmLamp === "still"), travelling = kept.find((l) => l.userData.farmLamp === "moving");
  let ticks = 0, key = "", baked = null, seen = -1;
  function gather() {
    const glows = [], shades = [];
    scene.traverseVisible((o) => {
      const marks = o.userData.marks; if (!marks?.glow && !marks?.shade) return;
      for (const p of marks.glow ?? []) { o.localToWorld(at.set(...p)); glows.push({ x: at.x, y: at.y, z: at.z }); }
      for (const [x, size, z] of marks.shade ?? []) { o.localToWorld(at.set(x, 0, z)); shades.push({ x: at.x, z: at.z, r: 2.3 * size, depth: .5 }); }
    });
    for (const l of lamps) if (l.active !== false && !glows.some((g) => Math.hypot(g.x - l.x, g.z - l.z) < .4)) glows.push({ x: l.x, y: l.y, z: l.z, soft: true });
    for (const l of standing) if (l.intensity > 0) glows.push({ x: l.position.x, y: l.position.y, z: l.position.z });
    return { glows, shades };
  }
  function look() {
    const { glows, shades } = gather(), next = glows.map((g) => `${g.x.toFixed(1)},${g.z.toFixed(1)}`).join(";") + "|" + shades.length;
    seen = built.count; dressFarm(scene);                                                                      // whatever was built since takes the light too
    if (next === key) return; key = next;
    const started = performance.now(), x1 = Math.max(MAP.w + 16, ...glows.map((g) => g.x + 6)), z1 = Math.max(MAP.d + 12, ...glows.map((g) => g.z + 6)), bounds = { x0: -18, z0: -2, x1, z1 };
    // The lamp stands on its post, so its pool falls a little in front of it as the farm camera sees it.
    const pools = glows.map((g) => ({ x: g.x, z: g.z + .2, y: Math.max(1.2, Math.min(3, g.y)), r: g.soft ? 4.4 : 5.6, power: g.soft ? .7 : 1, colour: WARM }));
    pools.push({ x0: SHOP.x - 4, x1: SHOP.x + 4, z0: SHOP.counterZ + .3, z1: SHOP.counterZ + .6, y: 2.6, r: 5, power: .85, colour: WARM },
      { x: BIG_PUMPKIN.x, z: BIG_PUMPKIN.z + 2.7, y: 1.6, r: 5, power: 1.1, colour: EMBER },
      { x0: 11.2, x1: 27.4, z0: 3, z1: 3.3, y: 1.6, r: 2.4, power: .5, colour: WARM });         // the string lights on the back fence
    const h = HOLLOW_PROPERTY;
    shades.push({ x0: SHOP.x - 4.6, x1: SHOP.x + 4.6, z0: 2.6, z1: SHOP.counterZ - .1, r: 1, depth: .5 }, { x0: h.x - 3.6, x1: h.x + 3.6, z0: h.z - 3.6, z1: h.z + 2.6, r: 1.3, depth: .55 }, { x: BIG_PUMPKIN.x, z: BIG_PUMPKIN.z, r: 3.4, depth: .4 });
    const { heights, boxes } = gatherHeights(scene, bounds);
    baked = { ...bakeGroundLight(bounds, pools, shades, heights), boxes, ms: Math.round(performance.now() - started) };
    halos.set(glows.map((g) => ({ ...g, halo: g.soft ? 2.2 : 3 }))); onLamps?.(glows.filter((g) => !g.soft));
  }
  look();
  return {
    tick(time) {
      if (++ticks === 2 || ticks % LOOK_EVERY === 0 || seen !== built.count && ticks % 5 === 0) look(); halos.tick(time, still()); if (!still()) { groundLight.clock.value = time % 3600; wind.time.value = time % 3600; }
      if (travelling) groundLight.mover.value.set(travelling.position.x, travelling.position.y, travelling.position.z, travelling.intensity * .55);
    },
    look, get status() { return { baked, lamps: key.split("|")[0].split(";").length }; },
  };
}
