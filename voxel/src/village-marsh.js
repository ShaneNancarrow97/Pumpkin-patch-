// Mirror Marsh: boards on posts from the road out to its islands, three houses on stilts under crooked shingle roofs, a
// broken moon gate, a boat at its mooring, lily pads and reeds, and the dark rock its observatory stands on. Where it
// all goes is in content/village-marsh.js. Sizes are design units.
import { seeded, vary } from "./voxels.js";
import { strut, gableRoof } from "./village-roofs.js";
import { hang, GILT } from "./village-canvas.js";
import { C, shade, frame, realm, lantern, mothRelief, onWall, wallTurn, reeds, fern, flower, bush, deadTree, spookyTree, glowShroom } from "./village-models.js";
import { turned, herbPot } from "./village-furniture.js";
import { WALK, MARSH_WALKS, MARSH_HUTS, MARSH_GATE, MARSH_BOAT, MARSH_WATER, onMarshWalk, inMarshBody } from "./content/village-marsh.js";

const TAU = Math.PI * 2, pick = (list, r) => list[(r() * list.length) | 0];
const TIMBER = [0x6b5a4c, 0x5e4f45, 0x776553, 0x54483f], POST = 0x4a3d36, CORD = 0x9a8662, MOSSY = 0x5d6644, IRON = 0x322d39;
const board = (f, x, y, z, w, h, d, c, o = {}) => f.slab ? f.slab(x, y, z, w, h, d, c, { ...o, whole: true }) : f.block(x, y - h / 2, z, w, h, d, c);
// A rope that hangs a little between two points.
const rope = (f, a, b, sag, w = .035, n = 4) => { const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; for (let i = 0; i < n; i++) strut(f, at(i / n), at((i + 1) / n), w, CORD); };

// ---- Rock --------------------------------------------------------------------------------------------------------------
// One bay of a rock face `seg` wide between lo and hi, looking the way (nx, nz) does (z north). v writes in three's own
// directions. Nothing on it is square: facets lean back and overlap, heavier at the foot, under a lip of flatter stone.
const ROCK = [0x4f495f, 0x59526c, 0x453f54, 0x645c77, 0x57505f], LIP = [0x6c6480, 0x5f5872];
const lump = (a, b) => Math.sin(a * 1.3 + Math.sin(b * 1.7) * 1.2) * .5 + Math.sin(a * 2.9 - b * 2.3 + 1.1) * .3 + Math.sin(b * 4.1 + a * .7) * .2;   // ledges and hollows, -1 to 1
// tones, lips: its colours; grain: how large its stones run; lip: whether it ends in a ledge with things growing on it.
export function rockFace(v, { x, z, nx, nz, lo, hi, seg, tones = ROCK, lips = LIP, grain = 1, lip = true, core = true }, r) {
  const yaw = wallTurn(nx, nz), tx = -nz, tz = nx, along = Math.abs(nz) > .5, at = (s, out) => [x + tx * s + nx * out, -(z + tz * s + nz * out)], high = hi - lo, here = x * tx + z * tz;
  if (core) { const [a, b] = at(0, -.4); v.block(a, lo - .6, b, along ? seg + .12 : 1, high + .46, along ? 1 : seg + .12, 0x2b2536); }
  const stone = (s, y, out, w, h, d, c, wild) => { const [a, b] = at(s, out); v.slab(a, y, b, w, h, d, c, { yaw: yaw + (r() - .5) * wild, pitch: -.05 - r() * .34, roll: (r() - .5) * wild * .8, whole: true }); };
  // Courses of uneven height, each stone its own width; a few great ones span two.
  for (let y = lo - .45; y < hi - .12; ) {
    const step = Math.min(hi - y, (.3 + r() * .34) * grain), t = (y - lo) / Math.max(1, high); let s = -seg / 2 - r() * .3;
    while (s < seg / 2) {
      const w = (.42 + r() * r() * 1.1) * grain, big = r() < .16, l = lump(here + s, y), out = .16 * (1 - t) + .02 + l * .24, dark = .8 + .22 * Math.min(1, Math.max(0, t * 1.4)) + l * .14;
      stone(s + w / 2, y + step / 2, out, w * (big ? 1.5 : 1.14), step * (big ? 1.9 : 1.26), .5 + r() * .4, shade(vary(pick(tones, r), .08, r), dark), big ? .5 : .74); s += w * .94;
    }
    y += step * .92;
  }
  if (!lip) return;
  // The lip, with moss along it, and whatever has seeded itself there.
  for (let s = -seg / 2; s < seg / 2; ) { const w = .6 + r() * .8, [a, b] = at(s + w / 2, -.16 + lump(here + s, hi) * .16); v.slab(a, hi - .07, b, w * 1.12, .2 + r() * .12, .9 + r() * .2, vary(pick(lips, r), .08, r), { yaw: yaw + (r() - .5) * .34, pitch: (r() - .5) * .14, roll: (r() - .5) * .12, whole: true }); s += w; }
  if (v.grow) for (let i = 0; i < 3; i++) if (r() < .42) { const k = r(), [p, q] = at((r() - .5) * seg, k < .75 ? -.1 + r() * .24 : .2); v.grow(k < .45 ? "tuft" : k < .75 ? "fern" : "trail", p, q, { y: hi + (k < .75 ? .04 : .02), ramp: k < .45 ? "pine" : "hedge", size: k < .75 ? .55 + r() * .45 : .4 + r() * .35, shape: (r() * 16) | 0, turn: k < .75 ? r() * TAU : yaw, light: .3 + r() * .3, warm: r() * .5 }); }
}
// A boulder: three or four slabs through one another.
export function boulder(f, x, y, z, k, r, colours = ROCK) {
  for (let i = 0; i < 4; i++) board(f, x + (r() - .5) * .3 * k, y + (.26 + i * .07) * k, z + (r() - .5) * .3 * k, (1.1 - i * .16) * k, (.62 - i * .04) * k, (.9 - i * .1) * k, vary(pick(colours, r), .08, r), { yaw: r() * TAU, pitch: (r() - .5) * .5, roll: (r() - .5) * .5 });
}

// ---- Boards ------------------------------------------------------------------------------------------------------------
// One walk: planks laid across its line, rounding out over its landings, on posts with a rope strung between them and a
// lantern every so often. w writes on the map (z north), heights absolute.
export function boardwalk(w, { line, landings = [], bare = false }, r) {
  const lengths = [0]; for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const L = lengths[lengths.length - 1], top = WALK.y + .035;
  const on = (s) => { let i = 1; while (i < line.length - 1 && lengths[i] < s) i++; const a = line[i - 1], b = line[i], t = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1]), d = Math.hypot(b.x - a.x, b.z - a.z); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / d, dz: (b.z - a.z) / d }; };
  // How far the boards reach to one side at a point: their own half, or out to a landing's rim.
  const reach = (p, side) => { let far = bare ? .72 : WALK.half - .04; const ux = p.dz * side, uz = -p.dx * side; for (const l of landings) { const ox = p.x - l.x, oz = p.z - l.z, b = ox * ux + oz * uz, c = ox * ox + oz * oz - l.r * l.r, q = b * b - c; if (q > 0) far = Math.max(far, -b + Math.sqrt(q)); } return far; };
  for (let s = 0; s < L; ) {
    const deep = .25 + r() * .1, p = on(Math.min(L, s + deep / 2)), left = reach(p, -1) + (r() - .5) * .12, right = reach(p, 1) + (r() - .5) * .12, mid = (right - left) / 2, c = r() < .12 ? MOSSY : pick(TIMBER, r);
    board(w, p.x + p.dz * mid, top - .035 + (r() - .5) * .018, p.z - p.dx * mid, left + right, .07, deep, vary(c, .1, r), { yaw: Math.atan2(p.dx, p.dz) + (r() - .5) * .035, roll: (r() - .5) * .012 }); s += deep + .02 + r() * .012;
  }
  // Two beams beneath, and the posts they are pegged to.
  for (const side of [-1, 1]) for (let i = 0; i + 1 < line.length; i += 2) { const a = line[i], b = line[Math.min(line.length - 1, i + 2)], p = on(lengths[i]), o = (bare ? .5 : .98) * side; strut(w, [a.x + p.dz * o, top - .15, a.z - p.dx * o], [b.x + p.dz * o, top - .15, b.z - p.dx * o], .12, POST, .16); }
  if (bare) { for (const s of [.2, L - .2]) { const p = on(s); for (const side of [-1, 1]) w.block(p.x + p.dz * side * .6, MARSH_WATER - .7, p.z - p.dx * side * .6, .14, .9, .14, POST); } return; }
  const n = Math.max(2, Math.round(L / 2.05)), tops = { [-1]: null, [1]: null }; let hung = 0;
  for (let i = 0; i <= n; i++) for (const side of [-1, 1]) {
    const p = on(Math.min(L - .02, Math.max(.02, i / n * L))), far = reach(p, side) - .02, x = p.x + p.dz * side * far, z = p.z - p.dx * side * far, high = .92 + (r() - .5) * .12, lean = (r() - .5) * .07;
    board(w, x + lean * .4, (top + high + MARSH_WATER - .7) / 2, z, .16, high + top - MARSH_WATER + .7, .16, vary(POST, .1, r), { yaw: r() * .5, roll: lean }); board(w, x + lean, top + high + .02, z, .21, .07, .21, vary(shade(POST, 1.35), .08, r), { yaw: r() * .5 });
    const cap = [x + lean, top + high - .12, z]; if (tops[side]) { const [a, b] = [tops[side], cap], d = Math.hypot(a[0] - b[0], a[2] - b[2]); rope(w, a, b, .1 + d * .03); rope(w, [a[0], a[1] - .36, a[2]], [b[0], b[1] - .36, b[2]], .07 + d * .02, .028); } tops[side] = cap;
    for (const y of [top + high - .14, top + high - .5]) w.block(x + lean, y, z, .19, .06, .19, CORD);
    // A lantern on a hook, first one side and then the other.
    if ((i + (side > 0 ? 0 : 2)) % 4 === 1) { hung++; const X = x + lean - p.dz * side * .02; strut(w, [X, top + high, z], [X, top + high + .56, z], .06, IRON); strut(w, [X, top + high + .54, z], [X - p.dz * side * .3, top + high + .6, z + p.dx * side * .3], .05, IRON); lantern(w, X - p.dz * side * .3, top + high + .14, z + p.dx * side * .3, .72); }
  }
  // Somebody's coil of rope.
  for (const l of landings) for (let k = 0; k < 3; k++) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU, q = .27 - k * .03; strut(w, [l.x - 1.05 + Math.cos(a) * q, top + .04 + k * .055, l.z + .9 + Math.sin(a) * q], [l.x - 1.05 + Math.cos(b) * q, top + .04 + k * .055, l.z + .9 + Math.sin(b) * q], .055, k % 2 ? CORD : shade(CORD, .86)); }
  return hung;
}

// ---- Houses on stilts ----------------------------------------------------------------------------------------------------
const KEEPERS = {
  fisher: { wall: [0x5d5a66, 0x6a6672, 0x53505c], roof: [0x4b5a55, 0x566661, 0x42504c, 0x5f6f66], trim: 0x8a7a66, shutter: 0x3f6470, door: 0x3a5a68 },
  lamps: { wall: [0x6a5444, 0x75604e, 0x5e4a3c], roof: [0x5a4a6a, 0x665478, 0x4e405e, 0x705c80], trim: 0x9a8264, shutter: 0x7a4a5a, door: 0x6a3040 },
  herbs: { wall: [0x5f6350, 0x6b6f5a, 0x545846], roof: [0x5a6440, 0x667049, 0x4e5838, 0x737a4e], trim: 0x8f8060, shutter: 0x6a5a86, door: 0x4a4070 },
};
export function stiltHouse(f, r, kind = "fisher") {
  const P = KEEPERS[kind], D = 1.05, W = 2.7, Z = 2.5, cz = -.4, H = 1.92, hw = W / 2, hz = Z / 2, top = D + H;
  // Stilts splayed in the mud, tied across with whatever was to hand.
  for (const [x, z] of [[-1.62, -1.6], [1.62, -1.6], [-1.66, .1], [1.66, .1], [-1.62, 1.82], [1.62, 1.82]]) { strut(f, [x * 1.1, -1.5, z * 1.06], [x, D - .05, z], .19, vary(POST, .1, r)); board(f, x * 1.07, -.55, z * 1.04, .26, .16, .26, MOSSY, { yaw: r() }); }
  for (const s of [-1, 1]) { strut(f, [s * 1.7, -.3, -1.6], [s * 1.66, .78, .1], .08, POST); strut(f, [s * 1.7, .72, .1], [s * 1.68, -.3, 1.8], .08, POST); } strut(f, [-1.66, -.2, -1.62], [1.62, .74, -1.62], .08, POST);
  // The deck: joists, then boards end to end, none of them quite the same length.
  for (const x of [-1.5, 0, 1.5]) f.block(x, D - .2, .05, .14, .16, 4.0, POST);
  for (let i = 0; i < 13; i++) { const z = -1.88 + i * .313; board(f, (r() - .5) * .06, D - .01, z, 3.9 + (r() - .5) * .14, .08, .295, vary(r() < .1 ? MOSSY : pick(TIMBER, r), .1, r), { yaw: (r() - .5) * .02 }); }
  // Walls of upright boards over a dark core, corner posts, and a rail under the eaves.
  f.block(0, D, cz, W - .16, H, Z - .16, 0x2a2028);
  for (let i = 0; i < 10; i++) { const u = -hw + (i + .5) * W / 10; for (const s of [-1, 1]) { if (s > 0 && u > -1.06 && u < -.16) continue; board(f, u, D + H / 2 + (r() - .5) * .04, cz + s * hz, W / 10 - .015, H + .02, .08, vary(pick(P.wall, r), .08, r), { yaw: s > 0 ? 0 : Math.PI, roll: (r() - .5) * .02 }); } }
  for (let i = 0; i < 9; i++) { const u = -hz + (i + .5) * Z / 9; for (const s of [-1, 1]) board(f, s * hw, D + H / 2 + (r() - .5) * .04, cz + u, Z / 9 - .015, H + .02, .08, vary(pick(P.wall, r), .08, r), { yaw: s * Math.PI / 2, roll: (r() - .5) * .02 }); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) board(f, s * hw, D + H / 2, cz + e * hz, .17, H + .04, .17, POST, { roll: s * .012 }); for (const s of [-1, 1]) f.block(0, top - .14, cz + s * (hz + .05), W + .1, .12, .08, POST);
  // The door: three broad planks under a curved head, a round light in it, and strap hinges.
  { const x = -.61, z = cz + hz; for (let i = 0; i < 3; i++) board(f, x + (i - 1) * .27, D + .8 + (i === 1 ? .04 : 0), z + .02, .255, 1.6 + (i === 1 ? .08 : 0), .08, vary(P.door, .09, r)); for (const s of [-1, 1]) board(f, x + s * .47, D + .82, z + .05, .11, 1.68, .13, P.trim); for (const s of [-1, 1]) board(f, x + s * .23, D + 1.7, z + .06, .52, .12, .14, P.trim, { roll: -s * .22 }); f.block(x, D + 1.72, z + .06, .16, .12, .15, shade(P.trim, 1.15));
    for (const y of [.36, 1.22]) f.block(x - .14, D + y, z + .07, .5, .06, .03, IRON); f.block(x, D + 1.08, z + .06, .27, .27, .03, IRON); f.block(x, D + 1.115, z + .075, .2, .2, .03, 0xf0ac58, true); f.block(x, D + 1.115, z + .092, .03, .2, .012, IRON); f.block(x + .28, D + .74, z + .08, .07, .07, .05, C.brass); f.block(x, D + .03, z + .3, .84, .035, .44, shade(P.shutter, .8)); }
  // A lit window in front, a smaller one each side.
  const pane = (g, x, y, w, h) => { g.block(x, y - .06, .02, w + .14, h + .12, .05, P.trim); for (const s of [-1, 1]) for (const k of [0, 1]) g.block(x + s * w / 4, y + k * h / 2 + .01, .05, w / 2 - .03, h / 2 - .03, .02, k ? 0xf6bd70 : 0xeda550, true); g.block(x, y, .06, .035, h, .03, P.trim); g.block(x, y + h / 2 - .02, .06, w, .035, .03, P.trim); g.block(x, y - .11, .1, w + .26, .07, .2, shade(P.trim, .9)); };
  pane(turned(f, 0, cz + hz + .02, 0), .66, D + .78, .78, .7); for (const s of [-1, 1]) board(f, .66 + s * .52, D + 1.12, cz + hz + .1, .2, .78, .04, P.shutter, { yaw: s * .5 }); for (const s of [-1, 1]) pane(turned(f, s * (hw + .02), cz, s * Math.PI / 2, 0, true), .1 * s, D + .86, .56, .54);
  // The roof, crooked with age, its gable to the front, and an iron stovepipe with a bend in it.
  const run = hw + .52, roof = gableRoof(f, r, { y: top - .06, z: cz, along: "z", run, rise: 1.78, long: Z + 1.62, wall: hz - .04, deep: hw - .06, kick: .26, lift: .3, slates: P.roof, trim: P.trim, ridge: shade(P.roof[2], .8), moss: .2, far: .36, course: .32, finials: null });
  // Boards up into the gables, cut to the roof's curve, and a rake board over their ends.
  const low = 1 - hw / run; for (const e of [-1, 1]) {
    for (let k = 0; k < 9; k++) { const t0 = low + (1 - low) * k / 9, t1 = low + (1 - low) * (k + 1) / 9, y0 = roof.at(t0), y1 = roof.at(t1), q = run * (1 - (t0 + t1) / 2) + .02; board(f, 0, (y0 + y1) / 2 - .02, cz + e * (hz + .01), q * 2, y1 - y0 - .008, .09, vary(pick(P.wall, r), .08, r)); }
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const t0 = low + (1 - low) * k / 6, t1 = low + (1 - low) * (k + 1) / 6; strut(f, [s * run * (1 - t0), roof.at(t0) - .09, cz + e * (hz + .08)], [s * run * (1 - t1), roof.at(t1) - .09, cz + e * (hz + .08)], .07, shade(P.trim, .82), .2); }
  }
  f.block(0, top + .4, cz + hz + .07, .5, .5, .05, P.trim); f.block(0, top + .46, cz + hz + .09, .38, .38, .03, 0xe8a04c, true); f.block(0, top + .46, cz + hz + .11, .035, .38, .02, P.trim); f.block(0, top + .63, cz + hz + .11, .38, .035, .02, P.trim);
  strut(f, [-.86, top + .5, cz - .5], [-.9, top + 1.35, cz - .5], .2, IRON); strut(f, [-.9, top + 1.3, cz - .5], [-1.1, top + 1.62, cz - .5], .2, IRON); strut(f, [-1.1, top + 1.56, cz - .5], [-1.1, top + 2.1, cz - .5], .2, IRON); f.block(-1.1, top + 2.12, cz - .5, .34, .05, .34, shade(IRON, 1.4)); f.block(-1.1, top + 2.22, cz - .5, .28, .05, .28, IRON); f.mark?.("smoke", -1.1, top + 2.2, cz - .5);
  // A rail of rough poles with a gap for the steps, which come down on two strings.
  const posts = [[-1.84, 1.95], [-1.36, 1.95], [-.2, 1.95], [.86, 1.95], [1.84, 1.95], [-1.84, .95], [1.84, .95]].map(([x, z]) => { const h = .74 + r() * .08; board(f, x, D + h / 2, z, .1, h, .1, vary(POST, .1, r), { roll: (r() - .5) * .08 }); return [x, D + h - .05, z]; }), rail = (a, b) => { strut(f, posts[a], posts[b], .075, pick(TIMBER, r)); strut(f, [posts[a][0], D + .36, posts[a][2]], [posts[b][0], D + .4, posts[b][2]], .055, pick(TIMBER, r)); };
  rail(0, 1); rail(2, 3); rail(3, 4); rail(0, 5); rail(4, 6); for (const s of [-1, 1]) strut(f, [s * 1.84, D + .7, .95], [s * 1.36, D + .74, .82], .07, TIMBER[1]);
  for (const s of [-1, 1]) strut(f, [-.78 + s * .46, D - .06, 2.02], [-.78 + s * .5, .02, 3.05], .1, POST, .16); for (let k = 0; k < 4; k++) board(f, -.78, D - .2 - k * .235, 2.18 + k * .25, 1.04, .07, .27, vary(pick(TIMBER, r), .1, r), { roll: (r() - .5) * .03 });
  // A lantern by the door, and the keeper's own things.
  strut(f, [-1.2, top - .12, cz + hz], [-1.2, top - .1, cz + hz + .36], .05, IRON); lantern(f, -1.2, top - .62, cz + hz + .36, .82); SORTS[kind](f, r, { D, top, hw, hz, cz, roof });
}
const SORTS = {
  // Nets hung out to dry, floats, a rod against the wall, a keg and the evening's catch.
  fisher(f, r, { D, hw, hz, cz }) {
    for (let i = 0; i < 5; i++) { const x0 = -.2 + i * .21, x1 = x0 + .21, y = D + .74 - Math.sin((i + .5) / 5 * Math.PI) * .06; hang(f, [[x0, D + .04 + (i % 2) * .08, 2.06 + (i % 2) * .05], [x1, D + .1 - (i % 2) * .05, 2.06 + ((i + 1) % 2) * .05], [x1, y, 1.99], [x0, y, 1.99]], i % 2 ? 0x8a7c5c : 0x7a6d52, { thin: .7, at: [i * .21, 0] }); }
    for (const [x, y, c] of [[-.12, .5, 0xb8502e], [.3, .3, 0xe0b04a], [.76, .56, 0xb8502e]]) { f.block(x, D + y - .08, 2.13, .13, .15, .13, c); f.block(x, D + y - .03, 2.13, .14, .04, .14, 0xf0e4cc); }
    strut(f, [hw + .2, D, .7], [hw + .34, D + 2.5, .1], .045, 0xa07a4a); f.block(hw + .24, D + .5, .58, .09, .13, .13, IRON); strut(f, [hw + .34, D + 2.48, .1], [hw + .72, D + 1.5, .7], .012, 0xd8d0c0);
    f.block(1.45, D, .55, .46, .56, .46, 0x6a4c34); for (const y of [.08, .4]) f.block(1.45, D + y, .55, .5, .055, .5, IRON); board(f, 1.45, D + .6, .55, .4, .05, .3, 0xb9bcc6, { yaw: .4 }); for (let i = 0; i < 2; i++) { board(f, 1.42 + i * .08, D + .65, .5 + i * .1, .28, .05, .1, 0x8fa6b8, { yaw: .3 + i * .3 }); }
    f.block(-1.55, D, 1.2, .5, .34, .4, 0x7c6044); for (const y of [.05, .22]) f.block(-1.55, D + y, 1.41, .52, .06, .03, 0x5a4430);
  },
  // Lamps for every walk in the marsh, waiting to go out: on hooks along the eaves, on a stand, and one being mended.
  lamps(f, r, { D, top, hw, hz, cz }) {
    strut(f, [.1, top - .06, cz + hz + .46], [1.5, top - .06, cz + hz + .46], .06, POST); for (const [x, y, k] of [[.24, .5, .62], [.68, .62, .74], [1.12, .46, .6], [1.46, .56, .68]]) { f.block(x, top - y + .5 * k, cz + hz + .46, .025, y - .5 * k, .025, IRON); lantern(f, x, top - y - .06, cz + hz + .46, k); }
    f.block(1.42, D, .8, .6, .5, .5, 0x6a4c34); f.block(1.42, D + .5, .8, .7, .05, .58, 0x8c6a48); lantern(f, 1.32, D + .55, .8, .66, false); f.block(1.62, D + .55, .72, .1, .16, .1, 0x7f98a8); f.block(1.62, D + .71, .72, .06, .05, .06, C.brass); lantern(f, -1.6, D, 1.4, .8); for (const [x, z, c] of [[-1.62, .62, 0x5fa0a8], [-1.5, .86, 0xc08a4a]]) { f.block(x, D, z, .2, .2, .2, c, true); f.block(x, D + .2, z, .1, .06, .1, IRON); }
  },
  // Bunches drying under the eaves, pots along the rail, a wide basket, and vines up the corner.
  herbs(f, r, { D, top, hw, hz, cz }) {
    strut(f, [-.1, top - .04, cz + hz + .42], [1.5, top - .04, cz + hz + .42], .05, POST); [0x7d9b65, 0xb7a0d8, 0x94a777, 0xd98a5a, 0x6f9360, 0xc9b06a].forEach((c, i) => { const x = .04 + i * .27, long = .3 + (i % 3) * .06; f.block(x, top - .14, cz + hz + .42, .05, .1, .05, CORD); board(f, x, top - .2 - long / 2, cz + hz + .42, .17, long, .13, c, { roll: (r() - .5) * .16 }); board(f, x, top - .26 - long, cz + hz + .42, .23, .16, .17, shade(c, 1.12), { roll: (r() - .5) * .2 }); });
    for (const [x, z, k] of [[-1.6, 1.6, .9], [-1.62, 1.18, .72], [1.62, 1.5, .95], [1.6, 1.05, .7], [.36, 1.7, .66]]) herbPot(f, x, D, z, r, k);
    f.block(1.3, D, .62, .5, .24, .42, 0xa8824e); f.block(1.3, D + .24, .62, .56, .05, .48, 0xc09a60); for (let i = 0; i < 6; i++) f.block(1.14 + (i % 3) * .16, D + .28, .54 + (i > 2 ? .16 : 0), .12, .1, .12, i % 2 ? 0xc65a34 : 0xe0a83c);
    onWall(f, "climber", hw + .06, cz + .5, r, { turn: Math.PI / 2, y: D, size: .82 }); onWall(f, "creeper", -hw - .06, cz - .5, r, { turn: -Math.PI / 2, y: D, size: .74 });
  },
};

// ---- The moon gate -------------------------------------------------------------------------------------------------------
// A ring of cut stone with a third of it fallen, the village's moth at its head and a lamp hung in the opening.
export function moonGate(f, r, R = MARSH_GATE.R) {
  const stone = [0x9a91a4, 0x8d859a, 0xa69dae, 0x817990], cy = 1.62, n = 22, gone = (a) => a > .3 && a < 1.06;
  for (const s of [-1, 1]) { f.block(s * (R + .3), -.9, 0, 1.0, .95, 1.0, vary(stone[3], .05, r)); f.block(s * (R + .3), .05, 0, .86, .26, .86, vary(stone[2], .05, r)); }
  for (let i = 0; i < n; i++) { const a = -.78 + (i + .5) / n * (Math.PI + 1.56); if (gone(a)) continue; const ragged = gone(a + .2) || gone(a - .2), q = R + .3, w = (R + .3) * (Math.PI + 1.56) / n * (ragged ? .8 : 1) - .02; board(f, Math.cos(a) * q, cy + Math.sin(a) * q, 0, w, ragged ? .46 : .6, ragged ? .56 : .7, vary(pick(stone, r), .06, r), { roll: a - Math.PI / 2 + (ragged ? (r() - .5) * .2 : 0) }); if (!ragged && i % 2) board(f, Math.cos(a) * (R + .64), cy + Math.sin(a) * (R + .64), 0, w * 1.02, .1, .8, vary(stone[2], .05, r), { roll: a - Math.PI / 2 }); }
  for (const z of [-.38, .38]) board(f, 0, cy + R + .3, z, .5, .66, .1, 0x9a91a6); mothRelief(f, 0, cy + R + .02, .46, .62, GILT); mothRelief(f, 0, cy + R + .02, -.46, .62, GILT);
  // What fell, lying where it landed.
  for (const [x, y, z, k] of [[2.5, -.06, .9, 1], [2.95, -.1, .1, .8], [1.95, -.12, 1.3, .62], [2.7, .36, .5, .6]]) board(f, x, y + .2, z, .62 * k, .5 * k, .66 * k, vary(pick(stone, r), .07, r), { yaw: r() * TAU, pitch: (r() - .5) * .7, roll: (r() - .5) * .8 });
  for (let i = 0; i < 4; i++) f.block(-.62, cy + R - .1 - i * .13, 0, .025, .1, .05, IRON); lantern(f, -.62, cy + R - 1.02, 0, .95);
  for (const [x, size, z] of [[-1.55, .36, .4], [-.95, .24, .4], [-1.4, .42, -.4]]) onWall(f, "trail", x, z, r, { turn: z > 0 ? 0 : Math.PI, y: cy + Math.sqrt(Math.max(.1, (R + .62) ** 2 - x * x)), size });
}

// ---- The boat --------------------------------------------------------------------------------------------------------------
// A rowing boat riding at the end of its line: strakes bent round her ribs, two thwarts, oars shipped and a lamp at the bow.
export function rowingBoat(f, r) {
  const N = 8, half = (t) => .56 * (1 - Math.abs(t) ** 2.6 * (t > 0 ? 1 : .55)), sheer = (t) => .4 + t * t * (t > 0 ? .3 : .12), X = (t) => t * 1.45, paint = [0x6f3038, 0x4a5a62, 0x6f3038];
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const a = -1 + i / N * 2, b = -1 + (i + 1) / N * 2; for (let k = 0; k < 3; k++) { const q = .62 + k * .19, y = (t) => -.06 + (sheer(t) + .06) * (k + .5) / 3; strut(f, [s * half(a) * q, y(a), X(a)], [s * half(b) * q, y(b), X(b)], .05, vary(paint[k], .06, r), .17); } strut(f, [s * half(a) * 1.03, sheer(a) + .02, X(a)], [s * half(b) * 1.03, sheer(b) + .02, X(b)], .09, 0xb08a58, .06); }
  board(f, 0, .02, 0, .62, .06, 2.3, 0x5a4636); f.block(0, 0, -1.42, .62, .5, .07, 0x5c2a32); board(f, 0, .5, 1.42, .1, .62, .12, 0xb08a58, { pitch: -.2 });
  for (const z of [-.75, .25]) f.block(0, .27, z, .98, .055, .28, 0x9a7a52); for (const s of [-1, 1]) { strut(f, [s * .16, .36, -1.2], [s * .24, .42, .95], .045, 0xc09a66); board(f, s * .25, .43, 1.12, .17, .03, .42, 0xc09a66, { pitch: -.03 }); f.block(s * .57, .42, -.3, .05, .12, .05, C.brass); }
  strut(f, [0, .66, 1.42], [0, 1.24, 1.5], .05, POST); strut(f, [0, 1.22, 1.5], [0, 1.26, 1.78], .045, IRON); lantern(f, 0, .8, 1.78, .72); f.block(-.1, .06, -1.0, .4, .2, .3, 0x7c6044);
}

// ---- All of it --------------------------------------------------------------------------------------------------------------
// v: the batch, on the design grid as placed. R: a writer that stands things on the ground. H, isWater, islands, road(x, z,
// more): what the ground is. skip: islands somebody else dresses.
export function buildMarsh({ v, R, H, isWater, islands, road, tower }) {
  const r = seeded(1213), M = realm(v), clear = (x, z, more) => !road(x, z, more) && !onMarshWalk(x, z, more) && !inMarshBody(x, z, more);
  for (const w of MARSH_WALKS) boardwalk(M, w, r);
  for (const h of MARSH_HUTS) stiltHouse(frame(v, h.x, h.z, h.facing, H(h.x, h.z)), r, h.id);
  moonGate(frame(v, MARSH_GATE.x, MARSH_GATE.z, MARSH_GATE.facing, WALK.y), r);
  { const b = MARSH_BOAT, w = frame(v, b.x, b.z, "south", MARSH_WATER - .02); rowingBoat(turned(w, 0, 0, b.turn), r); }
  // Each island: reeds round its rim, and ferns, moss, shining caps and a dead tree or two inland.
  for (const I of islands) {
    const isTower = Math.hypot(I.x - tower.x, I.z - tower.z) < 2, on = (a, d) => [I.x + Math.cos(a) * I.rx * d, I.z + Math.sin(a) * I.rz * d], round = Math.PI * (I.rx + I.rz);
    for (let i = 0, n = Math.round(round / .62); i < n; i++) { const a = (i + r() * .8) / n * TAU, [x, z] = on(a, isTower ? 1.02 + r() * .08 : .9 + r() * .14), k = r(); if (!clear(x, z, .5) || isTower && z < 118.2 && Math.abs(x - tower.x) < 3.4) continue; if (k < .62) reeds(R, x, z, r, .8 + r() * .35); else if (k < .74) fern(R, x, z, r, "pine", .9 + r() * .4); }
    if (isTower) continue;
    for (let i = 0, n = Math.round(I.rx * I.rz * .85); i < n; i++) { const [x, z] = on(r() * TAU, Math.sqrt(r()) * .82), k = r(), size = r(); if (!clear(x, z, k < .1 ? 1.3 : .55)) continue; if (k < .1) (size < .6 ? deadTree : spookyTree)(R, x, z, .85 + size * .5, r); else if (k < .4) fern(R, x, z, r, size < .5 ? "pine" : "hedge", .8 + size * .5); else if (k < .56) bush(R, x, z, .55 + size * .3, r, [0x3f5a4a, 0x4a6a52]); else if (k < .7) glowShroom(R, x, z, r, 0x7fe8d0); else if (k < .9) flower(R, x, z, size < .5 ? 0x8a78d8 : 0xd8c8f0, r, .9); else boulder(R, x, 0, z, .5 + size * .5, r); }
  }
  // Reeds along both banks and in the shallows by the road, and lilies wherever the water lies open.
  for (let i = 0; i < 150; i++) { const x = 40 + r() * 82, z = r() < .5 ? 115.2 + r() * .7 : 128.1 + r() * .8, size = .75 + r() * .4; if (clear(x, z, .6) && !(x > 82 && x < 88 && z < 118)) reeds(R, x, z, r, size); }
  if (R.grow) for (let i = 0; i < 260; i++) { const x = 40 + r() * 81, z = 115.4 + r() * 13, k = r(), q = r(), turn = r() * TAU; if (!isWater(x, z) || !clear(x, z, .7) || [[.7, 0], [-.7, 0], [0, .7], [0, -.7]].some(([a, b]) => !isWater(x + a, z + b)) || Math.sin(x * .55) + Math.sin(z * .8 + x * .2) < -.1) continue; R.grow("lily", x, z, { y: MARSH_WATER + .02 - H(x, z), ramp: k < .3 ? "pine" : "hedge", size: .85 + k * .5, shape: (q * 24) | 0, turn, light: .34 + k * .3, warm: q * .4 }); }
}
