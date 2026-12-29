// Draws only the faces a camera can meet. A box has six and no view sees more than three; the farm's manager, who
// looks squarely north and down, only ever sees the top and the front. So a box's index holds one run for every
// choice of faces, and each batch is drawn with the run its camera needs: the faces that can look its way, or for a
// shadow the ones that look away from the light. The picture is the same to the pixel, for a third to a half of the
// triangles. Plants keep their faces in the same order and a coarser copy of themselves to cast shadows with; a batch
// of boxes can have one too, a few plain boxes hidden inside it that come first (`userData.casts`, Voxels.cast).
import * as THREE from "three";

// The six ways a face can look, and the run of a box's index (BoxGeometry lists +x -x +y -y +z -z) each one is.
export const FACING = Object.freeze([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]);
const ALL = 63, runs = new Array(64).fill(null);
export function facedBox() {
  const box = new THREE.BoxGeometry(1, 1, 1), all = Array.from(box.index.array), index = [...all]; runs[ALL] = [0, 36];
  for (let mask = 1; mask < ALL; mask++) { runs[mask] = [index.length, 0]; for (let f = 0; f < 6; f++) if (mask >> f & 1) { index.push(...all.slice(f * 6, f * 6 + 6)); runs[mask][1] += 6; } }
  runs[0] = [0, 0]; box.setIndex(index); box.setDrawRange(0, 36); return box;
}

const inverse = new THREE.Matrix4(), eye = new THREE.Vector3(), way = new THREE.Vector3();
// Which faces of upright boxes inside `box` can look at this camera (or, with `away`, can look away from it).
export function facesMet(camera, matrixWorld, box, away = false) {
  inverse.copy(matrixWorld).invert(); const c = camera.matrixWorld.elements; let mask = 0;
  if (camera.isOrthographicCamera) {
    const e = inverse.elements, x = -c[8], y = -c[9], z = -c[10], s = away ? -1 : 1;
    way.set((e[0] * x + e[4] * y + e[8] * z) * s, (e[1] * x + e[5] * y + e[9] * z) * s, (e[2] * x + e[6] * y + e[10] * z) * s); const edge = way.length() * 1e-5;
    if (way.x < -edge) mask |= 1; if (way.x > edge) mask |= 2; if (way.y < -edge) mask |= 4; if (way.y > edge) mask |= 8; if (way.z < -edge) mask |= 16; if (way.z > edge) mask |= 32;
    return mask;
  }
  eye.set(c[12], c[13], c[14]).applyMatrix4(inverse); const { min, max } = box;
  if (away ? eye.x < max.x : eye.x > min.x) mask |= 1; if (away ? eye.x > min.x : eye.x < max.x) mask |= 2;
  if (away ? eye.y < max.y : eye.y > min.y) mask |= 4; if (away ? eye.y > min.y : eye.y < max.y) mask |= 8;
  if (away ? eye.z < max.z : eye.z > min.z) mask |= 16; if (away ? eye.z > min.z : eye.z < max.z) mask |= 32;
  return mask;
}

// What is known of each batch: the box round all it holds, and whether every one stands square. Looked at again when
// its matrices change; a batch that keeps changing is alive (something that hops or spins) and gets every face.
const known = new WeakMap(), PATIENCE = 4;
function measure(mesh) {
  let s = known.get(mesh); if (!s) known.set(mesh, s = { version: -1, of: null, changes: 0, box: new THREE.Box3(), square: true });
  const at = mesh.instanceMatrix; if (s.version === at.version && s.of === at || s.changes > PATIENCE) return s;
  s.version = at.version; s.of = at; s.square = ++s.changes <= PATIENCE; s.box.makeEmpty(); if (!s.square) return s;
  const m = at.array, { min, max } = s.box;
  for (let o = 0; o < m.length; o += 16) {
    if (m[o + 1] || m[o + 2] || m[o + 4] || m[o + 6] || m[o + 8] || m[o + 9] || m[o] < 0 || m[o + 5] < 0 || m[o + 10] < 0) { s.square = false; return s; }
    const x = m[o] / 2, y = m[o + 5] / 2, z = m[o + 10] / 2, a = m[o + 12], b = m[o + 13], c = m[o + 14];
    if (a - x < min.x) min.x = a - x; if (a + x > max.x) max.x = a + x; if (b - y < min.y) min.y = b - y; if (b + y > max.y) max.y = b + y; if (c - z < min.z) min.z = c - z; if (c + z > max.z) max.z = c + z;
  }
  return s;
}
let whole = 0;
const draw = (geometry, run) => geometry.setDrawRange(run[0], run[1]);
// A batch of upright boxes that share facedBox(). (A class of mesh, so a clone of one knows its faces too.)
export class BoxBatch extends THREE.InstancedMesh {
  onBeforeRender(renderer, scene, camera, geometry, material) { const s = measure(this); draw(geometry, s.square && material.side === THREE.FrontSide ? runs[facesMet(camera, this.matrixWorld, s.box)] : runs[ALL]); }
  onAfterRender(renderer, scene, camera, geometry) { draw(geometry, runs[ALL]); }
  onBeforeShadow(renderer, object, camera, light, geometry, material) { const s = measure(this), casts = this.userData.casts; if (casts) { whole = this.count; this.count = Math.min(casts, whole); } draw(geometry, s.square && material.side !== THREE.DoubleSide ? runs[facesMet(light, this.matrixWorld, s.box, material.side === THREE.BackSide)] : runs[ALL]); }
  onAfterShadow(renderer, object, camera, light, geometry) { draw(geometry, runs[ALL]); if (this.userData.casts) this.count = whole; }
}

// A plant's index runs in this order, then again for its coarse copy. Plants are turned by up to a quarter, so from
// the manager's camera their tops, fronts and west sides are all that can show: the first half.
export const PLANT_ORDER = Object.freeze([2, 4, 1, 3, 0, 5]);
const squarely = (camera) => camera.isOrthographicCamera && Math.abs(camera.matrixWorld.elements[8]) < 1e-5 && camera.matrixWorld.elements[9] > 0 && camera.matrixWorld.elements[10] > 0;
// A batch of one plant (farm-foliage.js). `userData.quarter`: every one of them is turned within the quarter.
export class PlantBatch extends THREE.InstancedMesh {
  onBeforeRender(renderer, scene, camera, geometry) { const { seen, all } = geometry.userData.runs; geometry.setDrawRange(0, this.userData.quarter && squarely(camera) ? seen : all); }
  onAfterRender(renderer, scene, camera, geometry) { geometry.setDrawRange(0, geometry.userData.runs.all); }
  onBeforeShadow(renderer, object, camera, light, geometry) { const { all, coarse } = geometry.userData.runs; geometry.setDrawRange(coarse ? all : 0, coarse || all); }
  onAfterShadow(renderer, object, camera, light, geometry) { geometry.setDrawRange(0, geometry.userData.runs.all); }
}
