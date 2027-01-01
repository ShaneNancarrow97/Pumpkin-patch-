import * as THREE from "three";

// What hangs in the passage. All of it is on one sheet (tools/hayride/oils):
// eight upright, five across. The house gets a little nearer to telling you
// something every time you are brought past them.
const SHEET = 1024, UPRIGHT = ["butler", "caller", "lodger", "granny", "both", "scratched", "away", "chair"], ACROSS = ["lawn1", "lawn2", "lawn3", "lawn4", "lawn5"];
export function patch(name) {
  const i = UPRIGHT.indexOf(name), k = ACROSS.indexOf(name), [x, y, w, h] = i >= 0 ? [(i % 4) * 256, Math.floor(i / 4) * 320, 256, 320] : [(k % 4) * 256, 640 + Math.floor(Math.max(0, k) / 4) * 192, 256, 192], e = 1.5; return [(x + e) / SHEET, (y + e) / SHEET, (x + w - e) / SHEET, (y + h - e) / SHEET];
}
export const FRAMES = Object.freeze({ "frame-a": { w: .475, h: .585, y: -.006, z: .018, across: false }, "frame-b": { w: .565, h: .425, y: 0, z: .010, across: true } });

// One of them, in its frame, on a wall: `wall` is [a, b], and x along it. It can show another, hang crooked, or come down.
export function picture(shop, { name = "frame-a", wall: [a, b], x, y, size = 1, roll = 0, show = "chair" }) {
  const g = new THREE.Group(), f = FRAMES[name], frame = new THREE.Mesh(shop.models.geometry(name, "near"), shop.wardrobe.scan(name)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const flat = new THREE.PlaneGeometry(f.w, f.h), n = flat.attributes.position.count, shade = new Float32Array(n * 4).fill(1); flat.setAttribute("shade", new THREE.BufferAttribute(shade, 4)); const canvas = new THREE.Mesh(flat, shop.wardrobe.scan("portraits")); canvas.position.set(0, f.y, f.z); canvas.name = "a painting"; g.name = `picture ${show}`; g.add(frame, canvas); shop.group.add(g);
  const home = { at: new THREE.Vector3(a[0] + dx * x, y, a[1] + dz * x), roll }, me = {
    g, canvas, frame, home, name: show, fell: null,
    show(what) { me.name = what; const [u0, v0, u1, v1] = patch(what), uv = flat.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, i % 2 ? u1 : u0, i < 2 ? v0 : v1); uv.needsUpdate = true; return me; },
    // Straight, crooked, upside down; its face to the wall.
    hang({ roll: r = roll, back = false, up = 0 } = {}) { g.visible = true; g.position.copy(home.at); g.position.y += up; g.position.x += -dz * (back ? .035 : .002); g.position.z += dx * (back ? .035 : .002); g.rotation.set(0, turn + (back ? Math.PI : 0), r, "YXZ"); g.scale.setScalar(size); me.fell = null; return me; },
    // Down the wall, on to its edge, and left leaning there. `t` since it let go; true the once that it lands.
    drop(t) { const low = f.h * size * .62, h = home.at.y - low, long = Math.sqrt(2 * h / 9.8), u = Math.min(1, t / long); g.position.y = home.at.y - h * u * u; g.rotation.z = roll + (roll < 0 ? -1 : 1) * (.10 * u + (u === 1 ? .06 * Math.exp(-6 * (t - long)) * Math.sin(30 * (t - long)) : 0)); const k = Math.min(1, Math.max(0, t - long) / .16); g.rotation.x = -.14 * k; const out = .002 + .085 * k; g.position.x = home.at.x - dz * out; g.position.z = home.at.z + dx * out; const landed = me.fell === null && u === 1; if (landed) me.fell = t; return landed; },
  };
  return me.show(show).hang();
}
