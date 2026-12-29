// Display-only Lantern Night palettes, in the already-spread WORLD grid.
// The clock is existing saved active village time; no wall-clock or save field.
import { PLAN_SCALE as K } from "./village.js";
import { EXPANSION_AREA_BY_ID } from "./village-expansion.js";
import { TOWN_SQUARE } from "../rules/village-spread.js";

export const VILLAGE_GRADE_BLEND_WIDTH = 6;
export const VILLAGE_ATMOSPHERE_CYCLE_SECONDS = 2700;
const linear = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
const colour = hex => Object.freeze([linear((hex >> 16 & 255) / 255), linear((hex >> 8 & 255) / 255), linear((hex & 255) / 255)]);
const palette = (id, fog, sky, ground, moon, lamp, shadows, lights, saturation = .97) => Object.freeze({
  id, fog: colour(fog), sky: colour(sky), ground: colour(ground), moon: colour(moon), lamp: colour(lamp),
  shadows: Object.freeze(shadows), lights: Object.freeze(lights), saturation, contrast: 1, vignette: .1,
});
// A storybook twilight: the sky fills every shade with lavender, the ground answers in mauve, and the moon is cream.
export const VILLAGE_DISTRICT_GRADES = Object.freeze({
  green: palette("green", 0x4d4380, 0xb6b6ea, 0x745a78, 0xffeedd, 0xffb06a, [.004, .002, .010], [.012, .006, -.004]),
  square: palette("square", 0x5a4482, 0xbfb6e6, 0x7a5a74, 0xffeadb, 0xffbb76, [.006, .001, .010], [.016, .008, -.005]),
  copse: palette("copse", 0x3b5672, 0xa4c0e6, 0x4c6466, 0xf2f6df, 0xf5be7d, [.001, .006, .008], [.007, .010, .000]),
  quarry: palette("quarry", 0x465b88, 0xacbdf0, 0x57607c, 0xfdf0e2, 0xffb77c, [.001, .004, .010], [.008, .008, .004]),
  moor: palette("moor", 0x604878, 0xbeb0ea, 0x76566e, 0xffe9dc, 0xffb078, [.006, .001, .010], [.012, .006, .001]),
  marsh: palette("marsh", 0x3f5f80, 0xa6c4ec, 0x4d6470, 0xf4f4e6, 0xf5c288, [.001, .006, .010], [.006, .009, .005]),
  acre: palette("acre", 0x5f4c70, 0xc0b6dc, 0x77604e, 0xfff0d6, 0xffbc70, [.005, .003, .005], [.016, .010, -.003]),
});
const square = [TOWN_SQUARE.x0 * K, TOWN_SQUARE.z0 * K, TOWN_SQUARE.x1 * K, TOWN_SQUARE.z1 * K];
export const VILLAGE_GRADE_ZONES = Object.freeze(["square", "copse", "quarry", "moor", "marsh", "acre"].map(id => Object.freeze({ id, bounds: Object.freeze(id === "square" ? square : [...EXPANSION_AREA_BY_ID[id].bounds]) })));
const COLOURS = ["fog", "sky", "ground", "moon", "lamp", "shadows", "lights"], SCALARS = ["saturation", "contrast", "vignette"];
const TIME_SCALARS = ["exposure", "hemi", "sun", "fogScale"];
const TIME_STATES = Object.freeze([
  { name: "night", warmth: 0, exposure: 1.12, hemi: 1.5, sun: 1.9, fogScale: 1 },
  { name: "dawn", warmth: .012, exposure: 1.15, hemi: 1.56, sun: 1.98, fogScale: .94 },
  { name: "dusk", warmth: .020, exposure: 1.1, hemi: 1.44, sun: 1.82, fogScale: 1.06 },
]);
const smooth = value => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };

export function createVillageGradeSample() {
  return { ...Object.fromEntries(COLOURS.map(key => [key, [0, 0, 0]])), saturation: 1, contrast: 1, vignette: 0, exposure: 1.12, hemi: 1.5, sun: 1.9, fogScale: 1, district: "green", phase: "night" };
}

// Continuous over rectangle edges and corners; only six fixed zones are read.
// Explicit priority handles the Green/Square overlap without a nearest-id jump.
export function villageAtmosphereAt(point, seconds = 0, out = createVillageGradeSample()) {
  const base = VILLAGE_DISTRICT_GRADES.green;
  for (const key of COLOURS) for (let i = 0; i < 3; i++) out[key][i] = base[key][i];
  for (const key of SCALARS) out[key] = base[key];
  out.district = "green";
  if (Number.isFinite(point?.x) && Number.isFinite(point?.z)) for (const zone of VILLAGE_GRADE_ZONES) {
    const [x0, z0, x1, z1] = zone.bounds;
    const edge = Math.min(point.x - x0, x1 - point.x, point.z - z0, z1 - point.z), weight = smooth(.5 + edge / VILLAGE_GRADE_BLEND_WIDTH), target = VILLAGE_DISTRICT_GRADES[zone.id];
    if (!weight) continue;
    for (const key of COLOURS) for (let i = 0; i < 3; i++) out[key][i] += (target[key][i] - out[key][i]) * weight;
    for (const key of SCALARS) out[key] += (target[key] - out[key]) * weight;
    if (weight >= .5) out.district = zone.id;
  }
  // A long, gentle night→dawn→dusk cycle keeps the village moonlit. Starting
  // saves begin at night; pausing or reloading never resets or jumps the phase.
  const clock = Number.isFinite(seconds) ? Math.max(0, seconds) : 0, phase = clock % VILLAGE_ATMOSPHERE_CYCLE_SECONDS / VILLAGE_ATMOSPHERE_CYCLE_SECONDS * 3;
  const part = Math.floor(phase), blend = smooth(phase - part);
  const a = TIME_STATES[part], b = TIME_STATES[(part + 1) % TIME_STATES.length], warmth = a.warmth + (b.warmth - a.warmth) * blend;
  for (const key of TIME_SCALARS) out[key] = a[key] + (b[key] - a[key]) * blend;
  out.phase = blend < .5 ? a.name : b.name;
  out.lights[0] += warmth; out.lights[1] += warmth * .32;
  return out;
}
