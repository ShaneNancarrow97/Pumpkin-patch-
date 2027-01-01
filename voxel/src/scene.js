import { fountainStar, createFountainBursts } from './fountain-effects.js';
import { createFollowCameraRig } from "./follow-camera.js";
import { truckGuestPose } from './content/cooking-visits.js';
import { buildVillageGateway } from './farm-village-gate.js';
import { villageGateway } from './content/village-gateway.js';
import { createMaisie, maisieTextures } from "./maisie.js";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GradeShader, applyGrade, FARM_GRADE } from "./picture-grade.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { normaliseVillageGraphics, villagePostProfile, scaleVillageGrade, villageShadowMapSize } from "./village-graphics.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { renderSizing, validRenderQuality } from "./render-quality.js";
import { createPacer } from "./frame-pacing.js";
import { createResolutionGovernor } from "./dynamic-resolution.js";
import { createFarmAtmosphere } from "./farm-atmosphere.js";
import { groundLight } from "./ground-light.js";
import { farmTall, clearYaw, createSightline } from "./farm-sight.js";
import { Voxels, seeded, vary } from "./voxels.js";
import { createSandy, sandyTextures } from "./sandy.js";
import { specialSpriteReady, specialSpriteTexture } from "./special-sprites.js";
import { cocoaProp, takeawayCup } from "./cocoa-props.js";
import { customerBag, disposeCustomerBag } from "./customer-bag.js";
import { pumpkinTemplate, pinataTemplate, sproutTemplate, bigPumpkin } from "./pumpkins.js";
import { plotShape } from "./content/pumpkin-shapes.js";
import { MAP, PLOTS, BIG_PUMPKIN, SHOP, HOMES, ROUTE_IN, ROUTE_OUT, PITCH, buildWorld, signBoard, postSign } from "./world.js";
import { buildBackdrop } from "./farm-backdrop.js";
import { createReadyGlow } from "./ready-glow.js";

import { buildVisitor, animateWalk } from "./characters.js";
import { loadSprites, spriteCharacter, animateSprite, animateSkyla } from "./sprite-voxels.js";
import { ownerFigure, ownersLoading, ownerTextures } from "./owners/owner-actor.js";
import { dressFarm } from "./ground-light.js";
import { loadSpriteSheets, spriteActor, spriteVisitor, seatedVisitor, animateVisitor, portraitURL } from "./sprite-actors.js";
import { VARIETIES, VISIT, visitorLeaveSeconds, visitorBonus, openPlots, activeLook, counterSide, cleanLitter, storyObjectsHere } from "./model.js";
import { createPlaces, ORIGIN } from "./places.js";
import { projectWallRay } from "./wall-drag.js";
import { INTERIOR } from "./interiors.js";
import { loadDecor } from "./decor.js";
import { GRID } from "./model.js";
import { createFestivalWorld } from "./festival-meadow-world.js";
import { createHayrideWorld } from "./hayride-world.js";
import { createHayrideScares } from "./hayride-scares.js";
import { HAYRIDE_SITE, hayrideGuestPose } from "./content/hayride-layout.js";
import { fieldWidth, MEADOW, MEADOW_EXIT, CHAT_SPOTS } from "./content/festival-meadow.js";
const DANCE = CHAT_SPOTS.find((spot) => spot.id === "dancefloor");
import { cameraLayout, controlledRoomFraming, farmVerticalLimits } from "./camera-layout.js";
import { createHouseEstateView } from "./house-estate-view.js";
import { createGardenPlay } from "./garden-play.js";
import { createVillageView } from "./village-view.js";
import { createVillageRenderer } from "./rendering/village-renderer.js";
import { captureVillageMap } from "./village-map-snapshot.js";
import { letterPage } from "./village-models.js";
import { createCarvingView } from "./carving-view.js";
import { HOLLOW_PROPERTY } from "./content/hollow-house.js";
import { createFarmExpansion } from "./farm-expansion-world.js";
import { createWilds, WILDS } from "./wilds.js";
import { buildLake, buildJetty } from "./farm-lake.js";
import { createFarmAir } from "./farm-air.js";
import { createCookingWorld } from "./cooking-world.js";
import { createCarvingStandWorld, STAND_SITE } from "./carving-stand-world.js";
import { farmRoute } from "./farm-ways.js";
import { BARN } from "./content/farm-plan.js";
import { createFarmBarn } from "./farm-barn.js";
import { buildFoodProp } from "./food-props.js";
import { COOKING_SITE } from "./content/cooking-layout.js";
import { createActionFx } from "./action-fx.js";
import { fieldDepth, extendFarmRoute, DROP, patchShape, COUNTER_GAP, PATCH, FARM_FURNITURE } from "./content/farm-layout.js";
import { createHollowFarm } from "./hollow-house-farm.js";
import { createMazeRideView } from "./maze-ride-view.js";
import { createHayrideView } from "./hayride-view.js";
import { createFoyerView } from "./foyer-view.js";
import { createAmbience } from "./ambience.js";
import { createGuideMoth } from "./farm-guide-moth.js";
import { mistClearings } from "./content/ambience.js";
import { playerOrbitStep, createPlayerControl } from "./player-control.js";
import { playerDirectionTextures } from "./player-sprite-directions.js";
import { animateAutonomousOwner } from "./owner-walk-motion.js";
import wateringCanURL from "../assets/sprite-watering-can.webp";
import { createCleanlinessView } from "./cleanliness-view.js";

const WALK = 2.4;

function routeLength(route) { let n = 0; for (let i = 1; i < route.length; i++) n += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]); return n; }
function along(route, d) {
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i], step = Math.hypot(bx - ax, bz - az);
    if (d <= step) { const t = step ? d / step : 0; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: bx - ax, dz: bz - az }; }
    d -= step;
  }
  const [x, z] = route[route.length - 1]; return { x, z, dx: 0, dz: 1 };
}

const FARM_EXPOSURE = 1.16;                                               // the farm's own; rooms, rides and the village set theirs
export function createScene(canvas, state, hooks) {
  const lookListeners = new Set();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // Foldables get the same detail as other high-density displays. A pixel
  // budget protects large viewports; a lower quality is an explicit choice.
  const touchDevice = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  let renderQuality = "sharp", tvProfile = false, menuOpen = false, gpuName;
  renderer.setPixelRatio(renderSizing(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio, renderQuality).pixelRatio);
  // Automatic detail keeps its own level for the village and for everywhere else: their loads differ.
  const governors = { village: createResolutionGovernor(), other: createResolutionGovernor() };
  const governorHere = () => view.place === "village" ? governors.village : governors.other;
  const detailScale = () => renderQuality === "auto" ? governorHere().scale : 1;
  const sizingHere = (close = view.place === "carving", tv = tvProfile) => renderSizing(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio, renderQuality, close, tv, detailScale());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = FARM_EXPOSURE;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(WILDS.haze);
  scene.fog = new THREE.Fog(WILDS.haze, 60, 110);

  // Night over the farm: a low violet sky, moonlight from the north-east, and a breath of warmth from the viewer's
  // side so faces read. The lanterns own the rest (farm-atmosphere.js). Rooms borrow the three at their own strength
  // (`indoors`, places.js), so the farm's evening can deepen without dimming a single room.
  const sky = new THREE.HemisphereLight(0xb8b2ea, 0x84606a, 1.42);
  sky.userData.indoors = { intensity: .494, color: 0x8a7ac8, groundColor: 0x3a2830 };
  scene.add(sky);
  const moon = new THREE.DirectionalLight(0xffeedd, 1.75);
  moon.userData.indoors = { intensity: .26 };
  moon.position.set(34, 32, -14); moon.target.position.set(20, 0, 13);
  moon.castShadow = true;
  moon.shadow.mapSize.set(touchDevice ? 1024 : 2048, touchDevice ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 27, bottom: -27, near: 1, far: 90 });
  moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03;
  moon.shadow.autoUpdate = false;                                       // redrawn every other frame (tick)
  scene.add(moon, moon.target);
  const fill = new THREE.DirectionalLight(0xffcf9a, .3);
  fill.userData.indoors = { intensity: .12 };
  fill.position.set(18, 20, 44); fill.target.position.set(20, 0, 13);
  scene.add(fill, fill.target);

  const world = buildWorld();
  scene.add(world.group);
  // Where the farm's lamps hang. Their light is baked over the ground and everything
  // on it (farm-atmosphere.js), so the farm draws with no point light at all, the
  // biggest saving on a phone.
  const lamps = world.lights.map((l) => ({ x: l.x, y: l.y, z: l.z }));
  // The far shore: sky, moon, castle, village and lake, with the mist drifting
  // over the farm and the lake and its lights alive (ambience.js).
  const backdrop = buildBackdrop(PITCH), ambience = createAmbience(scene, backdrop);
  // The mist thins over the pumpkins and clears round the buildings, wherever the field has grown to.
  const clearMist = () => ambience.setClearings(mistClearings({ patch: patchShape(state.upgrades.plots), shop: SHOP, bigPumpkin: BIG_PUMPKIN, hollow: HOLLOW_PROPERTY, meadow: state.festival?.meadow ? MEADOW : null }));
  clearMist();
  scene.add(backdrop);

  // Signs.
  const shopSign = signBoard("Skyla’s Shop", "the honest pumpkin", 4.3);   // on the front gable, under its lit crescent
  shopSign.position.set(SHOP.x, 5.24, SHOP.z + 1.04); shopSign.userData = { type: "shop" }; scene.add(shopSign);

  // The big pumpkin.
  const big = new THREE.Group(), pumpkinTilt = new THREE.Group(), pumpkinArt = bigPumpkin();
  pumpkinArt.position.y = -1.3; pumpkinTilt.position.y = 1.3; pumpkinTilt.rotation.x = -0.24;
  pumpkinTilt.add(pumpkinArt); big.add(pumpkinTilt);
  big.position.set(BIG_PUMPKIN.x, 0.5, BIG_PUMPKIN.z);
  scene.add(big);

  // Plots: mound, sprout, a pumpkin per variety, a glow when ripe, a hit box.
  const pumpkins = VARIETIES.map((_, i) => pumpkinTemplate(i)), sprout = sproutTemplate(), pickables = [shopSign];
  // Soft round glow for ripe pumpkins, drawn once.
  const glowCanvas = document.createElement("canvas"); glowCanvas.width = glowCanvas.height = 64;
  const gc = glowCanvas.getContext("2d"), grad = gc.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(1, "rgba(255,255,255,0)");
  gc.fillStyle = grad; gc.fillRect(0, 0, 64, 64);
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
  const tapHalo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshBasicMaterial({ color: 0xffac59, map: glowTexture, transparent: true, opacity: .13, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  tapHalo.rotation.x = -Math.PI / 2; tapHalo.position.set(BIG_PUMPKIN.x, .51, BIG_PUMPKIN.z); scene.add(tapHalo);
  const plots = PLOTS.map((p, i) => {
    const g = new THREE.Group(); g.position.set(p.x, 0.04, p.z); g.userData.moves = true;
    // The bed itself is part of the ground (ground.js); the plot holds what grows in it.
    const sp = sprout.clone(); sp.position.y = 0.18; g.add(sp);
    // Each plot grows its own shape (content/pumpkin-shapes.js), so the patch isn't all one pumpkin.
    const pk = VARIETIES.map((_, v) => { const m = pumpkinTemplate(v, 0.62, plotShape(i)).clone(); m.position.y = 0.18; m.userData.fountainTop=new THREE.Box3().setFromObject(m).max.y; g.add(m); return m; });
    const star=fountainStar();g.add(star);
    // A piñata grows in fiesta stripes instead (rules/pinata.js).
    const pinata = pinataTemplate(0.62, plotShape(i)).clone(); pinata.position.y = 0.18; pinata.visible = false; g.add(pinata);
    const locked = new Voxels(); for (let k = 0; k < 5; k++) locked.box(-0.6 + k * 0.28, 0.18, -0.1 + (k % 2) * 0.2, 0.18, 0.12, 0.18, 0x3d5a2a);
    const lockedVines = locked.build(); g.add(lockedVines);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.6; hit.userData = { type: "plot", index: i }; g.add(hit); pickables.push(hit);
    scene.add(g);
    return { g, sp, pk, pinata, lockedVines, star };
  });
  const readyGlow = createReadyGlow(scene, PLOTS);
  const fountainBursts=createFountainBursts(scene,pumpkinTemplate);
  const festivalWorld = createFestivalWorld({ scene, state, world, signBoard, createCashier: createSandy });
  const farmExpansion = createFarmExpansion(state, world);
  // Hills, a treeline and the roads beyond, fading into the night (wilds.js).
  const wilds = createWilds(scene, state);
  const hollowFarm = createHollowFarm(scene, state, signBoard, lamps);
  const hayrideWorld = createHayrideWorld({ scene, state, world, signBoard, createScares: createHayrideScares });
  const cookingWorld = createCookingWorld({ scene, state, world, signBoard, lamps, createMaisie, visitorModel: kind => visitorModel(kind), seatedVisitor: kind => seatedVisitor(sheets,kind), animate: (...args) => animateFigure(...args) });
  let carvingStand = null;  // built once the pickables exist, below
  const farmViewWidth = () => Math.max(fieldWidth(state), state.kitchen?.purchased ? COOKING_SITE.bounds.x1 : 0, villageGateway(state).x+2.4);
  const bigHit = new THREE.Mesh(new THREE.BoxGeometry(4, 3.6, 4), new THREE.MeshBasicMaterial({ visible: false }));
  bigHit.position.set(BIG_PUMPKIN.x, 1.8, BIG_PUMPKIN.z); bigHit.userData = { type: "pumpkin" }; scene.add(bigHit);
  carvingStand = createCarvingStandWorld({ scene, state, signBoard, pickables, lamps, ground: world.group, seatedVisitor: (kind) => seatedVisitor(sheets, kind), animate: (...args) => animateFigure(...args) }); pickables.push(bigHit);
  const farmBarn = createFarmBarn(scene, state); pickables.push(farmBarn.hit);
  const shopHit = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 5.5), new THREE.MeshBasicMaterial({ visible: false }));
  shopHit.position.set(SHOP.x, 2.5, SHOP.z + 0.4); shopHit.userData = { type: "shop" }; scene.add(shopHit); pickables.push(shopHit);
  const homesteadArch = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5, 1), new THREE.MeshBasicMaterial({ visible: false })); homesteadArch.position.set(20, 2.5, 3); homesteadArch.userData = { type: "home" }; scene.add(homesteadArch); pickables.push(homesteadArch);
  const villageRoad=buildVillageGateway(signBoard,state,{onLamp:(i,n)=>hooks.onRoadLamp?.(i,n)});scene.add(villageRoad.root);pickables.push(villageRoad.hit);


  // Shane and Natalie are modelled (owners/owner-actor.js) in their own clothes; in a costume they, and always Skyla and
  // the visitors, are drawn with the main game's
  // sprites (sprite-actors.js), or, with "Voxel characters" on in Settings,
  // built from voxels (sprite-voxels.js, and the hand-built neighbours in
  // characters.js). Both load in the background.
  let voxelCharacters = false, pixels = null, sheets = null, skyla = null, paying = 0;
  const ready = () => (voxelCharacters ? pixels : sheets);
  // Shane and Natalie wear whatever is on in the wardrobe.
  const character = (who) => {
    if (!ready() || who === "natalie" && state.wardrobe.equipped.natalie === "natalie-wheelchair" && !sheets) return null;
    const look = who === "skyla" ? undefined : activeLook(state, who), outfit = who === "skyla" ? undefined : state.wardrobe.equipped[who];
    const solid = who !== "skyla" && !voxelCharacters ? ownerFigure(who, { look, outfit }) : null; if (solid) return solid;
    const m = voxelCharacters && outfit !== "natalie-wheelchair" ? spriteCharacter(pixels, who, look, outfit, sheets) : spriteActor(sheets, who, look, outfit);
    m.userData.kind = who === "skyla" ? "skyla" : "person";
    return m;
  };
  const visitorModel = (kind) => {
    const sprite = sheets !== null && (!voxelCharacters || kind >= 5), m = sprite ? spriteVisitor(sheets, kind) : buildVisitor(kind % 5);
    if (!sprite) m.traverse((o) => o.isMesh && (o.castShadow = true));
    m.userData.kind = "visitor"; m.userData.sprite = sprite;
    return m;
  };
  // The lanterns' pools and halos, once everything that lights the farm stands (farm-atmosphere.js), and a last grade.
  let litLamps = [], mothsTake = null;
  const farmAtmosphere = createFarmAtmosphere({ scene, lamps, still: () => !!hooks.villageReducedMotion?.(), onLamps: (list) => { litLamps = list; mothsTake?.(list); } });
  scene.userData.grade = FARM_GRADE;
  const ownerTowardCamera = new THREE.Vector3();
  // Only owners receive travel data. Visitors, pets and home interaction poses
  // keep their own animation paths, while autonomous owners share play's gait.
  const animateFigure = (m, t, moving, offset = 0, dx = 0, isPaying = false, travel = null) => {
    const u = m.userData;
    if (u.kind === "skyla") animateSkyla(m, t, isPaying);
    else if (u.kind === "visitor") (u.sprite ? animateVisitor(m, t, moving, dx) : animateWalk(m, t, moving));
    else if (u.solid) u.live({ time: t, moving, yaw: moving ? null : travel?.rest ?? null, deed: travel?.deed ?? null, look: travel?.look ?? null, calm: !!hooks.villageReducedMotion?.() });
    else {
      animateSprite(m, t, moving, dx, offset);
      if (!travel || !u.playerAnimate) return;
      const viewCamera = travel.camera ?? active();
      if (viewCamera.isOrthographicCamera) { viewCamera.getWorldDirection(ownerTowardCamera); ownerTowardCamera.negate(); }
      else ownerTowardCamera.set(viewCamera.position.x - m.position.x, 0, viewCamera.position.z - m.position.z);
      animateAutonomousOwner(u, { ...travel, moving, towardCamera: ownerTowardCamera, time: t });
    }
  };
  function placeSkyla() {
    if (!ready()) return;
    if (skyla) { scene.remove(skyla); skyla.userData.dispose?.(); }
    skyla = character("skyla");
    skyla.position.set(SHOP.x + 1.1, 1.3, SHOP.counterZ - 0.2);
    scene.add(skyla);
  }
  function placeCharacters() {
    placeSkyla(); placeActor("natalie"); placeActor("shane");
    warm(...playerDirectionTextures([state.wardrobe.equipped.shane,state.wardrobe.equipped.natalie]));
    for (const entry of visitorModels.values()) { scene.remove(entry.m); disposeCustomerBag(entry.bag); disposeCustomerBag(entry.cup); disposeCustomerBag(entry.snack); disposeCustomerBag(entry.dish); entry.m.userData.dispose?.(); }
    visitorModels.clear();                                                            // rebuilt in the new style next frame
    const inside = places.place;
    if (inside?.kind === "room") places.enterRoom(inside.id);
    else if (inside?.kind === "shop") places.enterShop();
  }
  loadSprites().then((data) => { pixels = data; if (voxelCharacters) placeCharacters(); }).catch(() => hooks.onSpriteError?.());
  // The voxel figures are built from these sheets too, in more detail, once they arrive.
  Promise.all([loadSpriteSheets(), ownersLoading()]).then(([data]) => {
    sheets = data; warm(...ownerTextures()); if (!voxelCharacters || pixels) placeCharacters();
    warm(...["visitors", "horrorVisitors", "court", "seated", "natalie-wheelchair", "skyla", "natalie", "shane"].map((name) => data[name]?.texture)); warmShaders();
  }).catch(() => hooks.onSpriteError?.());
  specialSpriteReady.then(() => warm(specialSpriteTexture()));

  // Shane and Natalie.
  const actors = {};
  function placeActor(who) {
    const old = actors[who];
    if (!ready()) return;
    const model = character(who);
    model.position.set(old?.model.position.x ?? HOMES[who].x, 0.04, old?.model.position.z ?? HOMES[who].z);
    if (model.userData.solid) { dressFarm(model); model.userData.face(old?.model.userData.motion?.yaw ?? 0); }
    if (model.userData.facing) model.scale.x = old?.model.scale.x ?? 1;
    if (old) { scene.remove(old.model); old.model.userData.dispose?.(); }
    const hit = old?.hit ?? new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.1), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData = { type: "talk", who };
    if (!old) { scene.add(hit); pickables.push(hit); }
    scene.add(model);
    actors[who] = { model, hit, queue: old?.queue ?? [], delivery: old?.delivery ?? null, moving: false, work: 0, dx: 0, deed: null };
  }
  const nearestActor = (x, z) => Object.entries(actors).filter(([who,a]) => (!player.state().enabled || who !== player.state().who) && (!a.delivery || !a.queue.length)).map(([,a])=>a).sort((a, b) => (Math.hypot(a.model.position.x - x, a.model.position.z - z) + a.queue.length * 4) - (Math.hypot(b.model.position.x - x, b.model.position.z - z) + b.queue.length * 4))[0];

  // While one owner is played, the other keeps the farm going: walks to litter
  // no caretaker is on and tidies it, or else strolls between the patch, the
  // big pumpkin and the stall and lingers a while. Never in a parcel walk.
  let partnerAt = 0, strollAt = 0;
  const STROLL = () => [{ x: BIG_PUMPKIN.x + 2.2, z: BIG_PUMPKIN.z + .8 }, ...PLOTS.slice(0, openPlots(state)).filter((_, i) => i % 3 === 0).map((p) => ({ x: p.x + .9, z: p.z + .6 })), { x: SHOP.x - 2, z: SHOP.z + 3.9 }, { x: 33, z: 16.85 }, { x: BARN.door[0], z: BARN.door[1] + .8 }, { x: -2.3, z: 14.9 }, HOMES.natalie, HOMES.shane];
  function partnerChores() {
    const ps = player.state();
    if (!ps.enabled || view.place || state.paused || time < partnerAt) return;
    const who = ps.who === "shane" ? "natalie" : "shane", a = actors[who];
    if (!a || a.queue.length || a.delivery || a.work > 0) return;
    partnerAt = time + .8;
    const pos = a.model.position, claimed = new Set((state.cleanliness?.janitors ?? []).map((j) => j.target));
    const near = (state.cleanliness?.litter ?? []).filter((p) => !claimed.has(p.id) && p.x > 1 && p.x < MAP.w - 1 && p.z > 1 && p.z < fieldDepth(state) - .5).sort((p, q) => Math.hypot(p.x - pos.x, p.z - pos.z) - Math.hypot(q.x - pos.x, q.z - pos.z))[0];
    if (near) { a.queue.push({ x: near.x + .45, z: near.z + .25, tidy: near.id, wait: 1.1 }); return; }
    if (time < strollAt) return;
    const spots = STROLL(), pick = spots[Math.floor((time * 7.31) % spots.length)];
    if (Math.hypot(pick.x - pos.x, pick.z - pos.z) < 1.5) return;
    a.queue.push({ ...pick, wait: 3 + (time * 3.7) % 4 }); strollAt = time + 9;
  }

  // The existing Shane figure receives a parcel along the east path. Never
  // spawn a second copy or interrupt a crop task; Natalie keeps helping.
  const receivedOrders = new Set();
  function receiveDelivery() {
    if (state.paused) return;
    const order = state.kitchen?.orders?.[0], a = actors.shane;
    if (player.state().enabled && player.state().who === "shane") return;
    if (!order || !a || receivedOrders.has(order.id) || a.queue.length) return;
    if (!(order.phase === "travelling" || order.phase === "unloading" || order.phase === "ordered" && order.remaining <= 15)) return;
    if (Math.hypot(a.model.position.x - HOMES.shane.x, a.model.position.z - HOMES.shane.z) > 1) return;
    const way = [{ x: 28.7, z: 16.6 }, { x: 30.2, z: 15.6 }, { x: 31.6, z: 12.6 }, { x: 35, z: 10.6 }, { x: 38, z: 8.6 }, { x: 39.65, z: 6 }, { x: 39.65, z: 4.45, receive: order.id }];
    a.delivery = order.id;
    a.queue.push(...way, ...way.slice(0, -1).reverse(), { ...HOMES.shane });
    receivedOrders.add(order.id);
    if (receivedOrders.size > 64) receivedOrders.delete(receivedOrders.values().next().value);
  }

  // Elowen's windblown page crosses back to the farm with the same saved quest.
  const farmPages = new Map();
  function syncFarmPages() {
    const wanted = storyObjectsHere(state, "farm"), ids = new Set(wanted.map(p => p.id));
    for (const [id, page] of farmPages) if (!ids.has(id)) {
      scene.remove(page.group, page.hit); pickables.splice(pickables.indexOf(page.hit), 1);
      page.group.traverse(o => { o.geometry?.dispose?.(); if(o.material)[].concat(o.material).forEach(m => m.dispose()); }); page.hit.geometry.dispose(); page.hit.material.dispose(); farmPages.delete(id);
    }
    for (const page of wanted) if (!farmPages.has(page.id)) {
      const group = letterPage(), hit = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1, 1.3), new THREE.MeshBasicMaterial({ visible: false }));
      group.position.set(page.x, .15, page.z); hit.position.set(page.x, .5, page.z); hit.userData = { type: "village-page", id: page.id };
      scene.add(group, hit); pickables.push(hit); farmPages.set(page.id, { group, hit });
    }
    for (const page of farmPages.values()) { page.group.position.y = .15 + Math.sin(time * 2.3) * .04; page.group.rotation.y = Math.sin(time * .9) * .3; }
  }

  // Visitors.
  const visitorModels = new Map(), outLen = routeLength(ROUTE_OUT), meadowOutLen = routeLength(MEADOW_EXIT);
  const guestHitGeometry = new THREE.BoxGeometry(1.15, 2.2, .9), guestHitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const carried = pumpkins.map((t) => { const m = t.clone(); m.scale.setScalar(0.5); return m; });

  // The cottage's rooms and the shop floor (places.js).
  const places = createPlaces({ scene, state, character, visitorModel, pumpkinTemplate, animate: animateFigure });
  // A picture goes to the graphics card the first time it's drawn, and a shader
  // compiles the first time something needs it; either holds up that frame.
  // Sandy's blink and serving poses, the horror guests' sheet and the Baron's
  // were the worst, at 30 to 60 ms each. Each loaded picture is sent ahead
  // instead, one a frame, and the farm's shaders, with their indoor variants,
  // compile in the background once the characters are in.
  const warming = new Set();
  const warm = (...textures) => textures.forEach((t) => t?.isTexture && warming.add(t));
  function warmNext() { for (const t of warming) if (t.version > 0 && t.image) { renderer.initTexture(t); warming.delete(t); return; } }
  // The village's own shaders compile in the background as it opens, and its pictures go up one a frame,
  // so the first walk round doesn't stop at each new material. WebGPU builds its own; this is for WebGL.
  let villageWarmed = "";
  const TEXTURE_SLOTS = ["map", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "alphaMap", "bumpMap", "lightMap", "envMap"];
  function warmVillage() {
    if (view.place !== "village" || villageRenderer.shownFrames() !== null) return;
    // Where WebGPU is about to take over, WebGL's programs would go unused.
    if (villageGraphics.villageRenderer !== "webgl" && typeof navigator !== "undefined" && navigator.gpu && villageRenderer.status.stage !== "fallback") return;
    const post = villagePostProfile(villageGraphics.villagePost).enabled, key = `${post}|${renderer.shadowMap.enabled}`;
    if (villageWarmed === key) return;
    const first = !villageWarmed; villageWarmed = key;
    const target = renderer.getRenderTarget();
    try { renderer.setRenderTarget(post ? composer.readBuffer : null); renderer.compileAsync(villageView.scene, villageView.camera).catch(() => {}); }
    catch { /* a compile problem shows when the material is drawn, as before */ }
    finally { renderer.setRenderTarget(target); }
    if (first) villageView.scene.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) for (const slot of TEXTURE_SLOTS) warm(m[slot]); });
  }
  function warmShaders() {
    // Compiled for where the farm is drawn (the glow pass's buffer, or the
    // screen), or none of them would match.
    const compile = () => { const target = renderer.getRenderTarget(); renderer.setRenderTarget(bloomOn ? composer.readBuffer : null); const done = renderer.compileAsync(scene, camera); renderer.setRenderTarget(target); return done; };
    compile().then(() => places.withKeyLight(compile)).catch(() => {});
  }
  warm(...sandyTextures, ...maisieTextures);
  warm(...places.petTextures);
  const wateringTexture=new THREE.TextureLoader().load(wateringCanURL);wateringTexture.colorSpace=THREE.SRGBColorSpace;warm(wateringTexture);
  const cleanlinessView = createCleanlinessView({ scene, state, warm });
  loadDecor().then(() => places.refresh()).catch(() => hooks.onSpriteError?.());

  // Leaves, fireflies, moths, the fire, smoke and bats (farm-air.js).
  const farmAir = createFarmAir(scene, { fire: FARM_FURNITURE.fire, bounds: { x0: -8, x1: 42, z0: 1, z1: 25 + DROP } });
  mothsTake = farmAir.lamps; mothsTake(litLamps);

  // Camera: orthographic, looking down at a gentle angle, pannable and zoomable.
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  // Indoors: a perspective camera in front of the room, like the main game's room view.
  const roomCam = new THREE.PerspectiveCamera(INTERIOR.fov, 1, 0.1, 200);
  const estateView = createHouseEstateView(canvas, state, { onPick: what => hooks.onPick(what), editing: () => hooks.estateEditing?.(), gesture: hooks.estateGesture, blocked: () => document.body.classList.contains("menu-open") || !document.getElementById("level-celebration").hidden });
  const gardenPlay = createGardenPlay({ view: estateView, state, character });
  const villageView = createVillageView(canvas, state, {
    onPick: what => hooks.onVillagePick?.(what), blocked: () => view.place !== "village" || !!hooks.villageBlocked?.(),
    editing: () => !!hooks.villageEditing?.(),
    gesture: { pose: () => hooks.villageGesture?.()?.pose(), busy: () => !!hooks.villageGesture?.()?.busy(), begin: () => hooks.villageGesture?.()?.begin(), drag: (x,z) => hooks.villageGesture?.()?.drag(x,z), turn: deg => hooks.villageGesture?.()?.turn(deg), end: cancelled => hooks.villageGesture?.()?.end(cancelled) },
    residentsPaused: () => !!hooks.villageEditing?.(), reducedMotion: () => !!hooks.villageReducedMotion?.(), atmosphereBudget: () => hooks.villageAtmosphereBudget?.() ?? "full",
  });
  const villageRenderer = createVillageRenderer({ canvas, onFallback: () => { villageView.scene.traverse(object => { if (object.isLight && object.shadow) object.shadow.needsUpdate = true; }); warmVillage(); } });
  // The bench's view reports to main.js through hooks.carving (cuts, the lid, seeds, sounds).
  const carve = (name) => (...args) => hooks.carving?.[name]?.(...args);
  const carvingView = createCarvingView(canvas, state, Object.assign(Object.fromEntries(["onCut", "onEtch", "onFree", "onFreeMiss", "onLid", "onScooped", "onRevealed", "onTool", "onProgress", "sound", "feel"].map((n) => [n, carve(n)])), { blocked: () => document.body.classList.contains("menu-open") }));
  const foyerView = createFoyerView(canvas, state, { onPick: what => hooks.onPick(what), visitorModel, animate: animateFigure, blocked: () => document.body.classList.contains("menu-open") || !document.getElementById("level-celebration").hidden, decorating: () => hooks.foyerEditing?.(), wallEditing: () => hooks.foyerWallEditing?.(), gesture: hooks.foyerGesture });
  const mazeView = createMazeRideView(canvas, state, { onCue: cue => hooks.onMazeCue?.(cue), onComplete: status => hooks.onMazeComplete?.(status), onState: status => hooks.onMazeState?.(status), blocked: () => document.body.classList.contains("menu-open") });
  const hayrideView = createHayrideView(canvas, state, { world: hayrideWorld, onCue: cue => hooks.onHayrideCue?.(cue), onComplete: status => hooks.onHayrideComplete?.(status), onState: status => hooks.onHayrideState?.(status), blocked: () => document.body.classList.contains("menu-open") });
  // Play mode on the farm: a low perspective camera close behind the owner, in
  // the manner of a cosy life-sim, rather than the management view's high
  // orthographic shot. Its distance follows the zoom (L2 / R2).
  const followCam = new THREE.PerspectiveCamera(40, 1, 0.3, 160);
  let followOn = false, farSides = false, farmCameraOn = false, farmCameraAdjusted = false;
  // The ground's far sides (ground.js) show only while the play camera can turn.
  function showFarSides(on) { farSides = on; scene.traverse((o) => { if (o.userData.groundFar) o.visible = on; }); }
  const FOLLOW = { pitch: THREE.MathUtils.degToRad(21), near: 7.5, far: 19 };
  // The buildings it keeps out of, and how it keeps the walker in sight past them (farm-sight.js).
  const sightline = createSightline(); let tall = [], tallKey = "";
  const standing = () => { const k = [state.carvingStand?.built, state.kitchen?.purchased, state.festival?.meadow, state.festival?.cocoa?.level].join(); if (k !== tallKey) { tallKey = k; tall = farmTall(state); } return tall; };
  const farmFollow = createFollowCameraRig({ clearYaw: (at, yaw, pitch, distance) => clearYaw(at, yaw, pitch, distance, standing()), pitch: FOLLOW.pitch, distance: 14, minDistance: FOLLOW.near, maxDistance: FOLLOW.far, minPitch: THREE.MathUtils.degToRad(7), maxPitch: THREE.MathUtils.degToRad(66) });
  const active = () => view.place === "village" ? villageView.camera : view.place === "carving" ? carvingView.camera : view.place === "hayride" ? hayrideView.camera : view.place === "maze" ? mazeView.camera : view.place === "estate" ? estateView.camera : view.place === "foyer" ? foyerView.camera : view.place ? roomCam : followOn ? followCam : camera;
  const activeScene = () => view.place === "village" ? villageView.scene : view.place === "carving" ? carvingView.scene : view.place === "hayride" ? hayrideWorld.rideScene : view.place === "maze" ? mazeView.scene : view.place === "estate" ? estateView.scene : view.place === "foyer" ? foyerView.scene : scene;
  const view = { x: (fieldWidth(state) + HOLLOW_PROPERTY.westEdge) / 2, z: 8.4, zoom: 1, place: null, reach: { x: 0, z: 0 } };
  // The optional orbit follows the owner; the management view stays canonical.
  const playerOrbit = { yaw: 0, pitch: PITCH }, playerLook = { x: 0, z: 0 };
  const orbitTarget = new THREE.Vector3();
  const orbitGround = buildLake(backdrop, WILDS.haze); scene.add(orbitGround, buildJetty());     // the lake and its jetty, and past the wilds only night
  const orbitBackdrop = backdrop.userData.around; scene.add(orbitBackdrop);   // the same shore, all the way round the walker
  const billboards = new Map(); let nextBillboardScan = -1, hadOrbit = false;
  function orbiting(){return player.state().enabled && (!view.place || view.place==='room');}
  // Register flat cast as they arrive, then rotate only that small set per frame.
  function faceCast(yaw,pitch,inside,now){
    if(now>=nextBillboardScan){nextBillboardScan=now+1;scene.traverse(o=>{const lean=o.children[0];if(o.isGroup&&lean?.isGroup&&lean.children.some(m=>m.isMesh&&m.geometry?.type==='PlaneGeometry'&&m.customDepthMaterial)&&!billboards.has(o))billboards.set(o,{yaw:o.rotation.y,lean:lean.rotation.x,stretch:lean.scale.y});});}
    for(const [o,base]of billboards){if(!o.parent){billboards.delete(o);continue;}const lean=o.children[0];if(!lean)continue;o.rotation.y=yaw;const angle=inside?INTERIOR.lean:Math.abs(base.lean);lean.rotation.x=-angle;lean.scale.y=1/Math.cos((inside?INTERIOR.pitch:pitch)-angle);}
    places.faceCamera?.(yaw,pitch);
  }
  function restoreCast(){for(const[o,base]of billboards){o.rotation.y=base.yaw;if(o.children[0]){o.children[0].rotation.x=base.lean;o.children[0].scale.y=base.stretch;}}places.faceCamera?.(0,INTERIOR.pitch);}
  const player = createPlayerControl({ scene, state, actors: () => actors, places, getPlace: () => view.place, getCamera: active, animate: animateSprite,
    wateringTexture, garden: gardenPlay, onWay: (way) => hooks.onWay?.(way) ?? false,
    cameraLook(x,y,dt){if(farmCameraOn&&!view.place)return;if(view.place==='estate'){estateView.play.look(x,y,dt);return;}if(view.place==='room')Object.assign(playerOrbit,playerOrbitStep(playerOrbit,x,y,dt,true));else farmFollow.look(x,y,dt);playerLook.x=playerOrbit.yaw;playerLook.z=playerOrbit.pitch-PITCH;},
    cameraZoom(direction){if(view.place==='estate'){estateView.play.zoom(direction);return;}if(touches.size||kept||!direction)return;const l=cameraLayout(canvas.clientWidth),inside=view.place==='room';view.zoom=THREE.MathUtils.clamp(view.zoom*Math.exp(direction*.13),inside?l.roomMinZoom:l.minZoom,inside?1.9:l.maxZoom);frame();},
    cameraReset(pos,inside,heading){if(view.place==='estate'){estateView.play.reset(pos);return;}
      if(inside){playerOrbit.yaw=0;playerOrbit.pitch=INTERIOR.pitch;view.x=pos.x-places.place.w/2;view.z=pos.z-places.place.d*.42;view.zoom=1;}
      else if(followOn&&farmFollow.state.ready)farmFollow.recenter(heading,pos);
      else {view.zoom=viewW>=740?2.3:1.35;farmFollow.reset(pos,{heading,distance:farmFollowDistance()});const f=farmFollow.state;playerOrbit.yaw=f.yaw;playerOrbit.pitch=f.pitch;view.x=f.target.x;view.z=f.target.z;sightline.reset();sightline.step(f.target,f,standing(),0);}
      playerLook.x=playerLook.z=0;frame();},
    follow(pos,dt,inside,motion={}){if(farmCameraOn&&!view.place)return;if(view.place==='estate'){estateView.play.follow(pos,dt);return;}if(touches.size||kept)return;
      if(inside){const k=1-Math.exp(-Math.max(0,dt)*9),tx=pos.x-ORIGIN.room.x-places.place.w/2,tz=pos.z-ORIGIN.room.z-places.place.d*.42;view.x+=(tx-view.x)*k;view.z+=(tz-view.z)*k;}
      else {farmFollow.setDistance(farmFollowDistance());const f=farmFollow.step(pos,dt,motion);view.x=f.target.x;view.z=f.target.z;playerOrbit.yaw=f.yaw;playerOrbit.pitch=f.pitch;playerLook.x=f.yaw;playerLook.z=f.pitch-PITCH;sightline.step(f.target,f,standing(),dt);}
      frame();},
  });
  // The guide moth over the next thing to do (ui/farm-guide.js says what and where).
  const guideMoth = createGuideMoth(); scene.add(guideMoth.group);
  const calmly = () => hooks.villageReducedMotion?.() ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let farmView = null;
  let bloomOn = true, shadowsOn = true;
  let villageGraphics = normaliseVillageGraphics();
  const villageGrade = { saturation: 1, contrast: 1, vignette: 0, shadows: [0, 0, 0], lights: [0, 0, 0] };
  const composer = new EffectComposer(renderer);
  // The scene buffer must match the canvas. Bloom already downsamples its
  // own blur chain; shrinking the composer makes every object look soft.
  let postprocessRatio = renderer.getPixelRatio();
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 0.86);
  // The glow's blur is measured in its own pixels, so a smaller chain spreads
  // every halo wider. In TV mode it's worked out at the size the picture would
  // be drawn without TV mode, so lanterns glow as designed at any density.
  const bloomSize = bloom.setSize.bind(bloom);
  let glowScale = 1;
  bloom.setSize = (w, h) => bloomSize(Math.max(1, Math.round(w * glowScale)), Math.max(1, Math.round(h * glowScale)));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // Canvas MSAA does not apply to offscreen composer targets. FXAA smooths
  // their edges after tone mapping without allocating multisample HDR buffers,
  // but it also softens the sprites' painted detail. At FXAA_BELOW device
  // pixels per CSS pixel and above, the buffer is dense enough without it.
  const antialias = new ShaderPass(FXAAShader), FXAA_BELOW = 1.75; composer.addPass(antialias);
  // A place may ask for its own glow and a final grade (the village does); the farm keeps these.
  const BLOOM = { strength: bloom.strength, radius: bloom.radius, threshold: bloom.threshold };
  const grade = new ShaderPass(GradeShader); grade.enabled = false; composer.addPass(grade);
  const dress = (place = {}, effects = null) => { const b = place.bloom ?? BLOOM; bloom.strength = b.strength * (effects?.bloom ?? 1); bloom.radius = b.radius; bloom.threshold = b.threshold; applyGrade(grade, place.grade ? effects ? scaleVillageGrade(place.grade, effects.grade, villageGrade) : place.grade : null); };
  // The shared WebGL renderer follows the active world's shadow preference.
  // Only a real change invalidates materials; returning home restores its choice.
  function applyShadowMode(on) {
    on = !!on; if (renderer.shadowMap.enabled === on) return;
    renderer.shadowMap.enabled = on;
    for (const world of [scene, estateView.scene, foyerView.scene, mazeView.scene, villageView.scene]) world.traverse(o => {
      if (o.material) for (const material of [].concat(o.material)) material.needsUpdate = true;
      if (on && o.shadow) o.shadow.needsUpdate = true;
    });
  }

  // The room camera: the nearest distance that shows the top of the back wall and
  // the front of the floor, and the room's width (most of it on a narrow phone).
  const probe = new THREE.PerspectiveCamera(), corner = new THREE.Vector3();
  function frameRoom(w, h) {
    // Wide screens show the whole room; a portrait phone shows the back wall's
    // middle, floor to cornice, and drags along to see the rest.
    // Rooms grow with the house, so the room's own size comes from the place.
    const { w: rw, d: rd } = places.place ?? GRID;
    const controlled = orbiting() && view.place === "room";
    const o = ORIGIN[view.place], aspect = w / h, p = controlled ? playerOrbit.pitch : INTERIOR.pitch, layout = cameraLayout(w);
    const half = 3.5 + (rw / 2 + 0.4 - 3.5) * layout.overview;
    // On a phone the framed stretch slides along with the camera, so the room
    // keeps its size as you drag along it (it used to back away to half size).
    const along = !controlled && layout.overview < .95 ? view.x : 0;
    const corners = [[along - half, 5.4, 0], [along + half, 5.4, 0], [along - half, -0.1, rd + 0.3], [along + half, -0.1, rd + 0.3]];
    const yaw=controlled?playerOrbit.yaw:0;
    const target = new THREE.Vector3(o.x + rw / 2 + view.x, controlled ? 1.1 : 2, o.z + rd * 0.42 + view.z), dir = new THREE.Vector3(Math.sin(yaw)*Math.cos(p), Math.sin(p), Math.cos(yaw)*Math.cos(p));
    probe.fov = INTERIOR.fov; probe.aspect = aspect; probe.near = 0.1; probe.far = 200; probe.updateProjectionMatrix();
    const fits = (dist) => {
      probe.position.copy(target).addScaledVector(dir, dist); probe.lookAt(target); probe.updateMatrixWorld();
      for (const [x, y, z] of corners) {
        corner.set(o.x + rw / 2 + x, y, o.z + z).project(probe);
        if (Math.abs(corner.x) > 0.9 || Math.abs(corner.y) > 0.8) return false;
      }
      return true;
    };
    const controlFrame = controlledRoomFraming(w, view.zoom);
    if (controlled) view.zoom = controlFrame.zoom;
    let dist = controlled ? controlFrame.distance : 6;
    if(!controlled)while (dist < 80 && !fits(dist)) dist += 0.25;
    roomCam.fov = INTERIOR.fov; roomCam.aspect = aspect; roomCam.updateProjectionMatrix();
    roomCam.position.copy(target).addScaledVector(dir, dist / view.zoom);
    roomCam.lookAt(target);
    view.roomDist = dist / view.zoom;
  }

  // The selected piece stays clear of the piece bar (home-sheets.js). When the bar or
  // the canvas's edge hides it, the room camera eases along and in or out just far
  // enough to show it, once nothing is pressing on the canvas. A piece already in
  // view leaves the camera where the player put it.
  let kept = null, aimNext = false, glide = null;
  // How far the room camera may slide along the room either way: a phone drags along the wall.
  const roomAlong = () => cameraLayout(canvas.clientWidth).overview < .95 ? (places.place?.w ?? GRID.w) / 2 - 2.8 : 1.5;
  const seen = new THREE.Vector3();
  // Where a box lands on the canvas, in pixels, with the room camera at (x, z).
  function boxOnCanvas(box, x, z) {
    view.x = x; view.z = z; frameRoom(canvas.clientWidth, canvas.clientHeight); roomCam.updateMatrixWorld();
    const r = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity };
    for (let i = 0; i < 8; i++) {
      seen.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(roomCam);
      const sx = (seen.x + 1) / 2 * canvas.clientWidth, sy = (1 - seen.y) / 2 * canvas.clientHeight;
      r.l = Math.min(r.l, sx); r.r = Math.max(r.r, sx); r.t = Math.min(r.t, sy); r.b = Math.max(r.b, sy);
    }
    return r;
  }
  // Where the camera should go to show the kept piece, or null when it already shows.
  function aimAtPiece() {
    const box = places.pieceBox(kept.instance), c = canvas.getBoundingClientRect(), u = kept.bar.getBoundingClientRect();
    if (!box || !u.height) return null;
    const W = c.width, H = c.height, x0 = view.x, z0 = view.z, along = roomAlong(), GAP = 32;
    // The bar on the canvas. The room clears it upwards when the most free canvas is
    // above it (a phone, the Fold), or sideways when that is beside it (a landscape phone).
    const bar = { l: u.left - c.left, r: u.right - c.left, t: u.top - c.top, b: u.bottom - c.top }, low = bar.t * W >= bar.l * H;
    const under = (r, m) => r.r > bar.l - m && r.l < bar.r + m && r.b > bar.t - m && r.t < bar.b + m;
    let r = boxOnCanvas(box, x0, z0), x = x0, z = z0;
    // Clear by a little already (its ring reaches past its box): leave the camera be.
    if (!under(r, 8) && r.l >= 8 && r.r <= W - 8 && r.t >= 8 && r.b <= H - 8) { boxOnCanvas(box, x0, z0); return null; }
    // Each edge rises or slides left as the camera moves out or along: find where it meets its line.
    const meet = (at, edge, line, a, b) => { for (let i = 0; i < 12; i++) { const v = (a + b) / 2; if (at(v)[edge] > line) a = v; else b = v; } return (a + b) / 2; };
    const atZ = v => boxOnCanvas(box, x0, v), atX = v => boxOnCanvas(box, v, z);
    // Up clear of a low bar, backing out past the usual limit (by up to the room's depth)
    // so the front row can; or down from the top, keeping the base in view.
    const bottom = (low && r.r > bar.l && r.l < bar.r ? bar.t : H) - GAP;
    if (r.b > bottom) z = meet(atZ, "b", bottom, z0, Math.max(z0, low ? 1.2 + places.place.d : 1.2));
    else if (r.t < GAP) z = Math.max(meet(atZ, "t", GAP, -1.2, z0), meet(atZ, "b", bottom, -1.2, z0));
    // Then along, clear of the canvas's sides and a bar down the side (sliding past
    // the usual limit, by up to half the room, so the far side can).
    r = boxOnCanvas(box, x0, z);
    const right = (low ? W : bar.l) - GAP, far = low ? along : along + places.place.w / 2;
    if (r.l < GAP) x = meet(atX, "l", GAP, Math.min(x0, -far), x0);
    else if (r.r > right) x = meet(atX, "r", right, x0, Math.max(x0, far));
    boxOnCanvas(box, x0, z0);
    return Math.abs(x - x0) + Math.abs(z - z0) > 0.01 ? { x, z } : null;
  }
  function farmFollowDistance() {
    const l=cameraLayout(viewW),z=THREE.MathUtils.clamp((view.zoom-l.minZoom)/Math.max(.01,l.maxZoom-l.minZoom),0,1);
    return THREE.MathUtils.lerp(FOLLOW.far,FOLLOW.near,z);
  }
  // R3 inspection owns the farm camera without enabling/disabling its owner.
  function setFarmCameraMode(on) {
    farmCameraOn = !!on && !view.place;
    if (farmCameraOn) { glide = null; player.input(0,0); player.cameraInput(0,0); }
    frame(); return farmCameraOn;
  }
  function farmCameraInput({ panX = 0, panY = 0, zoom = 0, dt = 0 } = {}) {
    if (!farmCameraOn || view.place) return false;
    const t = THREE.MathUtils.clamp(Number.isFinite(dt)?dt:0,0,.1);panX=Number.isFinite(panX)?panX:0;panY=Number.isFinite(panY)?panY:0;
    const length=Math.max(1,Math.hypot(panX,panY));panX/=length;panY/=length;zoom=Number.isFinite(zoom)?THREE.MathUtils.clamp(zoom,-1,1):0;
    const current=active(),right=new THREE.Vector3(1,0,0).applyQuaternion(current.quaternion);right.y=0;right.normalize();
    const ahead=current.getWorldDirection(new THREE.Vector3());ahead.y=0;ahead.normalize();
    const speed=THREE.MathUtils.clamp((followOn?farmFollow.state.distance:(camera.right-camera.left)*.55)*.72,3,22),before={x:view.x,z:view.z};
    view.x+=(right.x*panX-ahead.x*panY)*speed*t;view.z+=(right.z*panX-ahead.z*panY)*speed*t;
    const west=state.hayride.purchased?HAYRIDE_SITE.bounds.x0:HOLLOW_PROPERTY.westEdge,depth=state.hayride.purchased?Math.max(fieldDepth(state),HAYRIDE_SITE.bounds.z1):fieldDepth(state);
    view.x=THREE.MathUtils.clamp(view.x,west,farmViewWidth());view.z=THREE.MathUtils.clamp(view.z,0,depth);
    const layout=cameraLayout(viewW);view.zoom=THREE.MathUtils.clamp(view.zoom*Math.exp(zoom*t*1.1),layout.minZoom,layout.maxZoom);
    if(Math.hypot(view.x-before.x,view.z-before.z)>.00001)farmCameraAdjusted=true;
    if(followOn){farmFollow.panTarget(view.x-before.x,view.z-before.z);farmFollow.setDistance(farmFollowDistance());farmFollow.step(player.figure()?.position??new THREE.Vector3(),t,{holdTarget:true});}
    frame();return true;
  }
  function frame() {
    const w = viewW, h = viewH, aspect = w / h;
    // The painted farm panorama has finite edges at the woodland's low camera.
    const control = orbiting();
    backdrop.visible = view.place !== "hayride" && !(control && !view.place);
    orbitGround.visible=orbitBackdrop.visible=control&&!view.place;
    followOn = control && !view.place;
    groundLight.sight.value.w = followOn ? 1 : 0;
    if (followOn !== farSides) showFarSides(followOn);
    renderPass.camera = active();
    renderPass.scene = activeScene();
    renderer.toneMappingExposure = view.place === "maze" ? 1.3 : view.place === "carving" ? 1.2 : view.place ? 1.45 : FARM_EXPOSURE;
    if (view.place === "maze") { mazeView.resize(); return; }
    if (view.place === "hayride") { hayrideView.resize(); return; }
    if (view.place === "village") { villageView.resize(w, h); return; }
    if (view.place === "estate") { estateView.resize(w, h); return; }
    if (view.place === "carving") { carvingView.resize(w, h); return; }
    if (view.place === "foyer") { foyerView.resize(); return; }
    if (view.place) { if(!control)clampView(); frameRoom(w, h); return; }
    // Ease from a phone crop to the whole yard, with room around the edges.
    view.zoom = THREE.MathUtils.clamp(view.zoom, cameraLayout(w).minZoom, cameraLayout(w).maxZoom);
    const span = (cameraLayout(w).farmSpan + (farmViewWidth() - MAP.w - HOLLOW_PROPERTY.westEdge + (fieldDepth(state) - MAP.d) * .8) * cameraLayout(w).overview) / view.zoom, halfW = span / 2, halfH = halfW / aspect;
    camera.left = -halfW; camera.right = halfW; camera.top = halfH; camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    if(!control)clampView();
    const target = new THREE.Vector3(view.x, control?1.05:0, view.z), dist = 60, pitch=control?playerOrbit.pitch:PITCH,yaw=control?playerOrbit.yaw:0;
    camera.position.set(target.x+Math.sin(yaw)*Math.cos(pitch)*dist, target.y+Math.sin(pitch)*dist, target.z+Math.cos(yaw)*Math.cos(pitch)*dist);
    camera.lookAt(target);camera.updateMatrixWorld();
    if(control){
      // Zoomed in is close over the shoulder; zoomed out pulls back and up a little.
      const { pitch: p, distance: d } = sightline.apply({ pitch, distance: farmFollow.state.ready ? farmFollow.state.distance : farmFollowDistance() });
      followCam.aspect = aspect; followCam.fov = aspect < 1 ? 56 : 45; followCam.updateProjectionMatrix();
      target.y = 1.3;
      followCam.position.set(target.x+Math.sin(yaw)*Math.cos(p)*d, target.y+Math.sin(p)*d, target.z+Math.cos(yaw)*Math.cos(p)*d);
      followCam.lookAt(target.x, target.y + .4, target.z); followCam.updateMatrixWorld(); groundLight.sight.value.set(target.x, target.y, target.z, 1);
      backdrop.userData.stand(followCam.position,150);
    }
  }
  let firstResize = true, lastOverview = false;
  // The canvas's size and place on the page, kept from the last resize: read
  // per frame after the DOM has been written, they would force a layout each time.
  let viewW = canvas.clientWidth || 1, viewH = canvas.clientHeight || 1, viewRect = canvas.getBoundingClientRect();
  function resize() {
    const sizing = sizingHere(), w = sizing.width, h = sizing.height;
    viewW = w; viewH = h; viewRect = canvas.getBoundingClientRect();
    glowScale = tvProfile ? sizingHere(view.place === "carving", false).pixelRatio / sizing.pixelRatio : 1;
    if (renderer.getPixelRatio() !== sizing.pixelRatio) renderer.setPixelRatio(sizing.pixelRatio);
    renderer.setSize(w, h, false);
    villageRenderer.resize(w, h, sizing.pixelRatio);
    if (postprocessRatio !== sizing.pixelRatio) { composer.setPixelRatio(sizing.pixelRatio); postprocessRatio = sizing.pixelRatio; }
    composer.setSize(w, h);
    antialias.uniforms.resolution.value.set(1 / sizing.bufferWidth, 1 / sizing.bufferHeight); antialias.enabled = !tvProfile && sizing.pixelRatio < FXAA_BELOW;
    const overview = cameraLayout(w).overview >= 0.95;
    if (!firstResize && overview && !lastOverview && !player.state().enabled) {
      view.zoom = Math.min(view.zoom, 1);
      if (farmView) farmView.zoom = Math.min(farmView.zoom, 1);
    }
    if (firstResize && w < 600 && !view.place) view.x = 15.5;
    firstResize = false; lastOverview = overview;                                                      // portrait: frame the pumpkin and the patch
    frame();
  }
  // A new size starts Automatic detail from the top again.
  let sizedFor = "";
  const resized = () => { if (resting) return; const key = `${canvas.clientWidth}x${canvas.clientHeight}@${window.devicePixelRatio}`; if (key !== sizedFor) { sizedFor = key; governors.village.restart(); governors.other.restart(); } resize(); };
  window.addEventListener("resize", resized);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(resized).observe(canvas);
  resize();

  // Input: drag to pan, wheel or pinch to zoom, tap to act.
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), touches = new Map();
  let drag = null, pinch = null, pieceDrag = null;
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), floorPoint = new THREE.Vector3();
  function inputRay(e) {
    const box = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
    ray.setFromCamera(pointer, active());
  }
  // Wall pieces follow the face under this ray, including crossing a corner.
  // Floor pieces and riders retain their horizontal drag plane.
  // grab: another piece pressed while one is selected, picked up once the finger
  // moves. dragAt: the finger of a piece drag, for sliding the room at the edges.
  let dragWall = null, grab = null, dragAt = null;
  const piecePoint = e => {
    inputRay(e);
    const instance = hooks.selectedPiece?.(), wall = places.pieceWall(instance);
    if (wall) {
      const o = ray.ray.origin, d = ray.ray.direction;
      const point = projectWallRay({ origin: { x: o.x - ORIGIN.room.x, y: o.y, z: o.z - ORIGIN.room.z }, direction: d }, places.place, dragWall ?? wall);
      if (point) dragWall = point.wall;
      return point;
    }
    floorPlane.constant = -places.standHeight(instance);
    return ray.ray.intersectPlane(floorPlane, floorPoint) ? { x: floorPoint.x - ORIGIN.room.x, y: floorPoint.y, z: floorPoint.z - ORIGIN.room.z } : null;
  };
  const worldPerPixel = () => (camera.right - camera.left) / canvas.clientWidth;
  canvas.addEventListener("pointerdown", (e) => {
    if (["estate", "foyer", "maze", "hayride", "carving", "village"].includes(view.place) || e.pointerType === "mouse" && e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId); glide = null;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 1) {
      dragWall = null; grab = null;
      drag = { x: e.clientX, y: e.clientY, vx: view.x, vz: view.z, moved: 0 };
      if (view.place === "room" && hooks.canDragPiece?.()) {
        inputRay(e); scene.updateMatrixWorld(true);
        const selected = hooks.selectedPiece?.(), hits = ray.intersectObjects(places.pickables, false).filter(h => h.object.userData.type === "piece");
        const hit = hits.find(h => h.object.userData.instance === selected);
        const point = hit && piecePoint(e);
        if (point && hooks.onPieceDragStart?.(point)) { pieceDrag = e.pointerId; dragAt = { clientX: e.clientX, clientY: e.clientY }; }
        // Another piece under the finger is picked up as soon as the finger moves
        // (a tap still just picks it, or puts a small piece on it).
        else if (hits.length) grab = { instance: (hits.find(h => h.object.userData.host && h.object.userData.host === hits[0].object.userData.instance) ?? hits[0]).object.userData.instance, clientX: e.clientX, clientY: e.clientY };
      }
    }
    if (touches.size === 2) {
      // A second finger turns the selected object; it never turns its release
      // into another pick, and one-finger dragging never moves the camera.
      grab = null;
      if (pieceDrag !== null) { hooks.onPieceDragEnd?.(false); pieceDrag = null; }
      const [a, b] = [...touches.values()]; pinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: view.zoom, angle: Math.atan2(a.y - b.y, a.x - b.x), rotate: !!view.place && !!hooks.canRotatePiece?.() }; drag = null;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (["estate", "foyer", "maze", "hayride", "carving", "village"].includes(view.place)) return;
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) { const [a, b] = [...touches.values()];
      if (pinch.rotate) { const angle = Math.atan2(a.y - b.y, a.x - b.x), delta = Math.atan2(Math.sin(angle - pinch.angle), Math.cos(angle - pinch.angle)); pinch.angle = angle; hooks.onRotatePiece?.(delta * 180 / Math.PI); return; }
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance < 1) return; // Coincident touch starts are not a meaningful zoom.
      view.zoom = THREE.MathUtils.clamp(pinch.zoom * distance / pinch.d, cameraLayout(canvas.clientWidth).minZoom, cameraLayout(canvas.clientWidth).maxZoom); clampView(); frame(); return; }
    if (!drag) return;
    const k = worldPerPixel(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    if (grab && pieceDrag === null && drag.moved >= 4) {
      const g = grab; grab = null;
      if (hooks.grabPiece?.(g.instance)) { const point = piecePoint(g); if (point && hooks.onPieceDragStart?.(point)) pieceDrag = e.pointerId; }
    }
    if (pieceDrag === e.pointerId) { dragAt = { clientX: e.clientX, clientY: e.clientY }; if (drag.moved >= 4) { const point = piecePoint(e); if (point) hooks.onPieceDragMove?.(point); } return; }
    if (view.place) {
      // Indoors, dragging slides along the room and in and out a little.
      const kr = (2 * view.roomDist * Math.tan(THREE.MathUtils.degToRad(INTERIOR.fov) / 2)) / canvas.clientHeight;
      view.x = drag.vx - dx * kr; view.z = drag.vz - dy * kr;
    } else { view.x = drag.vx - dx * k; view.z = drag.vz - dy * k / Math.sin(PITCH); }
    clampView(); frame();
  });
  let lastPick = null;
  // A tap at a point on the screen: what's there is picked, as a finger's tap would (also the pad cursor's ✕).
  function tapAt(x, y) {
    if (["estate", "foyer", "maze", "hayride", "carving", "village"].includes(view.place)) return false;
    const box = canvas.getBoundingClientRect();
    pointer.set(((x - box.left) / box.width) * 2 - 1, -((y - box.top) / box.height) * 2 + 1);
    ray.setFromCamera(pointer, active());
    scene.updateMatrixWorld(true);
    const hits = ray.intersectObjects(view.place ? places.pickables : [...pickables.filter(p => p.userData.type !== "plot" || plots[p.userData.index].g.visible), ...festivalWorld.pickables, ...hollowFarm.pickables, ...hayrideWorld.pickables, ...cookingWorld.pickables, ...[...visitorModels.values()].filter(e => e.m.visible).map(e => e.hit)], false);
    // A visible guest at a counter takes priority over its large building hit box.
    const hit = hits.find(h => ["visitor", "customer"].includes(h.object.userData.type)) ?? hits.find(h => h.object.userData.host && h.object.userData.host === hits[0].object.userData.instance) ?? hits[0];
    lastPick = hit ? { ...hit.object.userData } : null;
    if (hit) hooks.onPick({ ...hit.object.userData, point: hit.point });
    return !!hit;
  }
  const end = (e) => {
    if (["estate", "foyer", "maze", "hayride", "carving", "village"].includes(view.place) || !touches.has(e.pointerId)) return;
    const wasPieceDrag = pieceDrag === e.pointerId;
    const wasTap = !wasPieceDrag && drag && drag.moved < 8 && touches.size === 1 && (e.pointerType !== "mouse" || e.button === 0);
    grab = null; dragAt = null;
    if (wasPieceDrag) { hooks.onPieceDragEnd?.(false); pieceDrag = null; }
    touches.delete(e.pointerId);
    if (touches.size < 2) { if (pinch?.rotate) hooks.onRotateEnd?.(); pinch = null; }
    if (wasTap) tapAt(e.clientX, e.clientY);
    drag = null;
  };
  canvas.addEventListener("pointerup", end);
  // Browser interruptions finish a rotation once, never turn its release into a tap.
  const cancelGesture = (id) => {
    if (id !== undefined && !touches.has(id)) return;
    if (pieceDrag !== null) { hooks.onPieceDragEnd?.(true); pieceDrag = null; }
    grab = null; dragAt = null;
    if (id === undefined) touches.clear(); else touches.delete(id);
    drag = null; if (pinch?.rotate) hooks.onRotateEnd?.(true); pinch = null;
  };
  canvas.addEventListener("pointercancel", e => cancelGesture(e.pointerId));
  canvas.addEventListener("lostpointercapture", e => cancelGesture(e.pointerId));
  canvas.addEventListener("contextmenu", e => { e.preventDefault(); cancelGesture(); });
  window.addEventListener("blur", () => cancelGesture());
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelGesture(); });
  canvas.addEventListener("wheel", (e) => { if (["estate", "foyer", "maze", "hayride", "carving", "village"].includes(view.place)) return; e.preventDefault(); glide = null; view.zoom = THREE.MathUtils.clamp(view.zoom * (e.deltaY < 0 ? 1.1 : 0.9), cameraLayout(canvas.clientWidth).minZoom, cameraLayout(canvas.clientWidth).maxZoom); clampView(); frame(); }, { passive: false });
  // Keep the fence at or below the bottom edge (a tall phone shows the sky and
  // hills above instead of empty ground below), and the map's sides in view.
  function clampView() {
    if (view.place) {
      // Offsets from the room's centre: a little way along it, and in or out. Past
      // that only as far as the piece bar needed, and once it closes, no further
      // than the camera already is.
      const along = roomAlong(), reach = view.reach;
      if (!kept) { reach.x = Math.min(reach.x, Math.max(0, Math.abs(view.x) - along)); reach.z = Math.min(reach.z, Math.max(0, view.z - 1.2)); }
      view.x = THREE.MathUtils.clamp(view.x, -along - reach.x, along + reach.x);
      view.z = THREE.MathUtils.clamp(view.z, -1.2, 1.2 + reach.z);
      view.zoom = THREE.MathUtils.clamp(view.zoom, cameraLayout(canvas.clientWidth).roomMinZoom, 1.9);
      return;
    }
    const west = state.hayride.purchased ? HAYRIDE_SITE.bounds.x0 : HOLLOW_PROPERTY.westEdge;
    const depth = state.hayride.purchased ? Math.max(fieldDepth(state), HAYRIDE_SITE.bounds.z1) : fieldDepth(state);
    if(farmCameraAdjusted){view.x=THREE.MathUtils.clamp(view.x,west,farmViewWidth());view.z=THREE.MathUtils.clamp(view.z,0,depth);return;}
    const halfW = camera.right, vertical = farmVerticalLimits(camera.top, PITCH, depth);
    const maxX = farmViewWidth() + (state.kitchen?.purchased ? 8 : state.hayride.purchased ? 3 : 1) - halfW, minX = west + halfW - (state.hayride.purchased ? 3 : 1);
    view.z = THREE.MathUtils.clamp(view.z, vertical.min, vertical.max);
    view.x = minX > maxX ? (farmViewWidth() + west) / 2 : THREE.MathUtils.clamp(view.x, minX, maxX);
  }

  // Floating "+£12" and sparkle effects, as DOM labels projected from the world.
  const fx = [];
  const actionFx = createActionFx(scene);
  function floatText(text, x, y, z, cls = "") {
    const el = document.createElement("div");
    el.className = "float-text " + cls; el.textContent = text;
    document.getElementById("fx").append(el);
    fx.push({ el, scene: view.place, pos: new THREE.Vector3(x, y, z), t: 0, life: cls === "speech" ? 1.8 : 1.2 });
  }
  const project = (p) => { const v = p.clone().project(active()); return { x: (v.x + 1) / 2 * viewW, y: (1 - v.y) / 2 * viewH }; };

  // Chats in the meadow (rules/meadow-chat.js): a speech marker over each group
  // that's talking, which opens what they're saying, and, zoomed in, the
  // latest line in a bubble over whoever said it.
  const chatLayer = document.getElementById("chat-layer"), chatMarks = new Map(), chatPoint = new THREE.Vector3();
  function chatMark(spot) {
    let mark = chatMarks.get(spot.id);
    if (mark) return mark;
    const button = document.createElement("button"), bubble = document.createElement("p");
    button.className = "chat-marker"; button.type = "button"; button.hidden = true;
    button.setAttribute("aria-label", `Listen in on the chat ${spot.name}`); button.innerHTML = "<i></i><i></i><i></i>";
    button.onclick = () => hooks.onChat?.(spot.id);
    bubble.className = "chat-bubble"; bubble.hidden = true; bubble.setAttribute("aria-hidden", "true");
    chatLayer?.append(button, bubble);
    mark = { button, bubble, line: null, pulse: -9 }; chatMarks.set(spot.id, mark);
    return mark;
  }
  // Only the newest line shows, and none while the Overheard card already lists
  // them, so several chats never paper over the farm at once.
  let chatCard = null;
  function syncChats() {
    const farm = !view.place && !document.body.classList.contains("menu-open");
    chatCard ??= document.querySelector(".chat-card");
    const reading = chatCard && !chatCard.hidden;
    let newest = null;
    for (const m of chatMarks.values()) if (m.line && time < m.line.until && (!newest || m.pulse > newest.pulse)) newest = m;
    for (const spot of CHAT_SPOTS) {
      const mark = chatMark(spot), group = state.social?.groups?.[spot.id];
      const talking = farm && !!group && state.visitors.filter((v) => v.social?.spot === spot.id && v.social.phase === "chatting").length >= 2;
      mark.button.hidden = !talking;
      if (talking) {
        const p = project(chatPoint.set(spot.x, 3.3, spot.z));
        mark.button.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
        mark.button.classList.toggle("new", time - mark.pulse < 1.4);
      }
      const speaker = mark === newest && !reading && view.zoom >= 2.4 && farm ? visitorModels.get(mark.line.visitor) : null;
      // Just over the speaker's head, below the marker; not under the top bar.
      const at = speaker?.m.visible ? project(chatPoint.copy(speaker.m.position).setY(2.4)) : null;
      mark.bubble.hidden = !at || at.y < 96;
      if (!mark.bubble.hidden) mark.bubble.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
    }
  }

  let framedLand = "", tapPulse = 0, last = performance.now(), time = 0, nextSpeechAt = 0, shadowFrame = 0;
  // How often to draw (frame-pacing.js): a frame the pacer passes over does
  // nothing at all, and the next one runs the rules for the whole time since.
  const pacer = createPacer();
  let drawnFrames = 0, resting = null, owed = 0;
  // Frames that reached the screen: WebGL's drawn frames, or WebGPU's finished ones while it shows the village.
  let shownFrames = 0, gpuShown = null;
  function countShown(gpu) {
    const done = gpu ? villageRenderer.shownFrames() : null;
    if (done === null) { gpuShown = null; shownFrames++; return; }
    if (gpuShown !== null && done >= gpuShown) shownFrames += done - gpuShown;
    gpuShown = done;
  }
  function adaptDetail(now, started) {
    if (renderQuality !== "auto") return;
    const next = governorHere().sample(now, shownFrames, { capFps: pacer.cap, cpuMs: performance.now() - started, ignore: menuOpen || document.hidden || ["maze", "hayride", "carving"].includes(view.place) });
    if (next !== null) resize();
  }
  function tick(now) {
    if (!pacer.draw(now)) { requestAnimationFrame(tick); return; }
    drawnFrames++; const started = performance.now();
    // The first frame's timestamp can come before the scene finished building, and
    // a negative time would pick a walk frame that doesn't exist.
    const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.1); last = now; time += dt;
    // Something else has the whole screen (the owners' hayride): the farm is not drawn, but its day goes on, in tenths of a second while that is busy itself.
    if (resting) {
      owed = Math.min(.2, owed + dt);
      if (!resting() || owed >= .1) { hooks.onTick(Math.min(owed, .1)); owed = Math.max(0, owed - .1); }
      requestAnimationFrame(tick); return;
    }
    hooks.onTick(dt);
    applyShadowMode(view.place === "village" ? villageGraphics.villageShadows : shadowsOn);
    // The saved village shares this renderer and clock. Its own scene replaces
    // the farm completely, so the unseen farm does not animate or draw beneath it.
    if (view.place === "village") {
      villageView.tick(state.paused ? 0 : dt); renderer.toneMappingExposure = villageView.scene.userData.exposure ?? 1.15;
      const effects = villagePostProfile(villageGraphics.villagePost);
      renderPass.scene = villageView.scene; renderPass.camera = villageView.camera; dress(villageView.scene.userData, effects);
      const onGpu = villageRenderer.draw(villageView.scene, villageView.camera, { bloom: effects.enabled, postEffects: effects.id, shadows: villageGraphics.villageShadows, tvProfile, glowScale, antialias: antialias.enabled });
      if (!onGpu) { if (effects.enabled) composer.render(); else renderer.render(villageView.scene, villageView.camera); }
      countShown(onGpu); adaptDetail(now, started);
      if (warming.size) warmNext(); requestAnimationFrame(tick); return;
    }
    syncFarmPages(); ambience.tick(time);
    // The camera shows the kept piece after any press on the canvas is over; a short
    // ease, or a cut for anyone who has asked for less motion.
    if (aimNext && !touches.size && view.place === "room") {
      aimNext = false;
      const to = aimAtPiece();
      if (to) {
        view.reach.x = Math.max(view.reach.x, Math.abs(to.x) - roomAlong()); view.reach.z = Math.max(view.reach.z, to.z - 1.2);
        glide = { x: view.x, z: view.z, to, t: (hooks.villageReducedMotion?.() ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? 1 : 0 };
      }
    }
    if (glide) {
      glide.t = Math.min(1, glide.t + dt / (glide.to.zoom ? .7 : .35));
      const k = 1 - (1 - glide.t) ** 3;
      view.x = glide.x + (glide.to.x - glide.x) * k; view.z = glide.z + (glide.to.z - glide.z) * k; if (glide.to.zoom) view.zoom = glide.zoom + (glide.to.zoom - glide.zoom) * k; frame();
      if (glide.t === 1) glide = null;
    }
    // A piece dragged to the canvas's left or right edge slides the room along
    // under it, as far as a drag along the room goes, where a phone shows only
    // part of the room. The piece keeps up with the finger.
    if (pieceDrag !== null && dragAt && drag?.moved >= 4 && view.place === "room" && cameraLayout(canvas.clientWidth).overview < .95) {
      const box = canvas.getBoundingClientRect(), edge = Math.min(72, box.width * .12);
      const into = dragAt.clientX < box.left + edge ? (dragAt.clientX - box.left) / edge - 1 : dragAt.clientX > box.right - edge ? 1 - (box.right - dragAt.clientX) / edge : 0;
      const was = view.x;
      if (into) { view.x += Math.max(-1, Math.min(1, into)) * dt * 3.2; clampView(); }
      if (view.x !== was) { frame(); const point = piecePoint(dragAt); if (point) hooks.onPieceDragMove?.(point); }
    }

    // Hidden farm rendering rests during the ride; the pure simulation still runs.
    if (view.place !== "maze") {
    // Plots.
    plots.forEach((p, i) => {
      const plot = state.plots[i], open = i < openPlots(state);
      p.g.visible = i < (state.upgrades.plots >= 4 ? 24 : state.upgrades.plots >= 3 ? 18 : 12);
      p.star.visible=false;p.lockedVines.visible = !open; p.sp.visible = false; p.pk.forEach((m) => (m.visible = false)); p.pinata.visible = false;
      readyGlow.set(i, open && p.g.visible && plot.phase === "ready" ? (plot.pinata ? 0xff5fb0 : VARIETIES[plot.variety].glow) : 0);
      if (!open || plot.phase === "empty") return;
      if (plot.phase === "growing" && plot.progress < 0.3) { p.sp.visible = true; p.sp.scale.setScalar(0.6 + plot.progress * 2); return; }
      const m = plot.pinata ? p.pinata : p.pk[plot.variety]; m.visible = true;
      const s = plot.phase === "ready" ? 1 : 0.35 + plot.progress * 0.6;
      m.scale.setScalar(s);
      if(plot.fountain){p.star.visible=true;p.star.position.set(0,.18+((m.userData.fountainTop??.8)-.18)*s+.18,0);p.star.quaternion.copy(active().quaternion);p.star.scale.setScalar(.9+Math.sin(time*3+i)*.1);}
      if (plot.phase === "ready") {
        m.position.y = 0.18 + Math.abs(Math.sin(time * 2 + i)) * 0.05;
      }
    });

    readyGlow.tick(time, !!hooks.villageReducedMotion?.()); fountainBursts.tick(state.paused?0:dt);
    // Big pumpkin: breathing glow, squash on tap.
    tapPulse = Math.max(0, tapPulse - dt * 4);
    big.scale.set(1 + tapPulse * 0.08, 1 - tapPulse * 0.1, 1 + tapPulse * 0.08);
    tapHalo.material.opacity = .13 + Math.sin(time * 1.8) * .025 + tapPulse * .12;
    pumpkinTilt.rotation.x = -0.24 - tapPulse * .06;

    receiveDelivery(); partnerChores();
    // Shane and Natalie walk to their jobs, then drift home.
    for (const [who, a] of Object.entries(actors)) {
      if (player.state().enabled && player.state().who === who) { a.queue.length = 0; a.delivery = null; a.work = 0; continue; }
      const pos = a.model.position, oldX = pos.x, oldZ = pos.z;
      // Where they are bound, and the way there round whatever stands between (farm-ways.js).
      const target = a.queue[0] ?? HOMES[who];
      if (a.goal !== target) { a.goal = target; a.way = farmRoute(state, pos, target); }
      while (a.way.length > 1 && Math.hypot(a.way[0].x - pos.x, a.way[0].z - pos.z) < .16) a.way.shift();
      const next = a.way.length > 1 ? a.way[0] : target, dx = next.x - pos.x, dz = next.z - pos.z, d = Math.hypot(dx, dz);
      // Wait beside the actual parcel until it is credited (or cancelled),
      // including a full-pantry hold. A fixed idle delay can end before arrival.
      const receiving = next === target && d <= .12 && target.receive && state.kitchen.orders.some(o => o.id === target.receive);
      a.moving = !receiving && d > 0.12 && a.work <= 0;
      if (receiving) a.work = 0;
      else if (a.work > 0) a.work -= dt;
      else if (d > 0.12) { const step = Math.min(d, WALK * dt); pos.x += dx / d * step; pos.z += dz / d * step; }
      else if (a.queue.length) { const stop = a.queue.shift(); a.work = stop.wait ?? (a.delivery ? 0 : 0.5); a.deed = stop.tidy ? { kind: "clean", long: a.work } : null; if (!a.queue.length) a.delivery = null; if (stop.tidy && cleanLitter(state, stop.tidy) && !view.place) actionFx.burst("clean", pos.x, pos.z); }
      const deed = a.work > 0 && a.deed ? { kind: a.deed.kind, share: 1 - a.work / a.deed.long } : null, friend = Object.entries(actors).find(([name]) => name !== who)?.[1].model.position;
      if (!a.model.userData.solid || !view.place) animateFigure(a.model, time, a.moving, who === "shane" ? 1.7 : 0, dx, false, { dx: pos.x - oldX, dz: pos.z - oldZ, camera: view.place ? camera : active(), deed, rest: a.queue.length || a.work > 0 ? null : who === "shane" ? -.35 : .35, look: friend && Math.hypot(friend.x - pos.x, friend.z - pos.z) < 4 ? { x: friend.x, z: friend.z } : null });
      a.hit.position.set(pos.x, 1.1, pos.z);
    }

    festivalWorld.tick(time);
    farmExpansion.sync(); wilds.sync(); villageRoad.tick(time, { still: !!hooks.villageReducedMotion?.(), covered: !!hooks.farmCovered?.() });
    const land = `${farmViewWidth()}:${fieldDepth(state)}`;
    if (land !== framedLand) { framedLand = land; frame(); clearMist(); if (farSides) showFarSides(true); }
    hollowFarm.sync(); hollowFarm.tick(time); farmAir.chimneys(hollowFarm.chimneys); farmAir.tick(!!hooks.villageReducedMotion?.()); carvingStand?.sync(time);
    farmBarn.tick(time, { speed: 1 + 2 * visitorBonus(state), still: !!hooks.villageReducedMotion?.() });
    hayrideWorld.tick(time);
    cookingWorld.tick(time);

    // Both the ground and the incoming route end beyond the purchased gate.
    const routeIn = extendFarmRoute(ROUTE_IN, state), inLen = routeLength(routeIn);
    // Visitors along the stone path.
    for (const v of state.visitors) {
      let entry = visitorModels.get(v.id);
      if (!entry) { const m = visitorModel(v.kind), hit = new THREE.Mesh(guestHitGeometry, guestHitMaterial); hit.position.y = 1.1; hit.userData = { type: "visitor", id: v.id }; m.add(hit); scene.add(m); entry = { m, hit, sprite: m.userData.sprite, bag: null }; visitorModels.set(v.id, entry); }
      const hayrideJourney = v.hayride && !v.hayride.done, chat = v.social && !v.social.gone ? v.social : null;
      const hayridePose = hayrideJourney ? hayrideGuestPose(state, v) : null;
      const hollowJourney = !hayrideJourney && v.hollow && !v.hollow.done;
      entry.m.visible = view.place !== "hayride" && (!!chat || hayridePose?.visible !== false && (!hollowJourney || ["approach", "arriving-house", "door-wait", "to-border", "to-shop"].includes(v.hollow.phase)));
      if (!entry.m.visible) continue;
      const leaving = !chat && v.leaveAt !== null && v.age >= v.leaveAt;
      const t = leaving ? (v.age - v.leaveAt) / visitorLeaveSeconds(state) : Math.min(1, v.age / VISIT.arrive);
      const truckJourney=truckGuestPose(v);
      const excursion = truckJourney || chat || hayrideJourney || hollowJourney || v.festival && !v.festival.done;
      const journey = truckJourney ?? chat ?? (hayrideJourney ? hayridePose : hollowJourney ? v.hollow : v.festival);
      const exitLen = state.festival.meadow ? meadowOutLen : outLen;
      const hatch = truckJourney;
      const p = excursion ? journey : leaving ? along(state.festival.meadow ? MEADOW_EXIT : ROUTE_OUT, t * exitLen) : along(routeIn, t * inLen);
      // Parties stand side by side along the counter: each fans out to its own
      // place over the last stretch of the path, and back in as it sets off home.
      const fan = excursion ? 0 : leaving ? Math.max(0, 1 - t * 4) : Math.max(0, (t - 0.8) / 0.2);
      // On the dance floor they stand on its dais, and once they're there, they dance: a bounce on the beat and a sway.
      const dais = DANCE && state.festival?.comforts?.includes("dancefloor") && Math.hypot(p.x - DANCE.x, p.z - DANCE.z) < 1.62;
      const dancing = dais && chat?.spot === "dancefloor" && chat.phase === "chatting";
      entry.m.position.set(p.x + counterSide(v.spot ?? 0) * COUNTER_GAP * fan + (dancing ? Math.sin(time * 2.1 + v.id) * .07 : 0), (p.y ?? .04) + (dais ? .095 : 0) + (dancing ? Math.abs(Math.sin(time * 4.2 + v.id * 1.7)) * .11 : 0), p.z);
      // The wagon rail masks the lower body; riders keep a quiet idle frame.
      entry.m.scale.y = hayridePose?.seated ? .66 : 1;
      const walking = excursion ? journey.walking : (leaving && !hatch?.waiting) || v.age < VISIT.arrive;
      // Served at the hatch: they carry their dish home.
      if (hatch?.served && !entry.dish && v.food?.recipe) { entry.dish = buildFoodProp(v.food.recipe, { scale: .3 }); entry.dish.position.set(-.38, .82, .3); entry.m.add(entry.dish); }
      if (entry.sprite) animateVisitor(entry.m, excursion ? time + v.id : v.age, walking, p.dx / (Math.hypot(p.dx, p.dz) || 1), walking || chat?.phase === "chatting");
      else {
        entry.m.rotation.y = walking ? Math.atan2(p.dx, p.dz) : Math.PI;              // at the counter they face Skyla
        animateWalk(entry.m, time + v.id, walking);
      }
      // A chatter speaking bobs as they talk.
      if (entry.sprite && chat && entry.speakUntil > time) entry.m.children[0].position.y += Math.abs(Math.sin(time * 13)) * .06;
      if (v.cocoaSpend && v.cocoaKind !== null && !entry.cup) {
        entry.cup = takeawayCup(v.cocoaKind); entry.cup.position.set(-.4, .9, .25); entry.m.add(entry.cup);
      }
      if (v.snack && !entry.snack) { entry.snack = cocoaProp(v.snackKind ?? "smores"); entry.snack.position.set(.4, .9, .25); entry.m.add(entry.snack); }
      if (v.bought !== null && !entry.bag) { entry.bag = state.customerCare.bags && v.quantity > 1 ? customerBag() : carried[v.bought].clone(); entry.bag.position.set(entry.sprite ? 0.36 : 0.45, entry.sprite ? 0.45 : 0.6, entry.sprite ? 0.3 : 0.2); entry.m.add(entry.bag); }
    }
    syncChats();
    if (!view.place) farmAtmosphere.tick(time);
    // The farm's shadows redraw every third frame: a sprite's shadow trailing by two frames can't be seen, and the pass costs as much as the view.
    // At 30 frames a second or fewer, every other frame keeps them as fresh as every third at 60.
    if (!view.place && shadowFrame++ % (pacer.cap && pacer.cap <= 30 ? 2 : 3) === 0) moon.shadow.needsUpdate = true;
    for (const [id, entry] of visitorModels) if (!state.visitors.some((v) => v.id === id)) { scene.remove(entry.m); disposeCustomerBag(entry.bag); disposeCustomerBag(entry.cup); disposeCustomerBag(entry.snack); disposeCustomerBag(entry.dish); entry.m.userData.dispose?.(); visitorModels.delete(id); }

    paying = Math.max(0, paying - dt);
    if (skyla) animateSkyla(skyla, time, paying > 0);
    places.tick(dt, time, paying > 0);
    estateView.tick(time);
    carvingView.tick(dt, time);
    foyerView.tick(dt, time);
    }
    mazeView.tick(dt, time);
    if (view.place === "hayride") hayrideView.tick(dt);
    player.update(dt, time);
    if (view.place === "estate") gardenPlay.tick();
    if (!view.place) { const walking = player.state().enabled; guideMoth.tick({ time, dt, camera: active(), calm: calmly(), owner: walking ? player.state().position : null, pixels: canvas.clientWidth / Math.max(1, camera.right - camera.left) }); }
    const orbit=orbiting();if(orbit){faceCast(playerOrbit.yaw,playerOrbit.pitch,!!view.place,time);hadOrbit=true;}else if(hadOrbit){restoreCast();hadOrbit=false;}
    cleanlinessView.update(state.paused ? 0 : dt, !view.place);

    actionFx.tick(dt);
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt; f.el.hidden = f.scene !== view.place;
      const s = project(f.pos.clone().setY(f.pos.y + f.t * (f.life > 2 ? 0.4 : 1.2)));
      f.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
      f.el.style.opacity = String(Math.max(0, 1 - f.t / f.life));
      if (f.t > f.life) { f.el.remove(); fx.splice(i, 1); }
    }

    dress(view.place ? {} : scene.userData); if (bloomOn) composer.render(); else renderer.render(activeScene(), active());
    if (view.place === "carving") carvingView.afterRender(canvas);
    else if (view.place === "hayride") hayrideView.afterRender(canvas);
    countShown(false); adaptDetail(now, started);
    if (warming.size) warmNext();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  return {
    tapAt, setFarmCameraMode, farmCameraInput,
    get farmCameraStatus() { return { active: farmCameraOn, available: !view.place, mode: player.enabled ? "play" : "management", x: view.x, z: view.z, zoom: view.zoom, adjusted: farmCameraAdjusted }; },
    player: {
      ...player,
      // A spread copies a getter's value once; these must stay live.
      get enabled() { return player.enabled; },
      get passing() { return player.passing; },
      setEnabled(on,who){playerLook.x=playerLook.z=0;playerOrbit.yaw=0;playerOrbit.pitch=view.place==='room'?INTERIOR.pitch:PITCH;const result=player.setEnabled(on,who);if(on){const p=player.state().position;view.x=view.place==='room'?p.x-places.place.w/2:p.x;view.z=view.place==='room'?p.z-places.place.d*.42:p.z;}if(!view.place){view.zoom=on?Math.max(view.zoom,viewW>=740?2.3:1.35):1;if(on){const f=farmFollow.reset(result.position,{heading:result.heading,distance:farmFollowDistance()});playerOrbit.yaw=f.yaw;playerOrbit.pitch=f.pitch;view.x=f.target.x;view.z=f.target.z;sightline.reset();sightline.step(f.target,f,standing(),0);}}if(!on)restoreCast();frame();return result;},
    },
    sendTo(plotIndex, owner) {
      const p = PLOTS[plotIndex]; if (!p) return;
      const a = owner ? actors[owner] : nearestActor(p.x, p.z);
      if (!a || a.delivery || player.state().enabled && player.state().who === owner) return;
      // A busy helper keeps only its next two stops; queues never grow with a fast harvest.
      if (a.queue.length >= 2) a.queue.shift();
      a.queue.push({ x: p.x - 0.9, z: p.z + 0.4 });
    },
    tapPumpkin() { tapPulse = 1; floatText("✦", BIG_PUMPKIN.x, 3.6, BIG_PUMPKIN.z, "spark"); },
    // A sale: Skyla reacts, and the takings float up from whichever counter you can see.
    sale(amount, route) {
      paying = 1.2;
      if (route === "hollow-ticket") { if (view.place === "foyer") floatText("+£" + amount, -2, 2, 0, "coin"); else if (!view.place) floatText("+£" + amount, HOLLOW_PROPERTY.x, 2.8, HOLLOW_PROPERTY.door[1], "coin"); return; }
      if (route === "hayride-ticket") { if (!view.place) floatText("+£" + amount, HAYRIDE_SITE.rearEntry.x, 2.5, HAYRIDE_SITE.rearEntry.z, "coin"); return; }
      if (route === "festival-cocoa" && !view.place) { floatText("+£" + amount, MEADOW.counter[0], 2.2, MEADOW.counter[1], "coin"); return; }
      if (route === "carving") { if (!view.place) floatText("+£" + amount, STAND_SITE.x, 2.2, STAND_SITE.z + .4, "coin"); return; }
      if (route === "takeaway") { if (!view.place) floatText("+£" + amount, COOKING_SITE.marker.x, 2.6, COOKING_SITE.marker.z, "coin"); return; }
      if ((route === "shop" || route === "food") && view.place === "shop") floatText("+£" + amount, ORIGIN.shop.x + 7.6, 2.6, ORIGIN.shop.z + 2.6, "coin");
      else if (!view.place) floatText("+£" + amount, SHOP.x - 0.2, 2.6, SHOP.counterZ + 0.6, "coin");
    },
    // A line said in a meadow chat: the marker pulses, and the speaker bobs.
    chatLine(e) {
      const spot = CHAT_SPOTS.find((p) => p.id === e.spot); if (!spot) return;
      const mark = chatMark(spot), entry = visitorModels.get(e.visitor);
      mark.pulse = time; mark.line = { visitor: e.visitor, until: time + 2.6 }; mark.bubble.textContent = e.text;
      if (entry) entry.speakUntil = time + 1.1;
    },
    get chatMarkers() { return [...chatMarks].filter(([, m]) => !m.button.hidden).map(([id, m]) => ({ id, rect: m.button.getBoundingClientRect().toJSON(), bubble: !m.bubble.hidden })); },
    // A finished hands-on job (play mode): a burst at the spot, and a word.
    actionBurst(kind, x, z) {
      if (view.place) return; actionFx.burst(kind, x, z);
      const word = { water: "+12%", clean: "Tidy" }[kind];
      if (word) floatText(word, x, 1.25, z, kind === "water" ? "water" : "crop");
    },
    fountainBurst(i,variety){const p=PLOTS[i];if(!p)return;fountainBursts.burst(p.x,p.z,variety);if(!view.place){actionFx.burst('harvest',p.x,p.z);floatText('10 pumpkins · +£100',p.x,2.1,p.z,'coin');}},
    harvested(i, n = 1) { if (!view.place) { const p = PLOTS[i]; floatText("+" + n, p.x, 1.4, p.z, "crop"); } },
    // A visitor's remark at the stall, and other words floating up from the farm.
    say(text) { if (!view.place && time >= nextSpeechAt && !document.body.classList.contains("menu-open") && !fx.some(f => f.el.classList.contains("speech"))) { nextSpeechAt = time + 9; floatText(text, SHOP.x - 2.4, 3.6, SHOP.counterZ + 1.8, "speech"); } },
    float(text, at, cls = "") { if (!view.place) floatText(text, at.x, 2, at.z, cls); },
    // Floats a word over a point in whichever place is showing (the garden's beds).
    floatHere(text, x, y, z, cls = "") { floatText(text, x, y, z, cls); },
    portrait(id) { return sheets && id ? portraitURL(sheets, id) : null; },
    refreshLooks() { placeActor("natalie"); placeActor("shane"); places.refresh(); gardenPlay.release(); for (const listener of lookListeners) listener(); },
    onLooksChanged(listener) { lookListeners.add(listener); return () => lookListeners.delete(listener); },
    // Stepping inside: a room of the cottage, or the shop floor. leavePlace() comes back out.
    enter(kind, id) {
      farmCameraOn = false; cancelGesture();
      if (view.place === "maze") mazeView.leave();
      if (view.place === "hayride") hayrideView.leave();
      if (!view.place) farmView = { x: view.x, z: view.z, zoom: view.zoom };
      if (view.place === "estate") estateView.leave();
      if (view.place === "foyer") foyerView.leave();
      if (view.place === "carving") carvingView.leave();
      if (view.place === "village") villageView.leave();
      villageRenderer.hide(); view.place = kind; groundLight.glow.value = 0; applyShadowMode(kind === "village" ? villageGraphics.villageShadows : shadowsOn); playerOrbit.yaw=0;playerOrbit.pitch=kind==="room"?INTERIOR.pitch:PITCH;
      if (kind === "village") { places.leave(); villageView.enter(); warm(...(villageView.spriteTextures?.() ?? [])); warmVillage(); }
      else if (kind === "estate") { places.leave(); estateView.enter(); }
      else if (kind === "carving") { places.leave(); carvingView.enter(); }
      else if (kind === "foyer") { places.leave(); foyerView.enter(); }
      else if (kind === "maze") { places.leave(); mazeView.enter(id.config, id.options); }
      else if (kind === "hayride") { places.leave(); hayrideWorld.sync(); hayrideView.enter(id ?? {}); }
      else if (kind === "room") places.enterRoom(id); else places.enterShop();
      Object.assign(view, { x: 0, z: 0, zoom: 1, reach: { x: 0, z: 0 } }); glide = null;
      // The bench draws at a sharper pixel ratio than the rest (renderSizing's `close`).
      if (kind === "carving" || renderer.getPixelRatio() !== sizingHere(false).pixelRatio) resize(); else frame();
    },
    leavePlace() {
      if (!view.place) return;
      cancelGesture(); if (view.place === "maze") mazeView.leave();
      if (view.place === "hayride") hayrideView.leave();
      if (view.place === "estate") estateView.leave();
      if (view.place === "foyer") foyerView.leave();
      if (view.place === "carving") carvingView.leave();
      if (view.place === "village") villageView.leave();
      places.leave();
      villageRenderer.hide(); view.place = null; groundLight.glow.value = 1; applyShadowMode(shadowsOn); glide = null; playerOrbit.yaw=0;playerOrbit.pitch=PITCH;
      Object.assign(view, farmView ?? { x: (fieldWidth(state) + HOLLOW_PROPERTY.westEdge) / 2, z: 8.4, zoom: 1 });
      if (renderer.getPixelRatio() !== sizingHere(false).pixelRatio) resize(); else frame();
    },
    get place() { return view.place === "village" ? { kind: "village", id: "mothlight" } : view.place === "carving" ? { kind: "carving", id: "bench" } : view.place === "hayride" ? { kind: "hayride", id: "woodland" } : view.place === "maze" ? { kind: "maze", id: "hollow-ride" } : view.place === "estate" ? { kind: "estate", id: "garden" } : view.place === "foyer" ? { kind: "foyer", id: "hollow" } : places.place; },
    get lastPick() { return lastPick; },
    get visitorStatus() { return [...visitorModels].map(([id,e]) => ({ id, kind: state.visitors.find(v=>v.id===id)?.kind, visible: e.m.visible, sprite: e.sprite, leadingLeg: e.m.userData.leadingLeg, frames: e.m.userData.walk?.length ?? 0, frame: e.m.userData.walk?.indexOf(e.m.userData.shown) ?? -1, x: e.m.position.x, z: e.m.position.z })); },
    get farmExpansionStatus() { return farmExpansion.status; },
    get festivalStatus() { return festivalWorld.status; },
    get hollowExteriorStatus() { return hollowFarm.status; },
    get hayrideStatus() { return hayrideWorld.status; },
    get kitchenStatus() { return places.kitchenStatus; },
    get petsStatus() { return places.petsStatus; },
    get cookingStatus() { return { ...cookingWorld.status, displays: places.foodDisplayStatus, receiver: actors.shane?.delivery ?? null, receiverStatus: actors.shane?.delivery ? { order: actors.shane.delivery, x: actors.shane.model.position.x, z: actors.shane.model.position.z, waiting: !!actors.shane.queue[0]?.receive && Math.hypot(actors.shane.model.position.x - 39.65, actors.shane.model.position.z - 4.45) <= .12 } : null }; },
    get cameraFraming() { return { zoom: view.zoom, x: view.x, z: view.z, span: camera.right - camera.left, roomDistance: view.roomDist, overview: cameraLayout(canvas.clientWidth).overview, width: canvas.clientWidth, height: canvas.clientHeight, playerLook: { ...playerLook }, playerOrbit: {...playerOrbit,active:orbiting(),follow:farmFollow.state}, farmCameraMode:farmCameraOn }; },
    fitView() {
      if(!view.place){farmCameraOn=false;farmCameraAdjusted=false;}
      if (view.place === "village") { villageView.cameraActions.reset(); return; }
      if (view.place === "maze") { mazeView.setLook(0, 0); mazeView.resize(); return; }
      if (view.place === "hayride") { hayrideView.setLook(0, 0); hayrideView.resize(); return; }
      if (view.place === "estate") { estateView.cameraActions.reset(); return; }
      if (view.place === "foyer") { foyerView.cameraActions.reset(); return; }
      Object.assign(view, { x: view.place ? 0 : cameraLayout(canvas.clientWidth).overview >= .95 ? (farmViewWidth() + HOLLOW_PROPERTY.westEdge) / 2 : 15.5, z: view.place ? 0 : 8.4, zoom: 1 });
      frame();
    },
    get villageView() { return villageView; },
    get villageRendererStatus() { return villageRenderer.status; },
    get villageGraphicsStatus() { const active = view.place === "village", postOn = active ? villagePostProfile(villageGraphics.villagePost).enabled : bloomOn; return { preferences: { ...villageGraphics }, renderer: villageRenderer.status, world: villageView.graphicsStatus, active, post: { enabled: postOn, bloomStrength: bloom.strength, gradeEnabled: postOn && grade.enabled }, shadows: renderer.shadowMap.enabled, farm: { bloom: bloomOn, shadows: shadowsOn } }; },
    setVillageGraphics(values) {
      villageGraphics = normaliseVillageGraphics({ ...villageGraphics, ...values });
      villageRenderer.setPreference(villageGraphics.villageRenderer);
      villageView.setGraphics({ distance: villageGraphics.villageDistance, grass: villageGraphics.villageGrass, shadowMap: villageShadowMapSize(villageGraphics.villageShadowDetail, touchDevice), atmosphere: villageGraphics.villageAtmosphere, shadows: villageGraphics.villageShadows });
      if (view.place === "village") { applyShadowMode(villageGraphics.villageShadows); warmVillage(); }
      return { ...villageGraphics };
    },
    captureVillageMap() { return captureVillageMap(renderer, villageView, state); },
    villageVisitor(kind) { return sheets ? spriteVisitor(sheets,kind) : null; },
    villageCharacter(who) { if(!sheets)return null;const solid=ownerFigure(who,{look:activeLook(state,who),outfit:state.wardrobe.equipped[who]});if(solid)return solid;const actor=spriteActor(sheets,who,activeLook(state,who),state.wardrobe.equipped[who]);actor.userData.kind="person";return actor; },
    refreshRoom() { places.refresh(); },
    refreshEstate() { festivalWorld.sync(); farmExpansion.sync(); frame(); },
    refreshHouseEstate() { if (view.place === "estate") estateView.sync(); },
    // Turns the garden's camera onto a point (the fishing lake), keeping its angle.
    focusGarden(x, z) { estateView.focus?.(x, z); },
    // The carving bench's close-up (carving-view.js), for its controls and QA.
    get carving() { return carvingView; },
    previewEstateDecor(data) { estateView.preview(data); },
    get estateCamera() { return estateView.cameraActions; },
    get estateStatus() { return estateView.status; },
    refreshHollow() { hollowFarm.sync(); },
    refreshHayride() { hayrideWorld.sync(); frame(); },
    refreshCooking() { cookingWorld.sync(); places.refreshFood?.(); wilds.sync(); frame(); },
    // The guide: which spot its moth marks; turning the view to one; and, for someone walking, which way it lies.
    setGuideSpot(spot) { guideMoth.set(spot); },
    guideTo(spot) {
      if (view.place) return false;
      const p = player.state();
      if (p.enabled) { farmFollow.recenter({ x: spot.x - p.position.x, z: spot.z - p.position.z }, p.position); return true; }
      const wide = canvas.clientWidth >= 740;
      glide = { x: view.x, z: view.z, zoom: view.zoom, to: { x: spot.x, z: spot.z - 1, zoom: Math.max(view.zoom, wide ? 1.7 : 1.3) }, t: calmly() ? 1 : 0 }; return true;
    },
    guideBearing(spot) {
      const p = player.state(); if (view.place || !p.enabled) return null;
      const dx = spot.x - p.position.x, dz = spot.z - p.position.z, ahead = active().getWorldDirection(new THREE.Vector3()); ahead.y = 0; ahead.normalize();
      const distance = Math.hypot(dx, dz); return { angle: Math.atan2(-dx * ahead.z + dz * ahead.x, dx * ahead.x + dz * ahead.z), distance, near: distance < (spot.near ?? 2) };
    },
    get guide() { return { spot: guideMoth.spot, visible: guideMoth.group.visible }; },
    focusCarvingStand() { if (view.place) return; view.x = STAND_SITE.x + .6; view.z = STAND_SITE.z - 2.6; view.zoom = canvas.clientWidth < 740 ? 2.2 : 3.1; frame(); },
    focusCooking() { if (view.place) return; const p = COOKING_SITE.focus; view.x = p.x; view.z = p.z; view.zoom = canvas.clientWidth < 740 ? 2 : p.zoom ?? 3.2; frame(); },
    // For screenshots and QA: put the farm camera anywhere.
    setView(x, z, zoom = view.zoom) { view.x = x; view.z = z; view.zoom = zoom; frame(); },
    focusHayride() { const p = state.hayride.purchased ? HAYRIDE_SITE.focus : { x: -4, z: 13, zoom: 2 }; view.x = p.x; view.z = p.z; view.zoom = p.zoom; frame(); },
    refreshFoyer() { if (view.place === "foyer") foyerView.sync(); },
    previewFoyerDecor(data) { foyerView.preview(data); },
    // For tests: where a world point lands on the canvas, in CSS pixels.
    project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(active()), box = viewRect; return { x: box.left + (v.x + 1) / 2 * box.width, y: box.top + (1 - v.y) / 2 * box.height }; },
    // The ground's directions as the camera sees them: unit x, z vectors for
    // right and down the screen, so a stick steers a piece the way it looks.
    groundAxes() {
      const cam = active(); cam.updateMatrixWorld();
      const e = cam.matrixWorld.elements, flat = (x, z) => { const l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };
      return { right: flat(e[0], e[2]), down: flat(e[8], e[10]) };
    },
    speakMortimer() { foyerView.speak(true); },
    get foyerCamera() { return foyerView.cameraActions; },
    get mazeStatus() { return mazeView.status; },
    get mazeConfig() { return mazeView.config; },
    pauseMazeRide(on) { return mazeView.setPaused(on); },
    restartMazeRide(options) { return mazeView.restart(options); },
    setMazeOptions(options) { mazeView.setOptions(options); },
    advanceMazeRide(seconds) { return mazeView.advanceForTest(seconds); },
    get hayrideRideStatus() { return hayrideView.status; },
    pauseHayrideRide(on) { return hayrideView.setPaused(on); },
    restartHayrideRide(options) { return hayrideView.restart(options); },
    setHayrideOptions(options) { hayrideView.setOptions(options); },
    setHayrideLook(x, y) { hayrideView.setPadLook(x, y); },
    advanceHayrideRide(seconds) { return hayrideView.advanceForTest(seconds); },
    holdHayrideRide(on) { return hayrideView.holdForTest(on); },
    get foyerStatus() { return foyerView.status; },
    // Rest while something else has the whole screen: nothing is drawn, and the pictures it was drawn into are given back. `busy` says when that something
    // needs the time itself; null wakes the farm up again.
    rest(busy) {
      const on = !!busy; if (on === !!resting) { resting = busy || null; return; }
      resting = busy || null; owed = 0; canvas.style.visibility = on ? "hidden" : "";
      if (on) { renderer.setSize(1, 1, false); composer.setSize(1, 1); } else { last = performance.now(); resized(); }
    },
    get resting() { return !!resting; },
    // For profiling tools: the farm's three.js objects (tools/perf).
    get debug() { return { scene, renderer, camera, composer, active, activeScene }; },
    get world() { return scene; },
    get carvingStandStatus() { return carvingStand?.status; },
    get renderStatus() { return { quality: renderQuality, pixelRatio: renderer.getPixelRatio(), postprocessRatio, bufferWidth: canvas.width, bufferHeight: canvas.height, postprocessWidth: Math.floor(composer.renderTarget1.width), postprocessHeight: Math.floor(composer.renderTarget1.height), antialias: bloomOn ? antialias.enabled ? "FXAA" : "density" : "canvas", antialiasResolution: antialias.uniforms.resolution.value.toArray(), touchDevice, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }; },
    setRenderQuality(value) { renderQuality = validRenderQuality(value); governors.village.restart(); governors.other.restart(); resize(); return renderQuality; },
    // The graphics chip by name where the browser shares it ("Adreno (TM) 830"), for Settings.
    get gpuName() {
      if (gpuName !== undefined) return gpuName;
      try { const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info"), raw = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) ?? "");
        const angle = raw.match(/^ANGLE \(([^,]*),\s*([^,(]*(?:\([^)]*\)[^,(]*)*)/); gpuName = (angle ? angle[2] : raw).replace(/\s*Direct3D.*$|\s*OpenGL.*$|\s*Vulkan.*$/i, "").replace(/\s*\(0x[0-9a-f]+\)/gi, "").trim().slice(0, 60) || null; }
      catch { gpuName = null; }
      return gpuName;
    },
    get detailStatus() { return { quality: renderQuality, scale: detailScale(), villageScale: governors.village.scale, otherScale: governors.other.scale, shownFrames, pixelRatio: renderer.getPixelRatio() }; },
    // TV mode's lighter picture (render-quality.js TV_RENDER, a half-size glow, no FXAA) and its frame pacing.
    setTvProfile(on) { if (tvProfile === !!on) return; tvProfile = !!on; resize(); },
    setFramePacing(options) { pacer.set(options); },
    // A centred menu dims the farm: it draws at most 24 frames a second behind it.
    setMenuOpen(on) { menuOpen = !!on; pacer.setMenu(on); },
    get pacing() { return { cap: pacer.cap, settled: pacer.settled, tv: tvProfile, drawn: drawnFrames, bloomWidth: bloom.renderTargetsHorizontal?.[0]?.width ?? 0, fxaa: antialias.enabled }; },
    selectPiece(instance) { places.select(instance); },
    // The pad's arrange ring (ui/pad-arrange.js, handover 72): where each piece
    // in this room, the garden or the foyer stands on screen; an outline on the one
    // the ring is on; and the room camera slid along by the right stick.
    pieceSpots() {
      const out = [], c = new THREE.Vector3(), r = viewRect;
      const keep = (id, x, y, z) => { const v = c.set(x, y, z).project(active()); if (v.z > 1) return; const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height; if (sx > r.left - 8 && sx < r.right + 8 && sy > r.top - 8 && sy < r.bottom + 8) out.push({ id, x: sx, y: sy }); };
      if (view.place === "room" && places.place?.kind === "room") {
        for (const p of state.house.placed) { if (p.room !== places.place.id) continue; const b = places.pieceBox(p.instance); if (b) { const m = b.getCenter(new THREE.Vector3()); keep(p.instance, m.x, m.y, m.z); } }
      } else if (view.place === "estate") for (const p of state.estate.placed) keep(p.instance, p.x, .6, p.z);
      else if (view.place === "foyer") for (const p of state.hollowHouse.foyer.placed) keep(p.instance, p.x, (p.y ?? .07) + .5, p.z);
      return out;
    },
    hoverPiece(instance) {
      if (view.place === "room") places.select(instance); else if (view.place === "estate") estateView.hover?.(instance);
      else if (view.place === "foyer") { const p = instance && state.hollowHouse.foyer.placed.find((q) => q.instance === instance); foyerView.preview(p ? { ...p } : null); }
    },
    panRoom(dx) { if (view.place !== "room") return false; view.x += dx; clampView(); return true; },
    previewPiece(instance, x, z, ok, pose) { places.preview(instance, x, z, ok, pose); },
    showGrid(on) { places.setGrid(on); },
    cellAt(point, type, wall, snap = .1) { return places.cellAt(point, type, wall, snap); },
    movePiece(instance, pose, ok) { places.movePiece(instance, pose, ok); },
    hostPoint(instance, point) { return places.hostPoint(instance, point); },
    rotatePiece(instance) { places.rotatePiece(instance); },
    // Keeps a selected piece clear of its toolbar (an element), or stops, leaving the camera be.
    keepInView(instance, bar) { kept = instance ? { instance, bar } : null; aimNext = !!instance; if (!instance) glide = null; },
    screenPoint(x, y, z) { return project(new THREE.Vector3(x, y, z)); },
    // Just above their heads: they lean back so they stand 2.3 tall on screen, which a point straight up from the feet reaches at 2.3 / cos(PITCH).
    actorPosition(who) { const p = actors[who]?.model.position ?? new THREE.Vector3(HOMES[who].x, 0, HOMES[who].z); return project(new THREE.Vector3(p.x, 2.5 / Math.cos(PITCH), p.z)); },
    focus(x, z, zoom = view.zoom) { view.x = x; view.z = z; view.zoom = zoom; frame(); },          // frame() clamps once the new zoom is in
    setBloom(on) { bloomOn = on; },
    setAmbience(on) { ambience.set(on); },
    ambience,
    setVoxelCharacters(on) { if (on !== voxelCharacters) { voxelCharacters = on; placeCharacters(); } },
    get characterStyle() { return skyla ? (voxelCharacters ? "voxels" : "sprites") : "loading"; },
    setShadows(on) { shadowsOn = !!on; applyShadowMode(view.place === "village" ? villageGraphics.villageShadows : shadowsOn); },
    renderer,
  };
}
