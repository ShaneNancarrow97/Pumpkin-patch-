// The country beyond the valley: a ring of real mountains, sculpted ahead of time by tools/mountains/ (land lifted, then
// cut by its own streams) and drawn here in clean cel tones. The picture that comes with it holds three smooth fields, each
// crossing one half exactly at an edge: where moonlight ends, where snow ends, and where ice (or, below the snow, the woods)
// ends. The shader cuts them at the screen's own fineness, so every edge stays sharp at any distance. Firs stand on the lower
// slopes. No light, shadow or fog of the scene's reaches it: its moon is painted, and it hazes by its own distance.
import * as THREE from "three";

export const RANGE_EDGE = Object.freeze({ x0: -145, z0: -37, x1: 231, z1: 213 });              // as REALM in tools/mountains/sculpt.py
export const RANGE_TONES = Object.freeze({                                                       // in moonlight, at its edge, in shade
  snow: [0xe6defb, 0xaea8e4, 0x7274c6], ice: [0xb4e6fb, 0x74b4ec, 0x4c78cc], rock: [0x8f7cb0, 0x5f5590, 0x3d3a74], wood: [0x4a6a78, 0x354f68, 0x2a3a5c],
  fir: [0x5a8a88, 0x33586e, 0x24345c], larch: [0xd29a52, 0x9a5f62, 0x5e3f66], haze: [0x6a55a6, 0x8f6aa8],
});
export const RANGE_AIR = Object.freeze({ reach: 430, power: 1.6, mist: .55, lift: 15, glow: 26, rim: 12, half: .31 });

const held = { range: null, picture: { value: null } };
export const rangePicture = held.picture;                                                        // a uniform: the picture, once it has loaded
// The two files tools/mountains/export.py writes; the pages hand them over (src/mountain-assets.js) before the village opens.
export function readRange(bytes) {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), n = new Uint32Array(buffer, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), from = 4 + n;
  const take = (Kind, [at, count]) => new Kind(buffer, from + at, count);
  return { ...head, sectors: head.sectors.map((s) => ({ points: take(Uint16Array, s.points), ink: take(Uint8Array, s.ink), index: take(Uint16Array, s.index) })), firs: take(Uint16Array, head.firs) };
}
export function loadRange(bytes, url) {
  held.range = readRange(bytes);
  if (typeof Image === "undefined" || !url) return Promise.resolve();
  const image = new Image(); image.src = url;
  return image.decode().then(() => {
    const t = new THREE.Texture(image); Object.assign(t, { flipY: false, colorSpace: THREE.NoColorSpace, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4, name: "mountain-paint", needsUpdate: true });
    held.picture.value = t;
  });
}

// A painter's moon, as in tools/mountains/paint.py: low from the right of whoever looks out from the valley.
const MID = { x: (RANGE_EDGE.x0 + RANGE_EDGE.x1) / 2, z: (RANGE_EDGE.z0 + RANGE_EDGE.z1) / 2 };
export function rangeMoon(x, z) {
  const r = Math.hypot(x - MID.x, z - MID.z) || 1, dx = (x - MID.x) / r, dz = (z - MID.z) / r, v = [dz * .86 - dx * .24, .56, -dx * .86 - dz * .24], l = Math.hypot(...v);
  return v.map((n) => n / l);
}
const beyond = (x, z) => Math.hypot(Math.max(RANGE_EDGE.x0 - x, 0, x - RANGE_EDGE.x1), Math.max(RANGE_EDGE.z0 - z, 0, z - RANGE_EDGE.z1));
const chance = (i, k) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// One fir: tiers of skirts, each a ring and a tip. `wear.y` tells the shader what it is (1 a fir, 3 a golden larch) and how
// squarely each side faces the moon, so the line between light and shade falls crisply down every tree.
function fir(out, i, x, y, z, size, u, v) {
  const d = beyond(x, z), tiers = d < 40 ? 3 : d < 76 ? 2 : 1, sides = d < 40 ? 7 : d < 76 ? 6 : 5, kind = chance(i, 5) < .13 ? 3 : 1, spin = chance(i, 7) * 6.28, bright = .3 + .5 * chance(i, 9), moon = rangeMoon(x, z), slim = .24 + .07 * chance(i, 11);
  for (let t = 0; t < tiers; t++) {
    const foot = tiers === 1 ? .06 : .1 + t * (.72 / tiers), tip = tiers === 1 ? 1 : Math.min(1, foot + (t === tiers - 1 ? 1 : .52)), wide = size * slim * (1 - .62 * (t / tiers)) * (kind === 3 ? 1.12 : 1), base = out.positions.length / 3;
    for (let s = 0; s < sides; s++) {
      const a = spin + t * .5 + (s / sides) * 6.2832, c = Math.cos(a), q = Math.sin(a), facing = c * .86 * moon[0] + .5 * moon[1] + q * .86 * moon[2];
      out.positions.push(x + c * wide, y + size * foot, -(z + q * wide)); out.uvs.push(u, v); out.wear.push(bright - .12, kind + Math.min(.99, Math.max(.01, .5 + (facing - .2) * .8)));
      out.index.push(base + s, base + sides, base + (s + 1) % sides);
    }
    out.positions.push(x, y + size * tip, -z); out.uvs.push(u, v); out.wear.push(bright + .2, kind + .58);
  }
}

const VERTEX = `attribute vec2 wear; varying vec3 vAt, vWorld; varying vec2 vPlace, vWear;
void main() { vAt = position; vPlace = uv; vWear = wear; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const lin = (hex) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map((n) => n.toFixed(5)).join(", ")})`; }, num = (n) => (Number.isInteger(n) ? `${n}.` : String(n));
const dress = (name) => `rangeDress(${RANGE_TONES[name].map(lin).join(", ")}, full, soft)`, A = RANGE_AIR;
export const RANGE_FRAGMENT = `uniform sampler2D rangePaint; uniform float rangeScale; varying vec3 vAt, vWorld; varying vec2 vPlace, vWear;
float rangeEdge(float v, float at) { float w = max(fwidth(v), 1e-4); return clamp((v - at) / w + .5, 0., 1.); }
vec3 rangeDress(vec3 lit, vec3 edge, vec3 shade, float full, float soft) { return mix(mix(shade, edge, soft), lit, full); }
void main() {
  vec3 field = texture2D(rangePaint, vPlace).rgb; float full = rangeEdge(field.r, .5), soft = rangeEdge(field.r, ${num(A.half)}), grain = 1. + (vWear.x - .5) * .34; vec3 tone;
  if (vWear.y > .5) {
    float larch = step(2.5, vWear.y), facing = vWear.y - (larch > .5 ? 3. : 1.); full *= rangeEdge(facing, .5); soft *= rangeEdge(facing, .34);
    tone = mix(${dress("fir")}, ${dress("larch")}, larch) * grain;
  } else {
    float snow = rangeEdge(field.g, .5), other = rangeEdge(field.b, .5);
    tone = mix(${dress("rock")}, ${dress("wood")}, other) * grain;
    tone = mix(tone, mix(${dress("snow")}, ${dress("ice")}, other), snow);
  }
  float far = length(vWorld - cameraPosition) / rangeScale, high = max(vAt.y - ${num(A.rim)}, 0.), haze = 1. - exp(-pow(far / ${num(A.reach)}, ${num(A.power)}));
  haze += (1. - haze) * ${num(A.mist)} * exp(-high / ${num(A.lift)});
  gl_FragColor = vec4(mix(tone, mix(${lin(RANGE_TONES.haze[0])}, ${lin(RANGE_TONES.haze[1])}, exp(-high / ${num(A.glow)})), haze), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function rangeMaterial(scale = 1.5) {
  const material = new THREE.ShaderMaterial({ name: "village-range", uniforms: { rangePaint: held.picture, rangeScale: { value: scale } }, vertexShader: VERTEX, fragmentShader: RANGE_FRAGMENT, fog: false });
  material.userData.villageRange = true; return material;
}
// What a sector is made of, in the scene's own space (north is -z): its slopes, then its firs from `slopes` on in the index.
// Worked out once, and shared by the village's ring and the farm's far shore (farm-range.js).
const sheets = new WeakMap();
export function rangeSheets(range = held.range) {
  if (!range) return [];
  if (sheets.has(range)) return sheets.get(range);
  const { low, high, eye, firs } = range, wide = high.map((h, i) => h - low[i]), n = range.sectors.length, parts = range.sectors.map(() => ({ positions: [], uvs: [], wear: [], index: [], slopes: 0 }));
  const at = (q, k) => [low[0] + q[k] / 65535 * wide[0], low[1] + q[k + 1] / 65535 * wide[1], low[2] + q[k + 2] / 65535 * wide[2]];
  range.sectors.forEach((s, k) => {
    const out = parts[k];
    for (let i = 0; i < s.points.length; i += 3) { const [x, y, z] = at(s.points, i); out.positions.push(x, y, -z); out.uvs.push(s.points[i] / 65535, 1 - s.points[i + 2] / 65535); out.wear.push(s.ink[i / 3] / 255, 0); }
    // z runs the other way in the scene, so every triangle turns over.
    for (let i = 0; i < s.index.length; i += 3) out.index.push(s.index[i], s.index[i + 2], s.index[i + 1]);
    out.slopes = out.index.length;
  });
  for (let i = 0; i < firs.length; i += 4) {
    const [x, y, z] = at(firs, i), turn = (Math.atan2(x - eye[0], z - eye[1]) / (Math.PI * 2) + .5) % 1;
    fir(parts[Math.min(n - 1, Math.floor(turn * n))], i / 4, x, y, z, firs[i + 3] / 65535 * 8, firs[i] / 65535, 1 - firs[i + 2] / 65535);
  }
  const done = parts.filter((p) => p.index.length).map((p) => ({ positions: Float32Array.from(p.positions), uvs: Float32Array.from(p.uvs), wear: Float32Array.from(p.wear), index: p.positions.length / 3 > 65535 ? Uint32Array.from(p.index) : Uint16Array.from(p.index), slopes: p.slopes }));
  sheets.set(range, done); return done;
}
// Everything as one mesh a sector, nearest first, so whatever the camera turns from is skipped whole.
export function buildMountains({ range = held.range, scale = 1.5 } = {}) {
  const group = new THREE.Group(); group.name = "village-mountains"; group.userData.triangles = 0; if (!range) return group;
  const material = rangeMaterial(scale);
  for (const p of rangeSheets(range)) {
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(p.positions, 3)); geometry.setAttribute("uv", new THREE.BufferAttribute(p.uvs, 2)); geometry.setAttribute("wear", new THREE.BufferAttribute(p.wear, 2)); geometry.setIndex(new THREE.BufferAttribute(p.index, 1)); geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material); mesh.name = "village-range"; mesh.matrixAutoUpdate = false; group.add(mesh); group.userData.triangles += p.index.length / 3;
  }
  return group;
}
