// How an owner's figure is drawn: flat clean colours from its picture, the game's own soft washes of light, warm shade,
// a little moonlight along the edge and a thin line round it.
import * as THREE from "three";
import "../cel.js";

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + "."; };
export const LOOK = Object.freeze({
  glow: .24,                              // what they show of their own colours in the dark
  rim: [.62, .66, .95], rimAt: [.62, .8], // moonlight along the edge
  line: [.075, .045, .085], wide: 1.5,    // the line round them: its colour and how many pixels it is wide at most
  skip: .62,                              // a shadow falls on them only from this far off, so their own arms and hair draw none
});
const PARS = `
attribute vec4 marks;
varying vec4 vMarks;`;
const skipShadow = `#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  { vec3 along = vec3(directionalShadowMatrix[0][0].z, directionalShadowMatrix[0][1].z, directionalShadowMatrix[0][2].z); vDirectionalShadowCoord[0].z -= length(along) * ${f(LOOK.skip)}; }
#endif`;

function cloth(texture, dye) {
  const m = new THREE.MeshStandardMaterial({ map: texture, roughness: 1, metalness: 0, emissive: 0xffffff, emissiveIntensity: LOOK.glow });
  const paint = { value: new THREE.Color(dye?.colour ?? 0xffffff) }, base = { value: dye?.light ?? 1 };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ownerDye: paint, ownerDyeBase: base });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>${PARS}`).replace("#include <begin_vertex>", "#include <begin_vertex>\n  vMarks = marks;").replace("#include <shadowmap_vertex>", skipShadow);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec4 vMarks; uniform vec3 ownerDye; uniform float ownerDyeBase;`)
      // What the wardrobe dyes: its light and shade stay, its colour goes.
      .replace("#include <map_fragment>", `#include <map_fragment>
#ifdef OWNER_DYED
  if (vMarks.y > .5) diffuseColor.rgb = ownerDye * (dot(diffuseColor.rgb, vec3(.3, .55, .15)) / ownerDyeBase);
#endif`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= diffuseColor.rgb;\n#include <emissivemap_fragment>")
      // Skin and cloth turn warm in the shade, never grey, and the moon draws a thin edge on what looks up.
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
  { float ownerEdge = 1. - saturate(dot(normal, normalize(vViewPosition))); vec3 ownerUp = inverseTransformDirection(normal, viewMatrix);
    reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(1.12, .97, .95), vMarks.z);
    totalEmissiveRadiance += (diffuseColor.rgb * .75 + .06) * vec3(${LOOK.rim.map(f).join(", ")}) * smoothstep(${LOOK.rimAt.map(f).join(", ")}, ownerEdge) * smoothstep(-.15, .7, ownerUp.y) * .55; }`);
  };
  if (dye) m.defines = { ...m.defines, OWNER_DYED: 1 };
  m.customProgramCacheKey = () => "owner-cloth-2" + (dye ? "d" : ""); m.userData.lampKind = "figure";
  m.userData.dye = { paint, base };
  return m;
}
// The line: the figure's back faces, pushed out a pixel or so. It thins out far off and never thickens into a blob.
function ink() {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...LOOK.line), side: THREE.BackSide, toneMapped: true });
  const size = { value: new THREE.Vector2(1, 1) }, wide = { value: LOOK.wide };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ownerView: size, ownerWide: wide });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute vec4 marks; uniform vec2 ownerView; uniform float ownerWide;`)
      .replace("#include <project_vertex>", `#include <project_vertex>
  { mat4 turn = skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y) + skinWeight.z * getBoneMatrix(skinIndex.z) + skinWeight.w * getBoneMatrix(skinIndex.w);
    vec3 out3 = normalMatrix * mat3(turn) * normal; vec4 tip = projectionMatrix * vec4(mvPosition.xyz + out3 * .01, 1.);
    vec2 way = tip.xy / tip.w - gl_Position.xy / gl_Position.w; float far = length(way * ownerView) * 50.;        // pixels to a unit here
    if (marks.x < .5) gl_Position = vec4(2., 2., 2., 1.);
    else gl_Position.xy += normalize(way * ownerView + 1e-6) / ownerView * min(ownerWide, far * .012) * gl_Position.w * 2.; }`);
  };
  m.customProgramCacheKey = () => "owner-line-1";
  m.userData.line = { size, wide };
  return m;
}
// Seen by the shadow only.
function unseen() { return new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); }

export const OWNER_LOOK = {
  materials(textures, dye) {
    const near = cloth(textures.near, dye), far = cloth(textures.far, dye), line = ink(), shade = unseen(), all = [near, far, line, shade];
    return { near, far, line, shade, each: (use) => all.forEach(use), dispose: () => all.forEach((m) => m.dispose()) };
  },
};
