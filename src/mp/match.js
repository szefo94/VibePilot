/**
 * Matches (MODES[mode].match; the server owns the clock and sends MSG.MATCH at every phase change, WELCOME.match on join):
 * a small banner at the top (#match-hud) with the phase and its countdown — WARMUP (nothing scores), the live match
 * (first to N / time left, or most kills in PvP), SUDDEN DEATH — and the results screen (#match-end) when a match ends:
 * the winner or DRAW, why it ended, the score, the best pilots (kills, then fewer deaths, then the name) and a countdown
 * to the next match, which starts by itself. Flying goes on underneath. Every phase change runs the matchPhase hook
 * (phase, message). At a live match end (MSG.MATCH, never the WELCOME copy) the pilot's win / draw bonus goes into the
 * career once per match (careerLink.js commitMatchEnd) and the results itemise the pilot's XP — kills, objectives, medals,
 * the bonus, the total and what it made in the career — list every pilot's total and show the rank after the commit.
 * The combat medals (MATCH-04) each pilot earned (MATCH end medals) show as chips under its row, the pilot's own in the itemised block.
 * A player's row and the rank line carry the rank insignia (D-04): yours from the career, others' from their relayed pilot (no bot has one).
 */
import { MODES, MSG, TEAMS } from '../net/protocol.js';
import { net, onNet } from '../net/net.js';
import { runHooks } from '../game/hooks.js';
import { resetProgression } from '../game/progression.js';
import { showNotification } from '../ui/notifications.js';
import { MEDALS, MP_BONUS, RANKS } from '../career/catalog.js';
import { commitMatchEnd, matchKey } from './careerLink.js';
import { careerPilot } from '../career/career.js';
import { insigniaCanvas } from '../ui/insignia.js';

const hud = document.createElement('div');
hud.id = 'match-hud'; hud.hidden = true; hud.setAttribute('aria-live', 'polite');
const el = document.createElement('div');
el.id = 'match-end'; el.hidden = true; el.setAttribute('role', 'status');
document.body.append(hud, el);
let current = null, endsAt = 0, timer = null, committed = null; // committed: { key, res } — the last end this page committed (matchKey)

const pilotName = key => {
    if (typeof key !== 'string') return 'pilot';
    if (key.startsWith('b:')) return key.slice(2);
    const id = Number(key.slice(1));
    return id === net.id ? net.name : net.peers.get(id)?.name ?? 'pilot';
};
const nameOf = key => (typeof key === 'string' && key.startsWith('b:') ? `${pilotName(key)} · bot` : key === `p${net.id}` ? `${net.name} (you)` : pilotName(key));
const insignias = new Map(); // rank → data URL
/** An insignia <img> for a rank 1..20 (drawn once per rank), or '' (a bot, a pilot who left). */
const insignia = rank => {
    if (!(Number.isInteger(rank) && rank >= 1 && rank <= 20)) return '';
    if (!insignias.has(rank)) insignias.set(rank, insigniaCanvas(rank, 36).toDataURL());
    return `<img class="mp-ins" src="${insignias.get(rank)}" alt="Rank ${rank}">`;
};
/** A player key's rank: yours from the career, a peer's from its pilot; null for a bot or someone no longer here. */
const rankOf = key => {
    if (typeof key !== 'string' || !key.startsWith('p')) return null;
    const id = Number(key.slice(1));
    return id === net.id ? careerPilot().rank : net.peers.get(id)?.pilot?.rank ?? null;
};
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const num = v => (Number.isFinite(+v) ? +v : 0);
const ffa = () => MODES[net.mode]?.match === 'ffa';
/** Whole seconds left in the current phase, or null when it has no limit. */
const secondsLeft = () => (current && Number.isFinite(current.left) ? Math.max(0, Math.ceil((endsAt - performance.now()) / 1000)) : null);
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const REASONS = { score: 'score limit', time: 'time', sudden: 'sudden death' };

/** A pilot's medals from the end message (server text: only catalog ids, whole counts ≥ 1) → [{ name, n }] in catalog order. */
function medalsOf(m, key) {
    const raw = m?.medals && typeof m.medals === 'object' && Array.isArray(m.medals[key]) ? m.medals[key] : [];
    const n = new Map(raw.filter(e => Array.isArray(e) && Number.isInteger(e[1]) && e[1] > 0).map(e => [e[0], e[1]]));
    return MEDALS.filter(md => n.has(md.id)).map(md => ({ name: md.name, n: n.get(md.id) }));
}
/** Medal chips ("Double Kill ×2"), or '' for none. */
const medalChips = list => (list.length ? `<span class="me-medals">${list.map(md => `<i class="me-medal">${esc(md.name)}${md.n > 1 ? ` ×${md.n}` : ''}</i>`).join('')}</span>` : '');

/**
 * The match's state in words, for the HUD banner (full) or the roster chip and the scoreboard (brief: tdm keeps
 * "first to N" in front). Empty without a match.
 */
export function matchStatusText(brief = false) {
    const limit = current?.scoreLimit ?? net.scoreLimit;
    const first = !ffa() && limit ? `first to ${limit}` : '';
    if (!current) return first;
    const s = secondsLeft(), time = s === null ? 'no time limit' : `${clock(s)} left`;
    if (brief) {
        const what = { warmup: `warmup ${s ?? 0} s`, live: time, sudden: 'sudden death', end: 'match over' }[current.phase] ?? '';
        return [first, what].filter(Boolean).join(' · ');
    }
    switch (current.phase) {
        case 'warmup': return `WARMUP — match starts in ${s ?? 0} s · nothing scores`;
        case 'live': return ffa() ? `${time} · most kills wins` : `${first} · ${time}`;
        case 'sudden': return `SUDDEN DEATH — next kill wins${s === null ? '' : ` · ${clock(s)}`}`;
        case 'end': return `MATCH OVER — next match in ${s ?? 0} s`;
    }
    return '';
}

/** The pilot's own XP line, itemised (career: commitMatchEnd's result) with its medals, and the rank after the commit. */
function careerLines(career, draw, medals = []) {
    if (!career) return '';
    const l = career.line, part = (label, v) => `${label} ${num(v) > 0 ? `+${num(v)}` : '—'}`;
    const items = [part('Kills', l.kills), part('Objectives', l.objectives), part('Medals', l.medals), part(draw ? 'Draw bonus' : 'Win bonus', l.win)];
    const r = career.rank, next = r.next === null ? null : RANKS[r.rank]?.name;
    return `<div class="me-xp">${esc(items.join(' · '))} · <b>Total ${num(l.total)}</b> · Career +${num(career.careerXp)} (multiplayer +${Math.round((MP_BONUS - 1) * 100)} %)${medalChips(medals)}</div>
        <div class="me-rank">${insignia(r.rank)}<span class="me-rank-name">${esc(r.name)}</span><span class="me-rank-bar"><i style="width:${Math.round(num(r.progress) * 100)}%"></i></span>
        <span class="me-rank-next">${next ? `${num(r.toNext)} XP to ${esc(next)}` : 'top rank'}</span></div>`;
}

/**
 * Show the end of a match: { winner (tdm 0 | 1 | null, pvp 'p<id>' | null), reason, score, stats, xp, left }; `career`:
 * this pilot's committed line (commitMatchEnd), or null (no line: a late joiner, a WELCOME copy).
 */
export function showMatchEnd(m, career = null) {
    const draw = m.winner === null || m.winner === undefined;
    const pilotWin = !draw && typeof m.winner === 'string';
    const team = !draw && !pilotWin ? TEAMS[m.winner === 1 ? 1 : 0] : null; // never TEAMS[null]: a draw has no team
    const stats = m.stats && typeof m.stats === 'object' ? m.stats : {}, xp = m.xp && typeof m.xp === 'object' ? m.xp : {};
    const best = Object.entries(stats).map(([key, s]) => ({ key, name: nameOf(key), k: num(s?.k), d: num(s?.d), team: s?.team }))
        .sort((a, b) => b.k - a.k || a.d - b.d || a.name.localeCompare(b.name)).slice(0, 5);
    const yours = draw ? 'DRAW' : pilotWin ? (m.winner === `p${net.id}` ? 'YOU WIN' : '')
        : net.team === 0 || net.team === 1 ? (net.team === m.winner ? 'YOUR TEAM WINS' : 'YOUR TEAM LOST') : '';
    const headline = draw ? 'DRAW' : pilotWin ? `${pilotName(m.winner).toUpperCase()} WINS` : `${team.name.toUpperCase()} WINS`;
    const reason = m.reason === 'draw' ? (pilotWin || ffa() ? 'time — tied on kills' : 'sudden death timed out') : REASONS[m.reason] ?? '';
    const top = best[0]?.k ?? 0;
    const score = ffa() || pilotWin ? `<span>${top} kill${top === 1 ? '' : 's'}</span>`
        : TEAMS.map((t, i) => `<span style="color:${t.css}">${num(m.score?.[i])}</span>`).join(' : ');
    el.style.setProperty('--team', team ? team.css : draw ? '#cfd8dc' : '#ffd24d');
    el.innerHTML = `<div class="me-kicker">MATCH OVER${yours ? ` · ${yours}` : ''}</div>
        <div class="me-winner">${esc(headline)}</div>
        ${reason ? `<div class="me-reason">${esc(reason)}</div>` : ''}
        <div class="me-score">${score}</div>
        ${careerLines(career, draw, medalsOf(m, `p${net.id}`))}
        <ol class="me-best">${best.map(r => `<li><span style="color:${TEAMS[r.team]?.css ?? '#fff'}">${insignia(rankOf(r.key))}${esc(r.name)}</span><span>${r.k}K / ${r.d}D${xp[r.key] ? ` · ${num(xp[r.key].total)} XP` : ''}</span>${medalChips(medalsOf(m, r.key))}</li>`).join('')}</ol>
        <div class="me-next">Next match in <b></b> s</div>`;
    el.hidden = false;
    tick();
}
/** The results are over (or there are none to show). */
export function hideMatchEnd() { el.hidden = true; }

/** Countdowns: the HUD banner and the results screen. */
function tick() {
    if (!current) return;
    if (!hud.hidden) hud.textContent = matchStatusText();
    const b = !el.hidden && el.querySelector('.me-next b');
    if (b) b.textContent = secondsLeft() ?? 0;
}

/**
 * A MATCH message (also WELCOME.match, `welcome`): { phase, left, scoreLimit, timeLimitMs, id } and, at 'end', the result
 * and the XP. Shows the phase and runs the matchPhase hook when the phase changes; a live 'end' commits the career once.
 */
export function handleMatch(m, welcome = false) {
    if (!m || typeof m !== 'object' || !['warmup', 'live', 'sudden', 'end'].includes(m.phase)) return;
    const changed = current?.phase !== m.phase;
    current = { ...m, left: Number.isFinite(m.left) ? m.left : null };
    endsAt = performance.now() + (current.left ?? 0);
    if (Number.isFinite(m.scoreLimit)) net.scoreLimit = m.scoreLimit;
    if (Number.isFinite(m.timeLimitMs)) net.timeLimitMs = m.timeLimitMs;
    hud.dataset.phase = m.phase;
    if (m.phase === 'end') {
        hud.hidden = true;
        const res = welcome ? null : commitMatchEnd(current), key = matchKey(current);
        if (res) committed = { key, res };
        showMatchEnd(current, committed && key !== null && committed.key === key ? committed.res : null);
    }
    else { hideMatchEnd(); hud.hidden = false; }
    tick();
    if (!changed) return;
    if (m.phase === 'live') resetProgression(); // a fresh match: everyone starts at level 1, as the server's bots do (Pitfall 5)
    if (m.phase === 'live') showNotification(ffa() ? 'Match started — most kills wins' : `Match started — first to ${net.scoreLimit}`, true, { local: true });
    else if (m.phase === 'sudden') showNotification('SUDDEN DEATH — next kill wins', true, { local: true });
    runHooks('matchPhase', m.phase, current);
}

export function startMatches() {
    onNet('online', w => {
        net.scoreLimit = w.scoreLimit ?? null; net.timeLimitMs = w.timeLimitMs ?? null;
        if (w.match) handleMatch(w.match, true);
        else { current = null; hud.hidden = true; hideMatchEnd(); }
    });
    onNet(MSG.MATCH, m => handleMatch(m));
    clearInterval(timer);
    timer = setInterval(tick, 250);
}
