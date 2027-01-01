// The farm's ground: painted tiles (content/ground-tiles.js) laid over the land by where each belongs, the taller
// texel winning where two meet, so grass creeps between stones, and leaves lying over the lot, one by one, as
// thick as they drift. Every stone has a slope, so the moon and the nearest lantern pick out its shoulder; damp
// gathers in the joints and stands in puddles that hold the lanterns' light. The land is level but for what is
// dug, so it costs a few quads.
import * as THREE from "three";
import { TILE, TILE_UNITS, LAYERS, paintGroundTiles, tileMean } from "./content/ground-tiles.js";
import { FARM_AT, FARM_LIGHT_PARS, FARM_LIGHT_GAIN, farmLightUniforms } from "./ground-light.js";
import { meshHeights, noise, G } from "./ground.js";

export const LAYER = Object.freeze(Object.fromEntries(LAYERS.map((name, i) => [name, i])));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

let tiles = null;
// Painted on first use and shared by every piece of ground from then on.
export function groundTiles() {
  if (tiles) return tiles;
  const painted = paintGroundTiles(), make = (data, colour) => {
    const t = new THREE.DataArrayTexture(data, TILE, TILE, LAYERS.length);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
    if (colour) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  return (tiles = { groundColour: { value: make(painted.colour, true) }, groundRelief: { value: make(painted.relief, false) }, groundMean: { value: LAYERS.map((_, k) => new THREE.Vector3(...tileMean(painted.colour, k))) } });
}

const PARS = `${FARM_LIGHT_PARS}
varying vec3 vFarmN;
uniform highp sampler2DArray groundColour; uniform highp sampler2DArray groundRelief;
uniform sampler2D groundZones; uniform sampler2D groundMask; uniform vec4 groundRect; uniform vec3 groundMean[5];
vec4 groundRel; float groundWet, groundPool, groundSoil;
#define GROUND(map, layer) textureGrad(map, vec3(gUv, layer), gDx, gDy)
// Each layer is laid as one clean colour with a quiet pattern in it: how much of the pattern, and what the colour becomes.
vec4 groundPaint(vec4 c, vec3 mean, float pattern, vec3 lift) { return vec4(mix(mean, c.rgb, pattern) * lift, c.a); }
float poolDot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float poolCloud(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(poolDot(i), poolDot(i + vec2(1., 0.)), f.x), mix(poolDot(i + vec2(0., 1.)), poolDot(i + 1.), f.x), f.y); }
// What standing rain holds: dusk overhead, the autumn crowns that lean over it, a star or two, all stirring a little.
vec3 poolSky(vec3 eye) {
  vec2 at = floor(vFarmAt.xz * 20.) / 20.; at.x += sin(at.y * 9. + farmClock * .9) * .035 + sin(at.y * 23. - farmClock * 1.7) * .012;
  vec2 up = at - eye.xz / max(.25, eye.y) * 3.; float crown = poolCloud(up * 1.15) * .62 + poolCloud(up * 3.4) * .38, leaf = smoothstep(.53, .6, crown);
  vec3 sky = mix(vec3(.2, .13, .34), vec3(.09, .08, .24), poolCloud(up * .5)); float star = step(.985, poolDot(floor(at * 9.))) * (.5 + .5 * sin(farmClock * 1.6 + at.x * 40.));
  vec3 crowns = mix(vec3(.1, .014, .012), vec3(.13, .045, .008), poolCloud(up * 2.1 + 7.)) * (.25 + .75 * poolCloud(up * 7.));
  return mix(sky + star * vec3(.34, .32, .46), crowns, leaf * .8); }`;
// Which tile shows. Texels are drawn crisp, with one screen pixel of blend at each edge. A layer's share of the
// spot plus how tall its texel stands decides it, over a narrow band; only the layers present are read. Leaves lie
// over the rest: the denser they drift, the more of the tile's leaves show, each whole. The manager's camera leans
// only a little, so from there each read is one square tap rather than several along the slope.
const SURFACE = `
{ vec2 gAt = vFarmN.y > .5 ? vFarmAt.xz : abs(vFarmN.x) > .5 ? vec2(vFarmAt.z, -vFarmAt.y) : vec2(vFarmAt.x, -vFarmAt.y);
  vec2 gUv = gAt / ${TILE_UNITS.toFixed(1)}, gDx = dFdx(gUv), gDy = dFdy(gUv), gP = gUv * ${TILE.toFixed(1)}, gI = floor(gP + .5);
  vec2 gStep = abs(gDx) + abs(gDy); if (isOrthographic) gDy *= min(1., length(gDx) / max(length(gDy), 1e-6));
  gUv = (gI + clamp((gP - gI) / clamp(gStep * ${TILE.toFixed(1)}, .001, 1.), -.5, .5)) / ${TILE.toFixed(1)};
  vec2 gMap = (vFarmAt.xz - groundRect.xy) * groundRect.zw; vec4 gZone = texture2D(groundZones, gMap), gMask = texture2D(groundMask, gMap);
  float gYard = max(0., 1. - gZone.r - gZone.g - gZone.b), gW0 = -9., gW1 = -9., gW2 = -9., gW3 = -9.; vec4 gC0 = vec4(0.), gC1 = gC0, gC2 = gC0, gC3 = gC0;
  if (gYard > .01) { gC0 = groundPaint(GROUND(groundColour, 0.), groundMean[0], .5, vec3(2.05, 1.98, 2.45)); gW0 = gYard * 1.6 + gC0.a * .42; }
  if (gZone.r > .01) { gC1 = groundPaint(GROUND(groundColour, 1.), groundMean[1], .5, vec3(2.05, 1.98, 2.4)); gW1 = gZone.r * 1.6 + gC1.a * .42; }
  // Mown lawn is lighter, smoother and lies in the mower's bands; wild grass keeps its rough pattern.
  if (gZone.g > .01) { float gBand = sin((vFarmAt.x * .82 + vFarmAt.z * .57) * 3.7), gMown = gMask.a; gC2 = groundPaint(GROUND(groundColour, 2.), groundMean[2], mix(.4, .22, gMown), mix(vec3(1.55, 1.62, 1.6), vec3(1.72, 2.12, 1.7) * (1. + .055 * smoothstep(-.5, .5, gBand) - .0275), gMown)); gW2 = gZone.g * 1.6 + gC2.a * .55; }
  if (gZone.b > .01) { gC3 = groundPaint(GROUND(groundColour, 3.), groundMean[3], .5, vec3(1.7, 1.62, 1.85)); gW3 = gZone.b * 1.6 + gC3.a * .3; }
  float gTop = max(max(gW0, gW1), max(gW2, gW3)) - .16; gW0 = max(0., gW0 - gTop); gW1 = max(0., gW1 - gTop); gW2 = max(0., gW2 - gTop); gW3 = max(0., gW3 - gTop);
  float gSum = gW0 + gW1 + gW2 + gW3; vec4 gC = (gC0 * gW0 + gC1 * gW1 + gC2 * gW2 + gC3 * gW3) / gSum; groundRel = vec4(0.);
  if (gW0 > 0.) groundRel += GROUND(groundRelief, 0.) * gW0;
  if (gW1 > 0.) groundRel += GROUND(groundRelief, 1.) * gW1;
  if (gW2 > 0.) groundRel += GROUND(groundRelief, 2.) * gW2;
  if (gW3 > 0.) groundRel += GROUND(groundRelief, 3.) * gW3;
  groundRel /= gSum; groundSoil = gW3 / gSum; float gStone = (gW0 + gW1 + gW3) / gSum;
  // Damp lies low first: the joints, then the hollows, then whole stones, and stands where it is deepest.
  groundPool = gStone * smoothstep(.02, .06, gMask.g - .56 - gC.a * .3); groundWet = max(groundPool, gStone * .5 * smoothstep(-.06, .03, gMask.g - .56 - gC.a * .3));
  gC.rgb *= (.86 + gMask.r * .28) * (.95 + .1 * smoothstep(.44, .56, poolCloud(vFarmAt.xz * .5) * .72 + poolCloud(vFarmAt.xz * 1.4 + 17.) * .28)) * mix(vec3(1.), vec3(1.1, 1., .84), gMask.b);
  if (gZone.a > .01) { vec4 gL = groundPaint(GROUND(groundColour, 4.), groundMean[4], .8, vec3(1.7, 1.55, 1.5)); float gCut = .87 - min(gZone.a, .8) * .7 - max(0., gZone.a - .8) * 1.6, gLeaf = smoothstep(gCut - .02, gCut + .02, gL.a);
    if (gLeaf > 0.) { gC = mix(gC, gL, gLeaf); groundRel = mix(groundRel, GROUND(groundRelief, 4.), gLeaf); groundWet *= 1. - gLeaf * .7; groundPool *= 1. - gLeaf; } }
  diffuseColor.rgb = gC.rgb * vColor * mix(1., .86, groundWet) * mix(1., .34, groundPool) * mix(mix(vec3(.72, .68, .84), vec3(1.), groundRel.a), vec3(1.), groundPool); }`;
const NORMAL = `
if (vFarmN.y > .5) { vec2 gSlope = (groundRel.xy - .50196) * .9 * mix(1., .55, groundWet) * (1. - groundPool); normal = normalize((viewMatrix * vec4(normalize(vec3(gSlope.x, 1., gSlope.y)), 0.)).xyz); }`;
// The lamp's light falls on the side of a stone that faces it, and a wet one throws its glint towards the eye: on
// level ground that lands a few paces before the lamp, where a real street's would.
const LIGHT = `
{ vec3 farmN = inverseTransformDirection(normal, viewMatrix); vec2 lMap = (vFarmAt.xz + vFarmN.xz * .5 - farmLightRect.xy) * farmLightRect.zw;
  vec4 farmBaked = texture2D(farmLightMap, lMap); vec3 lWay = texture2D(farmAimMap, lMap).rgb, lRaw = vec3(lWay.r * 2. - 1.004, max(.12, lWay.b), lWay.g * 2. - 1.004);
  float lSure = min(1., length(lRaw)); vec3 lDir = normalize(lRaw), lamp = farmBaked.rgb * farmBaked.rgb * ${FARM_LIGHT_GAIN.toFixed(2)} * farmLightGlow;
  float lFace = mix(1., clamp(dot(farmN, lDir) / max(.32, lDir.y), 0., 2.4), lSure * .85);
  vec3 lEye = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - vFarmAt);
  float lWet = max(groundWet * .8 * (1. - groundSoil * .8), groundPool), lGloss = mix(14., mix(70., 420., groundPool), lWet), lGlint = pow(max(0., dot(farmN, normalize(lDir + lEye))), lGloss) * (lGloss + 8.) * mix(.0025, .016, lWet) * lSure;
  totalEmissiveRadiance += diffuseColor.rgb * (farmEase(lamp * lFace, .3) + farmMoving(farmN)) + pow(lamp, vec3(.8)) * lGlint * (1. - groundPool * .55);
  float lGraze = pow(1. - max(0., dot(farmN, lEye)), 3.);
  totalEmissiveRadiance += vec3(.17, .1, .34) * groundWet * (1. - groundSoil) * lGraze * .22 * farmBaked.a;
  if (groundPool > .01) totalEmissiveRadiance += (poolSky(lEye) * (.62 + lGraze) + (vec3(.03, .022, .06) + lamp * .1) * groundPool * (1. - groundPool) * 2.4) * groundPool * (.4 + .6 * farmBaked.a);
  diffuseColor.rgb *= mix(vec3(.62, .55, .74), vec3(1.), farmBaked.a); }`;

function terrainMaterial(uniforms, haze) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, farmLightUniforms, groundTiles(), uniforms, haze ?? {});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${FARM_AT.vertexPars} varying vec3 vFarmN;${haze ? "\nuniform vec4 uHazeRect; uniform vec2 uHazeFade; varying float vHaze;" : ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>${FARM_AT.vertex}
  vFarmN = normalize(mat3(modelMatrix) * normal);${haze ? "\n  vHaze = smoothstep(uHazeFade.x, uHazeFade.y, length(max(max(uHazeRect.xy - vFarmAt.xz, vFarmAt.xz - uHazeRect.zw), 0.)));" : ""}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>${PARS}${haze ? "\nuniform vec3 uHazeColour; varying float vHaze;" : ""}`)
      .replace("#include <map_fragment>", SURFACE).replace("#include <color_fragment>", "")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(groundRel.b, mix(.36, .8, groundSoil), groundWet), .1, groundPool);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>${NORMAL}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>${LIGHT}`);
    if (haze) shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", "#include <fog_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColour, vHaze);");
  };
  material.customProgramCacheKey = () => "farm-terrain-6" + (haze ? "-haze" : "");
  material.userData.farmLight = true;                                                       // it takes the lamps itself
  material.addEventListener("dispose", () => { uniforms.groundZones.value.dispose(); uniforms.groundMask.value.dispose(); });
  return material;
}

// What lies where, as two small pictures: each layer's share of every spot (softened over a texel each way, so an
// edge can wander) with how thick leaves lie, and how worn, how wet and how warm the ground is there.
//   zone(x, z): one of LAYER, or null where the ground is left out
//   litter(x, z): 0 to 1, how thick leaves lie; wet(x, z): 0 to 1, over the weather's own patches; mown(x, z): 1 on a lawn
export function paintZones({ x0, x1, z0, z1 }, zone, { litter = () => 0, wet = () => 0, mown = () => 0, perUnit = 5 } = {}) {
  const w = Math.max(2, Math.round((x1 - x0) * perUnit)), h = Math.max(2, Math.round((z1 - z0) * perUnit)), W = w + 2, n = w * h;
  const kind = new Int8Array(W * (h + 2)), zones = new Uint8Array(n * 4), mask = new Uint8Array(n * 4);
  // One texel beyond each edge, so two pieces of ground agree where they meet.
  for (let j = 0; j < h + 2; j++) for (let i = 0; i < W; i++) kind[j * W + i] = zone(x0 + (i - .5) / perUnit, z0 + (j - .5) / perUnit) ?? -1;
  const share = [0, 0, 0, 0, 0];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    share.fill(0); const here = kind[(j + 1) * W + i + 1];
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const k = kind[(j + b) * W + i + a]; share[k < 0 ? Math.max(0, here) : k] += (a === 1 ? 2 : 1) * (b === 1 ? 2 : 1) / 16; }
    share[2] += share[4];                                                                  // leaves lie on grass, so where they thin out it is grass that shows
    const at = (j * w + i) * 4, x = x0 + (i + .5) / perUnit, z = z0 + (j + .5) / perUnit, wander = (noise(x * 1.9, z * 1.9, 11) - .5) * .5;
    for (let q = 0; q < 3; q++) { const v = share[q + 1]; zones[at + q] = Math.round(255 * clamp(v + wander * v * (1 - v) * 4)); }
    zones[at + 3] = Math.round(255 * Math.max(share[4], .8 * clamp(litter(x, z) * (.5 + noise(x * .8, z * .8, 5)))));
    mask[at] = Math.round(255 * (noise(x * .33 + 40, z * .33, 1) * .6 + noise(x * .11, z * .11 + 70, 2) * .4));
    mask[at + 1] = Math.round(255 * clamp(Math.max(wet(x, z), .2 + noise(x * .27 + 9, z * .27, 3) * .42 + noise(x * .9, z * .9, 4) * .12)));
    mask[at + 2] = Math.round(255 * noise(x * .19 + 5, z * .19, 6)); mask[at + 3] = Math.round(255 * clamp(mown(x, z)));
  }
  return { zones, mask, w, h, perUnit };
}
// A material over `bounds` for any mesh that lies there (the wilds bring their own terraces); `haze` fades it.
export function groundMaterial(bounds, zone, { haze = null, ...lie } = {}) {
  const { zones, mask, w, h, perUnit } = paintZones(bounds, zone, lie), picture = (d) => { const t = new THREE.DataTexture(d, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { value: t }; };
  const material = terrainMaterial({ groundZones: picture(zones), groundMask: picture(mask), groundRect: { value: new THREE.Vector4(bounds.x0, bounds.z0, perUnit / w, perUnit / h) } }, haze);
  material.userData.ground = { bounds, zones, mask, w, h, perUnit };                        // for whoever asks what lies where
  return material;
}
// Ground over `bounds`. height(x, z) heaps it up (0 leaves it level); `hole` leaves it out where another piece lies.
export function buildTerrain(bounds, zone, { height = null, hole = null, farmView = true, flush = false, ...lie } = {}) {
  const nx = Math.round((bounds.x1 - bounds.x0) / G), nz = Math.round((bounds.z1 - bounds.z0) / G), hgt = new Float32Array(nx * nz);
  if (height || hole) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = bounds.x0 + (i + .5) * G, z = bounds.z0 + (j + .5) * G;
    hgt[j * nx + i] = hole?.(x, z) ? NaN : height ? Math.round(height(x, z) * 200) / 200 : 0;
  }
  return meshHeights(bounds, hgt, nx, nz, groundMaterial(bounds, zone, lie), farmView, flush);
}
