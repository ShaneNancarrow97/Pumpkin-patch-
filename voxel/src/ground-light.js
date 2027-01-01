// Lantern light over the whole farm. Only a few real lights could follow the view, so most lamps lit nothing and
// walls, fences and people stood dark beside bright ground. This bakes every lamp's pool, the shop's spill and
// the big pumpkin's candle, with the shadows of what stands in the way, into one small picture of the farm seen
// from above and a second that says which way the light comes. Every farm material reads it: a face looks a pace
// out in front of itself, so the side that turns to a lamp is lit and the side that turns away is not. One
// texture read, no lights; repainted only when something comes or goes.
import * as THREE from "three";
import { TEXEL, paintGroundLight } from "./content/ground-light.js";
import { isVoxelBatch } from "./voxel-finish.js";

const pixel = (...c) => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; };
const blank = pixel(0, 0, 0, 255), level = pixel(128, 128, 255, 255);
const map = { value: blank }, aim = { value: level }, rect = { value: new THREE.Vector4(0, 0, 1, 1) }, glow = { value: 1 };
// One lamp that travels (the hayride's wagon): where it is and how strongly it burns, nought when it rests.
const mover = { value: new THREE.Vector4(0, 0, 0, 0) };
// Seconds, for what stirs in the light: rain standing in the walks.
const clock = { value: 0 };
// Whoever is being walked: where they stand (chest high) and whether a camera follows them, 0 or 1.
const sight = { value: new THREE.Vector4(0, 0, 0, 0) };
export const groundLight = Object.freeze({ map, aim, rect, glow, mover, clock, sight });
export const FARM_LIGHT_GAIN = 1.9;

// A material's own world position, for the farm's shaders (farm-terrain.js reads it too).
export const FARM_AT = {
  vertexPars: "varying vec3 vFarmAt;",
  vertex: `
  { vec4 farmAt = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    farmAt = instanceMatrix * farmAt;
  #endif
    vFarmAt = (modelMatrix * farmAt).xyz; }`,
};
export const FARM_LIGHT_PARS = `
varying vec3 vFarmAt;
uniform sampler2D farmLightMap; uniform sampler2D farmAimMap; uniform vec4 farmLightRect; uniform float farmLightGlow; uniform vec4 farmMover; uniform float farmClock;
// Beside a flame the light levels off, so a pale thing standing there keeps its own colour.
vec3 farmEase(vec3 l, float k) { return l / sqrt(1. + l.r * l.r * k); }
vec3 farmMoving(vec3 n) { vec3 d = farmMover.xyz - vFarmAt; float r = 1. - dot(d, d) / 81.; return r <= 0. || farmMover.w <= 0. ? vec3(0.) : vec3(.74, .46, 1.) * farmMover.w * r * r * (.3 + .7 * max(0., dot(n, normalize(d)))); }`;
export const farmLightUniforms = { farmLightMap: map, farmAimMap: aim, farmLightRect: rect, farmLightGlow: glow, farmMover: mover, farmClock: clock };

// Lamps hang at about 2.2, so a wall is lit most at that height and less above it, a top above the lamps is not
// lit by them at all, and an underside (an eave, a low branch) catches a little. The foot of a wall sits in the
// shade the ground gathers there.
const LIT = `
{ vec3 farmN = inverseTransformDirection(normal, viewMatrix); float farmY = vFarmAt.y;
  vec4 farmBaked = texture2D(farmLightMap, (vFarmAt.xz + farmN.xz * .8 - farmLightRect.xy) * farmLightRect.zw);
  float farmFall = exp(-max(0., farmY - 2.5) * .62), farmSide = (.95 + .4 * smoothstep(.2, 2., farmY)) * farmFall;
  float farmFace = farmN.y > 0. ? mix(farmSide, 1. - smoothstep(1.5, 2.6, farmY), farmN.y) : mix(farmSide, .6 * smoothstep(.5, 2.2, farmY) * farmFall, -farmN.y);
  totalEmissiveRadiance += diffuseColor.rgb * (farmEase(farmBaked.rgb * farmBaked.rgb * ${FARM_LIGHT_GAIN.toFixed(2)} * farmLightGlow * farmFace, .75) + farmMoving(farmN));
  diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.62, .55, .74), vec3(1.), farmBaked.a), min(1., farmLightGlow) * (1. - smoothstep(.05, 1.3, farmY))); }`;

// Between the walker's camera and the walker, things thin out in a round hole about them, and so does what touches the
// lens. Screened, not blended: no sorting, and the shadows stay.
const SIGHT_PARS = `
uniform vec4 farmSight;
float farmScreen(vec2 p) { ivec2 i = ivec2(p) & 3; int m = i.x ^ i.y; return (float(((m & 1) << 3) | ((i.y & 1) << 2) | (m & 2) | ((i.y & 2) >> 1)) + .5) / 16.; }`;
const SIGHT = `
  if (farmSight.w > 0.) {
    vec3 farmTo = farmSight.xyz - cameraPosition, farmFrom = vFarmAt - cameraPosition; float farmT = dot(farmFrom, farmTo) / dot(farmTo, farmTo), farmWide = mix(.35, 1.75, farmT);
    float farmHole = farmT < 1. ? (1. - smoothstep(farmWide * .6, farmWide, length(farmFrom - farmTo * farmT))) * (1. - smoothstep(.84, .93, farmT)) : 0.;
    farmHole = max(farmHole, 1. - smoothstep(1.4, 3., length(farmFrom)));
    if (farmHole * farmSight.w > farmScreen(gl_FragCoord.xy)) discard;
  }`;
function takeFarmSight(material) {
  if (!material?.isMeshBasicMaterial || material.userData.farmSight) return;
  const previous = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer); shader.uniforms.farmSight = sight;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${FARM_AT.vertexPars}`).replace("#include <project_vertex>", `#include <project_vertex>${FARM_AT.vertex}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${FARM_AT.vertexPars}${SIGHT_PARS}`).replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>${SIGHT}`);
  };
  material.customProgramCacheKey = () => key() + "|farm-sight-1"; material.userData.farmSight = true; material.needsUpdate = true;
}

// Lets a lit material take the farm's lamps. Whatever it already did to its shader stays.
export function takeFarmLight(material) {
  if (!material?.isMeshStandardMaterial || material.userData.farmLight) return material;
  const previous = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, farmLightUniforms); shader.uniforms.farmSight = sight;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${FARM_AT.vertexPars}`).replace("#include <project_vertex>", `#include <project_vertex>${FARM_AT.vertex}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>${FARM_LIGHT_PARS}${SIGHT_PARS}`).replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>${SIGHT}`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>${LIT}`);
  };
  material.customProgramCacheKey = () => key() + "|farm-light-4";
  material.userData.farmLight = true; material.needsUpdate = true;
  return material;
}
// Every lit material under a group, once each. A group marked `ownLight` (the rooms) keeps its own light.
export function dressFarm(root) {
  if (root.userData.ownLight) return;
  if (root.material) for (const m of Array.isArray(root.material) ? root.material : [root.material]) if (m.isMeshBasicMaterial) { if (isVoxelBatch(root, true)) takeFarmSight(m); } else takeFarmLight(m);
  for (const child of root.children) dressFarm(child);
}

// Repaints the pictures for these pools, shades and heights (content/ground-light.js) over a stretch of ground.
export function bakeGroundLight(bounds, pools, shades, heights = null) {
  const { data, aim: way, w, h } = paintGroundLight(bounds, pools, shades, heights), old = [map.value, aim.value];
  const picture = (d) => { const t = new THREE.DataTexture(d, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  map.value = picture(data); aim.value = picture(way); rect.value.set(bounds.x0, bounds.z0, TEXEL / w, TEXEL / h);
  if (old[0] !== blank) old.forEach((t) => t.dispose());
  return { w, h };
}

// A soft halo about every lamp's glass: one additive draw for the lot, breathing a little, each on its own beat.
export function createFarmHalos(scene) {
  const time = { value: 0 }, quad = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, uniforms: { time },
    vertexShader: `attribute vec4 lamp; attribute vec3 tint; uniform float time; varying vec2 vUv; varying vec3 vTint;
      void main() { vec4 c = modelViewMatrix * vec4(lamp.xyz, 1.); float beat = fract(lamp.x * .37 + lamp.z * .61) * 40.;
        c.xy += position.xy * lamp.w * (1. + .045 * sin(time * 2.3 + beat) + .02 * sin(time * 7.1 + beat * 2.)); c.z += .6; vUv = uv; vTint = tint; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vTint;
      void main() { float r = length(vUv - .5) * 2., a = pow(max(0., 1. - r), 2.6) * .24 + pow(max(0., 1. - r * 2.4), 2.) * .16; gl_FragColor = vec4(vTint * a, 1.); }` });
  const geometry = new THREE.InstancedBufferGeometry(); geometry.index = quad.index; geometry.setAttribute("position", quad.getAttribute("position")); geometry.setAttribute("uv", quad.getAttribute("uv"));
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = "Farm lamp halos"; scene.add(mesh);
  const colour = new THREE.Color();
  return {
    mesh,
    set(lamps) {
      geometry.setAttribute("lamp", new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap((l) => [l.x, l.y, l.z, l.halo ?? 3])), 4));
      geometry.setAttribute("tint", new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap((l) => colour.set(l.colour ?? 0xffa552).toArray())), 3));
      geometry.instanceCount = lamps.length;
    },
    tick(seconds, still = false) { if (!still) time.value = seconds; },
  };
}
