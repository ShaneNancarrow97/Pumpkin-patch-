// Grass for the village's lawns, painted a texel at a time: eight tufts of blades that lean and thin towards their
// tips, and eight little flowers standing in a few blades of their own. Red says how light a texel is, green that it
// is petal, blue that it is a flower's heart, alpha that anything is there; the grass gives them their colours.
// Rows run from the root up. Pure numbers: no canvas, no three.js.
export const TUFT = Object.freeze({ w: 16, h: 16, blades: 8, blooms: 8, texel: .05 });   // texel: its side in world units, as the ground's
const hash = (i, j, k = 0) => { let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Flowers as drawn, top row first: o petal, x darker petal, * heart, | stalk.
const HEADS = [
  [".o.o.", "oo*oo", ".o*o.", ".oxo.", "..|..", "..|.."],                       // daisy
  ["o.o", "ooo", "xox", ".x.", ".|.", ".|."],                                    // tulip
  [".o.", "oxo", ".o|", "ox.", ".|o", "xo.", ".|x", ".|."],                      // lavender
  [".ooo.", "oo*oo", "xo*ox", ".xxx.", "..|..", "..|.."],                        // poppy
  ["o..o.", "xo.xo", ".|.|.", "o|.|.", "xo|..", ".||..", "..|.."],               // a sprig of small ones
  ["..o..", ".oxo.", "oo*oo", ".oxo.", "..o..", "..|..", "..|.."],               // star
  [".oo.", "oooo", "xoox", ".||.", ".||."],                                      // toadstool
  ["o.o.o", ".x*x.", "o***o", ".x*x.", "o.o.o", "..|..", "..|.."],               // aster
];
export function paintTufts() {
  const { w, h, blades, blooms } = TUFT, layers = blades + blooms, data = new Uint8Array(w * h * layers * 4);
  const put = (layer, x, y, light, petal = 0, heart = 0) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const o = ((layer * h + y) * w + x) * 4; data[o] = Math.max(0, Math.min(255, light * 255)); data[o + 1] = petal; data[o + 2] = heart; data[o + 3] = 255; };
  // Blades at the back first, darker; those in front stand lower and lighter.
  const tuft = (layer, count, low, high, seed) => {
    for (let b = 0; b < count; b++) {
      const near = b / count, root = 2.5 + (w - 5) * ((b * .618 + hash(b, 1, seed) * .35 + hash(seed, 9) * .5) % 1), lean = (root / w - .5) * 5 + (hash(b, 2, seed) - .5) * 5, tall = Math.round(low + (high - low) * (1 - near * .45) * (.55 + hash(b, 3, seed) * .45)), tone = .62 + near * .24 + hash(b, 4, seed) * .14;
      for (let y = 0; y < tall; y++) { const t = y / tall, x = Math.round(root + lean * t * t), light = tone * (.5 + .55 * t); put(layer, x, y, light * (t > .82 ? 1.12 : 1)); if (t < .5) put(layer, x + 1, y, light * .8); }
    }
  };
  for (let k = 0; k < blades; k++) tuft(k, 9 + (k % 3), 7, 16, 100 + k);
  for (let k = 0; k < blooms; k++) {
    const layer = blades + k, head = HEADS[k], wide = head[0].length, x0 = Math.round(w / 2 - wide / 2) + (hash(k, 5, 7) > .5 ? 1 : 0), top = k === 6 ? 7 : 15; tuft(layer, 4, 5, 9, 200 + k);
    const stalk = head.at(-1).indexOf("|"); if (k !== 6) for (let y = 0; y <= top - head.length; y++) put(layer, x0 + stalk, y, .5 + y * .02);
    head.forEach((row, j) => [...row].forEach((c, i) => { if (c !== ".") put(layer, x0 + i, top - j, c === "o" ? 1 : c === "x" ? .76 : c === "*" ? 1 : k === 6 ? .95 : .7, c === "o" || c === "x" ? 255 : 0, c === "*" || (k === 6 && c === "|") ? 255 : 0); }));
  }
  return { data, w, h, layers };
}
