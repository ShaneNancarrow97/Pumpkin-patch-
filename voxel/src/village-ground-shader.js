// The village underfoot. content/village-ground.js paints what each district's ground is (its colour, and whether
// it is grown over, bare earth or stone); this lays painted turf, earth and flags over that a texel at a time, the
// taller texel winning where two meet, and fallen leaves over the lot, in the colours of the trees they came from
// and thickest where a wall has caught them. Paving is painted stone by stone (content/village-paving.js): each
// has its own slope, damp gathers in the joints, and rain stands here and there to hold the lamps and the dusk.
// The WebGPU materials read the same pictures (rendering/village-node-materials.js).
import * as THREE from "three";
import { TILE, TILE_UNITS, LAYERS, paintTile, tileMean } from "./content/ground-tiles.js";
import { paintFlags } from "./content/village-paving.js";
import { groundTiles } from "./farm-terrain.js";
import { takeVillageLamp } from "./village-lamp-shader.js";

export const GROUND_LAYER = Object.freeze({ grass: 0, earth: 1, flags: 2, litter: 3 });
const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + "."; };
let tiles = null;
// Turf and leaves are the farm's own, already painted; earth and flags are painted here, on first use.
export function villageGroundTiles() {
  if (tiles) return tiles;
  const farm = groundTiles(), size = TILE * TILE * 4, own = { earth: paintTile("earth"), flags: paintFlags(TILE) }, names = Object.keys(GROUND_LAYER), colour = new Uint8Array(size * names.length), relief = new Uint8Array(size * names.length);
  names.forEach((name, k) => { const at = LAYERS.indexOf(name) * size, take = (kind, map) => own[name]?.[kind] ?? map.value.image.data.subarray(at, at + size); colour.set(take("colour", farm.groundColour), k * size); relief.set(take("relief", farm.groundRelief), k * size); });
  const make = (data, paint) => { const t = new THREE.DataArrayTexture(data, TILE, TILE, names.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (paint) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return (tiles = { villageTiles: { value: make(colour, true) }, villageRelief: { value: make(relief, false) }, villageMean: { value: names.map((_, k) => new THREE.Vector3(...tileMean(colour, k))) } });
}
// The ground's own picture, shared with the grass so blades take the colour of the turf they stand in.
// rect: its corner and one over its size, in world units (three's x and z).
const plain = (() => { const t = new THREE.DataTexture(new Uint8Array([70, 104, 52, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; })();
export const villageGround = Object.freeze({ groundMap: { value: plain }, groundRect: { value: new THREE.Vector4(0, 0, 0, 0) }, groundClock: { value: 0 } });
export function setVillageGround({ data, w, h }, { x0, z0, x1, z1 }, scale) {
  const t = new THREE.DataTexture(data, w, h); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  villageGround.groundMap.value = t; villageGround.groundRect.value.set(x0 * scale, -z0 * scale, 1 / ((x1 - x0) * scale), -1 / ((z1 - z0) * scale)); return t;
}

const VERTEX = [["#include <common>", "#include <common>\nvarying vec3 vGroundAt, vGroundUp;"], ["#include <project_vertex>", "#include <project_vertex>\n  vGroundAt = (modelMatrix * vec4(transformed, 1.)).xyz; vGroundUp = normalize(mat3(modelMatrix) * normal);"]];
export const GROUND_PARS = `
varying vec3 vGroundAt, vGroundUp;
uniform highp sampler2DArray villageTiles; uniform highp sampler2DArray villageRelief; uniform sampler2D lampFall; uniform vec3 villageMean[4]; uniform float groundClock;
vec4 groundRel; float groundWet, groundPool;
// Texels drawn crisp, with one screen pixel of blend at each edge.
vec2 crispTexel(vec2 uv, vec2 size, vec2 wide) { vec2 p = uv * size, i = floor(p + .5); return (i + clamp((p - i) / clamp(wide * size, .001, 1.), -.5, .5)) / size; }
float groundDot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float groundCloud(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(groundDot(i), groundDot(i + vec2(1., 0.)), f.x), mix(groundDot(i + vec2(0., 1.)), groundDot(i + 1.), f.x), f.y); }
float groundBrush(vec2 p) { return smoothstep(.44, .56, groundCloud(p * .34) * .72 + groundCloud(p * 1.05 + 17.) * .28); }
// What standing rain holds: the dusk overhead, the crowns that lean over it and a star or two, all stirring a little.
vec3 groundSky(vec3 eye) {
  vec2 at = floor(vGroundAt.xz * 20.) / 20.; at.x += sin(at.y * 9. + groundClock * .9) * .035 + sin(at.y * 23. - groundClock * 1.7) * .012;
  vec2 up = at - eye.xz / max(.3, eye.y) * 3.; float crown = groundCloud(up * 1.15) * .62 + groundCloud(up * 3.4) * .38, leaf = smoothstep(.56, .63, crown);
  vec3 sky = mix(vec3(.078, .06, .135), vec3(.03, .033, .086), groundCloud(up * .5)); float star = step(.985, groundDot(floor(at * 9.))) * (.5 + .5 * sin(groundClock * 1.6 + at.x * 40.));
  return mix(sky + star * vec3(.34, .32, .46), mix(vec3(.09, .02, .03), vec3(.11, .045, .02), groundCloud(up * 2.1 + 7.)) * (.3 + .7 * groundCloud(up * 7.)), leaf * .75); }
// Leaves lie over the rest, each whole: the denser they drift, the more of the tile's leaves show.
void fallenLeaves(inout vec3 paint) {
  vec2 spot = (vGroundAt.xz - lampRect.xy) * lampRect.zw; vec4 fall = texture2D(lampFall, spot); float open = texture2D(lampWay, spot).b;
  float thick = min(.96, fall.a * (.5 + (1. - open) * 1.7)); if (thick < .03) return;
  vec2 uv = vGroundAt.xz / ${f(TILE_UNITS)}, dx = dFdx(uv), dy = dFdy(uv); uv = crispTexel(uv, vec2(${f(TILE)}), abs(dx) + abs(dy));
  vec4 leaf = textureGrad(villageTiles, vec3(uv, 3.), dx, dy); float cut = .87 - min(thick, .8) * .7 - max(0., thick - .8) * 1.6, on = smoothstep(cut - .02, cut + .02, leaf.a);
  if (on <= 0.) return; paint = mix(paint, mix(leaf.rgb, leaf.rgb / villageMean[3] * fall.rgb, .7), on); vec4 rel = textureGrad(villageRelief, vec3(uv, 3.), dx, dy); groundRel = mix(groundRel, rel, on); groundWet *= 1. - on * .7; groundPool *= 1. - on; }`;
const TURF = `
{ vec3 gUp = normalize(cross(dFdx(vGroundAt), dFdy(vGroundAt))); float gSteep = step(abs(gUp.y), .56); vec2 gSide = vec2(abs(gUp.x) > abs(gUp.z) ? vGroundAt.z : vGroundAt.x, vGroundAt.y);
  vec2 gUv = mix(vGroundAt.xz, gSide, gSteep) / ${f(TILE_UNITS)}, gDx = dFdx(gUv), gDy = dFdy(gUv); gUv = crispTexel(gUv, vec2(${f(TILE)}), abs(gDx) + abs(gDy));
  vec4 gBase = texture2D(groundMap, (vGroundAt.xz - groundRect.xy) * groundRect.zw), gC0 = vec4(0.), gC1 = gC0, gC2 = gC0;
  float gGrown = clamp(gBase.a * 2. - 1., 0., 1.), gStone = clamp(1. - gBase.a * 2., 0., 1.), gBare = 1. - gGrown - gStone, gW0 = -9., gW1 = -9., gW2 = -9.;
  if (gGrown > .01) { gC0 = textureGrad(villageTiles, vec3(gUv, 0.), gDx, gDy); gC0.rgb = mix(villageMean[0], gC0.rgb, .3); gW0 = gGrown * 1.6 + gC0.a * .55; }
  if (gBare > .01) { gC1 = textureGrad(villageTiles, vec3(gUv, 1.), gDx, gDy); gC1.rgb = mix(villageMean[1], gC1.rgb, .42); gW1 = gBare * 1.6 + gC1.a * .42; }
  if (gStone > .01) { gC2 = textureGrad(villageTiles, vec3(gUv, 2.), gDx, gDy); gC2.rgb = mix(villageMean[2], gC2.rgb, .6); gW2 = gStone * 1.6 + gC2.a * .42; }
  float gTop = max(gW0, max(gW1, gW2)) - .16; gW0 = max(0., gW0 - gTop); gW1 = max(0., gW1 - gTop); gW2 = max(0., gW2 - gTop); float gSum = gW0 + gW1 + gW2; groundRel = vec4(0.);
  if (gW0 > 0.) groundRel += textureGrad(villageRelief, vec3(gUv, 0.), gDx, gDy) * gW0;
  if (gW1 > 0.) groundRel += textureGrad(villageRelief, vec3(gUv, 1.), gDx, gDy) * gW1;
  if (gW2 > 0.) groundRel += textureGrad(villageRelief, vec3(gUv, 2.), gDx, gDy) * gW2;
  groundRel /= gSum; groundWet = groundPool = 0.;
  vec3 gPaint = gBase.rgb * min(vec3(2.6), (gC0.rgb / villageMean[0] * gW0 + gC1.rgb / villageMean[1] * gW1 + gC2.rgb / villageMean[2] * gW2) / gSum);
  gPaint *= 1. + .09 * (groundBrush(vGroundAt.xz) - .5); // laid in broad flat strokes
  if (gSteep > .5) { // a bank too steep for earth to lie on
    vec2 gBlock = gSide / vec2(.74, .46); gBlock.x += .5 * mod(floor(gBlock.y), 2.) + .18 * groundDot(vec2(floor(gBlock.y), 3.)); vec2 gCell = floor(gBlock), gEdge = (.5 - abs(gBlock - gCell - .5)) * vec2(.74, .46);
    float gGrit = dot(gPaint, vec3(.4)) / max(.02, dot(gBase.rgb, vec3(.4))); gPaint = mix(gBase.rgb * .6, vec3(.2, .165, .245), .8) * (.86 + .26 * groundDot(gCell)) * (.85 + .15 * gGrit) * mix(.66, 1., smoothstep(.0, .045, min(gEdge.x, gEdge.y))) * (1. + .34 * smoothstep(.1, .0, (.5 - (gBlock.y - gCell.y - .5)) * .46)); }
  else fallenLeaves(gPaint);
  float gDamp = (1. - smoothstep(-1.62, -.86, vGroundAt.y + (groundCloud(vGroundAt.xz * 1.7) - .5) * .5)) * (1. - gSteep); groundWet = max(groundWet, gDamp); gPaint *= mix(vec3(1.), vec3(.62, .64, .72), gDamp);
  diffuseColor.rgb = gPaint * mix(vec3(.74, .7, .84), vec3(1.), groundRel.a); }`;
const TURF_NORMAL = `
{ vec2 gSlope = (groundRel.xy - .50196) * .7; normal = normalize((viewMatrix * vec4(normalize(normalize(vGroundUp) + vec3(gSlope.x, 0., gSlope.y)), 0.)).xyz); }`;
const SETTS = `
{ vec2 pDx = dFdx(vPaveUv), pDy = dFdy(vPaveUv), pUv = crispTexel(vPaveUv, paveSize, abs(pDx) + abs(pDy)); vec4 pC = textureGrad(paveColour, pUv, pDx, pDy); groundRel = textureGrad(paveRelief, pUv, pDx, pDy);
  // Damp lies low first: the joints, then the hollows, then whole stones, and stands where it is deepest.
  float pDamp = groundCloud(vGroundAt.xz * .17 + 3.) * .6 + groundCloud(vGroundAt.xz * .52 + 11.) * .3 + groundCloud(vGroundAt.xz * 1.9) * .1, pWorn = groundCloud(vGroundAt.xz * .23 + 40.) * .6 + groundCloud(vGroundAt.xz * .8 + 7.) * .4;
  groundPool = smoothstep(.02, .05, pDamp - .6 - pC.a * .24); groundWet = max(groundPool, smoothstep(-.05, .02, pDamp - .6 - pC.a * .24) * .6);
  vec3 pPaint = pC.rgb * (.95 + .1 * groundBrush(vGroundAt.xz * 1.3 + 31.)) * (.93 + pWorn * .14) * mix(1., .86, groundWet) * mix(1., .34, groundPool); fallenLeaves(pPaint);
  diffuseColor.rgb = pPaint * mix(mix(vec3(.74, .7, .84), vec3(1.), groundRel.a), vec3(1.), groundPool); }`;
// Which way the picture runs over the ground is read from the ground itself, so a course laid any way round has its slopes right.
const SETTS_NORMAL = `
{ vec3 pA = dFdx(vGroundAt), pB = dFdy(vGroundAt); vec2 pS = dFdx(vPaveUv), pT = dFdy(vPaveUv); float pWay = sign(pS.x * pT.y - pS.y * pT.x);
  vec2 pSlope = (groundRel.xy - .50196) * 2. * mix(1., .55, groundWet) * (1. - groundPool);
  normal = normalize((viewMatrix * vec4(normalize(normalize(vGroundUp) + (normalize(pA * pT.y - pB * pS.y) * pSlope.x + normalize(pB * pS.x - pA * pT.x) * pSlope.y) * pWay), 0.)).xyz); }`;

// The land: `picture` from paintVillageGround, already handed to setVillageGround.
export function villageGroundMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, villageGround, villageGroundTiles());
    for (const [from, to] of VERTEX) shader.vertexShader = shader.vertexShader.replace(from, to);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform sampler2D groundMap; uniform vec4 groundRect;`)
      .replace("#include <map_fragment>", TURF).replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(groundRel.b, .46, groundWet);").replace("#include <normal_fragment_maps>", TURF_NORMAL);
  };
  material.customProgramCacheKey = () => "village-ground-5"; material.userData.villageGround = "land";
  return takeVillageLamp(material, "ground", GROUND_PARS);
}
// Paving over the land. `picture`: { colour, relief, w, h } from content/village-paving.js, laid by the mesh's own uv.
export function villagePavingMaterial({ colour, relief, w, h }, { repeat = false } = {}) {
  const make = (data, paint) => { const t = new THREE.DataTexture(data, w, h); t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (paint) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const own = { paveColour: { value: make(colour, true) }, paveRelief: { value: make(relief, false) }, paveSize: { value: new THREE.Vector2(w, h) } };
  const material = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, villageGroundTiles(), { groundClock: villageGround.groundClock });
    for (const [from, to] of VERTEX) shader.vertexShader = shader.vertexShader.replace(from, to + (from.includes("common") ? " varying vec2 vPaveUv;" : " vPaveUv = uv;"));
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vPaveUv; uniform sampler2D paveColour; uniform sampler2D paveRelief; uniform vec2 paveSize;`)
      .replace("#include <map_fragment>", SETTS).replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(groundRel.b, .42, groundWet), .24, groundPool);").replace("#include <normal_fragment_maps>", SETTS_NORMAL);
  };
  material.customProgramCacheKey = () => "village-paving-2"; material.userData.villageGround = "paving"; material.userData.paving = own;
  material.addEventListener("dispose", () => { own.paveColour.value.dispose(); own.paveRelief.value.dispose(); });
  return takeVillageLamp(material, "paving", GROUND_PARS);
}
