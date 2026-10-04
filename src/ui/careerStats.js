/**
 * The Hangar's Pilot tab (PROF-03, D-04): the rank insignia with the full rank name, "Rank r of 20" and the XP bar
 * to the next rank, then the lifetime stats (a definition list). Every career string — rank and medal names,
 * nemesis callsigns — goes into the DOM through textContent. No src/mp or src/net import, no three.js object.
 *   renderPilotTab(el)   fill `el`; it re-renders on every career change while it stays in the document
 */
import { careerRank, careerView, nemesis, onCareerChange } from '../career/career.js';
import { MAX_RANK, MEDALS, RANKS } from '../career/catalog.js';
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

const WEAPON_NAMES = { gun: 'Gun', missile: 'Missile', bomb: 'Bomb', napalm: 'Napalm', ram: 'Ram' };
const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const flown = s => { const m = Math.floor(s / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/** [label, value] rows of the lifetime stats (PROF-03). */
export function statRows(view = careerView()) {
    const s = view.stats, k = s.kills, m = s.matches;
    const kills = k.unit + k.ace + k.bot + k.pilot;
    const medals = MEDALS.filter(md => (s.medals[md.id] ?? 0) > 0).map(md => `${md.name} ×${s.medals[md.id]}`);
    const fav = Object.entries(WEAPON_NAMES).reduce((best, [id, name]) => ((s.weapons[id] ?? 0) > best.n ? { n: s.weapons[id], name } : best), { n: 0, name: '' });
    const nem = nemesis();
    return [
        ['Total XP', fmt(view.xp)],
        ['Time flown', flown(s.flownS)],
        ['Sorties', fmt(s.sorties)],
        ['Best score', fmt(s.bestScore)],
        ['Missions completed', fmt(s.missions)],
        ['Aces downed', fmt(s.aces)],
        ['Kills', `${fmt(kills)} (units ${fmt(k.unit)} · aces ${fmt(k.ace)} · bots ${fmt(k.bot)} · pilots ${fmt(k.pilot)})`],
        ['Deaths', fmt(s.deaths)],
        ['K/D', (kills / Math.max(1, s.deaths)).toFixed(1)],
        ['MP matches', m.played ? `${fmt(m.played)} (${plural(m.wins, 'win')} · ${plural(m.losses, 'loss', 'losses')} · ${plural(m.draws, 'draw')})` : 'none yet'],
        ['Medals', medals.length ? medals.join(' · ') : 'none yet'],
        ['Favourite weapon', fav.n ? `${fav.name} (${plural(fav.n, 'kill')})` : 'none yet'],
        ['Nemesis', nem ? `${nem.callsign} — shot you down ${nem.n === 1 ? 'once' : `${fmt(nem.n)} times`}` : 'none yet'],
    ];
}

function renderStats(dl) {
    const items = [];
    for (const [label, value] of statRows()) items.push(make('dt', '', label), make('dd', '', value));
    dl.replaceChildren(...items);
}

function update(el) {
    renderRank(el.querySelector('.pilot-rank'));
    renderStats(el.querySelector('.pilot-stats'));
}

/** Fill `el` with the Pilot tab. */
export function renderPilotTab(el) {
    const rank = make('div', 'pilot-rank');
    const stats = make('dl', 'pilot-stats');
    stats.setAttribute('aria-label', 'Lifetime stats');
    el.replaceChildren(rank, stats);
    mounted = el;
    update(el);
    if (!listening) {
        listening = true;
        onCareerChange(() => { if (mounted?.isConnected) update(mounted); }); // one listener for every opening
    }
}
