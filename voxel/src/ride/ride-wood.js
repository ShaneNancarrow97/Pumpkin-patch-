import * as THREE from "three";
import { rough } from "./ride-lane.js";

// The wood round the lane: which trees stand where, and which of them are worth
// drawing just now. Every tree is one of a few scans, turned, leaned and sized
// so that no two look the same; none may reach into the lane.
export const CLEAR = Object.freeze({ side: 1.95, trunk: 3.1, scale: [1.65, 2.35] });
const TREES = [["oak-a", .34], ["oak-b", .33], ["oak-c", .33]];
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// `keep(x, z)` is how much clear ground a place needs about it (0 where anything may grow).
export function plantWood(lane, reachOf, { seed = 4417, reach = 25, keep = () => 0 } = {}) {
  const r = dice(seed), b = lane.bounds, trees = [], under = [], GRID = 3, taken = new Map(), slot = (x, z) => `${Math.floor(x / GRID)},${Math.floor(z / GRID)}`;
  const room = (x, z, d) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const t of taken.get(slot(x + i * GRID, z + j * GRID)) ?? []) if (Math.hypot(t.x - x, t.z - z) < Math.max(d, t.d)) return false; return true; };
  const hold = (x, z, d) => { const k = slot(x, z); if (!taken.has(k)) taken.set(k, []); taken.get(k).push({ x, z, d }); };
  // Those nearest the lane first, so that its walls are the thickest part of the wood.
  for (const [ring, tries, gap] of [[[CLEAR.trunk, 5.6], 5200, 2.7], [[5.4, 11], 6500, 2.9], [[10, reach], 9000, 3.5]]) for (let n = 0; n < tries; n++) {
    const p = lane.on(r() * lane.length), side = (r() < .5 ? -1 : 1) * (ring[0] + r() * (ring[1] - ring[0])), x = p.x + p.rx * side, z = p.z + p.rz * side, at = lane.at(x, z);
    if (at.away < ring[0] || at.away > ring[1] || x < b.x0 - reach || !room(x, z, gap)) continue; const need = keep(x, z); if (need > 0 && need > r() * .01) continue;
    let kind = r(); const name = TREES.find(([, share]) => (kind -= share) < 0)?.[0] ?? "oak-a", scale = CLEAR.scale[0] + r() * (CLEAR.scale[1] - CLEAR.scale[0]), arms = reachOf(name);
    // turn it until no low bough of it hangs over the lane
    const toLane = Math.atan2(p.x - x, p.z - z), free = at.away - CLEAR.side; let turn = null;
    for (let k = 0; k < 24 && turn === null; k++) { const t = (k * 7 % 24) / 24 * Math.PI * 2 + r() * .2; let ok = true; for (let i = 0; i < 24 && ok; i++) { const way = (i + .5) / 24 * Math.PI * 2 + t - toLane, c = Math.cos(way); if (c > .12 && (arms[i] ?? 0) * scale * c > free) ok = false; } if (ok) turn = t; }
    if (turn === null) continue; hold(x, z, gap);
    trees.push({ name, x, z, y: lane.height(x, z, at) - .16 * scale, turn, scale, lean: [(r() - .5) * .12, (r() - .5) * .12], tone: .75 + r() * .4, along: at.along, away: at.away });
  }
  // What lies and grows between them.
  const lay = (name, count, from, to, gap, scale, more = {}) => { for (let n = 0; n < count; n++) { const p = lane.on(r() * lane.length), side = (r() < .5 ? -1 : 1) * (from + (to - from) * r() ** (more.close ?? 1)), x = p.x + p.rx * side, z = p.z + p.rz * side, at = lane.at(x, z); if (at.away < from || (gap && !room(x, z, gap)) || (keep(x, z) > 0 && !more.anywhere)) continue; if (gap) hold(x, z, gap); const s = scale[0] + r() * (scale[1] - scale[0]); under.push({ name: Array.isArray(name) ? name[Math.floor(r() * name.length)] : name, x, z, y: lane.height(x, z, at) + (more.sink ?? 0) * s, turn: more.facing ? Math.atan2(p.x - x, p.z - z) + (r() - .5) * .8 : r() * Math.PI * 2, scale: s, lean: [(r() - .5) * (more.lean ?? .1), (r() - .5) * (more.lean ?? .1)], tone: .7 + r() * .5 }); } };
  lay("log-a", 90, 3.4, 12, 2.4, [.9, 1.5], { sink: .1 }); lay("log-b", 120, 3, 14, 1.6, [1, 1.7]); lay(["stump-a", "stump-b"], 150, 2.9, 13, 1.6, [.8, 1.5], { sink: .05 });
  lay("bank", 70, 3.7, 6.4, 1.9, [.75, 1.15], { sink: -.22, facing: true, lean: .16 }); lay(["roots-a", "roots-b"], 420, 2.5, 8, 0, [.9, 2.1], { sink: -.02, lean: .16, anywhere: true });
  lay(["rocks:0", "rocks:1", "rocks:3", "rocks:4", "rocks:5"], 360, 2.4, 12, 0, [.35, 1.3], { sink: -.06, lean: .5 }); lay(["branches:0", "branches:1", "branches:2"], 620, 1.7, 11, 0, [.8, 2.2], { lean: .3, anywhere: true });
  lay(["fern:0", "fern:1", "fern:2", "fern:3"], 3000, 2.2, 13, 0, [.8, 2.1], { close: 1.4 }); lay(["shrub:0", "shrub:1", "shrub:2", "shrub:3"], 1500, 2.1, 10, 0, [1.3, 3.2], { close: 1.3 }); lay(["nettle:0", "nettle:1", "nettle:4", "nettle:5"], 1500, 1.9, 9, 0, [2.4, 5.4], { close: 1.6 });
  return { trees, under };
}

// Draws a scatter of instances as one mesh a kind and level, filled afresh as the wagon rolls on.
export function createScatter(models, items, materialOf, { near = 11, far = 26, cap = 260, plain = false } = {}) {
  const group = new THREE.Group(), kinds = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), CELL = 8, cells = new Map();
  for (const it of items) {
    const [name, piece] = it.name.split(":"), levels = models.levels(name); E.set(it.lean?.[0] ?? 0, it.turn, it.lean?.[1] ?? 0, "YXZ"); M.compose(V.set(it.x, it.y, it.z), Q.setFromEuler(E), S.setScalar(it.scale)); it.matrix = M.toArray();
    const has = (l) => levels.includes(l), fine = piece !== undefined ? (has(piece) ? piece : `near${piece}`) : "near", coarse = piece !== undefined ? (has(`far${piece}`) ? `far${piece}` : fine) : has("far") ? "far" : fine;
    it.keys = [`${name}/${fine}`, `${name}/${coarse}`]; for (const k of it.keys) if (!kinds.has(k)) kinds.set(k, { name, level: k.split("/")[1], n: 0, mesh: null });
    const c = `${Math.floor(it.x / CELL)},${Math.floor(it.z / CELL)}`; if (!cells.has(c)) cells.set(c, []); cells.get(c).push(it);
  }
  for (const [key, k] of kinds) {
    const g = models.geometry(k.name, k.level), m = new THREE.InstancedMesh(g, materialOf(k.name), cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.name = `wood ${key}`; k.mesh = m; group.add(m);
  }
  let last = null; const spot = new THREE.Vector3(NaN, 0, 0);
  // `see` limits to what is in front of either the eye or the torch; filled again only after a metre or a turn.
  function fill(eye, ahead, near2 = near, far2 = far) {
    const key = `${near2},${far2}`; if (last && last.key === key && spot.distanceToSquared(eye) < .6 && last.ahead.dot(ahead) > .985) return; last = { key, ahead: ahead.clone() }; spot.copy(eye);
    for (const k of kinds.values()) k.n = 0; const R = Math.ceil(far2 / CELL), cx = Math.floor(eye.x / CELL), cz = Math.floor(eye.z / CELL);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const it of cells.get(`${cx + i},${cz + j}`) ?? []) {
      const dx = it.x - eye.x, dz = it.z - eye.z, d = Math.hypot(dx, dz); if (d > far2) continue; if (d > 7 && (dx * ahead.x + dz * ahead.z) / d < .12) continue;
      const k = kinds.get(it.keys[d < near2 ? 0 : 1]); if (k.n >= cap) continue; k.mesh.instanceMatrix.array.set(it.matrix, k.n * 16); k.mesh.instanceColor.array.fill(it.tone, k.n * 3, k.n * 3 + 3); k.n++;
    }
    for (const k of kinds.values()) { k.mesh.count = k.n; k.mesh.visible = k.n > 0; if (k.n) { k.mesh.instanceMatrix.needsUpdate = k.mesh.instanceColor.needsUpdate = true; } }
  }
  return { group, fill, again() { last = null; }, get triangles() { let t = 0; for (const k of kinds.values()) t += k.n * k.mesh.geometry.index.count / 3; return t; }, dispose() { for (const k of kinds.values()) k.mesh.dispose(); } };
}
export { rough };
