// The way to Mothlight: the farm's own road runs on east, past Skyla's shop, between lamps to a stone gate with a moth
// over it. The lamps stand dark until Elowen's letter has been read; then they come on one after another from the shop
// to the gate, the moth lights last, and its wings begin to move.
import * as THREE from "three";
import { Voxels, seeded, vary } from "./voxels.js";
import { villageGateway, villageRoadDistance, ROAD_LAMPS } from "./content/village-gateway.js";
import { buildTerrain, LAYER } from "./farm-terrain.js";
import { strut } from "./village-roofs.js";
import { pennant } from "./village-canvas.js";
import { clearShared } from "./farm-foliage.js";

// How far the gate is turned to the farm (and so to the farm's camera), and half its opening.
const TURN = { near: -.62, far: -.86 }, HALF = 2.2;
const STONE = [0x9087a3, 0x81789a, 0x9d94ae, 0x756c8d], IRON = 0x3a3148, GILT = 0xe0ab4c, VIOLET = 0x6a4a96, MAUVE = 0x8a68b4, GLASS = 0xffbe6a, COLD = 0x6f6888;
const pick = (list, r) => list[(r() * list.length) | 0], FIRST = .7, EACH = .42;           // seconds: before the first lamp lights, and between lamps

// A lamp's glass, as [x, y, z, w, h, d] about its own foot: the pane, then the flame in it.
const PANES = [[0, 0, 0, .3, .42, .3], [0, .08, 0, .14, .24, .32]];
function lampPost(v, r, x, z, side) {
  v.block(x, 0, z, .46, .12, .46, vary(pick(STONE, r), .05, r)); v.block(x, .12, z, .34, .12, .34, vary(pick(STONE, r), .05, r));
  v.block(x, .24, z, .13, 2.42, .13, IRON); v.block(x, .24, z, .2, .1, .2, 0x4b4060); v.block(x, 1.5, z, .19, .06, .19, GILT); v.block(x, 2.66, z, .1, .12, .1, GILT);
  // An arm curls out over the road and holds the lantern.
  const at = (t) => [x, 2.3 + Math.sin(t * Math.PI * .8) * .34, z + side * t * .56]; for (let k = 0; k < 4; k++) strut(v, at(k / 4), at((k + 1) / 4), .07, IRON, .07);
  const [, y, lz] = at(1); v.block(x, y - .08, lz, .05, .1, .05, IRON); v.block(x, y - .15, lz, .4, .07, .4, IRON); v.block(x, y - .21, lz, .5, .06, .5, 0x4b4060); v.block(x, y - .7, lz, .4, .06, .4, IRON);
  for (const a of [-1, 1]) for (const b of [-1, 1]) v.block(x + a * .16, y - .64, lz + b * .16, .045, .43, .045, IRON);
  return [x, y - .64, lz];
}

// Half a moth, from its body out, a letter to a cell: r the rim, w wing, a pale band, e the eye, o its middle.
const WING = [
  "......rrr.",
  "...rrrwwwr",
  "..rwwwaaaw",
  ".rwwwaeeea",
  ".rwwwaeoew",
  ".rwwwwaear",
  ".wwwwwwwr.",
  ".wwwwwrr..",
  ".rwaawr...",
  ".rwaeawr..",
  "..rwawwr..",
  "...rwwr...",
  "....rr....",
], CELL = .135;
const LIT = { r: 0xc98432, w: 0xffca74, a: 0xffe9b4, e: 0xb06af0, o: 0xfff6dc }, DARK = { r: 0xa98f64, w: 0x7a6f9a, a: 0x9288b0, e: 0x54467c, o: 0xb6aecb };
export function mothWing(lit, side) {
  const v = new Voxels(), ink = lit ? LIT : DARK;
  WING.forEach((row, j) => { for (let i = 0; i < row.length;) { const c = row[i]; let n = 1; while (row[i + n] === c) n++; if (c !== ".") v.box(side > 0 ? i * CELL : -(i + n) * CELL, (WING.length - 1 - j) * CELL, c === "r" ? -.06 : c === "e" || c === "o" ? -.02 : -.04, n * CELL, CELL, c === "r" ? .12 : .08, ink[c], lit); i += n; } });
  return v.build({ shadows: false });
}
function buildMoth() {
  const moth = new THREE.Group(), v = new Voxels(); moth.name = "Moth over the gate";
  for (const [y, w, h] of [[.1, .13, .2], [.3, .18, .3], [.6, .22, .3], [.9, .2, .26], [1.16, .24, .22]]) v.block(0, y, .02, w, h, w + .04, 0xe8d2a0); for (const y of [.32, .52, .74]) v.block(0, y, .03, .235, .05, .27, 0x8a6a4a);
  for (const s of [-1, 1]) { for (const [a, y] of [[.07, 1.34], [.11, 1.4], [.15, 1.47], [.19, 1.54], [.24, 1.6], [.3, 1.65], [.37, 1.68]]) v.block(s * a, y, .02, .055, .085, .05, 0xe8d2a0); v.block(s * .44, 1.7, .02, .08, .08, .08, GILT); }
  moth.add(v.build({ shadows: false }));
  const wings = [-1, 1].map((side) => { const hinge = new THREE.Group(), dark = mothWing(false, side), lit = mothWing(true, side); lit.visible = false; hinge.position.x = side * .02; hinge.add(dark, lit); hinge.userData = { side, dark, lit }; moth.add(hinge); return hinge; });
  return { moth, wings };
}

// Two pillars of lavender stone, an iron arch between them, a banner on each and a low wall curving away.
export function buildGate() {
  const v = new Voxels(), r = seeded(7300), lamps = [];
  for (const s of [-1, 1]) {
    const x = s * HALF; v.block(x, 0, 0, .94, .26, .94, vary(0x6f6684, .05, r)); v.block(x, .26, 0, .86, .16, .86, vary(0x8a81a0, .05, r));
    for (let k = 0; k < 6; k++) { const y = .42 + k * .4, shift = k % 2 ? .1 : -.1; v.block(x + (shift - .35) / 2, y, 0, .35 + shift, .385, .68, vary(pick(STONE, r), .06, r)); v.block(x + (shift + .35) / 2, y, 0, .35 - shift, .385, .68, vary(pick(STONE, r), .06, r)); }
    v.block(x, 2.82, 0, .9, .14, .9, vary(0xa79eb8, .04, r)); v.block(x, 2.96, 0, .74, .1, .74, vary(0x8a81a0, .04, r));
    v.block(x, 3.06, 0, .5, .07, .5, IRON); for (const a of [-1, 1]) for (const b of [-1, 1]) v.block(x + a * .2, 3.13, b * .2, .05, .5, .05, IRON); v.block(x, 3.63, 0, .56, .07, .56, IRON); v.block(x, 3.7, 0, .4, .08, .4, 0x4b4060); v.block(x, 3.78, 0, .2, .08, .2, IRON); v.block(x, 3.86, 0, .09, .14, .09, GILT); lamps.push([x, 3.13, 0]);
    // The banner: violet, gilt at its hem, a crescent on it.
    const b = .37; v.block(x, 2.5, b + .02, .62, .06, .07, GILT); v.block(x, 1.36, b, .5, 1.14, .03, VIOLET); v.block(x, 1.24, b, .5, .12, .035, GILT); for (const q of [-1, 1]) { v.block(x + q * .17, 1.04, b, .16, .2, .03, VIOLET); v.block(x + q * .24, 1.36, b + .005, .03, 1.14, .035, MAUVE); }
    for (const [q, y, w, h] of [[-.05, 2.12, .12, .07], [-.1, 1.88, .08, .24], [-.05, 1.81, .12, .07], [.03, 2.17, .07, .05], [.03, 1.78, .07, .05]]) v.block(x + q, y, b + .02, w, h, .02, 0xffdd92);
    // The wall steps down as it leaves.
    for (let k = 0; k < 5; k++) { const a = .2 + k * .16, q = s * (HALF + .62 + k * .5), z = -.16 * k * k * .5, h = 1.22 - k * .19; v.slab(q, h / 2, z, .52, h, .46, vary(pick(STONE, r), .06, r), { yaw: s * a, whole: true }); v.slab(q, h + .05, z, .56, .1, .56, vary(0xa79eb8, .04, r), { yaw: s * a, whole: true }); }
    v.plant("ivy", x + s * .1, .4, { y: 1.5, size: .8, shape: s > 0 ? 1 : 0, ramp: "green", light: .5 });
    for (const [dx, dz, kind, ramp, size] of [[.95, .72, "spire", "azure", 1.2], [1.4, .58, "spire", "violet", 1.35], [1.85, .4, "peony", "rose", 1], [.7, .95, "star", "cream", .95], [2.35, .1, "spire", "azure", 1.15], [1.65, .86, "tuft", "green", .9], [2.7, -.4, "bush", "plum", .62]]) v.plant(kind, x + s * dx, dz, { size, shape: (r() * 4) | 0, turn: r() * 6.28, ramp, light: .56 });
  }
  // The arch: two rails that rise to the middle, bars between them, a curl at each spring, and pennants.
  const at = (t, up) => [-HALF + .3 + t * (HALF * 2 - .6), 3.02 + up + Math.sin(t * Math.PI) * .72, 0], n = 12;
  for (let k = 0; k < n; k++) for (const [up, w] of [[0, .085], [.34, .11]]) strut(v, at(k / n, up), at((k + 1) / n, up), w, IRON, w);
  for (let k = 1; k < n; k++) { const [x, y] = at(k / n, .02); v.block(x, y, 0, .05, .32, .05, k % 3 ? 0x4b4060 : GILT); }
  for (const s of [-1, 1]) { const c = (t) => [s * (HALF - .34 - Math.sin(t * 4.2) * .34 * (1 - t * .55)), 2.92 - (1 - Math.cos(t * 4.2)) * .24 * (1 - t * .5), 0]; for (let k = 0; k < 6; k++) strut(v, c(k / 6), c((k + 1) / 6), .06, IRON, .06); }
  for (const s of [-1, 1]) v.block(s * .72, 2.98, 0, .035, .5, .035, IRON);                 // the board's chains
  for (const s of [-1, 1]) { strut(v, [s * HALF, 3.98, 0], [s * HALF, 4.9, 0], .06, IRON); v.block(s * HALF, 4.88, 0, .1, .1, .1, GILT); pennant(v, r, { x: s * (HALF + .02), y: 4.62, z: 0, long: 1.05, high: .4, yaw: s * Math.PI / 2, colours: s > 0 ? [VIOLET, GILT] : [GILT, VIOLET] }); }
  const group = v.build({ detailShadows: false }); group.name = "The gate"; return { group, lamps };
}

// Lamplight on the road while the lamps are coming on, before the farm's own light is painted afresh (farm-atmosphere.js).
const poolLook = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { strength: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
  fragmentShader: "varying vec2 vUv; uniform float strength; void main() { float d = max(0., 1. - length(vUv - .5) * 2.); gl_FragColor = vec4(vec3(1., .52, .2) * d * d * .42 * strength, 1.); }" });

export function buildVillageGateway(signBoard, state = {}, { onLamp = () => {} } = {}) {
  const root = new THREE.Group(), gate = new THREE.Group(), { group, lamps: tops } = buildGate(), { moth, wings } = buildMoth(); root.name = "Mothlight public road"; gate.name = "Mothlight gate"; root.add(gate); gate.add(group, moth);
  moth.position.set(0, 4.02, .02); moth.rotation.x = -.24;                                   // it leans back a little, to look up at whoever comes
  const board = signBoard("Mothlight", "village road →", 1.7); root.add(board);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.6, 1.5), new THREE.MeshBasicMaterial({ visible: false })); hit.userData = { type: "village" }; root.add(hit);
  let key = "", extension = null, posts = null, glass = null, cold = null, pools = null, places = [], lit = false, from = null, shown = 0;
  const known = () => !!(state.village?.letter || state.village?.invited);
  function clear() {
    if (extension) { root.remove(extension); extension.traverse((o) => o.geometry?.dispose()); extension.material.dispose(); }
    if (posts) { root.remove(posts); clearShared(posts); }
    for (const mesh of [glass, cold, pools]) if (mesh) { root.remove(mesh); mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); }
  }
  // The glass of every lamp in the order they light, so lighting one more is drawing two more boxes.
  function panes(material, grow) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, places.length * PANES.length), m = new THREE.Matrix4();
    places.forEach(([x, y, z, k], i) => PANES.forEach(([, dy, , w, h, d], j) => mesh.setMatrixAt(i * PANES.length + j, m.makeScale(w * k + grow, h * k + grow, d * k + grow).setPosition(x, y + (dy + h / 2) * k, z)))); mesh.frustumCulled = false; root.add(mesh); return mesh;
  }
  function show(n) {
    shown = n; const all = n >= places.length; glass.count = n * PANES.length; pools.count = n; for (const w of wings) { w.userData.lit.visible = all; w.userData.dark.visible = !all; }
    // Once every lamp burns they join the farm's own lights, which paints the ground under them.
    glass.userData.marks = all && n ? { glow: [...places.map(([x, y, z]) => [x, y + .2, z]), moth.localToWorld(new THREE.Vector3(0, .8, .5)).toArray()] } : {};
  }
  function sync() {
    const g = villageGateway(state), next = `${g.x}:${g.extension.x0}`; if (next === key) return; key = next; clear();
    const yaw = g.expanded ? TURN.far : TURN.near, c = Math.cos(yaw), s = Math.sin(yaw), out = (x, y, z) => [g.x + x * c + z * s, y, g.z - x * s + z * c];
    gate.position.set(g.x, 0, g.z); gate.rotation.y = yaw; board.position.set(...out(0, 2.78, .06)); board.rotation.y = yaw; hit.position.set(g.x, 2.3, g.z); hit.rotation.y = yaw; root.updateMatrixWorld(true);
    extension = buildTerrain(g.extension, (x, z) => (villageRoadDistance(x, z) < .95 ? LAYER.path : LAYER.grass), { flush: true, litter: () => .2, mown: () => .5 }); extension.name = "Existing public road continuation"; root.add(extension);
    const v = new Voxels(), r = seeded(7400); places = ROAD_LAMPS[g.expanded ? "far" : "near"].map(([x, z]) => [...lampPost(v, r, x, z, z > roadAt(g.lane, x) ? -1 : 1), 1]); places.push(...tops.map(([x, y, z]) => [...out(x, y, z), 1.12]));
    for (const [x, z] of ROAD_LAMPS[g.expanded ? "far" : "near"]) for (let i = 0; i < 3; i++) v.plant(i ? "star" : "tuft", x + (r() - .5) * .9, z + (z > roadAt(g.lane, x) ? .3 : -.3) + (r() - .5) * .5, { size: .75 + r() * .25, shape: i, turn: r() * 6.28, ramp: i ? "violet" : "green", light: .56 });
    posts = v.build({ detailShadows: false }); posts.name = "Lamps on the village road"; root.add(posts);
    cold = panes(new THREE.MeshStandardMaterial({ color: COLD, roughness: .4 }), -.012); glass = panes(new THREE.MeshBasicMaterial({ color: GLASS, toneMapped: false }), 0); glass.name = "Lit lamps on the village road";
    const flame = new THREE.Color(0xffe6ac), pane = new THREE.Color(1, 1, 1); for (let i = 0; i < places.length * PANES.length; i++) glass.setColorAt(i, i % 2 ? flame : pane);
    pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolLook(), places.length); const m = new THREE.Matrix4(); places.forEach(([x, , z], i) => pools.setMatrixAt(i, m.makeScale(5.6, 1, 5.6).setPosition(x, .07, z + .2))); pools.frustumCulled = false; pools.visible = false; pools.renderOrder = 4; root.add(pools);
    root.userData.gateway = { x: g.x, z: g.z, approach: { ...g.approach }, clearance: { ...g.clearance }, lane: g.lane.map((p) => [...p]), extension: { ...g.extension } };
    lit = known(); from = null; show(lit ? places.length : 0);
  }
  sync();
  return {
    root, hit, sync, get plan() { return villageGateway(state); }, get lit() { return shown; }, get lamps() { return places.length; },
    // `covered`: a page lies over the farm, so the lamps wait to be seen. `still`: less motion asked for.
    tick(time, { still = false, covered = false } = {}) {
      sync();
      if (!lit && known() && !covered) { lit = true; from = still ? -Infinity : time + FIRST; pools.visible = !still; pools.material.uniforms.strength.value = 1; }
      if (from !== null) {
        const n = Math.max(0, Math.min(places.length, Math.floor((time - from) / EACH) + 1)); if (n > shown) { show(n); if (Number.isFinite(from)) onLamp(n - 1, places.length); }
        const over = time - from - places.length * EACH - 1; if (over > 0) { pools.material.uniforms.strength.value = Math.max(0, 1 - over); if (over > 1) { pools.visible = false; from = null; } }
      }
      const beat = shown < places.length || still ? .1 : .16 + .16 * Math.sin(time * 1.9) + .05 * Math.sin(time * 5.3); for (const w of wings) w.rotation.y = w.userData.side * beat;
    },
  };
}
// Where the road runs at this x, to tell which side of it a lamp stands.
const roadAt = (lane, x) => { for (let i = 1; i < lane.length; i++) { const [ax, az] = lane[i - 1], [bx, bz] = lane[i]; if (x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && bx !== ax) return az + (bz - az) * (x - ax) / (bx - ax); } return lane.at(-1)[1]; };
