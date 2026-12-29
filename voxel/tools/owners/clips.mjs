// Packs the owners' movements for the game out of Mesh2Motion's clips (CC0; see docs/CREDITS.md).
//   node clips.mjs FOLDER-OF-GLBS OUT.bin [all]
// Each clip is drawn for base/skeleton.json's rest pose. Bones keep their own axes there, so a clip's turns can be laid
// straight onto an owner's bones; only the hips' way is measured in lengths of leg. Walks and runs start with the left
// foot coming down, and say how far one round of them goes.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MeshoptDecoder } from "../../node_modules/three/examples/jsm/libs/meshopt_decoder.module.js";

const HERE = dirname(fileURLToPath(import.meta.url)), [, , FROM, OUT, ALL] = process.argv;
const BONES = JSON.parse(readFileSync(join(HERE, "base/skeleton.json"))).bones;
// What the game plays: name, how it is drawn (gait: feet on a beat; loop; once), frames a second.
export const WANTED = [
  ["idle-subtle", "loop", 12], ["idle-a", "loop", 12], ["idle-listening", "loop", 12], ["idle-shakeoff", "loop", 12], ["idle-foldarms", "loop", 12], ["idle-talking", "loop", 12], ["idle-lantern", "loop", 12],
  ["walk", "gait", 24], ["walk-relaxed", "gait", 24], ["walk-female", "gait", 24], ["walk-happy", "gait", 24], ["walk-carry", "gait", 24], ["jog", "gait", 24], ["run-female", "gait", 24], ["sprint", "gait", 24],
  ["farm-watering", "once", 15], ["farm-plantseed", "once", 20], ["farm-harvest", "once", 20], ["pick-up", "once", 20], ["pickup-table", "once", 20], ["shovel-dig", "once", 20], ["chop-tree", "loop", 24], ["mining", "loop", 24], ["kneel", "once", 20],
  ["greeting", "once", 15], ["yes", "once", 15], ["head-nod", "loop", 12], ["clapping", "loop", 20], ["cheer-two-arms", "once", 20], ["victory", "once", 20], ["interact", "once", 15], ["consume", "loop", 12], ["push", "loop", 15],
  ["sitting-enter", "once", 20], ["sitting-idle", "loop", 12], ["sitting-talking", "loop", 12], ["sitting-exit", "once", 20], ["driving", "loop", 8], ["dance-simple", "loop", 20], ["shiver", "loop", 24], ["tired-hunched", "loop", 12],
];
const T = { 5120: ["getInt8", 1, 127], 5121: ["getUint8", 1, 255], 5122: ["getInt16", 2, 32767], 5123: ["getUint16", 2, 65535], 5125: ["getUint32", 4, 1], 5126: ["getFloat32", 4, 1] }, WIDE = { SCALAR: 1, VEC3: 3, VEC4: 4 };

function read(file) {
  const b = readFileSync(file), n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), views = [];
  const view = (i) => (views[i] ??= (() => {
    const v = g.bufferViews[i], e = v.extensions?.EXT_meshopt_compression;
    if (!e) return { bytes: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter);
    return { bytes: out, stride: e.byteStride };
  })());
  const numbers = (i) => {
    const a = g.accessors[i], { bytes, stride } = view(a.bufferView), w = WIDE[a.type], [get, size, most] = T[a.componentType], d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = [];
    for (let r = 0; r < a.count; r++) for (let c = 0; c < w; c++) out.push(d[get]((a.byteOffset ?? 0) + r * (stride ?? w * size) + c * size, true) / (a.normalized ? most : 1));
    return out;
  };
  const tracks = {}, anim = g.animations[0];
  for (const c of anim.channels) {
    const s = anim.samplers[c.sampler], name = g.nodes[c.target.node].name;
    (tracks[name === "head" ? "Head" : name] ??= {})[c.target.path] = { t: numbers(s.input), v: numbers(s.output), step: s.interpolation === "STEP" };
  }
  return { tracks, long: Math.max(...Object.values(tracks).flatMap((k) => Object.values(k).map((x) => x.t.at(-1)))) };
}
function at(track, time, w) {                                      // a track's value at a time
  const { t, v, step } = track;
  let i = t.findIndex((x) => x > time + 1e-9);
  if (i < 0) i = t.length;
  const a = Math.max(0, i - 1), b = Math.min(t.length - 1, i), k = step || a === b ? 0 : Math.min(1, Math.max(0, (time - t[a]) / (t[b] - t[a]))), p = v.slice(a * w, a * w + w), q = v.slice(b * w, b * w + w);
  if (w === 4) {
    const s = p.reduce((n, x, j) => n + x * q[j], 0) < 0 ? -1 : 1, r = p.map((x, j) => x + (q[j] * s - x) * k), l = Math.hypot(...r);
    return r.map((x) => x / l);
  }
  return p.map((x, j) => x + (q[j] - x) * k);
}
const mul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
const turned = ([x, y, z, w], [a, b, c]) => { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const REST = (() => { const out = []; for (const b of BONES) { const p = out[b.parent]; out.push(p ? { q: mul(p.q, b.turn), p: turned(p.q, b.at).map((x, i) => x + p.p[i]) } : { q: b.turn, p: b.at }); } return out; })();
const HIP = BONES.findIndex((b) => b.name === "pelvis"), LEG = REST[BONES.findIndex((b) => b.name === "thigh_l")].p[1] - REST[BONES.findIndex((b) => b.name === "foot_l")].p[1];
function pose(tracks, time) {                                      // where every bone of the clip's own skeleton is
  const out = [], turns = [];
  let hips;
  for (const [i, b] of BONES.entries()) {
    const k = tracks[b.name] ?? {}, q = k.rotation ? at(k.rotation, time, 4) : b.turn, p = k.translation && i === HIP ? at(k.translation, time, 3) : b.at, up = out[b.parent];
    turns.push(q);
    out.push(up ? { q: mul(up.q, q), p: turned(up.q, p).map((x, j) => x + up.p[j]) } : { q, p });
    if (i === HIP) hips = out[i].p.map((x, j) => (x - REST[i].p[j]) / LEG);
  }
  return { out, turns, hips };
}
const bone = (name) => BONES.findIndex((b) => b.name === name);

export function clip(file, kind, rate) {
  const { tracks, long } = read(file), frames = Math.max(kind === "once" ? 2 : 1, Math.round(long * rate));   // a loop's last frame is its first again
  let start = 0, info = {};
  if (kind === "gait") {
    const n = 240, dt = long / n, feet = { l: [], r: [] };
    for (let i = 0; i < n; i++) { const { out, hips } = pose(tracks, i * dt); for (const s of "lr") { const b = out[bone("ball_" + s)].p, a = out[bone("foot_" + s)].p; feet[s].push({ y: b[1], z: b[2], heel: a[1], hz: a[2], x: b[0] }); } }
    // On the ground: while the toe joint or the heel is as low as it gets. There it runs back as fast as the walk goes on.
    const low = Math.min(...feet.l.map((f) => f.y), ...feet.r.map((f) => f.y)), flat = Math.min(...feet.l.map((f) => f.heel), ...feet.r.map((f) => f.heel));
    const speeds = [], down = { l: [], r: [] };
    for (const s of "lr") for (let i = 0; i < n; i++) { const f = feet[s][i], g = feet[s][(i + 1) % n], on = f.y < low + .022 || f.heel < flat + .022; down[s].push(on); if (f.y < low + .012 && g.y < low + .012) speeds.push((f.z - g.z) / dt); }
    speeds.sort((a, b) => a - b);
    const speed = speeds[speeds.length >> 1], hits = (s) => down[s].findIndex((on, i) => on && !down[s][(i + n - 1) % n]);
    start = hits("l") * dt;
    const rest = REST[bone("foot_l")].p[1] - REST[bone("ball_l")].p[1];
    info = { speed: +(speed / LEG).toFixed(4), other: +((((hits("r") - hits("l")) / n) % 1 + 1) % 1).toFixed(3), stance: +(down.l.filter(Boolean).length / n).toFixed(3), wide: +((feet.l.reduce((k, f) => k + f.x, 0) - feet.r.reduce((k, f) => k + f.x, 0)) / 2 / n).toFixed(3) };
  }
  const steps = Array.from({ length: frames }, (_, i) => pose(tracks, kind === "once" ? (long * i) / (frames - 1) : (start + (long * i) / frames) % long));
  return { frames, long, info, steps };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await MeshoptDecoder.ready;
  const list = ALL ? readdirSync(FROM).filter((f) => f.endsWith(".glb") && f !== "rest-pose.glb").map((f) => f.slice(0, -4)).map((n) => WANTED.find((w) => w[0] === n) ?? [n, /walk|jog|run|sprint/.test(n) && !/jump/.test(n) ? "gait" : "once", 20]) : WANTED;
  const parts = [], head = { bones: BONES.map((b) => b.name), rest: BONES.map((b) => b.turn), clips: [] };
  let size = 0;
  const put = (a) => { const here = size, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(b, Buffer.alloc(-b.length & 3)); size += b.length + (-b.length & 3); return here; };
  for (const [name, kind, rate] of list) {
    const c = clip(join(FROM, name + ".glb"), kind, rate), still = [], moving = [], turns = [], one = [];
    for (let b = 1; b < BONES.length; b++) {                       // the root itself stays where the game puts it
      const seq = c.steps.map((s) => s.turns[b]);
      for (let i = 1; i < seq.length; i++) if (seq[i].reduce((n, x, j) => n + x * seq[i - 1][j], 0) < 0) seq[i] = seq[i].map((x) => -x);
      const same = seq.every((q) => Math.abs(q.reduce((n, x, j) => n + x * seq[0][j], 0)) > .999998);
      (same ? still : moving).push(b); (same ? one : turns).push(...(same ? [seq[0]] : seq).flat());
    }
    const hips = c.steps.flatMap((s) => s.hips), int = (a, k) => Int16Array.from(a, (x) => Math.max(-32767, Math.min(32767, Math.round(x * k))));
    head.clips.push({ name, kind, long: +c.long.toFixed(4), frames: c.frames, ...c.info, still, moving, one: put(int(one, 32767)), turns: put(int(turns, 32767)), hips: put(int(hips, 16000)) });
    if (kind === "gait") console.log(name.padEnd(14), "long", c.long.toFixed(2), JSON.stringify(c.info), "round", (c.info.speed * c.long).toFixed(2), "legs");
  }
  const text = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc(-text.length & 3, 32), n = Buffer.alloc(4);
  n.writeUInt32LE(text.length + pad.length);
  writeFileSync(OUT, Buffer.concat([n, text, pad, ...parts]));
  console.log(list.length, "clips", Math.round((size + text.length) / 1024), "KB");
}
