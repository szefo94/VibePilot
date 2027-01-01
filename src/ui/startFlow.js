/**
 * The start menu: everything on one screen.
 *
 *   tabs    Islands — any seed (ui/mapPicker.js chooses it) — or the Toybox, small places with a mission each (src/toybox).
 *   list    What can be flown there. Islands: Conquest and the Plot (Freaky mode's monster story) on this page, and the online
 *           modes, which are rooms on the multiplayer server: Start opens the room picker (src/mp/rooms.js) with that mode
 *           and this map preselected. The Plot is never a room mode: the quest story stays single-player (D-18). Toybox: its
 *           story (toybox/story, ?story), a road through all the places, and the places.
 *   brief   What is chosen: what it is, the goal, against whom, in what, the best result, and its own choices (a story's
 *           chapter, any one reached so far; the camp a raid begins at, ?from=; the difficulty; how the bosses fight), then Start.
 *
 * The brief shows the entry under the mouse or the focus, and otherwise the chosen one. A click or a tap chooses, another one on
 * the same entry flies; Enter and a gamepad's confirm fly at once, for the focus has shown the brief already. Start (also
 * Enter anywhere, a gamepad's Start) flies what the brief shows. Another place is another page (?toybox=): it is loaded only
 * then, straight into the flight (?autostart). Nothing of a game is there behind the menu: it is fetched and its world built on Start (game/worldLoad.js).
 * The tab and the place last used are where a page without a map of its own in the address opens.
 *
 * A room page has its map and mode from the room: only Start and the room's line (lockStartFlow); "Rooms" picks another.
 *
 * No src/mp or src/net import at load: single-player never fetches them. The server check (src/net/servers.js) is
 * imported only when an online mode is flown.
 */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange, savedSetting, setSetting, settings } from '../core/settings.js';
import { storageGet, storageSet } from '../core/storage.js';
import { onHook } from '../game/hooks.js';
import { offBackGuard, setStartMenu, startGame } from '../game/session.js';
import { canBeHard, flight, hardMode, held } from '../game/hardmode.js';
import { kids } from '../game/kids.js';
import { BRIEFS, byLevel, levelOf } from '../toybox/briefs.js';
import { PLACES, baseOf, bestOf, placeOf, planOf, resultId, totalStars } from '../toybox/catalog.js';
import { MAIN, PARTS as TALE_PARTS, PIECES, ROUTE } from '../toybox/story/route.js';
import { go, guestsOf, pieces, reached, saga } from '../toybox/story/save.js';
import { ARCS, PARTS } from '../game/questData.js';
import { islandBest } from '../game/islandBests.js';
import { loadStory, pickChapter } from '../game/storySave.js';
import { state } from '../state.js';
import { craftIcon, craftName } from './craftIcons.js';

const menu = document.getElementById('start-menu'), $ = sel => menu.querySelector(sel);
const params = new URLSearchParams(location.search);
const ROOM_PAGE = params.has('mp');
/** The page's map: the developer's empty Bedroom (?bedroom, src/debug/bedroom.js), a Toybox place (?toybox=, src/toybox) or the islands of ?seed. */
const MAP = ROOM_PAGE ? 'islands' : params.has('bedroom') ? 'bedroom' : params.has('toybox') ? 'toybox' : 'islands'; // (src/main.js picks in this order)
const PLACE = placeOf(params.get('toybox')), BASE = MAP === 'toybox' ? baseOf(PLACE, params.get('from')) : 0, TALE = MAP === 'toybox' && params.has('story');
/** Where the flight will begin, by place: the number of one of its `bases`; without an entry the first. */
const begin = { [PLACE.id]: BASE }, beginAt = p => begin[p.id] ?? 0;
/** The chapter of the Toybox's story that Start flies. */
let turned = TALE ? PLACE.id : saga().at;
/** Does the flight of that place go to its hardmode record? */
const hardAt = p => hardMode() && canBeHard(p.id);
/** Is this entry of the Toybox what the page has loaded? Not if its mission has been drawn for the other mode. */
const onPage = e => (flight.hard === null || flight.hard === hardAt(PLACE)) && (e.id === 'tale' ? TALE && turned === PLACE.id : MAP === 'toybox' && !TALE && e.id === PLACE.id && beginAt(PLACE) === BASE);

const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const HINT = {
    islands: () => tr('Open sea and island chains · every seed is a different map'),
    bedroom: () => tr('The empty Bedroom · a developer page'),
    toybox: () => tr`A mission of a few minutes in each place · tasks and bosses change from flight to flight · ★ ${totalStars()} / ${PLACES.length * 3}`,
};
/** The best on this map in that mode, and on all maps. */
const islandsBest = id => () => {
    const here = islandBest(window.__vpSeed, id), all = state._highScore;
    return here ? tr`${here} points on this map · ${Math.max(here, all)} on all maps` : all ? tr`None on this map yet · ${all} on all maps` : null;
};
/**
 * What the list holds. An entry: { id, name, hint, about, foe, goal(): its text, rides: ids of ui/craftIcons.js } and, where it has them, icon,
 * stars(), top(): the best flight, for the card's corner, best(): the best result as a text, null before the first (no best(): no such line), tag, online, difficulty: it can be
 * chosen. An online mode's id is its MODES key in src/net/protocol.js (the names are that table's).
 */
const mode = (id, name, hint, about, goal, foe, more) => ({ id, name, hint, about, foe, goal: () => tr(goal), rides: ['jet'], ...more });
const online = (...entry) => mode(...entry, { online: true });
const ENTRIES = {
    islands: [
        mode('conquest', 'Conquest', 'Take the hostile bases one by one', 'War over a chain of islands: hunt the bases down one after another, with enemy fighters and aces in the air.', 'Conquer every hostile base on the map', 'Bases with flak, fighters and enemy aces', { best: islandsBest('conquest'), difficulty: true }),
        mode('plot', 'Plot', 'A story in ten chapters · each one ends with a giant boss', 'The islands with a story: characters, quests and a giant monster at the end of every chapter.', 'Play through ten chapters, quest by quest', 'Enemy bases and fighters, then a giant boss', { best: islandsBest('plot'), difficulty: true, tag: 'Freaky mode' }),
        online('tdm', 'Team deathmatch', 'Red vs Blue · bots fill the teams', 'Two teams over the islands. Bots take the empty seats, so there is always a full match.', 'Shoot down more than the other team', 'The other team: players and bots'),
        online('ctf', 'Capture the flag', 'Bring the enemy flag home · bots fill the teams', 'Fetch the flag from the enemy base and bring it home before they get yours.', 'Bring the enemy flag home more often than they do', 'The other team: players and bots'),
        online('coop', 'Co-op', 'Waves of bots · a shared pool · a boss at the end', 'All players on one side, against wave after wave, with one pool of lives for everybody.', 'Survive the waves and beat the boss', 'Waves of bots and a boss'),
        online('pvp', 'PvP', 'Everyone for themselves · bases and aces', 'No teams and no friends, only bases, aces and whoever flies past.', 'Score more than anybody else', 'Everybody'),
        online('skies', 'Shared skies', 'Just flying together · no enemies', 'A quiet sky to fly in together, talk and try things out.', 'None: just fly', 'Nobody'),
        online('rotation', 'Rotation', 'TDM → CTF → Co-op, round and round', 'Three modes in turn, for a longer evening with friends.', 'Win team deathmatch, capture the flag and co-op in turn', 'The other team, and bots in co-op'),
    ],
    bedroom: [mode('free', 'Free flight', 'No enemies · fly around the room', 'The empty Bedroom · a developer page', 'None: just fly', 'Nobody')],
    toybox: [{
        id: 'tale', icon: '🎼', name: 'Story', tag: 'The Broken Lullaby', hint: 'One story through all the places · every way on is hidden', rides: ['jet', 'tank', 'heli', 'sub'],
        about: 'Grandpa\'s music box breaks off in the middle of the lullaby, and no toy can sleep. One story through all the places, and every way on is hidden.', foe: 'Overtired toys, and a lady on one leg',
        goal: () => tr('Find the pieces of the music box'), best: () => (saga().done.length ? tr`${pieces().length} of ${Object.keys(PIECES).length} pieces of the music box` : null),
    }, ...PLACES.map(p => ({ // (a place without a brief of its own has its hint)
        rides: [], about: p.hint, ...BRIEFS[p.id], id: p.id, icon: p.icon, name: p.name, hint: p.hint, place: p,
        goal: () => (onPage(p) ? planOf(p) : p.steps).map(step => tr(step)).join(' → '),
        hard: () => hardAt(p), stars: () => bestOf(resultId(p, 0, hardAt(p)))?.stars ?? 0, top: () => bestOf(resultId(p, 0, hardAt(p))),
        best() { const b = bestOf(resultId(p, beginAt(p), hardAt(p))); return b && tr`${b.points} points · ${clock(b.seconds)} · toys ${b.toys}/3`; },
    }))],
};
const localMode = () => (settings.freakyMode ? 'plot' : 'conquest');

// --- What was used last ---
const LAST = 'vibepilot_menu';
function last() { try { return JSON.parse(storageGet(LAST) ?? 'null') ?? {}; } catch { return {}; } }
const remember = more => storageSet(LAST, JSON.stringify({ ...last(), ...more }));

let kind = MAP, locked = false, loading = false, hovered = null, focused = null;
const picked = { islands: localMode(), bedroom: 'free', toybox: TALE || (MAP !== 'toybox' && last().place === 'tale') ? 'tale' : MAP === 'toybox' ? PLACE.id : placeOf(last().place).id };
const list = $('.entry-list'), note = $('.mode-note'), startButton = $('[data-action="start"]');
const entryOf = id => ENTRIES[kind].find(e => e.id === id);
/** The entry the brief shows, which is the one Start flies. */
const shown = () => entryOf(hovered) ?? entryOf(focused) ?? entryOf(picked[kind]);
const cardOf = id => list.querySelector(`[data-value="${id}"]`);

// --- The list ---
function setStars(el, stars) {
    el.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    el.setAttribute('aria-label', tr`${stars} of 3 stars`);
}
function card(e) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = e.icon ? 'place-card' : `mode-card${e.online ? ' online' : ''}`;
    b.dataset.action = 'entry'; b.dataset.value = e.id; b.classList.toggle('hard', !!e.hard?.());
    b.innerHTML = e.icon ? `<span class="place-icon" aria-hidden="true">${e.icon}</span><span class="place-rides">${e.rides.map(craftIcon).join('')}</span><span class="mode-title"></span><span class="place-stars" role="img"></span>` : '<span class="mode-title"></span><span class="mode-hint"></span>';
    b.querySelector('.mode-title').textContent = tr(e.name);
    if (e.stars) setStars(b.querySelector('.place-stars'), e.stars()); else b.querySelector('.place-stars')?.remove();
    const top = e.top?.();
    if (top) {
        const el = Object.assign(document.createElement('span'), { className: 'place-best', title: tr`Best: ${top.points} points · ${clock(top.seconds)}` });
        el.append(Object.assign(document.createElement('b'), { textContent: top.points }), clock(top.seconds)); b.append(el);
    }
    if (!e.icon) b.querySelector('.mode-hint').textContent = tr(e.hint);
    if ((e.tag && !e.icon) || e.online) b.querySelector('.mode-title').append(Object.assign(document.createElement('span'), { className: 'mode-tag', textContent: tr(e.tag ?? 'online') }));
    return b;
}
function renderList() {
    for (const b of menu.querySelectorAll('[data-action="map-kind"]')) b.setAttribute('aria-pressed', String(b.dataset.value === kind));
    menu.dataset.map = kind;
    $('.map-kind-hint').textContent = HINT[kind]();
    const group = (title, entries) => (entries.length ? [Object.assign(document.createElement('div'), { className: 'mode-group', textContent: tr(title) }), ...entries.map(card)] : []);
    const all = ENTRIES[kind], tale = all[0], level = n => byLevel().filter(p => levelOf(p.id) === n).map(p => entryOf(p.id));
    list.replaceChildren(...(kind === 'toybox' ? (kids() ? [...group('Start here', level(1)), ...group('A bit harder', [...level(2), tale]), ...group('For older ones', level(3))] : all.map(card)) : [...group('Solo', all.filter(e => !e.online)), ...group('Online room', all.filter(e => e.online))]));
    renderPick();
}
function renderPick() {
    for (const b of list.querySelectorAll('[data-action="entry"]')) b.setAttribute('aria-pressed', String(b.dataset.value === picked[kind]));
    renderBrief();
}

// --- The brief ---
function renderBrief() {
    if (locked) return;
    const e = shown(), stars = $('.start-brief .place-stars');
    menu.dataset.ride = e.rides[0] ?? 'jet'; // the Hangar opens at it (ui/hangar.js)
    $('.brief-icon').textContent = e.icon ?? '';
    $('.brief-name').textContent = e.id === 'tale' ? tr(e.tag) : tr(e.name);
    stars.hidden = !e.stars;
    if (e.stars) setStars(stars, e.stars());
    $('.brief-about').textContent = tr(e.about);
    const rides = Object.assign(document.createElement('span'), { className: 'brief-rides', innerHTML: e.rides.map(craftIcon).map(svg => `<span>${svg}<b></b></span>`).join('') });
    rides.querySelectorAll('b').forEach((el, i) => { el.textContent = tr(craftName(e.rides[i])); });
    const few = kids() && e.place, hard = e.place && ['●○○', '●●○', '●●●'][levelOf(e.place.id) - 1]; // (a child gets the one sentence above, and the rest in the flight)
    const facts = [['Goal', !few && e.goal()], ['Against', !few && e.foe && tr(e.foe)], ['Difficulty', hard && `${hard} ${tr(['easy', 'medium', 'hard'][levelOf(e.place.id) - 1])}`], ['You are in', e.rides.length && rides], ['Best', e.best && (e.best() ?? tr('Not flown yet'))]].filter(([, what]) => what);
    $('.brief-facts').replaceChildren(...facts.flatMap(([label, what]) => {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = tr(label); dd.append(what);
        return [dt, dd];
    }));
    $('.difficulty-toggle').hidden = !e.difficulty;
    renderBases(e.place); renderBossMode(e);
    startButton.textContent = tr(loading ? 'Loading…' : e.online ? 'Rooms ▶' : 'Start');
    renderChapter(e);
}
const HELD = { kids: 'Hardmode is off while the game is set for kids.', copilot: 'In hardmode you steer by yourself: switch the co-pilot off first.' };
/** How the bosses fight: where there is one, and whether he knows hardmode. */
function renderBossMode(e) {
    const box = $('.boss-mode'), can = !e.place || canBeHard(e.place.id), why = held(), hard = savedSetting('bossMode') === 'hard';
    box.hidden = !(e.place || e.id === 'tale' || e.id === 'plot'); if (box.hidden) return;
    for (const b of box.querySelectorAll('button')) { const its = b.dataset.value === 'hard'; b.disabled = its && !can; b.setAttribute('aria-pressed', String(its === (hard && can && !why))); }
    box.querySelector('.boss-mode-note').textContent = tr(!can ? 'No hardmode here: there is no duel on this mission.' : hard && why ? HELD[why] : hard ? 'Bosses announce every blow. Dodge on the flash, crack the guard with quick shots, break it with a heavy hit, then strike.' : 'Easier fights, without the duel.');
}
/** Where to begin, in a place with bases: each with the stars earned from there. */
function renderBases(place) {
    const box = $('.base-choice'), bases = place?.bases;
    box.hidden = !bases;
    if (!bases) return;
    box.querySelector('.menu-sub').textContent = tr('Where do you begin?');
    const had = box.contains(document.activeElement) && document.activeElement.dataset.value;
    box.querySelector('.mode-list').replaceChildren(...bases.map((o, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'mode-card'; b.dataset.action = 'base'; b.dataset.value = o.id;
        b.setAttribute('aria-pressed', String(i === beginAt(place)));
        b.innerHTML = '<span class="mode-title"></span><span class="place-stars" role="img"></span><span class="mode-hint"></span>';
        b.querySelector('.mode-title').textContent = tr(o.name); b.querySelector('.mode-hint').textContent = tr(o.hint);
        setStars(b.querySelector('.place-stars'), bestOf(resultId(place, i, hardAt(place)))?.stars ?? 0);
        return b;
    }));
    if (had) box.querySelector(`[data-value="${had}"]`).focus({ preventScroll: true });
}
/** A story's chapter line, of the Plot or the Toybox's: where it goes on, and ◀ ▶ over the chapters already reached. */
function renderChapter(e = shown()) {
    const box = $('.story-chapter');
    box.hidden = !['plot', 'tale'].includes(e.id);
    if (box.hidden) return;
    if (e.id === 'tale') { renderTale(box); return; }
    const { chapter, best, act } = loadStory(), arc = ARCS[chapter];
    box.querySelector('.chapter-name').textContent = tr`Chapter ${chapter + 1} · ${arc.name}`;
    box.querySelector('.chapter-part').textContent = tr`Part ${arc.part + 1}: ${PARTS[arc.part]}${act > 1 ? tr` · round ${act}` : ''}`;
    const [prev, next] = box.querySelectorAll('button');
    prev.disabled = chapter <= 0; next.disabled = chapter >= best;
}

function renderTale(box) {
    const open = reached(), at = open.indexOf(turned), { title, part, side } = ROUTE[turned], guests = guestsOf().length;
    box.querySelector('.chapter-name').textContent = tr`${side ? tr('Aside') : tr`Chapter ${MAIN.indexOf(turned) + 1}`} · ${title}`;
    box.querySelector('.chapter-part').textContent = tr`Part ${part + 1}: ${TALE_PARTS[part]}${guests ? tr` · guests for supper: ${guests} of 11` : ''}`;
    const [prev, next] = box.querySelectorAll('button');
    prev.disabled = at <= 0; next.disabled = at >= open.length - 1;
}
function leaf(by) {
    if (shown().id !== 'tale') { pickChapter(loadStory().chapter + by); renderChapter(); return; }
    const open = reached(); pick('tale');
    turned = open[Math.max(0, Math.min(open.length - 1, open.indexOf(turned) + by))];
    renderBrief();
}

// --- Choosing and flying ---
function pick(id) {
    picked[kind] = id; note.textContent = '';
    if (id === 'conquest' || id === 'plot') setSetting('freakyMode', id === 'plot'); // the two are one setting
    if (kind === 'toybox') remember({ map: 'toybox', place: id });
    renderPick();
}
function showMap(value) {
    if (value === kind) return;
    remember({ map: value });
    if (value === 'islands' && MAP !== 'islands') { leaveFor(value); return; }
    kind = value; hovered = focused = null; note.textContent = '';
    renderList();
    revealPick();
}
const revealPick = () => { if (!menu.hidden) cardOf(picked[kind])?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
/** Another page: the islands at this menu, or a Toybox `place` in the air, `story`: as a chapter of the story. The islands' seed is kept. */
function leaveFor(map, place = null, story = false) {
    const u = new URL(location.href);
    for (const k of ['bedroom', 'toybox', 'draw', 'from', 'story', 'via', 'autostart']) u.searchParams.delete(k);
    if (window.__vpSeed != null) u.searchParams.set('seed', window.__vpSeed);
    const base = place && !story ? beginAt(placeOf(place)) : 0;
    if (base) u.searchParams.set('from', placeOf(place).bases[base].id);
    if (place) { u.searchParams.set('toybox', place); if (story) u.searchParams.set('story', ''); u.searchParams.delete('seed'); u.searchParams.set('autostart', ''); } // (a page with a seed draws nothing anew: toybox/index.js)
    startButton.textContent = tr('Loading…');
    offBackGuard(() => location.replace(u.href));
}
/** An online mode: the server's room picker for it, carrying this map (a room created there is made on it). */
async function openRooms(e) {
    if (navigator.onLine === false) { note.textContent = tr('Online rooms need a network. The solo missions work without one.'); return; }
    note.textContent = tr('Looking for the server…');
    let url = '';
    try {
        const { resolveServer } = await import('../net/servers.js');
        ({ url } = resolveServer({ mpParam: e.id, protocol: location.protocol, host: location.host, hostname: location.hostname }));
    } catch { /* offline, or the module is missing: no server */ }
    if (!url) { note.textContent = tr('No multiplayer server for this page · open the server\'s own link to fly online'); return; }
    const u = new URL(location.pathname, location.href); // no old query: no ?sp, ?toybox or ?autostart
    u.searchParams.set('mp', e.id);
    if (window.__vpSeed != null) u.searchParams.set('seed', window.__vpSeed);
    offBackGuard(() => location.replace(u.href));
}
/** Start was given (game/session.js startGame): false flies on this page. */
function launch(asked) {
    if (locked) return false;
    const e = shown();
    pick(e.id);
    if (e.online) { openRooms(e); return true; }
    if (kind !== 'toybox') { remember({ map: 'islands' }); return false; }
    const story = e.id === 'tale', fly = () => leaveFor('toybox', story ? turned : e.id, story);
    if (story) go(turned);
    if (onPage(e)) return false;
    if (asked) asked.then(fly); // the phone is asking about its motion sensors: not from under that
    else fly();
    return true;
}

/** Multiplayer: the room has chosen the map and the mode — only Start, and a line saying which room. */
export function lockStartFlow(summary) {
    locked = true;
    menu.classList.add('start-locked');
    $('.start-summary').textContent = summary; $('.start-summary').hidden = false;
    $('.story-chapter').hidden = $('.base-choice').hidden = $('.boss-mode').hidden = true; $('.difficulty-toggle').hidden = false;
    startButton.textContent = tr('Start');
    if (!menu.hidden) startButton.focus({ preventScroll: true });
}

menu.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled || loading) return; // (Start was given: what was chosen is on its way)
    const { action, value } = b.dataset;
    if (action === 'chapter') leaf(Number(value));
    else if (action === 'map-kind') showMap(value);
    else if (action === 'boss-mode') { pick(shown().id); setSetting('bossMode', value); }
    else if (action === 'base') { const e = shown(); pick(e.id); begin[e.id] = baseOf(e.place, value); renderBrief(); }
    else if (action === 'entry') { if (!e.detail || picked[kind] === value) { hovered = value; startGame(); } else pick(value); } // (no detail: a key or a gamepad)
});

onSettingChange(key => { if (['kids', 'bossMode', 'copilot'].includes(key) && !locked) renderList(); });

// --- Looking: the mouse over an entry, the focus on it ---
const entryAt = target => target.closest?.('[data-action="entry"]')?.dataset.value ?? null;
function look(next) {
    const before = shown();
    next();
    if (shown() !== before) renderBrief();
}
list.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') look(() => { hovered = entryAt(e.target); }); });
list.addEventListener('pointerleave', () => look(() => { hovered = null; }));
list.addEventListener('focusin', e => look(() => { focused = entryAt(e.target); }));
list.addEventListener('focusout', () => look(() => { focused = null; }));

/** An arrow key or the D-pad: about the grid by where things are; right of it is Start, above it the tabs. False: nothing to do here. */
function arrows(el, key) {
    if (locked || !el) return false;
    const to = target => { if (!target) return false; hovered = null; target.focus(); return true; }, tab = el.closest('.start-tabs'), side = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    if (tab) return side ? to(tab.children[[...tab.children].indexOf(el) + side]) : key === 'ArrowDown' && kind === 'toybox' && to(cardOf(picked[kind]));
    if (el === startButton) return key === 'ArrowLeft' && to(cardOf(picked[kind]));
    if (!entryAt(el)) return false;
    const a = el.getBoundingClientRect(), down = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
    let best = null, least = Infinity;
    for (const c of list.querySelectorAll('[data-action="entry"]')) {
        const r = c.getBoundingClientRect(), dx = (r.left + r.right - a.left - a.right) / 2, dy = (r.top + r.bottom - a.top - a.bottom) / 2;
        const ahead = side ? dx * side : dy * down, aside = Math.abs(side ? dy : dx);
        if (ahead < 5 || (side && aside > a.height / 2)) continue;
        const far = ahead * (down ? 4 : 1) + aside; // up and down: the next row first, then the nearest in it
        if (far < least) { least = far; best = c; }
    }
    if (best) return to(best);
    if (side === 1) { pick(entryAt(el)); return to(startButton); }
    if (down === 1) return to($('.start-common button:not(:disabled)'));
    if (down === -1 && kind === 'toybox') return to($('.start-tabs [aria-pressed="true"]'));
    return side === -1;
}
menu.addEventListener('keydown', e => { if (/^Arrow/.test(e.key) && arrows(e.target, e.key)) { e.preventDefault(); e.stopPropagation(); } });

onLanguage(() => { if (!locked) renderList(); });
onSettingChange(key => {
    if (key !== 'freakyMode' || !['conquest', 'plot'].includes(picked.islands)) return;
    picked.islands = localMode();
    if (kind === 'islands') renderPick();
});
onHook('gameReady', renderBrief); // what the mission has drawn is known by now (setPlan)

// --- Initial state ---
setStartMenu({
    launch, arrows,
    loading() { loading = true; note.textContent = ''; startButton.textContent = tr('Loading…'); },
    failed() { loading = false; note.textContent = tr('A part of the game did not arrive. Check the network and press Start again.'); renderBrief(); },
});
if (MAP === 'toybox') remember({ map: 'toybox', place: TALE ? 'tale' : PLACE.id });
else if (MAP === 'islands' && !ROOM_PAGE && !params.has('seed') && last().map === 'toybox') kind = 'toybox';
renderList();
if (!menu.hidden) { startButton.focus({ preventScroll: true }); revealPick(); }
