import * as THREE from "three";
import { createNight } from "./ride-night.js";
import { createRidePicture } from "./ride-picture.js";
import { createBody, EYE } from "./ride-body.js";
import { createNerves } from "./ride-nerves.js";
import { createWardrobe } from "./ride-wardrobe.js";
import { createDesk } from "./ride-desk.js";
import { createLanterns } from "./ride-lanterns.js";
import { createMotes, createSparks, createFlames, createSmoke, createArc } from "./ride-fx.js";
import { createPuppet } from "./ride-puppet.js";
import { createLegs } from "./ride-legs.js";
import { createSpider } from "./ride-spider.js";
import { INNER } from "./ride-screen.js";

// The theatre both attractions are run in: the night and its lights, the
// players, the smoke, and you, with your eyes, your hands, your torch and your
// nerves. It knows nothing of where you are being taken. The hayride
// (ride-stage.js) and the Hollow House (hollow/hollow-stage.js) each put their
// own ground under it and say in which order a moment goes; `run` holds the
// parts of a moment that are the same for both.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// The way a neck gets there: never round through the back, but a little past it if that is where it already is.
const round = (yaw, from) => { let best = yaw; for (const y of [yaw - Math.PI * 2, yaw + Math.PI * 2]) if (Math.abs(y) < 3.7 && Math.abs(y - from) < Math.abs(best - from)) best = y; return best; };

export function createTheatre({ models, pictures, who = "natalie", seed = 5, gentle = false }) {
  const night = createNight(), picture = createRidePicture(night), U = night.uniforms, wood = new THREE.Scene(), r = dice(seed);
  const wardrobe = createWardrobe(night, pictures, models), desk = createDesk(night), flames = createFlames(night), sparks = createSparks(night), smoke = createSmoke(night), motes = createMotes(night), nerves = createNerves({ seed, gentle }), lanterns = createLanterns({ models, material: wardrobe.lanterns(), desk });
  wood.add(flames.mesh, sparks.mesh, motes.group); const legs = createLegs({ models, material: wardrobe.legs() }); wood.add(legs.group);
  const body = createBody({ models, materialOf: (n) => wardrobe.of(n), skin: wardrobe.scan("hands"), torchMaterial: wardrobe.scan("torch"), who }); body.torch.userData.casts = false; const seat = new THREE.Group(); seat.name = "where you are"; seat.rotation.order = "YXZ"; wood.add(seat); seat.add(body.hands.bones); wood.add(body.hands.meshes);
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, .045, 60); camera.rotation.order = "YXZ"; camera.layers.enable(INNER);
  const sets = new Map(), actors = new Map(), said = [], arcs = [], shove = { y: 0, z: 0, vy: 0, vz: 0 }; let bolt = null;
  // the one lamp a fright comes with
  const hit = desk.lamp({ always: true, colour: [1, 1, 1], level: 0, reach: 60 }), air = U.uAirColour.value.clone(), airs = U.uAir.value.clone(), moon = U.uMoonColour.value.clone(), sky = U.uSky.value.clone(); hit.follow = null;
  const api = {
    night, picture, wood, seat, body, nerves, desk, flames, sparks, smoke, motes, wardrobe, lanterns, legs, camera, sets, screens: [], actors, models, pictures, r, who, gentle, voice: who === "shane" ? "m" : "f", cues: null, out: null,
    time: 0, along: 0, speed: 0, inside: 0,
    // Where the scenes would have you look, and how hard they insist: `strict` does not give way to your own look.
    gaze: { at: V(), weight: 0, speed: 1, strict: 0 }, neck: { yaw: 0, pitch: -.06, vy: 0, vp: 0, weight: 0, ease: 1, strict: 0 }, wide: 0, kick: { yaw: 0, pitch: 0, roll: 0, vy: 0, vp: 0, vr: 0 }, lens: 0, bank: 0, rattle: 0, steady: false,
    // The light you carry with you, 0 to 1 each: what the scenes turn down when the lights fail. And the night's own: fog, sky and moon as shares of what they are.
    power: { torch: 1, wagon: 1, head: 1, fail: 1 }, mood: { fog: 1, sky: 1, moon: 1 },
    look(at, weight = 1, speed = 1, strict = 0) { const g = api.gaze; if (weight * (1 + strict) < g.weight * (1 + g.strict)) return; g.at.copy(at); g.weight = weight; g.speed = speed; g.strict = strict; },
    // The light a fright comes with: one lamp, struck where it stands, gone within the second. `at` may be a function, to go with what it lights.
    strike(at, colour, level = 1, seconds = .9, hold = 0) { hit.follow = typeof at === "function" ? at : null; hit.at.copy(hit.follow ? at() : at); hit.colour.set(...colour); hit.level = level; hit.keep = hold; hit.tail = seconds; if (hold) hit.long = 0; else hit.fade(0, seconds); },
    // Lightning, and a lurch of what you are on.
    bolt(power = 1) { bolt = { t: 0, power: power * (gentle ? .35 : 1) }; }, jerk(v = 1) { shove.vz += 2.4 * v; shove.vy += 1.1 * v; api.kick.vp -= 1.3 * v; },
    actor(name, key = "") { const id = name + key; if (!actors.has(id)) { const a = name === "spider" ? createSpider({ models, legs, material: wardrobe.figure("spider"), seed: actors.size + 1 }) : createPuppet({ models, material: wardrobe.figure(name), name }); a.id = id; wood.add(a.mesh); a.show(false); actors.set(id, a); } return actors.get(id); },
    // Ask for a sound. `at` is a place in the world, or nothing for one inside your own head.
    say(name, options = {}) { const { at = null, ...more } = options; said.push({ name, at: at ? at.clone() : null, aboard: at?.aboard ? at.aboard.clone() : null, of: at?.of ?? null, t: api.time, ...more }); }, heard: () => said.splice(0),
    // A fright: the nerves take it, the hands do it.
    fright(power = 1, { at = null, act = "startle", burn = 0, left = true } = {}) { const p = nerves.startle(power), k = api.kick, side = at ? Math.sign(seat.worldToLocal(at.clone()).x - .13) || 1 : 1; if (!api.steady) { k.vy += side * 1.5 * p; k.vp += 1.9 * p; k.vr += side * -1.1 * p; } if (act) body.act(act, { power: Math.min(1, .35 + p * .75), left, at: at ? seat.worldToLocal(at.clone()) : null }); if (burn) picture.burn(burn); api.cues?.company.startled(power, at); return p; },
    // Put up what one scene is played in, at its place `p` ({ id, at, stop, leap, frame: { x, y, z, yaw } }). `build` is handed the shop and draws as if it stood by itself; `lie` says how that lies where it goes (null: just so), and the shop's own `more`.
    mount(p, build, lie = null, more = {}) {
      if (sets.has(p.id)) return sets.get(p.id); const group = new THREE.Group(); group.name = `set ${p.id}`; group.position.set(p.frame.x, p.frame.y ?? 0, p.frame.z); group.rotation.y = p.frame.yaw; group.updateMatrixWorld(true); wood.add(group);
      const v3 = (v) => v.isVector3 ? v : V(...v), here = lie ? (v) => lie.at(v3(v)) : v3, hung = (o) => ({ ...o, at: here(o.at), ...(o.look ? { look: here(o.look) } : {}) });
      const shop = { night, group, sparks, wardrobe, models, lie, of: (n) => wardrobe.of(n), place: p, stage: api, desk: { lamp: (o) => desk.lamp(hung(o)), beam: (o) => desk.beam(hung(o)) }, flames: { light: (at, o) => flames.light(here(at), o) },
        smoke: { pour: (at, o) => smoke.pour(() => group.localToWorld(here(typeof at === "function" ? at() : at)), { ...o, way: V(...(o.way ?? [0, .1, 0])).transformDirection(group.matrixWorld).multiplyScalar(V(...(o.way ?? [0, .1, 0])).length()) }) },
        arc: (a, b, o = {}) => { const arc = createArc(night, o); wood.add(arc.mesh); const it = { arc, a: here(a), b: here(b), group, level: 1, wild: .16, ...o }; arcs.push(it); return it; },
        pumpkins: (list, options) => lanterns.row(group, list.map(([x, y, z, ...more]) => { const v = here([x, y, z]); return [v.x, v.y, v.z, ...more]; }), options), ...more };
      const hands = build(shop) ?? {}, P = V(), M = new THREE.Matrix4();
      if (lie) for (const child of group.children) {
        if (/^pumpkins/.test(child.name) || child.userData.placed) continue; if (child.isInstancedMesh) { for (let i = 0; i < child.count; i++) { child.getMatrixAt(i, M); P.setFromMatrixPosition(M); M.setPosition(here(P)); child.setMatrixAt(i, M); } continue; }
        if (child.position.lengthSq() > 0) { child.position.copy(here(child.position)); continue; }
        child.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { P.fromBufferAttribute(a, i); P.copy(here(P)); a.setXYZ(i, P.x, P.y, P.z); } m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); });
      }
      const set = { ...hands, id: p.id, along: p.at, stop: p.stop, leap: p.leap, group, frame: p.frame, lie, world: (x, y, z, out = V()) => group.localToWorld(out.copy(here(V(x, y, z)))) }; sets.set(p.id, set); return set;
    },
    render(renderer, { width, height, to = null } = {}) {
      const a = width / height, take = () => { api.fill?.(); picture.render(renderer, wood, camera, { seconds: api.time, width, height, to }); }; if (Math.abs(camera.aspect - a) > 1e-3) { camera.aspect = a; camera.updateProjectionMatrix(); } for (const m of actors.values()) if (m.mesh) m.mesh.updateMatrixWorld?.(); take();
      // a film within the ride is taken by the light of this moment and seen in the next; the very first of it is not waited for
      for (const c of api.screens) if (c.due(api.time)) { const fresh = c.fresh; c.expose(renderer, api.time); if (fresh) take(); }
    },
    dispose() { api.cues?.dispose(); for (const c of api.screens) c.dispose(); for (const a of actors.values()) a.dispose(); for (const a of arcs) a.arc.dispose(); lanterns.dispose(); legs.dispose(); body.dispose(); flames.dispose(); sparks.dispose(); motes.dispose(); wardrobe.dispose(); picture.dispose(); wood.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) m.geometry?.dispose(); }); },
  };

  // The parts of a moment, in the order they are to be gone through.
  const run = {
    // What there is of lightning just now, over what there is anyway.
    flash(dt, flash = 0) { if (!bolt) return flash; bolt.t += dt; const u = bolt.t; flash = Math.max(flash, bolt.power * (Math.exp(-u * 9) + .75 * Math.exp(-(((u - .42) / .07) ** 2)) + .25 * Math.exp(-Math.max(0, u - .42) * 3) * (u > .42 ? 1 : 0))); if (u > 2) bolt = null; return flash; },
    // The lurch you have been given, on top of `jolt`.
    lurch(dt, still, jolt) { const h = Math.min(dt, .05); shove.vy += (-shove.y * 190 - shove.vy * 11) * h; shove.y += shove.vy * h; shove.vz += (-shove.z * 60 - shove.vz * 9) * h; shove.z += shove.vz * h; return Math.abs(shove.y) + Math.abs(shove.z) > 1e-4 && !still ? V(0, clamp(shove.y, -.08, .08), clamp(shove.z, -.12, .12)).add(jolt ?? V()) : jolt; },
    nerves(dt, dread) { for (const e of nerves.tick(dt, dread)) if (e.type === "beat") api.say("heart", { force: e.force }); else if (e.type === "breath") api.say("breath", { force: e.force, let: e.let }); },
    // The neck: drawn to whatever the scenes would have you see, unless you are looking elsewhere yourself; and it wanders, as eyes do. Returns where you look, and how far off that is.
    neck(dt, look, still = false) {
      const T = api.time, focus = api.gaze.weight > .4 ? clamp(api.gaze.at.distanceTo(camera.position), .34, 8) : 8;
      const g = api.gaze, n = api.neck, e = camera.position, w = seat.rotation.y, on = g.weight > .001, h = Math.max(dt, 1e-4), dart = !api.steady && !still ? nerves.dart : null, hunt = dart && !on ? dart : null, mad = dart ? nerves.panic : 0; if (hunt) { n.ease = 1.5 + nerves.panic; n.strict = 0; } if (on) { n.ease = g.speed; n.strict = g.strict; } const dx = g.at.x - e.x, dz = g.at.z - e.z, idle = still ? 0 : 1, high = smooth(.55, .2, Math.hypot(dx, dz) / Math.max(.05, Math.abs(g.at.y - e.y))), ty = hunt ? hunt.yaw : (on ? round(turnTo(w, Math.atan2(-dx, -dz)), n.yaw) * (1 - high) + n.yaw * high + mad * .05 * Math.sign(dart?.yaw ?? 0) * (1 - g.strict) : .1 * idle * Math.sin(T * .43) * Math.sin(T * .19 + 1)), tp = hunt ? hunt.pitch : on ? Math.atan2(g.at.y - e.y, Math.hypot(dx, dz)) - seat.rotation.x * (api.out ? 1 : .4) : -.07 + .025 * idle * Math.sin(T * .31 + 2);
      n.weight += ((on ? g.weight : hunt ? .85 : 0) - n.weight) * (1 - Math.exp(-h * (on ? 5 : hunt ? 9 : 1.6))); const f = (on ? g.speed : hunt ? n.ease : .45) * 6.2832, m = Math.max(1, Math.ceil(h * f / .4)), q = h / m; for (let i = 0; i < m; i++) { n.vy += ((ty - n.yaw) * f * f - 2 * .94 * f * n.vy) * q; n.yaw += n.vy * q; n.vp += ((tp - n.pitch) * f * f - 2 * .94 * f * n.vp) * q; n.pitch += n.vp * q; }
      const own = clamp(Math.hypot(look.yaw, look.pitch) / .55), give = 1 - own * (1 - n.strict), base = on || hunt || n.weight > .02 ? 1 : 1 - own; look = { yaw: look.yaw * (1 - n.strict * n.weight) + n.yaw * give * base, pitch: look.pitch * (1 - n.strict * n.weight) + n.pitch * give * base };
      const k = api.kick; for (const [a, v] of [["yaw", "vy"], ["pitch", "vp"], ["roll", "vr"]]) { const o = 13; for (let i = 0; i < m; i++) { k[v] += (-k[a] * o * o - 2 * .5 * o * k[v]) * q; k[a] += k[v] * q; } } const z = still ? 0 : nerves.shock * .016 + nerves.tremble * .0016; look.yaw += k.yaw + z * Math.sin(T * 47) * Math.sin(T * 13.7); look.pitch += k.pitch + z * Math.sin(T * 53 + 1) * Math.sin(T * 11.9); const heave = api.steady || still ? 0 : 1; look.pitch += heave * (nerves.breathing * (.003 + .013 * nerves.panic) + .004 * nerves.pulse * nerves.fear); api.bank += (heave * clamp(-n.vy * .022, -.07, .07) - api.bank) * (1 - Math.exp(-h * 8)); if (on && g.strict >= .8 && focus < .8) api.rattle = Math.max(api.rattle, .6 * nerves.shock); { const v = heave * api.rattle * (gentle ? 0 : 1); look.yaw += v * .055 * Math.sin(T * 41 + Math.sin(T * 13) * 2); look.pitch += v * .042 * Math.sin(T * 37 + 1 + Math.sin(T * 17) * 2); api.tilt = v * .05 * Math.sin(T * 33 + 2); api.rattle *= Math.exp(-h * 7); } api.looking = look; api.tilt += k.roll + api.bank; g.weight = 0; g.strict = 0;
      return { look, focus };
    },
    // Your hands and your head, and the camera that looks out of it.
    stand(dt, { look, focus, jolt = null, still = false, offset = null }) {
      const did = body.tick(dt, api.time, { look, nerves, jolt, still, offset, focus, loose: api.out?.loose ?? 0, swing: api.out?.swing ?? 0 }); if (did) api.say(did);
      camera.position.copy(body.eye); seat.localToWorld(camera.position); const tip = api.out ? 1 : .4; camera.rotation.set(look.pitch + seat.rotation.x * tip, seat.rotation.y + look.yaw, seat.rotation.z * (api.out ? 1 : .5) + body.now.roll + (api.tilt ?? 0), "YXZ"); const D = api.dream; if (D) { camera.position.copy(D.at); camera.rotation.set(D.pitch + look.pitch * .3, D.yaw + look.yaw * .3, D.roll ?? 0, "YXZ"); } { const fov = 72 + api.wide - (still ? 0 : 5.5 * smooth(.35, 1, nerves.dread) - 7 * nerves.shock ** 2) + api.lens; if (Math.abs(fov - camera.fov) > .01) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * (fov > camera.fov ? 14 : api.narrows ?? 1.6))); camera.updateProjectionMatrix(); } } camera.updateMatrixWorld(true);
    },
    // The torch, what comes back of it off yourself, the lightning, the air, and the lamp of a fright.
    light(dt, flash) {
      const eye = camera.position, aim = camera.getWorldDirection(V()), right = V(1, 0, 0).applyQuaternion(camera.quaternion), up = V(0, 1, 0).applyQuaternion(camera.quaternion), t = api.power.torch * api.power.fail;
      U.uTorchAt.value.copy(seat.localToWorld(body.torchAt.clone())); U.uTorchAim.value.copy(body.torchAim).applyQuaternion(seat.quaternion).normalize(); U.uTorchColour.value.set(1, .86, .66).multiplyScalar(120 * t);
      U.uNearAt.value.copy(eye).addScaledVector(right, -.1).addScaledVector(up, .3).addScaledVector(aim, -.12); U.uNearColour.value.set(1, .8, .58).multiplyScalar(.055 * (.2 + .8 * t)); U.uFlashColour.value.set(.5, .6, .9).multiplyScalar(flash);
      U.uAirColour.value.copy(air).multiplyScalar(api.mood.sky); U.uAir.value.x = airs.x * api.mood.fog; U.uAir.value.w = airs.w * api.mood.fog; U.uMoonColour.value.copy(moon).multiplyScalar(api.mood.moon); U.uSky.value.copy(sky).multiplyScalar(api.mood.sky); if (hit.keep > 0 && (hit.keep -= dt) <= 0) hit.fade(0, hit.tail); if (hit.follow && hit.level > .01) hit.at.copy(hit.follow());
    },
    // Everybody who is out there, and then whatever hangs on them.
    players(dt) { const T = api.time; for (const a of actors.values()) if (a.mesh.visible && !a.frozen) { if (a.name === "spider") a.tick(dt, T); else a.tick(dt, { still: a.still ?? false }); } api.cues?.after(dt, T); legs.end(); },
    finish(dt) {
      const T = api.time, eye = camera.position, aim = camera.getWorldDirection(V()); desk.tick(dt, T, eye); flames.tick(eye); sparks.tick(dt); smoke.tick(dt, eye, aim); lanterns.tick(T); motes.strength = 1; motes.roof = api.inside;
      for (const c of api.screens) c.tick(dt);
      for (const a of arcs) { a.arc.level.value = a.group.visible ? a.level : 0; if (a.arc.level.value > .01) a.arc.tick(a.group.localToWorld(V().copy(a.a)), a.group.localToWorld(V().copy(a.b)), eye, T, a.wild); else a.arc.mesh.visible = false; }
      const e = picture.eye; e.open = nerves.open; e.squeeze = nerves.squeeze; e.pulse = nerves.pulse; e.daze = nerves.daze; e.burn *= Math.exp(-dt * 1.1);
    },
  };
  // Your eye put where `out` says it is, or on the bale of a wagon.
  const sit = (o, wagon = null) => { if (o) { seat.rotation.set(o.pitch ?? 0, o.yaw, o.roll ?? 0, "YXZ"); seat.position.copy(o.at).sub(V(EYE.x, EYE.y, EYE.z).applyQuaternion(seat.quaternion)); } else { seat.position.copy(wagon.position); seat.quaternion.copy(wagon.quaternion); } seat.updateMatrixWorld(true); };
  return { api, run, sit, U };
}
