/**
 * The Great Tortoise: Legate Blaszak on a fort of bottle caps that rolls on four thread reels. What it does on the road is in sim/siege.js
 * (GREAT); here is what one sees of it, and the fight as toybox/phases.js has it:
 *   1  closed: nothing gets through the caps. Shoot the reels off; with two of them gone it stops where it is
 *   2  it stands, its shell open: every tower in reach hurts it. It throws stones at towers and at the ballista, calls cohorts, and after a
 *      while two new reels are on and it rolls again, closed
 *   3  less than half is left: it runs for the fort, open
 *
 *   spawnGreat(site)   → what bosses.js asks of a boss. `again()`: the stage was lost, from the beginning
 */
import { _playHillfort, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { FIRE, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { scene } from '../../core/scene.js';
import { GREAT } from '../../sim/siege.js';
import { phases } from '../phases.js';
import { makeUnit } from '../toys.js';
import { NODES, TREES } from './hillfortMap.js';
import { dust, turn } from './hillfortPlay.js';
import { rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.8, 0.34], STEEL = [0.85, 0.9, 0.96], SMOKE = [0.5, 0.47, 0.44], R = 60;

export function spawnGreat(site) {
    const { siege, great: m } = site, unit = makeUnit({ group: new THREE.Group(), name: 'Legate Blaszak', hp: 100, color: '#c8392c', xp: 500, boss: true, radius: R, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const home = [NODES.gate[0], NODES.gate[1] - 150]; let t = 0, open = 0, low = 0, roll = 0, sank = 0, loose = [], won = 0, fight = null;
    const foe = () => siege.boss, hp = () => (foe() ? 100 * Math.max(0, foe().hp) / foe().maxHp : 100), at = new THREE.Vector3();
    const reels = () => foe()?.reels.filter(h => h > 0).length ?? GREAT.reels, near = () => foe() && TREES.some((o, i) => siege.traps[i].wait <= 0 && Math.hypot(o.at.x - foe().x, o.at.z - foe().z) < 130);
    const list = () => [
        { note: () => (!foe() ? 'The Great Tortoise is at the southern gate. Put your last acorns into towers, and into the smithy by the fort.' : siege.jam > 0 ? 'A stone has jammed the bow. Keep driving, the crew will have it free in a moment.' : 'The caps let nothing through. Shoot at the thread reels it rolls on: hold [fire] and aim at it.'), aim: () => at, done: () => foe() && foe().mode !== 'shell' },
        { title: 'The Great Tortoise stands still', sub: 'Its shell is open now. Every tower that reaches it hurts it, so this is the time for the horn.', note: () => (foe()?.mode === 'shell' ? 'Two new reels are on, and it rolls again with its shell closed. Shoot them off with [fire] where many of your towers reach it.' : near() ? 'It stands under the apple net. Shoot the red disc on the post with [fire].' : 'Its shell is open. Shoot with [fire], throw pitch with [missile], and wake your towers with [flares]. Drive out of the red circles.'), aim: () => at, done: () => foe()?.mode === 'runs' },
        { title: 'The Legate has had enough of orders', sub: 'He makes a run for the fort, and nothing shields him now. Stop him before he gets there!', note: 'He is running for the fort with his shell open. Stay with him and keep shooting with [fire].', aim: () => at, done: () => false },
    ];
    const begin = () => { fight = phases(hp, list()); }; begin();
    function fallOff(i) { const g = m.reels[i]; g.getWorldPosition(at); const r = g.clone(); r.position.copy(at); r.rotation.set(0, m.root.rotation.y, 0, 'YXZ'); scene.add(r); loose.push({ r, v: rnd(1.6, 2.6), a: m.root.rotation.y + (i % 2 ? 1 : -1) * rnd(1, 1.6), t: 130 }); g.visible = false; for (let k = 0; k < 14; k++) emit(SPARK, at.x, F + 20, at.z, { vx: rnd(-90, 90), vy: rnd(10, 110), vz: rnd(-90, 90), g: 130, life: 0.8, s0: 4, s1: 1.5, color: k % 2 ? GOLD : STEEL }); addShake(0.35); _playHillfort('crash'); }
    function react(ev) {
        if (ev.type === 'reel') fallOff(ev.i);
        if (ev.type === 'stands') { playBossRoar(); dust(ev.foe.x, ev.foe.z, 26, 120); addShake(0.6); }
        if (ev.type === 'mended') { _playHillfort('build'); m.reels.forEach((g, i) => { if (ev.foe.reels[i] > 0) g.visible = true; }); dust(ev.foe.x, ev.foe.z, 14, 70); }
        if (ev.type === 'runs') { playBossRoar(); m.reels.forEach(g => { g.visible = true; }); addShake(0.5); }
        if (ev.type === 'cohort') _playHillfort('march');
        if (ev.type === 'fall' && ev.foe.kind === 'great') { won = 1; addShake(1); _playHillfort('crash'); for (let i = 0; i < 40; i++) emit(i % 3 ? PUFF : SPARK, ev.foe.x + rnd(-40, 40), F + rnd(10, 70), ev.foe.z + rnd(-40, 40), { vx: rnd(-130, 130), vy: rnd(20, 140), vz: rnd(-130, 130), g: i % 3 ? 0 : 120, drag: 1, life: 1.4, s0: i % 3 ? 10 : 4, s1: i % 3 ? 34 : 1, color: i % 3 ? SMOKE : GOLD, a: 0.7 }); }
    }
    function animate(dt) {
        t += dt; const f = foe(), stands = f?.mode === 'stands', runs = f?.mode === 'runs', moves = f && f.hp > 0 && !stands && f.stun <= 0;
        if (f) { m.root.position.set(f.x, F, f.z); m.root.rotation.y = turn(m.root.rotation.y, f.yaw, 0.03 * dt); } else { m.root.position.set(home[0], F, home[1]); m.root.rotation.y = 0; }
        if (won) { sank = Math.min(1, sank + 0.012 * dt); open = Math.min(1.5, open + 0.02 * dt); } else open += ((stands || runs ? 1 : 0.02 * Math.sin(t * 0.1)) - open) * Math.min(1, 0.08 * dt);
        low += ((stands || won ? 1 : 0) - low) * Math.min(1, 0.14 * dt); const pace = moves ? (runs ? GREAT.runs : 1) : 0; roll += 0.95 * pace / 20 * dt; for (const g of m.reels) g.rotation.x = roll;
        m.body.position.y = 30 - 14 * low - 10 * sank + (moves ? 0.8 * Math.abs(Math.sin(t * 0.13)) : 0); m.body.rotation.z = (moves ? 0.018 * Math.sin(t * 0.13) : 0) + 0.06 * low * (1 - sank) + 0.1 * sank; m.shell.forEach((g, i) => { g.rotation.z = (i ? -1 : 1) * 1.05 * open; }); m.pegs.forEach((g, i) => { g.rotation.x = f?.volley < 75 && stands ? -0.7 * (1 - f.volley / 75) : 0; g.visible = !won || i > 0; });
        m.legate.body.rotation.y = 0.5 * Math.sin(t * 0.03); m.legate.root.position.y = 4 + (won ? 0 : 1.5 * Math.abs(Math.sin(t * 0.07))); m.legate.body.rotation.x = won ? 0.5 * sank : 0; m.baton.rotation.x = won ? 1.4 * sank : 0.5 * Math.sin(t * (stands ? 0.2 : 0.09)); for (const [i, c] of m.crew.entries()) c.body.position.y = 11 + (stands ? 2 * Math.abs(Math.sin(t * 0.12 + i)) : 0);
        for (let i = loose.length - 1; i >= 0; i--) { const o = loose[i]; o.t -= dt; o.v *= Math.pow(0.985, dt); o.r.position.x += Math.sin(o.a) * o.v * dt; o.r.position.z += Math.cos(o.a) * o.v * dt; o.r.rotation.y = o.a; o.r.rotation.x += o.v / 20 * dt; if (o.v < 0.5) { o.r.rotation.z = Math.min(1.5, o.r.rotation.z + 0.05 * dt); o.r.position.y = F + 20 - 15 * o.r.rotation.z / 1.5; } if (o.t <= 0) { scene.remove(o.r); loose.splice(i, 1); } }
        if (moves && Math.random() < 0.4 * dt) dust(f.x + rnd(-36, 36), f.z + rnd(-36, 36), 1, 20); if ((stands || runs) && Math.random() < (0.05 + 0.25 * (1 - f.hp / f.maxHp)) * dt) { emit(PUFF, f.x + rnd(-30, 30), F + 50, f.z + rnd(-30, 30), { vy: 32, life: 1.6, s0: 7, s1: 26, color: SMOKE, a: 0.45 }); if (f.hp < f.maxHp * 0.4) emit(FIRE, f.x + rnd(-26, 26), F + 40, f.z + rnd(-26, 26), { vy: 40, life: 0.6, s0: 10, s1: 3, color: GOLD, a: 0.85 }); }
        at.set(m.root.position.x, F + 74, m.root.position.z); unit.group.position.copy(at); site.block = { x: at.x, z: at.z, r: won ? 30 : R - 8 }; site.blocks();
    }
    return {
        unit, get fight() { return fight; }, maxHp: 100, hp, angry: () => foe()?.mode === 'runs', react, now: { get mode() { return foe()?.mode ?? 'waits'; }, get foe() { return foe(); }, reels },
        aim: () => fight.aim(), note: () => fight.note(), trigger: () => null,
        count: () => (foe() ? (foe().mode === 'shell' ? `🧵 ${reels()}/${GREAT.reels}` : foe().mode === 'stands' ? `🧵 ${Math.max(0, Math.ceil(foe().mends / 60))} s` : '🏃') : `⏱️ ${Math.max(0, Math.ceil(siege.wait / 60))}`),
        tick(dt) { if (!won) fight.step(dt); if (won && unit.hp > 0) unit.hp = 0; }, animate, again() { won = sank = open = 0; m.reels.forEach(g => { g.visible = true; }); begin(); },
        begins() {}, end() { sparkle(at, GOLD, 30); site.block = null; site.blocks(); }, rest: animate,
    };
}
