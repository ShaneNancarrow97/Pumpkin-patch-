// Everything that grows in the village, drawn from one list. The builders write what stands where (a kind, a place, a
// size, a colour); this grows each kind once (content/village-plants.js) at three or four sizes of cell and draws every
// plant at the size its distance asks for, only where the camera can see it. The lists are filled again when the camera
// has moved a step or turned a few degrees, not every frame. One copy hands over to the next through a dithered band,
// so nothing jumps, and leaves that come between the lens and the walker, or into the lens, thin out of the way.
// Shadows come from their own lists, by distance from the walker, so a tree behind the camera still throws one.
import * as THREE from "three";
import { RAMPS, RAMP_ROWS, FIRST_GLOWING, rowOf } from "./content/foliage.js";
import { VILLAGE_PLANTS } from "./content/village-plants.js";
import { rampTexture } from "./farm-foliage.js";
import { SOFT_LIGHTS, lampNear } from "./voxel-finish.js";
import { LAMP_PARS, lampLight } from "./village-lamp-shader.js";

const ROWS = RAMP_ROWS.length, BARK = rowOf("bark");
export const LEAF_KEY = "village-leaf-7";
// What every leaf shares: the wind, and where the walker stands (w: 1 while there is one to keep in sight).
export const leafShared = Object.freeze({ time: { value: 0 }, wind: { value: 1 }, walker: { value: new THREE.Vector4(0, 0, 0, 0) } });
// How near the lens a leaf thins out, and how wide a way is kept open to the walker (world units).
export const LEAF_CLEAR = Object.freeze({ lensFrom: .9, lensTo: 2.6, wayFrom: .55, wayTo: 1.55 });
// A tree over the lens, or between it and the walker, stands aside: the whole tree goes, and the whole tree comes back.
const CROWNED = new Set(["tree", "birch", "apple", "pine", "moonroot", "dead"]);

// ---- Colour ------------------------------------------------------------------
const lab = (hex) => {
  const c = new THREE.Color(hex), l = Math.cbrt(.4122 * c.r + .5363 * c.g + .0514 * c.b), m = Math.cbrt(.2119 * c.r + .6807 * c.g + .1074 * c.b), s = Math.cbrt(.0883 * c.r + .2817 * c.g + .63 * c.b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
};
const NOT_LEAVES = new Set(["bark", "straw", "toadstool", "stone", "silver", "pine"]), named = new Map();
let shades = null;
// The ramp nearest to a painted colour, so the builders' own palettes choose the leaves.
export function rampOf(colour) {
  if (typeof colour === "string") return colour;
  if (named.has(colour)) return named.get(colour);
  shades ??= RAMP_ROWS.slice(0, FIRST_GLOWING).filter((name) => !NOT_LEAVES.has(name)).map((name) => [name, RAMPS[name].slice(2, 5).map(lab)]);
  const at = lab(colour); let best = "green", least = Infinity;
  for (const [name, list] of shades) for (const [l, a, b] of list) { const d = (at[0] - l) ** 2 * .35 + (at[1] - a) ** 2 + (at[2] - b) ** 2; if (d < least) { least = d; best = name; } }
  named.set(colour, best); return best;
}

// ---- The shader ---------------------------------------------------------------
const VERTEX_PARS = `
attribute vec4 leaf; varying vec4 vLeaf; varying vec3 vLeafP, vLeafN, vLeafLamp; uniform float leafTime, leafWind, leafSway;${LAMP_PARS}
#ifdef LEAF_FADES
  varying vec3 vLeafAt; varying float vLeafFar, vLeafAside;
#endif`;
const VERTEX = `#include <begin_vertex>
  vLeaf = vec4(leaf.xyz, .5); vLeafP = position; vLeafN = normal;
  #ifdef USE_INSTANCING_COLOR
    vLeaf.x += (instanceColor.g - .5) * .2; float leafAside = floor(instanceColor.b * .5) / 32.; vLeaf.w = instanceColor.b - leafAside * 64.; if (leaf.z < .02) vLeaf.z = instanceColor.r; else
  #endif
    vLeaf.z = max(0., leaf.z * 32. - 1.) / ${ROWS.toFixed(1)};
  { mat4 leafTo = modelMatrix;
  #ifdef USE_INSTANCING
    leafTo = modelMatrix * instanceMatrix;
  #endif
    vec3 leafAt = (leafTo * vec4(transformed, 1.)).xyz; float leafGust = .55 + .45 * sin(leafTime * .31 + leafAt.x * .06 - leafAt.z * .04);
    vec3 leafPush = vec3(sin(leafTime * 1.1 + leafAt.x * .55 + leafAt.z * .35) + .4 * sin(leafTime * 2.7 + leafAt.x * 1.9 + leafAt.y), .25 * sin(leafTime * 1.7 + leafAt.x * .8 + leafAt.z), .5 * sin(leafTime * .9 + leafAt.z * .7 + 2.)) * leafSway * leaf.w * leafGust * leafWind;
    vec3 leafN = normalize(mat3(leafTo) * normal); vLeafLamp = villageLamp(leafAt, leafN); vLeafLamp = vLeafLamp * (.3 + .7 * max(0., dot(leafN, normalize(lampTo)) + .55) / 1.55) + lampRise(leafN) * 1.6;
    transformed += (transpose(mat3(leafTo)) * leafPush) / dot(leafTo[0].xyz, leafTo[0].xyz);
  #ifdef LEAF_FADES
    vLeafAt = leafAt + leafPush; vLeafFar = distance(cameraPosition, leafTo[3].xyz); vLeafAside = 0.;
    #ifdef USE_INSTANCING_COLOR
      vLeafAside = leafAside;
    #endif
    #ifdef USE_INSTANCING
      vLeafFar /= clamp(sqrt(length(instanceMatrix[0].xyz)), ${"SPAN_LOW"}, ${"SPAN_HIGH"});
    #endif
  #endif
  }`;
const FRAGMENT_PARS = `
varying vec4 vLeaf; varying vec3 vLeafP, vLeafN, vLeafLamp; uniform sampler2D leafRamps; uniform vec4 leafGrid;
#ifdef LEAF_FADES
  varying vec3 vLeafAt; varying float vLeafFar, vLeafAside; uniform vec4 leafWalker, leafBand;
#endif
float leafHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float leafLevel(vec3 c) { float h = leafHash(c); return h > .74 ? 1. : h < .24 ? -1. : 0.; }
// Up close every cell is a sprig of smaller leaves: some stand proud with a lit lip, some sit back in the dark.
// Bark splits into long plates instead. Returns what to add to the tone, and how much light is left.
vec2 leafSprig(bool bark) {
  vec3 q = vLeafP * leafGrid.x + vec3(leafGrid.y, 0., leafGrid.z), n = abs(vLeafN); float k = leafGrid.w;
  vec2 f = n.y > .5 ? q.xz * k : (n.x > .5 ? q.zy : q.xy) * vec2(k, bark ? k * .45 : k); float deep = floor((n.y > .5 ? q.y : n.x > .5 ? q.x : q.z) + .5);
  float px = max(fwidth(f.x), fwidth(f.y)), fine = 1. - smoothstep(.2, .55, px); if (fine <= 0.) return vec2(0., 1.);
  if (bark && n.y <= .5) f.y += leafHash(vec3(floor(f.x), deep, 5.)) * 7.;
  vec3 c = vec3(floor(f), deep * 5. + n.y * 2. + n.x); vec2 d = fract(f); float here = leafLevel(c), h = leafHash(c + 9.7), band = .2 + px;
  float over = leafLevel(c + vec3(0., 1., 0.)), under = leafLevel(c - vec3(0., 1., 0.)), left = leafLevel(c - vec3(1., 0., 0.)), right = leafLevel(c + vec3(1., 0., 0.));
  float top = smoothstep(1. - band, 1., d.y), low = 1. - smoothstep(0., band, d.y), l = 1. - smoothstep(0., band, d.x), r = smoothstep(1. - band, 1., d.x);
  float lip = top * (here > over ? 1. : here < over ? -1.2 : 0.) - low * (here > under ? .8 : 0.) + l * (here > left ? .5 : here < left ? -.6 : 0.) - r * (here > right ? .5 : 0.);
  return vec2((here * .085 + (h - .5) * .13 + lip * .1) * fine, 1. - (here < 0. ? .2 : 0.) * fine); }`;
const FADES = `
  #ifdef LEAF_FADES
  { float leafDots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    float leafSeen = min(opacity, 1.) * (1. - vLeafAside) * smoothstep(${LEAF_CLEAR.lensFrom.toFixed(2)}, ${LEAF_CLEAR.lensTo.toFixed(2)}, distance(vLeafAt, cameraPosition));
    if (leafWalker.w > .5) { vec3 leafWay = leafWalker.xyz - cameraPosition; float leafT = dot(vLeafAt - cameraPosition, leafWay) / dot(leafWay, leafWay);
      leafSeen = min(leafSeen, mix(smoothstep(${LEAF_CLEAR.wayFrom.toFixed(2)}, ${LEAF_CLEAR.wayTo.toFixed(2)}, distance(vLeafAt, cameraPosition + leafWay * clamp(leafT, 0., 1.))), 1., smoothstep(.8, .97, leafT))); }
    float leafIn = leafBand.y > 0. ? smoothstep(leafBand.x, leafBand.y, vLeafFar) : 1., leafOut = smoothstep(leafBand.z, leafBand.w, vLeafFar);
    if (leafDots >= leafSeen || leafDots >= leafIn || leafDots < leafOut) discard; }
  #endif`;
const TONE = `vec2 leafFine = leafGrid.w > 0. ? leafSprig(abs(vLeaf.z * ${ROWS.toFixed(1)} - ${BARK.toFixed(1)}) < .5) : vec2(0., 1.); float leafTone = clamp(vLeaf.x + leafFine.x, 0., 1.);
  diffuseColor.rgb = texture2D(leafRamps, vec2((leafTone * 5. + .5) / 6., vLeaf.z + ${(.5 / ROWS).toFixed(5)})).rgb * mix(vec3(1.), vec3(1.14, .96, .82), vLeaf.w) * leafFine.y; vec3 leafWhole = diffuseColor.rgb; diffuseColor.rgb *= mix(.12, 1., vLeaf.y);`;
// Leaves are thin, so the moon behind them shows through; the glowing ramps burn on their own.
const SHINE = `#include <emissivemap_fragment>
  totalEmissiveRadiance += leafWhole * vLeafLamp * mix(.4, 1., vLeaf.y) + diffuseColor.rgb * (.075 + .26 * smoothstep(.35, 1., leafTone) * vLeaf.y) + diffuseColor.rgb * step(${((FIRST_GLOWING - .5) / ROWS).toFixed(5)}, vLeaf.z) * (.34 + .66 * leafTone);`;
export const SPAN = Object.freeze({ low: .8, high: 1.35 });

// grid: how many cells to a unit, half a cell across or along where a plant is an odd number of them wide, and how
// many smaller leaves a cell shows to a side up close (0: none).
export function leafMaterial(sway, band = null, grid = new THREE.Vector4(1, 0, 0, 0)) {
  const material = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0 }); material.name = band ? "village leaves, fading" : "village leaves";
  material.userData.leaves = { sway: { value: sway }, grid: { value: grid }, band: { value: band ?? new THREE.Vector4(0, 0, 1e6, 1e6) }, fades: !!band, ramps: { value: rampTexture() } };
  if (band) material.defines = { ...material.defines, LEAF_FADES: "" };
  material.onBeforeCompile = (shader) => {
    const own = material.userData.leaves;
    Object.assign(shader.uniforms, { leafRamps: own.ramps, leafTime: leafShared.time, leafWind: leafShared.wind, leafSway: own.sway, leafGrid: own.grid, leafWalker: leafShared.walker, leafBand: own.band, finNear: lampNear }, lampLight);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>${VERTEX_PARS}`).replace("#include <color_vertex>", "").replace("#include <begin_vertex>", VERTEX.replace("SPAN_LOW", SPAN.low.toFixed(2)).replace("SPAN_HIGH", SPAN.high.toFixed(2)));
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>${FRAGMENT_PARS}`).replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>${FADES}`)
      .replace("#include <color_fragment>", TONE).replace("#include <emissivemap_fragment>", SHINE).replace("#include <lights_pars_begin>", SOFT_LIGHTS);
  };
  material.customProgramCacheKey = () => LEAF_KEY; return material;
}

// ---- The lists -----------------------------------------------------------------
const KIND_NAMES = Object.keys(VILLAGE_PLANTS), geometries = new Map();
export function villagePlantGeometry(kind, shape, level) {
  const key = `${kind}:${shape}:${level}`; if (geometries.has(key)) return geometries.get(key);
  const m = VILLAGE_PLANTS[kind].grow(shape, VILLAGE_PLANTS[kind].cells[level]), geo = leafGeometry(m); geometries.set(key, geo); return geo;
}
export function leafGeometry(m) {
  const geo = new THREE.BufferGeometry(), wide = m.position.length / 3 > 65535;
  geo.setAttribute("position", new THREE.BufferAttribute(m.position, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3)); geo.setAttribute("leaf", new THREE.BufferAttribute(m.leaf, 4, true));
  geo.setIndex(new THREE.BufferAttribute(wide ? m.index : new Uint16Array(m.index), 1)); geo.computeBoundingSphere(); geo.computeBoundingBox(); geo.userData = { shared: true, quads: m.quads, cell: m.cell, odd: m.odd }; return geo;
}
// How near the lens a tree is watched, in case it has to stand aside (world units).
const NEAR = 16;
// The half-width of the band in which one copy hands over to the next.
const bandOf = (to) => Math.min(2.6, Math.max(.6, to * .03));
// A caster is there for the moon alone: it paints nothing. (WebGL is spared drawing it at all.)
const casterMaterial = () => { const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false }); m.name = "village leaf shadows"; return m; };
class CasterBatch extends THREE.InstancedMesh {
  onBeforeRender(renderer, scene, camera, geometry) { geometry.setDrawRange(0, 0); }
  onAfterRender(renderer, scene, camera, geometry) { geometry.setDrawRange(0, Infinity); }
}

// `scale`: world units to a unit of the group it is added to. Plants are { kind, x, y, z, size, turn, shape, ramp,
// light, warm } in the group's own units.
export function createVillageFoliage({ scale = 1.5 } = {}) {
  const group = new THREE.Group(); group.name = "village foliage"; group.userData.spread = "native";
  const owners = new Map(), materials = new Map(), shadowMaterial = casterMaterial(), slots = [], live = [];
  const veils = new Map();
  let n = 0, at = null, foot = null, mats = null, cols = null, slotOf = null, aside = null, near = [], stale = true, detail = 1, everything = false;
  const last = { eye: new THREE.Vector3(Infinity, 0, 0), look: new THREE.Vector3(), fov: 0, aspect: 0, far: 0 }, shadowAt = new THREE.Vector3(Infinity, 0, 0); let shadowReach = 0;
  const stats = { plants: 0, drawn: 0, fading: 0, casting: 0, triangles: 0, shadowTriangles: 0, draws: 0, refills: 0, shadowRefills: 0 };
  const seenFrom = new THREE.Vector3(Infinity, 0, 0), frustum = new THREE.Frustum(), view = new THREE.Matrix4(), look = new THREE.Vector3(), colour = new THREE.Color();

  const reach = (spec, level) => spec.to[level] * (level < spec.to.length - 1 || spec.to[level] < 200 ? detail : 1);
  function materialFor(slot, level, fading) {
    const { spec } = slot, key = `${spec.veiled ? "veiled" : ""}${slot.kind}:${level}:${fading}`; if (materials.has(key)) return materials.get(key);
    const { cell, odd } = villagePlantGeometry(slot.kind, slot.shape, level).userData, fine = level < 2 && cell > .07 ? spec.fine ?? 2 : 0;
    const material = leafMaterial(spec.sway * scale, fading ? new THREE.Vector4() : null, new THREE.Vector4(1 / cell, odd[0] / 2, odd[1] / 2, fine)); materials.set(key, material); if (fading) material.userData.bandFor = { spec, level }; if (spec.veiled) material.opacity = veils.get(spec) ?? 1; setBand(material); return material;
  }
  function setBand(material) {
    const own = material.userData.bandFor; if (!own) return; const { spec, level } = own, out = reach(spec, level), into = level ? reach(spec, level - 1) : 0;
    material.userData.leaves.band.value.set(level ? into - bandOf(into) : 0, level ? into + bandOf(into) : 0, out - bandOf(out), out + bandOf(out));
  }
  function listFor(slot, level, fading) {
    const key = level * 2 + (fading ? 1 : 0); let list = slot.lists[key]; if (list) return list;
    const mesh = new THREE.InstancedMesh(villagePlantGeometry(slot.kind, slot.shape, level), materialFor(slot, level, fading), slot.room); return slot.lists[key] = open(mesh, `${slot.kind} ${slot.shape} copy ${level}${fading ? " fading" : ""}`, true);
  }
  function open(mesh, name, receives) {
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3); mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = !receives; mesh.receiveShadow = receives;
    mesh.name = "village " + name; mesh.userData.refilled = true; mesh.userData.leaves = true; group.add(mesh); const list = { mesh, n: 0, quads: mesh.geometry.userData.quads }; live.push(list); return list;
  }
  const packed = (i) => cols[i * 3 + 2] + Math.round(aside[i] * 32) * 2; // its warmth and how far aside it stands, in one number
  const put = (list, i) => { const { mesh } = list, j = list.n++; mesh.instanceMatrix.array.set(mats.subarray(i * 16, i * 16 + 16), j * 16); mesh.instanceColor.array.set(cols.subarray(i * 3, i * 3 + 3), j * 3); return j; };
  function close(list) {
    const { mesh } = list; mesh.count = list.n; mesh.visible = list.n > 0; if (!list.n) return;
    for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, list.n * size); a.needsUpdate = true; }
  }
  // Lays every owner's plants out as plain numbers, those of a kind and shape together.
  function gatherUp() {
    for (const list of live) { group.remove(list.mesh); list.mesh.dispose(); } live.length = 0; slots.length = 0;
    const sorted = new Map(); n = 0;
    for (const plants of owners.values()) for (const plant of plants) { const spec = VILLAGE_PLANTS[plant.kind]; if (!spec) throw new Error(`The village grows no ${plant.kind}`); const shape = ((plant.shape ?? 0) % spec.shapes + spec.shapes) % spec.shapes, key = plant.kind + ":" + shape; (sorted.get(key) ?? sorted.set(key, []).get(key)).push(plant); n++; }
    at = new Float32Array(n * 4); foot = new Float32Array(n * 4); mats = new Float32Array(n * 16); cols = new Float32Array(n * 3); slotOf = new Uint16Array(n); aside = new Float32Array(n); near = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(); let i = 0;
    for (const kind of KIND_NAMES) for (let shape = 0; shape < VILLAGE_PLANTS[kind].shapes; shape++) {
      const list = sorted.get(kind + ":" + shape); if (!list) continue;
      const spec = VILLAGE_PLANTS[kind], ball = villagePlantGeometry(kind, shape, spec.cells.length - 1).boundingSphere; const { min, max } = villagePlantGeometry(kind, shape, spec.cells.length - 1).boundingBox;
      slots.push({ kind, shape, spec, room: list.length, lists: [], cast: null, crown: CROWNED.has(kind) ? { high: max.y * .64, wide: Math.max((max.x - min.x + max.z - min.z) / 4, max.y * .3) } : null });
      for (const { x, y = 0, z, size = 1, turn = 0, tilt = 0, ramp = "green", light = .5, warm = .5 } of list) {
        m.compose(p.set(x, y, z), q.setFromEuler(e.set(tilt, turn, 0)), s.setScalar(size)); m.toArray(mats, i * 16); colour.setRGB(rowOf(rampOf(ramp)) / ROWS, light, warm, THREE.LinearSRGBColorSpace).toArray(cols, i * 3);
        up.copy(ball.center).applyMatrix4(m); at.set([up.x * scale, up.y * scale, up.z * scale, ball.radius * size * scale * 1.08], i * 4); foot.set([x * scale, y * scale, z * scale, Math.max(SPAN.low, Math.min(SPAN.high, Math.sqrt(size)))], i * 4); slotOf[i++] = slots.length - 1;
      }
    }
    stats.plants = n; stale = false; last.eye.x = Infinity; shadowAt.x = Infinity;
  }

  function fill(camera, walker, far) {
    camera.updateMatrixWorld(); const e = camera.matrixWorld.elements, ex = e[12], ey = e[13], ez = e[14];
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const planes = [0, 1, 2, 3, 5].map((k) => frustum.planes[k]);
    const wx = walker ? walker.x - ex : 0, wy = walker ? walker.y - ey : 0, wz = walker ? walker.z - ez : 0, ww = wx * wx + wy * wy + wz * wz; for (const list of live) if (!list.cast) list.n = 0; stats.drawn = stats.fading = 0; const before = near; near = [];
    for (let i = 0; i < n; i++) {
      const o = i * 4, x = at[o], y = at[o + 1], z = at[o + 2], r = at[o + 3], dx = x - ex, dy = y - ey, dz = z - ez, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d - r > far) continue;
      const pad = r + 2 + d * .05; let out = false; for (const { normal: v, constant } of planes) if (v.x * x + v.y * y + v.z * z + constant < -pad) { out = true; break; } if (out) continue;
      const slot = slots[slotOf[i]], { to } = slot.spec, veil = veils.get(slot.spec) ?? 1; if (veil <= .004) continue; const off = Math.sqrt((foot[o] - ex) ** 2 + (foot[o + 1] - ey) ** 2 + (foot[o + 2] - ez) ** 2) / foot[o + 3];
      let level = 0; while (level < to.length && off > reach(slot.spec, level)) level++;
      // In the way of the lens, or of the line to the walker?
      let fading = veil < 1 || d - r < 3; if (!fading && ww) { const t = Math.max(0, Math.min(1, (dx * wx + dy * wy + dz * wz) / ww)); fading = (dx - wx * t) ** 2 + (dy - wy * t) ** 2 + (dz - wz * t) ** 2 < (r + 1.8) ** 2; }
      const spots = slot.crown && Math.hypot(foot[o] - ex, foot[o + 2] - ez) < NEAR ? [] : null; if (spots) { near.push({ i, spots }); fading = true; }
      const lay = (list) => { const j = put(list, i); if (spots) { spots.push(list, j); list.mesh.instanceColor.array[j * 3 + 2] = packed(i); } };
      // Near a border both copies are drawn, each through its half of the dots.
      const next = level < to.length ? reach(slot.spec, level) : Infinity, previous = level ? reach(slot.spec, level - 1) : -Infinity;
      if (next - off < bandOf(next) + 1.6) { lay(listFor(slot, level, true)); stats.fading++; if (level + 1 < to.length) { lay(listFor(slot, level + 1, true)); stats.fading++; } }
      else if (level && off - previous < bandOf(previous) + 1.6) { lay(listFor(slot, level - 1, true)); stats.fading++; if (level < to.length) { lay(listFor(slot, level, true)); stats.fading++; } }
      else if (level < to.length) { lay(listFor(slot, level, fading)); if (fading) stats.fading++; } else continue;
      stats.drawn++;
    }
    for (const list of live) if (!list.cast) close(list); count(); stats.refills++;
    if (before.length) { const kept = new Set(near.map(({ i }) => i)); for (const { i } of before) if (!kept.has(i)) aside[i] = 0; }
  }
  // Whether a tree hides the walker or hangs over the lens. One already aside waits a little longer before it returns.
  function inTheWay(i, eye, walker) {
    const o = i * 4, { high, wide } = slots[slotOf[i]].crown, tall = Math.hypot(mats[i * 16 + 4], mats[i * 16 + 5], mats[i * 16 + 6]) * scale, r = wide * tall, slack = aside[i] > .5 ? 1.18 : 1;
    const x = foot[o] - eye.x, z = foot[o + 2] - eye.z, off = Math.hypot(x, z); if (off < (r * .9 + .5) * slack && eye.y < foot[o + 1] + high * tall + r) return true;
    if (!walker) return false; const wx = walker.x - eye.x, wz = walker.z - eye.z, long = Math.hypot(wx, wz); if (long < .5) return false;
    const along = (x * wx + z * wz) / long, across = Math.abs(x * wz - z * wx) / long; return along > 0 && along < long * .88 + (slack - 1) * 3 && across < (.3 * along + .35 * r + .4) * slack;
  }
  function stepAside(dt, eye, walker, snap) {
    for (const { i, spots } of near) {
      const want = inTheWay(i, eye, walker) ? 1 : 0; if (aside[i] === want) continue;
      const was = Math.round(aside[i] * 32); aside[i] = snap ? want : want ? Math.min(1, aside[i] + dt * 3.4) : Math.max(0, aside[i] - dt * 2.6); if (Math.round(aside[i] * 32) === was) continue;
      for (let k = 0; k < spots.length; k += 2) { const a = spots[k].mesh.instanceColor, j = spots[k + 1] * 3 + 2; a.array[j] = packed(i); a.addUpdateRange(j, 1); a.needsUpdate = true; }
    }
  }
  function count() { stats.triangles = stats.draws = stats.shadowTriangles = 0; for (const { n: many, quads, cast } of live) if (cast) stats.shadowTriangles += many * quads * 2; else if (many) { stats.triangles += many * quads * 2; stats.draws++; } }
  function cast(target, reachOut) {
    for (const slot of slots) if (slot.cast) slot.cast.n = 0; stats.casting = 0;
    for (let i = 0; i < n; i++) {
      const slot = slots[slotOf[i]], level = slot.spec.cast; if (level === undefined || (veils.get(slot.spec) ?? 1) < .985) continue; const o = i * 4, r = at[o + 3]; if (r < .5 || Math.hypot(at[o] - target.x, at[o + 2] - target.z) > reachOut + r) continue;
      slot.cast ??= Object.assign(open(new CasterBatch(villagePlantGeometry(slot.kind, slot.shape, level).clone(), shadowMaterial, slot.room), `${slot.kind} ${slot.shape} shadow`, false), { cast: true }); put(slot.cast, i); stats.casting++;
    }
    for (const slot of slots) if (slot.cast) close(slot.cast); count(); stats.shadowRefills++;
  }
  return {
    group,
    // An owner's plants (a rebuilt home's garden, the woods), in place of any it had.
    plant(owner, plants) { if (plants?.length) owners.set(owner, plants); else if (!owners.delete(owner)) return; stale = true; },
    // How much of a veiled kind shows (the Moth Tree, thinning out of the way): 1 whole, 0 gone.
    setVeil(kind, value) {
      const spec = VILLAGE_PLANTS[kind], before = veils.get(spec) ?? 1; if (before === value) return; veils.set(spec, value);
      for (const [key, material] of materials) if (key.startsWith("veiled")) material.opacity = value;
      if ((before < 1) !== (value < 1) || (before <= .004) !== (value <= .004)) last.eye.x = Infinity; if ((before < .985) !== (value < .985)) shadowAt.x = Infinity;
    },
    setDetail(value) { const next = Math.max(.4, Math.min(1.5, value)); if (next === detail) return; detail = next; for (const material of materials.values()) setBand(material); last.eye.x = Infinity; },
    // far: how far off anything is drawn. target, shadowReach: where the moon's shadows are looked for.
    tick(dt, camera, { walker = null, far = 400, target = null, shadows = 44, still = false } = {}) {
      if (!still) leafShared.time.value += dt; if (walker) leafShared.walker.value.set(walker.x, walker.y + 1.5, walker.z, 1); else leafShared.walker.value.w = 0;
      if (stale) gatherUp(); if (everything || !camera) return;
      const eye = camera.position, jumped = eye.distanceToSquared(seenFrom) > 9; seenFrom.copy(eye); camera.getWorldDirection(look);
      if (eye.distanceToSquared(last.eye) > 2 || look.dot(last.look) < .9985 || camera.fov !== last.fov || camera.aspect !== last.aspect || Math.abs(far - last.far) > 6) { fill(camera, walker && leafShared.walker.value, far); last.eye.copy(eye); last.look.copy(look); last.fov = camera.fov; last.aspect = camera.aspect; last.far = far; }
      if (near.length) stepAside(dt, eye, walker && leafShared.walker.value, jumped);
      if (target && (Math.hypot(target.x - shadowAt.x, target.z - shadowAt.z) > 6 || shadows !== shadowReach)) { cast(target, shadows * 1.45 + 8); shadowAt.copy(target); shadowReach = shadows; }
    },
    // For a photograph of the whole village at once: every plant, in its plainest copy but one.
    withEverything(fn) {
      if (stale) gatherUp(); everything = true; for (const list of live) if (!list.cast) list.n = 0;
      for (let i = 0; i < n; i++) { const slot = slots[slotOf[i]]; put(listFor(slot, Math.max(0, slot.spec.cells.length - 2), false), i); } for (const list of live) if (!list.cast) close(list);
      try { return fn(); } finally { everything = false; last.eye.x = Infinity; }
    },
    stats: () => ({ ...stats }),
    dispose() { for (const list of live) { group.remove(list.mesh); list.mesh.dispose(); } live.length = 0; for (const material of materials.values()) material.dispose(); shadowMaterial.dispose(); owners.clear(); },
  };
}
