import * as THREE from "three";

// What you hear. The scenes only ever ask for a sound by name and say where it
// is; how loud it is, how it comes through the trees, and what your own breath
// and heart are doing meanwhile is settled here.
//
// It never looks at a clock of its own: tick(now, …) is told the moment, so the
// same code plays live and renders a recording (an OfflineAudioContext) that
// matches its pictures to the frame. You sit at the middle, facing -z, and
// everything is placed around you: a sound behind your left ear is behind it.
//
// The mix is made for fright, and there is a ceiling on it. What frightens is
// the step from quiet to loud, so the night is kept low and falls away before a
// scare; the scare itself runs into a limiter and cannot get any louder.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, dB = (v) => 10 ** (v / 20);
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Every one-shot in the pack is as loud as every other, and so is every loop.
// This is by how much each is turned up or down from there, in decibels.
export const MIX = Object.freeze({
  // the blows
  shriek: 5, roar: 5, lunge: 5, boom: 6, stab: 4, split: 3, hit: 4, wail: 4, wraith: 3, "saw-rev": 4, "saw-start": 1, "scream-f": 2, "scream-m": 2, thunder: 3, cannon: 2, whoosh: -1, claws: -2, growl: -5, snarl: -4, title: 3, chains: -2, glass: 1, fists: 1, bones: -3, neck: -5, suck: -4, engine: 0,
  "engine-catch": -6, "engine-die": -5, "engine-crank": -8, gate: -3, slab: 0, "film-burn": 1, "earth-fall": 3, spade: -5, "saw-fail": -2, "saw-die": -4, thud: 4, palms: 1, "bus-door": 2, gallop: -2, hiss: -3, knock: 3, "knock-wood": 1, wave: 11, twang: 1, tear: -3, "cut-off": -4, chitter: -3, strain: -7, legs: -6, web: -8, tree: -5, gust: -12, bowed: -9, riser: -7, behind: -4, laugh: -5, drag: -6, soil: -5, rope: -9, blade: -3, shutter: 0, attic: -7, arc: -4,
  // the small things, which have to be listened for
  tap: -11, skitter: -8, click: -11, slap: -8, brush: -10, straw: -10, husk: -9, twig: -7, step: -9, creak: -12, lantern: -9, puff: -9, buzz: -13, whump: -8, board: -7, roof: -6, nails: -9, barefoot: -9, teeth: -8, murmur: -6, hum: -9, giggle: -8, sleeve: -7, grab: -4, bump: -9, bushes: -5, match: -7,
  // the Hollow House: its boards and doors, and who is behind them
  "step-boards": -13, "step-carpet": -15, "step-tiles": -13, "step-stone": -12, "step-water": -10, latch: -9, "door-creak": -9, "door-shut": -6, "door-slam": 5, knob: -7, pound: 2, blow: 4, groan: -11, bolt: -5, chair: -4, cloth: -12, picture: 1, tick: -13, chime: -5, "gas-out": -8, "tap-torch": -4,
  "servant-bell": -8, bells: -2, scrape: -9, "gap-breath": -13, crumbs: -12, plaster: 5, "wall-scream": 4, paper: -8, joints: -4, clack: -4, "wall-slap": 1, "caller-scream": 5, "desk-bell": -7, "hand-bell": -8, planchette: -9, rock: -10,
  squeak: -8, jingle: -12, honk: -6, trunk: 3, crank: -9, "clown-scream": 5, knuckles: -3, clank: -3, bellow: 4, snuffle: -7, sparks: -6, drum: 3, "nail-paper": -11, sits: -8,
  // far off
  owl: -10, fox: -11, crows: -12, wolf: -12, bell: -9, "thunder-far": -9, "far-scream": -6, "crowd-gasp": -10,
  // you, and who drives you
  "driver-hands": 1, "driver-count": 1, "driver-threads": 2, "gasp-f": -5, "gasp-m": -5, "yelp-f": -1, "yelp-m": -1, "whimper-f": -9, "whimper-m": -9, "relief-f": -10, "relief-m": -10, gulp: -12, heart: -19, ringing: -14,
  "music-box": -5, drumming: 15,
});
// Loops that came out quieter than the rest, brought level with them.
const FAINT = { swing: 14, wagon: 13, weeping: 12, swarm: 10, whispers: 9, flies: 10, "breath-calm-f": 3, "breath-calm-m": 3 };
// A scream is alarming because it is rough: its loudness shakes, tens of times a second. These are given a little more of it.
const ROUGH = new Set(["shriek", "wail", "roar", "wraith", "scream-f", "scream-m", "far-scream", "lunge", "wall-scream", "caller-scream", "clown-scream", "bellow"]);
const BLOWS = new Set(["shriek", "roar", "lunge", "boom", "stab", "split", "hit", "wail", "wraith", "saw-rev", "saw-start", "cannon", "thunder", "claws", "glass", "title", "earth-fall", "thud", "bus-door", "knock", "knock-wood", "plaster", "door-slam", "blow", "pound", "trunk", "picture", "wall-scream", "caller-scream", "clown-scream", "bellow"]);
// Said once and said as recorded: no second pitch for a voice or a tune.
const FIXED = /^(driver|whisper|butler|clown|music|title|heart|ringing|engine)|-(f|m)$/;
export const MOST_VOICES = 30, ROOMY = 14;

// The tail a place leaves on a sound: far trees, or a brick tunnel.
function tail(context, seconds, { early, dense, dark, seed }) {
  const rate = context.sampleRate, n = Math.ceil(seconds * rate), buffer = context.createBuffer(2, n, rate), r = dice(seed);
  for (let c = 0; c < 2; c++) {
    const x = buffer.getChannelData(c); let low = 0;
    for (let i = 0; i < n; i++) { const t = i / rate, on = r() < dense * Math.min(1, .15 + t * 4) ? 1 : 0, k = dark * (1 - .6 * t / seconds); low += ((r() * 2 - 1) * on - low) * k; x[i] = low * Math.exp(-6.2 * t / seconds); }
    for (const [at, gain] of early) { const i = Math.floor(at * (1 + .07 * c * (r() - .3)) * rate); if (i < n) for (let k = 0; k < 40 && i + k < n; k++) x[i + k] += gain * (r() * 2 - 1) * Math.exp(-k / 9); }
    for (let i = 0, f = Math.floor(.002 * rate); i < f; i++) x[i] *= i / f;
  }
  return buffer;
}

// `indoors`: papered rooms as well as trees and stone, for a stage that says which it is (`echo`).
export function createRideSound({ context, pack, out = null, seed = 1, volume = .8, gentle = false, indoors = false }) {
  const r = dice(seed * 977 + 5), node = (kind, set = {}) => { const n = context[`create${kind}`](); for (const [k, v] of Object.entries(set)) if (n[k] instanceof Object && "value" in n[k]) n[k].value = v; else n[k] = v; return n; };
  // the desk: beds and world pass through your ears (which can ring), your own voice does not
  const master = node("Gain", { gain: volume }), ceiling = node("DynamicsCompressor", { threshold: -7, knee: 3, ratio: 20, attack: .0015, release: .16 }), trim = node("Gain", { gain: dB(-1.4) }), ears = node("BiquadFilter", { type: "lowpass", frequency: 20000, Q: .4 }), hush = node("Gain"), beds = node("Gain"), world = node("Gain"), own = node("Gain"), blow = node("Gain", { gain: gentle ? dB(-10) : 1 }), bite = node("WaveShaper", { oversample: "2x" });
  bite.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5) / Math.tanh(1.5)); beds.connect(hush).connect(ears); world.connect(ears); blow.connect(bite).connect(ears); ears.connect(ceiling); own.connect(ceiling); ceiling.connect(trim).connect(master).connect(out ?? context.destination);
  const wood = node("Gain", { gain: .5 }), stone = node("Gain", { gain: 0 }), room = node("Gain", { gain: 0 }), sends = node("Gain"); for (const [bus, t] of [[wood, tail(context, 1.5, { early: [[.071, .5], [.113, .36], [.171, .3], [.262, .2], [.39, .12]], dense: .10, dark: .34, seed: 11 })], [stone, tail(context, 1.9, { early: [[.009, .8], [.014, .7], [.022, .6], [.031, .5], [.047, .4]], dense: 1, dark: .22, seed: 23 })], ...(indoors ? [[room, tail(context, .62, { early: [[.006, .9], [.011, .7], [.017, .55], [.026, .4]], dense: .8, dark: .30, seed: 37 })]] : [])]) { const c = context.createConvolver(); c.buffer = t; sends.connect(c); c.connect(bus).connect(ears); }

  // the takes, unpacked as they are wanted; at 32 kHz, which is all they hold and two thirds of the room
  const takes = new Map(), last = new Map(), dock = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(1, 1, 32000), loading = new Map();
  const has = (name) => !!pack.index[name];
  function warm(names) { return Promise.all([...new Set(names)].filter((n) => has(n) && !takes.has(n)).map((n) => { if (!loading.has(n)) loading.set(n, Promise.all(pack.index[n].map(async (e) => ({ ...e, buffer: await dock.decodeAudioData(pack.cut(e.at, e.size).slice().buffer) }))).then((list) => { takes.set(n, list); loading.delete(n); })); return loading.get(n); })); }
  function forget(names) { for (const n of names) if (!loops.has(n)) takes.delete(n); }
  function take(name) { const list = takes.get(name); if (!list) return null; if (list.length === 1) return list[0]; let i = Math.floor(r() * (list.length - (last.has(name) ? 1 : 0))); if (last.has(name) && i >= last.get(name)) i++; last.set(name, i); return list[i]; }

  const voices = [], loops = new Map(), inverse = new THREE.Matrix4(), p = V(), q = V(); let time = 0, stage = null, speed = 0, was = null, far = 6, held = 0, rang = -99, missed = 0;
  const set = (param, value, soon = .03, at = time) => param.setTargetAtTime(value, at, soon);
  function put(panner, v, at, soon = .025) { if (panner.positionX) { if (soon) { set(panner.positionX, v.x, soon, at); set(panner.positionY, v.y, soon, at); set(panner.positionZ, v.z, soon, at); } else { panner.positionX.setValueAtTime(v.x, at); panner.positionY.setValueAtTime(v.y, at); panner.positionZ.setValueAtTime(v.z, at); } } else panner.setPosition(v.x, v.y, v.z); }
  // where a thing is now, as you sit: a place in the wood, a place on the wagon, or somebody's mouth
  function place(o, out) { if (o.of?.mesh && !o.of.mesh.visible && o.at) out.copy(o.at); else if (o.of?.spot) o.of.spot(o.of.at?.head !== undefined ? "head" : Object.keys(o.of.at)[0], out); else if (o.aboard) stage.wagon.localToWorld(out.copy(o.aboard)); else out.copy(o.at); return out.applyMatrix4(inverse); }
  const dull = (d) => 19000 / (1 + (d / 13) ** 1.5);
  function space(o, at, bus, send) {
    const panner = node("Panner", { panningModel: voices.filter((v) => v.panner?.panningModel === "HRTF").length < ROOMY ? "HRTF" : "equalpower", distanceModel: "inverse", refDistance: 1.6, rolloffFactor: .85, maxDistance: 90 }), air = node("BiquadFilter", { type: "lowpass", frequency: 19000, Q: .3 }), echo = node("Gain", { gain: send }); place(o, p); put(panner, p, at, 0); air.frequency.setValueAtTime(dull(p.length()), at); air.connect(panner).connect(bus); air.connect(echo).connect(sends); return { into: air, panner, air, echo };
  }
  // The dry sound falls off with distance; the wood's answer to it hardly does.
  const answer = (d) => .10 + .22 * clamp(d / 22);

  const api = {
    warm, forget, has, get ready() { return loading.size === 0; }, get voices() { return voices.length; }, get playing() { return [...loops.keys()]; }, get missed() { return missed; },
    setVolume(v) { volume = clamp(v); set(master.gain, volume, .05); }, get volume() { return volume; },
    setGentle(on) { gentle = on; set(blow.gain, on ? dB(-10) : 1, .1); },
    // One sound: `at`, `aboard` or `of` say where; without any of them it is yours, or in your head. `through` is what lies over the mouth it comes from: nothing above so many hertz gets out. `from`: not from its beginning, but so many seconds in.
    play(o, now = time) {
      const name = o.name, t = now + (o.wait ?? 0), e = o.take === undefined ? take(name) : takes.get(name)?.[o.take] ?? take(name); if (!e) { if (has(name)) { missed++; warm([name]); } return null; }
      const level = dB(MIX[name] ?? -6) * (o.gain ?? 1) * (o.force !== undefined ? .35 + .65 * o.force : 1); if (level < .003) return null;
      if (voices.length >= MOST_VOICES) { const weak = voices.reduce((a, b) => (b.level < a.level ? b : a)); if (weak.level > level) return null; weak.source.stop(t + .03); weak.end = 0; }
      const source = context.createBufferSource(); source.buffer = e.buffer; const rate = (o.rate ?? 1) * (FIXED.test(name) ? 1 : .955 + r() * .09); source.playbackRate.setValueAtTime(rate, t);
      const amp = node("Gain", { gain: 0 }), slow = gentle && BLOWS.has(name) ? .09 : .002; amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(level, t + slow); source.connect(amp); let from = amp;
      if (ROUGH.has(name) && !gentle) { const shake = node("Gain", { gain: .8 }), lfo = node("Oscillator", { frequency: 58 + r() * 34 }), deep = node("Gain", { gain: .28 }); lfo.connect(deep).connect(shake.gain); lfo.start(t); lfo.stop(t + e.long / rate + .1); amp.connect(shake); from = shake; }
      if (o.through) { const cloth = node("BiquadFilter", { type: "lowpass", frequency: o.through, Q: .6 }); from.connect(cloth); from = cloth; }
      const inHead = o.own || name === "ringing", bus = inHead ? own : BLOWS.has(name) ? blow : world, somewhere = (o.at || o.aboard || o.of) && !inHead, room = somewhere ? space(o, t, bus, answer(8)) : null; if (room) from.connect(room.into); else { from.connect(bus); if (BLOWS.has(name)) { const echo = node("Gain", { gain: .1 }); from.connect(echo).connect(sends); } }
      source.start(t, o.from ?? 0); const v = { ...o, name, level, source, amp, ...(room ?? {}), begin: t, end: t + (e.long - (o.from ?? 0)) / rate }; voices.push(v); if (name === "ringing") ring(t); return v;
    },
    // Cut something short: a tune that stops in the middle of a bar.
    cease(name, soon = .03, at = time) { for (const v of voices) if (v.name === name) { v.amp.gain.cancelScheduledValues(at); v.amp.gain.setTargetAtTime(0, at, soon / 3); v.source.stop(at + soon * 2 + .02); v.end = at + soon * 2; } },
    // A loop at this loudness, begun if it wasn't there. 0 lets it die away.
    bed(name, gain, { at = null, aboard = null, of = null, rate = 1, soon = .25, bus = beds } = {}) {
      let l = loops.get(name); const level = gain * dB((MIX[name] ?? 0) + (FAINT[name] ?? 0));
      if (!l) { if (gain < .004) return; const e = takes.get(name)?.[0]; if (!e) { if (has(name)) { missed++; warm([name]); } return; } const source = context.createBufferSource(); source.buffer = e.buffer; source.loop = true; source.loopStart = e.from ?? 0; source.loopEnd = (e.from ?? 0) + (e.loop ?? e.long); const amp = node("Gain", { gain: 0 }); source.connect(amp); const o = { at, aboard, of }, room = at || aboard || of ? space(o, time, bus, .12) : null; amp.connect(room ? room.into : bus); source.start(time, (e.from ?? 0) + r() * (e.loop ?? e.long) * .9); l = { ...o, ...(room ?? {}), source, amp, level: 0 }; loops.set(name, l); }
      if (at) l.at = at; l.want = time; l.level = level; set(l.amp.gain, level, soon); set(l.source.playbackRate, rate, .2); if (level < .002 && l.faded === undefined) l.faded = time; else if (level >= .002) l.faded = undefined;
    },
    // Everything there is to hear in this frame. `now` is the moment on the context's own clock.
    tick(now, dt, from, { engine = true } = {}) {
      time = now; stage = from; stage.camera.updateMatrixWorld(); inverse.copy(stage.camera.matrixWorld).invert(); const { nerves, cues } = stage, fear = nerves.fear, quiet = cues?.quiet ?? 0; if (dt > 0) { const v = was === null ? 0 : clamp((stage.along - was) / dt, 0, 6); speed += (v - speed) * (1 - Math.exp(-dt * 4)); was = stage.along; }
      for (const o of stage.heard()) { if (o.stop) api.cease(o.name, o.stop, now); else if (o.name === "breath") { if (o.let && fear < .72 && now - held > 3) { held = now; api.play({ name: `relief-${stage.voice}`, own: true, gain: .45 }, now); } } else if (o.name === "heart") { if (fear > .3) api.play({ name: "heart", own: true, force: o.force, gain: smooth(.3, .75, fear) * (1 + .5 * quiet) }, now); } else api.play(o, now); }
      // the night goes quiet when something is near, and before it comes there is nothing at all
      set(hush.gain, 1 - .97 * quiet, quiet > .5 ? .22 : .7); const dread = nerves.dread, inside = stage.inside ?? 0, echo = stage.echo ?? [.5 * (1 - inside), .85 * inside, 0]; set(wood.gain, echo[0], .2); set(stone.gain, echo[1], .2); set(room.gain, echo[2], .2);
      // what is always there: the wood, and what pulls you through it; or whatever the stage says is
      if (stage.around) stage.around(api, { now, dt, r, dread, quiet, speed }); else {
      api.bed("night", .16 * (1 - .75 * smooth(.35, .8, dread)) * (1 - .85 * inside)); api.bed("drip", .22 * inside);
      const run = engine ? 1 : 0, tractor = stage.tractor.getWorldPosition(q).clone(); tractor.y += 1.2; const strain = stage.strain ?? 0, turning = Math.max(smooth(.15, 1.1, speed), strain); api.bed("engine-run", .34 * run * turning * (1 + .35 * strain), { at: tractor, rate: .86 + .11 * speed + .17 * strain, soon: engine ? .25 : .05 }); api.bed("engine-idle", .28 * run * (1 - Math.max(smooth(.2, 1.2, speed), strain)), { at: tractor, rate: 1, soon: engine ? .25 : .05 }); api.bed("wagon", .16 * smooth(.1, 1.6, speed), { aboard: V(0, .7, -.4), rate: .8 + .16 * speed }); }
      // your breath: quick and shallow as it gets worse, and held in a silence
      const v = stage.voice, open = nerves.held > 0 ? 0 : 1, soon = open ? .16 : .05, panic = smooth(.56, .8, fear), calm = 1 - smooth(.2, .42, fear); api.bed(`breath-calm-${v}`, .07 * calm * open, { bus: own, soon }); api.bed(`breath-tense-${v}`, .11 * (1 - calm) * (1 - panic) * open, { bus: own, soon, rate: .94 + .2 * fear }); api.bed(`breath-panic-${v}`, .15 * panic * open, { bus: own, soon, rate: .84 + .22 * fear });
      for (const [name, b] of cues?.beds ?? []) api.bed(name, .3 * b.gain, { at: b.at ?? null, bus: name === "pulse" || name === "strings" ? world : beds });
      // and now and then, a long way off
      if (!stage.around) far -= dt * (1 - quiet) * (1 - inside); if (far < 0) { far = 5 + r() * 11; if (quiet < .3) { const a = r() * 6.283, d = 14 + r() * 26, list = dread < .4 ? ["owl", "owl", "fox", "crows", "wolf", "twig", "gust", "tree"] : ["twig", "tree", "gust", "gust", "creak"]; const c = stage.camera.position; api.play({ name: list[Math.floor(r() * list.length)], at: V(c.x + Math.cos(a) * d, c.y + 2 + r() * 4, c.z + Math.sin(a) * d), gain: .6 + r() * .5 }, now); } }
      for (let i = voices.length - 1; i >= 0; i--) { const s = voices[i]; if (now > s.end + .1) { voices.splice(i, 1); continue; } if (s.panner && now >= s.begin - .1) { place(s, p); put(s.panner, p, now); set(s.air.frequency, dull(p.length()), .05); s.echo.gain.setTargetAtTime(answer(p.length()), now, .05); } }
      for (const [name, l] of loops) { if (l.want < now - 1e-6) { set(l.amp.gain, 0, .3); l.level = 0; l.faded ??= now; l.want = now; } if (l.faded !== undefined && now - l.faded > 3) { l.source.stop(now); loops.delete(name); continue; } if (l.panner) { place(l, p); put(l.panner, p, now); set(l.air.frequency, dull(p.length()), .05); } }
    },
    stop(at = time) { for (const v of voices) try { v.source.stop(at); } catch {} for (const l of loops.values()) try { l.source.stop(at); } catch {} voices.length = 0; loops.clear(); was = null; speed = 0; },
    dispose() { api.stop(); takes.clear(); master.disconnect(); },
  };
  // A blow to the head: a moment of nothing, then all of it from under water, slowly coming back.
  function ring(t) { if (t - rang < 3) return; rang = t; const f = ears.frequency; f.cancelScheduledValues(t); f.setValueAtTime(20000, t); f.exponentialRampToValueAtTime(170, t + .05); f.setValueAtTime(170, t + .5); f.exponentialRampToValueAtTime(900, t + 1.6); f.exponentialRampToValueAtTime(20000, t + 4.2); }
  return api;
}

// The names a scene asks for, read out of the scene itself: so a new one can't be forgotten when its sounds are fetched.
export function soundsOf(pack, ...scenes) {
  const found = new Set(); for (const f of scenes) for (const [, word] of String(f).matchAll(/["'`]([a-z][a-z0-9-]*)["'`]/g)) for (const n of [word, `${word}-f`, `${word}-m`]) if (pack.index[n]) found.add(n);
  return [...found];
}
// Heard anywhere on the ride.
export const ALWAYS = Object.freeze(["night", "drip", "engine-run", "engine-idle", "wagon", "breath-calm", "breath-tense", "breath-panic", "heart", "gasp", "yelp", "scream", "whimper", "relief", "gulp", "owl", "fox", "crows", "wolf", "twig", "gust", "tree", "creak", "bump", "brush", "slap", "click", "ringing", "hit", "boom", "stab"].flatMap((n) => [n, `${n}-f`, `${n}-m`]));
