// The guide card: what to do next, drawn the same way on the farm and in
// Mothlight. Closed, it is a face, a name, one plain sentence and the way
// there. Opened, it adds what's needed and what else is worth doing. What it
// says comes from guide-steps.js (the farm) and the village's story rules.
import { villageUIIcon } from './village-ui-icon-markup.js';
import { villageItemIcon } from './village-item-markup.js';
import { ps5Icon } from './dualsense-icons.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count = value => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
const pounds = value => '£' + count(value).toLocaleString('en-GB');

// Each place keeps its own ids: only one card is on screen, but both are in the page.
const IDS = {
  farm: { card: 'guide', toggle: 'guide-toggle', face: 'guide-face', title: 'guide-title', count: 'guide-count', task: 'guide-task', way: 'guide-way', act: 'guide-act', more: 'guide-more' },
  village: { card: 'vg-objective', toggle: 'vg-quest-toggle', face: 'vg-quest-portrait', title: 'vg-quest-title', count: 'vg-quest-counts', task: 'vg-task', way: 'vg-wayfinding', act: 'vg-guide-act', more: 'vg-quest-details' },
};

// T opens the card in both places; a pad uses D-pad Up in the village, where the ground is all it steers.
export function guideToggleMark(pad = 'up') {
  return `<span class="guide-mark" aria-hidden="true"><kbd class="guide-key">T</kbd>${pad ? `<span class="guide-pad">${ps5Icon(pad, 24)}</span>` : ''}<svg class="guide-chevron" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6.2 4 4 4-4"/></svg></span>`;
}
export function guideCardMarkup(place, foot = '') {
  const id = IDS[place];
  return `<section id="${id.card}" class="guide-card" aria-label="What to do next" hidden>
    <button id="${id.toggle}" class="guide-head" aria-expanded="false" aria-controls="${id.more}" aria-keyshortcuts="T" title="What to do next · T"><span id="${id.face}" class="guide-face" aria-hidden="true"></span><span class="guide-copy"><span class="guide-top"><b id="${id.title}" class="guide-title"></b><span id="${id.count}" class="guide-count"></span></span><span id="${id.task}" class="guide-task"></span></span>${guideToggleMark(place === 'village' ? 'up' : null)}</button>
    <span class="guide-bar" aria-hidden="true"><i></i></span>
    <button id="${id.act}" class="guide-act" hidden></button>
    <div id="${id.way}" class="guide-way" hidden></div>
    <div id="${id.more}" class="guide-more" hidden></div>${foot}
  </section>`;
}

export function guideFace(url) {
  return typeof url === 'string' && /^(data:image\/|blob:|https?:\/)/.test(url) ? `<img src="${esc(url)}" alt="">` : villageUIIcon('quests', 30);
}
// 2/6, £450/£1,000, or how many of several things are ready.
export function guideCount(step) {
  if (!step || !(step.need > 1) || step.ready) return '';
  return step.money ? `${pounds(Math.min(step.have, step.need))} / ${pounds(step.need)}` : `${count(Math.min(step.have, step.need))}/${count(step.need)}`;
}
// What a story step needs, ticked off by the rules. This view never takes a material or moves a quest on.
export function guideNeedsMarkup(rows = [], hint = '') {
  const list = Array.isArray(rows) ? rows : [];
  return (list.length ? `<ul class="guide-needs" aria-label="What this step needs">${list.map(row => {
    const key = String(row.key ?? ''), material = key.startsWith('blight:') ? 'cursed-spores' : key.replace(/^material:/, '');
    const need = count(row.need), have = Math.min(need, count(row.have)), amount = key === 'coins' ? `${pounds(have)} / ${pounds(need)}` : `${have} / ${need}`;
    return `<li class="${row.complete ? 'is-ready' : ''}" data-quest-requirement="${esc(key)}"><span class="guide-tick" aria-hidden="true">${row.complete ? '✓' : ''}</span>${villageItemIcon(material)}<span>${esc(row.label)}</span><b>${amount}</b><span class="sr">${row.complete ? 'Complete' : 'Still needed'}</span></li>`;
  }).join('')}</ul>` : '') + (hint ? `<p class="guide-hint">${esc(hint)}</p>` : '');
}
// The other things worth doing, each a row to press.
export function guideListMarkup(steps, faceOf, heading = 'Also worth doing') {
  if (!steps.length) return '';
  return `<h3 class="guide-heading">${esc(heading)}</h3><div class="guide-list">${steps.map(step => `<button data-guide-step="${esc(step.id)}" class="${step.ready ? 'is-ready' : ''}"><span class="guide-face" aria-hidden="true">${guideFace(faceOf(step))}</span><span class="guide-copy"><b>${esc(step.title)}</b><small>${esc(step.task)}</small></span><span class="guide-count">${step.kind === 'reward' ? esc(step.reward) : esc(guideCount(step)) || '<i aria-hidden="true">›</i>'}</span></button>`).join('')}</div>`;
}

// Fills the card. `show(view)` writes only what changed, so it can run with the HUD:
//   { step, face, count, task, progress, act, way, here, more, open, moreOpen }
export function createGuideCard(root, place, { onToggle = () => {}, onAct = () => {}, onWay = () => {} } = {}) {
  const id = IDS[place], $ = key => root.querySelector('#' + id[key]), card = $('card'), bar = card.querySelector('.guide-bar'), shown = {};
  const once = (key, value, write) => { if (shown[key] === value) return; shown[key] = value; write(value); };
  const text = (key, value) => once(key, value, v => { $(key).textContent = v; });
  $('toggle').onclick = () => onToggle();
  $('act').onclick = () => onAct();
  $('way').onclick = () => onWay();
  let last = null;
  return {
    element: card,
    get hidden() { return card.hidden; },
    show(view) {
      const on = !!view; if (card.hidden === on) card.hidden = !on;
      if (!view) { last = null; return; }
      // A new thing to do slides in with a glint, so the eye catches the change.
      if (last !== view.id) { if (last !== null) once('fresh', (shown.fresh ?? 0) + 1, n => { card.classList.toggle('fresh-a', n % 2 === 1); card.classList.toggle('fresh-b', n % 2 === 0); }); last = view.id; card.dataset.step = view.id; }
      once('kind', `${view.kind ?? 'story'}${view.ready ? ' ready' : ''}`, () => { card.dataset.kind = view.kind ?? 'story'; card.classList.toggle('is-ready', !!view.ready); });
      once('faceURL', view.face ?? '', () => { $('face').innerHTML = guideFace(view.face); });
      text('title', view.title); once('titleHint', view.title, v => { $('title').title = v; });
      text('count', view.count ?? ''); once('countOn', !!view.count, v => { $('count').hidden = !v; });
      text('task', view.task);
      const progress = Number.isFinite(view.progress) ? Math.max(0, Math.min(1, view.progress)) : null;
      once('bar', progress === null ? null : Math.round(progress * 200) / 200, v => { bar.hidden = v === null; if (v !== null) bar.querySelector('i').style.transform = `scaleX(${v})`; });
      text('act', view.act ?? ''); once('actOn', !!view.act, v => { $('act').hidden = !v; });
      const open = !!view.open; once('open', open, v => { card.classList.toggle('is-open', v); $('more').hidden = !v; $('toggle').setAttribute('aria-expanded', String(v)); });
      once('label', `${open ? 'Close' : 'Open'}|${view.title}`, () => $('toggle').setAttribute('aria-label', `${view.title}. ${open ? 'Close' : 'Open'} the details`));
      once('wayOn', !!view.way, v => { $('way').hidden = !v; });
      if (view.way) once('wayHTML', view.way, v => { $('way').innerHTML = v; });
      if (open && view.more !== undefined) once('moreHTML', view.more, v => { $('more').innerHTML = v; view.bind?.($('more')); });
    },
  };
}
// The line that says where: an arrow that turns with the view (or a lit dot once there), the place, and how far.
export const guideWay = ({ arrow = '', name, distance = null, press = '' }) => `<span class="guide-arrow" aria-hidden="true">${esc(arrow)}</span><span class="guide-place">${esc(name)}</span>${distance === null ? '' : `<span class="guide-far">${esc(distance)}</span>`}${press ? `<button class="guide-show">${esc(press)}</button>` : ''}`;
