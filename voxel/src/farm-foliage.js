// Plants the farm. Each kind is grown once (content/foliage.js) and drawn wherever it stands, one draw a kind: the
// place, size and turn in its matrix, its ramp and its little differences in its colour, so anything that clears
// ground by its instances (a new gate, a bought field) clears plants too. Leaves let some light through, sway on
// one slow wind, and take the farm's lanterns like everything else.
import * as THREE from "three";
import "./cel.js";
import { RAMPS, RAMP_ROWS, rowOf, growTree, growFarTree, growDimTree, growDeadTree, growPine, growBush, growTuft, growFlowers, growToadstools, growFallenLeaf, growArch, growHedge, growGarland, growIvy, growVine } from "./content/foliage.js";
import { growReeds, growLily, growTopiary, growRow, growVegetable, growBloom } from "./content/village-plants.js";
import { growCorn } from "./content/village-harvest.js";
import { FACING, PLANT_ORDER, PlantBatch } from "./seen-faces.js";

const ROWS = RAMP_ROWS.length;
export const wind = { time: { value: 0 }, strength: { value: 1 } };
let ramps = null;
export function rampTexture() {
  if (ramps) return ramps;
  const data = new Uint8Array(6 * ROWS * 4), c = new THREE.Color();
  RAMP_ROWS.forEach((name, j) => RAMPS[name].forEach((hex, i) => { c.setHex(hex); const at = (j * 6 + i) * 4; data[at] = hex >> 16; data[at + 1] = (hex >> 8) & 255; data[at + 2] = hex & 255; data[at + 3] = 255; }));
  ramps = new THREE.DataTexture(data, 6, ROWS); ramps.colorSpace = THREE.SRGBColorSpace; ramps.magFilter = ramps.minFilter = THREE.LinearFilter; ramps.needsUpdate = true; ramps.userData.shared = true;
  return ramps;
}

// Every kind that can be planted: how many shapes it comes in, how each is grown, and whether it casts a shadow
// (`coarse: false` where its own thin boughs must cast it). One that is `set` keeps the turn it is given; the rest
// are turned within a quarter, which is all the difference anyone can see and half the faces to draw.
export const KINDS = Object.freeze({
  tree: { shapes: 4, grow: (i) => growTree(101 + i * 17, { cell: .23 }), shadow: true, sway: .075 },
  farTree: { shapes: 3, grow: (i) => growFarTree(301 + i * 13), shadow: false, sway: .05 },
  dimTree: { shapes: 2, grow: (i) => growDimTree(501 + i * 11), shadow: false, sway: 0 },
  dead: { shapes: 2, grow: (i) => growDeadTree(83 + i * 5), shadow: true, coarse: false, sway: .03 },
  pine: { shapes: 2, grow: (i) => growPine(41 + i * 7), shadow: true, sway: .05 },
  farPine: { shapes: 2, grow: (i) => growPine(61 + i * 7, { cell: .44, tall: .9 }), shadow: false, sway: .04 },
  bush: { shapes: 3, grow: (i) => growBush(11 + i * 5, { wide: i % 2 ? 1.15 : .9 }), shadow: true, sway: .035 },
  blooming: { shapes: 3, grow: (i) => growBush(71 + i * 5, { bloom: ["bloom", "ember", "violet"][i] }), shadow: true, sway: .035 },
  tuft: { shapes: 2, grow: (i) => growTuft(7 + i * 3, { tall: .85 + i * .4 }), shadow: false, sway: .09 },
  flowers: { shapes: 3, grow: (i) => growFlowers(23 + i * 3, { bloom: ["bloom", "ember", "violet"][i] }), shadow: false, sway: .06 },
  toadstools: { shapes: 2, grow: (i) => growToadstools(5 + i * 9), shadow: false, sway: 0 },
  leaf: { shapes: 2, grow: (i) => growFallenLeaf(i), shadow: false, sway: 0 },
  arch: { shapes: 1, set: true, grow: () => growArch(9), shadow: true, sway: .04 },
  hedge: { shapes: 2, set: true, grow: (i) => growHedge(17 + i * 3), shadow: true, sway: .02 },
  garland: { shapes: 2, set: true, grow: (i) => growGarland(31 + i * 7), shadow: false, sway: .05 },
  ivy: { shapes: 2, set: true, grow: (i) => growIvy(3 + i * 4), shadow: false, sway: .02 },
  vine: { shapes: 2, set: true, grow: (i) => growVine(13 + i * 6), shadow: false, sway: .03 },
  // For the gardens between the streets (farm-garden.js), after the village's own.
  reeds: { shapes: 2, grow: (i) => growReeds(29 + i * 7, { cell: .08 }), shadow: false, sway: .1 },
  lily: { shapes: 2, grow: (i) => growLily([6, 8][i], { cell: .075 }), shadow: false, sway: .02 },
  ball: { shapes: 1, grow: () => growTopiary(5), shadow: true, sway: 0 },
  cone: { shapes: 1, grow: () => growTopiary(9, { cone: true }), shadow: true, sway: 0 },
  row: { shapes: 2, set: true, grow: (i) => growRow(17 + i * 3), shadow: true, sway: .02 },
  cabbage: { shapes: 2, grow: (i) => growVegetable(3 + i * 4, { cell: .06 }), shadow: false, sway: 0 },
  tops: { shapes: 2, grow: (i) => growVegetable(5 + i * 4, { cell: .06, tops: true }), shadow: false, sway: .05 },
  star: { shapes: 1, grow: (i) => growBloom(23 + i * 3, { cell: .06, kind: 0 }), shadow: false, sway: .06 },
  spire: { shapes: 1, grow: (i) => growBloom(43 + i * 3, { cell: .06, kind: 1 }), shadow: false, sway: .07 },
  peony: { shapes: 2, grow: (i) => growBloom(63 + i * 3, { cell: .06, kind: 2 }), shadow: false, sway: .05 },
  corn: { shapes: 2, grow: (i) => growCorn(19 + i * 6, { cell: .12 }), shadow: true, sway: .13 },
});
const grown = new Map();
// Lays a plant's faces out by the way they look (seen-faces.js), then its coarse copy's, which only shadows use.
function facing(geo, fine, coarse) {
  const index = [], first = fine.position.length / 3; let seen = 0, all = 0;
  for (const [m, from] of coarse ? [[fine, 0], [coarse, first]] : [[fine, 0]]) {
    const ways = FACING.map(() => []); for (let i = 0; i < m.index.length; i += 6) { const v = m.index[i] * 3; ways[FACING.findIndex(([a, b, c]) => m.normal[v] === a && m.normal[v + 1] === b && m.normal[v + 2] === c)].push(i); }
    PLANT_ORDER.forEach((way, n) => { for (const i of ways[way]) for (let k = 0; k < 6; k++) index.push(m.index[i + k] + from); if (m === fine && n === 2) seen = index.length; }); if (m === fine) all = index.length;
  }
  if (coarse) for (const [name, size] of [["position", 3], ["normal", 3], ["form", 4], ["leaf", 4]]) { const a = fine[name], b = coarse[name], both = new a.constructor(a.length + b.length); both.set(a); both.set(b, a.length); geo.setAttribute(name, new THREE.BufferAttribute(both, size, size === 4)); }
  geo.setIndex(new THREE.BufferAttribute(new (geo.getAttribute("position").count > 65535 ? Uint32Array : Uint16Array)(index), 1)); geo.setDrawRange(0, all);
  return { seen, all, coarse: index.length - all };
}
export function plantGeometry(kind, shape) {
  const key = kind + shape; if (grown.has(key)) return grown.get(key);
  const m = KINDS[kind].grow(shape), geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(m.position, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3)); geo.setAttribute("form", new THREE.BufferAttribute(m.form, 4, true)); geo.setAttribute("leaf", new THREE.BufferAttribute(m.leaf, 4, true));
  geo.computeBoundingSphere(); geo.computeBoundingBox(); geo.userData = { shared: true, quads: m.quads, runs: facing(geo, m, KINDS[kind].shadow && KINDS[kind].coarse !== false ? m.coarse : null) };
  grown.set(key, geo); return geo;
}

// A leaf is lit as part of the round thing it belongs to (its `form`), and where leaves crowd they fall into a violet
// shade that keeps their colour. Shared with the village's (village-foliage.js).
export const LEAF_FORM = "vec3 objectNormal = normalize(form.xyz);";
export const leafShade = (open) => `mix(vec3(.5, .41, .66), vec3(1.), smoothstep(.12, .7, ${open}))`;
// One material a sway: the ramp by tone and row, darker where leaves crowd, and light let through from behind. A
// place with its own light or weather asks for its own set by name; `haze` fades it into the night (wilds.js).
const materials = new Map();
export function foliageMaterial(sway = .05, { place = "farm", haze = null } = {}) {
  const key = place + sway; if (materials.has(key)) return materials.get(key);
  const material = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { leafRamps: { value: rampTexture() }, windTime: wind.time, windStrength: wind.strength, leafSway: { value: sway } }, haze ?? {});
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
attribute vec4 leaf; attribute vec4 form; varying vec4 vLeaf; uniform float windTime, windStrength, leafSway;${haze ? " uniform vec4 uHazeRect; uniform vec2 uHazeFade; varying float vHaze;" : ""}`)
      .replace("#include <color_vertex>", "").replace("#include <beginnormal_vertex>", LEAF_FORM)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vLeaf = vec4(leaf.xyz, 0.);
  #ifdef USE_INSTANCING_COLOR
    vLeaf.x += (instanceColor.g - .5) * .2; vLeaf.w = instanceColor.b; if (leaf.z < .02) vLeaf.z = instanceColor.r; else
  #endif
    vLeaf.z = max(0., leaf.z * 32. - 1.) / ${ROWS.toFixed(1)};
  #ifdef USE_INSTANCING
  { vec3 wAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;${haze ? "\n    vHaze = smoothstep(uHazeFade.x, uHazeFade.y, length(max(max(uHazeRect.xy - wAt.xz, wAt.xz - uHazeRect.zw), 0.)));" : ""}
  if (leaf.w * leafSway > 0.) { float wGust = .55 + .45 * sin(windTime * .31 + wAt.x * .06 - wAt.z * .04);
    vec3 wPush = vec3(sin(windTime * 1.1 + wAt.x * .55 + wAt.z * .35) + .4 * sin(windTime * 2.7 + wAt.x * 1.9 + wAt.y), .25 * sin(windTime * 1.7 + wAt.x * .8 + wAt.z), .5 * sin(windTime * .9 + wAt.z * .7 + 2.)) * leafSway * leaf.w * wGust * windStrength;
    transformed += (transpose(mat3(instanceMatrix)) * wPush) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz); } }
  #endif`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec4 vLeaf; uniform sampler2D leafRamps;${haze ? " uniform vec3 uHazeColour; varying float vHaze;" : ""}`)
      .replace("#include <color_fragment>", `{ vec3 lTone = texture2D(leafRamps, vec2((clamp(vLeaf.x, 0., 1.) * 5. + .5) / 6., vLeaf.z + ${(.5 / ROWS).toFixed(5)})).rgb; diffuseColor.rgb = lTone * mix(vec3(1.), vec3(1.14, .96, .82), vLeaf.w) * ${leafShade("vLeaf.y")}; }`)
      // Leaves are thin: the moon behind them shows through, and the crown keeps a little of the evening's warmth.
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * (.05 + .3 * smoothstep(.35, 1., vLeaf.x) * vLeaf.y);");
    if (haze) shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", "#include <fog_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColour, vHaze);");
  };
  material.customProgramCacheKey = () => "foliage-3" + (haze ? "-haze" : ""); material.userData.shared = true;
  materials.set(key, material); return material;
}

const EACH = { farTree: 5, dimTree: 5, farPine: 5, dead: 5, flowers: 5, lily: 4 };     // plants of a kind it takes to be worth another shape
const QUARTER = Math.PI / 2, quarter = (turn) => { const t = ((turn % Math.PI) + Math.PI) % Math.PI; return t > QUARTER ? t - QUARTER : t; };
// A list of plants, built as one mesh for each shape that is used. `ramp` is a name from RAMPS.
export class Planting {
  constructor() { this.plants = []; }
  add(kind, x, z, { size = 1, turn = 0, shape = 0, ramp = "crimson", y = 0, light = .5, warm = .5, tilt = 0 } = {}) { if (!KINDS[kind].set) turn = quarter(turn); this.plants.push({ kind, x, y, z, size, turn, shape: shape % KINDS[kind].shapes, ramp, light, warm, tilt }); return this; }
  build(into = new THREE.Group(), look = {}) {
    const lists = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    // Every shape in use is another draw, so a few plants of a kind share one: turned and sized apart, nobody can tell.
    const many = {}; for (const plant of this.plants) many[plant.kind] = (many[plant.kind] ?? 0) + 1;
    const kept = (plant) => plant.shape % Math.max(1, Math.min(KINDS[plant.kind].shapes, Math.round(many[plant.kind] / (EACH[plant.kind] ?? (KINDS[plant.kind].shadow ? 5 : 14)))));
    for (const plant of this.plants) { const key = plant.kind + ":" + kept(plant); (lists.get(key) ?? lists.set(key, []).get(key)).push(plant); }
    for (const [key, list] of lists) {
      const [kind, shape] = key.split(":"), { shadow, sway } = KINDS[kind], mesh = new PlantBatch(plantGeometry(kind, +shape), foliageMaterial(sway, look), list.length);
      list.forEach((plant, i) => {
        mesh.setMatrixAt(i, m.compose(p.set(plant.x, plant.y, plant.z), q.setFromEuler(e.set(plant.tilt, plant.turn, 0)), s.setScalar(plant.size)));
        mesh.setColorAt(i, c.setRGB(rowOf(plant.ramp) / ROWS, plant.light, plant.warm, THREE.LinearSRGBColorSpace));
      });
      mesh.name = "Planted " + kind; mesh.userData.planting = kind; mesh.userData.quarter = list.every((plant) => plant.turn >= 0 && plant.turn <= QUARTER); mesh.castShadow = shadow && !look.haze; mesh.receiveShadow = kind !== "leaf" && !look.haze; mesh.computeBoundingSphere(); into.add(mesh);
    }
    return into;
  }
}

// Lets go of a group that is rebuilt now and then: its own batches and voxel materials, never the plants' geometry
// and materials, which every other plant of that kind still uses.
export function clearShared(group) {
  group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (!o.userData.planting) for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) m.dispose(); });
}

// Takes away whatever is planted inside these rectangles, for land put to another use. What stands on it is judged
// by its foot, so a neighbour's branches may still lean over.
export function clearPlanting(root, rects) {
  const m = new THREE.Matrix4(), c = new THREE.Color(); let removed = 0;
  root.traverse((mesh) => {
    if (!mesh.userData.planting) return;
    let j = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); const x = m.elements[12], z = m.elements[14];
      if (rects.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) { removed++; continue; }
      mesh.getColorAt(i, c); mesh.setMatrixAt(j, m); mesh.setColorAt(j, c); j++;
    }
    mesh.count = j; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.computeBoundingSphere();
  });
  return removed;
}
