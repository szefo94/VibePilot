/**
 * The captains of the raid under the World Tree and their lord, each a fight in phases (phases.js), as bosses.js asks of one.
 *
 *   spawnFrost     three lollies fly round him → he freezes himself in: bring an ember from the camp's fire → he is thawing
 *   spawnNightcap  he sings the camp to sleep → full, he sleeps on the banner's mast in his wings: ring the alarm bell → furious
 *   spawnRogal     his two rockers → he gallops round, and marks you: fly over the great drum before the mark goes off → thrown
 *   spawnStove     the dampers on his three pipes → his door opens only when he breathes fire → the boiler has burst
 *   spawnArchimoth three stolen lanterns → only spread wings can be hurt → he climbs the World Tree: three horns bring the
 *                  fireflies down on him, and if he reaches the light it is lost → the fireflies finish him by themselves
 *
 * raid.js hands them the raid (raidPlay.js); every one begins behind the hole in the air of his camp (raidPortal.js) and walks to where he fights.
 */
import { playBossRoar, playFireBreath, playGlass, playNova, playThunder, _playKeyClick } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { beginHits } from '../../combat/hits.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene as world } from '../../core/scene.js';
import { createExplosion } from '../../effects/effects.js';
import { FIRE, GLOW, PUFF, RING, SPARK, emit } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { banner } from '../hud.js';
import { armour, mount, nearest, phases, shaken, sumHp } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, pitchTo, sees, shoot, turnTo } from '../toys.js';
import { cargo, trigger } from '../triggers.js';
import * as M from './raidBossModels.js';
import { CAMPS, GROVE, RIFTS, TIN, TREE, footing, ground } from './raidMap.js';
import { bugle, dewBell, drum } from './raidModels.js';
import { TAU, V, burst, clamp01, ease, near, rnd } from './spaceKit.js';

const F = groundLevel, ICE = [0.7, 0.92, 1], SMOKE = [0.2, 0.18, 0.2], EMBER = [1, 0.6, 0.25], NIGHT = [0.72, 0.7, 1], DUST = [0.66, 0.58, 0.44], FLY = [1, 0.95, 0.5], FUR = [0.42, 0.36, 0.48];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3();
const named = o => Object.assign(makeUnit({ boss: true, radius: 60, xp: 300, ...o }), { name: o.name });
const standOn = g => { g.position.y = F + footing(g.position.x, g.position.z); };
/** Walk `g` towards [x, z] → is it there? */
function stroll(g, [x, z], speed, s) { const dx = x - g.position.x, dz = z - g.position.z, d = Math.hypot(dx, dz); if (d < 2) return true; const v = Math.min(d, speed * s); g.position.x += dx / d * v; g.position.z += dz / d * v; turnTo(g, Math.atan2(dx, dz), 3 * s); return false; }
const fan = (from, n, step, o) => { const q = aimPoint(from, o.speed, 0.8); for (let k = 0; k < n; k++) shoot(from, q, { ...o, turn: (k - (n - 1) / 2) * step }); };
const living = parts => parts.filter(o => o.alive).length;
const hint = (at, kind, color, s, size = 30) => { if (Math.random() < s * 20) emit(kind, at.x, at.y, at.z, { life: 0.3, s0: size, s1: size * 0.4, color, glow: 1, a: 0.6 }); };

// --- Frostislav ---------------------------------------------------------------------------------------------------------------
export function spawnFrost(raid) {
    const o = M.frost(), g = o.root, from = raid.meet(), HP = 420, PART = 70, STAND = RIFTS[0].stand, block = M.iceBlock(), hub = new THREE.Group(); g.position.copy(from.at); g.rotation.y = from.ry; block.visible = false; block.userData.noHit = true; hub.position.y = 70; g.add(block, hub);
    let t = 0, there = false, wait = 90, stomp = 5, cold = 0; const chest = new THREE.Vector3(), hand = new THREE.Vector3();
    const parts = [0, 1, 2].map(i => mount({ parent: hub, mesh: M.lolly(i), at: [Math.sin(i * TAU / 3) * 62, 0, Math.cos(i * TAU / 3) * 62], name: 'Lolly', hp: PART, color: ['#ff9a6a', '#9ff08a', '#d0a0ff'][i], radius: 20, labelY: 32 })), share = shaken(parts, 0.3);
    const ember = cargo(M.ember(), V([TIN.fire[0], CAMPS[0].top + 58, TIN.fire[1]])); ember.mesh.visible = false;
    const unit = named({ group: g, name: 'Frostislav', hp: HP, color: '#9fe0ff', resist: armour(() => fight, () => chest, share), think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; if (!there) there = i > 0 || stroll(g, STAND, 46, s); standOn(g); o.body.position.y = 8 + 4 * Math.sin(t * 1.6) + (there ? 0 : Math.abs(Math.sin(t * 6)) * 4); chest.copy(g.position).y += 78 + o.body.position.y; if (Math.random() < 5 * s) emit(PUFF, chest.x + rnd(-40, 40), chest.y + rnd(-60, 20), chest.z + rnd(-40, 40), { vy: -8, life: 1.6, s0: 3, s1: 10, color: ICE, a: 0.5 });
        hub.rotation.y += 1.1 * s; g.updateMatrixWorld(true); for (const q of parts) q.seat(); if (!there) return;
        if (i === 1) { block.visible = true; o.arms.forEach(a => { a.rotation.x = 0.4; }); ember.mesh.visible = true; if (Math.random() < 0.4) hint(ember.at, GLOW, EMBER, s * 3, 26); ember.step(t);
            if (ember.held && plane.position.distanceTo(chest) < 170) { ember.place(chest); ember.dispose(); cold = 1; playGlass(1.2); burst(chest, 50, { color: ICE, v: 150, g: 140, s0: 7, s1: 4 }); burst(chest, 16, { kind: FIRE, v: 60, up: 50, s0: 10, s1: 2 }); }
            if ((stomp -= s) <= 0) { stomp = 7; raid.nova({ at: g.position, max: 300, high: 60, damage: 12, color: ICE }); } return; }
        turnTo(g, headingToPlayer(g), 0.02 * dt); wait -= dt; o.arms[1].rotation.x = wait < 30 ? -1.7 * (1 - Math.max(0, wait) / 30) : near(o.arms[1].rotation.x, 0, 2 * s); o.arms[0].rotation.x = 0.1 * Math.sin(t * 1.4);
        if (wait <= 0 && !state._playerDown) { hand.set(46, 96, 40).applyMatrix4(o.body.matrixWorld); if (sees(hand, 470)) { fan(hand, i === 2 ? 5 : 3, 0.09, { toy: 'icicle', speed: 0.95, damage: 7, spread: 0.015 }); playGlass(0.25); } wait = between(i === 2 ? 95 : 120); }
        if ((stomp -= s) <= 0) { stomp = i === 2 ? 6 : 8; raid.nova({ at: g.position, max: 300, high: 60, damage: 12, color: ICE }); }
        if (i === 2 && Math.random() < 10 * s) emit(PUFF, chest.x + rnd(-24, 24), chest.y + rnd(-50, 50), chest.z + 20, { vy: -40, life: 0.8, s0: 3, s1: 2, color: [0.5, 0.8, 1], a: 0.9 });
    } });
    const fight = phases(() => unit.hp, [
        { note: () => tr`Three frozen lollies fly round him: shoot them off (${living(parts)} left). Climb when the frost runs over the grass.`, done: () => !living(parts), aim: () => nearest(parts)?.at ?? chest },
        { title: 'He has frozen himself in', sub: 'He is in a block of ice, and no bullet gets through. Fetch an ember from the bonfire in the camp and melt the ice with it.', enter() { stomp = 3; playGlass(0.8); playNova(0.6); burst(chest, 40, { color: ICE, v: 90, s0: 6, s1: 20 }); }, done: () => cold > 0, trigger: () => (ember.held ? { at: chest } : ember), aim: () => (ember.held ? chest : ember.at), note: () => (ember.held ? 'You carry the ember. Fly close past the block of ICE, and it will melt.' : 'Fetch an EMBER: fly through the soldiers\' bonfire in the camp.') },
        { title: 'He is thawing', sub: 'His coat of ice has melted, and shots hurt him again. Fire, before he freezes once more!', floor: 0, enter() { block.visible = false; stomp = 4; wait = 60; }, aim: () => chest, note: () => 'His coat of ice is gone: FIRE!' },
    ]);
    return { unit, fight, parts, ember, chest, tick(dt) { if (unit.hp > 0) { share.step(); fight.step(dt); } }, end() { if (!cold) ember.dispose(); world.remove(g); burst(chest, 60, { color: ICE, v: 150, g: 150, s0: 7, s1: 3 }); }, maxHp: HP + 3 * PART, hp: () => Math.max(0, unit.hp) + sumHp(parts), angry: () => fight.index === 2 };
}

// --- Baron Nightcap -----------------------------------------------------------------------------------------------------------
export function spawnNightcap(raid) {
    const o = M.nightcap(), g = new THREE.Group(), from = raid.meet(), HP = 540, SLEEPS = 300; g.add(o.root); g.position.copy(from.at).y += 62; g.rotation.y = from.ry; const [mx, mz] = TIN.mast, perch = V([mx + 24, CAMPS[0].top + 228, mz + 6]), c = CAMPS[0].at;
    let t = 0, wait = 110, asleep = 0, rung = false, zz = 0; const bellAt = V([TIN.bell[0], CAMPS[0].top + TIN.bellHigh + 14, TIN.bell[1]]), mouth = new THREE.Vector3(), v = new THREE.Vector3();
    const rope = trigger({ at: bellAt, r: 34, by: 'both', label: 'bell', onSet() { rung = true; raid.bell.rotation.z = 1; for (let k = 0; k < 4; k++) emit(RING, bellAt.x, bellAt.y - 20, bellAt.z, { life: 1, s0: 10, s1: 190, color: FLY, glow: 1 }, k * 0.25); playThunder(0.3); playGlass(0.5); } });
    const unit = named({ group: g, name: 'Baron Nightcap', hp: HP, color: '#c0b0ff', radius: 44, resist: armour(() => fight, () => g.position), think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; rope.step(dt); asleep = near(asleep, i === 1 && !rung ? 1 : 0, 0.8 * s);
        if (i === 1) { _v.copy(perch); } else { const a = t * (i === 2 ? 0.42 : 0.28), r = i === 2 ? 270 : 240; _v.set(c[0] + Math.sin(a) * r, F + 262 + 30 * Math.sin(t * 0.8), c[1] + 60 + Math.cos(a) * r); }
        _w.subVectors(_v, g.position); const d = _w.length(); v.lerp(_w.multiplyScalar(Math.min(i === 2 ? 1.3 : 1, d * 0.03) / Math.max(1, d)), Math.min(1, 0.05 * dt)); g.position.addScaledVector(v, dt); turnTo(g, i === 1 ? 0.4 : headingToPlayer(g), 0.03 * dt); o.body.rotation.z = Math.PI * ease(asleep); o.body.rotation.x = 0.1 * Math.sin(t * 1.2) * (1 - asleep);
        const f = Math.sin(t * (i === 2 ? 9 : 6)) * 0.6; o.wings.forEach((w, k) => { w.rotation.y = (k ? -1 : 1) * (f * (1 - asleep) + 1.75 * asleep); w.position.z = -4 + 10 * asleep; }); mouth.copy(g.position).y += 44;
        if (asleep > 0.9) { if ((zz -= s) <= 0) { zz = 0.9; emit(RING, g.position.x + 14, g.position.y - 30, g.position.z + 20, { vx: 6, vy: 24, life: 1.8, s0: 3, s1: 12, color: NIGHT, glow: 1, a: 0.7 }); unit.hp = Math.min(SLEEPS + 90, unit.hp + 3); } return; }
        if (i === 1 || (wait -= dt) > 0 || state._playerDown) return; if (!sees(g.position, 430)) { wait = 25; return; }
        fan(mouth, i === 2 ? 5 : 3, 0.11, { toy: 'moonshard', speed: i === 2 ? 1 : 0.85, damage: 7, spread: 0.02 }); emit(RING, mouth.x, mouth.y, mouth.z, { life: 0.8, s0: 8, s1: 70, color: NIGHT, glow: 1 }); wait = between(i === 2 ? 80 : 105);
    } });
    const fight = phases(() => unit.hp, [
        { floor: SLEEPS, note: () => 'His lullaby puts the soldiers to sleep. Shoot him while he sings, to break it off.', aim: () => g.position },
        { title: 'He has gone to bed', sub: 'He sleeps wrapped in his wings: shots do nothing, and every snore heals him. Wake him with the alarm bell beside the camp.', enter() { rope.arm(); }, done: () => rung && asleep < 0.3, trigger: () => (rope.armed ? rope : null), aim: () => (rope.armed ? rope.at : g.position), note: () => 'Ring the ALARM BELL beside the camp to wake him: shoot it, or fly over it.' },
        { title: 'Wide awake, and furious', sub: 'Nobody wakes the Baron and gets away with it! He is in a rage and sings no more: shoot him down.', floor: 0, enter() { playBossRoar(); wait = 60; }, note: () => 'There are no more lullabies. Shoot at him until he falls.', aim: () => g.position },
    ]);
    return { unit, fight, rope, tick(dt) { if (unit.hp > 0) fight.step(dt); }, end() { rope.dispose(); world.remove(g); burst(g.position, 50, { color: [0.9, 0.88, 0.8], v: 130, s0: 6, s1: 14 }); }, maxHp: HP, hp: () => Math.max(0, unit.hp), angry: () => fight.index === 2 };
}

// --- The Rocking Khan ---------------------------------------------------------------------------------------------------------
const MARK = 16; // seconds from his mark to its going off: the drum is a camp's breadth away
export function spawnRogal(raid) {
    const o = M.rogal(), g = o.root, from = raid.meet(), HP = 460, THROWN = 170, PART = 90, STAND = RIFTS[1].stand; g.position.copy(from.at); g.rotation.y = from.ry;
    let t = 0, there = false, wait = 130, stomp = 4, off = 0, s0 = 0, mark = 0, calls = 7, spear = 0; const chest = new THREE.Vector3(), tip = new THREE.Vector3(), low = new THREE.Vector3();
    const parts = [-1, 1].map(k => mount({ parent: o.sway, mesh: M.rocker(k), at: [k * 24, 0, 0], name: 'Rocker', hp: PART, color: '#ff8a6a', radius: 40, labelY: 26 })), share = shaken(parts, 0.35), drumAt = raid.drum.root.position.clone().add(new THREE.Vector3(0, 52, 0));
    const skin = trigger({ at: drumAt, r: 40, label: 'drum', onSet() { mark = 0; calls = 11; raid.beat(); banner('The mark is gone', 'The great drum has shaken it off you'); } });
    const unit = named({ group: g, name: 'The Rocking Khan', hp: HP, color: '#ffb070', resist: armour(() => fight, () => chest, share), think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; skin.step(dt); off = near(off, i === 2 ? 1 : 0, 1.4 * s); const beat = Math.sin(t * 3.1);
        if (!there) there = stroll(g, STAND, 52, s); else if (i === 1) { s0 += 0.34 * s; const a = s0, x = STAND[0] + 60 * Math.sin(a), z = STAND[1] + 56 * Math.sin(2 * a); turnTo(g, Math.atan2(x - g.position.x, z - g.position.z), 0.05 * dt); g.position.x = x; g.position.z = z; } else turnTo(g, headingToPlayer(g), (i === 2 ? 0.006 : 0.018) * dt);
        standOn(g); o.sway.rotation.x = (i === 2 ? 0.05 : 0.2) * beat; o.sway.rotation.z = 0.32 * off; o.torso.position.set(-64 * off, 70 - 44 * ease(off), 28 + 26 * off); o.torso.rotation.z = -0.36 * off; g.updateMatrixWorld(true); for (const q of parts) q.seat(); chest.set(0, 34, 6).applyMatrix4(o.torso.matrixWorld);
        if (!there) return; wait -= dt; spear = near(spear, wait < 34 ? 1 : 0, 2.6 * s); o.arm.rotation.x = -0.9 * spear; o.arm.position.z = 2 - 18 * spear;
        if (wait <= 0 && !state._playerDown) { tip.set(34, 46, 110).applyMatrix4(o.torso.matrixWorld); if (sees(tip, 460)) { fan(tip, i === 0 ? 3 : 4, 0.08, { toy: 'spark', speed: 0.95, damage: 7, spread: 0.02 }); _playKeyClick(); } wait = between(i === 2 ? 85 : 115); spear = 0; }
        if (i === 0 && (stomp -= s) <= 0) { stomp = 6.5; raid.nova({ at: g.position, max: 280, high: 58, damage: 12, color: DUST }); playThunder(0.3); }
        if (i !== 1) { if (mark) { mark = 0; skin.rest(); } return; }
        // His mark: a burning ring about the plane. It goes off after a while, unless the drum shakes it loose
        if (mark > 0) { const p = plane.position; for (let k = 0; k < 2; k++) { const a = rnd(0, TAU); emit(SPARK, p.x + Math.cos(a) * 15, p.y + Math.sin(a) * 15, p.z, { life: 0.35, s0: 4 + (MARK - mark) * 0.3, s1: 1, color: EMBER, glow: 1 }); } if ((mark -= s) <= 0) { mark = 0; calls = 9; skin.rest(); if (!state._playerDown) { damagePlayer(28, g.position); createExplosion(_v.copy(p), 0.6); } } } else if ((calls -= s) <= 0 && !state._playerDown) { mark = MARK; skin.arm(); playBossRoar(); banner('He has marked you!', 'Fly over the great drum before the mark goes off: it shakes it off you.'); }
    } });
    const fight = phases(() => unit.hp, [
        { note: () => tr`Shoot the ROCKERS from under his horse (${living(parts)} left). When he stamps, climb.`, done: () => !living(parts), aim: () => { const q = nearest(parts)?.at; return q ? low.copy(q).setY(q.y + 18) : chest; } },
        { title: 'He gallops all the same', sub: 'Without rockers he rides wherever he likes, and shots hurt him now. If he marks you, fly over the great drum to get rid of the mark.', floor: THROWN, enter() { calls = 5; wait = 90; playBossRoar(); burst(g.position, 30, { color: [0.8, 0.3, 0.2], v: 110, g: 140, s0: 6, s1: 4 }); }, trigger: () => (skin.armed ? skin : null), aim: () => (skin.armed ? skin.at : chest), note: () => (mark > 0 ? tr`You are MARKED, and the mark goes off in ${Math.ceil(mark)} s. Fly over the GREAT DRUM to get rid of it.` : 'Shoot at the horse and its rider. When he stamps, climb.') },
        { title: 'Thrown!', sub: 'His horse has had enough and is gone. Now he walks: shoot him.', floor: 0, enter() { wait = 100; playThunder(0.6); burst(chest, 30, { color: DUST, v: 90, s0: 7, s1: 24 }); }, note: () => 'The Khan is on foot, and in a rage: finish him', aim: () => chest },
    ]);
    return { unit, fight, parts, skin, marked: () => mark, chest, tick(dt) { if (unit.hp > 0) { share.step(); fight.step(dt); } }, end() { skin.dispose(); world.remove(g); burst(chest, 40, { color: [0.8, 0.55, 0.3], v: 130, g: 140, s0: 6, s1: 4 }); }, maxHp: HP + 2 * PART, hp: () => Math.max(0, unit.hp) + sumHp(parts), angry: () => fight.index > 0 };
}

// --- Cinderbelly --------------------------------------------------------------------------------------------------------------
export function spawnStove(raid) {
    const o = M.stove(), g = o.root, from = raid.meet(), HP = 560, BURST = 200, PART = 80, STAND = RIFTS[1].stand; g.position.copy(from.at); g.rotation.y = from.ry;
    let t = 0, there = false, wait = 150, open = 0, breath = 0, rain = 3; const belly = new THREE.Vector3(), pots = [];
    const parts = [-34, 0, 34].map((x, i) => mount({ parent: g, mesh: M.damper(), at: [x, i === 1 ? 196 : 172, -26], name: 'Damper', hp: PART, color: '#ffd070', radius: 17, labelY: 20 })), share = shaken(parts, 0.25);
    /** Coals out of his pipes, down where the plane will be: the ring on the ground says where. */
    const cough = n => { for (let k = 0; k < n; k++) { const to = plane.position.clone().add(_v.set(rnd(-60, 60), 0, rnd(-60, 60))); const m = M.spark(); m.scale.setScalar(7); world.add(m); g.updateMatrixWorld(true); const a = new THREE.Vector3((k % 3 - 1) * 34, 200, -26).applyMatrix4(g.matrixWorld); pots.push({ m, a, to, k: -k * 0.12, hit: false }); } playNova(0.4); };
    const unit = named({ group: g, name: 'Cinderbelly', hp: HP, color: '#ff8a4a', resist: armour(() => fight, () => belly, share), think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; if (!there) there = stroll(g, STAND, 44, s); else if (breath <= 0) turnTo(g, headingToPlayer(g), 0.022 * dt); standOn(g); if (!there) g.position.y += Math.abs(Math.sin(t * 5)) * 6; g.rotation.z = (there ? 0.015 : 0.06) * Math.sin(t * 5); g.updateMatrixWorld(true); for (const q of parts) q.seat(); belly.set(0, 66, 46).applyMatrix4(g.matrixWorld);
        o.arms.forEach((a, k) => { a.rotation.x = 0.12 * Math.sin(t * 2 + k * 2); }); [-34, 0, 34].forEach((x, k) => { if (parts[k].alive && i === 0) return; if (Math.random() < 7 * s) { _v.set(x, k === 1 ? 200 : 178, -26).applyMatrix4(g.matrixWorld); emit(PUFF, _v.x, _v.y, _v.z, { vy: 30, life: 1.8, s0: 6, s1: 24, color: SMOKE, a: 0.5 }); } });
        stepPots(s); const want = i === 2 ? 1 : breath > 0 ? 1 : 0; open = near(open, want, 2.6 * s); o.door.rotation.y = -1.9 * ease(open); o.glow.scale.setScalar(1 + 0.05 * Math.sin(t * 17)); if (open > 0.3) hint(belly, GLOW, EMBER, s, 60); if (!there || state._playerDown) return;
        if ((rain -= s) <= 0) { rain = i === 0 ? 5 : 7; if (g.position.distanceTo(plane.position) < 520) cough(i === 0 ? 1 + living(parts) : 3); }
        if (breath > 0) { breath -= s; if (breath < 2.5 && breath > 0.3 && Math.floor(breath * 7) !== Math.floor((breath + s) * 7)) { shoot(belly, aimPoint(belly, 0.9, 0.7), { toy: 'spark', speed: 0.9, damage: 6, spread: 0.07 }); for (let k = 0; k < 5; k++) { _v.subVectors(plane.position, belly).setLength(rnd(70, 130)); emit(FIRE, belly.x, belly.y, belly.z, { vx: _v.x + rnd(-14, 14), vy: _v.y + rnd(-14, 14), vz: _v.z + rnd(-14, 14), life: 0.9, s0: 7, s1: 26, a: 0.7 }); } } }
        else if (i > 0 && (wait -= dt) <= 0) { if (g.position.distanceTo(plane.position) > 480) { wait = 20; return; } breath = 3.4; playFireBreath(2.6, 0.7); wait = i === 2 ? 60 : 75; }
    } });
    function stepPots(s) {
        for (const q of [...pots]) { q.k += s / 2.3; q.m.visible = q.k > 0; if (q.k <= 0) continue; const k = Math.min(1, q.k); q.m.position.lerpVectors(q.a, q.to, k); q.m.position.y += 90 * 4 * k * (1 - k); emit(FIRE, q.m.position.x, q.m.position.y, q.m.position.z, { life: 0.4, s0: 9, s1: 1, a: 0.8 }); if (Math.random() < 0.3) emit(RING, q.to.x, q.to.y, q.to.z, { life: 0.3, s0: 30 * (1.2 - k), s1: 26 * (1.1 - k), color: EMBER, glow: 1, a: 0.5 }); if (k >= 1) { burst(q.to, 12, { kind: FIRE, v: 50, s0: 10, s1: 2, life: 0.7 }); if (q.to.distanceTo(plane.position) < 34) damagePlayer(13, q.to); world.remove(q.m); pots.splice(pots.indexOf(q), 1); } }
    }
    const fight = phases(() => unit.hp, [
        { note: () => tr`He is cast iron all round, and shots bounce off. Shoot the DAMPERS off his three pipes (${living(parts)} left).`, done: () => !living(parts), aim: () => nearest(parts)?.at ?? belly },
        { title: 'Now he draws like a chimney', sub: 'Iron stops your shots, but when he breathes fire his door is open. Shoot into it then.', floor: BURST, open: () => open > 0.45, enter() { wait = 40; playBossRoar(); }, note: () => (open > 0.45 ? 'The door is OPEN: shoot into the fire!' : 'The door in his belly is shut. Wait until he breathes fire, and then shoot into it.'), aim: () => belly },
        { title: 'The boiler has burst', sub: 'The door is broken, and he cannot shut it any more. Shoot into it all the time.', floor: 0, enter() { createExplosion(belly, 1.3); playThunder(0.8); burst(belly, 40, { kind: SPARK, color: EMBER, v: 170, g: 120, glow: 1, s0: 5, s1: 1 }); }, note: () => 'His door hangs open: FIRE!', aim: () => belly },
    ]);
    return { unit, fight, parts, belly, wide: () => open, tick(dt) { if (unit.hp > 0) { share.step(); fight.step(dt); } }, end() { for (const q of pots) world.remove(q.m); world.remove(g); burst(belly, 60, { color: [0.24, 0.24, 0.28], v: 160, g: 170, s0: 8, s1: 5 }); }, maxHp: HP + 3 * PART, hp: () => Math.max(0, unit.hp) + sumHp(parts), angry: () => fight.index > 0 };
}

// --- Archimoth ----------------------------------------------------------------------------------------------------------------
const CLIMB = 62, TOP = TREE.high - CAMPS[2].top - 190; // seconds he needs up to the light, and how high above the grove his feet are then
const FEAST = 12; // seconds the fireflies need to take the last of him
export function spawnArchimoth(raid, lose) {
    const o = M.archimoth(), g = o.root, from = raid.meet(), HP = 1150, WINGS = 520, PART = 110, STAND = RIFTS[2].stand, OPEN = [0, -2215], BARK = [TREE.at[0], TREE.at[1] + TREE.r + 52], top = CAMPS[2].top; g.position.copy(from.at); g.rotation.y = from.ry;
    let t = 0, there = false, wait = 120, spread = 0, cycle = 0, gust = 0, gale = 6, climb = 0, bound = 0, fall = 0, crawl = 5, lost = false, feast = 0, bite = false; const chest = new THREE.Vector3(), heads = [], push = new THREE.Vector3();
    const parts = M.MOTH.lamps.map(at => mount({ parent: o.body, mesh: M.lantern(), at, scale: 1.1, name: 'Stolen lantern', hp: PART, color: '#aef0ff', radius: 20, labelY: 40 })), share = shaken(parts, 0.2);
    const KINDS = { bugle, drum: () => drum().root, dew: dewBell };
    const calls = GROVE.horns.map(({ at: [x, z], kind }) => { const m = KINDS[kind](), y = ground(x, z); m.traverse(q => { q.userData.noHit = true; }); m.position.set(x, F + y + (kind === 'drum' ? 24 : 0), z); m.rotation.y = Math.atan2(-x, -2140 - z); world.add(m); const at = V([x, y + 86, z]); return { m, kind, done: false, trigger: trigger({ at, r: 40, label: { bugle: 'bugle', drum: 'drum', dew: 'dew bell' }[kind], onSet() { call(at); } }) }; });
    /** One of the three signals: the fireflies come down on him, and he hangs there blind for a while. */
    function call(at) { bound = 6; climb = Math.max(0, climb - 0.1); raid.swarm(chest, 62); for (let k = 0; k < 3; k++) emit(RING, at.x, at.y, at.z, { life: 1, s0: 12, s1: 230, color: FLY, glow: 1 }, k * 0.2); playThunder(0.4); const n = calls.filter(q => !q.trigger.armed).length; if (n === 3) { fall = 0.001; playBossRoar(); } else banner(n === 1 ? 'The fireflies are coming!' : 'Once more!', n === 1 ? 'They dazzle him: he has lost his hold. The next horn!' : 'He can hardly hold on. The last one!'); }
    const again = () => { climb = 0; bound = 0; lost = false; raid.swarm(null); for (const q of calls) q.trigger.arm(); };
    const guard = armour(() => fight, () => chest, share), wingY = o.wings.map(w => w.position.y);
    const unit = named({ group: g, name: 'Archimoth', hp: HP, color: '#ff9a6a', xp: 600, radius: 80, resist: (n, weapon) => (bite ? n : guard(n, weapon)), think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; for (const q of calls) q.trigger.step(dt); stepHeads(s); if (Math.random() < 5 * s) emit(PUFF, g.position.x + rnd(-90, 90), g.position.y + rnd(60, 230), g.position.z + rnd(-20, 20), { vy: -9, life: 3, s0: 2, s1: 7, color: FUR, a: 0.5 });
        if (i < 2) { if (!there) there = stroll(g, STAND, 56, s); else turnTo(g, headingToPlayer(g), 0.014 * dt); standOn(g); if (!there) g.position.y += Math.abs(Math.sin(t * 4)) * 6; } else if (i === 2) hang(s, dt); else { stroll(g, OPEN, 14, s); standOn(g); g.rotation.z = 0.05 * Math.sin(t * 9); }
        // His wings: a cloak while he is safe, spread when he strikes
        cycle += s; const want = !there && i === 0 ? 0 : i === 0 ? (gust > 0 ? 1 : 0.15) : i === 1 ? (cycle % 7.5 < 4.4 ? 1 : 0) : i === 2 ? 0.8 : 1; spread = near(spread, want, 1.5 * s); const f = Math.sin(t * (gust > 0 || i === 3 ? 13 : 2.2)) * (gust > 0 || i === 3 ? 0.35 : 0.08); o.wings.forEach((w, k) => { w.rotation.y = (k ? -1 : 1) * (0.95 * (1 - ease(spread)) + f); }); o.arms.forEach((a, k) => { a.rotation.x = i === 3 ? -1.7 + 0.8 * Math.sin(t * 8 + k * 2) : i === 2 ? -2.3 + 0.5 * Math.sin(t * 2.4 + k * Math.PI) * (bound > 0 ? 0 : 1) : near(a.rotation.x, wait < 34 && k === 1 ? -1.9 : 0.08 * Math.sin(t + k), 3 * s); });
        o.head.rotation.x = i === 2 ? -0.4 : Math.max(-0.5, Math.min(0.5, pitchTo(_v.copy(g.position).setY(g.position.y + 210), plane.position))) * 0.6; g.updateMatrixWorld(true); for (const q of parts) q.seat(); chest.set(0, M.MOTH.chest, 24).applyMatrix4(o.body.matrixWorld);
        if (!there || i >= 2 || state._playerDown) return;
        // Shards of the light he has eaten; a gale of his wings; fire that crawls over the grass after you
        if ((wait -= dt) <= 0) { _from.set(46, 150, 60).applyMatrix4(g.matrixWorld); if (sees(_from, 520)) { fan(_from, i === 0 ? 4 : 5, 0.09, { toy: 'moonshard', speed: 0.95, damage: 8, spread: 0.02 }); playNova(0.3); } wait = between(105); }
        if ((gale -= s) <= 0 && gust <= 0) { gust = 2.4; gale = 10; playFireBreath(1.6, 0.35); } if (gust > 0) blow(s, dt);
        if ((crawl -= s) <= 0) { crawl = 7; for (const a of [-0.5, 0.5]) heads.push({ x: g.position.x + 40 * Math.sin(g.rotation.y + a), z: g.position.z + 40 * Math.cos(g.rotation.y + a), a: g.rotation.y + a, life: 9, hit: 0 }); }
    } });
    /** The gale: it carries the plane off, though never into anything. */
    function blow(s, dt) { gust = Math.max(0, gust - s); if (gust > 1.7) return; push.subVectors(plane.position, chest); const d = push.length(); push.y *= 0.2; push.normalize(); for (let k = 0; k < 3; k++) { _v.copy(chest).add(_w.set(rnd(-70, 70), rnd(-60, 60), rnd(-20, 20))); emit(PUFF, _v.x, _v.y, _v.z, { vx: push.x * 230, vy: push.y * 230 + rnd(-20, 20), vz: push.z * 230, life: 1.1, s0: 5, s1: 26, color: FUR, a: 0.4 }); } if (d > 330) return; const q = plane.position, n = 0.75 * dt; if (!solidWorld()?.solids.hit(q.x + push.x * 24, q.y, q.z + push.z * 24, 14, 0) && Math.abs(q.x) < 820 && Math.abs(q.z) < 2920) q.addScaledVector(push, n); }
    function stepHeads(s) {
        for (const h of [...heads]) { const p = plane.position, want = Math.atan2(p.x - h.x, p.z - h.z); h.a += Math.max(-1.2 * s, Math.min(1.2 * s, Math.atan2(Math.sin(want - h.a), Math.cos(want - h.a)))); h.x += Math.sin(h.a) * 34 * s; h.z += Math.cos(h.a) * 34 * s; const y = F + ground(h.x, h.z); for (let k = 0; k < 2; k++) emit(FIRE, h.x + rnd(-6, 6), y + 4, h.z + rnd(-6, 6), { vy: rnd(16, 40), life: rnd(0.7, 1.5), s0: 11, s1: 2, a: 0.9 }); h.hit = Math.max(0, h.hit - s); if (h.hit === 0 && Math.hypot(p.x - h.x, p.z - h.z) < 26 && p.y - y < 46 && !state._playerDown) { h.hit = 0.7; damagePlayer(9, _v.set(h.x, y, h.z)); } if ((h.life -= s) <= 0) heads.splice(heads.indexOf(h), 1); }
    }
    /** On the trunk: up to the light, unless somebody calls the fireflies. */
    function hang(s, dt) {
        turnTo(g, Math.PI, 0.06 * dt); if (fall > 0) { fall = Math.min(1, fall + s * (0.3 + 1.6 * fall)); const h = TOP * climb; g.position.y = F + top + h * (1 - fall * fall); g.position.z = BARK[1] + 110 * fall; if (fall === 1 && !lost) { lost = true; playThunder(1.2); createExplosion(_v.copy(g.position).setY(F + top + 20), 1.6); for (let k = 0; k < 40; k++) { const a = rnd(0, TAU); emit(PUFF, g.position.x, F + top + 6, g.position.z, { vx: Math.sin(a) * 90, vy: rnd(4, 30), vz: Math.cos(a) * 90, drag: 1.5, life: 1.8, s0: 8, s1: 34, color: DUST, a: 0.6 }); } } return; }
        bound = Math.max(0, bound - s); if (bound === 0) { raid.swarm(null); climb += s / CLIMB; } else { g.rotation.z = 0.06 * Math.sin(t * 22); if (Math.random() < 0.5) hint(chest, GLOW, FLY, 1, 40); }
        g.position.x += (BARK[0] - g.position.x) * Math.min(1, 1.6 * s); g.position.z += (BARK[1] - g.position.z) * Math.min(1, 1.6 * s); g.position.y = F + top + TOP * clamp01(climb) + 3 * Math.sin(t * 2.4); if (climb >= 1 && !lost) { lost = true; lose('He has the light', 'And it is dark under the World Tree', again); }
    }
    /** The end of him: the fireflies dart in and out and take back their light. The player only watches: no shot of his counts any more. */
    function devour(s) {
        feast += s; const k = 1 - Math.max(0, unit.hp) / WINGS; raid.swarm(chest, 70 + 110 * Math.abs(Math.sin(feast * 2.1)), 1 + 1.2 * clamp01(feast));
        o.wings.forEach((w, n) => { w.scale.set(1 - 0.38 * k, 1 - 0.45 * k, 1); w.position.y = wingY[n] + (160 - wingY[n]) * k; });
        for (let n = 0; n < 3; n++) { const a = rnd(0, TAU), r = rnd(90, 170), y = rnd(-70, 70); _v.set(Math.sin(a) * r, y, Math.cos(a) * r); emit(SPARK, chest.x + _v.x, chest.y + _v.y, chest.z + _v.z, { vx: -_v.x * 2, vy: -_v.y * 2, vz: -_v.z * 2, life: 0.5, s0: 13, s1: 4, color: FLY, glow: 1 }); }
        if (Math.random() < 9 * s) emit(GLOW, chest.x + rnd(-60, 60), chest.y + rnd(-60, 60), chest.z + rnd(0, 40), { vy: 60, life: 1.6, s0: 16, s1: 4, color: FLY, glow: 1, a: 0.8 });
        if (feast < 1) return; // they come first, then they bite
        const n = WINGS / FEAST * s; if (unit.hp > n) { unit.hp -= n; return; }
        bite = true; const hits = beginHits('missile', { echo: true }); hits.damage(unit, unit.hp + 1); hits.finish(); bite = false;
    }
    const left = () => calls.filter(q => q.trigger.armed), closest = () => left().reduce((a, b) => (a && a.trigger.at.distanceTo(plane.position) <= b.trigger.at.distanceTo(plane.position) ? a : b), null)?.trigger ?? null;
    const fight = phases(() => unit.hp, [
        { note: () => tr`He lives on three STOLEN LANTERNS: shoot them (${living(parts)} left). Keep off the grass, for fire crawls there.`, done: () => !living(parts), aim: () => nearest(parts)?.at ?? chest },
        { title: 'He has nothing left to eat', sub: 'He folds his wings about him like a coat, and then shots do nothing. Shoot when they are open.', floor: WINGS, open: () => spread > 0.5, enter() { playBossRoar(); cycle = 0; playGlass(1); }, note: () => (spread > 0.5 ? 'His wings are OPEN: fire!' : 'He has folded his wings, and shots do nothing. Wait until he opens them.'), aim: () => chest },
        { title: 'He is climbing the World Tree!', sub: 'He climbs the tree to the last light. Sound all three horns of the grove, and the fireflies will come and stop him.', enter() { playBossRoar(); heads.length = 0; for (const q of calls) q.trigger.arm(); }, done: () => fall >= 1, trigger: closest, aim: () => closest()?.at ?? chest, note: () => (fall > 0 ? 'He falls!' : tr`Fly through the rings over the BUGLE, the DRUM and the DEW BELL (${left().length} left). He is ${Math.min(99, Math.round(climb * 100))} % of the way up.`) },
        { title: 'The fireflies have him', sub: 'You do not have to shoot any more. The fireflies are taking back their light: just watch.', enter() { feast = 0; gust = 0; }, step(dt) { devour(dt / TARGET_FPS); }, note: () => 'The FIREFLIES finish him: no shot is needed any more', aim: () => chest },
    ]);
    return { unit, fight, parts, calls, chest, wings: () => spread, climbed: () => climb, climbTo(k) { climb = k; }, tick(dt) { if (unit.hp > 0) { share.step(); fight.step(dt); } }, end() { for (const q of calls) { q.trigger.dispose(); world.remove(q.m); } world.remove(g); raid.swarm(null); burst(chest, 70, { color: FUR, v: 170, s0: 8, s1: 20, life: 2.4 }); burst(chest, 50, { kind: SPARK, color: FLY, v: 220, glow: 1, s0: 5, s1: 1, up: 90 }); emit(RING, chest.x, chest.y, chest.z, { life: 1.4, s0: 20, s1: 420, color: DUST, glow: 1 }); }, maxHp: HP + 3 * PART, hp: () => Math.max(0, unit.hp) + sumHp(parts), angry: () => fight.index > 1 };
}
