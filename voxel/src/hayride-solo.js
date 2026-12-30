// The hayride by itself: one page, nothing else of the farm.
//   node build.mjs --hayride   →   dist/haunted-hayride.html
import models from "../assets/hayride/ride-models.pack";
import pictures from "../assets/hayride/ride-pictures.pack";
import sounds from "../assets/hayride/ride-sounds.pack";
import { openPack } from "./ride/ride-pack.js";
import { createRidePlayer, chaptersFor } from "./ride/ride-player.js";
import { EVERYTHING, HALFWAY, OPENING_NIGHT } from "./ride/ride-bill.js";

const $ = (q) => document.querySelector(q), body = document.body, canvas = $("#wood"), touch = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches, steady = matchMedia("(prefers-reduced-motion: reduce)");
if (touch) body.dataset.touch = "";
const kept = (() => { try { return JSON.parse(localStorage.getItem("haunted-hayride") ?? "{}"); } catch { return {}; } })(), choice = { who: "natalie", gentle: false, built: "all", volume: .85, picture: "auto", ...kept }, keep = () => { try { localStorage.setItem("haunted-hayride", JSON.stringify(choice)); } catch { /* a page may not be allowed to remember */ } };
let player = null, at = "loading", from = "front", lock = null, hinted = 0;
const show = (where, page = null) => { at = where; body.dataset.at = where; if (page) body.dataset.page = page; }, BILLS = { all: EVERYTHING, half: HALFWAY, new: OPENING_NIGHT }, bill = () => BILLS[choice.built] ?? EVERYTHING, options = () => ({ who: choice.who, gentle: choice.gentle, bill: bill() });

// ---- while it is being put up ---------------------------------------------------------------------
const SAID = { ground: "Raking the lane", trees: "Growing the wood", gate: "Hanging the gate", scarecrows: "Stuffing the scarecrows", granny: "Trimming Granny's lantern", spiders: "Letting the spiders out", bride: "Waking the bride", pursuit: "Threading the projector", bus: "Turning the bus over", taken: "Loosening the ground", graveyard: "Digging", thicket: "Sharpening things", clearing: "Carving the pumpkins", fog: "Letting the fog in", opening: "Finding the old tape", players: "Everybody to their places" };
const SHARE = { open: [0, .04, "Lighting the lanterns"], make: [.04, .28, ""], paint: [.28, .52, "Making it all dirty"], light: [.52, .82, "Testing the lights"], walk: [.82, .94, "One last walk round"], sound: [.94, .99, "Shh. Listening"], ready: [1, 1, "Ready"] };
const tell = (part, share = 0, name = "") => { const [a, b, text] = SHARE[part]; $(".making b").style.transform = `scaleX(${(a + (b - a) * share).toFixed(3)})`; $(".making span").textContent = SAID[name] ?? text; };
function sorry(title, why) { show("sorry", "sorry"); $("#sorry h2").textContent = title; $("#sorry .lead").textContent = why; }

async function open() {
  show("loading", "front"); tell("open");
  try {
    const test = document.createElement("canvas").getContext("webgl2"); if (!test) return sorry("This browser can't draw the wood.", "The hayride needs WebGL 2. A recent Chrome, Edge, Firefox or Safari has it, with hardware acceleration switched on."); test.getExtension("WEBGL_lose_context")?.loseContext();
    const [m, p, s] = await Promise.all([models, pictures, sounds].map(openPack)); player = createRidePlayer({ canvas, packs: { models: m, pictures: p, sounds: s }, touch, onEnd: over, onFright: shake, onBeat: beat, onOpened: opened, onLost: () => sorry("The picture went out.", "The graphics card dropped the ride. Try again, with the picture set to Light if it keeps happening.") });
    player.resize(innerWidth, innerHeight); player.setVolume(choice.volume); player.setQuality(choice.picture); await player.prepare(options(), tell); player.stage.steady = steady.matches; show("ready", "front"); $('#front [data-do="board"]').focus({ preventScroll: true, focusVisible: false });
  } catch (e) { console.error(e); sorry("Something is stuck in the wheels.", String(e?.message ?? e)); }
  globalThis.HauntedHayride = { player, board, halt, state: () => ({ at, scene: player?.at, along: player?.drive?.along, stall: player?.drive?.stall, ...player?.quality }) };
}

// ---- climbing on, holding on, getting off -----------------------------------------------------------
async function board(id = "gate") {
  delete body.dataset.titles;
  player.context?.resume(); if (!touch) grab(); else wide(); const ridden = player.stage?.used, fresh = !ridden && id === "gate" && made() === key(); body.dataset.black = "";
  try { if (!fresh) { show("loading", "front"); await player.board(id, options(), tell); player.stage.steady = steady.matches; } } catch (e) { console.error(e); return sorry("Something is stuck in the wheels.", String(e?.message ?? e)); }
  ridden_ = key(); show("riding"); if (id === "gate" && player.titles()) body.dataset.titles = ""; player.ride(); awake(); requestAnimationFrame(() => { delete body.dataset.black; }); if (!player.opening) sayHow();
}
function opened() { delete body.dataset.titles; sayHow(); }
function sayHow() {
  if (hinted++ < 2) hint(touch ? "Drag to look round. Turn your phone on its side for the widest view." : pad() ? "Right stick to look round. Start stops the wagon." : "Move the mouse to look round. Esc stops the wagon.");
}
let ridden_ = ""; const key = () => `${choice.who} ${choice.gentle} ${choice.built}`, made = () => ridden_ || (ridden_ = key());
function halt() { if (at !== "riding") return; player.pause(); show("paused", "stop"); free(); $('#stop [data-do="on"]').focus({ preventScroll: true, focusVisible: false }); }
function on() { if (!touch) grab(); show("riding"); player.ride(); awake(); }
function over() { free(); setTimeout(() => { player.pause(); show("over", "over"); $('#over [data-do="board"]').focus({ preventScroll: true, focusVisible: false }); }, 900); }
const DO = { board: () => board("gate"), on, halt, skip: () => player.skip(), scenes: () => { from = body.dataset.page; list(); show(at, "scenes"); $("#scenes li button").focus({ preventScroll: true, focusVisible: false }); }, back: () => show(at, from), home: async () => { delete body.dataset.titles; show("loading", "front"); await player.board("gate", options(), tell); show("ready", "front"); }, reload: () => location.reload() };
document.addEventListener("click", (e) => { const b = e.target.closest("[data-do], [data-scene]"); if (!b) return; if (b.dataset.scene) board(b.dataset.scene); else DO[b.dataset.do]?.(); });
// only what has been built can be chosen
const list = () => $("#scenes ol").replaceChildren(...chaptersFor(bill(), choice.gentle).map((c, i) => { const li = document.createElement("li"), b = document.createElement("button"), n = document.createElement("b"); b.type = "button"; b.dataset.scene = c.id; n.textContent = i + 1; b.append(n, c.title); li.append(b); return li; }));

// ---- what you can choose ----------------------------------------------------------------------------
for (const i of document.querySelectorAll("fieldset input")) { i.checked = i.name === "fright" ? (i.value === "gentle") === choice.gentle : i.value === choice[i.name]; i.addEventListener("change", () => { made(); if (i.name === "fright") choice.gentle = i.value === "gentle"; else choice[i.name] = i.value; if (i.name === "picture") player?.setQuality(i.value); keep(); }); }
const volumes = [...document.querySelectorAll('[data-set="volume"]')], level = () => { for (const v of volumes) { v.value = Math.round(choice.volume * 100); v.style.setProperty("--at", `${v.value}%`); } }; for (const v of volumes) v.addEventListener("input", () => { choice.volume = v.value / 100; level(); player?.setVolume(choice.volume); keep(); }); level();

// ---- looking round ------------------------------------------------------------------------------------
const grab = () => { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* not everywhere */ } }, free = () => { if (document.pointerLockElement) document.exitPointerLock(); };
const wide = () => { try { document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.then?.(() => screen.orientation?.lock?.("landscape").catch(() => {})).catch(() => {}); } catch { /* not everywhere */ } };
const awake = async () => { try { lock ??= await navigator.wakeLock?.request("screen"); lock?.addEventListener("release", () => { lock = null; }, { once: true }); } catch { /* the screen may dim */ } };
let finger = null; canvas.addEventListener("pointerdown", (e) => { if (at !== "riding") return; if (player.opening) { player.skip(); return; } if (e.pointerType === "mouse") { if (!document.pointerLockElement) grab(); return; } finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener("pointerup", (e) => { if (finger?.id === e.pointerId) finger = null; }); canvas.addEventListener("pointercancel", () => { finger = null; });
document.addEventListener("pointermove", (e) => { if (at !== "riding") return; if (e.pointerType === "mouse") { const big = Math.abs(e.movementX) + Math.abs(e.movementY) > 400; if (!big) player.look(e.movementX * .0021, e.movementY * .0018); } else if (finger?.id === e.pointerId) { const k = 2.2 / Math.min(innerWidth, innerHeight); player.look((finger.x - e.clientX) * k, (finger.y - e.clientY) * k * .8); finger.x = e.clientX; finger.y = e.clientY; } });
document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && at === "riding" && !player.ended) halt(); });
const keys = new Set(), LOOK = { ArrowLeft: [1, 0], KeyA: [1, 0], ArrowRight: [-1, 0], KeyD: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] }, held = () => { let x = 0, y = 0; for (const k of keys) { x += LOOK[k][0]; y += LOOK[k][1]; } player?.hold(x, y); };
document.addEventListener("keydown", (e) => { if (at === "riding" && player.opening && ["Space", "Enter"].includes(e.code)) { e.preventDefault(); if (!e.repeat) player.skip(); } else if (at === "riding") { if (LOOK[e.code]) { keys.add(e.code); held(); e.preventDefault(); } else if (["Escape", "KeyP", "Space"].includes(e.code)) { e.preventDefault(); halt(); } } else if (at === "paused" && ["Escape", "KeyP"].includes(e.code) && !e.repeat) { e.preventDefault(); on(); } }); document.addEventListener("keyup", (e) => { if (keys.delete(e.code)) held(); });
const pad = () => [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected); let pressed = new Set(), stick = false;
setInterval(() => { const p = pad(); if (!p) return; const down = new Set(p.buttons.map((b, i) => (b.pressed ? i : -1)).filter((i) => i >= 0)), hit = (i) => down.has(i) && !pressed.has(i); if (at === "riding" && player.opening && hit(0)) player.skip(); else if (at === "riding") { const dead = (v) => (Math.abs(v) < .16 ? 0 : v), x = dead(p.axes[2] ?? 0) || dead(p.axes[0] ?? 0), y = dead(p.axes[3] ?? 0) || dead(p.axes[1] ?? 0); if (x || y || stick) player.hold(-x * 1.15, -y); stick = !!(x || y); if (hit(9) || hit(1)) halt(); } else if (hit(0) || (hit(9) && at === "paused")) (at === "paused" && hit(9) ? on : () => (document.activeElement?.click ?? $(`[data-page] .page .main`)?.click)?.call(document.activeElement))(); else if (hit(12) || hit(13) || hit(14) || hit(15)) { const list = [...document.querySelectorAll(".page button, .page input")].filter((n) => n.offsetParent), i = list.indexOf(document.activeElement); list[(i + (hit(12) || hit(14) ? -1 : 1) + list.length) % list.length]?.focus(); } pressed = down; }, 16);
// a fright you can feel: in the pad's grips, or in the hand that holds the phone
function shake(power) { if (steady.matches || choice.gentle) return; const a = pad()?.vibrationActuator; if (a?.playEffect) a.playEffect("dual-rumble", { duration: 160 + 260 * power, strongMagnitude: Math.min(1, power), weakMagnitude: .5 * power }).catch(() => {}); else if (touch && power > .5) navigator.vibrate?.(60 + 160 * power); }
function beat(force) { if (steady.matches || choice.gentle) return; const a = pad()?.vibrationActuator; if (a?.playEffect) a.playEffect("dual-rumble", { duration: 60, strongMagnitude: .28 * force, weakMagnitude: 0 }).catch(() => {}); else if (touch && force > .75) navigator.vibrate?.(14); }

let hush = 0; function hint(text) { const h = $("#hint"); clearTimeout(hush); h.textContent = text; setTimeout(() => { h.dataset.on = ""; }, 900); hush = setTimeout(() => { delete h.dataset.on; }, 6200); }
addEventListener("resize", () => player?.resize(innerWidth, innerHeight)); document.addEventListener("visibilitychange", () => { if (document.hidden) halt(); }); document.addEventListener("contextmenu", (e) => e.preventDefault());
open();
