/**
 * The start menu's three steps: the map, then the mode, then the difficulty and Start.
 *
 *   map   Islands — any seed (ui/mapPicker.js chooses it) — or the Bedroom, the capture-the-flag arena. A different map
 *         is a different page (?seed=, ?bedroom), so choosing one reloads onto it and comes back to this step.
 *   mode  The modes the map has. Local ones fly on this page: Conquest and the Plot (Freaky mode's monster story) on the
 *         islands, Free flight in the Bedroom. Online ones are rooms on the multiplayer server: choosing one opens its
 *         room picker (src/mp/rooms.js) with that mode and this map preselected for a new room. The Plot is never a room
 *         mode: the quest story stays single-player (D-18).
 *   fly   What was chosen, the Plot's chapter (any one reached so far, game/storySave.js), the difficulty, Start.
 * Start (Enter, a gamepad's Start) flies the choices shown from any step. A room page has its map and mode from the room:
 * it opens on the last step with no way back to the others (lockStartFlow) — "Rooms" picks another.
 *
 * No src/mp or src/net import at load: single-player never fetches them. The server check (src/net/servers.js) is
 * imported only when an online mode is chosen.
 */
import { onSettingChange, setSetting, settings } from '../core/settings.js';
import { offBackGuard } from '../game/session.js';
import { ARCS, PARTS } from '../game/questData.js';
import { chooseChapter, storyStatus } from '../game/quests.js';
import { mapName } from './mapPicker.js';

const menu = document.getElementById('start-menu');
const params = new URLSearchParams(location.search);
const ROOM_PAGE = params.has('mp');
/** The page's map: the Bedroom fly-through (?bedroom, src/debug/bedroom.js) or the islands of ?seed. */
const MAP = !ROOM_PAGE && params.has('bedroom') ? 'bedroom' : 'islands';

const MAP_HINT = {
    islands: 'Open sea and island chains · every seed is a different map',
    bedroom: 'A giant\'s bedroom · the capture-the-flag arena',
};
/**
 * Every mode, in the list's order. `maps`: where it can be flown. An online mode's id is its MODES key in
 * src/net/protocol.js (the labels are that table's), `arena` the map's index in MODES.ctf.maps.
 */
const MODES = [
    { id: 'conquest', label: 'Conquest', hint: 'Take the hostile bases one by one', maps: ['islands'] },
    { id: 'plot', label: 'Plot', tag: 'Freaky mode', hint: 'A story in ten chapters · each one ends with a giant boss', maps: ['islands'] },
    { id: 'free', label: 'Free flight', hint: 'No enemies · fly around the room', maps: ['bedroom'] },
    { id: 'tdm', online: true, label: 'Team deathmatch', hint: 'Red vs Blue · bots fill the teams', maps: ['islands'] },
    { id: 'ctf', online: true, label: 'Capture the flag', hint: 'Bring the enemy flag home · bots fill the teams', maps: ['islands', 'bedroom'], arena: { islands: 0, bedroom: 1 } },
    { id: 'coop', online: true, label: 'Co-op', hint: 'Waves of bots · a shared pool · a boss at the end', maps: ['islands'] },
    { id: 'pvp', online: true, label: 'PvP', hint: 'Everyone for themselves · bases and aces', maps: ['islands'] },
    { id: 'skies', online: true, label: 'Shared skies', hint: 'Just flying together · no enemies', maps: ['islands'] },
    { id: 'rotation', online: true, label: 'Rotation', hint: 'TDM → CTF → Co-op, round and round', maps: ['islands'] },
];
const byId = id => MODES.find(m => m.id === id);
/** The local mode this page flies: the Bedroom's free flight, or the islands' Conquest / Plot (Settings → Freaky mode). */
const localMode = () => (MAP === 'bedroom' ? 'free' : settings.freakyMode ? 'plot' : 'conquest');
const mapTitle = () => (MAP === 'bedroom' ? 'Bedroom' : mapName(window.__vpSeed >>> 0));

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
    menu.querySelector('.start-on-map').textContent = `on ${mapTitle()}`;
    const group = (title, modes) => {
        if (!modes.length) return [];
        const head = document.createElement('div');
        head.className = 'mode-group'; head.textContent = title;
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
    b.querySelector('.mode-title').textContent = m.label;
    if (m.tag || m.online) b.querySelector('.mode-title').append(Object.assign(document.createElement('span'), { className: 'mode-tag', textContent: m.tag ?? 'online' }));
    b.querySelector('.mode-hint').textContent = m.hint;
    return b;
}
function renderSummary() {
    if (locked) return; // the room page's own line (lockStartFlow)
    menu.querySelector('.start-summary').textContent = `${mapTitle()} · ${byId(localMode()).label}`;
    renderChapter();
}
/** The Plot's chapter line: where the story goes on, and ◀ ▶ over the chapters already reached. */
function renderChapter() {
    const box = menu.querySelector('.story-chapter');
    box.hidden = locked || localMode() !== 'plot';
    if (box.hidden) return;
    const { chapter, best, act } = storyStatus(), arc = ARCS[chapter];
    box.querySelector('.chapter-name').textContent = `Chapter ${chapter + 1} · ${arc.name}`;
    box.querySelector('.chapter-part').textContent = `Part ${arc.part + 1}: ${PARTS[arc.part]}${act > 1 ? ` · round ${act}` : ''}`;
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
    note.textContent = 'Looking for the server…';
    let url = '';
    try {
        const { resolveServer } = await import('../net/servers.js');
        ({ url } = resolveServer({ mpParam: m.id, protocol: location.protocol, host: location.host, hostname: location.hostname }));
    } catch { /* offline, or the module is missing: no server */ }
    if (!url) { note.textContent = 'No multiplayer server for this page · open the server\'s own link to fly online'; return; }
    const u = new URL(location.pathname, location.href); // no old query: no ?sp, ?bedroom or ?autostart
    u.searchParams.set('mp', m.id);
    if (window.__vpSeed != null) u.searchParams.set('seed', window.__vpSeed);
    if (m.arena) u.searchParams.set('map', m.arena[MAP]);
    offBackGuard(() => location.replace(u.href));
}

/** Another map kind: reload onto it, at this menu, keeping the islands' seed. */
function chooseMap(kind) {
    if (kind === MAP) return;
    const u = new URL(location.href);
    if (kind === 'bedroom') u.searchParams.set('bedroom', ''); else u.searchParams.delete('bedroom');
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
    else if (action === 'mode') {
        const m = byId(value);
        if (m?.online) chooseOnline(m); else if (m) chooseLocal(m.id);
    }
});
onSettingChange(key => {
    if (key !== 'freakyMode') return;
    for (const b of menu.querySelectorAll('.mode-card[aria-pressed]')) b.setAttribute('aria-pressed', String(b.dataset.value === localMode()));
    renderSummary();
});

// --- Initial state ---
for (const b of menu.querySelectorAll('[data-action="map-kind"]')) b.setAttribute('aria-pressed', String(b.dataset.value === MAP));
menu.querySelector('.map-kind-hint').textContent = MAP_HINT[MAP];
renderModes(); // the cards exist from the start (their pressed state follows Freaky mode)
renderSummary();
showStep('map', { focus: !menu.hidden });
