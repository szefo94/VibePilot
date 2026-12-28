/**
 * The two bosses of Christmas Eve, one of whom is drawn (christmas.js). Both are in the room from the start, asleep: the lights of the tree
 * wake them. Neither falls to the gun alone: the hook and the bucket are half of the fight.
 *
 *   spawnGeneral(room)   General Nut, the nutcracker, on parade round the rug. Lacquered: shots ring off him.
 *       his sabre arm: it can be shot off → a golden walnut on the hook, held in his mouth while it is open: it jams his jaw →
 *       the open mouth, from the front only
 *   spawnTom(room)       the cat. He is nobody's enemy and is never hurt: the gun only offends him.
 *       a ball of wool on the hook tires him → on the table after the fish: two buckets of water → wet and cold, he follows the wool to the
 *       basket by the fire, and stays there. `gentle`: no explosion at the end (index.js)
 */
import { playBossRoar, playCat, playGlass, _playKeyClick } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { GLOW, PUFF, emit, explosion, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { heli, rope } from '../../player/vehicles/heli.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { banner } from '../hud.js';
import { mount, phases } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, sees, shoot, turnTo } from '../toys.js';
import { CAT, GENERAL } from './christmasModels.js';
import { ROOM, TABLE } from './christmasMap.js';
import { flat, sleep, wake } from './christmasPlay.js';
import { TAU, V, burst, clamp01, ease, near } from './spaceKit.js';

const F = groundLevel, STEEL = [0.8, 0.88, 1], GOLD = [1, 0.84, 0.4], WATER = [0.6, 0.82, 1], WOOL = [0.85, 0.25, 0.35], SPLINTER = [0.75, 0.2, 0.15];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _e = new THREE.Euler();
let rangAt = -Infinity;
const ring = at => { if (performance.now() - rangAt < 160) return; rangAt = performance.now(); sparkle(at, STEEL, 5); };
/** Hit by something as big as a boss: it hurts, and throws the machine off. */
function swat(from, damage, push) { _w.subVectors(plane.position, from).setY(0).normalize(); heli.vel.addScaledVector(_w, push); heli.vel.y += push * 0.3; damagePlayer(damage, from); }

// --- General Nut ----------------------------------------------------------------------------------------------------------------
const ARM = 320, JAW = 820, REACH = 165, PARADE = { x: 145, z: 50, r: 105 };
export function spawnGeneral(room) {
    const { group, head, jaw, arms, legs, sabre } = room.general, unitPos = group.position; room.asleep = true; // (the cat sleeps through it)
    const limb = new THREE.Group(); arms[0].removeFromParent(); arms[0].position.set(0, 0, 0); limb.add(arms[0]);
    let t = 0, way = Math.atan2(unitPos.x - PARADE.x, unitPos.z - PARADE.z), walk = 0, open = 0, wide = 0, clock = 200, wait = 120, volley = 0, slash = -1, jammed = false, nut = null, mad = 0, hop = 0, told = false, kick = 0, look = 0, seen = false;
    const mouth = out => head.localToWorld(out.set(0, 14, 34)), front = () => Math.cos(headingToPlayer(group) - group.rotation.y) > 0.35;
    /** He spits a walnut from his mouth: the jaw drops first. */
    const spit = (n, fan, speed = 0.85) => { mouth(_from); const at = aimPoint(_from, speed, 0.7); for (let i = 0; i < n; i++) shoot(_from, at, { speed, damage: 9, spread: 0.02, turn: (i - (n - 1) / 2) * fan, toy: 'walnut' }); emit(PUFF, _from.x, _from.y, _from.z, { life: 0.6, s0: 6, s1: 16, a: 0.5 }); _playKeyClick(); kick = 1; };
    const march = (dt, pace) => {
        const bx = unitPos.x, bz = unitPos.z; way += pace * dt / PARADE.r; walk += pace * dt * 0.07; const gx = PARADE.x + Math.sin(way) * PARADE.r, gz = PARADE.z + Math.cos(way) * PARADE.r;
        unitPos.x = near(unitPos.x, gx, 1.2 * dt); unitPos.z = near(unitPos.z, gz, 1.2 * dt); if ((look -= dt) < 0 ? (look = 14, seen = sees(_from.copy(unitPos).setY(F + 230), 620)) : seen) turnTo(group, headingToPlayer(group), 0.045 * dt); else turnTo(group, Math.atan2(unitPos.x - bx, unitPos.z - bz), 0.035 * dt);
    };
    /** The sabre: up, a moment to get away, and down. */
    const fence = dt => {
        const close = !state._playerDown && flat(plane.position, unitPos) < REACH && plane.position.y < F + 300;
        if (slash < 0) { if (close && arm.alive) { slash = 0; playBossRoar(); } else return; }
        const was = slash; slash += dt; arms[0].rotation.x = slash < 48 ? -2.7 * ease(slash / 48) : -2.7 + 2.9 * ease(clamp01((slash - 48) / 11)); turnTo(group, headingToPlayer(group), (slash < 44 ? 0.06 : 0) * dt);
        if (was < 54 && slash >= 54 && close && front()) swat(unitPos, 18, 1.1); if (slash > 120) slash = -1;
    };
    const arm = mount({ parent: group, mesh: limb, at: GENERAL.shoulder, name: 'Sabre arm', hp: ARM, color: '#ffc928', radius: 60, labelY: 40 });
    const chew = (dt, every, n, fan) => { // shut, open and spitting, and shut again
        if ((clock -= dt) <= 0) { wide = wide ? 0 : 1; clock = wide ? 170 : every; volley = 0; if (!wide) _playKeyClick(); }
        if (wide && open > 0.9 && volley < 1 && clock < 140) { volley = 1; if (sees(mouth(_from), 620)) spit(n, fan); }
    };
    const held = () => room.golden.find(o => o.held), nextNut = () => held() ?? room.golden.filter(o => !o.placed).reduce((a, b) => (a && flat(a.at, plane.position) < flat(b.at, plane.position) ? a : b), null);
    const fight = phases(() => unit.hp, [
        { note: () => (slash >= 0 && slash < 54 ? 'SABRE UP — GET AWAY!' : 'Lacquer protects General Nut from your shots. Shoot at the arm with the sabre until it comes off.'), aim: () => (arm.alive ? arm.at : mouth(_v)), done: () => !arm.alive, step(dt) { march(dt, 0.5); fence(dt); chew(dt, 170, 2, 0.12); } },
        { title: 'Disarmed!', sub: 'The General cracks everything with his jaw, but a golden walnut is too hard for him. Pick one up with the hook and take it to his mouth.', enter() { room.gear('hook'); for (const o of room.golden) o.idle = false; burst(arm.at, 24, { color: SPLINTER, v: 110, g: 140 }); playBossRoar(); },
            note: () => (!held() ? 'Golden walnuts glitter on the floor. Lower the hook onto one of them to pick it up.' : wide ? 'His mouth is open! Put the walnut on the hook into it now.' : 'Hang the walnut in front of the General\'s mouth and wait until he opens it.'), aim: () => (held() ? mouth(_v) : nextNut().at), trigger: () => (held() ? null : nextNut()),
            step(dt) {
                march(dt, held() && flat(plane.position, unitPos) < 210 ? 0.08 : 0.4); chew(dt, 150, 3, 0.16);
                for (const o of room.golden) if (o.step(dt)) banner('Got a golden walnut', 'Now hang it before the General\'s mouth, and put it in when he opens it.');
                const o = held(); if (!o) return; if (o.at.distanceTo(mouth(_v)) > 40) { told = false; return; }
                if (open > 0.6) { o.placed = true; o.held = false; heli.carrying = null; rope.heavy = 0; nut = o; jammed = true; playGlass(0.8); sparkle(o.at, GOLD, 34); }
                else if (!told) { told = true; rope.vel.addScaledVector(_w.subVectors(rope.end, unitPos).setY(0).normalize(), 1.4); ring(o.at); _playKeyClick(); banner('Clack!', 'His jaw is shut: wait until he spits'); }
            }, done: () => jammed },
        { title: 'Jammed!', sub: 'The walnut keeps his mouth open. Shoot into it.', floor: 0, open: front, aim: () => mouth(_v), note: () => (front() ? 'INTO THE OPEN MOUTH — FIRE!' : 'Lacquer protects his back. Fly round in front of him and shoot into his open mouth.'),
            enter() { room.gear(null); wide = 1; mad = 1; wait = 60; playBossRoar(); },
            step(dt) { // he hops about and throws nuts by the handful
                const slow = 1 + (unit.hp < JAW / 2 ? 0.5 : 0); march(dt, 0.6 * slow); hop += dt * 0.12 * slow; turnTo(group, headingToPlayer(group), 0.012 * dt); if ((wait -= dt) > 0) return; wait = between(95 / slow);
                _from.set(-GENERAL.shoulder[0] - 10, 200, 20).applyQuaternion(group.quaternion).add(unitPos); if (sees(_from, 640)) { const at = aimPoint(_from, 0.75, 0.6); for (let i = -2; i <= 2; i++) shoot(_from, at, { speed: 0.75, damage: 8, spread: 0.03, turn: i * 0.17, toy: 'walnut' }); kick = 1; }
            } },
    ]);
    const unit = makeUnit({ group, name: 'General Nut', hp: JAW, color: '#ff5a4a', xp: 400, boss: true, radius: 150,
        resist: n => { const through = fight.take(n); if (!(through > 0)) ring(_v.copy(unitPos).setY(Math.min(F + 280, plane.position.y))); return through; },
        think(au, dt) {
            t += dt; kick = Math.max(0, kick - 0.05 * dt); fight.step(dt); open = near(open, wide, (wide ? 0.05 : 0.14) * dt);
            jaw.position.y = 14 - 20 * open; head.rotation.x = -0.1 * kick + (mad ? 0.05 * Math.sin(t * 0.3) : 0); head.rotation.y = mad ? 0.12 * Math.sin(t * 0.17) : 0; head.rotation.z = 0.03 * Math.sin(walk * 2);
            const s = Math.sin(walk); legs[0].rotation.x = s * 0.6; legs[1].rotation.x = -s * 0.6; group.position.y = F + Math.abs(Math.cos(walk)) * 5 + (mad ? Math.abs(Math.sin(hop)) * 16 : 0); group.rotation.z = 0.035 * s;
            if (slash < 0) arms[0].rotation.x = near(arms[0].rotation.x, -s * 0.5, 0.06 * dt); arms[1].rotation.x = mad ? -2.2 + 1.6 * kick : s * 0.5; sabre.visible = true; arm.seat();
            if (nut) { mouth(nut.mesh.position); nut.mesh.position.y += 14; nut.mesh.position.addScaledVector(_w.set(Math.sin(group.rotation.y), 0, Math.cos(group.rotation.y)), -8); if (Math.random() < 0.1 * dt) emit(GLOW, nut.at.x, nut.at.y - 12, nut.at.z, { vy: 20, life: 0.5, s0: 4, s1: 1, color: GOLD, glow: 1 }); }
        } });
    return { unit, fight, mouth, arm, now: { get open() { return open; } }, tick() {}, maxHp: JAW + ARM, hp: () => unit.hp + Math.max(0, arm.unit.hp), angry: () => fight.index === 2,
        end() { room.gear(null); if (nut) { nut.mesh.visible = false; } explosion(_v.copy(unitPos).setY(F + 150), 1); burst(_v, 40, { color: SPLINTER, v: 160, g: 180, s0: 8, s1: 4 }); } };
}

// --- The cat --------------------------------------------------------------------------------------------------------------------
const TIRED = 12, SOAKED = 2, SEATS = [[-80, 150], [-330, 90], [-200, 190], [-390, 190]];
export function spawnTom(room) {
    const cat = room.cat, { group, body, head, tail, legs } = cat, p = group.position, basket = V(ROOM.basket), fish = V(ROOM.fish);
    room.asleep = false; wake(cat);
    let t = 0, heading = group.rotation.y, mode = 'leap', from = p.clone(), to = V([330, 0, -40]), k = 0, high = 70, next = 'hunt', speed = 0, walk = 0, breath = 0, wet = 0, paw = -1, daze = 0, seat = 0, cross = 0, home = false, done = false, wail = 200;
    const yarn = room.yarn, leap = (at, after, h = 70) => { mode = 'leap'; from.copy(p); to.copy(at); k = 0; high = h; next = after; heading = Math.atan2(to.x - p.x, to.z - p.z); };
    /** Along the floor towards a point; furniture in the way is walked round. */
    const walkTo = (at, pace, dt) => {
        const d = flat(at, p), want = Math.atan2(at.x - p.x, at.z - p.z); group.rotation.y = heading; turnTo(group, want, (0.03 + 0.03 * pace) * dt); heading = group.rotation.y; speed = near(speed, d > 26 ? pace : 0, 0.03 * dt);
        p.x += Math.sin(heading) * speed * dt; p.z += Math.cos(heading) * speed * dt; walk += speed * dt * 0.075; const S = solidWorld().solids, hit = {}; for (let i = 0; i < 2; i++) for (const y of [24, 70]) if (S.hit(p.x, F + y, p.z, 36, 0, hit) && Math.abs(hit.ny) < 0.7) { p.x += hit.nx * hit.depth; p.z += hit.nz * hit.depth; if (hit.nx * Math.sin(heading) + hit.nz * Math.cos(heading) < -0.8) { p.x += hit.nz * 0.7 * dt; p.z -= hit.nx * 0.7 * dt; } } return d;
    };
    /** He strikes at a helicopter that is low and near: the paw goes up first. */
    const strike = dt => {
        const near3 = !state._playerDown && plane.position.distanceTo(_v.copy(p).setY(p.y + 80)) < 80;
        if (paw < 0) { if (near3 && daze <= 0) { paw = 0; playCat('hiss'); } return; }
        const was = paw; paw += dt; if (was < 46 && paw >= 46 && near3) swat(p, 14, 1); if (paw > 130) paw = -1;
    };
    const lure = () => yarn.held && !state._playerDown && rope.end.y < p.y + 150 && flat(rope.end, p) < 330;
    /** Has he got the wool? Then it flies off, and he with it for a moment. */
    const caught = () => { if (!yarn.held || flat(yarn.at, p) > 46 || yarn.at.y > p.y + 105) return false; yarn.drop(); const a = Math.random() * TAU; yarn.at.set(ROOM.rug[0] + Math.sin(a) * 130, F + 60, ROOM.rug[1] - 60 + Math.cos(a) * 130); burst(p, 14, { color: WOOL, v: 60 }); playCat('meow'); daze = 80; return true; };
    const fetch = dt => { if (yarn.step(dt)) banner('The wool is on the hook', fight.index ? 'Now fly slowly to the basket by the hearth, and the cat will follow.' : 'Tow it low before the cat\'s nose, and do not let him catch it.'); };
    const splash = (at, r) => {
        if (fight.index !== 1 || mode !== 'eat' || flat(at, p) > r + 34 || at.y < p.y - 20) return; wet++; playCat('hiss'); burst(_v.copy(p).setY(p.y + 70), 30, { color: WATER, v: 120, g: 160, s0: 3, s1: 6 }); seat = (seat + 1) % SEATS.length; const [x, z] = SEATS[seat];
        if (wet < SOAKED) { leap(V([x, TABLE.top, z]), 'eat', 60); banner('Bullseye!', 'He has only changed his seat: once more'); }
    };
    splash.early = at => fight.index === 1 && mode === 'eat' && flat(at, p) < 58 && at.y < p.y + 105 && at.y > p.y; room.onWater.push(splash);
    const fight = phases(() => unit.hp, [
        { note: () => (!yarn.held ? 'The ball of wool lies on the floor. Lower the hook onto it to pick it up.' : lure() ? tr`The cat is running after the wool. Fly on and do not let him catch it until he is tired (${Math.round(100 * Math.max(0, 1 - breath / TIRED))}% breath left).` : 'The cat does not see the wool. Lower it and bring it nearer to him.'), aim: () => (yarn.held ? _v.copy(p).setY(p.y + 100) : yarn.at), trigger: () => (yarn.held ? null : yarn),
            enter() { room.gear('hook', 44); yarn.idle = false; }, step(dt) { fetch(dt); }, done: () => breath >= TIRED && mode === 'hunt' },
        { title: 'Out of breath. And hungry!', sub: 'The cat wants the fish on the table. Fetch a bucket of water and pour it over him.', enter() { yarn.drop(); room.gear('bucket'); breath = 0; paw = -1; leap(V([SEATS[0][0], TABLE.top, SEATS[0][1]]), 'eat', 120); playCat('meow'); },
            note: () => (room.fill < 0.25 ? 'Fly to the tub with the carp and dip the bucket into the water.' : 'You have water. Fly over the cat and tip the bucket with [bomb].'), aim: () => (room.fill < 0.25 ? room.tub : _v.copy(p).setY(p.y + 150)), trigger: () => (room.fill < 0.25 ? { at: room.tub } : null), done: () => wet >= SOAKED },
        { title: 'Wet, cold and sorry', sub: 'The cat is wet and tired. Lead him with the ball of wool to his basket by the hearth.', enter() { room.gear('hook', 44); yarn.home.copy(V([-250, 29, -330])); yarn.back(); leap(V([-330, 0, -130]), 'follow', 40); playCat('meow'); }, step(dt) { fetch(dt); }, floor: 0, open: () => false, done: () => false,
            note: () => (home ? 'Good night, cat' : !yarn.held ? 'Pick up the ball of wool once more: lower the hook onto it.' : lure() ? 'The cat follows you. Fly to the basket and hold the wool low over it.' : 'The cat has lost sight of the wool. Lower it and bring it nearer to him.'), aim: () => (yarn.held && lure() ? _v.copy(basket).setY(F + 110) : yarn.held ? _v.copy(p).setY(p.y + 110) : yarn.at), trigger: () => (yarn.held ? null : yarn) },
    ]);
    const act = {
        leap(dt) { k = Math.min(1, k + dt / 42); p.lerpVectors(from, to, ease(k)); p.y = from.y + (to.y - from.y) * ease(k) + Math.sin(k * Math.PI) * high; if (k === 1) { mode = next; speed = 0; _playKeyClick(); } },
        hunt(dt) {
            if (daze > 0) { daze -= dt; speed = near(speed, 0, 0.05 * dt); return; } if (caught()) return;
            if (lure()) { walkTo(rope.end, 0.72, dt); if (speed > 0.35) breath += dt / TARGET_FPS; } else { speed = near(speed, 0, 0.03 * dt); group.rotation.y = heading; turnTo(group, headingToPlayer(group), 0.02 * dt); heading = group.rotation.y; } strike(dt);
        },
        eat(dt) { group.rotation.y = heading; turnTo(group, Math.atan2(fish.x - p.x, fish.z - p.z), 0.05 * dt); heading = group.rotation.y; strike(dt); },
        follow(dt) {
            if (flat(p, basket) < 92 || (flat(p, basket) < 190 && yarn.held && flat(yarn.at, basket) < 80)) { home = true; leap(basket.clone().setY(F + 14), 'bed', 26); return; }
            if (lure()) walkTo(rope.end, 0.62, dt); else speed = near(speed, 0, 0.03 * dt);
        },
        bed(dt) { if (!wail) return; if (wail > 0) { yarn.put(basket.clone().add(_v.set(38, 40, 34))); room.gear(null); sleep(cat); body.position.y = 24; wail = -100; playCat('purr'); sparkle(_v.copy(p).setY(F + 70), GOLD, 30); } else if ((wail = Math.min(0, wail + dt)) === 0) { done = true; airUnits.splice(airUnits.indexOf(unit), 1); unit.hp = 0; room.asleep = true; } },
    };
    const unit = makeUnit({ group, name: 'The cat', hp: 100, color: '#ffb03a', xp: 400, boss: true, radius: 90, resist: () => { if (t > cross) { cross = t + 420; banner('That is the cat!', 'Nobody shoots the cat on Christmas Eve'); playCat('hiss'); } return 0; }, think(au, dt) {
        t += dt; fight.step(dt); act[mode](dt); group.rotation.y = heading; if (mode === 'bed') { cat.body.scale.y = 0.86 + 0.02 * Math.sin(t * 0.03); return; }
        const run = clamp01(speed / 0.7), s = Math.sin(walk); body.position.y = CAT.hip + Math.abs(s) * 5 * run - (mode === 'eat' ? 10 : 0); body.rotation.x = mode === 'leap' ? 0.5 * (k - 0.5) : 0.04 * s * run;
        const sit = mode === 'eat' || (mode === 'hunt' && speed < 0.05); body.rotation.x -= sit ? 0.34 : 0; legs[2].visible = legs[3].visible = !sit || mode === 'eat'; const up = paw < 0 ? 0 : paw < 46 ? ease(paw / 46) : Math.max(0, 1 - (paw - 46) / 12);
        legs.forEach((l, i) => { l.rotation.x = mode === 'leap' ? (i < 2 ? -1.1 : 1.1) * Math.sin(k * Math.PI) : (i % 3 ? -1 : 1) * Math.sin(walk + (i > 1 ? 0.5 : 0)) * 0.75 * run - (i === 0 ? 2.3 * up : 0); });
        head.rotation.x = mode === 'eat' ? 0.5 + 0.16 * Math.sin(t * 0.18) : daze > 0 ? 0.3 : -0.25 * clamp01((plane.position.y - p.y - 110) / 150) + 0.05 * Math.sin(t * 0.04); if (mode !== 'eat') { _e.set(0, 0, 0); head.rotation.y = near(head.rotation.y, THREE.MathUtils.clamp(Math.atan2(Math.sin(headingToPlayer(group) - heading), Math.cos(headingToPlayer(group) - heading)), -0.9, 0.9), 0.05 * dt); } else head.rotation.y = 0;
        tail.forEach((l, i) => l.rotation.set(-0.16 + (i < 3 ? 0.42 : -0.06), 0.13 * Math.sin(t * (paw >= 0 ? 0.2 : 0.05) - i * 0.55), 0)); if (wet && Math.random() < 0.12 * dt * wet) emit(PUFF, p.x + (Math.random() - 0.5) * 70, p.y + 30, p.z + (Math.random() - 0.5) * 70, { g: 130, life: 0.6, s0: 2, s1: 1, color: WATER, a: 0.8 });
    } });
    return { unit, fight, cat, gentle: true, tick() {}, now: { get mode() { return mode; }, get breath() { return breath / TIRED; }, get wet() { return wet; }, get lured() { return lure(); } }, basket, maxHp: 100,
        hp: () => (done ? 0 : fight.index === 0 ? 100 - 40 * Math.min(1, breath / TIRED) : fight.index === 1 ? 60 - 15 * wet : home ? 1 : 30), angry: () => paw >= 0,
        end() { room.onWater.splice(room.onWater.indexOf(splash), 1); room.gear(null); } };
}
