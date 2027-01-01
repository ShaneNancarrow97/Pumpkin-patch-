import test from "node:test";
import assert from "node:assert/strict";
import { glb, library } from "../tools/models/unpack.mjs";

test("every figure comes out of its pack as a whole .glb: shape, skeleton and colours", () => {
  const all = library(); for (const name of ["butler", "clown", "patient", "lodger", "caller", "bather", "neighbour", "mate-m", "chair"]) {
    const e = all.get(name), b = glb(e), long = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + long)), bones = e.info.bones ?? []; assert.equal(b.toString("latin1", 0, 4), "glTF"); assert.equal(b.readUInt32LE(8), b.length); assert.equal(b.readUInt32LE(20 + long) , json.buffers[0].byteLength);
    for (const v of json.bufferViews) assert.ok(v.byteOffset % 4 === 0 && v.byteOffset + v.byteLength <= json.buffers[0].byteLength); assert.equal(json.accessors[json.meshes[0].primitives[0].attributes.POSITION].count, e.geometry(e.levels[0]).attributes.position.count); assert.equal(json.images.length, 1); assert.equal(json.skins?.[0].joints.length ?? 0, bones.length);
    // each bone, followed down from the top, stands where the game has it
    const stand = (i) => { const up = bones[i][1], from = bones[up] ? stand(up) : [0, 0, 0]; return json.nodes[i + 1].translation.map((v, k) => v + from[k]); }; bones.forEach(([, , p], i) => stand(i).forEach((v, k) => assert.ok(Math.abs(v - p[k]) < 1e-6)));
  }
});
