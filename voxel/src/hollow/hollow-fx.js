import * as THREE from "three";
import { nightMaterial } from "../ride/ride-night.js";

// Surfaces only the Hollow House has: water standing in a cellar, and a board that answers.
export const water = (night) => nightMaterial(night, null, { name: "water", shaded: true, casts: false, rough: [0, .05], paint: /* glsl */`
  { vec2 p = vAt.xz; float a = texture(uNoise, vec3(p * .22 + uTime * .008, .2)).r, b = texture(uNoise, vec3(p.yx * .31 - uTime * .011, .7)).r; N = normalize(vec3((a - .5) * .16 + .012 * sin(p.x * 9. + uTime * 1.1), 1., (b - .5) * .16 + .012 * cos(p.y * 8. - uTime * .9))); body = mix(vec3(.0040, .0052, .0044), vec3(.016, .015, .011), smoothstep(.55, .8, a)); F0 = vec3(.03); }`, extra: "{ float glance = pow(1. - max(dot(N, V), 0.), 4.); sum += (uSky * 2.4 + uAirColour * .6) * mix(.03, .8, glance); }" });

// The alphabet in two arcs, the figures under it, a sun and a moon with a word each, and good-bye. Ours, not anybody's: moths in the corners, and the moon is a pumpkin.
export const ALPHABET = Object.freeze((() => { const at = {}; "ABCDEFGHIJKLM".split("").forEach((c, i) => { const a = (i - 6) / 6 * .92; at[c] = [Math.sin(a) * .245, .012 - Math.cos(a) * .118 + .045]; }); "NOPQRSTUVWXYZ".split("").forEach((c, i) => { const a = (i - 6) / 6 * .92; at[c] = [Math.sin(a) * .245, .012 - Math.cos(a) * .118 + .108]; }); return at; })());
export function board(night) {
  if (typeof document === "undefined") return nightMaterial(night, null, { name: "board", alpha: "0." }); const w = 1024, h = 716, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), X = (v) => (v / .60 + .5) * w, Y = (v) => (v / .42 + .5) * h; const g = x.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * .62); g.addColorStop(0, "#b98a4e"); g.addColorStop(.7, "#8a5c2d"); g.addColorStop(1, "#3e2410"); x.fillStyle = g; x.fillRect(0, 0, w, h);
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; x.globalAlpha = .10; for (let i = 0; i < 260; i++) { x.strokeStyle = r() < .5 ? "#2a1508" : "#e0b070"; x.lineWidth = .6 + r() * 2; const y = r() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + (r() - .5) * 30, w * .6, y + (r() - .5) * 30, w, y + (r() - .5) * 20); x.stroke(); } x.globalAlpha = 1;
  x.strokeStyle = x.fillStyle = "#1a0c06"; x.lineWidth = 7; x.strokeRect(22, 22, w - 44, h - 44); x.lineWidth = 2; x.strokeRect(36, 36, w - 72, h - 72); x.textAlign = "center"; x.textBaseline = "middle"; const font = (px, b = 700) => { x.font = `${b} ${px}px "Playfair Display", Didot, "Bodoni MT", Georgia, serif`; };
  font(74); for (const [l, [a, b]] of Object.entries(ALPHABET)) { x.save(); x.translate(X(a), Y(b)); x.rotate(Math.asin(a / .245) * .72); x.fillText(l, 0, 0); x.restore(); } font(50); "1234567890".split("").forEach((n, i) => x.fillText(n, X((i - 4.5) * .034), Y(.128))); font(56); x.fillText("YES", X(-.205), Y(-.165)); x.fillText("NO", X(.205), Y(-.165)); font(46); x.fillText("GOOD BYE", w / 2, Y(.176));
  const moth = (a, b, k) => { x.save(); x.translate(a, b); x.scale(k, Math.abs(k)); x.beginPath(); x.ellipse(0, 0, 4, 20, 0, 0, 7); x.fill(); for (const q of [-1, 1]) { x.beginPath(); x.moveTo(0, -8); x.bezierCurveTo(q * 22, -40, q * 58, -30, q * 52, -6); x.bezierCurveTo(q * 44, 10, q * 14, 6, 0, 0); x.fill(); x.beginPath(); x.moveTo(0, 2); x.bezierCurveTo(q * 24, 4, q * 40, 22, q * 26, 34); x.bezierCurveTo(q * 12, 36, q * 4, 18, 0, 8); x.fill(); } x.restore(); }; for (const a of [92, w - 92]) moth(a, h - 86, 1); x.beginPath(); x.ellipse(w / 2, Y(-.165), 40, 32, 0, 0, 7); x.lineWidth = 4; x.stroke(); for (const q of [-24, -9, 9, 24]) { x.beginPath(); x.ellipse(w / 2, Y(-.165), Math.abs(q), 32, 0, q < 0 ? Math.PI / 2 : -Math.PI / 2, q < 0 ? Math.PI * 1.5 : Math.PI / 2); x.lineWidth = 2; x.stroke(); }
  x.globalCompositeOperation = "multiply"; for (let i = 0; i < 40; i++) { x.globalAlpha = .10 + r() * .16; x.fillStyle = "#5a3416"; x.beginPath(); x.ellipse(r() * w, r() * h, 10 + r() * 90, 6 + r() * 40, r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return nightMaterial(night, { map: { value: t }, relief: { value: flatRelief() } }, { name: "board", shaded: true, casts: false, bump: 0, rough: [0, .34] });
}
let flat = null; const flatRelief = () => { if (!flat) { flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); flat.needsUpdate = true; } return flat; };

// Glass you can see through: hardly there in front of you, and bright along its edges.
// (`shine`: how much of your torch it throws back, which can be changed)
export const glass = (night, { tint = 0x9fc4b4, least = .05, shine = { value: .07 } } = {}) => nightMaterial(night, null, { name: "glass", uniforms: { uShine: shine }, pars: "uniform float uShine;\n", shaded: true, both: true, casts: false, tint, rough: [0, .06], alpha: `clamp(${least.toFixed(3)} + .62 * pow(1. - abs(dot(N, V)), 2.6) + dot(sum, vec3(.33)) * .9, 0., 1.)`, paint: "body *= .16; F0 = vec3(uShine);" });

// Light lying on something: it adds to what is there, and is no more than that. The kit's tone is its colour, its shade how much of it there is where.
export const pool = (level = { value: 1 }) => { const m = new THREE.ShaderMaterial({ name: "pool of light", glslVersion: THREE.GLSL3, uniforms: { uLevel: level }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: "in vec4 shade; out vec3 vPool; void main() { vPool = shade.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "in vec3 vPool; uniform float uLevel; layout(location = 0) out highp vec4 pc_out; void main() { pc_out = vec4(vPool * uLevel, 1.); }" }); m.level = level; return m; };

// The same, and it does not keep still: a patch of nu by nv, where `at(u, v)` says; `lay((u, v) => …)` how much light there is at every place on it just now.
export function glimmer(nu, nv, at, { colour = [1, .60, .28], name = "a little light" } = {}) {
  const P = [], C = new Float32Array((nu + 1) * (nv + 1) * 4), I = [], g = new THREE.BufferGeometry(), level = { value: 1 }; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...at(i / nu, j / nv)); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const shade = new THREE.BufferAttribute(C, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("shade", shade); g.setIndex(I); const mesh = new THREE.Mesh(g, pool(level)); mesh.name = name; mesh.frustumCulled = false; mesh.userData.casts = false; mesh.visible = false;
  return { mesh, level, lay(much) { for (let j = 0, o = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, o += 4) { const v = much(i / nu, j / nv); C[o] = colour[0] * v; C[o + 1] = colour[1] * v; C[o + 2] = colour[2] * v; C[o + 3] = 1; } shade.needsUpdate = true; return this; }, dispose() { g.dispose(); mesh.material.dispose(); } };
}

// Cloth that is not still: a sheet of nu by nv whose shape is given anew whenever it changes. `lay(shape)` takes (u, v) → [x, y, z]; `shade(u, v)` says how dark it is in its folds.
export function cloth(material, nu, nv, { tone = [1, 1, 1], shade = null, per = .5, wide = 1, long = 1, name = "cloth" } = {}) {
  const n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 4), F = new Uint16Array(nu * nv * 6), g = new THREE.BufferGeometry(); let f = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const o = j * (nu + 1) + i, d = shade ? shade(i / nu, j / nv) : 1; U[o * 2] = i / nu * wide * per; U[o * 2 + 1] = j / nv * long * per; C.set([tone[0] * d, tone[1] * d, tone[2] * d, d], o * 4); if (i < nu && j < nv) { const a = o, b = o + nu + 1; F.set([a, b, a + 1, a + 1, b, b + 1], f); f += 6; } }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2)); g.setAttribute("shade", new THREE.BufferAttribute(C, 4)); g.setIndex(new THREE.BufferAttribute(F, 1));
  const mesh = new THREE.Mesh(g, material); mesh.name = name; mesh.frustumCulled = false; const at = (i, j) => (j * (nu + 1) + i) * 3;
  return { mesh, positions: P, lay(shape) {
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = shape(i / nu, j / nv), o = at(i, j); P[o] = p[0]; P[o + 1] = p[1]; P[o + 2] = p[2]; }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = at(Math.max(0, i - 1), j), b = at(Math.min(nu, i + 1), j), c = at(i, Math.max(0, j - 1)), d = at(i, Math.min(nv, j + 1)), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = Math.hypot(x, y, z) || 1, o = at(i, j); N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; return this;
  } };
}

// What somebody is like through a sheet. Their shape as seen from the front is taken down once, a grid of how far each place stands out; and then cloth is drawn tight over it, which
// touches only where it must and goes straight from there to the next. `box` [x0, x1, y0, y1] is what is taken of them, `base` how far back the sheet hangs, and `frame` turns them first.
// `high(x, y)` tells how far the sheet is pushed out, x and y from the middle of the box; `open` lets the cloth be sucked into a mouth.
export function relief(geometry, { box, base = 0, frame = null, cells = 52, margin = .7, slack = 1 } = {}) {
  const [x0, x1, y0, y1] = box, wide = (x1 - x0) * (1 + margin * 2), tall = (y1 - y0) * (1 + margin * 2), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, step = Math.max(wide, tall) / cells, nx = Math.ceil(wide / step) + 1, ny = Math.ceil(tall / step) + 1, P = geometry.attributes.position, I = geometry.index, H = new Float32Array(nx * ny), v = new THREE.Vector3(), Q = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (frame) v.applyMatrix4(frame); Q[i * 3] = v.x; Q[i * 3 + 1] = v.y; Q[i * 3 + 2] = v.z - base; }
  for (let t = 0; t < I.count; t += 3) {
    const a = I.getX(t) * 3, b = I.getX(t + 1) * 3, c = I.getX(t + 2) * 3; if (Math.min(Q[a], Q[b], Q[c]) < x0 || Math.max(Q[a], Q[b], Q[c]) > x1 || Math.min(Q[a + 1], Q[b + 1], Q[c + 1]) < y0 || Math.max(Q[a + 1], Q[b + 1], Q[c + 1]) > y1) continue;
    const X = (k) => (Q[k] - cx) / step + (nx - 1) / 2, Y = (k) => (Q[k + 1] - cy) / step + (ny - 1) / 2, ax = X(a), ay = Y(a), bx = X(b), by = Y(b), ux = X(c), uy = Y(c), area = (bx - ax) * (uy - ay) - (by - ay) * (ux - ax);
    for (const k of [a, b, c]) { const i = Math.round(X(k)), j = Math.round(Y(k)); H[j * nx + i] = Math.max(H[j * nx + i], Q[k + 2]); } if (Math.abs(area) < 1e-6) continue;
    for (let j = Math.ceil(Math.min(ay, by, uy)); j <= Math.max(ay, by, uy); j++) for (let i = Math.ceil(Math.min(ax, bx, ux)); i <= Math.max(ax, bx, ux); i++) { const p = ((bx - i) * (uy - j) - (by - j) * (ux - i)) / area, q = ((ux - i) * (ay - j) - (uy - j) * (ax - i)) / area, r = 1 - p - q; if (p < -.001 || q < -.001 || r < -.001) continue; H[j * nx + i] = Math.max(H[j * nx + i], p * Q[a + 2] + q * Q[b + 2] + r * Q[c + 2]); }
  }
  // drawn tight: nowhere lower than what is under it, and everywhere else half way between its neighbours
  const G = H.slice(); for (let n = 0; n < 220; n++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = j * nx + i, flat = (G[o - 1] + G[o + 1] + G[o - nx] + G[o + nx]) / 4; G[o] = Math.max(H[o] * slack, G[o] + 1.5 * (flat - G[o])); }
  return { nx, ny, step, grid: G, wide, tall, high(x, y) { const a = x / step + (nx - 1) / 2, b = y / step + (ny - 1) / 2; if (a < 0 || b < 0 || a >= nx - 1 || b >= ny - 1) return 0; const i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j, o = j * nx + i; return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + nx] * (1 - p) + G[o + nx + 1] * p) * q; } };
}
