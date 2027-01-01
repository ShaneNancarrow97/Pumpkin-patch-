// What to do next: one ordered list, so the farm's card and the village's
// (ui/guide-card.js) answer "what now?" the same way. Reading only: nothing
// here changes a save. A step says who asks, what to press, where it happens
// and how far along it is; main.js turns its `act` into the press.
//
//   { id, kind, at, who, by, title, task, have, need, money, ready, urgent,
//     reward, spot, act: { do, label, ... } }
//
//   kind  reward · letter · road · favour · story · home · buy
//   at    "farm" or "village", where the doing is
//   spot  a place on the farm (guideSpot), for the marker and "Show me"
import * as M from "./model.js";
import { PATCH, patchShape, PLOT_POSITIONS, BIG_PUMPKIN, COUNTER_FRONT, HEDGE_ARCH } from "./content/farm-layout.js";
import { villageGateway } from "./content/village-gateway.js";
import { COOKING_SITE } from "./content/cooking-layout.js";
import { HOLLOW_PROPERTY } from "./content/hollow-house.js";
import { STORY_OBJECTS } from "./content/village-quests.js";
import { EXPANSION_AREAS } from "./content/village-expansion.js";
import { FOLK_BY_ID } from "./content/village-folk.js";
import { followedVillageObjectiveId, villageObjective } from "./village-objectives.js";

export const guideMoney = (n) => "£" + Math.floor(n).toLocaleString("en-GB");
const short = (who) => FOLK_BY_ID[who]?.short ?? "";

// ---- Places on the farm -----------------------------------------------------
// Where each spot is, how high its marker floats, and what to call it.
export function guideSpot(s, key) {
  if (!key) return null;
  if (key === "plot") {
    const open = s.plots.slice(0, M.openPlots(s)), i = ["ready", "empty", "growing"].map((phase) => open.findIndex((p) => p.phase === phase)).find((n) => n >= 0) ?? 0, p = PLOT_POSITIONS[i];
    return { key, name: "The patch", x: p.x, z: p.z, y: 1.9, near: 2.2 };
  }
  if (key === "patch") { const p = patchShape(s.upgrades.plots); return { key, name: "The patch", x: PATCH.x, z: (p.back + p.front) / 2, y: 2, near: 7 }; }
  if (key === "stall") return { key, name: "Skyla’s stall", x: COUNTER_FRONT[0], z: COUNTER_FRONT[1], y: 3.4, near: 3 };
  if (key === "pumpkin") return { key, name: "The big pumpkin", x: BIG_PUMPKIN.x, z: BIG_PUMPKIN.z, y: 4, near: 3.6 };
  if (key === "home") return { key, name: "Home & Garden", x: HEDGE_ARCH.x, z: HEDGE_ARCH.z + 1.4, y: 3.8, near: 2.4 };
  if (key === "gate") { const g = villageGateway(s).approach; return { key, name: "The lantern road", x: g.x, z: g.z, y: 3.2, near: 1.6 }; }
  if (key === "truck" && s.kitchen?.purchased) return { key, name: "Maisie’s truck", x: COOKING_SITE.truck.x, z: COOKING_SITE.truck.z + 2, y: 3.6, near: 3 };
  if (key === "hollow") return { key, name: "The Hollow House", x: HOLLOW_PROPERTY.door[0], z: HOLLOW_PROPERTY.door[1], y: 3.6, near: 3 };
  const page = STORY_OBJECTS.find((o) => o.id === key && o.place === "farm");
  return page ? { key, name: page.name, x: page.x, z: page.z, y: 1.8, near: 1.7 } : null;
}

// ---- The patch, this minute ---------------------------------------------------
// The three buttons' own words, for someone still learning what they do.
export function patchNeeds(s) {
  const open = s.plots.slice(0, M.openPlots(s)), count = (phase) => open.filter((p) => p.phase === phase).length;
  const ready = count("ready"), empty = count("empty"), growing = count("growing");
  if (ready && M.barnBlocked(s)) return { press: "sell", text: "The barn is full. Sell a few before you pick more" };
  if (ready) return { press: "pick", text: ready === 1 ? "One is ripe. Pick it" : `${ready} are ripe. Pick them` };
  if (empty === open.length) return { press: "plant", text: "Plant some seeds in the patch" };
  if (growing) return { press: "boost", text: "They’re growing. Boost to hurry them along" };
  return { press: "plant", text: "Plant the empty beds" };
}

// ---- The neighbours' favours ----------------------------------------------------
// Learning first (pick, sell, boost), then what pays, then the homely ones.
const FAVOUR_ORDER = ["basket", "welcome", "magic", "seeds", "market", "walls", "library", "costumes", "empire", "haunt"];
const WHERE = { "shop/farm": "Manage · Farm upgrades", "shop/seeds": "Manage · Seeds", "shop/shop": "Manage · Skyla’s shop", "shop/visitors": "Manage · Visitors", contracts: "Manage · Contracts", festival: "Manage · Sandy’s cocoa",
  "journal/library": "More · Journal", wardrobe: "Outfits", attractions: "Rides" };
const SHEET = (tab, sub, label = "Open") => ({ do: "sheet", tab, sub, label, where: WHERE[sub ? `${tab}/${sub}` : tab] ?? WHERE[tab] });
const FAVOUR_GUIDE = {
  basket: { spot: "plot", task: (s) => patchNeeds(s).text, press: (s) => patchNeeds(s).press },
  welcome: { spot: "stall", task: (s) => (M.available(s) ? "Guests buy at Skyla’s stall. Keep it stocked" : "Skyla has nothing to sell. Pick some pumpkins") },
  magic: { spot: "pumpkin", task: () => "Boost: every tap hurries the whole patch", press: () => "boost" },
  seeds: { act: SHEET("shop", "seeds", "See the seeds") },
  market: { spot: "stall" },
  walls: { spot: "home", act: { do: "furnish", label: "Go home" } },
  library: { act: SHEET("journal", "library", "See the books") },
  costumes: { act: SHEET("wardrobe", null, "Try some on") },
  haunt: { spot: "home", act: { do: "furnish", label: "Go home" } },
  empire: { spot: "stall" },
  harvester: { spot: "patch" },
  neighbourly: { act: SHEET("contracts", null, "See the contracts"), open: (s) => M.patchLevel(s).level >= M.ORDERS.from },
  "warm-hands": { act: SHEET("festival", null, "Sandy’s stand"), open: (s) => (s.festival?.cocoa?.level ?? 0) > 0 },
  spotless: { act: SHEET("shop", "visitors", "Meet Hettie") },
  "lost-souls": { act: SHEET("attractions", null, "The Hollow House"), open: (s) => s.hollowHouse?.status === "ready" },
  "recipe-book": { spot: "truck", act: { do: "cook", label: "The recipes" }, open: (s) => !!s.kitchen?.purchased },
  hungry: { spot: "truck", act: { do: "cook", label: "The kitchen" }, open: (s) => !!s.kitchen?.purchased },
  "all-aboard": { act: SHEET("attractions", null, "The hayride"), open: (s) => !!s.hayride?.purchased },
  court: { act: SHEET("shop", "visitors", "Rushes & VIPs"), open: (s) => M.patchLevel(s).level >= 10 },
  "haunted-home": { spot: "home", act: { do: "furnish", label: "Go home" } },
  "full-house": { spot: "stall" }, fortune: { spot: "stall" }, legend: { spot: "stall" },
};
const favourOrder = (f) => { const i = FAVOUR_ORDER.indexOf(f.id); return i < 0 ? FAVOUR_ORDER.length + M.FAVOURS.indexOf(f) : i; };
function favourStep(s, f) {
  const g = FAVOUR_GUIDE[f.id] ?? {}, have = M.favourProgress(s, f), ready = have >= f.target;
  return { id: "favour:" + f.id, kind: ready ? "reward" : "favour", at: "farm", who: M.favourFace(f), by: f.guest, title: f.title, task: ready ? (f.guest.includes("&") ? "You did it. Treat yourselves" : `${f.guest} left you a thank-you`) : g.task?.(s) ?? f.text.replace(/\.$/, ""),
    have, need: f.target, money: !!f.money, reward: guideMoney(f.reward), ready, urgent: ready, press: ready ? null : g.press?.(s) ?? null, spot: ready ? null : g.spot ?? null,
    act: ready ? { do: "claim", id: f.id, label: `Collect ${guideMoney(f.reward)}` } : g.act ?? null };
}

// ---- Mothlight --------------------------------------------------------------------
// The farm's share of a village story: what a step needs from home.
const FARM_WORK = {
  harvest: { spot: "patch" }, sell: { spot: "stall" }, earn: { spot: "stall" },
  carve: { spot: "home", act: { do: "carve", label: "The carving bench" } },
  cook: { spot: "truck", act: { do: "cook", label: "The kitchen" } },
  fish: { spot: "home", act: { do: "fish", label: "The garden lake" } },
};
const toVillage = (label = "To Mothlight") => ({ do: "village", label });
export function storyStep(s, objective) {
  if (!objective || !["active", "available"].includes(objective.status)) return null;
  const who = objective.giver, base = { id: "story:" + objective.id, kind: "story", at: "village", who, by: short(who), title: objective.title, objective: objective.id };
  const step = objective.legacy && objective.status === "active" ? M.questStep(s, objective.id) : null, row = objective.requirements.length === 1 ? objective.requirements[0] : null;
  const progress = row && row.need > 1 ? { have: row.have, need: row.need, money: row.key === "coins" } : {};
  const visit = (task, more = {}) => ({ ...base, ...progress, task, spot: "gate", act: toVillage(), ...more });
  if (!step) {
    // Granny's supper is cooked at home; every other step of a chapter is found out there.
    if (objective.chapter?.next?.type === "farm") return { ...base, at: "farm", task: objective.task, ...FARM_WORK.cook, act: objective.chapter.next.canAct === false ? FARM_WORK.cook.act : toVillage() };
    return visit(objective.status === "available" ? `${short(who)} has something to ask you` : objective.task);
  }
  if (step.kind === "find" && step.item === "page-3") return { ...base, at: "farm", task: "A page of the letter blew in by the patch", spot: "page-3", act: { do: "show", label: "Show me" } };
  if (FARM_WORK[step.kind]) return { ...base, ...progress, at: "farm", task: step.text, ...FARM_WORK[step.kind] };
  if (step.kind === "give") {
    const have = M.villageItemCount(s, step.item), food = step.item.startsWith("food:");
    if (have >= step.n) return visit(`Take ${short(step.who)} the ${M.villageItemName(step.item, step.n).toLowerCase()}`, { ready: true });
    return { ...base, ...progress, at: "farm", task: `${food ? "Cook" : "Grow"} ${step.n} ${M.villageItemName(step.item, step.n)} for ${short(step.who)}`, ...(food ? FARM_WORK.cook : { spot: "patch" }) };
  }
  if (step.kind === "pay" && s.coins < step.coins) return { ...base, ...progress, at: "farm", task: `Save up ${guideMoney(step.coins)} for ${short(step.who)}`, spot: "stall" };
  return visit(step.kind === "pay" ? `Take ${short(step.who)} the ${guideMoney(step.coins)}` : M.questStepText(s, objective.id), { ready: step.kind === "deliver" && objective.requirements.every((r) => r.complete) });
}

// ---- What to buy next ---------------------------------------------------------------
// The cheapest thing that would really help: an improvement, or a new part of
// the farm once its level is reached. A bigger barn only counts when it's filling up.
const BUYS = { tools: "Everything in the patch grows faster", yield: "One more pumpkin from every harvest", auto: "The two of them plant, water and pick for you", plots: "More beds to plant", cart: "Extra pumpkins go to market when the barn is full",
  storage: "Room for more pumpkins before picking has to stop", sign: "More guests, and more often" };
export function nextPurchase(s) {
  const level = M.patchLevel(s).level, list = [], add = (id, title, cost, text, act) => { if (Number.isFinite(cost) && cost > 0) list.push({ id, title, cost, text, act }); };
  const filling = M.available(s) / Math.max(1, M.barnCapacity(s));
  for (const u of M.UPGRADES) {
    const have = s.upgrades[u.id];
    if (have >= u.max || !M.tierOpen(s, "farm", u.id, have) || u.id === "storage" && filling < .7 || u.id === "cart" && filling < .85) continue;
    add("farm-" + u.id, u.name, M.upgradeCost(s, u.id), BUYS[u.id] ?? u.text, SHEET("shop", u.id === "sign" ? "visitors" : "farm", "Have a look"));
  }
  if (!s.plotLevels.some((l) => l > 0)) add("seeds", "Moonlight seeds", M.VARIETIES[1].cost, "Pale pumpkins that sell for more", SHEET("shop", "seeds", "See the seeds"));
  if (!s.shop.unlocked) add("shop", "Open the shop", M.shopUpgradeCost(s, "open"), "Guests come inside to browse", SHEET("shop", "shop", "Have a look"));
  if (level >= M.MEADOW.level && !s.festival?.meadow) add("meadow", "Sandy’s meadow", M.MEADOW.price, "Room for cocoa, and for guests to linger", SHEET("festival", "estate", "Have a look"));
  if (level >= M.COOKING.level && !s.kitchen?.purchased) add("kitchen", "Maisie’s food truck", M.COOKING.price, "Turn the harvest into hot suppers", { do: "cook", label: "Have a look", where: "Manage · Maisie’s kitchen" });
  if (level >= M.HOLLOW_PROPERTY.level && !s.hollowHouse?.purchased) add("hollow", "The Hollow House", M.HOLLOW_PROPERTY.price, "A haunted maze, once it’s swept", SHEET("attractions", null, "Have a look"));
  if (M.hayrideUnlocked(s) && !s.hayride?.purchased) add("hayride", "The Hollow Hayride", M.HAYRIDE_PROPERTY.price, "A ride into the haunted woods", SHEET("attractions", null, "Have a look"));
  const best = list.sort((a, b) => a.cost - b.cost)[0]; if (!best) return null;
  return { id: "buy:" + best.id, kind: "buy", at: "farm", who: "skyla", by: "Skyla", title: best.title, task: best.text, have: Math.min(best.cost, Math.floor(s.coins)), need: best.cost, money: true, ready: s.coins >= best.cost, spot: null, act: best.act };
}
const boughtSomething = (s) => Object.values(s.upgrades).some((n) => n > 0) || s.shop.unlocked || s.plotLevels.some((l) => l > 0);

// ---- The level line --------------------------------------------------------------------
// What the next level opens, in a few words: the door worth working towards.
const OPENINGS = () => ({
  ...Object.fromEntries(EXPANSION_AREAS.filter((a) => a.layer !== "cave" && a.level > M.VILLAGE_LEVEL).map((a) => [a.level, `${a.name} opens`])),
  [M.VILLAGE_LEVEL]: "A road opens to Mothlight", [M.MEADOW.level]: "Sandy’s meadow comes up for sale", [M.COOKING.level]: "Maisie brings her food truck",
  [M.HOLLOW_PROPERTY.level]: "The Hollow House comes up for sale", [M.HAYRIDE_PROPERTY.level]: "The hayride into the woods",
});
let openings = null;
export function guideLevel(s) {
  const l = M.patchLevel(s), next = l.next; openings ??= OPENINGS();
  if (!next) return { level: l.level, next: null, progress: 1, text: "Every level reached. Happy Halloween, forever", missing: null };
  const missing = l.requirements.find((r) => !r.met) ?? null, left = Math.max(0, next.at - l.xp);
  return { level: l.level, next: next.level, progress: l.progress, left, blocked: l.blocked, missing, opens: openings[next.level] ?? next.name, text: l.blocked ? missing.text : left > 0 ? `${guideMoney(left)} of sales to go` : missing?.text ?? "Nearly there" };
}
function homeStep(s) {
  const l = M.patchLevel(s), g = M.homeGoal(s);
  if (!g || !l.next || g.level !== l.next.level || g.action === "village" && !s.village.invited) return null;
  const need = g.requirements.find((r) => !r.met);
  return { id: "home:" + g.level, kind: "home", at: g.action === "village" ? "village" : "farm", who: "natalie", by: `For level ${g.level}`, title: g.title, task: g.text, ...(need?.target > 1 ? { have: need.current, need: need.target } : {}), urgent: l.blocked, spot: g.action === "village" ? "gate" : "home", act: { do: "home-goal", label: g.action === "village" ? "To Mothlight" : "Take me there" } };
}

// ---- The list ---------------------------------------------------------------------------
// First what's waiting to be collected or read, then one thing at a time.
export function guideSteps(s, { preferredId = null } = {}) {
  const steps = [], push = (step) => { if (step && !steps.some((x) => x.id === step.id)) steps.push(step); };
  const favours = M.FAVOURS.filter((f) => !s.claimed.includes(f.id) && (FAVOUR_GUIDE[f.id]?.open?.(s) ?? true)).sort((a, b) => favourOrder(a) - favourOrder(b)).map((f) => favourStep(s, f));
  const learning = favours.find((f) => ["favour:basket", "favour:welcome", "favour:magic"].includes(f.id) && !f.ready);
  // 1. A letter outranks a coin or two: it opens a whole village.
  if (M.villageDue(s)) push(s.village.letter
    ? { id: "road", kind: "road", at: "village", who: "elowen", by: "Elowen", title: "The lantern road", task: "Follow the lamps east to Mothlight", urgent: true, spot: "gate", act: { do: "gate", label: "Take me there" } }
    : { id: "letter", kind: "letter", at: "farm", who: "elowen", by: "Elowen", title: "A letter from over the lake", task: "It came on moth wings, and the ink is still moving", ready: true, urgent: true, spot: null, act: { do: "letter", label: "Read it" } });
  favours.filter((f) => f.ready).forEach(push);
  // 2. The first few minutes: pick, sell, buy one thing.
  if (learning?.id === "favour:basket") push(learning);
  if (s.sold > 0 && !boughtSomething(s)) { const buy = nextPurchase(s); if (buy?.ready) push({ ...buy, urgent: true, by: "Your first improvement" }); }
  push(learning);
  // 3. The story you follow, wherever its next step is, then a milestone that holds the next level back.
  const home = homeStep(s), stories = [];
  if (s.village.invited) {
    const chapters = M.expansionJournal(s), followed = followedVillageObjectiveId(s, { preferredId, chapters });
    for (const id of new Set([followed, ...M.activeQuests(s).map((q) => q.id), ...M.VILLAGE_FOLK.flatMap((who) => M.offeredBy(s, who)).map((q) => q.id)].filter(Boolean))) { const step = storyStep(s, villageObjective(s, id, chapters)); if (step) stories.push(step); }
  }
  if (home?.urgent) push(home);
  if (stories[0]) push(stories[0]);
  stories.filter((x) => x.at === "farm").forEach(push);
  if (home && !home.urgent && M.patchLevel(s).progress > .55) push(home);
  // 4. The neighbours, something to buy, and whoever else is waiting.
  push(favours.find((f) => !f.ready && !steps.some((x) => x.id === f.id)));
  push(nextPurchase(s));
  stories.forEach(push); push(home); favours.forEach(push);
  return steps;
}
