import * as THREE from "three";

// Where everything built of instances stands, in world space: a voxel is its unit cube, and something planted
// (farm-foliage.js) is the box its own model fills, so a fallen leaf lies flat and a maple keeps its crown. With
// `trunks`, a tree counts only as the trunk people walk round, since they pass beneath its branches.
const TREES = new Set(["tree", "farTree", "dimTree", "dead", "pine", "farPine"]), trunk = new THREE.Box3(new THREE.Vector3(-.36, 0, -.36), new THREE.Vector3(.36, 2.2, .36));
export function solidBoxes(root, { trunks = false } = {}) {
  root.updateMatrixWorld(true);
  const result = [], instance = new THREE.Matrix4(), combined = new THREE.Matrix4(), cube = new THREE.Box3(new THREE.Vector3(-.5, -.5, -.5), new THREE.Vector3(.5, .5, .5));
  root.traverse((mesh) => {
    if (!mesh.isInstancedMesh) return;
    if (mesh.userData.planting) mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
    const own = trunks && TREES.has(mesh.userData.planting) ? trunk : mesh.userData.planting ? mesh.geometry.boundingBox : cube;
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, instance); combined.multiplyMatrices(mesh.matrixWorld, instance); result.push(Object.assign(own.clone().applyMatrix4(combined), { planting: mesh.userData.planting ?? null })); }
  });
  return result;
}
