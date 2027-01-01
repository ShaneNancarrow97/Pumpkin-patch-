import { createRidePlayer } from "./ride-player.js";
import { CHAPTERS, EVERYTHING, programme } from "./ride-bill.js";

// The hayride's front of house: the card you climb aboard from, the stop on
// the way, the end of the ride, and everything your hands do in between. It is
// one element laid over whatever page asks for it, with a canvas and a sound of
// its own, so that the ride's own page (hayride-solo.js) and the farm
// (ui/hayride-night.js) open the same ride. While it is closed there is nothing
// of it in the page, and nothing of it on the graphics card.
const SAID = { ground: "Raking the lane", trees: "Growing the wood", gate: "Hanging the gate", scarecrows: "Stuffing the scarecrows", granny: "Trimming Granny's lantern", spiders: "Letting the spiders out", bride: "Waking the bride", pursuit: "Threading the projector", bus: "Turning the bus over", taken: "Loosening the ground", graveyard: "Digging", thicket: "Sharpening things", clearing: "Carving the pumpkins", fog: "Letting the fog in", opening: "Finding the old tape", players: "Everybody to their places" };
const SHARE = { open: [0, .04, "Lighting the lanterns"], make: [.04, .28, ""], paint: [.28, .52, "Making it all dirty"], light: [.52, .82, "Testing the lights"], walk: [.82, .94, "One last walk round"], sound: [.94, .99, "Shh. Listening"], ready: [1, 1, "Ready"] };
const WORDS = {
  as: "Riding as", go: "Climb aboard", fresh: "From the gate", choose: "Choose a scene", hold: "Hold tight", waits: "The wagon waits.", on: "Ride on", done: "Home again", again: "Ride again", where: "Where would you like to get on?", view: "The view from the hay wagon", halt: "Stop the wagon", sorry: "The wagon won't start", stuck: "Something is stuck in the wheels.", other: "Take the old wagon", need: "This browser can't draw the wood.",
  hints: { pad: "Right stick to look round. Start stops the wagon.", touch: "Drag to look round. Turn your phone on its side for the widest view.", mouse: "Move the mouse to look round. Esc stops the wagon." },
  label: "The hayride", over: "", title: ["The Haunted", "Hayride"], lead: "One tractor, one torch, and a long way home. Keep your hands inside the wagon.", note: "Loud noises, sudden frights and flickering light. Best in the dark, with headphones on.", home: "Leave the ride", end: "The driver still counts one more.", gentleEnd: "Everybody home, and nobody else.",
};
const LOOK = { ArrowLeft: [1, 0], KeyA: [1, 0], ArrowRight: [-1, 0], KeyD: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };
const safe = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// What the house stands in front of: the hayride, unless it is told of something else (hollow/hollow-show.js). Where it begins, what there can be of it, what is said while it is put up, and what the cards say.
export const HAYRIDE_TOUR = Object.freeze({ first: "gate", everything: EVERYTHING, programme, making: SAID, words: WORDS, titles: true, getOn: ({ id, title }) => `Get on ${CHAPTERS.find((c) => c.id === id)?.on ?? `at ${title.replace(/^The /, "the ")}`}` });

// What there is to choose from, for a page that knows nothing about money: what stands tonight, and what does not.
export const plainProgramme = (bill, gentle, tour = HAYRIDE_TOUR) => ({ scenes: tour.programme(bill, gentle).map(({ id, title, there, bought }) => ({ id, title, there, note: there ? "" : bought ? "Left out of a gentle ride" : "Not built yet" })) });

// The cards, as they stand in the page. `more` says what this house has besides the ride: a way out, a shop, another wagon, a choice of how much is built.
export function houseMarkup(words, more = {}) {
  const w = { ...WORDS, ...words }, chips = (legend, name, list) => `<fieldset><legend>${legend}</legend>${list.map(([value, text]) => `<label><input type="radio" name="ride-${name}" value="${value}"><span>${text}</span></label>`).join("")}</fieldset>`;
  const volume = '<label class="rh-volume"><span>Volume</span><input type="range" min="0" max="100" step="5" data-set="volume"></label>', button = (what, text, main = false) => `<button type="button" class="${main ? "rh-main" : "rh-quiet"}" data-do="${what}"${main ? " data-pad-default" : ""}>${text}</button>`;
  const page = (name, inside) => `<section class="rh-page" id="ride-house-${name}" data-name="${name}" hidden>${inside}</section>`, leave = more.leave ? button("leave", safe(w.home)) : "", home = leave || button("home", safe(w.home)), shop = more.shop ? button("shop", "Build more scares") : "", scenes = button("scenes", w.choose);
  return `<canvas class="rh-wood" aria-label="${w.view}" tabindex="-1"></canvas><div class="rh-dark" aria-hidden="true"></div><div class="rh-card">
${page("front", `<div class="rh-say">${w.over ? `<p class="rh-over">${safe(w.over)}</p>` : ""}<h1><span>${safe(w.title[0])}</span> <span>${safe(w.title[1])}</span></h1><p class="rh-lead">${safe(w.lead)}</p><p class="rh-tonight" hidden></p><div class="rh-making" role="status"><i><b></b></i><span></span></div>
<div class="rh-go rh-ready">${button("board", w.go, true)}${button("gate", w.fresh)}${scenes}${shop}${leave}</div><div class="rh-go rh-wait">${leave}</div></div>
<div class="rh-choices rh-ready">${chips(w.as, "who", [["natalie", "Natalie"], ["shane", "Shane"]])}${chips("Fright", "fright", [["full", "Full"], ["gentle", "Gentle"]])}${more.built ? chips("Built so far", "built", [["new", "Just opened"], ["half", "Halfway"], ["all", "Everything"]]) : ""}${chips("Picture", "picture", [["auto", "Auto"], ["high", "High"], ["low", "Light"]])}${volume}</div><p class="rh-note">${safe(w.note)}</p>`)}
${page("stop", `<p class="rh-over">${w.hold}</p><h2>${w.waits}</h2><div class="rh-go">${button("on", w.on, true)}${scenes}${home}</div><div class="rh-choices">${volume}</div>`)}
${page("over", `<div class="rh-say"><p class="rh-over">${w.done}</p><h2></h2><p class="rh-lead rh-next" hidden></p><div class="rh-go">${button("gate", w.again, true)}${scenes}${shop}${home}</div></div><figure class="rh-photo" hidden><img alt=""><figcaption></figcaption></figure>`)}
${page("scenes", `<p class="rh-over">${w.where}</p><ol></ol><div class="rh-go">${button("back", "Back")}${more.titles === false ? "" : button("titles", "Watch the titles")}${shop}</div>`)}
${page("sorry", `<p class="rh-over">${w.sorry}</p><h2></h2><p class="rh-lead"></p><div class="rh-go">${button("again", "Try again", true)}${more.other ? button("other", w.other) : ""}${leave}</div>`)}
</div><p class="rh-hint" aria-live="polite"></p><button type="button" class="rh-skip" data-do="skip">Skip the titles</button><button type="button" class="rh-halt" data-do="halt" aria-label="${w.halt}"><i></i><i></i></button>`;
}

export function createRideHouse({
  // `packs` fetches what the ride is made of; `choice` is what the rider last chose { who, gentle, volume, picture, built? }, and `keep` is told when it changes
  packs, choice, keep = () => {}, parent = document.body, words = {}, tour = HAYRIDE_TOUR,
  // what stands along the lane tonight, and what the page has to say about it: { scenes: [{ id, title, there, note }], tonight, next }
  bill = () => tour.everything, about = (gentle) => plainProgramme(bill(), gentle, tour),
  // the ways out, where there are any: back to the page, to its shop, or on the wagon that needs no such graphics
  leave = null, shop = null, other = null, built = false,
  // `pads` "own": it walks its cards with a controller itself; "shared": the page around it does (ui/pad-menu.js), and here it only looks round, stops and rides on
  pads = "own", shakes = () => true, player: makePlayer = createRidePlayer,
} = {}) {
  const w = { ...WORDS, ...tour.words, ...words }, { first, making, getOn } = tour, touch = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches, steady = matchMedia("(prefers-reduced-motion: reduce)");
  let root = null, canvas = null, player = null, at = "closed", from = "front", ridden = "", wanted = null, visit = 0, titled = false, hinted = 0, halted = 0, before = null;
  let ears = null, poll = 0, hush = 0, lock = null, widened = false, finger = null, held = new Set(), stick = false;
  const $ = (q) => root.querySelector(q), all = (q) => [...root.querySelectorAll(q)], card = (name) => $(`.rh-page[data-name="${name}"]`), page = () => root?.dataset.page;
  const show = (where, name = null) => { at = where; root.dataset.at = where; if (name) { root.dataset.page = name; for (const p of all(".rh-page")) p.hidden = p.dataset.name !== name; } };
  const seen = (n) => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden", controls = () => all(".rh-page button, .rh-page input").filter((n) => !n.disabled && seen(n));
  const point = (name) => { const can = [...card(name).querySelectorAll("button")].filter(seen); (can.find((b) => b.matches(".rh-main")) ?? can[0])?.focus({ preventScroll: true, focusVisible: false }); };
  const options = () => ({ who: choice.who, gentle: !!choice.gentle, bill: bill() }), key = () => JSON.stringify(options());

  // ---- while it is being put up ---------------------------------------------------------------------
  const tell = (part, share = 0, name = "") => { if (!root) return; const [a, b, text] = SHARE[part]; $(".rh-making b").style.transform = `scaleX(${(a + (b - a) * share).toFixed(3)})`; $(".rh-making span").textContent = making[name] ?? text; };
  function sorry(title, why) { if (!root) return; free(); show("sorry", "sorry"); card("sorry").querySelector("h2").textContent = title; card("sorry").querySelector(".rh-lead").textContent = why; point("sorry"); }
  // After every wait it asks whether this is still the same visit: somebody may have left meanwhile.
  const during = async (work) => { const mine = visit, same = () => mine === visit; try { return await work(same, (...a) => { if (same()) tell(...a); }); } catch (e) { if (!same()) return; console.error(e); sorry(w.stuck, String(e?.message ?? e)); } };
  const make = () => during(async (same, tell) => {
    show("loading", "front"); tell("open"); say(); point("front");
    const test = document.createElement("canvas").getContext("webgl2"); if (!test) return sorry(w.need, "It needs WebGL 2. A recent Chrome, Edge, Firefox or Safari has it, with hardware acceleration switched on."); test.getExtension("WEBGL_lose_context")?.loseContext();
    const got = await packs(); if (!same()) return;
    player = makePlayer({ canvas, packs: got, touch, onEnd: over, onFright: shake, onBeat: beat, onOpened: opened, onAsk: asked, onLost: () => sorry("The picture went out.", "The graphics card dropped it. Try again, with the picture set to Light if it keeps happening.") });
    player.resize(innerWidth, innerHeight); player.setVolume(choice.volume); player.setQuality(choice.picture); await player.prepare(options(), tell); if (!same()) return;
    ridden = key(); player.stage.steady = steady.matches; show("ready", "front"); say(); point("front");
  });
  // What the page has to say about tonight, on the cards that have room for it.
  function say() {
    const said = about(!!choice.gentle), put = (q, text) => { const p = $(q); p.textContent = text ?? ""; p.hidden = !text; }, there = said.scenes.find((c) => c.id === wanted && c.there); if (!there) wanted = null;
    put(".rh-tonight", said.tonight); put(".rh-next", said.next); for (const b of all('[data-do="shop"]')) b.hidden = !said.next; card("over").querySelector("h2").textContent = choice.gentle ? w.gentleEnd : w.end;
    $('.rh-ready [data-do="board"]').textContent = there ? getOn(there) : w.go; $('.rh-ready [data-do="gate"]').hidden = !there;
  }
  const list = () => $("ol").replaceChildren(...about(!!choice.gentle).scenes.map((c, i) => {
    const li = document.createElement("li"), row = document.createElement(c.there ? "button" : "div"), n = document.createElement("b"), text = document.createElement("span"); if (c.there) { row.type = "button"; row.dataset.scene = c.id; }
    n.textContent = i + 1; text.textContent = c.title; if (c.note) { const note = document.createElement("small"); note.textContent = c.note; text.append(note); } row.append(n, text); li.append(row); return li;
  }));

  // ---- climbing on, holding on, getting off -----------------------------------------------------------
  const board = (id = first, { titles = tour.titles && id === first && !titled } = {}) => during(async (same, tell) => {
    delete root.dataset.titles; held = down(); player.context?.resume(); if (touch) wide(); else grab(); const fresh = !player.stage?.used && id === first && ridden === key(); root.dataset.black = ""; wanted = null;
    if (!fresh) { show("loading", "front"); await player.board(id, options(), tell); if (!same()) return; player.stage.steady = steady.matches; }
    ridden = key(); show("riding"); say(); if (titles && player.titles()) { titled = true; root.dataset.titles = ""; } player.ride(); awake(); requestAnimationFrame(() => { if (root) delete root.dataset.black; }); if (!player.opening) sayHow();
  });
  function opened() { if (!root) return; delete root.dataset.titles; sayHow(); }
  const sayHow = () => { if (hinted++ < 2) hint(pad() ? w.hints.pad : touch ? w.hints.touch : w.hints.mouse); };
  // Something is wanted of you: said once, and there until you have done it.
  function asked(what) { const h = $(".rh-hint"), text = what && w.asks?.[what]; if (!text) { if (h.dataset.ask) { delete h.dataset.ask; delete h.dataset.on; } return; } clearTimeout(hush); h.textContent = pad() ? text.pad : touch ? text.touch : text.mouse; h.dataset.ask = what; setTimeout(() => { if (at === "riding" && h.dataset.ask) h.dataset.on = ""; }, 700); }
  function halt() { if (at !== "riding") return false; halted = performance.now(); keys.clear(); player.pause(); player.hold(0, 0); show("paused", "stop"); free(); point("stop"); return true; }
  function on() { if (at !== "paused") return false; held = down(); if (!touch) grab(); show("riding", "stop"); player.ride(); awake(); return true; }
  function over() { const mine = visit; free(); root.dataset.black = ""; setTimeout(() => { if (mine !== visit) return; player.pause(); say(); develop(); show("over", "over"); delete root.dataset.black; point("over"); }, 900); }
  // The photo they sell you at the end.
  function develop() { const f = $(".rh-photo"), p = player.photograph?.(); f.hidden = !p; if (!p) return; const [img, words] = f.children; img.src = p.picture; img.alt = p.alt; words.textContent = p.caption; }
  const DO = {
    board: () => board(wanted ?? first), gate: () => board(first), titles: () => board(first, { titles: true }), on, halt, skip: () => player.skip(),
    scenes() { from = page(); list(); show(at, "scenes"); card("scenes").querySelector("ol button").focus({ preventScroll: true, focusVisible: false }); }, back() { show(at, from); point(from); },
    home: () => during(async (same, tell) => { show("loading", "front"); await player.board(first, options(), tell); if (!same()) return; ridden = key(); show("ready", "front"); say(); point("front"); }),
    again() { const to = wanted; close(false); open({ at: to }); }, leave: () => leave?.(), shop: () => shop?.(), other: () => other?.(),
  };
  // One step back, for whatever says "back" here: Escape, or a controller's round button. The press that has just stopped the wagon
  // may be heard a second time (the mouse letting go, the page around it reading the same pad): it does not start it again.
  function back() { if (at === "riding") return halt(); if (performance.now() - halted < 350) return true; if (page() === "scenes") { DO.back(); return true; } if (at === "paused") return on(); if (leave && root) { leave(); return true; } return false; }

  // ---- looking round ------------------------------------------------------------------------------------
  const grab = () => { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* not everywhere */ } }, free = () => { if (canvas && document.pointerLockElement === canvas) document.exitPointerLock(); };
  const wide = () => { try { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.then?.(() => { widened = true; screen.orientation?.lock?.("landscape").catch(() => {}); }).catch(() => {}); } catch { /* not everywhere */ } };
  const awake = async () => { try { lock ??= await navigator.wakeLock?.request("screen"); lock?.addEventListener("release", () => { lock = null; }, { once: true }); } catch { /* the screen may dim */ } };
  const keys = new Set(), press = () => { let x = 0, y = 0; for (const k of keys) { x += LOOK[k][0]; y += LOOK[k][1]; } player?.hold(x, y); };
  const pad = () => [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected), down = () => new Set((pad()?.buttons ?? []).map((b, i) => (b.pressed ? i : -1)).filter((i) => i >= 0));
  const walk = (step) => { const can = controls(), i = can.indexOf(document.activeElement); can[(i + step + can.length) % can.length]?.focus(); };
  function padTick() {
    const p = pad(); if (!p) return; const now = down(), hit = (i) => now.has(i) && !held.has(i), menu = hit(9) || hit(17), own = pads === "own";
    if (at === "riding" && player.opening && hit(0)) player.skip();
    else if (at === "riding") { if (hit(0) || hit(2) || hit(7)) player.tap(); const dead = (v = 0) => (Math.abs(v) < .16 ? 0 : v), x = dead(p.axes[2]) || dead(p.axes[0]), y = dead(p.axes[3]) || dead(p.axes[1]); if (x || y || stick) player.hold(-x * 1.15, -y); stick = !!(x || y); if (menu || hit(1)) halt(); }
    else if (at === "paused" && menu) on();
    else if (own) { if (hit(1)) back(); else if (hit(0)) (controls().includes(document.activeElement) ? document.activeElement : controls()[0])?.click(); else if (hit(12) || hit(14)) walk(-1); else if (hit(13) || hit(15)) walk(1); }
    held = now;
  }
  // a fright you can feel: in the pad's grips, or in the hand that holds the phone
  const calm = () => steady.matches || choice.gentle || !shakes(), rumble = (o) => { const a = pad()?.vibrationActuator; if (!a?.playEffect) return false; a.playEffect("dual-rumble", o).catch(() => {}); return true; };
  function shake(power) { if (calm()) return; if (!rumble({ duration: 160 + 260 * power, strongMagnitude: Math.min(1, power), weakMagnitude: .5 * power }) && touch && power > .5) navigator.vibrate?.(60 + 160 * power); }
  function beat(force) { if (calm()) return; if (!rumble({ duration: 60, strongMagnitude: .28 * force, weakMagnitude: 0 }) && touch && force > .75) navigator.vibrate?.(14); }
  function hint(text) { const h = $(".rh-hint"); clearTimeout(hush); h.textContent = text; setTimeout(() => { if (at === "riding") h.dataset.on = ""; }, 900); hush = setTimeout(() => { delete h.dataset.on; }, 6200); }

  function listen() {
    ears = new AbortController(); const hear = (where, type, f, more = {}) => where.addEventListener(type, f, { signal: ears.signal, ...more });
    hear(root, "click", (e) => { const b = e.target.closest("[data-do], [data-scene]"); if (!b) return; e.stopPropagation(); if (b.dataset.scene) board(b.dataset.scene); else DO[b.dataset.do]?.(); });
    for (const i of all("fieldset input")) { const name = i.name.slice(5); i.checked = name === "fright" ? (i.value === "gentle") === !!choice.gentle : i.value === choice[name]; hear(i, "change", () => { if (name === "fright") choice.gentle = i.value === "gentle"; else choice[name] = i.value; if (name === "picture") player?.setQuality(i.value); keep(); say(); }); }
    const volumes = all('[data-set="volume"]'), level = () => { for (const v of volumes) { v.value = Math.round(choice.volume * 100); v.style.setProperty("--at", `${v.value}%`); } }; for (const v of volumes) hear(v, "input", () => { choice.volume = v.value / 100; level(); player?.setVolume(choice.volume); keep(); }); level();
    hear(canvas, "pointerdown", (e) => { if (at !== "riding") return; if (player.opening) { player.skip(); return; } if (e.pointerType === "mouse") { if (!document.pointerLockElement) grab(); player.tap(); return; } if (player.ask) player.tap(); if (finger) return; finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
    hear(canvas, "pointerup", (e) => { if (finger?.id === e.pointerId) finger = null; }); hear(canvas, "pointercancel", () => { finger = null; });
    hear(document, "pointermove", (e) => { if (at !== "riding") return; if (e.pointerType === "mouse") { const big = Math.abs(e.movementX) + Math.abs(e.movementY) > 400; if (!big) player.look(e.movementX * .0021, e.movementY * .0018); } else if (finger?.id === e.pointerId) { const k = 2.2 / Math.min(innerWidth, innerHeight); player.look((finger.x - e.clientX) * k, (finger.y - e.clientY) * k * .8); finger.x = e.clientX; finger.y = e.clientY; } });
    hear(document, "pointerlockchange", () => { if (!document.pointerLockElement && at === "riding" && !player.ended) halt(); });
    // Heard before the page hears them, so that nothing underneath answers to the same key.
    hear(document, "keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return; const mine = () => { e.preventDefault(); e.stopImmediatePropagation(); }, step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.code];
      if (at === "riding") { if (player.opening && ["Space", "Enter"].includes(e.code)) { mine(); if (!e.repeat) player.skip(); } else if (player.ask && ["Space", "Enter", "KeyE"].includes(e.code)) { mine(); if (!e.repeat) player.tap(); } else if (LOOK[e.code]) { mine(); keys.add(e.code); press(); } else if (["Escape", "KeyP", "Space"].includes(e.code)) { mine(); halt(); } else if (e.code === "Tab") mine(); }
      else if (e.code === "Escape" || (e.code === "KeyP" && at === "paused")) { mine(); if (!e.repeat) back(); }
      else if (e.code === "Tab") { const can = controls(), i = can.indexOf(document.activeElement); if (i < 0 || i === (e.shiftKey ? 0 : can.length - 1)) { mine(); (e.shiftKey ? can.at(-1) : can[0])?.focus(); } }
      else if (step && !document.activeElement?.matches("input") && root.contains(document.activeElement)) { mine(); walk(step); }
    }, { capture: true });
    hear(document, "keyup", (e) => { if (keys.delete(e.code)) press(); }); hear(window, "blur", () => { keys.clear(); press(); });
    hear(window, "resize", () => player?.resize(innerWidth, innerHeight)); hear(document, "visibilitychange", () => { if (document.hidden) halt(); }); hear(root, "contextmenu", (e) => e.preventDefault());
    poll = setInterval(padTick, 16);
  }

  // ---- opening and shutting the house --------------------------------------------------------------------
  // `at`: a scene to get on at straight away, for somebody who has just bought it.
  function open({ at: scene = null } = {}) {
    if (root) return false; visit++; wanted = scene; before ??= document.activeElement; root = document.createElement("section"); root.className = "ride-house"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", w.label); if (touch) root.dataset.touch = "";
    root.innerHTML = houseMarkup(w, { built, titles: tour.titles, leave: !!leave, shop: !!shop, other: !!other }); canvas = root.querySelector("canvas"); parent.append(root); held = down(); listen(); make(); return true;
  }
  function close(restore = true) {
    if (!root) return false; visit++; free(); ears.abort(); clearInterval(poll); clearTimeout(hush); keys.clear(); finger = null; ridden = ""; at = "closed"; lock?.release?.().catch(() => {}); lock = null;
    const p = player; player = null; root.remove(); root = canvas = null; try { p?.dispose(); } catch (e) { console.error(e); } if (!restore) return true;
    if (widened) { widened = false; try { screen.orientation?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); } catch { /* it stays wide */ } }
    if (before?.isConnected && seen(before)) before.focus?.({ preventScroll: true }); before = null; return true;
  }
  return {
    open, close, back, halt, on, board, get root() { return root; }, get active() { return !!root; }, get at() { return at; }, get riding() { return at === "riding"; }, get page() { return page(); }, get player() { return player; },
    get state() { return { at, page: page(), scene: player?.at, along: player?.drive?.along, stall: player?.drive?.stall, ...player?.quality }; },
  };
}
