/**
 * The co-op wave run on the page (COOP-01, COOP-03; the server runs it — server/sim/waves.mjs — and says so in WAVE, on
 * every change and as WELCOME.run for a joiner):
 *   the banner (#wave-hud, under the match banner): 'WAVE 2 / 6 · 7 enemies left' while a wave flies — the enemies this
 *     page has in the air plus those the server says are still to come in — and 'WAVE 2 CLEARED · next wave in 18 s' in
 *     the breather, counted down here from the server's number. Hidden outside a live run (the results take over).
 *   the pool (COOP-02): '♥ 5 lives' beside it — the wing's shared lives, red once there is no more than one a human.
 *   READY (D-24): in the breather a button in the banner ('READY 1 / 3'; Enter does the same while no menu is open) tells
 *     the server this pilot is ready; when every living pilot is, the next wave starts at once. Only the server counts.
 *   spectating (D-30): a pilot the server benched — down with the pool empty, or joined during a wave (DOWN spectate, the
 *     WAVE's `spectating`) — watches the nearest living pilot of the wing (a human first, else an allied bot): the camera
 *     that orbits a crash site orbits that plane instead, until the server's SPAWN at the breather.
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
import { net, netSend, onNet } from '../net/net.js';
import { state } from '../state.js';
import { _gameOverPos } from '../player/camera.js';
import { radioSay } from '../ui/questHud.js';
import { onHook } from '../game/hooks.js';
import { menuOpen } from '../game/session.js';
import { botRoster, botViews } from './bots.js';
import { remoteViews } from './remotePlanes.js';
import { curMode } from './modeState.js';
import { careerLines, humanRows, medalsOf, rowList } from './match.js';

const COMMAND = { name: 'COMMAND', role: 'Air control', color: '#ff4d4d' }; // as careerLink.js and career/nemesis.js
const STATES = ['wave', 'breather', 'won', 'lost'], KINDS = ['wing', 'ground', 'boss'];
const GRADE_COLOURS = Object.freeze({ S: '#ffd24d', A: '#5fd97a', B: '#4da6ff', C: '#cfd8dc', D: '#ff4d4d' });
/** For this long after a WAVE the server's own count of enemies in the air stands in for planes this page has not drawn yet. */
const SETTLE_MS = 1500;
/** Allied bots listed on the results at most (a wing is five pilots; the cap is only a bound on what a message can make the page build). */
const BOT_ROWS = 16;
/** A READY that the server has not answered yet keeps the button off this long (a second press sends nothing new). */
const READY_HOLD_MS = 1000;
const whole = (v, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : lo);
/** Pilot keys of a WAVE ('p<id>'): strings of that shape only, a room's worth at most. */
const pilotKeys = v => (Array.isArray(v) ? v.filter(k => typeof k === 'string' && /^p\d{1,9}$/.test(k)).slice(0, 32) : []);
const ownKey = () => `p${net.id}`;

let el = null, run = null, at = 0, said = '', phase = null, timer = null, shown = '';
let main = null, poolEl = null, readyBtn = null, readyAt = -Infinity; // the banner's parts; when this page last sent READY
let benched = false, follow = null; // the server's last DOWN for this pilot said spectate; the plane the camera follows meanwhile

/** The banner's element, made on first use right after the match banner (so the stylesheet can tell when that one is away). */
function banner() {
    if (el) return el;
    el = document.createElement('div');
    el.id = 'wave-hud'; el.hidden = true; el.setAttribute('aria-live', 'polite');
    main = document.createElement('span'); main.className = 'wave-main';
    poolEl = document.createElement('span'); poolEl.className = 'wave-pool';
    readyBtn = document.createElement('button');
    readyBtn.type = 'button'; readyBtn.className = 'wave-ready'; readyBtn.hidden = true; readyBtn.tabIndex = -1; // never focused: a game key must not press it
    readyBtn.addEventListener('click', () => { sendReady(); readyBtn.blur(); });
    el.append(main, poolEl, readyBtn);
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
        alive: whole(m.alive, 0, 99), queued: whole(m.queued, 0, 999),
        pool: whole(m.pool, 0, 999), livesUsed: whole(m.livesUsed, 0, 999), ready: pilotKeys(m.ready), spectating: pilotKeys(m.spectating) };
}

/** The humans in the room, this pilot included; and those of them who fly or are on their way back (everyone but the benched). */
const humans = () => 1 + net.peers.size;
const living = () => Math.max(1, humans() - (run?.spectating.length ?? 0));
/** Is this pilot benched — down with no respawn until the breather (the server's DOWN said so, or its WAVE lists us)? */
const isBenched = () => state._playerDown && (benched || !!run?.spectating.includes(ownKey()));

/** Enemies of the wave still to shoot down: those this page has in the air, and those the server holds back until there is room. */
function enemiesLeft() {
    const seen = botRoster().filter(b => b.team !== null && b.team !== net.team && !b.down).length;
    return (performance.now() - at < SETTLE_MS ? Math.max(seen, run.alive) : seen) + run.queued;
}
/** The banner's text now ('' — nothing to show: no run, a finished one, or a match that is not live). */
function bannerText() {
    if (!run || phase === 'end' || phase === 'warmup') return '';
    if (run.state === 'wave' && isBenched()) return `SPECTATING ${follow?.name ?? 'the wing'} · WAVE ${run.w} / ${run.of}`;
    if (run.state === 'wave') { const n = enemiesLeft(); return `WAVE ${run.w} / ${run.of} · ${n} enem${n === 1 ? 'y' : 'ies'} left`; }
    if (run.state === 'breather') return `WAVE ${run.w} CLEARED · next wave in ${Math.max(0, Math.ceil((run.left - (performance.now() - at)) / 1000))} s`;
    return '';
}
function tick() {
    const text = curMode()?.objective === 'waves' ? bannerText() : '';
    if (!el && !text) return;
    const box = banner();
    if (text !== shown) { shown = text; main.textContent = text; }
    const lives = text ? `♥ ${run.pool} ${run.pool === 1 ? 'life' : 'lives'}` : '';
    if (poolEl.textContent !== lives) poolEl.textContent = lives;
    poolEl.classList.toggle('low', !!text && run.pool <= humans()); // no more than one life a pilot: red
    // READY: only in the breather and only for a pilot who flies; the count is the server's
    const offer = !!text && run.state === 'breather' && !state._playerDown, mine = offer && run.ready.includes(ownKey());
    const label = offer ? `${mine ? '✓ ' : ''}READY ${Math.min(run.ready.length, living())} / ${living()}` : '';
    if (readyBtn.textContent !== label) readyBtn.textContent = label;
    readyBtn.hidden = !offer;
    readyBtn.disabled = mine || performance.now() - readyAt < READY_HOLD_MS;
    box.hidden = !text;
}

/** This pilot is ready for the next wave: said to the server once per press; the banner shows it when the server counts it. */
function sendReady() {
    if (!run || run.state !== 'breather' || state._playerDown || run.ready.includes(ownKey()) || performance.now() - readyAt < READY_HOLD_MS) return;
    readyAt = performance.now();
    netSend(MSG.READY, {});
    tick();
}

/**
 * Spectating (D-30, Pitfall 12): while this pilot is benched, the camera that orbits its crash site (player/camera.js orbits
 * _gameOverPos while the player is down) orbits a living pilot of the wing instead — the one it follows already while that
 * one flies, else the nearest to where the camera is: a human first, else an allied bot. Nothing to follow: it stays put.
 */
function followAlly() {
    if (!run || !isBenched()) { follow = null; return; }
    const pilots = [], bots = [];
    for (const v of remoteViews()) if (v.shown && (net.peers.get(v.id)?.team ?? null) === net.team) pilots.push({ key: `p${v.id}`, name: v.name, group: v.group });
    if (!pilots.length) for (const b of botViews()) if (b.shown && b.team === net.team && b.group) bots.push({ key: b.id, name: b.name, group: b.group });
    const list = pilots.length ? pilots : bots;
    let next = follow ? list.find(c => c.key === follow.key) ?? null : null;
    if (!next) {
        let best = Infinity;
        for (const c of list) { const d = c.group.position.distanceToSquared(_gameOverPos); if (d < best) { best = d; next = c; } }
    }
    follow = next;
    if (follow) _gameOverPos.copy(follow.group.position);
}

/** A WAVE (or WELCOME.run): the run as it stands; a wave or a breather this page has not announced yet is said on the radio. */
function apply(m) {
    const next = clean(m);
    if (!next) return;
    const before = run;
    run = next; at = performance.now();
    if (before && before.pool > 0 && run.pool === 0 && run.state === 'wave') radioSay(COMMAND, 'No lives left — whoever goes down now is out until the wave is cleared');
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
    onNet('online', m => { run = null; said = ''; benched = false; follow = null; phase = m?.match?.phase ?? null; if (m?.run) apply(m.run); tick(); });
    onNet(MSG.WAVE, apply);
    // The bench: the server's DOWN for this pilot says whether a respawn follows; its SPAWN ends it either way
    onNet(MSG.DOWN, m => { if (m?.id === net.id) { benched = m.spectate === true; follow = null; tick(); } });
    onNet(MSG.SPAWN, () => { benched = false; follow = null; tick(); });
    onHook('frame', followAlly);
    // Enter is READY too: a real key press, not a held one, with no menu open and the button on offer
    addEventListener('keydown', e => { if (e.key === 'Enter' && e.isTrusted && !e.repeat && !menuOpen() && el && !el.hidden && readyBtn && !readyBtn.hidden && !readyBtn.disabled) sendReady(); });
    // The match phase as match.js has it (its hook runs on every change, a WELCOME's too): the results hide the banner, and
    // a fresh warmup is a fresh run
    onHook('matchPhase', p => { phase = p; if (p === 'warmup') { run = null; said = ''; benched = false; follow = null; } tick(); });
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
export const _waveDebug = () => ({ run: run ? { ...run } : null, text: shown, hidden: !el || el.hidden, said, phase,
    pool: poolEl?.textContent ?? '', low: !!poolEl?.classList.contains('low'), ready: readyBtn ? { label: readyBtn.textContent, hidden: readyBtn.hidden, disabled: readyBtn.disabled } : null,
    benched: isBenched(), follow: follow ? { key: follow.key, name: follow.name } : null });
