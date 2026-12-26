// The country beyond the valley, in blocks as fine to the eye as the village's own: wooded foothills all round it and a
// range of peaks to the north, two great horns standing either side of the Quarry's spire. It is drawn once, with its
// moonlight, its snow and the haze between painted into its corners' colours, so it costs a handful of plain draws and
// no light, shadow or texture. The valley always stands inside it: faces that look away from it are never made, nor
// is ground that lies behind a nearer crest.
import * as THREE from "three";
import { GROUND_REALM as REALM } from "./village-terrain.js";

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
};
const crest = (x, y) => 1 - Math.abs(2 * noise(x, y) - 1);
const CENTRE = { x: (REALM.x0 + REALM.x1) / 2, z: (REALM.z0 + REALM.z1) / 2 };
// The summits, composed for the walk north from the Moth Tree: x, z, height, how wide they stand.
export const PEAKS = Object.freeze([
  [16, 262, 66, 74], [108, 268, 60, 70], [-52, 246, 46, 60], [172, 250, 50, 62], [62, 300, 44, 70], [-128, 226, 40, 62], [236, 214, 42, 60],
  [-198, 150, 38, 66], [272, 128, 36, 64], [-212, 58, 30, 62], [284, 36, 28, 62], [140, 306, 48, 60], [-18, 304, 46, 64],
]);
export const beyondRealm = (x, z) => Math.hypot(Math.max(REALM.x0 - x, 0, x - REALM.x1), Math.max(REALM.z0 - z, 0, z - REALM.z1));
const northward = (x, z) => smooth(-.45, .8, (z - CENTRE.z) / (Math.hypot(x - CENTRE.x, z - CENTRE.z) || 1));
// How high the country stands at a spot (design units, before it is cut into blocks).
export function countryHeight(x, z) {
  const d = beyondRealm(x, z), north = northward(x, z); if (d < 26) return -1;
  const hills = smooth(26, 64, d) * (6 + 8 * noise(x * .033, z * .033) + 4 * crest(x * .071 + 9, z * .071)) * (.7 + .45 * north);
  // Every summit leans and folds: its flanks are pushed about by broad noise, then cut into gullies and spurs.
  const wx = x + (noise(x * .045, z * .045 + 7) - .5) * 26, wz = z + (noise(x * .045 + 5, z * .045) - .5) * 26; let peak = 0;
  for (const [px, pz, h, r] of PEAKS) { const q = Math.hypot(wx - px, (wz - pz) * 1.1) / r; if (q < 1) peak = Math.max(peak, h * (1 - q) ** 1.45); }
  const spur = crest(x * .052 + 3, z * .052) * .6 + crest(x * .13, z * .13 + 4) * .28 + crest(x * .31 + 8, z * .31) * .12;
  const range = smooth(50, 112, d) * (5 + 17 * north) * (.3 + crest(x * .024 + 1.7, z * .024) ** 1.5);
  return hills + range * (.55 + .7 * spur) + peak * (.72 + .5 * spur);
}
const lin = (hex) => new THREE.Color(hex).toArray();
const PAINT = {
  wood: [0x2f4a4c, 0x294248, 0x354f4a, 0x2c4646].map(lin), autumn: [0x6d4034, 0x744c34, 0x5d3448, 0x4f3a5e].map(lin),
  rock: [0x5a5270, 0x524a68, 0x625a7a, 0x4a435f].map(lin), snow: [0xd3d6f4, 0xc9cdee, 0xdcdff8].map(lin), drift: [0x9595bf, 0x8c8cb6, 0x9d9dc6].map(lin),
  near: lin(0x2a1f3e), far: lin(0x563a6c), sky: [.6, .55, .78], ground: [.42, .33, .44], moon: [.72, .68, .84],
};
// Where the moon's light comes from, as in the village (x east, y up, z north).
const MOON = (() => { const v = [.42, .78, -.46], l = Math.hypot(...v); return v.map((n) => n / l); })();
const FACES = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [-1, 0, 0]];   // south, north, east, west

// One band of the country as plain arrays: cells `size` across and `step` high, from `from` to `to` beyond the realm.
function band({ size, step, from, to, sectors, out }) {
  const x0 = REALM.x0 - to - size, z0 = REALM.z0 - Math.min(to, 74) - size, nx = Math.ceil((REALM.x1 + to + size - x0) / size), nz = Math.ceil((REALM.z1 + to + size - z0) / size);
  const high = new Float32Array(nx * nz).fill(-1), at = (i, j) => i < 0 || j < 0 || i >= nx || j >= nz ? -1 : high[j * nx + i];
  const wooded = new Uint8Array(nx * nz), far = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + .5) * size, z = z0 + (j + .5) * size, d = beyondRealm(x, z), k = j * nx + i; far[k] = d; if (d < from - size || d > to + size) continue;
    const h = countryHeight(x, z), line = 15 + 9 * noise(x * .06 + 2, z * .06) - smooth(60, 130, d) * 5; if (h < 0) continue;
    // Pines stand on the lower slopes, a crown to a cell here and there, so the hills have a wood's rough edge.
    const steep = Math.abs(countryHeight(x + size, z) - h) + Math.abs(countryHeight(x, z + size) - h), wood = h < line && steep < 5.5 * size && hash(i * 3 + 1, j * 7 + 2) < .74;
    wooded[k] = wood ? 1 : 0; high[k] = Math.round((h + (wood ? .5 + hash(i, j) * 2.6 : 0)) / step) * step;
  }
  // What a nearer crest always hides, from wherever in the valley it is looked at.
  const hidden = (i, j) => {
    const x = x0 + (i + .5) * size, z = z0 + (j + .5) * size, dx = CENTRE.x - x, dz = CENTRE.z - z, len = Math.hypot(dx, dz), h = at(i, j) + step; let most = 0;
    for (let s = size * 3; s < 90 && s < len; s += size * 2) { const a = Math.floor((x + dx / len * s - x0) / size), b = Math.floor((z + dz / len * s - z0) / size), g = at(a, b); if (g > 0) most = Math.max(most, (g - h) - s * .34); }
    return most > 0;
  };
  const tint = (rgb, n, y, d, i, j, shade) => {
    const facing = Math.max(0, n[0] * MOON[0] + n[1] * MOON[1] + n[2] * MOON[2]), up = .5 + .5 * n[1];
    const haze = Math.min(.93, .16 + 1 - Math.exp(-(((d + 46) * .0072) ** 2)) + .34 * Math.exp(-Math.max(0, y) / 8)) * (1 - .42 * smooth(24, 62, y)), deep = smooth(36, 150, d);
    for (let c = 0; c < 3; c++) { const lit = rgb[c] * shade * (mix(PAINT.ground[c], PAINT.sky[c], up) * .3 + PAINT.moon[c] * facing * .78); rows.push(mix(lit, mix(PAINT.near[c], PAINT.far[c], deep) * .72, haze)); }
  };
  let rows = null;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, h = high[k], d = far[k]; if (h < 0 || d < from || d > to || hidden(i, j)) continue;
    const x = x0 + i * size, z = z0 + j * size, mx = x + size / 2, mz = z + size / 2, turn = (Math.atan2(mz - CENTRE.z, mx - CENTRE.x) / (Math.PI * 2) + 1) % 1, s = out[Math.floor(turn * sectors)]; rows = s.colours;
    const r = hash(i * 5 + 3, j * 11 + 7), snowline = 27 + 7 * noise(mx * .09, mz * .09) + (1 - northward(mx, mz)) * 8, low = Math.min(at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1));
    const drop = h - low, snowy = !wooded[k] && h > snowline && drop < 5 * size + (h - snowline) * .25, wood = PAINT[r < .16 && d < 70 ? "autumn" : "wood"], rock = PAINT.rock[(r * 4) | 0], body = wooded[k] ? wood[(r * 97 | 0) % 4] : rock, cap = snowy ? PAINT.snow[(r * 3) | 0] : body, grain = .86 + .28 * hash(j * 13 + 1, i * 17 + 5);
    s.positions.push(x, h, -z, x + size, h, -z, x + size, h, -(z + size), x, h, -(z + size));
    for (let q = 0; q < 4; q++) tint(cap, [0, 1, 0], h, d, i, j, grain * (wooded[k] ? 1.25 : 1));
    s.count++;
    for (let f = 0; f < 4; f++) {
      const n = FACES[f], [, , nz_] = n, nxt = at(i + n[0], j + n[2]), seen = f === 0 ? mz > REALM.z0 : f === 1 ? mz < REALM.z1 : f === 2 ? mx < REALM.x1 : mx > REALM.x0;
      const foot = Math.max(-1.5, nxt); if (!seen || foot >= h - 1e-4) continue;
      const corners = f === 0 ? [[x, z], [x + size, z]] : f === 1 ? [[x + size, z + size], [x, z + size]] : f === 2 ? [[x + size, z], [x + size, z + size]] : [[x, z + size], [x, z]];
      const [[ax, az], [bx, bz]] = corners;
      // Snow lies a block deep over the lip of a ledge; the rock shows beneath it.
      const lip = snowy && h - foot > step * 3.5 ? h - step * 2 : null, quad = (y0, y1, paint, shade0, shade1) => { s.positions.push(ax, y0, -az, bx, y0, -bz, bx, y1, -bz, ax, y1, -az); tint(paint, n, y0, d, i, j, shade0); tint(paint, n, y0, d, i, j, shade0); tint(paint, n, y1, d, i, j, shade1); tint(paint, n, y1, d, i, j, shade1); s.count++; };
      if (lip !== null) { quad(foot, lip, rock, grain * .8, grain); quad(lip, h, PAINT.drift[(r * 3) | 0], grain * .9, grain); }
      else quad(foot, h, snowy ? PAINT.drift[(r * 3) | 0] : body, grain * (wooded[k] ? .56 : .78), grain);
    }
  }
}
export function buildMountains({ sectors = 14 } = {}) {
  const out = Array.from({ length: sectors }, () => ({ positions: [], colours: [], count: 0 })), group = new THREE.Group(); group.name = "village-mountains";
  band({ size: 1.5, step: .75, from: 28, to: 62, sectors, out }); band({ size: 2.1, step: 1.05, from: 62, to: 150, sectors, out });
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); let quads = 0;
  for (const s of out) {
    if (!s.count) continue; quads += s.count;
    const index = new Uint32Array(s.count * 6); for (let q = 0; q < s.count; q++) { const a = q * 4, b = q * 6; index[b] = a; index[b + 1] = a + 1; index[b + 2] = a + 2; index[b + 3] = a; index[b + 4] = a + 2; index[b + 5] = a + 3; }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(s.positions, 3)); geometry.setAttribute("color", new THREE.Float32BufferAttribute(s.colours, 3)); geometry.setIndex(new THREE.BufferAttribute(index, 1)); geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material); mesh.matrixAutoUpdate = false; group.add(mesh);
  }
  group.userData.quads = quads; return group;
}
