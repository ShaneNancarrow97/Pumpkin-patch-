import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HAYRIDE_SCARES } from "../src/content/hayride.js";
import { freshHayride } from "../src/rules/hayride.js";
import { EVERYTHING, HALFWAY, OPENING_NIGHT, billKey, billOf, setsFor } from "../src/ride/ride-bill.js";
import { createLane } from "../src/ride/ride-lane.js";
import { createRideStage, castOff, BREAKDOWN, SEATED } from "../src/ride/ride-stage.js";
import { CHAPTERS, chaptersFor, driver } from "../src/ride/ride-player.js";
import { rideModels, readPack } from "../src/ride/ride-pack.js";
import { HOME, SCENES } from "../src/ride/ride-scenes.js";
import { LOST } from "../src/ride/ride-fog.js";

const ALL = HAYRIDE_SCARES.map((p) => p.id), lane = createLane(2), farm = (h) => ({ hayride: { ...freshHayride(), ...h } });
// every way the ride can be put together that makes a difference to where things stand
const nights = []; for (const level of [0, 1, 2]) for (const granny of [false, true]) for (const man of [false, true]) for (const gentle of [false, true]) nights.push({ bill: { level, tier: level + 1, scares: [granny && "grannys-last-light", man && "hollow-man"].filter(Boolean) }, gentle });
const said = ({ bill, gentle }) => `${billKey(bill)}${gentle ? ", gently" : ""}`;

test("what is on tonight is what the farm has bought, switched on, and is big enough for", () => {
  assert.deepEqual(billOf(farm({})), OPENING_NIGHT); assert.deepEqual(billOf(farm({ tier: 3, routeLevel: 2, haunts: { owned: ALL, active: ALL } })), EVERYTHING); assert.deepEqual(billOf(farm({ tier: 2, routeLevel: 1, haunts: { owned: ALL, active: ALL } })), HALFWAY);
  assert.deepEqual(billOf(farm({ tier: 3, haunts: { owned: ["hollow-man", "spider-drop"], active: ["spider-drop", "bus-breakout"] } })).scares, ["spider-drop"], "bought and switched on, both");
  assert.deepEqual(billOf(farm({ tier: 1, haunts: { owned: ALL, active: ALL } })).scares, HAYRIDE_SCARES.filter((p) => p.tier === 1).map((p) => p.id));
  for (const odd of [undefined, {}, { hayride: {} }, { hayride: { tier: 9, routeLevel: -4, haunts: null } }, { hayride: { tier: "3", routeLevel: 1.5 } }]) { const b = billOf(odd); assert.ok(b.level >= 0 && b.level <= 2 && b.tier >= 1 && b.tier <= 3 && Array.isArray(b.scares)); }
  const keys = new Set([EVERYTHING, HALFWAY, OPENING_NIGHT, { ...OPENING_NIGHT, tier: 2 }, { ...OPENING_NIGHT, level: 1 }, { ...OPENING_NIGHT, scares: ["hollow-man"] }].map(billKey)); assert.equal(keys.size, 6, "every change is a different ride"); assert.equal(billKey({ ...EVERYTHING, scares: [...ALL].reverse() }), billKey(EVERYTHING));
});

test("every purchase puts something up, and only the frightening ones stay away from a gentle ride", () => {
  const basic = ["gate", "scarecrows", "spiders", "bride", "pursuit", "bus"]; assert.deepEqual(setsFor(OPENING_NIGHT), basic); assert.deepEqual(setsFor(OPENING_NIGHT, true), basic);
  assert.ok(setsFor({ ...OPENING_NIGHT, level: 1 }).includes("graveyard")); for (const id of ["graveyard", "taken", "thicket"]) assert.ok(setsFor({ ...OPENING_NIGHT, level: 2 }).includes(id), id); assert.ok(setsFor({ ...OPENING_NIGHT, scares: ["grannys-last-light"] }).includes("granny")); assert.ok(setsFor({ ...OPENING_NIGHT, scares: ["hollow-man"] }).includes("clearing"));
  assert.deepEqual(setsFor(EVERYTHING), CHAPTERS.map((c) => c.id), "and with everything bought there is every scene"); assert.deepEqual(setsFor(EVERYTHING, true), CHAPTERS.map((c) => c.id).filter((id) => id !== "clearing" && id !== "taken"));
  for (const n of nights) assert.deepEqual(chaptersFor(n.bill, n.gentle).map((c) => c.id), setsFor(n.bill, n.gentle), said(n));
});

test("whatever has been bought stands in its own place, in order, and clear of the others", () => {
  const own = new Map(castOff(lane).map((p) => [p.id, p.at])); assert.ok(!own.has("fog"), "with everything built there is no empty lane to hide");
  for (const n of nights) { const places = castOff(lane, { sets: setsFor(n.bill, n.gentle) }), real = places.filter((p) => p.id !== "fog"); assert.equal(places[0].id, "gate"); assert.deepEqual(real.map((p) => p.id), setsFor(n.bill, n.gentle));
    for (const p of real) assert.equal(p.at, own.get(p.id), `${said(n)}: ${p.id} has moved`); for (let i = 1; i < places.length; i++) assert.ok(places[i].at > places[i - 1].at, said(n));
    const end = real.find((p) => p.id === "clearing"); if (end) assert.equal(end.stop, BREAKDOWN); }
});

test("nobody is driven through a long stretch with nothing on it: there is fog, and then it is behind them", () => {
  const seat = lane.length + castOff(lane)[0].at + HOME.stand - SEATED;
  for (const n of nights) { const places = castOff(lane, { sets: setsFor(n.bill, n.gentle) }); let empty = 0, at = places[0].at + SCENES.gate.to;
    for (const p of [...places.slice(1), null]) { const from = p ? p.at + SCENES[p.id].from : seat - 16; empty = Math.max(empty, from - at); if (p) at = Math.max(at, p.at + SCENES[p.id].to + (p.leap ?? 0)); if (p?.leap) { const next = places[places.indexOf(p) + 1]; assert.ok(p.leap > 8, "worth the fog"); assert.ok(p.at + p.leap + SCENES.fog.to <= (next ? next.at + SCENES[next.id].from : seat - 16) + 1e-6, `${said(n)}: set down in the middle of something`); } }
    assert.ok(empty <= 40, `${said(n)}: ${empty.toFixed(0)} m of nothing`); }
});

test("in the fog the wagon is set down further on while your eyes are shut, and whoever was beside you is themselves again", () => {
  const models = rideModels(readPack(new Uint8Array(readFileSync(new URL("../assets/hayride/ride-models.pack", import.meta.url))))), blank = () => ({ name: "blank", map: { value: null }, relief: { value: null }, ready: true });
  for (const gentle of [false, true]) { const stage = createRideStage({ models, pictures: { surface: blank, ready: async () => {}, dispose() {} }, show: OPENING_NIGHT, gentle }); for (const [name, make] of stage.steps()) if (["players", "gate", "fog"].includes(name)) make(); const place = stage.places.find((p) => p.id === "fog"), drive = driver(stage.places, stage.lane.length, stage.lane.bend);
    drive.put(place.at - 9 + SEATED); let t = 0, leaps = 0, thick = 0, wrong = 0, asked = 0; const heard = [];
    while (t < 120 && !(drive.arrived > 1)) { const was = drive.along; drive.tick(1 / 30, stage.crawl, stage.leap); t += 1 / 30; const by = drive.along - was; if (by > 5) { leaps++; assert.ok(Math.abs(by - place.leap) < .2, `set down ${by.toFixed(1)} m on`); assert.ok(stage.nerves.open < .02, "and it could be seen"); assert.ok(stage.mood.fog > 4); } stage.tick(1 / 30, { along: drive.along, stall: drive.stall, stalled: drive.stalled }); assert.ok(stage.speed < 4, "nobody is thrown about by it");
      thick = Math.max(thick, stage.mood.fog); const mate = stage.cues.scenes.get("fog").mate; if (mate.wrong) { wrong += 1 / 30; const face = stage.wagon.worldToLocal(mate.face); assert.ok(Math.hypot(face.x + .62, face.z - 1.34) < 1.1, "their face is on the wagon with you"); } for (const h of stage.heard()) if (!h.stop) { heard.push(h.name); if (h.name.startsWith("help-me")) asked++; } }
    assert.equal(leaps, 1); assert.ok(drive.arrived !== null, "and gets home"); assert.ok(thick > 25); assert.equal(stage.mood.fog, 1, "the fog is gone"); assert.equal(stage.crawl, null); assert.equal(stage.cues.scenes.get("fog").mate.wrong, null); assert.equal(asked, gentle ? 0 : 2); assert.equal(wrong > 1, !gentle); assert.equal(heard.some((h) => h === "shriek"), !gentle); }
  const at = ["thick", "lamp", "call", "side", "eyes", "turn", "mouth", "lunge", "dark", "leap", "light", "hear", "clear"].map((k) => LOST[k]); for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1]);
});
