import * as THREE from "three";

// The hayride's files (tools/hayride/ makes them) all have one shape: a u32
// length, a JSON index, then the data. They stand in the page as text of their
// own, behind the script ("#ride-models" and so on, see build.mjs), and nothing
// of them is read until somebody goes for a ride.
export function readPack(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), n = new DataView(view.buffer, view.byteOffset, 4).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(view.subarray(4, 4 + n)));
  return { index, bytes: view, base: 4 + n, cut: (at, size) => view.subarray(4 + n + at, 4 + n + at + size) };
}
export async function openPack(source) {
  if (typeof source !== "string") return readPack(source);
  if (source[0] === "#") {
    // the text comes in piece by piece: it is all there once the page is
    if (document.readyState === "loading") await new Promise((go) => document.addEventListener("DOMContentLoaded", go, { once: true }));
    const held = document.querySelector(source); if (!held) throw new Error(`the page has no ${source}`); source = `data:application/octet-stream;base64,${held.textContent}`;
  }
  try { return readPack(new Uint8Array(await (await fetch(source)).arrayBuffer())); } catch { return readPack(unfold(source)); }
}
// A page that is not allowed to fetch anything, not even from itself, takes the address apart by hand.
export function unfold(address) {
  const from = address.indexOf(",") + 1, n = address.length - from, end = address.endsWith("==") ? 2 : address.endsWith("=") ? 1 : 0, out = new Uint8Array(n / 4 * 3 - end), step = 4 * 8192;
  for (let i = 0, o = 0; i < n; i += step) { const text = atob(address.slice(from + i, from + Math.min(n, i + step))); for (let k = 0; k < text.length; k++) out[o++] = text.charCodeAt(k); }
  return out;
}

// Several packs of sounds, read as if they were one: a name in two of them is the last one's.
export function joined(packs) {
  const index = {}, from = []; let n = 0; for (const p of packs) { for (const [name, takes] of Object.entries(p.index)) index[name] = takes.map((e) => ({ ...e, at: e.at + n })); from.push([n, p]); n += p.bytes.length - p.base; }
  return { index, parts: packs.map((p) => Object.keys(p.index)), cut: (at, size) => { const [n, p] = from.findLast(([begin]) => at >= begin); return p.cut(at - n, size); } };
}

// Deflate, undone by hand: the same in every browser and in the tests, and nothing to wait for.
const LONG = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], BACK = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
export function inflate(from, size) {
  const out = new Uint8Array(size); let at = 0, i = 0, hold = 0, have = 0;
  const need = (n) => { while (have < n) { hold |= (from[i++] ?? 0) << have; have += 8; } }, take = (n) => { if (!n) return 0; need(n); const v = hold & ((1 << n) - 1); hold >>>= n; have -= n; return v; };
  // every fifteen bits that can come next, and which sign they begin with: sign << 4 | how many of the bits are its own
  const tree = (bits) => {
    const count = new Uint16Array(16), next = new Uint16Array(17), table = new Uint16Array(32768); for (const b of bits) count[b]++; count[0] = 0; for (let b = 1; b < 16; b++) next[b + 1] = (next[b] + count[b]) << 1;
    for (let sign = 0; sign < bits.length; sign++) { const b = bits[sign]; if (!b) continue; let code = next[b]++, turned = 0; for (let k = 0; k < b; k++) { turned = (turned << 1) | (code & 1); code >>= 1; } for (let k = turned; k < 32768; k += 1 << b) table[k] = (sign << 4) | b; }
    return table;
  };
  const read = (table) => { need(15); const e = table[hold & 32767], b = e & 15; if (!b) throw new Error("a broken pack"); hold >>>= b; have -= b; return e >> 4; };
  for (let last = 0; !last;) {
    last = take(1); const kind = take(2);
    if (kind === 0) { hold = 0; i -= have >> 3; have = 0; const n = from[i] | (from[i + 1] << 8); i += 4; out.set(from.subarray(i, i + n), at); i += n; at += n; continue; }
    let signs, backs;
    if (kind === 1) { const b = new Uint8Array(288).fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280); signs = tree(b); backs = tree(new Uint8Array(30).fill(5)); }
    else {
      const a = take(5) + 257, b = take(5) + 1, c = take(4) + 4, short = new Uint8Array(19); for (let k = 0; k < c; k++) short[ORDER[k]] = take(3); const lengths = tree(short), all = new Uint8Array(a + b);
      for (let k = 0; k < a + b;) { const v = read(lengths); if (v < 16) all[k++] = v; else { const again = v === 16 ? all[k - 1] : 0, n = v === 16 ? 3 + take(2) : v === 17 ? 3 + take(3) : 11 + take(7); all.fill(again, k, k + n); k += n; } } signs = tree(all.subarray(0, a)); backs = tree(all.subarray(a));
    }
    for (;;) {
      const v = read(signs); if (v < 256) { out[at++] = v; continue; } if (v === 256) break;
      const l = v - 257, n = LONG[l] + take(l < 8 || l === 28 ? 0 : (l >> 2) - 1), d = read(backs); let p = at - BACK[d] - take(d < 4 ? 0 : (d >> 1) - 1); for (const end = at + n; at < end;) out[at++] = out[p++];
    }
  }
  return out;
}

// Models: name -> levels of detail -> geometry, unpacked the first time it is asked for (tools/hayride/pack.py packs them).
// More than one pack may be handed over, as a list: whoever has the name, has it.
const together = (pack) => { const packs = [pack].flat(); return { index: packs.length > 1 ? Object.assign({}, ...packs.map((p) => p.index)) : packs[0].index, cut: (name, at, size) => (packs.length > 1 ? packs.findLast((p) => name in p.index) : packs[0]).cut(at, size) }; };
export function rideModels(pack) {
  const made = new Map(), { index, cut } = together(pack);
  function geometry(name, level = "near") {
    const key = `${name}/${level}`; if (made.has(key)) return made.get(key);
    const l = index[name]?.levels[level]; if (!l) throw new Error(`the hayride has no model ${key}`);
    const { n, t } = l, raw = inflate(cut(name, l.z[0], l.z[1]), l.z[2]), P = new Float32Array(n * 3), U = new Float32Array(n * 2), N = new Int8Array(n * 4); let at = 0; const plane = (many = n) => raw.subarray(at, at += many);
    // every number is kept as its difference from the one before, its sign in the lowest bit, low and high bytes apart
    const steps = (into, wide, k, from, size, top) => { const low = plane(), high = plane(); let v = 0; for (let i = 0; i < n; i++) { const d = low[i] | (high[i] << 8); v += (d >> 1) ^ -(d & 1); into[i * wide + k] = from + v / top * size; } };
    const bytes = (into, wide, kept, added = true) => { for (let k = 0; k < kept; k++) { const from = plane(); let v = 0; for (let i = 0; i < n; i++) into[i * wide + k] = v = added ? (v + from[i]) & 255 : from[i]; } return into; };
    for (let k = 0; k < 3; k++) steps(P, 3, k, l.lo[k], l.size[k], 16383); for (let k = 0; k < 2; k++) steps(U, 2, k, l.ulo[k], l.usize[k], l.fine); bytes(N, 4, 3);
    const g = new THREE.BufferGeometry(), of = (name, array, size) => g.setAttribute(name, new THREE.BufferAttribute(array, size, name !== "skinIndex")); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2)); of("normal", N, 4);
    if (l.cn) of("shade", bytes(new Uint8Array(n * l.cn), l.cn, l.cn), l.cn); if (l.jn) of("skinIndex", bytes(new Uint8Array(n * 4), 4, 4, false), 4); if (l.wn) of("skinWeight", bytes(new Uint8Array(n * 4), 4, 4), 4);
    // a corner is told by how far back it was last new
    const F = n < 65536 ? new Uint16Array(t * 3) : new Uint32Array(t * 3), parts = Array.from({ length: n > 65535 ? 4 : 2 }, () => plane(t * 3)); let newest = 0; for (let i = 0; i < t * 3; i++) { let d = 0; for (let k = parts.length; k--;) d = d * 256 + parts[k][i]; F[i] = newest - d; if (!d) newest++; } g.setIndex(new THREE.BufferAttribute(F, 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...l.lo), new THREE.Vector3(...l.lo.map((v, k) => v + l.size[k]))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    g.name = key; made.set(key, g); return g;
  }
  return { index, geometry, has: (name, level = "near") => !!index[name]?.levels[level], levels: (name) => Object.keys(index[name]?.levels ?? {}), of: (name) => index[name], dispose() { for (const g of made.values()) g.dispose(); made.clear(); } };
}

// Pictures: each surface has its colours, and a grey picture three times as
// wide holding the two slopes of its relief and its roughness. The card puts
// those three back together, once, into one texture with its own small copies.
export function ridePictures(pack, { half = false } = {}) {
  const made = new Map(), waiting = [], { index, cut } = together(pack); let closed = false;
  const blank = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  const grey = blank(90, 84, 78), flat = blank(128, 128, 210);
  function surface(name) {
    if (made.has(name)) return made.get(name);
    if (!index[name]) throw new Error(`the hayride has no picture ${name}`);
    const s = { name, map: { value: grey }, relief: { value: flat }, ready: false }; made.set(name, s); waiting.push(s); return s;
  }
  const decode = (name, at) => createImageBitmap(new Blob([cut(name, at[0], at[1])], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
  const joiner = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { three: { value: null }, wide: { value: 1 } },
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    // each third is read half a pixel inside its edges, so that no third bleeds into its neighbour;
    // nothing real is rougher than .92, so white there means "nothing here": a hole in cloth, the space between hairs
    fragmentShader: "varying vec2 at; uniform sampler2D three; uniform float wide; void main() { float x = clamp(at.x, .5 / wide, 1. - .5 / wide) / 3., rough = texture2D(three, vec2(x + 2. / 3., at.y)).r; gl_FragColor = vec4(texture2D(three, vec2(x, at.y)).r, texture2D(three, vec2(x + 1. / 3., at.y)).r, min(rough, .92), 1. - step(.962, rough)); }" });
  const settle = (t, anisotropy) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = anisotropy; t.flipY = false; };
  // Until the card has done what it was given (two seconds at the most: some never say so).
  async function done(gl) { const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!sync) return; const from = performance.now(); while (gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() - from < 2000) await new Promise((go) => setTimeout(go, 1)); gl.deleteSync(sync); }
  async function load(renderer, s) {
    const row = index[s.name], [c, n] = await Promise.all([decode(s.name, row.c), decode(s.name, row.n)]), aniso = Math.min(half ? 2 : 6, renderer.capabilities.getMaxAnisotropy()), size = half ? Math.max(256, row.size / 2) : row.size;
    if (closed) { c.close?.(); n.close?.(); return; }
    let picture = c; if (half) { picture = await createImageBitmap(c, { resizeWidth: size, resizeHeight: size, resizeQuality: "high" }); c.close?.(); }
    const map = new THREE.Texture(picture); map.colorSpace = THREE.SRGBColorSpace; settle(map, aniso); map.needsUpdate = true;
    map.onUpdate = () => { map.onUpdate = null; };
    const wide = new THREE.Texture(n); wide.flipY = false; wide.generateMipmaps = false; wide.minFilter = wide.magFilter = THREE.LinearFilter; wide.needsUpdate = true;
    const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }); settle(target.texture, aniso);
    joiner.uniforms.three.value = wide; joiner.uniforms.wide.value = row.size; quad.material = joiner;
    const before = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(target); renderer.render(stage, eye); renderer.setRenderTarget(before); renderer.autoClear = auto;
    // Each of these grey pictures takes twelve megabytes on its way through the card, twice. With sixty of them left waiting
    // at once the card runs out of room, says nothing, and every picture after that comes out black: so it is waited for.
    await done(renderer.getContext()); wide.dispose(); n.close?.(); if (closed) { target.dispose(); return; }
    s.map.value = map; s.relief.value = target.texture; s.target = target; s.ready = true;
  }
  return {
    surface, get waiting() { return waiting.length; },
    // Everything asked for so far, unpacked a few at a time; `step` hears how far it has got.
    async ready(renderer, step) {
      const list = waiting.splice(0), total = list.length; let done = 0;
      const worker = async () => { while (list.length && !closed) { await load(renderer, list.shift()); step?.(++done / total); } };
      await Promise.all(Array.from({ length: 4 }, worker));
    },
    dispose() { closed = true; for (const s of made.values()) { if (s.ready) { s.map.value.dispose(); s.target.dispose(); } } made.clear(); grey.dispose(); flat.dispose(); joiner.dispose(); quad.geometry.dispose(); },
  };
}
