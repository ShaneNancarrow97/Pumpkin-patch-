// Between the farm and Mothlight: dusk comes down over the screen, moths cross
// it, and the name of the place you're going to stands in the middle while
// that place is made ready behind it. Only transforms and opacity move, so the
// moths keep flying while the next place is being built.
import { mothMark } from "./moth-mark.js";

export const TRAVEL_IN_MS = 380, TRAVEL_HOLD_MS = 420;
const PLACES = { village: { over: "Over the lantern bridge", name: "Mothlight Village" }, farm: { over: "Back along the lantern road", name: "Home to the farm" } };

export function createTravelVeil({ mount = document.body, later = (fn, ms) => setTimeout(fn, ms), frame = (fn) => requestAnimationFrame(fn), now = () => performance.now() } = {}) {
  const host = document.createElement("section"); host.id = "travel-veil"; host.className = "travel-veil"; host.hidden = true; host.setAttribute("role", "status"); host.setAttribute("aria-live", "polite");
  host.innerHTML = `<div class="travel-air" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<i class="travel-moth" data-moth="${n}">${mothMark()}</i>`).join("")}</div><div class="travel-words"><small></small><b></b></div>`;
  mount.append(host);
  const over = host.querySelector("small"), name = host.querySelector("b");
  let busy = false;
  return {
    element: host,
    get busy() { return busy; },
    // go() changes the place, once the veil has been drawn in full; false means it refused, and the veil just lifts.
    pass(to, go) {
      if (busy) return false;
      busy = true; const place = PLACES[to] ?? PLACES.farm; over.textContent = place.over; name.textContent = place.name;
      host.dataset.to = to; host.hidden = false; frame(() => host.classList.add("is-down"));
      later(() => frame(() => frame(() => {
        const at = now();
        try { go(); } catch (error) { lift(0); throw error; }
        // Two frames of the new place, and time to read its name, before it lifts.
        frame(() => frame(() => lift(Math.max(0, TRAVEL_HOLD_MS - (now() - at)))));
      })), TRAVEL_IN_MS);
      return true;
    },
  };
  function lift(wait) { later(() => { host.classList.remove("is-down"); later(() => { host.hidden = true; busy = false; }, TRAVEL_IN_MS + 60); }, wait); }
}
