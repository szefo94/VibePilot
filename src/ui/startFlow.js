/**
 * The start menu's three steps: the map, then the mode, then the difficulty and Start.
 *
 *   map   Islands — any seed (ui/mapPicker.js chooses it) — or the Toybox, small places with a mission each (src/toybox),
 *         shown with the stars earned there. A different map is a different page (?seed=, ?toybox=), so choosing one reloads
 *         onto it and comes back to this step. The developer page ?bedroom has no button here.
 *   mode  The modes the map has. Local ones fly on this page: Conquest and the Plot (Freaky mode's monster story) on the
 *         islands, the Toybox's mission. Online ones are rooms on the multiplayer server: choosing one
 *         opens its room picker (src/mp/rooms.js) with that mode and this map preselected for a new room. The Plot is never a room
 *         mode: the quest story stays single-player (D-18).
 *   fly   What was chosen, the Plot's chapter (any one reached so far, game/storySave.js), the base a raid begins at (?from=), the difficulty, Start.
 * Start (Enter, a gamepad's Start) flies the choices shown from any step. A room page has its map and mode from the room:
 * it opens on the last step with no way back to the others (lockStartFlow) — "Rooms" picks another.
 *
 * No src/mp or src/net import at load: single-player never fetches them. The server check (src/net/servers.js) is
 * imported only when an online mode is chosen.
 */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange, setSetting, settings } from '../core/settings.js';
import { offBackGuard } from '../game/session.js';
import { PLACES, baseOf, bestOf, placeOf, planOf, resultId, totalStars } from '../toybox/catalog.js';
import { ARCS, PARTS } from '../game/questData.js';
import { chooseChapter, storyStatus } from '../game/quests.js';
import { mapName } from './mapPicker.js';

const menu = document.getElementById('start-menu');
const params = new URLSearchParams(location.search);
const ROOM_PAGE = params.has('mp');
/** The page's map: the developer's empty Bedroom (?bedroom, src/debug/bedroom.js), a Toybox place (?toybox=, src/toybox) or the islands of ?seed. */
const MAP = ROOM_PAGE ? 'islands' : params.has('bedroom') ? 'bedroom' : params.has('toybox') ? 'toybox' : 'islands'; // (src/main.js picks in this order)
const PLACE = placeOf(params.get('toybox')), BASE = baseOf(PLACE, params.get('from'));

const MAP_HINT = {
    islands: 'Open sea and island chains · every seed is a different map',
    bedroom: 'The empty Bedroom · a developer page',
    get toybox() { return tr`Small places from childhood, a mission of a few minutes in each · ★ ${totalStars()} / ${PLACES.length * 3}`; },
};
/**
 * Every mode, in the list's order. `maps`: where it can be flown. An online mode's id is its MODES key in
 * src/net/protocol.js (the labels are that table's).
 */
const MODES = [
    { id: 'conquest', label: 'Conquest', hint: 'Take the hostile bases one by one', maps: ['islands'] },
    { id: 'plot', label: 'Plot', tag: 'Freaky mode', hint: 'A story in ten chapters · each one ends with a giant boss', maps: ['islands'] },
    { id: 'free', label: 'Free flight', hint: 'No enemies · fly around the room', maps: ['bedroom'] },
    { id: 'mission', label: 'Mission', get hint() { return planOf(PLACE).map(step => tr(step)).join(' → '); }, maps: ['toybox'] },
    { id: 'tdm', online: true, label: 'Team deathmatch', hint: 'Red vs Blue · bots fill the teams', maps: ['islands'] },
    { id: 'ctf', online: true, label: 'Capture the flag', hint: 'Bring the enemy flag home · bots fill the teams', maps: ['islands'] },
    { id: 'coop', online: true, label: 'Co-op', hint: 'Waves of bots · a shared pool · a boss at the end', maps: ['islands'] },
    { id: 'pvp', online: true, label: 'PvP', hint: 'Everyone for themselves · bases and aces', maps: ['islands'] },
    { id: 'skies', online: true, label: 'Shared skies', hint: 'Just flying together · no enemies', maps: ['islands'] },
    { id: 'rotation', online: true, label: 'Rotation', hint: 'TDM → CTF → Co-op, round and round', maps: ['islands'] },
];
const byId = id => MODES.find(m => m.id === id);
/** The local mode this page flies: the Toybox's mission, or the islands' Conquest / Plot (Settings → Freaky mode). */
const localMode = () => (MAP === 'bedroom' ? 'free' : MAP === 'toybox' ? 'mission' : settings.freakyMode ? 'plot' : 'conquest');
const mapTitle = () => tr(MAP === 'bedroom' ? 'Bedroom' : MAP === 'toybox' ? PLACE.name : mapName(window.__vpSeed >>> 0));

const section = step => menu.querySelector(`.start-step[data-step="${step}"]`);
const note = menu.querySelector('.mode-note');
let locked = false;

/** Show one step and put the focus on its first control (the Start button on the last). */
export function showStep(step, { focus = true } = {}) {
    if (locked) step = 'fly';
    menu.dataset.step = step;
    for (const s of menu.querySelectorAll('.start-step')) s.hidden = s.dataset.step !== step;
    for (const b of menu.querySelectorAll('.start-steps [data-action="step"]')) b.setAttribute('aria-current', String(b.dataset.value === step));
    if (step === 'mode') { renderModes(); note.textContent = ''; }
    if (step === 'fly') renderSummary();
    if (focus && !menu.hidden) {
        const s = section(step);
        (s.querySelector('[data-action="start"], .start-next, .mode-card[aria-pressed="true"]') ?? s.querySelector('button:not(:disabled)'))?.focus();
    }
}

function renderModes() {
    const list = menu.querySelector('.mode-list'), here = MODES.filter(m => m.maps.includes(MAP));
    menu.querySelector('.start-on-map').textContent = tr`on ${mapTitle()}`;
    const group = (title, modes) => {
        if (!modes.length) return [];
        const head = document.createElement('div');
        head.className = 'mode-group'; head.textContent = tr(title);
        return [head, ...modes.map(card)];
    };
    list.replaceChildren(...group('Solo', here.filter(m => !m.online)), ...group('Online room', here.filter(m => m.online)));
}
function card(m) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `mode-card${m.online ? ' online' : ''}`;
    b.dataset.action = 'mode'; b.dataset.value = m.id;
    if (!m.online) b.setAttribute('aria-pressed', String(m.id === localMode()));
    b.innerHTML = '<span class="mode-title"></span><span class="mode-hint"></span>';
    b.querySelector('.mode-title').textContent = tr(m.label);
    if (m.tag || m.online) b.querySelector('.mode-title').append(Object.assign(document.createElement('span'), { className: 'mode-tag', textContent: tr(m.tag ?? 'online') }));
    b.querySelector('.mode-hint').textContent = tr(m.hint);
    return b;
}
/** The Toybox's places, each with the stars earned there. No difficulty to choose: the stars are the difficulty. */
function renderPlaces() {
    const list = menu.querySelector('.place-list');
    list.hidden = false;
    menu.querySelector('.difficulty-toggle').hidden = true;
    list.replaceChildren(...PLACES.map(p => {
        const b = document.createElement('button'), best = bestOf(p.id), stars = best?.stars ?? 0;
        b.type = 'button'; b.className = 'place-card'; b.dataset.action = 'place'; b.dataset.value = p.id;
        b.setAttribute('aria-pressed', String(p.id === PLACE.id));
        b.innerHTML = '<span class="place-icon" aria-hidden="true"></span><span class="mode-title"></span><span class="place-stars"></span><span class="mode-hint"></span>';
        b.querySelector('.place-icon').textContent = p.icon; b.querySelector('.mode-title').textContent = tr(p.name);
        const s = b.querySelector('.place-stars'); s.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars); s.setAttribute('role', 'img'); s.setAttribute('aria-label', tr`${stars} of 3 stars`);
        b.querySelector('.mode-hint').textContent = best ? tr`Best ${best.points} points · ${Math.floor(best.seconds / 60)}:${String(best.seconds % 60).padStart(2, '0')}` : tr(p.hint);
        b.title = tr(p.hint); // where the window is too low for the line itself (style.css)
        return b;
    }));
    const on = list.querySelector('[aria-pressed="true"]'); // where the places are rows to swipe: the chosen one in the middle
    requestAnimationFrame(() => { list.scrollLeft = on.offsetLeft - list.offsetLeft - (list.clientWidth - on.offsetWidth) / 2; });
}
function renderSummary() {
    if (locked) return; // the room page's own line (lockStartFlow)
    menu.querySelector('.start-summary').textContent = `${mapTitle()} · ${tr(byId(localMode()).label)}`;
    renderChapter();
    renderBases();
}
/** Where to begin, in a place with bases: each with the stars earned from there. */
function renderBases() {
    const box = menu.querySelector('.base-choice'), bases = MAP === 'toybox' && !locked ? PLACE.bases : null;
    box.hidden = !bases;
    if (!bases) return;
    box.querySelector('.menu-sub').textContent = tr('Where do you begin?');
    box.querySelector('.mode-list').replaceChildren(...bases.map((o, i) => {
        const b = document.createElement('button'), stars = bestOf(resultId(PLACE, i))?.stars ?? 0;
        b.type = 'button'; b.className = 'mode-card'; b.dataset.action = 'base'; b.dataset.value = o.id;
        b.setAttribute('aria-pressed', String(i === BASE));
        b.innerHTML = '<span class="mode-title"></span><span class="place-stars" role="img"></span><span class="mode-hint"></span>';
        b.querySelector('.mode-title').textContent = `${i + 1}. ${tr(o.name)}`; b.querySelector('.mode-hint').textContent = tr(o.hint);
        const s = b.querySelector('.place-stars'); s.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars); s.setAttribute('aria-label', tr`${stars} of 3 stars`);
        return b;
    }));
}
/** Another base: the page again, at this last step. */
function chooseBase(id) {
    if (id === PLACE.bases[BASE].id) return;
    const u = new URL(location.href);
    u.searchParams.set('from', id); u.searchParams.delete('autostart');
    offBackGuard(() => location.replace(u.href));
}
/** The Plot's chapter line: where the story goes on, and ◀ ▶ over the chapters already reached. */
function renderChapter() {
    const box = menu.querySelector('.story-chapter');
    box.hidden = locked || localMode() !== 'plot';
    if (box.hidden) return;
    const { chapter, best, act } = storyStatus(), arc = ARCS[chapter];
    box.querySelector('.chapter-name').textContent = tr`Chapter ${chapter + 1} · ${arc.name}`;
    box.querySelector('.chapter-part').textContent = tr`Part ${arc.part + 1}: ${PARTS[arc.part]}${act > 1 ? tr` · round ${act}` : ''}`;
    const [prev, next] = box.querySelectorAll('button');
    prev.disabled = chapter <= 0; next.disabled = chapter >= best;
}

/** A local mode: Conquest and the Plot are the Freaky mode setting; then on to Start. */
function chooseLocal(id) {
    if (id === 'conquest' || id === 'plot') setSetting('freakyMode', id === 'plot');
    showStep('fly');
}
/** An online mode: the server's room picker for it, carrying this map (a room created there is made on it). */
async function chooseOnline(m) {
    note.textContent = tr('Looking for the server…');
    let url = '';
    try {
        const { resolveServer } = await import('../net/servers.js');
        ({ url } = resolveServer({ mpParam: m.id, protocol: location.protocol, host: location.host, hostname: location.hostname }));
    } catch { /* offline, or the module is missing: no server */ }
    if (!url) { note.textContent = tr('No multiplayer server for this page · open the server\'s own link to fly online'); return; }
    const u = new URL(location.pathname, location.href); // no old query: no ?sp, ?toybox or ?autostart
    u.searchParams.set('mp', m.id);
    if (window.__vpSeed != null) u.searchParams.set('seed', window.__vpSeed);
    offBackGuard(() => location.replace(u.href));
}

/** Another map kind (or another `place` of the Toybox): reload onto it, at this menu, keeping the islands' seed. */
function chooseMap(kind, place = PLACE.id) {
    if (kind === MAP && place === PLACE.id) return;
    const u = new URL(location.href);
    for (const k of ['bedroom', 'toybox', 'from']) u.searchParams.delete(k);
    if (kind === 'toybox') u.searchParams.set('toybox', place);
    u.searchParams.delete('autostart');
    if (window.__vpSeed != null) u.searchParams.set('seed', window.__vpSeed);
    offBackGuard(() => location.replace(u.href));
}

/** Multiplayer: the room has chosen the map and the mode — only the last step, saying which room. */
export function lockStartFlow(summary) {
    locked = true;
    menu.classList.add('start-locked');
    menu.querySelector('.start-summary').textContent = summary;
    menu.querySelector('.story-chapter').hidden = true;
    showStep('fly', { focus: !menu.hidden });
}

menu.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    const { action, value } = b.dataset;
    if (action === 'step') showStep(value);
    else if (action === 'chapter') { chooseChapter(storyStatus().chapter + Number(value)); renderChapter(); }
    else if (action === 'map-kind') chooseMap(value);
    else if (action === 'base') chooseBase(value);
    else if (action === 'place') chooseMap('toybox', value);
    else if (action === 'mode') {
        const m = byId(value);
        if (m?.online) chooseOnline(m); else if (m) chooseLocal(m.id);
    }
});
onLanguage(() => {
    menu.querySelector('.map-kind-hint').textContent = tr(MAP_HINT[MAP]);
    if (MAP === 'toybox') renderPlaces();
    renderModes();
    renderSummary();
});
onSettingChange(key => {
    if (key !== 'freakyMode') return;
    for (const b of menu.querySelectorAll('.mode-card[aria-pressed]')) b.setAttribute('aria-pressed', String(b.dataset.value === localMode()));
    renderSummary();
});

// --- Initial state ---
for (const b of menu.querySelectorAll('[data-action="map-kind"]')) b.setAttribute('aria-pressed', String(b.dataset.value === MAP));
menu.querySelector('.map-kind-hint').textContent = tr(MAP_HINT[MAP]);
if (MAP === 'toybox') renderPlaces();
renderModes(); // the cards exist from the start (their pressed state follows Freaky mode)
renderSummary();
showStep(MAP === 'toybox' && PLACE.bases && params.has('from') ? 'fly' : 'map', { focus: !menu.hidden });
