// The storybook light. Everything lit in the game, on the farm, in the village, in the rooms and on the rides, turns
// light into shade here: three flat washes with a soft lip between them instead of a smooth fall-off, a shadow with a
// drawn edge, and one clean highlight in place of the physical one (which also makes every lit pixel cheaper). It
// works on three's own shader chunks, once, before any material is compiled, so no material has to ask for it.
// The WebGPU village reads the same numbers (rendering/village-node-materials.js).
import * as THREE from "three";

export const CEL = Object.freeze({
  // Where each wash begins (how squarely a face meets the light), how wide its lip is, and what it adds.
  washes: Object.freeze([[.05, .07, .34], [.36, .07, .4], [.72, .07, .26]].map((w) => Object.freeze(w))),
  shadow: Object.freeze([.3, .7]),        // a shadow's edge: how much of three's soft one it keeps
  rings: .92, lip: .3,                    // a lamp's pool: rings to each halving of its light, and how soft their edges are
});
const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + "."; };
export const CEL_PARS = `
#ifndef CEL_LIGHT
#define CEL_LIGHT
// How much of a light a face shows, by how squarely it meets it.
float celLight(float v) { return ${CEL.washes.map(([at, lip, add]) => `${f(add)} * smoothstep(${f(+(at - lip).toFixed(3))}, ${f(+(at + lip).toFixed(3))}, v)`).join(" + ")}; }
float celShadow(float v) { return smoothstep(${f(CEL.shadow[0])}, ${f(CEL.shadow[1])}, v); }
// A lamp's light laid down in rings, as a painter would: each a flat wash, brighter than the last by the same step.
float celRing(float v) { float s = log2(max(v, 1e-4)) * ${f(CEL.rings)}, i = floor(s); return exp2((i + smoothstep(${f(+(.5 - CEL.lip).toFixed(3))}, ${f(+(.5 + CEL.lip).toFixed(3))}, s - i)) / ${f(CEL.rings)}); }
vec3 celPool(vec3 l) { float m = max(l.r, max(l.g, l.b)); return m < .003 ? l : l * (celRing(m) / m); }
// One highlight with an edge to it, only where something is smooth.
vec3 celGleam(vec3 to, vec3 eye, vec3 n, vec3 tint, float rough) { if (rough > .72) return vec3(0.); float h = max(0., dot(n, normalize(to + eye))); return tint * (smoothstep(.42, .58, pow(h, mix(320., 26., rough))) * (1.4 - rough * 1.4)); }
#endif
`;
// The physical and Phong lights' own words for what is replaced, so a new three.js that says it differently is noticed (test/cel.test.mjs).
export const CEL_SWAPS = Object.freeze({
  lights_pars_begin: [["uniform bool receiveShadow;", `uniform bool receiveShadow;\n${CEL_PARS}`]],
  lights_lambert_pars_fragment: [["float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", "float dotNL = celLight( dot( geometryNormal, directLight.direction ) );"]],
  lights_phong_pars_fragment: [["float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", "float dotNL = celLight( dot( geometryNormal, directLight.direction ) );"]],
  lights_physical_pars_fragment: [
    ["float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", "float dotNL = celLight( dot( geometryNormal, directLight.direction ) );"],
    ["reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );", "reflectedLight.directSpecular += irradiance * celGleam( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.roughness );"],
  ],
  lights_fragment_begin: [["? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )", "? celShadow( getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) )"]],
});
for (const [chunk, swaps] of Object.entries(CEL_SWAPS)) for (const [from, to] of swaps) if (!THREE.ShaderChunk[chunk].includes(to)) THREE.ShaderChunk[chunk] = THREE.ShaderChunk[chunk].replace(from, to);
