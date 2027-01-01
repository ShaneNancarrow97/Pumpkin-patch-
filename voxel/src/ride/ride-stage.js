import * as THREE from "three";
import { createTheatre } from "./ride-theatre.js";
import { createLane, buildGround, HAYRIDE_RIDE_HILL } from "./ride-lane.js";
import { plantWood, createScatter } from "./ride-wood.js";
import { buildWagon, buildTractor } from "./ride-wagon.js";
import * as SETS from "./ride-sets.js";
import { SCENES, STOPPED, HOME } from "./ride-scenes.js";
import { EVERYTHING, setsFor } from "./ride-bill.js";
import { caughtFor } from "./ride-tunnel.js";
import { createCues } from "./ride-cues.js";

// The hayride, as it is run: the wood, the wagon and you on it, the sets along
// the lane with their lights and smoke, and the players waiting behind them.
// It is told how far the tractor has come and how much time has gone by, and
// does the rest; it never looks at a clock of its own, so that a ride can be
// run again exactly, frame by frame, to film it. What it has in common with
// any other place you are frightened in is in ride-theatre.js.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// The wagon runs this far behind the tractor, and you sit this far behind that.
export const TOW = 3.8, SEATED = 5.12;
// Where there is a roof over you: the sets, and from and to where along them. It is how the sound knows.
const UNDER = [["gate", -1.2, 8.6], ["spiders", -10.6, 10.4]];

// Where the engine dies, on the way home: the tractor's own place.
export const BREAKDOWN = 273.75;
// Where each set stands on the lane. The lane is always the whole way round,
// for every set was built for the bend it stands in, and what has not been
// bought leaves its own place empty. `at` is for your own seat, `stop` for the
// tractor; `caught` is how many seconds the silk in the spider tunnel holds it.
// A long stretch with nothing on it is gone through in fog, and as soon as you
// cannot see a thing the wagon is set down further on (`leap`).
export function castOff(lane, { sets = setsFor(EVERYTHING), caught = 0 } = {}) {
  const L = lane.length, stop = Object.fromEntries(lane.profile.stops.map((p) => [p.id, p.at * L])), own = { gate: HAYRIDE_RIDE_HILL.from, granny: stop.scarecrows + 14.5, taken: stop.graveyard - 31, clearing: BREAKDOWN - SEATED }, list = sets.map((id) => ({ id, at: own[id] ?? stop[id] })).sort((a, b) => a.at - b.at);
  for (const p of list) if (p.id === "clearing") Object.assign(p, { stop: BREAKDOWN, hold: STOPPED.hold }); else if (p.id === "spiders" && caught > 0) Object.assign(p, { stop: p.at + SEATED + .1, hold: caught });
  const { from, to } = SCENES.fog, home = L + own.gate + HOME.stand - SEATED - 16, misty = []; list.forEach((p, i) => { const after = p.at + SCENES[p.id].to, next = list[i + 1], empty = (next ? next.at + SCENES[next.id].from : home) - after; if (empty > 40) misty.push({ id: "fog", at: after - from, leap: empty - (to - from) }); });
  return [...list, ...misty].sort((a, b) => a.at - b.at).map((p) => ({ ...p, frame: lane.on(p.at) }));
}

export function createRideStage({ models, pictures, level = 2, who = "natalie", seed = 5, gentle = false, show = null } = {}) {
  // what is on tonight (ride-bill.js): which of the routes, the attraction's tier, and which of the scares; everything, unless told otherwise
  show = { ...EVERYTHING, level, ...show }; show.scares ??= EVERYTHING.scares;
  const { api, run, sit, U } = createTheatre({ models, pictures, who, seed, gentle }), { wood, wardrobe, desk, body, camera, sets, legs } = api, lane = createLane(2), places = castOff(lane, { sets: setsFor(show, gentle), caught: caughtFor({ ...show, gentle }) });
  // the ground each set needs, before anything is planted
  const clear = []; for (const p of places) { const g = SETS.GROUNDS[p.id]; if (!g) continue; const f = p.frame, put = (x, z) => { if (g.winding) { const q = lane.on(p.at - z, x); return [q.x, q.z]; } return [f.x + f.rx * x - f.dx * z, f.z + f.rz * x - f.dz * z]; }; for (const [x, z, R, y] of g.flats) { const [wx, wz] = put(x, z); lane.flats.push({ x: wx, z: wz, r: R, y }); } for (const [x, z, R] of g.clear) { const [wx, wz] = put(x, z); clear.push([wx, wz, R]); } }
  const keep = (x, z) => { for (const [cx, cz, R] of clear) if (Math.hypot(x - cx, z - cz) < R) return R; return 0; };
  const ground = new THREE.Group(); ground.name = "ground"; wood.add(ground);
  const wagon = buildWagon((n) => wardrobe.of(n), models), tractor = buildTractor((n) => wardrobe.of(n)); wood.add(wagon, tractor); const bulb = desk.lamp({ always: true, colour: [1.1, .55, .187], flick: "candle", reach: 60, seed: 0 });
  let woods = null, floor = null; const { dispose } = api;
  Object.defineProperties(api, Object.getOwnPropertyDescriptors({
    lane, wagon, tractor, places, show, SEATED, crawl: null, leap: 0, strain: 0, spidersWalkOn: null,
    steps() {
      const list = []; const gm = wardrobe.ground();
      list.push(["ground", () => { for (const p of buildGround(lane, { covered: (x, z) => SETS.covered(lane, places, x, z) })) { const m = new THREE.Mesh(p.geometry, gm); m.userData.casts = false; ground.add(m); } }]);
      list.push(["trees", () => { const { trees, under } = plantWood(lane, (n) => models.of(n).reach, { keep }); woods = createScatter(models, trees, (n) => wardrobe.wood(n), { near: 9, far: 27, cap: 150 }); floor = createScatter(models, under, (n) => wardrobe.wood(n), { near: 5.5, far: 15, cap: 420 }); for (const m of floor.group.children) m.userData.casts = "near"; wood.add(woods.group, floor.group); }]);
      for (const p of places) if (SETS[p.id]) list.push([p.id, () => api.raise(p)]); list.push(["players", () => { api.cues = createCues(api, SCENES, { gentle }); for (const p of places) api.cues.open(p.id); }]); return list;
    },
    // How a set's own drawing lies on the ground there: what stands near the lane keeps to it where it bends, and everything stands on the earth.
    lie(p) {
      // where the lane turns a corner there is no straight set to bend: x is metres from the middle of the lane, and z metres along it
      if (SETS.GROUNDS[p.id]?.winding) { const f = p.frame; return { bend: (x) => x, under: (x, z) => { const q = lane.on(p.at - z, x); return lane.height(q.x, q.z); }, at: (v) => { const q = lane.on(p.at - v.z, v.x), dx = q.x - f.x, dz = q.z - f.z; return V(dx * f.rx + dz * f.rz, v.y + lane.height(q.x, q.z), -(dx * f.dx + dz * f.dz)); } }; }
      const f = p.frame, rows = []; for (let d = -17; d <= 17; d += .5) { const q = lane.on(p.at + d); rows.push([-((q.x - f.x) * f.dx + (q.z - f.z) * f.dz), (q.x - f.x) * f.rx + (q.z - f.z) * f.rz]); } rows.sort((a, b) => a[0] - b[0]);
      const off = (z) => { if (z <= rows[0][0]) return rows[0][1]; for (let i = 1; i < rows.length; i++) if (z <= rows[i][0]) { const [a, x] = rows[i - 1], [b, y] = rows[i]; return x + (y - x) * (z - a) / Math.max(1e-6, b - a); } return rows.at(-1)[1]; };
      const bend = (x, z) => x + off(z) * (1 - smooth(4.6, 8.6, Math.abs(x))), under = (x, z) => lane.height(f.x + f.rx * x - f.dx * z, f.z + f.rz * x - f.dz * z);
      return { bend, under, at: (v) => { const x = bend(v.x, v.z); return V(x, v.y + under(x, v.z), v.z); } };
    },
    raise: (p) => api.mount(p, SETS[p.id], api.lie(p), { lane }),
    // Put the wagon and tractor on the lane with the tractor `along` it.
    place(along) {
      api.along = along; const t = lane.on(along), w = lane.on(along - TOW), h = (d, s) => { const p = lane.on(d, s); return lane.height(p.x, p.z); };
      const sit = (o, d, yaw, x, z, long) => { const f = (h(d + long, -1.12) + h(d + long, 1.12)) / 2, b = (h(d - long, -1.12) + h(d - long, 1.12)) / 2, l = (h(d + long, -1.12) + h(d - long, -1.12)) / 2, q = (h(d + long, 1.12) + h(d - long, 1.12)) / 2; o.position.set(x, (f + b) / 2 + .02, z); o.rotation.set((f - b) / (2 * long) * .8, yaw, (q - l) / 2.24 * .6, "YXZ"); };
      sit(tractor, along, t.yaw, t.x, t.z, 1); const turn = lane.bend(along), lean = clamp(turn * (api.speed ?? 0) ** 2 * .055, -.035, .035); tractor.rotation.z -= lean;
      // the front wheels are set to the bend it is in, the inner one harder than the outer; the wagon's follow the bar that pulls them
      const W = tractor.userData.wheels ?? []; for (const w of W) if (w.position.z < -1) w.rotation.y = Math.atan(2.5 * turn / (1 + turn * w.position.x)); { let c = t.yaw - w.yaw; c = Math.atan2(Math.sin(c), Math.cos(c)); for (const o of wagon.userData.wheels ?? []) if (o.position.z < 0) o.rotation.y = clamp(c * .8, -.42, .42); }
      const hx = t.x + Math.sin(t.yaw) * .88, hz = t.z + Math.cos(t.yaw) * .88; sit(wagon, along - TOW, w.yaw, hx + Math.sin(w.yaw) * 2.92, hz + Math.cos(w.yaw) * 2.92, 1.12); wagon.rotation.z -= lean * .8; wagon.updateMatrixWorld(true); tractor.updateMatrixWorld(true); api.sit();
    },
    // You are on the wagon, unless a scene has you `out` of it: { at: your eye in the world, yaw, pitch, roll, loose, swing }.
    sit() { sit(api.out, wagon); },
    fill(from = camera) { const ahead = from.getWorldDirection(V()); woods?.fill(from.position, ahead); floor?.fill(from.position, ahead); },
    // One moment of the ride. `look` {yaw, pitch}: where you are looking, from the wagon's own way ahead.
    tick(dt, { along = api.along, look = { yaw: 0, pitch: -.08 }, dread = .2, jolt = null, offset = null, flash = 0, still = false, stall = null, stalled = null } = {}) {
      // set down somewhere else: it did not drive there
      if (Math.abs(along - api.along) > 5) { api.along = along - api.speed * dt; api.seated = false; }
      api.time += dt; const { cues } = api; api.speed = dt > 0 ? (along - api.along) / dt : 0; api.place(along); if (!api.seated) { api.seated = true; camera.position.copy(body.eye); api.seat.localToWorld(camera.position); } legs.begin(camera.position, camera.getWorldDirection(V())); if (cues) { cues.tick(dt, { stall, stalled }); dread = Math.max(dread, cues.dread); api.sit(); }
      flash = run.flash(dt, flash); jolt = run.lurch(dt, still, jolt); run.nerves(dt, dread);
      for (const w of [...(tractor.userData.wheels ?? []), ...(wagon.userData.wheels ?? [])]) w.rotation.x -= api.speed * dt / (w.userData.radius ?? .6);
      const { look: way, focus } = run.neck(dt, look, still);
      api.inside = 0; for (const [id, from, to] of UNDER) { const g = sets.get(id); if (!g) continue; const d = lane.wrap(along - SEATED - g.along); api.inside = Math.max(api.inside, smooth(from, from + 1.8, d) * (1 - smooth(to - 2.4, to, d))); }
      run.stand(dt, { look: way, focus, jolt, still, offset });
      for (const s of sets.values()) s.group.visible = Math.abs(lane.wrap(along - SEATED - s.along)) < (s.id === "clearing" ? 24 : 31);
      const h = lane.on(along), k = lane.on(along + 6); h.dx = h.dx * .7 + k.dx * .3; h.dz = h.dz * .7 + k.dz * .3; U.uHeadAt.value.copy(tractor.userData.head).applyMatrix4(tractor.matrixWorld); U.uHeadAim.value.set(h.dx, -.16, h.dz).normalize(); U.uHeadColour.value.set(1, .72, .4).multiplyScalar(9 * api.power.head);
      bulb.at.copy(wagon.userData.swing.localToWorld(wagon.userData.flame.clone())); bulb.level = api.power.wagon;
      run.light(dt, flash); run.players(dt); run.finish(dt);
    },
    get triangles() { return { wood: woods?.triangles ?? 0, floor: floor?.triangles ?? 0 }; },
    dispose() { woods?.dispose(); floor?.dispose(); dispose(); },
  }));
  return api;
}
