import * as THREE from "three";

// The way through the house. Every place in it is drawn by itself: its own
// threshold is the middle of the floor under its door, x is to your right as
// you come in, y up, and -z straight ahead. Its `path` is what you walk, from
// there to the threshold of the next; and each next place is hung on the end
// of the one before, facing the way you leave it. So a house can be any size,
// and need not make sense: no two rooms are ever looked into at once.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const STEP = .05;

// A path of [x, z, y, r] with its corners rounded (by `r`, or by `round`), as points every STEP metres.
export function traced(points, round = .8) {
  const P = points.map(([x, z, y = 0]) => [x, y, z]), fine = [P[0]], off = (a, b) => [0, 1, 2].map((k) => b[k] - a[k]), long = (a) => Math.hypot(a[0], a[2]);
  for (let i = 1; i < P.length; i++) {
    if (i === P.length - 1) { fine.push(P[i]); break; }
    const a = off(P[i], P[i - 1]), b = off(P[i], P[i + 1]), la = long(a), lb = long(b), turn = Math.abs(Math.atan2(a[0] * b[2] - a[2] * b[0], -(a[0] * b[0] + a[2] * b[2]))); if (turn < .02) { fine.push(P[i]); continue; }
    const c = Math.min(points[i][3] ?? round, la * .5, lb * .5), from = P[i].map((v, k) => v + a[k] / la * c), to = P[i].map((v, k) => v + b[k] / lb * c), n = Math.max(3, Math.ceil(turn / .12)); for (let q = 0; q <= n; q++) { const t = q / n, s = 1 - t; fine.push([0, 1, 2].map((k) => s * s * from[k] + 2 * s * t * P[i][k] + t * t * to[k])); }
  }
  const out = [], run = [0]; for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + long(off(fine[i - 1], fine[i]))); const whole = run[run.length - 1], n = Math.max(1, Math.round(whole / STEP));
  for (let i = 0, j = 1; i <= n; i++) { const d = whole * i / n; while (j < fine.length - 1 && run[j] < d) j++; const u = clamp((d - run[j - 1]) / Math.max(1e-6, run[j] - run[j - 1])); out.push([0, 1, 2].map((k) => fine[j - 1][k] + (fine[j][k] - fine[j - 1][k]) * u)); }
  return { points: out, length: whole };
}

// The places in a row: { id, path, round }. Each is given `at`, how many metres in it begins, `long`, and its `frame` in the world.
export function createWalk(rows) {
  const X = [], Y = [], Z = [], D = []; let frame = { x: 0, y: 0, z: 0, yaw: 0 }, at = 0; const places = [];
  for (const row of rows) {
    const { points, length } = traced(row.path, row.round), c = Math.cos(frame.yaw), s = Math.sin(frame.yaw), put = ([x, y, z]) => [frame.x + x * c + z * s, frame.y + y, frame.z - x * s + z * c];
    const f = { ...frame, dx: -s, dz: -c, rx: c, rz: -s }; places.push({ ...row, at, long: length, frame: f });
    const step = length / (points.length - 1); points.forEach((p, i) => { if (i === 0 && X.length) return; const q = put(p); X.push(q[0]); Y.push(q[1]); Z.push(q[2]); D.push(at + i * step); });
    const a = put(points[Math.max(0, points.length - 4)]), b = put(points[points.length - 1]); frame = { x: b[0], y: b[1], z: b[2], yaw: Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])) }; at += length;
  }
  const n = X.length, whole = at;
  // Which way it goes, and where it is, so many metres in; `side` is to the right. Before the first step and after the last it goes straight on.
  function on(along, side = 0) {
    const t = clamp(along, 0, whole); let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; D[m] <= t ? lo = m : hi = m; }
    const u = (t - D[lo]) / Math.max(1e-6, D[hi] - D[lo]), a = Math.max(0, lo - 2), b = Math.min(n - 1, hi + 2); let dx = X[b] - X[a], dz = Z[b] - Z[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const over = along - t;
    return { x: X[lo] + (X[hi] - X[lo]) * u + dx * over - dz * side, y: Y[lo] + (Y[hi] - Y[lo]) * u, z: Z[lo] + (Z[hi] - Z[lo]) * u + dz * over + dx * side, dx, dz, rx: -dz, rz: dx };
  }
  // The way a walker faces: a body does not turn on the spot, it leans into a corner before it is in it.
  function facing(along, from = -.35, to = .75) { const a = on(along + from), b = on(along + to); return Math.atan2(-(b.x - a.x), -(b.z - a.z)); }
  // From a place's own space to the world's.
  const world = (f, x, y, z, out = V()) => out.set(f.x + x * Math.cos(f.yaw) + z * Math.sin(f.yaw), f.y + y, f.z - x * Math.sin(f.yaw) + z * Math.cos(f.yaw));
  return { places, length: whole, on, facing, world, wrap: (d) => d, in: (along) => { let p = places[0]; for (const q of places) if (along >= q.at - 1e-6) p = q; return p; } };
}

// The walker. It is told how fast (`way.pace`), and where it is to stand (`way.stand`, in metres), and has weight.
export const PACE = 1.12, GATHER = 1.5, BRAKE = 2.2;
export function walker(walk, { first = 0 } = {}) {
  let along = first, pace = 0, there = null; const home = walk.length;
  return {
    get along() { return along; }, get pace() { return pace; }, get arrived() { return there; }, home, stops: [], stall: null, stalled: null, dead: false,
    put(at, standing = false) { along = at; pace = standing ? 0 : PACE * .8; there = null; },
    tick(dt, way = null, leap = 0) {
      along += leap; let want = way?.pace ?? PACE; const wall = Math.min(home, way?.stand ?? Infinity), left = wall - along;
      if (left < 4) want = Math.min(want, left <= .004 ? 0 : Math.max(.05, Math.sqrt(2 * BRAKE * .55 * left))); const soon = way?.quick ?? 1; pace += clamp(want - pace, -BRAKE * soon * dt, GATHER * soon * dt); if (pace < 0) pace = 0;
      along += Math.min(pace * dt, Math.max(0, left)); if (left <= .004 && pace < .06) pace = 0; if (home - along < .01) there = (there ?? 0) + dt; return pace;
    },
  };
}
