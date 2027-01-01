// The farm's guide card: the one thing worth doing next, and three more when
// it's opened. guide-steps.js decides what; ui/guide-card.js draws it; the
// farm's own code (main.js) does the pressing, through `act`.
import { claimFavour } from "../rules/progress.js";
import { guideSteps, guideSpot, guideLevel } from "../guide-steps.js";
import { createGuideCard, guideCardMarkup, guideCount, guideListMarkup, guideWay } from "./guide-card.js";

const money = (n) => "£" + Math.floor(n).toLocaleString("en-GB");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// The steps a newcomer is shown in the world without asking: the first lessons, and the way to Mothlight.
const SHOWN = new Set(["favour:basket", "favour:welcome", "favour:magic", "road", "story:elowen-1"]);
const ARROWS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
const STEPS_EVERY = 400, SHOW_FOR = 9000;

export function createFarmGuide({ state, prefs = {}, portrait = () => null, act = () => {}, look = () => {}, where = () => null, openLevels = () => {}, openFavours = () => {}, save = () => {}, tone = () => {}, notice = () => {}, now = () => performance.now(), below = [] }) {
  // The card heads the farm's left rail; the streak and the farm's news run beneath it, however tall it is.
  const holder = document.createElement("div"); holder.className = "guide-rail"; holder.innerHTML = guideCardMarkup("farm"); holder.append(...below); document.body.append(holder);
  let steps = [], drawnAt = -Infinity, pinned = null, open = false, shownUntil = 0, blocked = true, lead = null;
  const card = createGuideCard(holder, "farm", { onToggle: () => toggle(), onAct: () => lead && press(lead), onWay: () => lead && press(lead) });

  // A favour pays once, however often it's pressed, and never runs out.
  function collect(step) {
    const amount = claimFavour(state(), step.id.replace(/^favour:/, "")); if (!amount) return false;
    save(); tone(880); notice(step.by.includes("&") ? `Well earned: +${money(amount)}` : `${step.by}: thank you! +${money(amount)}`); drawnAt = -Infinity; return true;
  }
  function press(step) {
    if (step.act?.do === "claim") return collect(step);
    if (step.act && step.act.do !== "show") return act(step.act, step);
    return point(step);
  }
  // "Show me": the farm turns to the spot (or the owner walks there), and its marker stays lit a while.
  function point(step) {
    const spot = guideSpot(state(), step.spot); if (!spot) return false;
    shownUntil = now() + SHOW_FOR; look(spot); return true;
  }
  // Another row: a reward is collected at once, anything else becomes the thing you're doing.
  function choose(id) {
    const step = steps.find((x) => x.id === id); if (!step) return false;
    if (step.act?.do === "claim") return collect(step);
    pinned = id; drawnAt = -Infinity; tone(560); if (step.spot && !step.act) point(step); tick(blocked); return true;
  }
  function toggle(on = !open) { if (card.hidden && on) return false; open = on; tone(on ? 520 : 430); drawnAt = -Infinity; tick(blocked); return true; }

  function wayOf(step, spot, seen) {
    const label = step.act?.do === "claim" || step.act && (step.ready || step.urgent && step.act.do !== "home-goal") ? "" : step.act?.label ?? (spot && !step.press ? "Show me" : "");
    const name = step.act?.where ?? spot?.name; if (!name && !label) return null;
    if (!spot || step.act?.where) return guideWay({ name, press: label });
    // On the overview its marker already hangs there: a place with nothing to press says nothing new.
    if (!seen && !label) return null;
    if (seen?.near) return guideWay({ arrow: "●", name: `${name} · here`, press: step.act ? label : "" });
    return guideWay({ arrow: seen?.angle === undefined ? "" : ARROWS[(Math.round(seen.angle / (Math.PI / 4)) + 8) % 8], name, distance: seen?.distance === undefined ? null : `${Math.round(seen.distance)} m`, press: label });
  }
  function moreOf(s, others) {
    const l = guideLevel(s), reward = lead.kind === "favour" ? `<p class="guide-hint">${esc(lead.by)} will give you ${esc(lead.reward)} for it.</p>` : lead.kind === "home" ? `<p class="guide-hint">Your home sets the pace too: this opens level ${l.next}.</p>` : lead.kind === "story" ? `<p class="guide-hint">${esc(lead.by)}’s story, in Mothlight.</p>` : "";
    const level = l.next ? `<button class="guide-level" data-guide-levels><span class="guide-rank" aria-hidden="true">${l.next}</span><span class="guide-copy"><b>${esc(l.blocked ? l.text : `Level ${l.next}: ${l.text}`)}</b><small>${esc(l.opens)}</small></span><span class="guide-bar" aria-hidden="true"><i style="transform:scaleX(${l.progress.toFixed(3)})"></i></span></button>` : "";
    return `${reward}${guideListMarkup(others, (step) => portrait(step.who))}${level}<button class="guide-all" data-guide-all>All your favours <span aria-hidden="true">›</span></button>`;
  }
  function bind(box) {
    box.querySelectorAll("[data-guide-step]").forEach((b) => { b.onclick = () => choose(b.dataset.guideStep); });
    const levels = box.querySelector("[data-guide-levels]"), all = box.querySelector("[data-guide-all]");
    if (levels) levels.onclick = () => openLevels(); if (all) all.onclick = () => openFavours();
  }
  function tick(isBlocked) {
    blocked = isBlocked; const s = state(), at = now();
    if (blocked) { card.show(null); return; }
    if (at - drawnAt >= STEPS_EVERY) {
      drawnAt = at; steps = guideSteps(s, { preferredId: prefs.villageTrackedQuest });
      if (pinned && !steps.some((x) => x.id === pinned)) pinned = null;
      // A thing to collect or read is worth more than what you chose to look at.
      lead = steps.find((x) => x.id === pinned) ?? steps[0] ?? null;
    }
    if (!lead) { card.show(null); return; }
    const spot = guideSpot(s, lead.spot), seen = spot && where(spot), others = steps.filter((x) => x !== lead).slice(0, 3);
    const gold = lead.act && (lead.ready || lead.urgent && lead.act.do !== "home-goal") ? lead.act.label : "";
    card.show({ id: lead.id, kind: lead.kind, ready: lead.ready, face: portrait(lead.who), title: lead.title, count: guideCount(lead), task: lead.task, progress: lead.need > 1 && !lead.ready ? lead.have / lead.need : null,
      act: gold, way: wayOf(lead, spot, seen), open, more: open ? moreOf(s, others) : undefined, bind });
  }
  return {
    tick, toggle, choose, collect,
    press: () => !!lead && !blocked && press(lead),
    get open() { return open; }, get steps() { return steps; }, get lead() { return blocked ? null : lead; }, get element() { return card.element; }, get rail() { return holder; },
    // Somebody in Mothlight has what they asked for, or is only waiting for you to bring it.
    get waiting() { return steps.some((x) => x.kind === "story" && x.at === "village" && x.ready); },
    // Which of the farm's three buttons the lesson is about, and the spot to light in the world.
    get button() { return blocked ? null : lead?.press ?? null; },
    get spot() { if (blocked || !lead?.spot) return null; return SHOWN.has(lead.id) || now() < shownUntil ? guideSpot(state(), lead.spot) : null; },
    refresh() { drawnAt = -Infinity; },
  };
}
