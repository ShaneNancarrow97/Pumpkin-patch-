import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRideStage } from "../src/ride/ride-stage.js";
import { createOpening } from "../src/ride/ride-intro.js";
import { rideModels, readPack } from "../src/ride/ride-pack.js";

// A shader that does not compile says so only to a browser's console, and what it was to draw is simply not there. The whole ride is put up here without one,
// and every program that it would ask for is read through for what some card or other has turned down.
const read = (name) => new Uint8Array(readFileSync(new URL(`../assets/hayride/${name}`, import.meta.url))), blank = () => ({ name: "blank", map: { value: null }, relief: { value: null }, ready: true });
const stage = createRideStage({ models: rideModels(readPack(read("ride-models.pack"))), pictures: { surface: blank, ready: async () => {}, dispose() {} } }); for (const [, make] of stage.steps()) make(); stage.opening = createOpening(stage).build();
const programs = new Map(), take = (m) => { if (!m) return; if (m.isShaderMaterial) for (const [part, text] of [["vertex", m.vertexShader], ["fragment", m.fragmentShader]]) { const key = `${part} ${text}`; if (!programs.has(key)) programs.set(key, { name: `${m.name || "a pass over the picture"} (${part})`, text }); } take(m.userData?.depth); };
for (const wood of [stage.wood, stage.opening.wood]) wood.traverse((o) => { for (const m of [o.material].flat()) take(m); });
stage.picture.prepare({ compile(scene) { const all = new Set(); scene.traverse((o) => { if (o.material) { take(o.material); all.add(o.material); } }); return all; } });
// as the card reads it: without what is said beside it, and without the lines that are not for it
const plain = (text) => text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, ""), words = (text) => new Set(plain(text).replace(/^\s*#[^\n]*$/gm, "").match(/(?<![\w.])[A-Za-z_]\w*/g) ?? []);

test("the whole ride can be put up, and it is all there", () => { assert.ok(programs.size > 40, `${programs.size} programs`); for (const name of ["legs", "spider", "glints", "night depth", "a pass over the picture"]) assert.ok([...programs.values()].some((p) => p.name.startsWith(name)), `${name} is among them`); });

test("no shader calls anything by a word that the language keeps for itself", () => {
  const KEPT = new Set("coherent volatile restrict readonly writeonly resource atomic_uint noperspective patch sample subroutine common partition active asm class union enum typedef template this goto inline noinline public static extern external interface long short double half fixed unsigned superp input output hvec2 hvec3 hvec4 dvec2 dvec3 dvec4 fvec2 fvec3 fvec4 sampler3DRect filter image1D image2D image3D imageCube sizeof cast namespace using sampler1D sampler2DRect".split(" "));
  for (const { name, text } of programs.values()) for (const w of words(text)) assert.ok(!KEPT.has(w), `${name} uses the word "${w}"`);
});

test("every shader is whole: what is opened is closed, and what is taken in from three stands on a line of its own", () => {
  for (const { name, text } of programs.values()) { const t = plain(text); for (const [a, b] of ["{}", "()", "[]"]) assert.equal(t.split(a).length, t.split(b).length, `${name}: ${a} and ${b}`); for (const line of text.split("\n")) assert.ok(!line.includes("#include") || line.trimStart().startsWith("#include"), `${name}: ${line.trim().slice(0, 80)}`); assert.ok(!/undefined|NaN|\[object/.test(t), `${name} has something in it that was never written`); }
});

test("no step goes from its far edge to its near one, which means something else to every card", () => {
  for (const { name, text } of programs.values()) for (const [all, a, b] of plain(text).matchAll(/smoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)) assert.ok(+a < +b, `${name}: ${all}`);
});
