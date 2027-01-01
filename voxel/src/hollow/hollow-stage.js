import * as THREE from "three";
import { createTheatre } from "../ride/ride-theatre.js";
import { createWalk } from "./hollow-walk.js";
import { EVERYTHING, placesFor } from "./hollow-bill.js";
import { doorOf, SILL, UPSTAIRS } from "./hollow-plan.js";
import { hangDoor } from "./hollow-doors.js";
import * as SETS from "./hollow-rooms.js";
import { lettering } from "../ride/ride-fx.js";
import { water, board, glass, cloth } from "./hollow-fx.js";
import { nightMaterial } from "../ride/ride-night.js";
import { createHouseCompany, houseHelpers } from "./hollow-company.js";

// The Hollow House, as it is run: the way through it, the room you are in and
// the one whose door you have your hand on, and you, on your own two feet. It
// is told how far you have come and how much time has gone by, as the hayride
// is (ride/ride-stage.js), and never looks at a clock of its own.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, round = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Where your eyes are over the floor, how long a pair of steps is, and how far before a door you come to a stand.
export const EYES = 1.58, STRIDE = 1.42, REACH = .56;
// What a floor sounds like, where it has no sound of its own.
const TREAD = { runner: "carpet", slab: "stone" };

export function createHollowStage({ models, pictures, who = "natalie", seed = 5, gentle = false, show = null, SCENES = {}, createCues = null } = {}) {
  show = { ...EVERYTHING, ...show }; show.scares ??= EVERYTHING.scares; const { api, run, sit, U } = createTheatre({ models, pictures, who, seed, gentle }), { wardrobe, desk, body, camera, sets, legs, wood } = api;
  // wool and denim, by a torch that is held right beside them: there is no shine on either
  for (const cloth of ["knit", "denim"]) wardrobe.of(cloth).uniforms?.uLook.value.set(1.15, .22, .76);
  const walk = createWalk(placesFor(show)), { places } = walk, shared = new Map(), doors = [], T = V(), out = { at: V(), yaw: 0, pitch: 0, roll: 0, loose: 1, swing: 0 };
  // what the torch lights comes back off the walls, and is all the light there is in the corners
  const bounce = desk.lamp({ always: true, colour: [1, .8, .62], level: 0, reach: 60 });
  // the ground at your feet, for whatever goes along with you
  const feet = new THREE.Group(), far = new THREE.Group(); feet.name = "at your feet"; far.position.set(0, -60, 0); wood.add(feet, far);
  // how a front stands for each time you see it: the way in, and then from the way out
  const POSE = { "front 1": { x: 0, y: 0, z: -9, turn: 0 }, "front 2": { x: 0, y: 0, z: 0, turn: Math.PI }, "landing 2": { x: UPSTAIRS.bed, y: -UPSTAIRS.high, z: -(UPSTAIRS.half + .1), turn: -Math.PI / 2 } }, posed = (p) => POSE[`${p.set} ${p.visit}`] ?? { x: 0, y: 0, z: 0, turn: 0 };
  const framed = (p) => { const f = p.frame, o = posed(p), at = walk.world(f, o.x, o.y, o.z); return { ...f, x: at.x, y: at.y, z: at.z, yaw: f.yaw + o.turn }; };

  // Put the set of this place where the place is, and dress it for this visit. There are two of what comes twice running.
  const kin = (p) => p.copy ?? p.set;
  function bring(p) { const s = shared.get(kin(p)); if (!s || s.for === p.id) return s; s.for = p.id; const f = framed(p); s.group.position.set(f.x, f.y, f.z); s.group.rotation.y = f.yaw; s.group.updateMatrixWorld(true); s.hands.dress?.(p.visit, p); return s; }
  function build(p) {
    let s = shared.get(kin(p)); if (!s && SETS[p.set]) { const f = framed(p), m = api.mount({ id: `the ${kin(p)}`, at: p.at, frame: f }, SETS[p.set], null, { show, visit: p.visit, lettering: (lines, o) => lettering(api.night, lines, o), water: () => water(api.night), board: () => board(api.night), glass: (o) => glass(api.night, o), cotton: () => nightMaterial(api.night, pictures.surface("linen"), { name: "cotton", shaded: true, both: true, thin: true, rough: [.6, .3] }), cloth: (name, nu, nv, o) => cloth(wardrobe.of(name), nu, nv, o) }); sets.delete(`the ${kin(p)}`); s = { group: m.group, hands: m, for: p.id }; shared.set(kin(p), s); s.group.visible = false; s.hands.dress?.(p.visit, p); } if (!s) s = { group: new THREE.Group(), hands: {}, for: p.id };
    const frame = framed(p), set = { ...s.hands, id: p.id, along: p.at, stop: undefined, group: s.group, frame, place: p, world: (x, y, z, o = V()) => walk.world(frame, x, y, z, o) }; sets.set(p.id, set);
    const d = doorOf(p.id); if (!d) return; const g = api.mount({ id: `door ${p.id}`, at: p.at, frame: p.frame }, (shop) => hangDoor(shop, d.kind, { finish: show.finishes?.entrance, seed: doors.length, out: d.out, full: d.full }), null, { show }); sets.delete(`door ${p.id}`);
    const door = {
      id: p.id, at: p.at, hands: g, group: g.group, phase: "shut", t: 0, open: 0, hold: false, keep: false, quick: 1, knob: walk.world(p.frame, ...g.knob), out: !!d.out, latch: 0,
      // Not by your hand: somebody else throws it open, or something shuts it in your face.
      push(quick = 1.6) { if (door.phase !== "shut" && door.phase !== "reach") return; door.phase = "opening"; door.t = 0; door.quick = quick; door.hold = false; bring(sets.get(door.id).place); api.say("latch", { at: door.knob }); api.say("door-creak", { at: door.knob, gain: .7 }); },
      slam(quick = 5) { if (door.phase !== "open" && door.phase !== "opening") return; door.phase = "closing"; door.t = 0; door.quick = quick; door.keep = false; },
      // So far, and so fast, whatever it was doing: thrown open again behind you, or drawn to by an inch.
      force(to, quick = 4) { door.phase = "forced"; door.t = 0; door.quick = quick; door.from = door.open; door.to = to; },
    }; set.door = door; doors.push(door); g.group.visible = false;
  }
  // Doors: you stop, your hand goes to the knob, it swings away from you, and it shuts itself when you are through.
  function doorsTick(dt) {
    const g = V(); for (const d of doors) {
      const gap = d.at - api.along; d.t += dt; const say = (n, o) => api.say(n, { at: d.knob, ...o });
      if (d.phase === "shut" && !d.hold && gap < REACH + .05 && gap > -.5) { d.phase = "reach"; d.t = 0; body.act("reach", { to: () => api.seat.worldToLocal(g.copy(d.hands.held())), far: .82, long: .86 }); }
      else if (d.phase === "reach") { api.look(d.knob, .5, .9); if (d.t > .46) { d.phase = "opening"; d.t = 0; bring(sets.get(d.id).place); say("latch"); say("door-creak", { gain: .8 }); } }
      else if (d.phase === "opening") { d.open = smooth(0, 1.5 / d.quick, d.t); if (d.open >= 1) { d.phase = "open"; d.t = 0; } }
      else if (d.phase === "open" && !d.keep && gap < -1.25 && (api.tail ?? api.along) > d.at + .42) { d.phase = "closing"; d.t = 0; }
      else if (d.phase === "closing") { d.open = 1 - smooth(0, 1.1 / d.quick, d.t) ** 1.5; if (d.t > 1.1 / d.quick) { d.phase = "done"; d.open = 0; d.t = 0; say("door-shut"); } }
      else if (d.phase === "forced") { const u = smooth(0, 1.5 / d.quick, d.t); d.open = lerp(d.from, d.to, u); if (u >= 1 && d.to < .01) { d.phase = d.at < api.along ? "done" : "shut"; d.t = 0; } }
      d.hands.lay(d.open, d.latch); d.latch *= Math.exp(-dt * 6);
    }
  }
  // The whole house turned over, about the long middle line of the room you are in, while you stay on your feet: so far round, and that line so high over the floor that you are standing on. Everything goes with it that is built; not you, and not whoever is with you. At 0 it is all back to where it was, to the last bit.
  const upright = new Map(), M = new THREE.Matrix4(), N = new THREE.Matrix4(), ONE = V(1, 1, 1); let over = 0;
  function turn(round = 0, high = 1.475, mid = 1.475) {
    over = round; if (!round) { for (const [g, { p, q }] of upright) { g.position.copy(p); g.quaternion.copy(q); g.updateMatrixWorld(true); } upright.clear(); for (const w of api.wicks) for (const f of w.fires ?? []) f.high = f.up ?? f.high; return; }
    const here = walk.in(api.along), i = places.indexOf(here), f = framed(here), own = (p) => { const s = p && shared.get(kin(p)); return s?.for === p?.id ? [s?.group, sets.get(p.id).door?.group] : []; }, groups = [...own(places[i - 1]), ...own(here), places[i + 1] && sets.get(places[i + 1].id)?.door?.group].filter(Boolean);
    M.makeRotationY(f.yaw).setPosition(f.x, f.y, f.z); N.copy(M).invert(); M.multiply(new THREE.Matrix4().makeRotationZ(round).setPosition(0, high, 0)).multiply(new THREE.Matrix4().makeTranslation(0, -mid, 0)).multiply(N);
    for (const g of groups) { if (!upright.has(g)) upright.set(g, { p: g.position.clone(), q: g.quaternion.clone() }); const { p, q } = upright.get(g); N.compose(p, q, ONE).premultiply(M).decompose(g.position, g.quaternion, T); g.updateMatrixWorld(true); }
    // (a flame is drawn from its wick upwards, and up is where their ceiling is)
    for (const w of api.wicks) if (upright.has(w.lamp?.group)) for (const f of w.fires ?? []) { f.up ??= f.high; f.high = f.up * Math.cos(round); }
  }
  const nextDoor = () => doors.find((d) => d.at > api.along - .2 && d.phase !== "done" && !(d.phase === "open" && api.along > d.at));
  // Which rooms there are to be seen: the one you are in, the one whose door is open before you, and the one behind you until its door has shut.
  function reveal() {
    const here = walk.in(api.along), i = places.indexOf(here), door = (p) => p && sets.get(p.id)?.door, lit = new Map(), on = (p, v) => { const s = p && shared.get(kin(p)); if (s && s.for === p.id) lit.set(s, Math.max(lit.get(s) ?? 0, v)); };
    on(here, door(here) && api.along < here.at + 2 ? Math.max(smooth(.02, .8, door(here).open), smooth(0, .8, api.along - here.at)) : 1); const next = places[i + 1], d = door(next), back = door(here); if (d && d.open > .004) on(next, smooth(0, .7, d.open)); if (back && back.open > .004 && !back.blank && places[i - 1]) on(places[i - 1], smooth(0, .8, back.open));
    for (const s of shared.values()) { const v = lit.get(s); s.group.visible = v !== undefined; s.group.userData.lit = v ?? 0; } for (const q of doors) { const near = Math.abs(q.at - api.along) < 16 && (q.id === here.id || q.id === next?.id); q.group.visible = near && !q.gone; }
  }
  // What a place is like, melted into the next at the door between them.
  function local(key) { const p = walk.in(api.along), i = places.indexOf(p), a = api.along - p.at, b = p.at + p.long - api.along, q = a < 1 ? places[i - 1] : b < 1 ? places[i + 1] : null, t = a < 1 ? .5 - .5 * smooth(0, 1, a) : b < 1 ? .5 - .5 * smooth(0, 1, b) : 0, u = p[key], v = q ? q[key] : u; return Array.isArray(u) ? u.map((n, k) => lerp(n, v[k], t)) : lerp(u, v, t); }
  // How far the beam goes before it meets a wall, a floor or a ceiling.
  function thrown(from, way) {
    const s = shared.get(kin(walk.in(api.along))), boxes = s?.hands.boxes; if (!boxes) return null; const p = s.group.worldToLocal(T.copy(from)).clone(), w = way.clone().transformDirection(s.group.matrixWorld.clone().invert()); let t = .001;
    for (let n = 0; n < 3; n++) { const x = p.x + w.x * t, y = p.y + w.y * t, z = p.z + w.z * t, inside = boxes.filter(([a, b, c, d, e, f]) => x > a - .01 && x < b + .01 && y > c - .01 && y < d + .01 && z > e - .01 && z < f + .01); if (!inside.length) break; let best = t; for (const [a, b, c, d, e, f] of inside) { let q = Infinity; for (const [o, k, lo, hi] of [[p.x, w.x, a, b], [p.y, w.y, c, d], [p.z, w.z, e, f]]) if (Math.abs(k) > 1e-6) q = Math.min(q, ((k > 0 ? hi : lo) - o) / k); best = Math.max(best, q); } if (best <= t + .002) break; t = best + .002; } return t;
  }

  const { dispose } = api; let phase = 0, foot = 0, bob = 0, swayed = 0, groan = 7;
  Object.defineProperties(api, Object.getOwnPropertyDescriptors({
    walk, places, show, doors, wicks: [], SEATED: 0, wagon: feet, tractor: far, lane: { wrap: (d) => d, on: walk.on, length: walk.length }, crawl: null, leap: 0, through: 0, strain: 0, out, /* over to something, with your whole body: { at: where your eyes are, yaw, weight } */ lean: null, way: { pace: null, stand: null, quick: 1 }, crouch: 0, hurry: 0, /* floor that goes by under you without your getting anywhere, in metres a second; and your pace with that */ tread: 0, going: 0, bounce, /* a press of yours that is not a look, and what a scene would have you do with it ("tap") */ taps: 0, tap() { api.taps++; }, ask: null,
    door: (id) => doors.find((d) => d.id === id), bring, turn, get over() { return over; }, get here() { return walk.in(api.along); },
    steps() { const list = []; for (const p of places) list.push([p.id, () => build(p)]); list.push(["players", () => { if (createCues) { /* a scene goes on until the door of its room has shut behind you, and no further */ const table = Object.fromEntries(places.filter((p) => SCENES[p.id]).map((p) => [p.id, { ...SCENES[p.id], to: Math.min(SCENES[p.id].to, p.long + 2.6), play(s) { const f = SCENES[p.id].play(s); return (...a) => { if (p.at >= api.through) f(...a); }; } }])); api.cues = createCues(api, table, { gentle, company: createHouseCompany, more: houseHelpers }); for (const p of places) api.cues.open(p.id); } }]); return list; },
    fill() {},
    place(along) {
      const p = walk.on(along); api.along = along; feet.position.set(p.x, p.y, p.z); feet.rotation.set(0, Math.atan2(-p.dx, -p.dz), 0); feet.updateMatrixWorld(true); const b = api.steady ? 0 : bob, s = Math.sin(phase * Math.PI * 2);
      out.at.set(p.x + p.rx * .022 * s * b, p.y + EYES - api.crouch - .030 * Math.abs(s) * b, p.z + p.rz * .022 * s * b); out.yaw = walk.facing(along, -.06 - .29 * swayed, .06 + .69 * swayed); out.roll = .010 * s * b; out.swing = phase; out.loose = 1;
      { const l = api.lean; if (l && l.weight > 0) { out.at.lerp(l.at, l.weight); out.yaw += l.weight * round(l.yaw - out.yaw); out.roll += l.weight * (l.roll ?? 0); } } api.sit();
    },
    sit() { sit(api.out); },
    // One moment of it. `look` {yaw, pitch}: where you are looking, from the way you are going.
    tick(dt, { along = api.along, look = { yaw: 0, pitch: -.05 }, dread = .2, jolt = null, offset = null, flash = 0, still = false } = {}) {
      // put down somewhere else: you did not walk there
      if (Math.abs(along - api.along) > 2.5) { api.along = along - api.speed * dt; api.seated = false; api.settle(along); }
      api.time += dt; if (api.stopped) api.night.lag += dt; const { cues } = api, was = phase; api.speed = dt > 0 ? (along - api.along) / dt : 0; const going = api.going = api.speed + api.tread; api.tread = 0; const moving = clamp(Math.abs(going) / .8); bob += (moving - bob) * (1 - Math.exp(-dt * 6)); swayed += (moving - swayed) * (1 - Math.exp(-dt * 3)); phase += dt * going / (STRIDE * (1 + .35 * clamp(going - 1.2)));
      if (Math.floor(phase * 2) !== Math.floor(was * 2) && going > .12) api.say(`step-${TREAD[walk.in(along).floor] ?? walk.in(along).floor}`, { own: true, gain: .45 + .35 * clamp(going / 2), foot: ++foot });
      api.place(along); if (!api.seated) { api.seated = true; camera.position.copy(body.eye); api.seat.localToWorld(camera.position); } legs.begin(camera.position, camera.getWorldDirection(V()));
      api.way.pace = null; api.way.stand = null; api.way.quick = 1; api.ask = null; doorsTick(dt); { const d = nextDoor(); if (d && d.open < .58) api.way.stand = d.at - REACH; }
      if (cues) { cues.tick(dt, {}); dread = Math.max(dread, cues.dread); } api.sit();
      flash = run.flash(dt, flash); jolt = run.lurch(dt, still, jolt); run.nerves(dt, dread); const { look: way, focus } = run.neck(dt, look, still);
      const outside = local("out"); api.inside = 1 - outside; run.stand(dt, { look: way, focus, jolt, still, offset }); reveal();
      // the light that comes back off whatever the torch is on
      { const eye = U.uTorchAt.value, aim = V(...body.torchAim.toArray()).applyQuaternion(api.seat.quaternion).normalize(), from = api.seat.localToWorld(body.torchAt.clone()), t = thrown(from, aim), s = shared.get(kin(walk.in(along))), p = api.power.torch * api.power.fail; if (t === null) bounce.level = 0; else { const back = s?.hands.back ?? [1, .8, .62], d = clamp(t, .4, 9); bounce.at.copy(from).addScaledVector(aim, Math.max(.12, d - Math.min(.75, d * .35))); bounce.colour.set(...back); bounce.level = p * api.inside * .50 * Math.min(1, d / 1.6); } }
      run.light(dt, flash); U.uTorchColour.value.multiplyScalar(lerp(.62, 1, outside)); for (const w of api.wicks) w.tick(dt);
      // the air and what little light there is of itself: each room's own, over its own floor
      { const sky = local("sky"), ground = local("ground"), fog = local("fog"), y = feet.position.y; U.uSky.value.set(...sky).multiplyScalar(api.mood.sky); U.uGround.value.set(...ground).multiplyScalar(api.mood.sky); U.uMoonColour.value.multiplyScalar(outside); U.uAir.value.x *= fog; U.uAir.value.w *= fog; U.uAir.value.z = y + (outside > .5 ? .6 + SILL : 1.1); U.uAirColour.value.multiplyScalar(lerp(.22, 1, outside)); U.uWet.value = local("wet"); }
      run.players(dt); run.finish(dt);
    },
    // Come into a room as if you had walked there: every door behind you shut, every one before you too. You have been through all the rooms before it (`through`: whatever happens in there has happened), and through this one too if it is at its far door that you are put down.
    settle(along) { if (over) turn(0); api.stopped = false; for (const d of doors) { const past = along > d.at + .3; d.phase = past ? "done" : "shut"; d.open = 0; d.t = 0; d.hands.lay(); } const here = walk.in(along); bring(here); const out = along > here.at + here.long - 1.6; api.through = here.at + (out ? .01 : 0); if (out) { const d = doors.find((q) => q.at > along); if (d) d.hold = false; } phase = 0; swayed = 0; api.lean = null; api.crouch = 0; api.cues?.company.settle?.(along); },
    get stride() { return phase; }, tail: null, get echo() { return local("echo"); },
    // What there is to hear without anybody asking for it: the night outside, the stillness of the rooms, and now and then the house itself.
    around(ear, { now, dt, r, dread, quiet }) {
      const out = 1 - api.inside, calm = 1 - .75 * smooth(.35, .8, dread); ear.bed("night", .16 * calm * (.10 + .90 * out)); ear.bed("room", .22 * calm * api.inside); if (walk.in(api.along).floor === "water") ear.bed("drip", .22);
      groan -= dt * (1 - quiet); if (groan > 0) return; groan = 6 + r() * 12; if (quiet > .3 || dread > .75) return; const a = r() * 6.283, d = 5 + r() * 7, c = camera.position, list = out > .5 ? ["owl", "gust", "tree", "twig", "crows"] : ["groan", "creak", "board", "groan", "creak"]; ear.play({ name: list[Math.floor(r() * list.length)], at: V(c.x + Math.cos(a) * d, c.y + (out > .5 ? 2 : -.4 + 2.6 * r()), c.z + Math.sin(a) * d), gain: .5 + r() * .5 }, now);
    },
    // Every place seen once, small, from the middle of it, so that nothing is fetched for the first time while you are looking.
    *rehearse(renderer) { let i = 0; for (const p of places) { const at = p.at + Math.min(2, p.long * .4); api.settle(at); api.place(at); reveal(); camera.position.copy(out.at); for (const yaw of [0, 1.6, 3.1, -1.6]) { camera.rotation.set(-.05, out.yaw + yaw, 0, "YXZ"); camera.updateMatrixWorld(true); api.render(renderer, { width: 96, height: 54 }); } yield ++i / places.length; } api.settle(0); },
    dispose() { dispose(); },
  }));
  return api;
}
