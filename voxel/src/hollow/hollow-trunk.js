import * as THREE from "three";
import { createKit } from "../ride/ride-kit.js";

// A travelling trunk, blue once, with gold stars on it and a mouth painted where
// it opens. There is a handle at the side, for the tune. It goes round by itself.
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const BLUE = [.075, .135, .26], GOLD = [2.0, 1.35, .30], CREAM = [2.3, 2.1, 1.7], RED = [1.1, .16, .10], W = .78, D = .46, H = .40, LID = .19;

export function trunk(shop, { x = 0, z = 0, turn = 0, seed = 821 } = {}) {
  const root = new THREE.Group(), of = shop.of, part = (name, n, draw, at = [0, 0, 0], parent = root) => { const g = new THREE.Group(), k = createKit({ seed: seed + n }); g.name = name; draw(k); g.add(k.build(of, { name })); g.position.set(...at); parent.add(g); return g; };
  const star = (k, cx, cy, cz, r, spin = 0) => k.sheet("linen", 10, 1, (u, v) => { const i = Math.round(u * 10), a = u * 2 * PI + spin, q = v * (i % 2 ? r * .42 : r); return [cx + Math.sin(a) * q, cy + Math.cos(a) * q, cz]; }, { tone: GOLD, per: 1 });
  root.name = "trunk"; root.position.set(x, 0, z); root.rotation.y = turn; shop.group.add(root); root.visible = false;
  part("trunk's box", 0, (k) => {
    k.board("linen", 0, H / 2, D / 2 - .01, W, H, .02, { tone: BLUE, worn: .008 }); k.board("linen", 0, H / 2, -D / 2 + .01, W, H, .02, { tone: BLUE, worn: .008 }); for (const s of [-1, 1]) k.board("linen", s * (W / 2 - .01), H / 2, 0, .02, H, D - .02, { tone: BLUE, worn: .008 }); k.board("planks", 0, .015, 0, W, .03, D, { tone: .6 });
    for (const [a, b, c, d, e, f] of [[0, H / 2, D / 2 - .026, W - .05, H - .02, .008], [0, H / 2, -D / 2 + .026, W - .05, H - .02, .008], [W / 2 - .026, H / 2, 0, .008, H - .02, D - .05], [-W / 2 + .026, H / 2, 0, .008, H - .02, D - .05]]) k.board("velvet", a, b, c, d, e, f, { tone: [.9, .12, .12], worn: .001 });
    for (const y of [.035, H - .11]) { k.board("walnut", 0, y, D / 2 + .006, W + .03, .034, .014, { tone: 1.1, along: 1, worn: .004 }); for (const s of [-1, 1]) k.board("walnut", s * (W / 2 + .006), y, 0, .014, .034, D + .01, { tone: 1.1, worn: .004 }); } for (const s of [-1, 1]) for (const y of [.05, H - .11]) k.board("brass", s * (W / 2 - .03), y, D / 2 + .010, .085, .07, .012, { tone: .8, worn: .004 });
    for (const [a, b, r, q] of [[-.22, .16, .062, .1], [.04, .135, .044, -.3], [.24, .17, .056, .5]]) star(k, a, b, D / 2 + .0035, r, q);
    // the lower lip, and its teeth
    k.board("linen", 0, H - .070, D / 2 + .004, W - .02, .040, .008, { tone: RED, worn: .003 }); for (let i = 0; i < 9; i++) k.board("linen", (i - 4) * .081, H - .024 - .004 * Math.abs(i - 4) * .5, D / 2 + .005, .070, .050, .010, { tone: CREAM.map((v) => v * (.80 + .2 * ((i * 7) % 3) / 2)), worn: .008 });
  });
  // the lid, on its hinges at the back: it is humped, and has its eyes shut
  const on = (q, out = 0) => [H * 0 + (LID + out) * Math.sin(q), D / 2 + (D / 2 + out) * Math.cos(q)];
  const lid = part("trunk's lid", 1, (k) => {
    k.sheet("linen", 12, 14, (u, v) => { const [y, zz] = on(v * PI); return [(u - .5) * W, y, zz]; }, { tone: BLUE, per: .5 }); k.sheet("velvet", 6, 10, (u, v) => { const [y, zz] = on(v * PI, -.014); return [(u - .5) * W, y, zz]; }, { tone: [.7, .10, .10] }); for (const s of [-1, 1]) k.sheet("linen", 12, 2, (u, v) => { const [y, zz] = on(u * PI); return [s * W / 2, y * v, D / 2 + (zz - D / 2) * (.15 + .85 * v)]; }, { tone: BLUE, per: .5, flip: s > 0 });
    for (const x0 of [-W / 2 + .02, W / 2 - .02]) k.tube("walnut", Array.from({ length: 15 }, (_, i) => { const [y, zz] = on(i / 14 * PI, .004); return [x0, y, zz]; }), .014, { sides: 6, tone: 1.1 });
    k.board("linen", 0, .062, D + .001, W - .02, .034, .010, { tone: RED, worn: .003, lean: -.24 }); for (let i = 0; i < 9; i++) k.board("linen", (i - 4) * .081, .026, D + .006, .072, .054, .010, { tone: CREAM.map((v) => v * (.80 + .2 * ((i * 5 + 1) % 3) / 2)), worn: .008, lean: -.10 });
    for (const s of [-1, 1]) { const arc = (w, h, lift, n = 9) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * 2 - 1, q = .86 + lift - h * (1 - t * t), [y, zz] = on(q, .005); return [s * .185 + t * w, y, zz]; }); k.tube("enamel", arc(.088, .17, 0), .0062, { sides: 5, tone: .04 }); for (let i = 0; i < 5; i++) { const t = (i - 2) * .40, q = .86 - .17 * (1 - t * t), a = on(q, .005), b = on(q - .13, .007); k.tube("enamel", [[s * .185 + t * .088, ...a], [s * .185 + t * .120, ...b]], .0042, { sides: 4, tone: .04 }); } k.tube("enamel", arc(.10, .16, .42), .0068, { sides: 5, tone: .04 }); }
  }, [0, H, -D / 2]);
  const crank = part("trunk's handle", 2, (k) => { k.tube("brass", [[-.03, 0, 0], [.035, 0, 0], [.045, .02, 0], [.045, .115, 0], [.055, .125, 0], [.10, .125, 0]], .0075, { sides: 7, tone: .9 }); k.tube("walnut", [[.055, .125, 0], [.075, .125, 0], [.115, .125, 0]], (t) => .012 + .006 * Math.sin(t * PI), { sides: 9, tone: 1.4 }); }, [W / 2, H * .46, 0]);
  const coil = part("its spring", 3, (k) => k.tube("brass", Array.from({ length: 120 }, (_, i) => { const t = i / 119, a = t * PI * 2 * 9, r = .052 - .014 * t; return [Math.cos(a) * r, t, Math.sin(a) * r]; }), .0052, { sides: 5, tone: .7 }), [0, .04, 0]), tip = new THREE.Group(); root.add(tip); coil.rotation.order = tip.rotation.order = "XZY";
  const me = {
    root, lid, crank, coil, tip, open: 0, long: .03, nod: 0, sway: 0, wound: 0, top: H,
    show(on) { root.visible = on; }, lay() { lid.rotation.x = -me.open * 1.85; crank.rotation.x = me.wound; coil.scale.set(1, Math.max(.02, me.long), 1); coil.rotation.set(me.nod, 0, me.sway); tip.position.set(0, me.long, 0).applyEuler(coil.rotation); tip.position.y += .04; tip.rotation.copy(coil.rotation); },
    // What has been waiting in it, so many seconds after it is let go: `reach` metres of it, leaning out at you.
    pop(t, reach = .80, lean = .45) { const e = Math.exp(-6.5 * t), w = Math.exp(-1.5 * t); me.open = clamp(1 - Math.exp(-26 * t) + .10 * Math.exp(-7 * t) * Math.sin(24 * t), 0, 1.1); me.long = .03 + reach * (1 - e * Math.cos(21 * t)); me.nod = lean * (1 - e) + .20 * w * Math.sin(10.5 * t); me.sway = .24 * w * Math.sin(8.2 * t + .4); me.lay(); },
    // and back in with it
    shut(t) { const u = clamp(t / .13); me.open = 1 - u * u; me.long = .03 + (me.long - .03) * (1 - u); me.nod *= 1 - u; me.sway *= 1 - u; me.lay(); },
  };
  me.lay(); return me;
}
