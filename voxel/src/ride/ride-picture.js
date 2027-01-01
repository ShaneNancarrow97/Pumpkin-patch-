import * as THREE from "three";
import { LIGHT_PARS, LAMPS, TORCH, KEY, PUFFS } from "./ride-night.js";

// How the hayride is seen: the torch's own view for its shadows, the wood at
// high range, the lit fog marched through at half size, a little bloom, and
// then the eye. Everything that is meant to feel like looking rather than like
// filming is in that last pass: the lids, the narrowing of fright, the grain of
// the dark, the burnt shape a flash leaves behind, eyes slow to find the dark.
const FULL = "out vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }";

const FOG = LIGHT_PARS + /* glsl */`
in vec2 at; layout(location = 0) out highp vec4 pc_out;
uniform sampler2D uDepth; uniform mat4 uBack; uniform float uFar, uFrame; uniform vec2 uGust; uniform int uPuffs; uniform vec4 uPuffAt[${PUFFS}]; uniform float uPuffThick[${PUFFS}];
float air(vec3 p) {
  float low = exp(-max(0., p.y - uAir.z) * uAir.y); vec3 q = vec3(uGust.x, 0., uGust.y) * uTime * .33;
  float n = texture(uNoise, (p - q) * vec3(.085, .16, .085)).r * .68 + texture(uNoise, (p - q * 1.7 + vec3(0., uTime * .05, 0.)) * vec3(.27, .4, .27)).r * .32;
  float a = uAir.x * low * smoothstep(.3, .78, n) * 1.9 + uAir.w * (.55 + .9 * n);
  // smoke let off by the sets: it rolls as it spreads
  for (int i = 0; i < uPuffs; i++) { vec3 d = (p - uPuffAt[i].xyz) / uPuffAt[i].w; float k = 1. - dot(d, d); if (k > 0.) a += uPuffThick[i] * k * smoothstep(.15, .85, k * .8 + (texture(uNoise, (p - uPuffAt[i].xyz) * .3 / uPuffAt[i].w + vec3(float(i) * .37, -uTime * .11, .2)).r - .5) * 1.5); }
  return a;
}
void main() {
  vec4 h = uBack * vec4(at * 2. - 1., texture(uDepth, at).r * 2. - 1., 1.); vec3 ray = h.xyz / h.w - uEye; float deep = length(ray), reach = min(deep, uFar); ray /= deep;
  float jitter = dither(gl_FragCoord.xy + uFrame * 5.588238), through = 1., last = 0., mean = 0.; vec3 sum = vec3(0.);
  for (int i = 0; i < STEPS; i++) {
    float f = (float(i) + jitter) / float(STEPS), t = reach * pow(f, 1.45), e = reach * pow((float(i) + 1.) / float(STEPS), 1.45), step = e - last; last = e;
    vec3 p = uEye + ray * t; float a = air(p), stop = exp(-a * step); mean += a * step;
    vec3 light = uAirColour + uFlashColour * .16;
    { vec3 to = uTorchAt - p; float d2 = dot(to, to); vec3 L = to * inversesqrt(d2); float c = dot(-L, uTorchAim);
      if (c > ${Math.cos(TORCH.wide).toFixed(4)} && uTorchColour.x > 0.) { float back = .5 + .5 * dot(ray, uTorchAim); light += uTorchColour * beam(c) / spent(d2) * torchAir(p) * (.016 + .022 * back); } }
    // looking into a stage light, the air in front of it burns
    for (int j = 0; j < uSpots; j++) { vec3 to = uSpotAt[j] - p; float d2 = dot(to, to); vec3 L = to * inversesqrt(d2); float s = cone(j, -L); if (s < .002) continue; if (j == 0) s *= keySees(p, vec3(0.), vec2(0.), 0.); float f = max(dot(L, ray), 0.); light += uSpotColour[j] * s / (d2 + 1.5) * (.02 + .05 * f * f + .14 * f * f * f * f * f * f); }
    { vec3 to = uHeadAt - p; float d2 = dot(to, to); vec3 L = to * inversesqrt(d2); float c = dot(-L, uHeadAim); if (c > .6) light += uHeadColour * smoothstep(.6, .97, c) / (d2 + 1.5) * .07; }
    sum += through * light * (1. - stop); through *= stop;
  }
  // the lanterns' haloes are smooth, so they are worked out whole rather than step by step
  mean /= max(reach, .001);
  for (int i = 0; i < LAMPS; i++) { if (uLampColour[i].x <= 0.) continue; vec3 q = uEye - uLampAt[i]; float b = dot(ray, q), s = inversesqrt(max(dot(q, q) - b * b, .012)); sum += uLampColour[i] * s * (atan((reach + b) * s) - atan(b * s)) * mean * .055 * exp(-mean * max(0., -b)); }
  // the moon itself, a stain behind the cloud
  if (deep > uFar * 1.6) { float m = max(dot(ray, normalize(uMoonAim)), 0.); sum += uMoonColour * (pow(m, 900.) * 7. + pow(m, 42.) * .5) * (.25 + through); }
  pc_out = vec4(sum, through);
}`;

// Half-size fog laid over the full-size picture: neighbours at another distance are left out, so it keeps to the edges of things.
const LAID = /* glsl */`
uniform sampler2D uScene, uDepth, uFog; uniform vec2 uFogTexel, uRange;
float far(float d) { return uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x)); }
vec4 fogAt(vec2 at) {
  float z = far(texture(uDepth, at).r), w = 0.; vec4 sum = vec4(0.); vec2 base = floor(at / uFogTexel - .5);
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec2 q = (base + vec2(x, y) + .5) * uFogTexel; float d = far(textureLod(uDepth, q, 0.).r), k = 1. / (.02 + abs(d - z) / (.15 + z * .12)); vec2 off = (at - q) / uFogTexel; k *= exp(-dot(off, off) * .42); sum += textureLod(uFog, q, 0.) * k; w += k; }
  return sum / w;
}
vec3 laid(vec2 at, vec4 fog) { return max(texture(uScene, at).rgb, 0.) * fog.a + fog.rgb; }
`;
const FIRST = LAID + /* glsl */`
in vec2 at; layout(location = 0) out highp vec4 pc_out; uniform vec2 uTexel;
void main() { vec3 s = vec3(0.); float w = 0.; for (int i = 0; i < 4; i++) { vec2 q = at + (vec2(i & 1, i >> 1) * 2. - 1.) * uTexel; vec3 c = min(laid(q, texture(uFog, q)), vec3(60.)); float k = 1. / (1. + dot(c, vec3(.3, .5, .2))); s += c * k; w += k; } pc_out = vec4(s / w, 1.); }`;
const DOWN = /* glsl */`
in vec2 at; layout(location = 0) out highp vec4 pc_out; uniform sampler2D uFrom; uniform vec2 uTexel;
void main() { pc_out = texture(uFrom, at) * .5 + (texture(uFrom, at + uTexel) + texture(uFrom, at - uTexel) + texture(uFrom, at + vec2(uTexel.x, -uTexel.y)) + texture(uFrom, at + vec2(-uTexel.x, uTexel.y))) * .125; }`;
const UP = /* glsl */`
in vec2 at; layout(location = 0) out highp vec4 pc_out; uniform sampler2D uFrom, uOver; uniform vec2 uTexel; uniform float uMix;
void main() { vec4 s = vec4(0.); for (int i = 0; i < 4; i++) { vec2 d = (vec2(i & 1, i >> 1) * 2. - 1.) * uTexel; s += texture(uFrom, at + d) * .167 + texture(uFrom, at + vec2(d.x * 2., 0.) * float(i < 2) + vec2(0., d.y * 2.) * float(i > 1)) * .083; } pc_out = mix(texture(uOver, at), s, uMix); }`;
// How bright the picture is as a whole, remembered: the iris closes in a third of a second and takes many to open.
const IRIS = /* glsl */`
in vec2 at; layout(location = 0) out highp vec4 pc_out; uniform sampler2D uFrom, uOver; uniform float uStep;
void main() { float l = 0., w = 0.; for (int y = 0; y < 5; y++) for (int x = 0; x < 7; x++) { vec2 p = (vec2(x, y) + .5) / vec2(7., 5.); float k = exp(-dot(p - vec2(.5, .47), p - vec2(.5, .47)) * 5.); l += k * log(dot(texture(uFrom, p).rgb, vec3(.3, .5, .2)) + .002); w += k; }
  l = exp(l / w); float was = texelFetch(uOver, ivec2(0), 0).r; pc_out = vec4(was <= 0. ? l : mix(was, l, 1. - exp(-uStep * (l > was ? 3.4 : .55)))); }`;
const COPY = "in vec2 at; layout(location = 0) out highp vec4 pc_out; uniform sampler2D uFrom; void main() { pc_out = texture(uFrom, at); }";

const EYE = LAID + /* glsl */`
in vec2 at; layout(location = 0) out highp vec4 pc_out;
uniform sampler2D uBloom, uSoft, uBurnt; uniform float uSeconds, uAspect, uOpen, uSqueeze, uPulse, uDaze, uFringe, uGrain, uBurn, uWarmth, uDead; uniform vec3 uExposure; uniform vec4 uTone; uniform vec2 uBars; uniform sampler2D uIris;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 x) { x *= .82; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 mid = at - .5; float off = dot(mid, mid);
  // the heart lifts and drops the picture by a hair; the edges of it bend a little, as sight does
  vec2 q = .5 + mid * (1. - uPulse * .006) * (1. + off * .035 * (1. + uSqueeze));
  vec4 fog = fogAt(q); vec2 split = mid * off * .022 * uFringe; vec3 c;
  c.g = laid(q, fog).g; c.r = laid(q + split, fog).r; c.b = laid(q - split, fog).b;
  // eyes that have not found their focus yet, and sight going double with shock
  if (uDaze > .002) { vec2 d = vec2(.012, .002) * uDaze; vec3 s = (texture(uSoft, q + d).rgb + texture(uSoft, q - d).rgb) * .5; c = mix(c, s, min(1., uDaze * (.45 + off * 2.4))); }
  c += texture(uBloom, q).rgb * .115;
  // the shape a flash leaves on the eye: a dead place at first, then a faint wrong colour
  if (uBurn > .002) { vec3 b = texture(uBurnt, q).rgb; float l = clamp(dot(b, vec3(.3, .55, .15)) * 1.6, 0., 1.); c *= 1. - l * uBurn * .92; c += vec3(.05, .16, .12) * l * uBurn * (1. - uBurn) * .22; }
  float l0 = dot(c, vec3(.2126, .7152, .0722)); c *= uExposure * clamp(pow(.05 / (texelFetch(uIris, ivec2(0), 0).r + .006), .42), .5, 1.75);
  c = film(c); float l = dot(c, vec3(.2126, .7152, .0722));
  // night sight has little colour: what is dim goes grey-blue, what the torch holds stays warm
  c = mix(vec3(l) * vec3(.86, .98, 1.12), c, mix(.35, .9, smoothstep(.02, .3, l)) * (1. - uDead * .75)); c = pow(c, vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .28) + vec3(-.004, .001, .007) * (1. - l);
  // the whole picture in one ink, as an old broadcast had it
  if (uTone.a > 0.) { float g = dot(c, vec3(.3, .5, .2)); g = pow(g, .86); vec3 t = mix(uTone.rgb * .1, uTone.rgb, smoothstep(0., .62, g)); c = mix(c, mix(t, vec3(.86, .93, 1.), smoothstep(.55, 1., g)) * (.05 + 1.02 * g), uTone.a); }
  float edge = length(mid * vec2(mix(1., uAspect, .45), 1.)); float dim = smoothstep(mix(.98, .4, uSqueeze), mix(.34, .1, uSqueeze), edge + uPulse * .02 * uSqueeze); c *= mix(.16 * (1. - uSqueeze), 1., dim);
  c.r += (1. - dim) * uSqueeze * .035 * (.6 + .4 * uPulse);
  float g = hash(floor(gl_FragCoord.xy) + floor(uSeconds * 24.) * 17.13) + hash(floor(gl_FragCoord.xy) * 1.37 + floor(uSeconds * 24.) * 7.7) - 1.; c += g * uGrain * mix(1., .35, l);
  // the lids: the upper one does most of the closing, both are soft at the edge and never quite black against a light
  if (uOpen < .999) { float shut = 1. - uOpen, x = mid.x * 1.5, up = 1.06 - shut * .74 - x * x * .16 * shut, down = -.06 + shut * .5 + x * x * .12 * shut, soft = .035 + .1 * shut * uOpen;
    float seen = smoothstep(up + soft, up - soft, at.y) * smoothstep(down - soft, down + soft, at.y); c = mix(c * .02 + vec3(.012, .004, .003) * smoothstep(0., .4, l0), c, seen); }
  if (uBars.x > 0.) c *= smoothstep(uBars.x - .002, uBars.x, at.y) * smoothstep(1. - uBars.x + .002, 1. - uBars.x, at.y);
  c += (hash(gl_FragCoord.xy * .73 + 3.1) - .5) / 255.; pc_out = vec4(c * uWarmth, 1.);
}`;

// A tile of soft noise that repeats in all three directions, for the drifting mist.
export function mistTile(size = 32, seed = 7) {
  let s = seed; const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, data = new Uint8Array(size ** 3), sum = new Float32Array(size ** 3); let total = 0;
  const smooth = (t) => t * t * (3 - 2 * t);
  for (const [cells, weight] of [[4, 1], [8, .5], [16, .25]]) {
    const knots = Float32Array.from({ length: cells ** 3 }, rand), k = (x, y, z) => knots[(x % cells) + (y % cells) * cells + (z % cells) * cells * cells]; total += weight;
    for (let z = 0, i = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
      const p = [x, y, z].map((v) => v / size * cells), [a, b, c] = p.map(Math.floor), [u, v, w] = p.map((q, n) => smooth(q - [a, b, c][n])), mix = (m, n, t) => m + (n - m) * t;
      sum[i] += weight * mix(mix(mix(k(a, b, c), k(a + 1, b, c), u), mix(k(a, b + 1, c), k(a + 1, b + 1, c), u), v), mix(mix(k(a, b, c + 1), k(a + 1, b, c + 1), u), mix(k(a, b + 1, c + 1), k(a + 1, b + 1, c + 1), u), v), w);
    }
  }
  let lo = Infinity, hi = -Infinity; for (const v of sum) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < sum.length; i++) data[i] = Math.round((sum[i] - lo) / (hi - lo) * 255);
  const t = new THREE.Data3DTexture(data, size, size, size); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// What is on this layer is there for the lights alone: a plain shape that casts the shadow of a fine one.
export const SHADOW = 1;
// What each step of picture quality costs: the fog's steps and size, the torch's map, samples an edge, and pixels a point at most.
export const RIDE_STEPS = Object.freeze({
  high: { steps: 28, fog: .5, map: 1536, key: 1536, samples: 4, dpr: 1.75, bloom: 4, spots: 6 },
  middle: { steps: 20, fog: .5, map: 1024, key: 1024, samples: 4, dpr: 1.25, bloom: 4, spots: 5 },
  low: { steps: 11, fog: .34, map: 768, key: 512, samples: 2, dpr: 1, bloom: 3, spots: 3 },
});

export function createRidePicture(night) {
  const N = night.uniforms; N.uNoise.value ??= mistTile(); const eye = { open: 1, squeeze: 0, pulse: 0, daze: 0, fringe: 1, grain: .038, burn: 0, exposure: 1, light: 1, dead: 0, tone: [0, 0, 0, 0], bars: 0 };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; stage.add(quad);
  const pass = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULL, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
  const u = (value) => ({ value }), shared = { uScene: u(null), uDepth: u(null), uFog: u(null), uFogTexel: u(new THREE.Vector2()), uRange: u(new THREE.Vector2(.05, 60)) };
  const fog = pass(FOG, { ...N, uDepth: shared.uDepth, uBack: u(new THREE.Matrix4()), uFar: u(26), uFrame: u(0) }, { STEPS: 18 });
  const first = pass(FIRST, { ...shared, uTexel: u(new THREE.Vector2()) }), down = pass(DOWN, { uFrom: u(null), uTexel: u(new THREE.Vector2()) }), up = pass(UP, { uFrom: u(null), uOver: u(null), uTexel: u(new THREE.Vector2()), uMix: u(.55) }), copy = pass(COPY, { uFrom: u(null) }), iris = pass(IRIS, { uFrom: u(null), uOver: u(null), uStep: u(1) }), pupils = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  const last = pass(EYE, { ...shared, uBloom: u(null), uSoft: u(null), uBurnt: u(null), uSeconds: u(0), uAspect: u(1.6), uOpen: u(1), uSqueeze: u(0), uPulse: u(0), uDaze: u(0), uFringe: u(1), uGrain: u(.05), uBurn: u(0), uWarmth: u(1), uDead: u(0), uExposure: u(new THREE.Vector3(1, 1, 1)), uIris: u(null), uTone: u(new THREE.Vector4()), uBars: u(new THREE.Vector2()) });
  const torchEye = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(TORCH.wide * 2.06), 1, TORCH.near, TORCH.far), target = new THREE.Vector3(), half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const keyEye = new THREE.PerspectiveCamera(60, 1, KEY.near, KEY.far); torchEye.layers.enable(SHADOW); keyEye.layers.enable(SHADOW);
  let scene = null, mist = null, chain = [], ups = [], burnt = null, torch = null, key = null, size = { w: 0, h: 0 }, set = RIDE_STEPS.middle, frame = 0, burning = false, which = 0, clock = -1;
  const drop = () => { scene?.depthTexture?.dispose(); scene?.dispose(); mist?.dispose(); burnt?.dispose(); for (const t of [...chain, ...ups]) t.dispose(); scene = mist = burnt = null; chain = []; ups = []; };
  function fit(w, h) {
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); if (scene && size.w === w && size.h === h) return; drop(); size = { w, h };
    scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: set.samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); scene.depthTexture.minFilter = scene.depthTexture.magFilter = THREE.NearestFilter;
    mist = new THREE.WebGLRenderTarget(Math.ceil(w * set.fog), Math.ceil(h * set.fog), half); shared.uFogTexel.value.set(1 / mist.width, 1 / mist.height);
    let a = Math.ceil(w / 4), b = Math.ceil(h / 4); for (let i = 0; i < set.bloom; i++) { chain.push(new THREE.WebGLRenderTarget(a, b, half)); if (i < set.bloom - 1) ups.push(new THREE.WebGLRenderTarget(a, b, half)); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); }
    burnt = new THREE.WebGLRenderTarget(chain[0].width, chain[0].height, half);
  }
  function depthMap(was, size) {
    if (was && was.width === size) return was; was?.depthTexture.dispose(); was?.dispose();
    const t = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), d = t.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return t;
  }
  function torchMap() { torch = depthMap(torch, set.map); N.uTorchMap.value = torch.depthTexture; N.uTorchTexel.value = 1 / set.map; key = depthMap(key, set.key); N.uKeyMap.value = key.depthTexture; N.uKeyTexel.value = 1 / set.key; }
  // Draws only how far everything is that `takes(mesh)` lets through, as one light sees it; and what is on the layer SHADOW, which nobody else sees.
  function depths(renderer, wood, from, to, takes, on) {
    const swapped = []; wood.traverseVisible((m) => { if (!m.isMesh) return; const d = m.material.userData?.depth; swapped.push([m, m.material, d && takes(m) ? d : null]); });
    for (const [m, , d] of swapped) if (d) m.material = d; else m.visible = false;
    renderer.setRenderTarget(to); if (on) renderer.render(wood, from); else renderer.clear();
    for (const [m, was, d] of swapped) if (d) m.material = was; else m.visible = true;
  }
  const draw = (renderer, material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(stage, flat); };
  // The renderer's own ideas about colour and shadow are set aside while this draws; what is given back puts them right again.
  const apart = (renderer) => {
    const auto = renderer.autoClear, tone = renderer.toneMapping, shadows = renderer.shadowMap.autoUpdate, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), before = renderer.getRenderTarget(), space = renderer.outputColorSpace;
    renderer.autoClear = true; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0x000000, 1);
    return () => { renderer.setRenderTarget(before); renderer.autoClear = auto; renderer.toneMapping = tone; renderer.shadowMap.autoUpdate = shadows; renderer.outputColorSpace = space; renderer.setClearColor(clear, alpha); };
  };
  return {
    eye, torchEye, get steps() { return set; }, get size() { return size; },
    choose(name) { const next = RIDE_STEPS[name] ?? RIDE_STEPS.middle; if (next === set) return; set = next; fog.defines.STEPS = set.steps; fog.needsUpdate = true; drop(); size = { w: 0, h: 0 }; },
    // Leave the present picture burnt on the eye (after a flash, or a face lit all at once).
    burn(strength = 1) { burning = true; eye.burn = Math.max(eye.burn, strength); },
    // `casters` is every mesh that stops the torch's light; a mesh's userData.casts false leaves it out.
    render(renderer, wood, camera, { seconds = 0, width, height, to = null } = {}) {
      fit(width, height); torchMap(); fog.defines.STEPS = set.steps;
      const done = apart(renderer);
      wood.updateMatrixWorld(); camera.updateMatrixWorld(); N.uEye.value.setFromMatrixPosition(camera.matrixWorld); N.uTime.value = seconds - night.lag; frame = (frame + 1) % 64;
      // 1. what the torch can see
      torchEye.position.copy(N.uTorchAt.value); target.copy(N.uTorchAt.value).add(N.uTorchAim.value); torchEye.up.set(0, 1, 0); if (Math.abs(N.uTorchAim.value.y) > .985) torchEye.up.set(1, 0, 0); torchEye.lookAt(target); torchEye.updateMatrixWorld(); N.uTorchMatrix.value.multiplyMatrices(torchEye.projectionMatrix, torchEye.matrixWorldInverse);
      const map = N.uTorchMap.value, map2 = N.uKeyMap.value; N.uTorchMap.value = N.uKeyMap.value = null;
      depths(renderer, wood, torchEye, torch, (m) => m.userData.casts !== false, N.uTorchColour.value.x > 0);
      // and the first stage light; small stuff on the ground (userData.casts "near") is left out of that
      if (N.uKeyOn.value > 0 && N.uSpots.value > 0) {
        const aim = N.uSpotAim.value[0]; keyEye.fov = Math.min(150, THREE.MathUtils.radToDeg(Math.acos(N.uSpotCone.value[0].x)) * 2.06); keyEye.updateProjectionMatrix(); keyEye.position.copy(N.uSpotAt.value[0]); keyEye.up.set(0, 1, 0); if (Math.abs(aim.y) > .985) keyEye.up.set(1, 0, 0); target.copy(keyEye.position).add(aim); keyEye.lookAt(target); keyEye.updateMatrixWorld(); N.uKeyMatrix.value.multiplyMatrices(keyEye.projectionMatrix, keyEye.matrixWorldInverse);
        depths(renderer, wood, keyEye, key, (m) => m.userData.casts !== false && m.userData.casts !== "near", true); key.primed = true;
      } else if (!key.primed) { renderer.setRenderTarget(key); renderer.clear(); key.primed = true; }   // a map must exist, even for a light that is off
      N.uTorchMap.value = map; N.uKeyMap.value = map2;
      // 2. the wood itself
      renderer.setRenderTarget(scene); renderer.render(wood, camera);
      shared.uScene.value = scene.texture; shared.uDepth.value = scene.depthTexture; shared.uRange.value.set(camera.near, camera.far);
      // 3. the air
      fog.uniforms.uBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); fog.uniforms.uFrame.value = frame; draw(renderer, fog, mist); shared.uFog.value = mist.texture;
      // 4. light spilling over
      first.uniforms.uTexel.value.set(.8 / size.w, .8 / size.h).multiplyScalar(1.4); draw(renderer, first, chain[0]);
      for (let i = 1; i < chain.length; i++) { down.uniforms.uFrom.value = chain[i - 1].texture; down.uniforms.uTexel.value.set(.9 / chain[i - 1].width, .9 / chain[i - 1].height); draw(renderer, down, chain[i]); }
      let from = chain.at(-1).texture; for (let i = chain.length - 2; i >= 0; i--) { up.uniforms.uFrom.value = from; up.uniforms.uOver.value = chain[i].texture; up.uniforms.uTexel.value.set(.8 / chain[i + 1].width, .8 / chain[i + 1].height); draw(renderer, up, ups[i]); from = ups[i].texture; }
      const step = clock < 0 || seconds < clock ? 9 : Math.min(9, seconds - clock); clock = seconds; which = 1 - which; iris.uniforms.uFrom.value = chain[Math.min(2, chain.length - 1)].texture; iris.uniforms.uOver.value = pupils[1 - which].texture; iris.uniforms.uStep.value = step; draw(renderer, iris, pupils[which]);
      if (burning) { burning = false; copy.uniforms.uFrom.value = chain[0].texture; draw(renderer, copy, burnt); }
      // 5. the eye
      const e = last.uniforms; e.uBloom.value = from; e.uSoft.value = ups[0]?.texture ?? chain[0].texture; e.uBurnt.value = burnt.texture; e.uIris.value = pupils[which].texture; e.uSeconds.value = seconds % 600; e.uAspect.value = size.w / size.h;
      e.uOpen.value = eye.open; e.uSqueeze.value = eye.squeeze; e.uPulse.value = eye.pulse; e.uDaze.value = eye.daze; e.uFringe.value = eye.fringe * (1 + eye.squeeze); e.uGrain.value = eye.grain; e.uBurn.value = eye.burn; e.uDead.value = eye.dead; e.uExposure.value.setScalar(eye.exposure * eye.light); e.uTone.value.set(...eye.tone); e.uBars.value.set(eye.bars, 0);
      draw(renderer, last, to); done();
    },
    // Begin making every program these passes need. Hands back their materials, to be waited for.
    prepare(renderer) { const all = [fog, first, down, up, copy, iris, last]; fog.defines.STEPS = set.steps; for (const m of all) { quad.material = m; renderer.compile(stage, flat); } return all; },
    // What some other eye in the wood sees, bare: no air, no lids, straight into `to`. It comes after `render`, by the light and the shadows of that moment.
    peek(renderer, wood, from, to) { const done = apart(renderer), was = N.uEye.value.clone(); N.uEye.value.setFromMatrixPosition(from.matrixWorld); renderer.setRenderTarget(to); renderer.render(wood, from); N.uEye.value.copy(was); done(); },
    dispose() { drop(); for (const t of [torch, key]) { t?.depthTexture.dispose(); t?.dispose(); } torch = key = null; N.uTorchMap.value = N.uKeyMap.value = null; N.uNoise.value?.dispose(); N.uNoise.value = null; for (const m of [fog, first, down, up, copy, iris, last]) m.dispose(); for (const p of pupils) p.dispose(); quad.geometry.dispose(); },
  };
}
