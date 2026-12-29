import test from "node:test";
import assert from "node:assert/strict";
import { freshState } from "../src/model.js";
import { BARN, MILL, POND, CORN, KITCHEN_BEDS, BEDS, PLAN_SOLIDS, farmSurface, frontWalk, patchGates, atPatchGate, pondDepth, runDistance } from "../src/content/farm-plan.js";
import { FARM_FURNITURE, PLOT_POSITIONS, ROUTE_IN, ROUTE_OUT, inFarmPatch, farmFurniture } from "../src/content/farm-layout.js";
import { farmPlayerGeometry, playerPointFree } from "../src/player-control.js";
import { farmRoute } from "../src/farm-ways.js";

const HOMES = [{ x: 13.2, z: 16.6 }, { x: 27, z: 16.6 }];
const state = ({ plots = 0, grown = false } = {}) => { const s = freshState(); s.upgrades.plots = plots; if (grown) { s.kitchen.purchased = true; s.festival.meadow = true; s.carvingStand = { ...s.carvingStand, built: true }; } return s; };
const walk = (points, step, visit) => { for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step)); for (let k = 1; k <= n; k++) visit(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n); } };

test("every part of the plan has its own ground underfoot", () => {
  const under = (x, z, plan) => farmSurface(x, z, plan);
  assert.equal(under(20, 18), "soil"); assert.equal(under(...BARN.door), "cobbles"); assert.equal(under(31.8, 10.2), "cobbles", "the shop's counter is on the street");
  assert.equal(under(-3, 24), "flags", "the west lane"); assert.equal(under(33, 26), "flags", "the guests' lane"); assert.equal(under(20, 7), "flags", "the walk to the lake");
  assert.equal(under(POND.x, POND.z), "pond"); assert.equal(under(14.8, 3.6), "bed"); assert.equal(under(15, 8), "lawn"); assert.equal(under(-7.5, 12), null, "beyond the west fence");
  for (const [plan, front] of [[{ tier: 0, front: 27.6 }, 27.6], [{ tier: 3, front: 32.6 }, 32.6], [{ tier: 4, front: 37.6 }, 37.6]]) for (const [x, z] of frontWalk(front).slice(1, -1)) assert.equal(under(x, z, { ...plan, end: front }), "flags", `the front walk moves with the field: ${x}, ${z}`);
});

test("guests keep a clear lane past everything the plan stands up", () => {
  for (const o of PLAN_SOLIDS) for (const route of [ROUTE_IN, ROUTE_OUT]) walk(route.map(([x, z]) => ({ x, z })), .2, (x, z) => {
    const gap = Math.hypot(Math.max(Math.abs(x - o.x) - o.w / 2, 0), Math.max(Math.abs(z - o.z) - o.d / 2, 0)); assert.ok(gap > .9, `${x.toFixed(1)}, ${z.toFixed(1)} is ${gap.toFixed(2)} from ${JSON.stringify(o)}`);
  });
  for (const plots of [0, 3, 4]) for (const o of [...PLAN_SOLIDS, ...farmFurniture(state({ plots }))]) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) assert.equal(inFarmPatch(o.x + dx * o.w / 2, o.z + dz * o.d / 2, plots), false, "nothing stands in the patch");
});

test("the walker meets the new buildings, beds and water as solid, and can reach every door", () => {
  for (const options of [{}, { plots: 3 }, { plots: 4, grown: true }]) {
    const { bounds, obstacles } = farmPlayerGeometry(state(options)), free = (x, z) => playerPointFree(x, z, bounds, obstacles);
    for (const [x, z] of [[BARN.x, BARN.z], [MILL.x, MILL.z], [POND.x, POND.z], [POND.x + POND.rx * .85, POND.z], [(CORN.x0 + CORN.x1) / 2, 22], [(KITCHEN_BEDS.x0 + KITCHEN_BEDS.x1) / 2, 14]]) assert.equal(free(x, z), false, `${x}, ${z}`);
    for (const [x, z] of [BARN.door, [-6, 12], [-6.6, 17], [-2.4, 14.9], [33, 16.85], [36.2, 20.6], [20, 4.6], [7, 21.6], ...HOMES.map((h) => [h.x, h.z])]) assert.equal(free(x, z), true, `${x}, ${z} with ${JSON.stringify(options)}`);
  }
});

test("the heap and the lantern tree leave the front walk open in a grown field", () => {
  for (const plots of [3, 4]) { const s = state({ plots }), front = plots === 3 ? 32.6 : 37.6; for (const o of farmFurniture(s).slice(-2)) for (let dx = -.5; dx <= .5; dx += .25) assert.ok(runDistance(frontWalk(front), o.x + dx * o.w, o.z + o.d / 2) > .74, "clear of the flags"); }
  assert.ok(FARM_FURNITURE.heap.back < 0);
});

test("the kerb opens where people cross it", () => {
  for (const tier of [0, 3, 4]) { assert.equal(patchGates(tier).length, 4); for (const h of HOMES) assert.ok(atPatchGate(h.x, h.z, tier), "each owner's own side"); assert.ok(!atPatchGate(16, 24, tier)); }
});

test("an owner by themselves goes round what stands there, through the gates and by the walks", () => {
  const places = [...HOMES, { x: 9.2, z: 19.3 }, { x: 30, z: 9.5 }, { x: 38.4, z: 20.6 }, { x: BARN.door[0], z: BARN.door[1] + .8 }, { x: 20, z: 4.6 }, { x: 2.3, z: 23.4 }, { x: 33, z: 16.85 }, { x: 36.5, z: 11.5 }, { x: -4.6, z: 18 }, ...[0, 4, 7].map((i) => ({ x: PLOT_POSITIONS[i].x + .9, z: PLOT_POSITIONS[i].z + .6 }))];
  for (const options of [{}, { plots: 3 }, { plots: 4, grown: true }]) {
    const s = state(options), { bounds, obstacles } = farmPlayerGeometry(s), tier = s.upgrades.plots;
    for (const from of places) for (const to of places) {
      const way = farmRoute(s, from, to), label = `${JSON.stringify(from)} to ${JSON.stringify(to)}`; assert.deepEqual(way.at(-1), { x: to.x, z: to.z });
      if (from === to) continue; let last = from, long = 0;
      walk([from, ...way], .05, (x, z) => {
        assert.ok(playerPointFree(x, z, bounds, obstacles, .18), `${label} walks through something at ${x.toFixed(2)}, ${z.toFixed(2)}`);
        assert.ok(inFarmPatch(last.x, last.z, tier) === inFarmPatch(x, z, tier) || atPatchGate(x, z, tier), `${label} steps over the kerb at ${x.toFixed(2)}, ${z.toFixed(2)}`);
        long += Math.hypot(x - last.x, z - last.z); last = { x, z };
      });
      const straight = Math.hypot(from.x - to.x, from.z - to.z); assert.ok(long < straight * 2 + 3, `${label} is no wild detour: ${long.toFixed(1)} for ${straight.toFixed(1)}`);
    }
  }
});

test("a way that ends inside something still ends, and one within reach is a single step", () => {
  const s = state(); assert.deepEqual(farmRoute(s, HOMES[0], { x: 13.3, z: 16.7 }), [{ x: 13.3, z: 16.7 }]);
  const way = farmRoute(s, HOMES[0], { x: POND.x, z: POND.z }); assert.ok(way.length > 1); assert.deepEqual(way.at(-1), { x: POND.x, z: POND.z }); assert.ok(pondDepth(POND.x, POND.z) < 0);
  assert.ok(BEDS.every((b) => b.x1 > b.x0 && b.z1 > b.z0));
});
