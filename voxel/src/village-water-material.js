// The village's water. It holds the dusk: a violet sky with its clouds and a few stars, the dark crowns along the bank,
// and every lamp drawn out into a long wavering streak (village-lamp-shader.js finds those, kind "water"). It is clear
// over the shallows and nearly black where it is deep, laps at its own edge a texel at a time, and boils white where a
// fall comes down. Falling water is painted the same way, in strands. All of it moves by one clock. Lights, shadows and
// fog stay three's own. The WebGPU materials read the same uniforms (rendering/village-node-materials.js).
//
// Every water mesh carries `shore`, two numbers a vertex in world units: how far in from the waterline (less than none
// under the bank), and how much a fall stirs it there (0 to 1). village-water.js makes such meshes.
import * as THREE from "three";

export const VILLAGE_WATER = Object.freeze({
  // Which way each ripple runs, how close its crests are, how fast it goes and how steep it stands.
  waves: Object.freeze([[.8603, .5098, 1.7, .72, .05], [-.5704, .8214, 2.9, -1.0, .034], [.2588, -.9659, 4.7, 1.35, .024], [-.9511, -.309, 7.9, -1.9, .015]].map(Object.freeze)),
  texel: 14,                                      // foam's texels a world unit, near the ground's own
  shelves: 3.6,                                   // world units from the edge to deep water
  mirror: Object.freeze({ least: .1, most: .86, power: 3.4 }),   // how much it mirrors from straight above and along it
});
// Open water, the Marsh's pools, and a bowl: what the light finds in the deep and in the shallows, and how still each lies.
export const WATER_BODIES = Object.freeze({
  moat: Object.freeze({ color: 0x173a55, shallow: 0x3f8088, specular: 0x596576, shininess: 110, opacity: .95, still: 1 }),
  marsh: Object.freeze({ color: 0x123038, shallow: 0x3c7a62, specular: 0x4a5c68, shininess: 95, opacity: .94, still: .62 }),
  bowl: Object.freeze({ color: 0x24587a, shallow: 0x63a4b4, specular: 0x596576, shininess: 110, opacity: .9, still: .8 }),
});

// A view owns one clock for all its water. Freezing it preserves the current
// ripple pattern, so changing Reduced motion never jumps to a different surface.
export function createVillageWaterClock() {
  const uniform = { value: 0 };
  return { uniform, tick(dt = 0, { reducedMotion = false } = {}) {
    if (!reducedMotion && Number.isFinite(dt) && dt > 0) uniform.value += Math.min(.25, dt);
  } };
}

const W = VILLAGE_WATER, f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + "."; };
const NOISE = `
uniform float villageWaterTime;
float waterDot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float waterCloud(vec2 p) { vec2 i = floor(p), k = p - i; k *= k * (3. - 2. * k); return mix(mix(waterDot(i), waterDot(i + vec2(1., 0.)), k.x), mix(waterDot(i + vec2(0., 1.)), waterDot(i + 1.), k.x), k.y); }`;
const WATER = `
varying vec3 vVillageWaterWorld; varying vec2 vVillageShore;
uniform vec3 villageShallow; uniform float villageStir;${NOISE}
// Ripples that wander, so no crest runs straight; each softens before it becomes smaller than a pixel.
vec3 villageWaterNormal(vec2 world) {
  float t = villageWaterTime, q; vec2 at = world + (vec2(waterCloud(world * .31 + t * .04), waterCloud(world * .31 + vec2(7.3, 2.9) - t * .03)) - .5) * 2.6, slope = vec2(0.);
${W.waves.map(([x, z, close, pace, steep]) => `  q = dot(at, vec2(${f(x)}, ${f(z)})) * ${f(close)} + t * ${f(pace)}; slope += vec2(${f(x)}, ${f(z)}) * cos(q) * ${f(steep)} * (1. - smoothstep(.3, 1.3, fwidth(q)));`).join("\n")}
  slope *= villageStir; return normalize(vec3(-slope.x, 1., -slope.y)); }
// What a mirrored line of sight finds: trees low down along the bank, then the plum of the horizon, cloud and indigo, and stars.
vec3 waterDusk(vec3 ray) {
  vec2 round = normalize(ray.xz + vec2(1e-5)), dome = ray.xz / (ray.y + .32); float up = ray.y, crowns = .045 + .15 * waterCloud(round * 5.) + .085 * waterCloud(round * 17. + 3.);
  float cloud = waterCloud(dome * 1.5 + vec2(villageWaterTime * .012, 0.)) * .62 + waterCloud(dome * 4.3 + 5.) * .38;
  vec3 sky = mix(vec3(.2, .092, .17), vec3(.062, .046, .15), smoothstep(.04, .42, up)) + vec3(.17, .08, .17) * smoothstep(.5, .76, cloud) * (1. - .55 * up);
  sky += vec3(.62, .6, .8) * step(.986, waterDot(floor(dome * 21.))) * smoothstep(.3, .62, up) * (1. - smoothstep(.4, .6, cloud));
  return mix(mix(vec3(.012, .013, .026), vec3(.06, .026, .036), waterCloud(round * 41. + up * 30.) * waterCloud(round * 9.)), sky, smoothstep(crowns - .02, crowns + .02, up)); }`;
const SURFACE = `
{ vec2 wAt = vVillageWaterWorld.xz, wA = dFdx(wAt), wB = dFdy(wAt); float wEdge = vVillageShore.x, wT = villageWaterTime, wDet = wA.x * wB.y - wA.y * wB.x, wWide = max(length(wA), length(wB)) * ${f(W.texel)};
  // Foam is painted in texels, so the edge is asked at each texel's middle, until texels grow smaller than the screen's own.
  if (wWide < 1.4) { vec2 wOff = (floor(wAt * ${f(W.texel)}) + .5) / ${f(W.texel)} - wAt, wE = vec2(dFdx(wEdge), dFdy(wEdge)); wEdge += dot(vec2(wE.x * wB.y - wE.y * wA.y, wE.y * wA.x - wE.x * wB.x) / (abs(wDet) < 1e-9 ? 1e-9 : wDet), wOff); wAt += wOff; }
  float wSoft = clamp(wWide * .05, .004, .2), wN = waterCloud(wAt * 1.6 + vec2(wT * .11, -wT * .07)), wLap = .5 + .5 * sin(wT * .8 + wN * 5. + wAt.x * .35 + wAt.y * .27);
  float wDeep = smoothstep(0., ${f(W.shelves)}, wEdge + (waterCloud(wAt * .42) - .5) * 1.7);
  // The lap at the edge, a broken line further out where the last one is spent, and a wandering net of ripple-light.
  float wRim = 1. - smoothstep(0., wSoft, wEdge - (.03 + (.13 * wLap + .1 * wN) * villageStir * villageStir)), wLine = (1. - smoothstep(.028, .028 + wSoft, abs(wEdge - (.42 + .5 * wLap + .5 * wN)))) * smoothstep(.46, .6, waterCloud(wAt * 2.3 + 5.));
  vec2 wC = wAt * 1.3 + (vec2(waterCloud(wAt * .8 + wT * .12), waterCloud(wAt * .8 + 9. - wT * .1)) - .5) * 2.6; float wNet = (1. - smoothstep(.05, .12 + wSoft, abs(sin(wC.x * 1.9) + sin(wC.y * 2.2 + 1.) + sin((wC.x + wC.y) * 1.25)))) * (1. - .75 * wDeep) * (1. - smoothstep(.5, 2.5, wWide));
  // Under a fall it boils, and rings of foam ride out from there.
  float wChurn = vVillageShore.y, wBoil = wChurn <= 0. ? 0. : smoothstep(.0, .12, wChurn * 1.25 - waterCloud(wAt * 2.7 + vec2(wT * 1.3, -wT * .9)) * .62 - waterCloud(wAt * 6.1 - wT * 1.7) * .3);
  float wFoam = max(max(wRim * mix(.12, .72, villageStir * villageStir), wLine * .3 * villageStir), wBoil * .9);
  vec3 wEye = normalize(cameraPosition - vVillageWaterWorld), wUp = inverseTransformDirection(normal, viewMatrix), wRay = reflect(-wEye, wUp); wRay.y = max(.004, wRay.y);
  float wMirror = (${f(W.mirror.least)} + ${f(W.mirror.most - W.mirror.least)} * pow(1. - clamp(dot(wUp, wEye), 0., 1.), ${f(W.mirror.power)})) * (1. - wFoam);
  diffuseColor.rgb = mix(mix(villageShallow, diffuseColor.rgb, wDeep) * (1. - wMirror * .8) + villageShallow * wNet * .5, vec3(.46, .55, .6), wFoam);
  diffuseColor.a *= clamp(mix(.56, 1., smoothstep(0., 1.5, wEdge)) + wMirror * .5 + wFoam * .4, 0., 1.);
  totalEmissiveRadiance += waterDusk(wRay) * wMirror + diffuseColor.rgb * .05; }`;

// clock: the view's. body: one of WATER_BODIES. Anything else is Phong's own.
export function createVillageWaterMaterial({ clock = createVillageWaterClock(), body = "moat", ...phongOptions } = {}) {
  const { shallow, still, ...look } = WATER_BODIES[body];
  const material = new THREE.MeshPhongMaterial({ ...look, transparent: true, ...phongOptions });
  const own = { villageWaterTime: clock.uniform, villageShallow: { value: new THREE.Color(shallow) }, villageStir: { value: still } };
  const before = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer); Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 shore; varying vec3 vVillageWaterWorld; varying vec2 vVillageShore;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvVillageWaterWorld = (modelMatrix * vec4(transformed, 1.)).xyz; vVillageShore = shore;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>${WATER}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = normalize(mat3(viewMatrix) * villageWaterNormal(vVillageWaterWorld.xz));
        #ifdef DOUBLE_SIDED
          normal *= faceDirection;
        #endif`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>${SURFACE}`);
  };
  material.customProgramCacheKey = () => `${key}|village-water-3`;
  material.userData.waterClock = clock;
  material.userData.villageWater = { body, worldUnits: true, octaves: W.waves.length, textures: 0, uniforms: own };
  return material;
}

// ---- Falls ---------------------------------------------------------------------------------------------------------
// `fall`, four numbers a vertex: how far across the sheet (0 to 1), how far down it in world units, how wide it is, and
// which sheet it is (each has strands of its own).
const FALL = `
varying vec4 vVillageFall;${NOISE}`;
const POURING = `
{ float pT = villageWaterTime, pAcross = floor(vVillageFall.x * vVillageFall.z * 11.) / 11., pSeed = vVillageFall.w * 13.7;
  // Strands: each column of texels runs at its own pace; the water quickens as it goes down.
  float pOwn = waterDot(vec2(pAcross * 11., pSeed)), pRun = floor((vVillageFall.y * .8 - pT * (3.1 + pOwn * 1.1)) * 9.) / 9.;
  float pStrand = waterCloud(vec2(pAcross * 5.2 + pSeed, pRun * .62)) * .55 + waterCloud(vec2(pAcross * 12.7 + pSeed, pRun * 1.7 + 4.)) * .45, pDown = clamp(vVillageFall.y / 6., 0., 1.);
  float pWhite = smoothstep(.5, .66, pStrand + pDown * .12), pSide = min(vVillageFall.x, 1. - vVillageFall.x) * vVillageFall.z, pEdge = smoothstep(.0, .05, pSide - waterCloud(vec2(pRun * 1.6, pSeed + vVillageFall.x * 2.)) * .2);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .72, .78), pWhite) * (.86 + .28 * pOwn); diffuseColor.a *= pEdge * mix(vVillageFall.w > .5 ? .12 : .74, .94, pWhite) * smoothstep(0., .25, vVillageFall.y + .2);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(.075, .08, .11); }`;
export function createVillageFallMaterial({ clock = createVillageWaterClock(), ...options } = {}) {
  const material = new THREE.MeshLambertMaterial({ color: 0x2f6478, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...options });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.villageWaterTime = clock.uniform;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 fall; varying vec4 vVillageFall;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvVillageFall = fall;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>${FALL}`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>${POURING}`);
  };
  material.customProgramCacheKey = () => "village-fall-1"; material.userData.waterClock = clock; material.userData.villageFall = true;
  return material;
}
