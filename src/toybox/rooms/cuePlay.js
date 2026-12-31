/**
 * Billiards and snooker with balls of pressed straw, against Kostek: the one stage of both places. The balls and the rules are pure numbers
 * (sim/billiards.js, cueRules.js), Kostek's head is sim/cueBot.js; here they get bodies, turns, a cue and a camera.
 *
 *   furnish(kind)           before the tank is boarded: makes a cue of it (player/vehicles/tank.js `field.game`)
 *   frame(stage, { … })     the stage: one game; lost, it is begun again
 *
 * The player's tank is the cue. When it is his turn it hops behind the white by itself and stays there, on stilts where a cushion or a ball is in
 * the way, turning round the white as he aims. Holding fire draws it back and lets the strength swing; letting go shoots. While Kostek plays he
 * may drive about round the table. With the co-pilot the aim, the strength and the place of the white are found for him: one key, held, plays. The clock runs only while the player is at the table.
 *
 *   mode   'hop'    whoever is next goes to the white            'put'   the player puts the white down where he likes
 *          'aim'    the player aims · 'think', 'sight'  Kostek thinks, and takes aim where one can see it
 *          'push'   the tank runs into the white                 'roll'  the balls run · 'said'  a moment to read what it was · 'over'
 */
import { _playCue, playDown, playRebirth } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { kids } from '../../game/kids.js';
import { copilot } from '../../player/copilot/mode.js';
import { field, tank } from '../../player/vehicles/tank.js';
import { tankModel } from '../../player/vehicles/tankModel.js';
import { modelOf } from '../../player/vehicle.js';
import { SPIN, STRONGEST, WEAKEST, advance, newLog, sightLine, strike } from '../../sim/billiards.js';
import { LEVELS, think } from '../../sim/cueBot.js';
import { baulk, begin, groupOf, judge, legal, mayPut, newGame, settle } from '../../sim/cueRules.js';
import { state } from '../../state.js';
import { bestOf } from '../catalog.js';
import { banner } from '../hud.js';
import { KOSTEK, chalk, hoops, pressedBall, stilts } from './cueModels.js';
import { panel } from './cuePanel.js';
import { RAIL, crateAt, parkOf, tableOf } from './cuePlace.js';
import { ending, onNow, verdict } from './cueTexts.js';

const F = groundLevel, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - (1 - k) ** dt, smooth = k => k * k * (3 - 2 * k);
const HOP = 40, SWING = 74, BACK = 26, FINE = Object.freeze({ mouse: 0.3, keys: 0.13, turn: 0.02 }), SPINS = ['plain', 'follow', 'draw'], ADVICE = 3, STRAW = [0.93, 0.76, 0.4];
/** The strength for a bar this long, and back: more room among the soft shots. */
export const speedOf = p => WEAKEST + (STRONGEST - WEAKEST) * p ** 1.6, powerOf = v => clamp((v - WEAKEST) / (STRONGEST - WEAKEST), 0, 1) ** (1 / 1.6);
const PARAMS = new URLSearchParams(globalThis.location?.search ?? '');
let site = null; // what furnish() has set up
export const cue = () => site;

// --- The two tanks ---------------------------------------------------------------------------------------------------------------------
/** Whoever stands at the table: { x, y: over the ground, z, yaw, tip }, on his way from one place to another in a hop. */
const actor = ([x, z, yaw]) => ({ x, z, y: 0, yaw, tip: 0, from: null, to: null, k: 1, lift: 0 });
function hop(o, to) { o.from = { x: o.x, z: o.z, y: o.y, yaw: o.yaw }; o.to = to; o.k = 0; _playCue('hop'); }
function stepHop(o, dt) {
    if (o.k >= 1) return false; o.k = Math.min(1, o.k + dt / HOP); const k = smooth(o.k), { from, to } = o, high = 60 + Math.hypot(to.x - from.x, to.z - from.z) * 0.12;
    o.x = from.x + (to.x - from.x) * k; o.z = from.z + (to.z - from.z) * k; o.y = from.y + (to.y - from.y) * k + high * 4 * o.k * (1 - o.k); o.yaw = from.yaw + wrap(to.yaw - from.yaw) * k; o.tip = 0; o.lift = 0;
    if (o.k >= 1) { _playCue('land'); for (let i = 0; i < 8; i++) emit(PUFF, o.x + (Math.random() - 0.5) * 40, F + o.y + 3, o.z + (Math.random() - 0.5) * 40, { vy: 10, life: 0.6, s0: 5, s1: 14, color: STRAW, a: 0.4 }); return false; }
    return true;
}
/** Behind the white, looking along `angle`, `back` farther off than it must be: on stilts over what is in the way. */
function dock(s, angle, back = 0) {
    const { a, b, r } = s.game.table, w = s.game.balls[0], d = r + 42 + back, x = w.x - Math.sin(angle) * d, z = w.z - Math.cos(angle) * d; let y = 0;
    if (Math.abs(x) > a - 24 || Math.abs(z) > b - 24) y = RAIL.h + 5;
    for (const o of s.game.balls) if (o.id && !o.down && Math.hypot(o.x - x, o.z - z) < r + 27) y = Math.max(y, 2 * r + 8);
    return { x, z, y, yaw: angle };
}
function stand(o, at, dt, r) { o.x = at.x; o.z = at.z; o.yaw = at.yaw; o.y += (at.y - o.y) * ease(0.22, dt); o.lift = o.y; o.tip = -Math.atan2(o.y + 21.8 - r, 42 + r * 0.4); }

// --- Setting up --------------------------------------------------------------------------------------------------------------------------
const NAMES = { flare: 'ADVICE' }, LABELS = { shoot: 'SHOT', missile: 'SPIN', bomb: 'RULES', flare: 'ADVICE' };
export function furnish(kind) {
    const rival = tankModel(KOSTEK), legs = [stilts(), stilts()], s = site = {
        kind, game: null, mode: 'wait', t: 0, me: actor(parkOf(kind)[0]), him: actor(parkOf(kind)[1]), rival, legs, balls: new Map(), falling: [], angle: 0, view: 0.32, spin: 'plain', charge: null, held: true, input: null, advice: null, mark: null, log: null, acc: 0, shot: null, free: 0, eye: new THREE.Vector3(0, F + 700, -900), look: new THREE.Vector3(0, F, 0),
        line: chalk(90), ghost: hoops(3), rings: hoops(18), panel: panel(kind), tips: new Set(), quick: false, ran: 0,
    };
    scene.add(rival.root, s.line.mesh, s.ghost.mesh, s.rings.mesh, legs[1].mesh); rival.root.traverse(o => { o.userData.noHit = true; }); modelOf(tank).add(legs[0].mesh);
    field.game = {
        fly: (t, dt, input) => flyTank(s, t, dt, input), camera: (dt, cam) => film(s, dt, cam), use: action => press(s, action), get held() { return atTable(s); }, get tip() { return s.me.tip; },
        names: NAMES, labels: LABELS, ammo: { gun: { max: 1, reload: 1 }, missile: { max: 1, reload: 1 }, bomb: { max: 1, reload: 1 }, flare: { max: ADVICE, reload: Infinity } },
        keys: [['yawLeft yawRight', 'Go round the white ball'], ['rollLeft rollRight Mouse', 'Aim finely'], ['throttleUp throttleDown', 'Look from lower or higher'], ['fire', 'Hold it: the strength swings. Let go: the shot'], ['missile', 'Spin: none, top or back'], ['flares', 'Advice: a good shot for this moment, three in a game'], ['bomb', 'The rules on a card']],
        touchHint: ['Left stick: go round the white ball, look from higher', 'Drag on the right: aim finely', 'SHOT: hold it, and let go when the bar is as long as you want', 'ADVICE: a good shot, three in a game', 'RULES: the card with the rules'],
    };
    return s;
}
const atTable = s => s.me.k < 1 || ((s.mode === 'aim' || s.mode === 'push') && s.game.turn === 0);
const level = run => { const best = bestOf(run.place)?.stars ?? 0, base = kids() ? 0 : best >= 3 ? 2 : best >= 1 ? 1 : 0; return ['easy', 'fair', 'good'].includes(PARAMS.get('bot')) ? ['easy', 'fair', 'good'].indexOf(PARAMS.get('bot')) : Math.max(0, base - run.losses); };

/** A new game: everything back where it begins. */
function deal(s, run) {
    for (const b of s.balls.values()) scene.remove(b.mesh); s.balls.clear(); s.falling.length = 0; s.crates = [0, 0];
    s.level = level(run); s.game = newGame(s.kind, { first: 0, reds: clamp(Number(PARAMS.get('reds')) || 6, 1, 15) });
    for (const o of s.game.balls) { const b = pressedBall(s.kind, o.id, s.game.table.r); b.show(o.x, o.z); scene.add(b.mesh); s.balls.set(o.id, b); }
    state.flareAmmo = state.flareMaxAmmo = ADVICE; s.wait = 0; s.over = null; s.done = false; s.shot = null; s.log = null; next(s);
}
const nearestOn = s => { const w = s.game.balls[0], on = legal(s.game); let best = null, d = Infinity; for (const o of s.game.balls) if (on.includes(o.id) && !o.down) { const q = Math.hypot(o.x - w.x, o.z - w.z); if (q < d) { d = q; best = o; } } return best; };
const towards = (s, o) => Math.atan2(o.x - s.game.balls[0].x, o.z - s.game.balls[0].z);

/** The next turn begins. */
function next(s) {
    const { game } = s; begin(game); s.t = 0; s.spin = 'plain'; s.charge = null; s.held = true; s.mark = null; s.advice = null; s.quick = false; s.ran = 0; s.free = 0;
    if (s.game.turn === 0) {
        if (game.hand) { s.mode = 'put'; if (!game.breaks) tipOnce(s, 'hand', 'The white is in your hand', game.hand === 'D' ? 'Move it about inside the D with the keys you drive with, and press [fire] to put it down.' : 'Move it about with the keys you drive with, and press [fire] to put it down.'); if (copilot()) askFor(s); } else toAim(s);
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
function flyTank(s, t, dt, input) {
    const { me } = s; s.input = input; if (!s.game) return true;
    if (s.first && innerHeight <= 480 && (input.fire || Math.abs(input.turn) + Math.abs(input.forward) > 0.2)) { s.first = false; s.panel.rules(false); } // (a small screen: the card lies over the table)
    if (s.mode === 'put' && s.game.turn === 0) { carry(s, dt, input); if (me.k >= 1) { return true; } }
    if (!atTable(s)) { if (Math.abs(input.forward) > 0.1 || Math.abs(input.turn) > 0.1) s.free = 200; else s.free = Math.max(0, s.free - dt); me.x = t.x; me.z = t.z; me.y = 0; me.yaw = t.heading; me.lift = me.tip = 0; s.legs[0].set(0); return false; }
    if (!stepHop(me, dt) && s.mode === 'aim') aim(s, dt, input); else if (s.mode === 'push') push(s, me, dt);
    s.legs[0].set(me.lift); t.x = me.x; t.z = me.z; t.y = F + me.y; t.heading = me.yaw; t.vx = t.vz = t.vy = t.rate = 0; t.air = false; return true;
}
function carry(s, dt, input) {
    const { game } = s, w = game.balls[0], { a, b, r } = game.table, step = 5.5 * dt, d = baulk(game.table);
    let x = w.x - (input.turn * step + input.mouseX * 190), z = w.z + input.forward * step + input.mouseY * 190; // (seen from the side where the tanks wait: right is towards −x)
    if (game.hand === 'D') { x = Math.min(x, d.x); const q = Math.hypot(x - d.x, z), k = Math.min(1, d.r / (q || 1)); x = d.x + (x - d.x) * k; z *= k; } else { x = clamp(x, r - a, a - r); z = clamp(z, r - b, b - r); }
    s.balls.get(0).roll((x - w.x) / dt, (z - w.z) / dt, dt); w.x = x; w.z = z; s.fits = mayPut(game, x, z);
    const lead = copilot() && s.advice; if (lead) { ponder(s); if (!s.advice.shot) return; const { put } = s.advice.shot; if (input.fire && put && mayPut(game, put.x, put.z)) { w.x = put.x; w.z = put.z; s.fits = true; } } // (whoever is helped finds a good place by pressing the key)
    if (!input.fire) s.held = false; else if (!s.held || lead) { s.held = true; if (s.fits || game.breaks) { _playCue('land'); toAim(s); } else { _playCue('no'); banner('Not there', 'Another ball is in the way.'); } }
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
    stand(s.me, dock(s, s.angle, s.charge === null ? 0 : BACK * powerNow(s)), dt, s.game.table.r);
}
/** The strength swings from soft to hard and back; for whoever is helped it stops at what is advised. */
function powerNow(s) { const k = (s.charge % (2 * SWING)) / SWING, p = k > 1 ? 2 - k : k; return copilot() && s.mark !== null ? Math.min(s.mark, s.charge / SWING) : p; }

function shoot(s, shot) { s.shot = shot; s.back = BACK * powerOf(shot.speed); s.mode = 'push'; s.line.end(0); s.ghost.end(0); s.panel.rules(false); }
function push(s, o, dt) {
    s.back -= (3 + s.shot.speed * 0.5) * dt; stand(o, dock(s, s.shot.angle, Math.max(-7, s.back)), dt, s.game.table.r); if (s.back > -7) return;
    const w = s.game.balls[0]; strike(w, s.shot.angle, s.shot.speed, s.shot.spin); s.log = newLog(); s.acc = 0; s.ran = 0; s.mode = 'roll'; _playCue('hit', s.shot.speed / STRONGEST);
    const x = w.x - Math.sin(s.shot.angle) * s.game.table.r, z = w.z - Math.cos(s.shot.angle) * s.game.table.r; for (let i = 0; i < 5 + s.shot.speed * 0.5; i++) emit(PUFF, x, F + s.game.table.r, z, { vx: (Math.random() - 0.5) * 60, vy: Math.random() * 40, vz: (Math.random() - 0.5) * 60, life: 0.7, s0: 3, s1: 9, color: STRAW, a: 0.6, g: 40 });
    s.leave = 26;
}

// --- Kostek -----------------------------------------------------------------------------------------------------------------------------------
function rivalTurn(s, dt) {
    const { him, game } = s;
    if (s.mode === 'think') {
        s.t += dt; if (!s.shot) { const n = s.mind.next(); if (n.done) s.shot = n.value; else return; }
        if (s.t < 45) return; const w = game.balls[0], { put } = s.shot; if (put) { const d = Math.hypot(put.x - w.x, put.z - w.z), k = Math.min(1, 9 * dt / (d || 1)); s.balls.get(0).roll((put.x - w.x) * k / dt, (put.z - w.z) * k / dt, dt); w.x += (put.x - w.x) * k; w.z += (put.z - w.z) * k; if (d > 0.5) return; w.x = put.x; w.z = put.z; }
        s.wide = (Math.random() < 0.5 ? -1 : 1) * 0.3; hop(him, dock(s, s.shot.angle + s.wide)); s.mode = 'sight'; s.t = 0; return;
    }
    if (s.mode !== 'sight' || stepHop(him, dt)) return; // he takes aim: past it and back, then he draws back and goes
    s.t += dt; const k = clamp(s.t / 62, 0, 1), off = s.wide * (1 - smooth(k)) * Math.cos(k * 4.4), draw = clamp((s.t - 70) / 26, 0, 1) * BACK * powerOf(s.shot.speed); s.angle = s.shot.angle + off; stand(him, dock(s, s.angle, draw), dt, game.table.r); if (s.t > 104) shoot(s, s.shot);
}

// --- The balls run, and what it was -----------------------------------------------------------------------------------------------------------------
function roll(s, dt) {
    const { game, log } = s; s.acc = Math.min(4, s.acc + dt); let going = true;
    while (s.acc >= 1 && going) {
        s.acc--; s.ran++; const down = log.potted.length, knocks = log.knocks, rails = log.rails; log.hardest = 0; log.thud = 0; going = advance(game.table, game.balls, log);
        if (log.knocks > knocks) _playCue('knock', clamp(log.hardest / 20, 0.03, 1)); if (log.rails > rails) _playCue('rail', clamp(log.thud / 20, 0.03, 1));
        for (const o of game.balls) if (!o.down) s.balls.get(o.id).roll(o.wx, o.wz, 1);
        for (const id of log.potted.slice(down)) { const o = game.balls.find(q => q.id === id); s.falling.push({ o, b: s.balls.get(id), t: 0, x: o.x, z: o.z }); _playCue('pot'); sparkle(new THREE.Vector3(o.pocket.x, F + 12, o.pocket.z), STRAW, 14); }
    }
    if (!going && !s.falling.length) judged(s);
}
function judged(s) {
    const { game, log } = s, who = game.turn, v = judge(game, log), says = verdict(game, v, who); s.verdict = v; s.mode = 'said'; s.t = says || v.over !== null ? (says && v.foul ? 150 : 80) : 30;
    if (v.over !== null) { s.over = v; s.why = ending(game, v); }
    const back = new Set([...v.spots, 0]); for (const id of log.potted) if (!back.has(id)) { const o = game.kind === 'pool' ? (id === 8 ? who : game.groups[0] || v.group ? ((game.groups[who] ?? v.group) === groupOf(id) ? who : 1 - who) : who) : who; crateUp(s, id, o); }
    const white = game.balls[0].down; settle(game, v); for (const id of v.spots) drop(s, id); if (white || v.hand) drop(s, 0);
    if (v.group) for (const o of game.balls) if (o.down && o.id !== 8 && o.crate !== undefined && o.crate !== (game.groups[0] === groupOf(o.id) ? 0 : 1)) crateUp(s, o.id, 1 - o.crate);
    if (s.over) { if (v.over === 0) { playRebirth(); banner('You have won!', s.why); for (let i = 0; i < 60; i++) emit(GLOW, (Math.random() - 0.5) * 900, F + 60 + Math.random() * 160, (Math.random() - 0.5) * 500, { vy: 60 + Math.random() * 90, life: 1.8, s0: 7, s1: 2, color: [[1, 0.8, 0.3], [1, 0.4, 0.3], [0.5, 0.9, 1]][i % 3], a: 1, g: 60 }); s.t = 150; } else { banner('Kostek has won', s.why); s.t = 130; } return; }
    if (says) banner(...says); if (v.foul) playDown(); else if (v.keep) _playCue(who ? 'tick' : 'good');
}
/** Into the box of whoever has potted it. */
function crateUp(s, id, who) { const { r } = s.game.table, [x, z, w] = crateAt(s.kind, who), n = s.crates[who]++, row = Math.floor(w / (2 * r + 1)), o = s.game.balls.find(q => q.id === id), b = s.balls.get(id); o.crate = who; b.mesh.visible = true; b.show(x + (who ? 1 : -1) * (w / 2 - r - 4 - (n % row) * (2 * r + 0.5)), z, 5 + Math.floor(n / row) * r * 1.7); b.sits = true; }
function drop(s, id) { const b = s.balls.get(id); b.mesh.visible = true; b.high = 110; b.sits = false; }

// --- Every step -------------------------------------------------------------------------------------------------------------------------------------------
function draw(s, dt) {
    const { game } = s; for (let i = s.falling.length - 1; i >= 0; i--) { // down the pocket
        const f = s.falling[i], k = Math.min(1, (f.t += dt) / 20); f.b.show(f.x + (f.o.pocket.x - f.x) * Math.min(1, k * 2), f.z + (f.o.pocket.z - f.z) * Math.min(1, k * 2), -70 * k * k); if (k >= 1) { f.b.mesh.visible = false; s.falling.splice(i, 1); }
    }
    const on = s.mode === 'roll' ? s.acc : 0; for (const o of game.balls) { if (o.down) continue; const b = s.balls.get(o.id); if (b.high > 0) { b.high = Math.max(0, b.high - 5 * dt); if (!b.high) _playCue('land'); } if (s.mode !== 'roll') b.roll(0, 0, dt); b.show(o.x + o.vx * on, o.z + o.vz * on, b.high ?? 0); }
    if (game.turn === 1 && (s.mode === 'sight' || s.mode === 'push')) { if (s.mode === 'push') push(s, s.him, dt); } else if (s.him.k < 1) stepHop(s.him, dt);
    const { root, turret, barrel } = s.rival, { him } = s; root.position.set(him.x, F + him.y, him.z); root.rotation.y = him.yaw; turret.rotation.y = s.mode === 'think' && him.k >= 1 ? 0.35 * Math.sin(s.t * 0.06) : turret.rotation.y * 0.8; barrel.rotation.x = -him.tip; s.legs[1].mesh.position.copy(root.position); s.legs[1].mesh.rotation.y = him.yaw; s.legs[1].set(him.lift); s.rival.key.rotation.z += 0.03 * dt;
    // On the cloth: what may be hit, where the white will go, what the ball it meets will do
    let k = 0; const mine = game.turn === 0 && (s.mode === 'aim' || s.mode === 'put'), his = game.turn === 1 && s.mode === 'sight' && s.him.k >= 1, beat = 1 + 0.07 * Math.sin(performance.now() / 190); if (mine) for (const id of legal(game)) { const o = game.balls.find(q => q.id === id); s.rings.set(k++, o.x, o.z, game.table.r * 1.42 * beat, 0xffffff); } s.rings.end(k);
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
/** Behind the white while the player aims, over the whole table while balls run or Kostek plays; the tank's own when he drives about. */
function film(s, dt, cam) {
    if (!s.game) return false; const { a, b } = s.game.table, w = s.game.balls[0], aims = s.game.turn === 0 && (s.mode === 'aim' || s.mode === 'push' || (s.mode === 'roll' && s.leave > 0)); if (s.leave > 0) s.leave -= dt;
    if (!aims && s.free > 0 && s.mode !== 'put') { s.eye.copy(cam.position); return false; }
    let k = 0.07; if (aims) { const v = s.view, back = 215 + 170 * v - 150 * v * v, up = 74 + 560 * v ** 1.35 + 2.1 * s.me.lift, on = 210 - 90 * v, sx = Math.sin(s.angle), sz = Math.cos(s.angle); _to.set(w.x - sx * back, F + up, w.z - sz * back); _at.set(w.x + sx * on, F + 12, w.z + sz * on); k = s.me.k < 1 ? 0.09 : 0.3; if (s.mode === 'roll') { _to.copy(s.eye); _at.copy(s.look); } }
    else { const wide = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, far = Math.max((a + 130) / wide + b * 0.55, (b + 260) / Math.tan(cam.fov * Math.PI / 360) * 0.86); _to.set(0, F + far * 0.8, -far * 0.62); _at.set(0, F, -b * 0.12); }
    s.eye.lerp(_to, ease(k, dt)); s.look.lerp(_at, ease(k * 1.2, dt)); cam.position.copy(s.eye); cam.lookAt(s.look); return true;
}

export function frame(stage, { run, lose }) {
    const s = site; run.place ??= new URLSearchParams(location.search).get('toybox'); deal(s, run); run.room.cue = s;
    if (!bestOf(run.place)) { s.first = true; s.panel.rules(true); }
    const again = () => { run.times[run.task] = run.quick[run.task] = 0; s.over = null; s.me = actor(parkOf(s.kind)[0]); s.him = actor(parkOf(s.kind)[1]); deal(s, run); };
    return {
        step(dt, sec) {
            const { game } = s, mine = game.turn === 0 && (s.mode === 'put' || (s.mode === 'aim' && s.me.k >= 1)); if (!mine) { run.times[run.task] -= sec; run.quick[run.task] -= sec * run.quickRate; } // the clock is the player's own
            s.quick = !mine && !!s.input?.fire && !s.held; if (!s.input?.fire && s.mode !== 'aim' && s.mode !== 'put') s.held = false; const go = s.quick ? dt * 2.6 : dt;
            if (s.done) { draw(s, dt); return; }
            if (game.turn === 1 && s.mode !== 'roll' && s.mode !== 'said') rivalTurn(s, go);
            if (s.mode === 'roll') { roll(s, go); if (s.mode === 'roll' && s.ran > 34) home(s, game.turn ? s.him : s.me, game.turn); }
            else if (s.mode === 'said' && (s.t -= go) <= 0) {
                home(s, s.me, 0); home(s, s.him, 1);
                if (s.over?.over === 0) s.done = true; else if (s.over) { const why = s.why; s.t = Infinity; lose('Kostek has won', why, again); } else next(s);
            }
            draw(s, dt);
            const { charge } = s; s.panel.draw({ game, turn: s.over ? null : game.turn, stars: s.level + 1, power: charge === null ? null : powerNow(s), mark: s.mark, spin: game.turn === 0 && s.mode === 'aim' ? s.spin : null });
        },
        done: () => s.done, goal: () => null, quiet: () => true, count: () => (s.kind === 'snooker' ? s.game.scores.join(' : ') : ''),
        note() {
            const { game } = s; if (s.over) return ''; if (game.turn === 1 && s.mode !== 'said') return s.mode === 'roll' ? 'Kostek has played. Hold [fire] to speed it up.' : 'Kostek is playing. You may drive about, or hold [fire] to speed it up.';
            if (s.mode === 'put') return game.breaks ? 'Put the white anywhere in the D, then press [fire].' : 'Put the white where you like, then press [fire].'; if (s.mode !== 'aim') return '';
            return s.charge !== null ? 'Let go of [fire] when the bar is as long as you want. Another key takes the shot back.' : onNow(game);
        },
        end() { s.panel.hide(); s.line.end(0); s.ghost.end(0); s.rings.end(0); }, cue: s,
    };
}
/** Off the table again, unless he is on his way already. */
function home(s, o, who) { const [x, z, yaw] = parkOf(s.kind)[who]; if (o.k < 1 || Math.abs(o.z) > tableOf(s.kind).b + RAIL.w + 10) return; hop(o, { x, z, y: 0, yaw }); }
