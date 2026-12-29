// The way an owner takes across the farm when nobody is steering: round what stands there, through the patch's gates
// rather than over its kerb, between the beds, and along the walks where they are not much longer than the lawn. A
// search over half-unit squares of the farm's plan (content/farm-plan.js), pulled straight afterwards.
import { farmPlayerGeometry, playerPointFree } from "./player-control.js";
import { PLOT_POSITIONS, inFarmPatch } from "./content/farm-layout.js";
import { atPatchGate, cobbles, flags } from "./content/farm-plan.js";
import { fieldDepth, openPlots } from "./model.js";

const CELL = .5, ROOM = .32, NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
let land = null;

// What a step costs at (x, z), or Infinity where nobody can stand. Kept until the farm itself changes.
function survey(state) {
  const { bounds, obstacles } = farmPlayerGeometry(state), tier = state.upgrades.plots, meadow = !!state.festival?.meadow, key = JSON.stringify([bounds.x1, bounds.z1, tier, obstacles.length]);
  if (land?.key === key) return land;
  const nx = Math.ceil((bounds.x1 - bounds.x0) / CELL), nz = Math.ceil((bounds.z1 - bounds.z0) / CELL), cost = new Float32Array(nx * nz).fill(-1), beds = PLOT_POSITIONS.slice(0, openPlots(state)), front = fieldDepth(state) - 1.4;
  const weigh = (x, z) => {
    if (!playerPointFree(x, z, bounds, obstacles, ROOM)) return Infinity;
    if (inFarmPatch(x, z, tier)) return beds.some((p) => Math.abs(p.x - x) < .8 && Math.abs(p.z - z) < .6) ? 4 : 1.15;
    return cobbles(x, z, { meadow }) < 0 || flags(x, z, { tier, front, end: front, meadow }) < 0 ? 1 : 1.45;
  };
  // Each square is weighed the first time somebody thinks of crossing it.
  const square = (n) => (cost[n] < 0 ? cost[n] = weigh(bounds.x0 + (n % nx + .5) * CELL, bounds.z0 + (Math.floor(n / nx) + .5) * CELL) : cost[n]);
  const at = (x, z) => { const i = Math.floor((x - bounds.x0) / CELL), j = Math.floor((z - bounds.z0) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? Infinity : square(j * nx + i); };
  // The kerb is a line, not a place: a step may cross it only at a gate.
  const kerb = (ax, az, bx, bz) => inFarmPatch(ax, az, tier) !== inFarmPatch(bx, bz, tier) && !atPatchGate((ax + bx) / 2, (az + bz) / 2, tier, .62);
  return land = { key, bounds, nx, nz, square, at, kerb };
}
// The points to walk through from `from` to `to`, the last of them `to` itself.
export function farmRoute(state, from, to) {
  const L = survey(state), { bounds: b, nx, nz } = L, end = { x: to.x, z: to.z };
  if (Math.hypot(to.x - from.x, to.z - from.z) < CELL) return [end];
  const X = (n) => b.x0 + (n % nx + .5) * CELL, Z = (n) => b.z0 + (Math.floor(n / nx) + .5) * CELL;
  // The nearest square somebody can stand on, on the same side of the kerb.
  const footing = (p) => { let best = -1, bd = Infinity; const ci = Math.floor((p.x - b.x0) / CELL), cj = Math.floor((p.z - b.z0) / CELL);
    for (let j = Math.max(0, cj - 6); j <= Math.min(nz - 1, cj + 6); j++) for (let i = Math.max(0, ci - 6); i <= Math.min(nx - 1, ci + 6); i++) { const n = j * nx + i, d = Math.hypot(X(n) - p.x, Z(n) - p.z) + (L.kerb(p.x, p.z, X(n), Z(n)) ? 3 : 0); if (d < bd && L.square(n) < Infinity) { bd = d; best = n; } } return best; };
  const start = footing(from), goal = footing(to); if (start < 0 || goal < 0 || start === goal) return [end];
  const spent = new Float32Array(nx * nz).fill(Infinity), back = new Int32Array(nx * nz).fill(-1), done = new Uint8Array(nx * nz), heap = [[0, start]];
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const ahead = (n) => Math.hypot(X(n) - X(goal), Z(n) - Z(goal)); spent[start] = 0;
  while (heap.length) {
    const n = pop()[1]; if (n === goal) break; if (done[n]) continue; done[n] = 1; const i = n % nx, j = Math.floor(n / nx);
    for (const [di, dj] of NEAR) {
      const a = i + di, c = j + dj, m = c * nx + a; if (a < 0 || c < 0 || a >= nx || c >= nz || done[m] || L.square(m) === Infinity) continue;
      if (di && dj && (L.square(j * nx + a) === Infinity || L.square(c * nx + i) === Infinity) || L.kerb(X(n), Z(n), X(m), Z(m))) continue;
      const g = spent[n] + (L.square(n) + L.square(m)) / 2 * CELL * (di && dj ? Math.SQRT2 : 1); if (g < spent[m] - 1e-6) { spent[m] = g; back[m] = n; push([g + ahead(m), m]); }
    }
  }
  if (back[goal] < 0) return [end];
  const way = []; for (let n = goal; n >= 0; n = back[n]) way.push({ x: X(n), z: Z(n), spent: spent[n] }); way.reverse();
  // Pulled straight wherever the straight line is as good going.
  const line = (p, q) => { const long = Math.hypot(q.x - p.x, q.z - p.z), k = Math.max(1, Math.ceil(long / .25)); let sum = 0, px = p.x, pz = p.z; for (let s = 1; s <= k; s++) { const x = p.x + (q.x - p.x) * s / k, z = p.z + (q.z - p.z) * s / k; if (L.kerb(px, pz, x, z)) return Infinity; sum += L.at(x, z) * long / k; px = x; pz = z; } return sum; };
  const out = []; let i = 0;
  while (i < way.length - 1) { let j = Math.min(way.length - 1, i + 40); while (j > i + 1 && line(way[i], way[j]) > (way[j].spent - way[i].spent) * 1.03 + .05) j--; out.push({ x: way[j].x, z: way[j].z }); i = j; }
  // The last square's middle is not where they were going: `to` is, when it can be reached from the one before.
  const last = out.length > 1 ? out.at(-2) : way[0]; if (line(last, end) < Infinity) out.pop();
  out.push(end); return out;
}
