/**
 * Billiards and snooker with balls of pressed straw, against Kostek: the one stage of both places. The balls and the rules are pure numbers
 * (sim/billiards.js, cueRules.js), Kostek's head is sim/cueBot.js; here they get bodies, turns, a cue and a camera.
 *
 *   furnish(kind)           before the ram is boarded: tells him what he does here (player/vehicles/ram.js `field.game`)
 *   frame(stage, { … })     the stage: one game; lost, it is begun again
 *
 * Two rams are the cues: Tryk for the player, Kostek, pressed out of straw, against him. When it is his turn Tryk leaps behind the white by
 * himself and stays there, up on the cushion or a ball where one is in the way, going round the white as the player aims. Holding fire sends him
 * back for a run-up, longer and shorter as the strength swings: letting go, he charges and butts the white. How he holds his head tells the spin.
 * Whatever is potted Szufla the mole (cueMole.js) shoots out of the pocket again: into the trough of whoever potted it, or onto its spot.
 * While Kostek plays the player may walk about round the table. With the co-pilot the aim, the strength and the place of the white are found for him: one key, held, plays. The clock runs only while the player is at the table.
 *
 *   mode   'hop'    whoever is next goes to the white            'put'   the player puts the white down where he likes
 *          'aim'    the player aims · 'think', 'sight'  Kostek thinks, and takes aim where one can see it
 *          'push'   a ram charges at the white                    'roll'  the balls run · 'said'  a moment to read what it was · 'over'
 */
import { _playCue, playDown, playRebirth } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { kids } from '../../game/kids.js';
import { copilot } from '../../player/copilot/mode.js';
import { field, hooves } from '../../player/vehicles/ram.js';
import { KOSTEK, NOSE, ramModel } from '../../player/vehicles/ramModel.js';
import { addShake } from '../../effects/shake.js';
import { LEAN, SPIN, STRONGEST, WEAKEST, advance, newLog, sightLine, stacked, strike } from '../../sim/billiards.js';
import { LEVELS, think } from '../../sim/cueBot.js';
import { baulk, begin, isRed, judge, legal, mayPut, newGame, settle } from '../../sim/cueRules.js';
import { state } from '../../state.js';
import { bestOf } from '../catalog.js';
import { banner } from '../hud.js';
import { mole } from './cueMole.js';
import { BED, FACE, chalk, hoops, pressedBall } from './cueModels.js';
import { panel } from './cuePanel.js';
import { RAIL, troughAt, parkOf, tableOf } from './cuePlace.js';
import { ending, onNow, verdict } from './cueTexts.js';

const F = groundLevel, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - (1 - k) ** dt, smooth = k => k * k * (3 - 2 * k);
const HOP = 40, SWING = 74, REST = 9, RUN = 120, STAY = 34, FINE = Object.freeze({ mouse: 0.3, keys: 0.13, turn: 0.02 }), SPINS = ['plain', 'follow', 'draw'], ADVICE = 3, STRAW = [0.93, 0.76, 0.4];
/** The strength for a bar this long, and back: more room among the soft shots. */
export const speedOf = p => WEAKEST + (STRONGEST - WEAKEST) * p ** 1.6, powerOf = v => clamp((v - WEAKEST) / (STRONGEST - WEAKEST), 0, 1) ** (1 / 1.6);
/** How a ram holds his head: [while he aims, when he butts]. High for a white that runs on, low for one that comes back. */
const HEADS = Object.freeze({ plain: [0.3, 0.95], follow: [-0.2, 0.62], draw: [0.85, 1.25] }), spinName = v => SPINS.find(k => SPIN[k] === v) ?? 'plain';
const PARAMS = new URLSearchParams(globalThis.location?.search ?? '');
let site = null; // what furnish() has set up
export const cue = () => site;

// --- The two rams ----------------------------------------------------------------------------------------------------------------------
/** Whoever stands at the table: { x, y: over the ground, z, yaw, pose: ramModel.js }, on his way from one place to another in a leap. */
const actor = ([x, z, yaw]) => ({ x, z, y: 0, yaw, pose: { head: 0, tip: 0, air: 0, paw: false }, from: null, to: null, k: 1 });
function hop(o, to) { o.from = { x: o.x, z: o.z, y: o.y, yaw: o.yaw }; o.to = to; o.k = 0; _playCue('hop'); }
function stepHop(o, dt) {
    if (o.k >= 1) return false; o.k = Math.min(1, o.k + dt / HOP); const k = smooth(o.k), { from, to } = o, high = 60 + Math.hypot(to.x - from.x, to.z - from.z) * 0.12;
    o.x = from.x + (to.x - from.x) * k; o.z = from.z + (to.z - from.z) * k; o.y = from.y + (to.y - from.y) * k + high * 4 * o.k * (1 - o.k); o.yaw = from.yaw + wrap(to.yaw - from.yaw) * k; Object.assign(o.pose, { head: 0, tip: -0.5 * Math.cos(o.k * Math.PI), air: 1, paw: false });
    if (o.k >= 1) { o.pose.tip = o.pose.air = 0; _playCue('land'); for (let i = 0; i < 8; i++) emit(PUFF, o.x + (Math.random() - 0.5) * 40, F + o.y + 3, o.z + (Math.random() - 0.5) * 40, { vy: 10, life: 0.6, s0: 5, s1: 14, color: STRAW, a: 0.4 }); return false; }
    return true;
}
/** How high a ram stands there: on the grass, up on a cushion, or on a ball. */
function under(s, x, z) {
    const { a, b, r } = s.game.table, m = Math.max(Math.abs(x) - a, Math.abs(z) - b); let y = m > -20 && m < RAIL.w + 16 ? RAIL.h + 1 : 0;
    for (const o of s.game.balls) if (o.id && !o.down && Math.hypot(o.x - x, o.z - z) < r + 17) y = Math.max(y, 1.8 * r + (o.h ?? 0) * FACE);
    return y;
}
/** Behind the white, looking along `angle`, `gap` between his brow and the ball. */
function dock(s, angle, gap = REST, w = s.game.balls[0]) { const d = s.game.table.r * 0.9 + NOSE + gap, x = w.x - Math.sin(angle) * d, z = w.z - Math.cos(angle) * d; return { x, z, y: under(s, x, z), yaw: angle }; }
/** The longest run-up there is behind the white: over the cushion and beyond, but not into the trough with the potted balls. */
function room(s, angle) {
    let gap = REST + 14; for (; gap < RUN; gap += 6) { const { x, z } = dock(s, angle, gap + 6); if ([0, 1].some(i => { const [cx, cz, cw] = troughAt(s.kind, i); return Math.abs(x - cx) < cw / 2 + 24 && Math.abs(z - cz) < 50; })) break; }
    return gap;
}
const runUp = (s, angle, p) => REST + (room(s, angle) - REST) * p;
function stand(s, o, angle, gap, dt, spin, { w, charge = 0, quick = 0.22 } = {}) {
    const at = dock(s, angle, gap, w), [idle, butt] = HEADS[spin]; let { y } = at; if (charge) y = Math.max(y, under(s, at.x + Math.sin(angle) * 26, at.z + Math.cos(angle) * 26)); // up in time
    o.x = at.x; o.z = at.z; o.yaw = at.yaw; o.y += (y - o.y) * ease(quick, dt); s.gap = gap;
    const near = charge ? clamp(1.4 - gap / 60, 0, 1) : 0; Object.assign(o.pose, { head: idle + (butt - idle) * Math.max(charge ? 0.5 : 0, near), tip: near * Math.min(0.75, o.y / 48), air: 0, paw: !charge });
}

// --- Setting up --------------------------------------------------------------------------------------------------------------------------
const NAMES = { flare: 'ADVICE' }, LABELS = { shoot: 'CHARGE', missile: 'SPIN', bomb: 'RULES', flare: 'ADVICE' };
export function furnish(kind) {
    const rival = ramModel(KOSTEK), s = site = {
        kind, game: null, mode: 'wait', t: 0, me: actor(parkOf(kind)[0]), him: actor(parkOf(kind)[1]), rival, balls: new Map(), falling: [], angle: 0, view: 0.32, spin: 'plain', charge: null, held: true, input: null, advice: null, mark: null, log: null, acc: 0, shot: null, free: 0, eye: new THREE.Vector3(0, F + 700, -900), look: new THREE.Vector3(0, F, 0),
        line: chalk(90), ghost: hoops(3), rings: hoops(18), panel: panel(kind), tips: new Set(), quick: false, ran: 0, gap: REST, far: 0, after: 0, striker: null, clop: 0, last: { x: 0, z: 0 },
    };
    s.mole = mole(root => scene.add(root), tableOf(kind).r / 17);
    scene.add(rival.root, s.line.mesh, s.ghost.mesh, s.rings.mesh);
    field.game = {
        fly: (t, dt, input) => flyRam(s, t, dt, input), camera: (dt, cam) => film(s, dt, cam), use: action => press(s, action), get held() { return atTable(s); }, pose: s.me.pose,
        names: NAMES, labels: LABELS, ammo: { gun: { max: 1, reload: 1 }, missile: { max: 1, reload: 1 }, bomb: { max: 1, reload: 1 }, flare: { max: ADVICE, reload: Infinity } },
        keys: [['yawLeft yawRight', 'Go round the white ball'], ['rollLeft rollRight Mouse', 'Aim finely'], ['throttleUp throttleDown', 'Look from lower or higher'], ['fire', 'Hold it: he takes a run-up, a longer one for a harder shot. Let go: he charges'], ['missile', 'Spin: none, top or back'], ['flares', 'Advice: a good shot for this moment, three in a game'], ['bomb', 'The rules on a card']],
        touchHint: ['Left stick: go round the white ball, look from higher', 'Drag on the right: aim finely', 'CHARGE: hold it, and let go when the run-up is as long as you want', 'ADVICE: a good shot, three in a game', 'RULES: the card with the rules'],
    };
    return s;
}
const atTable = s => s.me.k < 1 || ((s.mode === 'aim' || s.mode === 'push') && s.game.turn === 0) || (s.striker === 0 && (s.mode === 'roll' || s.mode === 'said'));
const level = run => { const best = bestOf(run.place)?.stars ?? 0, base = kids() ? 0 : best >= 3 ? 2 : best >= 1 ? 1 : 0; return ['easy', 'fair', 'good'].includes(PARAMS.get('bot')) ? ['easy', 'fair', 'good'].indexOf(PARAMS.get('bot')) : Math.max(0, base - run.losses); };

/** A new game: everything back where it begins. */
function deal(s, run) {
    for (const b of s.balls.values()) scene.remove(b.mesh); s.balls.clear(); s.falling.length = 0; s.potted = [0, 0]; s.mole.clear();
    s.level = level(run); s.game = newGame(s.kind, { first: 0, reds: clamp(Number(PARAMS.get('reds')) || 15, 1, 15) });
    for (const o of s.game.balls) { const b = pressedBall(s.kind, o.id, s.game.table.r); if (o.base || o.set) b.lay(-Math.PI / 4 - LEAN); b.show(o.x, o.z, (o.h ?? 0) * FACE); scene.add(b.mesh); s.balls.set(o.id, b); }
    state.flareAmmo = state.flareMaxAmmo = ADVICE; s.wait = 0; s.over = null; s.done = false; s.shot = null; s.log = null; next(s);
}
const nearestOn = s => { const w = s.game.balls[0], on = legal(s.game); let best = null, d = Infinity; for (const o of s.game.balls) if (on.includes(o.id) && !o.down && !o.set) { const q = Math.hypot(o.x - w.x, o.z - w.z); if (q < d) { d = q; best = o; } } return best; };
const towards = (s, o) => Math.atan2(o.x - s.game.balls[0].x, o.z - s.game.balls[0].z);

/** The next turn begins. */
function next(s) {
    const { game } = s; begin(game); s.t = 0; s.spin = 'plain'; s.charge = null; s.held = true; s.mark = null; s.advice = null; s.quick = false; s.ran = 0; s.free = 0; s.gap = REST;
    if (s.game.turn === 0) {
        if (game.hand) { s.mode = 'put'; if (!game.breaks) tipOnce(s, 'hand', 'The white is in your hand', game.hand === 'D' ? 'Move it about inside the D with the keys you walk with, and press [fire] to put it down.' : 'Move it about with the keys you walk with, and press [fire] to put it down.'); if (copilot()) askFor(s); } else toAim(s);
    } else { s.mode = 'think'; s.mind = think(game, LEVELS[['easy', 'fair', 'good'][s.level]]); s.shot = null; }
}
function toAim(s) { const o = nearestOn(s); s.angle = s.game.breaks && s.kind === 'pool' ? Math.PI / 2 - Math.atan2(-s.game.balls[0].z, s.game.table.a / 2 - s.game.balls[0].x) : o ? towards(s, o) : Math.PI / 2; s.mode = 'aim'; s.held = !copilot(); s.advice = null; hop(s.me, dock(s, s.angle)); if (copilot()) askFor(s); }
function tipOnce(s, id, title, text) { if (s.tips.has(id)) return; s.tips.add(id); banner(title, text); }
/** Advice: thought out over the next frames, then the aim glides there. */
function askFor(s) { if (s.advice) return false; s.advice = { mind: think(s.game, { hand: 0, pace: 0, looks: 8, tidy: false }), shot: null }; return true; }

function ponder(s) { if (s.advice.shot) return; const n = s.advice.mind.next(); if (n.done) s.advice.shot = n.value; }

function press(s, action) {
    if (action === 'bomb') { s.panel.rules(!s.panel.shown()); s.first = false; return; }
    if (s.mode !== 'aim' || s.me.k < 1) return;
    if (s.charge !== null && action !== 'fire') { s.charge = null; s.held = true; return; } // any other key takes it back
    if (action === 'missile') { s.spin = SPINS[(SPINS.indexOf(s.spin) + 1) % 3]; _playCue('tick'); }
    if (action === 'flares' && (state.flareAmmo > 0 || copilot()) && askFor(s) && !copilot()) state.flareAmmo--;
}

// --- The player at the table ----------------------------------------------------------------------------------------------------------------
function flyRam(s, t, dt, input) {
    const { me } = s; s.input = input; if (!s.game) return true;
    if (s.first && innerHeight <= 480 && (input.fire || Math.abs(input.turn) + Math.abs(input.forward) > 0.2)) { s.first = false; s.panel.rules(false); } // (a small screen: the card lies over the table)
    if (s.mode === 'put' && s.game.turn === 0) { carry(s, dt, input); if (me.k >= 1) { t.x = me.x; t.z = me.z; t.y = me.y; t.heading = me.yaw; return true; } }
    if (!atTable(s)) { if (Math.abs(input.forward) > 0.1 || Math.abs(input.turn) > 0.1) s.free = 200; else s.free = Math.max(0, s.free - dt); me.x = t.x; me.z = t.z; me.y = 0; me.yaw = t.heading; Object.assign(me.pose, { head: 0, tip: 0, air: 0, paw: false }); return false; }
    if (!stepHop(me, dt) && s.mode === 'aim') aim(s, dt, input); else if (s.mode === 'push') push(s, me, dt); else if (me.k >= 1 && s.striker === 0) recoil(s, me, dt);
    t.x = me.x; t.z = me.z; t.y = me.y; t.heading = me.yaw; return true;
}
function carry(s, dt, input) {
    const { game } = s, w = game.balls[0], { a, b, r } = game.table, step = 5.5 * dt, d = baulk(game.table);
    let x = w.x - (input.turn * step + input.mouseX * 190), z = w.z + input.forward * step + input.mouseY * 190; // (seen from the side where the rams wait: right is towards −x)
    if (game.hand === 'D') { x = Math.min(x, d.x); const q = Math.hypot(x - d.x, z), k = Math.min(1, d.r / (q || 1)); x = d.x + (x - d.x) * k; z *= k; } else { x = clamp(x, r - a, a - r); z = clamp(z, r - b, b - r); }
    s.balls.get(0).roll((x - w.x) / dt, (z - w.z) / dt, dt); w.x = x; w.z = z; s.fits = mayPut(game, x, z);
    const lead = copilot() && s.advice; if (lead) { ponder(s); if (!s.advice.shot) return; const { put } = s.advice.shot; if (input.fire && put && mayPut(game, put.x, put.z)) { w.x = put.x; w.z = put.z; s.fits = true; } } // (whoever is helped finds a good place by pressing the key)
    if (!input.fire) s.held = false; else if (!s.held || lead) { s.held = true; if (s.fits) { _playCue('land'); toAim(s); } else { _playCue('no'); banner('Not there', 'Another ball is in the way.'); } }
}
function aim(s, dt, input) {
    const quiet = copilot() ? 0 : 1; if (s.charge === null) {
        const by = -(input.turn * Math.abs(input.turn) * FINE.turn * dt + input.mouseX * (input.byKeys ? FINE.keys : FINE.mouse)); s.angle = wrap(s.angle + by); if (Math.abs(by) > 0.002) { s.mark = null; if (s.advice?.shot) s.advice = null; }
        s.view = clamp(s.view + input.forward * -0.012 * dt * quiet + input.mouseY * 0.25, 0, 1);
    }
    if (s.advice && !s.advice.shot) { ponder(s); if (s.advice.shot) { s.spin = SPINS.find(k => SPIN[k] === s.advice.shot.spin) ?? 'plain'; s.mark = powerOf(s.advice.shot.speed); } }
    if (s.advice?.shot && s.charge === null) { const off = wrap(s.advice.shot.angle - s.angle); s.angle = Math.abs(off) < 0.0004 ? s.advice.shot.angle : wrap(s.angle + off * ease(0.16, dt)); }
    if (copilot() && s.mark !== null && s.charge !== null && s.charge / SWING >= s.mark + 0.06) { shoot(s, { angle: s.angle, speed: speedOf(s.mark), spin: SPIN[s.spin] }); s.charge = null; return; } // (one key, held, is enough)
    if (!input.fire) { if (s.charge !== null && !s.held) { if (s.charge > 3) shoot(s, { angle: s.angle, speed: speedOf(powerNow(s)), spin: SPIN[s.spin] }); s.charge = null; } s.held = false; }
    else if (!s.held && !(copilot() && s.advice && !s.advice.shot)) { if (s.charge === null) { s.charge = 0; if (s.advice?.shot) s.angle = s.advice.shot.angle; } s.charge += dt; }
    stand(s, s.me, s.angle, s.charge === null ? s.gap + (REST - s.gap) * ease(0.2, dt) : s.gap + (runUp(s, s.angle, powerNow(s)) - s.gap) * ease(0.5, dt), dt, s.spin);
}
/** The strength swings from soft to hard and back; for whoever is helped it stops at what is advised. */
function powerNow(s) { const k = (s.charge % (2 * SWING)) / SWING, p = k > 1 ? 2 - k : k; return copilot() && s.mark !== null ? Math.min(s.mark, s.charge / SWING) : p; }

function shoot(s, shot) { s.shot = shot; s.rush = 2.5; s.mode = 'push'; s.line.end(0); s.ghost.end(0); s.panel.rules(false); if (shot.speed > STRONGEST * 0.45) _playCue('baa', shot.speed / STRONGEST); }
/** The charge: faster and faster, brow down, into the white. */
function push(s, o, dt) {
    const { shot, game } = s, w = game.balls[0], { r } = game.table, sx = Math.sin(shot.angle), sz = Math.cos(shot.angle), v = shot.speed / STRONGEST;
    s.rush = Math.min(6 + 11 * v, s.rush + (0.55 + 0.75 * v) * dt); stand(s, o, shot.angle, Math.max(-3, s.gap - s.rush * dt), dt, spinName(shot.spin), { charge: 1, quick: 0.42 }); if (s.gap > -3) return;
    s.butted = { x: w.x, z: w.z }; s.striker = game.turn; s.after = 0; strike(w, shot.angle, shot.speed, shot.spin); s.log = newLog(); s.acc = 0; s.ran = 0; s.mode = 'roll'; s.fell = null; _playCue('hit', v); addShake(0.03 + 0.16 * v * v);
    const x = w.x - sx * r, z = w.z - sz * r; for (let i = 0; i < 6 + shot.speed * 0.6; i++) emit(PUFF, x, F + r, z, { vx: (Math.random() - 0.5) * 60, vy: Math.random() * 40, vz: (Math.random() - 0.5) * 60, life: 0.7, s0: 3, s1: 9, color: STRAW, a: 0.6, g: 40 });
    if (v > 0.5) for (let i = 0; i < 5; i++) emit(GLOW, x, F + r + 16, z, { vx: (Math.random() - 0.5) * 70, vy: 30 + Math.random() * 40, vz: (Math.random() - 0.5) * 70, life: 0.7, s0: 5, s1: 1, color: [1, 0.85, 0.4], a: 1, g: 50 }); // he sees stars
    s.leave = 26;
}
/** What the blow does to himself: thrown back a little, then he shakes his head and looks after the white. */
function recoil(s, o, dt) {
    s.after += dt; const k = Math.min(1, s.after / 16), v = s.shot.speed / STRONGEST, gap = -3 + (REST + 3 + 10 * v) * Math.sin(k * Math.PI / 2); stand(s, o, s.shot.angle, gap, dt, 'plain', { w: s.butted });
    o.pose.head = 0.95 * (1 - k) + 0.1 + 0.3 * v * Math.sin(s.after * 0.7) * Math.max(0, 1 - s.after / 40); o.pose.tip = -0.16 * v * Math.sin(k * Math.PI); o.pose.paw = false;
}

// --- Kostek -----------------------------------------------------------------------------------------------------------------------------------
function rivalTurn(s, dt) {
    const { him, game } = s;
    if (s.mode === 'think') {
        s.t += dt; if (!s.shot) { const n = s.mind.next(); if (n.done) s.shot = n.value; else return; }
        if (s.t < 45) return; const w = game.balls[0], { put } = s.shot; if (put) { const d = Math.hypot(put.x - w.x, put.z - w.z), k = Math.min(1, 9 * dt / (d || 1)); s.balls.get(0).roll((put.x - w.x) * k / dt, (put.z - w.z) * k / dt, dt); w.x += (put.x - w.x) * k; w.z += (put.z - w.z) * k; if (d > 0.5) return; w.x = put.x; w.z = put.z; }
        s.wide = (Math.random() < 0.5 ? -1 : 1) * 0.3; s.gap = REST; hop(him, dock(s, s.shot.angle + s.wide)); s.mode = 'sight'; s.t = 0; return;
    }
    if (s.mode !== 'sight' || stepHop(him, dt)) return; // he takes aim: past it and back, then he takes his run-up and goes
    s.t += dt; const k = clamp(s.t / 62, 0, 1), off = s.wide * (1 - smooth(k)) * Math.cos(k * 4.4), draw = smooth(clamp((s.t - 64) / 30, 0, 1)) * powerOf(s.shot.speed); s.angle = s.shot.angle + off; stand(s, him, s.angle, runUp(s, s.angle, draw), dt, spinName(s.shot.spin)); if (s.t > 102) shoot(s, s.shot);
}

// --- The balls run, and what it was -----------------------------------------------------------------------------------------------------------------
function roll(s, dt) {
    const { game, log } = s; s.acc = Math.min(4, s.acc + dt); let going = true;
    while (s.acc >= 1 && going) {
        s.acc--; s.ran++; const down = log.potted.length, knocks = log.knocks, rails = log.rails, stood = stacked(game.balls), high = game.balls.filter(o => o.up && !o.down); log.hardest = 0; log.thud = 0; going = advance(game.table, game.balls, log);
        if (log.knocks > knocks) _playCue('knock', clamp(log.hardest / 20, 0.03, 1)); if (log.rails > rails) _playCue('rail', clamp(log.thud / 20, 0.03, 1));
        if (stood && !stacked(game.balls)) { s.fell = s.ran; _playCue('tumble'); addShake(0.12); }
        for (const o of high) if (!o.up && !o.down) { _playCue('land'); for (let i = 0; i < 5; i++) emit(PUFF, o.x + (Math.random() - 0.5) * 40, F + 4, o.z + (Math.random() - 0.5) * 40, { vx: (Math.random() - 0.5) * 50, vy: 10 + Math.random() * 16, vz: (Math.random() - 0.5) * 50, life: 0.7, s0: 4, s1: 13, color: STRAW, a: 0.45 }); }
        for (const o of game.balls) if (!o.down && !o.set) { const v = Math.hypot(o.vx, o.vz), k = o.up ? Math.max(1.4, 5 / (v || 1)) : 0; s.balls.get(o.id).roll(k ? o.vx * k : o.wx, k ? o.vz * k : o.wz, 1); } // (in the air they tumble)
        for (const id of log.potted.slice(down)) { const o = game.balls.find(q => q.id === id); s.falling.push({ o, b: s.balls.get(id), t: 0, x: o.x, z: o.z }); _playCue('pot'); sparkle(new THREE.Vector3(o.pocket.x, F + 12, o.pocket.z), STRAW, 14); }
    }
    if (!going && !s.falling.length) judged(s);
}
function judged(s) {
    const { game, log } = s, who = game.turn, v = judge(game, log), says = verdict(game, v, who); s.verdict = v; s.mode = 'said'; s.t = says || v.over !== null ? (says && v.foul ? 150 : 80) : 30;
    if (v.over !== null) { s.over = v; s.why = ending(game, v); }
    const { potted } = log, from = new Map(game.balls.map(o => [o.id, o.pocket])); for (const id of potted) if (id && !v.spots.includes(id) && !staysDown(s, id)) toTrough(s, game.balls.find(o => o.id === id));
    settle(game, v); for (const id of [0, ...v.spots]) if (potted.includes(id)) { const o = game.balls.find(q => q.id === id), { x, z } = from.get(id); s.mole.give(s.balls.get(id), x, z, () => ({ x: o.x, z: o.z, y: 0 }), true); } else if (id || v.hand) drop(s, id);
    if (s.over) { if (v.over === 0) { playRebirth(); banner('You have won!', s.why); for (let i = 0; i < 60; i++) emit(GLOW, (Math.random() - 0.5) * 900, F + 60 + Math.random() * 160, (Math.random() - 0.5) * 500, { vy: 60 + Math.random() * 90, life: 1.8, s0: 7, s1: 2, color: [[1, 0.8, 0.3], [1, 0.4, 0.3], [0.5, 0.9, 1]][i % 3], a: 1, g: 60 }); s.t = 150; } else { banner('Kostek has won', s.why); s.t = 130; } return; }
    if (says) banner(...says); if (v.foul) playDown(); else if (v.keep) _playCue(who ? 'tick' : 'good');
}
/** Is it sure, before the shot is judged, that this ball will not come back? */
const staysDown = (s, id) => (s.kind === 'pool' ? id !== 0 && id !== 8 : isRed(id));
/** The mole shoots it into the trough of whoever has potted it, a row along it and the next on top. */
function toTrough(s, o) {
    const who = s.game.turn, { r } = s.game.table, [x, z, w] = troughAt(s.kind, who), n = s.potted[who]++, row = Math.floor((w - 12) / (2 * r + 0.5)), up = Math.floor(n / row), dir = who ? 1 : -1; o.trough = who;
    const goal = { x: x + dir * (w / 2 - r - 7 - (n % row + (up % 2) * 0.5) * (2 * r + 0.5)), z, y: BED + up * r * 1.76, yaw: who ? 0 : Math.PI }; s.mole.give(s.balls.get(o.id), o.pocket.x, o.pocket.z, () => goal);
}
function drop(s, id) { const b = s.balls.get(id); b.mesh.visible = true; b.high = 110; }

// --- Every step -------------------------------------------------------------------------------------------------------------------------------------------
function draw(s, dt) {
    const { game } = s; for (let i = s.falling.length - 1; i >= 0; i--) { // down the pocket
        const f = s.falling[i], k = Math.min(1, (f.t += dt) / 20); f.b.show(f.x + (f.o.pocket.x - f.x) * Math.min(1, k * 2), f.z + (f.o.pocket.z - f.z) * Math.min(1, k * 2), -70 * k * k); if (k >= 1) { f.b.mesh.visible = false; s.falling.splice(i, 1); if (staysDown(s, f.o.id)) toTrough(s, f.o); }
    }
    const on = s.mode === 'roll' ? s.acc : 0; for (const o of game.balls) { const b = s.balls.get(o.id); if (o.down || b.held) continue; if (b.high > 0) { b.high = Math.max(0, b.high - 5 * dt); if (!b.high) _playCue('land'); } if (s.mode !== 'roll') b.roll(0, 0, dt); b.show(o.x + o.vx * on, o.z + o.vz * on, (b.high ?? 0) + (o.h ?? 0) * FACE); }
    if (game.turn === 1 && (s.mode === 'sight' || s.mode === 'push')) { if (s.mode === 'push') push(s, s.him, dt); } else if (s.him.k < 1) stepHop(s.him, dt); else if (s.striker === 1 && (s.mode === 'roll' || s.mode === 'said')) recoil(s, s.him, dt);
    const { rival, him, last } = s, gone = Math.hypot(him.x - last.x, him.z - last.z), fore = (him.x - last.x) * Math.sin(him.yaw) + (him.z - last.z) * Math.cos(him.yaw); last.x = him.x; last.z = him.z; if (s.mode === 'think' && him.k >= 1) him.pose.paw = true;
    rival.root.position.set(him.x, F + him.y, him.z); rival.root.rotation.y = him.yaw; rival.step(dt, him.pose.air || gone > 60 ? 0 : Math.sign(fore || 1) * gone, him.pose); if (!him.pose.air) s.clop = hooves(rival.beat, s.clop, him.x, him.y, him.z, gone / dt);
    // On the cloth: what may be hit, where the white will go, what the ball it meets will do
    let k = 0; const mine = game.turn === 0 && (s.mode === 'aim' || s.mode === 'put'), his = game.turn === 1 && s.mode === 'sight' && s.him.k >= 1, beat = 1 + 0.07 * Math.sin(performance.now() / 190); if (mine) for (const id of legal(game)) { const o = game.balls.find(q => q.id === id); if (!o.set) s.rings.set(k++, o.x, o.z, game.table.r * 1.42 * beat, 0xffffff); } s.rings.end(k);
    if (s.mode === 'put' && game.turn === 0) { const w = game.balls[0]; s.ghost.set(0, w.x, w.z, game.table.r * 1.7, s.fits ? 0x7fe08a : 0xff4a3a); s.ghost.end(1); }
    if ((mine && s.mode === 'aim' && s.me.k >= 1) || his) lines(s, his); else { s.line.end(0); if (s.mode !== 'put') s.ghost.end(0); }
}
function lines(s, his) {
    const { game } = s, { r } = game.table, w = game.balls[0], at = sightLine(game.table, game.balls, w.x, w.z, s.angle); let n = 0;
    const dashes = (x, z, a, from, to, hex, width) => { for (let d = from; d < to && n < 90; d += 30) s.line.set(n++, x + Math.sin(a) * d, z + Math.cos(a) * d, a, Math.min(17, to - d), width, hex); };
    dashes(w.x, w.z, s.angle, r + 6, at.far - r * 0.2, his ? 0xffb04a : 0xffffff, 3); s.ghost.set(0, at.x, at.z, r, his ? 0xffb04a : 0xffffff); s.ghost.end(1);
    if (at.hit) { const ok = legal(game).includes(at.hit.id), long = (copilot() || kids() ? 420 : 240) * Math.max(0.15, at.full); dashes(at.hit.x, at.hit.z, at.dir, r + 6, r + 6 + long, ok ? 0xffd23a : 0xff4a3a, 4); if (at.off !== null) dashes(at.x, at.z, at.off, r + 4, r + 70, 0xbfe0ff, 2); }
    else dashes(at.x, at.z, at.off, r, r + 150, 0xbfe0ff, 2);
    s.line.end(n); s.sees = at.hit?.id ?? null;
}

const _to = new THREE.Vector3(), _at = new THREE.Vector3();
/** Behind the white while the player aims, near Kostek when he charges, at the pile when it is about to fall, over the whole table while balls run or he thinks; the ram's own when he walks about. */
function film(s, dt, cam) {
    if (!s.game) return false; const { a, b } = s.game.table, w = s.game.balls[0], aims = s.game.turn === 0 && (s.mode === 'aim' || s.mode === 'push' || (s.mode === 'roll' && s.leave > 0)); if (s.leave > 0) s.leave -= dt;
    if (!aims && s.free > 0 && s.mode !== 'put') { s.eye.copy(cam.position); return false; }
    let k = 0.07; const heap = s.mode === 'roll' && s.game.breaks && s.ran - (s.fell ?? 60) < 80; if (aims && !(heap && s.ran > 5)) { s.far += (Math.max(0, s.gap - REST) - s.far) * ease(0.18, dt); const v = s.view, back = 215 + 170 * v - 150 * v * v + 0.8 * s.far, up = 74 + 560 * v ** 1.35 + 0.9 * s.me.y + 0.28 * s.far, on = 210 - 90 * v, sx = Math.sin(s.angle), sz = Math.cos(s.angle); _to.set(w.x - sx * back, F + up, w.z - sz * back); _at.set(w.x + sx * on, F + 12, w.z + sz * on); k = s.me.k < 1 ? 0.09 : 0.3; if (s.mode === 'roll') { _to.copy(s.eye); _at.copy(s.look); } }
    else if (s.game.turn === 1 && ((s.mode === 'sight' && s.him.k >= 1) || s.mode === 'push' || (s.mode === 'roll' && s.leave > 0 && !heap))) { // Kostek's charge, from beside and behind him
        const q = (s.shot?.angle ?? s.angle) + 0.5, sx = Math.sin(q), sz = Math.cos(q); _to.set(w.x - sx * 330, F + 215, w.z - sz * 330); _at.set(w.x + Math.sin(q - 0.5) * 60, F + 10, w.z + Math.cos(q - 0.5) * 60); k = 0.055; if (s.mode === 'roll') { _to.copy(s.eye); _at.copy(s.look); }
    } else if (heap) { _to.set(a / 2 - 330, F + 215, -210); _at.set(a / 2 + 60, F + 45, 0); k = 0.13; // the pile comes down
    } else { const wide = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, far = Math.max((a + 130) / wide + b * 0.55, (b + 260) / Math.tan(cam.fov * Math.PI / 360) * 0.86); _to.set(0, F + far * 0.86, -far * 0.66); _at.set(0, F, -b * 0.2); }
    s.eye.lerp(_to, ease(k, dt)); s.look.lerp(_at, ease(k * 1.2, dt)); cam.position.copy(s.eye); cam.lookAt(s.look); return true;
}

export function frame(stage, { run, lose }) {
    const s = site; run.place ??= new URLSearchParams(location.search).get('toybox'); deal(s, run); run.room.cue = s;
    if (!bestOf(run.place)) { s.first = true; s.panel.rules(true); }
    const again = () => { run.times[run.task] = run.quick[run.task] = 0; s.over = null; s.me = actor(parkOf(s.kind)[0]); s.him = actor(parkOf(s.kind)[1]); deal(s, run); };
    return {
        step(dt, sec) {
            const { game } = s, mine = game.turn === 0 && (s.mode === 'put' || (s.mode === 'aim' && s.me.k >= 1)); if (!mine) { run.times[run.task] -= sec; run.quick[run.task] -= sec * run.quickRate; } // the clock is the player's own
            s.quick = !mine && !!s.input?.fire && !s.held; if (!s.input?.fire && s.mode !== 'aim' && s.mode !== 'put') s.held = false; const go = s.quick ? dt * 2.6 : dt; s.mole.step(go);
            if (s.done) { draw(s, dt); return; }
            if (game.turn === 1 && s.mode !== 'roll' && s.mode !== 'said') rivalTurn(s, go);
            if (s.mode === 'roll') { roll(s, go); if (s.mode === 'roll' && s.ran > STAY) home(s, game.turn ? s.him : s.me, game.turn); }
            else if (s.mode === 'said' && (s.t -= go) <= 0 && !s.mole.busy(!!s.over)) {
                home(s, s.me, 0); home(s, s.him, 1);
                if (s.over?.over === 0) s.done = true; else if (s.over) { const why = s.why; s.t = Infinity; lose('Kostek has won', why, again); } else next(s);
            }
            draw(s, dt);
            const { charge } = s; s.panel.draw({ game, turn: s.over ? null : game.turn, stars: s.level + 1, power: charge === null ? null : powerNow(s), mark: s.mark, spin: game.turn === 0 && s.mode === 'aim' ? s.spin : null });
        },
        done: () => s.done, goal: () => null, quiet: () => true, count: () => (s.kind === 'snooker' ? s.game.scores.join(' : ') : ''),
        note() {
            const { game } = s; if (s.over) return ''; if (game.turn === 1 && s.mode !== 'said') return s.mode === 'roll' ? 'Kostek has played. Hold [fire] to speed it up.' : 'Kostek is playing. You may walk about, or hold [fire] to speed it up.';
            if (s.mode === 'put') return game.breaks && game.hand === 'D' ? 'Put the white anywhere in the D, then press [fire].' : 'Put the white where you like, then press [fire].'; if (s.mode !== 'aim') return '';
            return s.charge !== null ? 'Let go of [fire] when the run-up is as long as you want. Another key takes the shot back.' : onNow(game);
        },
        end() { s.panel.hide(); s.line.end(0); s.ghost.end(0); s.rings.end(0); }, cue: s,
    };
}
/** Off the table again, unless he is on his way already. */
function home(s, o, who) { const [x, z, yaw] = parkOf(s.kind)[who]; if (s.striker === who) s.striker = null; if (o.k < 1 || Math.abs(o.z) > tableOf(s.kind).b + RAIL.w + 10) return; hop(o, { x, z, y: 0, yaw }); }
