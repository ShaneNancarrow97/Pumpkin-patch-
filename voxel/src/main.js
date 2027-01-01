import { installLevelRewardArt, levelBadgeMarkup } from "./ui/level-reward-icons.js";
import { createIdleBreak } from './ui/idle-break.js';
import { normaliseVillageGraphics, VILLAGE_GRAPHICS_OPTIONS } from './village-graphics.js';
import villageShortcutURL from "../assets/village-shortcut/village.webp";
import { installHomeCategoryArt } from "./ui/home-category-icons.js";
import grassTileURL from '../assets/terrain/grass-tile.webp';
import { installGrassDetailTexture } from './grass-detail.js';
import { atVillageGateway, villageGateway } from './content/village-gateway.js';
import { createLifeActivity } from './life-activity.js';
import { mountBoostDial, renderBoostDial } from './ui/farm-work-ui.js';
import { createPlayControls } from './ui/play-controls.js';
import { homeLifeSheet, createHomeJourney } from './ui/home-life-sheet.js';
import { waterPlot, wateringStatus } from './rules/hands-on.js';
import { showFirstCooking } from "./ui/cooking-reveal.js";
import { installPremiumIcons, premiumIcon } from "./ui/premium-icons.js";
import * as THREE from "three";
import "./mountain-assets.js";
import "./owners/owner-assets.js";
import { createMenuMemory } from "./ui/menu-memory.js";
import { createStockPopover } from "./ui/stock-popover.js";
import { markPurchaseSurfaces } from "./ui/purchase-surfaces.js";
import * as M from "./model.js";
import { createScene } from "./scene.js";
import { pumpkinTemplate } from "./pumpkins.js";
import { createLevelCelebration } from "./ui/level-celebration.js";
import { createAudio, MUSIC_TRACKS } from "./ui/audio.js";
import { prefersReducedMotion, validMotion } from "./motion-preference.js";
import { validFrameRate } from "./frame-pacing.js";
import { createNarration } from "./ui/narration.js";
import { VOICE_CLIPS } from "./ui/voice-clips.js";
import { createMazeRideUI } from "./ui/maze-ride-ui.js";
import { createMazeAudio } from "./ui/maze-audio.js";
import { createHayrideAudio } from "./ui/hayride-audio.js";
import { createCarvingAudio } from "./ui/carving-audio.js";
import { createHayrideRideUI } from "./ui/hayride-ride-ui.js";
import { createHayrideNight } from "./ui/hayride-night.js";
import { openRide } from "./ride/ride-assets.js";
import { buildMazeRideConfig } from "./rules/maze-ride.js";
import { farmSheets } from "./ui/farm-sheets.js";
import { homeSheets } from "./ui/home-sheets.js";
import { collectionSheets } from "./ui/collection-sheets.js";
import { customerCareSheet } from "./ui/customer-care-sheet.js";
import { createGuestCard } from "./ui/guest-card.js";
import { createChatCard } from "./ui/chat-card.js";
import { createUpgradeMenu } from "./ui/upgrade-menu.js";
import { createFarmGuide } from "./ui/farm-guide.js";
import { guideSpot } from "./guide-steps.js";
import { createLetterPage } from "./ui/letter-page.js";
import { createTravelVeil } from "./ui/travel-veil.js";
import { createAwayNote, awayFrom, awayNews } from "./ui/away-note.js";
import { festivalMeadowSheet } from "./ui/festival-meadow-sheet.js";
import { estateSheet } from "./ui/estate-sheet.js";
import { createEstateControls } from "./ui/estate-controls.js";
import { moreSheet } from "./ui/more-sheet.js";
import { hollowSheets, createHollowContext } from "./ui/hollow-sheet.js";
import { hayrideSheets, createHayrideContext } from "./ui/hayride-sheet.js";
import { cookingSheets } from "./ui/cooking-sheet.js";
import { contractsSheet } from "./ui/contracts-sheet.js";
import { carvingStandSheet } from "./ui/carving-stand-sheet.js";
import { fishingSheet } from "./ui/fishing-sheet.js";
import { createFishingOverlay } from "./ui/fishing-overlay.js";
import { createFoyerControls } from "./ui/foyer-controls.js";
import { settingsSheet } from "./ui/settings-sheet.js";
import { createTvMode, TV_SIZES } from "./ui/tv-mode.js";
import { createSaveFiles } from "./ui/save-files.js";
import { createPadPlacement } from "./ui/pad-placement.js";
import { createPadArrange } from "./ui/pad-arrange.js";
import { createIntro } from "./ui/intro.js";
import { money, $ } from "./ui/kit.js";
import { PLOTS } from "./world.js";
import { leaveHouse } from "./play-ways.js";
import { createPlaceVeil } from "./ui/place-veil.js";
import { createCarvingUI } from "./ui/carving-ui.js";
import { createVillageGame } from "./village-game.js";
import { villageSpritePortrait } from "./village-sprite-actors.js";
import { createDeferredFarmNews } from "./ui/deferred-farm-news.js";

const SAVE_KEY = "pumpkin-patch-voxel-reference-v1";

// Saves are separate from the main game's, so trying this never touches real
// progress. Older voxel saves are brought up to date by restoreState().
function load() {
  try { return M.restoreState(JSON.parse(localStorage.getItem(SAVE_KEY) || "null")); } catch { return M.freshState(); }
}
let state = load();
mountBoostDial($("boost"));
let playControls, homeJourney, lifeActivity, villageGame;
let villageGateArmed = true;
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(M.saveData(state))); } catch {} };
setInterval(save, 5000);
document.addEventListener("visibilitychange", () => document.hidden && save());

const prefs = (() => {
  // Mist and the moving lake start off for anyone who has asked for less motion.
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const base = { renderQuality: "auto", detailVersion: 1, frameRate: "auto", glow: true, shadows: true, voxelCharacters: false, music: true, musicVolume: 0.32, musicTrack: "lantern", musicShuffle: true, sound: false, voiceEnabled: true, voiceVolume: .85, mist: !still, lakeLights: !still, mazeSound: true, mazeVolume: .45 };
  try {
    const kept = { ...base, ...JSON.parse(localStorage.getItem(SAVE_KEY + "-prefs") || "{}") };
    // Sharp was the only default before Automatic: move it on once, then respect any choice.
    if (kept.detailVersion !== 1) { if (kept.renderQuality === "sharp") kept.renderQuality = "auto"; kept.detailVersion = 1; }
    return kept;
  } catch { return base; }
})();
const savePrefs = () => { try { localStorage.setItem(SAVE_KEY + "-prefs", JSON.stringify(prefs)); } catch {} };
Object.assign(prefs, normaliseVillageGraphics(prefs));
// An explicit QA/browser URL selects the initial renderer; later menu changes win.
const initialVillageRenderer = new URLSearchParams(location.search).get("villageRenderer");
if (VILLAGE_GRAPHICS_OPTIONS.villageRenderer.some(option => option.id === initialVillageRenderer)) prefs.villageRenderer = initialVillageRenderer;
// TV mode (ui/tv-mode.js): a phone mirrored to a TV and played with a controller.
// TV mode also lightens the picture and paces the frames for a cast (scene.js, frame-pacing.js).
const tv = createTvMode({ prefs, savePrefs, notice: (text) => notice(text), onChange: (on) => { try { scene.setTvProfile(on); scene.setFramePacing({ mode: prefs.frameRate, tv: on }); } catch { /* the scene isn't made yet; it takes TV mode as it starts */ } } });
const audio = createAudio(prefs), mazeAudio = createMazeAudio(prefs), hayrideAudio = createHayrideAudio(prefs), carvingAudio = createCarvingAudio(prefs);
const narration = createNarration({ prefs, clips: VOICE_CLIPS, duck: (on) => audio.setNarrationActive(on) });
const mazeUI = createMazeRideUI({ prefs, savePrefs,
  onStart: startMazeRide, onPause: pauseMazeRide, onExit: exitMazeRide, onReplay: replayMazeRide,
  onSound: on => mazeAudio.setMuted(!on), onVolume: value => mazeAudio.setVolume(value),
  onGentle: on => { mazeAudio.setGentle(on); scene.setMazeOptions({ gentle: on }); },
  onFullscreen: () => $("fullscreen").click(),
});
// The owners' own hayride (ui/hayride-night.js) is a house of its own, laid over the farm. The wagon it had before runs
// through the farm's scene instead (hayride-view.js), and still goes for a phone or a browser that cannot draw the new one.
const oldWagon = createHayrideRideUI({ prefs, savePrefs,
  onStart: startHayrideRide, onPause: pauseHayrideRide, onExit: exitHayrideRide, onReplay: replayHayrideRide,
  onSound: on => hayrideAudio.setMuted(!on),
  onGentle: on => { hayrideAudio.setGentle(on); scene.setHayrideOptions({ gentle: on }); },
  onLightning: on => scene.setHayrideOptions({ lightning: on }),
  onFullscreen: () => $("fullscreen").click(),
  onLook: (x, y) => scene.setHayrideLook(x, y),
});
const hayrideNight = createHayrideNight({ prefs, savePrefs, state: () => state, who: () => (scene.player?.enabled ? farmOwner() : null), packs: openRide,
  leave: exitHayrideRide, shop: tab => { exitHayrideRide(); openHayrideSheet(tab); }, other: openOldWagon,
});
const hayrideUI = { get active() { return hayrideNight.active || oldWagon.active; } };

// Shane and Natalie's own words from the main game.
const PEOPLE = { natalie: ["Natalie", "Co-owner & pumpkin whisperer"], shane: ["Shane", "Co-owner & chief pumpkin lifter"] };
const BANTER = {
  natalie: ["Our very own pumpkin patch. Just us, a few seeds, and a suspicious amount of ambition.", "It’s called an autumn outfit, Shane. Now help me plant something.", "We cannot keep every pumpkin. We’re running a shop, not an orange adoption centre.", "The shop smells like autumn and good decisions. Mostly autumn.", "That was almost as sweet as our pumpkins. Almost.", "Imagine fairy lights all the way down the path. And a hot chocolate stand…", "Look at what we made together. I think we’re getting the hang of this.", "She checks every pumpkin. Mostly by sitting beside it and looking important."],
  shane: ["I brought the spade. You brought the vision. And about twelve layers, apparently.", "Do we name the pumpkins? Because this one is definitely a Kevin.", "Hear me out: a loyalty card. Buy nine pumpkins, receive a slightly larger pumpkin.", "Nothing beats a full harvest. Except you. You’re pretty great.", "A little dirt on your boots, a little money in the till. That’s a good day.", "One empire at a time, Nat. First pumpkins. Then world domination.", "Skyla rang the bell. That either means a sale or she wants her dinner."],
};
const VISITOR_LINES = ["Lovely glow!", "Perfect for tonight.", "Freshly picked!", "Spooky choice!", "Taking this home!"];
let banterIndex = { natalie: 0, shane: 0 };
let spoilageNoticeAt = -Infinity;

let memoryChimeAt = -1e9;

installGrassDetailTexture(grassTileURL);
installHomeCategoryArt();
installLevelRewardArt();
const villageShortcut=document.querySelector('#dock [data-tab="village"] svg');
if(villageShortcut){const image=document.createElement("img");image.src=villageShortcutURL;image.alt="";image.className="village-shortcut-art";villageShortcut.replaceWith(image);document.documentElement.style.setProperty("--menu-village",`url("${villageShortcutURL}")`);}
const scene = createScene($("world"), state, {
  onTick(dt) {
    idleBreak.tick();
    const handsOn = !!scene.player?.enabled;
    if (handsOn && !state.handsOn && state.upgrades.auto) notice("Helping hands are resting while you're in charge.");
    state.handsOn = handsOn;
    if (!state.paused) for (const e of M.update(state, dt, { villageAway: !!villageGame?.active })) handle(e);
    if (!scene.place && scene.player.enabled && !villageGame?.active) {
      const atGate = atVillageGateway(scene.player.state().position, state);
      if (!atGate) villageGateArmed = true;
      if (atGate && villageGateArmed && !state.paused && !openTab && !intro.active && !celebration.active && M.patchLevel(state).level >= M.VILLAGE_LEVEL && !letterPage.isOpen) { villageGateArmed = false; goToVillage(); }
    }
    if (villageGame?.active) { villageGame.tick(dt); return; }
    if (!state.paused && !scene.place && scene.player.enabled) {
      const pos = scene.player.state().position;
      for (const page of M.storyObjectsHere(state, "farm")) if (Math.hypot(page.x-pos.x,page.z-pos.z)<1.8) collectVillagePage(page.id);
    }
    lifeActivity?.tick(dt);
    carvingUI?.tick(dt);
    render();
  },
  onVillagePick: what => villageGame?.pick(what),
  villageBlocked: () => !!villageGame?.blocked,
  villageEditing: () => !!villageGame?.decorating,
  // The lamps on the road to Mothlight wait until the letter is put away, and ring softly as they light.
  farmCovered: () => !!letterPage?.isOpen || !!openTab, onRoadLamp: (i, n) => audio.tone(i === n - 1 ? 1320 : 620 + i * 90),
  villageGesture: () => villageGame?.gesture,
  villageReducedMotion: () => prefersReducedMotion(prefs),
  villageAtmosphereBudget: () => tv.on ? "tv" : "full",
  selectedPiece: () => home.tools.selected,
  canDragPiece: () => !!home.tools.selected,
  // While arranging, pressing another piece and moving picks that one up instead.
  grabPiece: instance => { if (state.paused || !state.house.placed.some((p) => p.instance === instance)) return false; home.tools.select(instance); return home.tools.selected === instance; },
  onPieceDragStart: point => home.tools.beginDrag(point),
  onPieceDragMove: point => home.tools.dragTo(point),
  onPieceDragEnd: cancelled => home.tools.endDrag(cancelled),
  onWay: way => passThrough(way),
  // The carving bench (carving-view.js): each job the tools finish goes to the rules.
  carving: {
    onLid: () => { const ok = M.cutLid(state); if (ok) { save(); carvingUI?.render(); } return ok; },
    onScooped: () => {
      const r = M.finishScoop(state); if (!r) return r;
      carvingUI?.scooped(r); notice(r.pantry ? `A bowl of seeds: ${r.pantry} to the pantry${r.sold ? `, ${r.sold} sold for ${money(r.coins)}` : ""}.` : `A bowl of seeds, sold at the market for ${money(r.coins)}. A kitchen would keep them.`);
      save(); render(); carvingUI?.render(); return r;
    },
    onCut: id => { const ok = M.cutPiece(state, id); if (ok) { save(); carvingUI?.render(); } return ok; },
    onEtch: id => { const ok = M.etchPiece(state, id); if (ok) { playFeel("done"); save(); carvingUI?.render(); } return ok; },
    onFree: poly => { const ok = M.addFreePiece(state, poly); if (ok) { save(); carvingUI?.render(); } return ok; },
    onFreeMiss: (why) => { if (performance.now() < freeHintAt) return; freeHintAt = performance.now() + 4000; notice(why === "open" ? "Bring the knife back to where you started to close the shape." : "That shape is too small to cut. Draw it a little bigger."); },
    onRevealed: () => carvingUI?.revealed(),
    onTool: () => carvingUI?.tool(),
    onProgress: status => carvingUI?.progress(status),
    sound: (name, ...args) => carvingAudio[name]?.(...args),
    feel: name => playFeel(name),
  },
  onMazeCue: cue => mazeAudio.cue(cue),
  onMazeState: status => mazeUI.update(status),
  onMazeComplete: status => { mazeAudio.pause(true); mazeUI.update(status); },
  onHayrideCue: cue => { hayrideAudio.cue(cue); rideRumble(cue); },
  onHayrideState: status => oldWagon.update(status),
  onHayrideComplete: status => { hayrideAudio.pause(true); oldWagon.update(status); },
  canRotatePiece: () => !!home.tools.selected && M.footprint(state.house.placed.find((p) => p.instance === home.tools.selected)?.id ?? "f01").layer !== "wall",
  foyerEditing: () => foyerTools.active || openTab === "foyer",
  estateEditing: () => estateTools.active,
  foyerWallEditing: () => M.FOYER_DECOR_BY_ID[foyerTools.placement?.id]?.layer === "wall",
  // Dragging and two-finger turning of the selected foyer piece, as in the house.
  estateGesture: { pose: () => estateTools.placement, begin: () => estateTools.beginGesture(), drag: (x, z) => estateTools.dragTo(x, z), turn: degrees => estateTools.turn(degrees), end: cancelled => estateTools.endGesture(cancelled) },
  foyerGesture: { pose: () => foyerTools.placement, begin: () => foyerTools.beginGesture(), drag: (x, z) => foyerTools.dragTo(x, z), turn: degrees => foyerTools.turn(degrees), end: cancelled => foyerTools.endGesture(cancelled) },
  onRotatePiece: (degrees) => home.tools.rotate(degrees, false),
  onRotateEnd: cancelled => home.tools.finishRotation(cancelled),
  // A chat marker over a group in the meadow (scene.js syncChats).
  onChat(spot) { guestCard.clear(); chatCard.open(spot); },
  onPick(what) {
    if (what.type === 'village') {
      if (playControls?.active && scene.player.enabled) scene.player.walkTo({...villageGateway(state).approach,near:.35,then:goToVillage});
      else goToVillage();
      return;
    }
    if (what.type === "village-page") { if(!state.paused)collectVillagePage(what.id); return; }
    // Playing: a tap on a plot, a piece of furniture, or a garden bed or bench
    // walks the owner over and does it there.
    if (playControls?.active && !home.tools.selected && !openTab && ["plot", "piece", "estate-decor"].includes(what.type)) {
      const match = (t) => what.type === "plot" ? t?.type === "plot" && t.index === what.index : !!t && t.instance === what.instance;
      if (match(scene.player.state().target)) { interactAsPlayer(); return; }
      const goal = scene.player.targets().find(match);
      if (goal && scene.player.walkTo({ x: goal.x, z: goal.z, near: what.type === "plot" ? 1.1 : 1.8, reach: goal.reach, then: () => { if (match(scene.player.state().target)) interactAsPlayer(); } })) playFeel("select");
      else if (!goal && what.type !== "estate-decor") notice("Walk a little closer to that, then press the action button.");
      return;
    }
    if (what.type === "visitor" || what.type === "customer") {
      if (estateTools.active || foyerTools.active || home.tools.selected) return;
      // A guest chatting in the meadow opens what their group is saying.
      const chat = what.type === "visitor" && state.visitors.find((v) => v.id === what.id)?.social;
      if (chat && !chat.gone && chat.phase !== "leaving") { guestCard.clear(); chatCard.open(chat.spot); }
      else { chatCard.clear(); guestCard.open(what.id, what.type === "customer"); }
    }
    else if (what.type === "plot") tapPlot(what.index);
    else if (what.type === "pumpkin") boost();
    else if (what.type === "barn") $("open-stock").click();
    else if (what.type === "seeds") { sheets.shop.setTab("seeds"); openSheet("shop"); }
    else if (what.type === "shop") { if (state.shop.unlocked) enterShop(); sheets.shop.setTab("shop"); openSheet("shop"); }
    else if (what.type === "food-truck") openCookingSheet("recipes", "truck");
    else if (what.type === "food-display") openCookingSheet("food");
    else if (what.type === "meadow-land" || what.type === "cocoa-stand") { sheets.festival.setTab(what.type === "cocoa-stand" ? "cocoa" : "estate"); openSheet("festival"); }
    else if (what.type === "home") openHome();
    else if (what.type === "estate-house") { if (!estateTools.active) { enterRoom(state.house.activeRoom); closeSheet(); } else notice("Keep the house and its entrance clear. Tap an open part of the garden."); }
    else if (what.type === "estate-exit") { if (!estateTools.active) { leavePlace(); closeSheet(); } else notice("The entrance path stays clear for coming and going."); }
    else if (what.type === "estate-decor") {
      // A crop bed is tended and the carving bench opens with a tap; other
      // pieces (and beds while moving pieces) are picked up to move.
      const def = M.ESTATE_DECOR_BY_ID[state.estate.placed.find((p) => p.instance === what.instance)?.id];
      if (!estateTools.active && def?.crop) tendGardenBed(what.instance);
      else if (!estateTools.active && def?.carving) openCarving();
      else if (!estateTools.active && def?.lake) openSheet("fishing");
      else estateTools.select(what.instance);
    }
    else if (what.type === "estate-ground") { if (estateTools.active) estateTools.placeAt(what.point.x, what.point.z); }
    else if (what.type === "hollow-door") { closeSheet(); if (M.hollowReady(state)) enterFoyer(); else hollowContext.open(); }
    else if (what.type === "hollow-house") { closeSheet(); hollowContext.open(); }
    else if (what.type === "hayride" || what.type === "hayride-station") { closeSheet(); hollowContext.close(); hayrideContext.close(); hayrideContext.open(); }
    else if (what.type === "foyer-exit") { if (!foyerTools.active) leavePlace(); }
    else if (what.type === "maze-door") { if (!foyerTools.active) openMazeRide(); }
    else if (what.type === "mortimer") { if (!foyerTools.active) scene.speakMortimer(); }
    else if (what.type === "foyer-decor") foyerTools.select(what.instance);
    else if (["foyer-ground", "foyer-wall"].includes(what.type)) { if (foyerTools.active) foyerTools.placeAt(what.point.x, what.point.z, what.wall, what.point.y); }
    else if (what.type === "carving-stand") { closeSheet(); openSheet("carvingStand"); }
    else if (what.type === "talk") talk(what.who);
    else if (what.type === "piece") { if (!home.tools.tapPiece(what.instance, what.point)) home.tools.select(what.instance); }
    else if (what.type === "go") goTo(what.to);
    else if (what.type === "floor" || what.type === "wall") { if (home.tools.selected) home.tools.tapCell(scene.cellAt(what.point, what.type, what.wall, home.tools.snap)); }
  },
});

// Resume only the ride that this automatic break stopped, never a manual pause.
let idleRide = null;
const idleBreak = createIdleBreak({ state: () => state, inUse: () => hayrideNight.riding,
  onPause() {
    idleRide = scene.place?.kind === 'maze' && !scene.mazeStatus.paused && !scene.mazeStatus.completed ? 'maze' : scene.place?.kind === 'hayride' && !scene.hayrideRideStatus.paused && !scene.hayrideRideStatus.completed ? 'hayride' : null;
    if (idleRide === 'maze') pauseMazeRide(true);
    if (idleRide === 'hayride') pauseHayrideRide(true);
    save();
  },
  onResume() {
    if (idleRide === scene.place?.kind) {
      if (idleRide === 'maze') pauseMazeRide(false);
      if (idleRide === 'hayride') pauseHayrideRide(false);
    }
    idleRide = null; save(); notice("Welcome back! Tea's finished, back to the patch.");
  },
});

// What the rules report, turned into sights and sounds.
function handle(e) {
  if(e.type==='fountain-burst'){scene.fountainBurst(e.index,e.variety);audio.tone(1047);save();return;}
  if (villageGame?.onEvent(e)) { save(); if (villageGame.active) scene.villageView.sync(); }
  if (e.type === "stock-discarded" && state.time - spoilageNoticeAt >= 60) {
    spoilageNoticeAt = state.time;
    whisper("Spoiled pumpkins were discarded. Check stock for fading batches.", "warn");
  }
  if (e.type === "cooking-started") showFirstCooking(state,e.recipe,e.station,save);
  if (e.type === "visitor-event") whisper(`${e.event === "vip" ? "The midnight court" : "Harvest rush"}: ${e.count} guests on their way`, "guest");
  if (e.type === "vip-arrived") whisper("Baron Brassbolt has arrived, purse bulging", "guest");
  if (e.type === "hollow-restored") { farmNews("Restoration complete. The Hollow House is ready to open.", "hollow-restored"); save(); audio.tone(880); }
  if (e.type === "recipe-discovered") { farmNews(`Recipe discovered: ${M.RECIPE_BY_ID[e.recipe]?.name ?? "a new dish"}.`, `recipe:${e.recipe}`); save(); audio.tone(880); }
  if (e.type === "homecoming-unlocked") {
    const bond = M.HOME_BONDS.find(b => b.id === e.id);
    if (bond) {
      farmNews(`${bond.name}: matching knit & beanie colours unlocked. Find them in Outfits.`, `homecoming:${e.id}`);
      save();
    }
  }
  if (e.type === "ingredient-delivery") { whisper("Ingredients delivered to the pantry", "kitchen"); save(); audio.tone(660); }
  if (e.type === "cooking-complete") { whisper("A fresh batch is ready", "kitchen"); save(); }
  if (e.type === "carving-sold") { scene.sale(e.fee, "carving"); audio.tone(760); if (state.carvingStand.carved === 1) whisper(`Your first guest lantern: ${M.STAND_DESIGN_BY_ID[e.design].name} for ${money(e.fee)}`, "coin"); }
  if (e.type === "sale") {
    scene.sale(e.amount, e.route);
    audio.tone(700);
    if (e.route === "stall") scene.say(VISITOR_LINES[e.visitor % VISITOR_LINES.length]);
  }
  if (e.type === "order") {
    const o = e.order;
    whisper(`New contract: ${M.orderFrom(o)} wants ${o.count} ${M.VARIETIES[o.variety].name} · ${money(o.pay)}`, "coin");
    if (state.orders.serial === 1) say("shane", `${M.orderFrom(o)} has sent an order up! Find it under Contracts, in the stock menu at the top or in Manage, and send the pumpkins before the time runs out. They pay better than the stall.`);
  }
  if (e.type === "order-missed") whisper(`${M.orderFrom(e.order)}’s contract ran out of time`, "warn");
  if (e.type === "wanted") {
    const name = M.VARIETIES[e.variety].name, more = Math.round(M.WANTED.bonus * 100);
    farmNews(`Wanted now: ${name} pumpkins · up to ${more}% more for ${Math.round(M.WANTED.seconds / 60)} minutes`);
    if (state.wanted.serial === 1) say("natalie", `The village has gone mad for ${name} pumpkins! Keep some in the barn and they’ll pay up to ${more}% more for them.`);
  }
  if (e.type === "chat-line") scene.chatLine(e);
  if (e.type === "missed" && e.reason !== "shop") scene.say(e.reason === "budget" ? "A smaller pumpkin next time." : "Back after harvest!");
  if (e.type === "harvest") { scene.harvested(e.plot, e.count); scene.sendTo(e.plot, e.owner); }
  if (e.type === "plant") scene.sendTo(e.plot, e.owner);
  if (e.type === "water") { scene.sendTo(e.plot, e.owner); const p = PLOTS[e.plot]; if (p) scene.actionBurst("water", p.x, p.z); }
  if (e.type === "memory") {
    const m = M.MEMORIES.find((x) => x.id === e.id);
    farmNews("New scrapbook memory: " + m.title, `memory:${e.id}`);
    // An older save can meet several new memories at once: chime only once.
    if (performance.now() - memoryChimeAt > 800) { audio.tone(880); memoryChimeAt = performance.now(); }
    if (e.id === "first") say("shane", "Five pumpkins in! Told you this spade was a solid investment.");
    if (e.id === "moon") say("natalie", "Our first Moonlight plot! Its next pumpkins will glow pale and pretty, and sell for £24 each.");
    if (e.id === "empire") say("shane", "A thousand coins. From a handful of seeds. Look at what we made together.");
  }
}

function pickPlot(i) {
  const n = M.harvest(state, i);
  if (!n) { if(state.plots[i]?.fountain && state.plots[i]?.phase==='ready'){notice('A fountain pumpkin needs 10 free barn spaces for its burst.');return 0;} if (state.plots[i]?.phase === "ready" && M.barnBlocked(state)) notice(state.upgrades.cart ? "Barn full and the market cart is loaded. It sets off again within the minute." : "Barn full. Ripe pumpkins are safe—sell stock, add storage or buy a market cart in Build."); return 0; }
  showManualPick(i, n);
  return n;
}
function showManualPick(i, n) {
  for(const e of M.drainFountainBursts(state))handle(e);
  if (!state.handsOn) scene.sendTo(i, farmOwner());
  scene.harvested(i, n);
  audio.tone(650);
  if (state.harvested === n) say("natalie", "Our first pumpkin! Quick, put it in the shop before Shane gives it a name.");
  const streak = M.rewardHarvestStreak(state);
  if (streak.count >= 2) floatStreak(streak, PLOTS[i]);
  if (streak.bonus) audio.tone(880);
}
const farmOwner = () => scene.player?.state().who ?? "natalie";
// What the streak does for visitors, in plain words: the bonus that actually
// reaches the path, or that the path is as busy as it gets.
function streakBoostText() {
  const boost = Math.round(M.streakPathBoost(state) * 100), held = M.visitorBonus(state) - M.streakPathBoost(state) > 0.005;
  return held ? "path at its busiest" : boost ? `visitors +${boost}%` : "";
}
// One float per burst (Harvest all picks every plot at once): the last pick's words, with any coins from the burst.
let streakBurst = null;
function floatStreak(streak, at) {
  if (!streakBurst) {
    streakBurst = { coins: 0 };
    queueMicrotask(() => { const b = streakBurst; streakBurst = null; scene.float(b.text + (b.coins ? ` · +${money(b.coins)}` : ""), b.at, b.coins ? "coin" : "streak"); });
  }
  Object.assign(streakBurst, { text: [`Streak ×${streak.count}`, streakBoostText()].filter(Boolean).join(" · "), at, coins: streakBurst.coins + streak.bonus });
}
function tapPlot(i) {
  if (state.paused) return notice("Tea break. Turn it off in Settings to get back to work.");
  if (i >= M.openPlots(state)) return notice("Choose Manage, then Farm upgrades, to clear more plots.");
  const p = state.plots[i];
  if (p.phase === "empty" && M.plant(state, i)) { scene.sendTo(i); audio.tone(340); }
  else if (p.phase === "ready") pickPlot(i);
  else if (p.phase === "growing") { boost(); notice(`${M.VARIETIES[p.variety].name} · ${Math.round(p.progress * 100)}% grown`); }
}
function boost() {
  if (state.paused) return;
  const { reward, accepted } = M.tap(state);
  if (!accepted) return;
  scene.tapPumpkin();
  audio.tone(520);
  if (reward) notice("The big pumpkin shook a pumpkin loose. +1 in stock.");
}
function plantOne() {
  const i = M.plantNext(state);
  if (i < 0) return;
  if (!state.handsOn) scene.sendTo(i, farmOwner());
  audio.tone(340); scene.actionBurst("plant", PLOTS[i].x, PLOTS[i].z);
}
// One press picks one trained batch, rather than sweeping every open bed.
function pickSome(candidates = null) {
  const picked = M.pickBatch(state, farmOwner(), candidates);
  for (const p of picked) showManualPick(p.plot, p.count);
  if (!picked.length && !state.paused && (candidates ?? state.plots.map((_, i) => i)).some(i => i < M.openPlots(state) && state.plots[i]?.phase === "ready" && state.plots[i].fountain && !M.fountainHarvestRoom(state, i))) notice("A fountain pumpkin needs 10 free barn spaces for its burst.");
  return picked.length;
}

// Speech: tapping Shane or Natalie, and lines for big moments.
let bubbleTimer, sayTimer;
function talk(who) {
  const lines = BANTER[who], line = lines[banterIndex[who]++ % lines.length], at = scene.actorPosition(who), b = $("bubble");
  b.innerHTML = "<b>" + PEOPLE[who][0] + "</b>" + line;
  b.style.left = at.x + "px"; b.style.top = at.y + "px"; b.hidden = false;
  clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => (b.hidden = true), 2000);
}
function say(who, text) {
  const d = $("dialogue"), url = scene.portrait(state.wardrobe.equipped[who]);
  d.querySelector(".dialogue-portrait").innerHTML = url ? `<img src="${url}" alt="">` : "";
  d.querySelector(".dialogue-name").innerHTML = `${PEOPLE[who][0]} <span>${PEOPLE[who][1]}</span>`;
  d.querySelector(".dialogue-text").textContent = "“" + text + "”";
  d.hidden = false;
  clearTimeout(sayTimer); sayTimer = setTimeout(() => (d.hidden = true), 3200);
}
$("dialogue").onclick = () => ($("dialogue").hidden = true);

let noticeTimer;
// Once a session, when litter first starts keeping guests away: who can help.
let litterHinted = false;
function litterHint() {
  if (litterHinted || state.paused || openTab || intro.active) return;
  const c = M.cleanlinessStatus(state);
  if (c.janitors >= M.CLEANLINESS.janitors || c.penalty < 5) return;
  litterHinted = true;
  notice(c.janitor ? "Litter is putting guests off. Hettie’s twin Hattie can help: Manage, then Visitors & VIPs." : "Litter is putting guests off. Hire Hettie the caretaker in Manage, then Visitors & VIPs, or pick it up in Play.");
}
// Farm news that needs no answer (arrivals, deliveries, a new contract): a
// slim line under the HUD that slips away, three at most, so the farm stays
// in view. notice() is for the replies to what the player just did.
const deferredFarmNews = createDeferredFarmNews();
function farmNews(text, milestone) {
  if (hayrideNight.active) { whisper(text, "farm"); return; }
  if (!villageGame?.active) { notice(text); return; }
  if (milestone) villageGame.onEvent({ type: "farm-milestone", id: milestone, title: text });
  else whisper(text, "farm");
}
function whisper(text, kind = "") {
  if (villageGame?.active || hayrideNight.active) { deferredFarmNews.add(text, kind); return; }
  const box = $("whispers"), line = document.createElement("p");
  line.className = "whisper" + (kind ? " " + kind : ""); line.textContent = text; box.append(line);
  while (box.children.length > 3) box.firstElementChild.remove();
  requestAnimationFrame(() => line.classList.add("show"));
  setTimeout(() => { line.classList.remove("show"); setTimeout(() => line.remove(), 400); }, Math.max(3.2, text.length / 16) * 1000);
}
function notice(text) {
  $("notice").textContent = text; $("notice").classList.add("show");
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => $("notice").classList.remove("show"), Math.max(2, text.length / 18) * 1000);
}

// Walking through a doorway, the garden gate, the hedge arch, the stairs or a
// ladder in play mode (play-ways.js): the world blurs, the next place comes in
// behind the blur, and the owner walks out of the far side. False if refused.
const placeVeil = createPlaceVeil($("world"));
function passThrough(way) {
  if (!way || !scene.player?.enabled || openTab || celebration.active || intro.active || placeVeil.busy) return false;
  if (way.to.startsWith("room:") && !M.roomUnlocked(state, way.to.slice(5))) return false;
  scene.player.hold(way);
  // arrive() always runs: if the place could not change, it only lets go.
  return placeVeil.pass(() => {
    try { if (way.to === "farm") leavePlace(); else if (way.to === "estate") enterEstate(); else enterRoom(way.to.slice(5)); }
    finally { scene.player.arrive(way.arrive); }
  });
}
const wayOut = (test) => scene.player.ways().find(test);

// A garden bed (rules/garden-crops.js): plant it, water it or pick it,
// whichever it needs. Playing, the owner does it with the same gestures as
// at the patch.
function tendGardenBed(instance, playing = false) {
  const act = M.gardenBedAction(state, instance), p = state.estate.placed.find((q) => q.instance === instance);
  if (!act || !p || state.paused) return false;
  const crop = M.gardenCropOf(p.id), at = [p.x, 1.6, p.z];
  if (act.kind === "wait") { const left = Math.ceil(p.crop.remaining); notice(`The ${crop.name} need ${left < 90 ? left + " more seconds" : Math.ceil(left / 60) + " more minutes"}.`); return false; }
  if (playing) scene.player.act(act.kind, .8, { x: p.x, z: p.z });
  let ok = false;
  if (act.kind === "plant") { ok = M.plantGardenBed(state, instance); if (ok) { scene.floatHere("Planted", ...at); chime(330, 494); } }
  else if (act.kind === "water") { ok = M.waterGardenBed(state, instance); if (ok) { scene.floatHere("Watered", ...at); chime(587, 784); } }
  else {
    const r = M.pickGardenBed(state, instance); ok = !!r;
    if (r) {
      scene.floatHere(`+${r.amount} ${crop.name}`, ...at, "coin"); chime(523, 659);
      notice(r.sold ? `${r.pantry ? `${r.pantry} ${crop.name} to the pantry, and ` : ""}${r.sold} sold at the market for ${money(r.coins)}.` : `${r.pantry} ${crop.name} to the pantry.`);
    }
  }
  if (ok) { save(); scene.refreshHouseEstate(); render(); }
  return ok;
}

// The fishing lake (rules/fishing.js, ui/fishing-overlay.js): fish from its
// jetty (playing, the owner walks out to its end first), empty its traps, or
// place it once it's dug.
function startFishing() {
  const lake = M.fishingLake(state);
  if (!lake || state.paused) { openSheet("fishing"); return false; }
  closeSheet();
  if (scene.place?.kind !== "estate") enterEstate();
  if (scene.player.enabled) {
    const spot = scene.player.targets().find((t) => t.type === "fish");
    if (spot && scene.player.state().target?.type !== "fish") return !!scene.player.walkTo({ x: spot.x, z: spot.z, near: .3, reach: spot.reach, then: () => fishingUI?.open() });
  } else scene.focusGarden?.(lake.x, lake.z);
  return fishingUI?.open() ?? false;
}
function emptyLakeTraps() {
  const r = M.emptyTraps(state); if (!r) return false;
  if (!r.catches.length) { notice("Nothing in the traps yet. Give them a little longer."); return false; }
  const counts = new Map(); for (const c of r.catches) counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
  const caught = [...counts].map(([id, n]) => `${n} ${M.FISH_BY_ID[id].name.toLowerCase()}`).join(", ");
  const pantry = Object.entries(r.pantry).map(([id, n]) => `${n} ${M.INGREDIENT_BY_ID[id].name.toLowerCase()}`).join(" and ");
  notice(`From the traps: ${caught}.${pantry ? ` ${pantry} to the pantry.` : ""}${r.coins ? ` ${money(r.coins)} at the market.` : ""}`);
  chime(523, 659); save(); scene.refreshHouseEstate?.(); render(); draw();
  return true;
}
function placeLake() {
  if (scene.place?.kind !== "estate") enterEstate();
  closeSheet(); estateTools.selectForPlacement("fishing-lake");
}

// The carving bench's close-up (carving-view.js, ui/carving-ui.js): opened
// from a bench in the garden, it goes back to wherever it was opened from.
let carvingUI = null, carvingFrom = null, freeHintAt = 0, fishingUI = null;
function openCarving() {
  if (state.paused || carvingUI?.isOpen) return false;
  if (!M.carvingBenches(state)) { notice("Place a carving bench in the garden to carve pumpkins."); return false; }
  carvingFrom = scene.place?.kind ?? null;
  lifeActivity?.cancel(); closeSheet(); guestCard.clear(); home.tools.select(null); estateTools.cancel();
  scene.enter("carving"); document.body.classList.add("carving-open"); carvingUI.open(); renderPlace();
  return true;
}
function closeCarving() {
  if (!carvingUI?.isOpen) return;
  // A pumpkin whose lid isn't cut yet goes back to the barn; an opened one waits on the bench.
  if (state.carving.current && !state.carving.current.lid) M.cancelCarving(state);
  carvingUI.close(); document.body.classList.remove("carving-open");
  if (carvingFrom === "estate") enterEstate(); else if (carvingFrom === "room") enterRoom(state.house.activeRoom); else leavePlace();
  save(); render();
}

// Stepping inside the cottage or the shop, and back out.
let interiorFromEstate = false;
function enterRoom(id) {
  lifeActivity?.cancel();
  if (mazeUI.active) stopMazePresentation(); if (hayrideUI.active) stopHayridePresentation();
  if (!M.roomUnlocked(state, id)) id = "parlour";
  if (scene.place?.kind === "estate") interiorFromEstate = true; else if (scene.place?.kind !== "room") interiorFromEstate = false;
  foyerTools.cancel(); hollowContext.close(); hayrideContext.close(); estateTools.cancel(); guestCard.clear(); home.tools.select(null); state.house.activeRoom = id; scene.enter("room", id); M.recordHomeActivity?.(state,"visit"); save(); renderPlace();
}
function enterEstate() { if (mazeUI.active) stopMazePresentation(); if (hayrideUI.active) stopHayridePresentation(); foyerTools.cancel(); hollowContext.close(); hayrideContext.close(); estateTools.cancel(); guestCard.clear(); home.tools.select(null); scene.enter("estate"); closeSheet(); renderPlace(); }
function enterFoyer() { if (mazeUI.active) stopMazePresentation(); if (hayrideUI.active) stopHayridePresentation(); if (!M.hollowReady(state)) { openHollowSheet(); return false; } foyerTools.cancel(); estateTools.cancel(); hollowContext.close(); hayrideContext.close(); guestCard.clear(); home.tools.select(null); interiorFromEstate = false; scene.enter("foyer"); closeSheet(); renderPlace(); return true; }
// The owner’s walkthrough is a transient camera experience, never a paid visit.
function openMazeRide() {
  if (mazeUI.active) return true;
  if (hayrideUI.active) exitHayrideRide();
  const config = buildMazeRideConfig(state);
  if (!config) { openHollowSheet(); return false; }
  foyerTools.cancel(); estateTools.cancel(); home.tools.select(null); hollowContext.close(); hayrideContext.close(); guestCard.clear(); closeSheet();
  document.body.classList.add("maze-experience");
  scene.enter("maze", { config, options: { ...mazeUI.options, paused: true } });
  mazeUI.open(config); audio.setSceneGain(.08); renderPlace(); return true;
}
function startMazeRide(options = mazeUI.options) {
  if (scene.place?.kind !== "maze" || !mazeUI.active) return false;
  scene.setMazeOptions(options); mazeAudio.start(options); scene.pauseMazeRide(false); mazeUI.update(scene.mazeStatus); return true;
}
function pauseMazeRide(on = true) {
  if (scene.place?.kind !== "maze") return false;
  scene.pauseMazeRide(on); mazeAudio.pause(on); mazeUI.update(scene.mazeStatus); return true;
}
function replayMazeRide(options = mazeUI.options) {
  if (scene.place?.kind !== "maze") return false;
  mazeAudio.start(options); scene.restartMazeRide(options); mazeUI.update(scene.mazeStatus); return true;
}
function stopMazePresentation() { mazeUI.close(); mazeAudio.stop(); audio.setSceneGain(1); document.body.classList.remove("maze-experience"); }
function exitMazeRide() {
  if (!mazeUI.active && scene.place?.kind !== "maze") return false;
  stopMazePresentation(); scene.enter("foyer"); renderPlace(); return true;
}
function openHollowSheet(tab = "manage") { sheets.hollow.setTab(tab); openSheet("hollow"); }
function openFoyerSheet(tab = "catalogue") { sheets.foyer.setTab(tab); openSheet("foyer"); }
function openHayrideSheet(tab = "overview") { sheets.hayride.setTab?.(tab); openSheet("hayride"); }
function openShopSheet(tab = "shop") { sheets.shop.setTab(tab); openSheet("shop"); }
function openCocoaSheet() { sheets.festival.setTab("cocoa"); openSheet("festival"); }
function openCookingSheet(tab = "recipes", station = null) { sheets.cooking.setTab(tab); if (station) sheets.cooking.setStation?.(station); openSheet("cooking"); }
function enterKitchen({ tab = "recipes", noOpen = false } = {}) {
  if (!M.homeKitchenOpen(state)) { notice("Expand the house to unlock its kitchen."); sheets.home.setTab("house"); openSheet("home"); return false; }
  if (scene.place?.kind !== "room" || scene.place.id !== "kitchen") enterRoom("kitchen");
  if (!noOpen) openCookingSheet(tab, "home");
  return true;
}
function focusHayride() { if (scene.place) leavePlace(); closeSheet(); scene.focusHayride(); }
// The owners' ride has no seat, receipt or visitor in the live convoy. The farm goes on underneath it, undrawn and unheard, and is just as it was
// when they get off. `at` is a scene to get on at, for somebody who has just paid for it.
let beforeRide = null;
function openHayrideRide({ at = null } = {}) {
  if (hayrideUI.active) return true;
  if (!M.hayrideReady(state)) { openHayrideSheet(); return false; }
  clearForRide(); beforeRide = awayFrom(state); scene.rest(() => hayrideNight.riding); audio.setSceneGain(0); return hayrideNight.open({ at });
}
function clearForRide() { if (mazeUI.active) exitMazeRide(); lifeActivity?.cancel(); foyerTools.cancel(); estateTools.cancel(); home.tools.select(null); hollowContext.close(); hayrideContext.close(); guestCard.clear(); closeSheet(); }
function openOldWagon() {
  if (oldWagon.active) return true;
  if (!M.hayrideReady(state)) { openHayrideSheet(); return false; }
  stopHayridePresentation(); clearForRide(); scene.enter("hayride", { ...oldWagon.options, paused: true });
  oldWagon.open(M.hayrideConfig(state)); audio.setSceneGain(.12); renderPlace(); return true;
}
function startHayrideRide(options = oldWagon.options) { if (scene.place?.kind !== "hayride" || !oldWagon.active) return false; scene.setHayrideOptions(options); hayrideAudio.start(options); scene.pauseHayrideRide(false); oldWagon.update(scene.hayrideRideStatus); return true; }
function pauseHayrideRide(on = true) { if (scene.place?.kind !== "hayride") return false; scene.pauseHayrideRide(on); hayrideAudio.pause(on); oldWagon.update(scene.hayrideRideStatus); return true; }
function replayHayrideRide(options = oldWagon.options) { if (scene.place?.kind !== "hayride") return false; hayrideAudio.start(options); scene.restartHayrideRide(options); oldWagon.update(scene.hayrideRideStatus); return true; }
function stopHayridePresentation() {
  hayrideNight.close(); oldWagon.close(); hayrideAudio.stop(); scene.rest(null); audio.setSceneGain(1);
  if (beforeRide) { awayNote.show(awayNews(beforeRide, state)); beforeRide = null; for (const row of deferredFarmNews.take()) whisper(row.text, row.kind); }
}
function exitHayrideRide() { if (!hayrideUI.active && scene.place?.kind !== "hayride") return false; stopHayridePresentation(); if (scene.place?.kind === "hayride") scene.leavePlace(); renderPlace(); return true; }
// Up or down the stairs, or through a doorway, to the next room.
function goTo(id) {
  const name = M.houseRooms.find((r) => r.id === id)?.name.toLowerCase() ?? id, layout = M.roomLayout(state, scene.place?.id);
  const way = layout?.stairs.find((st) => st.up === id) ? "Up to" : layout?.stairs.find((st) => st.down === id) ? "Down to" : "Through to";
  home.tools.select(null); enterRoom(id); notice(`${way} the ${name}.`); audio.tone(440);
  if (openTab === "home") draw();
}
function enterShop() { if (mazeUI.active) stopMazePresentation(); if (hayrideUI.active) stopHayridePresentation(); foyerTools.cancel(); hollowContext.close(); hayrideContext.close(); estateTools.cancel(); guestCard.clear(); home.tools.select(null); interiorFromEstate = false; scene.enter("shop"); renderPlace(); }
function leavePlace() { if(villageGame?.active){villageGame.close();return;} lifeActivity?.cancel(); if (mazeUI.active) stopMazePresentation(); if (hayrideUI.active) stopHayridePresentation(); foyerTools.cancel(); hollowContext.close(); hayrideContext.close(); estateTools.cancel(); guestCard.clear(); home.tools.select(null); interiorFromEstate = false; scene.leavePlace(); renderPlace(); }
function openHome() { if (scene.place?.kind === "room") { sheets.home.setTab("rooms"); openSheet("home"); } else if (scene.place?.kind === "estate") openEstateSheet("grounds"); else enterEstate(); }
function openEstateSheet(tab = "garden") { sheets.estate.setTab(tab); openSheet("estate"); }
function upgradeEstateHouse() {
  if (state.paused) return false;
  const grown = M.upgradeHouse(state); if (!grown) return false;
  scene.refreshHouseEstate(); scene.refreshRoom(); save(); audio.tone(880);
  notice(`${M.HOUSE_LEVELS[state.house.level].name} is ready.${grown.moved.length || grown.stored.length ? " Interior pieces were safely moved or stored to clear the new stairs." : " Your garden stays just as you placed it."}`);
  return true;
}
function renderPlace() {
  const p = scene.place, inside = !!p;
  document.body.classList.toggle("inside-place", inside);
  document.body.classList.toggle("house-estate", p?.kind === "estate");
  $("place-bar").hidden = !inside; $("actions").hidden = inside;
  if (inside) $("place-title").textContent = p.kind === "village" ? "Mothlight Village" : p.kind === "carving" ? "The carving bench" : p.kind === "hayride" ? "The Hollow Hayride" : p.kind === "estate" ? "Home & Garden" : p.kind === "maze" ? "The Hollow House · Walkthrough" : p.kind === "foyer" ? "The Hollow House · Foyer" : p.kind === "shop" ? "The Honest Pumpkin" : "The " + M.houseRooms.find((r) => r.id === p.id).name;
  $("place-back").setAttribute("aria-label", p?.kind === "room" && interiorFromEstate ? "Back to the garden" : "Back to the patch");
  $("place-back").querySelector(".place-back-text").textContent = p?.kind === "room" && interiorFromEstate ? "Back to garden" : "Back to farm";
  $("place-rooms").disabled = p?.kind === "shop";
  $("place-rooms").setAttribute("aria-label", p?.kind === "estate" ? "Manage the grounds" : p?.kind === "shop" ? "The Honest Pumpkin" : "Choose a room");
  $("place-cook").hidden = !(p?.kind === "room" && p.id === "kitchen");
  $("place-decorate").hidden = !["room", "foyer"].includes(p?.kind);
  home.tools.render();
  markTab();
}
$("place-back").onclick = () => { if (scene.place?.kind === "room" && interiorFromEstate) enterEstate(); else leavePlace(); closeSheet(); };
$("place-rooms").onclick = () => { if (scene.place?.kind === "foyer") openHollowSheet(); else if (scene.place?.kind === "estate") openEstateSheet("grounds"); else { sheets.home.setTab("rooms"); openSheet("home"); } };
$("place-cook").onclick = () => openCookingSheet(M.homeCookingAvailable(state) ? "recipes" : "equipment", "home");
$("place-decorate").onclick = () => { if (scene.place?.kind === "foyer") openFoyerSheet(); else { sheets.home.setTab("decorate"); openSheet("home"); } };

$("plant-all").onclick = plantOne;
$("harvest-all").onclick = () => pickSome();
$("boost").onclick = boost;

// The HUD, actions, goal and streak, every frame (cheap: only text changes).
let shownPinata;
const text = (id, value) => { const el = $(id); if (el.textContent !== String(value)) el.textContent = value; };
const shownLevel = { label: "", fill: "", rank: 0, attention: null };
let sheetDrawnAt = 0;
function render() {
  villageGame?.render();
  if (villageGame?.active) return;
  const controlsBlocked=!!openTab || letterPage.isOpen || travelVeil.busy || celebration.active || intro.active || upgradeMenu?.open || mazeUI.active || hayrideUI.active || state.paused || !!homeJourney?.active || !!carvingUI?.isOpen || !!fishingUI?.isOpen;
  // Fishing ends if the garden is left (the dock, a doorway).
  if (fishingUI?.isOpen && scene.place?.kind !== "estate") fishingUI.close();
  fishingUI?.update();
  playControls?.tick(controlsBlocked); homeJourney?.tick();
  if (mazeUI.active) mazeUI.update(scene.mazeStatus);
  if (oldWagon.active) { const ride = scene.hayrideRideStatus; oldWagon.update(ride); hayrideAudio.setTension(ride.tension ?? 0, ride.heart ?? 0); hayrideAudio.setEngine(ride.engine, ride.pace); }
  if (M.awardLevels(state).length) save();
  text("coins", money(state.coins));
  text("stock", `${M.available(state)}/${M.barnCapacity(state)}`);
  text("sold", state.sold);
  text("visitor-now", state.visitors.length + state.shop.customers.length);
  litterHint();
  const lvl = M.patchLevel(state);
  text("level-number", lvl.level);
  if(shownLevel.rank!==lvl.level){shownLevel.rank=lvl.level;$("level-rank-art").innerHTML=levelBadgeMarkup(lvl.level,38);}
  // Written only when they change: an unchanged write still costs a style pass every frame.
  const levelLabel = `Level ${lvl.level}: ${lvl.name}. ${lvl.blocked ? "Requirement needs attention: " + lvl.requirements.find(r=>!r.met).text : lvl.next ? Math.round(lvl.progress * 100) + "% to level " + lvl.next.level : "Maximum level"}. View level requirements and rewards`, levelFill = (lvl.progress * 100).toFixed(1) + "%";
  if(shownLevel.attention!==lvl.blocked){shownLevel.attention=lvl.blocked;$("level-attention").toggleAttribute("hidden",!lvl.blocked);$("open-levels").classList.toggle("needs-attention",lvl.blocked);}
  if (levelLabel !== shownLevel.label) { shownLevel.label = levelLabel; $("open-levels").setAttribute("aria-label", levelLabel); }
  if (levelFill !== shownLevel.fill) { shownLevel.fill = levelFill; $("open-levels").style.setProperty("--progress", levelFill); }
  celebration.tick(mazeUI.active || hayrideUI.active || !!openTab || !!home.tools.selected || state.paused);
  stockPopover.tick(mazeUI.active || hayrideUI.active || celebration.active || !!openTab || estateTools.active || foyerTools.active || !!home.tools.selected);
  guestCard.tick(mazeUI.active || hayrideUI.active || !!openTab || celebration.active || estateTools.active || foyerTools.active || !!home.tools.selected);
  if (scene.place) chatCard.clear();
  chatCard.tick(mazeUI.active || hayrideUI.active || !!openTab || celebration.active || estateTools.active || foyerTools.active || !!home.tools.selected);
  estateTools.tick(!!openTab || celebration.active);
  foyerTools.tick(!!openTab || celebration.active);
  hollowContext.tick(mazeUI.active || hayrideUI.active || !!openTab || celebration.active);
  hayrideContext.tick(mazeUI.active || hayrideUI.active || !!scene.place || !!openTab || celebration.active);
  farmGuide.tick(controlsBlocked || !!scene.place || !!home.tools.selected || !!playControls?.radial);
  scene.setGuideSpot(farmGuide.spot); awayNote.tick(controlsBlocked || !!scene.place);
  markVillageTab();
  // A first lesson lights the button it's about.
  for (const [id, press] of [["plant-all", "plant"], ["boost", "boost"], ["harvest-all", "pick"]]) { const on = farmGuide.button === press && !$(id).disabled; if ($(id).hasAttribute("data-guide") !== on) $(id).toggleAttribute("data-guide", on); }
  $("level-bar").style.width = (lvl.progress * 100).toFixed(1) + "%";
  $("hud-level").title = `Level ${lvl.level}: ${lvl.name}. ${lvl.tagline}.`;
  text("level-name", lvl.name);
  const open = state.plots.slice(0, M.openPlots(state));
  const empty = open.filter((p) => p.phase === "empty").length, ripe = open.filter((p) => p.phase === "ready").length, full = M.barnBlocked(state);
  // The farm's three buttons always stand in the bar, faded while there's nothing for them to do.
  $("plant-all").classList.toggle("idle", !empty); $("plant-all").disabled = !empty || state.paused; text("plant-count", 1);
  $("plant-all").setAttribute("aria-label", `Plant one seed · ${empty} empty plots`);
  renderBoostDial($("boost"), M.boostStatus(state));
  $("boost").disabled = state.paused || M.boostStatus(state).overheated; $("boost").classList.toggle("idle", $("boost").disabled);
  // A full barn stacks its note under the label (style.css), so Harvest still fits beside Boost on a phone.
  const harvestable = open.filter((_, i) => M.canHarvestPlot(state, i)).length;
  const starBlocked = ripe > 0 && !harvestable && open.some((p, i) => p.phase === "ready" && p.fountain && !M.fountainHarvestRoom(state, i));
  const batch = Math.min(harvestable, M.helperStatus(state, farmOwner()).capacity);
  $("harvest-all").classList.toggle("idle", !harvestable); $("harvest-all").disabled = !harvestable || state.paused; text("harvest-count", starBlocked ? "Need 10 spaces" : full ? "Barn full" : batch); $("harvest-all").classList.toggle("barn-full", full || starBlocked);
  $("harvest-all").setAttribute("aria-label", starBlocked ? "A fountain pumpkin needs 10 free barn spaces" : full ? "Barn full: sell pumpkins, add storage or buy a market cart" : `${farmOwner() === "shane" ? "Shane" : "Natalie"}: pick ${batch} ready ${batch === 1 ? "plot" : "plots"}`);
  $("journal-badge").hidden = !M.claimable(state).length;
  // The streak chip: the streak and its visitor bonus while it's hot, then the bonus fading once it ends.
  const streak = state.streak, on = streak.count >= 2 && state.time <= streak.until, boost = streakBoostText(), chip = $("streak");
  chip.hidden = (!on && !boost) || !!scene.place;
  chip.classList.toggle("fading", !on);
  if (!chip.hidden) {
    const words = on ? [`Streak ×${streak.count}`, boost] : [boost[0].toUpperCase() + boost.slice(1)];
    text("streak", [...words, `${Math.ceil(M.visitorBoostSeconds(state))}s`].filter(Boolean).join(" · "));
    chip.style.setProperty("--fade", on ? 1 : Math.min(1, M.visitorBoostSeconds(state) / M.STREAK.fade).toFixed(2));
  }
  $("paused").hidden = !state.paused || idleBreak.status.phase === 'paused';
  // A piñata burst (rules/pinata.js): confetti on its plot and what it gave.
  const burst = state.pinata?.last;
  if (burst && burst.serial !== shownPinata) {
    const first = shownPinata === undefined; shownPinata = burst.serial;
    if (!first) {
      const items = Object.entries(burst.items).map(([id, n]) => `${n} ${(M.INGREDIENT_BY_ID?.[id]?.name ?? id).toLowerCase()}`);
      whisper(`Piñata! ${items.length ? items.join(", ") + " for Maisie’s pantry" : ""}${items.length && burst.coins ? ", and " : ""}${burst.coins ? money(burst.coins) + " in coins" : ""}`, "coin");
      if (PLOTS[burst.plot]) scene.actionBurst?.("harvest", PLOTS[burst.plot].x, PLOTS[burst.plot].z);
      audio.tone(990);
    }
  }
  // An open menu's live numbers (timers, counts) refresh five times a second;
  // anything the player does redraws it at once (ui.draw).
  if (openTab && performance.now() - sheetDrawnAt > 200) { sheetDrawnAt = performance.now(); draw(); }
}

// Pumpkin thumbnails rendered from the real voxel models, once.
const thumbs = (() => {
  try {
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 112;
    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xfff0dd, 0x4a2a3a, 2.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(2, 3, 4); sc.add(key);
    const cam = new THREE.OrthographicCamera(-0.75, 0.75, 0.75, -0.75, 0.1, 20); cam.position.set(1.6, 1.6, 3); cam.lookAt(0, 0.4, 0);
    const urls = M.VARIETIES.map((_, i) => { const m = pumpkinTemplate(i); sc.add(m); r.render(sc, cam); const url = canvas.toDataURL(); sc.remove(m); return url; });
    r.dispose();
    return urls;
  } catch { return M.VARIETIES.map(() => ""); }
})();

// The new-game introduction, which Settings can play again. The farm holds
// still while it plays, and the patch counts it as seen once it ends.
let pausedBeforeIntro = false;
const intro = createIntro({
  narration, savePrefs,
  people: PEOPLE,
  portrait: (who) => scene.portrait(who === "skyla" ? "skyla" : state.wardrobe.equipped[who]),
  pumpkin: (v) => thumbs[v],
  hold: () => { pausedBeforeIntro = state.paused; state.paused = true; },
  release: () => { state.paused = pausedBeforeIntro; state.introSeen = true; save(); render(); },
  onOpen: () => { closeSheet(); home.tools.select(null); $("dialogue").hidden = true; $("bubble").hidden = true; },
});

// The menus. Each sheet module gets this small toolkit.
const ui = {
  get state() { return state; }, scene, prefs, savePrefs, audio, narration, save, tv,
  previewVoice() { const clip = Object.values(VOICE_CLIPS).find((line) => line.speaker === "natalie") ?? Object.values(VOICE_CLIPS)[0]; return clip ? narration.play(clip.speaker, clip.text) : Promise.resolve(false); },
  get playControls(){return playControls;}, followHomeGoal, homeTab:t=>sheets.home.setTab(t),
  notice, say, tone: (f) => audio.tone(f), playHomeInstrument,
  draw: () => draw(), openSheet: (tab) => openSheet(tab), closeSheet: () => closeSheet(),
  // A sheet that has already patched its page to match (the catalogue picking a tile) says so, and isn't rebuilt for it.
  settle: () => { const sheet = sheets[openTab]; if (sheet) lastBody = sheet.body(); },
  openVisitors: () => { sheets.shop.setTab("visitors"); openSheet("shop"); },
  thumb: (v) => (thumbs[v] ? `<span class="thumb"><img src="${thumbs[v]}" alt=""></span>` : `<span class="thumb"><span class="seed-icon"></span></span>`),
  portrait: (id) => scene.portrait(id), sendContract: (id) => sendContract(id),
  intro,
  openVillage, enterRoom, enterShop, enterEstate, enterFoyer, leavePlace, openEstateSheet, upgradeEstateHouse, openHollowSheet, openFoyerSheet, openMazeRide, openHayrideSheet, focusHayride, openHayrideRide, openCookingSheet, openShopSheet, openCocoaSheet, enterKitchen, showCookingAnimation(job,station) { showFirstCooking(state,job.recipe,station,save); }, openKitchenDecorate() { sheets.home.setTab("decorate"); openSheet("home"); },
  get estateTools() { return estateTools; },
  get foyerTools() { return foyerTools; }, get hollowContext() { return hollowContext; },
  read: (id) => collection.read(id),
  replaceState(next) { localStorage.setItem(SAVE_KEY, JSON.stringify(M.saveData(next))); state = next; location.reload(); },
};
fishingUI = createFishingOverlay({ state: () => state, save, tone: (f) => audio.tone(f), onOpen: () => closeSheet() });
ui.fishing = { start: startFishing, emptyTraps: emptyLakeTraps, place: placeLake };
// Save files (ui/save-files.js): the farm to a file, and a file back, for new versions and other devices.
ui.files = createSaveFiles({ key: SAVE_KEY, getState: () => state, replace: (next) => ui.replaceState(next), prefs, savePrefs });
// A farm with some progress and no file saved this week gets a nudge, at most once a day.
setTimeout(() => {
  const day = 864e5, last = Date.parse(prefs.lastExport ?? "") || 0, nudged = Date.parse(prefs.saveNudgeAt ?? "") || 0;
  if (state.earned < 2000 || Date.now() - last < 7 * day || Date.now() - nudged < day) return;
  prefs.saveNudgeAt = new Date().toISOString(); savePrefs();
  farmNews("Keep your farm safe: Settings, then Save to a file. You can load that file into any new version of the game.");
}, 60000);
// The village's Settings applies game and sound choices through the farm's own handlers.
const villageSettingsHost = (() => {
  let sample = { at: 0, shown: 0, fps: null };
  const ago = (iso) => { const t = Date.parse(iso ?? ""); if (Number.isNaN(t)) return ""; const days = Math.floor((Date.now() - t) / 864e5); return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`; };
  const fps = () => {
    const now = performance.now(), shown = scene.detailStatus?.shownFrames ?? scene.pacing?.drawn ?? 0;
    if (!sample.at || now - sample.at > 6000) sample = { at: now, shown, fps: sample.fps };
    else if (now - sample.at >= 1500) sample = { at: now, shown, fps: (shown - sample.shown) * 1000 / (now - sample.at) };
    return sample.fps;
  };
  const toggles = {
    paused() { state.paused = !state.paused; notice(state.paused ? "Tea break. Mothlight and the farm will wait for you." : "Back to it!"); save(); },
    tvMode() { tv.set(!prefs.tvMode); },
    music() { prefs.music = !prefs.music; audio.sync(); },
    musicShuffle() { audio.setShuffle(prefs.musicShuffle === false); },
    sound() { prefs.sound = !prefs.sound; },
    voiceEnabled() { narration.setEnabled(!prefs.voiceEnabled); },
  };
  return {
    info() {
      const render = scene.renderStatus ?? {}, status = scene.villageRendererStatus ?? {};
      return { tracks: MUSIC_TRACKS, paused: !!state.paused, tvSizes: TV_SIZES, lastExport: ago(prefs.lastExport), canSave: !!ui.files, voicePlaying: !!(narration.playing || narration.current?.status === "loading"),
        fps: fps(), bufferWidth: status.backend === "webgpu" ? status.bufferWidth : render.bufferWidth, bufferHeight: status.backend === "webgpu" ? status.bufferHeight : render.bufferHeight, scale: scene.detailStatus?.scale, gpu: status.backend === "webgpu" ? status.adapter || null : scene.gpuName };
    },
    setPref(key, value) {
      if (key === "renderQuality") prefs.renderQuality = scene.setRenderQuality(value);
      else if (key === "frameRate") { prefs.frameRate = validFrameRate(value); scene.setFramePacing({ mode: prefs.frameRate, tv: !!prefs.tvMode }); }
      else if (key === "tvSize") { if (!TV_SIZES.some(([id]) => id === value)) return; prefs.tvSize = value; tv.apply(); }
      else if (key === "reduceMotion") prefs.reduceMotion = validMotion(value);
      else if (key === "musicTrack") audio.setTrack(value);
      else return;
      savePrefs();
    },
    toggle(key) { if (!Object.hasOwn(toggles, key)) return; toggles[key](); savePrefs(); },
    setRange(key, value) { if (key === "musicVolume") audio.setVolume(value); else if (key === "voiceVolume") narration.setVolume(value); else return; savePrefs(); },
    async action(id) {
      if (id === "next-song") { audio.nextTrack(); savePrefs(); }
      else if (id === "preview-voice") { if (narration.playing || narration.current?.status === "loading") narration.stop(); else ui.previewVoice().then(() => villageGame?.render?.()); }
      else if (id === "save-file") {
        const how = await ui.files.saveToFile(), said = { saved: "Saved. Load that file into any version of the game, on any device.", downloaded: "Saved to your downloads. Load that file into any version of the game, on any device.", shared: "Save file shared." };
        if (said[how]) notice(said[how]); else if (how === "failed") notice("The file couldn't be saved here. Try the farm's Settings: Share, or Backup as text.");
      }
    },
  };
})();
villageGame = createVillageGame({ state: () => state, scene, save, notice, narration, savePrefs, prefs, settingsHost: villageSettingsHost, onGatherSound: event => audio.gather(event), onFullscreen: () => $("fullscreen").click(),
  closeMenus() { playControls?.releaseInput?.(); closeSheet(); upgradeMenu?.close(); home.tools.select(null); lifeActivity?.cancel(); playControls?.close(); playControls?.cursor.hide(); },
  travel(go) { travelVeil.pass("farm", go); },
  onLeave() { playControls?.releaseInput?.(); audio.setVillageActive(false); renderPlace(); awayNote.show(awayNews(leftFarm, state)); leftFarm = null; render(); for (const row of deferredFarmNews.take()) whisper(row.text, row.kind); }, onRender() { clearTimeout(noticeTimer); $("notice").classList.remove("show"); audio.setVillageActive(true); renderPlace(); },
});
function openVillage() { const from=awayFrom(state),opened=villageGame.open();if(opened){villageGateArmed=false;leftFarm=from;}return opened; }
// The crossing: Elowen's letter first if it hasn't been read, then dusk comes down and Mothlight is made ready behind it.
const travelVeil = createTravelVeil();
let leftFarm = null;
function goToVillage() {
  if (villageGame.active || travelVeil.busy || letterPage.isOpen) return false;
  if (M.villageDue(state) && !state.village.letter && !state.paused) return letterPage.open();
  if (M.patchLevel(state).level < M.VILLAGE_LEVEL || state.paused) return openVillage();
  playControls?.releaseInput?.(); return travelVeil.pass("village", openVillage);
}
const letterPage = createLetterPage({ sound: () => audio.tone(660), onRead: () => { M.readVillageLetter(state); save(); farmGuide.refresh(); },
  onFollow: () => { const gate = guideSpot(state, "gate"); if (gate && !scene.place) scene.guideTo(gate); audio.tone(880); }, onLater: () => audio.tone(440) });
function collectVillagePage(id) { const events=M.findObject(state,id);if(!events)return false;for(const event of events)handle(event);save();notice("A page of Elowen's letter · bring it back to the village");return true; }
const home = homeSheets(ui), collection = collectionSheets(ui);
const sheets = { fishing: fishingSheet(ui), ...farmSheets(ui), home: home.home, shelf: home.shelf, ...collection, ...festivalMeadowSheet(ui), ...customerCareSheet(ui), ...estateSheet(ui), ...hollowSheets(ui), ...hayrideSheets(ui), ...cookingSheets(ui), ...contractsSheet(ui), ...carvingStandSheet(ui), ...moreSheet(ui), ...homeLifeSheet(ui), ...settingsSheet(ui) };
const estateTools = createEstateControls(ui);
const foyerTools = createFoyerControls(ui), hollowContext = createHollowContext(ui);
const hayrideContext = createHayrideContext(ui);

let openTab = null, lastBody = "", sheetReturnFocus = null;
// Purchases use one tap/click/confirm across touch, mouse and controllers.
const holdToBuy = null;
// Menus that work on the world (furnishing, the garden, the foyer) stay at the side; the rest sit in the middle over a dimmed farm.
const WORLD_MENUS = new Set(["home", "shelf", "estate", "foyer"]);
const menuMemory = createMenuMemory($("sheet-body"));
const celebration = createLevelCelebration({ state: () => state, audio, save, openHome: () => enterEstate(), openVillage: () => goToVillage(), openRewards: () => { sheets.journal.setTab("levels"); openSheet("journal"); } });
// What to do next (ui/farm-guide.js): its card, and what its presses do on the farm.
const farmGuide = createFarmGuide({ state: () => state, prefs, portrait: (who) => scene.portrait(who) ?? villageSpritePortrait(who), act: guideAct, look: (spot) => scene.guideTo(spot), where: (spot) => scene.guideBearing(spot),
  openLevels: () => celebration.preview(), openFavours: () => { sheets.journal.setTab("favours"); openSheet("journal"); }, save, tone: (f) => audio.tone(f), notice, below: [$("streak"), $("whispers")] });
const awayNote = createAwayNote({ host: farmGuide.rail });
function guideAct(act) {
  if (state.paused) { notice("Tea break. Resume the farm first."); return false; }
  if (act.do === "sheet") { if (act.sub) sheets[act.tab]?.setTab?.(act.sub); openSheet(act.tab); }
  else if (act.do === "cook") openCookingSheet();
  else if (act.do === "carve") openCarving();
  else if (act.do === "fish") openSheet("fishing");
  else if (act.do === "furnish") { enterRoom(state.house.activeRoom); sheets.home.setTab("decorate"); openSheet("home"); }
  else if (act.do === "home-goal") followHomeGoal();
  else if (act.do === "village") goToVillage();
  else if (act.do === "letter") letterPage.open();
  else if (act.do === "gate") { if (playControls?.active && scene.player.enabled) scene.player.walkTo({ ...villageGateway(state).approach, near: .35, then: goToVillage }); else goToVillage(); }
  else return false;
  return true;
}
const guestCard = createGuestCard({ state: () => state, portrait: id => scene.portrait(id), onListen: spot => chatCard.open(spot) });
const chatCard = createChatCard({ state: () => state, portrait: id => scene.portrait(id), onGuest: id => { chatCard.clear(); guestCard.open(id); } });
const stockPopover = createStockPopover({ state: () => state, onOpen() { closeSheet(); hollowContext.close(); hayrideContext.close(); guestCard.clear(); chatCard.clear(); }, onManagePumpkins() { sheets.shop.setTab("farm"); openSheet("shop"); }, onManageCocoa() { sheets.festival.setTab("cocoa"); openSheet("festival"); }, onContracts() { openSheet("contracts"); } });
function sendContract(id) {
  const o = state.orders.list.find((x) => x.id === id), pay = o && M.fillOrder(state, id);
  if (!pay) return false;
  audio.tone(880); notice(`Sent ${o.count} ${M.VARIETIES[o.variety].name} to ${M.orderFrom(o)} · ${money(pay)}`); scene.sale(pay, "order"); save(); draw();
  return true;
}
$("open-levels").onclick = () => celebration.preview();
$("fullscreen").onclick = async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else if (document.fullscreenEnabled === false) notice("Fullscreen is unavailable here. Try opening this HTML in Chrome or Safari."); else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); else notice("For fullscreen, add the game to your home screen from the browser menu."); }
  catch { notice("Fullscreen is unavailable here. Try opening this HTML in Chrome or Safari."); }
};
document.addEventListener("fullscreenchange", () => { const on = !!document.fullscreenElement; if (on) requestAnimationFrame(() => scene.fitView()); $("fullscreen").setAttribute("aria-pressed", String(on)); $("fullscreen").setAttribute("aria-label", on ? "Exit fullscreen" : "Enter fullscreen"); });
const TABS = { fishing: "home", homelife:"more", contracts: "shop", carvingStand: "shop", cooking: "shop", shop: "shop", festival: "shop", care: "shop", estate: "home", home: "home", shelf: "home", wardrobe: "wardrobe", journal: "more", reader: "more", more: "more", settings: "more", cast: "more", attractions: "attractions", hollow: "attractions", foyer: "attractions", hayride: "attractions" };
function draw() {
  if(menuMemory.dragging||holdToBuy?.active)return;
  const sheet = sheets[openTab]; if (!sheet) return;
  const html = sheet.body();
  if (html === lastBody) return;                                                 // only redraw when something changed
  lastBody = html;
  const body = $("sheet-body"), restoreFocus = menuMemory.captureFocus(); menuMemory.before();
  body.innerHTML = html; markPurchaseSurfaces(body); sheet.bind(body); menuMemory.after(openTab); restoreFocus();
  const title = typeof sheet.title === "function" ? sheet.title() : sheet.title;
  text("sheet-title", title);
}
let keysInUse = false;
addEventListener("keydown", () => { keysInUse = true; }, true); addEventListener("pointerdown", () => { keysInUse = false; }, true);
function openSheet(tab) {
  if (fishingUI?.isOpen) fishingUI.close();
  lifeActivity?.cancel();
  if (hayrideUI.active) exitHayrideRide();
  if (mazeUI.active) exitMazeRide();
  if(!openTab)sheetReturnFocus=document.activeElement instanceof HTMLElement&&document.activeElement!==document.body?document.activeElement:null;
  menuMemory.leave();
  sheets[openTab]?.closed?.();
  // Only an open Manage menu has set manage-open, so upgradeMenu exists by then.
  stockPopover.close(); if (document.body.classList.contains("manage-open")) upgradeMenu.close();
  if (foyerTools.active) foyerTools.cancel();
  hollowContext.close(); hayrideContext.close();
  if (estateTools.active) estateTools.cancel();
  if (home.tools.selected) home.tools.select(null);
  document.body.classList.add("menu-open");
  $("sheet").dataset.section = tab;
  $("sheet").classList.toggle("centred", !WORLD_MENUS.has(tab)); document.body.classList.toggle("menu-centred", !WORLD_MENUS.has(tab)); scene.setMenuOpen(!WORLD_MENUS.has(tab));
  openTab = tab; lastBody = "";
  const sheet = sheets[tab];
  if(tab === "wardrobe" && scene.place?.kind === "room") { M.recordHomeActivity?.(state,"wardrobe"); save(); }
  sheet.opened?.();
  $("sheet-eyebrow").textContent = sheet.eyebrow;
  $("sheet").hidden = false; $("sheet-body").scrollTop = 0; draw();
  markTab();
  // The ring shows on ✕ only for someone using keys; a tap or click opens to a clean page.
  $("sheet-close").focus({ preventScroll: true, focusVisible: keysInUse });
}
function closeSheet() { const wasOpen=!!openTab;sheets[openTab]?.closed?.();scene.setMenuOpen(false);menuMemory.leave();holdToBuy?.cancel();document.body.classList.remove("menu-open","menu-centred"); openTab = null; $("sheet").hidden = true; markTab();if(wasOpen&&sheetReturnFocus?.isConnected&&!sheetReturnFocus.closest("#sheet")&&sheetReturnFocus.getClientRects().length)sheetReturnFocus.focus({preventScroll:true});sheetReturnFocus=null; }
// The dock's way to Mothlight says how things stand: shut, a letter come, or somebody waiting there.
const VILLAGE_TAB = { locked: `Mothlight Village · opens at level ${M.VILLAGE_LEVEL}`, letter: "Mothlight Village · a letter has come", waiting: "Travel to Mothlight Village · someone is waiting for you", open: "Travel to Mothlight Village" };
function markVillageTab() {
  const tab = document.querySelector('.tab[data-tab="village"]'), at = M.patchLevel(state).level < M.VILLAGE_LEVEL && !state.village.invited ? "locked" : M.villageDue(state) && !state.village.letter ? "letter" : farmGuide.waiting ? "waiting" : "open";
  if (tab.dataset.state !== at) { tab.dataset.state = at; tab.setAttribute("aria-label", VILLAGE_TAB[at]); }
}
function markTab() {
  const active = openTab ? TABS[openTab] : ["foyer", "maze", "hayride"].includes(scene.place?.kind) ? "attractions" : ["room", "estate"].includes(scene.place?.kind) ? "home" : scene.place?.kind === "shop" ? "shop" : "patch";
  document.querySelectorAll(".tab").forEach((t) => { const on = t.dataset.tab === active; t.classList.toggle("active", on); t.setAttribute("aria-pressed", String(on)); });
}
// Manage opens the farm and business directory.
const upgradeMenu = createUpgradeMenu({ button: document.querySelector('.tab[data-tab="shop"]'), choose(section) { if(section === "homelife") openSheet("homelife"); else if (section === "contracts") openSheet("contracts"); else if (section === "carving-stand") openSheet("carvingStand"); else if (section === "cooking") openCookingSheet(); else if(section === "cocoa") openCocoaSheet(); else { sheets.shop.setTab(section); openSheet("shop"); } } });
document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => {
  const tab = t.dataset.tab;
  if (tab === "village") { upgradeMenu.close(); goToVillage(); return; }
  if (tab === "shop") { upgradeMenu.toggle(); return; }
  upgradeMenu.close();
  if (tab === "patch") { leavePlace(); closeSheet(); scene.fitView(); }
  else if (tab === "home") openHome();
  else openSheet(tab);
}));
$("open-settings").onclick = () => openSheet("settings");
$("sheet-close").onclick = closeSheet;
$("menu-scrim").onclick = () => { if (upgradeMenu.open) upgradeMenu.close(); else closeSheet(); };

document.addEventListener("keydown", (e) => {
  if (letterPage.key(e) || travelVeil.busy) return;
  if (fishingUI?.isOpen && fishingUI.key(e)) return;
  // The carving bench has the keyboard to itself while it is open (ui/carving-ui.js).
  if (intro.active || mazeUI.active || hayrideUI.active || homeJourney?.active || carvingUI?.isOpen) return;
  if(villageGame?.active)return;
  if(playControls?.handleKey(e))return;
  if (e.key !== "Escape" && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  if (celebration.active) return;
  const tools = home.tools;
  if (e.key === "Escape") { guestCard.clear(); hollowContext.close(); hayrideContext.close(); if (foyerTools.active) foyerTools.cancel(); else if (estateTools.active) estateTools.cancel(); else if (tools.selected) tools.select(null); else closeSheet(); return; }
  if (upgradeMenu.open) return;
  if (foyerTools.active && scene.place?.kind === "foyer") {
    if (e.key.toLowerCase() === "r") { e.preventDefault(); foyerTools.rotate(e.shiftKey ? -15 : 15); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); foyerTools.undo(); return; }
  }
  if (estateTools.active && scene.place?.kind === "estate") {
    const nudge = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowUp: [0, -.5], ArrowDown: [0, .5] }[e.key];
    if (nudge) { e.preventDefault(); estateTools.nudge(...nudge); return; }
    if (e.key.toLowerCase() === "r") { e.preventDefault(); estateTools.rotate(e.shiftKey ? -15 : 15); return; }
  }
  if (tools.selected && scene.place?.kind === "room") {
    const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (nudge) { e.preventDefault(); tools.nudge(...nudge); return; }
    if (e.key === "r" || e.key === "R") { e.preventDefault(); tools.rotate(e.shiftKey ? -15 : 15); return; }
    if (e.key === "f" || e.key === "F") return tools.act("flip");
    if (e.key === "Delete" || e.key === "Backspace") return tools.act("store");
  }
  if (scene.place || openTab || e.repeat) return;                                 // a held key is one press
  if (e.key === " ") { e.preventDefault(); boost(); }
  if (e.key === "p" || e.key === "P") plantOne();
  if (e.key === "h" || e.key === "H") pickSome();
  if (e.key === "t" || e.key === "T") farmGuide.toggle();
});

// The controller layer uses the same purchases and farming rules as taps.
// Timed crop work commits here once, using the same stock and streak rules as taps.
function commitPlayerWork(kind,t){
  const at=t.type==='plot'?PLOTS[t.index]:t;
  let ok=false;if(kind==='plant')ok=M.plant(state,t.index);else if(kind==='harvest'){
    const origin=PLOTS[t.index],position=scene.player.state().position;
    const nearby=PLOTS.map((p,index)=>({index,d:Math.hypot(p.x-origin.x,p.z-origin.z),reach:Math.hypot(p.x-position.x,p.z-position.z)})).filter(p=>p.index===t.index||p.d<=3.2&&p.reach<=3.2).sort((a,b)=>(a.index===t.index?-1:b.index===t.index?1:a.d-b.d||a.index-b.index)).map(p=>p.index);
    ok=!!pickSome(nearby);
  }else if(kind==='water')ok=waterPlot(state,t.index);else if(kind==='clean')ok=M.cleanLitter(state,t.id);
  if(ok){M.recordHomeActivity?.(state,kind);if(at)scene.actionBurst(kind,at.x,at.z);if(kind!=='harvest')chime(...({plant:[330,494],water:[587,784],clean:[784,1047]})[kind]);save();}
  return !!ok;
}
// Two quick notes, rising: the sound of a job done.
function chime(a,b){audio.tone(a);setTimeout(()=>audio.tone(b),75);}
function playHomeInstrument(instance) {
  const p=state.house.placed.find(p=>p.instance===instance),kind=M.decorById[p?.id]?.interaction;
  if(state.paused||!['guitar','piano'].includes(kind))return false;
  audio.houseInstrument(kind);playFeel('select');return true;
}
// The ride on a pad: a knock at each root, a jolt at each scene, the breakdown's
// cough, roar and chase, and the Hollow Man hardest of all. Phones buzz at the scenes only.
function rideRumble(cue){
  if(prefs.haptics===false||oldWagon.options.gentle)return;
  const fx={bump:[70,.12,.32],stall:[260,.35,.12],ignition:[620,.12,.3],crank:[900,.12,.3],climb:[380,.7,.3],stretch:[900,.25,.5],jump:[320,.95,.8],roar:[700,.55,.35],lunge:[650,.8,.5],chase:[1300,.3,.55],thunder:[520,.4,.25],sputter:[320,.14,.38],tunnel:[1400,.18,.12]}[cue.sound];
  const [duration,strong,weak]=cue.type==="encounter"?(cue.stop==="hollow"?[850,1,1]:[420,.85,1]):fx??[];if(!duration)return;
  const pad=Array.from(navigator.getGamepads?.()??[]).find(g=>g?.connected);
  try{if(pad?.vibrationActuator)pad.vibrationActuator.playEffect?.("dual-rumble",{duration,strongMagnitude:strong,weakMagnitude:weak});else if(cue.type==="encounter")navigator.vibrate?.(cue.stop==="hollow"?[90,40,180]:60);}catch{}
}
// Play mode's feel: a buzz on touch, a rumble on a pad, a note for choices.
function playFeel(kind,info={}){
  if(kind==='select')audio.tone(700);
  if(prefs.haptics===false)return;
  const strength={done:14,open:8,select:6,tick:3}[kind]??0;if(!strength)return;
  const pad=info.pad??Array.from(navigator.getGamepads?.()??[]).find(g=>g?.connected);
  try{if(pad?.vibrationActuator)pad.vibrationActuator.playEffect?.('dual-rumble',{duration:strength*4,strongMagnitude:kind==='done'?.25:.05,weakMagnitude:kind==='done'?.5:.2});else navigator.vibrate?.(strength);}catch{}
}
function interactAsPlayer(tool='hand',options={}) {
  if(['release','cancel'].includes(options.phase))return lifeActivity?.handle(tool,options);
  const p=scene.player?.state(),t=p?.target;if(!p?.enabled||state.paused||openTab)return false;
  if(p.pose){scene.player.stand();return true;}
  if(p.available===false){if(p.place==='estate')enterRoom(state.house.activeRoom);else leavePlace();return true;}
  // Nothing in reach: a held press walks to the nearest job on the patch (life-activity.js).
  if(!t)return options.phase==='start'?lifeActivity.handle(tool,options):false;
  if(['plot','litter'].includes(t.type)){
    const ok=lifeActivity.handle(tool,options);
    if(!ok&&t.type==='plot'&&['hand','water'].includes(tool)&&wateringStatus(state,t.index).seconds)notice('This crop has had a drink. Try the next one.');
    else if(!ok&&t.type==='plot'&&state.plots[t.index].phase==='ready'&&state.plots[t.index].fountain&&!M.fountainHarvestRoom(state,t.index))notice('A fountain pumpkin needs 10 free barn spaces for its burst.');
    else if(!ok&&t.type==='plot'&&state.plots[t.index].phase==='ready'&&M.barnBlocked(state))notice('Barn full. Sell stock or expand storage.');
    return ok;
  }
  if(options.phase && !['tap','start'].includes(options.phase))return false;
  if(tool!=='hand'){notice('Choose Interact for doors, cooking and furniture.');return false;}
  if(t.type==='pumpkin'){boost();scene.player.act('harvest',.7);}
  else if(t.type==='village')goToVillage();
  else if(t.type==='home'){const way=wayOut(w=>w.id==='arch');if(way)passThrough(way);else enterEstate();}
  else if(t.type==='shop'){if(state.shop.unlocked)enterShop();else openShopSheet('shop');}
  else if(t.type==='cooking')openCookingSheet('recipes',t.station??'truck');
  else if(t.type==='wardrobe'){M.recordHomeActivity(state,'wardrobe');save();openSheet('wardrobe');}
  else if(t.type==='sit')scene.player.rest('sit',t);
  else if(t.type==='read'){scene.player.rest('read',t);if(t.book)collection.read(t.book);else {sheets.journal.setTab('library');openSheet('journal');}}
  else if(t.type==='pet')scene.player.rest('pet',t);
  else if(t.type==='home-media'){
    if(M.toggleHomeMedia(state,t.instance)){save();scene.refreshRoom();playFeel('select');}
  }
  else if(t.type==='instrument')playHomeInstrument(t.instance);
  else if(t.type==='bed')tendGardenBed(t.instance,true);
  else if(t.type==='carve')openCarving();
  else if(t.type==='fish')fishingUI?.open();
  else if(t.type==='traps')emptyLakeTraps();
  else if(t.type==='go'){const way=wayOut(w=>t.way?w.id===t.way:w.to==='room:'+t.to);if(way)passThrough(way);else goTo(t.to);}
  else if(t.type==='exit')passThrough(wayOut(w=>w.id==='out')??leaveHouse(state));
  else if(t.type==='piece')home.tools.select(t.instance);
  return true;
}
function followHomeGoal(){
  const g=M.homeGoal?.(state);if(!g){openSheet('homelife');return;}
  const a=g.action;if(a==='village'){goToVillage();}
  else if(a==='upgrade-house'){enterRoom('parlour');sheets.home.setTab('house');openSheet('home');}
  else if(a==='wardrobe'){enterRoom('parlour');M.recordHomeActivity?.(state,'wardrobe');openSheet('wardrobe');}
  else if(a==='cook'||a==='equipment'){enterKitchen({tab:a==='equipment'?'equipment':'recipes'});}
  else if(a==='recipes'){openCookingSheet('recipes');}
  else if(a==='home'){enterRoom('parlour');closeSheet();}
  else {enterRoom(g.room??state.house.activeRoom);sheets.home.setTab('decorate');openSheet('home');}
  save();
}
lifeActivity=createLifeActivity({state:()=>state,player:scene.player,commit:commitPlayerWork,notice,blocked:()=>!!openTab||intro.active||celebration.active||!!homeJourney?.active||!!playControls?.radial||!!home.tools.selected||upgradeMenu.open});
carvingUI=createCarvingUI({ state:()=>state, view:scene.carving, feel:playFeel, actions:{
  start:(v,shape)=>{const ok=!!M.startCarving(state,v,shape);if(ok){save();scene.carving.refresh();render();}else notice("Pick that kind of pumpkin first.");return ok;},
  stencil:(id)=>{const ok=M.chooseStencil(state,id);if(ok){save();scene.carving.refresh();}return ok;},
  // The view starts its reveal before anything renders, so the pumpkin isn't shown lit before the match goes in.
  light:()=>{const ok=M.lightCarving(state);if(ok){scene.carving.light();save();}return ok;},
  decor:(g,id)=>{const ok=M.setCarvingDecor(state,g,id);if(ok){save();scene.carving.refresh();}return ok;},
  name:(text)=>{if(M.nameCarving(state,text))save();},
  value:()=>{const c=state.carving.current;return c?M.lanternValue(c):0;},
  finish:(how)=>{const l=M.finishCarving(state,how);if(l){chime(523,784);if(how==="sell")notice(`Sold your lantern at the village fair for ${money(l.value)}.`);else notice("Your lantern glows on the doorstep.");save();render();scene.refreshHouseEstate();}return l;},
  close:closeCarving,
}});
// B shuts the carving bench through back(), after this tick has noted B as held: closing renders, and a render ticks the pad again.
// On a pad off play mode, the farm's buttons answer △ □ ✕: pressed if there's something to do, a shake if not.
const farmAction=kind=>{if(scene.place)return false;const el=$({plant:"plant-all",boost:"boost",pick:"harvest-all"}[kind]);const cls=el.disabled?"nope":"pressed";el.classList.remove("nope","pressed");void el.offsetWidth;el.classList.add(cls);if(!el.disabled)el.click();return true;};
// Arranging on a pad (ui/pad-arrange.js): in a room or the garden, the outline hops between pieces, ✕ picks one up, △ opens the catalogue.
const padArrange=createPadArrange({scene,house:home.tools,estate:()=>estateTools,foyer:()=>foyerTools,feel:playFeel,catalogue:(where)=>{if(where==='room'){sheets.home.setTab('decorate');openSheet('home');}else if(where==='foyer')openFoyerSheet();else openEstateSheet('garden');}});
playControls=createPlayControls({feel:playFeel,holdToBuy,farmAction,arrange:padArrange,quick:{
  // Create or the touchpad in play mode: what's useful where the owner stands.
  label:()=>scene.place?.kind==='room'?'Furnish':scene.place?.kind==='estate'?'Garden':!scene.place?'Stock':'',
  open(){const k=scene.place?.kind;if(k==='room'){sheets.home.setTab('decorate');openSheet('home');}else if(k==='estate')openEstateSheet('garden');else if(!scene.place)$('open-stock').click();}},placement:createPadPlacement({scene,state:()=>state,house:home.tools,estate:()=>estateTools,foyer:()=>foyerTools,feel:playFeel,placed:(id)=>padArrange.focus(id)}),hubAllowed:()=>!carvingUI?.isOpen&&!mazeUI.active&&!hayrideUI.active&&!homeJourney?.active,getActivity:()=>lifeActivity.state(),scene,state:()=>state,tools:home.tools,action:interactAsPlayer,openHome,openManage:()=>{closeSheet();upgradeMenu.toggle();},editNearby(){const t=scene.player.state().target;scene.player.stand();if(t?.instance)home.tools.select(t.instance);else {notice("Walk close to a piece of furniture to move it.");}},openWardrobe(){if(scene.place?.kind==='room')M.recordHomeActivity?.(state,'wardrobe');save();openSheet('wardrobe');},decorate(){scene.player.stand();if(scene.place?.kind!=='room')enterRoom(state.house.activeRoom);sheets.home.setTab('decorate');openSheet('home');},portrait:who=>scene.portrait(state.wardrobe.equipped[who]),notice,back(){if(letterPage.isOpen){letterPage.close();return;}if(fishingUI?.isOpen){queueMicrotask(()=>fishingUI.close());return;}if(carvingUI?.isOpen){queueMicrotask(closeCarving);return;}if(lifeActivity.state().active){lifeActivity.cancel();return;}if(intro.active)intro.skip();else if(homeJourney?.active)homeJourney.close();else if(celebration.active)document.querySelector(".level-continue")?.click();else if(hayrideNight.active)hayrideNight.back();else if(oldWagon.active){if(oldWagon.stage==="running")oldWagon.pause(true);else if(oldWagon.stage==="pause")oldWagon.pause(false);else exitHayrideRide();}else if(stockPopover.open)stockPopover.close(true);else if(upgradeMenu.open)upgradeMenu.close();else if(openTab)closeSheet();else if(home.tools.selected)home.tools.act("done");else if(scene.player.state().pose)scene.player.stand();else if(scene.place)leavePlace();else scene.player.setEnabled(false);}});
homeJourney=createHomeJourney({state:()=>state,blocked:()=>!!openTab||celebration.active||intro.active||mazeUI.active||hayrideUI.active||!!home.tools.selected||!!playControls.radial||state.paused,follow:followHomeGoal,open:()=>openSheet('homelife')});
scene.setRenderQuality(prefs.renderQuality); scene.setTvProfile(!!prefs.tvMode); scene.setFramePacing({ mode: prefs.frameRate, tv: !!prefs.tvMode }); scene.setBloom(prefs.glow); scene.setAmbience({ mist: prefs.mist, lake: prefs.lakeLights }); if (!prefs.shadows) scene.setShadows(false); scene.setVoxelCharacters(prefs.voxelCharacters);
scene.setVillageGraphics(prefs);
render(); renderPlace();
// For the smoke test and screenshots: `advance` runs the rules forward, since a
// software-rendered browser only manages a few frames a second.
const advance = (seconds) => { for (let t = 0; t < seconds; t += 0.1) for (const e of M.update(state, 0.1, { villageAway: !!villageGame?.active })) handle(e); render(); };
const mazeDiagnostics = {
  open: openMazeRide, start: startMazeRide, close: exitMazeRide, pause: pauseMazeRide, restart: replayMazeRide,
  advance(seconds) { const status = scene.advanceMazeRide(seconds); mazeUI.update(status); return { ...status, audio: mazeAudio.status }; },
  get config() { return scene.mazeConfig; }, get status() { return { ...scene.mazeStatus, phase: mazeUI.phase, audio: mazeAudio.status }; },
};
// The owners' ride: the house itself, as its own page has it (hayride-solo.js), and the wagon it had before.
const hayrideDiagnostics = { open: openHayrideRide, close: exitHayrideRide, back: () => hayrideNight.back(), night: hayrideNight, get house() { return hayrideNight.house; }, get status() { return hayrideNight.house.state; } };
const oldWagonDiagnostics = { open: openOldWagon, start: startHayrideRide, pause: pauseHayrideRide, close: exitHayrideRide, restart: replayHayrideRide, advance: seconds => scene.advanceHayrideRide(seconds), hold: on => scene.holdHayrideRide(on), get status() { return scene.hayrideRideStatus; } };
window.PumpkinVoxel = { idleBreak, village: villageGame, openVillage, lifeActivity, playControls, interactAsPlayer, followHomeGoal, openCarving, closeCarving, get carvingUI() { return carvingUI; }, tendGardenBed, get fishingUI() { return fishingUI; }, get padArrange() { return padArrange; }, startFishing, emptyLakeTraps, maze: mazeDiagnostics, hayride: hayrideDiagnostics, oldHayride: oldWagonDiagnostics, state: () => state, scene, intro, notice, openSheet, closeSheet, enterRoom, enterShop, enterEstate, enterFoyer, leavePlace, openEstateSheet, openHollowSheet, openFoyerSheet, openHayrideSheet, focusHayride, openCookingSheet, openShopSheet, enterKitchen, estateTools, foyerTools, tools: home.tools, audio, narration, levelCelebration: celebration, advance, rules: M, save };
installPremiumIcons().then(loaded=>{document.body.dataset.premiumIcons=String(loaded);});
$("place-decorate").innerHTML=premiumIcon("exterior")+"Decorate";
document.body.dataset.ready = "true";
if (M.shouldShowIntro(state)) intro.play();
