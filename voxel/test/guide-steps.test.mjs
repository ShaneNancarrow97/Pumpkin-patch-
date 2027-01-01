import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/model.js';
import { guideLevel, guideSpot, guideSteps, nextPurchase, patchNeeds, storyStep } from '../src/guide-steps.js';
import { villageObjective } from '../src/village-objectives.js';

const ids = (s, options) => guideSteps(s, options).map((x) => x.id);
// A farm at a level, having done what each level asks of the home.
function at(level) { const s = M.freshState(); M.recordHomeActivity(s, 'visit'); s.earned = M.LEVELS[level - 1].at; M.awardLevels(s); return s; }

test('a new farm is told one thing at a time: plant, pick, sell, boost', () => {
  const s = M.freshState(); assert.equal(ids(s)[0], 'favour:basket'); assert.equal(guideSteps(s)[0].press, 'plant'); assert.match(guideSteps(s)[0].task, /Plant/);
  s.plots.forEach((p, i) => { if (i < 6) p.phase = 'growing'; }); assert.equal(guideSteps(s)[0].press, 'boost');
  s.plots[0].phase = 'ready'; assert.equal(guideSteps(s)[0].press, 'pick'); assert.match(guideSteps(s)[0].task, /One is ripe/);
  s.stock[0] = 9999; assert.equal(patchNeeds(s).press, 'sell', 'a full barn is said plainly');
  s.stock[0] = 0; s.harvested = 6; assert.equal(ids(s)[0], 'favour:basket', 'the thank-you comes first'); M.claimFavour(s, 'basket'); assert.equal(ids(s)[0], 'favour:welcome');
});

test('a reward is offered until it is collected, and then only its next step', () => {
  const s = M.freshState(); s.harvested = 6; let step = guideSteps(s)[0];
  assert.deepEqual([step.kind, step.ready, step.act.do, step.act.id], ['reward', true, 'claim', 'basket']); assert.match(step.act.label, /£25/);
  for (let n = 0; n < 50; n++) assert.equal(guideSteps(s)[0].id, 'favour:basket');
  assert.equal(M.claimFavour(s, 'basket'), 25); assert.equal(ids(s).includes('favour:basket'), false);
});

test('Elowen’s letter outranks a coin or two, then the road, then her story', () => {
  const s = at(3); s.harvested = 6; assert.deepEqual(ids(s).slice(0, 2), ['letter', 'favour:basket']);
  assert.equal(M.readVillageLetter(s), true); assert.equal(M.readVillageLetter(s), false, 'it is only new once');
  let first = guideSteps(s)[0]; assert.deepEqual([first.id, first.spot, first.act.do], ['road', 'gate', 'gate']);
  M.inviteToVillage(s); assert.equal(ids(s).some((id) => id === 'road' || id === 'letter'), false); assert.ok(ids(s).some((id) => id.startsWith('story:')));
});

test('a story’s farm half is shown on the farm, and its village half points down the road', () => {
  const s = at(3); M.inviteToVillage(s); M.finishTour(s); s.village.quests.invitation = { step: 3, base: null, done: true }; s.village.unlocks.push('gathering');
  s.village.quests['rowan-pumpkins'] = { step: 0, base: null, done: false };
  let step = guideSteps(s, { preferredId: 'rowan-pumpkins' }).find((x) => x.id === 'story:rowan-pumpkins'); assert.equal(step.at, 'farm'); assert.equal(step.need, 12); assert.match(step.task, /12/);
  s.stock[0] = 12; step = guideSteps(s, { preferredId: 'rowan-pumpkins' }).find((x) => x.id === 'story:rowan-pumpkins'); assert.deepEqual([step.at, step.ready, step.act.do, step.spot], ['village', true, 'village', 'gate']); assert.match(step.task, /Rowan/);
});

test('every step can be acted on or shown, and reading the list never touches the save', () => {
  for (const level of [1, 2, 3, 5, 9, 14, 20]) {
    const s = level === 1 ? M.freshState() : at(level); s.coins = 5000; if (level > 3) { M.inviteToVillage(s); M.finishTour(s); s.village.quests.invitation = { step: 3, base: null, done: true }; }
    const before = JSON.stringify(M.saveData(s)), steps = guideSteps(s); assert.equal(JSON.stringify(M.saveData(s)), before);
    assert.ok(steps.length, `level ${level} always has something`); assert.equal(new Set(steps.map((x) => x.id)).size, steps.length);
    for (const step of steps) {
      assert.ok(step.title && step.task && step.id, step.id); assert.ok(step.act?.do || step.spot, `${step.id} leads somewhere`); assert.doesNotMatch(step.task, /undefined|NaN|\.$/, step.id);
      if (step.spot && !(step.spot === 'truck' && !s.kitchen.purchased)) { const spot = guideSpot(s, step.spot); assert.ok(spot && Number.isFinite(spot.x + spot.z + spot.y + spot.near), `${step.id}: ${step.spot}`); }
    }
  }
});

test('the next purchase is the cheapest useful one that is open, and says what it does', () => {
  const s = M.freshState(), first = nextPurchase(s); assert.ok(first.need > 0); assert.equal(first.ready, s.coins >= first.need); assert.ok(first.act.where, 'it says which menu');
  s.coins = 1e6; assert.equal(nextPurchase(s).ready, true); assert.equal(nextPurchase(s).id.startsWith('buy:'), true);
});

test('the level line names the next door and what holds it', () => {
  const s = M.freshState(), l = guideLevel(s); assert.equal(l.next, 2); assert.match(l.text, /of sales to go/); assert.equal(guideLevel(at(2)).opens, 'A road opens to Mothlight');
  const last = at(2); last.earned = M.LEVELS.at(-1).at; last.progression.homeLegacyThrough = 20; last.progression.claimed = M.LEVELS.map((l) => l.level); assert.equal(guideLevel(last).next, null); assert.equal(guideLevel(last).progress, 1);
});

test('a finished story makes no step', () => {
  const s = at(3); M.inviteToVillage(s); s.village.quests['rowan-1'] = { step: 9, base: null, done: true };
  assert.equal(storyStep(s, villageObjective(s, 'rowan-1', M.expansionJournal(s))), null); assert.equal(storyStep(s, null), null);
});
