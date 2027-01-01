import * as THREE from "three";

// Carved pumpkins, every one of them cut to the same face: his. They are the
// Hollow Man's own head, taken off his shoulders, each with a candle in it that
// can be lit and blown out alone.
const TOP = 2.02;   // where his head sits on his neck
export function pumpkinShape(models, level) {
  const whole = models.geometry("hollow", level), info = models.of("hollow"), mine = new Set(["head", "jaw"].map((n) => info.bones.findIndex(([b]) => b === n))), J = whole.attributes.skinIndex, W = whole.attributes.skinWeight, I = whole.index.array, faces = [], place = new Map(), from = [];
  const his = (v) => { let w = 0; for (let k = 0; k < 4; k++) if (mine.has(J.getComponent(v, k))) w += W.getComponent(v, k); return w > .75; };
  for (let t = 0; t < I.length; t += 3) if (his(I[t]) && his(I[t + 1]) && his(I[t + 2])) for (let k = 0; k < 3; k++) { const v = I[t + k]; if (!place.has(v)) { place.set(v, from.length); from.push(v); } faces.push(place.get(v)); }
  const g = new THREE.BufferGeometry(); for (const name of ["position", "normal", "uv", "shade"]) { const a = whole.attributes[name]; if (!a) continue; const out = new Float32Array(from.length * a.itemSize); from.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(v, k); }); g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize)); }
  g.setIndex(faces); g.computeBoundingSphere(); return g;
}

export function createLanterns({ models, material, desk }) {
  const shapes = {}, rows = []; const shape = (l) => shapes[l] ??= pumpkinShape(models, l), E = new THREE.Euler(0, 0, 0, "YXZ"), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), O = new THREE.Vector3();
  return {
    // A row of them in a set: each is [x, y, z, size, turn, tilt], `near(x, z)` says which are worth their full shape.
    row(group, list, { level = 0, lamp = 0, reach = 9, near = (x, z) => Math.hypot(x, z) < 4.6 } = {}) {
      const items = list.map(([x, y, z, size = 1, turn = 0, tilt = 0], i) => ({ x, y, z, size, turn, tilt, seed: (i * .618 + size) % 1, level, now: 0, lamp: null })), meshes = [];
      for (const l of ["near", "far"]) {
        const mine = items.filter((p) => (near(p.x, p.z) ? "near" : "far") === l); if (!mine.length) continue; const base = shape(l), g = new THREE.BufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); const e = new THREE.InstancedBufferAttribute(new Float32Array(mine.length), 1); e.setUsage(THREE.DynamicDrawUsage); g.setAttribute("ember", e);
        const m = new THREE.InstancedMesh(g, material, mine.length); m.frustumCulled = false; m.name = `pumpkins ${l}`; mine.forEach((p, i) => { p.mesh = m; p.i = i; pose(p); }); group.add(m); meshes.push(m);
      }
      if (lamp) for (const p of items) p.lamp = desk.lamp({ group, at: [p.x + Math.sin(p.turn) * .24 * p.size, p.y + .22 * p.size, p.z + Math.cos(p.turn) * .24 * p.size], colour: [lamp, lamp * .42, lamp * .1], level: 0, reach });
      function pose(p) { E.set(p.tilt, p.turn, 0); Q.setFromEuler(E); const s = p.size * 1.18; S.set(s * (1 + .1 * Math.sin(p.seed * 40)), s * (1 + .12 * Math.sin(p.seed * 77 + 1)), s * (1 + .1 * Math.sin(p.seed * 40))); O.set(0, -TOP * S.y, -.06 * S.z).applyQuaternion(Q); M.compose(P.set(p.x, p.y, p.z).add(O), Q, S); p.mesh.setMatrixAt(p.i, M); p.mesh.instanceMatrix.needsUpdate = true; }
      const row = { items, meshes, pose, set(v) { for (const p of items) p.level = v; }, tick(time) { for (const p of items) { const f = .84 + .16 * Math.sin(time * 5.3 + p.seed * 60) * Math.sin(time * 3.1 + p.seed * 31); p.now += (p.level - p.now) * .35; const v = Math.max(0, p.now * f), a = p.mesh.geometry.attributes.ember; if (Math.abs(a.array[p.i] - v) > .004) { a.array[p.i] = v; a.needsUpdate = true; } if (p.lamp) p.lamp.level = v; } }, dispose() { for (const m of meshes) { m.geometry.dispose(); m.dispose(); } } };
      rows.push([group, row]); return row;
    },
    tick(time) { for (const [group, row] of rows) if (group.visible) row.tick(time); },
    dispose() { for (const [, r] of rows) r.dispose(); for (const g of Object.values(shapes)) g.dispose(); },
  };
}
