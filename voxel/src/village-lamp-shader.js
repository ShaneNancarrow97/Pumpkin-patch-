// How the village's materials read its lamplight. src/village-lamplight.js paints every lamp, window and carved pumpkin
// into two pictures of the valley from above; a face looks a pace out in front of itself in them, finds what light
// falls there, how high it hangs and which way it stands, and is lit as if by one lamp in that place. Two texture
// reads stand in for every lamp in the village, so no lamp ever goes out because eight others are nearer.
// The WebGPU materials read the same uniforms (rendering/village-node-materials.js).
import * as THREE from "three";
import { LAMP_FIELD } from "./content/village-lamplight.js";

const pixel = (...c) => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; };
export const BLANK_LAMPS = Object.freeze({ light: pixel(0, 0, 0, 80), way: pixel(128, 128, 255, 255), fall: pixel(150, 92, 44, 0) });
BLANK_LAMPS.fall.colorSpace = THREE.SRGBColorSpace;
export const LAMP_LOOK = Object.freeze({
  gain: 1.78,       // how bright a lit spot is
  ease: .36,        // how much the brightest spots are held back, so pale stone beside a lamp keeps its colour
  pale: .46,        // and how much of it a pale wall or cloth gives up, so plaster by a lamp is warm rather than white
  sheen: .9,        // how much of it gleams off smooth stone
  out: .9,          // how far in front of itself a face looks, in world units
  wrap: .3,         // how far round a face the light still reaches
  bounce: .16,      // what comes back off everything else
  level: 1.6, fade: 3.4,   // a lamp keeps its strength this far above and below itself, then loses half over this much more
  glow: .3, climb: 9,      // what lit ground sends back up at whatever hangs over it, and how high that carries
});
// lampRect: the pictures' corner and one over their size. lampTone: gain, sheen, how much of the ground's own shade shows,
// and how far the pictures' heights are moved (a cave lies below what they can tell).
// lampFall: the leaves that have come down (their colour, and how thick), read by the ground.
// lampMoon: where the moon's drawn shadows are centred, and from how far off the painted ones take over.
export const lampLight = Object.freeze({
  lampMap: { value: BLANK_LAMPS.light }, lampWay: { value: BLANK_LAMPS.way }, lampFall: { value: BLANK_LAMPS.fall }, lampRect: { value: new THREE.Vector4(0, 0, 0, 0) },
  lampTone: { value: new THREE.Vector4(LAMP_LOOK.gain, LAMP_LOOK.sheen, 1, 0) }, lampMoon: { value: new THREE.Vector4(0, 0, 1e6, 2e6) },
});
const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + "."; }, L = LAMP_LOOK, F = LAMP_FIELD;
export const LAMP_PARS = `
uniform sampler2D lampMap; uniform sampler2D lampWay; uniform vec4 lampRect, lampTone, lampMoon;
vec4 lampHere; vec3 lampTo, lampRaw;
// The light that falls at a spot (world units) in front of a face; lampTo then says where it comes from, from there.
vec3 villageLamp(vec3 at, vec3 face) {
  vec2 pace = face.xz * ${f(L.out)}, spot = (at.xz + pace - lampRect.xy) * lampRect.zw; vec4 lit = texture2D(lampMap, spot); lampHere = texture2D(lampWay, spot);
  vec2 off = (lampHere.xy * 2. - 1.) * ${f(F.reach)} + pace; lampTo = vec3(off.x, ${f(F.low)} + lit.a * ${f(F.rise)} + lampTone.w - at.y, off.y);
  float far = max(0., abs(lampTo.y) - ${f(L.level)}) / ${f(L.fade)}; lampRaw = lit.rgb * lit.rgb * lampTone.x; vec3 lamp = lampRaw / (1. + far * far); return lamp / (1. + ${f(L.ease)} * max(lamp.r, max(lamp.g, lamp.b))); }
// The colour a built thing shows the lamps.
vec3 lampPaint(vec3 c) { return c * (1. - ${f(L.pale)} * smoothstep(.2, .78, dot(c, vec3(.3, .59, .11)))); }
// What the lit ground sends back up at the underside of an eave, an arch or a branch.
vec3 lampRise(vec3 n) { return lampRaw * (.5 - .5 * n.y) * ${f(L.glow)} * exp2(min(0., lampTo.y) / ${f(L.climb)}); }
// The lamps as still water shows them: a mirrored line of sight passes over the valley, and finds a lamp where it runs at
// that lamp's own height. The light's picture is squared, so only what is close to the lamp itself is seen.
vec3 lampMirror(vec3 at, vec3 ray) {
  vec2 run = ray.xz / max(.17, ray.y); vec3 sum = vec3(0.);
  for (int i = 0; i < 5; i++) { float up = .8 + float(i) * 1.05; vec4 lit = texture2D(lampMap, (at.xz + run * up - lampRect.xy) * lampRect.zw); float off = (${f(F.low)} + lit.a * ${f(F.rise)} + lampTone.w - at.y - up) * .95; vec3 lamp = lit.rgb * lit.rgb; sum += lamp * dot(lamp, vec3(.36)) * exp2(-off * off); }
  return sum * lampTone.x; }
float lampFacing(vec3 n) { return ${f(L.bounce)} + ${f(1 - L.bounce)} * max(0., dot(n, normalize(lampTo)) + ${f(L.wrap)}) / ${f(1 + L.wrap)}; }
float lampShade(vec2 at) { return mix(1., lampHere.a, smoothstep(lampMoon.z, lampMoon.w, distance(at, lampMoon.xy))); }`;

// Where a lit fragment is, and which way it faces, in the world (three keeps both in the camera's own space).
const PLACE = `vec3 lampEye = (vec4(vViewPosition, 0.) * viewMatrix).xyz, lampAt = cameraPosition - lampEye; vec3 lampN = inverseTransformDirection(normal, viewMatrix);`;
const GLEAM = `vec3 lampHalf = normalize(normalize(lampTo) + normalize(lampEye));`;
// kind: "face" for built things, "ground" for the earth (which also gathers shade at the foot of things),
// "paving" the same with wet stone's glint (village-ground-shader.js says how wet), "person" for a painted figure, lit
// all over, "figure" for a modelled one, lit rather more on the side that faces the lamp, "water" for what mirrors the lamps.
const LIT = {
  face: `${PLACE} vec3 lampLit = villageLamp(lampAt, inverseTransformDirection(nonPerturbedNormal, viewMatrix)); ${GLEAM}
    vec3 lampCoat = lampPaint(diffuseColor.rgb); totalEmissiveRadiance += lampRise(lampN) * lampCoat + lampLit * (lampCoat * lampFacing(lampN) + vec3(.55, .5, .45) * lampTone.y * (1. - roughnessFactor) * pow(max(0., dot(lampN, lampHalf)), 28.));`,
  ground: `${PLACE} vec3 lampLit = villageLamp(lampAt, vec3(0.)); totalEmissiveRadiance += lampLit * diffuseColor.rgb * lampFacing(lampN);`,
  paving: `${PLACE} vec3 lampLit = villageLamp(lampAt, vec3(0.)); ${GLEAM} float lampDot = max(0., dot(lampN, lampHalf)), lampGraze = pow(1. - max(0., dot(lampN, normalize(lampEye))), 3.);
    totalEmissiveRadiance += lampLit * (diffuseColor.rgb * lampFacing(lampN) + vec3(.95, .86, .74) * lampTone.y * (mix(.05 * pow(lampDot, 12.), .46 * pow(lampDot, 64.) + .1 * pow(lampDot, 14.), groundWet) + groundPool * 1.8 * pow(lampDot, 340.)));
    totalEmissiveRadiance += (vec3(.03, .027, .05) * groundWet * lampGraze + (groundSky(normalize(lampEye)) * (.42 + .7 * lampGraze) + lampLit * .05) * groundPool) * (.35 + .65 * lampHere.b);`,
  person: `${PLACE} vec3 lampLit = villageLamp(lampAt, vec3(0.)); totalEmissiveRadiance += lampLit * diffuseColor.rgb * .82;`,
  figure: `${PLACE} vec3 lampLit = villageLamp(lampAt, vec3(0.)); totalEmissiveRadiance += lampLit * diffuseColor.rgb * mix(.82, 1.05 * lampFacing(lampN), .55);`,
  water: `${PLACE} vec3 lampLit = villageLamp(lampAt, vec3(0.)); ${GLEAM} vec3 lampRay = reflect(-normalize(lampEye), lampN); lampRay.y = max(.02, lampRay.y); float lampGraze = 1. - clamp(dot(lampN, normalize(lampEye)), 0., 1.);
    totalEmissiveRadiance *= .3 + .7 * lampHere.b;
    totalEmissiveRadiance += lampLit * (diffuseColor.rgb * .5 + vec3(.9, .85, .8) * .3 * pow(max(0., dot(lampN, lampHalf)), 70.)) + lampMirror(lampAt, lampRay) * (.12 + .75 * lampGraze * lampGraze);`,
};
const SHADE = {
  face: `{ float lampDim = lampShade(lampAtWorld.xz); reflectedLight.directDiffuse *= lampDim; reflectedLight.directSpecular *= lampDim; }`,
  ground: `{ float lampDim = lampShade(lampAtWorld.xz); reflectedLight.directDiffuse *= lampDim; reflectedLight.directSpecular *= lampDim; reflectedLight.indirectDiffuse *= mix(1., lampHere.b, lampTone.z); }`,
};
SHADE.paving = SHADE.ground; SHADE.person = SHADE.figure = SHADE.water = SHADE.face;

// Adds the lamps to a lit material's fragment shader (Standard, Phong or Lambert, all as three writes them).
export function lampFragment(source, kind = "face", pars = "") {
  if (!LIT[kind]) throw new Error(`No village lamplight for ${kind}`);
  const lit = source.includes("#include <roughnessmap_fragment>") ? LIT[kind] : LIT[kind].replace("(1. - roughnessFactor)", ".2"); // Lambert has no roughness of its own
  return source.replace("#include <common>", `#include <common>${LAMP_PARS}\nvec3 lampAtWorld;${pars}`)
    .replace("#include <lights_fragment_begin>", `{ ${lit} lampAtWorld = lampAt; }\n#include <lights_fragment_begin>`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${SHADE[kind]}`);
}
// Lets a material take the village's lamps. Whatever it already did to its shader stays; `pars` is declared after them.
export function takeVillageLamp(material, kind = "face", pars = "") {
  if (!material || material.userData.villageLamp) return material;
  const before = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => { before(shader, renderer); Object.assign(shader.uniforms, lampLight); shader.fragmentShader = lampFragment(shader.fragmentShader, kind, pars); };
  material.customProgramCacheKey = () => `${key()}|village-lamp-8-${kind}`;
  material.userData.villageLamp = kind; material.needsUpdate = true;
  return material;
}
