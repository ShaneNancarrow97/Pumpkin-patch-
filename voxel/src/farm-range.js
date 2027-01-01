// The same sculpted mountains as the village's (village-mountains.js), behind the farm's far shore. The shore is a picture
// that leans back to face the farm's camera, and runs round a drum for whoever walks the farm; the range is laid out once
// for each as a panorama: every point goes where it is seen from a spot in the valley. So it stays real geometry, sharp at
// any zoom, and shows only where the picture has open sky: its hills, houses and castle stand in front.
import * as THREE from "three";
import { MARK, SHORE } from "./content/far-shore.js";
import { rangeMoon, rangePicture, rangeSheets, RANGE_AIR, RANGE_FRAGMENT, RANGE_TONES } from "./village-mountains.js";

// The picture goes once round in three views of the high northern half, each from another spot, so no two are alike:
// where one looks from (the village's plan, x east and z north), and where on the picture its north lies.
const THIRD = SHORE.WIDE / 3;
export const RANGE_VIEWS = Object.freeze([{ x: 43, z: 95, at: 26.6 }, { x: -18, z: 92, at: 26.6 + THIRD }, { x: 112, z: 96, at: 26.6 - THIRD }]);
const EYE = 4, DEEP = 900, REACH = 14, SIDE = THIRD / REACH / 2, WIND = SHORE.WIDE / (Math.PI * 2), TURN = Math.PI * 2;
const wrap = (a) => a - TURN * Math.round(a / TURN), ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Every sector a view shows, laid on the picture: `flat` on the leaning canvas (x, y, a little nearer the
// closer it is), `round` on a drum of radius 1 about the eye, `shore` its place on the picture, `air` how far and how high.
export function layRange(sheets, shoreHigh) {
  const laid = [];
  for (const { x: X, z: Z, at } of RANGE_VIEWS) for (const sheet of sheets) {
    const { positions: p } = sheet, n = p.length / 3; let sx = 0, sz = 0;
    for (let i = 0; i < p.length; i += 3) { const x = p[i] - X, z = -p[i + 2] - Z, d = Math.hypot(x, z); sx += x / d; sz += z / d; }
    const mid = Math.atan2(sx, sz); if (Math.abs(mid) > SIDE + .8) continue;
    const flat = new Float32Array(n * 3), round = new Float32Array(n * 3), shore = new Float32Array(n * 2), air = new Float32Array(n * 2), from = at - SHORE.WIDE * Math.floor((at + mid * REACH - SHORE.X0) / SHORE.WIDE);
    for (let i = 0; i < n; i++) {
      const x = p[i * 3] - X, z = -p[i * 3 + 2] - Z, d = Math.hypot(x, z), turn = mid + wrap(Math.atan2(x, z) - mid), near = 1 - Math.min(1, d / DEEP);
      // To the sides the range lies lower: it is drawn a little taller there, and runs out behind the next view's.
      const cx = from + turn * REACH, up = (p[i * 3 + 1] - EYE) / d * REACH * (1 + .45 * ease(.45, 1.4, Math.abs(turn))) * (1 - ease(SIDE - .15, SIDE + .55, Math.abs(turn))), a = (cx - SHORE.JETTY) / WIND, r = .985 - .03 * near;
      flat.set([cx, shoreHigh + up, .05 + .4 * near], i * 3); round.set([Math.sin(a) * r, up / WIND * r, -Math.cos(a) * r], i * 3); shore.set([cx, shoreHigh + up], i * 2); air.set([d, Math.max(0, p[i * 3 + 1] - RANGE_AIR.rim)], i * 2);
    }
    laid.push({ sheet, flat, round, shore, air });
  }
  return laid;
}

// The range in the picture's own coarse pixels: only the lake ever shows these, upside down and rippled.
export function paintRange(laid, put, { width, height }) {
  const { U, X0 } = SHORE, seen = new Float32Array(width * height).fill(Infinity), rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255], tones = Object.fromEntries(Object.entries(RANGE_TONES).map(([k, v]) => [k, v.map(rgb)]));
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (const { sheet: { positions: p, index, slopes }, flat, air } of laid) for (let t = 0; t < slopes; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]], X = [a, b, c].map((i) => (flat[i * 3] - X0) * U), Yp = [a, b, c].map((i) => height - flat[i * 3 + 1] * U), area = (X[1] - X[0]) * (Yp[2] - Yp[0]) - (X[2] - X[0]) * (Yp[1] - Yp[0]); if (Math.abs(area) < 1e-6) continue;
    const u = [0, 1, 2].map((k) => p[b * 3 + k] - p[a * 3 + k]), v = [0, 1, 2].map((k) => p[c * 3 + k] - p[a * 3 + k]), nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], l = Math.hypot(nx, ny, nz) || 1, moon = rangeMoon(p[a * 3], -p[a * 3 + 2]);
    const light = (nx * moon[0] + ny * moon[1] - nz * -moon[2] * -1) / l, d = (air[a * 2] + air[b * 2] + air[c * 2]) / 3, high = (air[a * 2 + 1] + air[b * 2 + 1] + air[c * 2 + 1]) / 3, kind = tones[high > 32 && ny / l > .42 ? "snow" : "rock"];
    const clear = 1 - Math.exp(-((d / RANGE_AIR.reach) ** RANGE_AIR.power)), haze = clear + (1 - clear) * RANGE_AIR.mist * Math.exp(-high / RANGE_AIR.lift), tone = blend(kind[light > .5 ? 0 : light > .3 ? 1 : 2], blend(tones.haze[0], tones.haze[1], Math.exp(-high / RANGE_AIR.glow)), haze);
    for (let y = Math.max(0, Math.ceil(Math.min(...Yp) - .5)); y <= Math.min(height - 1, Math.floor(Math.max(...Yp) - .5)); y++) for (let x = Math.ceil(Math.min(...X) - .5); x <= Math.floor(Math.max(...X) - .5); x++) {
      const px = x + .5, py = y + .5, w1 = ((px - X[0]) * (Yp[2] - Yp[0]) - (X[2] - X[0]) * (py - Yp[0])) / area, w2 = ((X[1] - X[0]) * (py - Yp[0]) - (px - X[0]) * (Yp[1] - Yp[0])) / area; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
      const o = y * width + ((x % width) + width) % width, far = air[a * 2] * (1 - w1 - w2) + air[b * 2] * w1 + air[c * 2] * w2; if (far < seen[o]) { seen[o] = far; put(x, y, tone, MARK.peak); }
    }
  }
}

function rangeMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    name: "farm-range", fog: false, uniforms: { rangePaint: rangePicture, shoreMap: uniforms.map, shoreSize: uniforms.shoreSize },
    vertexShader: `attribute vec2 wear, air, shore; varying vec3 vAt, vWorld; varying vec2 vPlace, vWear, vShore;
void main() { vAt = vec3(0., air.y + ${RANGE_AIR.rim.toFixed(1)}, 0.); vWorld = vec3(air.x, 0., 0.); vPlace = uv; vWear = wear; vShore = (shore - vec2(${SHORE.X0.toFixed(1)}, 0.)) * ${SHORE.U.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: RANGE_FRAGMENT.replace("uniform float rangeScale;", "uniform sampler2D shoreMap; uniform vec2 shoreSize; varying vec2 vShore;").replace("void main() {", `void main() {
  // Open sky, a star, smoke or the painted range itself: there the real one stands. Anything else on the picture is nearer.
  float mark = texture2D(shoreMap, (floor(vShore) + .5) / shoreSize).a, smoke = step(.15, mark) * step(mark, .25); if (mark < .03 || mark > .4) discard;`)
      .replace("  #include <tonemapping_fragment>", "  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.3, .17, .42), smoke * .3);\n  #include <tonemapping_fragment>").replace("length(vWorld - cameraPosition) / rangeScale", "vWorld.x"),
  });
}
// Two groups of the same sheets: one for the leaning canvas, one for the drum. A sector out of sight is skipped whole.
export function buildFarmRange(laid, uniforms) {
  const material = rangeMaterial(uniforms), shared = new Map(), made = (key, make) => shared.get(key) ?? (shared.set(key, make()), shared.get(key));
  const [flat, round] = ["flat", "round"].map((kind) => {
    const group = new THREE.Group(); group.name = kind === "flat" ? "The mountains" : "The mountains all round";
    for (const part of laid) {
      const g = new THREE.BufferGeometry(), { sheet } = part; g.setAttribute("position", new THREE.BufferAttribute(part[kind], 3));
      for (const [name, from, key, size] of [["uv", sheet, "uvs", 2], ["wear", sheet, "wear", 2], ["air", part, "air", 2], ["shore", part, "shore", 2]]) g.setAttribute(name, made(from[key], () => new THREE.BufferAttribute(from[key], size)));
      g.setIndex(made(sheet.index, () => new THREE.BufferAttribute(sheet.index.subarray(0, sheet.slopes), 1))); g.computeBoundingSphere();   // no firs: the picture's own woods stand in front
      const mesh = new THREE.Mesh(g, material); mesh.name = "farm-range"; mesh.raycast = () => {}; group.add(mesh);
    }
    return group;
  });
  return { flat, round, material };
}
// Neighbouring sectors go together, `by` to a draw.
function gather(laid, by = 3) {
  const out = [], sorted = [...laid].sort((a, b) => a.flat[0] - b.flat[0]), join = (list) => { const all = new list[0].constructor(list.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of list) { all.set(a, at); at += a.length; } return all; };
  for (let i = 0; i < sorted.length; i += by) {
    const parts = sorted.slice(i, i + by); let first = 0;
    const index = join(parts.map(({ sheet }) => { const part = Uint32Array.from(sheet.index.subarray(0, sheet.slopes), (v) => v + first); first += sheet.positions.length / 3; return part; }));
    out.push({ ...Object.fromEntries(["flat", "round", "shore", "air"].map((k) => [k, join(parts.map((q) => q[k]))])), sheet: { ...Object.fromEntries(["positions", "uvs", "wear"].map((k) => [k, join(parts.map((q) => q.sheet[k]))])), index, slopes: index.length } });
  }
  return out;
}
export const farmRange = (shoreHigh) => gather(layRange(rangeSheets(), shoreHigh));
