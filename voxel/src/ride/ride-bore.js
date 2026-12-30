import * as THREE from "three";

// The shape of the spider tunnel: an old brick culvert that keeps to the lane
// where it bends, low and close at both ends, with one higher chamber in the
// middle. Everything in it is found by two numbers: `s`, metres along the lane
// from the middle of the set, and `a`, metres round the wall from the foot of
// the left side, over the crown, to the foot of the right.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// Where along it: how far out the walls stand, left and right (the wagon swings wide in both bends), and how high the crown.
export const PLAN = Object.freeze([[-10.4, 2.05, 1.95, 3.65], [-9.4, 1.92, 1.86, 3.48], [-8, 1.86, 1.80, 3.36], [-6, 2.02, 1.78, 3.30], [-4, 2.12, 1.78, 3.30], [-2.4, 2.08, 1.80, 3.32], [-1, 1.96, 1.84, 3.36], [0, 2.0, 1.90, 3.50], [1, 2.36, 2.10, 3.92], [2, 2.72, 2.34, 4.34], [3.2, 2.84, 2.50, 4.48], [4.4, 2.66, 2.50, 4.36], [5.6, 2.2, 2.42, 3.88], [6.6, 1.92, 2.34, 3.50], [7.6, 1.86, 2.24, 3.34], [8.6, 1.88, 2.06, 3.38], [9.4, 1.94, 1.98, 3.50], [10.4, 2.05, 2.05, 3.65]]);
export const FROM = -9.6, TO = 9.4, SPRING = 1.30, FOOT = 1.45, ROUND = 9.2;   // it starts and ends; where the arch springs from; how much of `a` is upright wall; and all of `a`

// How wide and high it is at `s`: smooth through every line of the plan.
export function sizeAt(s, out = [0, 0, 0]) {
  let i = 0; while (i < PLAN.length - 2 && s > PLAN[i + 1][0]) i++; const p0 = PLAN[Math.max(0, i - 1)], p1 = PLAN[i], p2 = PLAN[i + 1], p3 = PLAN[Math.min(PLAN.length - 1, i + 2)], h = p2[0] - p1[0], t = clamp((s - p1[0]) / h);
  for (let k = 1; k <= 3; k++) { const m1 = (p2[k] - p0[k]) / Math.max(1e-6, p2[0] - p0[0]) * h, m2 = (p3[k] - p1[k]) / Math.max(1e-6, p3[0] - p1[0]) * h, t2 = t * t, t3 = t2 * t; out[k - 1] = (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2; } return out;
}
// It is old: courses have sagged, and some have been pushed.
const sag = (s, a) => .030 * Math.sin(s * 1.9 + a * 2.3) * Math.sin(s * .83 - a * 1.1 + 2) + .016 * Math.sin(s * 4.1 + a * 3.7 + 1) + .012 * Math.sin(a * 6.3 - s * 2.9);
const size = [0, 0, 0];
// Across it at `s`: how far to the side and how high the wall is at `a`, and which way it faces.
export function section(s, a, out = { x: 0, y: 0, nx: 0, ny: 0 }) {
  sizeAt(s, size); const [L, R, C] = size;
  if (a <= FOOT) { out.x = -L; out.y = a - (FOOT - SPRING); out.nx = 1; out.ny = 0; } else if (a >= ROUND - FOOT) { out.x = R; out.y = ROUND - a - (FOOT - SPRING); out.nx = -1; out.ny = 0; }
  else { const u = Math.PI * (1 - (a - FOOT) / (ROUND - 2 * FOOT)), W = (L + R) / 2, H = C - SPRING, c = Math.cos(u), q = Math.sin(u), l = Math.hypot(c / W, q / H); out.x = (R - L) / 2 + W * c; out.y = SPRING + H * q; out.nx = -c / W / l; out.ny = -q / H / l; }
  const b = sag(s, a); out.x += out.nx * b; out.y += out.ny * b; return out;
}
// The `a` of a place at height `y` on the left (-1) or right (1) wall.
export function findWall(s, side, y) { sizeAt(s, size); const H = size[2] - SPRING; const a = y <= SPRING ? y + FOOT - SPRING : FOOT + (ROUND - 2 * FOOT) * Math.asin(clamp((y - SPRING) / H, 0, 1)) / Math.PI; return side < 0 ? a : ROUND - a; }

// The bore laid along a lane, its middle at `at`: places on its wall, in the world.
export function createBore(lane, at) {
  const STEP = .05, from = FROM - 2, n = Math.round((TO + 2 - from) / STEP) + 1, X = new Float64Array(n), Z = new Float64Array(n), RX = new Float64Array(n), RZ = new Float64Array(n), F = new Float64Array(n), raw = [];
  for (let i = 0; i < n; i++) { const q = lane.on(at + from + i * STEP); X[i] = q.x; Z[i] = q.z; RX[i] = q.rx; RZ[i] = q.rz; raw.push(lane.height(q.x, q.z)); } for (let i = 0; i < n; i++) { let sum = 0, w = 0; for (let k = -20; k <= 20; k++) { const j = clamp(i + k, 0, n - 1), g = 21 - Math.abs(k); sum += raw[j] * g; w += g; } F[i] = sum / w; }
  const line = { x: 0, z: 0, rx: 1, rz: 0, y: 0 }, cut = { x: 0, y: 0, nx: 0, ny: 0 };
  const on = (s) => { const k = clamp((s - from) / STEP, 0, n - 1.0001), i = Math.floor(k), t = k - i, q = (A) => A[i] + (A[i + 1] - A[i]) * t; line.x = q(X); line.z = q(Z); line.rx = q(RX); line.rz = q(RZ); line.y = q(F); const l = Math.hypot(line.rx, line.rz); line.rx /= l; line.rz /= l; return line; };
  const bore = {
    at, floor: (s) => on(s).y,
    // The place on the wall, `out` metres into the tunnel from it, and the way it faces there.
    point(s, a, out = 0, P = V(), N = null) { section(s, a, cut); const l = on(s), x = cut.x + cut.nx * out; P.set(l.x + l.rx * x, l.y + cut.y + cut.ny * out, l.z + l.rz * x); if (N) N.set(l.rx * cut.nx, cut.ny, l.rz * cut.nx); return P; },
    // The way the wall really faces there, where it widens and where it sags.
    facing(s, a, N = V()) { const e = .05; bore.point(s, a, 0, p2, N); bore.point(s - e, a, 0, p0); bore.point(s + e, a, 0, p1); p1.sub(p0); bore.point(s, a - e, 0, p0); bore.point(s, a + e, 0, p2); p2.sub(p0); p1.cross(p2).normalize(); return p1.dot(N) < 0 ? N.copy(p1).negate() : N.copy(p1); },
    // A place in the tunnel by metres to the side and up from its floor.
    inner(s, x, y, P = V()) { const l = on(s); return P.set(l.x + l.rx * x, l.y + y, l.z + l.rz * x); },
    // The way along it, the way it is going.
    ahead(s, out = V()) { const l = on(s); return out.set(l.rz, 0, -l.rx); },
    // The bit of wall that a place in the tunnel is nearest to, looking out from the middle of it: { s, a }.
    wall(P, near = 0, out = { s: 0, a: 0 }) { const q = bore.find(P, near); sizeAt(q.s, size); const [L, R, C] = size, x = q.x - (R - L) / 2; out.s = q.s; if (q.y <= SPRING) out.a = x < 0 ? clamp(q.y + FOOT - SPRING, 0, FOOT) : ROUND - clamp(q.y + FOOT - SPRING, 0, FOOT); else out.a = FOOT + (ROUND - 2 * FOOT) * (1 - Math.atan2((q.y - SPRING) / (C - SPRING), x / ((L + R) / 2)) / Math.PI); return out; },
    // How many metres a step of `s`, and of `a`, is there.
    scale(s, a, out = [1, 1]) { const e = .04, p = bore.point(s - e, a, 0, p0), q = bore.point(s + e, a, 0, p1); out[0] = Math.max(.2, p.distanceTo(q) / (2 * e)); bore.point(s, a - e, 0, p0); bore.point(s, a + e, 0, p1); out[1] = Math.max(.2, p0.distanceTo(p1) / (2 * e)); return out; },
    // Where the straight line down to the middle of the lane from a place in the world is: its `s`, and metres to the side.
    find(P, near = 0) { let s = near; for (let i = 0; i < 7; i++) { const l = on(s), dx = P.x - l.x, dz = P.z - l.z; s = clamp(s + dx * l.rz - dz * l.rx, from, from + (n - 1) * STEP); } const l = on(s); return { s, x: (P.x - l.x) * l.rx + (P.z - l.z) * l.rz, y: P.y - l.y }; },
  }, p0 = V(), p1 = V(), p2 = V(); return bore;
}
