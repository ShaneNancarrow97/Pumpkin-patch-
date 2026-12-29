// Low mist over the ravine, the marsh, the Copse and the Green's edges. Each bank is three thin sheets that follow the
// ground (over water they lie low and level, between its walls and under its boards), billow as they drift, take the colour of whatever lamps hang over them, and part round whoever walks through:
// a figure wading in one never meets a hard waterline. All the banks are one draw.
import * as THREE from "three";
import { spread } from "./rules/village-spread.js";
import { groundSurface, groundIsWater } from "./village-terrain.js";
import { PLAN_SCALE as K } from "./content/village.js";
import { seeded } from "./voxels.js";
import { LAMP_PARS, lampLight } from "./village-lamp-shader.js";

// Where the banks lie (design grid as placed: x, z, how far across): along the moat's arms, over the Marsh's pools, in the
// Copse's glades and the orchard west of it, on the Moor's low ground and at the Green's edges.
export const MIST_BANKS = Object.freeze([[41.5, 66, 13], [41.5, 85, 14], [84.5, 68, 13], [84.5, 86, 14], [49, 60, 12], [70, 60, 13], [53, 93.5, 14], [73, 93.5, 14],
  [47, 121, 15], [60, 125, 15], [76, 124, 15], [95, 124, 16], [108, 119, 15], [-18, 66, 16], [-14, 91, 16], [0, 74, 13], [-62, 62, 16], [-82, 101, 16], [132, 73, 14], [158, 30, 13], [6, 18, 12], [92, 6, 10], [40, 2, 12]].map(Object.freeze));
export const MIST_SHEETS = Object.freeze([[.12, .5], [.4, .34], [.78, .2]].map(Object.freeze));   // height above the ground or the water (design units), share of the bank
const CELLS = [12, 8];

// A small picture of billows that repeats: two octaves of smoothed noise and a third to fray them.
function billows(size = 128) {
  const r = seeded(557), data = new Uint8Array(size * size), octave = (n) => { const g = Array.from({ length: n * n }, () => r()); return (x, y) => { const u = x / size * n, v = y / size * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), at = (s, t) => g[(t % n) * n + s % n]; return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q; }; };
  const a = octave(5), b = octave(11), c = octave(27); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[y * size + x] = Math.round((a(x, y) * .55 + b(x, y) * .3 + c(x, y) * .15) * 255);
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export function mistGeometry() {
  const [nx, nz] = CELLS, pos = [], bank = [], idx = [];
  MIST_SHEETS.forEach(([lift, share], sheet) => MIST_BANKS.forEach(([ox, oz, size], n) => {
    const [cx, cz] = spread(ox, oz), base = pos.length / 3, wet = groundIsWater(cx, cz), level = groundSurface(cx, cz), sunk = wet && level < -1.5, up = wet ? lift * .6 : lift;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / nz * 2 - 1, x = cx + u * size * .62, z = cz + v * size * .46; pos.push(x, (sunk ? level : groundSurface(x, z)) + up, -z); bank.push(u, v, share, n * 1.7 + sheet * .37); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
  }));
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("mistBank", new THREE.Float32BufferAttribute(bank, 4)); g.setIndex(idx); return g;
}
export function createVillageMist() {
  const uniforms = { ...lampLight, mistTime: { value: 0 }, mistTile: { value: billows() }, mistWalker: { value: new THREE.Vector4(0, 0, 0, 0) }, mistHaze: { value: .0045 } };
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms,
    vertexShader: "attribute vec4 mistBank; varying vec4 vBank; varying vec3 vMist; void main() { vBank = mistBank; vec4 at = modelMatrix * vec4(position, 1.); vMist = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }",
    fragmentShader: `uniform sampler2D mistTile; uniform float mistTime, mistHaze; uniform vec4 mistWalker; varying vec4 vBank; varying vec3 vMist;${LAMP_PARS}
      void main() {
        vec2 q = vMist.xz * .021, drift = vec2(mistTime * .0031, mistTime * .0017) + vBank.w;
        float broad = texture2D(mistTile, q + drift).r, fine = texture2D(mistTile, q * 2.7 - drift * 1.6 + broad * .22).r;
        float round_ = 1. - smoothstep(.18, 1., length(vBank.xy) + (broad - .5) * .5), wisp = smoothstep(.34, .74, broad * .62 + fine * .5);
        vec3 eye = vMist - cameraPosition; float far = length(eye), dim = exp(-pow(far * mistHaze, 2.));
        float parted = smoothstep(.7, 4.2, distance(vMist.xz, mistWalker.xy)), near = smoothstep(1.5, 6., far);
        float a = round_ * wisp * vBank.z * near * mix(1., .22 + .78 * parted, mistWalker.z) * dim * .74; if (a < .004) discard;
        vec3 lamp = villageLamp(vMist, vec3(0.)); lamp /= 1. + dot(lamp, vec3(.4));
        gl_FragColor = vec4(vec3(.205, .185, .375) * (.55 + .45 * lampHere.b) + lamp * .5, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(mistGeometry(), material); mesh.name = "village-mist"; mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.scale.setScalar(1);
  const group = new THREE.Group(); group.name = "mist"; group.add(mesh); group.userData.native = true;
  return { group, uniforms,
    // `walker` is where the owner stands (world), or null when nobody is being followed.
    tick(time, walker, density = .0045) { uniforms.mistTime.value = time; uniforms.mistHaze.value = density; const w = uniforms.mistWalker.value; if (walker) w.set(walker.x, walker.z, 1, 0); else w.z = 0; },
    dispose() { mesh.geometry.dispose(); material.dispose(); uniforms.mistTile.value.dispose(); } };
}
