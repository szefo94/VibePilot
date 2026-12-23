/**
 * The co-op wave run on the page (COOP-01, COOP-03; the server runs it — server/sim/waves.mjs — and says so in WAVE, on
 * every change and as WELCOME.run for a joiner):
 *   the banner (#wave-hud, under the match banner): 'WAVE 2 / 6 · 7 enemies left' while a wave flies — the enemies this
 *     page has in the air plus those the server says are still to come in — and 'WAVE 2 CLEARED · next wave in 18 s' in
 *     the breather, counted down here from the server's number. Hidden outside a live run (the results take over).
 *   the pool (COOP-02): '♥ 5 lives' beside it — the wing's shared lives, red once there is no more than one a human.
 *   READY (D-24): in the breather a button in the banner ('READY 1 / 3'; Enter does the same while no menu is open) tells
 *     the server this pilot is ready; when every living pilot is, the next wave starts at once. Only the server counts.
 *   medkits (D-24): in the breather the server lists the kits a cleared wave left (WAVE kits). Each is drawn large — a white
 *     box with a red cross turning inside a counter-turning halo the size of the pickup radius, bobbing, under a tall beam
 *     of light (the halo and the bob hold still with reduced motion; the beam stays) — and ringed on the radar. A kit is
 *     taken on the server's word only (WAVE kit { id, by }): its model goes, and when `by` is this pilot the plane is
 *     repaired in full. No message of this page's claims a kit (T-04-21).
 *   the ground objective (D-19): in a ground wave 'DESTROY THE BASE · 2 / 5 left' under the wave, the base's units ringed on
 *     the radar as TARGET, and the wave announced as 'Wave 3: base to the south — destroy it'.
 *   the boss wave (COOP-04): the last wave reads 'FINAL WAVE — GORGAZON' with '· 2 escorts' while any of its escort wing
 *     flies (they do not gate the win), and is announced as 'Final wave: GORGAZON rises from the sea!'. The boss itself is
 *     the host's (src/mp/plot.js); a won run's results say 'boss down'.
 *   spectating (D-30): a pilot the server benched — down with the pool empty, or joined during a wave (DOWN spectate, the
 *     WAVE's `spectating`) — watches the nearest living pilot of the wing (a human first, else an allied bot): the camera
 *     that orbits a crash site orbits that plane instead, until the server's SPAWN at the breather.
 *   the announcements (D-32), on the radio as COMMAND: each new wave ('Wave 3: a wing of aces from the north' — the wing in
 *     words from the tiers the server sent, src/net/coopRun.js describeWave) and each cleared wave.
 *   the results (renderRunEnd, called by match.js for a MATCH end of kind 'run', D-28): the wing's grade in large letters,
 *     then waves, lives and time, the pilot's own XP and rank as after any match, every pilot of the wing — humans, then
 *     the allied bots with a BOT plate — and the countdown to the next run.
 *   the vote (D-26): under the results of a run lost in wave 2 or later, a small box of its own (#run-vote) asks what next —
 *     'Restart from wave 1' or 'Retry wave n' (fresh lives, the grade B at most; it needs more than half of the wing) —
 *     with the server's tally under each ('Retry 1 / 2', WAVE vote). It is a .menu-screen dialog, so the gamepad's menu
 *     navigation finds it as the dialog on top (game/session.js: D-pad moves between the two buttons, confirm votes; back
 *     does nothing — the vote cannot be dismissed, not voting is a vote for nothing), but it covers nothing: the results
 *     stay in full view above it and the flight goes on behind it. A click or a touch votes, and so do the keys 1 and 2;
 *     voting again changes the vote (the server keeps the last). Nothing is focused when it opens — a pilot's Space must
 *     not be a vote. It is removed, not hidden, when the results go: another match phase, the connection lost, the
 *     results panel put away (match.js) or a mode change (closeRunVote) — the pad then flies again.
 * In a rotation room (modeState.js) the module starts once and follows the steps: it shows and hears the run only while the step
 * in force is a wave run (a WAVE of any other step is ignored), and every switch of mode (onModeChange) clears what the last
 * run left — the run, the banner, the medkits, the bench and the camera that followed an ally, the vote box. A rotation room holds
 * no vote (the server moves on after a lost co-op step), so no box is ever opened there (retryWave).
 * Nothing is built at import (the banner's element is made when the first WAVE arrives, a medkit's three.js parts with the
 * first kit — long after the world, so no seeded draw moves). Every value of a WAVE is checked before it is used, and all
 * of it reaches the page as text (textContent), never as markup.
 */
import { localize, tr } from '../core/i18n.js';
import { BOSS_KINDS, MSG, UNIT_ID, VOTE_OPTIONS } from '../net/protocol.js';
import { COOP, SECTORS, describeObjective, describeWave } from '../net/coopRun.js';
import { net, netSend, onNet } from '../net/net.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { reducedMotion } from '../core/settings.js';
import { groundUnits } from '../entities/registry.js';
import { BOSS_TYPES } from '../entities/bosses.js';
import { _gameOverPos } from '../player/camera.js';
import { radioSay } from '../ui/questHud.js';
import { showNotification } from '../ui/notifications.js';
import { onHook } from '../game/hooks.js';
import { _healPlayer } from '../game/progression.js';
import { menuOpen } from '../game/session.js';
import { botRoster, botViews } from './bots.js';
import { remoteViews } from './remotePlanes.js';
import { curMode, onModeChange } from './modeState.js';
import { careerLines, humanRows, medalsOf, rowList } from './match.js';
import { matchKey } from './careerLink.js';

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
/** Medkits and objective units a WAVE can make the page draw, at most (the server's own bounds are 16 and a base of six with its protectors). */
const KITS_MAX = 16, TARGETS_MAX = 32;
/** A medkit on screen: everything but the beam is this many times its modelled size (the halo then spans the pickup radius), the beam's height, the bob and the turns. */
const KIT = Object.freeze({ scale: 2, beam: 120, bob: 2, bobHz: 0.8, spin: 0.9, halo: -1.4, colour: 0xff5577, css: '#ff5577' });
const TARGET_CSS = '#ffd24d';
/** A WAVE's medkits: [{ id: 'k<n>', p: [x, y, z] }] with finite points, KITS_MAX at most. */
const cleanKits = v => (Array.isArray(v) ? v.filter(k => k && typeof k.id === 'string' && /^k\d{1,6}$/.test(k.id) && Array.isArray(k.p) && k.p.length === 3 && k.p.every(n => Number.isFinite(n) && Math.abs(n) < 1e5))
    .slice(0, KITS_MAX).map(k => ({ id: k.id, p: [k.p[0], k.p[1], k.p[2]] })) : []);
/** A WAVE's ground objective: { ids: unit net ids, left, total, side } or null. */
function cleanObjective(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.ids)) return null;
    const ids = o.ids.filter(n => typeof n === 'string' && UNIT_ID.test(n)).slice(0, TARGETS_MAX);
    if (!ids.length) return null;
    return { ids, left: whole(o.left, 0, ids.length), total: whole(o.total, 1, TARGETS_MAX), side: Object.hasOwn(SECTORS, o.side) ? o.side : null };
}

let el = null, run = null, at = 0, said = '', phase = null, timer = null, shown = '';
let main = null, poolEl = null, objEl = null, readyBtn = null, readyAt = -Infinity; // the banner's parts; when this page last sent READY
const kitModels = new Map(); // kit id → { group, box, halo, y, phase }: the medkits on screen
let kitParts = null, kitClock = 0; // their shared geometries and materials, built with the first kit; the animation's own clock
let line = ''; // COMMAND's last line (tests read it: the radio panel types a line out over seconds)
/** COMMAND says `text` on the radio. */
const command = text => { line = text; radioSay(COMMAND, text); };
let benched = false, follow = null; // the server's last DOWN for this pilot said spectate; the plane the camera follows meanwhile

/** The banner's element, made on first use right after the match banner (so the stylesheet can tell when that one is away). */
function banner() {
    if (el) return el;
    el = document.createElement('div');
    el.id = 'wave-hud'; el.hidden = true; el.setAttribute('aria-live', 'polite');
    main = document.createElement('span'); main.className = 'wave-main';
    poolEl = document.createElement('span'); poolEl.className = 'wave-pool';
    objEl = document.createElement('span'); objEl.className = 'wave-objective';
    readyBtn = document.createElement('button');
    readyBtn.type = 'button'; readyBtn.className = 'wave-ready'; readyBtn.hidden = true; readyBtn.tabIndex = -1; // never focused: a game key must not press it
    readyBtn.addEventListener('click', () => { sendReady(); readyBtn.blur(); });
    el.append(main, poolEl, objEl, readyBtn);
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
        pool: whole(m.pool, 0, 999), livesUsed: whole(m.livesUsed, 0, 999), ready: pilotKeys(m.ready), spectating: pilotKeys(m.spectating),
        kits: m.state === 'breather' ? cleanKits(m.kits) : [], objective: m.kind === 'ground' ? cleanObjective(m.objective) : null,
        boss: m.kind === 'boss' && typeof m.boss === 'string' && BOSS_KINDS.includes(m.boss) && Object.hasOwn(BOSS_TYPES, m.boss) ? m.boss : null, // the boss wave's boss: a pool kind this page knows
        retried: m.retried === true }; // a run begun at a lost wave by the vote
}
/** The boss wave's boss as BOSS_TYPES has it, or null (not a boss wave, or a kind this page does not know). */
const bossDef = () => (run?.kind === 'boss' && run.boss ? BOSS_TYPES[run.boss] : null);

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
    if (run.state === 'wave' && isBenched()) return tr`SPECTATING ${follow?.name ?? 'the wing'} · WAVE ${run.w} / ${run.of}`;
    if (run.state === 'wave' && run.kind === 'boss') { const n = enemiesLeft(); return tr`FINAL WAVE — ${bossDef()?.name ?? 'THE BOSS'}${n > 0 ? tr` · ${n} escort${n === 1 ? '' : 's'}` : ''}`; } // the escort does not gate the win
    if (run.state === 'wave') { const n = enemiesLeft(); return tr`WAVE ${run.w} / ${run.of} · ${n} enem${n === 1 ? 'y' : 'ies'} left`; }
    if (run.state === 'breather') return tr`WAVE ${run.w} CLEARED · next wave in ${Math.max(0, Math.ceil((run.left - (performance.now() - at)) / 1000))} s`;
    return '';
}
function tick() {
    const text = curMode()?.objective === 'waves' ? bannerText() : '';
    if (!el && !text) return;
    const box = banner();
    if (text !== shown) { shown = text; main.textContent = text; }
    const lives = text ? tr`♥ ${run.pool} ${run.pool === 1 ? 'life' : 'lives'}` : '';
    if (poolEl.textContent !== lives) poolEl.textContent = lives;
    poolEl.classList.toggle('low', !!text && run.pool <= humans()); // no more than one life a pilot: red
    const o = text && run.state === 'wave' ? run.objective : null; // a ground wave: the base, and how much of it stands
    const base = !o ? '' : o.left > 0 ? tr`DESTROY THE BASE · ${o.left} / ${o.total} left` : tr('BASE DESTROYED · clear the sky');
    if (objEl.textContent !== base) objEl.textContent = base;
    // READY: only in the breather and only for a pilot who flies; the count is the server's
    const offer = !!text && run.state === 'breather' && !state._playerDown, mine = offer && run.ready.includes(ownKey());
    const label = offer ? tr`${mine ? '✓ ' : ''}READY ${Math.min(run.ready.length, living())} / ${living()}` : '';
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

// --- Medkits (D-24) -------------------------------------------------------------------------------------------------------

/** The medkits' shared geometries and materials, built once with the first kit (never at import: three.js draws ids from Math.random). */
function kitAssets() {
    if (kitParts) return kitParts;
    const lit = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }; // seen from afar, through the haze
    kitParts = {
        box: new THREE.BoxGeometry(6, 6, 6),
        // The red cross on the four side faces: two bars through the box front to back, two through it side to side
        bars: [new THREE.BoxGeometry(1.4, 4.4, 6.3), new THREE.BoxGeometry(4.4, 1.4, 6.3), new THREE.BoxGeometry(6.3, 4.4, 1.4), new THREE.BoxGeometry(6.3, 1.4, 4.4)],
        ring: new THREE.RingGeometry(10, 12, 40),
        beam: new THREE.CylinderGeometry(0.6, 2.5, KIT.beam, 12, 1, true),
        white: new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), red: new THREE.MeshBasicMaterial({ color: 0xff2233, fog: false }),
        glow: new THREE.MeshBasicMaterial({ color: KIT.colour, opacity: 0.9, ...lit }), shaft: new THREE.MeshBasicMaterial({ color: KIT.colour, opacity: 0.35, ...lit }),
    };
    return kitParts;
}
/** One medkit's model at `p`: the box with its cross, the halo around it and the beam over it. */
function buildKit(id, p) {
    const a = kitAssets(), group = new THREE.Group(), box = new THREE.Group(), halo = new THREE.Mesh(a.ring, a.glow), beam = new THREE.Mesh(a.beam, a.shaft);
    box.add(new THREE.Mesh(a.box, a.white), ...a.bars.map(g => new THREE.Mesh(g, a.red)));
    box.scale.setScalar(KIT.scale); halo.scale.setScalar(KIT.scale);
    beam.position.y = KIT.beam / 2 - 10; // from just under the kit to far above it
    group.add(box, halo, beam);
    group.position.set(p[0], p[1], p[2]);
    group.name = 'medkit';
    scene.add(group);
    return { id, group, box, halo, y: p[1], phase: kitModels.size * 1.3 };
}
/** The medkits on screen are exactly `list` ([{ id, p }]): new ones are built, the others taken away. */
function syncKits(list) {
    const want = new Set(list.map(k => k.id));
    for (const [id, m] of kitModels) if (!want.has(id)) { scene.remove(m.group); kitModels.delete(id); }
    for (const k of list) if (!kitModels.has(k.id)) kitModels.set(k.id, buildKit(k.id, k.p));
}
/** The kits turn and bob; with reduced motion they hold still under their beam. */
function animateKits(rawDelta) {
    if (!kitModels.size || reducedMotion()) return;
    kitClock += Math.min(0.1, +rawDelta || 0);
    for (const m of kitModels.values()) {
        m.box.rotation.y = kitClock * KIT.spin + m.phase;
        m.halo.rotation.y = kitClock * KIT.halo + m.phase; // the other way round
        m.group.position.y = m.y + KIT.bob * Math.sin(kitClock * KIT.bobHz * 2 * Math.PI + m.phase);
    }
}
/** The server's word that pilot `by` took kit `id` (WAVE kit): this pilot's plane is repaired in full — on this word and no other (T-04-21). */
function onKit(kit) {
    if (!kit || typeof kit !== 'object' || typeof kit.id !== 'string' || kit.by !== ownKey() || state._playerDown) return;
    _healPlayer(state.maxHP);
    showNotification('+ MEDKIT — full repair', true, { local: true });
}
const _wp = { x: 0, z: 0, n: 0 };
/** Radar (D-24, D-19): a ring on every medkit and on every standing unit of the base, each group named once at its middle. */
function radarBlips(blips) {
    if (!run || phase === 'end' || phase === 'warmup') return;
    const group = (points, color, label) => {
        if (!points.length) return;
        _wp.x = 0; _wp.z = 0;
        for (const p of points) { blips.push({ wx: p.x, wz: p.z, color, shape: 'ring', label }); _wp.x += p.x; _wp.z += p.z; }
        blips.push({ wx: _wp.x / points.length, wz: _wp.z / points.length, color, shape: 'square', label }); // the radar writes a name beside a square
    };
    group([...kitModels.values()].map(m => m.group.position), KIT.css, '+ MEDKIT');
    const o = run.state === 'wave' ? run.objective : null;
    if (o) group(targetPoints(o.ids), TARGET_CSS, 'TARGET');
}
const _tp = new Map(); // unit net id → its world position, as last read
/** Where the standing units `ids` of the base are on this page's map. */
function targetPoints(ids) {
    const out = [];
    for (const u of groundUnits) {
        const n = u.userData?.netId;
        if (!ids.includes(n) || !(u.userData.hp > 0)) continue;
        let p = _tp.get(n);
        if (!p) { p = new THREE.Vector3(); _tp.set(n, p); }
        out.push(u.getWorldPosition(p));
    }
    return out;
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
    if (curMode()?.objective !== 'waves') return; // a WAVE of another step of a rotation room: not this step's run
    const next = clean(m);
    if (!next) return;
    const before = run;
    run = next; at = performance.now();
    if (run.state === 'lost') noteVote(m.vote); // under the results: the wing's votes as the server counts them
    if (!before || before.w !== run.w || before.state !== run.state) readyAt = -Infinity; // another breather: the last READY's hold is not this one's
    syncKits(run.kits);
    onKit(m.kit);
    if (before && before.pool > 0 && run.pool === 0 && run.state === 'wave') command('No lives left — whoever goes down now is out until the wave is cleared');
    const key = `${run.w}:${run.state}`, again = !before && run.retried ? 'Retry — ' : ''; // the first wave this page hears of a run begun by the vote
    if (key !== said) {
        said = key;
        if (run.state === 'wave' && run.kind === 'boss') { const def = bossDef(); command(def ? tr`Final wave: ${def.name} ${def.verb}!` : 'Final wave: the boss!'); } // D-32: the boss by its name
        else if (run.state === 'wave' && run.objective) command(tr`${again}Wave ${run.w}: ${describeObjective(run.objective.side)}`); // D-32: a ground wave is named by its base
        else if (run.state === 'wave') command(tr`${again}Wave ${run.w}: ${describeWave(run.tiers)}${run.from ? tr` from the ${run.from}` : ''}`);
        else if (run.state === 'breather') command(run.kits.length ? tr`Wave cleared — medkits where it ended, next wave in ${Math.round(run.left / 1000)} s` : tr`Wave cleared — breathe, next one in ${Math.round(run.left / 1000)} s`);
    } else if (run.state === 'wave' && run.objective && before?.objective && before.w === run.w) {
        if (before.objective.left > 0 && run.objective.left === 0) command('Base destroyed — now clear the sky');
        else if (whole(m.reinforce, 0, 99) > 0) command(tr`The base called for help — ${whole(m.reinforce, 0, 99)} more${run.from ? tr` from the ${run.from}` : ''}`);
    }
    tick();
}
/** No run to show (a fresh warmup, the results, the connection lost): its medkits leave the sky. */
function clearRunView() { syncKits([]); }
/** The room switched mode: nothing of the last step's run is left — the run, its words, the bench and the followed ally, the medkits, the vote box. */
function resetRun() {
    run = null; said = ''; benched = false; follow = null; readyAt = -Infinity;
    clearRunView(); closeRunVote();
    tick();
}

/** The run in a few words for the roster chip and the scoreboard ('wave 2 / 6'), or '' without one. */
export function waveStatusText() { return run && (run.state === 'wave' || run.state === 'breather') ? tr`wave ${run.w} / ${run.of}` : ''; }

/** Called once by src/mp/index.js in a room whose mode is a wave run. */
export function startWaveHud() {
    onNet('online', m => { run = null; said = ''; benched = false; follow = null; clearRunView(); phase = m?.match?.phase ?? null; if (m?.run) apply(m.run); tick(); });
    onModeChange(resetRun);
    onNet(MSG.WAVE, apply);
    // The bench: the server's DOWN for this pilot says whether a respawn follows; its SPAWN ends it either way
    onNet(MSG.DOWN, m => { if (m?.id === net.id) { benched = m.spectate === true; follow = null; tick(); } });
    onNet(MSG.SPAWN, () => { benched = false; follow = null; tick(); });
    onHook('frame', rawDelta => { followAlly(); animateKits(rawDelta); });
    onHook('radarBlips', radarBlips);
    // Enter is READY too: a real key press, not a held one, with no menu open and the button on offer
    addEventListener('keydown', e => { if (e.key === 'Enter' && e.isTrusted && !e.repeat && !menuOpen() && el && !el.hidden && readyBtn && !readyBtn.hidden && !readyBtn.disabled) sendReady(); });
    // The match phase as match.js has it (its hook runs on every change, a WELCOME's too): the results hide the banner, and
    // a fresh warmup is a fresh run
    onHook('matchPhase', p => { phase = p; if (p === 'warmup') { run = null; said = ''; benched = false; follow = null; } if (p === 'warmup' || p === 'end') clearRunView(); tick(); });
    onNet('offline', () => { run = null; clearRunView(); tick(); });
    clearInterval(timer);
    timer = setInterval(tick, 250);
}

const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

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
    localize(el);
    el.querySelector('.me-kicker').textContent = m.won === true ? tr('RUN COMPLETE · VICTORY') : tr`RUN OVER · ${m.reason === 'time' ? 'OUT OF TIME — ' : ''}THE WING WAS LOST`;
    const box = el.querySelector('.run-grade');
    box.textContent = grade; box.setAttribute('aria-label', tr`Grade ${grade}`);
    el.querySelector('.run-stats').textContent = [tr`${done} / ${waves} waves`, ...(m.bossCleared === true ? [tr('boss down')] : []), tr`${whole(m.livesUsed, 0, 999)} ${whole(m.livesUsed, 0, 999) === 1 ? 'life' : 'lives'} used`, clock(+m.ms || 0),
        ...(m.loneWolf === true ? [tr('lone wolf')] : []), ...(m.retried === true ? [tr('retry (max B)')] : [])].join(' · ');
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
    syncVote(m); // a run lost in a wave worth retrying: the vote, under these results
}

// --- The vote after a lost run (D-26) ---------------------------------------------------------------------------------

let voteEl = null, voteId = '', voteWave = 0, chosen = null, voteWired = false; // the box, the results it belongs to, the wave a retry would begin at, this pilot's vote
let tally = { restart: 0, retry: 0, humans: 1 }; // the server's count (WAVE vote); until its first word: nobody has voted
const voteBtn = {}; // 'restart' | 'retry' → { btn, count }
/** A WAVE's `vote` as whole numbers within a room's size, or null when it is not one. */
const cleanVote = v => (v && typeof v === 'object' && !Array.isArray(v) ? { restart: whole(v.restart, 0, 32), retry: whole(v.retry, 0, 32), humans: whole(v.humans, 1, 32) } : null);
/**
 * The wave a retry of run end `m` would begin at, or 0: not a lost run, or lost where there is nothing to retry (the server holds a
 * vote from wave 2 on) — or a rotation room (net.steps is set only there), whose server holds no vote at all (the room moves on to its next step): no box there.
 */
const retryWave = m => (!net.steps && m && m.kind === 'run' && m.won === false && Number.isInteger(m.lostWave) && m.lostWave >= 2 && m.lostWave <= COOP.maxWaves ? m.lostWave : 0);

/** The box shows the server's tally and this pilot's own choice. */
function paintVote() {
    if (!voteEl) return;
    for (const v of VOTE_OPTIONS) {
        const { btn, count } = voteBtn[v], mine = chosen === v;
        count.textContent = `${mine ? '✓ ' : ''}${tr(v === 'retry' ? 'Retry' : 'Restart')} ${Math.min(tally[v], tally.humans)} / ${tally.humans}`;
        btn.classList.toggle('chosen', mine);
        btn.setAttribute('aria-pressed', String(mine));
    }
}
/** The server's tally (WAVE vote) into the box; anything that is not one changes nothing. */
function noteVote(v) {
    const next = cleanVote(v);
    if (!next || !voteEl) return;
    tally = next;
    paintVote();
}
/** This pilot votes `v` (again: the server keeps the last). The server's tally follows in a WAVE; the choice is marked at once. */
function castVote(v) {
    if (!voteEl || !VOTE_OPTIONS.includes(v)) return;
    chosen = v;
    netSend(MSG.VOTE, { v });
    paintVote();
}
/**
 * The keys 1 and 2 vote while the box is on the screen: a real key press, with no menu over the flight and nothing being
 * typed. Heard in the capture phase: input.js keeps a key the pilot has bound to an action from reaching anyone after it.
 */
function onVoteKey(e) {
    if (!voteEl || !e.isTrusted || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.key !== '1' && e.key !== '2')) return;
    if (document.body.classList.contains('menu-open') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    castVote(e.key === '1' ? 'restart' : 'retry');
}
/** The vote box for run end `m` — built once for those results — or none when `m` is no lost run with a wave to retry. */
function syncVote(m) {
    const wave = retryWave(m), id = `${matchKey(m) ?? ''}#${wave}`;
    if (!wave) { closeRunVote(); return; }
    if (voteEl && voteId === id) return; // these results have their box already (a second copy of the same end)
    closeRunVote();
    if (!voteWired) { // once, with the first box: what takes it away, and the two keys
        voteWired = true;
        onHook('matchPhase', phase => { if (phase !== 'end') closeRunVote(); });
        onNet('offline', closeRunVote);
        document.addEventListener('keydown', onVoteKey, true);
    }
    voteId = id; voteWave = wave; chosen = null; tally = { restart: 0, retry: 0, humans: humans() };
    voteEl = document.createElement('div');
    voteEl.id = 'run-vote'; voteEl.className = 'menu-screen run-vote';
    voteEl.setAttribute('role', 'dialog'); voteEl.setAttribute('aria-label', tr('Run lost — vote'));
    const panel = document.createElement('div'), ask = document.createElement('div'), row = document.createElement('div'), note = document.createElement('div'), keys = document.createElement('span');
    panel.className = 'rv-panel'; ask.className = 'rv-ask'; row.className = 'rv-row'; note.className = 'rv-note'; keys.className = 'rv-keys';
    ask.textContent = tr('Run lost — what next?');
    for (const v of VOTE_OPTIONS) {
        const btn = document.createElement('button'), label = document.createElement('span'), count = document.createElement('span');
        btn.type = 'button'; btn.className = 'rv-btn'; btn.dataset.v = v;
        label.className = 'rv-label'; count.className = 'rv-count';
        label.textContent = v === 'retry' ? tr`Retry wave ${wave}` : tr('Restart from wave 1');
        btn.append(label, count);
        // A click or a touch (detail > 0) leaves the button unfocused again — a pilot's Space or Enter must not vote; the
        // pad's confirm (a click with no pointer, detail 0) keeps its place between the two buttons
        btn.addEventListener('click', e => { castVote(v); if (e.detail > 0) btn.blur(); });
        voteBtn[v] = { btn, count };
        row.append(btn);
    }
    note.textContent = tr('Retry: fresh lives, grade B at most · needs more than half of the wing');
    keys.textContent = tr(' · keys 1 / 2');
    note.append(keys);
    panel.append(ask, row, note);
    voteEl.append(panel);
    // Back (the pad's, or Esc on a focused button) does nothing here: the vote cannot be dismissed, and it must not pause the flight
    voteEl.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation(); });
    document.body.append(voteEl);
    paintVote();
}
/** The vote box leaves the page (the results are over, the connection is lost, the mode changes): the pad's menu mode goes with it. */
export function closeRunVote() {
    if (!voteEl) return;
    voteEl.remove();
    voteEl = null; voteId = ''; voteWave = 0; chosen = null;
}
/** For tests: the vote box as it stands. */
export const _voteDebug = () => ({ open: !!voteEl, counts: { ...tally }, chosen, wave: voteWave, text: voteEl?.textContent ?? '' });

/** For tests: hand the page a WAVE as the server's would arrive, and read what the banner holds. */
export const _waveApply = m => apply(m);
export const _waveDebug = () => ({ run: run ? { ...run } : null, text: shown, hidden: !el || el.hidden, said, phase,
    pool: poolEl?.textContent ?? '', low: !!poolEl?.classList.contains('low'), ready: readyBtn ? { label: readyBtn.textContent, hidden: readyBtn.hidden, disabled: readyBtn.disabled } : null,
    benched: isBenched(), follow: follow ? { key: follow.key, name: follow.name } : null, line,
    objective: objEl?.textContent ?? '', kits: [...kitModels.values()].map(k => ({ id: k.id, inScene: k.group.parent === scene, p: k.group.position.toArray(), parts: k.group.children.length, spin: k.box.rotation.y })) });
