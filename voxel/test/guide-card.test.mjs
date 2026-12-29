import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/model.js';
import { createGuideCard, guideCardMarkup, guideCount, guideFace, guideListMarkup, guideNeedsMarkup, guideToggleMark, guideWay } from '../src/ui/guide-card.js';
import { miniPage } from './support/mini-page.mjs';

test('the opened card reads real new-clearing progress without changing the quest', () => {
  const s = M.freshState(); M.recordHomeActivity(s, 'visit'); s.earned = M.LEVELS[2].at;
  M.inviteToVillage(s); M.finishTour(s);
  s.village.quests.invitation = { step: 3, base: null, done: true }; s.village.unlocks.push('gathering');
  M.startQuest(s, 'blight-first-signs'); M.gatherNode(s, 'blight-green-01');
  const before = structuredClone(s), html = guideNeedsMarkup(M.questRequirementRows(s, 'blight-first-signs'), 'Root out the whole knot.');
  assert.match(html, /data-quest-requirement="blight:green"/); assert.match(html, /1 \/ 3/); assert.match(html, /Still needed/); assert.match(html, /Root out the whole knot\./);
  assert.deepEqual(s, before);
});

test('faces have a safe fallback and every word stays literal', () => {
  assert.match(guideFace('data:image/png;base64,AAAA'), /<img /);
  assert.doesNotMatch(guideFace('javascript:alert(1)'), /<img /); assert.doesNotMatch(guideFace(null), /<img /);
  const rows = guideNeedsMarkup([{ key: 'logs', label: 'Logs <script>', have: 4, need: 4, complete: true }], '<b>Keep exploring</b>');
  assert.match(rows, /is-ready/); assert.match(rows, /4 \/ 4/); assert.match(rows, /Logs &lt;script&gt;/); assert.doesNotMatch(rows, /<script>|<b>Keep exploring/);
  const list = guideListMarkup([{ id: 'story:"x"', title: '<i>Bram</i>', task: 'a & b', kind: 'story' }], () => null);
  assert.match(list, /&lt;i&gt;Bram/); assert.match(list, /a &amp; b/); assert.match(list, /data-guide-step="story:&quot;x&quot;"/);
  assert.doesNotMatch(guideWay({ name: '<img src=x>', press: 'Map' }), /<img/);
});

test('the shortcut shows T and the shared Up symbol, and the head stays the one button', () => {
  const mark = guideToggleMark();
  assert.match(mark, /data-ps5-icon="up"/); assert.match(mark, /guide-key">T</); assert.match(mark, /^<span class="guide-mark" aria-hidden="true"/);
  assert.doesNotMatch(mark, /<button|onclick/, 'the head owns the press');
  assert.doesNotMatch(guideToggleMark(null), /data-ps5-icon/, 'the farm has no pad shortcut of its own');
  for (const place of ['farm', 'village']) assert.match(guideCardMarkup(place), /aria-expanded="false" aria-controls="[^"]+" aria-keyshortcuts="T"/);
});

test('counts are plain: nothing for a single thing, pounds for money, never more than is needed', () => {
  assert.equal(guideCount({ have: 0, need: 1 }), ''); assert.equal(guideCount({ have: 2, need: 6 }), '2/6'); assert.equal(guideCount({ have: 9, need: 6 }), '6/6');
  assert.equal(guideCount({ have: 450.9, need: 1000, money: true }), '£450 / £1,000'); assert.equal(guideCount({ have: 6, need: 6, ready: true }), '');
});

test('the card writes only what changed, and shows a new thing to do as new', (t) => {
  const page = miniPage(t), root = page.createElement('div'); page.body.append(root); root.innerHTML = guideCardMarkup('farm');
  const pressed = [], card = createGuideCard(root, 'farm', { onToggle: () => pressed.push('toggle'), onAct: () => pressed.push('act'), onWay: () => pressed.push('way') }), $ = (id) => root.querySelector('#' + id);
  const view = { id: 'a', kind: 'favour', title: 'A basket', count: '1/6', task: 'Plant some seeds', progress: 1 / 6, way: guideWay({ name: 'The patch', press: 'Show me' }) };
  assert.equal(card.hidden, true); card.show(view); assert.equal(card.hidden, false); assert.equal($('guide-title').textContent, 'A basket'); assert.equal($('guide-act').hidden, true); assert.equal($('guide-way').hidden, false);
  assert.equal(card.element.classes.has('fresh-a') || card.element.classes.has('fresh-b'), false, 'the first thing does not slide in');
  const head = $('guide-title'); let writes = 0; Object.defineProperty(head, 'textContent', { set() { writes++; }, get: () => 'A basket' });
  card.show(view); assert.equal(writes, 0); card.show({ ...view, id: 'b', title: 'Next' }); assert.equal(writes, 1); assert.equal(card.element.classes.has('fresh-a'), true);
  card.show({ ...view, id: 'b', title: 'Next', ready: true, act: 'Collect £25', open: true, more: '<p>More</p>' }); assert.equal($('guide-act').hidden, false); assert.equal(card.element.classes.has('is-ready'), true); assert.equal($('guide-toggle').getAttribute('aria-expanded'), 'true'); assert.equal($('guide-more').hidden, false);
  for (const id of ['guide-toggle', 'guide-act', 'guide-way']) $(id).click(); assert.deepEqual(pressed, ['toggle', 'act', 'way']);
  card.show(null); assert.equal(card.hidden, true);
});
