/**
 * Matches (MODES[mode].match; the server owns the clock and sends MSG.MATCH at every phase change, WELCOME.match on join):
 * a small banner at the top (#match-hud) with the phase and its countdown — WARMUP (nothing scores), the live match
 * (first to N / time left, or most kills in PvP), SUDDEN DEATH — and the results screen (#match-end) when a match ends:
 * the winner or DRAW, why it ended, the score, every human pilot present and the best pilots by kills, then a countdown
 * to the next match, which starts by itself. Flying goes on underneath. Every phase change runs the matchPhase hook
 * (phase, message). At a live match end (MSG.MATCH, never the WELCOME copy) the pilot's win / draw bonus goes into the
 * career once per match (careerLink.js commitMatchEnd) and the results itemise the pilot's XP — kills, objectives, medals,
 * the bonus, the total and what it made in the career — and show the rank after the commit.
 * The pilots list (D-03, D-12) has a row for every human still in the room at the end (every 'p<id>' key of the end's xp
 * and medals, also one with only objective XP and no stats row): K/D, XP total and the combat medals (MATCH-04) as chips.
 * Bots appear only in the compact best-by-kills list (top 5: kills, then fewer deaths, then the name; humans too, K/D only).
 * A player's row and the rank line carry the rank insignia (D-04): yours from the career, others' from their relayed pilot (no bot has one).
 * Player text (names, the PvP winner) reaches the DOM only through textContent; medal names come only from the catalog.
 * A co-op wave run (match 'waves') has no score to reach: the banner speaks of the run (the wave it is on is waveHud.js's own
 * line; this one shows the warmup, and the clock where the room has a time limit), and its end — a MATCH end of kind 'run' —
 * is drawn by waveHud.js renderRunEnd in the same panel: the grade, the run's numbers, the wing. The mode is read through
 * modeState.js curMode(), so a rotation room can change it under this module. Under a lost run's results waveHud.js also
 * opens the vote (restart or retry); it goes when the results go (hideMatchEnd). When the vote was for a retry the server
 * says so in the next warmup and live (MATCH retry: n), and the banner and the start notice name that wave.
 * The last step of a rotation room (D-36) ends with a cycle in its MATCH end ({ n, rows, winners, bonus, ms }) and its results
 * last `ms` longer: the results show as usual, and for those last seconds the panel turns into the cycle winner screen —
 * 'CYCLE n COMPLETE', who won it, the +bonus XP for a winner and the top five of the cycle table, then 'Next cycle in n s'. The
 * winner's bonus is committed once per cycle (careerLink.js commitCycle), at the live end only, never from a WELCOME copy.
 */
import { localize, tr } from '../core/i18n.js';
import { LIMITS, MSG, TEAMS } from '../net/protocol.js';
import { cleanCycle, net, onNet } from '../net/net.js';
import { runHooks } from '../game/hooks.js';
import { resetProgression } from '../game/progression.js';
import { showNotification } from '../ui/notifications.js';
import { MEDALS, MP_BONUS, RANKS } from '../career/catalog.js';
import { commitCycle, commitMatchEnd, matchKey } from './careerLink.js';
import { careerPilot } from '../career/career.js';
import { insigniaCanvas } from '../ui/insignia.js';
import { curMode } from './modeState.js';
import { closeRunVote, renderRunEnd, waveStatusText } from './waveHud.js';

const hud = document.createElement('div');
hud.id = 'match-hud'; hud.hidden = true; hud.setAttribute('aria-live', 'polite');
const el = document.createElement('div');
el.id = 'match-end'; el.hidden = true; el.setAttribute('role', 'status');
document.body.append(hud, el);
let current = null, endsAt = 0, timer = null, committed = null; // committed: { key, res } — the last end this page committed (matchKey)
let cycleOn = false; // the results panel shows the cycle winner screen (the end has a cycle and its last seconds are on)

const pilotName = key => {
    if (typeof key !== 'string') return tr('pilot');
    if (key.startsWith('b:')) return key.slice(2);
    const id = Number(key.slice(1));
    return id === net.id ? net.name : net.peers.get(id)?.name ?? tr('pilot');
};
const nameOf = key => (typeof key === 'string' && key.startsWith('b:') ? tr`${pilotName(key)} · bot` : key === `p${net.id}` ? tr`${net.name} (you)` : pilotName(key));
/** A human pilot's key in a match end: 'p' and the id (anything else — a bot, a hostile key — is not a pilot row). */
const HUMAN_KEY = /^p\d{1,9}$/;
const insignias = new Map(); // rank → data URL
/** The insignia's data URL for a rank 1..20 (drawn once per rank), or null (a bot, a pilot who left). */
const insigniaSrc = rank => {
    if (!(Number.isInteger(rank) && rank >= 1 && rank <= 20)) return null;
    if (!insignias.has(rank)) insignias.set(rank, insigniaCanvas(rank, 36).toDataURL());
    return insignias.get(rank);
};
/** An insignia <img> as HTML (the rank line), or ''. */
const insignia = rank => { const src = insigniaSrc(rank); return src ? `<img class="mp-ins" src="${src}" alt="${tr`Rank ${rank}`}">` : ''; };
/** The same insignia as an element (the pilot rows), or null. */
const insigniaImg = rank => {
    const src = insigniaSrc(rank);
    if (!src) return null;
    const img = document.createElement('img');
    img.className = 'mp-ins'; img.src = src; img.alt = tr`Rank ${rank}`;
    return img;
};
/** A player key's rank: yours from the career, a peer's from its pilot; null for a bot or someone no longer here. */
const rankOf = key => {
    if (typeof key !== 'string' || !key.startsWith('p')) return null;
    const id = Number(key.slice(1));
    return id === net.id ? careerPilot().rank : net.peers.get(id)?.pilot?.rank ?? null;
};
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const num = v => (Number.isFinite(+v) ? +v : 0);
const ffa = () => curMode()?.match === 'ffa';
/** A co-op wave run: the server's run decides the end, nothing is scored. */
const waves = () => curMode()?.match === 'waves';
/** What a point is in this mode: a capture in capture the flag (kills never score there), else a kill. */
const scoreNoun = () => tr(curMode()?.objective === 'ctf' ? 'capture' : 'kill');
/** The wave the run about to start begins at, when the wing voted for a retry (MATCH retry: a whole number 2 … 8), else 0. */
const retryFrom = () => (Number.isInteger(current?.retry) && current.retry >= 2 && current.retry <= 8 ? current.retry : 0);
/** Whole seconds left in the current phase, or null when it has no limit. */
const secondsLeft = () => (current && Number.isFinite(current.left) ? Math.max(0, Math.ceil((endsAt - performance.now()) / 1000)) : null);
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const REASONS = { score: 'score limit', time: 'time', sudden: 'sudden death' };

/** A pilot's medals from the end message (server text: only catalog ids, whole counts ≥ 1) → [{ name, n }] in catalog order. */
export function medalsOf(m, key) {
    const raw = m?.medals && typeof m.medals === 'object' && Array.isArray(m.medals[key]) ? m.medals[key] : [];
    const n = new Map(raw.filter(e => Array.isArray(e) && Number.isInteger(e[1]) && e[1] > 0).map(e => [e[0], e[1]]));
    return MEDALS.filter(md => n.has(md.id)).map(md => ({ name: md.name, n: n.get(md.id) }));
}
/** Medal chips ("Double Kill ×2"), or '' for none (HTML: the pilot's own itemised block). */
const medalChips = list => (list.length ? `<span class="me-medals">${list.map(md => `<i class="me-medal">${esc(tr(md.name))}${md.n > 1 ? ` ×${md.n}` : ''}</i>`).join('')}</span>` : '');
/**
 * One results row, built from DOM nodes: insignia + name (team colour), K/D (and the XP total with `xp`), then the medal chips with `xp`.
 * A bot's row (r.bot: an allied bot of a co-op wing) has a small BOT plate after the name and no XP.
 */
function pilotRow(r, { xp = false } = {}) {
    const li = document.createElement('li');
    li.dataset.key = r.key;
    if (r.key === `p${net.id}`) li.className = 'me-you';
    const name = document.createElement('span');
    name.className = 'me-name';
    name.style.color = TEAMS[r.team]?.css ?? '#fff';
    const ins = insigniaImg(r.rank);
    if (ins) name.append(ins);
    name.append(document.createTextNode(r.name));
    if (r.bot) {
        const plate = document.createElement('span');
        plate.className = 'me-bot'; plate.textContent = 'BOT';
        name.append(' ', plate);
    }
    const line = document.createElement('span');
    line.className = 'me-line';
    line.textContent = `${r.k}K / ${r.d}D${xp && !r.bot ? ` · ${r.total} XP` : ''}`;
    li.append(name, line);
    if (xp && r.medals.length) {
        const chips = document.createElement('span');
        chips.className = 'me-medals';
        for (const md of r.medals) {
            const chip = document.createElement('i');
            chip.className = 'me-medal';
            chip.textContent = `${tr(md.name)}${md.n > 1 ? ` ×${md.n}` : ''}`;
            chips.append(chip);
        }
        li.append(chips);
    }
    return li;
}
/** A captioned results list (`cls`) of rows, or null with none. */
export function rowList(cls, caption, rows, xp) {
    if (!rows.length) return null;
    const box = document.createElement('div'), cap = document.createElement('div'), ol = document.createElement('ol');
    box.className = `me-list ${cls}-box`; cap.className = 'me-cap'; cap.textContent = tr(caption); ol.className = cls;
    for (const r of rows) ol.append(pilotRow(r, { xp }));
    box.append(cap, ol);
    return { box, ol };
}
/**
 * Every human pilot in a match end: the 'p<id>' keys of its xp and medals (the server sends a line for each human still
 * in the room, zeros included), at most LIMITS.maxPlayers, by XP total (then kills, then the name).
 */
export function humanRows(m, stats, xp) {
    const medals = m.medals && typeof m.medals === 'object' && !Array.isArray(m.medals) ? m.medals : {};
    const keys = [...new Set([...Object.keys(xp), ...Object.keys(medals)])].filter(k => HUMAN_KEY.test(k)).slice(0, LIMITS.maxPlayers);
    return keys.map(key => {
        const id = Number(key.slice(1)), s = stats[key];
        const team = s?.team ?? (id === net.id ? net.team : net.peers.get(id)?.team);
        return { key, name: nameOf(key), team, k: num(s?.k), d: num(s?.d), total: num(xp[key]?.total), medals: medalsOf(m, key), rank: rankOf(key) };
    }).sort((a, b) => b.total - a.total || b.k - a.k || a.name.localeCompare(b.name));
}

/**
 * The match's state in words, for the HUD banner (full) or the roster chip and the scoreboard (brief: tdm keeps
 * "first to N" in front). Empty without a match.
 */
export function matchStatusText(brief = false) {
    const limit = current?.scoreLimit ?? net.scoreLimit, run = waves();
    const first = !ffa() && !run && limit ? tr`first to ${limit}` : '';
    if (!current) return first;
    const s = secondsLeft(), time = s === null ? tr('no time limit') : tr`${clock(s)} left`;
    if (run) { // co-op: the wave the run is on (waveHud.js) and, only where the room has a time limit, the clock
        const wave = waveStatusText();
        if (brief) return { warmup: tr`warmup ${s ?? 0} s`, live: [wave, s === null ? '' : time].filter(Boolean).join(' · '), end: tr('run over') }[current.phase] ?? '';
        switch (current.phase) {
            case 'warmup': return retryFrom() ? tr`WARMUP — retry from wave ${retryFrom()} in ${s ?? 0} s` : tr`WARMUP — the run starts in ${s ?? 0} s`;
            case 'live': return s === null ? '' : `${wave ? `${wave.toUpperCase()} · ` : ''}${clock(s)}`; // no limit: nothing to say here — the wave banner has it
            case 'end': return tr`RUN OVER — next run in ${s ?? 0} s`;
        }
        return '';
    }
    if (brief) {
        const what = { warmup: tr`warmup ${s ?? 0} s`, live: time, sudden: tr('sudden death'), end: tr('match over') }[current.phase] ?? '';
        return [first, what].filter(Boolean).join(' · ');
    }
    switch (current.phase) {
        case 'warmup': return tr`WARMUP — match starts in ${s ?? 0} s · nothing scores`;
        case 'live': return ffa() ? tr`${time} · most kills wins` : `${first} · ${time}`;
        case 'sudden': return tr`SUDDEN DEATH — next ${scoreNoun()} wins${s === null ? '' : ` · ${clock(s)}`}`;
        case 'end': return tr`MATCH OVER — next match in ${s ?? 0} s`;
    }
    return '';
}

/** The pilot's own XP line, itemised (career: commitMatchEnd's result) with its medals, and the rank after the commit. */
export function careerLines(career, draw, medals = []) {
    if (!career) return '';
    const l = career.line, part = (label, v) => `${tr(label)} ${num(v) > 0 ? `+${num(v)}` : '—'}`;
    const items = [part('Kills', l.kills), part('Objectives', l.objectives), part('Medals', l.medals), part(draw ? 'Draw bonus' : 'Win bonus', l.win)];
    const rk = career.rank, next = rk.next === null ? null : RANKS[rk.rank]?.name;
    return `<div class="me-xp">${esc(items.join(' · '))} · <b>${tr`Total ${num(l.total)}`}</b> · ${tr`Career +${num(career.careerXp)} (multiplayer +${Math.round((MP_BONUS - 1) * 100)} %)`}${medalChips(medals)}</div>
        <div class="me-rank">${insignia(rk.rank)}<span class="me-rank-name">${esc(tr(rk.name))}</span><span class="me-rank-bar"><i style="width:${Math.round(num(rk.progress) * 100)}%"></i></span>
        <span class="me-rank-next">${next ? tr`${num(rk.toNext)} XP to ${esc(tr(next))}` : tr('top rank')}</span></div>`;
}

/**
 * Show the end of a match: { winner (tdm 0 | 1 | null, pvp 'p<id>' | null), reason, score, stats, xp, left }; `career`:
 * this pilot's committed line (commitMatchEnd), or null (no line: a late joiner, a WELCOME copy).
 */
export function showMatchEnd(m, career = null) {
    if (m.kind === 'run') { // a co-op wave run: the grade, the run's numbers, the wing (waveHud.js)
        cycleOn = false;
        renderRunEnd(el, m, career);
        el.hidden = false;
        tick();
        return;
    }
    closeRunVote(); // not a run's results: no vote under them
    cycleOn = false;
    const draw = m.winner === null || m.winner === undefined;
    const pilotWin = !draw && typeof m.winner === 'string';
    const team = !draw && !pilotWin ? TEAMS[m.winner === 1 ? 1 : 0] : null; // never TEAMS[null]: a draw has no team
    const stats = m.stats && typeof m.stats === 'object' ? m.stats : {}, xp = m.xp && typeof m.xp === 'object' ? m.xp : {};
    const best = Object.entries(stats).map(([key, s]) => ({ key, name: nameOf(key), k: num(s?.k), d: num(s?.d), team: s?.team, rank: rankOf(key) }))
        .sort((a, b) => b.k - a.k || a.d - b.d || a.name.localeCompare(b.name)).slice(0, 5);
    const yours = draw ? 'DRAW' : pilotWin ? (m.winner === `p${net.id}` ? 'YOU WIN' : '')
        : net.team === 0 || net.team === 1 ? (net.team === m.winner ? 'YOUR TEAM WINS' : 'YOUR TEAM LOST') : '';
    const headline = draw ? tr('DRAW') : pilotWin ? tr`${pilotName(m.winner).toUpperCase()} WINS` : tr`${tr(team.name).toUpperCase()} WINS`;
    const reason = m.reason === 'draw' ? (pilotWin || ffa() ? 'time — tied on kills' : 'sudden death timed out') : REASONS[m.reason] ?? '';
    const top = best[0]?.k ?? 0;
    const score = ffa() || pilotWin ? `<span>${tr`${top} kill${top === 1 ? '' : 's'}`}</span>`
        : TEAMS.map((t, i) => `<span style="color:${t.css}">${num(m.score?.[i])}</span>`).join(' : ');
    el.style.setProperty('--team', team ? team.css : draw ? '#cfd8dc' : '#ffd24d');
    el.innerHTML = `<div class="me-kicker">${tr('MATCH OVER')}${yours ? ` · ${tr(yours)}` : ''}</div>
        <div class="me-winner"></div>
        ${reason ? `<div class="me-reason">${esc(tr(reason))}</div>` : ''}
        <div class="me-score">${score}</div>
        ${careerLines(career, draw, medalsOf(m, `p${net.id}`))}
        <div class="me-next">Next match in <b></b> s</div>`;
    localize(el);
    el.querySelector('.me-winner').textContent = headline; // the PvP winner's name never goes through HTML
    const next = el.querySelector('.me-next');
    const pilots = rowList('me-pilots', 'Pilots', humanRows(m, stats, xp), true);
    if (pilots) next.before(pilots.box);
    const many = !!pilots && pilots.ol.children.length > 4; // a long list: two columns in a wider, centred panel (it must fit the screen)
    pilots?.ol.classList.toggle('me-many', many);
    el.classList.toggle('me-wide', many);
    const bestList = rowList('me-best', 'Best by kills', best, false);
    if (bestList) next.before(bestList.box);
    el.hidden = false;
    tick();
}

/** A MATCH end's cycle as the page keeps it, or null: the cycle's number, its table, its winners (human keys) and the bonus — all checked. */
function cycleOf(m) {
    const c = m?.cycle;
    if (!c || typeof c !== 'object' || !Number.isInteger(c.n) || c.n < 1) return null;
    return { n: c.n, rows: cleanCycle(c.rows) ?? {}, winners: Array.isArray(c.winners) ? c.winners.filter(k => typeof k === 'string' && HUMAN_KEY.test(k)).slice(0, LIMITS.maxPlayers) : [],
        bonus: Number.isFinite(c.bonus) && c.bonus > 0 ? Math.round(c.bonus) : 0, ms: Number.isFinite(c.ms) && c.ms > 0 ? Math.min(c.ms, 60000) : 10000 };
}
/** Seconds the cycle winner screen takes at the end of the results (the server's `cycle.ms`, 10 s). */
const cycleSeconds = m => Math.round((cycleOf(m)?.ms ?? 10000) / 1000);
/**
 * The cycle winner screen in the results panel: CYCLE n COMPLETE, the winners' names (textContent), '+bonus XP' for a winner (this
 * pilot's career gets it × the multiplayer bonus, once: careerLink.js commitCycle), the top five of the table by points — pilot,
 * points, kills / captures / waves — and the countdown to the next cycle.
 */
function showCycleEnd(m) {
    const c = cycleOf(m);
    if (!c) return;
    cycleOn = true;
    closeRunVote();
    const mine = c.winners.includes(`p${net.id}`);
    el.style.setProperty('--team', '#ffd24d');
    el.classList.remove('me-wide');
    el.innerHTML = '<div class="me-kicker me-cycle"></div><div class="me-winner"></div><div class="me-bonus"></div><div class="me-next">Next cycle in <b></b> s</div>';
    localize(el);
    el.querySelector('.me-kicker').textContent = tr`CYCLE ${c.n} COMPLETE`;
    el.querySelector('.me-winner').textContent = c.winners.length ? tr`${c.winners.map(k => pilotName(k).toUpperCase()).join(' & ')} WIN${c.winners.length > 1 ? '' : 'S'} THE CYCLE` : tr('NO CYCLE WINNER');
    el.querySelector('.me-bonus').textContent = mine && c.bonus > 0 ? `+${c.bonus} XP` : '';
    const top = Object.entries(c.rows).map(([key, r]) => ({ key, name: pilotName(key), ...r }))
        .sort((a, b) => b.pts - a.pts || b.k - a.k || a.name.localeCompare(b.name)).slice(0, 5);
    if (top.length) {
        const box = document.createElement('div'), cap = document.createElement('div'), ol = document.createElement('ol');
        box.className = 'me-list me-cyc-box'; cap.className = 'me-cap'; cap.textContent = tr('Pilot · Pts · K / Caps / Waves'); ol.className = 'me-pilots me-cyc';
        for (const r of top) {
            const li = document.createElement('li'), name = document.createElement('span'), line = document.createElement('span');
            if (r.key === `p${net.id}`) li.className = 'me-you';
            name.className = 'me-name'; name.textContent = r.name;
            line.className = 'me-line'; line.textContent = tr`${r.pts} pts · ${r.k}K / ${r.caps} caps / ${r.waves} waves`;
            li.append(name, line); ol.append(li);
        }
        box.append(cap, ol);
        el.querySelector('.me-next').before(box);
    }
    el.hidden = false;
}
/** The results are over (or there are none to show). */
export function hideMatchEnd() { el.hidden = true; cycleOn = false; closeRunVote(); } // a lost run's vote goes with its results

/** Countdowns: the HUD banner and the results screen. */
function tick() {
    if (!current) return;
    if (!hud.hidden) {
        const text = matchStatusText();
        hud.textContent = text;
        hud.toggleAttribute('data-empty', !text); // a live run without a time limit: nothing to say — the banner makes room (mp.css)
    }
    // A rotation room's last step: the results, then — for the cycle's own seconds — the cycle winner screen
    if (current.phase === 'end' && current.cycle && !cycleOn && !el.hidden && secondsLeft() !== null && secondsLeft() <= cycleSeconds(current)) showCycleEnd(current);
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
        if (!welcome) commitCycle(current); // a rotation's last step: the cycle winner's bonus, once per cycle
        showMatchEnd(current, committed && key !== null && committed.key === key ? committed.res : null);
    }
    else { hideMatchEnd(); hud.hidden = false; }
    tick();
    if (!changed) return;
    if (m.phase === 'live') resetProgression(); // a fresh match: everyone starts at level 1, as the server's bots do (Pitfall 5)
    if (m.phase === 'live') showNotification(waves() ? (retryFrom() ? tr`Retry — wave ${retryFrom()} incoming · grade B at most` : 'Run started — wave 1 incoming') : ffa() ? 'Match started — most kills wins' : tr`Match started — first to ${net.scoreLimit}`, true, { local: true });
    else if (m.phase === 'sudden') showNotification(tr`SUDDEN DEATH — next ${scoreNoun()} wins`, true, { local: true });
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
