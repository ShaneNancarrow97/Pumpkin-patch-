import * as THREE from "three";
import { createKit } from "./ride-kit.js";
import { dangling, caged, soil, span } from "./ride-carpentry.js";
import { lettering } from "./ride-fx.js";
import { nightMaterial } from "./ride-night.js";
import { rough } from "./ride-lane.js";
import { createBore, findWall, section, sizeAt, FROM, TO, ROUND, FOOT, SPRING } from "./ride-bore.js";
import { createDens, scatterDens } from "./ride-dens.js";
import { createWrapped, husk } from "./ride-spider.js";

// The spider tunnel as it is built: a brick culvert under a hill, holes all over
// its wall with a collar of silk to each, a chamber where the crown goes up into a
// shaft and the moon comes down it, and what they have hung up there for later.
//
// The kit's x is metres to the side of the lane and its -z metres along it (the
// set winds, see ride-stage.js); the wall and the holes are laid out in the world.
const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

// ---- the wall: brick, but for the holes in it, and the silk they have spun out over it -----------------------
const THREADS = /* glsl */`
// Threads side by side along y, 'many' of them to a unit of x and each of them 'thick' of the way to the next. 'cover' is how many of them there are here; where it runs out they end, one by one. Far off they melt into an even veil.
float threads(vec2 at, float many, float thick, float seed, float cover) {
  float x = (at.x + (texture(uNoise, vec3(at.x * .9, at.y * .13, seed)).r - .5) * .07 * at.y) * many, w = fwidth(at.x * many), id = floor(x), own = fract(sin(id * 12.9898 + seed * 78.233) * 43758.5453), off = abs(fract(x) - .5 + (own - .5) * .5 * (1. - thick)) * 2.;
  float one = clamp((thick - off) / max(w * 2., .06) + .5, 0., 1.) * smoothstep(own * .92, own * .92 + .10, cover); return mix(one, cover * min(1., thick * 1.25), smoothstep(.35, .9, w));
}
`, CELL = .045;
// The silk itself is drawn beforehand (tools/hayride/silk.py). Round a hole the picture of its net is rolled up, so that its cells grow evenly on the way out: so many times round a hole of that size, and out to so many of its radii. A hole's `code` is that number times four, which of the four nets it has, and how far round it is turned.
const rounds = (R) => R < .2 ? 1 : R < .5 ? 2 : 3, spread = (R) => Math.exp(PI / 2 / rounds(R)), code = (d) => rounds(d.R) * 4 + (d.R < .1 ? 2 : 0) + d.i % 2 + (d.i * .381966) % 1 * .998;
// Where the lines they lie in wait at leave the net, in the picture of it: how far round, and how far out.
const FANS = [11, 13, 7, 6], fan = (row, i) => [((i + .5 + .34 * Math.sin(i * 2.4 + row * 1.7)) / FANS[row]) % 1, .52 + .16 * Math.sin(i * 1.7 + row * 2.3)];
const MASONRY = /* glsl */`
uniform sampler2D uHoles, uDens, uSilk; uniform vec3 uField; float spun, under; vec3 ax, ay, shed;
// One hole: nothing inside it, and round it its net; and the shade that the net throws on the brick, for it does not lie flat on it.
void collar(int i) {
  if (i < 0) return; vec4 c = texelFetch(uDens, ivec2(i, 0), 0), m = texelFetch(uDens, ivec2(i, 1), 0); vec3 n = m.xyz, o = vAt - c.xyz; o -= n * dot(o, n); float d = length(o); if (d < c.w) discard;
  float code = floor(m.w), round = floor(code * .25), row = code - round * 4., k = round / 6.28318, v = log(d / c.w) * k; if (v > .249) return;
  vec3 t = normalize(cross(n, vec3(.03, 1., .02))), b = cross(t, n); mat2x3 tb = mat2x3(t, b); vec2 p = o * tb, px = ax * tb, py = ay * tb, q = p + shed * tb; float over = k / (d * d), e = length(q);
  vec2 gx = vec2(p.x * px.y - p.y * px.x, dot(p, px)) * over, gy = vec2(p.x * py.y - p.y * py.x, dot(p, py)) * over; float full = (1. - smoothstep(.225, .249, v));
  float one = textureGrad(uSilk, vec2(atan(p.y, p.x) * k + fract(m.w), row * .25 + v), gx, gy).r; spun = max(spun, min(1., one * 2.1 + (1. - smoothstep(1., 1.16, d / c.w)) * .30) * full);
  if (e > c.w) under = max(under, textureGrad(uSilk, vec2(atan(q.y, q.x) * k + fract(m.w), row * .25 + min(.249, log(e / c.w) * k)), gx, gy).r * full);
}`, BRICKWORK = /* glsl */`
  vec2 wall = vShade.xy; body = max(mix(vec3(dot(texel.rgb, vec3(.3, .6, .1))), texel.rgb, 1.22), 0.) * vec3(1.08, .87, .80) * vShade.z; dark = vShade.w; spun = under = 0.; ax = dFdx(vAt); ay = dFdy(vAt);
  // the light comes from the crown, more or less, and from your hand
  { vec3 up = normalize(vN), l = normalize(normalize(uTorchAt - vAt) * .8 + vec3(0., .8, 0.) + up * .5); shed = (l - up * dot(l, up)) * .009 / max(.3, dot(l, up)); }
  { vec2 two = texelFetch(uHoles, ivec2((wall - uField.xy) * uField.z), 0).rg * 255.; collar(int(two.x + .5) - 1); collar(int(two.y + .5) - 1); }
  // where the hill has been coming through, and where nobody has swept since
  float damp = smoothstep(.47, .62, texture(uNoise, vec3(wall.x * .31, wall.y * .045, .8)).r); body *= mix(vec3(1.), vec3(.42, .46, .44), damp); rough = mix(rough, rough * .55, damp);
  float old = smoothstep(.40, .66, texture(uNoise, vec3(wall * .085, .3)).r); { vec2 a = wall * .82 + .13, b = vec2(wall.x * .8 + wall.y * .6, wall.y * .8 - wall.x * .6) * 1.27; float drift = max(texture(uSilk, a).g * (.55 + .9 * old), texture(uSilk, b).g * old * 1.2); spun = max(spun, drift); }
  body *= 1. - .62 * min(1., under * 1.5) * (1. - spun);
  { float glint = texture(uNoise, vec3(wall * 9., .6)).r - .5; body = mix(body, vec3(.52, .515, .485) * (.62 + .7 * spun), spun); rough = mix(rough, .36, spun); F0 = mix(F0, vec3(.07), spun); N = normalize(mix(N, normalize(vN) + vec3(glint, glint * .6, -glint) * 1.1, spun * .85)); }`;
// The net where it stands off the brick, and the tube that it turns into: vShade is how light it is there, how far down the hole in its radius (or, less than nothing, how far out from its rim), and the hole's code.
const LINING = /* glsl */`
  float run = vShade.y, code = floor(vShade.z), round = floor(code * .25), row = code - round * 4., k = round / 6.28318, out1 = max(0., -run), v = run < 0. ? log(1. + out1) * k : min(.236, run * .16);
  float s = texture(uSilk, vec2(vUv.x * round + fract(vShade.z) + .41, (row < 1.5 ? 1. - row : 5. - row) * .25 + v)).r; if (run < 0. && s * (1. - smoothstep(.40, .62, out1)) < .26) discard;
  body = vec3(.54, .535, .505) * vShade.x * (run < 0. ? .45 + .8 * s : .05 + 1.5 * s); dark = 1.; rough = .40; F0 = vec3(.05) * smoothstep(.02, .30, vShade.x);`;

// Which two holes are nearest every bit of the wall, and where each of them is.
function chart(list) {
  const w = Math.ceil((TO - FROM) / CELL) + 2, h = Math.ceil(ROUND / CELL) + 2, data = new Uint8Array(w * h * 2), best = new Float32Array(w * h).fill(9), next = new Float32Array(w * h).fill(9);
  for (const d of list) { const far = d.R * (spread(d.R) - 1) + CELL, i0 = Math.max(0, Math.floor((d.s - far * 1.9 - FROM) / CELL)), i1 = Math.min(w - 1, Math.ceil((d.s + far * 1.9 - FROM) / CELL)), j0 = Math.max(0, Math.floor((d.a - far * 1.2) / CELL)), j1 = Math.min(h - 1, Math.ceil((d.a + far * 1.2) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const l = d.near(FROM + (i + .5) * CELL, (j + .5) * CELL) - d.R; if (l > far) continue; const o = j * w + i; if (l < best[o]) { next[o] = best[o]; data[o * 2 + 1] = data[o * 2]; best[o] = l; data[o * 2] = d.i + 1; } else if (l < next[o]) { next[o] = l; data[o * 2 + 1] = d.i + 1; } } }
  const holes = new THREE.DataTexture(data, w, h, THREE.RGFormat, THREE.UnsignedByteType); holes.magFilter = holes.minFilter = THREE.NearestFilter; holes.unpackAlignment = 1; holes.needsUpdate = true;
  const n = list.length, D = new Float32Array(n * 2 * 4); for (const d of list) { D.set([d.c.x, d.c.y, d.c.z, d.R], d.i * 4); D.set([d.n.x, d.n.y, d.n.z, code(d)], (n + d.i) * 4); } const dens = new THREE.DataTexture(D, n, 2, THREE.RGBAFormat, THREE.FloatType); dens.magFilter = dens.minFilter = THREE.NearestFilter; dens.needsUpdate = true; return { holes, dens };
}

// A mesh from bare lists, in the world: put into the set's own space, and left where it is when the set is bent to the lane.
function laid(group, material, { P, N, U, C, F }, name, casts = true) {
  const back = group.matrixWorld.clone().invert(), turn = new THREE.Matrix3().setFromMatrix4(back), v = V(), n = P.length / 3; for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(back); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; if (N) { v.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(turn); N[i] = v.x; N[i + 1] = v.y; N[i + 2] = v.z; } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(n < 65536 ? new THREE.BufferAttribute(new Uint16Array(F), 1) : new THREE.BufferAttribute(new Uint32Array(F), 1)); if (N) g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N), 3)); else g.computeVertexNormals(); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(U), 2)); g.setAttribute("shade", new THREE.BufferAttribute(new Float32Array(C), 4)); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, material); m.name = name; m.userData.casts = casts; m.userData.placed = true; group.add(m); return m;
}

function wall(bore, list) {
  const P = [], N = [], U = [], C = [], F = [], nu = 150, nv = 72, p = V(), n = V(), brick = .80;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const s = lerp(FROM, TO, i / nu), a = ROUND * j / nv; bore.point(s, a, 0, p, n); P.push(p.x, p.y, p.z); bore.facing(s, a, n); N.push(n.x, n.y, n.z); U.push(s * brick, a * brick);
    // it is darker towards the floor and in the crown, and nobody sees far into either end
    const y = a < ROUND / 2 ? a : ROUND - a, low = .45 + .55 * smooth(.0, .9, y); C.push(s, a, .92 + .16 * rough(s * 1.3, a * 1.3), low);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; F.push(a, b, a + 1, a + 1, b, b + 1); } return { P, N, U, C, F };
}

// The holes themselves: a funnel of silk that stands proud of the brick, and a tube that goes back into the dark; and the lines that run out from them.
// [out from the middle in the hole's radius, up from the brick in the same, how light it is]
const LIP = [[1.62, .006, .62], [1.38, .055, .66], [1.18, .085, .70], [1.04, .072, .70], [.965, .030, .48], [.94, -.05, .28], [.925, -.16, .15], [.90, -.38, .06], [.84, -.9, .010], [.66, -2.0, 0], [0, -2.4, 0]], OUTER = 4;
// A place on the wall itself, `q` radii from the middle of a hole: the wall is not flat, and the bigger ones feel it.
function rimAt(bore, d, t, b, c, s, q, out) {
  const R = d.R * q, along = bore.ahead(d.s), e = .03, p = V(), up = bore.point(d.s, d.a + e).sub(bore.point(d.s, d.a - e, 0, p)).normalize(), m = bore.scale(d.s, d.a), w = V().addScaledVector(t, c * R).addScaledVector(b, s * R); let ds = w.dot(along) / m[0], da = w.dot(up) / m[1];
  for (let i = 0; i < 3; i++) { bore.point(d.s + ds, clamp(d.a + da, 0, ROUND), 0, out); p.copy(out).sub(d.c); const x = c * R - p.dot(t), y = s * R - p.dot(b); w.set(0, 0, 0).addScaledVector(t, x).addScaledVector(b, y); ds += w.dot(along) / m[0]; da += w.dot(up) / m[1]; } return out;
}
function linings(bore, list, r) {
  const P = [], N = [], U = [], C = [], F = [], t = V(), b = V(), p = V(), q = V(), n = V();
  for (const d of list) {
    if (d.empty) continue; const sides = d.R > .2 ? 32 : d.R > .09 ? 22 : 14, first = P.length / 3, own = code(d); t.crossVectors(d.n, V(.03, 1, .02)).normalize(); b.crossVectors(t, d.n); const wob = [r() * TAU, r() * TAU, .04 + .035 * r()];
    LIP.forEach(([k, h, tone], i) => { for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, c = Math.cos(a), s = Math.sin(a), wave = 1 + wob[2] * (Math.sin(a * 2 + wob[0]) + .6 * Math.sin(a * 5 + wob[1])) * (i > OUTER ? 1 : .3), up = h * (i > 0 && i < OUTER ? 1 + .5 * Math.sin(a * 3 + wob[1]) : 1); q.copy(t).multiplyScalar(c).addScaledVector(b, s); if (i < OUTER) { rimAt(bore, d, t, b, c, s, k * wave, p); p.addScaledVector(d.n, up * d.R + (i ? .004 : .001)); } else p.copy(d.c).addScaledVector(q, d.R * k * wave).addScaledVector(d.n, up * d.R); P.push(p.x, p.y, p.z);
      const [ka, ha] = LIP[Math.max(0, i - 1)], [kb, hb] = LIP[Math.min(LIP.length - 1, i + 1)], dr = kb - ka, dh = hb - ha, l = Math.hypot(dr, dh) || 1; n.copy(q).multiplyScalar(dh / l).addScaledVector(d.n, -dr / l).normalize(); if (i < OUTER) n.copy(d.n); N.push(n.x, n.y, n.z); U.push(j / sides, 0); C.push(tone, i < OUTER ? 1 - k : .03 - h, own, 1); } });
    for (let i = 0; i + 1 < LIP.length; i++) for (let j = 0; j < sides; j++) { const o = first + i * (sides + 1) + j, e = o + sides + 1; F.push(o, e, o + 1, o + 1, e, e + 1); }
  } return { P, N, U, C, F };
}
// Where a net gathers itself, a line leaves it: straight, taut, clear of the brick, and tied down a long way off. Whatever touches one of them has been felt.
function lines(bore, list, r) {
  const P = [], N = [], U = [], C = [], F = [], t = V(), b = V(), p = V(), q = V(), w = V(), eye = V(), across = V(), foot = V(), way = V();
  // a ribbon turned to whoever is coming down the tunnel, through these places, so wide and so light
  const thread = (at, wide, tone, s) => { const first = P.length / 3, own = r() * 9; let run = 0; bore.inner(s - 1.7, 0, 2.2, eye); at.forEach((a, k) => { if (k) run += a.distanceTo(at[k - 1]); way.copy(at[Math.min(at.length - 1, k + 1)]).sub(at[Math.max(0, k - 1)]).normalize(); w.copy(eye).sub(a).normalize(); across.crossVectors(way, w).normalize().multiplyScalar(wide * (k === at.length - 1 ? .5 : 1)); for (const e of [-1, 1]) { P.push(a.x + across.x * e, a.y + across.y * e, a.z + across.z * e); N.push(w.x, w.y, w.z); U.push(run, own); C.push(tone, tone * .985, tone * .93, 1); } if (k) { const o = first + k * 2; F.push(o - 2, o - 1, o, o - 1, o + 1, o); } }); };
  // nothing can be tied to a hole
  const open = (at) => list.some((d) => d.c.distanceToSquared(at) < (d.R * 1.12) ** 2);
  for (const d of list) {
    t.crossVectors(d.n, V(.03, 1, .02)).normalize(); b.crossVectors(t, d.n); const own = code(d), row = Math.floor(own) % 4, turns = rounds(d.R), small = d.R < .1, on = (angle, out, up, to) => { rimAt(bore, d, t, b, Math.cos(angle), Math.sin(angle), out, to); return to.addScaledVector(d.n, up); };
    for (let j = 0; j < turns; j++) for (let i = 0; i < FANS[row]; i++) {
      const [x, y] = fan(row, i); if (r() < (small ? .34 : .10)) continue; const angle = (x + j - own % 1) / turns * TAU, from = Math.exp(y * PI / 2 / turns), wide = .0006 + .0005 * r() + .0006 * Math.min(1, d.R / .4), tone = .42 + .34 * r(), lean = angle + (r() - .5) * .10; let to = from + (.13 + 2.1 * Math.min(.42, d.R)) * (.5 + 1.1 * r() ** 1.5) / d.R, held = false;
      for (let k = 0; k < 6 && !held; k++, to = lerp(from, to, .82)) { on(lean, to, .002, q); held = !open(q); } if (!held) continue; on(angle, from, .010, p); const at = [];
      // between the two it goes as straight as the wall lets it
      for (let k = 0; k <= 4; k++) { const u = k / 4, a = V().lerpVectors(p, q, u); if (k > 0 && k < 4) { on(lerp(angle, lean, u), lerp(from, to, u), 0, foot); const clear = w.copy(a).sub(foot).dot(d.n); if (clear < .004) a.addScaledVector(d.n, .004 - clear); } at.push(a); } thread(at, wide, tone, d.s);
      // tied down by a few of its own, and to the next one here and there
      const tie = (u, turn, out, thin) => { const a = V().lerpVectors(at[Math.floor(u * 3.99)], at[Math.floor(u * 3.99) + 1], u * 3.99 % 1), e = on(lean + turn, out, .001, V()); if (!open(e)) thread([a, a.clone().lerp(e, .5), e], wide * thin, tone * .8, d.s); };
      for (let k = small ? 1 : 0; k < 2; k++) tie(.80 + .16 * r(), (r() - .5) * .8 / to, to * (1 + .10 * r()), .65); if (r() < .22) tie(.3 + .4 * r(), (r() < .5 ? -1 : 1) * (.2 + .3 * r()), to * (.8 + .4 * r()), .7);
    }
    // and loose ends of the net, that have come away from it
    for (let i = 0, many = Math.round(d.empty ? 90 : 5 + 80 * d.R); i < many; i++) { const a = r() * TAU, o = 1.02 + .7 * r() * r(), a1 = a + (r() - .5) * 1.0, o1 = Math.max(1, o + (r() - .3) * .5), h = .006 + .04 * r() * r() + .05 * d.R; thread([on(a, o, .002, V()), on(lerp(a, a1, .33), lerp(o, o1, .33), h, V()), on(lerp(a, a1, .66), lerp(o, o1, .66), h, V()), on(a1, o1, .002, V())], .0006 + .0006 * r(), .40 + .3 * r(), d.s); }
  } return { P, N, U, C, F };
}

export function culvert(shop) {
  const { night, group, desk, wardrobe, models, lane, place, stage } = shop, k = createKit({ seed: 41 }), r = k.r, bore = createBore(lane, place.at), list = scatterDens(bore), toned = (c, v) => c.map((x) => x * v);
  const metre = [1, 1]; for (const d of list) { const [ms, ma] = bore.scale(d.s, d.a, metre), P = V(); const big = d.R > .3; d.near = big ? (s, a) => bore.point(s, a, 0, P).distanceTo(d.c) : (s, a) => Math.hypot((s - d.s) * ms, (a - d.a) * ma); }
  // the wall, its holes, and what is spun round them
  const { holes, dens: where } = chart(list), silk = { uSilk: stage.pictures.surface("silk").relief }, SPUN = `${THREADS}uniform sampler2D uSilk;`;
  const brick = wardrobe.own("tunnel wall", () => { const m = nightMaterial(night, stage.pictures.surface("brick"), { name: "tunnel wall", shaded: true, wet: .62, bump: 1.25, rough: [1, .04], casts: false, uniforms: { ...silk, uHoles: { value: holes }, uDens: { value: where }, uField: { value: V(FROM, 0, 1 / CELL) } }, pars: MASONRY, paint: BRICKWORK }); m.side = THREE.DoubleSide; m.userData.owned = { dispose() { holes.dispose(); where.dispose(); } }; return m; });
  const lining = wardrobe.own("den", () => nightMaterial(night, null, { name: "den", shaded: true, both: true, uniforms: silk, pars: "uniform sampler2D uSilk;", paint: LINING })), taut = wardrobe.own("lines", () => { const m = nightMaterial(night, null, { name: "lines", shaded: true, rough: [0, .30], casts: false, paint: "body *= .42 + 1.5 * smoothstep(.40, .66, texture(uNoise, vec3(vUv.x * 1.9, vUv.y, .4)).r); F0 = vec3(.10);" }); m.side = THREE.DoubleSide; return m; });
  laid(group, brick, wall(bore, list), "tunnel wall", false); laid(group, lining, linings(bore, list, r), "dens", false); laid(group, taut, lines(bore, list, r), "lines", false);

  // the hill it goes under, and a face of old brick at either end of it
  k.sheet("ground", 46, 26, (u, v) => { const s = lerp(FROM + .06, TO - .06, u), side = v * 2 - 1, wide = side < 0 ? 6.2 : lerp(6.0, 4.1, Math.exp(-(((s - 7) / 3.4) ** 2))), x = side * wide, t = Math.abs(side), high = sizeAt(s)[2] + .62; return [x, high * Math.max(0, 1 - t ** 2.3) ** .75 + .26 * rough(x * .8 + 3, s * .8) * (1 - t ** 4) - .12 * t, -s]; }, { ...soil(.05, 1, .5), flip: true });
  for (const [s, out] of [[FROM, 1], [TO, -1]]) {
    const z = -s, cut = {}, edge = (u) => { const a = PI * (1 - u), q = 1 - .9 * Math.max(0, .06 - Math.min(u, 1 - u)) / .06; return [5.9 * Math.cos(a), Math.max(-.2, 5.0 * Math.sin(a) ** .72 * q + .035 * Math.sin(u * 47) + .03 * Math.sin(u * 19 + 1))]; };
    k.sheet("brick", 64, 9, (u, v) => { section(s, ROUND * u, cut); const [ex, ey] = edge(u), w = v ** 1.15; return [lerp(cut.x, ex, w), lerp(cut.y, ey, w), z + out * (.10 + .05 * rough(u * 30, v * 6))]; }, { flip: out < 0, tone: .92, per: .80, shade: (u, v) => .62 + .5 * v });
    // a ring of long stones round the mouth, and a course of them along the top
    for (let i = 0; i < 25; i++) { const a = FOOT + (ROUND - 2 * FOOT) * (i + .5) / 25; section(s, a, cut); const roll = Math.atan2(-cut.nx, -cut.ny) * -1, deep = i % 2 ? .40 : .30; k.board("slab", cut.x - cut.nx * (deep / 2 - .03), cut.y - cut.ny * (deep / 2 - .03), z + out * .12, .27, deep, .46, { roll, tone: .62 + .3 * r(), worn: .03, loose: 2.4, along: 1 }); }
    for (const side of [-1, 1]) for (let y = -.05, i = 0; y < SPRING; y += .27, i++) { const w = i % 2 ? .46 : .32; section(s, side < 0 ? .1 : ROUND - .1, cut); k.board("slab", cut.x + side * (w / 2 - .02), y + .13, z + out * .12, w, .25, .46, { tone: .6 + .3 * r(), worn: .03, loose: 2.2 }); }
    for (let i = 1; i < 26; i++) { const [x, y] = edge(i / 26), [x1, y1] = edge((i + .5) / 26), [x0, y0] = edge((i - .5) / 26); if (y > .5) k.board("slab", x, y + .04, z + out * .14, Math.hypot(x1 - x0, y1 - y0) * 1.04, .15, .5, { roll: Math.atan2(y1 - y0, x1 - x0), tone: .55 + .3 * r(), worn: .03, loose: 2.5 }); }
    dangling(k, 60, () => { const u = span(k, .16, .84), [x, y] = edge(u); return [x, y + .1, z + out * (.34 + .1 * r())]; }, { long: [.25, 1.3], r: .012, tone: .5 });
    // the mouth has a collar of its own. It was never a tunnel that they got into
    for (const [m, long, tone] of [[0, 1.5, 1.1], [1, .85, 1.3]]) k.sheet("mouth silk", 90, 5, (u, v) => { section(s, ROUND * (.015 + .97 * u), cut); const w = v * long * (.55 + .75 * Math.abs(rough(u * 23 + m * 7 + s, 2))); return [cut.x - cut.nx * (w - .05), cut.y - cut.ny * (w - .05), z + out * (.36 + .03 * m - .10 * v + .05 * Math.sin(v * PI))]; }, { fit: (u, v) => [u * 9.2, v], shade: () => tone });
    k.sheet("mouth silk", 90, 4, (u, v) => { section(s, ROUND * (.015 + .97 * u), cut); return [cut.x + cut.nx * (.02 + .10 * Math.sin(u * 37) * v), cut.y + cut.ny * (.02 + .10 * Math.sin(u * 37) * v), z + out * (.36 - .9 * v)]; }, { fit: (u, v) => [u * 9.2, v], shade: () => 1.2 });
  }
  wardrobe.own("mouth silk", () => nightMaterial(night, null, { name: "mouth silk", torched: .5, both: true, thin: true, shaded: true, rough: [0, .5], casts: false, alpha: "veil", uniforms: silk, pars: SPUN, paint: /* glsl */`
    float veil; { float m = 1. - smoothstep(0., .45 + .9 * smoothstep(.36, .64, texture(uNoise, vec3(vUv.x * .13, .4, .5)).r), vUv.y), one = texture(uSilk, vec2(vUv.x, vUv.y * 1.15) * .92).b * 1.5 * smoothstep(.02, .55, m), two = threads(vec2(vUv.x + vUv.y * .10, vUv.y), 58., .24, .8, m), three = threads(vec2(vUv.x - vUv.y * .16, vUv.y), 19., .10, .5, m * .9 + .08), felt = m * m * m * m * (.18 + .62 * smoothstep(.40, .62, texture(uNoise, vec3(vUv.x * 1.1, vUv.y * .9, .35)).r)); veil = clamp(max(max(one * .85, two * .5), max(three * .8, felt)) * (1. - smoothstep(.82, 1., vUv.y)), 0., .92); if (veil < .015) discard; body = vec3(.50, .495, .465) * vShade.rgb * (.45 + .6 * max(one, max(two, three))); dark = .9; }` }));

  // the shaft: up through the hill, for the water, a long time ago
  const shaft = list.find((d) => d.id === "shaft"), topped = 1.75, ring = (u, up, R) => { const a = u * TAU, p = V(shaft.c.x + Math.cos(a) * R, shaft.c.y + up, shaft.c.z + Math.sin(a) * R); return p; };
  { const P = [], U = [], C = [], F = [], nu = 40, rows = [0, .1, .35, .7, 1.1, 1.5, topped], T = V().crossVectors(shaft.n, V(.03, 1, .02)).normalize(), B = V().crossVectors(T, shaft.n), foot = V(), w = V(); rows.forEach((up, j) => { for (let i = 0; i <= nu; i++) { const u = i / nu, p = ring(u, up, shaft.R * (1.0 + .02 * rough(u * 20, up * 3))); w.copy(p).sub(shaft.c); const c = w.dot(T), s = w.dot(B), l = Math.hypot(c, s); rimAt(bore, shaft, T, B, c / l, s / l, 1.0, foot); if (j < 3) p.lerp(foot.setY(foot.y + .012), 1 - j / 3); P.push(p.x, p.y, p.z); U.push(u * TAU * shaft.R * .8, up * .8); C.push(.8, .8, .8, .6); } }); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; F.push(a, a + 1, b, a + 1, b + 1, b); } const m = laid(group, wardrobe.own("shaft wall", () => { const w = nightMaterial(night, stage.pictures.surface("brick"), { name: "shaft wall", shaded: true, both: true, wet: .8, rough: [.95, 0] }); return w; }), { P, N: null, U, C, F }, "shaft"); m.geometry.computeVertexNormals(); }

  // lamps down the crown of it, on a wire that sags
  const lamps = [[-8.1, -.5], [-4.9, .45], [-1.75, -.42], [4.85, .5], [8.2, -.42]].map(([s, x], i) => { const y = section(s, ROUND / 2, {}).y - .03, level = { value: 0 }; wardrobe.glow(`culvert${i}`, { level, still: true }); caged(k, x, y - .03, -s, { glass: `glow culvert${i}`, light: toned([1, .70, .34], 13), size: 1.1 }); return desk.lamp({ group, at: [x, y - .34, -s], colour: toned([1, .64, .28], 3.0), flick: "tube", reach: 16, shine: level }); });
  const wire = [[-9.5, .2], [-8.1, -.5], [-4.9, .45], [-1.75, -.42], [.6, 1.2], [3.4, 1.25], [4.85, .5], [8.2, -.42], [9.3, .1]]; for (let i = 0; i + 1 < wire.length; i++) { const [s0, x0] = wire[i], [s1, x1] = wire[i + 1]; k.tube("rust", Array.from({ length: 9 }, (_, j) => { const t = j / 8, s = lerp(s0, s1, t), x = lerp(x0, x1, t); sizeAt(s, SZ); const W = (SZ[0] + SZ[1]) / 2, c = (SZ[1] - SZ[0]) / 2, y = SPRING + (SZ[2] - SPRING) * Math.sqrt(Math.max(.05, 1 - ((x - c) / W) ** 2)); return [x, y - .05 - .10 * Math.sin(PI * t), -s]; }), .006, { sides: 5, tone: .3, caps: false }); }
  // sheets and rags of it, over your head; none so low that it would hide what is coming
  for (const [s, x, long] of [[-9.0, .6, .9], [-7.4, -.7, .7], [-6.3, .5, .6], [-3.4, -.6, .7], [-2.5, .7, .55], [1.3, .85, 1.1], [1.25, -1.0, 1.0], [2.2, .95, 1.3], [3.1, -.9, 1.2], [3.2, .75, 1.0], [5.9, -.4, .8], [7.2, .5, .6], [8.9, -.6, .8]]) { sizeAt(s, SZ); const y = SPRING + (SZ[2] - SPRING) * .93, turn = r() * PI, w = .5 + .5 * r(), cx = Math.cos(turn), cz = Math.sin(turn); const f = r() * 9; for (const [q, thin, more] of [[-1, .62, 1], [1, .30, 1.5], [.2, .16, 2.0]]) k.sheet("mouth silk", 7, 12, (u, v) => { const o = (u - .5) * w * thin * (1 - .86 * v ** .8), wave = v * long * .11; return [x + cx * o + q * cz * .10 + wave * Math.sin(v * 5 + f + q), y + .03 - v * long * more * .8, -s + cz * o - q * cx * .10 + wave * Math.sin(v * 4 + 1 + f)]; }, { fit: (u, v) => [f + q + u * w * thin, .22 + v * .76], shade: (u, v) => .62 - .2 * v }); }
  // and drawn across the corners of it, from the wall to the crown
  for (const [at, side, y, w] of [[-8.6, -1, 2.0, 1.3], [-5.2, 1, 2.1, 1.2], [-3.0, -1, 2.1, 1.3], [4.2, 1, 2.9, 1.7], [6.3, -1, 2.1, 1.2]]) { sizeAt(at, SZ); const reach = side < 0 ? SZ[0] : SZ[1], f = r() * 9; k.sheet("mouth silk", 9, 9, (u, v) => { const o = (u - .5) * w * (1 - .35 * Math.sin(v * PI)), up = lerp(y, SZ[2] - .06, v), h = Math.sqrt(Math.max(.02, 1 - clamp((lerp(y, SZ[2] - .1, .06 + .8 * v ** .8) - SPRING) / (SZ[2] - SPRING)) ** 2)); return [side * lerp(reach * h, reach * .30, v) , up - .16 * Math.sin(v * PI), -at + o + .1 * Math.sin(v * 3 + f)]; }, { fit: (u, v) => [f + u * w, .12 + .42 * Math.sin(v * PI)], shade: () => 1.05 }); }

  // the larder: they hang by the heels, and the rest of the silk hangs with them
  const cocoon = wardrobe.own("cocoon", () => nightMaterial(night, stage.pictures.surface("cocoon"), { name: "cocoon", shaded: true, both: true, tint: .52, rough: [.7, .1], bump: 1.2, paint: "dark = 1.;" }));
  const hung = [[4.62, -1.92, 3.36, .95, 1.1], [5.32, -1.62, 3.06, .84, .4], [4.35, 1.92, 3.2, .92, -1.9], [-5.6, -1.52, 2.66, .8, .9]].map(([s, x, y, z, turn], i) => { const m = new THREE.Mesh(models.geometry("cocoon", i === 3 ? "far" : "near"), cocoon); m.name = "kept"; m.position.set(x, y, -s); m.rotation.set(.03 * i, turn, .02, "YXZ"); m.scale.setScalar(z); group.add(m); k.tube("linen", [[x, y + .75, -s], [x + .01, y + .3, -s], [x, y - .04, -s]], .010, { sides: 5, tone: .8 }); return m; });
  // and small ones of their own, long dead, dried up in the silk with their legs folded under them
  const dry = wardrobe.own("husk", () => nightMaterial(night, null, { name: "husk", shaded: true, both: true, rough: [0, .7], casts: false, paint: "body = vShade.rgb * vec3(.115, .078, .046) * (.7 + .8 * texture(uNoise, vec3(vUv * 3., .5)).r); dark = 1.; F0 = vec3(.03);" })), gone = husk(models), cut = {};
  for (const [s, side, y, size, off, low, turn] of [[-6.45, 1, 2.42, .30, .07, .16, 1], [-7.3, 1, 1.86, .22, .05, .10, 4], [-3.2, -1, 2.35, .30, .08, .22, 2], [.12, 1, 2.62, .27, .09, .20, 5], [1.12, 1, 2.16, .22, .06, .12, 0], [.38, -1, 2.52, .30, .08, .18, 3], [1.62, -1, 2.02, .24, .06, .10, 1.5], [4.05, -1, 2.35, .34, .10, .26, 2.6]]) {
    section(s, findWall(s, side, y), cut); const x = cut.x + cut.nx * off, h = cut.y + cut.ny * off, m = new THREE.Mesh(gone, dry); m.name = "husk"; m.position.set(x, h, -s); m.rotation.set(PI + .5 * Math.sin(turn * 3), turn, .4 * Math.cos(turn * 5), "YXZ"); m.scale.setScalar(size); m.userData.casts = false; group.add(m);
    section(s + .03, findWall(s + .03, side, y + low), cut); k.tube("linen", [[cut.x, cut.y, -s - .03], [x, h + .02, -s]], .0011, { sides: 3, tone: .9, caps: false }); section(s - .10, findWall(s - .10, side, y + low * .55), cut); k.tube("linen", [[cut.x, cut.y, -s + .10], [x, h + .01, -s]], .0008, { sides: 3, tone: .8, caps: false });
  }
  const wrapped = createWrapped({ models, material: cocoon }), hook = { s: 1.72, x: -1.78, y: 3.60 }; stage.wood.add(wrapped.mesh); k.tube("linen", [[hook.x, hook.y + .8, -hook.s], [hook.x, hook.y + .3, -hook.s], [hook.x, hook.y - .02, -hook.s]], .011, { sides: 5, tone: .8 });

  // what has been left on the way in: a warning, a hat, somebody's bones
  wardrobe.own("sign threads", () => lettering(night, [["DO NOT TOUCH", 1], ["THE THREADS", 1]], { w: 640, h: 320, colour: "#1a0805", worn: .3, seed: 14, font: "'Trebuchet MS', 'Segoe Print', cursive" }));
  k.at({ x: 2.72, z: -FROM + 1.0, turn: -.22 }, () => { k.board("beam", 0, .9, 0, .11, 2.0, .09, { tone: .55, along: 1, roll: .04 }); k.board("planks", .02, 1.62, .07, 1.16, .30, .03, { tone: .8, roll: .04 }); k.board("planks", 0, 1.32, .07, 1.10, .28, .03, { tone: .72, roll: .02 }); k.sheet("sign threads", 1, 1, (u, v) => [-.55 + 1.1 * u, 1.18 + v * .58 + .035 * u, .096], { fit: (u, v) => [u, v] }); });
  const hat = new THREE.Mesh(models.geometry("hat", "near"), wardrobe.scan("hat")); hat.name = "somebody's hat"; hat.position.set(1.45, .10, 4.4); hat.rotation.set(.3, 1, .2); group.add(hat);
  for (let i = 0; i < 26; i++) { const s = span(k, FROM + 1, TO - 1), side = r() < .5 ? -1 : 1; sizeAt(s, SZ); const x = side * ((side < 0 ? SZ[0] : SZ[1]) - span(k, .06, .3)), a = r() * TAU, l = span(k, .05, .17); k.tube("linen", [[x - Math.cos(a) * l, .07, -s - Math.sin(a) * l], [x, .06 + .01 * r(), -s], [x + Math.cos(a) * l, .07, -s + Math.sin(a) * l]], (t) => .008 + .009 * Math.abs(t * 2 - 1) ** 3, { sides: 6, tone: [.72, .68, .55] }); }

  group.add(k.build(shop.of, { name: "culvert" }));
  // the moon comes down the shaft, and is the light with the shadows for as long as you are in there
  const drop = group.worldToLocal(shaft.c.clone()), moon = desk.beam({ group, at: V(drop.x - .55, drop.y + 6.2, drop.z + .75), look: V(drop.x + .14, 0, drop.z - .32), colour: toned([.46, .64, 1], 400), wide: 9.4, soft: .35, shadow: true, reach: 30 }); moon.at = V(drop.x - .55, drop.y + 6.2, drop.z + .75);
  const glow = desk.lamp({ group, at: drop.clone().add(V(0, -2.6, 0)), colour: toned([.30, .44, .80], 1.5), reach: 15 }), back = desk.beam({ group, at: [.1, 2.9, -TO - 3.4], look: [0, 1.6, -4], colour: toned([.40, .55, .85], 26), wide: 32, soft: .8 });

  // the web that stops you: across the bore, and it gives before it breaks
  const web = net(night, wardrobe, bore, 7.25, silk); group.add(web.mesh); const inverse = group.matrixWorld.clone().invert(); web.lay(inverse);
  const bodies = crowd(models, wardrobe.figure("spider"), wardrobe.own("glints", () => nightMaterial(night, null, { name: "glints", shaded: false, casts: false, alpha: "1.", blending: THREE.AdditiveBlending, paint: GLINT, extra: GLINTS }))); stage.wood.add(bodies.group); const dens = createDens({ bore, legs: stage.legs, list, bodies: bodies.put, eyes: bodies.look });
  return { bore, dens, bodies, lamps, moon, glow, back, web, wrapped, hook, hung, shaft, triangles: k.triangles };
}
const SZ = [0, 0, 0];

// What there is to see of one that keeps to its hole: the two green bars of its jaws, and its eyes, if there is a light on them. In radii of the hole, its back upwards.
const GLINT = /* glsl */`vec2 p = (vUv * 2. - 1.) * .62; body = F0 = vec3(0.);`, GLINTS = /* glsl */`
  { float own = vShade.b, skew = sin(own * 40.) * .10, side = abs(p.x + skew * p.y), out1 = .148 - .10 * p.y, off = abs(side - out1), tall = .40 + .05 * sin(own * 17. + sign(p.x)), bar = (1. - smoothstep(.022, .074, off)) * (1. - smoothstep(-.05, .09, p.y)) * smoothstep(-tall - .08, -tall + .10, p.y) * (1. - .55 * (1. - smoothstep(0., .018, off - .008))) * (.90 + .10 * sin(p.y * 170. + side * 20.)), spark = 0.;
    for (int i = 0; i < 3; i++) spark += (1. - smoothstep(.004, .036 - .008 * float(i), length(vec2(side, p.y) - vec2(i == 0 ? .050 : i == 1 ? .160 : .248, i == 0 ? .292 : i == 1 ? .272 : .300)))) * (1. - .28 * float(i)) * (p.x > 0. ? 1. : .72);
    vec3 to = uTorchAt - vAt; float d = length(to); to /= d; vec3 thrown = uTorchColour * (beam(dot(-to, uTorchAim)) + .010) * pow(max(dot(to, V), 0.), 12.) / (1. + d * d * .10);
    sum = bar * mix(vec3(.40, .95, .05), vec3(.04, .80, .22), smoothstep(-.36, .02, p.y)) * (vShade.r * .040 + vShade.g * thrown * .060) + spark * vec3(.55, .95, .80) * vShade.g * thrown * .085; if (sum.g < .0006) discard; }`;
// All the bodies there are behind the legs: as many as can be seen at once, in two drawings; and what glints in the holes where there is nobody out.
function crowd(models, material, glints) {
  const group = new THREE.Group(), tone = new THREE.Color(), each = (g, material, most, name) => { const m = new THREE.InstancedMesh(g, material, most); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.name = name; m.userData.casts = false; m.setColorAt(0, tone.setScalar(1)); group.add(m); return { m, most, n: 0 }; };
  const levels = [["near", 5], ["far", 95]].map(([level, most]) => each(models.geometry("spider", level), material, most, `bodies ${level}`)), eyes = each(new THREE.PlaneGeometry(1.24, 1.24), glints, 170, "glints"), all = [...levels, eyes], one = (l, M) => { l.m.setMatrixAt(l.n, M); l.m.setColorAt(l.n, tone); l.n++; };
  return {
    group, begin() { for (const l of all) l.n = 0; },
    put(M, close, light) { let l = levels[close ? 0 : 1]; if (l.n >= l.most) l = levels[1]; if (l.n < l.most) { tone.setScalar(Math.max(.02, light)); one(l, M); } },
    look(M, own, thrown, i) { if (eyes.n < eyes.most) { tone.setRGB(own, thrown, i * .381966 % 1); one(eyes, M); } },
    end() { for (const l of all) { l.m.count = l.n; l.m.visible = l.n > 0; if (l.n) { l.m.instanceMatrix.needsUpdate = true; l.m.instanceColor.needsUpdate = true; } } },
    dispose() { eyes.m.geometry.dispose(); for (const l of all) l.m.dispose(); },
  };
}

// What has been spun from wall to wall at `s`: every thread runs to the middle, where it is thick. push(v): how far the tractor has leant into it, in metres; tear(v): 0 whole, 1 nothing left.
const NET = /* glsl */`uniform float uTorn; uniform sampler2D uSilk;`, NETTING = /* glsl */`
  float net; { vec2 p = vUv * 2. - 1. - vec2(.03, -.16); float r = length(p), a = atan(p.y, p.x) / 6.28318 + .5, n = texture(uNoise, vec3(p * .24, .3)).r, spoke = threads(vec2(a + .012 * r, r), 96., .20, .3, .92 - .25 * r), fine = max(threads(vec2(a - .02 * r, r), 420., .42, .6, .72 - .35 * r) * .7, max(texture(uSilk, p * 1.15 + .2).b, texture(uSilk, p.yx * .8).g) * 2.0), far = max(threads(vec2(p.x * .5 + p.y * .11, p.y * .3), 23., .07, .9, .5), max(threads(vec2(p.y * .5 - p.x * .21, p.x * .3), 19., .07, .15, .45), threads(vec2(p.x * .38 - p.y * .42, p.x * .2), 15., .06, .45, .5))), sheet = smoothstep(.47, .68, n) * .5 * (1. - smoothstep(.2, 1.3, r)) * (.55 + .9 * texture(uNoise, vec3(p * 1.7, .12)).r), knot = (1. - smoothstep(.02, .30, r)) * .7;
  float rip = texture(uNoise, vec3(p * .42, .71)).r * .9 + r * .22 + .12 * sin(a * 44.); if (rip < uTorn * 1.35) discard; net = clamp(max(max(spoke * .85, fine * .42), max(far * .8, max(sheet, knot))), 0., .92); if (net < .02) discard; body = vec3(.56, .555, .52) * (.55 + .5 * max(spoke, far)); }`;
function net(night, wardrobe, bore, s, silk) {
  const n = 26, P = new Float32Array((n + 1) * (n + 1) * 3), rest = [], g = new THREE.BufferGeometry(), U = [], N = [], C = [], F = [], way = bore.ahead(s), p = V(), size = sizeAt(s), torn = { value: 0 };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / n, y = lerp(.10, size[2] - .02, v), k = Math.sqrt(Math.max(.02, 1 - clamp((y - SPRING) / (size[2] - SPRING)) ** 2)), x = lerp(-size[0] * k, size[1] * k, u); bore.inner(s, x, y, p); rest.push(p.clone()); U.push(u, v); N.push(-way.x, 0, -way.z); C.push(1, 1, 1, 1); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; F.push(a, a + 1, b, a + 1, b + 1, b); } g.setAttribute("position", new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("shade", new THREE.Float32BufferAttribute(C, 4)); g.setIndex(F);
  const mesh = new THREE.Mesh(g, wardrobe.own("net", () => nightMaterial(night, null, { name: "net", torched: .5, both: true, thin: true, rough: [0, .5], casts: false, alpha: "net", uniforms: { ...silk, uTorn: torn }, pars: THREADS + NET, paint: NETTING, extra: "sum *= 1.1;" }))); mesh.name = "what stops you"; mesh.frustumCulled = false; mesh.userData.casts = false; mesh.userData.placed = true; let back = null, was = "";
  const api = { mesh, s, lay(inverse) { back = inverse; api.push(0); }, tear(v) { torn.value = v; mesh.visible = v < .99; }, push(v, shake = 0, T = 0) { const key = v.toFixed(3); if (key === was && !shake) return; was = shake ? "" : key; for (let i = 0; i < rest.length; i++) { const u = U[i * 2] * 2 - 1, w = U[i * 2 + 1] * 2 - .62, e = Math.exp(-(u * u * 1.5 + w * w * 1.5)); p.copy(rest[i]).addScaledVector(way, v * e + shake * .045 * Math.sin(T * 43 + u * 5 + w * 3) * (1 - u * u)); p.applyMatrix4(back); P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; } g.attributes.position.needsUpdate = true; } };
  return api;
}
