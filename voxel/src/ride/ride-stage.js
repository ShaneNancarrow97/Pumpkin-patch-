import * as THREE from "three";
import { createNight } from "./ride-night.js";
import { createRidePicture } from "./ride-picture.js";
import { createLane, buildGround, HAYRIDE_RIDE_HILL } from "./ride-lane.js";
import { plantWood, createScatter } from "./ride-wood.js";
import { buildWagon, buildTractor } from "./ride-wagon.js";
import { createBody, EYE } from "./ride-body.js";
import { createNerves } from "./ride-nerves.js";
import { createWardrobe } from "./ride-wardrobe.js";
import { createDesk } from "./ride-desk.js";
import { createLanterns } from "./ride-lanterns.js";
import { createMotes, createSparks, createFlames, createSmoke, createArc } from "./ride-fx.js";
import { createPuppet } from "./ride-puppet.js";
import { createLegs } from "./ride-legs.js";
import { createSpider } from "./ride-spider.js";
import * as SETS from "./ride-sets.js";
import { SCENES, STOPPED, HOME } from "./ride-scenes.js";
import { EVERYTHING, setsFor } from "./ride-bill.js";
import { caughtFor } from "./ride-tunnel.js";
import { createCues } from "./ride-cues.js";
import { INNER } from "./ride-screen.js";

// The hayride, as it is run: the wood, the wagon and you on it, the sets along
// the lane with their lights and smoke, and the players waiting behind them.
// It is told how far the tractor has come and how much time has gone by, and
// does the rest; it never looks at a clock of its own, so that a ride can be
// run again exactly, frame by frame, to film it.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// The way a neck gets there: never round through the back, but a little past it if that is where it already is.
const round = (yaw, from) => { let best = yaw; for (const y of [yaw - Math.PI * 2, yaw + Math.PI * 2]) if (Math.abs(y) < 3.7 && Math.abs(y - from) < Math.abs(best - from)) best = y; return best; };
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
  const night = createNight(), picture = createRidePicture(night), U = night.uniforms, wood = new THREE.Scene(), lane = createLane(2), r = dice(seed), places = castOff(lane, { sets: setsFor(show, gentle), caught: caughtFor({ ...show, gentle }) });
  const wardrobe = createWardrobe(night, pictures, models), desk = createDesk(night), flames = createFlames(night), sparks = createSparks(night), smoke = createSmoke(night), motes = createMotes(night), nerves = createNerves({ seed, gentle }), lanterns = createLanterns({ models, material: wardrobe.lanterns(), desk });
  wood.add(flames.mesh, sparks.mesh, motes.group);
  // the ground each set needs, before anything is planted
  const clear = []; for (const p of places) { const g = SETS.GROUNDS[p.id]; if (!g) continue; const f = p.frame, put = (x, z) => { if (g.winding) { const q = lane.on(p.at - z, x); return [q.x, q.z]; } return [f.x + f.rx * x - f.dx * z, f.z + f.rz * x - f.dz * z]; }; for (const [x, z, R, y] of g.flats) { const [wx, wz] = put(x, z); lane.flats.push({ x: wx, z: wz, r: R, y }); } for (const [x, z, R] of g.clear) { const [wx, wz] = put(x, z); clear.push([wx, wz, R]); } }
  const keep = (x, z) => { for (const [cx, cz, R] of clear) if (Math.hypot(x - cx, z - cz) < R) return R; return 0; };
  const ground = new THREE.Group(); ground.name = "ground"; wood.add(ground); const legs = createLegs({ models, material: wardrobe.legs() }); wood.add(legs.group);
  const wagon = buildWagon((n) => wardrobe.of(n), models), tractor = buildTractor((n) => wardrobe.of(n)); wood.add(wagon, tractor);
  const body = createBody({ models, materialOf: (n) => wardrobe.of(n), skin: wardrobe.scan("hands"), torchMaterial: wardrobe.scan("torch"), who }); body.torch.userData.casts = false; const seat = new THREE.Group(); seat.name = "where you are"; seat.rotation.order = "YXZ"; wood.add(seat); seat.add(body.hands.bones); wood.add(body.hands.meshes);
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, .045, 60); camera.rotation.order = "YXZ"; camera.layers.enable(INNER);
  const sets = new Map(), actors = new Map(), said = [], arcs = []; let woods = null, floor = null, bolt = null, cues = null; const shove = { y: 0, z: 0, vy: 0, vz: 0 };
  const api = {
    night, picture, lane, wood, wagon, tractor, seat, body, out: null, crawl: null, leap: 0, strain: 0, nerves, desk, flames, sparks, smoke, motes, wardrobe, lanterns, legs, camera, places, sets, screens: [], actors, models, pictures, r, who, gentle, show, SEATED, voice: who === "shane" ? "m" : "f", get cues() { return cues; },
    time: 0, along: 0, speed: 0,
    // Where the ride would have you look, and how hard it insists: `strict` does not give way to your own look.
    gaze: { at: V(), weight: 0, speed: 1, strict: 0 }, neck: { yaw: 0, pitch: -.06, vy: 0, vp: 0, weight: 0, ease: 1, strict: 0 }, wide: 0, kick: { yaw: 0, pitch: 0, roll: 0, vy: 0, vp: 0, vr: 0 }, lens: 0, bank: 0, rattle: 0, steady: false, spidersWalkOn: null,
    // The light you carry with you, 0 to 1 each: what the scenes turn down when the lights fail. And the night's own: fog, sky and moon as shares of what they are.
    power: { torch: 1, wagon: 1, head: 1, fail: 1 }, mood: { fog: 1, sky: 1, moon: 1 },
    look(at, weight = 1, speed = 1, strict = 0) { const g = api.gaze; if (weight * (1 + strict) < g.weight * (1 + g.strict)) return; g.at.copy(at); g.weight = weight; g.speed = speed; g.strict = strict; },
    // The light a fright comes with: one lamp, struck where it stands, gone within the second. `at` may be a function, to go with what it lights.
    strike(at, colour, level = 1, seconds = .9, hold = 0) { hit.follow = typeof at === "function" ? at : null; hit.at.copy(hit.follow ? at() : at); hit.colour.set(...colour); hit.level = level; hit.keep = hold; hit.tail = seconds; if (hold) hit.long = 0; else hit.fade(0, seconds); },
    // Lightning, and a lurch of the wagon.
    bolt(power = 1) { bolt = { t: 0, power: power * (gentle ? .35 : 1) }; }, jerk(v = 1) { shove.vz += 2.4 * v; shove.vy += 1.1 * v; api.kick.vp -= 1.3 * v; },
    steps() {
      const list = []; const gm = wardrobe.ground();
      list.push(["ground", () => { for (const p of buildGround(lane, { covered: (x, z) => SETS.covered(lane, places, x, z) })) { const m = new THREE.Mesh(p.geometry, gm); m.userData.casts = false; ground.add(m); } }]);
      list.push(["trees", () => { const { trees, under } = plantWood(lane, (n) => models.of(n).reach, { keep }); woods = createScatter(models, trees, (n) => wardrobe.wood(n), { near: 9, far: 27, cap: 150 }); floor = createScatter(models, under, (n) => wardrobe.wood(n), { near: 5.5, far: 15, cap: 420 }); for (const m of floor.group.children) m.userData.casts = "near"; wood.add(woods.group, floor.group); }]);
      for (const p of places) if (SETS[p.id]) list.push([p.id, () => api.raise(p)]); list.push(["players", () => { cues = createCues(api, SCENES, { gentle }); for (const p of places) cues.open(p.id); }]); return list;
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
    // Put a set up where it belongs.
    raise(p) {
      if (sets.has(p.id)) return sets.get(p.id); const group = new THREE.Group(); group.name = `set ${p.id}`; group.position.set(p.frame.x, 0, p.frame.z); group.rotation.y = p.frame.yaw; group.updateMatrixWorld(true); wood.add(group);
      const lie = api.lie(p), here = (v) => lie.at(v.isVector3 ? v : V(...v)), hung = (o) => ({ ...o, at: here(o.at), ...(o.look ? { look: here(o.look) } : {}) });
      const shop = { night, group, sparks, wardrobe, models, lane, lie, of: (n) => wardrobe.of(n), place: p, stage: api, desk: { lamp: (o) => desk.lamp(hung(o)), beam: (o) => desk.beam(hung(o)) }, flames: { light: (at, o) => flames.light(here(at), o) },
        smoke: { pour: (at, o) => smoke.pour(() => group.localToWorld(here(typeof at === "function" ? at() : at)), { ...o, way: V(...(o.way ?? [0, .1, 0])).transformDirection(group.matrixWorld).multiplyScalar(V(...(o.way ?? [0, .1, 0])).length()) }) },
        arc: (a, b, o = {}) => { const arc = createArc(night, o); wood.add(arc.mesh); const it = { arc, a: here(a), b: here(b), group, level: 1, wild: .16, ...o }; arcs.push(it); return it; },
        pumpkins: (list, options) => lanterns.row(group, list.map(([x, y, z, ...more]) => { const v = here([x, y, z]); return [v.x, v.y, v.z, ...more]; }), options) };
      const hands = SETS[p.id](shop) ?? {}, P = V(), M = new THREE.Matrix4();
      for (const child of group.children) {
        if (/^pumpkins/.test(child.name) || child.userData.placed) continue; if (child.isInstancedMesh) { for (let i = 0; i < child.count; i++) { child.getMatrixAt(i, M); P.setFromMatrixPosition(M); M.setPosition(here(P)); child.setMatrixAt(i, M); } continue; }
        if (child.position.lengthSq() > 0) { child.position.copy(here(child.position)); continue; }
        child.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { P.fromBufferAttribute(a, i); P.copy(here(P)); a.setXYZ(i, P.x, P.y, P.z); } m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); });
      }
      const set = { ...hands, id: p.id, along: p.at, stop: p.stop, leap: p.leap, group, frame: p.frame, lie, world: (x, y, z, out = V()) => group.localToWorld(out.copy(here(V(x, y, z)))) }; sets.set(p.id, set); return set;
    },
    actor(name, key = "") { const id = name + key; if (!actors.has(id)) { const a = name === "spider" ? createSpider({ models, legs, material: wardrobe.figure("spider"), seed: actors.size + 1 }) : createPuppet({ models, material: wardrobe.figure(name), name }); a.id = id; wood.add(a.mesh); a.show(false); actors.set(id, a); } return actors.get(id); },
    // Ask for a sound. `at` is a place in the world, or nothing for one inside your own head.
    say(name, options = {}) { const { at = null, ...more } = options; said.push({ name, at: at ? at.clone() : null, aboard: at?.aboard ? at.aboard.clone() : null, of: at?.of ?? null, t: api.time, ...more }); }, heard: () => said.splice(0),
    // A fright: the nerves take it, the hands do it.
    fright(power = 1, { at = null, act = "startle", burn = 0, left = true } = {}) { const p = nerves.startle(power), k = api.kick, side = at ? Math.sign(seat.worldToLocal(at.clone()).x - .13) || 1 : 1; if (!api.steady) { k.vy += side * 1.5 * p; k.vp += 1.9 * p; k.vr += side * -1.1 * p; } if (act) body.act(act, { power: Math.min(1, .35 + p * .75), left, at: at ? seat.worldToLocal(at.clone()) : null }); if (burn) picture.burn(burn); cues?.company.startled(power, at); return p; },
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
    sit() { const o = api.out; if (o) { seat.rotation.set(o.pitch ?? 0, o.yaw, o.roll ?? 0, "YXZ"); seat.position.copy(o.at).sub(V(EYE.x, EYE.y, EYE.z).applyQuaternion(seat.quaternion)); } else { seat.position.copy(wagon.position); seat.quaternion.copy(wagon.quaternion); } seat.updateMatrixWorld(true); },
    fill(from = camera) { const ahead = from.getWorldDirection(V()); woods?.fill(from.position, ahead); floor?.fill(from.position, ahead); },
    // One moment of the ride. `look` {yaw, pitch}: where you are looking, from the wagon's own way ahead.
    tick(dt, { along = api.along, look = { yaw: 0, pitch: -.08 }, dread = .2, jolt = null, offset = null, flash = 0, still = false, stall = null, stalled = null } = {}) {
      // set down somewhere else: it did not drive there
      if (Math.abs(along - api.along) > 5) { api.along = along - api.speed * dt; api.seated = false; }
      api.time += dt; const T = api.time; api.speed = dt > 0 ? (along - api.along) / dt : 0; api.place(along); if (!api.seated) { api.seated = true; camera.position.copy(body.eye); seat.localToWorld(camera.position); } legs.begin(camera.position, camera.getWorldDirection(V())); if (cues) { cues.tick(dt, { stall, stalled }); dread = Math.max(dread, cues.dread); api.sit(); } if (bolt) { bolt.t += dt; const u = bolt.t; flash = Math.max(flash, bolt.power * (Math.exp(-u * 9) + .75 * Math.exp(-(((u - .42) / .07) ** 2)) + .25 * Math.exp(-Math.max(0, u - .42) * 3) * (u > .42 ? 1 : 0))); if (u > 2) bolt = null; }
      { const h = Math.min(dt, .05); shove.vy += (-shove.y * 190 - shove.vy * 11) * h; shove.y += shove.vy * h; shove.vz += (-shove.z * 60 - shove.vz * 9) * h; shove.z += shove.vz * h; if (Math.abs(shove.y) + Math.abs(shove.z) > 1e-4 && !still) jolt = V(0, clamp(shove.y, -.08, .08), clamp(shove.z, -.12, .12)).add(jolt ?? V()); } for (const e of nerves.tick(dt, dread)) if (e.type === "beat") api.say("heart", { force: e.force }); else if (e.type === "breath") api.say("breath", { force: e.force, let: e.let });
      for (const w of [...(tractor.userData.wheels ?? []), ...(wagon.userData.wheels ?? [])]) w.rotation.x -= api.speed * dt / (w.userData.radius ?? .6);
      // the neck: drawn to whatever the ride would have you see, unless you are looking elsewhere yourself; and it wanders, as eyes do
      const focus = api.gaze.weight > .4 ? clamp(api.gaze.at.distanceTo(camera.position), .34, 8) : 8;
      { const g = api.gaze, n = api.neck, e = camera.position, w = seat.rotation.y, on = g.weight > .001, h = Math.max(dt, 1e-4), dart = !api.steady && !still ? nerves.dart : null, hunt = dart && !on ? dart : null, mad = dart ? nerves.panic : 0; if (hunt) { n.ease = 1.5 + nerves.panic; n.strict = 0; } if (on) { n.ease = g.speed; n.strict = g.strict; } const dx = g.at.x - e.x, dz = g.at.z - e.z, idle = still ? 0 : 1, high = smooth(.55, .2, Math.hypot(dx, dz) / Math.max(.05, Math.abs(g.at.y - e.y))), ty = hunt ? hunt.yaw : (on ? round(turnTo(w, Math.atan2(-dx, -dz)), n.yaw) * (1 - high) + n.yaw * high + mad * .05 * Math.sign(dart?.yaw ?? 0) * (1 - g.strict) : .1 * idle * Math.sin(T * .43) * Math.sin(T * .19 + 1)), tp = hunt ? hunt.pitch : on ? Math.atan2(g.at.y - e.y, Math.hypot(dx, dz)) - seat.rotation.x * (api.out ? 1 : .4) : -.07 + .025 * idle * Math.sin(T * .31 + 2);
        n.weight += ((on ? g.weight : hunt ? .85 : 0) - n.weight) * (1 - Math.exp(-h * (on ? 5 : hunt ? 9 : 1.6))); const f = (on ? g.speed : hunt ? n.ease : .45) * 6.2832, m = Math.max(1, Math.ceil(h * f / .4)), q = h / m; for (let i = 0; i < m; i++) { n.vy += ((ty - n.yaw) * f * f - 2 * .94 * f * n.vy) * q; n.yaw += n.vy * q; n.vp += ((tp - n.pitch) * f * f - 2 * .94 * f * n.vp) * q; n.pitch += n.vp * q; }
        const own = clamp(Math.hypot(look.yaw, look.pitch) / .55), give = 1 - own * (1 - n.strict), base = on || hunt || n.weight > .02 ? 1 : 1 - own; look = { yaw: look.yaw * (1 - n.strict * n.weight) + n.yaw * give * base, pitch: look.pitch * (1 - n.strict * n.weight) + n.pitch * give * base };
        const k = api.kick; for (const [a, v] of [["yaw", "vy"], ["pitch", "vp"], ["roll", "vr"]]) { const o = 13; for (let i = 0; i < m; i++) { k[v] += (-k[a] * o * o - 2 * .5 * o * k[v]) * q; k[a] += k[v] * q; } } const z = still ? 0 : nerves.shock * .016 + nerves.tremble * .0016; look.yaw += k.yaw + z * Math.sin(T * 47) * Math.sin(T * 13.7); look.pitch += k.pitch + z * Math.sin(T * 53 + 1) * Math.sin(T * 11.9); const heave = api.steady || still ? 0 : 1; look.pitch += heave * (nerves.breathing * (.003 + .013 * nerves.panic) + .004 * nerves.pulse * nerves.fear); api.bank += (heave * clamp(-n.vy * .022, -.07, .07) - api.bank) * (1 - Math.exp(-h * 8)); if (on && g.strict >= .8 && focus < .8) api.rattle = Math.max(api.rattle, .6 * nerves.shock); { const v = heave * api.rattle * (gentle ? 0 : 1); look.yaw += v * .055 * Math.sin(T * 41 + Math.sin(T * 13) * 2); look.pitch += v * .042 * Math.sin(T * 37 + 1 + Math.sin(T * 17) * 2); api.tilt = v * .05 * Math.sin(T * 33 + 2); api.rattle *= Math.exp(-h * 7); } api.looking = look; api.tilt += k.roll + api.bank; g.weight = 0; g.strict = 0; }
      api.inside = 0; for (const [id, from, to] of UNDER) { const g = sets.get(id); if (!g) continue; const d = lane.wrap(along - SEATED - g.along); api.inside = Math.max(api.inside, smooth(from, from + 1.8, d) * (1 - smooth(to - 2.4, to, d))); }
      const did = body.tick(dt, T, { look, nerves, jolt, still, offset, focus, loose: api.out?.loose ?? 0, swing: api.out?.swing ?? 0 }); if (did === "slap") api.say("slap");
      camera.position.copy(body.eye); seat.localToWorld(camera.position); const tip = api.out ? 1 : .4; camera.rotation.set(look.pitch + seat.rotation.x * tip, seat.rotation.y + look.yaw, seat.rotation.z * (api.out ? 1 : .5) + body.now.roll + (api.tilt ?? 0), "YXZ"); const D = api.dream; if (D) { camera.position.copy(D.at); camera.rotation.set(D.pitch + look.pitch * .3, D.yaw + look.yaw * .3, D.roll ?? 0, "YXZ"); } { const fov = 72 + api.wide - (still ? 0 : 5.5 * smooth(.35, 1, nerves.dread) - 7 * nerves.shock ** 2) + api.lens; if (Math.abs(fov - camera.fov) > .01) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * (fov > camera.fov ? 14 : 1.6))); camera.updateProjectionMatrix(); } } camera.updateMatrixWorld(true);
      const eye = camera.position, aim = camera.getWorldDirection(V()), right = V(1, 0, 0).applyQuaternion(camera.quaternion), up = V(0, 1, 0).applyQuaternion(camera.quaternion), t = api.power.torch * api.power.fail;
      for (const s of sets.values()) s.group.visible = Math.abs(lane.wrap(along - SEATED - s.along)) < (s.id === "clearing" ? 24 : 31);
      U.uTorchAt.value.copy(seat.localToWorld(body.torchAt.clone())); U.uTorchAim.value.copy(body.torchAim).applyQuaternion(seat.quaternion).normalize(); U.uTorchColour.value.set(1, .86, .66).multiplyScalar(120 * t);
      const h = lane.on(along), k = lane.on(along + 6); h.dx = h.dx * .7 + k.dx * .3; h.dz = h.dz * .7 + k.dz * .3; U.uHeadAt.value.copy(tractor.userData.head).applyMatrix4(tractor.matrixWorld); U.uHeadAim.value.set(h.dx, -.16, h.dz).normalize(); U.uHeadColour.value.set(1, .72, .4).multiplyScalar(9 * api.power.head);
      bulb.at.copy(wagon.userData.swing.localToWorld(wagon.userData.flame.clone())); bulb.level = api.power.wagon;
      U.uNearAt.value.copy(eye).addScaledVector(right, -.1).addScaledVector(up, .3).addScaledVector(aim, -.12); U.uNearColour.value.set(1, .8, .58).multiplyScalar(.055 * (.2 + .8 * t)); U.uFlashColour.value.set(.5, .6, .9).multiplyScalar(flash);
      U.uAirColour.value.copy(air).multiplyScalar(api.mood.sky); U.uAir.value.x = airs.x * api.mood.fog; U.uAir.value.w = airs.w * api.mood.fog; U.uMoonColour.value.copy(moon).multiplyScalar(api.mood.moon); U.uSky.value.copy(sky).multiplyScalar(api.mood.sky); if (hit.keep > 0 && (hit.keep -= dt) <= 0) hit.fade(0, hit.tail); if (hit.follow && hit.level > .01) hit.at.copy(hit.follow());
      for (const a of actors.values()) if (a.mesh.visible) { if (a.name === "spider") a.tick(dt, T); else a.tick(dt, { still: a.still ?? false }); } cues?.after(dt, T); legs.end();
      desk.tick(dt, T, eye); flames.tick(eye); sparks.tick(dt); smoke.tick(dt, eye, aim); lanterns.tick(T); motes.strength = 1; motes.roof = api.inside;
      for (const c of api.screens) c.tick(dt);
      for (const a of arcs) { a.arc.level.value = a.group.visible ? a.level : 0; if (a.arc.level.value > .01) a.arc.tick(a.group.localToWorld(V().copy(a.a)), a.group.localToWorld(V().copy(a.b)), eye, T, a.wild); else a.arc.mesh.visible = false; }
      const e = picture.eye; e.open = nerves.open; e.squeeze = nerves.squeeze; e.pulse = nerves.pulse; e.daze = nerves.daze; e.burn *= Math.exp(-dt * 1.1);
    },
    render(renderer, { width, height, to = null } = {}) {
      const a = width / height, take = () => { api.fill(); picture.render(renderer, wood, camera, { seconds: api.time, width, height, to }); }; if (Math.abs(camera.aspect - a) > 1e-3) { camera.aspect = a; camera.updateProjectionMatrix(); } for (const m of actors.values()) if (m.mesh) m.mesh.updateMatrixWorld?.(); take();
      // a film within the ride is taken by the light of this moment and seen in the next; the very first of it is not waited for
      for (const c of api.screens) if (c.due(api.time)) { const fresh = c.fresh; c.expose(renderer, api.time); if (fresh) take(); }
    },
    get triangles() { return { wood: woods?.triangles ?? 0, floor: floor?.triangles ?? 0 }; },
    dispose() { cues?.dispose(); for (const c of api.screens) c.dispose(); for (const a of actors.values()) a.dispose(); for (const a of arcs) a.arc.dispose(); woods?.dispose(); floor?.dispose(); lanterns.dispose(); legs.dispose(); body.dispose(); flames.dispose(); sparks.dispose(); motes.dispose(); wardrobe.dispose(); picture.dispose(); wood.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) m.geometry?.dispose(); }); },
  };
  const bulb = desk.lamp({ always: true, colour: [1.1, .55, .187], flick: "candle", reach: 60 }), hit = desk.lamp({ always: true, colour: [1, 1, 1], level: 0, reach: 60 }), air = U.uAirColour.value.clone(), airs = U.uAir.value.clone(), moon = U.uMoonColour.value.clone(), sky = U.uSky.value.clone(); hit.follow = null;
  return api;
}
