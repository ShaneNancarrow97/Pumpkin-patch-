// Settings: TV mode and casting, sound, a tea break, backups, graphics and
// starting over. Cast to TV is its own sheet: it readies the phone for
// mirroring (ui/tv-mode.js) and says how this device reaches a TV.
import * as M from "../model.js";
import { MUSIC_TRACKS } from "./audio.js";
import { RENDER_QUALITIES, validRenderQuality } from "../render-quality.js";
import { FRAME_RATES, validFrameRate } from "../frame-pacing.js";
import { TV_SIZES, CAST_STEPS, bigScreen } from "./tv-mode.js";
import { readSaveFile, saveSummary } from "../save-file.js";
import { money, segmented } from "./kit.js";
import { padFamily } from "./glyphs.js";
import { MOTION_CHOICES, validMotion } from "../motion-preference.js";

const TV_ART = `<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="6" width="54" height="32" rx="4"/><path d="M24 44h16M32 38v6"/><path d="M27 27c0-4 2.5-7 5-7s5 3 5 7-2.5 5-5 5-5-1-5-5Z" fill="#e8964a" stroke="#f6c27d"/><path d="M32 20v-3l2-1" stroke="#9ccf7a"/><path d="M45 13a7 7 0 0 1 5 5M45 9a11 11 0 0 1 9 9" stroke="#f2cf99"/></svg>`;
// A farm in a line, and when, for the save cards.
const farmLine = (f) => `Level ${f.level} · ${f.levelName} · ${money(f.coins)} · ${f.plots} plots${f.houseLevel ? ` · house level ${f.houseLevel}` : ""}`;
const when = (iso) => { const t = Date.parse(iso ?? ""); return Number.isNaN(t) ? "" : new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
const ago = (iso) => { const t = Date.parse(iso ?? ""); if (Number.isNaN(t)) return "never"; const days = Math.floor((Date.now() - t) / 864e5); return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`; };
// The ways from a Galaxy phone to the TV (an LG here, though DeX by cable
// works with any TV), best picture first. DeX gives the TV its own screen,
// drawn for it; Smart View copies the phone's, through the LG's Screen Share.
const PHONE_ROUTES = [
  { id: "cable", name: "DeX with a cable", tag: "Best picture", text: "The TV gets a full-HD screen of its own at 60 frames a second, with no wireless lag. Any TV with HDMI will do, your LG included.", steps: ["Plug a USB-C to HDMI cable (or adapter) into the phone and a spare HDMI port on the TV, and choose that HDMI input.", "On the phone, tap <b>Start</b>. If the TV only copies the phone, swipe down, tap the <b>Samsung DeX</b> notification, then <b>Samsung DeX</b>.", "Open the game on the TV's screen and press the game's <b>fullscreen</b> button.", "For the least lag on an LG, turn on <b>Game Optimiser</b> (Settings, All settings, General) for that input. On 2020 sets it's Picture, Additional settings, <b>Instant Game Response</b>.", "Pair the controller with the phone. The phone's screen is a touchpad meanwhile."] },
  { id: "dex", name: "DeX, wireless", tag: "Its own screen", text: "The same screen of its own over Wi-Fi: a little lag, but drawn for the TV, not copied from the phone. It needs a TV that takes Miracast, as most LG TVs do through Screen Share; if yours doesn't show up, use the cable.", steps: ["Put the phone and the TV on the same Wi-Fi. On the LG, open <b>Screen Share</b> from the home screen if it's there (newer LG TVs are ready without it).", "On the phone, swipe down with two fingers, tap <b>DeX</b>, choose the TV and tap <b>Start now</b>.", "Allow the connection on the TV, then open the game on the TV's screen and press <b>fullscreen</b>."] },
  { id: "mirror", name: "Smart View mirroring", tag: "Quickest", text: "Copies the phone's screen to the TV. On an LG it arrives through Screen Share.", steps: ["On the LG, open <b>Screen Share</b> from the home screen if it's there.", ...CAST_STEPS.android, "For no black bars: Smart View's <b>⋮</b> menu, <b>Settings</b>, <b>Phone aspect ratio</b>, <b>Full screen on connected device</b>."] },
];
// What the hands do, by keyboard, touch and pad.
const KEYS = [["Look around", "Drag · pinch or scroll to zoom"], ["Plant, harvest, boost", "P · H · Space"], ["Back or close", "Esc · ○ or B"], ["Open the menu", "Options on a controller"], ["Choose", "Tap or click · ✕ or A"], ["Change tabs", "L1 and R1"], ["Scroll a menu", "The right stick"]];
const CONTROLS = `<dl class="key-list">${KEYS.map(([what, how]) => `<div><dt>${what}</dt><dd>${how}</dd></div>`).join("")}</dl>`;
// How smoothly the game is drawing, sampled each time the sheet is drawn.
const rate = { at: 0, drawn: 0, fps: null };
function frameRate(ui) {
  const now = performance.now(), drawn = ui.scene.pacing?.drawn ?? 0;
  if (!rate.at) { rate.at = now; rate.drawn = drawn; return rate.fps; }
  if (now - rate.at >= 1500) { rate.fps = Math.round((drawn - rate.drawn) / ((now - rate.at) / 1000)); rate.at = now; rate.drawn = drawn; }
  return rate.fps;
}
const aspectName = (a) => a > 2.2 ? "21:9" : a > 1.95 ? "2:1" : a > 1.68 ? "16:9" : a > 1.5 ? "16:10" : a > 1.2 ? "4:3" : a > .85 ? "almost square" : "portrait";
const connectedPad = () => { const g = [...(navigator.getGamepads?.() ?? [])].find((x) => x?.connected); return g ? (padFamily(g) === "DualSense" ? "DualSense" : "A controller") : ""; };

export function settingsSheet(ui) {
  // What the frame rate setting is doing now, in a line.
  const frameNote = (p) => {
    const mode = validFrameRate(p.frameRate), cap = ui.scene.pacing?.cap;
    if (mode === "auto") return p.tvMode ? `Drawing ${cap || 60} a second. When casting it settles on a steady 30 if 60 can't be held, and tries 60 again now and then` : "Up to 60 a second, which spares the battery on a 120 Hz screen";
    if (mode === "30") return "A steady 30 a second: the easiest on the phone, and even on a cast";
    if (mode === "60") return "Up to 60 a second";
    return "Every screen refresh: smoothest on a fast screen, hardest on the battery";
  };
  let confirmReset = false, restoreText = "", restoreError = "", castResult = null, pending = null, fileError = "", here = null;
  const toggle = (id, label, help, on) => `<div class="setting"><span>${label}<small>${help}</small></span><button class="button switch" id="${id}" aria-label="${label}" aria-pressed="${on}">${on ? "On" : "Off"}</button></div>`;
  // One page at a time, each found by what it changes (the last one looked at is kept while the game is open).
  const PAGES = [["sound", "Sound", "music"], ["picture", "Picture", "moonlight"], ["play", "Play", "help"], ["save", "Your save", "stock"]];
  let page = "sound";
  const group = (...rows) => `<div class="setting-group">${rows.join("")}</div>`, heading = (text, id = "") => `<h3 class="section"${id ? ` id="${id}"` : ""}>${text}</h3>`;
  const sizeSelect = (p) => `<label class="setting"><span>TV menu size<small>How big menus and buttons look on the TV</small></span><select id="tv-size" aria-label="TV menu size">${TV_SIZES.map(([id, name]) => `<option value="${id}" ${id === (p.tvSize ?? "standard") ? "selected" : ""}>${name}</option>`).join("")}</select></label>`;
  const tvToggle = (p) => toggle("toggle-tv", "TV mode", "For a phone mirrored to a TV: smaller menus, bigger close buttons, and no touch sticks while a controller is connected", !!p.tvMode);
  const bindTv = (body) => {
    body.querySelector("#toggle-tv").onclick = () => { ui.tv.set(!ui.prefs.tvMode); ui.draw(); };
    body.querySelector("#tv-size").onchange = (e) => { ui.prefs.tvSize = e.target.value; ui.savePrefs(); ui.tv.apply(); ui.draw(); };
  };
  // What the TV is getting from this screen: its shape, the picture's size and how smoothly it's drawn.
  const pictureCheck = () => {
    const w = innerWidth, h = innerHeight, a = w / h, r = ui.scene.renderStatus ?? {}, fps = frameRate(ui), own = bigScreen(w, h);
    const shape = own ? check(true, `A ${w} × ${h} screen of its own, drawn ${r.bufferWidth} × ${r.bufferHeight}`, "")
      : a > 1.6 && a < 1.95 ? check(true, `${aspectName(a)}: a mirrored picture fills a 16:9 TV`, "")
      : check(false, `This screen is ${aspectName(a)}`, a > 1.95 ? "A mirrored picture gets black bars above and below. In Smart View, set Full screen on connected device, or use DeX." : "A mirrored picture gets black bars at the sides. Turn the phone sideways, set Full screen on connected device, or use DeX.");
    const smooth = fps == null ? check(true, "Measuring how smoothly it draws…", "") : check(fps >= 50 || (fps >= 27 && ui.prefs.frameRate === "30"), `About ${fps} frames a second`, "Struggling: try Settings, Frame rate, Steady 30, which looks smoother on a cast than an uneven 40.");
    return `<section class="cast-check"><h3 class="section">What the TV gets</h3><ul class="cast-checks">${shape}${smooth}${check(!!ui.prefs.tvMode, "TV mode on", "Turn it on below: menus sized for the sofa, and the picture drawn at the size a cast shows")}</ul></section>`;
  };
  const check = (ok, label, otherwise) => `<li class="${ok ? "is-done" : "is-todo"}"><i aria-hidden="true">${ok ? "✓" : "·"}</i><span>${label}${ok || !otherwise ? "" : `<small>${otherwise}</small>`}</span></li>`;
  return {
    // Play on your TV: everything a page may do, the ways to the TV best picture
    // first (DeX gives the TV a screen of its own), and a live check of the picture.
    cast: {
      eyebrow: "Play on the big screen", title: "Play on your TV",
      opened() { castResult = null; rate.at = 0; },
      body() {
        const p = ui.prefs, route = ui.tv.route(), pad = connectedPad(), screenWord = ["chrome", "mac", "other"].includes(route) ? "screen" : "phone";
        const routes = route === "android" ? PHONE_ROUTES : [{ id: "mirror", name: "Mirror to the TV", tag: "", text: "Your screen, copied to the TV.", steps: CAST_STEPS[route] }];
        return `<div class="cast-sheet"><article class="cast-hero"><span class="cast-art">${TV_ART}</span><div><h3>Your patch on the TV</h3><p>${route === "android" ? "Three ways to the TV, best picture first. DeX gives the TV a screen of its own, drawn for the TV, rather than a copy of the phone's." : `Mirror this ${screenWord} to your TV and play with a controller.`} TV mode sizes the menus for the sofa and puts the controller's buttons on screen.</p></div></article>` +
          pictureCheck() +
          `<button class="button gold wide cast-ready" id="cast-ready" data-pad-default>${castResult ? "Get ready again" : "Get ready for the TV"}</button>` +
          (castResult ? `<ul class="cast-checks">${check(castResult.tv, "TV mode on")}${check(castResult.fullscreen, "Fullscreen", "Press the game's fullscreen button, or tap the screen and try again")}${check(castResult.landscape, "Held in landscape", "Turn the phone on its side")}${check(castResult.awake, "Screen kept awake", "Set a longer screen timeout in the phone's settings")}</ul>` : "") +
          `<div class="cast-routes">${routes.map((r) => `<article class="cast-route${r.id === "cable" ? " is-best" : ""}"><header><h4>${r.name}</h4>${r.tag ? `<span class="cast-tag">${r.tag}</span>` : ""}</header><p>${r.text}</p><ol class="cast-steps">${r.steps.map((step) => `<li>${step}</li>`).join("")}</ol></article>`).join("")}</div>` +
          (route === "android" ? `<details class="cast-why"><summary>Why can't the game stream to the TV like YouTube?</summary><p>When YouTube or Netflix "play on TV", the phone sends the TV a link and an app on the TV plays it. A game is drawn as you play, on the phone, and the TV has no app for it. Google Cast, built into LG TVs from 2024 and some earlier ones since webOS 24, works the same way: it hands over a video for the TV's own app to play, never a game drawn on the phone. DeX is the nearest thing: the TV gets its own full-HD screen, drawn for the TV at its own shape, and the cable has no wireless lag at all.</p></details>` : "") +
          `<h3 class="section">Controller</h3><p class="cast-pad${pad ? " is-on" : ""}">${pad ? `<b>${pad} connected.</b> Options opens the menu, ✕ chooses and ○ goes back. The touchpad moves a pointer on most phones.` : `No controller yet. On a DualSense, hold <b>PS</b> and <b>Create</b> until the light bar flashes, then pair it in the ${screenWord}'s Bluetooth settings.`}</p>` +
          tvToggle(p) + sizeSelect(p) + `<button class="button wide" id="cast-done">Done</button></div>`;
      },
      bind(body) {
        body.querySelector("#cast-ready").onclick = async () => { castResult = await ui.tv.ready(); ui.draw(); };
        body.querySelector("#cast-done").onclick = () => ui.closeSheet();
        bindTv(body);
      },
    },
    settings: {
      eyebrow: "Make yourself at home", title: "Settings",
      opened() { confirmReset = false; restoreError = ""; pending = null; fileError = ""; here = saveSummary(ui.state); },
      closed() { ui.narration.stop(); },
      body() {
        const p = ui.prefs, s = ui.state, kept = ui.files.previous();
        here ??= saveSummary(s);
        // A file chosen and read, waiting for the player to say load it.
        const preview = pending ? `<article class="save-preview" aria-label="Save file to load"><p class="save-kicker">Ready to load</p><h4>${farmLine(pending.summary)}</h4><p>${pending.savedAt ? `Saved ${when(pending.savedAt)}` : "A text backup"}${pending.version ? ` · save version ${pending.version}` : ""}</p>${pending.newer ? '<p class="save-warning">Saved by a newer version of the game. It loads, but anything this version doesn’t have yet is left out.</p>' : ""}${pending.edited ? '<p class="save-warning">This file has been changed since it was saved.</p>' : ""}<p class="small">This replaces the farm here (level ${here.level}, ${money(here.coins)}). You can go back to it afterwards with Undo the last load.</p><div class="save-actions"><button class="button gold can-act" id="confirm-load" data-pad-default>Load this farm</button><button class="button" id="cancel-load">Cancel</button></div></article>` : "";
        const pages = {
          sound: () => heading("Music") + group(toggle("toggle-music", "Music", `${MUSIC_TRACKS.length} offline MIDI tracks · originals and your supplied songs`, p.music),
              `<div class="setting"><span>Music volume</span><input id="music-volume" type="range" min="0" max="1" step="0.05" value="${p.musicVolume}" aria-label="Music volume"></div>`,
              `<label class="setting"><span>Now playing<small>${(MUSIC_TRACKS.find((t) => t.id === p.musicTrack) ?? MUSIC_TRACKS[0]).credit}</small></span><select id="music-track" aria-label="Music track">${MUSIC_TRACKS.map((t) => `<option value="${t.id}" ${t.id === (p.musicTrack ?? "lantern") ? "selected" : ""}>${t.name}</option>`).join("")}</select></label>`,
              toggle("toggle-shuffle", "Shuffle", "Play the soundtrack in a fresh order without back-to-back repeats", p.musicShuffle !== false),
              `<div class="setting"><span>Try another tune</span><button class="button" id="next-song">Next song</button></div>`) +
            heading("Effects and voices") + group(toggle("toggle-sound", "Sound effects", "Soft tones for planting, picking and sales", p.sound),
              toggle("toggle-voice", "Voice narration", "Read aloud in the introduction and Mothlight Village. Dialogue stays on screen.", p.voiceEnabled),
              `<div class="setting"><span>Voice volume</span><input id="voice-volume" type="range" min="0" max="1" step="0.05" value="${p.voiceVolume}" aria-label="Voice volume"></div>`,
              `<div class="setting"><span>Listen to a voice</span><button class="button" id="preview-voice" ${!p.voiceEnabled || p.voiceVolume === 0 ? "disabled" : ""}>${ui.narration.playing || ui.narration.current?.status === "loading" ? "Stop voice" : "Preview voice"}</button></div>`),
          picture: () => heading("Detail") + group(`<label class="setting"><span>Render detail<small>Automatic draws sharp and lowers detail only while frames fall behind. Sharp keeps fine edges; lower settings save battery.</small></span><select id="render-quality" aria-label="Render detail">${RENDER_QUALITIES.map(q=>`<option value="${q.id}" ${q.id===validRenderQuality(p.renderQuality)?"selected":""}>${q.name}</option>`).join("")}</select></label>`,
              `<label class="setting"><span>Frame rate<small>${frameNote(p)}</small></span><select id="frame-rate" aria-label="Frame rate">${FRAME_RATES.map(([id, name]) => `<option value="${id}" ${id === validFrameRate(p.frameRate) ? "selected" : ""}>${name}</option>`).join("")}</select></label>`,
              toggle("toggle-voxel-characters", "Voxel characters", "Build Shane, Natalie, Skyla and the visitors from voxels instead of the original sprites", p.voxelCharacters)) +
            heading("Mood") + group(toggle("toggle-glow", "Glow", "Bloom on lanterns, windows and ripe pumpkins", p.glow),
              toggle("toggle-mist", "Drifting mist", "A thin mist that rolls across the farm, clears and comes back", p.mist),
              toggle("toggle-lake", "Lake and twinkling lights", "Ripples on the far lake, flickering village lamps and twinkling stars", p.lakeLights),
              toggle("toggle-shadows", "Moonlit shadows", "Turn off on slower phones", p.shadows)) +
            heading("View") + group(`<label class="setting"><span>Motion<small>Reduced keeps camera moves, water, mist and moths gentler. Match device follows your phone's setting.</small></span><select id="reduce-motion" aria-label="Motion">${MOTION_CHOICES.map(([id, name]) => `<option value="${id}" ${id === validMotion(p.reduceMotion) ? "selected" : ""}>${name}</option>`).join("")}</select></label>`,
              `<div class="setting"><span>Camera framing<small>See more of the scene. Pinch or scroll to inspect.</small></span><button class="button" id="fit-view">Fit view</button></div>`),
          play: () => heading("The farm") + group(toggle("toggle-pause", "Tea break", "Pause the farm. Nothing grows and nobody visits.", !!s.paused),
              `<div class="setting"><span>Introduction<small>Shane and Natalie explain the patch again</small></span><button class="button" id="watch-intro">Watch again</button></div>`) +
            heading("On the big screen") + group(tvToggle(p), sizeSelect(p),
              `<div class="setting"><span>Play on your TV<small>DeX by cable or wirelessly, or Smart View to an LG's Screen Share, and what the TV is getting</small></span><button class="button gold" id="open-cast">Play on your TV</button></div>`) + heading("Controls") + CONTROLS,
          save: () => `<h3 class="section" id="save-section">Your farm’s save</h3><p class="small">The farm saves itself on this device as you play. To take it to a new version of the game or another device, save it to a file, then load that file there. Files from older versions always load.</p>
          <article class="save-card"><p class="save-kicker">This farm</p><h4>${farmLine(here)}</h4><p>Last saved to a file: <b>${ago(p.lastExport)}</b></p><div class="save-actions"><button class="button gold" id="save-file">Save to a file</button>${ui.files.canShare() ? '<button class="button" id="share-save">Share…</button>' : ""}<button class="button" id="load-file">Load a save file</button></div></article>` +
          preview + (fileError ? `<p class="error">${fileError}</p>` : "") +
          (kept ? `<div class="setting"><span>Undo the last load<small>Go back to the farm you had before it: ${farmLine(kept.summary)}${kept.at ? `, replaced ${when(kept.at)}` : ""}</small></span><button class="button" id="undo-load">Go back</button></div>` : "") +
          `<details class="text-backup"><summary>Backup as text</summary><p class="small">Copy the save as text to keep in a note, or paste one (or a whole save file’s text) to load it.</p>
          <div class="backup"><button class="button" id="copy-backup">Copy a backup</button></div>
          <label class="restore"><span class="sr">Paste a backup</span><textarea id="restore-text" rows="3" placeholder="Paste a backup here"></textarea></label>
          <div class="backup"><button class="button" id="restore-backup" disabled>Check this backup</button></div>${restoreError ? `<p class="error">${restoreError}</p>` : ""}</details>
          <div class="setting"><span>Start a new patch<small>Starts again from the beginning. The farm you have now is kept, so Undo the last load can bring it back.</small></span><button class="button danger" id="reset">${confirmReset ? "Tap again to reset" : "Reset"}</button></div>
          `
        };
        return segmented("settings-page", "Settings pages", PAGES, page) + pages[page]();
      },
      bind(body) {
        const p = ui.prefs, s = ui.state, flip = (key, after) => () => { p[key] = !p[key]; after?.(p[key]); ui.savePrefs(); ui.draw(); };
        // Only the page in view is there to bind; anything else is a control nobody can press.
        const on = (id, event, act) => { const it = body.querySelector(id); if (it) it[event] = act; };
        body.querySelectorAll("[data-settings-page]").forEach((b) => (b.onclick = () => { page = b.dataset.settingsPage; if (page !== "sound") ui.narration.stop(); ui.draw(); body.scrollTop = 0; }));
        if (page === "play") bindTv(body);
        on("#open-cast", "onclick", () => ui.openSheet("cast"));
        on("#toggle-music", "onclick", flip("music", () => ui.audio.sync()));
        on("#toggle-shuffle", "onclick", () => { ui.audio.setShuffle(p.musicShuffle === false); ui.savePrefs(); ui.draw(); });
        on("#next-song", "onclick", () => { ui.audio.nextTrack(); ui.savePrefs(); ui.draw(); });
        on("#music-track", "onchange", (e) => { ui.audio.setTrack(e.target.value); ui.savePrefs(); ui.draw(); });
        on("#music-volume", "oninput", (e) => { ui.audio.setVolume(+e.target.value); ui.savePrefs(); });
        on("#toggle-sound", "onclick", flip("sound"));
        on("#toggle-voice", "onclick", () => { ui.narration.setEnabled(!p.voiceEnabled); ui.savePrefs(); ui.draw(); });
        on("#voice-volume", "oninput", (e) => { ui.narration.setVolume(+e.target.value); ui.savePrefs(); });
        on("#preview-voice", "onclick", () => { if (ui.narration.playing || ui.narration.current?.status === "loading") ui.narration.stop(); else ui.previewVoice().then(() => ui.draw()); ui.draw(); });
        on("#toggle-pause", "onclick", () => { s.paused = !s.paused; ui.notice(s.paused ? "Tea break. The farm will wait for you." : "Back to work!"); ui.draw(); });
        on("#render-quality", "onchange", e => { p.renderQuality = ui.scene.setRenderQuality(e.target.value); ui.savePrefs(); ui.draw(); });
        on("#frame-rate", "onchange", e => { p.frameRate = validFrameRate(e.target.value); ui.scene.setFramePacing({ mode: p.frameRate, tv: !!p.tvMode }); ui.savePrefs(); ui.draw(); });
        on("#toggle-glow", "onclick", flip("glow", (on) => ui.scene.setBloom(on)));
        const ambience = () => ui.scene.setAmbience({ mist: p.mist, lake: p.lakeLights });
        on("#toggle-mist", "onclick", flip("mist", ambience));
        on("#toggle-lake", "onclick", flip("lakeLights", ambience));
        on("#fit-view", "onclick", () => { ui.scene.fitView(); ui.closeSheet(); });
        on("#watch-intro", "onclick", () => { ui.closeSheet(); ui.intro.play(); });
        on("#toggle-shadows", "onclick", flip("shadows", (on) => ui.scene.setShadows(on)));
        on("#reduce-motion", "onchange", e => { p.reduceMotion = validMotion(e.target.value); ui.savePrefs(); ui.draw(); });
        on("#toggle-voxel-characters", "onclick", flip("voxelCharacters", (on) => ui.scene.setVoxelCharacters(on)));
        // Save files (ui/save-files.js).
        const said = { saved: "Saved. Load that file into any version of the game, on any device.", downloaded: "Saved to your downloads. Load that file into any version of the game, on any device.", shared: "Save file shared." };
        on("#save-file", "onclick", async () => { const how = await ui.files.saveToFile(); if (said[how]) ui.notice(said[how]); else if (how === "failed") ui.notice("The file couldn't be saved here. Try Share, or Backup as text."); ui.draw(); });
        body.querySelector("#share-save")?.addEventListener("click", async () => { const how = await ui.files.share(); if (said[how]) ui.notice(said[how]); else if (how === "failed") ui.notice("Sharing didn't work here. Try Save to a file."); ui.draw(); });
        on("#load-file", "onclick", async () => { const got = await ui.files.pick(); if (!got) return; if (got.ok) { pending = got; fileError = ""; } else { pending = null; fileError = got.reason; } ui.draw(); body.querySelector("#confirm-load")?.focus({ preventScroll: true }); });
        body.querySelector("#confirm-load")?.addEventListener("click", () => { if (!ui.files.load(pending)) { fileError = "There wasn’t room on this device to load that farm."; pending = null; ui.draw(); } });
        body.querySelector("#cancel-load")?.addEventListener("click", () => { pending = null; ui.draw(); });
        body.querySelector("#undo-load")?.addEventListener("click", () => { if (!ui.files.undo()) ui.notice("That farm couldn't be brought back."); });
        on("#copy-backup", "onclick", async () => {
          const text = ui.files.text();
          try { await navigator.clipboard.writeText(text); ui.notice("Backup copied. Keep it somewhere safe."); }
          catch { restoreText = text; ui.draw(); body.querySelector("#restore-text")?.select(); ui.notice("Copy the backup from the box below."); }
        });
        // The pasted text lives outside the sheet's HTML, so typing never redraws it.
        const area = body.querySelector("#restore-text"), restoreButton = body.querySelector("#restore-backup");
        if (area) {
          area.value = restoreText; restoreButton.disabled = !restoreText.trim();
          area.oninput = () => { restoreText = area.value; restoreButton.disabled = !restoreText.trim(); };
        }
        // A pasted backup shows the same card as a file before it loads.
        on("#restore-backup", "onclick", () => {
          const got = readSaveFile(restoreText);
          if (got.ok) { pending = got; restoreError = ""; } else { pending = null; restoreError = "That doesn’t look like a backup from this game."; }
          ui.draw(); body.querySelector("#save-section")?.scrollIntoView({ block: "start", behavior: "smooth" });
        });
        on("#reset", "onclick", () => { if (!confirmReset) { confirmReset = true; ui.draw(); return; } ui.files.load({ ok: true, state: M.freshState() }); });
      },
    },
  };
}
