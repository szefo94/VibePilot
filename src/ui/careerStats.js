/**
 * The Hangar's Pilot tab (PROF-03, D-04): the rank insignia with the full rank name, "Rank r of 20" and the XP bar
 * to the next rank, then the lifetime stats (a definition list) — among them the best grade of a co-op wave run for each
 * run length flown ('Co-op runs: 6 waves: A · 7 waves: B (lone wolf)', D-29). Every career string — rank and medal names,
 * nemesis callsigns — goes into the DOM through textContent. No src/mp or src/net import, no three.js object.
 * Export / import (PROF-02): the career as a code to copy, and a pasted code applied only after a confirmation
 * that shows both pilots' ranks (a bad code shows an inline message and changes nothing). The pilot an import
 * replaced stays restorable here ("Restore previous pilot"), and restoring keeps the imported one restorable in turn.
 *   renderPilotTab(el)   fill `el`; the rank and stats re-render on every career change while it stays in the document
 *   statRows(view)       the lifetime stats as [label, value] rows
 */
import { applyImport, careerRank, careerView, exportCareerCode, nemesis, onCareerChange, previousPilot, readImportCode, restorePreviousPilot } from '../career/career.js';
import { MAX_RANK, MEDALS, RANKS } from '../career/catalog.js';
import { COOP_LENGTHS } from '../career/save.js';
import { language, localize, tr } from '../core/i18n.js';
import { insigniaCanvas } from './insignia.js';

const INSIGNIA_PX = 48;
let mounted = null, listening = false;

const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
};
const fmt = n => Math.floor(n).toLocaleString(language() === 'pl' ? 'pl-PL' : 'en-US');

function renderRank(box) {
    const r = careerRank();
    const name = make('div', 'pilot-rank-name', tr(r.name));
    const sub = make('div', 'pilot-rank-sub', tr`Rank ${r.rank} of ${MAX_RANK}`);
    const bar = make('div', 'pilot-xp-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(Math.round(r.progress * 100)));
    const fill = make('div', 'pilot-xp-fill');
    fill.style.width = `${(r.progress * 100).toFixed(1)}%`;
    bar.appendChild(fill);
    const text = r.next === null ? tr`${fmt(r.xp)} XP · Top rank` : tr`${fmt(r.xp)} XP · ${fmt(r.toNext)} to ${RANKS[r.rank].name}`;
    bar.setAttribute('aria-label', text);
    const info = make('div', 'pilot-rank-info');
    info.append(name, sub, bar, make('div', 'pilot-xp-text', text));
    box.replaceChildren(insigniaCanvas(r.rank, INSIGNIA_PX), info);
}

const WEAPON_NAMES = { gun: 'Gun', missile: 'Missile', bomb: 'Bomb', napalm: 'Napalm', ram: 'Ram' };
const flown = s => { const m = Math.floor(s / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/** [label, value] rows of the lifetime stats (PROF-03). */
export function statRows(view = careerView()) {
    const s = view.stats, k = s.kills, m = s.matches;
    const kills = k.unit + k.ace + k.bot + k.pilot;
    const medals = MEDALS.filter(md => (s.medals[md.id] ?? 0) > 0).map(md => `${tr(md.name)} ×${s.medals[md.id]}`);
    const fav = Object.entries(WEAPON_NAMES).reduce((best, [id, name]) => ((s.weapons[id] ?? 0) > best.n ? { n: s.weapons[id], name } : best), { n: 0, name: '' });
    const nem = nemesis();
    const best = s.coop?.best ?? {}; // the best grade of a co-op run for each run length flown, lone wolf marked
    const runs = COOP_LENGTHS.filter(k => Object.hasOwn(best, k)).map(k => tr`${k} waves: ${best[k].grade}${best[k].lone ? ' (lone wolf)' : ''}`);
    return [
        ['Total XP', fmt(view.xp)],
        ['Time flown', flown(s.flownS)],
        ['Sorties', fmt(s.sorties)],
        ['Best score', fmt(s.bestScore)],
        ['Missions completed', fmt(s.missions)],
        ['Aces downed', fmt(s.aces)],
        ['Kills', tr`${fmt(kills)} (units ${fmt(k.unit)} · aces ${fmt(k.ace)} · bots ${fmt(k.bot)} · pilots ${fmt(k.pilot)})`],
        ['Deaths', fmt(s.deaths)],
        ['K/D', (kills / Math.max(1, s.deaths)).toFixed(1)],
        ['MP matches', m.played ? `${fmt(m.played)} (${tr`${fmt(m.wins)} win${m.wins === 1 ? '' : 's'}`} · ${tr`${fmt(m.losses)} loss${m.losses === 1 ? '' : 'es'}`} · ${tr`${fmt(m.draws)} draw${m.draws === 1 ? '' : 's'}`})` : 'none yet'],
        ['Co-op runs', runs.length ? runs.join(' · ') : 'none yet'],
        ['Medals', medals.length ? medals.join(' · ') : 'none yet'],
        ['Favourite weapon', fav.n ? `${tr(fav.name)} (${tr`${fmt(fav.n)} kill${fav.n === 1 ? '' : 's'}`})` : 'none yet'],
        ['Nemesis', nem ? tr`${nem.callsign} — shot you down ${nem.n === 1 ? 'once' : tr`${fmt(nem.n)} times`}` : 'none yet'],
    ];
}

function renderStats(dl) {
    const items = [];
    for (const [label, value] of statRows()) items.push(make('dt', '', tr(label)), make('dd', '', tr(value)));
    dl.replaceChildren(...items);
}

const TRANSFER_HTML = `
    <h3 class="pilot-transfer-title">Export / import</h3>
    <p class="pilot-transfer-hint">Move this pilot to another browser: export a code here, import it there.</p>
    <div class="pilot-transfer-row">
        <button type="button" class="pilot-export">Export</button>
        <textarea class="pilot-export-code" rows="2" readonly hidden aria-label="Your pilot code" spellcheck="false"></textarea>
        <button type="button" class="pilot-copy" hidden>Copy</button>
        <span class="pilot-copy-status" aria-live="polite"></span>
    </div>
    <div class="pilot-transfer-row">
        <textarea class="pilot-import-code" rows="2" placeholder="Paste a pilot code" aria-label="Pilot code to import" spellcheck="false" autocomplete="off"></textarea>
        <button type="button" class="pilot-import">Import</button>
    </div>
    <p class="pilot-import-msg" role="alert"></p>
    <div class="pilot-confirm" role="group" aria-label="Confirm the import" hidden>
        <p class="pilot-confirm-text"></p>
        <button type="button" class="pilot-replace">Replace</button>
        <button type="button" class="pilot-cancel">Cancel</button>
    </div>
    <div class="pilot-transfer-row pilot-restore" hidden>
        <span class="pilot-restore-text"></span>
        <button type="button" class="pilot-restore-btn">Restore previous pilot</button>
    </div>`;

/** The export / import section (its markup is static; every career-derived string is set through textContent). */
function buildTransfer() {
    const box = make('section', 'pilot-transfer');
    box.setAttribute('aria-label', tr('Export / import'));
    box.innerHTML = TRANSFER_HTML;
    localize(box);
    const $ = sel => box.querySelector(sel);
    const exportCode = $('.pilot-export-code'), copy = $('.pilot-copy'), copyStatus = $('.pilot-copy-status');
    const importCode = $('.pilot-import-code'), msg = $('.pilot-import-msg'), confirm = $('.pilot-confirm');
    let incoming = null; // the decoded record waiting for Replace
    const restore = $('.pilot-restore');
    const showRestore = () => {
        const prev = previousPilot();
        restore.hidden = !prev;
        if (prev) $('.pilot-restore-text').textContent = tr`Previous pilot: ${prev.name}, ${fmt(prev.xp)} XP.`;
    };
    showRestore();

    const selectCode = () => { exportCode.focus(); exportCode.select(); copyStatus.textContent = tr('Selected — press Ctrl+C to copy'); };
    $('.pilot-export').addEventListener('click', () => {
        exportCode.value = exportCareerCode();
        exportCode.hidden = false; copy.hidden = false; copyStatus.textContent = '';
    });
    copy.addEventListener('click', () => {
        const clip = globalThis.navigator?.clipboard;
        if (!clip?.writeText) { selectCode(); return; }
        clip.writeText(exportCode.value).then(() => { copyStatus.textContent = tr('Copied'); }, selectCode);
    });
    const dropPending = () => { incoming = null; confirm.hidden = true; };
    importCode.addEventListener('input', () => { dropPending(); msg.textContent = ''; });
    $('.pilot-import').addEventListener('click', () => {
        dropPending();
        const res = readImportCode(importCode.value);
        if (!res.ok) { msg.textContent = tr`Cannot import: ${res.error}. Your pilot is unchanged.`; return; }
        msg.textContent = '';
        incoming = res.record;
        $('.pilot-confirm-text').textContent = tr`Replace your pilot (${res.from.name}, ${fmt(res.from.xp)} XP) with ${res.to.name}, ${fmt(res.to.xp)} XP? Your current pilot can be restored here afterwards.`;
        confirm.hidden = false;
        $('.pilot-cancel').focus();
    });
    $('.pilot-cancel').addEventListener('click', () => { dropPending(); msg.textContent = tr('Import cancelled — your pilot is unchanged.'); importCode.focus(); });
    $('.pilot-replace').addEventListener('click', () => {
        if (!incoming) return;
        const applied = applyImport(incoming); // the old pilot is kept aside (career/save.js PREIMPORT_KEY) for "Restore previous pilot"
        dropPending();
        if (!applied) { msg.textContent = tr('Cannot import: this pilot was saved by a newer VibePilot — reload to update. Your pilot is unchanged.'); return; }
        importCode.value = ''; exportCode.value = ''; exportCode.hidden = true; copy.hidden = true; copyStatus.textContent = '';
        msg.textContent = tr`Pilot imported: ${careerRank().name}.`;
        showRestore();
        $('.pilot-import').focus();
    });
    $('.pilot-restore-btn').addEventListener('click', () => {
        dropPending();
        const restored = restorePreviousPilot();
        msg.textContent = restored ? tr`Previous pilot restored: ${careerRank().name}. The pilot you replaced can be restored the same way.`
            : tr('Cannot restore: no previous pilot, or this pilot was saved by a newer VibePilot.');
        showRestore();
    });
    return box;
}

function update(el) {
    renderRank(el.querySelector('.pilot-rank'));
    renderStats(el.querySelector('.pilot-stats'));
}

/** Fill `el` with the Pilot tab. */
export function renderPilotTab(el) {
    const rank = make('div', 'pilot-rank');
    const stats = make('dl', 'pilot-stats');
    stats.setAttribute('aria-label', tr('Lifetime stats'));
    el.replaceChildren(rank, stats, buildTransfer());
    mounted = el;
    update(el);
    if (!listening) {
        listening = true;
        onCareerChange(() => { if (mounted?.isConnected) update(mounted); }); // one listener for every opening
    }
}
