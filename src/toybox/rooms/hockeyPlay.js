/**
 * The hockey match with bodies, sounds and a camera. The match itself is pure numbers (sim/hockey.js): here Pufek is craft 0 and gets the player's input; his
 * partner Iskra is craft 2, the blue side Mrozek and Szron are 1 and 3. Each of them gets the input of its `mind`: today a bot (sim/hockeyBot.js), later perhaps
 * somebody else. Only an entry of `minds` would have to change for that. `?side=1` plays one against one.
 *
 *   furnish()               before Pufek is boarded: he plays by this match now (player/vehicles/hovercraft.js `rig.game`)
 *   match(stage, { … })     the stage: first to TO goals; lost, it is begun again against weaker rivals
 *   hockey()                what furnish() has set up, for the co-pilot (hints/hockey.js) and the tests:
 *     m      the match · level: 0 … 2 how good the rivals are · minds: [null: the player, { think(match, dt) }, …] · others: the models of all but the player · view: 'nose' | 'puck' what the camera looks at
 * The match runs in the vehicle's own step (fly), so that the player's craft and the others move by the same rules at the same time.
 */
import { _playHockey, _playPond, playRebirth } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { GLOW, PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { kids } from '../../game/kids.js';
import { jetPuffs, rig } from '../../player/vehicles/hovercraft.js';
import { BODY, IDLE, PUCK, RINK, SHOT, TIMES, WAIT, advance, inCrease, newMatch, sideOf, teamOf } from '../../sim/hockey.js';
import { LEVELS, besideWay, createBot } from '../../sim/hockeyBot.js';
import { state } from '../../state.js';
import { bestOf } from '../catalog.js';
import { banner } from '../hud.js';
import { hoops } from './cueModels.js';
import { BLUE, ORANGE, scoreBoard, seats } from './hockeyLook.js';
import { panel } from './hockeyPanel.js';
import { hovercraft, penguin, puck as puckModel } from './pondModels.js';

const F = groundLevel, NAMES = ['easy', 'fair', 'good'], PARAMS = new URLSearchParams(globalThis.location?.search ?? ''), SNOW = [0.95, 0.97, 1], GOLD = [1, 0.85, 0.4];
const EYE = Object.freeze({ back: 195, up: 235, ahead: 130 }), REACH = { close: 0.8, normal: 1, far: 1.3 };
/** The other hovercraft, by their number in the match: the same toy in blue, amber and a dark blue. */
const LOOKS = Object.freeze([null, { id: '.mrozek', hull: BLUE, deep: 0x1f5a9c, trim: 0xf4f6fa }, { id: '.iskra', hull: 0xf7cf1d, deep: 0xb98a10, trim: 0xf4f6fa }, { id: '.szron', hull: 0x24489a, deep: 0x142c66, trim: 0x8fd0ff }]), WHO = Object.freeze(['Pufek', 'Mrozek', 'Iskra', 'Szron']);
const SIDE = PARAMS.get('side') === '1' ? 1 : 2, SHY = 15; // (Iskra leaves a puck to the player that both could get)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - (1 - k) ** dt, rnd = (a, b) => a + Math.random() * (b - a);
let site = null;
export const hockey = () => site;
const goalsToWin = () => clamp(Math.round(Number(PARAMS.get('goals'))) || (kids() ? 3 : 5), 1, 9);
const levelOf = run => { const best = bestOf('hockey')?.stars ?? 0, base = kids() ? 0 : best >= 3 ? 2 : best >= 1 ? 1 : 0, asked = NAMES.indexOf(PARAMS.get('bot')); return asked >= 0 ? asked : Math.max(0, base - run.losses); };

export function furnish() {
    const to = goalsToWin(), s = site = { to, m: newMatch({ to, side: SIDE }), level: 0, minds: [null], view: 'nose', pressed: { blow: false, turbo: false }, held: true, yaw: Math.PI / 2, age: 0, told: new Set(), said: 9, others: LOOKS.slice(1, 2 * SIDE).map((look, i) => ({ who: i + 1, model: hovercraft(look), rev: 0.3, lean: 0 })), puck: puckModel(), rings: hoops(6), fans: [], board: scoreBoard(), panel: panel(to, SIDE), begun: false };
    for (const { model } of s.others) { model.root.traverse(o => { o.userData.noHit = true; }); scene.add(model.root); } s.board.show(0, 0); scene.add(s.puck, s.rings.mesh, s.board.group);
    seats().forEach(([x, y, z, yaw], i) => { const p = penguin(i); p.root.position.set(x, F + y, z); p.root.rotation.y = yaw; scene.add(p.root); s.fans.push({ p, hop: i * 1.7, side: i % 2, cheer: 0 }); });
    rig.game = {
        fly: (t, dt, input) => fly(s, t, dt, input), get turbo() { return s.m.crafts[0].turbo > 0; }, camera: (dt, cam, t, snap) => film(s, dt, cam, t, snap),
        use(action) { if (action === 'missile') s.pressed.blow = true; if (action === 'flares') s.pressed.turbo = true; if (action === 'bomb') { s.view = s.view === 'nose' ? 'puck' : 'nose'; banner(s.view === 'puck' ? 'The camera watches the puck' : 'The camera looks ahead', ''); } },
        ammo: { gun: { max: 1, reload: WAIT.shot }, missile: { max: 1, reload: WAIT.blow }, bomb: { max: 1, reload: 1 }, flare: { max: 1, reload: WAIT.turbo } },
        names: { gun: 'SHOT', missile: 'BLOW', flare: 'TURBO' }, labels: { shoot: 'SHOT', missile: 'BLOW', bomb: 'CAMERA', flare: 'TURBO' },
        layout: 'hovercraftHockey',
        keys: [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn. He glides on, so brake early'], ['rollLeft rollRight', 'Lean over: slip sideways'], ['fire', 'Shot: the bumper kicks the puck away, or shoves a rival'], ['missile', 'A gust behind you: blows the puck and the rivals away'], ['flares', 'Turbo: a short burst of speed'], ['bomb', 'Camera: look ahead, or always at the puck']],
        touchHint: ['Left stick: drive and turn. He glides on, so brake early', 'Right stick: slip sideways', 'SHOT: kicks the puck where your nose points', 'BLOW: a gust behind you', 'CAMERA: look ahead, or always at the puck'],
    };
    return s;
}

// --- The step ----------------------------------------------------------------------------------------------------------------------------------------------
function fly(s, t, dt, input) {
    const { m, pressed } = s, me = m.crafts[0]; if (me.t !== t) { Object.assign(t, me.t); me.t = t; } // (put down anew: the match knows better where he is)
    const waits = !s.begun, shoot = input.fire && !s.held; s.held = input.fire; if (s.panel.shown() && (m.mode === 'play' || shoot) && s.begun) s.panel.rules(false);
    if (!waits) advance(m, [{ forward: input.forward, turn: input.turn, strafe: input.strafe, shoot, blow: pressed.blow, turbo: pressed.turbo }, ...s.others.map(({ who }) => s.minds[who]?.think(m, dt) ?? IDLE)], dt);
    pressed.blow = pressed.turbo = false; rig.jet = me.jet; for (const c of m.crafts) if (c.jet) jetPuffs(c.jet, dt);
    // The rows of ammunition and the buttons on a phone show the match's own waits
    for (const [k, w] of [['gun', me.wait.shot], ['missile', me.wait.blow], ['flare', me.wait.turbo]]) { state[`${k}Ammo`] = w > 0 ? 0 : 1; state[`${k}ReloadTimer`] = w; } state.bombAmmo = 1;
    if (!waits) for (const e of m.events) happens(s, e); return true;
}
const _v = new THREE.Vector3(), at = (x, y, z) => _v.set(x, F + y, z);
const puffs = (x, z, n, v) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-8, 8), F + rnd(2, 8), z + rnd(-8, 8), { vx: rnd(-v, v), vy: rnd(6, v * 0.8), vz: rnd(-v, v), life: rnd(0.4, 0.9), s0: 3, s1: 10, color: SNOW, a: 0.7, drag: 1, g: 60 }); };
function happens(s, { kind, who, x, z, v, own, by }) {
    const { m } = s, hard = clamp(v / 8, 0.05, 1);
    if (kind === 'drop') { _playHockey('whistle'); _playPond('puck'); puffs(x, z, 8, 50); } if (kind === 'puck') { _playHockey('hit', hard); if (v > 2) puffs(x, z, 4, 40); } if (kind === 'board') { _playHockey('board', hard); if (v > 3) puffs(x, z, 5, 50); }
    if (kind === 'post') { _playHockey('post'); sparkle(at(x, 14, z), SNOW, 10); if (v > 3) cheer(s, null, 60); } if (kind === 'miss') _playHockey('miss'); if (kind === 'blow') _playPond('blow'); if (kind === 'turbo') _playPond('turbo');
    if (kind === 'shot') { _playHockey('shot'); emit(RING, x, F + 4, z, { life: 0.35, s0: 8, s1: 46, color: teamOf(who) ? [0.5, 0.75, 1] : [1, 0.7, 0.4], a: 0.9 }); puffs(x, z, 6, 70); }
    if (kind === 'crash') { _playPond('bump'); if (!who) addShake(Math.min(0.22, 0.05 * v)); if (v > 2) puffs(x, z, 8, 60); }
    if (kind === 'steal' || kind === 'cut') { // whose the puck is now, for the eyes; the words only when it is about the player
        const blue = teamOf(who); emit(RING, x, F + 6, z, { life: 0.5, s0: 14, s1: 64, color: blue ? [0.4, 0.7, 1] : [1, 0.7, 0.3], a: 1 }); sparkle(at(x, 16, z), blue ? [0.5, 0.8, 1] : GOLD, 8); _playHockey(kind === 'steal' ? 'post' : 'hit', 0.6);
        if (who === 0) s.tip('mine', 'You took the puck!', 'Keep your bumper on a puck a rival carries, and it is yours'); if (blue && s.mine) s.tip('lost', tr`${WHO[who]} took the puck from you`, 'Pass to Iskra or shoot before a rival is at your bumper');
    }
    if (kind === 'whistle') { _playHockey('whistle'); banner('A new face-off', 'The puck was stuck, so it drops in the middle again'); }
    if (kind === 'goal') {
        s.board.show(...m.score); _playPond('horn'); _playHockey('cheer'); cheer(s, who, 170); addShake(0.2); sparkle(at(x, 26, z), GOLD, 34); for (let i = 0; i < 26; i++) emit(GLOW, x + rnd(-30, 30), F + rnd(20, 60), z + rnd(-60, 60), { vx: rnd(-60, 60), vy: rnd(40, 130), vz: rnd(-60, 60), life: 1.5, s0: 6, s1: 2, color: who ? [0.4, 0.7, 1] : [1, 0.6, 0.3], a: 1, g: 80 });
        if (m.mode !== 'over') banner(who ? tr`The blue side scores. ${m.score[0]}:${m.score[1]}` : tr`Goal! ${m.score[0]}:${m.score[1]}`, own ? (by === 0 ? 'It went in off your bumper' : tr`It went in off ${WHO[by]}`) : by === 2 ? 'Iskra scored it' : m.score[who] === m.to - 1 ? 'One more goal decides it' : '');
    }
}
const cheer = (s, side, frames) => { for (const f of s.fans) if (side === null || f.side === side) f.cheer = frames * rnd(0.7, 1.2); };

// --- What one sees -----------------------------------------------------------------------------------------------------------------------------------------------
function drawCraft(s, o, dt) {
    const { model, who } = o, him = s.m.crafts[who], { t } = him;
    o.lean += (clamp(-t.rate * 2.2, -0.3, 0.3) - o.lean) * ease(0.1, dt); o.rev += (Math.min(1, 0.3 + 0.18 * Math.hypot(t.vx, t.vz) + (him.jet || him.turbo ? 0.35 : 0)) - o.rev) * ease(0.08, dt); model.root.rotation.set(0, t.heading, o.lean, 'YXZ'); model.root.position.set(t.x, F, t.z); model.pose(s.age, { rev: o.rev, turn: clamp(-t.rate / 0.043, -1, 1), blow: him.jet ? 1 : 0, ask: 0 }, dt);
    if (Math.random() < (0.1 + 0.14 * Math.hypot(t.vx, t.vz)) * dt) { const a = Math.random() * 6.283; emit(PUFF, t.x + Math.sin(a) * 38, F + 3, t.z + Math.cos(a) * 42, { vx: Math.sin(a) * 40, vy: 6, vz: Math.cos(a) * 40, life: 0.7, s0: 2, s1: 10, color: SNOW, a: 0.4 }); } if (him.turbo > 0 && Math.random() < 0.7 * dt) emit(PUFF, t.x - Math.sin(t.heading) * 46, F + 30, t.z - Math.cos(t.heading) * 46, { vy: 10, life: 0.8, s0: 4, s1: 14, color: [0.8, 0.9, 1], a: 0.5 });
}
function draw(s, dt) {
    const { m, puck: mesh } = s, { puck } = m; s.age += dt; mesh.position.set(puck.x, F + puck.high * 130, puck.z); mesh.rotation.y += Math.hypot(puck.vx, puck.vz) * 0.03 * dt;
    for (const o of s.others) drawCraft(s, o, dt);
    if (Math.hypot(puck.vx, puck.vz) > 5 && Math.random() < dt) emit(PUFF, puck.x, F + 4, puck.z, { vy: 4, life: 0.4, s0: 5, s1: 9, color: SNOW, a: 0.4 });
    // A ring round the puck: white when it lies free, in the colour of whoever has it, larger when a shot would reach it
    const near = reach(m), hue = m.holder === null ? 0xffffff : teamOf(m.holder) ? BLUE : ORANGE; s.rings.set(0, puck.x, puck.z, (near ? 25 : 20) + 1.5 * Math.sin(s.age * 0.15), near ? 0xffd23a : hue); let n = puck.high > 0.05 ? 0 : 1; for (const { who } of s.others) { const { t } = m.crafts[who]; s.rings.set(n++, t.x, t.z, 58, teamOf(who) ? BLUE : ORANGE); } s.rings.end(n);
    for (const f of s.fans) { f.cheer = Math.max(0, f.cheer - dt); f.hop += (f.cheer ? 0.2 : 0.02) * dt; f.p.pose(s.age + f.hop, { hop: f.cheer ? f.hop : 0, wave: f.cheer ? 1 : 0 }); }
    if (Math.random() < 0.45 * dt) emit(PUFF, rig.t.x + rnd(-460, 460), F + rnd(60, 260), rig.t.z + rnd(-420, 420), { vx: rnd(-14, 6), vy: -26, vz: rnd(-8, 8), life: 4, s0: 1.5, s1: 1.7, color: [1, 1, 1], a: 0.85 });
}
/** Is Iskra further ahead, with no rival near the way there, while one is in the player's way? */
function passable(m) { const [me, , mate] = m.crafts, foes = m.crafts.filter((c, i) => teamOf(i)); return (mate.t.x - me.t.x) * sideOf(0) > 60 && foes.some(c => besideWay(me.t, { x: sideOf(0) * RINK.a, z: 0 }, c.t) < 70) && !foes.some(c => besideWay(me.t, mate.t, c.t) < 55); }
/** Would a shot reach the puck now? */
function reach(m) { const { t, wait } = m.crafts[0], s = Math.sin(t.heading), c = Math.cos(t.heading), x = m.puck.x - t.x, z = m.puck.z - t.z, f = x * s + z * c, u = -x * c + z * s; return m.mode === 'play' && !wait.shot && f > 0 && f < BODY.z + PUCK.r + SHOT.reach && Math.abs(u) < SHOT.wide; }

const _to = new THREE.Vector3(), _w = new THREE.Vector3();
function film(s, dt, cam, t, snap) {
    const { puck, mode } = s.m, k = REACH[settings.cameraView] ?? 1, dx = puck.x - t.x, dz = puck.z - t.z, watch = s.view === 'puck' && mode === 'play'; if (snap) s.yaw = t.heading;
    if (!watch || Math.hypot(dx, dz) > 70) s.yaw = wrap(s.yaw + wrap((watch ? Math.atan2(dx, dz) : t.heading) - s.yaw) * (snap ? 1 : ease(watch ? 0.07 : 0.11, dt)));
    const x = Math.sin(s.yaw), z = Math.cos(s.yaw); _to.set(t.x - x * EYE.back * k, F + EYE.up * k, t.z - z * EYE.back * k); if (snap) cam.position.copy(_to); else cam.position.lerp(_to, ease(0.16, dt)); cam.lookAt(_w.set(t.x + x * EYE.ahead, F + 8, t.z + z * EYE.ahead)); return true;
}

// --- The stage ---------------------------------------------------------------------------------------------------------------------------------------------------
export function match(stage, { run, lose }) {
    const s = site, tip = (id, ...line) => { if (!s.told.has(id)) { s.told.add(id); banner(...line); } }; let after = 0, over = false;
    s.tip = tip;
    function begin() { s.m = newMatch({ to: s.to, side: SIDE }); s.level = levelOf(run); s.minds = [null, ...s.others.map(({ who }) => (teamOf(who) ? createBot(who, LEVELS[NAMES[s.level]]) : createBot(who, LEVELS[NAMES[Math.max(1, s.level)]], Math.random, { shy: SHY })))]; s.board.show(0, 0); s.begun = true; s.said = 9; after = 0; over = false; }
    begin(); if (!bestOf('hockey')) s.panel.rules(true); s.m.left = s.panel.shown() ? TIMES.face + 200 : TIMES.face; // (time to read the card)
    const again = () => { run.times[run.task] = run.quick[run.task] = 0; begin(); };
    return {
        step(dt, sec) {
            const { m } = s, [me] = m.crafts; draw(s, dt); if (m.mode !== 'play') { run.times[run.task] -= sec; run.quick[run.task] -= sec * run.quickRate; } // the clock stops with the play
            s.panel.draw({ score: [...m.score], stars: s.level + 1, has: m.holder === null ? null : teamOf(m.holder) }); s.mine = me.has;
            if (m.mode === 'face') { const n = Math.ceil(m.left / TARGET_FPS); if (n !== s.said && n <= 3 && n > 0) _playHockey('tick'); s.said = n; }
            if (m.mode === 'play') { if (me.has) tip('has', 'You have the puck', 'Turn your nose to the blue goal and press [fire]'); else if (inCrease(rig.t.x, rig.t.z) && me.crease > 40) tip('crease', 'Nobody parks here', 'The half circle before a goal pushes every hovercraft out'); }
            if (m.mode !== 'over' || over) return;
            if (!after) { if (m.winner === 0) { playRebirth(); banner('You have won!', tr`${m.score[0]}:${m.score[1]}, and the penguins sing`); cheer(s, null, 400); } } after += dt; if (after < 150) return;
            over = true; if (m.winner === 1) lose('The blue side has won', s.level ? 'They go easier on you now. Pass to Iskra when the way is blocked, and take the puck off their bumpers.' : 'Stay between the puck and the orange goal, and take the puck off their bumpers.', again);
        },
        done: () => over && s.m.winner === 0, goal: () => (s.m.mode === 'play' ? at(s.m.puck.x, 46, s.m.puck.z).clone() : null), quiet: () => s.m.mode !== 'play', count: () => s.m.score.join(' : '),
        note() {
            const { m } = s, [me, , mate] = m.crafts, him = m.holder !== null && teamOf(m.holder) ? m.crafts[m.holder] : null; if (m.mode === 'face') return 'Face-off: the puck drops in the middle.'; if (m.mode !== 'play') return '';
            if (me.has && mate && passable(m)) return 'Iskra is open. Point your nose there and press [fire] to pass.';
            if (me.has) return Math.sin(rig.t.heading) * sideOf(0) > 0.3 ? 'Press [fire] to shoot at the blue goal.' : 'Turn towards the blue goal. Slowly, or the puck slips off your bumper.';
            if (him) return m.puck.x < 0 ? 'The blue side is coming! Get between the puck and the orange goal.' : 'A rival has the puck. Put your bumper to it, or shove him with [fire].';
            if (mate?.has) return 'Iskra has the puck. Drive ahead to the blue goal and wait for a pass.';
            return m.puck.x < 60 - RINK.a + RINK.crease ? 'The puck is right before your goal. Get it away!' : 'Drive into the puck with your bumper, to take it along.';
        },
        end() { s.panel.hide(); s.rings.end(0); }, hockey: s,
    };
}
