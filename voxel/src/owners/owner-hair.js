// What hangs on an owner: every lock of hair, a cord, an earring, a pouch. Each is a line of small weights on threads that
// do not stretch. They fall, the air holds them back and the breeze stirs them, they bend towards the way they were combed,
// lie on the body and keep beside their neighbours. They rest in the pose the clothes were cut in: what gravity asks of a
// combed wave is worked out once, so that nothing sags, and everything else is left to move. Plain numbers, no renderer;
// places are the world's, in the model's metres.
const { abs, acos, ceil, cos, hypot, max, min, sin, sqrt, PI } = Math, G = 9.8;
// How much of the way they go is simply given to the hair (the rest it has to catch up with), how fine a step is, how
// often a step is put right, how much a touch slows a lock that lies on the body and how hard it may be pushed off.
const CARRY = .24, SPIN = .2, STEP = 1 / 90, ROUNDS = 5, RUB = .22, SHOVE = .5, FAST = 9;

export class Hanging {
  constructor(m) {
    const links = m.owner.springs ?? [], n = links.length, F = (k) => new Float64Array(n * k);
    this.m = m; this.n = n; this.links = links;
    this.bone = Int16Array.from(links, (s) => m.bone[s.name]);
    this.from = Int16Array.from(links, (s, i) => this.bone.indexOf(m.parent[this.bone[i]]));                  // the link it hangs from, or -1: a bone
    this.x = F(3); this.v = F(3); this.q = F(3); this.turn = F(4); this.rest = F(3); this.long = F(1); this.bear = F(3);
    this.root = F(3); this.root0 = F(3); this.base = F(4); this.base0 = F(4);
    const get = (key, or) => Float64Array.from(links, (s) => s[key] ?? or);
    this.pull = get("hz", 1).map((f) => (2 * PI * f) ** 2); this.damp = get("damp", 2); this.air = get("air", .3); this.fall = get("fall", 1); this.hit = get("hit", 0); this.stir = get("stir", 0); this.most = get("most", 1.2).map((a) => cos(a)); this.wide = get("most", 1.2);
    for (let i = 0; i < n; i++) { const p = this.bone[i] * 3; for (let c = 0; c < 3; c++) this.rest[i * 3 + c] = links[i].tip[c] - m.P0[p + c]; this.long[i] = hypot(this.rest[i * 3], this.rest[i * 3 + 1], this.rest[i * 3 + 2]); }
    this.phase = Float64Array.from(links, (s) => s.tip[0] * 11 + s.tip[2] * 7 - s.tip[1] * 2.2);
    // What each bend has to bear in the pose they were combed in: from the end upwards, everything below pulls along its thread.
    const load = F(3);
    for (let i = n - 1; i >= 0; i--) {
      const o = i * 3, d = [0, 1, 2].map((c) => this.rest[o + c] / this.long[i]), f = [load[o], load[o + 1] - G * this.fall[i], load[o + 2]], t = f[0] * d[0] + f[1] * d[1] + f[2] * d[2], up = this.from[i];
      for (let c = 0; c < 3; c++) { this.bear[o + c] = t * d[c] - f[c]; if (up >= 0) load[up * 3 + c] += t * d[c]; }
    }
    // Round bars they do not pass through. None pushes a lock further than it was combed to lie.
    const at = (b, p) => [0, 1, 2].map((c) => m.P0[m.bone[b] * 3 + c] + rotate(m.Q0, m.bone[b], p)[c]);
    this.bars = (m.owner.round ?? []).map((c) => ({ a: m.bone[c.from], b: m.bone[c.to ?? c.from], at: c.at, end: c.end ?? c.at, r: c.r, A: at(c.from, c.at), B: at(c.to ?? c.from, c.end ?? c.at), A0: [0, 0, 0], B0: [0, 0, 0] }));
    this.off = new Float64Array(n * this.bars.length);
    const reach = links.map((s, i) => { let l = 0, k = i; for (;;) { l += this.long[k]; if (this.from[k] < 0) return { l, at: [0, 1, 2].map((c) => m.P0[this.bone[k] * 3 + c]) }; k = this.from[k]; } });
    for (let i = 0; i < n; i++) for (const [k, c] of this.bars.entries()) this.off[i * this.bars.length + k] = links[i].hit && apart(reach[i].at, c.A, c.B) < reach[i].l + c.r + links[i].hit + .12 ? min(c.r + links[i].hit, apart(links[i].tip, c.A, c.B) - .001) : 0;
    this.near = this.bars.map((_, k) => Int16Array.from(links.keys()).filter((i) => this.off[i * this.bars.length + k] > 0));
    // Neighbours: how far apart they were combed.
    this.pairs = []; const index = Object.fromEntries(links.map((s, i) => [s.name, i]));
    for (const [i, s] of links.entries()) for (const name of s.beside ?? []) { const j = index[name]; if (j !== undefined) this.pairs.push({ i, j, long: hypot(...[0, 1, 2].map((c) => s.tip[c] - links[j].tip[c])) }); }
    this.was = null; this.age = 0; this.touch = new Uint8Array(n); this.face = F(3);
  }

  // One frame. All is in place already but what hangs. air: { x, z } a wind, in metres a second; breeze: how lively it is out here.
  step(dt, { settle = false, breeze = 1, air = null } = {}) {
    const { m, n } = this; if (!n) return;
    const { P, Q } = m, S = m.scale, X = m.x / S, Y = m.y / S, Z = m.z / S, sy = sin(m.yaw), cy = cos(m.yaw), hy = sin(m.yaw / 2), hw = cos(m.yaw / 2), was = this.was ??= { X, Y, Z, yaw: m.yaw };
    let spin = m.yaw - was.yaw; spin -= 2 * PI * Math.floor((spin + PI) / (2 * PI));
    // The share of their way that is given to everything that hangs, and to where it hung a moment ago.
    const s1 = sin(spin * SPIN), c1 = cos(spin * SPIN), mx = (X - was.X) * CARRY, my = (Y - was.Y) * CARRY, mz = (Z - was.Z) * CARRY;
    const carry = (a, o) => { const px = a[o] - was.X, pz = a[o + 2] - was.Z; a[o] = was.X + px * c1 + pz * s1 + mx; a[o + 1] += my; a[o + 2] = was.Z + pz * c1 - px * s1 + mz; };
    if (!settle) { const qy = sin((spin * SPIN) / 2), qw = cos((spin * SPIN) / 2); for (let i = 0; i < n; i++) { carry(this.x, i * 3); if (this.from[i] < 0) { carry(this.root, i * 3); spun(this.base, i * 4, qy, qw); } spun(this.turn, i * 4, qy, qw); } for (const c of this.bars) { carry(c.A, 0); carry(c.B, 0); } }
    this.root0.set(this.root); this.base0.set(this.base);
    const put = (a, o, x, y, z) => { a[o] = X + x * cy + z * sy; a[o + 1] = Y + y; a[o + 2] = Z + z * cy - x * sy; };
    // Where each now hangs from, and which way that is turned.
    for (let i = 0; i < n; i++) if (this.from[i] < 0) {
      const b = this.bone[i], p = m.parent[b], r = rotate(Q, p, [m.at[b * 3], m.at[b * 3 + 1], m.at[b * 3 + 2]]), o = p * 4, w = b * 4;
      put(this.root, i * 3, P[p * 3] + r[0], P[p * 3 + 1] + r[1], P[p * 3 + 2] + r[2]);
      product(this.base, i * 4, Q[o], Q[o + 1], Q[o + 2], Q[o + 3], m.own[w], m.own[w + 1], m.own[w + 2], m.own[w + 3]); spun(this.base, i * 4, hy, hw);
    }
    for (const c of this.bars) { for (let k = 0; k < 3; k++) { c.A0[k] = c.A[k]; c.B0[k] = c.B[k]; } const a = rotate(Q, c.a, c.at), b = rotate(Q, c.b, c.end); put(c.A, 0, P[c.a * 3] + a[0], P[c.a * 3 + 1] + a[1], P[c.a * 3 + 2] + a[2]); put(c.B, 0, P[c.b * 3] + b[0], P[c.b * 3 + 1] + b[1], P[c.b * 3 + 2] + b[2]); }
    this.gone = dt > 0 ? [(X - was.X) / dt, (Y - was.Y) / dt, (Z - was.Z) / dt] : [0, 0, 0];
    was.X = X; was.Y = Y; was.Z = Z; was.yaw = m.yaw;
    if (settle) { this.comb(); this.gone = [0, 0, 0]; for (let k = 0; k < 50; k++) this.move(1 / 60, 1, 0, null, 6); }
    else if (dt > 1e-5) { const k = max(1, min(9, ceil(dt / STEP - .05))), h = dt / k; for (let s = 1; s <= k; s++) { this.age += h; this.move(h, s / k, breeze, air, 0); } }
    else this.fit(1);
    // Back to the figure's own measures, for the skeleton.
    for (let i = 0; i < n; i++) {
      const up = this.from[i], b = this.bone[i], o = i * 4, a = up < 0 ? this.root : this.x, j = (up < 0 ? i : up) * 3, x = a[j] - X, z = a[j + 2] - Z;
      P[b * 3] = x * cy - z * sy; P[b * 3 + 1] = a[j + 1] - Y; P[b * 3 + 2] = z * cy + x * sy;
      product(Q, b * 4, 0, -hy, 0, hw, this.turn[o], this.turn[o + 1], this.turn[o + 2], this.turn[o + 3]);
    }
  }

  // As it was combed, straight from where it hangs now.
  comb() {
    const { n, from, x, turn, rest, root, base } = this; this.v.fill(0); this.root0.set(root); this.base0.set(base);
    for (let i = 0; i < n; i++) { const up = from[i], T = up < 0 ? base : turn, S = up < 0 ? root : x, t = up < 0 ? i : up; for (let c = 0; c < 4; c++) turn[i * 4 + c] = T[t * 4 + c]; const d = rotate(T, t, rest.subarray(i * 3, i * 3 + 3)); for (let c = 0; c < 3; c++) x[i * 3 + c] = S[t * 3 + c] + d[c]; }
    for (const c of this.bars) for (let k = 0; k < 3; k++) { c.A0[k] = c.A[k]; c.B0[k] = c.B[k]; }
  }

  // A small step. t: how far through the frame the body is.
  move(h, t, breeze, air, thick) {
    const { n, from, x, v, q, rest, bear, turn, pull, long } = this, [gx, gy, gz] = this.gone, age = this.age, touch = this.touch, bodyX = gx * (1 - CARRY), bodyY = gy * (1 - CARRY), bodyZ = gz * (1 - CARRY);
    // The breeze: it turns slowly, swells and dies down, and runs along the hair from one side to the other.
    const way = 1.1 + .7 * sin(age * .11) + .4 * sin(age * .043 + 2), swell = .42 + .3 * sin(age * .53 + 1) + .28 * sin(age * .91), bx = sin(way) * breeze, bz = cos(way) * breeze;
    this.now(t);
    for (let i = 0; i < n; i++) {
      const o = i * 3, up = from[i], j = up < 0 ? i : up, S = up < 0 ? this.r : x, T = up < 0 ? this.f : turn, a = j * 4, X = T[a], Y = T[a + 1], Z = T[a + 2], W = T[a + 3], k = pull[i], fall = this.fall[i] * G;
      // Which way it was combed from here, and what that bend bears.
      let p = rest[o], r = rest[o + 1], s = rest[o + 2], tx = 2 * (Y * s - Z * r), ty = 2 * (Z * p - X * s), tz = 2 * (X * r - Y * p);
      const wx = S[j * 3] + p + W * tx + Y * tz - Z * ty, wy = S[j * 3 + 1] + r + W * ty + Z * tx - X * tz, wz = S[j * 3 + 2] + s + W * tz + X * ty - Y * tx;
      p = bear[o]; r = bear[o + 1]; s = bear[o + 2]; tx = 2 * (Y * s - Z * r); ty = 2 * (Z * p - X * s); tz = 2 * (X * r - Y * p);
      let vx = v[o], vy = v[o + 1], vz = v[o + 2];
      const c = (this.damp[i] + thick) * h, ux = up < 0 ? bodyX : v[j * 3], uy = up < 0 ? bodyY : v[j * 3 + 1], uz = up < 0 ? bodyZ : v[j * 3 + 2], ph = this.phase[i], st = this.stir[i] * (swell + .38 * sin(age * 2.3 + ph) + .2 * sin(age * 4.7 - ph * 1.7));
      vx = (vx + h * (k * (wx - x[o]) + p + W * tx + Y * tz - Z * ty + bx * st) + c * ux) / (1 + c);
      vy = (vy + h * (k * (wy - x[o + 1]) + r + W * ty + Z * tx - X * tz - fall + .25 * breeze * st * sin(age * 1.7 + ph)) + c * uy) / (1 + c);
      vz = (vz + h * (k * (wz - x[o + 2]) + s + W * tz + X * ty - Y * tx + bz * st) + c * uz) / (1 + c);
      // The air: against the whole way it goes, more the faster.
      const ax = vx + gx * CARRY - (air ? air.x : 0), ay = vy + gy * CARRY, az = vz + gz * CARRY - (air ? air.z : 0), d = this.air[i] * sqrt(ax * ax + ay * ay + az * az) * h, e = d / (1 + d);
      vx -= ax * e; vy -= ay * e; vz -= az * e;
      const l = sqrt(vx * vx + vy * vy + vz * vz); if (l > FAST) { vx *= FAST / l; vy *= FAST / l; vz *= FAST / l; }
      q[o] = x[o] + vx * h; q[o + 1] = x[o + 1] + vy * h; q[o + 2] = x[o + 2] + vz * h; touch[i] = 0;
    }
    for (let g = 0; g < ROUNDS; g++) {
      if (g < 2) this.neighbours();
      if (g !== 1) this.keepOff();
      for (let i = 0; i < n; i++) {
        const o = i * 3, up = from[i], S = up < 0 ? this.r : q, j = (up < 0 ? i : up) * 3, dx = q[o] - S[j], dy = q[o + 1] - S[j + 1], dz = q[o + 2] - S[j + 2], l = sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, e = (l - long[i]) / l * (up < 0 ? 1 : .5);
        q[o] -= dx * e; q[o + 1] -= dy * e; q[o + 2] -= dz * e; if (up >= 0) { q[j] += dx * e; q[j + 1] += dy * e; q[j + 2] += dz * e; }
      }
    }
    this.fit(t, true);
    for (let i = 0; i < n; i++) {
      const o = i * 3; let a = (q[o] - x[o]) / h, b = (q[o + 1] - x[o + 1]) / h, c = (q[o + 2] - x[o + 2]) / h;
      if (touch[i]) {
        const f = this.face, ex = f[o], ey = f[o + 1], ez = f[o + 2]; a -= bodyX; b -= bodyY; c -= bodyZ;
        const out = a * ex + b * ey + c * ez, keep = (out < 0 ? 0 : out > SHOVE ? SHOVE : out) - out * (1 - RUB);
        a = bodyX + a * (1 - RUB) + ex * keep; b = bodyY + b * (1 - RUB) + ey * keep; c = bodyZ + c * (1 - RUB) + ez * keep;
      }
      v[o] = a; v[o + 1] = b; v[o + 2] = c; x[o] = q[o]; x[o + 1] = q[o + 1]; x[o + 2] = q[o + 2];
    }
  }
  // Where it hangs from and what it may not pass through, part of the way through the frame.
  now(t) {
    const r = this.r ??= new Float64Array(this.n * 3), f = this.f ??= new Float64Array(this.n * 4), { root, root0, base, base0 } = this;
    for (let i = 0; i < this.n; i++) if (this.from[i] < 0) {
      for (let c = i * 3; c < i * 3 + 3; c++) r[c] = root0[c] + (root[c] - root0[c]) * t;
      const o = i * 4, s = base0[o] * base[o] + base0[o + 1] * base[o + 1] + base0[o + 2] * base[o + 2] + base0[o + 3] * base[o + 3] < 0 ? -1 : 1; let l = 0;
      for (let c = o; c < o + 4; c++) { f[c] = base0[c] * (1 - t) * s + base[c] * t; l += f[c] * f[c]; } l = 1 / sqrt(l || 1); for (let c = o; c < o + 4; c++) f[c] *= l;
    }
    for (const c of this.bars) { const a = (c.a1 ??= [0, 0, 0]), b = (c.b1 ??= [0, 0, 0]); for (let k = 0; k < 3; k++) { a[k] = c.A0[k] + (c.A[k] - c.A0[k]) * t; b[k] = c.B0[k] + (c.B[k] - c.B0[k]) * t; } }
  }
  neighbours() {
    const { q } = this;
    for (const p of this.pairs) {
      const a = p.i * 3, b = p.j * 3, x = q[b] - q[a], y = q[b + 1] - q[a + 1], z = q[b + 2] - q[a + 2], l = sqrt(x * x + y * y + z * z) || 1e-9, to = l > p.long * 1.12 ? p.long * 1.12 : l < p.long * .84 ? p.long * .84 : l; if (to === l) continue;
      const e = ((l - to) / l) * .22; q[a] += x * e; q[a + 1] += y * e; q[a + 2] += z * e; q[b] -= x * e; q[b + 1] -= y * e; q[b + 2] -= z * e;
    }
  }
  keepOff() {
    const { q, bars, off, near, touch, face } = this, k = bars.length;
    for (let j = 0; j < k; j++) {
      const { a1: A, b1: B } = bars[j], ax = A[0], ay = A[1], az = A[2], dx = B[0] - ax, dy = B[1] - ay, dz = B[2] - az, dd = 1 / (dx * dx + dy * dy + dz * dz + 1e-9);
      for (let g = 0, list = near[j], m = list.length; g < m; g++) {
        const i = list[g], r = off[i * k + j], o = i * 3, px = q[o] - ax, py = q[o + 1] - ay, pz = q[o + 2] - az; let t = (px * dx + py * dy + pz * dz) * dd; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const x = px - dx * t, y = py - dy * t, z = pz - dz * t, l2 = x * x + y * y + z * z; if (l2 >= r * r) continue;
        const l = sqrt(l2) || 1e-6, e = (r - l) / l; q[o] += x * e; q[o + 1] += y * e; q[o + 2] += z * e; touch[i] = 1; face[o] = x / l; face[o + 1] = y / l; face[o + 2] = z / l;
      }
    }
  }
  // Every thread its own length again from the top down, none bent further than it will, and each link turned the way it lies.
  fit(t, fresh = false) {
    if (!fresh) { this.now(t); this.q.set(this.x); }
    const { n, from, q, rest, turn, long } = this;
    for (let i = 0; i < n; i++) {
      const o = i * 3, up = from[i], j = up < 0 ? i : up, S = up < 0 ? this.r : q, T = up < 0 ? this.f : turn, a = j * 4, X = T[a], Y = T[a + 1], Z = T[a + 2], W = T[a + 3], L = long[i];
      const p = rest[o] / L, r = rest[o + 1] / L, s = rest[o + 2] / L, tx = 2 * (Y * s - Z * r), ty = 2 * (Z * p - X * s), tz = 2 * (X * r - Y * p), wx = p + W * tx + Y * tz - Z * ty, wy = r + W * ty + Z * tx - X * tz, wz = s + W * tz + X * ty - Y * tx;
      let dx = q[o] - S[j * 3], dy = q[o + 1] - S[j * 3 + 1], dz = q[o + 2] - S[j * 3 + 2]; const l = sqrt(dx * dx + dy * dy + dz * dz) || 1e-9; dx /= l; dy /= l; dz /= l;
      let c = dx * wx + dy * wy + dz * wz;
      if (c < this.most[i]) { let ex = dx - wx * c, ey = dy - wy * c, ez = dz - wz * c; const e = sqrt(ex * ex + ey * ey + ez * ez) || 1e-9, sn = sin(this.wide[i]); c = this.most[i]; dx = wx * c + (ex / e) * sn; dy = wy * c + (ey / e) * sn; dz = wz * c + (ez / e) * sn; }
      q[o] = S[j * 3] + dx * L; q[o + 1] = S[j * 3 + 1] + dy * L; q[o + 2] = S[j * 3 + 2] + dz * L;
      // The smallest turn from the way it was combed to the way it lies, on top of the link above.
      let x = wy * dz - wz * dy, y = wz * dx - wx * dz, z = wx * dy - wy * dx, w = 1 + c; const e = 1 / (sqrt(x * x + y * y + z * z + w * w) || 1); x *= e; y *= e; z *= e; w *= e;
      product(turn, i * 4, x, y, z, w, X, Y, Z, W);
    }
    if (!fresh) this.x.set(q);
  }
  // How far the ends hang from where they were combed, in metres: what a test or a picture can be judged by.
  swayed() { const { n, from, rest, x } = this, at = new Float64Array(n * 3); let most = 0; for (let i = 0; i < n; i++) { const up = from[i], j = up < 0 ? i : up, S = up < 0 ? this.root : at, d = rotate(this.base, this.first(i), rest.subarray(i * 3, i * 3 + 3)); for (let c = 0; c < 3; c++) at[i * 3 + c] = S[j * 3 + c] + d[c]; most = max(most, hypot(at[i * 3] - x[i * 3], at[i * 3 + 1] - x[i * 3 + 1], at[i * 3 + 2] - x[i * 3 + 2])); } return most; }
  first(i) { while (this.from[i] >= 0) i = this.from[i]; return i; }
}

function rotate(Q, i, v) { const o = i * 4, x = Q[o], y = Q[o + 1], z = Q[o + 2], w = Q[o + 3], [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; }
function product(out, o, ax, ay, az, aw, bx, by, bz, bw) { const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz, l = 1 / (sqrt(x * x + y * y + z * z + w * w) || 1); out[o] = x * l; out[o + 1] = y * l; out[o + 2] = z * l; out[o + 3] = w * l; }
// Turns one that is already there about the upright.
function spun(a, o, sy, cy) { product(a, o, 0, sy, 0, cy, a[o], a[o + 1], a[o + 2], a[o + 3]); }
function apart(p, a, b) { const d = [0, 1, 2].map((c) => b[c] - a[c]), e = [0, 1, 2].map((c) => p[c] - a[c]), t = max(0, min(1, (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 + 1e-9))); return hypot(...[0, 1, 2].map((c) => e[c] - d[c] * t)); }
