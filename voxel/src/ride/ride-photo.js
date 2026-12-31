import * as THREE from "three";
import { createMate, MOODS } from "./ride-company.js";
import { faceAt } from "./ride-cues.js";
import { POSE } from "./ride-scenes.js";
import { SEAT } from "./ride-wagon.js";

// The photo they sell you at the end of the ride. A camera on the front board
// goes off and has the two of you at your worst; and, unless you asked for the
// gentle ride, somebody nobody bought a ticket for.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SCREAMING = { ...MOODS.startled, spine: [.02, 0, .05], head: [-.16, .10, .08], jaw: [.98], lids: [-.16], armL: [.24, .40, .42, .5, -.5, 0, 0, .15, .85, .1], armR: [.12, .30, .40, .5, -.5, 0, 0, .15, .85, .1] };
const CLINGING = { ...MOODS.shying, spine: [.10, .10, .30], head: [.02, .04, .22], jaw: [.72], lids: [-.10], armL: [-.42, .10, .42, .7, -.1, 0, 0, .75, .3, .4], armR: [-.14, -.06, .44, .5, 0, 0, 0, .75, .3, .4] };
const FROZEN = { ...MOODS.tense, spine: [.16, 0, .10], head: [-.04, 0, .06], jaw: [.55], lids: [-.18] };
const DUCKING = { ...MOODS.hiding, spine: [.40, 0, .14], head: [-.05, 0, .10], jaw: [.60], lids: [-.08], armL: [-.08, .56, .20, .9, .5, 0, 0, .5, .5, .3], armR: [-.04, .60, .14, .9, .5, 0, 0, .5, .5, .3] };
const PAIRS = [[SCREAMING, CLINGING], [DUCKING, SCREAMING], [CLINGING, FROZEN], [FROZEN, DUCKING]];
// In the gentle photo you are only pleased to be home.
const CHEERING = { ...MOODS.rest, spine: [.02, 0, -.06], head: [-.06, 0, -.08], jaw: [.06], armL: [.34, .62, .30, .3, 0, 0, 0, .2, .5, .1], armR: [.02, -.60, .46, .2, .2, 0, 0, .55, .12, .3] };
const PLEASED = { ...MOODS.rest, spine: [.06, 0, .10], head: [-.02, 0, .12], jaw: [.03] };
// Who it was: somebody you have met on the way. `face` is where that goes, in the wagon; `glow` is how much more light than you it needs.
const LOOMING = { ...POSE.float, hips: [0, 0, 0, .16, 0, 0], spine: [.42, 0, .04], head: [.04, 0, .10], jaw: [.16] };
export const GUESTS = Object.freeze({
  hood: { face: [-.265, 2.52, 1.80], tilt: -.16, glow: 1.7, pose: LOOMING }, bride: { face: [-.265, 2.50, 1.78], tilt: .20, glow: 1, pose: LOOMING }, hollow: { face: [-.265, 2.56, 1.84], tilt: .14, glow: 1.3, pose: LOOMING },
  granny: { face: [-.265, 2.46, 1.80], tilt: -.10, glow: 1, pose: LOOMING }, convict: { face: [-.265, 2.48, 1.76], tilt: .24, glow: 1, pose: { ...LOOMING, jaw: [.8] } },
});
let taken = 0;

export function takePhoto(stage, renderer, { width = 1200, height = 900, guest = null, turn = taken++ } = {}) {
  const { wagon, night, picture, gentle } = stage, U = night.uniforms, mate = stage.cues?.company.mate, kin = stage.voice === "f" ? "mate-f" : "mate-m"; if (!mate || !stage.models.has(kin)) return null;
  const eye = new THREE.PerspectiveCamera(24, width / height, .3, 40), at = V(), way = V(), you = createMate(stage, kin, "you", { x: SEAT.x, side: -1 }), { meshes, bones } = stage.body.hands, met = Object.keys(GUESTS).filter((n) => [...stage.actors.values()].some((a) => a.name === n)), [mine, theirs] = PAIRS[turn % PAIRS.length];
  for (const a of stage.actors.values()) a.show(false); meshes.visible = bones.visible = false; wagon.updateMatrixWorld(true);
  wagon.localToWorld(eye.position.set(.02, 2.34, -1.72)); wagon.localToWorld(at.set(-.17, 2.19, 1.4)); eye.lookAt(at); eye.updateMatrixWorld(true);
  const pose = (m, mood) => { m.a.look.at = eye.position; m.a.look.head = .55; m.a.look.eyes = 1; m.a.look.square = m.a.look.tilt = 0; m.still(mood); m.show(true); return m.a; }, people = [pose(you, gentle ? CHEERING : mine), pose(mate, gentle ? PLEASED : theirs)]; let glow = null;
  if (!gentle && met.length) {
    const name = met.includes(guest) ? guest : met[turn % met.length], G = GUESTS[name], it = stage.actor(name, "photo"); wagon.add(it.root); it.root.rotation.set(0, Math.PI, 0); it.root.position.set(-.27, .9, 2.02); it.look.at = eye.position; it.look.head = 0; it.look.eyes = 1; it.look.square = .9; it.look.tilt = G.tilt; it.set({ lids: [-.05], ...G.pose }); it.twitch = 0; it.show(true); people.push(it);
    wagon.updateMatrixWorld(true); it.tick(1e-3); faceAt(it, wagon.localToWorld(V(...G.face))); glow = it.mesh.material.uniforms.uTint?.value; glow?.multiplyScalar(G.glow);
  }
  for (const a of people) { a.mesh.layers.set(0); a.settle(); } for (let i = 0; i < 24; i++) for (const a of people) { a.root.updateWorldMatrix(true, false); a.tick(1 / 60); }
  // the flash: hard, white, and beside the lens; what it does not reach is night
  const set = (u, f) => { const was = u.value.clone(); f(u.value); return () => u.value.copy(was); }, dim = (u, k) => set(u, (v) => v.multiplyScalar(k)), far = eye.position.distanceTo(at); eye.getWorldDirection(way);
  const back = [set(U.uHeadAt, (v) => wagon.localToWorld(v.set(.34, 2.62, -1.70))), set(U.uHeadAim, (v) => v.copy(way)), set(U.uHeadColour, (v) => v.set(1, .98, .94).multiplyScalar(2.6 * (far * far + 1))), dim(U.uTorchColour, 0), dim(U.uNearColour, 0), dim(U.uAirColour, .35), dim(U.uSky, .4), dim(U.uMoonColour, .4)], e = picture.eye, kept = { ...e };
  Object.assign(e, { open: 1, squeeze: 0, pulse: 0, daze: 0, burn: 0, fringe: e.fringe * .3, exposure: e.exposure * 1.22 }); stage.fill(eye); renderer.setSize(width, height, false); picture.render(renderer, stage.wood, eye, { seconds: stage.time + 30, width, height });
  const sheet = document.createElement("canvas"); sheet.width = width; sheet.height = height; sheet.getContext("2d").drawImage(renderer.domElement, 0, 0, width, height); const shot = sheet.toDataURL("image/jpeg", .88); sheet.width = 0;
  Object.assign(e, kept); for (const f of back) f(); glow?.multiplyScalar(1 / GUESTS[people[2].name].glow); for (const a of people) a.show(false); mate.show(true); meshes.visible = bones.visible = true;
  return gentle ? { picture: shot, caption: "Party of two.", alt: "The two of you on the hay bale at the end of the ride, one of you waving." } : { picture: shot, caption: "Party of two, it says on your ticket.", alt: "The two of you on the hay bale, screaming. A third passenger leans in between you, looking straight at the camera." };
}
