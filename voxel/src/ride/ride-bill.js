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

// How long a night lasts, in seconds, to the end of the lane: the way itself, and what stops the wagon on it (measured over whole rides).
export function secondsOf({ level, scares }, gentle = false) {
  const has = (id) => scares.includes(id);
  return [257, 308, 333][level] + 12 * has("spider-drop") + 7 * has("grannys-last-light") + 40 * (has("hollow-man") && !gentle) - (gentle ? (level > 1 ? 44 : 17) : 0);
}

// Where you can climb on, in the order you come to them. `from` is how far short of it you are, in metres along the lane; `on` is where it says you get on, if not simply "at" it;
// `by` is what the farm buys for it, a scare or a longer way round (its number). Some of the sets stand from the first night, and are only half awake until then.
export const CHAPTERS = Object.freeze([
  { id: "gate", title: "The gate", from: -14.8 }, { id: "scarecrows", title: "The scarecrows", from: -15, by: "turning-scarecrows" }, { id: "granny", title: "Granny's lantern", from: -11, by: "grannys-last-light" }, { id: "spiders", title: "The spider tunnel", from: -17.4, by: "spider-drop" }, { id: "bride", title: "The bride", on: "beside the bride", from: -13, by: "bride-procession" },
  { id: "pursuit", title: "The picture show", from: -14.8, by: "spectral-burst" }, { id: "bus", title: "The prison bus", from: -14, by: "bus-breakout" }, { id: "taken", title: "Dragged off", on: "where it drags you off", from: -12, by: 2 }, { id: "graveyard", title: "The graveyard", from: -15, by: 1 }, { id: "thicket", title: "The thicket", from: -14, by: 2 }, { id: "clearing", title: "The breakdown", on: "before it breaks down", from: -7.5, by: "hollow-man" },
]);
export const chaptersFor = (bill = EVERYTHING, gentle = false) => { const there = setsFor(bill, gentle); return CHAPTERS.filter((c) => there.includes(c.id)); };
const paid = ({ level, scares }, by) => by === undefined || (typeof by === "number" ? level >= by : scares.includes(by));
// The whole programme: what is `there` tonight, and whether what the farm can buy for it has been `bought`. Bought but not there is what a gentle night leaves out.
export const programme = (bill = EVERYTHING, gentle = false) => { const there = setsFor(bill, gentle); return CHAPTERS.map(({ id, title, by }) => ({ id, title, by, there: there.includes(id), bought: paid(bill, by) })); };
