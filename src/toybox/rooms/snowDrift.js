/**
 * Mister Drift, whom the children built on the roundabout and forgot there. Three balls, three phases (phases.js), and no shot is fired:
 *   ball     he rides round the roundabout on his lowest ball. On snow it grows, on bare asphalt it shrinks, on grit it shrinks fast
 *   wall     the middle one stands on the island and throws snowballs like a machine. A wall of snow pushed ahead of the plough stops them,
 *            and left before him it buries him
 *   head     the head has rolled off to the top of the hill, and runs down again and again. In three bends it flies out, unless there is a bank
 * At the bottom is the school, and there he is put together again: he only wanted to stand where the children are.
 *
 *   driftFigure()          he as he stands there from the start (toybox/waiting.js)
 *   spawnDrift(estate)     → what bosses.js asks of a boss; `now` is what the co-pilot reads
 */
import { _playKillConfirm, _playSnow, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/plough.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { BANK, BENDS, LONG, PLACE, RING, runAt } from './snowMap.js';
import * as M from './snowModels.js';
import { clearShots, puff, throwBall, turn, wrap } from './snowPlay.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, { R } = M, TAU = Math.PI * 2, GOLD = [1, 0.85, 0.4], _a = new THREE.Vector3(), _b = new THREE.Vector3(), _axis = new THREE.Vector3();
/** His lowest ball: how big he starts (with a clean roundabout, and with all the snow of the first morning on it), and what a unit of the way does to it. */
export const ROLL = Object.freeze({ clean: 0.75, full: 1.15, most: 1.45, bursts: 0.32, pace: 1.45, grows: 0.0003, bare: 0.0005, grit: 0.0011, sways: 20 });
/** The middle one: how high he has to be buried, within what circle; his bursts; how high a wall has to be to stop a ball. */
export const HAIL = Object.freeze({ r: 55, buried: 15, on: 130, off: 110, every: 22, wall: 11, range: 300, digs: 0.01, block: 36 });
export const HEAD = Object.freeze({ pace: 3.3, waits: 380, sheds: 14000, r: 29 });

/** Him, standing: every ball on the one under it. */
function stack(m, size = 1, x = 0, z = 0, up = 0) { m.low.position.set(x, F + up + R.low * size * 0.92, z); m.low.scale.setScalar(size); m.mid.position.set(x, F + up + R.low * size * 1.84 + R.mid * 0.78, z); m.head.position.set(x, m.mid.position.y + R.mid * 0.86 + R.head * 0.74, z); }
/** He breathes, looks at whoever drives about, and blinks. */
function alive(m, t, { yaw, cross = 0.3, shout = 0, wave = 0 }) {
    m.head.eyes.forEach(e => { e.scale.y = t % 230 < 8 ? 0.1 : 1; }); m.head.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * cross; b.position.y = 16 + (cross < 0 ? 3 : 0); }); m.head.mouth(shout);
    m.mid.arms.forEach((a, i) => { const s = i ? -1 : 1; a.rotation.set(-0.35 - 1.5 * wave + 0.12 * Math.sin(t * 0.05 + i * 2) + 0.35 * wave * Math.sin(t * 0.22 + i * 2), s * (0.95 - 0.5 * wave), 0); }); return yaw;
}
export function driftFigure() { const m = M.drift(); stack(m); m.mid.rotation.y = m.head.rotation.y = 0; for (const g of [m.low, m.mid, m.head]) g.position.y -= F; let t = 0; m.low.children[0].onBeforeRender = () => { t++; alive(m, t, { cross: 0.35, shout: 0.15 }); m.head.rotation.y = 0.25 * Math.sin(t * 0.011); }; return m.root; }

export function spawnDrift(estate) {
    const { snow, grit, broom } = estate, m = M.drift(), now = { mode: 'roll', a: Math.PI, r: RING.mid, size: 1, s: 0, bend: 0, wait: 0, x: 0, z: 0, buried: 0, hail: false }; scene.add(m.root);
    let t = 0, yaw = Math.PI, shout = 0.6, spin = 0, quiet = 0, rumble = 0, clock = 0, shot = 0, fling = 0, out = null, ended = 0; const told = {};
    now.size = Math.min(ROLL.most, ROLL.clean + (ROLL.full - ROLL.clean) * clamp01(estate.onRing())); const start = now.size, fed = estate.onRing();
    const unit = makeUnit({ group: new THREE.Group(), name: 'Mister Drift', hp: 100, color: '#8fc4f0', xp: 400, boss: true, radius: 50, think() {}, resist: () => 0 }); unit.userData.decoy = true; const block = { x: 0, z: 0, r: 0 }; rig.blocks.push(block);
    const say = (key, ...line) => { if (!told[key]) { told[key] = true; banner(...line); } }, mine = (x, z) => Math.hypot(rig.t.x - x, rig.t.z - z);

    // --- 1: on his ball -------------------------------------------------------------------------------------------------------------------------------
    function rolls(dt) {
        const r = R.low * now.size, way = ROLL.pace * dt * Math.min(1, t / 80); now.a -= way / now.r; now.r = RING.mid + ROLL.sways * Math.sin(t * 0.004); now.x = Math.sin(now.a) * now.r; now.z = Math.cos(now.a) * now.r; spin += way / r;
        const deep = snow.mean(now.x, now.z, 22), ground = deep > 5 ? 'snow' : grit.has(now.x, now.z) ? 'grit' : 'bare'; now.ground = ground;
        now.size = Math.min(ROLL.most, now.size + way * (ground === 'snow' ? ROLL.grows : ground === 'grit' ? -ROLL.grit : -ROLL.bare));
        if (ground === 'snow') { say('grows', 'He grows on every metre of snow', 'Clear the roundabout, and let Salty grit it'); } else { if (Math.random() < 0.5 * dt) puff(now.x, F + 6, now.z, 1, 40); if (ground === 'grit') say('grit', 'Grit! He does not like that', 'The ball grows smaller and smaller'); }
        if ((rumble -= dt) <= 0) { rumble = 34; if (mine(now.x, now.z) < 330) _playSnow('rumble'); }
        const top = F + deep * 0.3 + r * 1.86, heading = now.a - Math.PI / 2; m.low.position.set(now.x, F + deep * 0.3 + r * 0.96, now.z); m.low.scale.setScalar(now.size); m.low.quaternion.setFromAxisAngle(_axis.set(Math.cos(heading), 0, -Math.sin(heading)), spin);
        const wob = Math.sin(t * 0.09) * 4; m.mid.position.set(now.x + wob, top + R.mid * 0.8 + Math.abs(Math.sin(t * 0.16)) * 3, now.z); m.mid.rotation.z = -wob * 0.02; m.head.position.set(now.x + wob * 0.4, m.mid.position.y + R.mid * 0.86 + R.head * 0.72, now.z); yaw = heading; block.r = 0; quiet -= dt;
        const dx = rig.t.x - now.x, dz = rig.t.z - now.z, d = Math.hypot(dx, dz) || 1; if (d < r * 0.9 + 26) { rig.t.x += dx / d * (r * 0.9 + 26 - d); rig.t.z += dz / d * (r * 0.9 + 26 - d); if (quiet <= 0) { quiet = 80; rig.shove(dx / d * 3.4, dz / d * 3.4, 60); rig.t.v *= 0.4; _playSnow('splat'); _playSnow('ho'); shout = 0.8; puff(now.x + dx * 0.5, F + 20, now.z + dz * 0.5, 14, 60); } }
    }
    function bursts() {
        _playSnow('pop'); _playSnow('crunch'); addShake(0.5); puff(now.x, F + 20, now.z, 40, 110); m.low.visible = false; for (let i = 0; i < 9; i++) { const a = rnd(0, TAU), q = rnd(20, 90); snow.add(now.x + Math.sin(a) * q, now.z + Math.cos(a) * q, 5200, 24); }
        now.mode = 'hop'; clock = 0; out = { x: now.x, z: now.z, y: m.mid.position.y }; heal(10);
    }

    // --- 2: the middle one ------------------------------------------------------------------------------------------------------------------------------
    const HIGH = R.mid * 0.86; let dug = 0;
    function hails(dt) {
        clock += dt; shot -= dt; fling = Math.max(0, fling - dt); const deep = snow.mean(0, 0, HAIL.r);
        if (now.mode === 'hop') { const k = Math.min(1, clock / 50), e = Math.sin(k * Math.PI) * 60; now.x = out.x * (1 - k); now.z = out.z * (1 - k); m.mid.position.set(now.x, out.y + (F + HIGH - out.y) * k + e, now.z); m.mid.rotation.z = 0; m.head.position.set(now.x, m.mid.position.y + R.mid * 0.86 + R.head * 0.74, now.z); if (k >= 1) { now.mode = 'dig'; clock = 0; dug = 0; puff(0, F + 8, 0, 24, 80); addShake(0.3); if (mine(0, 0) < 78) rig.shove(rig.t.x / 40, rig.t.z / 40, 40); } return; }
        block.x = block.z = 0; block.r = near(block.r, HAIL.block, 1.5 * dt); now.buried = deep;
        if (now.mode === 'dig') { // he makes himself room, and has his ammunition about him
            m.mid.rotation.y = yaw += 0.22 * dt; while (dug < clock / 5 && dug < 14) { dug++; const got = snow.take(0, 0, 80, 0.32); for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), q = rnd(100, 175); snow.add(Math.sin(a) * q, Math.cos(a) * q, got / 6, 24); } puff(0, F + 30, 0, 6, 100); } if (clock > 75) { now.mode = 'hail'; clock = -40; } return;
        }
        const dx = rig.t.x, dz = rig.t.z, d = Math.hypot(dx, dz), cycle = clock % (HAIL.on + HAIL.off); now.hail = clock > 0 && cycle < HAIL.on; yaw = turn(yaw, Math.atan2(dx, dz), 0.05 * dt); now.near = clamp01(deep / HAIL.buried);
        const low = clamp01(deep / HAIL.buried) * 8; m.mid.position.set(0, F + HIGH - low + (now.hail ? Math.abs(Math.sin(t * 0.5)) * 2 : 0), 0); m.head.position.set(0, m.mid.position.y + R.mid * 0.86 + R.head * 0.74, 0);
        if (now.hail && shot <= 0 && d < HAIL.range) {
            shot = HAIL.every; fling = 8; const side = (Math.floor(clock / HAIL.every) % 2 ? 1 : -1) * 26, c = Math.cos(yaw), s = Math.sin(yaw), time = Math.max(14, d / 6.2); _a.set(c * side + s * 40, m.mid.position.y + 22, -s * side + c * 40); _b.set(dx + rig.t.vx * time * 0.25 + rnd(-16, 16), F + 16, dz + rig.t.vz * time * 0.25 + rnd(-16, 16));
            throwBall(_a, _b, { time, size: 0.8, up: 4 + d * 0.05, meets(p) {
                const ex = rig.t.x - p.x, ez = rig.t.z - p.z, e = Math.hypot(ex, ez), ahead = -(ex * Math.sin(rig.t.heading) + ez * Math.cos(rig.t.heading)); if (e > 66) return false;
                const behind = rig.down && rig.front >= HAIL.wall && ahead > 0.55 * e; if (behind) { if (e < 64 && p.y < F + 52) { puff(p.x, p.y, p.z, 4, 40); _playSnow('crunch'); now.stopped = (now.stopped ?? 0) + 1; return true; } return false; }
                if (e > 30) return false; const q = Math.hypot(rig.t.x, rig.t.z) || 1; rig.shove(rig.t.x / q * 1.2, rig.t.z / q * 1.2, 30); rig.t.v *= 0.86; _playSnow('splat'); puff(p.x, p.y, p.z, 7, 50); estate.hits++; say('wall', 'Behind a wall of snow they cannot reach you', 'Set the blade straight and push one ahead of you'); return true;
            } });
        }
        if (!now.hail && clock > 0 && cycle - dt < HAIL.on) { const got = snow.take(0, 0, HAIL.r, HAIL.digs); if (got > 1500) { for (let i = 0; i < 5; i++) { const a = rnd(0, TAU); snow.add(Math.sin(a) * 120, Math.cos(a) * 120, got / 5, 24); } puff(0, F + 20, 0, 8, 70); } _playSnow('oh'); }
    }

    // --- 3: the head --------------------------------------------------------------------------------------------------------------------------------------
    const TOP = () => runAt(0, {}), _r = {}; let hop = null, back = 0;
    /** In a bow through the air from where it is to there. */
    const leap = (to, high, time, then) => { hop = { from: m.head.position.clone(), to: to.clone(), high, time, t: 0, then }; };
    const upHill = then => { const p = TOP(); leap(_a.set(p.x, F + p.y + 17 + HEAD.r * 0.9, p.z), 130, 85, then); };
    const banked = () => [0, 1, 2].map(i => estate.bank(i)), firstOpen = () => banked().findIndex(n => n < BANK.need);
    function runs(dt) {
        const h = m.head; clock += dt; now.banks = banked(); now.open = now.banks.findIndex(n => n < BANK.need); block.r = near(block.r, now.mode === 'home' ? 0 : HAIL.block, dt);
        if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time); h.position.lerpVectors(hop.from, hop.to, k).y += hop.high * 4 * k * (1 - k); back += 0.16 * dt; h.rotation.set(0, yaw, 0, 'YXZ'); h.rotateX(back); now.x = h.position.x; now.z = h.position.z; if (k >= 1) { const { then } = hop; hop = null; back = 0; puff(h.position.x, h.position.y - 20, h.position.z, 12, 60); then?.(); } return; }
        if (now.mode === 'top') { yaw = turn(yaw, Math.atan2(rig.t.x - h.position.x, rig.t.z - h.position.z), 0.06 * dt); h.rotation.set(0, yaw, 0, 'YXZ'); h.position.y = F + TOP().y + 17 + HEAD.r * 0.9 + Math.abs(Math.sin(t * 0.12)) * 5; now.wait = Math.max(0, (now.open < 0 ? Math.min(HEAD.waits, 90) : HEAD.waits) - clock); if (now.wait <= 0) { now.mode = 'run'; now.s = 0; now.bend = 0; _playSnow('whee'); shout = 1; } }
        else if (now.mode === 'run') {
            now.s += HEAD.pace * Math.min(1, 0.3 + now.s / 60) * dt; runAt(now.s, _r); const deep = snow.height(_r.x, _r.z); spin += HEAD.pace * dt / HEAD.r; yaw = _r.h;
            const b = BENDS[now.bend], q = b ? clamp01(1 - Math.abs(now.s - b.mid) / 90) : 0, lean = b ? b.side * q * 14 : 0; h.position.set(_r.x - Math.cos(_r.h) * lean, F + _r.y + Math.min(26, deep * 0.5) + HEAD.r * 0.9 + 8 * q, _r.z + Math.sin(_r.h) * lean); h.rotation.set(0, yaw, 0, 'YXZ'); h.rotateX(spin); now.x = h.position.x; now.z = h.position.z; if (Math.random() < 0.6 * dt) puff(now.x, h.position.y - 20, now.z, 1, 40);
            if (mine(now.x, now.z) < 44 && quiet <= 0) { quiet = 90; const e = mine(now.x, now.z) || 1; rig.shove((rig.t.x - now.x) / e * 2.6, (rig.t.z - now.z) / e * 2.6, 40); _playSnow('splat'); } quiet -= dt;
            if (b && now.s >= b.mid) {
                if (estate.bank(now.bend) >= BANK.need) { now.bend++; if (!told[`bend${now.bend}`]) { heal(5); _playKillConfirm(); say(`bend${now.bend}`, tr`Bend ${now.bend}/3 holds`, now.bend < 3 ? 'On it rolls to the next one' : 'And now down to the school!'); } }
                else { const f = b.flags[2]; now.mode = 'out'; _playSnow('oh'); shout = 1; say('out', 'Out of the bend it flies!', 'Push a bank up on the side with the flags'); leap(_a.set(f.x + f.ox * 190, F + 22 + HEAD.r, f.z + f.oz * 190), 46, 46, () => { _playSnow('giggle'); for (let i = 0; i < 7; i++) { const g = b.flags[i % 5]; snow.add(g.x + rnd(-24, 24), g.z + rnd(-24, 24), HEAD.sheds / 7, 26); } clock = 0; now.mode = 'laugh'; }); }
            }
            if (now.s >= LONG - 46) { now.mode = 'home'; clock = 0; ended = 0; block.r = 0; _playSnow('pop'); addShake(0.3); estate.party(); broom.visible = false; out = { x: h.position.x, z: h.position.z }; puff(0, F + 30, 0, 24, 90); }
        } else if (now.mode === 'laugh') { h.rotation.set(0, yaw = turn(yaw, Math.atan2(rig.t.x - h.position.x, rig.t.z - h.position.z), 0.2 * dt), Math.sin(t * 0.5) * 0.15, 'YXZ'); shout = Math.max(shout, 0.6); if (clock > 55) { now.mode = 'back'; upHill(() => { now.mode = 'top'; clock = 0; }); } }
        else if (now.mode === 'home') { // the children put him together: a new ball, the middle one, the head, the broom
            const k = Math.min(1, clock / 60), size = 0.72 * (1 - (1 - k) ** 2), x = PLACE.x, z = PLACE.z, j = clamp01((clock - 50) / 50), i = clamp01((clock - 95) / 45); m.low.visible = true; m.low.quaternion.identity(); m.low.scale.setScalar(Math.max(0.01, size)); m.low.position.set(x, F + R.low * size * 0.92, z); const midY = F + R.low * 0.72 * 1.84 + R.mid * 0.78, headY = midY + R.mid * 0.86 + R.head * 0.74;
            if (clock > 50) { m.mid.position.set(x, midY + 120 * (1 - j) ** 2, z); m.mid.rotation.set(0, Math.PI, 0); m.mid.visible = true; } else if (clock > 6) m.mid.visible = false;
            h.position.set(out.x + (x - out.x) * i, F + HEAD.r + (headY - F - HEAD.r) * i + Math.sin(i * Math.PI) * 60, out.z + (z - out.z) * i); h.rotation.set(0, turn(yaw, Math.PI, 9 * i), 0, 'YXZ'); now.x = x; now.z = z;
            if (i >= 1 && !ended) { ended = 1; yaw = Math.PI; _playSnow('cheer'); _playKillConfirm(); addShake(0.2); sparkle(_a.set(x, headY + 30, z), GOLD, 50); broom.visible = true; broom.scale.setScalar(1.5); broom.rotation.set(0, 0, -0.1); broom.position.set(x - 52, F + 14, z - 24); banner('There. Where the children are', 'That was all he wanted'); } if (clock > 230 && unit.hp > 0) unit.hp = 0;
        }
    }

    const aimBank = () => { const i = Math.max(0, now.open ?? 0), row = estate.flags[i], o = row.find(q => !q.on) ?? row[2]; return _a.set(o.x, F + 80, o.z); };
    const fight = phases(() => unit.hp, [
        { note: () => (now.ground === 'grit' ? tr`He melts on the grit: ${Math.round(100 * now.size)}%. Keep the road round him clear.` : now.ground === 'bare' ? tr`He shrinks on bare asphalt: ${Math.round(100 * now.size)}%. Go on clearing the roundabout.` : tr`Clear the snow off the roundabout, for he grows on snow. Cleared: ${Math.round(100 * now.size)}%.`), aim: () => _a.set(now.x, F + 130 * now.size + 90, now.z),
            enter() { playBossRoar(); if (fed > 1.12) banner('He has eaten all you pushed to him', 'He begins bigger than he had to be'); else if (fed < 0.6) banner('There is little snow round him', 'He begins small'); }, step: rolls, done: () => now.size <= ROLL.bursts },
        { title: 'The bottom one is gone!', sub: 'He has come apart, and the middle ball throws snowballs from the island. Push a wall of snow up to it with the blade straight.', enter: bursts, note: () => (now.mode !== 'hail' ? 'He digs himself free' : rig.down && rig.front >= HAIL.wall ? tr`Your wall of snow stops the balls. Push it on, right up to him: ${Math.round(100 * (now.near ?? 0))}%.` : now.hail ? 'Lower the blade with [fire], set it straight with the arrows, and push a wall of snow ahead of you.' : tr`He is out of breath and does not throw. Bury him in snow now: ${Math.round(100 * (now.near ?? 0))}%.`),
            aim: () => _a.set(0, F + 130, 0), step: hails, done: () => now.mode === 'hail' && now.buried >= HAIL.buried },
        { title: 'Only the head looks out. And off it hops!', sub: 'He wants to the top of the hill, to the children. His head will roll there if you pile up a bank of snow at each of three bends.', enter() { clearShots(); _playSnow('crunch'); _playSnow('giggle'); heal(10); now.mode = 'back'; clock = 0; now.hail = false; upHill(() => { now.mode = 'top'; clock = 0; }); },
            note: () => (now.mode === 'home' ? 'He is where he wanted to be' : now.mode === 'run' ? (now.open === undefined || now.open < 0 ? 'Round every bend!' : 'His head is rolling. Drive out of its way.') : now.open >= 0 ? tr`Push snow to the outside of bend ${now.open + 1}, until all its flags are green: ${now.banks?.[now.open] ?? 0}/${BANK.need}.` : 'All three banks stand. Here it comes!'), aim: () => (now.mode === 'top' && now.open >= 0 ? aimBank() : _a.copy(m.head.position).setY(m.head.position.y + 60)), step: runs, done: () => false },
    ]);
    const progress = () => [clamp01((start - now.size) / (start - ROLL.bursts)), now.near ?? 0, now.mode === 'home' ? 1 : (now.banks ?? []).filter(n => n >= BANK.need).length / 3.3][fight.index];
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1 || now.size > 1.2, now, firstOpen,
        tick(dt) {
            t += dt; if (unit.hp > 0) fight.step(dt); unit.group.position.set(now.x, F + 60, now.z); shout = Math.max(0, shout - 0.02 * dt); const p = fight.index;
            alive(m, t, { cross: now.mode === 'home' ? -0.35 : p === 2 ? -0.1 : 0.4, shout: Math.max(shout, now.hail ? 0.5 : 0, ended ? 0.5 : 0), wave: p === 0 ? 0.7 : now.hail ? 0.3 : ended ? 0.8 : 0 });
            if (p < 2) { m.mid.rotation.y = yaw; m.head.rotation.set(0, yaw + (p ? 0 : 0.7 * Math.max(-1, Math.min(1, wrap(Math.atan2(rig.t.x - now.x, rig.t.z - now.z) - yaw)))), 0); if (fling > 0) { const a = m.mid.arms[Math.floor(clock / HAIL.every) % 2]; a.rotation.x = -2 + 2.4 * (1 - fling / 8); } }
        },
        end() { clearShots(); rig.clear(); }, rest(dt) { t += dt; alive(m, t, { cross: -0.35, shout: 0.35, wave: 0.55 + 0.3 * Math.sin(t * 0.02) }); m.head.rotation.y = Math.PI + 0.3 * Math.sin(t * 0.02); },
    };
}
