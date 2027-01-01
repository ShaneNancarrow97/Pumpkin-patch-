// "While you were away": one or two plain sentences when you come home from
// Mothlight or get off the hayride, and only if something happened. It sits under the guide card for
// a while, or until it's pressed.
import { barnBlocked, openPlots } from "../rules/farm.js";

const money = (n) => "£" + Math.floor(n).toLocaleString("en-GB"), some = (n, one, many = one + "s") => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
// The stall's and the shop's own books: what was sold, never a neighbour's gift.
const books = (s) => [s.stall, s.shop].filter((b) => Number.isFinite(b?.itemsSold)), total = (s, key) => books(s).reduce((n, b) => n + (b[key] || 0), 0);
const ripe = (s) => s.plots.slice(0, openPlots(s)).filter((p) => p.phase === "ready").length;
export const awayFrom = (s) => ({ sold: total(s, "itemsSold"), takings: total(s, "income"), picked: s.harvested, ripe: ripe(s), blocked: barnBlocked(s) });

export function awayNews(before, s) {
  if (!before) return "";
  const after = awayFrom(s), sold = Math.max(0, after.sold - before.sold), takings = Math.max(0, after.takings - before.takings), picked = Math.max(0, after.picked - before.picked), ready = after.ripe, done = [], now = [];
  if (sold) done.push(`Skyla sold ${some(sold, "pumpkin")}${takings > 0 ? ` for ${money(takings)}` : ""}`);
  if (picked) done.push(`${sold ? "" : "The helpers picked "}${sold ? `${some(picked, "was", "were")} picked` : some(picked, "pumpkin")}`);
  if (after.blocked && !before.blocked) now.push("The barn is full");
  else if (ready > before.ripe) now.push(`${ready === 1 ? "One is" : `${ready} are`} ripe in the patch`);
  return [done.join(", and "), ...now].filter(Boolean).map((line) => line + ".").join(" ");
}

export function createAwayNote({ host, now = () => performance.now(), showFor = 14000 } = {}) {
  const note = document.createElement("button"); note.id = "away-note"; note.className = "away-note"; note.hidden = true; note.setAttribute("aria-label", "While you were away. Dismiss");
  note.innerHTML = `<b>While you were away</b><span></span><i aria-hidden="true">×</i>`; host.append(note);
  const words = note.querySelector("span"); let left = 0, at = null;
  note.onclick = () => { left = 0; note.hidden = true; };
  return {
    element: note,
    show(text) { if (!text) return false; words.textContent = text; note.hidden = false; left = showFor; at = null; return true; },
    // Its time only runs while the farm is on screen.
    tick(blocked) { const t = now(); if (!note.hidden && !blocked && at !== null) left -= t - at; at = t; if (!note.hidden && left <= 0) note.hidden = true; },
  };
}
