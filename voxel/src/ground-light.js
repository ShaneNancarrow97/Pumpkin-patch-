// Lantern light on the farm's ground. Only seven real lights follow the view, so most lamps lit nothing: the
// yard lay flat and grey between bright little boxes. This bakes every lamp's pool, the shop's spill and the big
// pumpkin's candle into one small picture laid over the ground, with the soft shade that gathers under trees
// and along walls. The shader multiplies it by the stones' own colour, so cobbles, soil and leaves all show in
// the light. One texture read, no lights; repainted only when a lamp comes or goes.
import * as THREE from "three";
import { TEXEL, paintGroundLight } from "./content/ground-light.js";

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const map = { value: blank }, rect = { value: new THREE.Vector4(0, 0, 1, 1) }, glow = { value: 1 };
export const groundLight = Object.freeze({ map, rect, glow });

// Lets a farm ground material take the baked light. It borrows the grass detail's ground position.
export function takeGroundLight(material, worldUnits = 2.2) {
  const previous = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, { groundLightMap: map, groundLightRect: rect, groundLightGlow: glow });
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D groundLightMap; uniform vec4 groundLightRect; uniform float groundLightGlow;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec4 bakedLight = texture2D(groundLightMap, (vGrassDetailUv * ${worldUnits.toFixed(2)} - groundLightRect.xy) * groundLightRect.zw);
        totalEmissiveRadiance += diffuseColor.rgb * bakedLight.rgb * bakedLight.rgb * 2.5 * groundLightGlow;
        diffuseColor.rgb *= bakedLight.a;`);
  };
  material.customProgramCacheKey = () => key() + "|ground-light-1";
  return material;
}

// Repaints the picture for these pools and shades (content/ground-light.js) over a stretch of ground.
export function bakeGroundLight(bounds, pools, shades) {
  const { data, w, h } = paintGroundLight(bounds, pools, shades), old = map.value;
  const texture = new THREE.DataTexture(data, w, h);
  texture.magFilter = texture.minFilter = THREE.LinearFilter; texture.needsUpdate = true;
  map.value = texture; rect.value.set(bounds.x0, bounds.z0, TEXEL / w, TEXEL / h);
  if (old !== blank) old.dispose();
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
