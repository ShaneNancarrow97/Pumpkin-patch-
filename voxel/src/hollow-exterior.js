// The Hollow House from outside: a narrow Gothic house of old stone under a steep swept roof, its door and tall
// windows in pointed arches below a high gable with a rose window. Forgotten, it stands crooked, slates gone and
// windows boarded, though somebody has left a candle in. Restored, each tier adds to the skyline: a porch, a clock
// in the gable under a spire, turrets at the corners, dormers and a gilded crest.
import { Voxels, seeded, vary } from "./voxels.js";

const C = { iron: 0x2c2836, dark: 0x241d2c, timber: 0x4a3240, beam: 0x5e4250, oak: 0x8a6446, plank: 0x9c7652, gold: 0xd2a65e, cream: 0xe2d2b0, moss: 0x5c6a36, amber: 0xffa640, flame: 0xffd68a, wine: 0x7c3450, glass: 0x352a5e };
const STONES = { old: [0x847b90, 0x756c82, 0x928a9e, 0x686074, 0x7d7488], new: [0x8f7f98, 0x7f6f8a, 0x9d8ea6, 0x73647e, 0x877790] };
const SLATES = { old: [0x6a6480, 0x5d5773, 0x767090, 0x524c66], new: [0x63529a, 0x544586, 0x7463ac, 0x493b76] };
const TRIM = { old: 0xa298ae, new: 0xb0a2bc };
const RESTORED = new Set(["ready", "open", "closed", "restored"]);

// Only the silhouette grows. All seven appearances keep the existing pitch, doorway and pedestrian lanes, so an
// upgrade cannot bury a waiting guest.
export function hollowExteriorSpec(status = "derelict", tier = 1) {
  if (status && typeof status === "object") { tier = status.tier ?? tier; status = status.status ?? "derelict"; }
  tier = Math.max(1, Math.min(5, Math.trunc(Number(tier)) || 1));
  status = RESTORED.has(status) || status === "restoring" ? status : "derelict";
  const restored = RESTORED.has(status), working = status === "restoring";
  return { status, tier, restored, working, wallHeight: restored ? [3.95, 4.0, 4.05, 4.1, 4.15][tier - 1] : 3.95, appearance: restored ? `tier-${tier}` : status, footprint: { w: 8, d: 5 } };
}

const FRONT = 2.02, HALF = 3.45, BACK = 1.92;                                              // the front wall's face, half the width, and the back wall's
function line(v, a, b, width, colour) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .06);
  for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; v.block(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, width, width, width, colour); }
}
function lantern(v, x, y, z, s = 1) {
  v.block(x, y, z, .32 * s, .06 * s, .3 * s, C.iron); v.block(x, y + .07 * s, z, .22 * s, .32 * s, .2 * s, C.amber, true); v.block(x, y + .12 * s, z + .02 * s, .09 * s, .16 * s, .19 * s, C.flame, true);
  for (const dx of [-.13, .13]) for (const dz of [-.12, .12]) v.block(x + dx * s, y + .05 * s, z + dz * s, .035 * s, .37 * s, .035 * s, C.iron);
  v.block(x, y + .4 * s, z, .37 * s, .06 * s, .34 * s, C.iron); v.block(x, y + .46 * s, z, .24 * s, .06 * s, .22 * s, C.iron); v.block(x, y + .52 * s, z, .08 * s, .1 * s, .08 * s, C.gold);
}
function pumpkin(v, r, x, z, q) {
  const u = q / 3;
  for (let y = 0; y < 5; y++) { const w = [2.1, 2.8, 3, 2.7, 1.9][y]; for (let i = -3; i <= 3; i++) { const d = Math.sqrt(Math.max(0, w * w - i * i)); if (d > .4) v.block(x + i * u, y * u, z, u, u * 1.02, d * 2 * u, vary(i % 2 ? 0xe0751c : 0xb9541a, .05, r)); } }
  v.block(x, u * 5, z, u * .9, u * 1.3, u * .9, C.moss);
  for (const d of [-1, 1]) { v.block(x + d * u * 1.2, u * 2.7, z + q * .98, u, u * .9, .04, C.amber, true); } v.block(x, u * 1.1, z + q * .97, u * 2.8, u * .6, .04, C.amber, true); v.block(x + u * .5, u * 1.1, z + q * .975, u * .5, u * .3, .05, 0xb9541a);
}
function cobweb(v, x, y, z, size, side = 1) {
  const ends = []; for (let i = 0; i < 5; i++) { const a = i * Math.PI / 8, end = [x + side * Math.cos(a) * size, y - Math.sin(a) * size, z]; ends.push(end); line(v, [x, y, z], end, .014, 0xbdb4c8); }
  for (const f of [.4, .72, .97]) for (let i = 1; i < 5; i++) line(v, [x + (ends[i - 1][0] - x) * f, y + (ends[i - 1][1] - y) * f, z], [x + (ends[i][0] - x) * f, y + (ends[i][1] - y) * f, z], .012, 0x9d94aa);
}
function skull(v, x, y, z, s) {
  v.block(x, y + .1 * s, z, .46 * s, .34 * s, .3 * s, C.cream); v.block(x, y + .42 * s, z, .36 * s, .09 * s, .26 * s, 0xf0e4c8); v.block(x, y - .02 * s, z + .02 * s, .28 * s, .13 * s, .24 * s, 0xcfbf9c);
  for (const d of [-.11, .11]) v.block(x + d * s, y + .2 * s, z + .16 * s, .12 * s, .12 * s, .03, C.dark); v.block(x, y + .12 * s, z + .16 * s, .06 * s, .07 * s, .03, C.dark); for (const d of [-.08, 0, .08]) v.block(x + d * s, y - .02 * s, z + .15 * s, .02 * s, .1 * s, .03, C.dark);
}
// How high a pointed arch of half-width q stands at x from its middle, over its springing.
const pointed = (x, q, rise) => { const u = Math.min(1, Math.abs(x) / q); return rise * Math.sqrt(Math.max(0, 1 - u ** 1.7)); };

// Rubble courses on one face: blocks of many widths with dark joints between, damp and mossy at the foot, darker
// beneath the eaves, a few fallen out of a forgotten wall. `skip(x, y)` leaves room for a door or a window.
function masonry(v, r, put, length, y0, y1, tones, { skip = () => false, worn = false } = {}) {
  for (let y = y0, row = 0; y < y1 - .08; row++) {
    const tall = Math.min(y1 - y, row % 3 === 1 ? .19 : .235);
    for (let x = -length / 2 + (row % 2 ? 0 : -.12); x < length / 2 - .04;) {
      const w = .26 + r() * .26, a = Math.max(-length / 2, x), b = Math.min(length / 2, x + w), mid = (a + b) / 2; x += w; if (b - a < .07 || skip(mid, y + tall / 2, (b - a) / 2)) continue;
      const foot = Math.max(0, 1 - (y - y0) / .7), gone = worn && r() < .035, mossy = r() < foot * .4 + (worn ? .05 : 0); if (gone) continue;
      put(mid, y, r() * .035, b - a - .022, tall - .022, .1, vary(mossy ? C.moss : tones[(r() * tones.length) | 0], .07 + foot * .05, r));
    }
    y += tall;
  }
}
// Posts, rails and slanting braces over pale plaster, cracked where nobody has mended it.
function framed(v, r, put, length, y0, y1, plaster, worn) {
  const tall = y1 - y0, n = Math.round(length / .82), step = length / n; put(0, y0, -.02, length, tall, .08, plaster);
  for (let i = 0; i < n; i++) { const x = -length / 2 + (i + .5) * step, k = Math.floor(tall / .07); for (let j = 0; j < k; j++) { const t = (j + .5) / k - .5; put(x + (i % 2 ? 1 : -1) * t * step * .72, y0 + j * .07, .05, .1, .075, .07, vary(C.timber, .06, r)); } if (worn && r() < .5) put(x + (r() - .5) * .3, y0 + tall * r() * .5, .045, .2, .16 + r() * .1, .03, 0x5b4a4a); }
  for (let i = 0; i <= n; i++) put(-length / 2 + i * step, y0, .06, .13, tall, .1, vary(C.beam, .07, r)); for (const y of [y0 - .05, y1 - .06]) put(0, y, .08, length + .1, .13, .13, C.timber);
}

// A tall window under a pointed arch: a stone hood and sill, iron tracery, and either warm glass or boards nailed
// across with a candle's light in the gaps.
function windowBay(v, r, put, x, y, look, socket, face) {
  const { restored, tier, trim } = look, q = .46, tall = 1.35, rise = .46;
  put(x, y - .1, -.01, 1.12, tall + .1, .1, C.dark);
  for (let i = 0; i < 9; i++) { const u = -q + (i + .5) * q * 2 / 9, top = tall + pointed(u, q, rise); if (restored) { put(x + u, y, .06, q * 2 / 9 + .002, top, .05, i === 4 ? 0xffc46a : Math.abs(i - 4) > 2 ? 0xf08a30 : C.amber, true); } else { put(x + u, y, .05, q * 2 / 9 + .002, top, .05, C.glass); put(x + u, y, .06, q * 2 / 9 + .002, Math.max(.1, .5 - Math.abs(i - 5) * .1), .05, [0x5a2c1c, 0x8a4a20, 0xc87a2c][Math.max(0, 2 - Math.abs(i - 5) >> 0)] ?? 0x46264a, true); } }
  for (const d of [-1, 1]) for (let j = 0; j < 6; j++) put(x + d * (q + .09), y - .04 + j * .235, .1, j % 2 ? .2 : .15, .225, .16, vary(trim, .06, r));
  for (let i = 0; i < 9; i++) { const u = (i - 4) / 4 * (q + .06), a = pointed(u, q + .1, rise + .1); put(x + u, y + tall + a - .05, .1, .15, .15 + Math.abs(i - 4) * .02, .17, i === 4 || (restored && tier >= 4) ? C.gold : vary(trim, .06, r)); }
  put(x, y - .16, .13, 1.34, .12, .26, trim); put(x, y - .24, .1, 1.18, .08, .2, vary(trim, .1, r));
  put(x, y, .13, .045, tall + rise * .94, .05, C.iron); for (const j of [.36, .76, 1.16]) put(x, y + j, .13, q * 2, .035, .045, C.iron);
  for (const d of [-1, 1]) for (let k = 0; k < 5; k++) put(x + d * (.04 + k * .045), y + tall + .02 + pointed(.25 - Math.abs(k * .045 - .1), .25, .2) * .9, .13, .05, .045, .045, C.iron);
  if (!restored) for (const [dy, lean, w] of [[.16, .05, 1.26], [.62, -.09, 1.18], [1.12, .07, 1.3]]) for (let k = 0; k < 9; k++) { const t = (k + .5) / 9 - .5; put(x + t * w, y + dy + t * lean * 2, .2, w / 9 + .004, .17, .06, vary(C.plank, .05, r)); if (k === 0 || k === 8) put(x + t * w, y + dy + t * lean * 2 + .06, .235, .035, .035, .03, C.iron); }
  if (face === "front") socket.push({ x, y, z: 2.15, width: .92, height: tall, face });
}

// The swept roof: how high it stands above the eaves at a distance z from the ridge.
const RISE = 1.92, EAVE = 2.42;
const swept = (z) => { const t = Math.max(0, 1 - Math.abs(z) / EAVE); return RISE * (t * .74 + t * t * .26); };
function roof(v, r, h, look) {
  const { restored, tier, slates, worn } = look, n = 15, dz = EAVE / n;
  for (const side of [1, -1]) for (let k = 0; k < n; k++) {
    const z = side * (EAVE - (k + .5) * dz), y = h + swept(z), next = h + swept(Math.abs(z) - dz);
    v.block(0, y - .26, z, 7.5, next - y + .29, dz + .02, worn ? 0x35303f : 0x382c4e);                                    // boards beneath, so no gap shows through
    const far = side < 0 ? .52 : .29, band = restored && tier >= 2 && (k === 5 || k === 7);
    for (let x = -3.86 + (k % 2) * far / 2; x < 3.84; x += far) {
      const a = Math.max(-3.86, x), b = Math.min(3.86, x + far), m = (a + b) / 2; if (b - a < .05) continue; const hole = worn && side > 0 && (Math.hypot(m + 2.2, (k - 8) * .3) < .62 + r() * .3 || Math.hypot(m - 2.9, (k - 4) * .3) < .42 + r() * .25);
      if (hole) { if (k % 2) v.block(m, y + .02, z, b - a, .05, .07, 0x7e604a); continue; }
      const moss = (worn ? .16 : .03) * (k < 5 ? 1.7 : .7), slip = worn && r() < .06 ? .03 : 0, colour = r() < moss ? [C.moss, 0x6c7a40][(r() * 2) | 0] : band ? (Math.round(x / far) + k) % 2 ? C.gold : slates[1] : slates[(r() * slates.length) | 0];
      v.block(m, y - .1, z + side * (.02 + slip), b - a - .014, .18 + r() * .02, dz + .055, vary(colour, .08, r));
    }
  }
  // Gable ends closed board by board, with a carved verge over them.
  for (const side of [-1, 1]) for (let k = 0; k < n; k++) { const z0 = EAVE - k * dz, y = h + swept(z0 - dz / 2); v.block(side * 3.34, h - .06 + (y - h) * (k / n) * .001, 0, .24, .1, 1, C.timber); const y0 = h + swept(z0), y1 = h + swept(z0 - dz); v.block(side * 3.34, y0 - .28, 0, .22, y1 - y0 + .24, (z0 - .3) * 2 > .1 ? (z0 - .3) * 2 : .1, vary(k % 2 ? C.beam : C.timber, .05, r)); for (const s of [-1, 1]) v.block(side * 3.84, y0 - .16, s * (z0 - dz / 2), .1, .22, dz + .03, look.trimWood); }
  // The ridge: caps along it, sagging in the middle where the beam has gone.
  for (let x = -3.8; x <= 3.81; x += .24) { const sag = worn ? -.1 * Math.cos(x / 3.8 * Math.PI / 2) : 0; v.block(x, h + RISE + .02 + sag, 0, .235, .12, .26, vary(restored && tier >= 2 ? C.gold : 0x4a4058, .06, r)); if (restored && tier >= 2 && Math.abs(x) > 1.35) { v.block(x, h + RISE + .14, 0, .03, .2, .03, C.iron); v.block(x, h + RISE + .3, 0, .09, .05, .04, tier >= 4 ? C.gold : C.iron); } }
  for (const s of [-1, 1]) { v.block(0, h - .12, s * (EAVE - .02), 7.74, .12, .1, look.trimWood); for (let x = -3.75; x < 3.8; x += .3) v.block(x, h - .2, s * (EAVE - .03), .14, .1, .07, look.trimWood); }
  for (const side of [-1, 1]) { v.block(side * 3.84, h + RISE + .05, 0, .09, .5, .09, C.iron); v.block(side * 3.84, h + RISE + .36, 0, .22, .05, .05, C.iron); }
  return h + RISE + .14;
}
// A little steep roof running back over a gable or a dormer: courses from the eaves up to its own ridge, along z.
function peak(v, r, x, y, z0, z1, half, rise, slates, verge, ridge = verge, course = .15) {
  const n = Math.max(4, Math.round(Math.hypot(half, rise) / course)), long = z1 - z0, mid = (z0 + z1) / 2;
  for (let k = 0; k < n; k++) { const t = (k + .5) / n, q = half * (1 - t) ** 1.12, yy = y + rise * t; for (const s of [-1, 1]) { const m = Math.max(1, Math.round(long / .32)); for (let i = 0; i < m; i++) v.block(x + s * q, yy - .02, z0 + (i + .5) * long / m, half / n + .1, rise / n + .05, long / m - .012, vary(slates[(r() * slates.length) | 0], .07, r)); v.block(x + s * (q + .03), yy - .06, z1 + .03, half / n + .13, rise / n + .06, .1, verge); if (k % 2 === 0) v.block(x + s * (q - .06), yy - .14, z1 + .02, .07, .1, .06, verge); } }
  v.block(x, y + rise - .02, mid, .16, .1, long, ridge); v.block(x, y + rise - .04, z1 + .04, .18, .13, .1, verge);
}
const inner = (half, t) => half * (1 - t) ** 1.12;

// The high gable over the door: plaster and timber, a rose window, and from the third tier a clock, a belfry
// storey and a spire.
function gable(v, r, h, look) {
  const { restored, tier, slates, trim, worn } = look, half = 1.42, rise = 2.62, z = FRONT + .02, base = h - .12, clock = restored && tier >= 3, n = 26;
  for (let k = 0; k < n; k++) { const t = (k + .5) / n, q = inner(half, t); if (q < .05) continue; const y = base + rise * k / n; v.block(0, y, (z + .02) / 2, q * 2, rise / n + .01, z - .1, look.plaster); v.block(0, y, z - .09, q * 2, rise / n + .005, .1, vary(look.plaster, .03, r)); }
  for (const x of [-.98, -.5, .5, .98]) { const t = 1 - Math.abs(x) / half, tall = rise * t * .82; v.block(x, base, z, .11, tall, .08, vary(C.beam, .06, r)); }
  v.block(0, base + .02, z, half * 1.9, .14, .1, C.timber); v.block(0, base + .62, z, 1.62, .1, .09, C.timber);
  for (const s of [-1, 1]) for (let k = 0; k < 12; k++) v.block(s * (1.05 - k * .045), base + .14 + k * .042, z, .1, .055, .07, C.timber);
  const cy = base + 1.18, q = .46;
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; v.block(Math.cos(a) * (q + .05), cy + Math.sin(a) * (q + .05) - .08, z + .05, .17, .17, .14, restored && tier >= 3 ? C.gold : vary(trim, .07, r)); }
  for (let j = -4; j <= 4; j++) { const w = Math.sqrt(Math.max(0, q * q - (j * .1) ** 2)) * 2; if (w > .05) v.block(0, cy + j * .1 - .05, z + .01, w, .101, .06, clock ? 0xf6e4b4 : restored ? [0xf08a30, C.amber, 0xffc46a][2 - Math.min(2, Math.abs(j) >> 1)] : Math.abs(j) < 2 ? 0x6a4cb0 : 0x46327e, true); }
  if (clock) {
    for (let k = 0; k < 12; k++) { const a = k / 6 * Math.PI; v.block(Math.sin(a) * .37, cy + Math.cos(a) * .37 - .03, z + .05, k % 3 ? .04 : .06, k % 3 ? .04 : .08, .03, C.dark); }
    line(v, [0, cy, z + .07], [-.13, cy + .2, z + .07], .035, C.dark); line(v, [0, cy, z + .07], [.24, cy + .13, z + .07], .03, C.dark); v.block(0, cy - .03, z + .08, .07, .07, .03, C.gold);
  } else for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; line(v, [Math.cos(a) * -q, cy + Math.sin(a) * -q, z + .055], [Math.cos(a) * q, cy + Math.sin(a) * q, z + .055], .035, C.iron); }
  peak(v, r, 0, base, .06, z + .04, half + .14, rise + .16, slates, look.trimWood, slates[3]); const top = base + rise + .16;
  if (!worn) { v.block(0, top, z, .1, .3, .1, C.gold); v.block(0, top + .12, z, .26, .06, .08, C.gold); } else { v.block(.04, top, z, .08, .16, .08, C.iron); v.block(.12, top + .12, z, .16, .06, .06, C.iron); }
  if (!clock) return top + .3;
  // Stone pinnacles at the gable's feet, crocketed, and a carved string of moons under the clock.
  for (const s of [-1, 1]) { const x = s * 1.66; v.block(x, base - .3, z - .06, .3, 1.02, .3, trim); v.block(x, base + .72, z - .06, .4, .1, .4, C.gold); for (let k = 0; k < 9; k++) { const q = .28 * (1 - k / 9); v.block(x, base + .82 + k * .1, z - .06, q, .105, q, vary(trim, .06, r)); if (k % 2) for (const d of [-1, 1]) v.block(x + d * (q / 2 + .02), base + .84 + k * .1, z - .06, .06, .05, .06, trim); } v.block(x, base + 1.7, z - .06, .07, .16, .07, C.gold); }
  for (let k = 0; k < 9; k++) { v.block(-.72 + k * .18, base + .5, z + .05, .1, .08, .05, k % 2 ? C.gold : trim); }
  // The belfry: an open stage of four posts round a bell, and a swept spire.
  const by = top - .62, bz = .55, w = .92; v.block(0, by - 1.1, bz, w, 1.1, w, look.plaster); for (const dx of [-1, 1]) for (const dz of [-1, 1]) v.block(dx * w / 2, by - 1.0, bz + dz * w / 2, .12, 1.56, .12, C.beam);
  v.block(0, by, bz, w + .2, .09, w + .2, C.gold); v.block(0, by + .16, bz, .34, .26, .34, 0xc8953a); v.block(0, by + .1, bz, .42, .08, .42, 0xe0b45c); v.block(0, by + .5, bz, w + .3, .1, w + .3, C.timber);
  spire(v, r, 0, by + .6, bz, .66, 7.62 - by - .6, slates); return 7.9;
}
// A steep swept cap: courses drawing in fast at the eaves and slowly to the point, under an iron vane.
function spire(v, r, x, y, z, q, tall, slates) {
  const n = Math.round(tall / .11); for (let k = 0; k < n; k++) { const t = k / n, w = q * 2 * ((1 - t) ** 1.45 * .92 + .06 * (1 - t)); v.block(x, y + k * tall / n, z, w, tall / n + .02, w, vary(slates[(k + ((r() * 2) | 0)) % slates.length], .05, r)); if (k < n * .6 && k % 2 === 0) for (const s of [-1, 1]) v.block(x + s * w * .25, y + k * tall / n, z + w / 2, w * .46, tall / n * .9, .05, vary(slates[(k + (s > 0 ? 1 : 2)) % slates.length], .08, r)); }
  v.block(x, y + tall, z, .05, .22, .05, C.gold); v.block(x, y + tall + .09, z, .17, .04, .04, C.gold);
}
function turret(v, r, x, h, look) {
  const z = 1.34, w = 1.14, top = h + 1.0, { slates, trim, tier } = look;
  v.block(x, .1, z, w - .06, top - .1, w - .06, 0x4c4058); const put = (face) => (u, y, out, bw, bh, d, c, g = false) => face === "front" ? v.block(x + u, y, z + w / 2 + out - .04, bw, bh, d, c, g) : face === "back" ? v.block(x + u, y, z - w / 2 - out + .04, bw, bh, d, c, g) : v.block(x + (face === "right" ? 1 : -1) * (w / 2 + out - .04), y, z + u, d, bh, bw, c, g);
  for (const face of ["front", "back", "left", "right"]) { masonry(v, r, put(face), w, .3, top - .1, look.stones); }
  for (const y of [.12, 3.1, top - .16]) v.block(x, y, z, w + .16, .13, w + .16, trim); for (const y of [1.5, 3.62]) for (let i = 0; i < 5; i++) { const u = (i - 2) * .075, tall = .62 + pointed(u, .2, .2); v.block(x + u, y, z + w / 2 + .02, .077, tall, .05, i === 2 ? 0xffc46a : C.amber, true); }
  for (const y of [1.5, 3.62]) { for (const d of [-1, 1]) v.block(x + d * .25, y - .04, z + w / 2 + .03, .1, .78, .1, C.gold); v.block(x, y - .1, z + w / 2 + .04, .62, .08, .14, trim); v.block(x, y + .3, z + w / 2 + .055, .4, .03, .03, C.iron); }
  for (let i = -2; i <= 2; i++) for (const d of [-1, 1]) { v.block(x + i * .27, top - .02, z + d * (w / 2 + .03), .15, .17, .12, trim); if (Math.abs(i) < 2) v.block(x + d * (w / 2 + .03), top - .02, z + i * .27, .12, .17, .15, trim); }
  spire(v, r, x, top + .1, z, w * .62, (tier >= 5 ? 7.68 : 7.5) - top - .1, slates);
}
function dormer(v, r, x, h, look, out) {
  const z = 1.18, y = h + swept(z) - .1; v.block(x, y, z - .42, .78, .78, .96, look.plaster); for (let i = 0; i < 6; i++) { const u = (i - 2.5) * .09; v.block(x + u, y + .16, z + .07, .092, .42 + pointed(u, .27, .16), .05, Math.abs(i - 2.5) < 1 ? 0xffc46a : C.amber, true); }
  for (const d of [-1, 1]) v.block(x + d * .34, y + .04, z + .08, .1, .72, .1, C.beam); v.block(x, y + .06, z + .1, .84, .09, .14, look.trim); v.block(x, y + .16, z + .105, .035, .5, .03, C.iron); v.block(x, y + .36, z + .105, .56, .03, .03, C.iron);
  peak(v, r, x, y + .7, z - 1.05, z + .1, .58, .64, look.slates, look.trimWood, look.slates[3], .13); out.push({ x, y: y + .42, z: z + .1 });
}

export function buildHollowExterior(status = "derelict", tier = 1) {
  const spec = hollowExteriorSpec(status, tier); ({ status, tier } = spec);
  const { restored, working, wallHeight: h } = spec, v = new Voxels(), r = seeded(918 + tier), windows = [], dormers = [], worn = !restored && !working;
  const look = { restored, tier, worn, stones: restored ? STONES.new : STONES.old, slates: restored ? SLATES.new : working ? [...SLATES.old, ...SLATES.new.slice(0, 2)] : SLATES.old, trim: restored ? TRIM.new : TRIM.old, plaster: restored ? 0x9a6a92 : 0x847886, trimWood: restored && tier >= 4 ? C.gold : restored ? 0x6c3a5c : 0x5c4a58 };
  // A rough plinth, then the shell: panels overlap at the corners behind everything laid on them, so no camera
  // angle finds a crack.
  v.block(0, -.04, 0, 7.5, .2, 4.5, C.dark); for (const s of [-1, 1]) { for (let x = -3.6; x < 3.7; x += .42) v.block(x + .1, 0, s * 2.1, .4, .2 + r() * .1, .3, vary(look.stones[(r() * 5) | 0], .1, r)); for (let z = -1.9; z < 2; z += .42) v.block(s * 3.62, 0, z + .1, .3, .2 + r() * .1, .4, vary(look.stones[(r() * 5) | 0], .1, r)); }
  const mortar = restored ? 0x54445e : 0x4a4352; v.block(0, .16, FRONT - .2, HALF * 2, h - .12, .3, mortar); v.block(0, .16, -BACK + .15, HALF * 2, h - .12, .3, mortar);
  for (const x of [-HALF + .15, HALF - .15]) v.block(x, .16, .05, .3, h - .12, 3.9, mortar); v.block(0, h - .1, 0, 6.9, .18, 4, C.timber);
  for (const face of ["front", "back", "left", "right"]) {
    const side = face === "left" || face === "right", length = side ? 3.9 : HALF * 2, split = 3.12;
    const put = (u, y, out, w, hh, d, c, g = false) => side ? v.block((face === "left" ? -1 : 1) * (HALF + out), y, u + .05, d, hh, w, c, g) : v.block(u, y, face === "front" ? FRONT + out - .04 : -(BACK + out), w, hh, d, c, g);
    const bays = side ? [0] : [-2.18, 2.18];
    masonry(v, r, put, length, .24, split, look.stones, { worn, skip: (x, y, half) => face === "front" && Math.abs(x) < .8 + half && y < 3 || bays.some((b) => Math.abs(x - b) < .42 + half && y > 1.1 && y < 2.6 + pointed(x - b, .6, .5)) });
    for (const x of [-length / 2 + .1, length / 2 - .1]) for (let y = .24, k = 0; y < h - .1; y += .3, k++) put(x, y, .06, k % 2 ? .34 : .24, .285, .12, vary(look.trim, .07, r));
    framed(v, r, put, length - .3, split + .08, h - .08, look.plaster, worn); put(0, split - .02, .08, length + .04, .12, .16, restored && tier >= 2 ? C.gold : look.trim);
    for (const x of bays) windowBay(v, r, put, x, 1.27, look, windows, face);
  }
  // The door: oak planks on long iron hinges under a pointed arch of cut stone, up three worn steps.
  const plankTones = restored ? [0x8a3c5a, 0x7c3450, 0x96486a] : [0x7a5a46, 0x6c4e3c, 0x86644c];
  v.block(0, .16, FRONT + .02, 1.6, 2.5, .1, C.dark); for (let i = 0; i < 8; i++) { const u = (i - 3.5) * .168; v.block(u, .3, FRONT + .1, .16, 2.12 + pointed(u, .7, .52), .08, vary(plankTones[i % 3], .05, r)); }
  for (const y of [.72, 1.9]) for (const s of [-1, 1]) { v.block(s * .36, y, FRONT + .155, .56, .07, .04, C.iron); v.block(s * .1, y - .03, FRONT + .155, .09, .13, .04, C.iron); } v.block(0, .3, FRONT + .155, .03, 2.5, .03, C.dark);
  v.block(.15, 1.3, FRONT + .17, .09, .15, .06, C.gold); v.block(-.15, 1.3, FRONT + .17, .09, .15, .06, C.gold); skull(v, 0, 1.92, FRONT + .17, .42);
  for (const s of [-1, 1]) for (let j = 0; j < 10; j++) v.block(s * .84, .16 + j * .232, FRONT + .1, j % 2 ? .3 : .22, .222, .3, vary(look.trim, .07, r));
  for (let i = 0; i < 13; i++) { const u = (i - 6) / 6 * .86; v.block(u, 2.38 + pointed(u, .95, .72), FRONT + .1, .17, .2 + Math.abs(i - 6) * .012, .32, i === 6 || (restored && tier >= 2 && i % 2 === 0) ? C.gold : vary(look.trim, .07, r)); }
  for (let i = 0; i < 3; i++) v.block(0, .04 + i * .085, FRONT + .1 + (2 - i) * .12, 2.0 - i * .16, .09, .24, vary(look.trim, .06, r));
  if (worn) for (const [y, lean] of [[.74, .1], [1.62, -.12]]) for (let k = 0; k < 10; k++) { const t = (k + .5) / 10 - .5; v.block(t * 1.7, y + t * lean * 2, FRONT + .28, .175, .19, .06, vary(C.plank, .06, r)); }

  const roofPeak = roof(v, r, h, look), summit = gable(v, r, h, look);
  // The stack: leaning and open-topped when forgotten, straight with two pots once somebody lights a fire.
  const cx = -2.55, top = h + 2.05; for (let y = h + .3, k = 0; y < top; y += .2, k++) { const lean = worn ? k * .022 : 0; for (const [dx, dz] of [[-.15, -.17], [.15, -.17], [-.15, .17], [.15, .17]]) v.block(cx + lean + dx + (k % 2 ? .03 : -.03), y, -.72 + dz, .29, .19, .33, vary([0x8a5a52, 0x7a4c48, 0x96665a][(r() * 3) | 0], .09, r)); }
  if (worn) { v.block(cx + .1, top, -.8, .3, .14, .3, 0x7a4c48); v.block(cx + .32, top, -.6, .18, .08, .2, 0x8a5a52); } else { v.block(cx, top, -.72, .74, .1, .8, look.trim); for (const dz of [-.17, .17]) { v.block(cx, top + .1, -.72 + dz, .24, .3, .24, 0xb0603c); v.block(cx, top + .38, -.72 + dz, .3, .07, .3, 0xc87a4c); } }
  if (working) {
    // Scaffold stands inside the pitch and leaves the entrance clear; a canvas keeps the rain off the open slates.
    for (const x of [-3.72, -1.24, 1.24, 3.72]) { v.block(x, .04, 2.36, .09, 4.5, .09, C.plank); v.block(x, 4.5, 2.36, .13, .06, .13, C.iron); }
    for (const y of [1.0, 2.96, 4.1]) for (const s of [-1, 1]) { v.block(s * 2.48, y, 2.4, 2.6, .09, .09, C.oak); if (y > 2) for (let x = 1.28; x < 3.7; x += .27) v.block(s * (x + .1), y + .09, 2.32, .255, .055, .32, vary(C.plank, .08, r)); }
    for (const s of [-1, 1]) for (let k = 0; k < 14; k++) v.block(s * (1.35 + k * .17), 1.2 + k * .125, 2.42, .1, .1, .05, C.oak);
    for (const x of [3.28, 3.6]) v.block(x, .04, 2.2, .06, 3.1, .07, C.oak); for (let i = 0; i < 11; i++) v.block(3.44, .24 + i * .27, 2.22, .3, .05, .06, C.plank);
    for (let k = 0; k < 7; k++) for (let i = 0; i < 9; i++) { const z = EAVE - .5 - k * .2; v.block(1.75 + i * .22, h + swept(z) + .1 + ((i + k) % 3) * .012, z, .225, .05, .23, i % 2 ? 0xd98a3c : 0xc87630); } for (let i = 0; i < 8; i++) v.block(-2 - (i % 4) * .3, 3.12 + Math.floor(i / 4) * .06, 2.33, .27, .055, .22, SLATES.new[i % 4]);
    v.block(2.2, 3.1, 2.33, .24, .22, .22, 0x6a6474); v.block(2.2, 3.32, 2.33, .2, .02, .18, 0xb8aec4); lantern(v, -1.24, 3.32, 2.34, .62); lantern(v, 3.5, 3.12, 2.32, .62);
  }
  if (restored) {
    for (const s of [-1, 1]) { v.block(s * 1.14, 2.42, FRONT + .16, .08, .06, .3, C.iron); lantern(v, s * 1.14, 1.92, 2.28, .8); pumpkin(v, r, s * 1.42, 2.24, .2 + tier * .008); }
    if (tier >= 2) {
      // The porch: clustered columns, a pointed hood with its own slates, and a lantern on a chain.
      for (const s of [-1, 1]) { v.block(s * 1.12, .04, 2.36, .3, .22, .26, look.trim); v.block(s * 1.12, .26, 2.36, .17, 2.62, .17, look.trim); for (const y of [1.0, 1.75]) v.block(s * 1.12, y, 2.36, .22, .07, .22, C.gold); v.block(s * 1.12, 2.84, 2.36, .3, .16, .25, C.gold); }
      for (let k = 0; k < 11; k++) { const t = k / 11, q = 1.4 * (1 - t) ** 1.1; for (const s of [-1, 1]) { v.block(s * q, 3.0 + k * .085, 2.24, .2, .12, .5, vary(look.slates[(k + (s > 0 ? 1 : 0)) % 4], .06, r)); v.block(s * q, 2.96 + k * .085, 2.47, .19, .1, .05, tier >= 4 ? C.gold : look.trimWood); } } v.block(0, 3.88, 2.3, .08, .24, .08, C.gold);
      v.block(0, 2.82, 2.34, .025, .34, .025, C.iron); lantern(v, 0, 2.36, 2.33, .62);
    }
    if (tier >= 4) for (const s of [-1, 1]) turret(v, r, s * 3.3, h, look);
    if (tier >= 5) {
      for (const s of [-1, 1]) { dormer(v, r, s * 2.0, h, look, dormers);
        // A balcony below each window's hood, its rail pierced and gilded, and a banner between.
        v.block(s * 2.02, .92, 2.3, 1.3, .1, .34, look.trim); for (let u = -.6; u < .61; u += .12) v.block(s * 2.02 + u, 1.02, 2.44, .035, .3, .035, C.gold); v.block(s * 2.02, 1.3, 2.44, 1.32, .05, .06, C.gold);
        for (let j = 0; j < 9; j++) v.block(s * 1.3, 2.2 + j * .11, 2.3, j ? .22 : .1, .112, .03, j % 4 === 2 ? C.gold : C.wine); }
      for (let x = -3.6; x < 3.7; x += .24) { v.block(x, h - .03, EAVE + .02, .06, .12, .04, C.gold); }
    }
  }
  if (!restored) { cobweb(v, -3.3, h - .24, 2.16, .6, 1); cobweb(v, 3.3, h - .24, 2.16, .5, -1); cobweb(v, -.7, 2.62, 2.32, .4, 1); }
  const group = v.build({ detailShadows: false, small: .3 }); group.name = "The Hollow House · " + spec.appearance;
  const shutters = restored ? windows.flatMap((p) => [-1, 1].map((side) => ({ x: p.x + side * .67, y: p.y - .08, z: p.z + .16, width: .46, height: 1.55, side }))) : [];
  group.userData = { ...group.userData, status, tier, appearance: spec.appearance, door: { x: 0, y: 1.3, z: 2.4 }, sign: { x: 0, y: 4.25, z: 2.33 }, footprint: { w: 8, d: 5 },
    exteriorSockets: { windows, shutters, dormers, ghost: { x: 2.18, y: 1.65, z: 2.17 }, door: { x: 0, y: 1.3, z: 2.4 }, roof: { x: 0, y: roofPeak, z: 0 }, chimney: { x: cx, y: top + .4, z: -.72 }, summit },
    exteriorBudget: { solid: v.solid.length, glow: v.glow.length, boxes: v.solid.length + v.glow.length } };
  return group;
}
