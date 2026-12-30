import * as THREE from "three";
import { FROM, TO, ROUND, findWall } from "./ride-bore.js";
import { stance, joints, highest } from "./ride-legs.js";
import { HIPS } from "./ride-spider.js";

// The holes in the tunnel's wall, and what lives in them.
//
// Each is a tube web: a round hole with a collar of silk, and behind it a spider.
// It is a whole one, whether you see all of it or not: it faces out, its belly to
// one side of the tube, and holds on to the silk inside with its last pair of legs.
// The other six are for you. It waits with them stretched out ahead of it, the tips
// just inside the rim; it feels along the edge; and then it comes up behind them,
// and they fold down over the brick, knees out.
//
// It is afraid of your torch, and gone the moment the beam finds it, until it is
// not afraid any more. The scene tells them when to come, to knock, and to reach.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t), smooth = (a, b, x) => ease(clamp((x - a) / (b - a))), lerp = (a, b, t) => a + (b - a) * t, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2;
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// Its front legs are this many times as long as its hole is wide from the middle, and its body this many times as big; and the three pairs it puts out: how long each is beside the first, and how far round from its belly it sets its feet.
export const LONG = 6.0, SIZE = 7.4, PAIRS = Object.freeze([[1, .28], [.95, .82], [.80, 1.28]].map(Object.freeze));
// How deep the middle of its body lies: waiting (in lengths of a leg), and with its face in the mouth of the hole (in its own size); how far it can throw itself out, holding on behind; and how it hangs its head.
const WAITS = 1.02, HOME = .105, LUNGE = .24, NOD = .30;
// Reaching, each leg keeps to its own side: how far round from straight ahead the pairs go for something.
const LANES = Object.freeze([[-.28, 1.05], [.08, 1.40], [.32, 1.85]].map(Object.freeze));

// The ones that have a part to play. The rest are wherever there is room.
export const CHOSEN = Object.freeze([
  { id: "shaft", s: 2.2, a: ROUND / 2, R: .80, empty: true },
  { id: "first", s: -6.9, side: 1, y: 2.12, R: .165 },
  { id: "ear", s: .62, side: 1, y: 2.40, R: .27, long: 1.86, thick: .60 },
  { id: "friend", s: .95, side: -1, y: 2.28, R: .23, long: 1.75, thick: .62 },
  { id: "larder", s: 3.35, side: -1, y: 2.72, R: .40, long: 2.0 },
  { id: "low", s: 1.7, side: 1, y: 1.12, R: .24, long: 1.65, thick: .66 },
  { id: "behind", s: -1.5, side: 1, y: 2.05, R: .19 },
  { id: "crown", s: .55, side: 1, y: 3.2, R: .13, hangs: true },
  { id: "crown2", s: -.55, side: -1, y: 3.15, R: .12, hangs: true },
  { id: "ahead", s: 4.6, side: 1, y: 3.02, R: .20 },
  { id: "ahead2", s: 5.5, side: -1, y: 2.72, R: .19 },
  { id: "over", s: 3.95, side: -1, y: 3.42, R: .17, hangs: true },
  { id: "over2", s: 5.9, side: 1, y: 2.90, R: .16, hangs: true },
]);

// Where they all are: the chosen ones, then those of a hand's breadth, then the small ones, thickest where the wagon will stand and in swarms round the bigger.
export function scatterDens(bore, { seed = 23, middling = 40, small = 116 } = {}) {
  const r = dice(seed), out = [], P = V();
  const room = (at, R, gap) => out.every((d) => d.c.distanceTo(at) > (d.R + R) * gap + (d.empty ? .22 : .05));
  const add = (d, s, a, R) => { const c = bore.point(s, a, 0, V()), n = bore.facing(s, a); out.push({ i: out.length, id: null, hangs: false, empty: false, ...d, s, a, R, c, n }); };
  for (const d of CHOSEN) { const { side, y, ...rest } = d; add(rest, d.s, d.a ?? findWall(d.s, side, y), d.R); }
  const dart = (many, size, gap, spread) => { for (let i = 0, got = 0; i < many * 90 && got < many; i++) { const R = size(), thick = r() < spread, s = thick ? .9 + (r() + r() + r() - 1.5) * 4.6 : FROM + .45 + r() * (TO - FROM - .9), a = .62 + r() * (ROUND - 1.24); if (s < FROM + .4 || s > TO - .4) continue; bore.point(s, a, 0, P); if (!room(P, R, gap)) continue; const crown = Math.abs(a - ROUND / 2) < 1.5; add({ hangs: crown && r() < .6 }, s, a, R); got++; } };
  dart(middling, () => .10 + r() * .09, 1.72, .42); const big = out.length, metre = [1, 1];
  for (let i = 0, got = 0; i < small * 40 && got < small * .6; i++) { const d = out[Math.floor(r() * big)], R = .040 + r() * .040; if (d.empty || d.id === "first") continue; const turn = r() * TAU, off = d.R * (1.5 + 1.6 * r()) + R * 1.6; bore.scale(d.s, d.a, metre); const s = d.s + Math.cos(turn) * off / metre[0], a = d.a + Math.sin(turn) * off / metre[1]; if (s < FROM + .4 || s > TO - .4 || a < .5 || a > ROUND - .5) continue; bore.point(s, a, 0, P); if (!room(P, R, 1.22)) continue; add({ hangs: Math.abs(a - ROUND / 2) < 1.3 && r() < .5 }, s, a, R); got++; }
  dart(big + small - out.length, () => .044 + r() * .040, 1.5, .55); return out;
}

// Where a foot is on its way out of a hole. `e` 0 to 1: 0 is in the dark, 1 is down on the wall. It gives how far from the middle (in the hole's radius) and how high over the edge (in the leg's length) it would be, how far the body has to have come up behind it, and how much of the way from there down to its place on the wall it has gone.
// It comes up to the rim, feels along it twice, and only then goes over.
export const RIM = .44, WAY = Object.freeze([[0, .34, -.20], [.18, .74, -.05], [.26, .94, .030], [.33, .88, -.012], [.385, .99, .038], [RIM, .97, .010]]);
export function emerging(e, out = { r: 0, h: 0, up: 0, over: 0 }) {
  if (e >= RIM) { const u = (e - RIM) / (1 - RIM); out.r = WAY[5][1]; out.h = WAY[5][2]; out.up = smooth(0, .52, u); out.over = smooth(.30, 1, u); return out; }
  let i = 0; while (i < WAY.length - 2 && e > WAY[i + 1][0]) i++; const [t0, r0, h0] = WAY[i], [t1, r1, h1] = WAY[i + 1], t = ease(clamp((e - t0) / (t1 - t0))); out.r = r0 + (r1 - r0) * t; out.h = h0 + (h1 - h0) * t; out.up = out.over = 0; return out;
}

// All of them at once. `legs` draws the legs (ride-legs.js), `bodies(place, close, light)` is called for every body there is to see, and `eyes(place, own, thrown, i)` for every pair of jaws that glints in the dark of a hole: how much of itself, and how much in your torch.
export function createDens({ bore, legs, bodies = null, eyes = null, list = scatterDens(bore), seed = 5 }) {
  const r = dice(seed), dens = [], said = [], F = V(), G = V(), K = V(), hip = V(), mid = V(), T0 = V(), T1 = V(), T2 = V(), out = { r: 0, h: 0, up: 0, over: 0 }, metre = [1, 1], M = new THREE.Matrix4(), body = { f: V(), u: V(), x: V() }, how = { thick: 1, hole: null, knee: null, after: -9 };
  // How one of them lies: `deep` its middle is under the wall, its front out of the hole and `nod` towards its belly's side.
  const lie = (d, deep, nod) => { const c = Math.cos(nod), q = Math.sin(nod); body.f.copy(d.n).multiplyScalar(c).addScaledVector(d.down, q); body.u.copy(d.n).multiplyScalar(q).addScaledVector(d.down, -c); body.x.copy(d.side); mid.copy(d.c).addScaledVector(d.n, -deep); };
  const joint = (d, f, to = hip) => { const [x, y, z] = HIPS[f.pair], S = d.size; return to.copy(mid).addScaledVector(body.x, x * f.turn * S).addScaledVector(body.u, (y - .094) * S).addScaledVector(body.f, z * S); };
  // Its foot on the wall, so far from the middle of the hole.
  const stand = (d, way, far, to) => { bore.scale(d.s, d.a, metre); bore.point(d.s, d.a + .04, 0, K); bore.point(d.s, d.a - .04, 0, T0); K.sub(T0).normalize(); return bore.point(d.s + way.dot(d.along) * far / metre[0], clamp(d.a + way.dot(K) * far / metre[1], .02, ROUND - .02), .003, to); };
  const pose = stance(0, .5, 0, 0), bends = new Float64Array(12), toward = [0, 0, 0];
  // Part of the way (`q`) to a place, from where its foot is when it holds that leg out straight ahead.
  const bent = (d, l, to, q, out) => { K.copy(to).sub(hip).divideScalar(l); const far = Math.max(1e-6, K.length()), a = Math.acos(clamp(K.dot(d.n) / far, -1, 1)), len = lerp(.975, clamp(far, .3, 1), q); G.copy(K).divideScalar(far).addScaledVector(d.n, -Math.cos(a)); if (G.lengthSq() < 1e-8) G.copy(d.down); G.normalize(); return out.copy(hip).addScaledVector(d.n, l * len * Math.cos(a * q)).addScaledVector(G, l * len * Math.sin(a * q)); };
  // As near to a place as a leg comes, on its own side and at its own length.
  const within = (f, to) => {
    K.copy(to).sub(hip).divideScalar(f.long); const a = K.dot(body.f), o = f.turn * K.dot(body.x), v = K.dot(body.u), r = Math.hypot(a, o, v) || 1e-6, k = clamp(r, .50, .95), rise = Math.min(v / r, highest(k)), l = Math.sqrt(1 - rise * rise) * k * f.long, way = clamp(Math.atan2(o, a), ...LANES[f.pair]);
    return to.copy(hip).addScaledVector(body.f, Math.cos(way) * l).addScaledVector(body.x, Math.sin(way) * l * f.turn).addScaledVector(body.u, rise * k * f.long);
  };
  // How far from the middle such a leg goes through the mouth of the hole, in its radius: it has to clear the edge. And out there it must not dip back into the wall, which comes up round the hole as the tunnel's sides do. `after`: the swing of the leg before it.
  const clears = (d, f, to, after = -9) => { joint(d, f); const w = passes(d, f, to, after); return pose.missed > .04 ? 9 : w; };
  const passes = (d, f, to, after) => {
    const u = f.long, nf = d.n.dot(body.f), nx = d.n.dot(body.x), nu = d.n.dot(body.u), rf = d.round.dot(body.f), rx = d.round.dot(body.x), ru = d.round.dot(body.u); K.copy(to).sub(hip).divideScalar(u); toward[0] = nf; toward[1] = f.turn * nx; toward[2] = nu;
    stance(f.pair, K.dot(body.f), f.turn * K.dot(body.x), K.dot(body.u), d.hangs ? null : toward, after, pose); joints(pose, bends); T0.copy(hip).sub(d.c); const h0 = T0.dot(d.n), c0 = T0.dot(d.round), t0 = T0.dot(d.axis); let was = h0, x0 = 0, y0 = 0, z0 = 0, out = 0;
    for (let k = 0; k < 4; k++) {
      const x = bends[k * 3], y = bends[k * 3 + 1] * f.turn, z = bends[k * 3 + 2], c = c0 + u * (x * rf + y * rx + z * ru), now = h0 + u * (x * nf + y * nx + z * nu);
      if (!out && now > 0) { const t = was >= 0 ? 0 : -was / (now - was), qx = u * lerp(x0, x, t), qy = u * lerp(y0, y, t), qz = u * lerp(z0, z, t); out = Math.hypot(c0 + qx * rf + qy * rx + qz * ru, t0 + qx * d.axis.dot(body.f) + qy * d.axis.dot(body.x) + qz * d.axis.dot(body.u)) / d.R; }
      else if (out && k < 3 && now - c * c * d.curve < -.012) out = Math.max(out, 1.2 + 12 * (c * c * d.curve - now));
      was = now; x0 = x; y0 = y; z0 = z;
    } return out || 9;
  };
  for (const d of list) {
    const along = bore.ahead(d.s), n = d.n; along.addScaledVector(n, -along.dot(n)).normalize(); const flat = Math.abs(n.y) > .8, tiny = clamp((.13 - d.R) / .07), long = d.long ?? d.R * LONG * (.92 + .16 * r()) * (1 + .38 * tiny);
    // which way its belly is: down the wall, more or less; and of those over your head, towards you
    const down = flat ? along.clone().multiplyScalar(d.s > 0 ? -1 : 1) : UP.clone().negate().addScaledVector(n, n.y).normalize(); down.applyAxisAngle(n, (r() - .5) * (d.id ? .3 : flat ? 2.4 : 1.1)); const side = V().crossVectors(n, down).normalize();
    const round = V().crossVectors(along, n).normalize(), up = bore.point(d.s, clamp(d.a + .30, .02, ROUND - .02), 0, V()).sub(d.c), back = bore.point(d.s, clamp(d.a - .30, .02, ROUND - .02), 0, V()).sub(d.c), curve = clamp((up.dot(n) / Math.max(.01, up.dot(round) ** 2) + back.dot(n) / Math.max(.01, back.dot(round) ** 2)) / 2, 0, .6);
    const den = { ...d, along, down, side, round, axis: along, curve, long, size: Math.min(d.R * SIZE, long * 1.5), home: d.hangs ? .03 : HOME * clamp(6.3 * d.R / long, .3, 1) ** 2, feet: [], body: 0, sink: 0, bold: 0, awake: false, hide: 0, lit: 0, nerve: .16 + .5 * r(), pace: 1, drum: 0, look: 0, tap: 0, tapFor: .15, high: .1, grab: null, lean: 0, rush: 1, thick: d.thick ?? .92 + .38 * tiny, sway: r() * TAU, hole: { n, c: d.c, deep: d.R * 1.25 + .035 } };
    if (!d.empty) { lie(den, den.home * den.size, NOD); for (const turn of [1, -1]) for (let pair = 0, after = -9; pair < 3; pair++) {
      const about = PAIRS[pair][1] + (r() - .5) * .22, way = down.clone().multiplyScalar(Math.cos(about)).addScaledVector(side, turn * Math.sin(about)), f = { k: den.feet.length, pair, turn, long: long * PAIRS[pair][0], way, rest: V(), e: 0, want: 0, wait: 0, rate: 1, order: clamp(pair * .30 + .4 * r()), phase: r() * TAU, shift: 2 + 7 * r(), step: 1, off: V(), from: V(), to: V(), touched: false, at: V(), missed: 0, free: 1 };
      if (d.hangs) f.rest.copy(d.c).addScaledVector(n, f.long * (.62 + .22 * r())).addScaledVector(way, f.long * (.12 + .20 * r()));
      else {
        // as far out as its knee will let it, without its leg lying across the edge; and if it has to, further round
        const most = d.R * (2.7 + 1.1 * r()) * (1 + .38 * tiny) + .02; let best = most, least = 99, by = 0; for (let far = most; far > d.R * 1.5; far -= d.R * .08) { const w = clears(den, f, stand(den, way, far, f.rest), after); if (w < least) { least = w; best = far; } if (w < .80) break; }
        if (least > .86) { let cost = (least - .86) * 6 + .3 * Math.abs(best / most - .85); for (const turned of [-.15, .15, -.3, .3, -.45, .45, -.65, .65]) { way.copy(down).multiplyScalar(Math.cos(about + turned)).addScaledVector(side, turn * Math.sin(about + turned)); for (let far = most; far > d.R * 1.3; far -= d.R * .16) { const w = clears(den, f, stand(den, way, far, f.rest), after), c = Math.max(0, w - .86) * 6 + .3 * Math.abs(turned) + .3 * Math.abs(far / most - .85); if (c < cost) { cost = c; least = w; best = far; by = turned; } } } way.copy(down).multiplyScalar(Math.cos(about + by)).addScaledVector(side, turn * Math.sin(about + by)); }
        clears(den, f, stand(den, way, best, f.rest), after); after = pose.swing; f.fits = least;
      }
      den.feet.push(f);
    } }
    dens.push(den);
  }
  const named = Object.fromEntries(dens.filter((d) => d.id).map((d) => [d.id, d]));
  const api = {
    dens, named, said, shy: 1, still: 0, nosy: .3, glow: 1,
    // Its legs come out, one after another: `seconds` each, `gap` between them.
    come(den, { wait = 0, seconds = 1.7, gap = .2 } = {}) { den.awake = true; for (const f of den.feet) { f.want = 1; f.wait = wait + f.order * gap * den.feet.length; f.rate = 1 / (seconds * (.8 + .5 * f.order)); } },
    // And go: by default as something hurt does.
    flee(den, { wait = 0, seconds = .13, gap = .022, stay = 0 } = {}) { let any = false; const all = [...den.feet].sort((a, b) => a.order - b.order); all.forEach((f, i) => { if (f.e > .3) any = true; f.want = 0; f.wait = wait + i * gap; f.rate = 1 / seconds; }); den.hide = Math.max(den.hide, stay); den.grab = null; return any; },
    // Everything within these metres of tunnel is awake, or `share` of it; the others sleep.
    wake(from, to, share = 1) { for (const d of dens) if (!d.empty) d.awake = d.s > from && d.s < to && (d.i * .618) % 1 < share; },
    // One knock of all its feet.
    knock(den, high = .1, seconds = .15) { den.tap = den.tapFor = seconds; den.high = high; },
    bold(v, which = () => true) { for (const d of dens) if (which(d)) d.bold = v; },
    clear() { for (const d of dens) { d.awake = false; d.bold = 0; d.hide = 0; d.drum = 0; d.tap = 0; d.grab = null; d.body = 0; d.lean = d.sink = d.look = 0; d.rush = d.pace = 1; d.lit = 0; for (const f of d.feet) { f.e = f.want = f.wait = 0; f.free = 1; } } said.length = 0; api.shy = api.glow = 1; api.still = 0; api.nosy = .3; },
    tick(dt, T, { eye, torch = null, reach = 15 }) {
      for (const d of dens) {
        if (d.empty) continue; const away = d.c.distanceTo(eye); if (away > reach) continue; let most = 0;
        // the torch
        let seen = false; if (torch && torch.level > .1 && api.shy > 0) { K.copy(d.c).sub(torch.at); const far = K.length(); seen = K.dot(torch.aim) / far > Math.cos(.17 + .10 * d.R / .2) && far < 8.5; }
        d.lit = seen ? d.lit + dt : Math.max(0, d.lit - dt * 1.5);
        if (d.lit > d.nerve / api.shy && !d.bold) { if (d.feet.some((f) => f.want)) { if (api.flee(d, { stay: 1.3 + 1.9 * r() }) && away < 5.5) said.push({ kind: "whip", den: d, at: d.c }); } d.hide = Math.max(d.hide, .5); }
        if (d.hide > 0) d.hide -= dt; else if (d.awake && !d.feet[0].want && (!d.lit || d.bold)) api.come(d, { wait: .3 * r(), seconds: (1.1 + 1.1 * r()) / d.pace, gap: .24 / d.pace }); else if (!d.awake && d.feet[0].want) api.flee(d, { seconds: .5, gap: .12 });
        for (const f of d.feet) { if (f.wait > 0) f.wait -= dt; else if (f.e !== f.want) { const was = f.e; f.e = f.want > f.e ? Math.min(f.want, f.e + dt * f.rate) : Math.max(f.want, f.e - dt * f.rate); if (was < 1 && f.e >= 1 && !d.hangs) { f.touched = true; if (away < 4) said.push({ kind: "touch", den: d, at: f.rest }); } } most = Math.max(most, f.e); }
        // the body comes up behind the legs, and drops back when they are gone
        d.body += (smooth(RIM - .04, RIM + .34, most) - d.body) * (1 - Math.exp(-dt * (most > d.body ? 6.5 * d.rush : 16))); if (d.tap > 0) d.tap = Math.max(0, d.tap - dt);
        // one that is not out is looking at you: some of them long before anything has woken them. It draws back from a light, and it comes back to look again
        if (eyes && d.R > .07) { const may = (d.awake || (d.i * .7549) % 1 < api.nosy) && d.hide <= 0 && d.body < .5 && d.lit < .12 + .5 * d.nerve; d.look += ((may ? 1 : 0) - d.look) * (1 - Math.exp(-dt * (may ? 1.5 : 13)));
          if (d.look > .02) { const R = d.R, w = d.look * (1 - smooth(.25, .5, d.body)); G.copy(eye).sub(d.c).normalize(); K.copy(d.n).addScaledVector(G, .7).normalize(); F.copy(d.side).addScaledVector(K, -d.side.dot(K)).normalize(); G.crossVectors(K, F); T0.copy(d.c).addScaledVector(d.n, -R * (.60 + 1.2 * (1 - d.look))).addScaledVector(d.side, R * .07 * Math.sin(T * .6 + d.sway)).addScaledVector(d.down, R * .05 * Math.sin(T * .9 + d.sway * 2)); M.makeBasis(F.multiplyScalar(R), G.multiplyScalar(R), K.multiplyScalar(R)); M.setPosition(T0); eyes(M, w * api.glow * (.6 + .4 * Math.sin(T * 1.3 + d.sway)), w, d.i); } }
        if (most < .015 && d.body < .02) continue;
        const L = d.long, S = d.size, calm = 1 - api.still, b = d.body, waits = L * (WAITS + .16 * (1 - smooth(0, .2, most))) + .06 * S, deep = lerp(lerp(waits, d.home * S, b), -LUNGE * L, d.lean * b) + d.sink + .010 * L * calm * Math.sin(T * 1.9 + d.sway), knock = d.tap > 0 ? Math.sin(Math.PI * Math.min(1, (1 - d.tap / d.tapFor) * 1.02)) : 0, g = d.grab, w = g ? g.w : 0; lie(d, deep, NOD * b * (1 - .6 * d.lean));
        // it turns to what it wants
        if (w > .01 && d.lean > .01) { const to = typeof g.at === "function" ? g.at(d.feet[0], d) : g.at; if (to) { K.copy(to).sub(mid).normalize(); const a = .55 * w * d.lean * clamp(1.4 * K.dot(d.n)); body.f.addScaledVector(K, a).normalize(); body.u.addScaledVector(body.f, -body.u.dot(body.f)).normalize(); body.x.crossVectors(body.u, body.f).normalize(); } }
        if (bodies && b > .06) { M.makeBasis(F.copy(body.x).multiplyScalar(S), G.copy(body.u).multiplyScalar(S), K.copy(body.f).multiplyScalar(S)); M.setPosition(T0.copy(mid).addScaledVector(body.u, -.094 * S)); bodies(M, away < 1.3 + 3 * d.R, clamp(1.15 - (deep - .1 * S) / (d.R * 1.7))); }
        how.thick = d.thick; how.hole = d.hole; how.knee = d.hangs ? null : d.n;
        for (const f of d.feet) {
          const l = f.long; emerging(f.e, out); joint(d, f);
          // until it goes down on the wall a leg is carried straight ahead, and the body behind it pushes it out; so high is the foot then
          const ahead = K.copy(hip).sub(d.c).dot(d.n) + l * lerp(.95, .74 + .05 * Math.sin(T * 2.3 + f.phase), b), h = lerp(Math.min(ahead, out.h * l), ahead, smooth(0, .25, b));
          F.copy(d.c).addScaledVector(f.way, d.R * (out.r + 1.25 * b * b)).addScaledVector(d.n, h);
          // it goes over the edge no further than its body has come up behind it, or it would have to go through the brick
          out.over *= smooth(.40, .94, b);
          if (out.over > 0) {
            // where its foot belongs; now and then it lifts one and puts it down somewhere else
            G.copy(f.rest); if (f.e >= 1) {
              if (d.hangs) { const a = f.time = (f.time ?? T * (.9 + .5 * f.order) + f.phase) + dt * calm * (.9 + .5 * f.order); G.addScaledVector(d.down, L * .10 * Math.sin(a)).addScaledVector(d.side, L * .10 * Math.sin(a * 1.31 + 2)).addScaledVector(d.n, L * .12 * Math.sin(a * .77 + 4) + L * .05 * calm * Math.sin(T * 5.3 + f.phase) * Math.max(0, Math.sin(T * .7 + f.phase))); }
              else { f.shift -= dt * calm; if (f.shift <= 0 && f.step >= 1) { f.shift = 1.6 + 6 * r(); f.step = 0; f.from.copy(f.off); for (let k = 0; k < 5; k++) { const a = r() * TAU; f.to.copy(d.down).multiplyScalar(Math.cos(a)).addScaledVector(d.side, Math.sin(a)).multiplyScalar(d.R * .55 * r()); if (clears(d, f, T1.copy(f.rest).add(f.to), f.pair ? how.after : -9) < Math.max(.95, f.fits)) break; f.to.set(0, 0, 0); } } if (f.step < 1) { f.step = Math.min(1, f.step + dt / .22); f.off.lerpVectors(f.from, f.to, ease(f.step)); G.addScaledVector(d.n, L * .10 * Math.sin(Math.PI * f.step)); } G.add(f.off); }
            }
            F.lerp(G, out.over);
          }
          let lift = knock * d.high * L; if (d.drum) lift += Math.max(0, Math.sin(T * d.drum * TAU + f.phase)) * .085 * L; if (lift && f.e > .8) F.addScaledVector(d.n, d.hangs ? -lift : lift); if (d.hangs && out.over > 0) within(f, F);
          // reaching for something: as far as it will go, and feeling about in front of it
          if (w > 0) { const to = typeof g.at === "function" ? g.at(f, d) : g.at; if (to) { const a = g.feel ?? .06; K.copy(to); K.x += L * a * Math.sin(T * 3.1 + f.phase); K.y += L * a * Math.sin(T * 3.9 + f.phase * 2); K.z += L * a * Math.sin(T * 2.7 + f.phase * 3); F.lerp(within(f, G.copy(K)), w * smooth(.4, 1, f.e) * smooth(.45, .90, b)); } }
          if (!f.pair) how.after = -9;
          // Whatever it wants, its leg comes out by the mouth of the hole: it goes as far that way, from stretched out straight ahead, as it can without the brick being in the way.
          if (b > .02) {
            const edge = Math.max(1, f.fits ?? 1); let q = 1; if (passes(d, f, F, how.after) > edge) { T2.copy(F); if (how.after > -9 && passes(d, f, bent(d, l, T2, 0, T1), how.after) > edge) how.after = -9; let no = 1, yes = 0; for (let n = 0; n < 5; n++) { const m = (no + yes) / 2; if (passes(d, f, bent(d, l, T2, m, T1), how.after) > edge) no = m; else yes = m; } q = yes; }
            f.free = Math.min(q, f.free + dt * 5); if (f.free < 1) bent(d, l, T2.copy(F), f.free, F);
            // the leg before it gets out of its way, or into it, in a moment; it does not itself jump because of that
            if (f.pair) { const v = Math.max(how.after, -.6), was = f.room ?? v; how.after = f.room = v < was ? Math.max(v, was - 9 * dt) : Math.min(v, was + 20 * dt); }
          } else { f.free = 1; f.room = null; }
          const p = legs.put(body, f.pair, f.turn, hip, F, l, how); how.after = p.swing; f.missed = p.missed; f.at.copy(legs.foot);
        }
      }
    },
  };
  return api;
}
