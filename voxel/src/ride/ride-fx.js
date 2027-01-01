import * as THREE from "three";
import { LIGHT_PARS, PUFFS, nightMaterial } from "./ride-night.js";

// The effects crew: smoke from the fog cannons, sparks, fire, ash and leaves in
// the air, electricity, spiders' silk and painted lettering. Smoke is not drawn
// at all: it is handed to the fog (ride-picture.js), which every light shines
// through, so a jet of it is lit from behind like the real thing.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const card = (count, attributes) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, n, array] of attributes) { const a = new THREE.InstancedBufferAttribute(array ?? new Float32Array(count * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g; };
const drawn = (geometry, material, name) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.name = name; m.userData.casts = false; return m; };
const effect = (night, name, vertexShader, fragmentShader, { uniforms = {}, blending = THREE.AdditiveBlending, side = THREE.FrontSide } = {}) => new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, uniforms: { ...night.uniforms, ...uniforms }, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending, side });
// What light there is at a point of the air, for things too small to have a side to them.
const AIRLIGHT = /* glsl */`
vec3 airlight(vec3 p, vec3 n) {
  vec3 sum = uMoonColour * .3 + uFlashColour * .4;
  { vec3 to = uTorchAt - p; float d2 = dot(to, to); vec3 L = to * inversesqrt(d2); float c = dot(-L, uTorchAim); if (c > .8) sum += uTorchColour * beam(c) / spent(d2) * torchAir(p) * (dot(n, n) > 0. ? .25 + .75 * abs(dot(n, L)) : 1.); }
  for (int i = 0; i < uSpots; i++) { vec3 to = uSpotAt[i] - p; float d2 = dot(to, to); sum += uSpotColour[i] * cone(i, -to * inversesqrt(d2)) / (d2 + 1.); }
  for (int i = 0; i < LAMPS; i++) { vec3 to = uLampAt[i] - p; sum += uLampColour[i] / (dot(to, to) + .06); }
  return sum;
}`;

// Specks of ash and damp that hang in the beams, and dead leaves coming down through them.
export function createMotes(night, { motes = 520, leaves = 46, seed = 3 } = {}) {
  const r = dice(seed), group = new THREE.Group(), fill = (n) => Float32Array.from({ length: n * 4 }, r), full = { uStrength: { value: 1 } }, roof = { uRoof: { value: 0 } };
  const dust = card(motes, [["seed", 4, fill(motes)]]); dust.instanceCount = motes;
  group.add(drawn(dust, effect(night, "motes", LIGHT_PARS + AIRLIGHT + /* glsl */`
in vec4 seed; uniform vec2 uGust; uniform float uStrength; out vec2 vAt; out vec3 vC;
void main() {
  vec3 box = vec3(9., 4.4, 9.), v = vec3(uGust.x * .16, -.035 - .05 * seed.w, uGust.y * .16); vec3 p = seed.xyz * box + v * uTime + vec3(sin(uTime * .5 + seed.w * 40.), sin(uTime * .37 + seed.x * 30.), cos(uTime * .43 + seed.z * 50.)) * .16;
  p = mod(p - uEye + box * .5, box) - box * .5 + uEye; vec4 at = viewMatrix * vec4(p, 1.); float size = mix(.0011, .0034, seed.w * seed.w), least = -at.z * .00135, s = max(size, least); vC = airlight(p, vec3(0.)) * (size * size) / (s * s) * .32 * uStrength * smoothstep(.12, .5, -at.z) * (1. - smoothstep(3., 5., -at.z));
  at.xy += position.xy * s * 1.6; vAt = position.xy; gl_Position = projectionMatrix * at;
}`, "in vec2 vAt; in vec3 vC; layout(location = 0) out highp vec4 pc_out; void main() { float k = max(0., 1. - dot(vAt, vAt)); pc_out = vec4(vC * k * k, 1.); }", { uniforms: full }), "motes"));
  const fall = card(leaves, [["seed", 4, fill(leaves)]]); fall.instanceCount = leaves;
  group.add(drawn(fall, effect(night, "leaves", LIGHT_PARS + AIRLIGHT + /* glsl */`
in vec4 seed; uniform vec2 uGust; uniform float uRoof; out vec2 vAt; out vec3 vC;
mat3 spin(vec3 a, float t) { float c = cos(t), s = sin(t); return mat3(c + a.x * a.x * (1. - c), a.x * a.y * (1. - c) + a.z * s, a.x * a.z * (1. - c) - a.y * s, a.x * a.y * (1. - c) - a.z * s, c + a.y * a.y * (1. - c), a.y * a.z * (1. - c) + a.x * s, a.x * a.z * (1. - c) + a.y * s, a.y * a.z * (1. - c) - a.x * s, c + a.z * a.z * (1. - c)); }
void main() {
  vec3 box = vec3(18., 9., 18.), v = vec3(uGust.x * .7, -.45 - .4 * seed.w, uGust.y * .7); vec3 p = seed.xyz * box + v * uTime + vec3(sin(uTime * 1.3 + seed.w * 40.), 0., cos(uTime * 1.1 + seed.y * 50.)) * .35;
  p.xz = mod(p.xz - uEye.xz + box.xz * .5, box.xz) - box.xz * .5 + uEye.xz; p.y = mod(p.y, box.y);
  mat3 m = spin(normalize(seed.zxy - .5 + vec3(.01, .02, .03)), uTime * (1.4 + 2. * seed.x) + seed.w * 6.28); vec3 q = vec3(position.x * .024, position.y * .034, abs(position.x) * .012) * (.7 + .8 * seed.w) * (1. - uRoof), n = m * normalize(vec3(position.x * .4, 0., 1.)); vec3 at = p + m * q;
  float near = distance(p, uEye); vC = airlight(p, n) * mix(vec3(.2, .1, .035), vec3(.13, .09, .05), seed.x) * smoothstep(.7, 1.5, near) * (1. - smoothstep(6., 9., near)); vAt = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
}`, "in vec2 vAt; in vec3 vC; layout(location = 0) out highp vec4 pc_out; void main() { float w = (1. - vAt.y * vAt.y) * (.72 + .28 * vAt.y); if (abs(vAt.x) > w * (.86 + .14 * sin(vAt.y * 17.))) discard; pc_out = vec4(vC * (1. - .5 * (1. - smoothstep(0., .08, abs(vAt.x)))), 1.); }", { uniforms: roof, blending: THREE.NormalBlending, side: THREE.DoubleSide }), "leaves"));
  return { group, set strength(v) { full.uStrength.value = v; }, /* under a roof no leaves come down */ set roof(v) { roof.uRoof.value = v; fall.instanceCount = v > .99 ? 0 : leaves; }, dispose() { group.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); } };
}

// Sparks: thrown, pulled down, bouncing once off the ground.
export function createSparks(night, { count = 260 } = {}) {
  const g = card(count, [["from", 3], ["to", 3], ["heat", 1]]), r = dice(71), list = [];
  const mesh = drawn(g, effect(night, "sparks", /* glsl */`in vec3 from; in vec3 to; in float heat; uniform vec3 uEye; out float vHeat; out vec2 vAt;
void main() { vec3 mid = mix(from, to, position.y * .5 + .5), way = to - from, side = normalize(cross(way + vec3(1e-5), mid - uEye)); float far = distance(mid, uEye), w = max(.0032, far * .0011); vHeat = heat * min(1., .0032 / (far * .0011) + .35); vAt = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(mid + side * position.x * w, 1.); }`,
    "in float vHeat; in vec2 vAt; layout(location = 0) out highp vec4 pc_out; void main() { float k = 1. - vAt.x * vAt.x; pc_out = vec4(mix(vec3(1.6, .22, .02), vec3(9., 5.4, 2.2), vHeat) * vHeat * k * (.4 + .6 * smoothstep(-1., .6, vAt.y)), 1.); }"), "sparks");
  return {
    mesh, get alive() { return list.length; },
    // `at` world, `way` where most of them go, `wild` how far they stray from it (0 to 1).
    burst(at, { count: n = 40, way = V(0, 1, 0), speed = 3.4, wild = .6, life = .9, drift = 0 } = {}) { for (let i = 0; i < n && list.length < count; i++) { const v = V(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(wild).add(way.clone().multiplyScalar(1 - wild * .5)).normalize().multiplyScalar(speed * (.35 + r() * .9)); list.push({ p: at.clone(), v, life: life * (.35 + r() * .9), t: 0, drift, last: at.clone() }); } },
    tick(dt) {
      for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; s.t += dt; if (s.t > s.life) { list.splice(i, 1); continue; } s.last.copy(s.p); s.v.y -= (9.8 - s.drift) * dt; s.v.multiplyScalar(1 - .9 * dt); s.p.addScaledVector(s.v, dt); if (s.p.y < .03 && s.v.y < 0) { s.p.y = .03; s.v.y *= -.32; s.v.x *= .6; s.v.z *= .6; } }
      const A = g.attributes.from.array, B = g.attributes.to.array, H = g.attributes.heat.array; list.forEach((s, i) => { const k = .028; A.set([s.p.x - s.v.x * k, s.p.y - s.v.y * k, s.p.z - s.v.z * k], i * 3); B.set([s.p.x, s.p.y, s.p.z], i * 3); H[i] = (1 - s.t / s.life) ** .7; });
      g.instanceCount = list.length; mesh.visible = list.length > 0; if (list.length) for (const k of ["from", "to", "heat"]) g.attributes[k].needsUpdate = true;
    }, dispose() { g.dispose(); mesh.material.dispose(); },
  };
}

// Fire, on cards that turn to face you: from a candle's flame to a bonfire.
export function createFlames(night, { count = 48 } = {}) {
  const g = card(count, [["place", 4], ["way", 3], ["kind", 2]]), list = [];
  const mesh = drawn(g, effect(night, "flames", /* glsl */`in vec4 place; in vec3 way; in vec2 kind; uniform vec3 uEye; out vec2 vAt; out vec2 vWay; out vec2 vKind;
void main() { vec3 to = uEye - place.xyz; to.y = 0.; to = normalize(to); vec3 side = vec3(to.z, 0., -to.x); vec3 at = place.xyz + side * position.x * way.x + vec3(0., (position.y * .5 + .5) * place.w, 0.) + to * .02; vAt = vec2(position.x, position.y * .5 + .5); vWay = way.yz; vKind = kind; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`,
    /* glsl */`in vec2 vAt; in vec2 vWay; in vec2 vKind; uniform highp sampler3D uNoise; uniform float uTime; layout(location = 0) out highp vec4 pc_out;
void main() {
  float t = (uTime + vKind.y) * (vWay.y > 2. ? 1.6 : 1.), y = vAt.y; float a = texture(uNoise, vec3(vAt.x * .22 + vWay.x, y * .34 - t * .62, vWay.x * 3. + t * .05)).r, b = texture(uNoise, vec3(vAt.x * .55 + vWay.x * 2., y * .8 - t * 1.15, .3)).r;
  float x = vAt.x + (a - .5) * (.35 + 1.7 * y) * min(1., vWay.y * .5), w = .62 * pow(max(0., 1. - y), .62) * smoothstep(-.12, .2, y + .06); float body = smoothstep(w, w * .15, abs(x)); float heat = clamp(body * (1.25 - y * .95) * (.45 + 1.1 * smoothstep(.28, .72, a * .6 + b * .5 + (1. - y) * .3)) - .16, 0., 1.);
  vec3 c = mix(vec3(1.4, .16, .01), vec3(4.2, 1.7, .28), smoothstep(.05, .5, heat)); c = mix(c, vec3(8., 5.2, 2.1), smoothstep(.5, 1., heat));
  // (and one that gives no warmth)
  vec3 cold = mix(vec3(.02, .09, 1.1), vec3(.16, 1.3, 3.4), smoothstep(.05, .5, heat)); cold = mix(cold, vec3(2.6, 5.4, 7.6), smoothstep(.5, 1., heat)); c = mix(c, cold, vKind.x); pc_out = vec4(c * heat * vWay.y * .5, 1.);
}`), "flames");
  return {
    mesh,
    // A fire at a place: change its `level` (0 out, 1 steady) as you please. `cold` ones burn blue; `free` ones go on when the night's clock is held.
    light(at, { high = 1, wide = high * .5, level = 1, group = null, cold = 0, free = false } = {}) { const f = { at, high, wide, level, seed: (list.length * .377) % 1, group, cold, free }; list.push(f); return f; },
    drop(f) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); },
    tick(eye) { let n = 0; const P = g.attributes.place.array, W = g.attributes.way.array, K = g.attributes.kind.array, q = V(); for (const f of list) { if (f.level <= .01 || n >= count || (f.group && !f.group.visible)) continue; q.copy(f.at); if (f.group) q.applyMatrix4(f.group.matrixWorld); if (q.distanceToSquared(eye) > 1100) continue; P.set([q.x, q.y, q.z, f.high * (.55 + .45 * f.level)], n * 4); W.set([f.wide, f.seed, 2 * f.level], n * 3); K.set([f.cold, f.free ? night.lag : 0], n * 2); n++; } g.instanceCount = n; mesh.visible = n > 0; if (n) g.attributes.place.needsUpdate = g.attributes.way.needsUpdate = g.attributes.kind.needsUpdate = true; },
    dispose() { g.dispose(); mesh.material.dispose(); },
  };
}

// Smoke: `jet` is a fog cannon going off, `pour` a machine left running, `puff` a single breath of it.
export function createSmoke(night) {
  const list = [], pours = [], U = night.uniforms, r = dice(19);
  const api = {
    get alive() { return list.length; },
    puff(at, { way = V(0, .3, 0), size = .35, grow = 1.1, thick = 1.6, life = 3 } = {}) { list.push({ p: at.clone(), v: way.clone(), size, grow, thick, life, t: 0 }); if (list.length > 40) list.shift(); },
    jet(at, way, { speed = 7, thick = 2.6, life = 2.6, size = .22, count = 4 } = {}) { for (let i = 0; i < count; i++) list.push({ p: at.clone(), v: way.clone().multiplyScalar(speed * (1 - i / count * .72)), size: size * (1 + i * .2), grow: 1.15, thick, life: life * (1 - i * .08), t: -i * .05 }); },
    pour(at, options = {}) { const p = { at, on: true, every: .55, next: 0, thick: .9, size: .5, grow: .55, life: 4.5, way: V(0, .1, 0), far: 26, ...options }; pours.push(p); return p; },
    tick(dt, eye, ahead) {
      for (const p of pours) { if (!p.on) continue; const at = typeof p.at === "function" ? p.at() : p.at; if (!at || at.distanceTo(eye) > p.far) continue; if ((p.next -= dt) <= 0) { p.next = p.every * (.7 + .6 * r()); api.puff(at, { ...p, way: p.way.clone().add(V(r() - .5, r() * .3, r() - .5).multiplyScalar(.4)) }); } }
      for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; s.t += dt; if (s.t > s.life) { list.splice(i, 1); continue; } if (s.t < 0) continue; s.v.multiplyScalar(Math.exp(-dt * 2.3)); s.v.x += U.uGust.value.x * dt * .35; s.v.z += U.uGust.value.y * dt * .35; s.v.y += dt * .12; s.p.addScaledVector(s.v, dt); s.size += s.grow * dt * Math.exp(-s.t * .7); if (s.p.y < s.size * .4) s.p.y = s.size * .4; }
      // the few that matter most: near, and before the eye
      const seen = []; for (const s of list) { if (s.t < 0) continue; const to = s.p.clone().sub(eye), d = to.length(); if (d > 24) continue; const front = d < s.size + 1 ? 1 : to.dot(ahead) / d; if (front < .1) continue; const fade = smooth(0, .18, s.t) * (1 - smooth(.45, 1, s.t / s.life)); seen.push([s, fade * s.thick / Math.max(1, s.size * 1.4), fade * s.size * front / (d + 2)]); }
      seen.sort((a, b) => b[2] - a[2]); const n = Math.min(PUFFS, seen.length); U.uPuffs.value = n; for (let i = 0; i < n; i++) { const [s, thick] = seen[i]; U.uPuffAt.value[i].set(s.p.x, s.p.y, s.p.z, s.size); U.uPuffThick.value[i] = thick; }
    }, clear() { list.length = 0; U.uPuffs.value = 0; },
  };
  return api;
}

// A tongue of electricity between two places. It writhes; it never strobes.
export function createArc(night, { points = 26, wide = .012, colour = [1.4, 2.6, 9] } = {}) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(points * 2 * 3), S = new Float32Array(points * 2), F = []; for (let i = 0; i < points; i++) { S[i * 2] = -1; S[i * 2 + 1] = 1; if (i) F.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute("position", new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("side", new THREE.BufferAttribute(S, 1)); g.setIndex(F);
  const level = { value: 1 }, mesh = drawn(g, effect(night, "arc", "in float side; out float vS; void main() { vS = side; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }", "in float vS; uniform float uLevel; uniform vec3 uC; layout(location = 0) out highp vec4 pc_out; void main() { float k = 1. - abs(vS); pc_out = vec4((uC * k * k + vec3(6.) * pow(k, 9.)) * uLevel, 1.); }", { uniforms: { uLevel: level, uC: { value: V(...colour) } }, side: THREE.DoubleSide }), "arc"), way = V(), side = V(), up = V(), at = V(), to = V();
  return { mesh, level, tick(a, b, eye, time, wild = .16) {
    way.copy(b).sub(a); const long = way.length(); way.normalize(); side.set(0, 1, 0).cross(way).normalize(); up.copy(way).cross(side); const T = Math.floor(time * 13), u = time * 13 - T, h = (i, k) => { const f = (t) => { const s = Math.sin(i * 12.99 + t * 78.23 + k * 37.7) * 43758.5; return (s - Math.floor(s)) * 2 - 1; }; return f(T) * (1 - u) + f(T + 1) * u; };
    for (let i = 0; i < points; i++) { const k = i / (points - 1), env = Math.sin(k * Math.PI) ** .6, x = (h(Math.floor(i / 6), 1) * .75 + h(i, 2) * .35) * wild * long * env, y = (h(Math.floor(i / 6), 3) * .75 + h(i, 4) * .35) * wild * long * env; at.copy(a).lerp(b, k).addScaledVector(side, x).addScaledVector(up, y); to.copy(eye).sub(at).normalize().cross(way).normalize(); const w = wide * (1 + .5 * h(i, 5)) + at.distanceTo(eye) * .0008; for (const s of [0, 1]) { const o = (i * 2 + s) * 3; P[o] = at.x + to.x * w * (s ? 1 : -1); P[o + 1] = at.y + to.y * w * (s ? 1 : -1); P[o + 2] = at.z + to.z * w * (s ? 1 : -1); } }
    g.attributes.position.needsUpdate = true; mesh.visible = level.value > .01;
  }, dispose() { g.dispose(); mesh.material.dispose(); } };
}

// Spun silk, on any sheet whose uv runs 0 to 1: `orb` a wheel of threads, `silk` the grey sheets of it.
const ORB = /* glsl */`
float hashed(float n) { return fract(sin(n * 91.7 + 13.1) * 43758.5); }
float webbing(vec2 uv) {
  vec2 p = uv * 2. - 1. - vec2(.06, -.05); float r = length(p), a = atan(p.y, p.x) / 6.2832 + .5, n = 19., k = a * n, i = floor(k), f = k - i, px = fwidth(r) + 1e-5; float lean = hashed(i) * .5, d = 1e3;
  d = min(d, abs(f - lean * .5) * r * 6.2832 / n); d = min(d, abs(f - 1. - hashed(mod(i + 1., n)) * .25) * r * 6.2832 / n);
  float s = f * (1. - f), q = r + s * r * .34 + a * .035, ring = 27., c = floor(q * ring), torn = step(.13, hashed(c * 3.7 + floor(k * .5))); if (r > .05 && q < .97) d = min(d, abs(q * ring - c - .5) / ring + (1. - torn));
  return clamp(1. - d / (px * .85 + .0009), 0., 1.) * mix(1., .55, smoothstep(.0, .03, px)) * (1. - smoothstep(1.2, 1.42, r));
}`;
export const webMaterial = (night, { bright = 1 } = {}) => nightMaterial(night, null, { name: "web", torched: .5, both: true, thin: true, sway: 0, rough: [0, .34], casts: false, alpha: "web", pars: ORB, paint: `float web = webbing(vUv); if (web < .02) discard; web *= .92; body = vec3(${(.62 * bright).toFixed(2)}); N = normalize(vN);`, extra: "sum *= 1.15;" });
export const silkMaterial = (night) => nightMaterial(night, null, { name: "silk", torched: .4, both: true, thin: true, shaded: true, rough: [0, .55], casts: false, alpha: "silk", paint: /* glsl */`
  float silk; { vec2 q = vUv; float a = texture(uNoise, vec3(q * vec2(.9, .16), .1)).r, b = texture(uNoise, vec3(q.yx * vec2(1.3, .21) + a * .12, .6)).r, c = texture(uNoise, vec3(q * .22, .9)).r; float fibre = max((1. - smoothstep(0., .12, abs(a - .5))), (1. - smoothstep(0., .1, abs(b - .52))) * .8); silk = clamp((fibre * .62 + .24) * smoothstep(.3, .62, c + (vShade.a - .5)), 0., .9); if (silk < .02) discard; body = vec3(.58, .57, .53) * vShade.rgb; dark = .8; }` });

// Panes and bulbs that give light: the kit's tone is their colour, `level.value` how bright they are now.
export function glowing(night, { level = { value: 1 }, still = false, soft = 0 } = {}) { const m = nightMaterial(night, null, { name: "glowing", shaded: true, both: true, rough: [0, .3], casts: false, uniforms: { uLevel: level }, pars: "uniform float uLevel;", paint: "vec3 own = body; body *= .04;", extra: `sum += own * uLevel${still ? "" : " * (.92 + .08 * sin(uTime * 7. + vAt.x * 9.))"}${soft ? ` * pow(max(dot(N, V), 0.), ${soft.toFixed(2)})` : ""};` }); m.level = level; return m; }

// Lettering, painted or cut: a sheet of it for the kit's own boards. `lines` is text, or [text, size, colour].
export function lettering(night, lines, { w = 1024, h = 256, font = "Georgia, 'Times New Roman', serif", colour = "#d8cdb4", worn = .4, seed = 5, weight = 700, spacing = 0, material = {} } = {}) {
  if (typeof document === "undefined") return nightMaterial(night, null, { alpha: "0." });
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), r = dice(seed); x.textAlign = "center"; x.textBaseline = "middle"; const all = lines.map((l) => typeof l === "string" ? [l, 1] : l), sum = all.reduce((n, l) => n + l[1], 0); let y = 0;
  for (const [text, size, own] of all) { const high = h * size / sum; let px = high * .74; x.font = `${weight} ${px}px ${font}`; if ("letterSpacing" in x) x.letterSpacing = `${spacing}px`; const wide = x.measureText(text).width; if (wide > w * .94) { px *= w * .94 / wide; x.font = `${weight} ${px}px ${font}`; } x.fillStyle = own ?? colour; x.fillText(text, w / 2, y + high * .52); y += high; }
  if (worn) { x.globalCompositeOperation = "destination-out"; for (let i = 0; i < 900 * worn; i++) { x.globalAlpha = .25 + r() * .7; const s = 1 + r() ** 3 * h * .05; x.beginPath(); x.ellipse(r() * w, r() * h, s * (1 + r() * 5), s * .5, 0, 0, 7); x.fill(); } for (let i = 0; i < 26 * worn; i++) { x.globalAlpha = .5; x.fillRect(0, r() * h, w, 1 + r() * 2.5); } x.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true;
  const m = nightMaterial(night, null, { name: "lettering", rough: [0, .7], casts: false, alpha: "ink", uniforms: { map: { value: t } }, paint: "float ink = texel.a; if (ink < .02) discard;", ...material }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.userData.owned = t; return m;
}
