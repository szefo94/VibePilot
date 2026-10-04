/**
 * Full-screen scoreboard: hold Tab (or tap ⊞ next to pause on a phone). Teams side by side in team deathmatch
 * (the score and the limit on top), one list in the other modes; every pilot and bot with kills, deaths, K/D and how
 * they are doing (HP, level for bots, down). Players and bots share one list per team, best first: kills, then fewer
 * deaths, then the name (D-04); a bot's row carries a small grey BOT badge and its tier stars (★ weak … ★★★ ace).
 * Your own row is marked, with your ping in the header.
 */
import { MODES, TEAMS } from '../net/protocol.js';
import { net } from '../net/net.js';
import { botRoster } from './bots.js';
import { state } from '../state.js';
import { menuOpen } from '../game/session.js';
import { matchStatusText } from './match.js';

const board = document.createElement('div');
board.id = 'scoreboard'; board.hidden = true; board.setAttribute('role', 'dialog'); board.setAttribute('aria-label', 'Scoreboard');
document.body.appendChild(board);
let open = false, timer = null;
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const starsOf = new Map(); // bot name → its tier's stars, remembered for a bot between lives

/** Every pilot and bot the room knows: { key, name, team, k, d, note, you, bot, stars }. */
export function scoreboardRows() {
    const kd = key => ({ k: net.stats?.[key]?.k ?? 0, d: net.stats?.[key]?.d ?? 0 });
    const rows = [], seen = new Set();
    const add = (key, name, team, note, you = false) => { seen.add(key); rows.push({ key, name, team, note, you, bot: key.startsWith('b:'), stars: starsOf.get(key.slice(2)) ?? 0, ...kd(key) }); };
    add(`p${net.id}`, net.name, net.team, state._playerDown ? 'down' : `${Math.max(0, state.planeHP)} HP`, true);
    for (const peer of net.peers.values()) {
        const last = peer.samples[peer.samples.length - 1];
        add(`p${peer.id}`, peer.name, peer.team, last && !last.alive ? 'down' : last ? `${last.hp} HP` : '');
    }
    for (const b of botRoster()) {
        if (b.stars) starsOf.set(b.name, b.stars);
        add(`b:${b.name}`, b.team === null ? `☠ ${b.name}` : b.name, b.team, b.down ? 'down' : `LV ${b.lvl} · ${b.hp} HP`);
    }
    for (const [key, s] of Object.entries(net.stats ?? {})) if (key.startsWith('b:') && !seen.has(key)) add(key, key.slice(2), s.team, 'down'); // bots between lives
    return rows.sort((a, b) => b.k - a.k || a.d - b.d || a.name.localeCompare(b.name));
}

function render() {
    const teams = MODES[net.mode]?.teams, rows = scoreboardRows();
    const table = list => `<table><thead><tr><th>Pilot</th><th>K</th><th>D</th><th>K/D</th><th></th></tr></thead><tbody>${list.map(r =>
        `<tr class="${r.you ? 'sb-you' : ''}"><td>${esc(r.name)}${r.bot ? ` <span class="sb-bot">BOT${r.stars ? ` ${'★'.repeat(r.stars)}` : ''}</span>` : ''}</td><td>${r.k}</td><td>${r.d}</td><td>${(r.k / Math.max(1, r.d)).toFixed(1)}</td><td class="sb-note">${esc(r.note)}</td></tr>`).join('')}</tbody></table>`;
    const status = MODES[net.mode]?.match ? matchStatusText(true) : '';
    const head = `<div class="sb-head">${esc(MODES[net.mode]?.label ?? 'Multiplayer')} · room ${esc(net.room)} · ${net.rtt} ms${!teams && status ? ` · ${esc(status)}` : ''}</div>`;
    board.innerHTML = teams
        ? `${head}<div class="sb-score">${TEAMS.map((t, i) => `<span style="color:${t.css}">${t.name.toUpperCase()} ${net.score?.[i] ?? 0}</span>`).join(' : ')}${status ? ` <span class="sb-limit">${esc(status)}</span>` : ''}</div>
           <div class="sb-teams">${[0, 1].map(t => `<section style="--team:${TEAMS[t].css}"><h3>${TEAMS[t].name}${t === net.team ? ' (yours)' : ''}</h3>${table(rows.filter(r => r.team === t))}</section>`).join('')}</div>`
        : `${head}${table(rows)}`;
}
/** Show or hide the scoreboard (kept fresh while it is open). */
export function setScoreboard(on) {
    if (on === open) return;
    open = on; board.hidden = !on;
    clearInterval(timer);
    if (on) { render(); timer = setInterval(render, 500); }
}

export function startScoreboard() {
    addEventListener('keydown', e => {
        if (e.key !== 'Tab' || menuOpen()) return; // in a menu, Tab moves between its buttons
        e.preventDefault();
        setScoreboard(true);
    });
    addEventListener('keyup', e => { if (e.key === 'Tab') setScoreboard(false); });
    addEventListener('blur', () => setScoreboard(false));
    // Phones: a ⊞ button with the other system buttons (top right) toggles it; a tap on the board closes it
    const bar = document.querySelector('#touch-controls .tc-system, .tc-system');
    if (bar) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'sb-open'; btn.textContent = '⊞'; btn.setAttribute('aria-label', 'Scoreboard');
        btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); setScoreboard(!open); });
        bar.prepend(btn);
    }
    board.addEventListener('pointerdown', () => setScoreboard(false));
}
