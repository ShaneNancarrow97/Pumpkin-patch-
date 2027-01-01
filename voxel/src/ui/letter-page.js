// Elowen's letter: the moment the farm's neighbours across the lake first
// write. A cream page under a moth seal, five short lines, two choices.
// "Follow the lanterns" turns the farm towards the road; "Later" (or Escape)
// puts the letter in a pocket, and the guide card keeps the way.
import { mothMark } from "./moth-mark.js";

export const LETTER_LINES = ["Dear Shane and Natalie,", "The whole lake can see your pumpkins glowing.", "Follow the lanterns east from your gate, and come and have supper under the Moth Tree.", "The ink won’t sit still, so read quickly."];

export function createLetterPage({ onRead = () => {}, onFollow = () => {}, onLater = () => {}, sound = () => {}, mount = document.body } = {}) {
  const host = document.createElement("section");
  host.id = "letter-page"; host.className = "letter-page"; host.hidden = true;
  host.setAttribute("role", "dialog"); host.setAttribute("aria-modal", "true"); host.setAttribute("aria-labelledby", "letter-title"); host.setAttribute("aria-describedby", "letter-body");
  host.innerHTML = `<div class="letter-air" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => `<i class="letter-moth" data-moth="${n}">${mothMark()}</i>`).join("")}</div>
    <div class="letter-stack"><article class="letter-sheet"><h2 id="letter-title">A letter from over the lake</h2><div id="letter-body">${LETTER_LINES.map((line, i) => `<p class="letter-line" data-line="${i + 1}">${line}</p>`).join("")}<p class="letter-line letter-sign" data-line="5">Elowen</p></div><span class="letter-seal" aria-hidden="true">${mothMark()}</span></article>
    <div class="letter-choices"><button id="letter-follow" class="letter-follow">Follow the lanterns</button><button id="letter-later" class="letter-later">Later</button></div></div>`;
  mount.append(host);
  const follow = host.querySelector("#letter-follow"), later = host.querySelector("#letter-later");
  let open = false, opener = null;
  function close(next) {
    if (!open) return false;
    open = false; host.hidden = true; if (opener?.isConnected) opener.focus?.({ preventScroll: true }); opener = null;
    onRead(); next(); return true;
  }
  follow.onclick = () => close(onFollow); later.onclick = () => close(onLater);
  function key(event) {
    if (!open) return false;
    if (event.key === "Escape") { event.preventDefault?.(); close(onLater); }
    else if (event.key === "Tab") { event.preventDefault?.(); (document.activeElement === follow ? later : follow).focus?.({ preventScroll: true }); }
    // Return and Space press the choice in focus; every other key stays off the farm.
    return true;
  }
  return {
    element: host, key,
    get isOpen() { return open; },
    open() {
      if (open) return false;
      open = true; opener = document.activeElement; host.hidden = false; sound(); follow.focus?.({ preventScroll: true }); return true;
    },
    close: () => close(onLater),
  };
}
