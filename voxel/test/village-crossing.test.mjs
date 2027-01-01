import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/model.js';
import { createLetterPage, LETTER_LINES } from '../src/ui/letter-page.js';
import { createTravelVeil } from '../src/ui/travel-veil.js';
import { createAwayNote, awayFrom, awayNews } from '../src/ui/away-note.js';
import { miniPage } from './support/mini-page.mjs';

test('the letter is kept with the save, and an old save already in Mothlight has read it', () => {
  const s = M.freshState(); assert.equal(s.village.letter, false); assert.equal(M.readVillageLetter(s), false, 'nothing to read before level three');
  M.recordHomeActivity(s, 'visit'); s.earned = M.LEVELS[2].at; M.awardLevels(s); assert.equal(M.villageDue(s), true); assert.equal(M.readVillageLetter(s), true);
  const back = M.restoreState(JSON.parse(JSON.stringify(M.saveData(s)))); assert.equal(back.village.letter, true); assert.equal(back.village.invited, false, 'reading is not yet going');
  const old = JSON.parse(JSON.stringify(M.saveData(s))); delete old.village.letter; assert.equal(M.restoreState(old).village.letter, false); old.village.invited = true; assert.equal(M.restoreState(old).village.letter, true);
});
test('the letter: two choices, Escape is Later, and it is read once', (t) => {
  miniPage(t); const calls = [], page = createLetterPage({ onRead: () => calls.push('read'), onFollow: () => calls.push('follow'), onLater: () => calls.push('later') });
  assert.equal(page.element.hidden, true); assert.equal(page.key({ key: 'Escape' }), false, 'shut, it takes no keys'); page.open(); assert.equal(page.isOpen, true); assert.equal(page.open(), false);
  for (const line of LETTER_LINES) assert.ok(page.element.innerHTML.includes(line)); assert.equal(document.activeElement.id, 'letter-follow'); assert.equal(page.key({ key: 'p' }), true, 'the farm’s keys wait behind it'); page.key({ key: 'Tab' }); assert.equal(document.activeElement.id, 'letter-later');
  page.key({ key: 'Escape' }); assert.deepEqual(calls, ['read', 'later']); assert.equal(page.element.hidden, true); page.open(); page.element.querySelector('#letter-follow').click(); assert.deepEqual(calls.slice(2), ['read', 'follow']); page.element.querySelector('#letter-follow').click(); assert.equal(calls.length, 4);
});
test('the crossing changes the place only once the veil is down, and one at a time', (t) => {
  miniPage(t); const timers = [], frames = [], run = (list) => list.splice(0).forEach((fn) => fn()); let went = 0;
  const veil = createTravelVeil({ later: (fn) => timers.push(fn), frame: (fn) => frames.push(fn), now: () => 0 });
  assert.equal(veil.pass('village', () => went++), true); assert.equal(veil.busy, true); assert.match(veil.element.textContent, /Mothlight Village/); assert.equal(veil.pass('farm', () => went++), false); assert.equal(went, 0);
  run(frames); assert.ok(veil.element.classList.contains('is-down')); run(timers); run(frames); assert.equal(went, 0, 'it waits to be drawn'); run(frames); assert.equal(went, 1);
  run(frames); run(frames); run(timers); assert.equal(veil.element.classList.contains('is-down'), false); assert.equal(veil.busy, true); run(timers); assert.equal(veil.busy, false); assert.equal(veil.element.hidden, true);
});
test('a crossing that fails still lifts the veil', (t) => {
  miniPage(t); const timers = [], frames = [], run = (list) => list.splice(0).forEach((fn) => fn()), veil = createTravelVeil({ later: (fn) => timers.push(fn), frame: (fn) => frames.push(fn), now: () => 0 });
  veil.pass('farm', () => { throw new Error('no road'); }); run(frames); run(timers); run(frames); assert.throws(() => run(frames), /no road/); run(timers); run(timers); assert.equal(veil.busy, false);
});
test('coming home says what happened in a sentence, or nothing at all', (t) => {
  miniPage(t); const s = M.freshState(), before = awayFrom(s); assert.equal(awayNews(before, s), ''); assert.equal(awayNews(null, s), '');
  s.stall.itemsSold += 9; s.stall.income += 143; s.plots[0].phase = s.plots[1].phase = 'ready'; assert.equal(awayNews(before, s), 'Skyla sold 9 pumpkins for £143. 2 are ripe in the patch.');
  s.harvested += 1; assert.match(awayNews(before, s), /, and 1 was picked\./); s.stall.itemsSold = before.sold; s.stall.income = before.takings; s.harvested = before.picked + 4; assert.match(awayNews(before, s), /^The helpers picked 4 pumpkins\./);
  let at = 0; const host = document.createElement('div'), note = createAwayNote({ host, now: () => at, showFor: 1000 }); assert.equal(note.show(''), false); assert.equal(note.element.hidden, true); note.show('Hello.'); note.tick(false); at = 5000; note.tick(true); assert.equal(note.element.hidden, false, 'a menu does not use its time up'); at = 5400; note.tick(false); at = 6500; note.tick(false); assert.equal(note.element.hidden, true); note.show('Again.'); note.element.click(); assert.equal(note.element.hidden, true);
});
