/**
 * The co-op wave run on the page (COOP-01, COOP-03; the server runs it — server/sim/waves.mjs — and says so in WAVE, on
 * every change and as WELCOME.run for a joiner):
 *   the banner (#wave-hud, under the match banner): 'WAVE 2 / 6 · 7 enemies left' while a wave flies — the enemies this
 *     page has in the air plus those the server says are still to come in — and 'WAVE 2 CLEARED · next wave in 18 s' in
 *     the breather, counted down here from the server's number. Hidden outside a live run (the results take over).
 *   the announcements (D-32), on the radio as COMMAND: each new wave ('Wave 3: a wing of aces from the north' — the wing in
 *     words from the tiers the server sent, src/net/coopRun.js describeWave) and each cleared wave.
 *   the results (renderRunEnd, called by match.js for a MATCH end of kind 'run', D-28): the wing's grade in large letters,
 *     then waves, lives and time, the pilot's own XP and rank as after any match, every pilot of the wing — humans, then
 *     the allied bots with a BOT plate — and the countdown to the next run.
 * Nothing is built at import (the banner's element is made when the first WAVE arrives). Every value of a WAVE is checked
 * before it is used, and all of it reaches the page as text (textContent), never as markup.
 */
import { MSG } from '../net/protocol.js';
import { COOP, SECTORS, describeWave } from '../net/coopRun.js';
import { net, onNet } from '../net/net.js';
import { radioSay } from '../ui/questHud.js';
import { onHook } from '../game/hooks.js';
import { botRoster } from './bots.js';
import { curMode } from './modeState.js';
import { careerLines, humanRows, medalsOf, rowList } from './match.js';

const COMMAND = { name: 'COMMAND', role: 'Air control', color: '#ff4d4d' }; // as careerLink.js and career/nemesis.js
const STATES = ['wave', 'breather', 'won', 'lost'], KINDS = ['wing', 'ground', 'boss'];
const GRADE_COLOURS = Object.freeze({ S: '#ffd24d', A: '#5fd97a', B: '#4da6ff', C: '#cfd8dc', D: '#ff4d4d' });
/** For this long after a WAVE the server's own count of enemies in the air stands in for planes this page has not drawn yet. */
const SETTLE_MS = 1500;
/** Allied bots listed on the results at most (a wing is five pilots; the cap is only a bound on what a message can make the page build). */
const BOT_ROWS = 16;
const whole = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : lo);

let el = null, run = null, at = 0, said = '', phase = null, timer = null, shown = '';

/** The banner's element, made on first use right after the match banner (so the stylesheet can tell when that one is away). */
function banner() {
    if (el) return el;
    el = document.createElement('div');
    el.id = 'wave-hud'; el.hidden = true; el.setAttribute('aria-live', 'polite');
    const hud = document.getElementById('match-hud');
    if (hud) hud.after(el); else document.body.append(el);
    return el;
}

/** A WAVE message as the page keeps it, or null when it is not one: whole numbers within the run's bounds, known words only. */
function clean(m) {
    if (!m || typeof m !== 'object' || !STATES.includes(m.state) || !Number.isFinite(+m.w) || !Number.isFinite(+m.of)) return null;
    const of = whole(m.of, 1, COOP.maxWaves), t = m.tiers && typeof m.tiers === 'object' ? m.tiers : {};
    return { w: whole(m.w, 1, of), of, state: m.state, left: whole(m.left, 0, COOP.breatherMs), kind: KINDS.includes(m.kind) ? m.kind : 'wing',
        from: Object.hasOwn(SECTORS, m.from) ? m.from : null, tiers: { hard: whole(t.hard, 0, 99), medium: whole(t.medium, 0, 99), easy: whole(t.easy, 0, 99) },
        alive: whole(m.alive, 0, 99), queued: whole(m.queued, 0, 999) };
}

/** Enemies of the wave still to shoot down: those this page has in the air, and those the server holds back until there is room. */
function enemiesLeft() {
    const seen = botRoster().filter(b => b.team !== null && b.team !== net.team && !b.down).length;
    return (performance.now() - at < SETTLE_MS ? Math.max(seen, run.alive) : seen) + run.queued;
}
/** The banner's text now ('' — nothing to show: no run, a finished one, or a match that is not live). */
function bannerText() {
    if (!run || phase === 'end' || phase === 'warmup') return '';
    if (run.state === 'wave') { const n = enemiesLeft(); return `WAVE ${run.w} / ${run.of} · ${n} enem${n === 1 ? 'y' : 'ies'} left`; }
    if (run.state === 'breather') return `WAVE ${run.w} CLEARED · next wave in ${Math.max(0, Math.ceil((run.left - (performance.now() - at)) / 1000))} s`;
    return '';
}
function tick() {
    const text = curMode()?.objective === 'waves' ? bannerText() : '';
    if (!el && !text) return;
    const box = banner();
    if (text !== shown) { shown = text; box.textContent = text; }
    box.hidden = !text;
}

/** A WAVE (or WELCOME.run): the run as it stands; a wave or a breather this page has not announced yet is said on the radio. */
function apply(m) {
    const next = clean(m);
    if (!next) return;
    run = next; at = performance.now();
    const key = `${run.w}:${run.state}`;
    if (key !== said) {
        said = key;
        if (run.state === 'wave') radioSay(COMMAND, `Wave ${run.w}: ${describeWave(run.tiers)}${run.from ? ` from the ${run.from}` : ''}`);
        else if (run.state === 'breather') radioSay(COMMAND, `Wave cleared — breathe, next one in ${Math.round(run.left / 1000)} s`);
    }
    tick();
}

/** The run in a few words for the roster chip and the scoreboard ('wave 2 / 6'), or '' without one. */
export function waveStatusText() { return run && (run.state === 'wave' || run.state === 'breather') ? `wave ${run.w} / ${run.of}` : ''; }

/** Called once by src/mp/index.js in a room whose mode is a wave run. */
export function startWaveHud() {
    onNet('online', m => { run = null; said = ''; phase = m?.match?.phase ?? null; if (m?.run) apply(m.run); tick(); });
    onNet(MSG.WAVE, apply);
    // The match phase as match.js has it (its hook runs on every change, a WELCOME's too): the results hide the banner, and
    // a fresh warmup is a fresh run
    onHook('matchPhase', p => { phase = p; if (p === 'warmup') { run = null; said = ''; } tick(); });
    onNet('offline', () => { run = null; tick(); });
    clearInterval(timer);
    timer = setInterval(tick, 250);
}

const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * The results of a run in `el` (#match-end): m — a MATCH end of kind 'run' { won, grade, waves, cleared, bossCleared,
 * livesUsed, ms, loneWolf, retried, reason, stats, xp, medals }; `career` — this pilot's committed line, or null.
 */
export function renderRunEnd(el, m, career = null) {
    const grade = typeof m.grade === 'string' && Object.hasOwn(GRADE_COLOURS, m.grade) ? m.grade : '–';
    const waves = whole(m.waves, 0, COOP.maxWaves), done = Math.min(waves, whole(m.cleared, 0, COOP.maxWaves) + (m.bossCleared === true ? 1 : 0)); // the last wave counts as a wave here
    const stats = m.stats && typeof m.stats === 'object' ? m.stats : {}, xp = m.xp && typeof m.xp === 'object' ? m.xp : {};
    el.style.setProperty('--team', GRADE_COLOURS[grade] ?? '#cfd8dc');
    el.innerHTML = `<div class="me-kicker"></div><div class="run-grade"></div><div class="run-stats"></div>
        ${careerLines(career, false, medalsOf(m, `p${net.id}`))}
        <div class="me-next">Next run in <b></b> s</div>`;
    el.querySelector('.me-kicker').textContent = m.won === true ? 'RUN COMPLETE · VICTORY' : `RUN OVER · ${m.reason === 'time' ? 'OUT OF TIME — ' : ''}THE WING WAS LOST`;
    const box = el.querySelector('.run-grade');
    box.textContent = grade; box.setAttribute('aria-label', `Grade ${grade}`);
    el.querySelector('.run-stats').textContent = [`${done} / ${waves} waves`, `${count(whole(m.livesUsed, 0, 999), 'life', 'lives')} used`, clock(+m.ms || 0),
        ...(m.loneWolf === true ? ['lone wolf'] : []), ...(m.retried === true ? ['retry (max B)'] : [])].join(' · ');
    // The wing: every human present, then the allied bots (the server keeps no row for an enemy of the run)
    const wingTeam = curMode()?.humanTeam ?? net.team ?? 0, num = v => (Number.isFinite(+v) ? +v : 0);
    const bots = Object.entries(stats).filter(([key, s]) => key.startsWith('b:') && s?.team === wingTeam)
        .map(([key, s]) => ({ key, name: key.slice(2).slice(0, 24), team: wingTeam, k: num(s.k), d: num(s.d), total: 0, medals: [], rank: null, bot: true }))
        .sort((a, b) => b.k - a.k || a.d - b.d || a.name.localeCompare(b.name)).slice(0, BOT_ROWS);
    const next = el.querySelector('.me-next');
    const pilots = rowList('me-pilots', 'The wing', [...humanRows(m, stats, xp), ...bots], true);
    if (pilots) next.before(pilots.box);
    const many = !!pilots && pilots.ol.children.length > 4; // a long list: two columns in the wider, centred panel
    pilots?.ol.classList.toggle('me-many', many);
    el.classList.toggle('me-wide', many);
}

/** For tests: hand the page a WAVE as the server's would arrive, and read what the banner holds. */
export const _waveApply = m => apply(m);
export const _waveDebug = () => ({ run: run ? { ...run } : null, text: shown, hidden: !el || el.hidden, said, phase });
