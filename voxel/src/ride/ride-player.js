import * as THREE from "three";
import { rideModels, ridePictures } from "./ride-pack.js";
import { createRideStage, SEATED } from "./ride-stage.js";
import { EVERYTHING, CHAPTERS, billKey, chaptersFor } from "./ride-bill.js";
import { SCENES, HOME } from "./ride-scenes.js";
import { createRideSound, soundsOf, ALWAYS } from "./ride-sound.js";
import { takePhoto } from "./ride-photo.js";
import { createOpening, heard as openingHeard } from "./ride-intro.js";

// The hayride by itself, from climbing aboard to the lights going out: it keeps
// the clock, drives the tractor, listens to where you look, fetches each
// scene's sounds before you get there, and sees that the picture keeps up.
// It draws no buttons; ride-house.js does that.
export { CHAPTERS, chaptersFor };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// How fast the tractor goes: slower past each set, to a stand at the breakdown, away from there as fast as it can, and quietly up to the gate again.
// It has weight: it gathers way and loses it, and it eases off for a bend before it is in it. `bend(along)` is how hard the lane turns.
export const PULL = 1.3, BRAKE = 1.7;
export function driver(places, length, bend = () => 0) {
  const slow = places.filter((p) => p.id !== "clearing").map((p) => p.at), stops = places.filter((p) => p.stop !== undefined).map(({ id, stop, hold }) => ({ id, stop, hold })).sort((a, b) => a.stop - b.stop), home = length + places.find((p) => p.id === "gate").at + HOME.stand;
  let along = 0, now = null, there = null, pace = null;
  return {
    get pace() { return pace ?? 0; }, get along() { return along; }, get arrived() { return there; }, home, stops,
    // Where it last stood, and how many seconds ago it got there; and whether its engine is dead.
    get stalled() { return now?.id ?? null; }, get stall() { return now ? now.T : null; }, get dead() { return now?.id === "clearing" && now.T < now.hold; },
    put(at, standing = false) { along = at; there = null; pace = standing ? 0 : null; now = null; for (const p of stops) if (at > p.stop) now = { ...p, T: p.hold + 60 }; },
    // `crawl`: no faster than this, while a scene asks for it. `leap`: so far further on, and nobody the wiser.
    tick(dt, crawl = null, leap = 0) {
      along += leap;
      let v = 1; for (const at of slow) { const x = along - at; if (Math.abs(x) < 30) v -= .58 * Math.exp(-((x < 0 ? x / 8 : x / 3.2) ** 2)); } const k = Math.max(Math.abs(bend(along)), Math.abs(bend(along + 1.6)), Math.abs(bend(along + 3))); let speed = 1.55 * Math.max(.3, v) * (1 - .32 * smooth(.07, .26, k)); if (crawl !== null) speed = Math.min(speed, crawl);
      // a dying engine lets it roll to a stand; a web just stops it
      const next = !now || now.T >= now.hold ? stops.find((p) => !now || p.stop > now.stop) : null; if (next) { const left = next.stop - along; if (left < .02) now = { ...next, T: 0 }; else if (left < 8) speed = Math.min(speed, next.id === "clearing" ? Math.max(.09, Math.sqrt(Math.max(0, left) * .5)) : Math.max(.12, Math.sqrt(Math.max(0, left) * 1.3))); }
      if (now) { const u = now.T - now.hold; if (u < 0) speed = 0; else if (now.id === "clearing") { speed = Math.max(1.4 * (1 - smooth(15, 18, u)) + .95 * smooth(15, 18, u), 0) + 1.6 * Math.exp(-u / 5) * Math.min(1, u * 1.4); if (u < .02) speed = .1; } else if (u < 5) speed = Math.max(crawl === null ? speed : 0, Math.min(crawl ?? 9, (.75 + 2.3 * Math.exp(-u / 3)) * Math.min(1, .1 + u * 1.5))); now.T += dt; }
      const left = home - along; if (left < 3) speed = Math.min(speed, Math.max(.06, Math.sqrt(Math.max(0, left) * .36))); if (left < .03) { speed = 0; there = (there ?? 0) + dt; } const still = (now && now.T <= now.hold) || there !== null; pace = still ? 0 : pace === null ? speed : pace + clamp(speed - pace, -BRAKE * dt, PULL * dt); along += pace * dt; return pace;
    },
  };
}

// What is on. The hayride, unless it is told of something else (hollow/hollow-show.js): how its stage is put up and what drives you through it, where you can begin, what each scene is, and what comes before and after.
export const HAYRIDE = Object.freeze({
  first: "gate", chapters: CHAPTERS, everything: EVERYTHING, key: billKey, scenes: SCENES, also: { gate: SCENES.home }, always: ALWAYS, seat: SEATED, near: 22, over: HOME.over, indoors: false,
  stage: createRideStage, drive: (s) => driver(s.places, s.lane.length, s.lane.bend), opening: createOpening, openingHeard, photo: takePhoto,
});

export function createRidePlayer({ canvas, packs, touch = false, show = HAYRIDE, onEnd = () => {}, onFright = () => {}, onBeat = () => {}, onLost = () => {}, onOpened = () => {}, onAsk = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); running = false; if (!gone) onLost(); });
  const models = rideModels(packs.models), pictures = ridePictures(packs.pictures, { half: touch });
  let opening = null, stage = null, made = "", drive = null, running = false, last = 0, frame = 0, ended = false, sound = null, context = null, volume = .85, chosen = "auto", step = "high", scale = 1, best = 1, slowFor = 0, fastFor = 0, mean = 16, shown = 0, gone = false, raising = null, asked = null;
  // your own look: where you have pushed it, where your head has got to, and how long since you last moved it
  const goal = { yaw: 0, pitch: 0 }, own = { yaw: 0, pitch: 0 }, held = { x: 0, y: 0 }; let idle = 99;
  const size = { w: 16, h: 9 };

  // ---- getting ready ------------------------------------------------------------------------------
  // Somebody may have walked away while it was still being put up: then the work stops at the next breath.
  const here = async (waited) => { const got = await waited; if (gone) throw new Error("nobody is waiting for the wagon any more"); return got; }, breathe = () => here(new Promise((done) => { const c = new MessageChannel(); c.port1.onmessage = done; c.port2.postMessage(0); }));
  // Every program the ride will need, begun together and waited for: a browser that can, makes them side by side.
  async function programs(s, tell) {
    const { wood, camera, picture } = s, waiting = new Set(), both = []; const note = (set) => { for (const m of set) waiting.add(m); };
    note(renderer.compile(wood, camera)); wood.traverse((m) => { const d = m.isMesh && m.material.userData?.depth; if (d) both.push([m, m.material, d]); }); for (const [m, , d] of both) m.material = d; note(renderer.compile(wood, camera)); for (const [m, was] of both) m.material = was; if (s.opening) note(renderer.compile(s.opening.wood, s.opening.camera)); note(picture.prepare(renderer));
    const all = waiting.size, since = performance.now(); while (waiting.size && !gone && performance.now() - since < 90000) { for (const m of waiting) { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) waiting.delete(m); } tell(1 - waiting.size / all); if (waiting.size) await new Promise((r) => setTimeout(r, 30)); }
  }
  // A rehearsal in an empty wood: each set drawn once, small, with everybody in it, so that nothing is fetched for the first time while you are looking.
  async function rehearse(s, tell) {
    const seen = [...s.actors.values()], was = seen.map((a) => a.mesh.visible); let i = 0; for (const a of seen) a.mesh.visible = true;
    const { camera } = s; if (s.rehearse) { for (const share of s.rehearse(renderer)) { tell(share); await breathe(); } } else for (const p of s.places) { s.place(p.at + SEATED - 3); s.wagon.updateMatrixWorld(true); for (const set of s.sets.values()) set.group.visible = set.id === p.id; camera.position.set(.13, 2.3, 1.32); s.wagon.localToWorld(camera.position); for (const side of [.9, -.9]) { camera.rotation.set(-.05, s.wagon.rotation.y + side, 0, "YXZ"); camera.updateMatrixWorld(true); s.render(renderer, { width: 96, height: 54 }); } tell(++i / s.places.length); await breathe(); }
    seen.forEach((a, k) => { a.mesh.visible = was[k]; });
  }
  async function build({ who, gentle, bill = show.everything }, tell) {
    const key = `${who} ${gentle} ${show.key(bill)}`; if (made === key && !stage.used) return; const old = stage; stage = null; made = ""; await breathe();
    const s = show.stage({ models, pictures, who, gentle, show: bill, seed: 5 + Math.floor(Math.random() * 90) }), steps = s.steps(); raising = s; s.picture.choose(step); let n = 0; for (const [name, make] of steps) { tell("make", n++ / steps.length, name); await breathe(); make(); }
    tell("make", 1, "opening"); await breathe(); try { await document.fonts?.load("600 40px Fraunces"); } catch { /* another face will do */ } await here(); if (show.opening) s.opening = show.opening(s).build();
    tell("paint", 0); await here(pictures.ready(renderer, (v) => tell("paint", v))); tell("light", 0); await here(programs(s, (v) => tell("light", v))); await rehearse(s, (v) => tell("walk", v)); s.opening?.rehearse(renderer, { width: 96, height: 54 }); old?.opening?.dispose(); old?.dispose(); stage = s; raising = null; made = key; s.used = false; hear(s); drive = show.drive(s); put(show.chapters[0]);
  }
  // The heart and the frights are felt as well as heard, where there is something to feel them with.
  function hear(s) { const heard = s.heard, fright = s.fright; s.heard = () => { const list = heard(); for (const o of list) if (o.name === "heart" && s.nerves.fear > .5) onBeat(o.force); return list; }; s.fright = (power, o) => { onFright(power); return fright(power, o); }; }

  // ---- sound ----------------------------------------------------------------------------------------
  function openSound({ gentle }) {
    if (!context) { const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!Context) return null; context = new Context({ latencyHint: "interactive" }); try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* only some have one */ } }
    if (!sound) sound = createRideSound({ context, pack: packs.sounds, volume, gentle, indoors: show.indoors, seed: 1 + Math.floor(Math.random() * 900) }); sound.setGentle(gentle); return sound;
  }
  // (a scene says what other functions it is made of in `with`: their sounds are its own)
  const needs = (id) => [...soundsOf(packs.sounds, ...[show.scenes[id], show.also[id]].filter(Boolean).flatMap((c) => [c.play, ...(c.with ?? [])])), ...(id === show.first && show.openingHeard && !stage?.used ? soundsOf(packs.sounds, show.openingHeard) : [])]; let fetched = ""; const always = typeof show.always === "function" ? show.always(packs.sounds) : show.always;
  // The scene you are in and the next one are kept unpacked; what is behind you is let go.
  function fetchSounds(id) { if (!sound || fetched === id) return; fetched = id; const all = stage.places, at = all.findIndex((p) => p.id === id), want = new Set([...always, ...needs(id), ...needs(all[(at + 1) % all.length].id)]); sound.forget(Object.keys(packs.sounds.index).filter((n) => !want.has(n))); return sound.warm(want); }
  const whichScene = (near = show.near) => { let id = show.first; for (const p of stage.places) if (drive.along - show.seat - p.at > -near) id = p.id; return id; };

  // ---- the ride itself ------------------------------------------------------------------------------
  function put(chapter) {
    const p = stage.places.find((q) => q.id === chapter.id), at = p.at + chapter.from + show.seat; drive.put(at, chapter.id === show.first); goal.yaw = goal.pitch = own.yaw = own.pitch = 0; idle = 99; ended = false; stage.seated = false;
    for (let i = 20; i > 0; i--) stage.tick(1 / 30, { along: at - .8 * i / 30, stall: drive.stall, stalled: drive.stalled }); stage.heard();
  }
  // The titles are over, or somebody has had enough of them.
  function opened(cut) { if (!opening) return; opening.close(); opening = null; stage.nerves.shut(.7); if (cut) sound?.stop(context.currentTime); onOpened(cut); }
  function advance(dt) {
    if (opening) { opening.tick(dt); if (sound && context.state === "running") sound.tick(context.currentTime + .012, dt, opening.ear, { engine: false }); else opening.ear.heard(); if (opening.over) opened(false); return; }
    drive.tick(dt, stage.way ?? stage.crawl, stage.leap); idle += dt; const back = idle > 2.4 ? 1 - Math.exp(-dt * 1.3) : 0; goal.yaw = clamp(goal.yaw + held.x * dt * 2.1, -3.05, 3.05); goal.pitch = clamp(goal.pitch + held.y * dt * 1.5, -1.05, 1.3); if (held.x || held.y) idle = 0; goal.yaw -= goal.yaw * back; goal.pitch -= goal.pitch * back; const k = 1 - Math.exp(-dt * 15); own.yaw += (goal.yaw - own.yaw) * k; own.pitch += (goal.pitch - own.pitch) * k;
    stage.tick(dt, { along: drive.along, look: { yaw: own.yaw, pitch: own.pitch }, stall: drive.stall, stalled: drive.stalled }); if (sound && context.state === "running") sound.tick(context.currentTime + .012, dt, stage, { engine: !drive.dead && !stage.dark }); else stage.heard();
    if ((stage.ask ?? null) !== asked) onAsk(asked = stage.ask ?? null);
    if (!ended && drive.arrived !== null && drive.arrived > show.over) { ended = true; onEnd(); }
  }
  function draw() { const w = Math.max(16, Math.round(size.w * dpr() * scale)), h = Math.max(9, Math.round(size.h * dpr() * scale)); if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false); if (opening) { renderer.info.reset(); opening.render(renderer, { width: w, height: h }); shown++; return; } const a = w / h; stage.wide = 2 * 57.29578 * Math.atan(a > 1.3 ? Math.min(.7265, 1.303 / a) : Math.max(.7265, Math.min(1.12, .62 / a))) - 72; renderer.info.reset(); stage.render(renderer, { width: w, height: h }); shown++; }
  const dpr = () => Math.min(globalThis.devicePixelRatio || 1, stage?.picture.steps.dpr ?? 1);
  // Keep the picture moving: when it falls behind, fewer dots first and then fewer lights; when there is time to spare, back up again, but only in a quiet moment.
  function pace(ms) {
    mean += (ms - mean) * .06; if (chosen !== "auto" || shown < 40) return; if (mean > 24) { slowFor++; fastFor = 0; } else if (mean < 17.4) { fastFor++; slowFor = 0; } else slowFor = fastFor = 0;
    if (slowFor > 40) { slowFor = 0; shown = 0; if (scale > .72 || step === "low") scale = Math.max(step === "low" ? .42 : .7, scale * (mean > 45 ? .7 : .86)); else { step = step === "high" ? "middle" : "low"; scale = step === "low" ? .9 : .95; stage.picture.choose(step); } best = Math.min(best, scale + .1); mean = 18; }
    else if (fastFor > 420 && scale < best && stage.nerves.dread < .45) { fastFor = 0; shown = 0; scale = Math.min(best, scale * 1.12); }
  }
  // How long a frame of this wood takes here, measured before you climb on.
  function measure() {
    const gl = renderer.getContext(), one = new Uint8Array(4), time = (n) => { const from = performance.now(); for (let i = 0; i < n; i++) draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return (performance.now() - from) / n; };
    if (chosen !== "auto") { step = chosen; scale = 1; stage.picture.choose(step); return; } step = touch ? "middle" : "high"; scale = 1; best = 1; stage.picture.choose(step); time(1); let ms = time(3);
    for (const next of touch ? ["low"] : ["middle", "low"]) { if (ms < 15) break; step = next; stage.picture.choose(step); time(1); ms = time(3); } while (ms > 17 && scale > .5) { scale *= .84; ms = time(2); } best = Math.max(scale, .5);
  }
  function loop(now) { if (!running) return; frame = requestAnimationFrame(loop); const ms = Math.min(400, now - last); last = now; if (ms <= 0) return; const dt = Math.min(.18, ms / 1000), n = Math.max(1, Math.ceil(dt / .05)); for (let i = 0; i < n; i++) advance(dt / n); draw(); pace(ms); if ((shown & 31) === 0) fetchSounds(whichScene(show.hears))?.catch(() => {}); }

  const api = {
    renderer, get stage() { return stage; }, get drive() { return drive; }, get sound() { return sound; }, get context() { return context; }, get running() { return running; }, get ended() { return ended; }, get quality() { return { step, scale: +scale.toFixed(2), ms: +mean.toFixed(1), size: [canvas.width, canvas.height] }; },
    // Everything the ride needs, for this rider. `tell(part, share, name)` hears how far it has got.
    async prepare(options, tell = () => {}) { api.pause(); await build(options, tell); openSound(options); tell("sound", 0); await here(fetchSounds(show.first)); measure(); draw(); tell("ready", 1); },
    chapter: (id) => (stage?.places.some((p) => p.id === id) ? show.chapters.find((c) => c.id === id) : undefined), get at() { return stage ? whichScene() : show.first; },
    // Climb on at one of the scenes. A stage that has been ridden is put away and a clean one built.
    async board(id, options, tell = () => {}) { api.pause(); opening?.close(); opening = null; sound?.stop(context.currentTime); await build(options, tell); openSound(options); const chapter = api.chapter(id) ?? show.chapters[0]; put(chapter); fetched = ""; await here(fetchSounds(chapter.id)); draw(); },
    // Must be called from a click or a tap the first time: that is what lets a page make a sound.
    wake() { return context?.resume(); },
    ride() { if (running || !stage) return; stage.used = true; running = true; last = performance.now(); mean = 16; shown = 0; context?.resume(); frame = requestAnimationFrame((now) => { last = now; loop(now + .001); }); },
    // The opening titles, before the gate: `ride()` runs them first. `skip()` goes straight to the wagon.
    titles() { if (!stage?.opening || stage.used) return false; opening = stage.opening; opening.start(); opening.tick(1e-3); draw(); return true; }, skip() { opened(true); }, get opening() { return opening; },
    pause() { if (!running) return; running = false; cancelAnimationFrame(frame); context?.suspend(); },
    look(dx, dy) { goal.yaw = clamp(goal.yaw - dx, -3.05, 3.05); goal.pitch = clamp(goal.pitch - dy, -1.05, 1.3); idle = 0; }, hold(x, y) { held.x = x; held.y = y; },
    // A press that is not a look: for whatever the scene has asked of you, if it has.
    get ask() { return stage?.ask ?? null; }, tap() { if (running && !opening) stage?.tap?.(); },
    resize(w, h) { size.w = Math.max(16, w); size.h = Math.max(9, h); if (stage && !running) draw(); }, setVolume(v) { volume = v; sound?.setVolume(v); }, setQuality(name) { chosen = name; if (stage && name !== "auto") { step = name; scale = 1; stage.picture.choose(name); if (!running) draw(); } },
    // What the camera on the front board had of you: { picture, caption, alt }. For when the ride is over, for it leaves the wood as the photo needed it.
    photograph(size) { if (!stage || running || !show.photo) return null; try { return show.photo(stage, renderer, size); } catch (e) { console.warn(e); return null; } },
    // For checking it without a clock: so many seconds in one go, unseen.
    advance(seconds, dt = 1 / 30) { stage.used = true; for (let t = 0; t < seconds; t += dt) advance(dt); }, draw,
    // Everything put away, and the graphics card given back at once rather than when the page is next tidied up.
    dispose() { if (gone) return; gone = true; api.pause(); sound?.dispose(); context?.close().catch(() => {}); for (const s of new Set([stage, raising])) { s?.opening?.dispose(); s?.dispose(); } stage = raising = null; pictures.dispose(); models.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
  return api;
}
