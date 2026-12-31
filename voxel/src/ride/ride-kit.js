import * as THREE from "three";

// A joiner's kit for whatever the hayride has made of boards, iron and cloth.
// Nothing leaves it square: every edge is worn round, every board has its own
// place in the grain and sits a hair out of true. One mesh a material comes out.
//
// Colours are light, not picture values: `tone` multiplies the surface's own.
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const V = (x, y, z) => new THREE.Vector3(x, y, z), toneOf = (t, own) => { const k = own ?? 1; return Array.isArray(t) ? t.map((v) => v * k) : [(t ?? 1) * k, (t ?? 1) * k, (t ?? 1) * k]; };
// How much of a surface's picture covers a metre, and which way its grain runs: boards are cut one from each plank of theirs.
const GRAIN = { planks: { per: .72, planks: 9, first: .057 }, beam: { per: 1.5 }, rust: { per: 1.6 }, paint: { per: .8 }, straw: { per: 1.5 }, sack: { per: 2.6 }, linen: { per: 2.2 }, denim: { per: 2.2 }, knit: { per: 3.4 }, bark: { per: 1.1 }, earth: { per: .55 }, mud: { per: .5 }, stone: { per: .42 }, slab: { per: .62 }, boards: { per: 1, planks: 6, first: .115 }, iron: { per: .6 }, litter: { per: .7 }, corn: { per: 1.5 },
  // and what the Hollow House is finished in
  damask: { per: .8333 }, carpet: { per: 1 }, walnut: { per: .95, planks: 6, first: 0 }, floor: { per: .55 }, chequer: { per: .78 }, grime: { per: .9 }, tiles: { per: 1.05 }, plaster: { per: .5 }, velvet: { per: 1.2 }, brass: { per: 1.6 }, wax: { per: 3 }, marble: { per: .9 }, brick: { per: .5 }, scrap: { per: .8333 }, enamel: { per: .7 }, pane: { per: 1 }, canvas: { per: 3 }, lath: { per: 2.6 } };

export function createKit({ seed = 9 } = {}) {
  const parts = new Map(), r = dice(seed), stack = [new THREE.Matrix4()], n3 = new THREE.Matrix3(), p = V(), q = V();
  const part = (m) => { if (!parts.has(m)) parts.set(m, { P: [], N: [], U: [], C: [], F: [] }); return parts.get(m); };
  const top = () => stack[stack.length - 1], grain = (m) => GRAIN[m] ?? GRAIN[m.replace(/^within /, "")] ?? { per: 1 };   // the same wood, where no lamp gets at it (hollow/hollow-servants.js)
  function put(m, points, normals, uvs, faces, tone = 1, dark = 1, shades = null) {
    const o = part(m), first = o.P.length / 3, M = top(); n3.getNormalMatrix(M); const flip = M.determinant() < 0, t = toneOf(tone);
    for (let i = 0; i < points.length; i++) { p.copy(points[i]).applyMatrix4(M); q.copy(normals[i]).applyMatrix3(n3).normalize(); o.P.push(p.x, p.y, p.z); o.N.push(q.x, q.y, q.z); o.U.push(uvs[i][0], uvs[i][1]); const s = shades ? shades[i] : 1; o.C.push(t[0] * s, t[1] * s, t[2] * s, dark); }
    for (let i = 0; i < faces.length; i += 3) flip ? o.F.push(first + faces[i], first + faces[i + 2], first + faces[i + 1]) : o.F.push(first + faces[i], first + faces[i + 1], first + faces[i + 2]);
  }
  const kit = {
    r, parts,
    // Everything drawn inside `draw` is moved, turned and sized first.
    at({ x = 0, y = 0, z = 0, turn = 0, lean = 0, roll = 0, size = 1 } = {}, draw) {
      const e = new THREE.Euler(lean, turn, roll, "YXZ"), s = Array.isArray(size) ? V(...size) : V(size, size, size); stack.push(new THREE.Matrix4().multiplyMatrices(top(), new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(e), s))); draw(kit); stack.pop(); return kit;
    },
    // A board, its middle at (x, y, z); its grain runs along its longest side.
    board(m, x, y, z, w, h, d, { turn = 0, lean = 0, roll = 0, worn = .008, tone = 1, dark = 1, loose = 1, along = null } = {}) {
      const size = [w, h, d], long = along ?? size.indexOf(Math.max(...size)), [a, b] = [0, 1, 2].filter((k) => k !== long).sort((i, j) => size[j] - size[i]), g = grain(m), k = g.per, half = size.map((s) => s / 2), e = Math.min(worn, ...half.map((v) => v * .45));
      const jog = () => (r() - .5) * loose, cut = g.planks ? Math.floor(r() * g.planks) : 0, u0 = g.planks ? g.first + cut / g.planks + .008 : r(), v0 = r(), wide = g.planks ? Math.min(size[a] * k, 1 / g.planks - .016) : size[a] * k, own = .8 + r() * .36, flip = r() < .5;
      const P = [], N = [], U = [], F = [], id = (sx, sy, sz, axis) => ((sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0)) * 3 + axis;
      for (let c = 0; c < 8; c++) for (let axis = 0; axis < 3; axis++) {
        const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1], at = s.map((v, i) => v * (half[i] - (i === axis ? 0 : e))), n = [0, 0, 0]; n[axis] = s[axis]; P.push(V(...at)); N.push(V(...n));
        let across = at[a] / size[a] + .5, v = at[long] * k; if (axis === b || axis === long) across = at[a] / size[a] + .5; if (axis === a) across = s[a] > 0 ? 1 - (at[b] + half[b]) / size[a] * .5 : (at[b] + half[b]) / size[a] * .5; if (axis === long) v += s[long] * at[b] * k;
        U.push([u0 + (flip ? 1 - across : across) * wide, v0 + v]);
      }
      const quad = (i, j, l, o) => { const x1 = P[j].clone().sub(P[i]), x2 = P[l].clone().sub(P[i]), nn = N[i].clone().add(N[j]).add(N[l]); x1.cross(x2).dot(nn) > 0 ? F.push(i, j, l, i, l, o) : F.push(i, l, j, i, o, l); };
      for (let axis = 0; axis < 3; axis++) { const [i, j] = [0, 1, 2].filter((v) => v !== axis); for (const s of [-1, 1]) { const c = (si, sj, ax = axis) => { const v = [0, 0, 0]; v[axis] = s; v[i] = si; v[j] = sj; return id(...v, ax); }; quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)); } for (const si of [-1, 1]) for (const sj of [-1, 1]) { const c = (t, ax) => { const v = [0, 0, 0]; v[axis] = t; v[i] = si; v[j] = sj; return id(...v, ax); }; quad(c(-1, i), c(1, i), c(1, j), c(-1, j)); } }
      for (let c = 0; c < 8; c++) { const [i, j, l] = [c * 3, c * 3 + 1, c * 3 + 2], x1 = P[j].clone().sub(P[i]), x2 = P[l].clone().sub(P[i]); x1.cross(x2).dot(N[i].clone().add(N[j]).add(N[l])) > 0 ? F.push(i, j, l) : F.push(i, l, j); }
      return kit.at({ x: x + jog() * .006, y: y + jog() * .005, z: z + jog() * .006, turn: turn + jog() * .012, lean: lean + jog() * .012, roll: roll + jog() * .012 }, () => put(m, P, N, U, F, toneOf(tone, own), dark));
    },
    // A pipe, rope or pole through these points.
    tube(m, points, radius, { sides = 8, tone = 1, dark = 1, caps = true, spin = 0 } = {}) {
      const pts = points.map((v) => v.isVector3 ? v : V(...v)), g = grain(m), rad = (i) => typeof radius === "function" ? radius(i / (pts.length - 1)) : Array.isArray(radius) ? radius[i] : radius, P = [], N = [], U = [], F = [], u0 = r(), v0 = r(); let side = null, run = 0;
      for (let i = 0; i < pts.length; i++) {
        const way = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); side = side ? side.addScaledVector(way, -side.dot(way)).normalize() : (Math.abs(way.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).cross(way).normalize(); const up = way.clone().cross(side), R = rad(i); if (i) run += pts[i].distanceTo(pts[i - 1]);
        for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2 + spin, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); P.push(pts[i].clone().addScaledVector(n, R)); N.push(n); U.push([u0 + k / sides * Math.max(.12, Math.PI * 2 * rad(0) * g.per), v0 + run * g.per]); }
        if (i) for (let k = 0; k < sides; k++) { const a = (i - 1) * (sides + 1) + k, b = a + sides + 1; F.push(a, a + 1, b, a + 1, b + 1, b); }
      }
      if (caps) for (const [i, s] of [[0, -1], [pts.length - 1, 1]]) { if (rad(i) < .002) continue; const way = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize().multiplyScalar(s), c = P.length; P.push(pts[i].clone()); N.push(way); U.push([u0, v0]); for (let k = 0; k <= sides; k++) { P.push(P[i * (sides + 1) + k].clone()); N.push(way); const a = k / sides * Math.PI * 2; U.push([u0 + Math.cos(a) * rad(i) * g.per, v0 + Math.sin(a) * rad(i) * g.per]); } for (let k = 0; k < sides; k++) s > 0 ? F.push(c, c + 1 + k, c + 2 + k) : F.push(c, c + 2 + k, c + 1 + k); }
      put(m, P, N, U, F, toneOf(tone, .9 + r() * .2), dark); return kit;
    },
    // Something turned on a lathe about the upright: `profile` is [radius, height] from bottom to top, seen from outside.
    turned(m, profile, { sides = 16, tone = 1, dark = 1, crisp = false } = {}) {
      const g = grain(m), P = [], N = [], U = [], F = [], u0 = r(), v0 = r(), slope = profile.map((q, i) => { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; }); let run = 0;
      const big = Math.max(...profile.map((q) => q[0])), rings = []; if (crisp) for (let i = 0; i + 1 < profile.length; i++) { const dx = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = Math.hypot(dx, dy) || 1; rings.push([profile[i], [dy / l, -dx / l], true], [profile[i + 1], [dy / l, -dx / l], false]); } else profile.forEach((q, i) => rings.push([q, slope[i], i > 0]));
      rings.forEach(([q, s], i) => { if (i) run += Math.hypot(q[0] - rings[i - 1][0][0], q[1] - rings[i - 1][0][1]); for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2; P.push(V(Math.cos(a) * q[0], q[1], Math.sin(a) * q[0])); N.push(V(Math.cos(a) * s[0], s[1], Math.sin(a) * s[0])); U.push([u0 + k / sides * Math.PI * 2 * big * g.per, v0 + run * g.per]); } });
      for (let i = 1; i < rings.length; i++) { if (crisp && i % 2 === 0) continue; for (let k = 0; k < sides; k++) { const a = (i - 1) * (sides + 1) + k, b = a + sides + 1; F.push(a, b, a + 1, a + 1, b, b + 1); } }
      put(m, P, N, U, F, toneOf(tone, .9 + r() * .2), dark); return kit;
    },
    // Any curved sheet: `shape(u, v)` gives its place for u and v from 0 to 1.
    sheet(m, nu, nv, shape, { tone = 1, dark = 1, per = null, flip = false, shade = null, fit = null } = {}) {
      const g = per ?? grain(m).per, P = [], N = [], U = [], F = [], S = [], u0 = r(), v0 = r(), W = [], e = 1e-3; let across = 0, down = 0;
      const mid = (a, b) => V(...shape(a, b)); { let a = mid(0, .5); for (let i = 1; i <= nu; i++) { const b = mid(i / nu, .5); across += a.distanceTo(b); a = b; } a = mid(.5, 0); for (let i = 1; i <= nv; i++) { const b = mid(.5, i / nv); down += a.distanceTo(b); a = b; } }
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, at = mid(u, v), du = mid(Math.min(1, u + e), v).sub(mid(Math.max(0, u - e), v)), dv = mid(u, Math.min(1, v + e)).sub(mid(u, Math.max(0, v - e))), n = du.cross(dv).normalize(); if (flip) n.negate(); if (!Number.isFinite(n.x) || n.lengthSq() < .5) n.set(0, 1, 0); P.push(at); N.push(n); U.push(fit ? fit(u, v) : [u0 + u * across * g, v0 + v * down * g]); S.push(shade ? shade(u, v) : 1); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; flip ? F.push(a, b, a + 1, a + 1, b, b + 1) : F.push(a, a + 1, b, a + 1, b + 1, b); }
      put(m, P, N, U, F, tone, dark, S); return kit;
    },
    // A bale: a lumpy block of straw, its two strings, and stalks standing out of it.
    bale(x, y, z, w, h, d, { turn = 0, roll = 0, lean = 0, tone = 1, stalks = 160, rope = true } = {}) {
      return kit.at({ x, y: y + h / 2, z, turn, roll, lean }, () => {
        const bump = (a, b, c) => .016 * Math.sin(a * 23 + c * 7) + .014 * Math.sin(b * 31 + a * 11) + .012 * Math.sin(c * 27 + b * 9 + a * 3), at = (x0, y0, z0) => { const l = 1 + bump(x0, y0, z0) * 2, tie = rope ? .035 * (Math.exp(-(((x0 / w - .24) / .035) ** 2)) + Math.exp(-(((x0 / w + .24) / .035) ** 2))) : 0; return [x0 * l, y0 * l * (1 - tie * 1.6), z0 * l * (1 - tie)]; };
        const face = (fn, nu, nv) => kit.sheet("straw", nu, nv, (u, v) => { const [a, b, c] = fn(u * 2 - 1, v * 2 - 1), k = .13, round = (q, s) => q * s / 2, f = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)), l = Math.hypot(...[a, b, c].map((q) => Math.max(0, Math.abs(q) - (1 - k)) / k)), shrink = l > 1 ? 1 / l : 1, pull = (q) => Math.sign(q) * (Math.abs(q) > 1 - k ? 1 - k + (Math.abs(q) - (1 - k)) * shrink : Math.abs(q)); return at(round(pull(a), w), round(pull(b), h), round(pull(c), d)); }, { tone: toneOf(tone, .85 + r() * .25), per: 2.9 });
        const n = 9; face((u, v) => [u, 1, -v], n, 5); face((u, v) => [u, -1, v], n, 5); face((u, v) => [u, v, 1], n, 5); face((u, v) => [-u, v, -1], n, 5); face((u, v) => [1, v, -u], 5, 5); face((u, v) => [-1, v, u], 5, 5);
        if (rope) for (const s of [-.24, .24]) kit.tube("sack", Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(q)) ** .8; return [s * w, q * k * h * .478, c * k * d * .483]; }), .006, { sides: 4, caps: false, tone: [.8, .5, .3] });
        kit.stalks(stalks * 2, () => { const f = Math.floor(r() * 5), a = (r() - .5), b = (r() - .5); return f < 2 ? [[a * w, h / 2 - .01, b * d], [0, 1, 0]] : f === 2 ? [[a * w, b * h, d / 2 - .01], [0, 0, 1]] : f === 3 ? [[a * w, b * h, -d / 2 + .01], [0, 0, -1]] : [[(r() < .5 ? -1 : 1) * (w / 2 - .01), b * h, a * d], [a > 0 ? 1 : -1, 0, 0]]; }, { tone });
      });
    },
    // Single stalks of straw: `spot()` gives where one is rooted and which way is out.
    stalks(count, spot, { long = [.05, .17], wide = .0016, tone = 1, lie = .8, m = "straw" } = {}) {
      for (let i = 0; i < count; i++) {
        const [at, out] = spot(), o = V(...out), side = V(r() - .5, r() - .5, r() - .5).normalize(), way = o.clone().multiplyScalar(1 - lie * r()).add(side.clone().multiplyScalar(lie)).normalize(); if (way.dot(o) < .04) way.addScaledVector(o, .12 - way.dot(o)).normalize();
        const l = long[0] + r() * (long[1] - long[0]), across = way.clone().cross(V(r() - .5, r() - .5, r() - .5)).normalize().multiplyScalar(wide), a = V(...at), b = a.clone().addScaledVector(way, l * .55), c = a.clone().addScaledVector(way, l).add(V(0, -l * .12 * r(), 0)), n = across.clone().cross(way).normalize(); if (n.dot(o) < 0) n.negate();
        const u = r(), v = .1 + r() * .6, P = [a.clone().sub(across), a.clone().add(across), b.clone().sub(across), b.clone().add(across), c]; put(m, P, P.map(() => n), [[u, v], [u + .01, v], [u, v + .1], [u + .01, v + .1], [u, v + .2]], n.dot(across.clone().cross(way)) > 0 ? [0, 1, 2, 1, 3, 2, 2, 3, 4] : [0, 2, 1, 1, 2, 3, 2, 4, 3], toneOf(tone, .8 + r() * .7));
      }
      return kit;
    },
    // A coach bolt's head.
    bolt(x, y, z, axis = "x", s = 1, size = .016) { const turn = axis === "x" ? { roll: -s * Math.PI / 2 } : axis === "z" ? { lean: s * Math.PI / 2 } : {}; return kit.at({ x, y, z, ...turn }, () => kit.turned("rust", [[size, 0], [size * .95, size * .35], [size * .55, size * .62], [0, size * .68]], { sides: 7, tone: .7 })); },
    // Any other shape: its points, the way each faces, its place in the picture, and the triangles.
    shape(m, points, normals, uvs, faces, { tone = 1, dark = 1, shades = null } = {}) { put(m, points, normals, uvs, faces, tone, dark, shades); return kit; },
    // One of the scans, by name, as part of the kit's own mesh.
    scan(m, geometry, { tone = 1, dark = 1 } = {}) {
      const P = geometry.attributes.position, N = geometry.attributes.normal, U = geometry.attributes.uv, I = geometry.index, a = [], b = [], c = [];
      for (let i = 0; i < P.count; i++) { a.push(V().fromBufferAttribute(P, i)); b.push(V().fromBufferAttribute(N, i)); c.push([U.getX(i), U.getY(i)]); } put(m, a, b, c, Array.from(I.array), tone, dark); return kit;
    },
    get triangles() { let t = 0; for (const o of parts.values()) t += o.F.length / 3; return t; },
    // One mesh a material: `materialOf(name)`.
    build(materialOf, { name = "kit", casts = true } = {}) {
      const group = new THREE.Group(); group.name = name;
      for (const [m, o] of parts) {
        const g = new THREE.BufferGeometry(), n = o.P.length / 3; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(o.P), 3)); g.setAttribute("normal", new THREE.BufferAttribute((() => { const a = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.round(o.N[i * 3 + k] * 127); return a; })(), 4, true));
        g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(o.U), 2)); g.setAttribute("shade", new THREE.BufferAttribute(new Float32Array(o.C), 4)); g.setIndex(n < 65536 ? new THREE.BufferAttribute(new Uint16Array(o.F), 1) : new THREE.BufferAttribute(new Uint32Array(o.F), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
        const mesh = new THREE.Mesh(g, materialOf(m)); mesh.name = `${name} ${m}`; mesh.userData.casts = casts; group.add(mesh);
      }
      return group;
    },
  };
  return kit;
}
