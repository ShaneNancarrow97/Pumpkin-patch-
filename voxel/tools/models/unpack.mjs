// The figures and furniture of the haunted hayride and the Hollow House, taken out of their packs as ordinary .glb files
// (shape, skeleton, skin weights, colours), for Blender or any viewer.
//
//   node tools/models/unpack.mjs                        what there is
//   node tools/models/unpack.mjs OUT clown butler ...   those (or: house, ride, all)
//
// A copy to look at and to learn from: the game goes on reading the packs, and nothing here writes to them.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readPack, rideModels } from "../../src/ride/ride-pack.js";

const HOME = new URL("../../assets/hayride/", import.meta.url), FILES = { house: "hollow", ride: "ride" };
export function library() {
  const all = new Map(); for (const [where, file] of Object.entries(FILES)) {
    const open = (kind) => readPack(fs.readFileSync(new URL(`${file}-${kind}.pack`, HOME))), pack = open("models"), pictures = open("pictures"), models = rideModels([pack]);
    for (const [name, info] of Object.entries(pack.index)) all.set(name, { name, where, info, levels: Object.keys(info.levels), geometry: (level) => models.geometry(name, level), picture: (kind) => { const row = pictures.index[info.picture ?? name]; return row ? pictures.cut(...row[kind]) : null; } });
  }
  return all;
}

// One .glb: its bones only ever stand away from one another at rest, none of them is turned.
export function glb(entry, level = entry.levels[0]) {
  const g = entry.geometry(level), bones = entry.info.bones, bits = [], views = [], accessors = []; let long = 0;
  const view = (data, target) => { const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = Buffer.alloc(-b.length & 3); views.push({ buffer: 0, byteOffset: long, byteLength: b.length, ...(target ? { target } : {}) }); bits.push(b, pad); long += b.length + pad.length; return views.length - 1; };
  const put = (array, type, componentType, target, more = {}) => accessors.push({ bufferView: view(array, target), componentType, count: array.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], type, ...more }) - 1;
  const { position: P, normal: N, uv: U, skinIndex: J, skinWeight: W } = g.attributes, n = P.count, normals = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const [x, y, z] = [0, 1, 2].map((k) => N.array[i * 4 + k]), l = Math.hypot(x, y, z) || 1; normals.set([x / l, y / l, l === 1 && !x && !y && !z ? 1 : z / l], i * 3); }
  const attributes = { POSITION: put(P.array, "VEC3", 5126, 34962, { min: g.boundingBox.min.toArray().map(Math.fround), max: g.boundingBox.max.toArray().map(Math.fround) }), NORMAL: put(normals, "VEC3", 5126, 34962), TEXCOORD_0: put(U.array, "VEC2", 5126, 34962) };
  const json = { asset: { version: "2.0", generator: "Pumpkin Patch tools/models/unpack.mjs" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: entry.name, mesh: 0 }], meshes: [{ name: entry.name, primitives: [{ attributes, material: 0 }] }], materials: [{ name: entry.name, doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .8 } }] };
  if (bones && J && W) {
    const weights = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = [0, 1, 2, 3].map((k) => W.array[i * 4 + k]), sum = w.reduce((a, b) => a + b, 0); weights.set(sum ? w.map((v) => v / sum) : [1, 0, 0, 0], i * 4); }
    const joints = Uint8Array.from(J.array, (v, i) => (weights[i] ? v : 0)); attributes.JOINTS_0 = put(joints, "VEC4", 5121, 34962); attributes.WEIGHTS_0 = put(weights, "VEC4", 5126, 34962);
    const undo = new Float32Array(bones.length * 16); bones.forEach(([name, parent, p], i) => { const from = bones[parent]?.[2] ?? [0, 0, 0]; json.nodes.push({ name, translation: p.map((v, k) => v - from[k]) }); undo.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1], i * 16); });
    bones.forEach(([, parent], i) => { if (bones[parent]) (json.nodes[parent + 1].children ??= []).push(i + 1); else json.scenes[0].nodes.push(i + 1); });
    json.nodes[0].skin = 0; json.skins = [{ joints: bones.map((_, i) => i + 1), inverseBindMatrices: put(undo, "MAT4", 5126) }];
  }
  json.meshes[0].primitives[0].indices = put(g.index.array, "SCALAR", g.index.array instanceof Uint16Array ? 5123 : 5125, 34963);
  const colours = entry.picture("c"); if (colours) { json.images = [{ name: entry.info.picture ?? entry.name, mimeType: "image/webp", bufferView: view(colours) }]; json.textures = [{ extensions: { EXT_texture_webp: { source: 0 } } }]; json.extensionsUsed = json.extensionsRequired = ["EXT_texture_webp"]; json.materials[0].pbrMetallicRoughness.baseColorTexture = { index: 0 }; }
  Object.assign(json, { accessors, bufferViews: views, buffers: [{ byteLength: long }] });
  const text = Buffer.from(JSON.stringify(json)), words = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]), data = Buffer.concat(bits), head = (size, kind) => { const b = Buffer.alloc(8); b.writeUInt32LE(size, 0); b.writeUInt32LE(kind, 4); return b; }, top = Buffer.alloc(12); top.write("glTF"); top.writeUInt32LE(2, 4); top.writeUInt32LE(28 + words.length + data.length, 8);
  return Buffer.concat([top, head(words.length, 0x4e4f534a), words, head(data.length, 0x004e4942), data]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [out, ...names] = process.argv.slice(2), all = library();
  if (!out) for (const where of Object.keys(FILES)) { const its = [...all.values()].filter((e) => e.where === where), list = (bones) => its.filter((e) => !!e.info.bones === bones).map((e) => e.name).join(", "); console.log(`${where}\n  with a skeleton: ${list(true)}\n  without: ${list(false)}`); }
  else {
    const wanted = (names.length ? names : ["house"]).flatMap((n) => n === "all" ? [...all.values()] : FILES[n] ? [...all.values()].filter((e) => e.where === n) : all.get(n) ?? (console.error(`no model called ${n}`), process.exitCode = 1, []));
    fs.mkdirSync(out, { recursive: true }); for (const e of wanted) { const file = path.join(out, `${e.name}.glb`), data = glb(e); fs.writeFileSync(file, data); console.log(`${file}  ${e.geometry(e.levels[0]).attributes.position.count} points, ${e.info.bones?.length ?? 0} bones, ${Math.round(data.length / 1024)} KB`); }
  }
}
