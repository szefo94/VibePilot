/**
 * The Toybox mission on screen: a strip at the top — the stars still within reach, the clock, the stage in hand with its
 * count, and how long the stars stay within reach: the bar is empty in the moment one goes out — a pointer to the next thing to do, and the results at the end.
 *
 *   updateHud(s)         s: { stars, seconds, overtime, title, note, count, left, share, toys } once per frame; left: seconds
 *                        until the next star is lost, null when none can be; share: that as a part of the bar
 *   showBest(best)       the result to beat there, under the clock: { points, seconds }; null before the first
 *   pointAt(pos, label, units)  the pointer at a world position: a ring on it, or an arrow at the edge of the screen, and the
 *                        cone over it (effects/targetCone.js; units: whose it may be); null hides both
 *   banner(text, sub)    a large line for a moment: a task begun or done
 *   showResults(r)       the results dialog (a .menu-screen, so keyboard and gamepad work: game/session.js)
 */
import { withKeys } from '../controls/keyNames.js';
import { localize, onLanguage, tr } from '../core/i18n.js';
import { camera } from '../core/scene.js';
import { setSetting } from '../core/settings.js';
import { targetCone } from '../effects/targetCone.js';
import { plane } from '../player/plane.js';
import { KID, kids } from '../game/kids.js';
import { STARS } from './score.js';

const css = document.createElement('link');
css.rel = 'stylesheet'; css.href = new URL('./toybox.css', import.meta.url).href;
document.head.appendChild(css);

const make = (id, html = '') => { const el = document.createElement('div'); el.id = id; el.innerHTML = html; document.body.appendChild(el); return el; };
const strip = make('toybox-hud', `
    <div class="tb-row"><span class="tb-stars" role="img"><i>★</i><i>★</i><i>★</i></span><span class="tb-clock"></span><span class="tb-toys" title="Hidden toys"></span></div>
    <div class="tb-best"></div>
    <div class="tb-task"><span class="tb-title"></span> <b class="tb-count"></b></div>
    <div class="tb-keep"><span class="tb-left"></span><div class="tb-bar"><div></div></div></div>
    <div class="tb-note"></div>`);
const pointer = make('toybox-pointer', '<span class="tb-ring"></span><span class="tb-arrow">▲</span><span class="tb-label"></span>');
new ResizeObserver(() => { if (strip.offsetHeight) document.documentElement.style.setProperty('--tb-strip', `${strip.offsetHeight}px`); }).observe(strip); // the boss's bar hangs below it
const bannerEl = make('toybox-banner'); bannerEl.setAttribute('aria-live', 'polite');
const $ = c => strip.querySelector(c);
const starsEl = $('.tb-stars'), starEls = [...starsEl.children], clockEl = $('.tb-clock'), toysEl = $('.tb-toys'), titleEl = $('.tb-title'), countEl = $('.tb-count'), fill = $('.tb-bar div'), noteEl = $('.tb-note'), leftEl = $('.tb-left');
const arrow = pointer.querySelector('.tb-arrow'), pLabel = pointer.querySelector('.tb-label');
/** Write only what changed: this runs every frame. */
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const words = t => t.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length;
let noteShown = '', noteUntil = 0;
/** For a child a hint stays until it can be read, unless the next one is a shout (NOW: …) or very short; one that only counts on is the same hint. */
function steady(next) {
    const now = performance.now(), same = next.replace(/\d+/g, '#') === noteShown.replace(/\d+/g, '#');
    if (!kids() || same || !noteShown || !next || now > noteUntil || /^\p{Lu}{3}/u.test(next) || words(next) < 4) { if (!same) noteUntil = now + Math.min(KID.note, words(next) * KID.word); noteShown = next; }
    return noteShown;
}

let toBeat = null;
export function showBest(best) { toBeat = best; $('.tb-best').textContent = best ? tr`Best: ${best.points} points · ${clock(best.seconds)}` : ''; }
onLanguage(() => showBest(toBeat));

const WARN_SECONDS = 15, LOST_SECONDS = 4; // with the stars switched off (ui/screenParts.js) they still show this long before and after one goes
let shownStars = -1, lostAt = -Infinity;
export function updateHud({ stars, seconds, overtime, title, note, count, left, share, toys }) {
    if (stars !== shownStars) {
        if (stars < shownStars) { starsEl.classList.remove('lost'); void starsEl.offsetWidth; starsEl.classList.add('lost'); }
        if (stars < shownStars) lostAt = seconds;
        shownStars = stars;
        starEls.forEach((el, i) => el.classList.toggle('on', i < stars));
        starsEl.setAttribute('aria-label', tr`${stars} of 3 stars within reach`);
    }
    strip.classList.toggle('urgent', (left !== null && left <= WARN_SECONDS) || (seconds >= lostAt && seconds < lostAt + LOST_SECONDS));
    text(clockEl, clock(seconds)); clockEl.classList.toggle('over', overtime);
    text(titleEl, tr(title)); text(countEl, count); text(noteEl, steady(withKeys(tr(note ?? ''))));
    text(toysEl, '◆'.repeat(toys) + '◇'.repeat(3 - toys));
    text(leftEl, left === null ? tr('★ is yours') : tr`${'★'.repeat(stars)} for ${clock(Math.ceil(left))}`);
    fill.style.transform = `scaleX(${share.toFixed(3)})`;
    fill.classList.toggle('late', left !== null && left <= 15); fill.classList.toggle('sure', left === null);
}
const cone = targetCone();
export const hideHud = () => { strip.hidden = true; pointer.hidden = true; cone.hide(); };

const _p = new THREE.Vector3();
export function pointAt(pos, label = '', units = []) {
    cone.show(pos, units);
    if (!pos) { pointer.hidden = true; return; }
    pointer.hidden = false;
    _p.copy(pos).project(camera);
    const behind = _p.z > 1, w = window.innerWidth, h = window.innerHeight;
    let x = behind ? -_p.x : _p.x, y = behind ? -_p.y : _p.y;
    const out = behind || Math.abs(x) > 0.86 || y > 0.62 || y < -0.72;
    if (out) { // onto the edge of an ellipse inside the HUD's frame, pointing outward
        const a = Math.atan2(y * h, x * w);
        x = Math.cos(a) * 0.62; y = Math.sin(a) * 0.5;
        arrow.style.transform = `translate(-50%, -50%) rotate(${(Math.PI / 2 - a).toFixed(3)}rad)`;
    }
    pointer.classList.toggle('out', out);
    pointer.style.transform = `translate(${((x + 1) / 2 * w).toFixed(1)}px, ${((1 - y) / 2 * h).toFixed(1)}px)`;
    text(pLabel, `${tr(label)} ${Math.round(pos.distanceTo(plane.position))}`);
}

export const bannerUp = () => bannerEl.classList.contains('on');
let bannerTimer = 0;
const SHORTEST = 2600, LONGEST = 9500; // ms: as long as it takes to read
export const bannerAway = () => { clearTimeout(bannerTimer); bannerEl.classList.remove('on'); };
export function banner(title, sub = '') {
    bannerEl.replaceChildren(Object.assign(document.createElement('div'), { className: 'tb-big', textContent: tr(title) }), Object.assign(document.createElement('div'), { className: 'tb-sub', textContent: withKeys(tr(sub)) }));
    bannerEl.classList.remove('on'); void bannerEl.offsetWidth; bannerEl.classList.add('on');
    const n = words(bannerEl.textContent) + (sub ? 1 : 0);
    clearTimeout(bannerTimer); bannerTimer = setTimeout(bannerAway, Math.max(SHORTEST, Math.min(LONGEST, n * (kids() ? KID.word : 300))));
}

/** What the pilot can take over from the co-pilot next (player/copilot/mode.js): the offer after a good flight. */
const GROW = { steer: ['Well flown! Will you steer yourself next time?', 'Yes, I steer'], speed: ['Well flown! Will you mind the speed, too?', 'Yes, I fly'], off: ['You hardly need the co-pilot any more. Alone next time?', 'Yes, alone'] };
/** r: { place, stars, points, seconds, rows: [[label, detail, points]], record, before: the best until this flight or null, next: { name, go } | null, grow: 'steer' | 'speed' | 'off' | null,
 *  story: { title, text, lines: [[who, what]] }: a chapter of the story, told above the figures, which fold away } */
export function showResults({ place, hard, stars, points, seconds, rows, record, before, next, cap, story, grow }) {
    const el = make('toybox-results', `
        <h2 id="toybox-results-title"></h2>
        <div class="tb-final" role="img" aria-label="${stars} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</div>
        <p class="menu-sub"></p>
        <p class="tb-before"></p>
        <div class="tb-story" hidden><dl></dl><p></p></div>
        <table><tbody></tbody></table>
        <p class="menu-hint"></p>
        <div class="menu-buttons menu-row tb-grow" hidden><span></span><button type="button"></button></div>
        <div class="menu-buttons menu-row">
            <button type="button" class="tb-next" hidden></button>
            <button type="button" data-action="restart">Fly it again</button>
            <button type="button" data-action="menu">Main menu</button>
            <button type="button" data-action="feedback">Give feedback</button>
        </div>`);
    el.className = 'menu-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'toybox-results-title');
    localize(el);
    el.querySelector('h2').textContent = tr(place);
    el.querySelector('.menu-sub').textContent = tr`${points} points · ${clock(seconds)}${record ? ' · new best' : ''}`;
    if (before) el.querySelector('.tb-before').textContent = record ? tr`Best before: ${before.points} points · ${clock(before.seconds)}` : tr`Best: ${before.points} points · ${clock(before.seconds)}`;
    if (hard) el.querySelector('h2').after(Object.assign(document.createElement('p'), { className: 'hard-tag', textContent: tr('Hardmode') }));
    if (story) {
        el.classList.add('told'); el.querySelector('h2').textContent = tr(story.title);
        const box = el.querySelector('.tb-story'); box.hidden = false; box.querySelector('p').textContent = tr(story.text);
        for (const [who, what] of story.lines) box.querySelector('dl').append(Object.assign(document.createElement('dt'), { textContent: who }), Object.assign(document.createElement('dd'), { textContent: what }));
    }
    for (const row of rows) {
        const line = el.querySelector('tbody').insertRow();
        row.forEach(v => { line.insertCell().textContent = tr(v); });
    }
    el.querySelector('.menu-hint').textContent = stars === 3 ? tr('All three stars!') : tr`${stars === 1 ? tr`★★ from ${STARS.two}` : tr`★★★ from ${STARS.three}`} points · ★★★ only within ${clock(cap)}`;
    if (grow) {
        const box = el.querySelector('.tb-grow'), [ask, yes] = GROW[grow], button = box.querySelector('button'); box.hidden = false; box.querySelector('span').textContent = tr(ask); button.textContent = tr(yes);
        button.addEventListener('click', () => { if (grow === 'off') { setSetting('copilot', 'off'); setSetting('copilotHelp', 'all'); } else setSetting('copilotHelp', grow); box.querySelector('span').textContent = tr('Agreed. Settings → Controls takes it back'); button.hidden = true; el.querySelector('[data-action="restart"]').focus(); });
    }
    const nextBtn = el.querySelector('.tb-next');
    if (next) { nextBtn.hidden = false; nextBtn.textContent = story ? tr`Through the hidden way: ${next.name}` : tr`Next: ${next.name}`; nextBtn.addEventListener('click', next.go); }
    (next && (story || stars > 1) ? nextBtn : el.querySelector('[data-action="restart"]')).focus();
}
