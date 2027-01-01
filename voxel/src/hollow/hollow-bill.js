import { placeOf } from "./hollow-plan.js";
import { MAZE_PREFABS, FOYER_DEFAULT_FINISHES } from "../content/hollow-house.js";

// What stands in the house tonight. As with the hayride (ride/ride-bill.js) it
// is what the farm has: the attraction's tier says how many of the five rooms
// are open, each haunt that is owned and switched on wakes the room it belongs
// to, and the foyer is finished the way it was chosen. A room without its haunt
// is only half awake.
export const HAUNTS = Object.freeze(MAZE_PREFABS.map((p) => ({ id: p.id, tier: p.tier, name: p.name })));
const all = Object.freeze(HAUNTS.map((h) => h.id));
export const EVERYTHING = Object.freeze({ tier: 5, scares: all, finishes: FOYER_DEFAULT_FINISHES }), OPENING_NIGHT = Object.freeze({ tier: 1, scares: Object.freeze([]), finishes: FOYER_DEFAULT_FINISHES });
export const HALFWAY = Object.freeze({ tier: 3, scares: Object.freeze(["cobweb-canopy", "spectral-parade"]), finishes: FOYER_DEFAULT_FINISHES });
export function billOf(state) {
  const h = state?.hollowHouse ?? {}, tier = Math.max(1, Math.min(5, h.tier | 0 || 1)), owned = new Set(h.haunts?.owned ?? []), on = new Set(h.haunts?.active ?? []);
  return { tier, scares: HAUNTS.filter((p) => p.tier <= tier && owned.has(p.id) && on.has(p.id)).map((p) => p.id), finishes: { ...FOYER_DEFAULT_FINISHES, ...h.foyer?.finishes } };
}
export const billKey = (b) => `${b.tier}|${[...b.scares].sort().join(",")}|${Object.entries(b.finishes ?? {}).sort().map((e) => e.join(":")).join(",")}`;

// The way through: every room is reached by the passage, and out of the last of them the passage brings you home, on the second try.
const ORDER = [["porch", 1], ["foyer", 1], ["passage-1", 1], ["servants", 1], ["cellar", 2], ["passage-2", 2], ["parlour", 3], ["landing-1", 1], ["bedroom", 1], ["landing-2", 1], ["bathroom", 2], ["passage-3", 3], ["laboratory", 4], ["passage-4", 1], ["passage-5", 1], ["crypt", 5], ["garden", 1]];
export const placesFor = (bill) => ORDER.filter(([, tier]) => tier <= bill.tier).map(([id]) => placeOf(id));

// Where you can come in, in the order you come to them, and what the farm has to have for it: so many rooms open. `from` is how far short of the door you are.
export const CHAPTERS = Object.freeze([
  ["porch", "The front steps", 0], ["foyer", "The front hall"], ["passage-1", "The long passage"], ["servants", "The gap in the wall"], ["cellar", "The cobweb cellar"], ["passage-2", "The passage, again"], ["parlour", "The séance parlour"],
  ["landing-1", "Up the back stairs"], ["bedroom", "The room with the window"], ["landing-2", "The door at the end", .95], ["bathroom", "The bathroom"], ["passage-3", "The passage, once more"], ["laboratory", "The storm laboratory"], ["passage-4", "The last of the light"], ["passage-5", "The coat stand"], ["crypt", "The velvet crypt"], ["garden", "The way out"],
].map(([id, title, from = -.9]) => Object.freeze({ id, title, from, tier: ORDER.find(([o]) => o === id)[1] })));
export const programme = (bill = EVERYTHING) => CHAPTERS.map(({ id, title, tier }) => ({ id, title, there: tier <= bill.tier, bought: tier <= bill.tier }));
