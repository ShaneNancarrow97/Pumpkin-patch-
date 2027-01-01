import * as THREE from "three";
import { createKit } from "./ride-kit.js";

// What you ride on: an old hay trailer with an open tail, and the grey tractor
// that pulls it. Both face -z, stand on y 0 and keep the measures of the
// farm's own (hayride-vehicle.js), so that they follow the lane as those do.
export const SEAT = Object.freeze({ x: .13, z: 1.42, bale: 1.46, eye: 2.3, partner: -.66 });
// The bar across your knees: something to hold on to, and for something else to.
export const RAIL = Object.freeze({ y: 1.79, z: SEAT.z - .74, r: .024 });
const PI = Math.PI;

export function buildWagon(materialOf, models) {
  const k = createKit({ seed: 31 }), floor = .985;
  // the floor, a little gapped, one board of it broken short
  for (let i = 0; i < 12; i++) { const x = -1.17 + i * .2127, short = i === 9 ? .74 : 0; k.board("planks", x, floor - .022, .02 - short / 2, .2, .042, 3.98 - short + (i % 3) * .02, { tone: .62 + (i * 7 % 5) * .05 }); }
  for (const z of [-1.7, -.55, .6, 1.75]) k.board("beam", 0, floor - .1, z, 2.5, .11, .1, { tone: .55 });
  for (const x of [-.52, .52]) k.board("rust", x, floor - .2, -.1, .09, .13, 4.2, { tone: .5 });
  k.board("rust", 0, .66, -2.42, .1, .1, 1.1, { tone: .55 }); for (const s of [-1, 1]) k.board("rust", s * .27, .68, -2.22, .07, .08, .95, { turn: s * .52, tone: .5 });
  // the sides: three rails on five posts, sprung, patched, one split
  for (const s of [-1, 1]) {
    for (const [i, z] of [-1.93, -.95, .05, 1.02, 1.95].entries()) { const tall = i === 0 ? 1.72 : i === 4 ? 1.02 : .86; k.board("beam", s * 1.27, floor + tall / 2 - .1, z, .085, tall + .2, .1, { tone: i === 0 ? .30 : .17, loose: 1.6, worn: .012 }); for (const y of [1.16, 1.42, 1.68]) k.bolt(s * 1.314, y, z, "x", s); }
    for (let y = 0; y < 3; y++) {
      const at = 1.16 + y * .26, tone = .66 + ((y * 3 + (s > 0 ? 1 : 0)) % 4) * .07;
      if (s < 0 && y === 2) { k.board("planks", s * 1.215, at, -1.02, .034, .19, 1.95, { tone }); k.board("planks", s * 1.215, at - .05, 1.36, .034, .19, 1.3, { tone, lean: .05 }); for (let i = 0; i < 6; i++) k.board("planks", s * 1.215, at - .07 + i * .026, .03 + (i * 5 % 3) * .05, .02, .02, .22 + (i * 7 % 4) * .06, { tone: 1.1, lean: .1 - i * .03, worn: .004 }); }
      else k.board("planks", s * 1.215, at, .01, .034, .19 - (y === 1 ? .015 : 0), 4.02, { tone, loose: 1.5 });
    }
    for (const z of [-1.96, 1.98]) k.board("rust", s * 1.29, 1.42, z, .05, .72, .05, { tone: .6 });
  }
  // the front wall, and the bar the lantern hangs from
  for (let y = 0; y < 4; y++) k.board("planks", 0, 1.1 + y * .205, -1.945, 2.42, .19, .036, { tone: .36 + (y % 3) * .05, loose: 1.4 });
  k.board("beam", 0, 2.63, -1.93, 2.68, .09, .1, { tone: .38, roll: .012 }); for (const s of [-1, 1]) k.board("beam", s * 1.08, 2.44, -1.93, .05, .5, .06, { roll: s * .78, tone: .36 });
  // somebody has kept count on the front board, and somebody else has tried to get out
  const cut = (x, y, l, lean) => k.board("beam", x, y, -1.924, .006, l, .006, { roll: lean, tone: [1.5, 1.26, 1.0], loose: .4, worn: .002 });
  for (let g = 0; g < 3; g++) { for (let i = 0; i < 4; i++) cut(-.86 + g * .17 + i * .028, 1.52, .1, .06 * (i % 2 ? 1 : -1)); if (g < 2) cut(-.82 + g * .17, 1.52, .15, 1.1); }
  for (let i = 0; i < 4; i++) k.sheet("beam", 1, 9, (u, v) => [-1.193 + .001 * u, 1.38 + i * .034 + Math.sin(v * 2.2 + i) * .03 + (u - .5) * .011 * Math.sin(v * PI), .3 - v * .62 - i * .02], { tone: [2, 1.6, 1.25], flip: true });
  // bales to sit on: two a side, and yours across the open tail
  k.bale(-.83, floor, -1.05, .62, .42, 1.02, { turn: 0, stalks: 150 }); k.bale(-.84, floor, .1, .6, .43, 1.0, { turn: .05, stalks: 150, tone: .92 }); k.bale(.85, floor, -1.1, .6, .4, 1.04, { turn: -.04, stalks: 150 }); k.bale(.83, floor, .02, .62, .42, .98, { turn: .06, stalks: 150, tone: .95 });
  k.bale(-.02, floor, SEAT.z + .1, 1.82, SEAT.bale - floor, .56, { stalks: 240, tone: .94 });
  // loose straw, thick in the corners and trodden thin down the middle
  k.sheet("straw", 10, 18, (u, v) => { const x = -1.18 + u * 2.36, z = -1.9 + v * 3.7, edge = Math.max(Math.abs(x) / 1.18, Math.abs(z + .05) / 1.85) ** 5; return [x, floor + .004 + .05 * edge + .012 * Math.sin(x * 19 + z * 7) * Math.sin(z * 23) - .012 * (1 - edge), z]; }, { flip: true, tone: .62 });
  k.stalks(1300, () => { const x = (k.r() - .5) * 2.3, z = -1.85 + k.r() * 3.6; return [[x, floor + .006, z], [0, 1, 0]]; }, { long: [.08, .3], tone: .9, lie: .94, wide: .0017 });
  for (const s of [-1, 1]) k.stalks(60, () => [[s * 1.19, 1.08 + Math.floor(k.r() * 3) * .26, -1.8 + k.r() * 3.5], [-s, .3, 0]], { long: [.05, .2], lie: .7 });
  // the bar
  k.tube("beam", Array.from({ length: 15 }, (_, i) => [-1.24 + i / 14 * 2.48, RAIL.y + .006 * Math.sin(i * 1.7), RAIL.z + .005 * Math.sin(i * 2.3)]), (t) => RAIL.r + .002 * Math.sin(t * 40), { sides: 12, tone: .95 }); for (const s of [-1, 1]) { k.board("beam", s * 1.0, (floor + RAIL.y) / 2 - .01, RAIL.z, .07, RAIL.y - floor - .01, .055, { tone: .7 }); k.board("rust", s * 1.0, RAIL.y + .005, RAIL.z, .06, .075, .075, { tone: .55, worn: .02 }); }
  // the tail: a chain across it, hung too low to stop anything
  for (let i = 0; i < 40; i++) { const t = i / 39, x = -1.24 + t * 2.48, y = 1.62 - Math.sin(t * PI) * .34, a = Math.atan2(-Math.cos(t * PI) * PI * .34, 2.48); k.at({ x, y, z: 2.0, roll: a, lean: i % 2 ? PI / 2 : 0 }, () => k.tube("rust", Array.from({ length: 9 }, (_, j) => { const b = j / 8 * PI * 2; return [Math.cos(b) * .04, Math.sin(b) * .021, 0]; }), .0068, { sides: 4, caps: false, tone: .7 })); }
  // the wheels under it
  const group = k.build(materialOf, { name: "wagon" }), wheels = [];
  for (const s of [-1, 1]) for (const z of [-1.12, 1.12]) { const t = createKit({ seed: 60 + wheels.length }); t.at({ roll: -s * PI / 2 }, () => tyre(t, .49, .2, 0)); const wheel = t.build(materialOf, { name: "wagon wheel" }); wheel.position.set(s * 1.2, .49, z); wheel.rotation.order = "YXZ"; wheel.userData.radius = .49; wheels.push(wheel); group.add(wheel); }
  // the lantern swings by itself
  const swing = new THREE.Group(); swing.position.set(.78, 2.585, -1.93); const hook = createKit({ seed: 5 }); hook.tube("rust", [[0, .03, 0], [0, -.02, 0], [0, -.1, 0]], .005, { sides: 5, tone: .6 }); swing.add(hook.build(materialOf, { name: "hook" }));
  const lantern = new THREE.Mesh(models.geometry("lantern", "near"), materialOf("lantern")); lantern.position.y = -.4; lantern.name = "wagon lantern"; swing.add(lantern); group.add(swing);
  group.userData = { wheels, swing, lantern, flame: new THREE.Vector3(0, -.3, 0) };
  return group;
}

// A tyre with its lugs, lying about the upright; `lugs` a side.
function tyre(k, R, w, lugs = 0, { rim = .56 } = {}) {
  const h = w / 2, tone = [.1, .095, .09]; k.turned("linen", [[R * rim, -h * .7], [R * rim * 1.08, -h * .95], [R * .8, -h * 1.05], [R * .93, -h * .92], [R * .975, -h * .6], [R * .985, 0], [R * .975, h * .6], [R * .93, h * .92], [R * .8, h * 1.05], [R * rim * 1.08, h * .95], [R * rim, h * .7]], { sides: 28, tone });
  k.turned("rust", [[.02, -h * .42], [R * .2, -h * .5], [R * .24, -h * .2], [R * rim * .86, -h * .1], [R * rim * .92, -h * .72], [R * rim * 1.05, -h * .8]], { sides: 22, tone: .7 }); k.turned("rust", [[R * rim * 1.05, h * .8], [R * rim * .92, h * .72], [R * rim * .86, h * .1], [R * .24, h * .2], [R * .2, h * .5], [.02, h * .56]], { sides: 22, tone: .75 });
  for (let i = 0; i < lugs; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? .5 : 0)) / lugs * PI * 2; k.at({ turn: -a }, () => k.board("linen", R * .995, s * h * .48, 0, .05, h * 1.12, .055, { lean: s * .62, tone, worn: .014 })); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.bolt(Math.cos(a) * R * .15, h * .5, Math.sin(a) * R * .15, "y", 1, .014); }
}

export function buildTractor(materialOf) {
  const k = createKit({ seed: 77 }), dark = .5, wheels = [];
  // the back axle, the box it hangs from, and the bar that pulls you
  k.at({ y: .74, roll: PI / 2 }, () => k.turned("paint", [[.09, -.82], [.1, -.5], [.17, -.34], [.24, -.2], [.26, 0], [.24, .2], [.17, .34], [.1, .5], [.09, .82]], { sides: 18, tone: dark }));
  k.board("paint", 0, .8, -.62, .4, .46, 1.3, { worn: .05, tone: dark }); k.board("rust", 0, .62, .46, .08, .07, .86, { tone: .6 }); k.board("rust", 0, .9, .27, .34, .3, .06, { tone: .55, worn: .02 }); for (const s of [-1, 1]) for (const y of [.8, 1]) k.bolt(s * .12, y, .3, "z", 1);
  for (const s of [-1, 1]) k.tube("rust", [[s * .22, 1.02, .2], [s * .3, .8, .5], [s * .36, .56, .78]], .022, { sides: 6, tone: .6 });
  // mudguards: a rolled sheet over each wheel, and the flat between
  for (const s of [-1, 1]) {
    k.sheet("paint", 6, 16, (u, v) => { const a = -.5 + v * 3.0, R = .86 + (u > .86 ? -.06 * (u - .86) / .14 : 0); return [s * (.62 + u * .42), .74 + Math.sin(a) * R, Math.cos(a) * R]; }, { tone: dark * 1.05, flip: s < 0 }); k.sheet("paint", 8, 16, (u, v) => { const a = -.5 + v * 3.0, R = .86 - u * .44; return [s * .62, .74 + Math.sin(a) * R, Math.cos(a) * R]; }, { tone: dark, flip: s > 0 });
    k.at({ x: s * .83, y: 1.36, z: .73, lean: PI / 2 - .2 }, () => k.turned("rust", [[.045, 0], [.05, .02], [.046, .05], [.036, .06]], { sides: 12, tone: .5 }));
  }
  // the seat on its spring, the column and wheel, the long bonnet, the stack
  k.sheet("rust", 10, 8, (u, v) => { const x = (u - .5) * .5, z = -.42 + v * .44, d = (x / .25) ** 2; return [x, 1.27 + d * .07 + .16 * Math.max(0, v - .55) ** 1.4 * 3 - .012 * Math.sin(v * PI), z]; }, { flip: true, tone: .55 }); k.sheet("rust", 10, 8, (u, v) => { const x = (u - .5) * .5, z = -.42 + v * .44, d = (x / .25) ** 2; return [x, 1.262 + d * .07 + .16 * Math.max(0, v - .55) ** 1.4 * 3 - .012 * Math.sin(v * PI), z]; }, { tone: .4 });
  k.tube("rust", [[0, 1.0, -.5], [0, 1.1, -.12], [0, 1.25, -.16]], .028, { sides: 6, tone: .5 }); k.tube("rust", [[0, 1.22, -1.32], [0, 1.72, -.95]], .022, { sides: 8, tone: .5 });
  k.at({ y: 1.735, z: -.94, lean: .92 }, () => { k.tube("linen", Array.from({ length: 25 }, (_, i) => [Math.cos(i / 24 * PI * 2) * .23, 0, Math.sin(i / 24 * PI * 2) * .23]), .015, { sides: 7, caps: false, tone: .07 }); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + .5; k.tube("rust", [[0, -.02, 0], [Math.cos(a) * .22, 0, Math.sin(a) * .22]], .009, { sides: 5, tone: .5 }); } });
  k.sheet("paint", 12, 6, (u, v) => { const a = PI * (1 - u), z = -1.16 - v * 1.62, w = .33 - v * .05; return [Math.cos(a) * w, 1.12 + Math.max(0, Math.sin(a)) ** .62 * .36, z]; }, { tone: dark * 1.1, flip: true }); k.board("paint", 0, .98, -1.95, .56, .34, 1.6, { worn: .04, tone: dark * .9 });
  k.board("paint", 0, 1.3, -1.15, .64, .42, .05, { tone: dark * .8, worn: .03 }); for (const x of [-.16, 0, .16]) k.at({ x, y: 1.36, z: -1.12, lean: PI / 2 }, () => k.turned("rust", [[.05, 0], [.05, .02], [.043, .024], [0, .022]], { sides: 12, tone: .6 }));
  k.board("rust", 0, 1.17, -2.8, .5, .62, .06, { worn: .04, tone: .4 }); for (let i = 0; i < 6; i++) k.board("rust", -.19 + i * .076, 1.17, -2.84, .02, .52, .02, { tone: .6 });
  k.tube("rust", [[.24, 1.35, -1.9], [.3, 1.5, -1.9], [.31, 1.62, -1.9], [.31, 2.46, -1.9]], (t) => t > .5 ? .034 : .03, { sides: 10, tone: .6 }); k.at({ x: .31, y: 1.86, z: -1.9 }, () => k.turned("rust", [[.034, 0], [.066, .03], [.066, .36], [.034, .4]], { sides: 12, tone: .62 })); k.at({ x: .31, y: 2.47, z: -1.87, lean: -.6 }, () => k.turned("rust", [[0, 0], [.045, .004], [.043, .012], [0, .014]], { sides: 10, tone: .55 }));
  for (const s of [-1, 1]) { k.at({ x: s * .43, y: 1.36, z: -2.52, lean: -PI / 2 }, () => k.turned("rust", [[.02, -.13], [.05, -.11], [.085, -.05], [.1, .0], [.104, .02], [.094, .024]], { sides: 16, tone: .5 })); k.tube("rust", [[s * .27, 1.24, -2.5], [s * .43, 1.27, -2.5]], .015, { sides: 6, tone: .5 }); }
  k.board("rust", 0, .52, -2.5, 1.3, .1, .1, { tone: .5 });
  for (const x of [-.28, .28]) k.tube("rust", [[x, 1.0, -.72], [x * 1.1, 1.38, -.6]], .012, { sides: 5, tone: .5 });
  const group = k.build(materialOf, { name: "tractor" });
  for (const [x, z, R, w, lugs] of [[-.84, 0, .72, .32, 17], [.84, 0, .72, .32, 17], [-.72, -2.5, .42, .15, 0], [.72, -2.5, .42, .15, 0]]) { const t = createKit({ seed: 90 + wheels.length }); t.at({ roll: x < 0 ? PI / 2 : -PI / 2 }, () => tyre(t, R, w, lugs)); const wheel = t.build(materialOf, { name: "wheel" }); wheel.position.set(x, R, z); wheel.rotation.order = "YXZ"; wheel.userData.radius = R; wheels.push(wheel); group.add(wheel); }
  group.userData = { wheels, head: new THREE.Vector3(0, 1.36, -2.62), stack: new THREE.Vector3(.31, 2.5, -1.9), rear: new THREE.Vector3(-.83, 1.36, .8), seat: new THREE.Vector3(0, 1.3, -.22) };
  return group;
}
