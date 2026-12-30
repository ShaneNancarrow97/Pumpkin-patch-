import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createRideStage, SEATED } from "../src/ride/ride-stage.js";
import { driver } from "../src/ride/ride-player.js";
import { rideModels, readPack } from "../src/ride/ride-pack.js";
import { TO } from "../src/ride/ride-bore.js";
import { BENT, FOLDED, JOINTS, KNEE, RAISE, REACH, ROLL, SWING, createLegs, highest, joints, stance } from "../src/ride/ride-legs.js";

// A spider's leg can do what a spider's leg can do, and nothing else. First the joints by themselves, and then every leg of the ride, for as long as you are in the tunnel.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), read = (name) => new Uint8Array(readFileSync(new URL(`../assets/hayride/${name}`, import.meta.url))), models = rideModels(readPack(read("ride-models.pack")));
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const within = (pose, pair) => pose.swing >= SWING[pair][0] - 1e-6 && pose.swing <= SWING[pair][1] + 1e-6 && pose.raise >= RAISE[0] - 1e-6 && pose.raise <= RAISE[1] + 1e-6 && Math.abs(pose.roll) <= ROLL + 1e-6 && pose.bend >= KNEE[0] - 1e-6 && pose.bend <= KNEE[1] + 1e-6;
const far = (J, a, b) => Math.hypot(...[0, 1, 2].map((i) => (b < 0 ? 0 : J[b * 3 + i]) - (a < 0 ? 0 : J[a * 3 + i])));

test("whatever is asked of a leg, its joints stay within what a living one's can do", () => {
  const r = dice(1); for (let i = 0; i < 60000; i++) {
    const pair = i % 4, reach = r() < .2 ? 3 * r() : .2 + .85 * r(), turn = r() * Math.PI * 2, rise = Math.asin(2 * r() - 1), knee = r() < .5 ? null : [r() - .5, r() - .5, r() - .5], after = r() < .5 ? -9 : -1 + 4 * r(), f = reach * Math.cos(rise) * Math.cos(turn), o = reach * Math.cos(rise) * Math.sin(turn), v = reach * Math.sin(rise), pose = stance(pair, f, o, v, knee, after);
    assert.ok(within(pose, pair), `pair ${pair}, asked for ${[f, o, v].map((x) => x.toFixed(2))}: ${JSON.stringify(pose)}`); assert.ok(Number.isFinite(pose.f + pose.o + pose.v + pose.missed)); assert.ok(pose.swing >= Math.min(after, SWING[pair][1]) - 1e-6, "it crossed the leg before it");
  }
});

test("a leg never gets longer or shorter, folds one way only, and its foot is where its joints put it", () => {
  const r = dice(2), J = new Float64Array(12); for (let k = 1; k < 4; k++) assert.ok(BENT[k] > BENT[k - 1], "every joint folds the same way, under it");
  for (let i = 0; i < 20000; i++) {
    const pair = i % 4, pose = stance(pair, 2 * r() - 1, 2 * r() - 1, 2 * r() - 1, r() < .5 ? null : [r() - .5, r() - .5, r() - .5]); joints(pose, J); for (let k = 0; k < 4; k++) assert.ok(Math.abs(far(J, k - 1, k) - JOINTS[k]) < 1e-9, `part ${k} is ${far(J, k - 1, k)} long`);
    assert.ok(Math.hypot(J[9] - pose.f, J[10] - pose.o, J[11] - pose.v) < 2e-4, "the foot is somewhere else"); const d = Math.hypot(J[9], J[10], J[11]); assert.ok(d > FOLDED - 1e-4 && d < REACH + 1e-4);
    // every hinge turns the next part of the leg the same way, away from the outside of the knee, by no more than a knee goes
    const cs = Math.cos(pose.swing), ss = Math.sin(pose.swing), cr = Math.cos(pose.raise), sr = Math.sin(pose.raise), cq = Math.cos(pose.roll), sq = Math.sin(pose.roll), hinge = V(cr * cs, cr * ss, sr).cross(V(-sr * cs * cq - ss * sq, -sr * ss * cq + cs * sq, cr * cq)), part = (k) => V(...[0, 1, 2].map((i) => (J[k * 3 + i] - (k ? J[k * 3 - 3 + i] : 0)) / JOINTS[k]));
    for (let k = 1; k < 4; k++) { const from = part(k - 1), to = part(k), turn = Math.atan2(-V().crossVectors(from, to).dot(hinge), from.dot(to)); assert.ok(turn > 0 && turn <= KNEE[1] + 1e-6, `hinge ${k} is bent ${turn.toFixed(2)}`); assert.ok(Math.abs(from.dot(hinge)) < 1e-9 && Math.abs(to.dot(hinge)) < 1e-9, "a hinge does not twist"); }
  }
});

test("where a living spider could put its foot, it does", () => {
  const r = dice(3), J = new Float64Array(12); let missed = 0, stood = 0; for (let i = 0; i < 20000; i++) {
    const pair = i % 4, [lo, hi] = SWING[pair], real = { swing: lo + (hi - lo) * r(), raise: RAISE[0] + (RAISE[1] - RAISE[0]) * r(), roll: 0, bend: KNEE[0] + (KNEE[1] - KNEE[0]) * r() }; joints(real, J); if (J[9] * Math.cos(real.swing) + J[10] * Math.sin(real.swing) < .02) continue; stood++; const pose = stance(pair, J[9], J[10], J[11]); if (pose.missed > .004) missed++; // (not those with its foot under its own belly)
  } assert.ok(stood > 14000 && missed < stood * .003, `${missed} of ${stood} places it can stand were missed`);
  for (let q = FOLDED + .02; q < REACH; q += .03) { const v = highest(q) * q * .999, out = Math.sqrt(q * q - v * v), pose = stance(1, out * Math.cos(.8), out * Math.sin(.8), v); assert.ok(pose.missed < .01, `${q.toFixed(2)} off, as high as it goes: missed by ${pose.missed.toFixed(3)}`); }
});

test("what the card draws is what the joints say", () => {
  const legs = createLegs({ models, material: new THREE.MeshBasicMaterial() }), r = dice(4), M = new THREE.Matrix4(), foot = V(), hip = V(0, 0, 0); legs.begin(V(0, 0, 0)); const spots = [];
  for (let i = 0; i < 20; i++) { const f = V(r() - .5, r() - .5, r() - .5).normalize(), u = V(r() - .5, r() - .5, r() - .5).addScaledVector(f, 0); u.addScaledVector(f, -u.dot(f)).normalize(); const x = V().crossVectors(u, f), side = i % 2 ? 1 : -1, long = .4 + r(); legs.put({ f, u, x }, i % 4, side, hip.set(r(), r(), r()).multiplyScalar(.3), V(r(), r(), r()).multiplyScalar(1.4).subScalar(.7), long); spots.push({ foot: legs.foot.clone(), hip: hip.clone(), long, side }); }
  legs.end(); const near = legs.group.children.find((m) => m.name === "legs near"), a = near.geometry.getAttribute("joints"); assert.equal(near.count, 20);
  spots.forEach((s, i) => { near.getMatrixAt(i, M); let y = 0, z = 0; for (let k = 0; k < 4; k++) { const turn = a.getComponent(i, k); y += JOINTS[k] * Math.sin(turn); z += JOINTS[k] * Math.cos(turn); } foot.set(0, y, z).applyMatrix4(M); assert.ok(foot.distanceTo(s.foot) < 1e-4, `leg ${i}: drawn ${foot.distanceTo(s.foot).toFixed(4)} m off`); assert.ok(M.determinant() > 0, "it is not a mirror image"); const e = M.elements; for (const c of [0, 4, 8]) assert.ok(Math.abs(Math.hypot(e[c], e[c + 1], e[c + 2]) - s.long) < 1e-4, "nor pulled out of shape"); });
  legs.dispose();
});

// The ride as it is played, without its picture. Every leg that is asked for is looked at, drawn or not.
const ride = (show, seconds) => {
  const blank = () => ({ name: "blank", map: { value: null }, relief: { value: null }, ready: true }), stage = createRideStage({ models, pictures: { surface: blank, ready: async () => {}, dispose() {} }, ...show }); for (const [name, make] of stage.steps()) if (["players", "spiders"].includes(name)) make();
  const place = stage.places.find((p) => p.id === "spiders"), drive = driver(stage.places, stage.lane.length, stage.lane.bend), { dens, bore } = stage.sets.get("spiders"), owner = new Map(dens.dens.map((d) => [d.hole, d])); drive.put(place.at - 13 + SEATED); stage.time = 0; for (let i = 0; i < 20; i++) stage.tick(1 / 30, { along: drive.along - .8 * (20 - i) / 30 }); stage.heard();
  const J = new Float64Array(12), P = V(), Q = V(), F = V(), A = V(), B = V(), at = { s: 0, a: 0 }, deep = (d, p) => { bore.wall(p, d.s, at); bore.point(at.s, at.a, 0, Q); return Q.sub(p).dot(bore.facing(at.s, at.a, F)); }, seen = { legs: 0, wrong: [], out: 0, through: 0, worst: 0, where: "", crossed: 0, most: 0, jumped: [], big: 0, bigIn: 0, bigWorst: 0, bigWhere: "" }, last = {}, each = new Map(), before = new WeakMap(), shaft = dens.named.shaft; let time = 0, frame = 0;
  stage.legs.heed = ({ body, pair, side, hip, long, hole, pose }) => {
    seen.legs++; if (!within(pose, pair)) seen.wrong.push(`${time.toFixed(2)} s, pair ${pair}: ${JSON.stringify(pose)}`); const key = hole ?? body, was = last[side]; if (was && was.key === key && was.pair < pair && was.time === time && pose.swing < Math.min(was.swing, SWING[pair][1]) - 1e-6) seen.crossed++; last[side] = { key, pair, swing: pose.swing, time }; joints(pose, J);
    // a knee, an ankle or a toe that is somewhere else all at once, although its foot is not
    if (!before.has(key)) before.set(key, {}); { const mine = before.get(key), of = mine[pair * 2 + (side > 0)] ??= { J: new Float64Array(12), frame: -9 }, moved = (k) => Math.hypot(J[k] - of.J[k], J[k + 1] - of.J[k + 1], J[k + 2] - of.J[k + 2]); if (of.frame === frame - 1) { const by = Math.max(moved(0), moved(3), moved(6)) - 1.6 * moved(9); if (by > .25) seen.jumped.push(`${time.toFixed(2)} s, pair ${pair} ${side > 0 ? "left" : "right"}: ${by.toFixed(2)}`); } of.J.set(J); of.frame = frame; }
    // the great one, in its shaft, under it, and after you as far as the way out
    if (!hole && long > 1.5 && drive.stall !== null) { seen.big++; let worst = 0; for (let k = -1; k < 4; k++) { B.copy(hip); if (k >= 0) B.addScaledVector(body.f, J[k * 3] * long).addScaledVector(body.x, J[k * 3 + 1] * side * long).addScaledVector(body.u, J[k * 3 + 2] * long); if (k >= 0) for (const u of [.5, 1]) { P.lerpVectors(A, B, u); const off = Math.hypot(P.x - shaft.c.x, P.z - shaft.c.z) - shaft.R; if (off > 0 && P.y < shaft.c.y + 1.72) { const q = bore.find(P, 2); if (q.s < TO) worst = Math.max(worst, Math.min(off, deep(q, P))); } } A.copy(B); } if (worst > .05) seen.bigIn++; if (worst > seen.bigWorst) { seen.bigWorst = worst; seen.bigWhere = `${time.toFixed(2)} s, pair ${pair} ${side > 0 ? "left" : "right"}`; } }
    if (!hole) return; each.set(hole, (each.get(hole) ?? 0) + 1); const d = owner.get(hole); seen.out++; A.copy(hip); let was2 = deep(d, A), worst = 0;
    for (let k = 0; k < 3; k++) { B.copy(hip).addScaledVector(body.f, J[k * 3] * long).addScaledVector(body.x, J[k * 3 + 1] * side * long).addScaledVector(body.u, J[k * 3 + 2] * long); const now = deep(d, B); if ((now > 0) !== (was2 > 0) && Math.max(Math.abs(now), Math.abs(was2)) > .012) { P.lerpVectors(A, B, was2 / (was2 - now)).sub(d.c); const h = P.dot(d.n); worst = Math.max(worst, P.addScaledVector(d.n, -h).length() - d.R); } was2 = now; A.copy(B); }
    if (worst > .02) seen.through++; if (worst > seen.worst) { seen.worst = worst; seen.where = `${time.toFixed(2)} s, ${d.id ?? `hole ${d.i}`}, pair ${pair}`; }
  };
  while (time < seconds) { drive.tick(1 / 24, stage.crawl, stage.leap); time += 1 / 24; frame++; each.clear(); stage.tick(1 / 24, { along: drive.along, stall: drive.stall, stalled: drive.stalled }); stage.heard(); for (const n of each.values()) seen.most = Math.max(seen.most, n); } return { ...seen, stage };
};
for (const [name, show, seconds] of [["as the farm's best", {}, 66], ["as it first opens", { show: { tier: 1, scares: [] } }, 52], ["and for the gentle", { gentle: true }, 44]]) test(`every leg in the spider tunnel, ${name}, moves as a leg can and comes out by the mouth of its hole`, () => {
  const seen = ride(show, seconds); assert.ok(seen.legs > 150000, `${seen.legs} legs were looked at`); assert.deepEqual(seen.wrong.slice(0, 3), [], `${seen.wrong.length} legs against nature`); assert.ok(seen.crossed < seen.legs * 1e-4, `${seen.crossed} times a leg crossed the one before it`); assert.equal(seen.most, 6, "every spider puts out six legs and holds on with two");
  assert.ok(seen.worst < .12, `a leg went through the brick ${seen.worst.toFixed(3)} m beside its hole: ${seen.where}`); assert.ok(seen.through < seen.out * .002, `${seen.through} of ${seen.out} legs went through the brick`);
  assert.deepEqual(seen.jumped, [], "no joint jumps"); if (seen.big) { assert.ok(seen.bigWorst < .22, `the great one has a leg ${seen.bigWorst.toFixed(2)} m in the brick: ${seen.bigWhere}`); assert.ok(seen.bigIn < seen.big * .06, `${seen.bigIn} of ${seen.big} of its legs in the brick`); } else assert.ok(show.show || show.gentle, "the great one came");
});
