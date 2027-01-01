// Gathers the village's lamplight from what is built. Every glowing box is a light (panes shine outwards from their
// wall, lanterns all round), every carved pumpkin and glowing plant too, and everything that stands on the ground
// throws a shadow, so there is no list to keep: a home repaired, a lantern set down or a stall raised lights up the
// ground it stands on. content/village-lamplight.js paints the pictures, village-lamp-shader.js lets the materials
// read them. What changes is repainted a tile at a time, nearest first, within a few milliseconds a frame.
import * as THREE from "three";
import { BOX, LAMP_FIELD, createLampField, lampTiles, paintLampTile, standBoxes } from "./content/village-lamplight.js";
import { VILLAGE_PLANTS } from "./content/village-plants.js";
import { paintFallen } from "./content/village-ground.js";
import { RAMPS } from "./content/foliage.js";
import { BLANK_LAMPS, lampLight, takeVillageLamp } from "./village-lamp-shader.js";
import { rampOf, villagePlantGeometry } from "./village-foliage.js";
import { isVoxelBatch } from "./voxel-finish.js";

const REACH = 14;                                                            // the farthest any lamp shines, in world units
// Trees shade what is beneath them; the rest that is solid stands in a lamp's way.
const CROWNS = new Set(["moth", "tree", "moonroot", "birch", "apple", "pine", "dead"]), SOLID = new Set(["bush", "blooming", "ball", "cone", "row", "gourd", "jack", "corn", "sheaf"]);
// Plants that shine: how high the light is (in the plant's own units), how strong, and how far it reaches.
const SHINING = { jack: { y: .42, power: .85, r: 6.2, colour: [1, .4, .07] }, glowcap: { y: .4, power: .34, r: 3.6 }, moonroot: { y: 3.4, power: .3, r: 7.5, colour: [.42, .62, 1] }, moth: { y: 5.6, power: .8, r: 14, colour: [1, .5, .2] } };
// How thickly each tree sheds. A leaf that falls green has yellowed by the time it lies.
const SHEDS = { moth: 1.15, tree: .8, birch: .7, apple: .55, moonroot: .4, dead: .16, pine: .1 };
const shed = (ramp) => { const c = RAMPS[rampOf(ramp)]?.[4] ?? 0xb0702c, r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, green = g > r * 1.04 && g > b; return green ? [r * .4 + 118, g * .5 + 52, b * .5 + 12] : [r, g, b]; };
const deep = (c) => { const m = Math.max(...c, 1e-4); return c.map((v) => (v / m) ** 1.5); };

// Everything under a group (already in its final place) as plain numbers in world units: what stands, what glows.
export function gatherLamplight(group, plants = null, scale = 1.5) {
  const boxes = [], glows = [], crowns = [], shines = [], local = new THREE.Matrix4(), world = new THREE.Matrix4(), tint = new THREE.Color();
  group.updateWorldMatrix(true, true);
  const walk = (o) => {
    if (o.userData.lampless || o.userData.voxelAOMovable) return;
    // Cut crystal shines too, more softly than a flame.
    if (o.userData.slabs === "gems") for (let i = 0; i < o.count; i++) { const e = world.multiplyMatrices(o.matrixWorld, local.fromArray(o.instanceMatrix.array, i * 16)).elements; tint.fromArray(o.instanceColor.array, i * 3); glows.push({ x: e[12], y: e[13], z: e[14], area: Math.hypot(e[0], e[1], e[2]) * Math.hypot(e[4], e[5], e[6]) * .2, colour: deep([tint.r, tint.g, tint.b]), thin: false, ax: 0, az: 0, half: 0 }); }
    if (isVoxelBatch(o)) {
      const glowing = o.material.isMeshBasicMaterial; if (!o.material.visible || (glowing && o.material.transparent)) return;
      for (let i = 0; i < o.count; i++) {
        const e = world.multiplyMatrices(o.matrixWorld, local.fromArray(o.instanceMatrix.array, i * 16)).elements;
        const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]), high = (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) / 2; if (!(sx * sy * sz > 1e-9)) continue;
        const upright = Math.abs(e[5]) > sy * .985, c = upright ? e[0] / sx : 1, s = upright ? e[2] / sx : 0, hx = upright ? sx / 2 : (Math.abs(e[0]) + Math.abs(e[4]) + Math.abs(e[8])) / 2, hz = upright ? sz / 2 : (Math.abs(e[2]) + Math.abs(e[6]) + Math.abs(e[10])) / 2;
        boxes.push(e[12], e[14], hx, hz, c, s, e[13] - high, e[13] + high);
        if (!glowing) continue; if (o.instanceColor) tint.fromArray(o.instanceColor.array, i * 3); else tint.setRGB(1, 1, 1);
        const thin = Math.min(sx, sz) < Math.max(sx, sz) * .4 && upright, flip = sz < sx; // which way a pane looks: along its thin side
        glows.push({ x: e[12], y: e[13], z: e[14], area: Math.max(sx, sz) * Math.max(sy, thin ? 0 : Math.min(sx, sz)), colour: deep([tint.r, tint.g, tint.b]), thin, ax: thin ? (flip ? -s : c) : 0, az: thin ? (flip ? c : s) : 0, half: Math.min(sx, sz) / 2 });
      }
    }
    for (const child of o.children) walk(child);
  };
  walk(group);
  for (const p of plants ?? []) {
    const spec = VILLAGE_PLANTS[p.kind]; if (!spec) continue; const { min, max } = villagePlantGeometry(p.kind, ((p.shape ?? 0) % spec.shapes + spec.shapes) % spec.shapes, spec.cells.length - 1).boundingBox, size = (p.size ?? 1) * scale, x = p.x * scale, y = (p.y ?? 0) * scale, z = p.z * scale, wide = (max.x - min.x) / 2 * size, wideZ = (max.z - min.z) / 2 * size, tall = max.y * size;
    if (CROWNS.has(p.kind)) { const r = Math.max(wide, wideZ) * .86; crowns.push({ x, z, r, thick: SHEDS[p.kind] ?? .5, leaf: shed(p.ramp ?? "green"), y: tall * .62, top: y + tall * .4, depth: p.kind === "dead" ? .3 : p.kind === "moonroot" ? .5 : .78 }); const t = p.kind === "moth" ? 1.5 : Math.min(.42, tall * .035); boxes.push(x, z, t, t, 1, 0, y - .5, y + tall * .5); }
    else if (SOLID.has(p.kind)) { const a = p.turn ?? 0; boxes.push(x, z, wide * .82, wideZ * .82, Math.cos(a), -Math.sin(a), y - .3, y + tall * (p.kind === "corn" ? .7 : .86)); }
    const glow = SHINING[p.kind]; if (glow) { const ramp = RAMPS[rampOf(p.ramp ?? "green")]?.[3]; if (!glow.colour) tint.set(ramp ?? 0xffffff); shines.push({ x, y: y + glow.y * size, z, r: Math.min(REACH, glow.r * Math.sqrt(p.size ?? 1)), power: glow.power, colour: glow.colour ?? deep([tint.r, tint.g, tint.b]) }); }
  }
  return { boxes: Float32Array.from(boxes), glows, crowns, shines };
}

// Glowing boxes that belong together (the panes of a window, the four sides of a lantern) shine as one.
export function clusterGlows(glows, named = [], reach = REACH) {
  const cells = new Map(), lamps = named.map((l) => ({ x: l.x, y: l.y, z: l.z, r: l.r ?? 12.5, power: l.power ?? 1.15, colour: l.colour ?? [1, .43, .11], weight: 0 }));
  for (const g of glows) {
    let mine = null; for (const l of lamps) if (Math.abs(l.x - g.x) < 1.15 && Math.abs(l.z - g.z) < 1.15 && Math.abs(l.y - g.y) < 1.3) { mine = l; break; }
    if (mine) { if (g.area > .02 && !mine.kept) { const w = g.area, had = mine.weight + .3; mine.colour = mine.colour.map((c, k) => (c * had + g.colour[k] * w) / (had + w)); mine.weight += w; } continue; }
    const key = `${Math.round(g.x / 1.5)},${Math.round(g.y / 1.7)},${Math.round(g.z / 1.5)},${g.thin ? Math.round(Math.atan2(Math.abs(g.az), Math.abs(g.ax)) * 4 / Math.PI) : 9}`;
    const c = cells.get(key) ?? cells.set(key, { x: 0, y: 0, z: 0, area: 0, colour: [0, 0, 0], ax: 0, az: 0, thin: 0, half: 0 }).get(key), w = Math.max(.002, g.area), way = c.ax * g.ax + c.az * g.az < 0 ? -1 : 1;
    c.x += g.x * w; c.y += g.y * w; c.z += g.z * w; c.area += w; for (let q = 0; q < 3; q++) c.colour[q] += g.colour[q] * w; if (g.thin) { c.ax += g.ax * w * way; c.az += g.az * w * way; c.thin += w; c.half = Math.max(c.half, g.half); }
  }
  for (const c of cells.values()) {
    if (c.area < .012) continue; const a = c.area, long = Math.hypot(c.ax, c.az), pane = c.thin > a * .6 && long > .5 * c.thin;
    // A lantern is small but every side of it shines; a window is large and shines one way.
    const [broad, bright] = pane ? [.9, .5] : [.35, .16];
    lamps.push({ x: c.x / a, y: c.y / a, z: c.z / a, r: Math.min(reach, 3 + 6.6 * (1 - Math.exp(-a / broad))), power: 1.05 * (1 - Math.exp(-a / bright)), colour: c.colour.map((v) => v / a), ...(pane ? { pane: true, ax: c.ax / long, az: c.az / long, half: c.half } : {}) });
  }
  return lamps;
}

// base: the height the pictures count from (0 in the valley; a cave's own floor, for they can tell only so far down).
export function createVillageLamplight({ bounds, groundAt: ground, lamps = [], scale = 1.5, base = 0 }) {
  const groundAt = base ? (x, z) => ground(x, z) - base : ground, lower = (l) => base ? { ...l, y: l.y - base } : l, named = lamps.map(lower);
  const field = createLampField(bounds, groundAt), owners = new Map(), tiles = new Map(), T = LAMP_FIELD.texel;
  const picture = (data) => { const t = new THREE.DataTexture(data, field.w, field.h); t.magFilter = t.minFilter = THREE.LinearFilter; return t; }, light = picture(field.light), way = picture(field.way);
  let fall = BLANK_LAMPS.fall, shedding = "";
  const all = { x0: bounds.x0, z0: bounds.z0, x1: bounds.x1, z1: bounds.z1 }, stats = { lamps: 0, crowns: 0, boxes: 0, tiles: 0, painted: 0, uploads: 0, milliseconds: 0 };
  let stale = [], shining = [], crowns = [], fresh = false, lit = false, sorted = null, keep = named, complete = false; const from = { x: Infinity, z: 0 };
  const boundsOf = (list) => { const b = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity }; for (let o = 0; o < list.boxes.length; o += BOX) { const r = Math.max(list.boxes[o + 2], list.boxes[o + 3]) + 1; b.x0 = Math.min(b.x0, list.boxes[o] - r); b.x1 = Math.max(b.x1, list.boxes[o] + r); b.z0 = Math.min(b.z0, list.boxes[o + 1] - r); b.z1 = Math.max(b.z1, list.boxes[o + 1] + r); } for (const l of [...list.shines, ...list.glows, ...list.crowns]) { b.x0 = Math.min(b.x0, l.x - 2); b.x1 = Math.max(b.x1, l.x + 2); b.z0 = Math.min(b.z0, l.z - 2); b.z1 = Math.max(b.z1, l.z + 2); } return b.x0 < b.x1 ? b : null; };
  // A pane shines to the side where there is open ground; one that stands free shines all round.
  function aim(l) {
    if (!l.pane) return l; const { x0, z0, w, h, tops } = field;
    const blocked = (side) => { for (const d of [.55, .95]) { const i = Math.floor((l.x + l.ax * side * (l.half + d) - x0) * T), j = Math.floor((l.z + l.az * side * (l.half + d) - z0) * T); if (i >= 0 && j >= 0 && i < w && j < h && tops[j * w + i] > l.y + .1) return true; } return false; };
    const a = blocked(1), b = blocked(-1); if (a === b) return a ? null : { ...l, power: l.power * .9 }; const side = a ? -1 : 1;
    return { ...l, nx: l.ax * side, nz: l.az * side, x: l.x + l.ax * side * (l.half + .12), z: l.z + l.az * side * (l.half + .12), power: l.power * 1.2 };
  }
  // The leaves on the ground are painted again only when a tree comes or goes.
  function drop() {
    const now = `${crowns.length}:${crowns.reduce((n, c, i) => n + c.x * 1.7 + c.z * 3.1 + c.leaf[0] * (1 + i % 7), 0).toFixed(1)}`; if (now === shedding) return; shedding = now;
    const { data, w, h } = paintFallen({ x0: field.x0, z0: field.z0, x1: field.x0 + field.w / T, z1: field.z0 + field.h / T }, crowns), was = fall;
    fall = new THREE.DataTexture(data, w, h); fall.colorSpace = THREE.SRGBColorSpace; fall.magFilter = fall.minFilter = THREE.LinearFilter; fall.needsUpdate = true;
    if (lit) lampLight.lampFall.value = fall; if (was !== BLANK_LAMPS.fall) was.dispose();
  }
  function settle() {
    if (!stale.length) return; const lists = [...owners.values()], whole = stale.includes(all) || stale.length > 24;
    field.highest = Math.max(...lists.map((l) => l.highest), 1); stats.boxes = lists.reduce((n, l) => n + l.boxes.length / BOX, 0);
    for (const b of whole ? [all] : stale) standBoxes(field, lists.map((l) => l.boxes), b === all ? null : b);
    shining = [...clusterGlows(lists.flatMap((l) => l.glows), keep).map(aim).filter(Boolean), ...lists.flatMap((l) => l.shines)]; crowns = lists.flatMap((l) => l.crowns); stats.lamps = shining.length; stats.crowns = crowns.length; drop();
    for (const b of whole ? [null] : stale) for (const tile of lampTiles(field, b && { x0: b.x0 - REACH, x1: b.x1 + REACH, z0: b.z0 - REACH, z1: b.z1 + REACH })) tiles.set(tile.key, tile);
    stale = []; sorted = null;
  }
  function paint(limit, eye) {
    if (!tiles.size) return; const began = performance.now(), S = LAMP_FIELD.tile / T;
    if (eye && Math.hypot(eye.x - from.x, eye.z - from.z) > 12) { sorted = null; from.x = eye.x; from.z = eye.z; }
    if (!sorted) { const off = (t) => eye ? Math.hypot(field.x0 + t.i0 / T + S / 2 - eye.x, field.z0 + t.j0 / T + S / 2 - eye.z) : 0; sorted = [...tiles.values()].map((t) => [off(t), t]).sort((a, b) => b[0] - a[0]); }
    while (sorted.length) {
      const [far, tile] = sorted.pop(); paintLampTile(field, tile, shining, crowns); tiles.delete(tile.key); stats.painted++; fresh = true;
      // Shown when everything near enough to see is done, and again when all of it is.
      if (sorted.length && far < 90 && sorted.at(-1)[0] >= 90) { show(); }
      if (performance.now() - began > limit) break;
    }
    stats.tiles = tiles.size; stats.milliseconds += performance.now() - began; if (!sorted.length) { sorted = null; complete = true; show(); }
  }
  // The outermost texels stay unlit, so whatever stands off the edge of the pictures (a hall, a cave) is lit by neither.
  function show() {
    if (!fresh) return; fresh = false; const { w, h } = field;
    for (let i = 0; i < w; i++) for (const j of [0, h - 1]) { const o = (j * w + i) * 4; field.light.set([0, 0, 0, 80], o); field.way.set([128, 128, 255, 255], o); }
    for (let j = 0; j < h; j++) for (const i of [0, w - 1]) { const o = (j * w + i) * 4; field.light.set([0, 0, 0, 80], o); field.way.set([128, 128, 255, 255], o); }
    light.needsUpdate = way.needsUpdate = true; stats.uploads++;
  }
  return {
    field, tone: lampLight.lampTone.value, get lamps() { return shining; },
    // What an owner (a part of the village, a home, a piece of furniture) has standing and glowing, in place of what it had.
    set(owner, group, plants = group?.userData.plants) {
      const old = owners.get(owner); if (old?.bounds) stale.push(old.bounds); if (!group) { owners.delete(owner); return; }
      const next = gatherLamplight(group, plants, scale); if (base) { for (let o = 0; o < next.boxes.length; o += BOX) { next.boxes[o + 6] -= base; next.boxes[o + 7] -= base; } for (const l of [...next.glows, ...next.shines, ...next.crowns]) l.y -= base; for (const c of next.crowns) c.top -= base; } next.bounds = boundsOf(next); next.highest = 1; for (let o = 7; o < next.boxes.length; o += BOX) if (next.boxes[o] > next.highest) next.highest = next.boxes[o];
      owners.set(owner, next); if (next.bounds) stale.push(next.bounds);
    },
    // The lamps that are known by name, whatever their glass looks like.
    setNamed(list) { keep = list.map(lower); stale.push(...list.map((l) => ({ x0: l.x - 2, x1: l.x + 2, z0: l.z - 2, z1: l.z + 2 }))); },
    has: (owner) => owners.has(owner),
    // Whether every lamp has been painted at least once since the village was built.
    get complete() { return complete; },
    // Paints what is out of date for up to `limit` milliseconds, nearest `eye` first.
    tick(limit = 4, eye = null) { settle(); paint(limit, eye); },
    // Paints everything within `near` of a spot at once (all of it, with none).
    finish(eye = null, near = Infinity) { settle(); if (near === Infinity) { while (tiles.size) paint(1e6, eye); return; } sorted = null; while (tiles.size) { paint(-1, eye); if (!sorted?.length || sorted.at(-1)[0] > near) break; } show(); },
    // The pictures are read only while the village is drawn: the farm's people and tools share some of its materials.
    show(on) {
      if (lit === on) return; lit = on; lampLight.lampMap.value = on ? light : BLANK_LAMPS.light; lampLight.lampWay.value = on ? way : BLANK_LAMPS.way; lampLight.lampFall.value = on ? fall : BLANK_LAMPS.fall;
      lampLight.lampTone.value.w = on ? base : 0;
      if (on) lampLight.lampRect.value.set(field.x0, field.z0, T / field.w, T / field.h); else lampLight.lampRect.value.set(0, 0, 0, 0);
    },
    stats: () => ({ ...stats, width: field.w, height: field.h }),
    dispose() { this.show(false); light.dispose(); way.dispose(); if (fall !== BLANK_LAMPS.fall) fall.dispose(); owners.clear(); },
  };
}

// Dresses whatever lit material in the village does not read the lamps yet (built things take them with their
// finish). People and beasts are painted figures; the rest are faces.
export function dressVillageLamps(root) {
  let count = 0;
  root.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.userData.villageLamp || !(m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial) || m.userData.leaves || m.userData.lampless) continue;
      takeVillageLamp(m, m.userData.lampKind ?? (m.userData.villageWater ? "water" : m.map && !o.isInstancedMesh ? "person" : "face")); count++;
    }
  });
  return count;
}
