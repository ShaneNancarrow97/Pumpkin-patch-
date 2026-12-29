// What a model builder writes, without a renderer: upright blocks, laid slabs, cloth, grown plants and marks.
export function recordModel(draw, { grow = true } = {}) {
  const made = { blocks: [], slabs: [], sheets: [], grown: [], marks: [] };
  const f = {
    block: (...a) => { made.blocks.push(a); }, box: (x, y, z, w, h, d, ...rest) => { made.blocks.push([x + w / 2, y, z + d / 2, w, h, d, ...rest]); },
    slab: (...a) => { made.slabs.push(a); }, sheet: (...a) => { made.sheets.push(a); }, mark: (...a) => { made.marks.push(a); }, cast() {},
  };
  if (grow) f.grow = (...a) => { made.grown.push(a); };
  draw(f); return made;
}
export const pieces = (made) => made.blocks.length + made.slabs.length + made.sheets.length;
// [x0, x1, z0, z1, y0, y1] round everything written; a slab counts by its middle, cloth by its corners.
export function modelBounds({ blocks, slabs, sheets }) {
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  const add = (x, y, z, w = 0, h = 0, d = 0) => { b[0] = Math.min(b[0], x - w / 2); b[1] = Math.max(b[1], x + w / 2); b[2] = Math.min(b[2], z - d / 2); b[3] = Math.max(b[3], z + d / 2); b[4] = Math.min(b[4], y - h / 2); b[5] = Math.max(b[5], y + h / 2); };
  for (const [x, y, z, w, h, d] of blocks) add(x, y + h / 2, z, w, h, d); for (const [x, y, z] of slabs) add(x, y, z); for (const [corners] of sheets) for (const [x, y, z] of corners) add(x, y, z);
  return b;
}
export const sound = (piece) => piece.slice(0, 7).every(Number.isFinite) && piece.slice(3, 6).every((size) => size > 0);
export const glows = (made) => [...made.blocks.filter((b) => b[7]), ...made.slabs.filter((s) => s[7]?.glow)];
