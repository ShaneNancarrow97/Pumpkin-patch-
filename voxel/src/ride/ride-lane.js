import * as THREE from "three";
import { hayrideRouteProfile, HAYRIDE_RIDE_HILL } from "../content/hayride-layout.js";

// The lane and the ground of the wood. Everything asks here how far it stands
// from the lane, and how high the earth is there.
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// A cheap, repeatable noise over the ground, about -1 to 1.
const knot = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function rough(x, z) { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return ((knot(a, b) * (1 - p) + knot(a + 1, b) * p) * (1 - q) + (knot(a, b + 1) * (1 - p) + knot(a + 1, b + 1) * p) * q) * 2 - 1; }
export const RUT = Object.freeze({ at: 1.12, wide: .34, deep: .13 });

export function createLane(level = 0) {
  const profile = hayrideRouteProfile(level), list = profile.samples, L = profile.length, b = profile.bounds, CELL = 2, x0 = b.x0 - 30, z0 = b.z0 - 30, cols = Math.ceil((b.x1 + 30 - x0) / CELL), rows = Math.ceil((b.z1 + 30 - z0) / CELL), near = new Int16Array(cols * rows).fill(-1);
  const nearest = (x, z, from, to) => { let best = from, d = Infinity; for (let i = from; i <= to; i++) { const p = list[(i + list.length) % list.length], e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d) { d = e; best = i; } } return best; };
  // Where a place stands by the lane: how far along it, how far to its right (left is less than nothing), and how far away.
  function at(x, z) {
    const c = Math.max(0, Math.min(cols - 1, Math.floor((x - x0) / CELL))), r = Math.max(0, Math.min(rows - 1, Math.floor((z - z0) / CELL))), k = r * cols + c;
    if (near[k] < 0) near[k] = nearest(x0 + (c + .5) * CELL, z0 + (r + .5) * CELL, 0, list.length - 1);
    const i = nearest(x, z, near[k] - 9, near[k] + 9); let best = null;
    for (const j of [i - 1, i]) {
      const p = list[(j + list.length) % list.length], q = list[(j + 1 + list.length) % list.length], dx = q.x - p.x, dz = q.z - p.z, n = dx * dx + dz * dz; if (n < 1e-9) continue;
      const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / n)), ex = x - p.x - dx * t, ez = z - p.z - dz * t, d = Math.hypot(ex, ez);
      if (!best || d < best.away) { const s = Math.sqrt(n); best = { away: d, side: (ex * -dz + ez * dx) / s, along: (p.distance + Math.min(s, L - p.distance) * t) % L, dx: dx / s, dz: dz / s }; }
    }
    return best;
  }
  // The point of the lane this far along it, with its way ahead (dx, dz), its right-hand side (rx, rz) and its turn about the upright.
  function on(along, side = 0) {
    const d = ((along % L) + L) % L; let lo = 0, hi = list.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m].distance <= d) lo = m; else hi = m; }
    const p = list[lo], q = list[hi], t = (d - p.distance) / Math.max(1e-6, q.distance - p.distance), dx0 = p.tx + (q.tx - p.tx) * t, dz0 = p.tz + (q.tz - p.tz) * t, n = Math.hypot(dx0, dz0) || 1, dx = dx0 / n, dz = dz0 / n;
    return { x: p.x + (q.x - p.x) * t - dz * side, z: p.z + (q.z - p.z) * t + dx * side, dx, dz, rx: -dz, rz: dx, yaw: Math.atan2(-dx, -dz), along: d };
  }
  // How hard the lane bends here, in turns of a radian a metre: more than nothing to the left. Taken over a length of it, as a front axle feels it.
  function bend(along, over = 1.1) { const a = on(along - over).yaw, b = on(along + over).yaw; return Math.atan2(Math.sin(b - a), Math.cos(b - a)) / (2 * over); }
  const flats = [];   // places kept level: { x, z, r, y }
  function height(x, z, p = at(x, z)) {
    const s = Math.abs(p.side), run = p.along;
    // a sunken way: ruts, a soft crown, and banks that rise and fall along it
    const rut = Math.exp(-(((s - RUT.at) / RUT.wide) ** 2)) * RUT.deep * (.75 + .35 * rough(run * .45, p.side > 0 ? 3 : 9)), crown = .035 * Math.exp(-((s / .5) ** 2));
    const bank = .34 + .34 * rough(run * .11, p.side > 0 ? 20 : 31) + .16 * rough(x * .35, z * .35);
    let y = crown - rut + .02 * rough(x * 2.1, z * 2.1) + bank * smooth(1.9, 4.3, p.away) + (.34 * rough(x * .14, z * .14) + .1 * rough(x * .6, z * .6)) * smooth(3.6, 8, p.away);
    for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 1.6) y = f.y + (y - f.y) * smooth(f.r, f.r + 1.6, d) * (1 - 0) + (p.away < 1.9 ? (y - f.y) * (1 - smooth(f.r, f.r + 1.6, d)) : 0); }
    return y;
  }
  return { profile, length: L, level: profile.level, bounds: b, at, on, bend, height, flats, wrap: (d) => ((d + L / 2) % L + L) % L - L / 2 };
}

// What the ground is made of at a place: mud, leaves, bare earth, and standing water.
export function groundMix(x, z, p, y) {
  const s = Math.abs(p.side), rut = Math.exp(-(((s - RUT.at) / .42) ** 2)), track = 1 - smooth(1.7, 2.7, p.away), patch = .5 + .5 * rough(x * .5 + 7, z * .5);
  const mud = Math.min(1, track * (.75 + .4 * rut)), leaves = Math.min(1, (1 - track) * .95 + (1 - rut) * track * .5 * patch + .12), soil = Math.min(1, smooth(2.2, 3.1, p.away) * (1 - smooth(3.4, 4.8, p.away)) * (.5 + .5 * patch));
  const wet = rut * track * smooth(.15, .75, .5 + .5 * rough(p.along * .33, p.side > 0 ? 40 : 57));
  return [mud, leaves, soil, wet];
}

// The ground as patches, finest where the wheels run. Each patch hangs a short skirt, so that a fine one meets a coarse one without a gap.
export function buildGround(lane, { reach = 27, patch = 8, covered = null } = {}) {
  const b = lane.bounds, patches = [], x0 = Math.floor((b.x0 - reach) / patch) * patch, x1 = b.x1 + reach, z0 = Math.floor((b.z0 - reach) / patch) * patch, z1 = b.z1 + reach;
  for (let px = x0; px < x1; px += patch) for (let pz = z0; pz < z1; pz += patch) {
    const from = lane.at(px + patch / 2, pz + patch / 2).away; if (from > reach + patch) continue;
    // each quarter of a patch picks its own fineness
    const P = [], N = [], C = [], F = [], Q = patch / 2;
    for (const qx of [px, px + Q]) for (const qz of [pz, pz + Q]) {
      const away = lane.at(qx + Q / 2, qz + Q / 2).away, step = away < 4.9 ? .2 : away < 10 ? .5 : 1, n = Math.round(Q / step), first = P.length / 3;
      for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) {
        const edge = i < 0 || j < 0 || i > n || j > n, x = qx + Math.max(0, Math.min(n, i)) * step, z = qz + Math.max(0, Math.min(n, j)) * step, p = lane.at(x, z), y = lane.height(x, z, p), e = Math.max(.08, step * .5);
        const nx = lane.height(x - e, z) - lane.height(x + e, z), nz = lane.height(x, z - e) - lane.height(x, z + e), l = Math.hypot(nx, 2 * e, nz), m = groundMix(x, z, p, y);
        P.push(x, y - (edge ? .22 : 0), z); N.push(nx / l * 127, 2 * e / l * 127, nz / l * 127, 0); C.push(...m.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)));
      }
      const w = n + 3;
      for (let j = 0; j < n + 2; j++) for (let i = 0; i < n + 2; i++) {
        if (covered && i > 0 && j > 0 && i <= n && j <= n && covered(qx + (i - .5) * step, qz + (j - .5) * step)) continue;
        const a = first + j * w + i; F.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(N), 4, true)); g.setAttribute("shade", new THREE.BufferAttribute(new Uint8Array(C), 4, true));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(P.length / 3 < 65536 ? new THREE.BufferAttribute(new Uint16Array(F), 1) : new THREE.BufferAttribute(new Uint32Array(F), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    patches.push({ geometry: g, x: px + patch / 2, z: pz + patch / 2 });
  }
  return patches;
}
export { HAYRIDE_RIDE_HILL };
