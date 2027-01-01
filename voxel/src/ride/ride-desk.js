import * as THREE from "three";
import { LAMPS, SPOTS } from "./ride-night.js";

// The lighting desk. Every lamp the sets have is a channel here: it has a place,
// a colour and a level, it can be faded, struck or made to fail (`mute`, 0 to 1), and each frame
// the few that matter most are put before the shaders. Lamps shine all round;
// beams have an aim, a cone, a leaf-shaped break-up, and one of them at a time
// casts real shadows.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wave = (t, s) => .5 + .5 * Math.sin(t + s) * Math.sin(t * 1.73 + s * 2.1);
const hashed = (n) => { const s = Math.sin(n * 91.345 + 17.13) * 47453.5453; return s - Math.floor(s); };
// How each kind of light wavers, by the clock. None makes more than three flashes in any second.
export const FLICKS = Object.freeze({
  fire: (t, s) => .74 + .3 * wave(t * 7.3, s * 9) * wave(t * 3.1, s * 4) + .1 * Math.sin(t * 11 + s * 20),
  candle: (t, s) => .86 + .14 * wave(t * 5.1, s * 7) - .22 * Math.max(0, Math.sin(t * .9 + s * 11) - .82) * 5 * wave(t * 13, s),
  // a tube that will not last the night: it goes out for a moment every second or three
  tube: (t, s) => { const cell = Math.floor(t / .42 + s * 10), u = t / .42 + s * 10 - cell, out = hashed(cell + s * 31) < .27, was = hashed(cell - 1 + s * 31) < .27; const a = out ? .06 : 1, b = was ? .06 : 1; return b + (a - b) * clamp(u * 5) - (out ? 0 : .06 * wave(t * 23, s)); },
  // it breathes, slowly
  breath: (t, s) => .62 + .38 * Math.sin(t * 1.25 + s * 6.28),
  storm: (t, s) => { const u = (t * .31 + s) % 1; return .12 + 1.4 * Math.exp(-u * 22) + .7 * Math.exp(-(((u - .16) / .03) ** 2)); },
});

export function createDesk(night, { spots = SPOTS } = {}) {
  const U = night.uniforms, lamps = [], beams = [], eye = new THREE.Vector3(), q = new THREE.Vector3(), w = new THREE.Vector3(); let most = Math.min(SPOTS, spots), key = null, seeds = 0, calm = false;
  const channel = (list, o) => {
    const c = { at: new THREE.Vector3(), colour: new THREE.Vector3(1, 1, 1), level: 1, flick: null, seed: (seeds++ * .618) % 1, now: 0, reach: 30, group: null, from: 0, to: 0, t: 0, long: 0, shine: null, mute: 0, ...o };
    if (Array.isArray(o.at)) c.at = new THREE.Vector3(...o.at); if (Array.isArray(o.colour)) c.colour = new THREE.Vector3(...o.colour);
    // Go to a level over so many seconds.
    c.fade = (to, seconds = .6) => { if (seconds <= 0) { c.level = to; c.long = 0; return c; } c.from = c.level; c.to = to; c.t = 0; c.long = seconds; return c; };
    c.drop = () => { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); if (key === c) key = null; }; c.world = (out = new THREE.Vector3()) => { out.copy(c.at); return c.group ? out.applyMatrix4(c.group.matrixWorld) : out; };
    list.push(c); return c;
  };
  return {
    lamps, beams, set spots(n) { most = Math.min(SPOTS, n); }, set calm(v) { calm = v; }, get key() { return key; },
    lamp: (o) => channel(lamps, { always: false, ...o }),
    // `wide` and `soft` in degrees and as a share; `leaves` 0 to 1; `shadow` true for a light worth its own shadows.
    beam: (o) => { const b = channel(beams, { aim: new THREE.Vector3(0, -1, 0), look: null, wide: 24, soft: .5, leaves: 0, shadow: false, ...o }); if (Array.isArray(o.aim)) b.aim = new THREE.Vector3(...o.aim); if (Array.isArray(o.look)) b.look = new THREE.Vector3(...o.look); return b; },
    tick(dt, time, viewer) {
      eye.copy(viewer); for (const c of lamps) step(c, dt, time); for (const c of beams) step(c, dt, time);
      const L = []; for (const c of lamps) { if (c.now <= .004) continue; c.world(q); const d2 = q.distanceToSquared(eye); if (d2 > c.reach * c.reach) continue; L.push([c, (c.always ? 1e6 : 1) * c.now * (c.colour.x + c.colour.y + c.colour.z) / (d2 + 8), q.clone(), fade(d2, c.reach)]); } L.sort((a, b) => b[1] - a[1]);
      for (let i = 0; i < LAMPS; i++) { const l = L[i]; if (!l) { U.uLampColour.value[i].set(0, 0, 0); U.uLampAt.value[i].set(0, -99, 0); continue; } U.uLampAt.value[i].copy(l[2]); U.uLampColour.value[i].copy(l[0].colour).multiplyScalar(l[0].now * l[3]); U.uLampColour.value[i].x = Math.max(1e-5, U.uLampColour.value[i].x); }
      const B = []; for (const c of beams) { if (c.now <= .004) continue; c.world(q); const d2 = q.distanceToSquared(eye); if (d2 > 1600) continue; B.push([c, c.now * (c.colour.x + c.colour.y + c.colour.z) / (d2 + 40), q.clone(), fade(d2, 40)]); } B.sort((a, b) => b[1] - a[1]);
      // the light with the shadows is not swapped for another lightly
      const able = B.filter((b) => b[0].shadow), held = able.find((b) => b[0] === key); key = able.length ? (held && held[1] > able[0][1] * .55 ? held : able[0])[0] : null; if (key) { const i = B.findIndex((b) => b[0] === key); B.unshift(...B.splice(i, 1)); }
      const n = Math.min(most, B.length); U.uSpots.value = n; U.uKeyOn.value = key ? 1 : 0;
      for (let i = 0; i < n; i++) { const [c, , at, near] = B[i]; U.uSpotAt.value[i].copy(at); if (c.look) { w.copy(c.look); if (c.group) w.applyMatrix4(c.group.matrixWorld); w.sub(at); } else { w.copy(c.aim); if (c.group) w.transformDirection(c.group.matrixWorld); } U.uSpotAim.value[i].copy(w).normalize(); U.uSpotColour.value[i].copy(c.colour).multiplyScalar(c.now * near); const out = c.wide * Math.PI / 180; U.uSpotCone.value[i].set(Math.cos(out), Math.cos(out * (1 - c.soft)) + 1e-4, c.leaves); }
    },
  };
  function fade(d2, reach) { return clamp((reach * reach - d2) / (reach * reach * .35)); }
  // (`free`: it goes by its own clock, when all the others have been stopped: night.lag)
  function step(c, dt, now) { const time = now - (c.free ? 0 : night.lag); if (c.long) { c.t += dt; const u = clamp(c.t / c.long); c.level = c.from + (c.to - c.from) * u * u * (3 - 2 * u); if (u >= 1) c.long = 0; } const f = c.flick ? (typeof c.flick === "function" ? c.flick(time, c.seed) : FLICKS[c.flick](time, c.seed)) : 1; c.now = c.group && !c.group.visible ? 0 : Math.max(0, c.level * (1 - c.mute) * (calm ? .7 + .3 * f : f) * (c.group?.userData.lit ?? 1)); if (c.shine) c.shine.value = c.now; }
}
