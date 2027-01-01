import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as THREE from "three";
import { createLane } from "../src/ride/ride-lane.js";
import { castOff } from "../src/ride/ride-stage.js";
import { driver } from "../src/ride/ride-player.js";
import { EVERYTHING, setsFor } from "../src/ride/ride-bill.js";
import { rideModels, readPack } from "../src/ride/ride-pack.js";
import { createLegs } from "../src/ride/ride-legs.js";
import { FROM, TO, ROUND, createBore } from "../src/ride/ride-bore.js";
import { CHOSEN, RIM, WAY, createDens, emerging, scatterDens } from "../src/ride/ride-dens.js";
import { createSpider } from "../src/ride/ride-spider.js";
import { GREAT, LAIR, caughtFor } from "../src/ride/ride-tunnel.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), read = (name) => readFileSync(new URL(`../assets/hayride/${name}`, import.meta.url));
const models = rideModels(readPack(new Uint8Array(read("ride-models.pack")))), lane = createLane(2), at = castOff(lane).find((p) => p.id === "spiders").at, bore = createBore(lane, at);
// The legs themselves, with a list of what was asked of them. What a leg can do is in ride-legs.test.mjs.
const counted = () => { const legs = createLegs({ models, material: new THREE.MeshBasicMaterial() }); legs.list = []; legs.heed = ({ hip, foot, long, pose, pair, side }) => legs.list.push({ hip: hip.clone(), foot: foot.clone(), long, pair, side, missed: pose.missed }); legs.begin(V()); return legs; };

test("the tunnel's wall is where it says it is, faces inwards, and can be found again", () => {
  const P = V(), N = V(), mid = V(); for (let s = FROM + .3; s < TO - .2; s += .77) for (let a = .3; a < ROUND - .2; a += .61) {
    bore.point(s, a, 0, P); bore.facing(s, a, N); assert.ok(Math.abs(N.length() - 1) < 1e-6); bore.inner(s, 0, 1.7, mid); assert.ok(mid.sub(P).dot(N) > 0, `it faces outwards at ${s.toFixed(1)}, ${a.toFixed(1)}`);
    const near = bore.wall(bore.point(s, a, .1), s), back = bore.point(near.s, near.a); assert.ok(back.distanceTo(P) < .22, `lost by ${back.distanceTo(P).toFixed(2)} m at ${s.toFixed(1)}, ${a.toFixed(1)}`);
  }
  for (const [s, x, y] of [[-6, .4, 1], [2.2, -.8, 2.9], [8, .2, 2]]) { const q = bore.find(bore.inner(s, x, y), s - 1); assert.ok(Math.abs(q.s - s) < .01 && Math.abs(q.x - x) < .01 && Math.abs(q.y - y) < .01); }
});

test("the holes are the same every time, do not run into one another, and every one with a part to play is there", () => {
  const a = scatterDens(bore), b = scatterDens(bore); assert.deepEqual(a.map((d) => [d.s, d.a, d.R]), b.map((d) => [d.s, d.a, d.R])); assert.ok(a.length > 130, `${a.length} holes`);
  for (const { id } of CHOSEN) assert.ok(a.some((d) => d.id === id), id); assert.equal(a.filter((d) => d.empty).length, 1);
  for (let i = 0; i < a.length; i++) { assert.ok(a[i].s > FROM && a[i].s < TO); for (let j = 0; j < i; j++) assert.ok(a[i].c.distanceTo(a[j].c) > a[i].R + a[j].R, `${i} and ${j} are one hole`); }
});

test("a foot on its way out moves without a jump: from the dark to the rim, twice along it, and over", () => {
  let was = { ...emerging(0) }; assert.ok(was.h < -.15 && was.r < .5 && was.over === 0, "it starts in the dark"); for (let e = .004; e <= 1; e += .004) { const now = emerging(e); assert.ok(Math.abs(now.r - was.r) < .03 && Math.abs(now.h - was.h) < .03 && now.over >= was.over && now.up >= was.up, `at ${e.toFixed(3)}`); was = { ...now }; }
  const touches = WAY.filter(([, , h], i) => i && i < WAY.length - 1 && h < 0); assert.equal(touches.length, 2, "it is under the edge once more before it goes over"); assert.ok(emerging(RIM * .99).over === 0 && emerging(RIM * .99).r < 1, "and stays inside its hole until then"); assert.ok(emerging(1).over === 1 && emerging(1).up === 1);
});

test("they come out one leg after another, are gone the moment your torch finds them, and no leg is ever longer than it is", () => {
  const legs = counted(), dens = createDens({ bore, legs }), { ear } = dens.named, eye = bore.inner(.1, .1, 2.3), torch = { at: eye.clone(), aim: V().copy(ear.c).sub(eye).normalize(), level: 1 }; let t = 0;
  const run = (seconds, light = null) => { for (let i = 0; i < seconds * 30; i++) { legs.list.length = 0; t += 1 / 30; dens.tick(1 / 30, t, { eye, torch: light }); } };
  run(1); assert.equal(legs.list.length, 0, "nothing is out before it is told"); dens.come(ear, { seconds: 1.2, gap: .1 }); run(.9); const some = legs.list.length; assert.ok(some > 0 && ear.feet.some((f) => f.e < 1), "not all at once"); run(3); assert.equal(legs.list.length, 6); assert.ok(ear.feet.every((f) => f.e === 1));
  for (const f of ear.feet) assert.ok(f.at.distanceTo(f.rest) < ear.long * .2, "its feet are where they belong");
  run(1.4, torch); assert.equal(legs.list.length, 0, "the light sent it in"); assert.ok(dens.said.some((o) => o.kind === "whip" && o.den === ear)); run(6); assert.equal(legs.list.length, 6, "and then it comes back"); ear.bold = 1; run(2, torch); assert.equal(legs.list.length, 6, "until it does not mind any more"); assert.ok(legs.list.every((l) => l.missed < .02), "and stands where it means to");
  // stretching for something out of reach is as long as the leg, and no longer
  ear.grab = { w: 1, at: () => bore.inner(-6, 0, 2) }; run(.4); for (const l of legs.list) assert.ok(l.foot.distanceTo(l.hip) <= l.long * 1.0001); dens.clear(); run(.4); assert.equal(legs.list.length, 0);
});

test("a spider keeps its feet on what it stands on, steps when it walks, and rides on what moves", () => {
  const legs = counted(), a = createSpider({ models, legs, material: new THREE.MeshBasicMaterial() }), tick = (n) => { for (let i = 0; i < n; i++) { legs.list.length = 0; a.tick(1 / 60, i / 60); } }; new THREE.Group().add(a.root); a.show(true); tick(2);
  assert.equal(legs.list.length, 8); const before = a.feet.map((f) => f.at.clone()); a.root.position.x += .02; tick(1); assert.ok(a.feet.every((f, i) => f.at.distanceTo(before[i]) < 1e-9), "a little way off, the feet stay put");
  let most = 0; for (let i = 0; i < 120; i++) { a.root.position.z += .01; tick(1); most = Math.max(most, a.feet.filter((f) => f.t < 1).length); } assert.ok(most > 0 && most <= 5, `${most} feet in the air together`); assert.ok(a.feet.every((f, i) => f.at.z > before[i].z + .8), "they came along");
  const ground = new THREE.Matrix4(); a.on = ground; tick(20); const held = a.feet.map((f) => f.at.clone()); ground.makeTranslation(0, 3, 0); a.root.position.y += 3; tick(1); assert.ok(a.feet.every((f, i) => Math.abs(f.at.y - held[i].y - 3) < 1e-6), "up it goes, feet and all"); a.dispose();
});

test("the card is told of no more legs than it has room for, and of none behind you", () => {
  const legs = createLegs({ models, material: new THREE.MeshBasicMaterial(), near: 4, mid: 3, far: 3 }); legs.begin(V(0, 1, 0), V(0, 0, -1)); const body = { f: V(0, 0, -1), u: V(0, 1, 0), x: V(-1, 0, 0) }; for (let i = 0; i < 14; i++) { const z = i < 6 ? -.9 : -2; legs.put(body, i % 4, i % 2 ? 1 : -1, V(i * .1 - .3, 1, z), V(i * .1 - .3, .4, z - .2), 1); } legs.put(body, 0, 1, V(0, 1, 5), V(0, .5, 5), 1); legs.end(); assert.equal(legs.count, 10); assert.equal(legs.near, 4); assert.equal(legs.lost, 4); legs.dispose();
});

test("how long the silk holds you follows what the farm has bought", () => {
  assert.equal(caughtFor(), LAIR.loose); assert.equal(caughtFor({ scares: [GREAT] }), LAIR.loose); assert.equal(caughtFor({ scares: [] }), LAIR.short); assert.equal(caughtFor({ scares: [GREAT], gentle: true }), LAIR.calm); assert.ok(LAIR.calm < LAIR.short && LAIR.short < LAIR.loose);
  const order = [LAIR.plea, LAIR.wakes, LAIR.grip, LAIR.haul, LAIR.ear, LAIR.light, LAIR.touch, LAIR.wave, LAIR.still, ...LAIR.knocks, LAIR.drum, ...LAIR.dark, LAIR.hide, LAIR.ask, LAIR.shade, LAIR.rim, ...LAIR.feet, LAIR.drip, LAIR.up, LAIR.jaws, LAIR.lunge, LAIR.loose]; for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], `${order[i]}`); assert.ok(LAIR.burst > LAIR.dark[4] && LAIR.short > LAIR.burst + 1);
});

test("the tractor is held in the tunnel for just that long, however much of the way round is built, and breaks down later as well", () => {
  for (const level of [0, 1, 2]) for (const caught of [LAIR.calm, LAIR.loose]) {
    const places = castOff(lane, { sets: setsFor({ ...EVERYTHING, level }), caught }), set = places.find((p) => p.id === "spiders"), drive = driver(places, lane.length, lane.bend); assert.equal(set.hold, caught); drive.put(-6.98, true); let still = 0, others = 0, t = 0;
    while (drive.arrived === null && t < 900) { const v = drive.tick(1 / 30); t += 1 / 30; if (v < 1e-6 && t > 2) { if (Math.abs(drive.along - set.stop) < .5) still += 1 / 30; else others += 1 / 30; } }
    assert.ok(drive.arrived !== null, `level ${level}: it got home`); assert.ok(Math.abs(still - caught) < 1.2, `level ${level}: held for ${still.toFixed(1)} s, not ${caught}`); assert.ok(others > 20, "and the breakdown is still to come");
  }
});

test("every sound that a scene calls for has been recorded", () => {
  const have = new Set(JSON.parse(read("ride-sounds.manifest.json")).sounds.map((s) => s.sound)), dir = new URL("../src/ride/", import.meta.url), missing = new Set(), need = (file, ...names) => { for (const n of names) if (!have.has(n)) missing.add(`${file}: ${n}`); }; let asked = 0;
  for (const file of readdirSync(dir)) { const text = readFileSync(new URL(file, dir), "utf8"); for (const [, how, first] of text.matchAll(/\bs(?:tage)?\.(say|bed|mine|partner)\(([^,)]*)/g)) if (first.startsWith("`")) { const line = /^`([a-z-]+)-\$\{stage\.voice\}`/.exec(first); if (line) { asked++; need(file, `${line[1]}-f`, `${line[1]}-m`); } } else for (const [, name] of first.matchAll(/"([a-z][a-z0-9-]*)"/g)) { asked++; if (how === "mine" || how === "partner") need(file, `${name}-f`, `${name}-m`); else need(file, name); } }
  assert.ok(asked > 200, `${asked} calls were found`); assert.deepEqual([...missing], []);
});
