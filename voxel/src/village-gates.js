// The districts' gates: coursed stone piers with lanterns, an iron arch with the district's own sign, and wrought-iron
// leaves that swing back once the way is open.
import * as THREE from "three";
import { Voxels, seeded, vary } from "./voxels.js";
import { VILLAGE_GATES, GATE_PIER } from "./content/village-gates.js";
import { PLAN_SCALE as K } from "./content/village.js";
import { spread } from "./rules/village-spread.js";
import { C, shade, frame, realm, mothRelief } from "./village-models.js";
import { strut } from "./village-roofs.js";

const IRON = 0x38323f, TIP = 0xdca548, OPEN = 1.68;
const plate = (f, x, y, z, w, h, d, c, roll = 0) => f.slab ? f.slab(x, y, z, w, h, d, c, { roll, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);
const ring = (f, x, y, z, R, n, w, c, from = 0, to = Math.PI * 2) => { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n; strut(f, [x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], w, c); } };
// A scroll of iron, winding in from (x + R, y).
const scroll = (f, x, y, z, R, turn, w = .045, c = IRON, dir = 1) => { const at = (t) => { const a = turn + dir * t * Math.PI * 3.2, q = R * (1 - t * .82); return [x + Math.cos(a) * q, y + Math.sin(a) * q, z]; }; for (let i = 0; i < 13; i++) strut(f, at(i / 13), at((i + 1) / 13), w * (1 - i * .02), c); };
// The districts' signs, seen from both sides.
const SIGNS = {
  leaf(f, x, y, k) { for (const [dx, dy, s, c] of [[0, .02, .34, 0x6fae62], [0, .17, .22, 0x86c274], [0, -.13, .24, 0x5a9a58]]) plate(f, x + dx * k, y + dy * k, 0, s * k, s * k, .1, c, Math.PI / 4); plate(f, x, y - .02 * k, 0, .035 * k, .62 * k, .13, 0xdff0a8); for (const s of [-1, 1]) for (const h of [-.08, .06]) plate(f, x + s * .075 * k, y + h * k, 0, .17 * k, .025 * k, .12, 0xdff0a8, s * .7); },
  crystal(f, x, y, k) { for (const [dx, h, w, c, roll] of [[0, .56, .17, 0xb7a2f2, 0], [-.17, .38, .13, 0x8f7ae0, .32], [.17, .42, .13, 0x9c88ea, -.28]]) { plate(f, x + dx * k, y + (h / 2 - .26) * k, 0, w * k, h * k, .12, c, roll); plate(f, x + (dx - Math.sin(roll) * h / 2) * k, y + (h - .26) * k, 0, w * .7 * k, w * .7 * k, .115, shade(c, 1.15), Math.PI / 4 + roll); } plate(f, x, y - .27 * k, 0, .58 * k, .07 * k, .14, TIP); },
  star(f, x, y, k) { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; plate(f, x - Math.sin(a) * .15 * k, y + Math.cos(a) * .15 * k, 0, .15 * k, .3 * k, .1, 0xf0c252, a); plate(f, x - Math.sin(a) * .31 * k, y + Math.cos(a) * .31 * k, 0, .07 * k, .13 * k, .09, 0xffe09a, a); } plate(f, x, y, 0, .2 * k, .2 * k, .13, 0xffe09a, Math.PI / 4); },
  moon(f, x, y, k) { for (let i = 0; i < 11; i++) { const a = .7 + (i + .5) / 11 * (Math.PI * 2 - 1.4), t = Math.sin((i + .5) / 11 * Math.PI); plate(f, x + (Math.cos(a) * .27 + .05) * k, y + Math.sin(a) * .27 * k, 0, (.04 + t * .13) * k, .16 * k, .11, i % 2 ? 0xdceef2 : 0xc4dfe8, a); } plate(f, x + .13 * k, y + .05 * k, 0, .09 * k, .09 * k, .09, 0xffe9b0, Math.PI / 4); },
  pumpkin(f, x, y, k) { for (const [dx, w, h, d, c] of [[0, .24, .4, .15, 0xf08a2a], [-.17, .2, .37, .125, 0xe0741c], [.17, .2, .37, .125, 0xe0741c], [-.3, .13, .28, .1, 0xc8611a], [.3, .13, .28, .1, 0xc8611a]]) plate(f, x + dx * k, y - .04 * k, 0, w * k, h * k, d, c); plate(f, x + .02 * k, y + .22 * k, 0, .07 * k, .15 * k, .08, 0x6a7a3a, -.2); plate(f, x + .14 * k, y + .2 * k, 0, .2 * k, .08 * k, .06, 0x7a9a4a, .4); },
};
// Piers either side of the way (along local x), and over it a hooped arch with the sign in a ring.
export function gatePiers(f, { sign, lamp, arch = true, drop = 0 }, r = seeded(211)) {
  const X = GATE_PIER.out;
  for (const s of [-1, 1]) {
    const x = s * X; f.block(x, -drop, 0, 1.08, .26 + drop, 1.08, C.stone[1]); f.block(x, .26, 0, .96, .12, .96, C.stone[3]); f.block(x, .38, 0, .7, 2.42, .7, C.stone[0]);
    for (let k = 0; k < 8; k++) { const y = .39 + k * .3, long = k % 2; for (const a of [-1, 1]) for (const b of [-1, 1]) f.block(x + a * (long ? .23 : .3), y, b * (long ? .3 : .23), long ? .34 : .2, .28, long ? .2 : .34, vary(C.stone[k % 3 === 0 ? 3 : 2], .06, r)); }
    f.block(x, 2.8, 0, .9, .1, .9, C.stone[3]); f.block(x, 2.9, 0, 1.06, .13, 1.06, C.stone[1]); f.block(x, 3.03, 0, .84, .1, .84, C.stone[2]);
    // The lantern: iron ribs, a lit glass and a little hipped roof.
    f.block(x, 3.13, 0, .5, .07, .5, C.iron); f.block(x, 3.2, 0, .34, .46, .34, lamp, true); for (const a of [-1, 1]) for (const b of [-1, 1]) f.block(x + a * .19, 3.18, b * .19, .05, .52, .05, C.iron); f.block(x, 3.68, 0, .56, .06, .56, C.iron);
    if (f.slab) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; f.slab(x + Math.sin(a) * .15, 3.8, Math.cos(a) * .15, .46, .04, .34, C.iron, { yaw: a, pitch: .62, whole: true }); } f.block(x, 3.86, 0, .1, .1, .1, TIP); f.block(x, 3.95, 0, .05, .13, .05, TIP);
    // A sunk panel with a gilt moth on the faces people meet.
    for (const z of [-1, 1]) { f.block(x, 1.0, z * .36, .4, 1.1, .02, shade(C.stone[0], .72)); mothRelief(f, x, 1.4, z * .385, .3, TIP); }
    // Iron ties for the leaves.
    for (const y of [.62, 1.9]) f.block(x - s * .4, y, 0, .16, .09, .12, IRON);
  }
  if (!arch) return;
  const half = X - .1, at = (t, d) => { const u = t * 2 - 1; return [u * half, 3.0 + d + 1.0 * (1 - Math.abs(u) ** 2.1), 0]; }, n = 18;
  for (let i = 0; i < n; i++) for (const d of [0, .34]) strut(f, at(i / n, d), at((i + 1) / n, d), .085, IRON); for (let i = 1; i < n; i++) if (Math.abs(i - n / 2) > 2) { const [x, y] = at(i / n, .17); if (i % 2) ring(f, x, y, 0, .1, 6, .035, TIP); else strut(f, at(i / n, 0), at(i / n, .34), .05, IRON); }
  for (const s of [-1, 1]) { scroll(f, s * (half - .46), 3.02, 0, .3, s > 0 ? .4 : Math.PI - .4, .05, IRON, s); scroll(f, s * .82, 4.5, 0, .24, s > 0 ? -1.2 : Math.PI + 1.2, .045, IRON, s); }
  const y = 4.2; ring(f, 0, y, 0, .56, 18, .09, IRON); ring(f, 0, y, 0, .48, 16, .035, TIP); SIGNS[sign]?.(f, 0, y, 1.05); f.block(0, y + .58, 0, .12, .12, .12, IRON); f.block(0, y + .7, 0, .07, .3, .07, TIP); f.block(0, y + .8, 0, .16, .05, .16, TIP);
  f.block(0, y - .98, 0, .03, .42, .03, IRON); f.block(0, y - 1.04, 0, .3, .05, .3, IRON); f.block(0, y - 1.34, 0, .19, .3, .19, lamp, true); for (const a of [-1, 1]) for (const b of [-1, 1]) f.block(a * .115, y - 1.35, b * .115, .03, .32, .03, IRON); f.block(0, y - 1.39, 0, .28, .05, .28, IRON);
}
// One leaf, hinged at the origin and reaching along +x: its top sweeps up to the middle, spears through it.
export function gateLeaf(v, wide = 2.38) {
  const f = { block: (...a) => v.block(...a), slab: (...a) => v.slab(...a) }, top = (t) => 2.0 + .72 * t ** 1.7, rail = (y, w = .07) => v.block(wide / 2, y, 0, wide, w, .07, IRON);
  v.block(.04, .08, 0, .1, 2.08, .1, IRON); v.block(wide - .04, .08, 0, .09, 2.72, .09, IRON); v.block(.04, 2.16, 0, .13, .1, .13, TIP); v.block(wide - .04, 2.8, 0, .12, .1, .12, TIP);
  for (const y of [.16, .66, 1.22]) rail(y); for (let i = 0; i < 8; i++) strut(f, [wide * i / 8, top(i / 8), 0], [wide * (i + 1) / 8, top((i + 1) / 8), 0], .085, IRON);
  for (let i = 1; i < 9; i++) { const x = wide * i / 9, h = top(i / 9); v.block(x, .18, 0, .045, h + .06, .045, IRON); v.block(x, h + .2, 0, .085, .07, .085, TIP); v.block(x, h + .27, 0, .05, .13, .05, TIP); }
  // Rings along its foot, a pair of scrolls over the middle rail, and half a roundel at the lock.
  for (let i = 0; i < 9; i++) ring(f, wide * (i + .5) / 9, .44, 0, .115, 7, .03, i % 2 ? TIP : IRON);
  for (const s of [-1, 1]) scroll(f, wide * .5 + s * .36, 1.56, 0, .33, s > 0 ? Math.PI * .5 : Math.PI * .5, .05, IRON, s); f.block(wide * .5, 1.2, 0, .1, .14, .1, TIP);
  ring(f, wide, 1.56, 0, .36, 9, .055, TIP, Math.PI / 2, Math.PI * 1.5); v.block(wide - .13, .98, 0, .2, .3, .13, 0x2a2430); v.block(wide - .13, 1.08, 0, .07, .09, .16, TIP);
}

// Every gate, standing on `scene` in world units. set(id, open) swings one; tick(dt) moves them.
export function createVillageGates(scene, groundAt) {
  const gates = new Map(), leafModel = (() => { const v = new Voxels(); gateLeaf(v); return v; })();
  for (const g of VILLAGE_GATES) {
    const [x, z] = spread(g.x, g.z), y = groundAt(x * K, z * K) / K, along = g.into[1] ? "x" : "z", group = new THREE.Group(), v = new Voxels(); group.name = "Gate to the " + g.id; group.scale.setScalar(K); group.position.set(x * K, y * K, -z * K);
    gatePiers(frame(realm(v), 0, 0, g.into[1] ? "south" : "west"), g, seeded(211 + g.id.length)); group.add(v.build({ glow: 1.35 }));
    // A leaf reaches along +x at no turn, north at a quarter, west at a half.
    const into = Math.atan2(g.into[1], g.into[0]), leaves = [-1, 1].map((s) => { const shut = along === "x" ? (s < 0 ? 0 : Math.PI) : s < 0 ? Math.PI / 2 : -Math.PI / 2, way = Math.atan2(Math.sin(into - shut), Math.cos(into - shut)), leaf = leafModel.build({}); leaf.position.set(along === "x" ? s * (GATE_PIER.out - .5) : 0, 0, along === "z" ? -s * (GATE_PIER.out - .5) : 0); leaf.rotation.y = shut; group.add(leaf); return { leaf, shut, open: shut + Math.sign(way) * OPEN }; });
    scene.add(group); gates.set(g.id, { group, leaves, open: null, moving: false });
  }
  return {
    gates, groups: [...gates.values()].map((g) => g.group),
    show(on) { for (const g of gates.values()) g.group.visible = on; },
    // Its groups are let go of by whoever built the world; nothing here may move a leaf after that.
    clear() { gates.clear(); },
    set(id, open) { const g = gates.get(id); if (!g || g.open === open) return; const first = g.open === null; g.open = open; g.moving = !first; if (first) for (const l of g.leaves) l.leaf.rotation.y = open ? l.open : l.shut; },
    tick(dt) { for (const g of gates.values()) { if (!g.moving) continue; g.moving = false; for (const l of g.leaves) { const to = g.open ? l.open : l.shut, by = to - l.leaf.rotation.y; if (Math.abs(by) < .004) l.leaf.rotation.y = to; else { l.leaf.rotation.y += by * Math.min(1, dt * 1.6); g.moving = true; } } } },
  };
}
