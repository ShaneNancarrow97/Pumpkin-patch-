import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/model.js';
import { createFarmGuide } from '../src/ui/farm-guide.js';
import { miniPage } from './support/mini-page.mjs';

function fixture(t, change = () => {}) {
  const page = miniPage(t), s = M.freshState(); change(s);
  let at = 0, saves = 0; const acts = [], looks = [], notices = [];
  const guide = createFarmGuide({ state: () => s, act: (a) => (acts.push(a), true), look: (spot) => looks.push(spot), save: () => saves++, notice: (n) => notices.push(n), now: () => at });
  const $ = (id) => page.getElementById(id);
  return { s, guide, acts, looks, notices, $, get saves() { return saves; }, step(ms = 500, blocked = false) { at += ms; guide.tick(blocked); } };
}
test('collecting a favour pays once, however often it is pressed', (t) => {
  const f = fixture(t, (s) => { s.harvested = 6; }); f.step(); assert.equal(f.$('guide').hidden, false); assert.match(f.$('guide-act').textContent, /Collect £25/);
  const step = f.guide.lead; f.$('guide-act').click(); assert.equal(f.s.coins, 65); assert.equal(f.saves, 1); assert.equal(f.guide.collect(step), false); f.$('guide-act').click(); assert.equal(f.s.coins, 65); assert.equal(f.saves, 1); assert.equal(f.notices.length, 1);
});
test('a reward waits as long as it takes, and menus hide it without loss', (t) => {
  const f = fixture(t, (s) => { s.harvested = 6; }); f.step(); for (let n = 0; n < 120; n++) f.step(1000); assert.equal(f.$('guide').hidden, false, 'it never fades away');
  f.step(500, true); assert.equal(f.$('guide').hidden, true); assert.equal(f.guide.lead, null); assert.equal(f.guide.spot, null); assert.equal(f.guide.button, null); for (let n = 0; n < 60; n++) f.step(1000, true);
  assert.equal(M.claimable(f.s)[0].id, 'basket'); f.step(); assert.equal(f.$('guide').hidden, false);
});
test('collecting from the Journal moves the card on', (t) => {
  const f = fixture(t, (s) => { s.harvested = 6; }); f.step(); M.claimFavour(f.s, 'basket'); f.step(); assert.equal(f.guide.lead.id, 'favour:welcome'); assert.doesNotMatch(f.$('guide-act').textContent, /£25/);
});
test('a first lesson lights its button and its spot; showing another lasts a few seconds', (t) => {
  const f = fixture(t); f.step(); assert.equal(f.guide.button, 'plant'); assert.equal(f.guide.spot.key, 'plot');
  f.s.claimed.push('basket', 'welcome', 'magic', 'seeds'); f.step(); assert.equal(f.guide.lead.id, 'favour:market'); assert.equal(f.guide.spot, null, 'only the first lessons mark the world unasked');
  f.$('guide-way').click(); assert.equal(f.looks.length, 1); assert.equal(f.looks[0].key, 'stall'); assert.equal(f.guide.spot.key, 'stall'); f.step(10000); assert.equal(f.guide.spot, null);
});
test('another row becomes the thing you are doing; a reward row is collected on the spot', (t) => {
  const f = fixture(t, (s) => { s.claimed.push('basket', 'welcome', 'magic'); s.taps = 16; s.house.owned = []; }); f.step(); f.guide.toggle(); assert.equal(f.guide.open, true); f.step();
  const rows = f.$('guide-more').querySelectorAll('[data-guide-step]'); assert.ok(rows.length >= 2); const id = rows[1].dataset.guideStep; rows[1].click(); assert.equal(f.guide.lead.id, id); f.step(); assert.equal(f.guide.lead.id, id, 'your choice stays');
  f.s.harvested = 6; f.s.claimed = f.s.claimed.filter((x) => x !== 'basket'); f.guide.refresh(); f.step(); const before = f.s.coins; assert.equal(f.guide.choose('favour:basket'), true); assert.equal(f.s.coins, before + 25);
});
test('presses go to the farm as plain requests', (t) => {
  const f = fixture(t, (s) => { M.recordHomeActivity(s, 'visit'); s.earned = M.LEVELS[2].at; M.awardLevels(s); }); f.step(); assert.equal(f.guide.lead.id, 'letter'); f.$('guide-act').click(); assert.deepEqual(f.acts.at(-1).do, 'letter');
  M.readVillageLetter(f.s); f.guide.refresh(); f.step(); assert.equal(f.guide.spot.key, 'gate'); f.guide.press(); assert.equal(f.acts.at(-1).do, 'gate');
});
