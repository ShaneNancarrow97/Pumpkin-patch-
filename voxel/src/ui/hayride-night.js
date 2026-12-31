import { createRideHouse } from "../ride/ride-house.js";
import { billOf, programme, secondsOf } from "../ride/ride-bill.js";
import { HAYRIDE_PROPERTY, HAYRIDE_ROUTE_UPGRADES, HAYRIDE_SCARES, HAYRIDE_SCARE_BY_ID, HAYRIDE_TIERS } from "../content/hayride.js";
import { patchLevel } from "../rules/progress.js";
import { money } from "./money.js";

// The owners' own ride, after the farm has shut: the haunted hayride of ride/,
// opened from the attraction's menu with exactly as much of it as the farm has
// bought. Here is what the farm has to say about it (what stands tonight, what
// is asleep, what comes next and what it costs) and what it remembers between
// rides. Nothing here buys anything, sells a ticket or touches the guests.
const storyOpen = (s, p) => !p.requiresVillage || !!s.village?.expansion?.effects?.includes(p.requiresVillage);
const owns = (s, id) => !!s.hayride?.haunts?.owned?.includes(id), isOn = (s, id) => !!s.hayride?.haunts?.active?.includes(id);

// What stands between the farm and a scare, or a longer way round: its price, or whatever has to come first.
function needs(s, by) {
  const tier = s.hayride?.tier ?? 1;
  if (typeof by === "number") { const route = HAYRIDE_ROUTE_UPGRADES[by - 1], level = patchLevel(s).level; return level < route.patchLevel ? `needs level ${route.patchLevel}` : tier < route.tier ? `needs tier ${route.tier}` : (s.hayride?.routeLevel ?? 0) < by - 1 ? `after ${HAYRIDE_ROUTE_UPGRADES[by - 2].name}` : money(route.cost); }
  const p = HAYRIDE_SCARE_BY_ID[by]; return !storyOpen(s, p) ? "her story in Mothlight" : tier < p.tier ? `needs tier ${p.tier}` : p.cost ? money(p.cost) : "yours to claim";
}
// A line under a scene, for a scene that is not all it could be.
function noteFor(s, { by, there, bought }) {
  if (bought) return there ? "" : "Left out of a gentle ride";
  const off = typeof by === "string" && owns(s, by) && !isOn(s, by), what = off ? "switched off" : needs(s, by);
  return there ? `Half asleep: ${what}${/^£/.test(what) ? " wakes it" : ""}` : off ? "Switched off" : `Not built yet: ${what}`;
}

// The next thing worth saving for, and the page of the menu that sells it; null once there is nothing left to build.
export function nextScare(s) {
  const h = s.hayride, level = patchLevel(s).level, coins = s.coins ?? 0, purse = (cost) => (coins >= cost ? " You have enough for it." : ` ${money(Math.ceil(cost - coins))} to go.`);
  const scare = HAYRIDE_SCARES.filter((p) => p.tier <= h.tier && !owns(s, p.id) && storyOpen(s, p)).sort((a, b) => a.cost - b.cost)[0], route = HAYRIDE_ROUTE_UPGRADES[h.routeLevel ?? 0], tier = HAYRIDE_TIERS[h.tier];
  if (scare) return { tab: "scares", text: scare.cost ? `Next in the workshop: ${scare.name}, ${money(scare.cost)}.${purse(scare.cost)}` : `${scare.name} is yours to claim in the workshop.` };
  if (route && level >= route.patchLevel && h.tier >= route.tier) return { tab: "upgrade", text: `Next, a longer way home: ${route.name}, ${money(route.cost)}.${purse(route.cost)}` };
  if (tier) return { tab: "upgrade", text: level >= tier.patchLevel ? `${tier.name} brings the next scares, for ${money(tier.cost)}.${purse(tier.cost)}` : `${tier.name} brings the next scares, at level ${tier.patchLevel}.` };
  if (route) return { tab: "upgrade", text: `Next, a longer way home: ${route.name}, at level ${route.patchLevel}.` };
  const off = HAYRIDE_SCARES.find((p) => owns(s, p.id) && !isOn(s, p.id)); return off ? { tab: "scares", text: `${off.name} is switched off. You can wake it in the workshop.` } : null;
}

const minutes = (seconds) => `${Math.round(seconds / 30) / 2}`.replace(".5", "½");
export function hayrideProgramme(s, gentle = false) {
  const bill = billOf(s), scenes = programme(bill, gentle).map((c) => ({ id: c.id, title: c.title, there: c.there, note: noteFor(s, c) })), up = scenes.filter((c) => c.there).length;
  return { scenes, tonight: `${up === scenes.length ? `All ${up} scenes` : `${up} of ${scenes.length} scenes`} tonight, about ${minutes(secondsOf(bill, gentle))} minutes. Owners ride free.`, next: nextScare(s)?.text ?? "" };
}

export const NIGHT_WORDS = Object.freeze({ label: HAYRIDE_PROPERTY.name, over: "After closing time", title: Object.freeze(HAYRIDE_PROPERTY.name.split(/ (?=\S+$)/)), home: "Back to the farm" });

export function createHayrideNight({ prefs = {}, savePrefs = () => {}, state, who = () => "natalie", packs, leave, shop, other, house: makeHouse = createRideHouse } = {}) {
  const calm = () => !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches, choice = {};
  // It asks afresh each time: whoever is being played gets on, and Gentle in the Hollow House is gentle here too until somebody says otherwise.
  const remembered = () => ({ who: who() ?? prefs.hayrideWho ?? "natalie", gentle: prefs.hayrideGentle ?? prefs.mazeGentle ?? calm(), volume: prefs.hayrideVolume ?? .85, picture: prefs.hayridePicture ?? "auto" });
  const house = makeHouse({
    packs, choice, words: NIGHT_WORDS, bill: () => billOf(state()), about: (gentle) => hayrideProgramme(state(), gentle), leave, shop: () => shop?.(nextScare(state())?.tab ?? "scares"), other, pads: "shared", shakes: () => prefs.haptics !== false,
    keep() { Object.assign(prefs, { hayrideWho: choice.who, hayrideGentle: choice.gentle, hayrideVolume: choice.volume, hayridePicture: choice.picture }); savePrefs(); },
  });
  return {
    open({ at = null } = {}) { if (house.active) return false; Object.assign(choice, remembered()); document.body.classList.add("hayride-ride-active"); return house.open({ at }); },
    close(restore) { document.body.classList.remove("hayride-ride-active"); return house.close(restore); },
    back: () => house.back(), house, choice, get active() { return house.active; }, get riding() { return house.riding; },
  };
}
