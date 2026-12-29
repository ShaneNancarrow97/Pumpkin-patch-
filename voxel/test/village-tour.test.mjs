// The grand tour: every shot stands in the open air of the village as it is now, and shows what its title names.
import test from "node:test"; import assert from "node:assert/strict";
import { TOUR, FIRST_TOUR, tourVoiceText } from "../src/content/village-tour.js";
import { DISTRICTS, DISTRICT_BY_ID, RESIDENT_BY_ID, PLOT_BY_ID, FORAGE_AREAS, FIXTURES, ARRIVAL } from "../src/content/village.js";
import { villageCameraBlockers } from "../src/rules/village-navigation.js";

const flat = ([ax, , az], [bx, , bz]) => Math.hypot(bx - ax, bz - az), stop = (title) => TOUR.find((s) => s.title === title), inBox = (b, x, z, pad = 0) => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad;

test("the camera never starts or ends inside a building, a tower or the ground", () => {
  const big = villageCameraBlockers(); assert.ok(big.length > 10);
  for (const s of TOUR) for (const p of [s.at, s.to]) {
    assert.ok(p.every(Number.isFinite) && p[1] > 3 && p[1] < 32, s.title + " flies low, above the ground");
    const hit = p[1] < 14 && big.find((b) => (b.r ? Math.hypot(p[0] - b.x, p[2] - b.z) < b.r + .5 : inBox(b, p[0], p[2], .5)));
    assert.ok(!hit || p[2] < ARRIVAL.back[1], `${s.title} stands clear at ${p}, not in ${JSON.stringify(hit)}`);
  }
});
test("each shot glides gently towards what it shows", () => {
  for (const s of TOUR) {
    const far = Math.hypot(...s.at.map((v, i) => s.to[i] - v)); assert.ok(far > 2 && far < 17, `${s.title} moves ${far.toFixed(1)}`);
    assert.ok(flat(s.to, s.look) > 12, s.title + " keeps its distance"); if (s.lookTo) assert.ok(flat(s.look, s.lookTo) < 101);
  }
});
test("its titles point at the places they name", () => {
  const plot = (id) => PLOT_BY_ID[RESIDENT_BY_ID[id].plot], looks = (title, b, pad = 0) => assert.ok(inBox(b, stop(title).look[0], stop(title).look[2], pad), title);
  looks("Elowen's library", plot("elowen"), 1); looks("Rowan's workshop", plot("rowan"), 1);
  assert.ok(Math.hypot(stop("Hollow Green").look[0] - FIXTURES.tree.x, stop("Hollow Green").look[2] - FIXTURES.tree.z) < 5);
  for (const id of ["copse", "quarry", "moor", "marsh"]) { const s = TOUR.find((q) => q.district === id), p = DISTRICT_BY_ID[id].polygon, b = { x0: Math.min(...p.map((v) => v[0])), x1: Math.max(...p.map((v) => v[0])), z0: Math.min(...p.map((v) => v[1])), z1: Math.max(...p.map((v) => v[1])) }; assert.ok(s, id); assert.ok(inBox(b, s.look[0], s.look[2]), s.title); assert.ok(s.title === DISTRICT_BY_ID[id].name && s.sub.includes("level " + DISTRICT_BY_ID[id].level), s.title); }
  assert.ok(FORAGE_AREAS.some((a) => inBox(a, stop("The woodland clearings").look[0], stop("The woodland clearings").look[2]))); assert.ok(FORAGE_AREAS.some((a) => inBox(a, stop("Moonflowers and old stone").look[0], stop("Moonflowers and old stone").look[2])));
  const last = TOUR.at(-1); assert.ok(Math.abs(last.to[0] - ARRIVAL.spawn[0]) < 1 && last.to[2] < ARRIVAL.spawn[1] + 4, "it ends on the arrival road, where you stand");
});
test("a first arrival sees the Green and the way beyond, the full tour every district too", () => {
  assert.deepEqual(FIRST_TOUR, TOUR.filter((s) => s.first)); assert.ok(FIRST_TOUR.length >= 6 && FIRST_TOUR.length <= 8); assert.equal(FIRST_TOUR[0], TOUR[0]); assert.equal(FIRST_TOUR.at(-1), TOUR.at(-1));
  assert.ok(FIRST_TOUR.every((s) => !s.district)); assert.equal(TOUR.filter((s) => s.district).length, DISTRICTS.length - 1); assert.equal(new Set(TOUR.map(tourVoiceText)).size, TOUR.length);
});
