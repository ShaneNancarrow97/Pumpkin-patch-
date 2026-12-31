// The hayride by itself: one page, nothing else of the farm.
//   node build.mjs --hayride   →   dist/haunted-hayride.html
import { openRide } from "./ride/ride-assets.js";
import { createRideHouse } from "./ride/ride-house.js";
import { EVERYTHING, HALFWAY, OPENING_NIGHT } from "./ride/ride-bill.js";

// There is no farm here to build it up piece by piece, so the page lets you say how far you have got.
const BILLS = { all: EVERYTHING, half: HALFWAY, new: OPENING_NIGHT };
const choice = { who: "natalie", gentle: false, built: "all", volume: .85, picture: "auto", ...(() => { try { return JSON.parse(localStorage.getItem("haunted-hayride") ?? "{}"); } catch { return {}; } })() };
const house = createRideHouse({
  packs: openRide, choice, keep() { try { localStorage.setItem("haunted-hayride", JSON.stringify(choice)); } catch { /* a page may not be allowed to remember */ } },
  bill: () => BILLS[choice.built] ?? EVERYTHING, built: true, words: { over: "The Pumpkin Patch, after dark" },
});
house.open();
globalThis.HauntedHayride = house;
