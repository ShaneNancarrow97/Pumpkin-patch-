// What an owner holds while they work: a few small models in the figures' own manner (round shapes, flat clean colours,
// a thin line), each merged into one mesh. Measures are the figure's (metres). A tool's own +y runs along its handle to
// its head and +z out of the knuckles; the can hangs, so its +z is where its spout points.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LOOK } from "./owner-look.js";
import "../cel.js";

const { PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = { wood: 0x8a5a3a, wood2: 0x6b4330, steel: 0xb9bfd0, edge: 0xe6e9f2, enamel: 0x4f9a90, enamel2: 0x3b7a76, cream: 0xf1e3c2, gold: 0xe2ac52, rind: 0xe07a2c, rind2: 0xc65f22, stem: 0x6f7a3a, cover: 0x7a2f4f, page: 0xf3e6c8 };
const part = (g, colour, move) => {
  const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); if (move) g.applyMatrix4(move);
  return g;
};
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = null) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s ? V(...s) : V(1, 1, 1));
const lathe = (rows, n = 18) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), n);
const tube = (points, r, n = 14, round = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), n, r, round, false);
const shaft = (low, high, r) => new THREE.CylinderGeometry(r, r * 1.12, high - low, 10).translate(0, (high + low) / 2, 0);

const MAKE = {
  can() {
    return { parts: [
      part(lathe([[0, -.25], [.098, -.25], [.106, -.235], [.1, -.1], [.09, -.072], [.078, -.066]]), C.enamel), part(lathe([[.0, -.082], [.08, -.074], [.078, -.066]]), C.enamel2),
      part(lathe([[.1035, -.19], [.109, -.187], [.109, -.166], [.1025, -.163]]), C.cream), part(tube([[0, -.215, .08], [0, -.18, .17], [0, -.085, .235], [0, -.045, .262]], .0165), C.enamel),
      part(new THREE.CylinderGeometry(.036, .019, .03, 14), C.gold, at(0, -.036, .272, PI / 2 - .55)), part(tube([[0, -.085, .07], [0, -.018, .045], [0, .002, -.01], [0, -.03, -.085], [0, -.12, -.118], [0, -.2, -.098]], .0125), C.cream),
    ], tip: [0, -.03, .285] };
  },
  trowel() {
    return { parts: [part(shaft(-.045, .055, .0155), C.wood), part(new THREE.CylinderGeometry(.0085, .0085, .06, 8), C.steel, at(0, .08, .008, .2)),
      part(leaf(.034, .1, .215), C.steel, at(0, 0, .01, .05)), part(new THREE.SphereGeometry(.0165, 10, 8), C.gold, at(0, -.048, 0))] };
  },
  axe() {
    return { parts: [part(tube([[0, -.2, -.012], [0, -.05, .004], [0, .12, -.004], [0, .34, .004]], .0145), C.wood), part(new THREE.SphereGeometry(.0185, 10, 8), C.wood2, at(0, -.2, -.012)),
      part(new THREE.BoxGeometry(.03, .072, .085), C.steel, at(0, .31, .022)), part(wedge(.022, .072, .14, .075), C.steel, at(0, .31, .064)), part(wedge(.007, .14, .152, .022), C.edge, at(0, .31, .138))] };
  },
  pickaxe() {
    return { parts: [part(shaft(-.3, .34, .0145), C.wood), part(new THREE.SphereGeometry(.0185, 10, 8), C.wood2, at(0, -.3, 0)), part(new THREE.BoxGeometry(.04, .055, .05), C.steel, at(0, .33, 0)),
      part(horn(1), C.steel), part(horn(-1), C.steel)] };
  },
  pumpkin() {
    const g = new THREE.SphereGeometry(.135, 30, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i) / .135, r = 1 + .055 * Math.cos(a * 8) * (1 - y * y); p.setXYZ(i, p.getX(i) * r * 1.08, (y * .1) - .03 * Math.exp(-((p.getX(i) ** 2 + p.getZ(i) ** 2) / .0022)) * Math.sign(y), p.getZ(i) * r * 1.08); }
    g.computeVertexNormals();
    const body = part(g, C.rind), c = body.attributes.color, dark = new THREE.Color(C.rind2);
    for (let i = 0; i < c.count; i++) { const k = Math.max(0, -Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 8)) * .75; c.setXYZ(i, c.getX(i) + (dark.r - c.getX(i)) * k, c.getY(i) + (dark.g - c.getY(i)) * k, c.getZ(i) + (dark.b - c.getZ(i)) * k); }
    return { parts: [body, part(tube([[0, .06, 0], [.004, .1, .004], [.024, .13, .012]], .0145, 6), C.stem)] };
  },
  book() {
    const half = (s) => [part(new THREE.BoxGeometry(.13, .014, .19), C.cover, at(s * .066, 0, 0, 0, 0, s * .16)), part(new THREE.BoxGeometry(.118, .02, .174), C.page, at(s * .064, .014, 0, 0, 0, s * .16))];
    return { parts: [...half(1), ...half(-1), part(new THREE.BoxGeometry(.016, .012, .19), C.gold, at(0, -.012, 0))] };
  },
};
// A trowel's blade: broad at the shoulders, hollowed, drawn out to a point.
function leaf(wide, from, to) {
  const g = new THREE.SphereGeometry(1, 16, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 1) / 2, side = Math.sqrt(Math.max(1e-6, 1 - (t * 2 - 1) ** 2)), x = p.getX(i) / side * wide * Math.min(1, t * 7) ** .5 * (1 - t) ** .55 * (1 + .5 * t); p.setXYZ(i, x, from + (to - from) * t, p.getZ(i) * .0065 + x * x * 7 - .004); }
  g.computeVertexNormals(); return g;
}
// A blade: w thick, from h0 high at its root to h1 at its edge, d deep.
function wedge(w, h0, h1, d) { const g = new THREE.BoxGeometry(w, 1, d, 1, 1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getZ(i) / d + .5; p.setXYZ(i, p.getX(i) * (1 - t * .72), p.getY(i) * (h0 + (h1 - h0) * t * t), p.getZ(i)); } g.translate(0, 0, d / 2); g.computeVertexNormals(); return g; }
function horn(side) { const g = new THREE.CylinderGeometry(.004, .023, .26, 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / .26 + .5; p.setXYZ(i, p.getX(i) * .8, .335 - t * t * .07 + p.getZ(i), side * (t * .26 + .012)); } g.computeVertexNormals(); return part(g, C.steel); }

const made = new Map();
function geometry(kind) {
  let g = made.get(kind);
  if (!g) {
    const { parts, tip } = MAKE[kind](), body = mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q))), line = body.clone(), p = line.attributes.position, n = line.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * .0045, p.getY(i) + n.getY(i) * .0045, p.getZ(i) + n.getZ(i) * .0045);
    line.deleteAttribute("color"); body.userData.shared = line.userData.shared = true;
    made.set(kind, g = { body, line, tip: tip ? V(...tip) : null });
  }
  return g;
}
export const OWNER_TOOLS = Object.keys(MAKE);

// One owner's set: `hold(kind, amount)` shows a tool, grown to this share of its size, or none.
export function ownerTools() {
  const group = new THREE.Group(), body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, emissive: 0xffffff, emissiveIntensity: LOOK.glow }), line = new THREE.MeshBasicMaterial({ color: new THREE.Color(...LOOK.line), side: THREE.BackSide });
  body.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= diffuseColor.rgb;\n#include <emissivemap_fragment>"); };
  body.customProgramCacheKey = () => "owner-tool-1"; body.userData.lampKind = "figure"; line.userData.lampless = true;
  const mesh = new THREE.Mesh(undefined, body), edge = new THREE.Mesh(undefined, line);
  mesh.castShadow = true; mesh.receiveShadow = false; group.name = "In hand"; group.add(mesh, edge); group.visible = false; group.matrixAutoUpdate = false;
  let kind = null;
  return {
    group, get kind() { return kind; },
    hold(next) { if (next && next !== kind) { const g = geometry(next); mesh.geometry = g.body; edge.geometry = g.line; kind = next; } if (!next) kind = null; group.visible = !!next; },
    // Where the water leaves the can, in the world.
    tip(out) { const t = kind && geometry(kind).tip; if (!t) return null; group.updateWorldMatrix(true, false); return out.copy(t).applyMatrix4(group.matrixWorld); },
    dispose() { body.dispose(); line.dispose(); },
  };
}
