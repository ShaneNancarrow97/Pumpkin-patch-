import { Voxels, seeded } from "./voxels.js";
import { COL, MAP, yardGround, fenceRun, tree, patchBorder, farmFront, fallenLeaf } from "./world.js";
import { MEADOW, pathDistance } from "./content/festival-meadow.js";
import { farmExpansionTier, fieldDepth, farmPathEnd, DROP } from "./content/farm-layout.js";
import { harvestHeap, lanternTree } from "./farm-props.js";
import { pumpkinBlock } from "./pumpkins.js";
import { clearShared } from "./farm-foliage.js";

// Purchased rows grow the existing field into a long, rounded patch. Two voxel
// batches provide the new rim, boundary and planting; the ground stays one mesh.
export function buildFarmAnnex(state) {
  const tier = farmExpansionTier(state), depth = fieldDepth(state), end = farmPathEnd(state);
  const v = new Voxels(), r = seeded(9107 + tier), front = depth - 1.4;
  if (!tier) return v.build();
  farmFront(v, r, front, []);
  for (const x of [-7.6, 39.6]) fenceRun(v, r, x, 24.6 + DROP, x, front);
  // The ends of both lanes reach the new visible farm boundary. Pickets and
  // plantings leave those lanes clear so guests never walk through a fence.
  for (const [x, z] of [[-5.2, end - .6], [.1, end - .6], [30.6, end - .7], [35.4, end - .7]]) {
    v.block(x, 0, z, .36, .12, .36, 0x5a5262); v.block(x, .12, z, .22, .7, .22, COL.woodDark); v.block(x, .82, z, .34, .1, .34, COL.woodLight);
  }
  patchBorder(v, r, state.upgrades.plots); harvestHeap(v, r, front); lanternTree(v, r, front);
  for (const [x, z, size, kind] of [[-9, depth + .5, 1.1, 2], [3.8, depth + 2.4, .95, 0], [37.4, depth + 2.2, 1, 1], [41.8, depth - 2, 1.15, 0]]) tree(v, r, x, z, size, kind);
  for (const [x, z, colour] of [[8.6, front - .65, 0xf0821e], [10.2, front - .7, 0xd9d2ff], [28.7, front - .8, 0x9d55e6]]) pumpkinBlock(v, x, 0, z, .55, colour, r);
  for (const x of [5.4, 6.4]) {
    v.block(x, 0, front - 1.3, .85, .55, .65, COL.woodLight);
    for (const y of [.15, .4]) v.block(x, y, front -.96, .85, .06, .03, COL.woodDark);
    for (const dx of [-.2, .2]) pumpkinBlock(v, x + dx, .55, front - 1.3, .25, 0xf0821e, r);
  }
  for (let i = 0; i < 60; i++) { const x = -7 + r() * 46, z = 28 + r() * (front - 29); if (x > 10.6 && x < 29.4 || Math.abs(x - 33) < .6 || r() > .6) continue; fallenLeaf(v, r, x, z); }
  const group = v.build();
  group.name = "Purchased south field";
  Object.assign(group.userData, { tier, depth, pathEnd: end, plots: tier === 2 ? 24 : 18 });
  return group;
}

// Call sync after the meadow controller, which can also replace world.ground.
// This preserves both purchases in either order without layering terrain.
export function createFarmExpansion(state, world) {
  let key = "", ground = null, annex = null;
  function sync() {
    const tier = farmExpansionTier(state), width = state.festival?.meadow ? MEADOW.width : MAP.w;
    const next = `${tier}:${width}`;
    if (key === next && ground === world.ground) return;
    const previousTier = key ? Number(key.split(":")[0]) : 0;
    key = next;
    world.frontBoundary.visible = world.patchBoundary.visible = !tier;
    if (annex) { world.group.remove(annex); clearShared(annex); annex = null; }
    if (tier || previousTier) {
      const terrain = yardGround({ width, depth: fieldDepth(state), plotsTier: state.upgrades.plots, pathEnd: farmPathEnd(state), extraPath: (x, z) => !!state.festival?.meadow && pathDistance(x, z) < .95 });
      world.group.remove(world.ground); world.ground.geometry.dispose(); world.ground.material.dispose();
      world.ground = terrain; world.group.add(terrain);
    }
    if (tier) { annex = buildFarmAnnex(state); world.group.add(annex); }
    ground = world.ground;
  }
  sync();
  return { sync, get status() { return { tier: farmExpansionTier(state), depth: fieldDepth(state), pathEnd: farmPathEnd(state), plots: annex?.userData.plots ?? 12 }; } };
}
