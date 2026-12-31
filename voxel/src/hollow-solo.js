// The Hollow House by itself: one page, nothing else of the farm.
//   node build.mjs --hollow   →   dist/hollow-house.html
import { openHollow } from "./hollow/hollow-assets.js";
import { EVERYTHING, HALFWAY, OPENING_NIGHT } from "./hollow/hollow-bill.js";
import { createHollowPlayer, HOUSE_TOUR } from "./hollow/hollow-show.js";
import { createRideHouse } from "./ride/ride-house.js";

// There is no farm here to build it up piece by piece, so the page lets you say how far you have got.
const BILLS = { all: EVERYTHING, half: HALFWAY, new: OPENING_NIGHT };
const choice = { who: "natalie", gentle: false, built: "all", volume: .85, picture: "auto", ...(() => { try { return JSON.parse(localStorage.getItem("hollow-house") ?? "{}"); } catch { return {}; } })() };
const house = createRideHouse({
  tour: HOUSE_TOUR, player: createHollowPlayer, packs: openHollow, choice, keep() { try { localStorage.setItem("hollow-house", JSON.stringify(choice)); } catch { /* a page may not be allowed to remember */ } },
  bill: () => BILLS[choice.built] ?? EVERYTHING, built: true, words: { over: "The Pumpkin Patch, after dark" },
});
house.open();
globalThis.HollowHouse = house;
