import test from "node:test";
import assert from "node:assert/strict";
import { EVERYTHING } from "../src/hollow/hollow-bill.js";
import { LIBRARY, house, putDown, unpacked, walkOn } from "./support/walk-the-house.mjs";

test("the whole house is walked to the gate: everything is heard when it should be, and your friend comes home", () => {
  const stage = house({ show: EVERYTHING }), mate = stage.cues.company.mate, ready = unpacked(stage), way = putDown(stage, "porch", 0);
  const late = new Set(), unknown = new Set(), inWood = new Set(), seen = new Set(), away = new Set(); let broken = null, darkest = 1;
  const t = walkOn(stage, way, { done: () => (way.arrived ?? 0) >= 1, each(s, heard) {
    seen.add(s.here.id); const names = [...heard.map((h) => h.name), ...s.cues.beds.keys()].filter((n) => n !== "breath"), kept = ready(way.along);
    for (const n of names) if (!LIBRARY.index[n]) unknown.add(n); else if (!kept.has(n)) late.add(`${n} in ${s.here.id}`);
    for (const d of s.doors) if (!mate.away && !mate.puppet && Math.abs(d.at - mate.along) < .12 && d.open < .5 && d.phase !== "done") inWood.add(d.id);
    if (mate.away) { away.add(s.here.id); for (const h of heard) if (h.partner) broken ??= `${h.name}, from somebody who is not there`; }
    const e = s.camera.position; if (!Number.isFinite(e.x + e.y + e.z + s.camera.quaternion.w)) broken ??= `no place to stand in ${s.here.id}`;
    darkest = Math.min(darkest, s.power.torch);
  } });
  assert.ok(way.arrived, `still inside after ${t.toFixed(0)} s, in ${stage.here.id}`);
  assert.deepEqual([...seen], stage.places.map((p) => p.id), "every room, in its order");
  assert.deepEqual([...unknown], [], "sounds that do not exist"); assert.deepEqual([...late], [], "sounds that are not unpacked yet when they are wanted");
  assert.deepEqual([...inWood], [], "doors your friend has stood in"); assert.equal(broken, null);
  assert.deepEqual([...away], ["passage-4", "passage-5", "crypt"], "where you are alone (in the crypt once its lights are out: that was not your friend)"); assert.equal(mate.away, false);
  // whatever a scene has taken from you, it has given back
  assert.ok(darkest < .1); assert.equal(stage.power.torch, 1); assert.ok(!stage.lean || !stage.lean.weight);
});
