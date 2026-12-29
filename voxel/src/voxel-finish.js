// A finish for the game's voxels, as a storybook's painter would give it. Every piece keeps one clean colour, a touch
// lighter towards its top and cooler at its foot, with a light line brushed along its upper edges and a dark one under
// it, so a wall, a step or a post reads at a glance. Stone shows a brick or two here and there and leaves the rest to
// the eye; everything else stays plain. Glowing faces (windows, lamp glass) become leaded panes, hot in the middle
// and amber at the frame.
//
// It is all in the fragment shader, in the mesh's own space, so it costs no boxes, follows a turning model
// (the wheel, the carousel) and lines up with the design grid. Lines fade out before they are too fine to draw.
import * as THREE from "three";
import "./cel.js";
import { dressVoxelAOMaterial } from "./rendering/voxel-ao-material.js";
import { lampFragment, lampLight } from "./village-lamp-shader.js";
import { dressCloth } from "./cloth.js";

export const VOXEL_FINISH = Object.freeze({
  pitch: .1875,   // one block, in world units: an eighth of the design grid, twelve to an owner's height
  line: .27,      // how wide a painted edge is, in blocks
  light: .2, dark: .15, rim: .09,   // the line along a side's top, the one along its foot, and those round a top
  high: 1.05, low: .85, rise: 13,   // how a side runs from its foot to its top, and over how many blocks
  brush: .045,    // broad flat patches, as a wide brush leaves
  brick: .1,      // how plainly the odd brick shows in stone
  pane: .5,       // the lead between panes of a glowing face
  frame: .42,     // how much a glowing face dims towards its frame
});

const pitch = { value: VOXEL_FINISH.pitch };
// A lamp close to a wall would bleach it, so within `near` world units a finished face takes a lamp's light as
// if it stood that far off. Outdoors the village sets it to a few units; halls leave it at nought.
const near = { value: 0 };
export const lampNear = near;
const FALLOFF = "float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );";
export const SOFT_LIGHTS = "uniform float finNear;\n" + THREE.ShaderChunk.lights_pars_begin.replace(FALLOFF, "float distanceFalloff = 1.0 / max( pow( max( lightDistance, finNear ), decayExponent ), 0.01 );");
export const softLightsReady = THREE.ShaderChunk.lights_pars_begin.includes(FALLOFF);
export function setLampNear(units) { near.value = Math.max(0, units); }
const VARYINGS = "varying vec3 vFinO; varying vec3 vFinN; varying vec3 vFinL; varying vec3 vFinS; varying float vFinK;";
// Where a fragment is in its mesh, which way its face looks, where it is in its own box and how big that box is.
const VERTEX = `
  { vec3 finP = position, finN = normal, finS = vec3(1.0);
  #ifdef USE_INSTANCING
    finP = (instanceMatrix * vec4(position, 1.0)).xyz; finN = mat3(instanceMatrix) * normal;
    finS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  #endif
    vFinK = finPitch / max(length(modelMatrix[0].xyz), .0001);
  #if defined(FIN_OWN) && defined(USE_INSTANCING)
    // A slab leans, so its blocks are laid in its own frame, from its own corner.
    finN = normal; finP = (position + .5) * finS + floor(fract(instanceMatrix[3].xyz * vec3(7.31, 3.17, 5.93)) * 64.) * vFinK;
  #endif
    vFinO = finP; vFinN = normalize(finN); vFinL = position; vFinS = finS; }`;
const SHARED = `
  float finHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`;
// The block a fragment falls in, where it is on that block's face, and how much of the detail to show.
const MEASURE = `
    vec3 finN = vFinN, finA = abs(finN), finQ = vFinO / vFinK, finSize = vFinS / vFinK;
    vec3 finCell = floor(finQ - finN * .5), finEdge = (.5 - abs(vFinL)) * finSize;
    vec2 finF, finFace; float finUp = 0., finRim;
    if (finA.y > .5) { finF = fract(finQ.xz); finFace = finSize.xz; finRim = min(finEdge.x, finEdge.z); finUp = 1.; }
    else if (finA.x > .5) { finF = fract(finQ.zy); finFace = finSize.zy; finRim = min(finEdge.z, finEdge.y); }
    else { finF = fract(finQ.xy); finFace = finSize.xy; finRim = min(finEdge.x, finEdge.y); }
    float finPx = max(fwidth(finQ.x), max(fwidth(finQ.y), fwidth(finQ.z)));
    float finRoom = smoothstep(1.2, 2.4, min(finFace.x, finFace.y)), finFine = (1. - smoothstep(.2, .55, finPx)) * finRoom;
    float finH = finHash(finCell);
    vec2 finD = min(finF, 1. - finF); float finJoint = 1. - smoothstep(0., .045 + finPx, min(finD.x, finD.y));`;
const V = VOXEL_FINISH, n3 = (v) => v.toFixed(3);
const LIT = `
  { vec3 finA = abs(vFinN), finSize = vFinS / vFinK, finIn = (.5 - abs(vFinL)) * finSize, finQ = vFinO / vFinK; float finPx = max(fwidth(finQ.x), max(fwidth(finQ.y), fwidth(finQ.z)));
    // On this face: how big it is, how far in from its sides, and where it is, all in blocks.
    bool finFlat = finA.y > .5; vec2 finFace = finFlat ? finSize.xz : finA.x > .5 ? finSize.zy : finSize.xy, finRim = finFlat ? finIn.xz : finA.x > .5 ? finIn.zy : finIn.xy, finAt = finFlat ? finQ.xz : finA.x > .5 ? finQ.zy : finQ.xy;
    float finThin = min(finFace.x, finFace.y), finWide = min(${n3(V.line)}, finThin * .2), finSoft = .5 * finPx + .02, finShow = 1. - smoothstep(.35, 1.1, finPx), finTone = 1.;
    #define FIN_LINE(v) (1. - smoothstep(finWide - finSoft, finWide + finSoft, v))
    if (finFlat) finTone += ${n3(V.rim)} * finShow * FIN_LINE(min(finRim.x, finRim.y));
    else { float finUp = (vFinL.y + .5) * finSize.y;
      finTone = mix(${n3(V.low)}, ${n3(V.high)}, smoothstep(0., min(finSize.y, ${n3(V.rise)}), finUp) * smoothstep(.6, 2.4, finSize.y) + 1. - smoothstep(.6, 2.4, finSize.y));
      finTone += finShow * (${n3(V.light)} * FIN_LINE(finSize.y - finUp) - ${n3(V.dark)} * FIN_LINE(finUp) + ${n3(V.rim)} * .6 * FIN_LINE(finRim.x)); }
    float finBrush = sin(finAt.x * .29 + 1.7 * sin(finAt.y * .21 + finQ.z * .05)) * sin(finAt.y * .33 + finQ.x * .07 + 2.1); finTone += ${n3(V.brush)} * smoothstep(-.12, .12, finBrush) * smoothstep(3., 7., finThin) - ${n3(V.brush * .5)};
    float finBright = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), finNeutral = 1. - smoothstep(.16, .5, (finBright - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(.08, finBright));
    if (!finFlat && finNeutral * finShow > .01 && finThin > 4.) { vec2 finB = finAt / vec2(3.7, 1.9); float finRow = floor(finB.y); finB.x += .5 * mod(finRow, 2.); vec2 finC = floor(finB), finD = (.5 - abs(finB - finC - .5)) * vec2(3.7, 1.9);
      if (finHash(vec3(finC, dot(vFinN, vec3(3., 5., 7.)))) > .87) { float finEdge = min(finD.x, finD.y); finTone += ${n3(V.brick)} * finNeutral * finShow * (smoothstep(.1, .1 + finSoft * 2., finEdge) - 1.6 * smoothstep(.1 + finSoft, 0., abs(finEdge - .1))); } }
    #ifdef FIN_SLATE
      // The head of a slate lies in the shade of the course above; its foot is worn pale.
      if (finA.y > .5) finTone *= mix(.72, 1.03, smoothstep(-.42, .06, vFinL.z)) * (1. + .16 * smoothstep(.36, .47, vFinL.z)) * (1. - .12 * smoothstep(.5 - .05 / vFinS.x, .5, abs(vFinL.x)));
      else finTone *= finA.z > .5 ? .9 : .66;
    #endif
    // What is darkened leans to violet and what is lightened to the lamps, a very little; iron and pitch are plum, never black.
    diffuseColor.rgb *= finTone * mix(vec3(.985, .97, 1.05), vec3(1.02, 1.005, .97), smoothstep(.82, 1.12, finTone)); diffuseColor.rgb += vec3(.03, .021, .05) * (1. - min(vec3(1.), diffuseColor.rgb * 5.)); }`;
// A band of glass too narrow for two panes still takes its leads if it is long (a striped window's courses).
const GLOWING = `
  {${MEASURE}
    float finLong = smoothstep(.45, .9, min(finFace.x, finFace.y)) * smoothstep(1.6, 3., max(finFace.x, finFace.y));
    float finGlass = max(finRoom, finLong), finShow = (1. - smoothstep(.2, .55, finPx)) * finGlass;
    float finLead = 1. - finJoint * ${VOXEL_FINISH.pane.toFixed(3)} * finShow;
    float finDeep = 1. - ${VOXEL_FINISH.frame.toFixed(3)} * (1. - smoothstep(0., 1.7, finRim)) * finRoom;
    // A lantern's glass has no room for panes: a flame burns in the middle of it and it cools to amber round the edge.
    vec2 finAt = finA.y > .5 ? vFinL.xz : vec2(finA.x > .5 ? vFinL.z : vFinL.x, vFinL.y + .07); float finCool = smoothstep(.06, .58, length(finAt * vec2(1.15, .92)));
    vec3 finFlame = mix(vec3(1.22), diffuseColor.r > diffuseColor.b * 1.15 ? vec3(.78, .5, .3) : vec3(.62), finCool);
    diffuseColor.rgb *= mix(finFlame, vec3(finLead * finDeep * (1. + (finH - .5) * .2 * finShow)), finGlass); }`;

function patch(material, body, key) {
  const lit = body === LIT;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.finPitch = pitch; shader.uniforms.finNear = near;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${VARYINGS}\nuniform float finPitch;`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${VARYINGS}\n${SHARED}`).replace("#include <color_fragment>", `#include <color_fragment>\n${body}`).replace("#include <lights_pars_begin>", SOFT_LIGHTS);
    if (lit) { Object.assign(shader.uniforms, lampLight); shader.fragmentShader = lampFragment(shader.fragmentShader, "face"); }
  };
  if (lit) material.userData.villageLamp = "face";
  const slabs = material.userData.slabs; if (slabs) { material.defines = { ...material.defines, FIN_OWN: "", ...(slabs === "slates" && { FIN_SLATE: "" }) }; key += "-" + slabs; }
  material.customProgramCacheKey = () => key;
  material.userData.voxelFinish = true; material.needsUpdate = true;
  if (material.userData.voxelAO) dressVoxelAOMaterial(material, { ...material.userData.voxelAO, refresh: true });
}

// Whether a mesh is one of `Voxels`' batches: unit boxes placed by their instance matrices. (Its slabs lean, so they
// are only counted when asked for: nothing that reads a box from its matrix should take one for upright.)
export function isVoxelBatch(mesh, slabs = false) {
  if (mesh?.userData?.slabs) return slabs && mesh.isInstancedMesh;
  const p = mesh?.geometry?.parameters;
  return !!mesh?.isInstancedMesh && mesh.geometry.type === "BoxGeometry" && p.width === 1 && p.height === 1 && p.depth === 1;
}

// Give every voxel batch under `root` the finish (once each). Returns how many materials it dressed.
export function finishVoxels(root) {
  let count = 0; const seen = new Set();
  root.traverse((mesh) => {
    if (mesh.userData.cloth && !mesh.material.userData.clothDressed) { dressCloth(mesh.material, { lights: SOFT_LIGHTS, near }); count++; return; }
    if (!isVoxelBatch(mesh, true)) return;
    const material = mesh.material; if (!material || material.userData.voxelFinish || seen.has(material)) return; seen.add(material);
    if (material.isMeshStandardMaterial) patch(material, LIT, "voxel-finish-cel-2");
    else if (material.isMeshBasicMaterial && !material.transparent) patch(material, GLOWING, "voxel-finish-glow-2");
    else return;
    count++;
  });
  return count;
}
