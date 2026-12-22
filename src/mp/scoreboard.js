/**
 * Full-screen scoreboard: hold Tab (or tap ⊞ next to pause on a phone). Teams side by side in team deathmatch
 * (the score and the limit on top), one list in the other modes; every pilot and bot with kills, deaths, K/D and how
 * they are doing (HP, level for bots, down). Players and bots share one list per team, best first: kills, then fewer
 * deaths, then the name (D-04); a bot's row carries a small grey BOT badge and its tier stars (★ weak … ★★★ ace).
 * Your own row is marked, with your ping in the header. A player's name carries their rank insignia (D-04; bots have none).
 * The mode is the room's current one (modeState.js curMode()): a rotation room's step names the board, and a co-op room's two
 * sides are called by their names (the Wing, the Enemy) with no score pair. A rotation room adds the Cycle section under the
 * board (D-36): a row for every human — zeros for one the server has no row for yet — with kills, deaths, captures, waves and
 * points over the cycle so far (net.cycle, from the server's SCORE), best first; the cycle's number is net.cycleN.
 */
import { localize, tr } from '../core/i18n.js';
import { TEAMS } from '../net/protocol.js';
import { net } from '../net/net.js';
import { botRoster } from './bots.js';
import { state } from '../state.js';
import { menuOpen } from '../game/session.js';
import { matchStatusText } from './match.js';
import { curMode, teamName } from './modeState.js';
import { insigniaCanvas } from '../ui/insignia.js';
import { careerPilot } from '../career/career.js';

const board = document.createElement('div');
board.id = 'scoreboard'; board.hidden = true; board.setAttribute('role', 'dialog'); board.setAttribute('aria-label', tr('Scoreboard'));
document.body.appendChild(board);
let open = false, timer = null;
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const starsOf = new Map(); // bot name → its tier's stars, remembered for a bot between lives
const insignias = new Map(); // rank → data URL
/** A rank's insignia as an image URL (drawn once per rank at 2× for sharp 18-px badges), or '' for no rank (a bot). */
export function insigniaSrc(rank) {
    const r = Number.isInteger(rank) && rank >= 1 && rank <= 20 ? rank : 0;
    if (!r) return '';
    if (!insignias.has(r)) insignias.set(r, insigniaCanvas(r, 36).toDataURL());
    return insignias.get(r);
}
const insigniaTag = rank => { const src = insigniaSrc(rank); return src ? `<img class="mp-ins" src="${src}" alt="${tr`Rank ${rank}`}">` : ''; };

/** Every pilot and bot the room knows: { key, name, team, k, d, note, you, bot, stars, rank } (rank: players only, 0 for bots). */
export function scoreboardRows() {
    const kd = key => ({ k: net.stats?.[key]?.k ?? 0, d: net.stats?.[key]?.d ?? 0 });
    const rows = [], seen = new Set();
    const add = (key, name, team, note, you = false, rank = 0) => { seen.add(key); rows.push({ key, name, team, note, you, bot: key.startsWith('b:'), stars: starsOf.get(key.slice(2)) ?? 0, rank, ...kd(key) }); };
    add(`p${net.id}`, net.name, net.team, state._playerDown ? tr('down') : `${Math.max(0, state.planeHP)} HP`, true, careerPilot().rank);
    for (const peer of net.peers.values()) {
        const last = peer.samples[peer.samples.length - 1];
        add(`p${peer.id}`, peer.name, peer.team, last && !last.alive ? tr('down') : last ? `${last.hp} HP` : '', false, peer.pilot?.rank ?? 0);
    }
    for (const b of botRoster()) {
        if (b.stars) starsOf.set(b.name, b.stars);
        add(`b:${b.name}`, b.team === null ? `☠ ${b.name}` : b.name, b.team, b.down ? tr('down') : tr`LV ${b.lvl} · ${b.hp} HP`);
    }
    for (const [key, s] of Object.entries(net.stats ?? {})) if (key.startsWith('b:') && !seen.has(key)) add(key, key.slice(2), s.team, tr('down')); // bots between lives
    return rows.sort((a, b) => b.k - a.k || a.d - b.d || a.name.localeCompare(b.name));
}

/** Humans of the room by key: you, then every peer — the cycle table has a row for each, zeros where the server has none yet. */
function cycleRows() {
    const table = net.cycle ?? {}, humans = new Map([[`p${net.id}`, { name: net.name, you: true }]]);
    for (const peer of net.peers.values()) humans.set(`p${peer.id}`, { name: peer.name, you: false });
    for (const key of Object.keys(table)) if (!humans.has(key)) humans.set(key, { name: tr('pilot'), you: false }); // a row whose pilot is not here (yet): 'pilot'
    const rows = [...humans].map(([key, h]) => ({ key, ...h, k: 0, d: 0, caps: 0, rets: 0, waves: 0, pts: 0, ...table[key] }));
    return rows.sort((a, b) => b.pts - a.pts || b.k - a.k || a.name.localeCompare(b.name));
}
/** The Cycle section of a rotation room (D-36): everyone's kills, deaths, captures, waves and points over the cycle so far, best first. */
function cycleSection() {
    const mode = curMode();
    const body = cycleRows().map(r => `<tr class="${r.you ? 'sb-you' : ''}"><td>${esc(r.name)}</td><td>${r.k}</td><td>${r.d}</td><td>${r.caps}</td><td>${r.waves}</td><td class="sb-pts">${r.pts}</td></tr>`).join('');
    return `<div class="sb-cycle"><h3>${tr`Cycle ${esc(net.cycleN ?? 1)}`}</h3><div class="sb-head">${tr`Rotation · step ${esc(net.step ?? 1)}/${esc(net.steps ?? 1)}`} · ${esc(tr(mode.label))}</div>
        <table><thead><tr><th>Pilot</th><th>K</th><th>D</th><th>Caps</th><th>Waves</th><th>Pts</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function render() {
    const mode = curMode(), teams = mode.teams, rows = scoreboardRows();
    const table = list => `<table><thead><tr><th>Pilot</th><th>K</th><th>D</th><th>K/D</th><th></th></tr></thead><tbody>${list.map(r =>
        `<tr class="${r.you ? 'sb-you' : ''}"><td>${r.bot ? '' : insigniaTag(r.rank)}${esc(r.name)}${r.bot ? ` <span class="sb-bot">BOT${r.stars ? ` ${'★'.repeat(r.stars)}` : ''}</span>` : ''}</td><td>${r.k}</td><td>${r.d}</td><td>${(r.k / Math.max(1, r.d)).toFixed(1)}</td><td class="sb-note">${esc(r.note)}</td></tr>`).join('')}</tbody></table>`;
    const status = mode.match ? matchStatusText(true) : '';
    const head = `<div class="sb-head">${esc(tr(mode.label ?? 'Multiplayer'))}${net.steps ? tr` · step ${esc(net.step)}/${esc(net.steps)}` : ''} · ${tr`room ${esc(net.room)}`} · ${net.rtt} ms${!teams && status ? ` · ${esc(status)}` : ''}</div>`;
    const scored = mode.match !== 'waves'; // a co-op wave run has no team score: the two sides by name, then the wave
    const score = TEAMS.map((t, i) => `<span style="color:${t.css}">${esc(tr(teamName(i)).toUpperCase())}${scored ? ` ${net.score?.[i] ?? 0}` : ''}</span>`).join(scored ? ' : ' : ' vs ');
    board.innerHTML = (teams
        ? `${head}<div class="sb-score">${score}${status ? ` <span class="sb-limit">${esc(status)}</span>` : ''}</div>
           <div class="sb-teams">${[0, 1].map(t => `<section style="--team:${TEAMS[t].css}"><h3>${esc(tr(teamName(t)))}${t === net.team ? ` ${tr('(yours)')}` : ''}</h3>${table(rows.filter(r => r.team === t))}</section>`).join('')}</div>`
        : `${head}${table(rows)}`) + (net.steps ? cycleSection() : '');
    localize(board);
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
        btn.type = 'button'; btn.className = 'sb-open'; btn.textContent = '⊞'; btn.setAttribute('aria-label', tr('Scoreboard'));
        btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); setScoreboard(!open); });
        bar.prepend(btn);
    }
    board.addEventListener('pointerdown', () => setScoreboard(false));
}
