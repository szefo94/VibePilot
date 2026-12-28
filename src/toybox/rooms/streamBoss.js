/**
 * The Master Beaver, who builds without a permit: spawnChief(stream) → what bosses.js asks of a boss.
 *
 *   dam       three marked posts hold his dam. He walks up and down on it, throws mud, rolls logs into the pool, and mends a post
 *             that is let alone. When the third one goes, the dam bursts and the pool runs out — with his lodge, which is a raft
 *   chase     down the stream after it. It turns in the current, so that all four kegs under it come into view: shoot them off. He
 *             pedals, throws mud from the roof, and pushes logs overboard. In the last pool it goes round
 *   flood     without its kegs it sits deep in the water. When he opens the hatch to bail, fill it up faster than he can empty it
 * The jet of the water cannon in his face spoils whatever he is about to throw.
 */
import { playBossRoar, playCritter, playGlass, playRebirth, playWaterJet, _playKeyClick, _playToyGun } from '../../audio.js';
import { shapeOf, invalidateShape } from '../../combat/hitShapes.js';
import { damagePlayer } from '../../combat/collision.js';
import { TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, RING, SPARK, emit, sparkle } from '../../effects/particles.js';
import { airUnits, bullets } from '../../entities/registry.js';
import { clearWreck, destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { destroyLabel } from '../../ui/labels.js';
import { banner } from '../hud.js';
import { armour, mount, nearest, phases, shaken, sumHp, alive } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, shoot, turnTo } from '../toys.js';
import { burst, ease, near, rnd } from './spaceKit.js';
import { DAM_S, END_S, STREAM, at, find, startAt, wayAt } from './streamMap.js';
import * as M from './streamModels.js';
import { splash, thrower } from './streamPlay.js';

const POST = 300, KEG = 220, HULL = 850, MEND = 24, OPEN_S = 4.6, SHUT_S = 2.6, SINK_S = 3.2, WINDS = 48, FOAM = [0.9, 0.97, 1], GOLD = [1, 0.85, 0.4];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = {}, _c = {};

export function spawnChief(stream) {
    const { fort, chief: b, dam, surface } = stream, group = fort.group, him = b.group, hand = new THREE.Vector3(), to = new THREE.Vector3(), from = new THREE.Vector3();
    ownShot('mud', { r: 6, make: M.mudball }); fort.idle = false;
    b.arms[1].getObjectByName('hammer').visible = false; const arm = thrower(b, M.mudball(), 6.5);
    let t = 0, mode = 'leap', k = 0, c = 0, wait = 90, wind = 0, throws = 0, stun = 0, mending = null, s = STREAM.lodge.s, side = STREAM.lodge.c, round = 0, turn = 0, hatch = 0, cycle = 0, dry = 9, sinking = 0, gone = false, speed = 0;
    const logs = [], swims = [];

    // --- What can be shot off ---
    const posts = STREAM.props.map((x, i) => { const m = dam.props[i], p = m.position.toArray(); m.position.set(0, 0, 0); m.traverse(q => { q.userData.noHit = false; }); const o = mount({ parent: dam.group, mesh: m, at: p, name: 'Marked post', hp: POST, color: '#ffd23a', radius: 40, labelY: 74, open: () => fight.index === 0 }); o.quiet = 9; o.was = POST; return o; });
    const kegs = fort.kegs.map((m, i) => { group.remove(m); return mount({ parent: group, mesh: m, at: M.FORT.kegs[i], name: 'Keg', hp: KEG, color: '#ffb45a', radius: 26, labelY: 30, open: () => fight.index === 1 }); });
    for (const m of fort.kegs) m.position.set(0, 0, 0);
    const shake = shaken(kegs, 0.35), left = list => alive(list);
    invalidateShape(group); shapeOf(group);

    const unit = makeUnit({ group, name: 'Master Beaver', hp: HULL, color: '#ffb03a', xp: 400, boss: true, radius: 62, resist: n => { const got = guard(n); if (got > 0) { dry = 0; const p = plane.position; sparkle(_v.copy(group.position).lerp(p, 0.3).setY(group.position.y + 50), FOAM, 5); } return got; }, think() {} });
    const fight = phases(() => unit.hp, [
        { note: () => tr`Shoot the marked posts out of the dam before he mends them. Posts left: ${left(posts)}.`, done: () => !left(posts), aim: () => nearest(posts)?.at ?? group.position },
        { title: 'The dam has burst!', sub: 'The dam is broken, but his lodge is a raft and floats away. Follow it down the stream and shoot off its four kegs.', enter() { dam.burst(); fort.wheel.visible = true; playBossRoar(); mode = 'leap'; k = 0; from.copy(him.position); clearLogs(); round = 0; wait = 150; }, note: () => tr`Shoot the kegs off the raft as it turns. Kegs left: ${left(kegs)}.`, done: () => !left(kegs), aim: () => nearest(kegs)?.at ?? group.position },
        { title: 'It is taking in water!', sub: 'He opens a hatch to bail the water out. Hold [fire] and pump water into it, faster than he empties it.', floor: 1, open: () => hatch > 0.5, enter() { cycle = SHUT_S; fort.wheel.visible = false; invalidateShape(group); shapeOf(group); }, note: () => (sinking ? 'Glug, glug, glug…' : hatch > 0.5 ? 'THE HATCH IS OPEN: hold [fire] and pump water into it!' : 'The hatch is shut. Dodge the mud he throws, and wait until he opens it.'), aim: () => group.position },
    ]), guard = armour(() => fight, () => _v.copy(group.position).setY(group.position.y + 45), shake);

    const seatOnDam = () => dam.point(c, to), seatOnFort = () => to.set(...M.FORT.seat).applyMatrix4(group.matrixWorld).setY(group.position.y + 57 - 33 * ease(hatch));
    /** A log on its way: rolled off the dam, or pushed overboard. It drifts, and can be shot to pieces. */
    function rollLog(x, z, vx, vz) {
        const m = new THREE.Group(); m.add(M.log()); m.position.set(x, surface(x, z) + 34, z); m.rotation.y = Math.atan2(vx, vz) + Math.PI / 2; let age = 0, vy = 40;
        const u = makeUnit({ group: m, name: 'Log', hp: 30, color: '#c98a4a', radius: 30, labelY: 26, think(au, dt) {
            const sec = dt / TARGET_FPS, p = m.position; age += sec; stream.current(p.x, p.z, _c); const ease1 = Math.max(0, 1 - age / 9); p.x += (vx * ease1 + _c.x * 0.7) * dt; p.z += (vz * ease1 + _c.z * 0.7) * dt; m.children[0].rotation.x += sec * 4 * ease1;
            const y = surface(p.x, p.z) - 1; if (p.y > y) { vy -= 220 * sec; p.y += vy * sec; if (p.y <= y) splash(p, 0.9); } else p.y = near(p.y, y, 2 * dt);
            const q = find(p.x, p.z, _q); if (q.e > -14) { p.x += q.nx * dt; p.z += q.nz * dt; }
            if (age > 12) { u.hp = 0; airUnits.splice(airUnits.indexOf(u), 1); destroyLabel(u.label); scene.remove(m); }
            else if (!state._playerDown && _w.subVectors(plane.position, p).setY(0).lengthSq() < 36 * 36 && Math.abs(plane.position.y - p.y) < 24) { damagePlayer(11, p); u.hp = 0; destroyAirUnit(u, { reward: false }); }
        } });
        logs.push(u);
    }
    function clearLogs() { for (const u of logs) if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } logs.length = 0; }

    /** Water in his face: it spoils the throw. */
    function face() { for (const o of bullets) if (o.life > 0 && o.position.distanceToSquared(_v.copy(him.position).setY(him.position.y + 34)) < 24 * 24) { o.life = 0; if (stun <= 0) { stun = 1.1; wind = 0; playCritter('beaver'); burst(_v, 8, { color: FOAM, v: 60, s1: 8 }); } } }
    /** Wind up in plain sight, then let go. → true while he is busy with it */
    function throwing(dt, pace, every) {
        if (wind > 0) {
            wind = Math.min(1, wind + dt / WINDS); arm.raise(wind); if (wind < 1) return true;
            arm.hand(hand); const target = aimPoint(hand, 0.82), n = ++throws % 3 === 0 ? 3 : 1;
            for (let i = 0; i < n; i++) shoot(hand, target, { toy: 'mud', speed: 0.82, damage: 8, spread: 0.03, turn: (i - (n - 1) / 2) * 0.17 });
            _playToyGun('cork'); arm.loose(); wind = 0; wait = between(pace, WINDS) + rnd(0, 40); if (throws % every === 0) heave(); return false;
        }
        arm.raise(0); if ((wait -= dt) > 0 || state._playerDown || him.position.distanceTo(plane.position) > 430) return false; wind = 0.01; return true;
    }
    function heave() {
        if (fight.index === 0) { _v.subVectors(plane.position, him.position).setY(0).normalize(); rollLog(him.position.x + _v.x * 44, him.position.z + _v.z * 44, _v.x * 0.8, _v.z * 0.8); }
        else { const q = find(group.position.x, group.position.z, _q); rollLog(group.position.x - q.tx * 74, group.position.z - q.tz * 74, -q.tx * 0.25, -q.tz * 0.25); }
        _playKeyClick(); playCritter('beaver');
    }

    function onDam(sec, dt) {
        for (const o of posts) { if (!o.alive) continue; o.quiet = o.unit.hp < o.was - 0.01 ? 0 : o.quiet + sec; o.was = o.unit.hp; if (o.quiet < 1.2 && Math.random() < sec * 16) emit(PUFF, o.at.x, o.at.y + 8, o.at.z, { vy: 30, vx: rnd(-30, 30), vz: rnd(-30, 30), g: 90, life: 0.8, s0: 2, s1: 8, color: FOAM, a: 0.6 }); }
        posts.forEach(o => { if (!o.alive && !o.over) { o.over = true; dam.slump(); playGlass(0.4); } });
        const hurt = posts.filter(o => o.alive && o.unit.hp < POST && o.quiet > 3.5).sort((a, d) => a.unit.hp - d.unit.hp)[0]; mending = hurt && wind <= 0 ? hurt : null;
        // `c` runs the other way from the dam's own x
        const goal = mending ? -STREAM.props[posts.indexOf(mending)] : Math.max(-104, Math.min(104, find(plane.position.x, plane.position.z, _q).c * 0.8)), step = Math.max(-0.75, Math.min(0.75, goal - c)) * dt;
        if (wind <= 0) c += step; seatOnDam(); const walk = wind <= 0 && Math.abs(goal - c) > 2; him.position.copy(to); him.position.y += walk ? Math.abs(Math.sin(t * 12)) * 3 : 0;
        if (mending && !walk) { // back to the player, he hammers
            turnTo(him, dam.group.rotation.y, 0.12 * dt); arm.raise(0); b.arms[1].rotation.x = -1.1 + Math.abs(Math.sin(t * 9)) * 1.6; b.body.rotation.x = 0.3; mending.unit.hp = Math.min(POST, mending.unit.hp + MEND * sec); mending.was = mending.unit.hp;
            if (Math.random() < sec * 7) { _playKeyClick(); emit(GLOW, mending.at.x, mending.at.y + 46, mending.at.z, { life: 0.15, s0: 12, s1: 26, color: GOLD, glow: 1 }); } return;
        }
        turnTo(him, walk && wind <= 0 && Math.abs(goal - c) > 24 ? wayAt(DAM_S) + Math.PI / 2 * Math.sign(goal - c) : headingToPlayer(him), 0.14 * dt); throwing(dt, 74, 4);
    }
    /** Down the stream, never quite out of reach: he waits for an audience. */
    function sail(sec, dt) {
        const p = find(plane.position.x, plane.position.z, _q).s, gap = s - p, want = gap < 170 ? 1.12 : gap > 330 ? 0.3 : 0.86;
        speed = near(speed, state._playerDown ? 0.2 : want, 0.02 * dt);
        if (s < END_S - 190) { s += speed * dt; side = near(side, s < DAM_S - 330 ? side : 0, 0.7 * dt); const [x, z] = at(s, side); to.set(x, 0, z); }
        else { round += sec * 0.34; const [x, z] = STREAM.basin; to.set(x + Math.sin(round) * 78, 0, z + Math.cos(round) * 78); }
        _v.subVectors(to, group.position).setY(0); const d = _v.length(); if (d > 0.1) group.position.addScaledVector(_v.divideScalar(d), Math.min(d, 1.3 * dt));
        turn = near(turn, 0.55, sec * 0.3); group.rotation.y += turn * sec; group.rotation.x = near(group.rotation.x, 0.03 * Math.sin(t * 1.6) + (4 - left(kegs)) * 0.012, sec); group.rotation.z = near(group.rotation.z, 0.05 * Math.sin(t * 1.9), sec);
        fort.sunk = near(fort.sunk, (4 - left(kegs)) * 4.5 + (fight.index === 2 ? (1 - unit.hp / HULL) * 16 : 0), sec * 7);
        if (Math.random() < sec * 24) { _v.set(rnd(-50, 50), 0, -66).applyMatrix4(group.matrixWorld); emit(PUFF, _v.x, surface(_v.x, _v.z) + 2, _v.z, { vx: rnd(-12, 12), vy: rnd(10, 40), vz: rnd(-12, 12), g: 90, life: 1, s0: 3, s1: 11, color: FOAM, a: 0.6 }); }
    }
    /** The lid: shut while he throws, open while he bails. */
    function bail(sec) {
        dry += sec; cycle -= sec; const open = cycle < 0; if (cycle < -OPEN_S) { cycle = SHUT_S; wait = 30; }
        const was = hatch; hatch = near(hatch, open ? 1 : 0, sec * 2.6); if (was <= 0.5 && hatch > 0.5) { playCritter('beaver'); banner('The hatch is open!', 'FIRE!'); }
        if (hatch > 0.5) {
            if (dry > 1.4) unit.hp = Math.min(HULL, unit.hp + 22 * sec); b.arms.forEach((m, i) => { m.rotation.x = -1.6 + 0.9 * Math.sin(t * 7 + i * 0.6); });
            if (Math.random() < sec * 26) { const a = headingToPlayer(him) + 0.7 * Math.sin(t * 7); emit(PUFF, him.position.x, him.position.y + 40, him.position.z, { vx: Math.sin(a) * 90, vy: rnd(60, 110), vz: Math.cos(a) * 90, g: 190, life: 1.2, s0: 3, s1: 9, color: FOAM, a: 0.75 }); }
            if (Math.random() < sec * 10) emit(GLOW, group.position.x, group.position.y + 62, group.position.z, { life: 0.12, s0: 34, s1: 44, color: GOLD, glow: 1, a: 0.5 });
        }
    }
    /** What has been shot off swims away. */
    function castOff(o) { const m = kegs[o].unit.group, n = M.keg(); scene.add(n); swims.push({ m: n, t: 0 }); n.position.copy(m.position); n.quaternion.copy(m.quaternion); n.userData.noHit = true; splash(m.position, 1); playGlass(0.3); clearWreck(kegs[o].unit); }

    const boss = {
        unit, fight, posts, kegs, logs, gentle: true, get hatch() { return hatch; }, get mode() { return mode; }, get sinking() { return sinking; }, get mending() { return !!mending; }, get s() { return s; }, chief: him,
        /** Where the boat is put back: above the dam, or behind the fortress. */
        get starts() { return fight.index === 0 ? [startAt(STREAM.lodge.s - 330), startAt(DAM_S - 330)] : [startAt(Math.max(STREAM.lodge.s - 330, Math.min(END_S - 420, s - 270)))]; },
        tick(dt) {
            const sec = dt / TARGET_FPS; t += sec; if (gone) return;
            for (const o of swims) { o.t += sec; const p = o.m.position; stream.current(p.x, p.z, _c); p.x += _c.x * dt; p.z += _c.z * dt; p.y = surface(p.x, p.z) + Math.sin(t * 3) * 2 - 14 * Math.max(0, o.t - 6); o.m.rotation.z += sec * 2; if (o.t > 11) o.m.visible = false; }
            if (sinking) { sink(sec); return; }
            stun = Math.max(0, stun - sec); arm.step(sec); b.tail.rotation.x = 0.25 * Math.sin(t * 6); b.head.rotation.set(stun ? 0.2 * Math.sin(t * 40) : 0, stun ? 0.5 * Math.sin(t * 34) : 0.15 * Math.sin(t * 2), 0);
            if (fight.index > 0) { sail(sec, dt); group.updateMatrixWorld(true); kegs.forEach((o, i) => { if (!o.alive && !o.over) { o.over = true; castOff(i); } }); }
            if (fight.index === 2) bail(sec); fort.hatch.rotation.x = -1.9 * ease(hatch); fort.hatch.visible = true;
            // He is never simply somewhere else: he leaps there
            if (mode === 'leap') { if (!k) from.copy(him.position); k = Math.min(1, k + sec / 1.5); (fight.index ? seatOnFort : seatOnDam)(); him.position.lerpVectors(from, to, ease(k)); him.position.y += Math.sin(k * Math.PI) * 170; him.rotation.y += sec * 7 * (1 - k); arm.raise(0); if (k === 1) { mode = 'busy'; splash(_v.copy(to).setY(to.y - 30), 0.5); playCritter('beaver'); } }
            else { face(); if (fight.index === 0) { if (stun <= 0) onDam(sec, dt); else arm.raise(0); } else { seatOnFort(); him.position.copy(to); turnTo(him, headingToPlayer(him), 0.14 * dt); if (hatch > 0.2) wind = 0; else if (stun <= 0) throwing(dt, fight.index === 1 ? 62 : 26, 3); else arm.raise(0); } }
            for (const o of [...posts, ...kegs]) o.seat(); shake.step(); fight.step(dt);
            if (fight.index === 2 && unit.hp <= 1.01) { sinking = 0.001; clearLogs(); hatch = 1; from.copy(him.position); playWaterJet(3, 1); playBossRoar(); banner('His fortress is full to the brim', 'He promises to ask first next time'); }
        },
        end() { clearLogs(); }, maxHp: 3 * POST + 4 * KEG + HULL, hp: () => (sinking ? 1 : sumHp(posts) + sumHp(kegs) + Math.max(0, unit.hp)), angry: () => fight.index > 0,
    };
    /** It goes down with a gurgle; he is left with a paddle of a tail, and waves. */
    function sink(sec) {
        sinking += sec; const q = sinking / SINK_S; fort.sunk += sec * 34 * Math.min(1, sinking); group.rotation.z += sec * 0.09; group.rotation.y += sec * 0.3;
        const y = surface(group.position.x, group.position.z); him.position.set(group.position.x, near(him.position.y, y - 22 + 2 * Math.sin(t * 4), 60 * sec), group.position.z); turnTo(him, headingToPlayer(him), 0.1); b.arms.forEach((m, i) => { m.rotation.x = i ? -2.5 + 0.4 * Math.sin(t * 9) : -0.4; });
        for (let i = 0; i < 2; i++) emit(PUFF, group.position.x + rnd(-50, 50), y + 2, group.position.z + rnd(-50, 50), { vy: rnd(20, 70), g: 90, life: 1, s0: 5, s1: 18, color: FOAM, a: 0.7 });
        if (q < 1) return;
        gone = true; unit.hp = 0; airUnits.splice(airUnits.indexOf(unit), 1); destroyLabel(unit.label); stream.solids.remove(fort.solid); splash(_v.copy(group.position).setY(y), 1.8); playRebirth(); emit(RING, group.position.x, y + 4, group.position.z, { life: 1.2, s0: 20, s1: 260, color: GOLD, glow: 1 });
        burst(_v, 40, { kind: SPARK, color: GOLD, v: 170, glow: 1, s0: 6, s1: 2 });
    }
    return (stream.boss = boss);
}
