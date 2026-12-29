// How an owner moves. Drawn moves give the body its manner (owner-file.js); everything that has to answer to the world
// is worked out here on top of them: the stride follows the ground really covered, a foot that is down stays where it
// stands, someone turning on the spot takes steps, the body leans into a start, a stop and a bend, the head and eyes go
// first, and hair, cords and earrings swing by their own weight. Plain numbers, no renderer. Measures are the model's
// (metres, +y up, +z ahead, +x their left); the world is `scale` times as large.
import { sampleMove } from "./owner-file.js";
import { Hanging } from "./owner-hair.js";

const { abs, acos, atan2, cos, exp, floor, hypot, max, min, sin, sqrt, PI } = Math, TURN = PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const wrap = (x) => x - floor(x), turnTo = (a) => a - TURN * floor((a + PI) / TURN), near = (rate, dt) => 1 - exp(-rate * dt);
// How often the feet come round at a speed (legs' lengths a second, rounds a second), and which walk or run it is drawn from.
// How far the back leans ahead and the head bows at a speed, in degrees: whatever a move was drawn with is put right to this.
const LEAN = [[0, -.5], [.9, 1.5], [1.9, 3], [3.3, 6.5], [4.9, 10], [6.5, 15]], BOW = [[0, 3], [1.9, 2], [3.3, 4], [6.5, 7]];
const BEAT = [[0, .5], [.6, .6], [1.1, .8], [1.7, 1.02], [2.4, 1.2], [3.2, 1.36], [4.9, 1.62], [7, 1.85]];
export const table = (rows, x) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < x) i++; const [a, p] = rows[i - 1], [b, q] = rows[i]; return mix(p, q, clamp((x - a) / (b - a), 0, 1)); };

export const STYLES = {
  shane: { stand: "idle-subtle", gaits: [["walk-relaxed", .9], ["walk-happy", 1.9], ["run-female", 3.3], ["sprint", 6.4]], idle: ["idle-shakeoff", "idle-listening"], arms: 3, feet: .012 },
  natalie: { stand: "idle-subtle", gaits: [["walk-relaxed", .9], ["walk-happy", 1.9], ["run-female", 3.3], ["sprint", 6.6]], idle: ["idle-listening", "idle-shakeoff"], arms: 2, feet: -.004 },
};
// What they can be asked to do: which move, which part of it, whether the legs join in, and what is in their hand.
// `swing` [raised, struck]: a blow, in time with `deed.beat` (a whole number at every strike). tool: { kind, grip, .. }:
// "fist" keeps to the hand, `tilt` turning the handle over the knuckles, and `two` hands hold it; "hang" lets it hang from
// the hand and tips it by `pour`; "both" carries it between the hands; "lap" holds it open before them.
export const DEEDS = {
  water: { move: "farm-watering", from: .1, to: .42, tool: { kind: "can", grip: "hang", pour: .62 } }, plant: { move: "farm-plantseed", from: .34, to: .74, tool: { kind: "trowel", grip: "fist", tilt: 1.25 } },
  harvest: { move: "farm-harvest", from: .2, to: .8, tool: { kind: "pumpkin", grip: "both", from: .34 } }, clean: { move: "pick-up", from: .16, to: .8 },
  axe: { move: "chop-tree", loop: true, swing: [.02, .24], tool: { kind: "axe", grip: "fist", tilt: .95 } }, pickaxe: { move: "mining", loop: true, swing: [.12, .4], tool: { kind: "pickaxe", grip: "fist", tilt: -.6, two: -.26 } }, hands: { move: "pick-up", from: .16, to: .8 },
  greet: { move: "greeting", upper: true }, talk: { move: "idle-talking", loop: true, upper: true }, nod: { move: "yes", upper: true }, clap: { move: "clapping", loop: true, upper: true }, cheer: { move: "cheer-two-arms" }, victory: { move: "victory" },
  use: { move: "interact", upper: true }, eat: { move: "consume", loop: true, upper: true }, push: { move: "push", loop: true },
  sit: { move: "sitting-idle", loop: true, seat: true }, read: { move: "sitting-idle", loop: true, seat: true, tool: { kind: "book", grip: "lap" } }, chat: { move: "sitting-talking", loop: true, seat: true }, browse: { move: "idle-subtle", loop: true, tool: { kind: "book", grip: "lap" } },
  pet: { move: "farm-plantseed", from: .4, to: .58, hold: 2.6 },
};
// A blow at a beat: up without hurry, down with weight.
export const swingAt = ([top, hit], beat) => { const f = wrap(beat); return f < .58 ? mix(hit, top, smooth(0, .58, f)) : mix(top, hit, ((f - .58) / .42) ** 2); };

export class OwnerMotion {
  constructor(owner, book, { scale = 1, style = STYLES[owner.who] ?? STYLES.shane, seed = 1 } = {}) {
    const n = owner.bones.length;
    Object.assign(this, { owner, book, scale, style, n, names: owner.bones.map((b) => b.name) });
    this.bone = Object.fromEntries(this.names.map((name, i) => [name, i]));
    this.parent = Int16Array.from(owner.bones, (b) => b.parent);
    this.at = Float64Array.from(owner.bones.flatMap((b) => b.at)); this.own = Float64Array.from(owner.bones.flatMap((b) => b.turn));
    this.local = Float64Array.from(this.own); this.Q = new Float64Array(n * 4); this.P = new Float64Array(n * 3); this.Q0 = new Float64Array(n * 4); this.P0 = new Float64Array(n * 3);
    this.add = new Float64Array(n * 4).map((_, i) => (i % 4 === 3 ? 1 : 0)); this.added = new Uint8Array(n);
    this.hip = [0, 0, 0]; this.hips = [0, 0, 0];
    this.forward(0); this.Q0.set(this.Q); this.P0.set(this.P);
    this.map = Int16Array.from(book.bones, (name) => this.bone[name] ?? -1);
    const b = this.bone, y = (name) => this.P0[b[name] * 3 + 1];
    this.leg = y("thigh_l") - y("foot_l"); this.sole = y("ball_l"); this.ankle = y("foot_l");
    this.legs = [["_l", 1], ["_r", -1]].map(([s, side]) => {
      const [hip, knee, foot, ball] = ["thigh", "calf", "foot", "ball"].map((k) => b[k + s]), len = (i) => hypot(this.at[i * 3], this.at[i * 3 + 1], this.at[i * 3 + 2]);
      return { side, hip, knee, foot, ball, a: len(knee), b: len(foot), off: [0, 0], yaw: 0, up: 0, lock: null, step: null, ground: 0, want: [0, 0, 0] };
    });
    this.upper = new Float64Array(n);                              // how far each bone goes along with a move of the upper body
    for (let i = 0; i < n; i++) { const name = this.names[i]; this.upper[i] = /^(root|pelvis|thigh|calf|foot|ball)/.test(name) ? 0 : name === "spine_01" ? .35 : name === "spine_02" ? .7 : 1; }
    // One buffer for a drawn move, one for what they add up to.
    this.one = new Float64Array(book.bones.length * 4); this.sum = new Float64Array(n * 4);
    this.x = this.z = this.y = 0; this.yaw = 0; this.turning = 0; this.speed = 0; this.beat = 0; this.age = seed * 7.3; this.phase = 0; this.going = 0; this.k = 1;
    this.lean = [0, 0, 0, 0]; this.dip = [0, 0]; this.sink = 0; this.gaze = [0, 0]; this.eyes = [0, 0]; this.dart = [0, 0, 0]; this.fresh = true; this.deeds = []; this.fidget = null; this.fidgetAt = 6 + seed * 3; this.blink = { at: 2 + seed, k: 0 }; this.seed = seed * 9301 + 49297; this.mouth = 0; this.talking = false;
    this.hanging = new Hanging(this);                               // hair, cords, earrings: owner-hair.js
    // Arms can reach for something as legs reach for the ground; these are the bones that follow a hand.
    this.arms = ["_r", "_l"].map((s, i) => { const [a, c, h] = ["upperarm", "lowerarm", "hand"].map((k) => b[k + s]), under = []; for (let k = h; k < n; k++) { let p = k; while (p > h) p = this.parent[p]; if (p === h) under.push(k); } return { side: i ? 1 : -1, a, c, h, under, long: [c, h].map((q) => hypot(this.at[q * 3], this.at[q * 3 + 1], this.at[q * 3 + 2])) }; });
    this.posture = {}; for (const name of new Set([style.stand, ...style.gaits.map((g) => g[0])])) this.posture[name] = this.carriage(name);
    this.seat = 0; this.seatHigh = this.seatFar = null; this.held = { kind: null, k: 0, at: [0, 0, 0], turn: [0, 0, 0, 1], share: 0 };
  }
  // How a drawn move holds itself, over the whole of it: the lean of the back and the bow of the head.
  carriage(name) {
    let back = 0, head = 0; const { sum, own, local, bone: { pelvis, neck_01: neck, Head }, P, Q } = this, N = 8;
    for (let k = 0; k < N; k++) {
      sum.fill(0); this.hips.fill(0); this.mix(name, k / N, 1); for (let b = 1; b < this.n; b++) { const q = b * 4, l = hypot(sum[q], sum[q + 1], sum[q + 2], sum[q + 3]); for (let c = 0; c < 4; c++) local[q + c] = l > 1e-6 ? sum[q + c] / l : own[q + c]; }
      this.hips.fill(0); this.forward(0); back += atan2(P[neck * 3 + 2] - P[pelvis * 3 + 2], P[neck * 3 + 1] - P[pelvis * 3 + 1]) / N; const q = Head * 4; head += Math.asin(clamp(2 * (Q[q + 3] * Q[q] - Q[q + 1] * Q[q + 2]), -1, 1)) / N;
    }
    return { back, head };
  }
  random() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  // Turns down the line of bones, from the first one asked for.
  forward(from) {
    const { n, parent, local, at, Q, P, add, added } = this;
    for (let i = from; i < n; i++) {
      const p = parent[i], q = i * 4, v = i * 3;
      let x = local[q], y = local[q + 1], z = local[q + 2], w = local[q + 3];
      if (p >= 0) {
        const o = p * 4, X = Q[o], Y = Q[o + 1], Z = Q[o + 2], W = Q[o + 3], a = at[v], b = at[v + 1], c = at[v + 2], tx = 2 * (Y * c - Z * b), ty = 2 * (Z * a - X * c), tz = 2 * (X * b - Y * a);
        P[v] = P[p * 3] + a + W * tx + Y * tz - Z * ty; P[v + 1] = P[p * 3 + 1] + b + W * ty + Z * tx - X * tz; P[v + 2] = P[p * 3 + 2] + c + W * tz + X * ty - Y * tx;
        const nx = W * x + X * w + Y * z - Z * y, ny = W * y - X * z + Y * w + Z * x, nz = W * z + X * y - Y * x + Z * w, nw = W * w - X * x - Y * y - Z * z;
        x = nx; y = ny; z = nz; w = nw;
      } else { P[v] = at[v]; P[v + 1] = at[v + 1]; P[v + 2] = at[v + 2]; }
      if (added[i]) { const X = add[q], Y = add[q + 1], Z = add[q + 2], W = add[q + 3], nx = W * x + X * w + Y * z - Z * y, ny = W * y - X * z + Y * w + Z * x, nz = W * z + X * y - Y * x + Z * w, nw = W * w - X * x - Y * y - Z * z; x = nx; y = ny; z = nz; w = nw; }
      if (i === this.hipBone) { P[v] += this.hips[0]; P[v + 1] += this.hips[1]; P[v + 2] += this.hips[2]; }
      Q[q] = x; Q[q + 1] = y; Q[q + 2] = z; Q[q + 3] = w;
    }
  }
  get hipBone() { return 1; }
  // Puts a turn about an axis (the figure's own) on top of a bone's, and on all that hangs from it.
  lay(name, ax, ay, az, angle) {
    const i = this.bone[name], q = i * 4, s = sin(angle / 2), X = ax * s, Y = ay * s, Z = az * s, W = cos(angle / 2), a = this.add, x = a[q], y = a[q + 1], z = a[q + 2], w = a[q + 3];
    a[q] = W * x + X * w + Y * z - Z * y; a[q + 1] = W * y - X * z + Y * w + Z * x; a[q + 2] = W * z + X * y - Y * x + Z * w; a[q + 3] = W * w - X * x - Y * y - Z * z; this.added[i] = 1;
  }
  // Adds a drawn move to the sum; `part` says how much of it each bone takes.
  mix(name, share, weight, part = null) {
    const clip = this.book.moves[name];
    if (!clip || weight <= 0) return;
    const { one, sum, map, hip } = this;
    sampleMove(clip, share, one, hip);
    for (let i = 1; i < map.length; i++) {
      const b = map[i]; if (b < 0) continue;
      const w = part ? weight * part[b] : weight; if (w <= 0) continue;
      const q = b * 4, o = i * 4, s = sum[q] * one[o] + sum[q + 1] * one[o + 1] + sum[q + 2] * one[o + 2] + sum[q + 3] * one[o + 3] < 0 ? -w : w;
      sum[q] += one[o] * s; sum[q + 1] += one[o + 1] * s; sum[q + 2] += one[o + 2] * s; sum[q + 3] += one[o + 3] * s;
    }
    const w = part ? 0 : weight; for (let c = 0; c < 3; c++) this.hips[c] += hip[c] * w;
  }
  // Lets a move take over from what is in the sum so far, by its weight.
  over(name, share, weight, part = null) {
    const { sum } = this; if (weight <= 0) return;
    for (let b = 1; b < this.n; b++) { const q = b * 4, l = hypot(sum[q], sum[q + 1], sum[q + 2], sum[q + 3]) || 1, k = (1 - weight * (part ? part[b] : 1)) / l; sum[q] *= k; sum[q + 1] *= k; sum[q + 2] *= k; sum[q + 3] *= k; }
    if (!part) for (let c = 0; c < 3; c++) this.hips[c] *= 1 - weight;
    this.mix(name, share, weight, part);
  }

  // Stand somewhere at once: after a door, a new scene, a jump across the map.
  place(x, y, z, yaw = this.yaw) {
    Object.assign(this, { x, y, z, yaw, turning: 0, speed: 0, going: 0, sink: 0, fresh: true }); this.lean.fill(0); this.dip.fill(0);
    for (const l of this.legs) { l.lock = l.step = null; l.off[0] = l.off[1] = l.yaw = l.up = 0; }
  }

  // One step of time. at: where they are ({x, y, z}, the world's); yaw: which way they mean to face; deed: { kind, share } or
  // nothing; look: a place in the world their eyes go to; ground(x, z): how high the ground is there.
  step(dt, { x = this.x, y = this.y, z = this.z, yaw = this.yaw, deed = null, look = null, ground = null, moving = null, talking = false, calm = false, breeze = 1, air = null } = {}) {
    dt = clamp(dt, 0, .1);
    const S = this.scale, far = hypot(x - this.x, z - this.z) / S;
    if (this.fresh || far > 1.6) { const was = this.fresh; this.place(x, y, z, was ? yaw : this.yaw); this.fresh = false; this.settle = true; }
    const vx = dt > 0 ? (x - this.x) / S / dt : 0, vz = dt > 0 ? (z - this.z) / S / dt : 0, raw = moving === false ? 0 : hypot(vx, vz) / this.leg;
    this.x = x; this.z = z; this.y = y; this.age += dt;
    // Speed, eased a little so that a rough frame does not show; a stop is a stop.
    const was = this.speed; this.speed += (raw - this.speed) * near(raw < .05 ? 16 : 14, dt); if (raw < .02 && this.speed < .12) this.speed = 0;
    // The body turns after the way it goes, quickly on the move and with some weight on the spot.
    const gap = turnTo(yaw - this.yaw), pull = this.speed > .3 ? 210 : 70, hold = 2 * sqrt(pull) * .92;
    this.turning += (gap * pull - this.turning * hold) * min(dt, .05); if (this.speed <= .3) this.turning = clamp(this.turning, -5.2, 5.2); this.yaw = turnTo(this.yaw + this.turning * dt);
    if (this.settle) { this.yaw = yaw; this.turning = 0; }
    this.manner(dt, was, gap, calm);
    this.drawn(dt, deed, calm);
    this.gazing(dt, look, gap, calm);
    this.forward(0);
    this.feet(dt, ground, yaw);
    this.holding(dt); this.stroking(deed);
    this.hanging.step(dt, { settle: this.settle, breeze: calm ? .2 : breeze, air });
    this.faces(dt, talking, calm);
    this.settle = false;
  }

  // The lean of a start, a stop and a bend, and the give of the knees when they stop.
  manner(dt, was, gap, calm) {
    const push = dt > 0 ? clamp((this.speed - was) / dt, -14, 14) : 0, l = this.lean, fast = smooth(1.2, 4.5, this.speed);
    const spring = (i, to, k, c) => { l[i + 1] += ((to - l[i]) * k - l[i + 1] * c) * min(dt, .04); l[i] += l[i + 1] * dt; };
    spring(0, clamp(push * .017, -.16, .16) + fast * .05, 130, 15); spring(2, clamp(this.turning * min(this.speed, 4) * .011, -.16, .16), 110, 15);
    const give = push < -3 ? .035 : 0; this.dip[1] += ((give - this.dip[0]) * 150 - this.dip[1] * 17) * min(dt, .04); this.dip[0] += this.dip[1] * dt;
  }

  drawn(dt, deed, calm) {
    const { sum, style } = this;
    sum.fill(0); this.hips.fill(0); this.add.fill(0); this.added.fill(0); for (let i = 3; i < this.add.length; i += 4) this.add[i] = 1;
    const s = this.speed; this.going += ((s > .25 ? 1 : 0) - this.going) * near(s > .25 ? 16 : 11, dt); if (this.going < .004) this.going = 0; if (this.going > .996) this.going = 1;
    this.beat = table(BEAT, s);
    // Set off with one foot under them and the other already on its way: whichever stands further back goes first.
    if (this.going === 0) { const c = cos(this.yaw), n = sin(this.yaw), ahead = (l) => l.off[1] * c + l.off[0] * n; this.phase = ahead(this.legs[0]) >= ahead(this.legs[1]) ? .24 : .74; }
    else this.phase = wrap(this.phase + this.beat * dt * (s > .1 ? 1 : 0));
    // Standing, with now and then something small to do.
    const still = 1 - this.going; let back = 0, head = 0;
    if (still > 0) {
      this.mix(style.stand, this.age / this.book.moves[style.stand].long, still); back += this.posture[style.stand].back * still; head += this.posture[style.stand].head * still;
      if (this.fidget) { const f = this.fidget, c = this.book.moves[f.name]; f.t += dt; const k = smooth(0, .5, f.t) * smooth(f.long, f.long - .6, f.t) * still; if (f.t > f.long || this.going > .5) this.fidget = null; else this.over(f.name, f.t / c.long, k, this.upper); }
      else if (!deed && !calm && this.age > this.fidgetAt && this.going === 0) { const name = style.idle[floor(this.random() * style.idle.length)], c = this.book.moves[name]; this.fidget = { name, t: 0, long: max(2.4, c.long) }; this.fidgetAt = this.age + 9 + this.random() * 9; }
    }
    // Walking and running: the two drawn gaits nearest this speed, on one beat.
    this.stance = .5; this.other = .5; this.k = 1;
    if (this.going > 0) {
      const g = style.gaits; let i = 1; while (i < g.length - 1 && g[i][1] < s) i++;
      const t = smooth(g[i - 1][1], g[i][1], s), pair = [[g[i - 1][0], 1 - t], [g[i][0], t]]; let round = 0, stance = 0, other = 0;
      for (const [name, w] of pair) { const c = this.book.moves[name]; round += w * c.speed * c.long; stance += w * c.stance; other += w * c.other; this.mix(name, this.phase, w * this.going); back += this.posture[name].back * w * this.going; head += this.posture[name].head * w * this.going; }
      this.stance = stance; this.other = other; this.k = clamp(s / this.beat / round, .3, 1.35);
    }
    // What they were asked to do, on top; each fades in and out by itself, so one can follow another.
    const top = this.deeds.at(-1);
    if (deed && top?.kind !== deed.kind && DEEDS[deed.kind]) this.deeds.push({ kind: deed.kind, t: 0, k: 0, share: 0 });
    this.seat = 0; this.free = 0;
    for (const d of this.deeds) {
      const how = DEEDS[d.kind], c = this.book.moves[how.move], on = deed?.kind === d.kind && d === this.deeds.at(-1);
      d.t += dt; d.k += ((on ? 1 : 0) - d.k) * near(on ? 11 : 9, dt); if (this.settle && on) d.k = 1;
      if (on) d.share = deed.share ?? (how.loop ? d.t / c.long : min(1, d.t / c.long));
      else if (how.loop) d.share += dt / c.long;
      if (on) d.beat = deed.beat ?? d.t / .62;
      const share = how.swing ? swingAt(how.swing, d.beat) : how.hold ? mix(how.from, how.to, .5 + .5 * sin(d.t * how.hold)) : how.loop ? wrap(d.share) : mix(how.from ?? 0, how.to ?? 1, d.share);
      this.over(how.move, share, d.k, how.upper ? this.upper : null);
      if (how.seat) { this.seat = max(this.seat, d.k); if (on) { this.seatHigh = deed.seat ?? null; this.seatFar = deed.reach ?? null; } } if (!how.upper) this.free = max(this.free, d.k);
    }
    this.deeds = this.deeds.filter((d) => d.k > .01 || (deed?.kind === d.kind && d === this.deeds.at(-1)));
    const { local, own } = this;
    for (let b = 1; b < this.n; b++) { const q = b * 4, l = hypot(sum[q], sum[q + 1], sum[q + 2], sum[q + 3]); if (l > 1e-6) for (let c = 0; c < 4; c++) local[q + c] = sum[q + c] / l; else for (let c = 0; c < 4; c++) local[q + c] = own[q + c]; }
    // Bones the moves know nothing of keep still in their parent.
    for (let c = 0; c < 3; c++) this.hips[c] *= this.leg;
    this.hips[1] -= this.dip[0] * this.leg + (1 - min(1, this.k)) * .02 * this.going; this.hips[0] *= mix(1, .75, this.going); this.hips[2] *= mix(1, .35, this.going);
    // On a seat, their weight rests at its height.
    if (this.seat > 0 && this.seatHigh) this.hips[1] += (this.seatHigh / this.scale + .095 - this.P0[this.hipBone * 3 + 1] - this.hips[1]) * this.seat;
    // And they sit far enough forward for the knees to come over its front edge.
    if (this.seat > 0 && this.seatFar) this.hips[2] += max(0, this.seatFar / this.scale + .075 - this.P0[this.hipBone * 3 + 2] - this.hips[2] - this.legs[0].a) * this.seat;
    // They hold themselves as the speed asks, unless they are busy.
    const hold = 1 - this.free, straight = ((table(LEAN, s) * PI) / 180 - back) * hold, up = ((table(BOW, s) * PI) / 180 - head) * hold - straight;
    if (hold > .01) { this.lay("pelvis", 1, 0, 0, straight * .25); this.lay("spine_01", 1, 0, 0, straight * .45); this.lay("spine_02", 1, 0, 0, straight * .3); this.lay("neck_01", 1, 0, 0, up * .5); this.lay("Head", 1, 0, 0, up * .5); }
    // The lean, spread up the back, and arms held a little off their clothes.
    const [pitch, , roll] = this.lean;
    this.lay("pelvis", 1, 0, 0, pitch * .45); this.lay("spine_02", 1, 0, 0, pitch * .55); this.lay("pelvis", 0, 0, 1, -roll * .5); this.lay("spine_02", 0, 0, 1, -roll * .4);
    const out = (this.style.arms * PI) / 180; if (out) { this.lay("upperarm_l", 0, 0, 1, out); this.lay("upperarm_r", 0, 0, 1, -out); }
  }

  // Head and eyes: to what they look at, else where they are about to go. Eyes first, then the head, a little of the back.
  gazing(dt, look, gap, calm) {
    let yaw = clamp(gap * .7, -.8, .8), pitch = 0;
    // Over a book the eyes run along its lines, and now and then turn the page.
    const top = this.deeds.at(-1); if (top && DEEDS[top.kind].tool?.kind === "book") { look = null; pitch = -.62; yaw = .1 * (wrap(top.t / 2.6) * 2 - 1); }
    if (look) { const dx = look.x - this.x, dz = look.z - this.z, d = hypot(dx, dz); yaw = turnTo(atan2(dx, dz) - this.yaw); pitch = atan2((look.y ?? this.y + this.owner.eyes * this.scale) - this.y - this.owner.eyes * this.scale, max(d, .3)); if (abs(yaw) > 1.75 || d < .05) yaw = pitch = 0; }
    this.dart[2] -= dt; if (this.dart[2] < 0 && !calm) { this.dart[0] = (this.random() - .5) * .16; this.dart[1] = (this.random() - .5) * .07; this.dart[2] = .7 + this.random() * 2.4; }
    const g = this.gaze, e = this.eyes, tY = clamp(yaw, -1.05, 1.05), tP = clamp(pitch, -.5, .42), k = near(6.5, dt);
    g[0] += (tY - g[0]) * k; g[1] += (tP - g[1]) * k;
    if (this.settle) { g[0] = tY; g[1] = tP; }
    e[0] += (clamp((yaw - g[0]) * .9 + this.dart[0], -.3, .3) - e[0]) * near(26, dt); e[1] += (clamp((pitch - g[1]) * .8 + this.dart[1], -.16, .16) - e[1]) * near(26, dt);
    this.lay("spine_03", 0, 1, 0, g[0] * .16); this.lay("neck_01", 0, 1, 0, g[0] * .28); this.lay("Head", 0, 1, 0, g[0] * .56);
    this.lay("neck_01", 1, 0, 0, -g[1] * .3); this.lay("Head", 1, 0, 0, -g[1] * .6);
    if (this.bone.eye_l !== undefined) for (const n of ["eye_l", "eye_r"]) { this.lay(n, 1, 0, 0, -e[1]); this.lay(n, 0, 1, 0, e[0]); }
  }

  feet(dt, ground, wish) {
    const { P, Q, legs, scale: S, going } = this, sy = sin(this.yaw), cy = cos(this.yaw), level = ground ? (px, pz) => (ground(this.x + (px * cy + pz * sy) * S, this.z + (pz * cy - px * sy) * S) - this.y) / S : null;
    const fast = this.speed > .25, busy = this.free, hipZ = P[this.hipBone * 3 + 2];
    let drop = 0;
    for (const [i, l] of legs.entries()) {
      const f = l.foot * 3, b = l.ball * 3, o = l.foot * 4;
      // Where the drawn foot is, its stride made as long as the ground covered asks for.
      const kz = mix(1, this.k, going), dz = (P[f + 2] - hipZ) * (kz - 1), lift = (P[f + 1] - this.ankle) * (mix(1, min(1, this.k), .45 * going) - 1);
      const fx = P[f] + l.side * this.style.feet, fz = P[f + 2] + dz, bx = P[b] + l.side * this.style.feet, bz = P[b + 2] + dz;
      const wx = this.x / S + bx * cy + bz * sy, wz = this.z / S + bz * cy - bx * sy;          // the ball of the foot, in the world (in metres)
      const facing = this.yaw + this.footYaw(o);
      if (this.settle) { l.lock = { x: wx, z: wz, yaw: facing }; l.step = null; l.off[0] = l.off[1] = l.yaw = l.up = 0; }
      const share = wrap(this.phase - (i ? this.other : 0)), down = fast ? share > .035 && share < this.stance - .03 : true;
      if (busy > .3) { l.lock = l.step = null; const k = exp(-dt * 10); l.off[0] *= k; l.off[1] *= k; l.yaw *= k; l.up *= k; }
      else if (fast) {
        l.step = null;
        if (down) {
          if (!l.lock) l.lock = { x: wx + l.off[0], z: wz + l.off[1], yaw: facing + l.yaw };
          let ox = l.lock.x - wx, oz = l.lock.z - wz; const d = hypot(ox, oz), most = .2 + .14 * (1 - going); if (d > most) { ox *= most / d; oz *= most / d; l.lock.x = wx + ox; l.lock.z = wz + oz; }
          l.off[0] = ox; l.off[1] = oz; l.yaw = clamp(turnTo(l.lock.yaw - facing), -.7, .7); l.up *= exp(-dt * 20);
        } else { l.lock = null; const k = exp(-dt * 13); l.off[0] *= k; l.off[1] *= k; l.yaw *= k; l.up *= exp(-dt * 9); }
      } else {
        const twin = legs[1 - i];
        // A step goes to where the foot will belong once the body has come round, half a turn's quarter at most.
        const take = (far) => {
          const lead = clamp(turnTo(wish - this.yaw), -.95, .95), a = this.yaw + lead, n = sin(a), c = cos(a);
          l.step = { t: 0, x: wx + l.off[0], z: wz + l.off[1], yaw: facing + l.yaw, X: this.x / S + bx * c + bz * n, Z: this.z / S + bz * c - bx * n, turn: facing + lead, long: clamp(.16 + far * .3, .17, .32), high: clamp(.02 + far * .13, .03, .085) };
        };
        if (!l.lock && !l.step) take(.1);
        if (l.step) {
          const q = l.step; q.t = min(1, q.t + dt / q.long); const e = q.t * q.t * (3 - 2 * q.t);
          l.off[0] = mix(q.x, q.X, e) - wx; l.off[1] = mix(q.z, q.Z, e) - wz; l.yaw = turnTo(q.yaw + turnTo(q.turn - q.yaw) * e - facing); l.up = q.high * 4 * q.t * (1 - q.t);
          if (q.t >= 1) { l.step = null; l.lock = { x: q.X, z: q.Z, yaw: q.turn }; l.up = 0; }
        } else {
          l.off[0] = l.lock.x - wx; l.off[1] = l.lock.z - wz; l.yaw = turnTo(l.lock.yaw - facing); l.up = 0;
          const away = hypot(l.off[0], l.off[1]), twist = abs(l.yaw), far = away + twist * .22, other = twin.lock ? hypot(twin.lock.x - (twin.wx ?? 0), twin.lock.z - (twin.wz ?? 0)) + abs(twin.yaw) * .22 : 0;
          if (far > .095 && (!twin.step || twin.step.t > .75) && far >= other) take(far);
        }
      }
      l.wx = wx; l.wz = wz;
      // Back into the figure's own measures; the ground under the foot lifts or lowers it.
      const ox = l.off[0] * cy - l.off[1] * sy, oz = l.off[0] * sy + l.off[1] * cy, c = cos(l.yaw), s = sin(l.yaw), rx = fx - bx, rz = fz - bz;
      const px = bx + ox + rx * c + rz * s, pz = bz + oz + rz * c - rx * s;
      l.ground += ((level ? clamp(level(bx + ox, bz + oz), -.34, .34) : 0) - l.ground) * (this.settle ? 1 : near(18, dt));
      l.want[0] = px; l.want[2] = pz; l.want[1] = P[f + 1] + lift + l.up + l.ground;
      const under = this.ankle * .92 + l.ground; if (this.seat > .02 && this.seatHigh) l.want[1] = mix(l.want[1], under + .08 * this.ankle, this.seat); else if (this.seat < .5 && l.want[1] < under) l.want[1] = under;
      if (this.seat < .5) drop = max(drop, this.tooFar(l));
    }
    // Hips low enough for both feet to reach the ground.
    this.sink += (drop - this.sink) * (drop > this.sink ? near(30, dt) : near(9, dt)); if (this.settle) this.sink = drop;
    if (this.sink > 1e-4) for (let i = this.hipBone; i < this.n; i++) P[i * 3 + 1] -= this.sink;
    for (const l of legs) this.bend(l);
  }
  footYaw(q) { const { Q } = this, x = Q[q], y = Q[q + 1], z = Q[q + 2], w = Q[q + 3]; return atan2(2 * (x * y - w * z), 1 - 2 * (x * x + z * z) === 0 ? 1e-9 : 2 * (y * z + w * x)); }   // where the bone's own y runs, seen from above
  // How much lower the hips must come for this leg to reach.
  tooFar(l) {
    const { P } = this, h = l.hip * 3, dx = l.want[0] - P[h], dy = l.want[1] - P[h + 1], dz = l.want[2] - P[h + 2], long = (l.a + l.b) * .9985, flat = dx * dx + dz * dz;
    return flat > long * long ? max(0, -dy - 0) * .2 : max(0, -dy - sqrt(long * long - flat));
  }
  // Two bones, one knee: the leg swings to its foot's place, the knee opens or shuts, and keeps to its side.
  bend(l) {
    const { P, Q } = this, h = l.hip * 3, k = l.knee * 3, f = l.foot * 3, H = [P[h], P[h + 1], P[h + 2]], K = [P[k] - H[0], P[k + 1] - H[1], P[k + 2] - H[2]], A = [P[f] - H[0], P[f + 1] - H[1], P[f + 2] - H[2]], T = [l.want[0] - H[0], l.want[1] - H[1], l.want[2] - H[2]];
    const dT = hypot(...T), d = clamp(dT, abs(l.a - l.b) + .02, (l.a + l.b) * .9995), u = T.map((v) => v / dT), first = between(A, T);
    // The way the knee points: across the line from hip to foot, and never backwards.
    let bow = turned(first, K); const along = bow[0] * u[0] + bow[1] * u[1] + bow[2] * u[2]; bow = bow.map((v, i) => v - u[i] * along);
    let n = hypot(...bow); const ahead = [l.side * .12, 0, 1], up = ahead[0] * u[0] + ahead[2] * u[2], fore = ahead.map((v, i) => v - u[i] * up), m = hypot(...fore);
    const k0 = smooth(.0, .06, n); bow = bow.map((v, i) => (n > 1e-6 ? (v / n) * k0 : 0) + (fore[i] / m) * (1 - k0)); if (bow[0] * fore[0] + bow[1] * fore[1] + bow[2] * fore[2] < 0) bow = bow.map((v, i) => v + fore[i] / m); n = hypot(...bow); bow = bow.map((v) => v / n);
    const c = clamp((l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d), -1, 1), s = sqrt(1 - c * c), N = [0, 1, 2].map((i) => l.a * (u[i] * c + bow[i] * s)), F = u.map((v) => v * d);
    const q1 = times(between(turned(first, K), N), first), shin = [A[0] - K[0], A[1] - K[1], A[2] - K[2]], q2 = times(between(turned(first, shin), [F[0] - N[0], F[1] - N[1], F[2] - N[2]]), first), spin = [0, sin(l.yaw / 2), 0, cos(l.yaw / 2)];
    this.apply(l.hip, q1); this.apply(l.knee, q2); this.apply(l.foot, spin); this.apply(l.ball, spin);
    for (let i = 0; i < 3; i++) { P[k + i] = H[i] + N[i]; P[f + i] = H[i] + F[i]; }
    const o = l.foot * 4, a = turned([Q[o], Q[o + 1], Q[o + 2], Q[o + 3]], [this.at[l.ball * 3], this.at[l.ball * 3 + 1], this.at[l.ball * 3 + 2]]); for (let i = 0; i < 3; i++) P[l.ball * 3 + i] = P[f + i] + a[i];
  }
  apply(i, t) { const { Q } = this, q = i * 4, r = times(t, [Q[q], Q[q + 1], Q[q + 2], Q[q + 3]]), l = 1 / hypot(...r); for (let c = 0; c < 4; c++) Q[q + c] = r[c] * l; }

  // The tool in hand: where it is and how it is turned, in the figure's own measures (owner-tools.js says how each is drawn).
  holding(dt) {
    const H = this.held, d = this.deeds.at(-1), t = d && DEEDS[d.kind].tool, show = t && d.k > .3 && d.share >= (t.from ?? 0);
    if (show && H.kind !== t.kind) { H.kind = t.kind; H.k = 0; }
    H.k = show ? min(1, H.k + dt * 9) : max(0, H.k - dt * 7); if (this.settle && show) H.k = 1; if (!H.k) { H.kind = null; return; }
    const how = t ?? H.how, { P, Q } = this, [R, L] = this.arms, hand = (a) => { const o = a.h * 4, q = [Q[o], Q[o + 1], Q[o + 2], Q[o + 3]], palm = turned(q, [a.side * .034, .098, 0]); return { q, at: [0, 1, 2].map((c) => P[a.h * 3 + c] + palm[c]) }; }, r = hand(R);
    H.how = how; H.share = d?.share ?? 0;
    if (how.grip === "fist") {
      // The handle lies along the fist, the head on the thumb's side, turned over the knuckles by `tilt`.
      H.turn = times(times(r.q, [sin((PI / 2 - how.tilt) / 2), 0, 0, cos((PI / 2 - how.tilt) / 2)]), [0, 1, 0, 0]); H.at = r.at;
      if (how.two) { const to = turned(H.turn, [0, how.two, 0]); this.grab(L, [r.at[0] + to[0], r.at[1] + to[1], r.at[2] + to[2]], d ? d.k : 0); }
    } else if (how.grip === "hang") {
      const pour = how.pour * smooth(.02, .22, H.share) * (d ? d.k : 0); H.pour = pour; H.turn = [sin(pour / 2), 0, 0, cos(pour / 2)]; H.at = r.at;
    } else {
      const l = hand(L), lap = how.grip === "lap"; H.at = [0, 1, 2].map((c) => (r.at[c] + l.at[c]) / 2);
      if (lap) { H.at = [0, P[this.bone.spine_02 * 3 + 1] + .02, P[this.bone.spine_02 * 3 + 2] + .27]; H.turn = [-sin(.3), 0, 0, cos(.3)]; for (const a of [R, L]) this.grab(a, [a.side * .135, H.at[1] - .012, H.at[2] - .02], d ? d.k : 0); }
      else { H.at[2] += .1; H.at[1] = max(H.at[1] + .02, .13); H.turn = [0, 0, 0, 1]; for (const a of [R, L]) this.grab(a, [H.at[0] + a.side * .15, H.at[1] - .01, H.at[2] - .015], (d ? d.k : 0) * .8); }
    }
  }
  // A hand goes out to the back of a pet, along it and home again.
  stroking(deed) {
    const d = this.deeds.at(-1), at = deed?.at; if (!at || d?.kind !== "pet") return;
    const S = this.scale, dx = (at.x - this.x) / S, dz = (at.z - this.z) / S, sy = sin(this.yaw), cy = cos(this.yaw), run = sin(d.t * 3.4);
    this.grab(this.arms[0], [dx * cy - dz * sy + run * .05, (at.y - this.y) / S + .02 - abs(run) * .012, dx * sy + dz * cy - .02], d.k);
  }
  // Brings a palm to a place: the arm swings there and the elbow opens or shuts, keeping its side.
  grab(arm, to, k) {
    if (k <= .02) return;
    const { P, Q, local, add, added, parent, at } = this, get = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], q = arm.h * 4, palm = turned([Q[q], Q[q + 1], Q[q + 2], Q[q + 3]], [arm.side * .034, .098, 0]), S = get(arm.a), less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const E = less(get(arm.c), S), W = less(get(arm.h), S), T = less(to.map((v, c) => mix(P[arm.h * 3 + c] + palm[c], v, k) - palm[c]), S), [m, n] = arm.long, far = hypot(...T) || 1e-6, d = clamp(far, abs(m - n) + .01, (m + n) * .998), u = T.map((v) => v / far), first = between(W, T);
    let bow = turned(first, E); const along = bow[0] * u[0] + bow[1] * u[1] + bow[2] * u[2]; bow = bow.map((v, i) => v - u[i] * along); let l = hypot(...bow); if (l < .01) { bow = [arm.side * .5, -.8, -.3]; l = hypot(...bow); } bow = bow.map((v) => v / l);
    const c = clamp((m * m + d * d - n * n) / (2 * m * d), -1, 1), s = sqrt(1 - c * c), N = [0, 1, 2].map((i) => m * (u[i] * c + bow[i] * s)), F = u.map((v) => v * d), keep = [Q[q], Q[q + 1], Q[q + 2], Q[q + 3]];
    this.apply(arm.a, times(between(turned(first, E), N), first)); this.apply(arm.c, times(between(turned(first, less(W, E)), less(F, N)), first));
    for (let i = 0; i < 3; i++) { P[arm.c * 3 + i] = S[i] + N[i]; P[arm.h * 3 + i] = S[i] + F[i]; }
    // The hand keeps its turn; its fingers come along.
    for (let i = 0; i < 4; i++) Q[q + i] = keep[i];
    for (const i of arm.under) if (i !== arm.h) { const p = parent[i], o = p * 4, v = i * 3, up = [Q[o], Q[o + 1], Q[o + 2], Q[o + 3]], r = turned(up, [at[v], at[v + 1], at[v + 2]]); for (let k2 = 0; k2 < 3; k2++) P[v + k2] = P[p * 3 + k2] + r[k2]; let w = times(up, [local[i * 4], local[i * 4 + 1], local[i * 4 + 2], local[i * 4 + 3]]); if (added[i]) w = times([add[i * 4], add[i * 4 + 1], add[i * 4 + 2], add[i * 4 + 3]], w); for (let k2 = 0; k2 < 4; k2++) Q[i * 4 + k2] = w[k2]; }
  }

  faces(dt, talking, calm) {
    const b = this.blink; b.at -= dt; if (b.at < 0) { b.t = 0; b.at = this.random() < .16 ? .24 : 2 + this.random() * 3.6; }
    if (b.t !== undefined) { b.t += dt; b.k = b.t < .07 ? b.t / .07 : b.t < .11 ? 1 : max(0, 1 - (b.t - .11) / .11); if (b.t > .23) { b.t = undefined; b.k = 0; } }
    const say = talking ? max(0, .45 + .4 * sin(this.age * 17.3) + .3 * sin(this.age * 10.1 + 1)) * (sin(this.age * 2.3) > -.75 ? 1 : 0) : 0; this.mouth += (min(1, say) - this.mouth) * near(24, dt); if (this.mouth < .01) this.mouth = 0;
  }

  // Each bone's turn and place as the shader wants them: from where it was when the clothes were cut to where it is now.
  matrices(out) {
    const { n, P, Q, P0, Q0 } = this;
    for (let i = 0; i < n; i++) {
      const q = i * 4, v = i * 3, X = -Q0[q], Y = -Q0[q + 1], Z = -Q0[q + 2], W = Q0[q + 3], a = Q[q], b = Q[q + 1], c = Q[q + 2], d = Q[q + 3];
      const x = d * X + a * W + b * Z - c * Y, y = d * Y - a * Z + b * W + c * X, z = d * Z + a * Y - b * X + c * W, w = d * W - a * X - b * Y - c * Z;
      const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y + z * w), m2 = 2 * (x * z - y * w), m4 = 2 * (x * y - z * w), m5 = 1 - 2 * (x * x + z * z), m6 = 2 * (y * z + x * w), m8 = 2 * (x * z + y * w), m9 = 2 * (y * z - x * w), m10 = 1 - 2 * (x * x + y * y), o = i * 16, px = P0[v], py = P0[v + 1], pz = P0[v + 2];
      out[o] = m0; out[o + 1] = m1; out[o + 2] = m2; out[o + 3] = 0; out[o + 4] = m4; out[o + 5] = m5; out[o + 6] = m6; out[o + 7] = 0; out[o + 8] = m8; out[o + 9] = m9; out[o + 10] = m10; out[o + 11] = 0;
      out[o + 12] = P[v] - (m0 * px + m4 * py + m8 * pz); out[o + 13] = P[v + 1] - (m1 * px + m5 * py + m9 * pz); out[o + 14] = P[v + 2] - (m2 * px + m6 * py + m10 * pz); out[o + 15] = 1;
    }
    return out;
  }
}

const times = ([ax, ay, az, aw], [bx, by, bz, bw]) => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
const turned = ([x, y, z, w], [a, b, c]) => { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const turnedAt = (Q, i, v) => turned([Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]], v ?? [0, 0, 0]);
// The smallest turn that brings one way onto another.
const between = (a, b) => {
  const l = hypot(...a) * hypot(...b) || 1e-9, d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / l, x = (a[1] * b[2] - a[2] * b[1]) / l, y = (a[2] * b[0] - a[0] * b[2]) / l, z = (a[0] * b[1] - a[1] * b[0]) / l, w = 1 + d;
  if (w < 1e-6) return [1, 0, 0, 0];
  const n = 1 / hypot(x, y, z, w); return [x * n, y * n, z * n, w * n];
};
export const turns = { times, turned, between };
