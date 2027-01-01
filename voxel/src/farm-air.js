// What moves in the farm's air: leaves coming down off the maples, fireflies over the grass, moths about the
// lanterns, a real fire with its sparks in the ring, chimney smoke, and now and then a few bats across the moon.
// All of it is worked out in vertex shaders from one clock, so a frame costs four draws and no script.
import * as THREE from "three";
import { seeded } from "./voxels.js";
import { Planting, foliageMaterial, wind } from "./farm-foliage.js";

const LEAVES = 58, FLIES = 44, MOTHS = 22, EMBERS = 14, FLAMES = 4, PUFFS = 9;

// A quad that faces the camera, one per row of attributes. `lists` maps a name to its size and numbers.
function sprites(name, lists, material, order) {
  const quad = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry(); geometry.index = quad.index;
  for (const key of ["position", "uv"]) geometry.setAttribute(key, quad.getAttribute(key));
  for (const [key, [size, values]] of Object.entries(lists)) { geometry.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(values), size)); geometry.instanceCount = values.length / size; }
  const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = order; mesh.raycast = () => {}; return mesh;
}

// The falling leaves are the same leaves that lie on the stones, on the same material, so lamplight catches them.
function fallingLeaves(bounds) {
  const r = seeded(2207), planting = new Planting(), falls = [[], [], []];
  for (let i = 0; i < LEAVES; i++) {
    const shape = i % 3; falls[shape].push(r(), 11 + r() * 9, (r() - .35) * 3.4, .7 + r() * 1.5);
    planting.add("leaf", bounds.x0 + r() * (bounds.x1 - bounds.x0), bounds.z0 + r() * (bounds.z1 - bounds.z0), { y: 5 + r() * 3.6, size: .5 + r() * .3, shape, ramp: ["crimson", "amber", "gold", "rust"][(r() * 4) | 0], light: .6 + r() * .3, warm: .5 + r() * .5 });
  }
  const material = foliageMaterial(0, { place: "air" }), before = material.onBeforeCompile;
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (sh, renderer) => {
    before(sh, renderer);
    sh.vertexShader = sh.vertexShader.replace("attribute vec4 leaf;", "attribute vec4 leaf, fall;").replace("vLeaf = vec4(leaf.xyz, 0.);", `vLeaf = vec4(leaf.xyz, 0.);
  { float age = fract(windTime / fall.y + fall.x), a = windTime * fall.w + fall.x * 40., rock = sin(age * 22. + fall.x * 17.), size = length(instanceMatrix[0].xyz);
    float ca = cos(a), sa = sin(a), cb = cos(rock * 1.1 + 1.2), sb = sin(rock * 1.1 + 1.2);
    transformed.yz = mat2(cb, sb, -sb, cb) * transformed.yz; transformed.xz = mat2(ca, sa, -sa, ca) * transformed.xz;
    transformed *= smoothstep(0., .06, age) * (1. - smoothstep(.95, 1., age));
    transformed += vec3(fall.z * age + rock * .55, -instanceMatrix[3].y * age, age * 1.4 + cos(age * 17. + fall.x * 31.) * .4) / size; }`);
  };
  const key = material.customProgramCacheKey; material.customProgramCacheKey = () => key.call(material) + "|falling";
  const group = planting.build(new THREE.Group(), { place: "air" }); group.name = "Leaves in the air";
  for (const mesh of group.children) { mesh.userData.quarter = false; mesh.geometry = mesh.geometry.clone(); mesh.geometry.setAttribute("fall", new THREE.InstancedBufferAttribute(new Float32Array(falls.shift()), 4)); mesh.frustumCulled = false; mesh.castShadow = false; mesh.raycast = () => {}; mesh.name = "Falling leaves"; }
  return group;
}

// Everything that gives light: fireflies (0), moths in the lamplight (1), sparks (2) and flames (3).
function glintMaterial(time) {
  return new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, uniforms: { time },
    vertexShader: `attribute vec4 spot; attribute vec2 seed; uniform float time; varying vec2 vUv, vSeed; varying float vKind, vAge;
      void main() { vUv = uv; vSeed = seed; vKind = spot.w; vAge = 0.; vec3 at = spot.xyz; float t = time, s = seed.x * 6.2832, size = 1.; vec2 stretch = vec2(1.);
        if (vKind < .5) { at += vec3(sin(t * .37 + s) * 1.3 + sin(t * .83 + s * 3.) * .4, sin(t * .61 + s * 2.) * .5 + .3, cos(t * .31 + s * 5.) * 1.1); float beat = sin(t * (.7 + seed.y * .8) + s * 9.); vAge = smoothstep(-.35, .75, beat); size = .5 + .24 * vAge; }
        else if (vKind < 1.5) { float turn = t * (1.6 + seed.y * 1.9) * (seed.x > .5 ? 1. : -1.) + s, far = .3 + .28 * abs(sin(t * .9 + s * 4.)); at += vec3(cos(turn) * far, sin(t * 2.3 + s) * .3 + .1, sin(turn) * far * .8 + .2); stretch = vec2(.2 * (.35 + .65 * abs(sin(t * 17. + s))), .15); }
        else if (vKind < 2.5) { vAge = fract(t * (.16 + seed.y * .12) + seed.x); at += vec3(sin(vAge * 7. + s) * .32 * vAge + .5 * vAge * vAge, vAge * (2.2 + seed.y * 1.6), cos(vAge * 6. + s * 2.) * .25 * vAge); size = .13 * (1. - vAge * .6); }
        else { stretch = vec2(.62 + seed.y * .3, .95 + seed.y * .45 + .1 * sin(t * 5.3 + s)); at.y += stretch.y * .42; }
        vec4 c = viewMatrix * vec4(at, 1.); c.xy += position.xy * size * stretch; c.z += .25; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float time; varying vec2 vUv, vSeed; varying float vKind, vAge;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { vec2 p = vUv * 2. - 1.; vec3 c = vec3(0.);
        if (vKind < .5) { float r = length(p); c = vec3(.95, .82, .28) * (exp(-r * r * 9.) * .34 + exp(-r * r * 90.) * 1.5) * vAge * step(r, 1.); }
        else if (vKind < 1.5) { float wing = step(abs(abs(p.x) - .5) + abs(p.y) * .6, .52); c = vec3(.62, .46, .27) * wing * .7; }
        else if (vKind < 2.5) { float r = length(p); c = mix(vec3(1.6, .72, .2), vec3(.9, .16, .04), vAge) * (exp(-r * r * 8.) * 1.3) * (1. - vAge); }
        else { vec2 q = (floor(vUv * vec2(9., 13.)) + .5) / vec2(9., 13.); float up = q.y, lick = n(vec2(q.x * 3.4 + vSeed.x * 9., up * 2.6 - time * 2.6)) * .8 + n(vec2(q.x * 7. - vSeed.x * 5., up * 5. - time * 4.4)) * .34;
          float body = 1. - abs(q.x - .5) * 2. / mix(.95, .12, up * up) - up * .62 + lick * .7 - .34; float heat = smoothstep(.02, .55, body); c = mix(vec3(.34, .03, .004), vec3(.62, .17, .015), heat) * step(.02, body); c = mix(c, vec3(.66, .34, .07), smoothstep(.6, 1., heat) * step(up, .46)); }
        gl_FragColor = vec4(c, 1.); }` });
}
function smokeMaterial(time) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, uniforms: { time },
    vertexShader: `attribute vec4 spot; attribute vec2 seed; uniform float time; varying vec2 vUv, vSeed; varying float vAge;
      void main() { vUv = uv; vSeed = seed; vAge = fract(time * .085 * (1. + .1 * seed.y) + seed.x); vec3 at = spot.xyz + vec3(vAge * vAge * 2.6 + sin(vAge * 9. + spot.x) * .16, vAge * 4.6, 0.);
        vec4 c = viewMatrix * vec4(at, 1.); c.xy += position.xy * spot.w * (.42 + vAge * 1.65); gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float time; varying vec2 vUv, vSeed; varying float vAge;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { vec2 q = (floor(vUv * 11.) + .5) / 11. * 2. - 1.; float body = 1. - length(q) + (n(q * 2.6 + vSeed.x * 31. + vAge * 2.) - .5) * .85; if (body < .2) discard;
        float lit = clamp(.5 + q.y * .32 + q.x * .24 + (body - .5) * .4, 0., 1.); vec3 c = mix(vec3(.05, .034, .11), vec3(.2, .145, .33), lit); c += vec3(.34, .15, .05) * (1. - smoothstep(0., .22, vAge));
        gl_FragColor = vec4(c, .55 * smoothstep(0., .08, vAge) * (1. - smoothstep(.45, 1., vAge)) * smoothstep(.2, .5, body)); }` });
}

// Bats, five at a time: a body, ears and two stepped wings that beat in the shader.
function bats(time) {
  const parts = [[0, 0, 0, .16, .2, .14], [-.06, .14, 0, .05, .08, .05], [.06, .14, 0, .05, .08, .05]];
  for (const s of [-1, 1]) for (const [x, w, d, z] of [[.15, .16, .26, 0], [.3, .16, .34, .02], [.45, .16, .28, .05], [.6, .14, .18, .08], [.72, .1, .08, .1]]) parts.push([s * x, .03, z, w, .035, d]);
  const boxes = parts.map(([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)), pos = [], nor = [], idx = [];
  for (const b of boxes) { const at = pos.length / 3; pos.push(...b.attributes.position.array); nor.push(...b.attributes.normal.array); for (const i of b.index.array) idx.push(at + i); b.dispose(); }
  const geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geometry.setIndex(idx);
  const r = seeded(77); geometry.setAttribute("bat", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 5 }, (_, i) => [i * .021 + r() * .012, r() * 2 - 1, r() * 2 - 1, r()]).flat()), 4)); geometry.instanceCount = 5;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ toneMapped: false, fog: false, uniforms: { time },
    vertexShader: `attribute vec4 bat; uniform float time; varying float vLit;
      void main() { float lap = time / 34. - bat.x * .6, go = fract(lap), way = mod(floor(lap), 2.) < .5 ? 1. : -1., t = time * (9. + bat.w * 4.) + bat.w * 30., beat = sin(t);
        vec3 p = position; float out_ = max(0., abs(p.x) - .08); p.y += out_ * beat * .85; p.x *= 1. - .28 * abs(beat) * step(.08, abs(p.x)); p *= .78 + bat.w * .3;
        vec3 at = vec3(18. + way * (go * 2.2 - .6) * 34., 10.6 + bat.y * .9 + sin(go * 19. + bat.w * 9.) * .8, 1.2 + bat.z * 1.1); at.y += beat * -.05;
        float head = way * 1.35 + sin(go * 19.) * .16, c = cos(head), s = sin(head); p.xz = mat2(c, -s, s, c) * p.xz; vLit = .5 + .5 * normal.y; gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.); }`,
    fragmentShader: "varying float vLit; void main() { gl_FragColor = vec4(mix(vec3(.004, .002, .012), vec3(.03, .016, .07), vLit), 1.); }" }));
  mesh.name = "Bats"; mesh.frustumCulled = false; mesh.raycast = () => {}; return mesh;
}

export function createFarmAir(scene, { fire, bounds }) {
  const r = seeded(911), group = new THREE.Group(); group.name = "The farm's air"; scene.add(group);
  const leaves = fallingLeaves(bounds), flock = bats(wind.time); group.add(leaves, flock);
  const spots = [], seeds = [], add = (x, y, z, kind) => { spots.push(x, y, z, kind); seeds.push(r(), r()); };
  // Fireflies keep to the edges and the grass, where it is dark, and leave the middle of the yard alone.
  for (let i = 0; i < FLIES; i++) { const side = i % 4, x = side === 0 ? bounds.x0 + r() * 5 : side === 1 ? bounds.x1 - r() * 5 : bounds.x0 + r() * (bounds.x1 - bounds.x0), z = side === 2 ? bounds.z0 + r() * 2.5 : side === 3 ? bounds.z1 + 1 + r() * 6 : bounds.z0 + r() * (bounds.z1 - bounds.z0); add(x, .5 + r() * 1.7, z, 0); }
  const moths = spots.length / 4; for (let i = 0; i < MOTHS; i++) add(0, -9, 0, 1);
  for (let i = 0; i < EMBERS; i++) add(fire.x + (r() - .5) * .4, .5, fire.z + (r() - .5) * .3, 2);
  for (let i = 0; i < FLAMES; i++) add(fire.x + (i - 1.5) * .2, .16, fire.z + (i % 2 ? .12 : -.06), 3);
  const glints = sprites("Fireflies, moths and sparks", { spot: [4, spots], seed: [2, seeds] }, glintMaterial(wind.time), 6); group.add(glints);
  let smoke = null, stacks = "";
  return {
    group,
    // The lamps the moths have found: the yard's own first, a moth or two to each.
    lamps(list) { const at = glints.geometry.getAttribute("spot"), near = [...list].sort((a, b) => Math.hypot(a.x - 18, a.z - 16) - Math.hypot(b.x - 18, b.z - 16)); for (let i = 0; i < MOTHS; i++) { const l = near[Math.floor(i * .7)]; if (l) at.setXYZW(moths + i, l.x, l.y, l.z, 1); else at.setXYZW(moths + i, 0, -9, 0, 1); } at.needsUpdate = true; },
    // Chimneys that smoke now: [{ x, y, z, size }].
    chimneys(list) {
      const key = list.map((c) => `${c.x},${c.y},${c.z},${c.size ?? 1}`).join("|"); if (key === stacks) return; stacks = key;
      if (smoke) { smoke.removeFromParent(); smoke.geometry.dispose(); smoke.material.dispose(); smoke = null; } if (!list.length) return;
      const at = [], seed = []; for (const c of list) for (let i = 0; i < PUFFS; i++) { at.push(c.x, c.y, c.z, c.size ?? 1); seed.push(i / PUFFS, r()); }
      smoke = sprites("Chimney smoke", { spot: [4, at], seed: [2, seed] }, smokeMaterial(wind.time), 3); group.add(smoke);
    },
    // Held still for anyone who asked for less motion: the drifting things go, the fire and the fireflies stay lit.
    tick(still) { leaves.visible = flock.visible = !still; if (smoke) smoke.visible = !still; },
  };
}
