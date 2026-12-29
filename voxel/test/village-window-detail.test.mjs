import test from "node:test";
import assert from "node:assert/strict";
import { cottage, workshop, conservatory, C } from "../src/village-models.js";
import { glows, modelBounds, pieces, recordModel, sound } from "./support/model-record.mjs";

// Record the same shared-batch boxes without a renderer or a browser.
function build(draw) {
  const boxes = [], marks = [];
  draw({ block(...box) { boxes.push(box); }, mark(...point) { marks.push(point); } });
  return { boxes, marks };
}

test("restored cottages have distinct warm panes on every wall and planted window boxes", () => {
  const { boxes } = build(f => cottage(f));
  const panes = boxes.filter(b => b[7] && [C.window, 0xffc582].includes(b[6]));
  assert.ok(panes.filter(b => b[2] > .1 && b[4] < .7).length >= 8, "the two front windows each have four individually lit panes");
  assert.ok(panes.filter(b => b[2] < -7 && b[4] < .7).length >= 8, "back windows receive the same glass");
  for (const side of [-1, 1]) assert.ok(panes.filter(b => Math.sign(b[0]) === side && Math.abs(b[0]) > 4 && b[4] < .7).length >= 8, "each side has two complete windows");
  const planterRims = boxes.filter(b => b[6] === C.woodLight && Math.abs(b[4] - .055) < .0001);
  assert.equal(planterRims.length, 6, "the front and side planters have raised wood rims");
  assert.ok(boxes.filter(b => b[6] === C.brass && b[3] < .05).length >= 12, "small shutter and planter fastenings are actual geometry");
});

test("the detail pass preserves restoration contrast, deterministic builds and chimney marks", () => {
  const ordinary = build(f => cottage(f)), repeat = build(f => cottage(f));
  assert.deepEqual(ordinary, repeat, "the same authored seed gives the same house");
  const shabby = build(f => cottage(f, { shabby: true }));
  assert.equal(shabby.boxes.filter(b => b[7]).length, 0, "unrestored homes remain dark and boarded");
  assert.ok(ordinary.boxes.some(b => b[7]), "restoring the cottage visibly lights it");
  assert.deepEqual(ordinary.marks, shabby.marks, "chimney smoke remains on the existing socket");
});

test("small joinery uses sound pieces within each building's reserve", () => {
  for (const [draw, most] of [[f => cottage(f), 2300], [f => cottage(f, { ridge: "z" }), 2300], [f => cottage(f, { shabby: true }), 2300], [f => workshop(f, true), 2300], [f => conservatory(f, true), 2750]]) {
    const made = recordModel(draw);
    assert.ok(pieces(made) < most, `${pieces(made)} pieces stay within the shared batches' budget`);
    for (const piece of [...made.blocks, ...made.slabs]) assert.ok(sound(piece));
    assert.ok(made.marks.some(m => m[0] === "smoke"), "named chimney mark survives");
  }
  const [x0, x1, z0, z1, y0, y1] = modelBounds(recordModel(f => cottage(f)));
  assert.ok(x0 >= -4.8 && x1 <= 4.9 && z0 >= -7.65 && z1 <= 1.2, "the walls and eaves keep to the plot the paths were laid round");
  assert.ok(y0 === 0 && y1 > 7.5 && y1 < 9.1, "one cottage's height, chimney and all");
});

test("the restored glasshouse is small coloured panes, dim enough to stay out of bloom, and dark until it is mended", () => {
  const panes = recordModel(f => conservatory(f, true)).slabs.filter(s => s[7]?.glow), brightest = (c) => Math.max(c >> 16 & 255, c >> 8 & 255, c & 255) / 255;
  assert.ok(panes.length > 120 && panes.length < 240, `${panes.length} lit panes`);
  for (const [, , , w, h, d, colour] of panes) { assert.ok(Math.max(w, h, d) < 1.2 && w * h * d < .06, "no broad sheet of light"); assert.ok(brightest(colour) < .75, "each is painted glass, not a lamp"); }
  const warm = panes.filter(p => (p[6] >> 16 & 255) > (p[6] & 255) + 40).length;
  assert.ok(warm > panes.length * .2 && warm < panes.length * .8, "lamplight, leaves and dusk share the glass");
  assert.equal(glows(recordModel(f => conservatory(f, false))).length, 0, "the unrestored conservatory remains dark");
});
