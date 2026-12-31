import * as THREE from "three";
import { nightMaterial, groundMaterial } from "./ride-night.js";
import { webMaterial, silkMaterial, glowing } from "./ride-fx.js";
import { legMaterial, spiderMaterial } from "./ride-legs.js";

// Which surface everything on the hayride is made of, and how it takes the
// light. One material a surface, shared by all that wear it.
const LEAF = { both: true, thin: true, sway: .22, wet: .6 };
const KIT = {
  planks: { wet: .5, rough: [.9, 0] }, beam: { wet: .5 }, boards: { wet: .5, rough: [.9, 0] }, rust: { wet: .5, metal: .35, rough: [.8, 0] }, iron: { wet: .8, metal: .25, rough: [.8, .05], both: true }, paint: { wet: .9, rough: [.8, .05] }, straw: { rough: [.6, .4] }, linen: { rough: [.6, .3] },
  stone: { wet: .7, bump: 1.3 }, slab: { wet: .7, rough: [.9, 0] }, corn: { surface: "straw", both: true, thin: true, sway: .09, brush: true, rough: [.6, .3], wet: .3 }, rags: { surface: "linen", both: true, thin: true, rough: [.6, .3] }, bark: { wet: .8 }, earth: { wet: .7 }, mud: { wet: .9 }, litter: { wet: .5 },
  pulp: { surface: "linen", tint: 0xc2520f, wet: 1.6, rough: [.35, .02] },
  // --- the Hollow House: paper and polish, gone dull; brass that nobody has rubbed for years; velvet, which is brightest where you look along it
  damask: { wet: .3 }, carpet: { wet: .6 }, walnut: { wet: .2, rough: [.62, .24], bump: .8, tint: new THREE.Color(1.75, 1.62, 1.5) }, floor: { wet: .6, rough: [.78, .06] }, chequer: { wet: .8, rough: [.62, .02], bump: .8 }, grime: { wet: 1, rough: [.8, 0] }, tiles: { wet: 1, rough: [.6, .03] }, plaster: { wet: .5 },
  velvet: { both: true, rough: [.4, .55], paint: "body *= mix(.55, 2.4, pow(1. - abs(dot(N, V)), 1.6)); F0 *= .3;" }, brass: { surface: "rust", tint: new THREE.Color(2.3, 1.75, .78), metal: .9, wet: .1, rough: [.42, .12], bump: .5 }, wax: { surface: "linen", tint: new THREE.Color(1.15, .98, .70), skin: true, rough: [.3, .22], bump: .3 }, marble: { surface: "plaster", tint: new THREE.Color(1.1, 1.08, 1.02), rough: [.4, .1], bump: .4 },
  scrap: { surface: "damask", both: true, thin: true, wet: .1 }, enamel: { surface: "plaster", tint: new THREE.Color(1.0, 1.12, 1.04), rough: [.45, .08], bump: .35, wet: .4 }, pane: { surface: "linen", tint: 0x20262a, rough: [.02, .05], bump: .02 }, canvas: { surface: "linen", tint: 0x3a2c1e, rough: [.35, .1] },
};
const WOOD = { fern: LEAF, shrub: LEAF, nettle: LEAF }, SCANS = { hat: { both: true }, statue: { wet: .5 }, "gate-l": { metal: .4, wet: .4, both: true }, "gate-r": { metal: .4, wet: .4, both: true }, wheelchair: { metal: .25, both: true }, lantern: { metal: .3 }, clock: { rough: [.6, .42] }, torch: { metal: .5 }, hands: { skin: true, rough: [.95, -.02], bump: 1.2 }, rat: { wet: .3 } };
// The flame in the Hollow Man's head, and where in him it burns.
export const EMBER = Object.freeze({ colour: [1.5, 1.5, 1.5], at: [0, -.02, .02] });
const CLOTH = { cut: true, both: true };

export function createWardrobe(night, pictures, models) {
  const made = new Map(), keep = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); }, head = (name) => models?.of(name)?.bones?.find(([n]) => n === "head")?.[2] ?? [0, 0, 0];
  const ember = (more = {}) => { const h = head("hollow"), at = [h[0] + EMBER.at[0], h[1] + .052 + EMBER.at[1], h[2] + .034 + EMBER.at[2]]; return { ...CLOTH, ember: EMBER.colour, emberAt: at, ...more }; };
  return {
    // For the kit: boards, iron, cloth. Everything it makes carries its own shade.
    kit: (name) => keep(`kit ${name}`, () => { const { surface = name, ...o } = KIT[name] ?? {}; return nightMaterial(night, pictures.surface(surface), { shaded: true, name, ...o }); }),
    wood: (name) => keep(`wood ${name}`, () => nightMaterial(night, pictures.surface(name), { name, ...(WOOD[name] ?? { wet: .8 }) })),
    scan: (name) => keep(`scan ${name}`, () => nightMaterial(night, pictures.surface(name), { name, ...(SCANS[name] ?? { wet: .5 }) })),
    // A figure's own: each has one to itself, so that it can be lit from within alone.
    figure: (name) => name === "spider" ? spiderMaterial(night, pictures.surface("spider")) : nightMaterial(night, pictures.surface(name), { name, ...(name === "hollow" ? ember() : /^mate/.test(name) ? { ...CLOTH, rough: [.55, .42] } : name === "neighbour" ? { ...CLOTH, walled: true } : CLOTH) }),
    legs: () => keep("legs", () => legMaterial(night, pictures.surface("leg"))),
    lanterns: () => keep("lanterns", () => nightMaterial(night, pictures.surface("hollow"), { name: "lanterns", ...ember({ embers: true }) })),
    ground: () => keep("ground", () => groundMaterial(night, pictures.surface("mud"), pictures.surface("litter"), pictures.surface("earth"))),
    web: () => keep("web", () => webMaterial(night)), silk: () => keep("silk", () => silkMaterial(night)),
    glow: (key, options) => keep(`glow ${key}`, () => glowing(night, options)),
    own: (key, make) => keep(key, make),
    // Any of them by the name a set's kit calls it: "planks", "web", "glow door", "sign gate".
    of(name) { if (made.has(name)) return made.get(name); if (name === "ground") return this.ground(); if (name === "web") return this.web(); if (name === "silk") return this.silk(); if (/^(glow|sign) /.test(name)) throw new Error(`nobody has made ${name}`); return this.kit(name); },
    dispose() { for (const m of made.values()) { m.userData?.owned?.dispose?.(); m.userData?.depth?.dispose(); m.dispose(); } made.clear(); },
  };
}
