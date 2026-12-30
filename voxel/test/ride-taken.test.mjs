import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createLane } from "../src/ride/ride-lane.js";
import { castOff } from "../src/ride/ride-stage.js";
import { EVERYTHING, setsFor } from "../src/ride/ride-bill.js";
import { createNerves } from "../src/ride/ride-nerves.js";
import { TAKEN, belowTheWaist } from "../src/ride/ride-taken.js";

test("you are taken once, between the bus and the graveyard, and never on a gentle ride", () => {
  const places = castOff(createLane(2)), id = places.map((p) => p.id), i = id.indexOf("taken");
  assert.equal(id.filter((n) => n === "taken").length, 1); assert.equal(id[i - 1], "bus"); assert.equal(id[i + 1], "graveyard");
  assert.ok(places[i].at - places[i - 1].at > 28 && places[i + 1].at - places[i].at > 28, "each scene has the lane to itself");
  assert.ok(!setsFor(EVERYTHING, true).includes("taken")); for (const level of [0, 1]) assert.ok(!setsFor({ ...EVERYTHING, level }).includes("taken"), "only on the longest way round");
});

test("everything happens in order, and you are back on the wagon", () => {
  const at = Object.values(TAKEN); for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], Object.keys(TAKEN)[i]);
  assert.ok(TAKEN.seat - TAKEN.off < 20, "not so long that it stops being frightening");
});

test("eyes held wide do not close for a fright, but can still be shut", () => {
  const n = createNerves({ seed: 3 }); n.wide(5); n.startle(1); let least = 1; for (let i = 0; i < 90; i++) { n.tick(1 / 60, 1); least = Math.min(least, n.open); } assert.equal(least, 1);
  n.shut(.2); n.tick(1 / 60, 1); assert.ok(n.open < .1);
  const m = createNerves({ seed: 3 }); m.startle(1); least = 1; for (let i = 0; i < 90; i++) { m.tick(1 / 60, 1); least = Math.min(least, m.open); } assert.ok(least < .1);
});

test("your own body is only what is below the waist, with nothing above to look into", () => {
  const g = new THREE.BufferGeometry(), y = [0, .5, 1, 1.1, 1.5, 1.6], P = [], J = [], W = []; for (const h of y) for (const x of [-.2, .2]) { P.push(x, h, .1); J.push(h > 1.4 ? 2 : h > .9 ? 1 : 0, 0, 0, 0); W.push(1, 0, 0, 0); }
  const I = []; for (let i = 0; i < y.length - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(J, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I);
  const cut = belowTheWaist(g, [["thigh_l"], ["pelvis"], ["head"]], .95), seen = [...cut.index.array], at = cut.attributes.position; assert.ok(seen.length > 0 && seen.length < I.length); for (const i of seen) assert.ok(at.getY(i) <= 1.03, `${at.getY(i)}`);
  assert.equal(g.attributes.position.getY(10), Math.fround(1.6), "the figure it came from is left alone");
});
