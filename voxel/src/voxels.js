import * as THREE from "three";
import { bakeVoxelAmbientOcclusion, createVoxelAOIndex } from "./rendering/voxel-ambient-occlusion.js";
import { attachVoxelAO } from "./rendering/voxel-ao-material.js";
import { Planting } from "./farm-foliage.js";
import { BoxBatch, facedBox } from "./seen-faces.js";

const BOX = facedBox();
const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), quat = new THREE.Quaternion(), lean = new THREE.Quaternion(), angles = new THREE.Euler();
// A slate lies on others: nobody sees its back or its underside. Its faces, in order: top, lip, left, right.
let slate = null;
function slateGeometry() {
  if (slate) return slate; const box = new THREE.BoxGeometry(1, 1, 1), i = box.index.array, seen = [2, 4, 0, 1].flatMap((face) => [...i.slice(face * 6, face * 6 + 6)]); slate = box.clone(); slate.setIndex(seen); return slate;
}

// Collects boxes, then builds them as two instanced meshes: lit voxels that
// cast and take shadows, and glowing voxels that ignore light (and bloom).
export class Voxels {
  constructor() { this.solid = []; this.glow = []; }

  // A box by its minimum corner and size, in world units. y is up.
  // A box flat on any axis draws nothing, but its normals divide by zero and the
  // bloom spreads the NaN across the screen, so skip it. A negative size is the
  // same box measured the other way; turn it round so it isn't lit inside out.
  box(x, y, z, w, h, d, color, glow = false) {
    if (!(w && h && d)) return this;
    (glow ? this.glow : this.solid).push([x + w / 2, y + h / 2, z + d / 2, Math.abs(w), Math.abs(h), Math.abs(d), color]);
    return this;
  }

  // A box centred on (x, z), standing on y.
  block(x, y, z, w, h, d, color, glow = false) {
    return this.box(x - w / 2, y, z - d / 2, w, h, d, color, glow);
  }

  // A thin box that isn't upright: a slate on its slope, a board along a verge. (x, y, z) is its middle. Its own front
  // edge falls by `pitch`, its right end rises by `roll`, and all of it is then turned by `yaw` (radians, as a mesh's
  // rotation.y). Unless it is `whole` only its top, front and sides are drawn, and it throws no shadow. `glow`: lit glass.
  slab(x, y, z, w, h, d, color, { yaw = 0, pitch = 0, roll = 0, whole = false, glow = false } = {}) {
    if (w > 0 && h > 0 && d > 0) ((this.slabs ??= { slates: [], boards: [], panes: [] })[glow ? "panes" : whole ? "boards" : "slates"]).push([x, y, z, w, h, d, color, yaw, pitch, roll]);
    return this;
  }

  // A named point noted while building (a chimney's top, for its smoke), in the same
  // coordinates as the boxes; the built group carries them as userData.marks[kind].
  mark(kind, x, y, z) { ((this.marks ??= {})[kind] ??= []).push([x, y, z]); return this; }

  // Something that grows (farm-foliage.js KINDS), planted with the boxes and built into the same group.
  plant(kind, x, z, options) { (this.planting ??= new Planting()).add(kind, x, z, options); return this; }

  // glow brightens the glowing voxels past white so the bloom catches them (1 leaves them as painted).
  // small: how big a box can be (its longest side) and still count as detail, kept out of the shadow pass.
  build({ shadows = true, detailShadows = true, glow = 1, small: smallSide = 0.16, ambientOcclusion = false, _voxelAOIndex = null } = {}) {
    const group = new THREE.Group();
    const started = ambientOcclusion ? (globalThis.performance?.now?.() ?? Date.now()) : 0;
    // Opt-in: the large farm retains its existing startup cost. A village that
    // spreads instance matrices later installs AO on the completed static scope.
    const aoOptions = typeof ambientOcclusion === "object" && ambientOcclusion ? ambientOcclusion : {};
    const aoIndex = ambientOcclusion ? _voxelAOIndex ?? createVoxelAOIndex(this.solid) : null;
    let aoBytes = 0, aoMeshes = 0, aoBakeMs = 0;
    const make = (list, material, cast) => {
      if (!list.length) return;
      const mesh = new BoxBatch(BOX, material, list.length);
      const color = new THREE.Color();
      list.forEach(([x, y, z, w, h, d, c], i) => {
        mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), quat, scale.set(w, h, d)));
        mesh.setColorAt(i, color.set(c));
      });
      mesh.castShadow = cast && shadows;
      mesh.receiveShadow = shadows;
      if (aoIndex && material.isMeshStandardMaterial) {
        const ao = bakeVoxelAmbientOcclusion(list, { ...aoOptions, index: aoIndex });
        attachVoxelAO(mesh, ao.packed, aoOptions); aoBytes += ao.packed.byteLength; aoMeshes++; aoBakeMs += ao.stats.bakeMs;
      }
      group.add(mesh);
    };
    // detailShadows: false leaves detail voxels (every side under 0.16 units)
    // out of the shadow pass, in a mesh of their own: their shadows would be a
    // pixel or two, and big farm builds have thousands of them.
    const lit = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }), small = (b) => Math.max(b[3], b[4], b[5]) < smallSide;
    if (detailShadows) make(this.solid, lit, true);
    else { make(this.solid.filter((b) => !small(b)), lit, true); make(this.solid.filter(small), lit, false); }
    make(this.glow, new THREE.MeshBasicMaterial({ toneMapped: false, color: new THREE.Color(glow, glow, glow) }), false);
    for (const kind of ["slates", "boards", "panes"]) {
      const list = this.slabs?.[kind]; if (!list?.length) continue;
      const mesh = new THREE.InstancedMesh(kind === "slates" ? slateGeometry() : BOX, kind === "panes" ? new THREE.MeshBasicMaterial({ toneMapped: false, color: new THREE.Color(glow, glow, glow) }) : new THREE.MeshStandardMaterial({ roughness: kind === "slates" ? .62 : .9, metalness: 0 }), list.length), color = new THREE.Color();
      list.forEach(([x, y, z, w, h, d, c, yaw, pitch, roll], i) => { mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), lean.setFromEuler(angles.set(pitch, yaw, roll, "YZX")), scale.set(w, h, d))); mesh.setColorAt(i, color.set(c)); });
      mesh.castShadow = kind === "boards" && shadows; mesh.receiveShadow = shadows && kind !== "panes"; mesh.userData.slabs = kind; mesh.material.userData.slabs = kind; group.add(mesh);
    }
    this.planting?.build(group);
    group.userData.marks = this.marks ?? {};
    if (aoIndex) group.userData.voxelAOStats = { ...aoIndex.stats, bakeMs: aoBakeMs, totalBuildMs: (globalThis.performance?.now?.() ?? Date.now()) - started, bytes: aoBytes, meshes: aoMeshes, instances: this.solid.length, mode: "face-corner-indirect" };
    return group;
  }
}

// Voxels among which the village's own plants grow. They are only listed (userData.plants): village-foliage.js draws
// the whole village's from one place.
export class GardenVoxels extends Voxels {
  grow(kind, x, z, options) { (this.plants ??= []).push({ kind, x, z, ...options }); return this; }
  build(options) { const group = super.build(options); if (this.plants) group.userData.plants = this.plants; return group; }
}

// Voxels sorted into squares of the ground as they're written (same block and box
// as Voxels), built as one group of per-square meshes, so the renderer and the
// shadow pass skip every square out of view. For big worlds a turning camera sees part of.
export class ChunkedVoxels {
  constructor(size = 16) { this.size = size; this.chunks = new Map(); }
  at(x, z) { const key = Math.floor(x / this.size) + "," + Math.floor(z / this.size); let v = this.chunks.get(key); if (!v) this.chunks.set(key, v = new Voxels()); return v; }
  box(x, y, z, w, h, d, color, glow = false) { this.at(x + w / 2, z + d / 2).box(x, y, z, w, h, d, color, glow); return this; }
  block(x, y, z, w, h, d, color, glow = false) { this.at(x, z).block(x, y, z, w, h, d, color, glow); return this; }
  slab(x, y, z, ...rest) { this.at(x, z).slab(x, y, z, ...rest); return this; }
  mark(kind, x, y, z) { ((this.marks ??= {})[kind] ??= []).push([x, y, z]); return this; }
  // As GardenVoxels.
  grow(kind, x, z, options) { (this.plants ??= []).push({ kind, x, z, ...options }); return this; }
  get count() { let n = 0; for (const v of this.chunks.values()) n += v.solid.length + v.glow.length; return n; }
  build(options = {}) {
    const group = new THREE.Group();
    // Neighbours across chunk boundaries and detail-shadow batches use one
    // occupancy index. Geometry is still culled/rendered in its original chunks.
    const aoIndex = options.ambientOcclusion ? createVoxelAOIndex([...this.chunks.values()].flatMap(v => v.solid)) : null;
    let bytes = 0, meshes = 0, instances = 0;
    for (const v of this.chunks.values()) {
      const child = v.build({ ...options, _voxelAOIndex: aoIndex }); group.add(child);
      const ao = child.userData.voxelAOStats; if (ao) { bytes += ao.bytes; meshes += ao.meshes; instances += ao.instances; }
    }
    group.userData.marks = this.marks ?? {}; if (this.plants) group.userData.plants = this.plants;
    if (aoIndex) group.userData.voxelAOStats = { ...aoIndex.stats, bytes, meshes, instances, mode: "face-corner-indirect" };
    return group;
  }
}

// Small deterministic random numbers, so the world looks the same every load.
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Nudges a colour lighter or darker so repeated voxels don't look flat.
export function vary(hex, amount, r) {
  const c = new THREE.Color(hex), k = 1 + (r() - 0.5) * 2 * amount;
  return c.setRGB(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)).getHex();
}

// Voxels split into squares of the ground, each built as its own meshes, so the
// renderer skips the squares out of view (the hayride's long woodland uses it).
export function chunkedVoxels(size = 16) {
  const chunks = new Map();
  return {
    at(x, z) { const key = `${Math.floor(x / size)},${Math.floor(z / size)}`; let v = chunks.get(key); if (!v) chunks.set(key, v = new Voxels()); return v; },
    build(root, options = {}) {
      const index = options.ambientOcclusion ? createVoxelAOIndex([...chunks.values()].flatMap(v => v.solid)) : null;
      for (const v of chunks.values()) root.add(v.build({ ...options, _voxelAOIndex: index })); return root;
    },
    get boxes() { let n = 0; for (const v of chunks.values()) n += v.solid.length + v.glow.length; return n; },
    get count() { return chunks.size; },
  };
}
