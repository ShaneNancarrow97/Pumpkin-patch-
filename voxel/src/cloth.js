// Cloth: tent canvas, awnings, curtains, banners and flags, each sheet cut from corner to corner (voxels.js sheet()).
// It is woven, hangs in folds, lets through some of the light behind it where it is thin, and stirs where it is loose.
// A batch of voxels draws all its cloth as one mesh. village's finishVoxels() gives it this shader.
import * as THREE from "three";

export const CLOTH = Object.freeze({
  weave: 16,      // threads drawn to a unit
  thread: .1,     // how far one thread strays from the next
  fold: .3,       // how deep its folds are shaded
  behind: [1, .66, .36], // the lamplight that shows through
});
// Seconds, wound on by the village; still when the player asks for less motion.
export const clothClock = { value: 0 };

const p = [0, 1, 2, 3].map(() => new THREE.Vector3()), across = new THREE.Vector3(), up = new THREE.Vector3(), paint = new THREE.Color();
// list: [corners, colour, { thin, at }]. The corners go round from the lower left; three make a triangle, and a fourth
// number says how loose one hangs. thin: how much light shows through (or [at the foot, at the head]). at: where on
// the bolt its upper left corner was cut, so a fold runs on from one sheet to the next.
export function clothMesh(list, { shadows = true } = {}) {
  const n = list.length, position = new Float32Array(n * 12), normal = new Float32Array(n * 12), color = new Float32Array(n * 12), weave = new Float32Array(n * 16), index = new Uint32Array(n * 6);
  list.forEach(([corners, colour, { thin = 0, at = null } = {}], i) => {
    for (let k = 0; k < 4; k++) { const [x, y, z] = corners[Math.min(k, corners.length - 1)]; p[k].set(x, y, z); position.set([x, y, z], (i * 4 + k) * 3); }
    up.subVectors(p[2], p[0]).cross(across.subVectors(p[3], p[1])).normalize(); paint.set(colour);
    const wide = Math.max(p[0].distanceTo(p[1]), p[2].distanceTo(p[3])), long = (p[0].distanceTo(p[3]) + p[1].distanceTo(p[2])) / 2, [u, v] = at ?? [(p[0].x * 7.31 + p[0].z * 3.17) % 9, 0], [foot, head] = Array.isArray(thin) ? thin : [thin, thin];
    for (let k = 0; k < 4; k++) {
      const o = i * 4 + k; normal.set([up.x, up.y, up.z], o * 3); color.set([paint.r, paint.g, paint.b], o * 3);
      weave.set([u + (k === 1 || k === 2 ? wide : 0), v + (k < 2 ? long : 0), k < 2 ? foot : head, corners[Math.min(k, corners.length - 1)][3] ?? 0], o * 4);
    }
    const o = i * 4; index.set([o, o + 1, o + 2, o, o + 2, o + 3], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3)); g.setAttribute("normal", new THREE.BufferAttribute(normal, 3)); g.setAttribute("color", new THREE.BufferAttribute(color, 3)); g.setAttribute("weave", new THREE.BufferAttribute(weave, 4)); g.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: .94, metalness: 0, vertexColors: true, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = shadows; mesh.userData.cloth = true; mesh.material.userData.cloth = true; mesh.name = "Cloth"; return mesh;
}

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + "."; };
export const CLOTH_VERTEX = `
  vWeave = weave;
  if (weave.w > 0.) { float cBlow = sin(clothTime * 2.3 + position.x * 1.3 + position.z * 1.7 + position.y * .9) * .6 + sin(clothTime * 4.1 + position.x * 2.9 - position.z * 2.3) * .4;
    transformed += normal * cBlow * weave.w * .15; transformed.y += cos(clothTime * 1.9 + position.x + position.z) * weave.w * .035; }`;
export const CLOTH_PAINT = `
  if (vWeave.z < -.5) { // Glass: a mirror's sheen, paler towards its top, with light sliding across it.
    vec2 mAt = floor(vWeave.xy * 16.) / 16.; float mUp = clamp(1.05 - mAt.y * .3, .4, 1.), mBar = fract((mAt.x * 1.5 + mAt.y * .85) * .62 + sin(clothTime * .4) * .06), mShine = step(.1, mBar) * step(mBar, .2) + .6 * step(.27, mBar) * step(mBar, .3);
    totalEmissiveRadiance += diffuseColor.rgb * (.3 * mUp + .34 * mShine); diffuseColor.rgb *= .5; }
  else { vec2 cAt = vWeave.xy * ${f(CLOTH.weave)}, cCell = floor(cAt); float cFine = 1. - smoothstep(.35, .95, max(fwidth(cAt.x), fwidth(cAt.y)));
    float cThread = clothDot(vec2(cCell.x, floor(cAt.y / 3.) + cCell.x * 7.)) - .5, cFold = clothCloud(cCell * vec2(.17, .021)) - .5, cWear = clothCloud(cCell * .07 + 31.) - .5;
    diffuseColor.rgb *= 1. + cThread * ${f(CLOTH.thread)} * cFine + cFold * ${f(CLOTH.fold)} + cWear * .14;
    totalEmissiveRadiance += diffuseColor.rgb * vec3(${CLOTH.behind.map(f).join(", ")}) * vWeave.z * (.86 + cFold * .9); }`;
const PARS = `
varying vec4 vWeave; uniform float clothTime;
float clothDot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float clothCloud(vec2 p) { vec2 i = floor(p), q = p - i; q *= q * (3. - 2. * q); return mix(mix(clothDot(i), clothDot(i + vec2(1., 0.)), q.x), mix(clothDot(i + vec2(0., 1.)), clothDot(i + 1.), q.x), q.y); }`;
export const CLOTH_KEY = "village-cloth-2";
// soft: the light loop that keeps a lamp from bleaching what it hangs against (voxel-finish.js), and its uniform.
export function dressCloth(material, { lights, near } = {}) {
  if (material.userData.clothDressed) return material;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clothTime = clothClock; if (near) shader.uniforms.finNear = near;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 weave; varying vec4 vWeave; uniform float clothTime;").replace("#include <begin_vertex>", `#include <begin_vertex>${CLOTH_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>${PARS}`).replace("#include <color_fragment>", `#include <color_fragment>${CLOTH_PAINT}`);
    if (lights) shader.fragmentShader = shader.fragmentShader.replace("#include <lights_pars_begin>", lights);
  };
  material.customProgramCacheKey = () => CLOTH_KEY; material.userData.clothDressed = true; material.needsUpdate = true; return material;
}
