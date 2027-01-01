// Where the village's water lies, as meshes that know how far each point of them is from the waterline (`shore`, read by
// village-water-material.js): the moat, the Marsh's pools on the ground's own grid, round bowls, and the sheets that fall.
// All of it is laid on the spread ground, x east and z north, in design units; `shore` is in world units.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PLAN_SCALE as K } from "./content/village.js";

const smooth = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function sheet(pos, shore, idx) {
  const g = new THREE.BufferGeometry(), up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(up, 3)); g.setAttribute("shore", new THREE.Float32BufferAttribute(shore, 2)); g.setIndex(idx); return g;
}
// A flat grid of water at height y: from (x0, z0), nx by nz cells of `step`. edge(x, z): how far in from the waterline, in
// design units; stir(x, z): 0 to 1; place(x, z): where that point lies now. A cell is kept if any of it is wet.
export function waterGrid({ x0, z0, nx, nz, step, y, edge, stir = () => 0, place = (x, z) => [x, z], under = -.6 }) {
  const pos = [], shore = [], idx = [], at = new Int32Array((nx + 1) * (nz + 1)).fill(-1), deep = new Float32Array(at.length);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) deep[j * (nx + 1) + i] = edge(x0 + i * step, z0 + j * step);
  const vertex = (i, j) => { const k = j * (nx + 1) + i; if (at[k] < 0) { const x = x0 + i * step, z = z0 + j * step, [a, b] = place(x, z); at[k] = pos.length / 3; pos.push(a, y, -b); shore.push(deep[k] * K, stir(x, z)); } return at[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i; if (Math.max(deep[k], deep[k + 1], deep[k + nx + 1], deep[k + nx + 2]) <= under) continue;
    const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i, j + 1), d = vertex(i + 1, j + 1); idx.push(a, b, c, b, d, c);
  }
  return sheet(pos, shore, idx);
}
// A round or oval pool about its own middle, lying flat: rings out to the rim, so its foam follows the rim truly.
// stir(d): how hard the water is stirred that far from the middle (design units).
export function waterDisc(rx, rz = rx, { segments = 48, rings = 3, stir = () => 0 } = {}) {
  const pos = [0, 0, 0], least = Math.min(rx, rz), shore = [least * K, stir(0)], idx = [];
  for (let q = 1; q <= rings; q++) for (let i = 0; i < segments; i++) { const a = i / segments * Math.PI * 2, t = q / rings; pos.push(Math.cos(a) * rx * t, 0, -Math.sin(a) * rz * t); shore.push(least * (1 - t) * K, stir(least * t)); }
  const ring = (q, i) => 1 + (q - 1) * segments + i % segments;
  for (let i = 0; i < segments; i++) { idx.push(0, ring(1, i), ring(1, i + 1)); for (let q = 1; q < rings; q++) idx.push(ring(q, i), ring(q + 1, i), ring(q + 1, i + 1), ring(q, i), ring(q + 1, i + 1), ring(q, i + 1)); }
  return sheet(pos, shore, idx);
}
// How hard the falls stir the water at a point. falls: { x, z, nx, nz, w }.
export const stirredBy = (falls) => (x, z) => falls.reduce((most, q) => { const out = (x - q.x) * q.nx + (z - q.z) * q.nz - 1.1, side = Math.max(0, Math.abs((x - q.x) * q.nz - (z - q.z) * q.nx) - q.w * .4); return Math.max(most, 1 - smooth(Math.hypot(out * .8, side) / 2.3)); }, 0);

// Sheets of falling water, all in one mesh. Each slips over its lip, bends and drops, bellying a little and spreading as
// it goes: a full sheet, and a thinner one before it. falls: { x, z, top, foot, nx, nz, w, lip } on the old grid; lip:
// how far out the stone reaches. place(x, z): where a point lies now.
export function fallingSheets(falls, place = (x, z) => [x, z]) {
  const parts = falls.flatMap((q) => [0, 1].map((layer) => {
    const pos = [], fall = [], idx = [], cols = 6, lip = (q.lip ?? .5) + layer * .1, drop = q.top - q.foot, path = [[-.45, .02], [lip - .12, .03], [lip + .06, -.06], [lip + .16, -.24]], rows = Math.max(6, Math.round(drop / .55));
    for (let k = 1; k <= rows; k++) { const t = k / rows; path.push([lip + .16 + (.3 + drop * .06) * Math.sqrt(t), -.24 - (drop - .24 + .1) * t]); }
    let long = 0; path.forEach(([out, y], k) => {
      if (k) long += Math.hypot(out - path[k - 1][0], y - path[k - 1][1]); const t = k / (path.length - 1), wide = q.w * (layer ? .84 : 1) * (1 + t * .14);
      for (let i = 0; i <= cols; i++) { const u = i / cols, s = (u - .5) * wide, o = out + (1 - (2 * u - 1) ** 2) * .16 * Math.min(1, t * 2), [a, b] = place(q.x + q.nx * o + q.nz * s, q.z + q.nz * o - q.nx * s); pos.push(a, q.top + y + layer * .02, -b); fall.push(u, long * K, wide * K, layer); }
    });
    for (let k = 0; k + 1 < path.length; k++) for (let i = 0; i < cols; i++) { const a = k * (cols + 1) + i, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("fall", new THREE.Float32BufferAttribute(fall, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }));
  const all = mergeGeometries(parts); parts.forEach((g) => g.dispose()); return all;
}
// The same round a bowl: a veil slipping over a circular lip, in two thin layers. veils: { x, z, R, top, foot, out } where
// they lie now; out: how far the water is thrown as it falls.
export function fallingVeils(veils, { segments = 56 } = {}) {
  const parts = veils.flatMap((q) => [0, 1].map((layer) => {
    const pos = [], fall = [], idx = [], drop = q.top - q.foot, path = [[-.2, .015], [-.02, .02], [.07, -.03], [.12, -.14]], rows = Math.max(4, Math.round(drop / .28)), round = Math.PI * 2 * q.R * K;
    for (let k = 1; k <= rows; k++) { const t = k / rows; path.push([.12 + (q.out ?? .2) * Math.sqrt(t), -.14 - (drop - .1) * t]); }
    let long = 0; path.forEach(([out, y], k) => { if (k) long += Math.hypot(out - path[k - 1][0], y - path[k - 1][1]); const R = q.R + out + layer * .07; for (let i = 0; i <= segments; i++) { const a = i / segments * Math.PI * 2; pos.push(q.x + Math.sin(a) * R, q.top + y, -q.z + Math.cos(a) * R); fall.push(.25 + i / segments * .5, long * K, round * 2, 1 + layer); } });
    for (let k = 0; k + 1 < path.length; k++) for (let i = 0; i < segments; i++) { const a = k * (segments + 1) + i, b = a + segments + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("fall", new THREE.Float32BufferAttribute(fall, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }));
  const all = mergeGeometries(parts); parts.forEach((g) => g.dispose()); return all;
}
