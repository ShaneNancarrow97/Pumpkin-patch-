import { readFileSync } from "node:fs";
import { createHollowStage } from "../../src/hollow/hollow-stage.js";
import { SCENES } from "../../src/hollow/hollow-scenes.js";
import { HOLLOW } from "../../src/hollow/hollow-show.js";
import { walker } from "../../src/hollow/hollow-walk.js";
import { createCues } from "../../src/ride/ride-cues.js";
import { readPack, rideModels } from "../../src/ride/ride-pack.js";
import { soundsOf } from "../../src/ride/ride-sound.js";

// The Hollow House put up without a picture, and walked as fast as it will go.
// Everything that moves in it moves; only the pictures on the walls are blank.
const read = (name) => readPack(new Uint8Array(readFileSync(new URL(`../../assets/hayride/${name}`, import.meta.url))));
const sounds = ["ride-sounds.pack", "hollow-sounds.pack"].map(read);
export const LIBRARY = { index: Object.assign({}, ...sounds.map((p) => p.index)) };
export const STEP = 1 / 30;

export function house({ show, gentle = false, who = "natalie" } = {}) {
  const blank = () => ({ name: "blank", map: { value: null }, relief: { value: null }, ready: true });
  const stage = createHollowStage({ models: rideModels(["ride-models.pack", "hollow-models.pack"].map(read)), pictures: { surface: blank, ready: async () => {}, dispose() {} }, SCENES, createCues, show, gentle, who });
  for (const [, build] of stage.steps()) build();
  return stage;
}

// Put down `from` metres from the door into a place, as the player does it (ride/ride-player.js: put).
export function putDown(stage, id, from) {
  const at = stage.places.find((p) => p.id === id).at + from, way = walker(stage.walk);
  way.put(at, id === HOLLOW.first);
  for (let i = 20; i > 0; i--) stage.tick(STEP, { along: at - .8 * i / 30 });
  stage.heard();
  return way;
}

// Go on from there until `done(stage, seconds)`; every step of it is shown to `each(stage, heard, seconds)`. `most` is for a walk that would never end: all of the house takes some thirteen minutes.
export function walkOn(stage, way, { done, each = () => {}, most = 1500 }) {
  let t = 0;
  while (t < most && !done(stage, t)) { way.tick(STEP, stage.way, stage.leap); stage.tick(STEP, { along: way.along }); t += STEP; each(stage, stage.heard(), t, way); }
  return t;
}

// What the player has unpacked at any one place on the way: the house's own sounds, and those of the room you are in and the next.
export function unpacked(stage) {
  const all = stage.places, of = (id) => (SCENES[id] ? soundsOf(LIBRARY, SCENES[id].play, ...(SCENES[id].with ?? [])) : []);
  const sets = all.map((p, i) => new Set([...HOLLOW.always, ...of(p.id), ...of(all[(i + 1) % all.length].id)]));
  return (along) => sets[Math.max(0, all.findLastIndex((p) => along - p.at > -HOLLOW.hears))];
}
