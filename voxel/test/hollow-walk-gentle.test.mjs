import test from "node:test";
import assert from "node:assert/strict";
import { EVERYTHING } from "../src/hollow/hollow-bill.js";
import { LIBRARY, house, putDown, unpacked, walkOn } from "./support/walk-the-house.mjs";

test("gently: nobody is taken, nobody screams, and it is never wholly dark", () => {
  const stage = house({ show: EVERYTHING, gentle: true, who: "shane" }), mate = stage.cues.company.mate, ready = unpacked(stage), way = putDown(stage, "porch", 0);
  const late = new Set(), unknown = new Set(), loud = new Set(), seen = new Set(); let alone = false;
  const t = walkOn(stage, way, { done: () => (way.arrived ?? 0) >= 1, each(s, heard) {
    seen.add(s.here.id); alone ||= mate.away; const names = [...heard.map((h) => h.name), ...s.cues.beds.keys()].filter((n) => n !== "breath"), kept = ready(way.along);
    for (const n of names) { if (!LIBRARY.index[n]) unknown.add(n); else if (!kept.has(n)) late.add(`${n} in ${s.here.id}`); if (/scream|shriek|growl/.test(n)) loud.add(n); }
  } });
  assert.ok(way.arrived, `still inside after ${t.toFixed(0)} s, in ${stage.here.id}`); assert.deepEqual([...seen], stage.places.map((p) => p.id));
  assert.deepEqual([...unknown], []); assert.deepEqual([...late], []); assert.deepEqual([...loud], []); assert.equal(alone, false); assert.equal(stage.power.torch, 1);
});
