/**
 * Writes down how the player flies (single-player): keys, sticks and mouse, where it goes and where it should, what a boss announces
 * and what hits. Read by metrics.js, to fit the bots to a real player and to compare them; the events are in format.js, where they are
 * kept in store.js. It only watches: nothing here changes the game, and nothing draws from the map's random numbers.
 *
 * Not online, and not in a page driven by a test (navigator.webdriver) unless its address has ?playlog. &who=<name> says who plays.
 */
import { TARGET_FPS } from '../config.js';
import { controls } from '../controls/controls.js';
import { inputMode } from '../controls/inputMode.js';
import { codeMap, codeOf } from '../controls/keymap.js';
import { buttonDown } from '../controls/padLayouts.js';
import { camera } from '../core/scene.js';
import { onSettingChange, settings } from '../core/settings.js';
import { bossNow } from '../entities/bosses.js';
import { hardMode } from '../game/hardmode.js';
import { onHook, runHooks } from '../game/hooks.js';
import { onInputRelease, sessionPhase } from '../game/session.js';
import { _gpAxes, keys } from '../input.js';
import { arcade, mounted } from '../player/flightMode.js';
import { ONLINE } from '../player/online.js';
import { plane } from '../player/plane.js';
import { sight, vehicle } from '../player/vehicle.js';
import { state } from '../state.js';
import { touchDrive } from '../ui/touch.js';
import { VERSION } from './format.js';
import { openSink } from './store.js';

const PARAMS = new URLSearchParams(location.search);
const LIVE = !ONLINE && !PARAMS.has('bedroom') && (!navigator.webdriver || PARAMS.has('playlog'));
const EVERY = 0.1, CLOSE = 1.5;        // seconds between two samples; how long after a flash every step is one
const FLUSH_MS = 5000, WAITING_MAX = 4e6; // a piece goes out this often; characters that wait at most while nobody takes them
const JUMP = 60, CALM = 0.5;           // the goal is another one when it is this far from where it was; seconds between two changes
const ON = 0.5, OFF = 0.35;            // a stick is pushed, and let go
const SHOOT = { 0: 'fire', 2: 'missile' };

let status = 'new', sink = null, log = null, over = false; // status: 'new' | 'asking' | 'on' | 'none' (nobody keeps it) · over: the mission is, and what comes after it is no flight
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();
const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10, at = (v, r = r1) => v.toArray().map(r);
const mouse = { x: 0, y: 0 }, held = new Map(); // what is down now: 'by:action' → [action, by]

function put(e, more) { if (log) log.lines += `${JSON.stringify({ e, t: Math.round(log.t * 1000) / 1000, ...more })}\n`; }

function press(a, by) { const id = `${by}:${a}`; if (!log || held.has(id)) return; held.set(id, [a, by]); put('key', { a, d: 1, by }); }
function let_go(a, by) { if (held.delete(`${by}:${a}`)) put('key', { a, d: 0, by }); }
function letAllGo() { for (const [a, by] of [...held.values()]) let_go(a, by); }

let asking = null; // the last question: a setting changed meanwhile asks anew
function ask() {
    status = 'asking';
    const mine = asking = openSink();
    mine.then(s => { if (mine !== asking) return; sink = s; status = s ? 'on' : 'none'; if (!s) log = null; });
}
function begin(view) {
    held.clear(); mouse.x = mouse.y = 0;
    log = { id: Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), place: view.place, n: 0, t: 0, lines: '', sentAt: performance.now(), sending: Promise.resolve(), next: 0, close: 0, hp: state.planeHP, stage: '', goal: null, goalAt: -1, losses: 0, blow: null, locked: false, feat: null, duel: null, hits: 0, fired: 0, struck: 0 };
    const { copilot, kids, difficulty, mouseSteering, invertPitch } = settings, v = vehicle();
    put('start', { v: VERSION, id: log.id, at: new Date().toISOString(), place: view.place, draw: view.draw, seed: window.__vpSeed ?? null, hard: view.hard, story: view.story, craft: v ? v.id : mounted() ? 'mount' : arcade() ? 'jet arcade' : 'jet classic', input: inputMode().kind,
        screen: [window.innerWidth, window.innerHeight], build: '', who: (PARAMS.get('who') ?? '').slice(0, 40), settings: { flightToybox: settings.flightToybox, mouseSteering, invertPitch, copilot, kids, difficulty } });
}
function finish(result) {
    if (!log) return;
    letAllGo(); sample(); put('end', result); const l = log; log = null;
    if (sink) flush(!!result.left, l); else asking?.then(() => { if (sink) flush(false, l); }); // (over before anybody had said that he keeps it)
}

// --- Out of the page ---
/** `last`: the page may be gone in a moment. */
function flush(last = false, l = log) {
    if (!l) return;
    l.sentAt = performance.now();
    if (!sink) { if (l.lines.length > WAITING_MAX) log = null; return; } // (not known yet: finish() waits for it)
    if (!l.lines) return;
    const n = l.n++, to = sink, text = n ? l.lines : l.lines.replace('"build":""', `"build":${JSON.stringify(to.build)}`); l.lines = ''; // (what is played is known only now)
    const send = () => to.add(l.id, n, l.place, text, last).catch(e => { console.warn('playlog:', e); if (log === l && l.lines.length < WAITING_MAX) l.lines = text + l.lines; });
    if (last) send(); else l.sending = l.sending.then(send);
}

// --- What the player is at ---
const c1 = v => r2(Math.max(-1, Math.min(1, v))), key = (plus, minus) => (keys[plus] ? 1 : 0) - (keys[minus] ? 1 : 0);
/** What is asked for, by whatever hand: [pitch, roll, yaw, throttle]. */
const asked = () => { const g = _gpAxes, d = touchDrive; return [c1(key('pitchDown', 'pitchUp') + g.pitch - d.lift), c1(key('rollRight', 'rollLeft') + g.roll + d.strafe), c1(key('yawLeft', 'yawRight') + g.yaw - d.turn), c1(key('throttleUp', 'throttleDown') + g.throttleUp - g.throttleDown + d.forward)]; };
function sample() {
    sight(_o, _d);
    put('s', { p: at(plane.position), f: at(_d, r2), v: r2(state.speed), hp: Math.round(state.planeHP), g: log.goal ? at(log.goal) : null, c: asked(), m: [Math.round(mouse.x), Math.round(mouse.y)], n: [log.fired, log.struck] });
    mouse.x = mouse.y = 0; log.fired = log.struck = 0; log.next = log.t + EVERY;
}
function goal(p) {
    const l = log, was = l.goal, other = p && (!was || l.anew || was.distanceTo(p) > JUMP);
    l.goal = p ? (was ?? new THREE.Vector3()).copy(p) : null;
    if (p) l.anew = l.anew || other;
    if (!p || !l.anew || l.t - l.goalAt < CALM) return; // (two things equally near, now one and now the other: once)
    l.anew = false; l.goalAt = l.t; l.look = true; sample();
}
/** Where the new goal is on the screen, once it has been drawn with the camera in its place: at the start there was none. */
function look() {
    if (!log?.look) return; log.look = false; if (!log.goal) return;
    _n.copy(log.goal).project(camera); if (_n.z > 1) { _n.x *= -1; _n.y *= -1; } // (behind: it comes out mirrored)
    put('goal', { t: Math.round(log.goalAt * 1000) / 1000, p: at(log.goal), on: [r2(_n.x), r2(_n.y)], seen: _n.z < 1 && Math.abs(_n.x) <= 1 && Math.abs(_n.y) <= 1 });
}
function duel(d) {
    const l = log;
    if (d !== l.duel) { l.duel = d; l.hits = d?.tally.hit ?? 0; }
    const blow = d?.blowNow?.meshes ? d.blowNow : null, feat = d?.feat ?? null; // (between two blows of a combo there is only a name)
    if (d && d.tally.hit > l.hits) { l.hits = d.tally.hit; const k = l.blow?.kind ?? blow?.kind; if (k) put('tell', { k, st: 'hit' }); }
    if (blow !== l.blow) {
        if (l.blow) put('tell', { k: l.blow.kind, st: 'gone' });
        l.blow = blow; l.locked = false;
        if (blow) put('tell', { k: blow.kind, st: 'warn' });
    }
    if (blow && !l.locked && blow.stage === 'lock') { l.locked = true; sample(); put('tell', { k: blow.kind, st: 'lock' }); l.close = l.t + CLOSE; }
    if (feat !== l.feat) { if (l.feat) put('tell', { k: `feat:${l.feat.kind}`, st: 'gone' }); l.feat = feat; if (feat) put('tell', { k: `feat:${feat.kind}`, st: 'warn' }); }
}

let polled = false;
/** The pad's own buttons and sticks, as presses: once a frame. */
function pad() {
    if (polled) return; polled = true;
    if (inputMode().kind !== 'pad') return;
    for (const gp of navigator.getGamepads?.() ?? []) {
        if (!gp?.connected) continue;
        gp.buttons.forEach((b, i) => { if (buttonDown(gp, i)) press(`b${i}`, 'p'); else let_go(`b${i}`, 'p'); });
        gp.axes.slice(0, 4).forEach((v, i) => { for (const [sign, by] of [[1, '+'], [-1, '-']]) if (v * sign > ON) press(`s${i}${by}`, 'p'); else if (v * sign < OFF) let_go(`s${i}${by}`, 'p'); });
    }
}

const view = {};
if (LIVE) onHook('step', dt => {
    if (status === 'new') ask();
    if (over || status === 'none') return;
    for (const k of Object.keys(view)) delete view[k];
    runHooks('playlog', view);
    if (!view.place) { const boss = bossNow(); Object.assign(view, { place: 'islands', hard: hardMode(), stage: 0, step: boss ? boss.kind : settings.freakyMode ? 'the Plot' : 'conquest', phase: boss?.phase ?? 0, duel: boss?.duel ?? null }); }
    if (view.stage === undefined) return; // not begun yet
    if (!log) begin(view);
    log.t += dt / TARGET_FPS;
    pad();
    const now = `${view.stage}.${view.step}.${view.phase}.${!!view.rest}`;
    if (now !== log.stage) { log.stage = now; log.anew = true; put('stage', { i: view.stage, step: view.step, phase: view.phase, ...(view.rest ? { rest: true } : {}) }); }
    if (view.losses > log.losses) put('lost'); log.losses = view.losses ?? 0;
    if (state.planeHP < log.hp - 1e-6 && !state._playerDown) put('hurt', { n: r1(log.hp - state.planeHP) }); log.hp = state.planeHP;
    goal(view.goal ?? null);
    duel(view.duel ?? null);
    if (log.t >= log.next || log.t < log.close) sample();
});

if (LIVE) {
    onHook('frame', () => { polled = false; look(); if (log && performance.now() - log.sentAt > FLUSH_MS) flush(); });
    onHook('playerDown', () => put('down'));
    onHook('playerFired', weapon => { if (weapon === 'gun' && log) log.fired++; });
    onHook('unitHit', (target, amount, weapon, shooter) => { if (weapon === 'bullet' && !shooter && log) log.struck++; });
    onHook('missionEnd', result => { finish({ done: true, ...result }); over = true; });
    onHook('gameOver', ({ victory }) => { if (!victory) put('down'); finish({ done: victory, score: state.score }); }); // (flying on after it is a new flight)
    onSettingChange(k => { if (k === 'playLog') { if (sink) finish({ done: false }); log = sink = asking = null; status = 'new'; } });

    // In the capture phase: a bound key goes no further than input.js
    const playing = () => log && sessionPhase() === 'playing', actionsOf = e => codeMap(controls().keys).get(codeOf(e));
    document.addEventListener('keydown', e => { if (!e.repeat && playing()) for (const a of actionsOf(e)?.slice(0, 1) ?? []) press(a, 'k'); }, true);
    document.addEventListener('keyup', e => { if (log) for (const a of actionsOf(e)?.slice(0, 1) ?? []) let_go(a, 'k'); }, true);
    window.addEventListener('mousedown', e => { if (SHOOT[e.button] && playing()) press(SHOOT[e.button], 'm'); }, true);
    window.addEventListener('mouseup', e => { if (SHOOT[e.button]) let_go(SHOOT[e.button], 'm'); }, true);
    window.addEventListener('mousemove', e => { mouse.x += e.movementX || 0; mouse.y += e.movementY || 0; }, { capture: true, passive: true });
    for (const [type, down] of [['touchstart', true], ['touchend', false], ['touchcancel', false]]) document.addEventListener(type, e => { for (const { identifier: i } of e.changedTouches) if (!down) let_go(`touch${i % 10}`, 't'); else if (playing()) press(`touch${i % 10}`, 't'); }, { capture: true, passive: true });
    onInputRelease(letAllGo);
    window.addEventListener('pagehide', () => finish({ done: false, left: true }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}
