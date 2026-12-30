import * as THREE from "three";

// The hayride's files (tools/hayride/ makes them) all have one shape: a u32
// length, a JSON index, then the data. They come in as data: addresses, so
// nothing of them is unpacked until somebody goes for a ride.
export function readPack(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), n = new DataView(view.buffer, view.byteOffset, 4).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(view.subarray(4, 4 + n)));
  return { index, bytes: view, base: 4 + n, cut: (at, size) => view.subarray(4 + n + at, 4 + n + at + size) };
}
export async function openPack(source) {
  if (typeof source !== "string") return readPack(source);
  try { return readPack(new Uint8Array(await (await fetch(source)).arrayBuffer())); } catch { return readPack(unfold(source)); }
}
// A page that is not allowed to fetch anything, not even from itself, takes the address apart by hand.
export function unfold(address) {
  const from = address.indexOf(",") + 1, n = address.length - from, end = address.endsWith("==") ? 2 : address.endsWith("=") ? 1 : 0, out = new Uint8Array(n / 4 * 3 - end), step = 4 * 8192;
  for (let i = 0, o = 0; i < n; i += step) { const text = atob(address.slice(from + i, from + Math.min(n, i + step))); for (let k = 0; k < text.length; k++) out[o++] = text.charCodeAt(k); }
  return out;
}

// Models: name -> levels of detail -> geometry, made the first time it is asked for.
export function rideModels(pack) {
  const made = new Map(), { index, bytes, base } = pack;
  const array = (Type, at, count) => { const from = bytes.byteOffset + base + at; return from % Type.BYTES_PER_ELEMENT ? new Type(bytes.slice(base + at, base + at + count * Type.BYTES_PER_ELEMENT).buffer) : new Type(bytes.buffer, from, count); };
  function geometry(name, level = "near") {
    const key = `${name}/${level}`; if (made.has(key)) return made.get(key);
    const l = index[name]?.levels[level]; if (!l) throw new Error(`the hayride has no model ${key}`);
    const g = new THREE.BufferGeometry(), p = array(Uint16Array, l.p, l.n * 3), u = array(Uint16Array, l.u, l.n * 2), P = new Float32Array(l.n * 3), U = new Float32Array(l.n * 2);
    for (let i = 0; i < l.n; i++) {
      for (let k = 0; k < 3; k++) P[i * 3 + k] = l.lo[k] + p[i * 3 + k] / 65535 * l.size[k];
      for (let k = 0; k < 2; k++) U[i * 2 + k] = l.ulo[k] + u[i * 2 + k] / 65535 * l.usize[k];
    }
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2));
    g.setAttribute("normal", new THREE.BufferAttribute(array(Int8Array, l.d, l.n * 4), 4, true));
    if (l.c !== undefined) g.setAttribute("shade", new THREE.BufferAttribute(array(Uint8Array, l.c, l.n * l.cn), l.cn, true));
    if (l.j !== undefined) { g.setAttribute("skinIndex", new THREE.BufferAttribute(array(Uint8Array, l.j, l.n * 4), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(array(Uint8Array, l.w, l.n * 4), 4, true)); }
    g.setIndex(new THREE.BufferAttribute(l.n < 65536 ? array(Uint16Array, l.f, l.t * 3) : array(Uint32Array, l.f, l.t * 3), 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...l.lo), new THREE.Vector3(...l.lo.map((v, k) => v + l.size[k]))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    g.name = key; made.set(key, g); return g;
  }
  return { index, geometry, has: (name, level = "near") => !!index[name]?.levels[level], levels: (name) => Object.keys(index[name]?.levels ?? {}), of: (name) => index[name], dispose() { for (const g of made.values()) g.dispose(); made.clear(); } };
}

// Pictures: each surface has its colours, and a grey picture three times as
// wide holding the two slopes of its relief and its roughness. The card puts
// those three back together, once, into one texture with its own small copies.
export function ridePictures(pack, { half = false } = {}) {
  const made = new Map(), waiting = [];
  const blank = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  const grey = blank(90, 84, 78), flat = blank(128, 128, 210);
  function surface(name) {
    if (made.has(name)) return made.get(name);
    if (!pack.index[name]) throw new Error(`the hayride has no picture ${name}`);
    const s = { name, map: { value: grey }, relief: { value: flat }, ready: false }; made.set(name, s); waiting.push(s); return s;
  }
  const decode = (at) => createImageBitmap(new Blob([pack.cut(at[0], at[1])], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
  const joiner = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { three: { value: null }, wide: { value: 1 } },
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    // each third is read half a pixel inside its edges, so that no third bleeds into its neighbour;
    // nothing real is rougher than .92, so white there means "nothing here": a hole in cloth, the space between hairs
    fragmentShader: "varying vec2 at; uniform sampler2D three; uniform float wide; void main() { float x = clamp(at.x, .5 / wide, 1. - .5 / wide) / 3., rough = texture2D(three, vec2(x + 2. / 3., at.y)).r; gl_FragColor = vec4(texture2D(three, vec2(x, at.y)).r, texture2D(three, vec2(x + 1. / 3., at.y)).r, min(rough, .92), 1. - step(.962, rough)); }" });
  const settle = (t, anisotropy) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = anisotropy; t.flipY = false; };
  async function load(renderer, s) {
    const row = pack.index[s.name], [c, n] = await Promise.all([decode(row.c), decode(row.n)]), aniso = Math.min(half ? 2 : 6, renderer.capabilities.getMaxAnisotropy()), size = half ? Math.max(256, row.size / 2) : row.size;
    let picture = c; if (half) { picture = await createImageBitmap(c, { resizeWidth: size, resizeHeight: size, resizeQuality: "high" }); c.close?.(); }
    const map = new THREE.Texture(picture); map.colorSpace = THREE.SRGBColorSpace; settle(map, aniso); map.needsUpdate = true;
    map.onUpdate = () => { map.onUpdate = null; };
    const wide = new THREE.Texture(n); wide.flipY = false; wide.generateMipmaps = false; wide.minFilter = wide.magFilter = THREE.LinearFilter; wide.needsUpdate = true;
    const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }); settle(target.texture, aniso);
    joiner.uniforms.three.value = wide; joiner.uniforms.wide.value = row.size; quad.material = joiner;
    const before = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(target); renderer.render(stage, eye); renderer.setRenderTarget(before); renderer.autoClear = auto;
    wide.dispose(); n.close?.(); s.map.value = map; s.relief.value = target.texture; s.target = target; s.ready = true;
  }
  return {
    surface, get waiting() { return waiting.length; },
    // Everything asked for so far, unpacked a few at a time; `step` hears how far it has got.
    async ready(renderer, step) {
      const list = waiting.splice(0), total = list.length; let done = 0;
      const worker = async () => { while (list.length) { await load(renderer, list.shift()); step?.(++done / total); } };
      await Promise.all(Array.from({ length: 4 }, worker));
    },
    dispose() { for (const s of made.values()) { if (s.ready) { s.map.value.dispose(); s.target.dispose(); } } made.clear(); grey.dispose(); flat.dispose(); joiner.dispose(); quad.geometry.dispose(); },
  };
}
