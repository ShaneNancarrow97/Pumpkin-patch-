import * as THREE from "three";

// The shape of the farm's ground: a column per cell, 1/10 unit across. Most of it lies level and is drawn by its
// material alone (farm-terrain.js); what is dug or heaped, the patch's raised beds, stands up in real steps.
export const G = 1 / 10;

export const hash = (i, j, k = 0) => {
  let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Smooth value noise, for patches of grass, wear and damp.
export function noise(x, z, k = 9) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
// How far an edge strays from its ruled line: the yard's rim and the patch's leaf drifts wander by it.
export const wander = (x, z) => (noise(x * .55, z * .55) - .5) * 1.7 + (noise(x * 1.7 + 9, z * 1.7) - .5) * .7;

// A raised bed for each plot: a low mound of loose earth with a crumbling rim, or nothing beyond it.
export function bed(x, z, plot) {
  const dx = (x - plot.x) / .8, dz = (z - plot.z) / .64, d = dx * dx + dz * dz;
  if (d > 1) return 0;
  const crumb = hash(Math.floor(Math.round(x / G) / 2), Math.floor(Math.round(z / G) / 2), 42);
  return .05 + Math.round(Math.sqrt(1 - d) * 6) * .03 + (crumb < .25 ? .02 : 0);
}

// Meshes a height field over [x0, x1) x [z0, z1), `nx` by `nz` cells of G: rectangles of one height merge into a
// single top quad, and the sides merge along their runs. Vertex colours only shade the sides. `farmView`: the
// sides the management camera never sees (east, west, north) go in a child mesh, `far`, hidden until the play
// camera turns about (scene.js shows it). A height of NaN is left out, for ground that stops where another begins;
// `flush` ground has no side at its south, east and west rims, since other ground meets it there on a level.
export function meshHeights(bounds, hgt, nx, nz, material, farmView = false, flush = false) {
  const { x0, z0 } = bounds, near = { pos: [], nor: [], rgb: [], idx: [] }, far = farmView ? { pos: [], nor: [], rgb: [], idx: [] } : near;
  const quad = (b, corners, normal, shade) => {
    const n = b.pos.length / 3;
    for (const p of corners) { b.pos.push(...p); b.nor.push(...normal); b.rgb.push(shade, shade, shade); }
    b.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? (flush && j >= 0 ? NaN : -0.5) : hgt[j * nx + i]);
  // Tops: greedy rectangles of equal height.
  const done = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (done[k] || Number.isNaN(hgt[k])) continue;
    const h = hgt[k]; let w = 1, d = 1;
    while (i + w < nx && !done[k + w] && hgt[k + w] === h) w++;
    grow: while (j + d < nz) { for (let q = 0; q < w; q++) { const m = (j + d) * nx + i + q; if (done[m] || hgt[m] !== h) break grow; } d++; }
    for (let r = 0; r < d; r++) done.fill(1, (j + r) * nx + i, (j + r) * nx + i + w);
    const xa = x0 + i * G, xb = x0 + (i + w) * G, za = z0 + j * G, zb = z0 + (j + d) * G;
    quad(near, [[xa, h, za], [xa, h, zb], [xb, h, zb], [xb, h, za]], [0, 1, 0], 1);
  }
  // Sides facing south and north: runs along a row with the same step down.
  for (let j = 0; j < nz; j++) for (const [dj, zEdge, normal, shade] of [[1, z0 + (j + 1) * G, [0, 0, 1], .9], [-1, z0 + j * G, [0, 0, -1], .78]]) {
    for (let i = 0; i < nx;) {
      const h = hgt[j * nx + i], o = at(i, j + dj);
      if (!(o < h)) { i++; continue; }
      let e = i + 1;
      while (e < nx && hgt[j * nx + e] === h && at(e, j + dj) === o) e++;
      const xa = x0 + i * G, xb = x0 + e * G;
      if (dj > 0) quad(near, [[xa, o, zEdge], [xb, o, zEdge], [xb, h, zEdge], [xa, h, zEdge]], normal, shade);
      else quad(far, [[xb, o, zEdge], [xa, o, zEdge], [xa, h, zEdge], [xb, h, zEdge]], normal, shade);
      i = e;
    }
  }
  // Sides facing east and west: runs down a column.
  for (let i = 0; i < nx; i++) for (const [di, xEdge, normal] of [[1, x0 + (i + 1) * G, [1, 0, 0]], [-1, x0 + i * G, [-1, 0, 0]]]) {
    for (let j = 0; j < nz;) {
      const h = hgt[j * nx + i], o = at(i + di, j);
      if (!(o < h)) { j++; continue; }
      let e = j + 1;
      while (e < nz && hgt[e * nx + i] === h && at(i + di, e) === o) e++;
      const za = z0 + j * G, zb = z0 + e * G;
      if (di > 0) quad(far, [[xEdge, o, za], [xEdge, h, za], [xEdge, h, zb], [xEdge, o, zb]], normal, .78);
      else quad(far, [[xEdge, o, zb], [xEdge, h, zb], [xEdge, h, za], [xEdge, o, za]], normal, .78);
      j = e;
    }
  }
  const build = (b) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(b.rgb, 3));
    geo.setIndex(b.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
    const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; return mesh;
  };
  const mesh = build(near);
  if (far !== near && far.pos.length) { const back = build(far); back.visible = false; back.userData.groundFar = true; mesh.add(back); }
  return mesh;
}
