import test from "node:test";
import assert from "node:assert/strict";
import { SEANCE, STAYS, ASKED, LEAVES } from "../src/hollow/hollow-parlour.js";
import { UNSEEN } from "../src/ride/ride-screen.js";
import { house, putDown, walkOn } from "./support/walk-the-house.mjs";

const SHOW = { tier: 3, scares: [] }, WHO = ["lodger", "convict", "granny", "clown", "bride"];
const flat = (stage, set) => ({ chairs: set.chairs.map((c) => [...c.mesh.position.toArray(), c.mesh.rotation.y]), heart: set.heart.position.toArray(), bell: [...set.bell.position.toArray(), set.bell.rotation.x, set.bell.rotation.z], glass: set.mirror.g.rotation.x, hands: stage.wardrobe.scan("hands").uniforms.uTint.value.toArray() });
const as = (a) => [a.mesh.visible, a.mesh.layers.mask, a.bare || 0, !!a.look.square];
const near = (a, b, what) => { const x = JSON.stringify(a, (k, v) => (typeof v === "number" ? Math.round(v * 1e3) / 1e3 + 0 : v)), y = JSON.stringify(b, (k, v) => (typeof v === "number" ? Math.round(v * 1e3) / 1e3 + 0 : v)); assert.equal(x, y, what); };

// The rule of the room: the glass shows who is there. In the room itself there is nobody, but for the one moment when there is.
function sit(gentle) {
  const stage = house({ show: SHOW, gentle }), way = putDown(stage, "parlour", -.6), set = stage.cues.scenes.get("parlour").set, place = stage.places.find((p) => p.id === "parlour"), next = stage.places[stage.places.indexOf(place) + 1];
  const guests = WHO.map((w) => stage.actors.get(`${w}parlour guest`)), butler = stage.actors.get("butlerparlour"), before = flat(stage, set), dressed = [...guests, butler].map(as), heard = new Map(), stood = []; let most = 0, flesh = 0;
  walkOn(stage, way, { most: 130, done: (s) => s.along > next.at + 3, each(s, said, t) {
    for (const h of said) if (!heard.has(h.name)) heard.set(h.name, t);
    const here = [...guests, butler].filter((a) => a.mesh.visible); if (s.along - place.at < 6.5) { most = Math.max(most, here.filter((a) => a.mesh.layers.isEnabled(UNSEEN)).length); const real = here.filter((a) => a.mesh.layers.isEnabled(0)).length; flesh = Math.max(flesh, real); if (real) stood.push(t); }
  } });
  return { stage, set, guests, butler, before, dressed, heard, stood, most, flesh };
}

test("the seance: they are in the glass, then they are in the room, and then the room is as it was", () => {
  const { stage, set, guests, butler, before, dressed, heard, stood, most, flesh } = sit(false);
  assert.equal(most, 6, "all of them, and he who serves, in the glass"); assert.equal(flesh, 5, "and five of them in the room");
  const long = stood.at(-1) - stood[0]; assert.ok(long > SEANCE.gone - SEANCE.there - .3 && long < 2.5, `in the room for ${long.toFixed(2)} s`);
  for (const n of ["the-mirror-m", "butler-seat", "anybody-m", "letter-s-m", "letters-stay-m", "butler-staying", "still-sitting-m", "palms", "help-me-f"]) assert.ok(heard.has(n), n);
  assert.ok(heard.get("palms") > heard.get("still-sitting-m") && heard.get("butler-staying") < stood[0]);
  near(flat(stage, set), before, "everything where it was");
  assert.deepEqual([...guests, butler].map(as), dressed, "and they are as they were");
  assert.ok(!stage.lean); assert.equal(stage.power.torch, 1); assert.ok(!stage.screens.some((c) => c.name === "the great mirror" && c.on));
});

test("the gentle house gives a tea party: nobody leaves the glass, and nobody screams", () => {
  const { stage, set, before, heard, most, flesh } = sit(true);
  assert.equal(most, 6); assert.equal(flesh, 0); near(flat(stage, set), before, "everything where it was"); assert.ok(!stage.lean);
  assert.ok(heard.has("giggle") && ![...heard.keys()].some((n) => /scream|shriek|palms|growl|help-me/.test(n)));
});

test("one thing at a time: the moments of the parlour are in their order", () => {
  const all = (o) => Object.values(o).flat(), up = (list) => list.every((v, i) => !i || v >= list[i - 1]);
  assert.ok(up(SEANCE.letters) && up(SEANCE.out) && SEANCE.out.at(-1) < SEANCE.torch && SEANCE.blow < SEANCE.there && SEANCE.scream - SEANCE.there > .3 && SEANCE.gone < SEANCE.back);
  assert.ok(up(STAYS.out) && up(STAYS.hits) && STAYS.out.at(-1) < STAYS.hits[0] && STAYS.gloves < STAYS.back && STAYS.back < STAYS.gone && Math.max(...all(STAYS)) === STAYS.go); assert.ok(ASKED < LEAVES);
});
