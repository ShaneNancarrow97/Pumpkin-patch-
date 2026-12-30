import { HAYRIDE_SCARES } from "../content/hayride.js";

// What is on tonight.
//
// The farm buys the hayride piece by piece: the tier of the attraction, each of
// its scares, and two longer ways round. A bill says how much of it there is by
// now, and the stage puts up that much and no more. It never hears about money.
const whole = (n, lo, hi) => Math.max(lo, Math.min(hi, Number.isInteger(n) ? n : lo));

export const EVERYTHING = Object.freeze({ level: 2, tier: 3, scares: Object.freeze(HAYRIDE_SCARES.map((p) => p.id)) });
export const HALFWAY = Object.freeze({ level: 1, tier: 2, scares: Object.freeze(HAYRIDE_SCARES.filter((p) => p.tier <= 2).map((p) => p.id)) });
export const OPENING_NIGHT = Object.freeze({ level: 0, tier: 1, scares: Object.freeze([]) });

// From the farm's own books. A scare is on when it has been bought, has not been switched off, and the attraction is big enough for it.
export function billOf(state) {
  const h = state?.hayride, tier = whole(h?.tier, 1, 3), owned = new Set(h?.haunts?.owned), active = new Set(h?.haunts?.active);
  return { level: whole(h?.routeLevel, 0, 2), tier, scares: HAYRIDE_SCARES.filter((p) => p.tier <= tier && owned.has(p.id) && active.has(p.id)).map((p) => p.id) };
}
// Two bills with the same key put up the same ride.
export const billKey = ({ level, tier, scares }) => `${level}.${tier}.${HAYRIDE_SCARES.map((p) => +scares.includes(p.id)).join("")}`;

// The sets that stand along the lane for a bill, in the order you come to them. Gently, nobody is taken off the wagon, and it never breaks down.
export function setsFor({ level, scares }, gentle = false) {
  const has = (id) => scares.includes(id);
  return ["gate", "scarecrows", has("grannys-last-light") && "granny", "spiders", "bride", "pursuit", "bus", level > 1 && !gentle && "taken", level > 0 && "graveyard", level > 1 && "thicket", has("hollow-man") && !gentle && "clearing"].filter(Boolean);
}
