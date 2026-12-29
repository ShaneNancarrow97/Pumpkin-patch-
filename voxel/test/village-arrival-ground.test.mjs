import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUND_SPREAD, villageGroundPicture } from '../src/village-world.js';
import { COVER } from '../src/content/village-ground.js';
import { ROADS, PLAN_SCALE as K } from '../src/content/village.js';
import { GROUND_REALM, groundIsWater, terraceAt } from '../src/village-terrain.js';
import { gather } from '../src/rules/village-spread.js';

// The painted ground, asked at a point in design units: its colour, and what it is (1 grown over, .5 bare earth, 0 stone).
const picture = villageGroundPicture(), { data, w, h } = picture, g = GROUND_SPREAD;
const at = (x, z) => { const i = Math.min(w - 1, Math.max(0, Math.floor((x - g.x0) * g.scale))), j = Math.min(h - 1, Math.max(0, Math.floor((z - g.z0) * g.scale))), k = (j * w + i) * 4; return { r: data[k], g: data[k + 1], b: data[k + 2], cover: data[k + 3] / 255 }; };
const legs = ROADS.filter((r) => ['main', 'forage'].includes(r.kind)).flatMap((r) => r.points.slice(1).map((b, i) => ({ id: r.id, a: r.points[i].map((v) => v / K), b: b.map((v) => v / K), half: r.width / K / 2 })));
const offRoad = (x, z) => Math.min(...legs.map(({ a, b, half }) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - half; }));
const onStone = (x, z) => { const [a, b] = gather(x, z); return ['quarry', 'quarry-top'].includes(terraceAt(a, b)?.id) || at(x, z).cover < .1; };

test('the ground is painted corner to corner, the same every time', () => {
  assert.equal(w, Math.round((g.x1 - g.x0) * g.scale)); assert.equal(h, Math.round((g.z1 - g.z0) * g.scale)); assert.equal(data.length, w * h * 4);
  for (let k = 0; k < data.length; k += 4) if (data[k] + data[k + 1] + data[k + 2] < 60) assert.fail(`texel ${k / 4} was never painted`);
  assert.deepEqual(villageGroundPicture().data, data);
});

test('earth lies under every road, so no gap in the paving shows green', () => {
  const missed = [];
  for (const { id, a, b, half } of legs) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = 1; d < long - 1; d += 1.5) for (const across of [-half * .55, 0, half * .55]) {
      const ux = (b[0] - a[0]) / long, uz = (b[1] - a[1]) / long, x = a[0] + ux * d - uz * across, z = a[1] + uz * d + ux * across;
      if (groundIsWater(x, z) || onStone(x, z)) continue; if (at(x, z).cover > COVER.earth + .12) missed.push(`${id} ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  assert.deepEqual(missed, []);
});

test('a few steps off a road the land is green again, and the arrival meadow greenest of all', () => {
  let grown = 0, all = 0, green = 0, meadow = 0;
  for (let x = GROUND_REALM.x0 + 2; x < GROUND_REALM.x1 - 2; x += 2.3) for (let z = -21; z < 8; z += 1.7) {
    if (offRoad(x, z) < 2.4 || groundIsWater(x, z) || onStone(x, z)) continue;
    const p = at(x, z); all++; if (p.cover > .75) grown++;
    if (x > 0 && x < 116) { meadow++; if (p.g > p.r && p.g > p.b * 1.15) green++; }
  }
  assert.ok(all > 600 && grown / all > .8, `${grown} of ${all} places are grown over`);
  assert.ok(green / meadow > .8, `${green} of ${meadow} places in the arrival meadow are green`);
});
