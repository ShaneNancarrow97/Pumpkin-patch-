// An owner as the rest of the game holds one: a group that is stood somewhere and told what is going on, with a figure in
// it that walks, works and looks about by itself (owner-motion.js). The same group serves the farm, the rooms, the garden
// and the village. Painted figures (sprite-actors.js) stay for costumes, the wheelchair, and until the models have loaded.
import * as THREE from "three";
import { readOwner, readMoves } from "./owner-file.js";
import { ownerModel } from "./owner-model.js";
import { ownerTools } from "./owner-tools.js";
import { OwnerMotion } from "./owner-motion.js";

export const OWNER_HEIGHT = 2.42;                                    // Shane's, in the world; Natalie stands to him as she does in life
const kit = { people: {}, book: null, ready: null, unit: 1 }, BASE = { shane: ["beanie", 0x1a1210], natalie: ["sweater", 0x604625] };
const plain = (bytes) => (bytes instanceof ArrayBuffer ? bytes : new Uint8Array(bytes).buffer);
async function picture(url) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}
// Hands the models over, once: { moves, shane: { model, near, far }, natalie: { … } } as owner-assets.js bundles them.
export function loadOwners({ moves, ...people }, load = picture) {
  return kit.ready ??= (async () => {
    const book = readMoves(plain(moves)), done = {};
    await Promise.all(Object.entries(people).map(async ([who, f]) => { const [near, far] = await Promise.all([load(f.near), load(f.far)]); done[who] = { owner: readOwner(plain(f.model)), textures: { near, far } }; }));
    Object.assign(kit, { book, people: done, unit: OWNER_HEIGHT / (done.shane ?? Object.values(done)[0]).owner.high });
    return true;
  })().catch((error) => { console.warn("The owners' models did not load; the painted figures stay.", error); return false; });
}
export const ownersLoading = () => kit.ready ?? Promise.resolve(false);
export const ownerTextures = () => Object.values(kit.people).flatMap(({ textures }) => [textures.near, textures.far]);

let count = 0;
// The model of an owner in their own clothes, or null: then the painted one is wanted.
export function ownerFigure(who, { look = null, outfit = null } = {}) {
  const kin = kit.people[who];
  if (!kin || (outfit && !outfit.endsWith("-base"))) return null;
  const [key, base] = BASE[who], colour = look?.[key], dye = colour !== undefined && colour !== null && colour !== base ? { colour, light: kin.owner.knit ?? .2 } : null;
  const actor = new THREE.Group(), motion = new OwnerMotion(kin.owner, kit.book, { scale: kit.unit, seed: ++count }), model = ownerModel(kin.owner, motion, kin.textures, dye), tools = ownerTools(), { root } = model;
  root.scale.setScalar(kit.unit); root.add(tools.group);
  actor.name = `${who} on foot`;
  actor.add(new THREE.Group(), root);                                // painted figures lean back in their first child; this one has nothing in it
  let clock = null, want = 0;
  const place = new THREE.Vector3(), turn = new THREE.Quaternion(), one = new THREE.Vector3();
  // One moment of their life. time: seconds, standing still while the game is paused; heading {x, z} or yaw: which way they
  // mean to face (else the way they go); deed { kind, share, beat, seat }: what they are at (DEEDS); look: a place their
  // eyes go to; ground(x, z): the height of uneven ground; calm: no idle fidgets.
  function live({ time = (clock ?? 0) + 1 / 60, heading = null, yaw = null, moving = null, deed = null, look: at = null, talking = false, ground = null, calm = false } = {}) {
    const p = actor.position, dt = clock === null ? 0 : Math.min(.1, Math.max(0, time - clock)), dx = p.x - motion.x, dz = p.z - motion.z;
    clock = time;
    if (yaw !== null) want = yaw; else if (heading && Math.hypot(heading.x, heading.z) > 1e-4) want = Math.atan2(heading.x, heading.z); else if (moving && dt && Math.hypot(dx, dz) / dt > .12) want = Math.atan2(dx, dz);
    motion.step(dt, { x: p.x, y: p.y, z: p.z, yaw: want, deed, look: at, ground, moving, talking, calm });
    root.rotation.y = motion.yaw - actor.rotation.y;
    model.face(motion.blink.k, motion.mouth);
    const h = motion.held; tools.hold(h.kind);
    if (h.kind) { const grow = h.k * (2 - h.k); tools.group.matrix.compose(place.set(...h.at), turn.set(...h.turn).normalize(), one.setScalar(Math.max(.02, grow))); tools.group.matrixWorldNeedsUpdate = true; }
  }
  actor.userData = {
    kind: "person", solid: true, who, live, motion, model,
    // Turns them at once: a new scene, a doorway, a seat.
    face(yaw) { want = yaw; motion.yaw = yaw; motion.turning = 0; motion.fresh = true; },
    tip: (out) => tools.tip(out),
    dispose() { model.dispose(); tools.dispose(); actor.removeFromParent(); },
  };
  live({ time: 0 }); clock = null;
  return actor;
}
export const isSolid = (actor) => !!actor?.userData?.solid;
