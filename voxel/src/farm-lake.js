import * as THREE from "three";
import { SHORE } from "./content/far-shore.js";
import { HEDGE_ARCH } from "./content/farm-layout.js";
import { Voxels, seeded, vary } from "./voxels.js";
import { Planting } from "./farm-foliage.js";
import { lantern } from "./world.js";

// The lake itself, for walking the farm. The management view has it painted on the far shore's canvas, but a camera
// that turns and looks down needs real water: a level sheet from the bank out to the drum (farm-backdrop.js) that
// mirrors that same painting, so the village's lamps, the hills and the moon lie on it wherever the walker stands.
// Ripples are cells fixed to the world, larger than a pixel or gone, and beyond the bank on the land's side the
// sheet is only the dark the wilds fade into.
const BANK = -1.05, LEVEL = -.5, SPAN = 440;

export function buildLake(backdrop, haze) {
  const { uniforms } = backdrop.userData, geometry = new THREE.PlaneGeometry(SPAN, SPAN); geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ map: backdrop.material.map, fog: false, toneMapped: false });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { lakeHaze: { value: new THREE.Color(haze) }, lakeNorth: { value: (SHORE.JETTY - SHORE.X0) / SHORE.WIDE }, lakeRise: { value: SHORE.WIDE / (2 * Math.PI) * SHORE.U } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLake;").replace("#include <begin_vertex>", "#include <begin_vertex>\n  vLake = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vLake; uniform float shoreTime, shoreAlive, lakeNorth, lakeRise; uniform vec2 shoreSize, shoreLake, shoreMoon; uniform vec3 lakeHaze;
float lakeHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lakeNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(lakeHash(i), lakeHash(i + vec2(1., 0.)), f.x), mix(lakeHash(i + vec2(0., 1.)), lakeHash(i + 1.), f.x), f.y); }`)
      .replace("#include <map_fragment>", `{
  vec3 ray = vLake - cameraPosition; float reach = length(ray.xz), down = -ray.y / reach, t = shoreTime * shoreAlive;
  // Cells grow with distance, so a ripple is never finer than a pixel or two.
  float grain = exp2(floor(max(0., log2(max(fwidth(vLake.x), fwidth(vLake.z)) * 7.)))); vec2 cell = floor(vLake.xz / (vec2(.34, .17) * grain)) * grain;
  float roll = lakeNoise(cell * vec2(.09, .3) + vec2(t * .22, -t * .5)) + .5 * lakeNoise(cell * vec2(.21, .72) + vec2(-t * .3, t * .8)) - .75;
  float u = atan(ray.x, -ray.z) / 6.2831853 + lakeNorth + roll * (.0035 + .012 * down), up = max(1., down * lakeRise * (1. + roll * .55) + roll * 5.);
  vec2 at = vec2(u, (shoreSize.y - shoreLake.x + min(up, shoreLake.x - 2.)) / shoreSize.y); at = (floor(at * shoreSize) + .5) / shoreSize;
  vec3 seen = texture2D(map, at).rgb;
  float face = 1. - down / sqrt(1. + down * down), sheen = .1 + .72 * face * face * face;
  vec3 depth = mix(vec3(.0034, .003, .0105), vec3(.009, .0062, .028), face), water = mix(depth, seen, sheen);
  water += vec3(.052, .036, .092) * step(.44, roll) * (.4 + .6 * face) + vec3(.03, .02, .05) * step(.6, roll); water *= 1. - .34 * step(roll, -.3);
  // The moon's road, broken by the ripples.
  float moonU = (shoreMoon.x + .5) / shoreSize.x, off = abs(fract(u - moonU + .5) - .5) * 6.2831853 * (1. + 3. * face), spark = lakeHash(cell + floor(t * 3.) * .13);
  water += vec3(.95, .74, .42) * step(.78 + off * 2.1, spark) * smoothstep(.24, .02, off) * (.18 + .5 * face);
  // Foam and shallow light where it meets the bank; past it, only night.
  float bank = ${BANK.toFixed(2)} - vLake.z; water = mix(water * .6 + vec3(.02, .013, .045), water, smoothstep(.1, 2.6, bank)); water += vec3(.1, .075, .17) * step(.55, roll + smoothstep(1.4, .2, bank) * .7) * smoothstep(1.7, .3, bank);
  diffuseColor.rgb = bank > 0. ? water : lakeHaze;
}`);
  };
  material.customProgramCacheKey = () => "farm-lake-1";
  const lake = new THREE.Mesh(geometry, material); lake.name = "The lake"; lake.position.set(20, LEVEL, 15); lake.visible = false; lake.raycast = () => {}; return lake;
}

// The jetty beyond the farm's arch, for the same view: boards on posts, a lantern either side of its end, a boat
// tied alongside with its oars in, lily pads, and reeds along the bank.
export function buildJetty() {
  const v = new Voxels(), r = seeded(631), x = HEDGE_ARCH.x, near = -.9, end = -10.6, group = new THREE.Group(), reeds = new Planting(), plank = [0x7c5244, 0x6b4638, 0x8a5e4a];
  for (let z = near, i = 0; z > end; z -= .3, i++) { v.block(x + (r() - .5) * .04, -.12, z - .15, 2.3 + (r() < .2 ? .12 : 0), .09, .27, vary(plank[i % 3], .07, r)); if (i % 9 === 4) v.block(x + (r() < .5 ? -.7 : .6), -.028, z - .15, .3, .02, .2, 0x5a6a34); }
  for (const s of [-1, 1]) { v.block(x + s * .8, -.24, (near + end) / 2, .16, .13, near - end, 0x4a2f2a); for (let z = near - .8; z > end; z -= 2.3) { v.block(x + s * 1.16, -1.1, z, .2, 1.62, .2, 0x5a3a30); v.block(x + s * 1.16, .5, z, .26, .07, .26, 0x7a5242); v.block(x + s * 1.16, .22, z, .23, .07, .23, 0xb59a68); } }
  for (const s of [-1, 1]) { v.block(x + s * 1.16, -.1, end + .2, .18, 1.75, .18, 0x5a3a30); v.block(x + s * 1.16, 1.62, end + .2, .34, .07, .34, 0x2a2020); lantern(v, x + s * 1.16, 1.68, end + .2, [], false); }
  // The boat: clinker sides drawn in at both ends, two thwarts, a coil of rope and a crate of pumpkins going across.
  const bx = x - 2.75, bz = -5.2;
  for (let j = 0; j < 4; j++) for (let i = -9; i <= 9; i++) { const t = Math.abs(i) / 9, half = (.34 + j * .075) * Math.sqrt(Math.max(0, 1 - t ** 3.4)) + .03; for (const s of [-1, 1]) v.block(bx + s * half, -.52 + j * .13 + t ** 3 * .16, bz + i * .15, .06, .14, .155, j === 3 ? 0x9a6a4c : j % 2 ? 0x5e3a30 : 0x6e4638); if (!j) v.block(bx, -.5, bz + i * .15, half * 2, .05, .155, 0x4a2f2a); }
  for (const dz of [-.55, .5]) v.block(bx, -.2, bz + dz, .98, .06, .24, 0x8a5e4a); for (const s of [-1, 1]) { v.block(bx + s * .22, -.12, bz + .1, .05, .05, 1.9, 0xb08a60); v.block(bx + s * .22, -.13, bz - .95, .14, .05, .3, 0xb08a60); }
  for (const [dx, dy, dz, c] of [[-.18, -.42, 0, 0xe07a24], [.16, -.42, .08, 0xb9a8e0], [-.02, -.24, .02, 0xe8b23a]]) { v.block(bx + dx, dy, bz + dz, .26, .2, .26, c); v.block(bx + dx, dy + .2, bz + dz, .05, .07, .05, 0x4a6a34); }
  for (let i = 0; i < 7; i++) v.block(bx + .55 + i * .16, -.02 - Math.sin(i / 6 * Math.PI) * .22, bz + 1.1 - i * .02, .16, .035, .035, 0xb59a68);
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, px = x + s * (2.4 + r() * 15), pz = -1.9 - r() * 3.4, w = .26 + r() * .26; if (Math.hypot(px - bx, pz - bz) < 1.6) continue; v.block(px, -.49, pz, w, .03, w * .7, vary(0x466a3a, .1, r)); v.block(px + .05, -.49, pz, w * .7, .031, w, vary(0x3e6036, .1, r)); if (r() < .3) { v.block(px, -.45, pz, .13, .1, .13, 0xe6c8f0); v.block(px, -.36, pz, .06, .06, .06, 0xf2c84a); } }
  for (let i = 0; i < 150; i++) { const s = i % 2 ? 1 : -1, px = x + s * (1.7 + r() * 27); reeds.add("tuft", px, -1.15 - r() * .55, { y: -.5, size: 1.05 + r() * .75, shape: (r() * 4) | 0, turn: r() * 3, ramp: r() < .75 ? "green" : "gold", light: .3 + r() * .35 }); }
  const wood = v.build(); wood.name = "The jetty"; group.add(wood); reeds.build(group);
  group.name = "The jetty and the bank"; group.visible = false; group.userData.groundFar = true; group.traverse((o) => { o.raycast = () => {}; o.castShadow = false; }); return group;
}
