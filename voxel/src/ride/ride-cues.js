import * as THREE from "three";
import { createKit } from "./ride-kit.js";
import { createDeadArms } from "./ride-arms.js";
import { createCompany } from "./ride-company.js";
import { reaching } from "./ride-puppet.js";
import { INNER, UNSEEN } from "./ride-screen.js";

// The prompt corner. Every scene in ride-scenes.js is handed one of these: it
// keeps the scene's own diary (what has happened, and how long ago), and it is
// the scene's way to the lights, the sounds, the players and your nerves. When
// you have left a set, everything the scene touched is put back.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// `company` puts together who is with you, and `more(s, set)` hands every scene whatever else it can ask for: the Hollow House brings its own of both.
export function createCues(stage, SCENES, { gentle = false, company: gather = createCompany, more = null } = {}) {
  const { wagon, tractor, wardrobe, models, desk, wood, body, nerves } = stage, company = gather(stage), arms = createDeadArms({ night: stage.night, pictures: stage.pictures, models, wardrobe, scene: wood }), scenes = new Map(), beds = new Map(), hangers = [], fails = []; let dread = 0, quiet = 0, torchOut = null;
  const kitted = (seed, draw, name) => { const k = createKit({ seed }); draw(k); return k.build((n) => wardrobe.of(n), { name }); };
  const beside = (x, y, z, out = V()) => { const v = wagon.localToWorld(out.set(x, y, z)); v.aboard = V(x, y, z); return v; };

  function scene(id, set) {
    const diary = new Map(), undo = [], mine = [], lamps = [], channels = [...desk.lamps, ...desk.beams].filter((c) => c.group === set.group).map((c) => [c, c.level]);
    // something held in a hand, put there after everybody has moved; and gone with the scene
    const hang = (m, f) => { hangers.push(f); undo.push(() => { wood.remove(m); const i = hangers.indexOf(f); if (i >= 0) hangers.splice(i, 1); }); };
    const s = {
      id, set, stage, gentle, age: 0, missed: 0,
      // --- what the farm has paid for
      get tier() { return stage.show.tier; }, bought: (what) => stage.show.scares.includes(what), still: false, beds, undo: (f) => undo.push(f),
      // --- the diary
      first(name, when = true) { if (!when || diary.has(name)) return false; diary.set(name, stage.time); return true; }, has: (name) => diary.has(name), since: (name) => diary.has(name) ? stage.time - diary.get(name) : -1,
      // 1 and falling to 0 over so many seconds, from so long after it happened.
      pulse: (name, after, long) => { const u = diary.has(name) ? (stage.time - diary.get(name) - after) / long : -1; return u >= 0 && u < 1 ? 1 - u : 0; },
      on(name, after) { const key = `${name} +${after}`; if (diary.has(key) || !diary.has(name) || stage.time - diary.get(name) < after) return false; diary.set(key, stage.time); return true; },
      // --- places: in the set, on the wagon, yours, the driver's, a player's eyes
      at: (x, y, z) => set.world(x, y, z), under: (x, z) => set.lie.under(set.lie.bend(x, z), z), beside, me: () => set.group.worldToLocal(stage.camera.position.clone()), driver: () => { const v = tractor.localToWorld(V(0, 2.08, -.3)); v.of = company.driver; return v; },
      eyes(a, up = 0) { a.root.updateWorldMatrix(true, false); const face = a.at?.head !== undefined, v = a.spot(face ? "head" : "body", V()); if (face) v.addScaledVector(a.facing("head", V()), .085); v.y += .05 + up; v.of = a; return v; },
      towards: (p) => Math.atan2(stage.camera.position.x - p.x, stage.camera.position.z - p.z),
      // --- players
      actor(name, key = "") { const a = stage.actor(name, `${id}${key}`); mine.push(a); return a; },
      stand(a, x, y, z, turn = 0) { if (a.root.parent !== wood) wood.add(a.root); a.root.position.copy(set.world(x, y, z)); a.root.rotation.set(0, set.frame.yaw + turn, 0); a.root.updateWorldMatrix(true, false); return a; },
      aboard(a) { wagon.add(a.root); a.root.rotation.set(0, 0, 0); return a; }, arm: (o) => arms.make(o),
      face: faceAt,
      // Send a hand to a place in the world. `hand` is the rest of an arm's pose: elbow, wrist, tilt, twist, curl, spread, thumb.
      reach(a, arm, place, hand = [.35, .1, 0, 0, .75, .15, .4], turns = 3, bounce = .9) { a.to({ [arm]: [...reaching(a, arm, place), ...hand] }, turns, bounce, [arm]); },
      // Only a camera sees it (ride-screen.js), or everybody.
      unseen(a, on = true) { a.mesh.layers.set(on ? UNSEEN : 0); return a; },
      // An arm that only you see, and no camera.
      inner(o) { const a = arms.make(o); a.arm.mesh.layers.set(INNER); a.hold.traverse((m) => m.layers.set(INNER)); return a; },
      // --- light
      lamp(o) { const l = desk.lamp({ level: 0, reach: 34, ...o }); lamps.push(l); return l; }, strike: (at, colour, level, seconds, hold) => stage.strike(at, colour, level * (gentle ? .4 : 1), seconds, hold), flash: (power) => stage.bolt(power),
      // the tractor's lamp and the wagon's lantern can fail with the rest
      head: { set mute(v) { stage.power.head = 1 - v; } }, candle: { set mute(v) { stage.power.wagon = 1 - v; } },
      out(list, seconds) { fails.push({ list: list.filter(Boolean), from: stage.time, to: stage.time + seconds }); }, torch(level, seconds) { torchOut = { level, from: stage.time, to: stage.time + seconds }; },
      // --- sound
      say: (name, options = {}) => stage.say(name, options), partner: (line, wait = 0, more) => company.speak(line, wait, more), mine: (what, gain = 1) => stage.say(`${what}-${stage.voice}`, { gain, own: true }), cease: (name, soon = .03) => stage.say(name, { stop: soon }), bed(name, gain, { at = null } = {}) { if (gain > .004) beds.set(name, { gain, at }); }, hush(v) { quiet = Math.max(quiet, v); },
      // --- you
      dread(v) { dread = Math.max(dread, v); }, look: stage.look, zoom(v, speed = 1.6) { if (-v < stage.lens) { stage.lens = -v; stage.narrows = speed; } }, act: (name, o) => body.act(name, o), hold: (seconds) => nerves.hold(seconds), stare: (seconds) => nerves.stare(seconds), jerk: (v) => stage.jerk(v), rattle: (v) => { stage.rattle = Math.max(stage.rattle, v); }, fright: (power, o) => stage.fright(power * (gentle ? .5 : 1), o),
      // --- the company, and things
      driverAway: (v) => company.away(v), driverRound: (v) => company.round(v), mate: company.mate ?? NOBODY(stage),
      carried(name, a, bone, drop = .4, size = 1) { const m = new THREE.Mesh(models.geometry(name, "near"), wardrobe.scan(name)); m.scale.setScalar(size); m.frustumCulled = false; wood.add(m); const p = V(), was = V(), swing = V(), v = V(); hang(m, (dt, t) => { m.visible = a.mesh.visible; if (!m.visible) { was.set(0, 0, 0); return; } a.spot(bone, p); if (was.lengthSq()) { v.copy(p).sub(was).multiplyScalar(-9); swing.addScaledVector(v.sub(swing), 1 - Math.exp(-dt * 5)); } was.copy(p); m.rotation.set(clamp(swing.z, -.5, .5) + .05 * Math.sin(t * 2.3), a.root.rotation.y, clamp(-swing.x, -.5, .5) + .05 * Math.sin(t * 1.9 + 1)); m.position.copy(V(0, -drop * size, 0).applyEuler(m.rotation)).add(p); }); return m; },
      late: (f) => hang(new THREE.Object3D(), f),
      // A thing off the props table, to be put where you like.
      prop(name, parent = wood, size = 1) { const m = new THREE.Mesh(models.geometry(name, "near"), wardrobe.scan(name)); m.scale.setScalar(size); m.frustumCulled = false; m.visible = false; parent.add(m); undo.push(() => parent.remove(m)); return m; },
      // A light in each of its eyes, on the eyes' own bones. Returns how bright they are.
      shine(a, colour = [.84, 1, .90], size = .0054, out = .0150) {
        const m = wardrobe.glow(`eyes ${a.name}`, { still: true, soft: 3.2 }); undo.push(() => { m.level.value = 0; }); m.level.value = 0; if (a.shining) return m.level; a.shining = true;
        const g = new THREE.SphereGeometry(size, 12, 8), n = g.attributes.position.count, shade = new Float32Array(n * 4); for (let i = 0; i < n; i++) shade.set([...colour, 1], i * 4); g.setAttribute("shade", new THREE.BufferAttribute(shade, 4)); g.scale(1, 1, .5);
        for (const [bone, , at] of models.of(a.name).bones) if (/^eye_[lr]$/.test(bone)) { const eye = new THREE.Mesh(g, m); eye.frustumCulled = false; eye.userData.casts = false; wood.add(eye); a.carry(eye, bone, new THREE.Matrix4().makeTranslation(at[0], at[1], at[2] + out)); eye.visible = a.mesh.visible; }
        return m.level;
      },
      thread() { const g = kitted(3, (k) => k.tube("linen", [[0, 0, 0], [0, .5, 0], [0, 1, 0]], .0028, { sides: 5, tone: 1.9 }), "thread"); g.visible = false; wagon.add(g); undo.push(() => { g.visible = false; }); return g; },
      saw: (a) => { const g = buildSaw(kitted); wood.add(g); const R = V(), L = V(), way = V(), up = V(), m = new THREE.Matrix4(); hang(g, (dt, t) => { const lie = g.userData.lie; g.visible = !!lie || a.mesh.visible; if (!g.visible) return; if (lie) { const j = .004 * lie.shake; g.position.copy(lie.at); g.position.x += Math.sin(t * 190) * j; g.position.y += Math.abs(Math.sin(t * 170)) * j; g.rotation.set(0, lie.turn + Math.sin(t * 31) * .05 * lie.shake, 0); return; } a.spot("hand_r", R); a.spot("hand_l", L); way.copy(L).sub(R).normalize(); a.facing("spine_03", up); way.addScaledVector(up, .22).normalize(); up.set(0, 1, 0).addScaledVector(way, -way.y).normalize(); m.lookAt(V(), way, up); g.quaternion.setFromRotationMatrix(m); const j = .003; g.position.copy(R).addScaledVector(way, .02).add(V(Math.sin(t * 190) * j, Math.sin(t * 170 + 1) * j, 0)); }); return g; },
      drops: () => createDrops(kitted, stage),
      close() { for (const a of mine) a.show(false); for (const l of lamps) l.level = 0; for (const [c, level] of channels) { c.level = level; c.long = 0; c.mute = 0; } for (const f of undo) f(); },
    };
    if (more) Object.defineProperties(s, Object.getOwnPropertyDescriptors(more(s, set))); return s;
  }

  const api = {
    beds, company, scenes, arms, get dread() { return dread; }, get quiet() { return quiet; },
    // Everything is made before the ride sets off, so that nothing has to be made during it.
    open(id) { const set = stage.sets.get(id); if (!set || scenes.has(id) || !SCENES[id]) return; const s = scene(id, set); s.play = SCENES[id].play(s); scenes.set(id, s); s.live = false; },
    tick(dt, { stall = null, stalled = null } = {}) {
      dread = 0; quiet = 0; stage.lens = 0; stage.narrows = 1.6; stage.leap = 0; beds.clear(); const t = stage.time;
      for (const [id, s] of scenes) {
        const set = s.set, d = stage.lane.wrap(stage.along - stage.SEATED - set.along) - s.missed, { from, to } = SCENES[id], here = d > from && d < to; if (!here) { if (s.live) { s.close(); scenes.delete(id); api.open(id); } continue; } if (!s.live) { s.live = true; s.born = t; } s.age = t - s.born;
        let T = stalled === null || stalled === id ? stall : null; if (set.stop !== undefined && T === null) { const left = stage.lane.wrap(set.stop - stage.along); if (left > 0 && left < 3.6) T = -left; else if (left <= 0) T = s.stopped ?? null; } s.play(d, dt, t, T);
      }
      for (let i = fails.length - 1; i >= 0; i--) { const f = fails[i], left = f.to - t, v = left <= 0 ? 0 : left < .16 ? (Math.sin(left * 60) > 0 ? .8 : .3) : 1; for (const c of f.list) c.mute = v; if (left <= 0) fails.splice(i, 1); }
      let cap = 1; if (torchOut) { const left = torchOut.to - t; cap = left <= 0 ? 1 : left < .2 ? (Math.sin(left * 50) > .2 ? .7 : torchOut.level) : torchOut.level; if (left <= 0) torchOut = null; } stage.power.fail = cap;
      arms.tick(dt, t); company.tick(dt, t, Math.max(dread, nerves.dread));
    },
    after(dt, t) { for (const h of hangers) h(dt, t); company.after(dt, t); },
    reset() { for (const [id, s] of [...scenes]) { s.close(); scenes.delete(id); api.open(id); } fails.length = 0; torchOut = null; Object.assign(stage.power, { torch: 1, wagon: 1, head: 1, fail: 1 }); Object.assign(stage.mood, { fog: 1, sky: 1, moon: 1 }); stage.lens = 0; company.away(false); },
    dispose() { arms.dispose(); company.dispose(); },
  };
  return api;
}

// From the top of the neck to the middle of the face: how far up, and how far out.
const FACES = { hollow: [.13, .06], hood: [.085, .085], any: [.06, .085] };
// Shift the whole of a player so that the middle of its face is at a place in the world, whatever the rest of it is doing.
export function faceAt(a, place) {
  a.root.updateWorldMatrix(true, false); const [up, out] = FACES[a.name] ?? FACES.any, v = a.spot("head", V()), crown = v.clone().sub(a.spot("neck_01", V())).normalize(), size = a.root.scale.x; v.addScaledVector(crown, up * size).addScaledVector(a.facing("head", V()), out * size);
  const to = a.root.parent; a.root.position.add(to.worldToLocal(place.clone()).sub(to.worldToLocal(v))); a.root.updateWorldMatrix(true, false); return a;
}

// Where there is no figure for the one beside you, there is nobody to be told anything.
const NOBODY = (stage) => ({ feel() {}, watch() {}, take() {}, say() {}, gape() {}, startle() {}, get face() { return stage.wagon.localToWorld(V(-.62, 2.28, 1.34)); } });

// A chainsaw, an old one: the grip at the middle of its own space, the bar along -z.
function buildSaw(kitted) {
  return kitted(77, (k) => {
    k.board("paint", 0, .02, -.17, .13, .15, .22, { tone: [.2, .045, .025], worn: .006 }); k.board("rust", .005, .015, -.05, .1, .11, .06, { tone: .4 }); k.turned("rust", [[.0, .0], [.045, .005], [.05, .05], [.03, .06]], { sides: 14, tone: .5 });
    k.tube("rust", [[0, 0, .05], [0, .055, .02], [0, .06, -.05], [0, .05, -.09]], .013, { sides: 8, tone: .35 }); k.tube("rust", [[-.08, .02, -.24], [-.085, .13, -.25], [0, .17, -.25], [.085, .13, -.25], [.08, .02, -.24]], .011, { sides: 8, tone: .35 }); k.tube("rust", [[.075, 0, -.12], [.11, -.01, -.1], [.12, -.01, -.06]], .017, { sides: 9, tone: .8 });
    // the bar and its chain
    const long = .5, half = .044, z0 = -.27; k.sheet("rust", 14, 2, (u, v) => { const z = z0 - u * long, w = half * (u > .92 ? Math.sqrt(Math.max(0, 1 - ((u - .92) / .08) ** 2)) : 1); return [.004, -.01 + (v - .5) * 2 * w, z]; }, { tone: [.62, .7, .8] }); k.sheet("rust", 14, 2, (u, v) => { const z = z0 - u * long, w = half * (u > .92 ? Math.sqrt(Math.max(0, 1 - ((u - .92) / .08) ** 2)) : 1); return [-.004, -.01 + (v - .5) * 2 * w, z]; }, { flip: true, tone: [.62, .7, .8] });
    for (let i = 0; i < 46; i++) { const t = i / 46, a = t * 2; let y, z, lean; if (a < .92) { z = z0 - a / .92 * long * .93; y = half + .004; lean = 0; } else if (a < 1.08) { const q = (a - .92) / .16 * Math.PI; z = z0 - long * .93 - Math.sin(q) * half; y = Math.cos(q) * (half + .004); lean = q; } else { z = z0 - (2 - a) / .92 * long * .93; y = -half - .004; lean = Math.PI; } k.board("rust", 0, y - .01, z, .009, .011, i % 2 ? .012 : .008, { lean, tone: i % 2 ? .7 : .4, worn: .001 }); }
  }, "saw");
}

// What falls on the back of your hand: pulp, off something that is over you.
function createDrops(kitted, stage) {
  const list = [0, 1].map((i) => { const g = kitted(60 + i, (k) => k.turned("pulp", [[.0008, -.5], [.3, -.38], [.48, -.1], [.46, .12], [.26, .36], [.0008, .5]], { sides: 12, tone: 1 }), "drop"); g.visible = false; stage.wood.add(g); return { g, at: null, x: .052 + .016 * i, y: .012 - .02 * i }; }), p = V(), q = V();
  return { fall(i) { list[i].at = stage.time; list[i].g.visible = true; }, tick() {
    for (const o of list) { if (o.at === null) continue; const t = stage.time - o.at - .28, hand = stage.body.hands.left; hand.spot(o.x, o.y, .0135, p); if (t < 0) { o.g.position.copy(p); o.g.position.y += -t * (3.4 - t * 3); o.g.scale.set(.005, .016, .005); o.g.quaternion.identity(); continue; } hand.spot(o.x, o.y, .05, q).sub(p).normalize(); const w = Math.min(1, t * 9), slide = smooth(.6, 5, t); o.g.quaternion.setFromUnitVectors(V(0, 1, 0), q); hand.spot(o.x + .004 * slide, o.y - .013 * slide, .0125, p); o.g.position.copy(p); const s = .0062 + .0030 * w; o.g.scale.set(s * (1 + .4 * w), .0062 - .0040 * w, s * (1 + .3 * w + .8 * slide)); if (t > 24) { o.g.visible = false; o.at = null; } }
  }, hide() { for (const o of list) { o.g.visible = false; o.at = null; } } };
}
