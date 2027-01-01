import * as THREE from "three";

// The light of the hayride, and what it falls on.
//
// The ride is dark on purpose. What light there is comes from a torch in your
// own hand, which casts real shadows, the tractor's two weak lamps, a few
// lanterns, and a moon that only ever shows you the outline of things. Every
// material here takes all of it from one shared set of uniforms, and the fog
// (ride-picture.js) is lit by the very same ones, so a beam stops in the air
// where it stops on the ground.
export const LAMPS = 6;
// The stage lights: coloured beams hung in the trees and behind the sets. The first of them casts shadows; and the puffs of smoke that hang in all of them.
export const SPOTS = 6, PUFFS = 8, KEY = Object.freeze({ near: .3, far: 34 });
// The torch: how wide its beam opens (the angle from its middle to its edge), and the near and far of its shadow map.
export const TORCH = Object.freeze({ wide: .62, near: .12, far: 26 });

export function createNight() {
  const v3 = (...a) => ({ value: new THREE.Vector3(...a) });
  const uniforms = {
    uBrush: { value: new THREE.Vector4(0, -99, 0, 0) },   // something pushing through the crop: where, and how hard
    uEye: v3(), uTime: { value: 0 }, uGust: { value: new THREE.Vector2(.6, .2) }, uWet: { value: .55 },
    uTorchAt: v3(0, 2, 0), uTorchAim: v3(0, 0, -1), uTorchColour: v3(), uTorchMatrix: { value: new THREE.Matrix4() }, uTorchMap: { value: null }, uTorchTexel: { value: 1 / 1024 },
    uHeadAt: v3(), uHeadAim: v3(0, 0, -1), uHeadColour: v3(),
    uLampAt: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3(0, -99, 0)) }, uLampColour: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
    uSpots: { value: 0 }, uSpotAt: { value: Array.from({ length: SPOTS }, () => new THREE.Vector3(0, -99, 0)) }, uSpotAim: { value: Array.from({ length: SPOTS }, () => new THREE.Vector3(0, -1, 0)) }, uSpotColour: { value: Array.from({ length: SPOTS }, () => new THREE.Vector3()) }, uSpotCone: { value: Array.from({ length: SPOTS }, () => new THREE.Vector3(.8, .95, 0)) },
    uKeyMatrix: { value: new THREE.Matrix4() }, uKeyMap: { value: null }, uKeyTexel: { value: 1 / 1024 }, uKeyOn: { value: 0 }, uNoise: { value: null },
    uPuffs: { value: 0 }, uPuffAt: { value: Array.from({ length: PUFFS }, () => new THREE.Vector4(0, -99, 0, 1)) }, uPuffThick: { value: new Float32Array(PUFFS) },
    uSky: v3(.012, .016, .026), uGround: v3(.005, .005, .006), uMoonAim: v3(-.62, .5, -.6), uMoonColour: v3(.055, .072, .11),
    uFlashAim: v3(.3, .8, -.4), uFlashColour: v3(),
    // what little comes back off yourself: it reaches your own hands and nothing else
    uNearAt: v3(0, -99, 0), uNearColour: v3(),
    // the air: how thick it is, how fast it thins with height, where it starts to thin, and what of it is there even above the mist
    uAir: { value: new THREE.Vector4(.05, .6, .6, .014) }, uAirColour: v3(.03, .04, .062),
  };
  // (`lag`: how long the clock that everything burns, drifts and wavers by has been held, all told)
  return { uniforms, lag: 0 };
}

// ---- the parts of the shaders ----
export const LIGHT_PARS = /* glsl */`
#define LAMPS ${LAMPS}
#define SPOTS ${SPOTS}
uniform vec3 uEye; uniform float uTime; uniform float uWet;
uniform vec3 uTorchAt, uTorchAim, uTorchColour; uniform mat4 uTorchMatrix; uniform highp sampler2DShadow uTorchMap; uniform float uTorchTexel;
uniform vec3 uHeadAt, uHeadAim, uHeadColour;
uniform vec3 uLampAt[LAMPS]; uniform vec3 uLampColour[LAMPS];
uniform int uSpots; uniform vec3 uSpotAt[SPOTS]; uniform vec3 uSpotAim[SPOTS]; uniform vec3 uSpotColour[SPOTS]; uniform vec3 uSpotCone[SPOTS];
uniform mat4 uKeyMatrix; uniform highp sampler2DShadow uKeyMap; uniform float uKeyTexel, uKeyOn; uniform highp sampler3D uNoise;
uniform vec3 uNearAt, uNearColour; uniform vec3 uSky, uGround, uMoonAim, uMoonColour, uFlashAim, uFlashColour, uAirColour; uniform vec4 uAir;
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
// How much of a stage light goes this way (dir, from the lamp): its cone, broken up as if through leaves where it is asked to be.
float cone(int i, vec3 dir) {
  float c = dot(dir, uSpotAim[i]); vec3 k = uSpotCone[i]; if (c <= k.x) return 0.; float s = smoothstep(k.x, k.y, c);
  if (k.z > 0.) { vec3 t = normalize(cross(uSpotAim[i], vec3(.13, 1., .07))), b = cross(t, uSpotAim[i]); vec2 q = vec2(dot(dir, t), dot(dir, b)) / c; float n = textureLod(uNoise, vec3(q * 1.7 + float(i) * .31, .2 + uTime * .006), 0.).r * .6 + textureLod(uNoise, vec3(q * 4.3, .7), 0.).r * .4; s *= mix(1., .06 + 1.7 * smoothstep(.42, .62, n), k.z); }
  return s;
}
// What the first of them can see.
float keySees(vec3 at, vec3 n, vec2 pixel, float soft) {
  if (uKeyOn < .5) return 1.; vec4 c = uKeyMatrix * vec4(at + n * .03, 1.); if (c.w < ${KEY.near.toFixed(2)}) return 1.;
  vec3 p = c.xyz / c.w * .5 + .5; p.z -= .004 / (c.w * c.w) + .00002; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
  if (soft <= 0.) return texture(uKeyMap, p);
  float a = dither(pixel) * 6.2832, s = uKeyTexel * soft; vec2 r = vec2(cos(a), sin(a)) * s, q = vec2(-r.y, r.x) * .55;
  return (texture(uKeyMap, vec3(p.xy + r, p.z)) + texture(uKeyMap, vec3(p.xy - r, p.z)) + texture(uKeyMap, vec3(p.xy + q, p.z)) + texture(uKeyMap, vec3(p.xy - q, p.z))) * .25;
}
// How thin the torch has spread itself, this far off. Within a few metres it stays the same, and nearer than that it grows weaker again: the eye behind it narrows.
float spent(float d2) { float d = d2 + .9; return sqrt(d * d + 60.) * mix(2.4, 1., smoothstep(.2, 3.4, d2)); }
// The beam of an old torch: a hard bright middle, a paler ring round it, and a weak wide spill with faint rings from the reflector.
float beam(float c) {
  float a = sqrt(max(0., 2. - 2. * c)) / ${TORCH.wide.toFixed(3)};
  float ring = 1. + .2 * sin(a * 31.) * smoothstep(.18, .5, a);
  return exp(-a * a * 24.) + (exp(-a * a * 6.) * .3 + .075 * (1. - smoothstep(.8, 1., a))) * ring;
}
float torchAir(vec3 at) {
  vec4 c = uTorchMatrix * vec4(at, 1.); if (c.w < ${TORCH.near.toFixed(3)}) return 1.; vec3 p = c.xyz / c.w * .5 + .5; p.z -= .0011 / (c.w * c.w); if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.; return texture(uTorchMap, p);
}
float torchSees(vec3 at, vec3 n, vec2 pixel) {
  vec4 c = uTorchMatrix * vec4(at + n * .018, 1.);
  if (c.w < ${TORCH.near.toFixed(3)}) return 1.;
  vec3 p = c.xyz / c.w * .5 + .5; p.z -= .0011 / (c.w * c.w) + .00001;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
  float a = dither(pixel) * 6.2832, s = uTorchTexel * 1.5; vec2 r = vec2(cos(a), sin(a)) * s, q = vec2(-r.y, r.x) * .55;
  return (texture(uTorchMap, vec3(p.xy + r, p.z)) + texture(uTorchMap, vec3(p.xy - r, p.z)) + texture(uTorchMap, vec3(p.xy + q, p.z)) + texture(uTorchMap, vec3(p.xy - q, p.z))) * .25;
}
`;

const VERTEX = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
out vec3 vAt; out vec3 vN; out vec2 vUv; out vec4 vShade;
#ifdef SHADED
in vec4 shade;
#endif
#ifdef SWAY
uniform float uTime; uniform vec2 uGust; uniform float uSway;
#ifdef BRUSH
uniform vec4 uBrush;
#endif
#endif
#ifdef REST
out vec3 vRest;
#endif
#ifdef EMBERS
in float ember;
#endif
#ifdef JOINTS
// A leg (ride-legs.js) folds itself: the angle of each of its parts to the line from its hip to its foot, and the mouth of the hole it comes out of.
in vec4 skinIndex, skinWeight, joints, den; in vec2 make; out float vDeep;
void folded(inout vec3 p, inout vec3 n) {
  const vec4 REST = vec4(0., .315, .650, .875); vec4 c = cos(joints), s = sin(joints); vec2 at[4]; at[0] = vec2(0.); at[1] = .315 * vec2(c.x, s.x); at[2] = at[1] + .335 * vec2(c.y, s.y); at[3] = at[2] + .225 * vec2(c.z, s.z);
  vec3 q = vec3(0.), m = vec3(0.); p.xy *= make.x;
  for (int i = 0; i < 4; i++) { float w = skinWeight[i]; if (w <= 0.) continue; int j = int(skinIndex[i] + .5); float z = p.z - REST[j]; q += w * vec3(p.x, at[j].y + z * s[j] + p.y * c[j], at[j].x + z * c[j] - p.y * s[j]); m += w * vec3(n.x, n.z * s[j] + n.y * c[j], n.z * c[j] - n.y * s[j]); }
  p = q; n = m;
}
#endif
void main() {
  vec3 objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #ifdef REST
  vRest = position;
  #endif
  #include <skinning_vertex>
  #ifdef JOINTS
  folded(transformed, objectNormal);
  #endif
  mat4 place = modelMatrix;
  #ifdef USE_INSTANCING
  place = place * instanceMatrix;
  #endif
  vec4 at = place * vec4(transformed, 1.);
  #ifdef SWAY
  float high = max(0., transformed.y) * uSway, wave = sin(uTime * 1.1 + place[3].x * .7 + place[3].z * .9) + .5 * sin(uTime * 2.7 + place[3].x * 1.9 + transformed.x * 2.);
  at.xz += uGust * high * high * wave;
  #ifdef BRUSH
  { vec2 off = place[3].xz - uBrush.xz; float k = uBrush.w * exp(-dot(off, off) * 1.1) * smoothstep(0., 1.6, transformed.y); at.xz += (off / (length(off) + .2) * .42 + vec2(sin(uTime * 31. + place[3].x * 9.), cos(uTime * 27. + place[3].z * 7.)) * .07) * k; at.y -= k * .16; }
  #endif
  #endif
  vShade = vec4(1.);
  #ifdef SHADED
  vShade = shade;
  #endif
  #ifdef EMBERS
  vShade.a *= ember;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vShade.rgb *= instanceColor;
  #endif
  #ifdef JOINTS
  vDeep = dot(den.xyz, at.xyz) - den.w;
  #endif
  vAt = at.xyz; vN = normalize(mat3(place) * objectNormal); vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

const SURFACE = /* glsl */`
in vec3 vAt; in vec3 vN; in vec2 vUv; in vec4 vShade;
#ifdef REST
in vec3 vRest;
#endif
layout(location = 0) out highp vec4 pc_out;
uniform sampler2D map; uniform sampler2D relief; uniform vec3 uTint; uniform vec3 uLook;   // relief depth, roughness times, roughness plus
uniform vec3 uGlow, uEmber, uEmberAt;
#ifdef WALLED
// Lamps cast no shadows, so what stands behind a wall is told so: the plane of it, and only what is out in front has anything of them.
uniform vec4 uWalled;
#define OPEN smoothstep(-.02, .012, dot(uWalled.xyz, vAt) - uWalled.w)
#else
#define OPEN 1.
#endif
vec3 bump(vec3 n, vec2 uv, vec2 slope) {
  vec3 a = dFdx(vAt), b = dFdy(vAt); vec2 c = dFdx(uv), d = dFdy(uv); c.y = -c.y; d.y = -d.y;
  vec3 bn = cross(b, n), an = cross(n, a), T = bn * c.x + an * d.x, B = bn * c.y + an * d.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  slope = (slope * 2. - 1.) * uLook.x; return normalize(T * k * slope.x + B * k * slope.y + n * sqrt(max(.04, 1. - dot(slope, slope))));
}
vec3 N, V, F0, body; float rough;
vec3 lit(vec3 L, vec3 light) {
  float nl = dot(N, L), front = max(nl, 0.); vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.), lh = max(dot(L, H), 0.), a = rough * rough, a2 = a * a, d = nh * nh * (a2 - 1.) + 1.;
  vec3 shine = (F0 + (1. - F0) * pow(1. - lh, 5.)) * (a2 / (d * d) * .25 / (max(.08, lh * lh) * (rough + .5)));
  vec3 soft = vec3(front);
  #ifdef SKIN
  // light creeps round flesh, and comes out of it red
  soft = clamp((nl + vec3(.42, .2, .14)) / (1. + vec3(.42, .2, .14)), 0., 1.); soft *= soft;
  #endif
  #ifdef THIN
  soft = vec3(max(nl, 0.) + max(-nl, 0.) * .45);
  #endif
  return light * (body * soft + min(shine, vec3(8.)) * front);
}
`;

const SHINE = /* glsl */`
  vec3 sum = body * mix(uGround, uSky, N.y * .5 + .5) * dark + lit(uMoonAim, uMoonColour * dark);
  if (uFlashColour.x + uFlashColour.y > 0.) sum += lit(uFlashAim, uFlashColour * mix(dark, 1., .4));
  { vec3 to = uTorchAt - vAt; float d2 = dot(to, to); vec3 L = to * inversesqrt(d2); float c = dot(-L, uTorchAim);
    if (c > ${Math.cos(TORCH.wide * 1.02).toFixed(4)} && uTorchColour.x > 0.) sum += lit(L, uTorchColour * TORCHED * beam(c) / spent(d2) * torchSees(vAt, normalize(vN), gl_FragCoord.xy) * mix(dark, 1., .5)); }
  { vec3 to = uNearAt - vAt; float d2 = dot(to, to); if (d2 < 2.2) sum += lit(to * inversesqrt(d2), uNearColour * OPEN / (d2 + .1) * (1. - smoothstep(.5, 2.2, d2))); }
  { vec3 to = uHeadAt - vAt; float d2 = dot(to, to); vec3 L = to * inversesqrt(d2); float c = dot(-L, uHeadAim); if (c > .55) sum += lit(L, uHeadColour * smoothstep(.55, .95, c) / (d2 + 1.)); }
  for (int i = 0; i < uSpots; i++) { vec3 to = uSpotAt[i] - vAt; float d2 = dot(to, to); vec3 L = to * inversesqrt(d2); float s = cone(i, -L); if (s > .002) { if (i == 0) s *= keySees(vAt, normalize(vN), gl_FragCoord.xy, 1.6); sum += lit(L, uSpotColour[i] * s / (d2 + 1.) * mix(dark, 1., .4)); } }
  for (int i = 0; i < LAMPS; i++) { vec3 to = uLampAt[i] - vAt; float d2 = dot(to, to); if (d2 < 170. && uLampColour[i].x > 0.) sum += lit(to * inversesqrt(d2), uLampColour[i] * OPEN * inversesqrt((d2 + .06) * (d2 + .06) + .13) * (1. - smoothstep(60., 170., d2)) * mix(dark, 1., .4)); }
`;

const PLAIN = /* glsl */`
void main() {
  vec4 texel = texture(map, vUv); vec4 low = texture(relief, vUv); vec3 n = normalize(vN);
  #ifdef CUT
  // holes in cloth and the gaps between hairs; far off, where they blur into the hairs, what is left is kept thicker
  { vec2 dx = dFdx(vUv) * 1024., dy = dFdy(vUv) * 1024.; float l = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-6)); if (low.a * (1. + .34 * l) < .5) discard; }
  #endif
  #ifdef BOTH
  if (!gl_FrontFacing) n = -n;
  #endif
  V = normalize(uEye - vAt); N = bump(n, vUv, low.xy); body = texel.rgb * uTint * vShade.rgb; float dark = vShade.a;
  #ifdef EMBER
  dark = 1.;
  #endif
  rough = clamp(low.z * uLook.y + uLook.z, .06, 1.); F0 = vec3(.04) * clamp(dot(texel.rgb, vec3(90.)), 0., 1.);   // what is painted quite black is a hole: it does not even shine
  #ifdef METAL
  F0 = mix(vec3(.04), body * 1.6, METAL); body *= 1. - METAL;
  #endif
  #ifdef WET
  // rain has been at it: darker where it soaks in, and shining on what faces the sky
  { float w = uWet * WET * smoothstep(-.5, .8, N.y + .35); body *= 1. - .35 * w; rough = mix(rough, rough * .52, w); }
  #endif
  PAINT
  ${SHINE}
  sum += uGlow;
  #ifdef EMBER
  // a flame somewhere inside: the rind lets it through where it is thin
  { vec3 d = vRest - uEmberAt; float e = .011 / (.004 + dot(d, d)); sum += uEmber * vShade.a * e * mix(vec3(1., .33, .05), vec3(1., .74, .32), clamp(e, 0., 1.)) * (.2 + texel.rgb * 4.); }
  #endif
  EXTRA
  pc_out = vec4(sum, ALPHA);
}`;

// The lane and the floor of the wood: three surfaces, melted into one another by how high each stands, and lying water.
const GROUND = /* glsl */`
uniform sampler2D mapB; uniform sampler2D reliefB; uniform sampler2D mapC; uniform sampler2D reliefC;
void main() {
  vec2 a = vAt.xz * .36, b = vAt.xz * .42 + .37, c = vAt.zx * .5 + .11; vec3 n = normalize(vN);
  vec4 mud = texture(map, a), leaf = texture(mapB, b), soil = texture(mapC, c), rm = texture(relief, a), rl = texture(reliefB, b), rs = texture(reliefC, c);
  float broad = texture(relief, vAt.xz * .047).x, hm = dot(mud.rgb, vec3(.6)) + .1, hl = dot(leaf.rgb, vec3(1.1)), hs = dot(soil.rgb, vec3(.8)) + .1;
  vec3 w = vec3(vShade.r, vShade.g, vShade.b) + (broad - .5) * vec3(-.35, .5, 0.); w = max(w + vec3(hm, hl, hs) * .55, 0.); float top = max(w.x, max(w.y, w.z)); w = max(w - top + .22, 0.); w /= w.x + w.y + w.z;
  vec4 low = rm * w.x + rl * w.y + rs * w.z; V = normalize(uEye - vAt); N = bump(n, a, vec2(low.x, low.y));
  body = (mud.rgb * w.x * vec3(.62, .55, .5) + leaf.rgb * w.y * .72 + soil.rgb * w.z * .6) * mix(.72, 1.12, broad); rough = clamp(low.z, .1, 1.); F0 = vec3(.03); float dark = 1.;
  // wet clay in the ruts, and water standing where they are deepest
  float damp = uWet * clamp(w.x * .8 + .25, 0., 1.); body *= 1. - .4 * damp; rough = mix(rough, .34, damp * .75);
  float pool = smoothstep(.45, .62, vShade.a + (broad - .5) * .35 - dot(low.xy - .5, vec2(.25)));
  body = mix(body, body * vec3(.16, .15, .13), pool); rough = mix(rough, .045, pool); N = normalize(mix(N, vec3(0., 1., 0.) + vec3(sin(vAt.x * 9. + uTime * 1.7), 0., cos(vAt.z * 8. - uTime * 1.3)) * .012, pool));
  ${SHINE}
  float glance = pow(1. - max(dot(N, V), 0.), 5.); sum += (uAirColour * 2.2 + uSky) * mix(.02, .7, glance) * pool;
  pc_out = vec4(sum, 1.);
}`;

const DEPTH_FRAGMENT = `layout(location = 0) out highp vec4 pc_out;
#ifdef CUT
in vec2 vUv; uniform sampler2D relief;
#endif
void main() {
  #ifdef CUT
  if (texture(relief, vUv).a < .4) discard;
  #endif
  pc_out = vec4(1.);
}`;

// `surface` is a pair of pictures (ride-pack.js), or none for plain colour. Options: tint, bump, rough: [times, plus],
// wet, metal, sway, thin (light comes through), both (seen from either side), skin, shaded (a `shade` attribute),
// cut (holes, see ride-pack.js), embers (every instance has its own flame, an `ember` attribute), brush (things pushed aside by uBrush), joints (a leg that folds itself), ember (a flame at emberAt, in the model at rest: the shade's fourth part says what it reaches), walled (what no lamp reaches behind this plane: a { value: Vector4 } to share, or one of its own), glow, alpha, and GLSL of its own: pars, paint, extra.
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
const level = new THREE.DataTexture(new Uint8Array([128, 128, 160, 255]), 1, 1); level.needsUpdate = true;
export function nightMaterial(night, surface, o = {}) {
  const defines = {}; if (o.wet) defines.WET = (+o.wet).toFixed(2); if (o.metal) defines.METAL = (+o.metal).toFixed(2);
  for (const [k, on] of [["SWAY", o.sway], ["THIN", o.thin], ["BOTH", o.both], ["SKIN", o.skin], ["SHADED", o.shaded || o.ember], ["REST", o.rest || o.ember], ["CUT", o.cut], ["EMBER", o.ember], ["EMBERS", o.embers], ["BRUSH", o.brush], ["JOINTS", o.joints], ["WALLED", o.walled]]) if (on) defines[k] = 1; defines.TORCHED = (o.torched ?? 1).toFixed(3);
  const uniforms = { ...night.uniforms, map: surface?.map ?? { value: white }, relief: surface?.relief ?? { value: level },
    uTint: { value: typeof o.tint === "number" && o.tint < 64 ? new THREE.Color().setScalar(o.tint) : new THREE.Color(o.tint ?? 0xffffff) }, uLook: { value: new THREE.Vector3(o.bump ?? 1, o.rough?.[0] ?? 1, o.rough?.[1] ?? 0) }, uGlow: { value: new THREE.Vector3(...(o.glow ?? [0, 0, 0])) }, uSway: { value: o.sway ?? 0 }, uEmber: { value: new THREE.Vector3(...(o.ember ?? [0, 0, 0])) }, uEmberAt: { value: new THREE.Vector3(...(o.emberAt ?? [0, 0, 0])) }, ...(o.walled ? { uWalled: o.walled.value ? o.walled : { value: new THREE.Vector4(0, 0, 0, -1) } } : {}), ...(o.uniforms ?? {}) };
  const main = o.ground ? GROUND : PLAIN.replace("PAINT", o.paint ?? "").replace("EXTRA", o.extra ?? "").replace("ALPHA", o.alpha ?? "1.");
  const m = new THREE.ShaderMaterial({ name: o.name ?? "night", glslVersion: THREE.GLSL3, defines, uniforms, vertexShader: VERTEX, fragmentShader: LIGHT_PARS + SURFACE + (o.pars ?? "") + main,
    side: o.both ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.alpha, depthWrite: o.depthWrite ?? !o.alpha, blending: o.blending ?? THREE.NormalBlending });
  if (o.casts !== false && !o.alpha) m.userData.depth = new THREE.ShaderMaterial({ name: "night depth", glslVersion: THREE.GLSL3, defines, uniforms, vertexShader: VERTEX, fragmentShader: DEPTH_FRAGMENT, side: o.both ? THREE.DoubleSide : THREE.FrontSide, colorWrite: false });
  return m;
}
export function groundMaterial(night, mud, leaves, soil) {
  return nightMaterial(night, mud, { ground: true, shaded: true, casts: false, name: "lane", uniforms: { mapB: leaves.map, reliefB: leaves.relief, mapC: soil.map, reliefC: soil.relief } });
}
