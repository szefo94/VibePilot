/**
 * Room picker: the first screen when a multiplayer page is opened without a room (and "Rooms" in the start and
 * pause menus). It lists the server's rooms (GET <server>/rooms, cross-origin from Pages, refreshed every 2 s): the
 * default room of every mode — always there, it starts running when its first pilot joins — and any other room
 * players have opened, each with its players and bots counted separately. A pilot can also open a new room of any
 * mode by name, with its own rules (score limit, time limit or none, pilots per team, max humans — within the server's
 * maximum, the /rooms caps) — joiners see them in the list. Joining reloads the page, on its own path, onto that room (?mp=<mode>&room=<name>, or
 * ?mp=<server>&mode=<mode>&room=<name> when the server came from the link), where net.js connects; a new room's link
 * also carries its rules (sl, tl, ts, mh), which net.js sends in HELLO.rules — the server reads them only when that HELLO
 * creates the room.
 */
import { cleanRoom, MATCH, MODES, ROOM_CAPS, RULE_BOUNDS } from '../net/protocol.js';
import { httpOrigin, net } from '../net/net.js';
import { askName } from './lobby.js';
import { saveCallsign } from './callsigns.js';
import { offBackGuard } from '../game/session.js'; // a room change replaces the page's history entry, never adds one

const REFRESH_MS = 2000;
const TIME_CHOICES = Object.freeze([0, 3, 5, 8, 10, 15, 20, 30]); // minutes; 0: no time limit
const DEFAULT_MINUTES = Math.round(MATCH.timeLimitMs / 60000);
/**
 * The server's maximum per room until its first /rooms answer (then that answer's caps): the server's own constant,
 * ROOM_CAPS, so Phase 2's 02-08 change to it reaches the dialog with no second edit (D-11: one constant).
 */
const FALLBACK_CAPS = ROOM_CAPS;
/** Which Create-room fields each mode uses: TDM and capture the flag all four; PvP score, time and max humans; co-op and skies max humans only. */
const MODE_FIELDS = Object.freeze({ tdm: ['sl', 'tl', 'ts', 'mh'], ctf: ['sl', 'tl', 'ts', 'mh'], pvp: ['sl', 'tl', 'mh'], coop: ['mh'], skies: ['mh'] });
const MODE_HINT = Object.freeze({
    tdm: 'Red vs Blue · bots fill the teams',
    ctf: 'Two flags · bring the enemy flag home · bots fill the teams',
    pvp: 'Everyone for themselves · bases and aces',
    coop: 'Together against the bases and aces',
    skies: 'Just flying together · no enemies',
});

/**
 * Where a room link goes: this page's path (Pages serves the game under /VibePilot/), the same server — kept in the
 * link when it was explicit (?mp=wss://…&mode=…) — that mode and room, the current callsign, straight into the flight.
 */
function roomUrl(mode, room, rules = null) {
    const u = new URL(location.pathname, location.href); // no old query
    if (net.source === 'explicit') { u.searchParams.set('mp', net.url); u.searchParams.set('mode', mode); }
    else u.searchParams.set('mp', mode);
    u.searchParams.set('room', room);
    if (rules) { // a new room's rules (the server clamps them again, and reads them only from the HELLO that creates the room)
        if (Number.isFinite(rules.sl)) u.searchParams.set('sl', rules.sl);
        if (Number.isFinite(rules.tl)) u.searchParams.set('tl', rules.tl);
        if (Number.isFinite(rules.ts)) u.searchParams.set('ts', rules.ts);
        if (Number.isFinite(rules.mh)) u.searchParams.set('mh', rules.mh);
    }
    if (net.name) u.searchParams.set('name', net.name);
    u.searchParams.set('autostart', '');
    return u.href;
}

/** A room row's rules line: TDM '30 kills · 8 min · 5 v 5', PvP '8 min · 30 kills' ('no time limit' for 0); nothing for co-op and skies. */
function rulesLine(r) {
    const x = r.rules;
    if (!x || !MODES[r.mode]?.match) return '';
    const kills = `${x.sl} kill${x.sl === 1 ? '' : 's'}`, time = x.tl > 0 ? `${x.tl} min` : 'no time limit';
    return MODES[r.mode].teams ? `${kills} · ${time} · ${x.ts} v ${x.ts}` : `${time} · ${kills}`;
}

/**
 * Show the picker. `canClose`: the player is already in a room (opened from a menu), so Esc / Back returns to it.
 * Resolves when closed without joining (joining navigates away).
 */
export function openRoomPicker({ canClose = false } = {}) {
    return new Promise(done => {
        const covered = [...document.querySelectorAll('#start-menu, #paused')].filter(el => !el.inert);
        for (const el of covered) { el.inert = true; el.style.visibility = 'hidden'; }

        const dialog = document.createElement('div');
        dialog.id = 'mp-rooms'; dialog.className = 'menu-screen';
        dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'mp-rooms-title');
        dialog.innerHTML = `
            <h2 id="mp-rooms-title">Choose a room</h2>
            <p class="menu-sub mp-pilot">Flying as <b></b> <button type="button" class="mp-rename">Change callsign</button></p>
            <div class="mp-room-list" role="list" aria-live="polite"><p class="mp-room-empty">Loading rooms…</p></div>
            <form class="mp-new-room">
                <label for="mp-new-name">New room</label>
                <input id="mp-new-name" maxlength="24" placeholder="room name" autocomplete="off" spellcheck="false" required>
                <select class="mp-new-mode" aria-label="Game mode">${Object.entries(MODES).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join('')}</select>
                <label class="mp-rule" data-rule="sl">Score limit <input class="mp-new-sl" type="number" inputmode="numeric" min="${RULE_BOUNDS.scoreMin}" max="${RULE_BOUNDS.scoreMax}" step="1" value="${MATCH.scoreLimit}"></label>
                <label class="mp-rule" data-rule="tl">Time limit <select class="mp-new-tl">${TIME_CHOICES.map(m => `<option value="${m}"${m === DEFAULT_MINUTES ? ' selected' : ''}>${m ? `${m} min` : 'No limit'}</option>`).join('')}</select></label>
                <label class="mp-rule" data-rule="ts" title="humans + bot fill">Pilots per team <input class="mp-new-ts" type="number" inputmode="numeric" min="1" step="1"></label>
                <label class="mp-rule" data-rule="mh">Max humans <input class="mp-new-mh" type="number" inputmode="numeric" min="1" step="1"></label>
                <button type="submit">Create &amp; join</button>
                <span class="mp-caps-hint"></span>
            </form>
            <div class="menu-buttons menu-row">${canClose ? '<button type="button" class="mp-back">Back to the flight</button>' : ''}<button type="button" class="mp-sp">Single-player</button></div>
            <div class="menu-hint">A room starts when its first pilot joins · the list refreshes every 2 s${canClose ? ' · Esc goes back' : ''}</div>`;
        const list = dialog.querySelector('.mp-room-list'), pilot = dialog.querySelector('.mp-pilot b');
        const newName = dialog.querySelector('#mp-new-name'), newMode = dialog.querySelector('.mp-new-mode');
        const newSl = dialog.querySelector('.mp-new-sl'), newTl = dialog.querySelector('.mp-new-tl'), newTs = dialog.querySelector('.mp-new-ts'), newMh = dialog.querySelector('.mp-new-mh');
        const capsHint = dialog.querySelector('.mp-caps-hint');
        newMode.value = net.mode;
        pilot.textContent = net.name || 'Pilot';

        // The new room's rules, clamped as the server will (it clamps again) to the caps of the server it is created on
        let caps = FALLBACK_CAPS, capsKey = '';
        /** An input's whole number within lo..hi (empty or junk: its default), written back to the field. */
        const clampField = (input, lo, hi) => {
            const n = Math.round(Number(input.value)), v = input.value.trim() !== '' && Number.isFinite(n) ? n : Number(input.defaultValue);
            input.value = Math.min(hi, Math.max(lo, v));
            return Number(input.value);
        };
        const teamsMode = () => !!MODES[newMode.value]?.teams;
        const maxHumans = () => (teamsMode() ? Math.min(caps.humans, 2 * Number(newTs.value || caps.teamSize)) : caps.humans);
        /** Clamp every field to the caps (and max humans to 2 × pilots per team in TDM). */
        const clampAll = () => {
            newTs.max = caps.teamSize;
            clampField(newTs, 1, caps.teamSize);
            newMh.max = maxHumans();
            clampField(newMh, 1, maxHumans());
            clampField(newSl, RULE_BOUNDS.scoreMin, RULE_BOUNDS.scoreMax);
        };
        /** Show the fields the chosen mode uses (MODE_FIELDS). */
        const showFields = () => {
            const used = MODE_FIELDS[newMode.value] ?? ['mh'];
            for (const el of dialog.querySelectorAll('.mp-rule')) el.hidden = !used.includes(el.dataset.rule);
            clampAll();
        };
        /** The caps of the server's /rooms answer: new maximums become the fields' defaults until the player changes them. */
        const setCaps = c => {
            const next = c && Number.isInteger(c.teamSize) && c.teamSize >= 1 && Number.isInteger(c.humans) && c.humans >= 1 ? { teamSize: c.teamSize, humans: c.humans } : FALLBACK_CAPS;
            const key = `${next.teamSize}/${next.humans}`;
            if (key === capsKey) return;
            const atMax = !capsKey || (Number(newTs.value) === caps.teamSize && Number(newMh.value) === maxHumans());
            caps = next; capsKey = key;
            capsHint.textContent = `Server maximum: ${caps.teamSize} a side · ${caps.humans} humans`;
            newTs.defaultValue = caps.teamSize;
            newMh.defaultValue = caps.humans;
            if (atMax) { newTs.value = caps.teamSize; newMh.value = maxHumans(); }
            clampAll();
        };
        /** The rules the link carries: only the fields this mode uses. */
        const formRules = () => {
            clampAll();
            const all = { sl: Number(newSl.value), tl: Number(newTl.value), ts: Number(newTs.value), mh: Number(newMh.value) };
            return Object.fromEntries((MODE_FIELDS[newMode.value] ?? ['mh']).map(k => [k, all[k]]));
        };
        newMode.addEventListener('change', showFields);
        for (const el of [newSl, newTs, newMh]) el.addEventListener('change', clampAll);
        setCaps(null);
        showFields();

        const row = r => {
            const full = r.players >= r.max, here = canClose && r.mode === net.mode && r.room === net.room;
            const b = document.createElement('button');
            b.type = 'button'; b.className = `mp-room${r.running ? ' running' : ''}${here ? ' here' : ''}`; b.setAttribute('role', 'listitem');
            b.disabled = full || here;
            const players = `${r.players} / ${r.max} player${r.max === 1 ? '' : 's'}`, bots = `${r.bots} bot${r.bots === 1 ? '' : 's'}`;
            b.innerHTML = '<span class="mp-room-title"></span><span class="mp-room-hint"></span><span class="mp-room-rules"></span><span class="mp-room-counts"><span class="mp-room-players"></span><span class="mp-room-bots"></span></span><span class="mp-room-state"></span>';
            b.querySelector('.mp-room-title').textContent = `${r.label} · ${r.room}`;
            b.querySelector('.mp-room-hint').textContent = MODE_HINT[r.mode] ?? '';
            const rules = rulesLine(r);
            b.querySelector('.mp-room-rules').textContent = rules;
            b.querySelector('.mp-room-players').textContent = `👤 ${players}`;
            b.querySelector('.mp-room-bots').textContent = `🤖 ${bots}`;
            b.querySelector('.mp-room-state').textContent = here ? 'you are here' : full ? 'full' : r.running ? 'running · join' : 'empty · starts when you join';
            b.setAttribute('aria-label', `${r.label}, room ${r.room}: ${rules ? `${rules}, ` : ''}${players}, ${bots}, ${r.running ? 'running' : 'empty'}`);
            b.addEventListener('click', () => offBackGuard(() => location.replace(roomUrl(r.mode, r.room))));
            return b;
        };
        let timer = 0, first = true;
        const refresh = async () => {
            try {
                const res = await fetch(`${httpOrigin()}/rooms`, { cache: 'no-store' }); // the WebSocket server's, maybe cross-origin
                const { rooms, caps: serverCaps } = await res.json();
                setCaps(serverCaps);
                const focused = document.activeElement?.closest?.('.mp-room') ? [...list.children].indexOf(document.activeElement) : -1;
                list.replaceChildren(...rooms.map(row));
                if (focused >= 0) list.children[Math.min(focused, list.children.length - 1)]?.focus(); // keep keyboard focus across refreshes
                if (first) { first = false; list.querySelector('.mp-room:not(:disabled)')?.focus(); }
            } catch {
                list.replaceChildren(Object.assign(document.createElement('p'), { className: 'mp-room-empty', textContent: 'Cannot reach the server — retrying…' }));
            }
            timer = setTimeout(refresh, REFRESH_MS);
        };

        const close = () => {
            clearTimeout(timer);
            dialog.remove();
            for (const el of covered) { el.inert = false; el.style.visibility = ''; }
            covered[0]?.querySelector('button')?.focus();
            done();
        };
        dialog.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && canClose) close(); }); // typing must not reach game shortcuts
        dialog.querySelector('.mp-back')?.addEventListener('click', close);
        dialog.querySelector('.mp-sp').addEventListener('click', () => offBackGuard(() => location.replace(new URL(`${location.pathname}?sp`, location.href).href))); // same path; ?sp keeps an MP server's / from redirecting
        dialog.querySelector('.mp-rename').addEventListener('click', async () => {
            const name = await askName({ room: net.room, mode: net.mode, current: net.name });
            if (name) { net.name = name; saveCallsign(name); pilot.textContent = name; }
            dialog.querySelector('.mp-rename').focus();
        });
        dialog.querySelector('.mp-new-room').addEventListener('submit', e => {
            e.preventDefault();
            const room = cleanRoom(newName.value.toLowerCase().replace(/\s+/g, '-'));
            if (room) offBackGuard(() => location.replace(roomUrl(newMode.value, room, formRules())));
            else newName.setCustomValidity('Letters, digits, - and _ only'), newName.reportValidity();
        });
        newName.addEventListener('input', () => newName.setCustomValidity(''));
        document.body.appendChild(dialog);
        refresh();
    });
}

