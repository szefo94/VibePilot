/**
 * The Hangar's Pilot tab (PROF-03, D-04): the rank insignia with the full rank name, "Rank r of 20" and the XP bar
 * to the next rank. Every career string goes into the DOM through textContent. No src/mp or src/net import, no
 * three.js object.
 *   renderPilotTab(el)   fill `el`; it re-renders on every career change while it stays in the document
 */
import { careerRank, onCareerChange } from '../career/career.js';
import { MAX_RANK, RANKS } from '../career/catalog.js';
import { insigniaCanvas } from './insignia.js';

const INSIGNIA_PX = 48;
let mounted = null, listening = false;

const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
};
const fmt = n => Math.floor(n).toLocaleString('en-US');

function renderRank(box) {
    const r = careerRank();
    const name = make('div', 'pilot-rank-name', r.name);
    const sub = make('div', 'pilot-rank-sub', `Rank ${r.rank} of ${MAX_RANK}`);
    const bar = make('div', 'pilot-xp-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(Math.round(r.progress * 100)));
    const fill = make('div', 'pilot-xp-fill');
    fill.style.width = `${(r.progress * 100).toFixed(1)}%`;
    bar.appendChild(fill);
    const text = r.next === null ? `${fmt(r.xp)} XP · Top rank` : `${fmt(r.xp)} XP · ${fmt(r.toNext)} to ${RANKS[r.rank].name}`;
    bar.setAttribute('aria-label', text);
    const info = make('div', 'pilot-rank-info');
    info.append(name, sub, bar, make('div', 'pilot-xp-text', text));
    box.replaceChildren(insigniaCanvas(r.rank, INSIGNIA_PX), info);
}

function update(el) {
    renderRank(el.querySelector('.pilot-rank'));
}

/** Fill `el` with the Pilot tab. */
export function renderPilotTab(el) {
    const rank = make('div', 'pilot-rank');
    el.replaceChildren(rank);
    mounted = el;
    update(el);
    if (!listening) {
        listening = true;
        onCareerChange(() => { if (mounted?.isConnected) update(mounted); }); // one listener for every opening
    }
}
