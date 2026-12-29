// Reads what tools/owners/ made: an owner's model (export.py) and the moves (clips.mjs). Plain numbers only, so tests
// and the figure's motion (owner-motion.js) need no renderer.
const text = (buffer) => { const n = new Uint32Array(buffer, 0, 1)[0]; return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), from: 4 + n }; };

export function readOwner(buffer) {
  const { head, from } = text(buffer), take = (Kind, [at, n]) => new Kind(buffer, from + at, n);
  const mesh = (m) => {
    const q = take(Uint16Array, m.position), position = new Float32Array(q.length), n = take(Int8Array, m.normal), normal = new Float32Array(n.length), t = take(Uint16Array, m.uv), uv = new Float32Array(t.length);
    for (let i = 0; i < q.length; i++) position[i] = m.low[i % 3] + (q[i] / 65535) * (m.high[i % 3] - m.low[i % 3]);
    for (let i = 0; i < n.length; i++) normal[i] = n[i] / 127;
    for (let i = 0; i < t.length; i++) uv[i] = t[i] / 65535;
    const moods = Object.fromEntries(Object.entries(m.moods).map(([name, d]) => { const by = take(Int16Array, d.by); return [name, { at: take(Uint16Array, d.at), by: Float32Array.from(by, (x) => (x / 32767) * d.big) }]; }));
    return { points: m.points, triangles: m.triangles, position, normal, uv, bones: take(Uint8Array, m.bones), shares: take(Uint8Array, m.shares), marks: take(Uint8Array, m.marks), index: take(Uint16Array, m.index), moods };
  };
  return { ...head, near: mesh(head.near), far: mesh(head.far) };
}

const wrap = (x) => x - Math.floor(x);
// A move's turns (bone after bone as x, y, z, w) and the hips' way, at a share of its length.
export function sampleMove(clip, share, out, hips) {
  const f = clip.kind === "once" ? Math.min(1, Math.max(0, share)) * (clip.frames - 1) : wrap(share) * clip.frames, i = Math.min(Math.floor(f), clip.frames - 1), j = clip.kind === "once" ? Math.min(i + 1, clip.frames - 1) : (i + 1) % clip.frames, k = f - i;
  const { still, one, moving, turns, frames } = clip;
  for (let s = 0; s < still.length; s++) { const b = still[s] * 4, a = s * 4; out[b] = one[a] / 32767; out[b + 1] = one[a + 1] / 32767; out[b + 2] = one[a + 2] / 32767; out[b + 3] = one[a + 3] / 32767; }
  for (let m = 0; m < moving.length; m++) {
    const b = moving[m] * 4, p = (m * frames + i) * 4, q = (m * frames + j) * 4;
    let x = turns[p], y = turns[p + 1], z = turns[p + 2], w = turns[p + 3], X = turns[q], Y = turns[q + 1], Z = turns[q + 2], W = turns[q + 3];
    const s = x * X + y * Y + z * Z + w * W < 0 ? -k : k, r = 1 - k;
    x = x * r + X * s; y = y * r + Y * s; z = z * r + Z * s; w = w * r + W * s;
    const l = 1 / Math.hypot(x, y, z, w);
    out[b] = x * l; out[b + 1] = y * l; out[b + 2] = z * l; out[b + 3] = w * l;
  }
  for (let c = 0; c < 3; c++) hips[c] = (clip.hips[i * 3 + c] * (1 - k) + clip.hips[j * 3 + c] * k) / 16000;
}
export function readMoves(buffer) {
  const { head, from } = text(buffer), moves = {};
  for (const c of head.clips) moves[c.name] = { ...c, one: new Int16Array(buffer, from + c.one, c.still.length * 4), turns: new Int16Array(buffer, from + c.turns, c.moving.length * c.frames * 4), hips: new Int16Array(buffer, from + c.hips, c.frames * 3) };
  return { bones: head.bones, rest: head.rest, moves };
}
