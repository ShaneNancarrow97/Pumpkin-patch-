import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";
import { panelled } from "../ride/ride-carpentry.js";
import { trimmed, lined, leafed, drape, pole, run, PROFILES, WALL, TRIM } from "./hollow-joinery.js";

// The doors. Every one is the same size, hangs in the middle of its wall and
// opens away from you, its hinge on your right and its knob by your left hand.
// It belongs to the room behind it, and has a group of its own, for it is seen
// from both sides.
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const WIDE = .92, HIGH = 2.1, KNOB = Object.freeze([-(WIDE / 2 - .066), .98, .055]);
const FULL = 1.78;          // how far it swings, where there is room for it

// `kind` is what it is made of (hollow-plan.js); `finish` the way in to the attraction that the farm has chosen.
export function hangDoor(shop, kind, { finish = "gothic-door", seed = 1, out = false, full = FULL } = {}) {
  const { group } = shop, k = createKit({ seed: 900 + seed }), leaf = new THREE.Group(), l = createKit({ seed: 950 + seed }), W = WIDE, H = HIGH; let cloth = null; const wood = kind === "ward" ? "enamel" : "walnut", tone = kind === "ward" ? .9 : 1;
  // the frame, on both sides, and through the wall
  if (kind !== "iron") { lined(k, W, H, { m: wood, tone }); for (const s of [0, PI]) k.at({ turn: s, z: s ? -WALL / 2 : WALL / 2 }, () => trimmed(k, W, H, { m: wood, tone, head: kind === "entrance" || kind === "front" ? .8 : 0 })); }
  else { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.board("stone", s * (W / 2 + .13 - (i % 2) * .03), .17 + i * .345, 0, .30 - (i % 2) * .06, .335, WALL + .09, { worn: .02, tone: .75, loose: .4 }); k.board("stone", 0, H + .13, 0, W + .7, .28, WALL + .1, { worn: .025, tone: .7 }); k.board("slab", 0, .006, 0, W, .03, WALL + .1, { worn: .01, tone: .6 }); }
  if (kind === "entrance" && finish === "velvet-curtains") {
    // two curtains on a brass pole, that part in the middle
    for (const s of [0, PI]) k.at({ turn: s, z: s ? -WALL / 2 - .02 : WALL / 2 + .02 }, () => pole(k, -(W / 2 + .2), W / 2 + .2, H + .02, { z: .1 })); cloth = [-1, 1].map((s) => { const g = new THREE.Group(), c = createKit({ seed: 970 + s }); drape(c, 0, s * (W / 2 + .06), .004, H + .02, { z: 0, folds: 5, deep: .035, seed: s + 3, tone: [1, .9, .9] }); g.add(c.build(shop.of, { name: "door curtain" })); g.position.set(-s * -(W / 2 + .06) * 0, 0, 0); leaf.add(g); return { g, s }; });
  } else if (kind === "planks") { l.at({ x: 0, y: .01 }, () => panelled(l, W - .02, H - .02, { wood: "planks", tone: .6 })); l.at({ x: W - .02, y: .01, turn: PI }, () => panelled(l, W - .02, H - .02, { wood: "planks", tone: .5 })); }
  else if (kind === "iron") { for (let i = 0; i < 6; i++) l.board("planks", .08 + i * .152, H / 2, 0, .15, H - .02, .06, { tone: .42 + .16 * l.r(), along: 1 }); for (const s of [-1, 1]) { for (const y of [.3, 1.02, 1.78]) { l.board("rust", W * .47, y, s * .036, W * .9, .075, .012, { tone: .5, worn: .004 }); for (let i = 0; i < 6; i++) l.bolt(.08 + i * .152, y, s * .043, "z", s, .013); } for (const x of [.03, W - .05]) l.board("rust", x, H / 2, s * .035, .05, H - .06, .01, { tone: .45, along: 1, worn: .004 }); l.at({ x: W - .12, y: 1.02, z: s * .05 }, () => l.tube("rust", Array.from({ length: 15 }, (_, i) => [Math.cos(i / 14 * 2 * PI) * .062, -.05 + Math.sin(i / 14 * 2 * PI) * .062, s * .012]), .0095, { sides: 7, caps: false, tone: .6 })); } }
  else {
    leafed(l, W - .012, H - .012, { m: wood, tone: kind === "front" ? .8 : tone, metal: kind === "ward" ? "rust" : "brass", split: kind === "ward" ? .46 : .50 });
    if (kind === "front") for (const s of [-1, 1]) l.at({ x: W / 2, y: 1.52, z: s * .024, turn: s < 0 ? PI : 0 }, () => { if (s === (out ? 1 : -1)) { l.tube("brass", Array.from({ length: 13 }, (_, i) => { const a = -PI * .12 + i / 12 * PI * 1.24 + PI; return [Math.cos(a) * .052, Math.sin(a) * .062 - .02, .030]; }), .009, { sides: 8, tone: .8 }); l.at({ y: .035, lean: PI / 2 }, () => l.turned("brass", [[.034, 0], [.034, .012], [.024, .026], [.012, .036], [0, .038]], { sides: 16, tone: .8 })); } l.board("brass", 0, -.42, .004, .26, .056, .010, { tone: .7, worn: .004 }); l.board("rust", 0, -.42, .010, .20, .024, .004, { tone: .08, worn: .001 }); });
    if (kind === "ward") for (const s of [-1, 1]) l.at({ x: W / 2, y: 1.52, z: s * .030, turn: s < 0 ? PI : 0 }, () => { l.tube("rust", Array.from({ length: 25 }, (_, i) => [Math.cos(i / 24 * 2 * PI) * .15, Math.sin(i / 24 * 2 * PI) * .15, 0]), .016, { sides: 8, caps: false, tone: .8 }); l.sheet("pane", 16, 3, (u, v) => [Math.cos(u * 2 * PI) * .145 * v, Math.sin(u * 2 * PI) * .145 * v, -.004], { tone: .10 }); });
  }
  if (kind === "entrance" && finish === "briar-arch") for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const P = [], turnings = k.r() * 6; for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * PI * .5, up = Math.min(1, t * 1.5); P.push([s * (W / 2 + .10 + .05 * Math.sin(t * 9 + turnings) - .62 * smooth(.62, 1, t)), up * (H + .14) + .05 * Math.sin(t * 7 + j), WALL / 2 + .06 + .045 * Math.cos(t * 11 + turnings) + .02 * j]); if (i > 1 && k.r() < .8) { const q = P[i]; k.tube("bark", [q, [q[0] + (k.r() - .5) * .06, q[1] + (k.r() - .5) * .06, q[2] + .035 + .03 * k.r()]], (u) => .005 * (1 - .9 * u), { sides: 4, caps: false, tone: .5 }); } } k.tube("bark", P, (t) => .017 * (1 - .55 * t), { sides: 6, tone: .42 }); }
  const frame = k.build(shop.of, { name: "door frame" }); group.add(frame); if (l.parts.size) leaf.add(l.build(shop.of, { name: "door leaf" }));
  if (cloth) leaf.position.set(0, 0, 0); else { leaf.position.set(W / 2 - .004, .008, -.012); leaf.rotation.y = PI; } group.add(leaf);
  const grip = new THREE.Vector3(); return {
    kind, group, leaf, cloth: !!cloth, knob: KNOB,
    // Where its knob is just now, in the world, on the side you come from.
    held(out = grip) { leaf.updateWorldMatrix(true, false); return leaf.localToWorld(cloth ? out.set(-.02, 1.1, .05) : out.set(W - .066, .975, -.055)); },
    // Swung so far round, or drawn so far apart; and how it stands in its frame when somebody tries it. (Told, and not set: what a stage has of a door is a copy.)
    lay(open = 0, shake = 0) { if (cloth) { for (const { g, s } of cloth) { const w = 1 - .74 * open; g.scale.x = w; g.position.x = s * (W / 2 + .06) * (1 - w); g.rotation.y = 0; g.position.z = .02 * s + .05 * shake * s; } return; } leaf.rotation.y = PI - open * full - shake * .012; },
  };
}
