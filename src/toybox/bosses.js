/**
 * The Toybox bosses. Each is a fight in phases (phases.js), one opening the next, and each phase has one thing to find out:
 * what to shoot off first, when he is open, or where to fly to switch something on.
 *
 *   jack    Jack-in-the-Box: three padlocks hold his lid → he pops up on his spring and hides again → shut in for good, his
 *           crank flies off across the room: bring it back and wind him up → the lid is gone, he cannot hide any more.
 *           He juggles, and throws his balls; shut in, he flicks them out from under the lid
 *   digger  a toy excavator on the castle's road: its two tracks → stuck, it digs itself in behind a heap of sand: fetch
 *           the garden hose from the tap and fly over it until the water has washed the heap away (hose.js) → the engine at its back → the bare machine. What it throws is the
 *           earth it has dug up with its bucket
 *   queen   the wasp queen: four guards fly round her → herself, circling and diving → a swarm covers her: spin up the
 *           merry-go-round, its wind blows the swarm away → dazed, then furious
 *   vacuum  a robot vacuum gone rogue: the batteries standing on its back keep its shield up → its core → it runs to its
 *           dock and charges: switch the socket off → no power left to hide behind
 *
 * The bosses that may be drawn instead of them (draw.js) are in rivals.js.
 *
 *   spawnBoss(boss, map, more)  → { unit, name, aim(), note(), trigger(), status(), end() }: status() is what ui/bossHud.js
 *        shows (entities/bosses.js bossStatus); trigger() is what to fly through now (or shoot), null while it is the boss to
 *        go for. `more`: bosses of a room of its own, { kind: { name, title, make(boss, map), figure() } }
 *   figureOf(boss, more)        → what makes his model, to stand there before his stage (waiting.js)
 */
import { _playKeyClick, playBossRoar, playSiren } from '../audio.js';
import { tr } from '../core/i18n.js';
import { emit, explosion, PUFF, sparkle } from '../effects/particles.js';
import { invalidateShape, shapeOf } from '../combat/hitShapes.js';
import { groundLevel } from '../config.js';
import { flight } from '../game/hardmode.js';
import { scene } from '../core/scene.js';
import { plane } from '../player/plane.js';
import { between } from '../sim/bossPace.js';
import { state } from '../state.js';
import { JACK, VACUUM, diggerBody, diggerBoom, diggerEngine, diggerLoad, diggerStick, diggerTrack, jackBox, jackCrank, jackGlove, jackHead, jackLatch, jackLid, jackSpring, juggleBall, queenCrown, sandHeap, swarmWasp, vacuumBody, vacuumCell, vacuumCore, vacuumLidar, vacuumRing, vacuumTable, wasp } from './models.js';
import { arm, duelStatus } from './hardmode.js';
import { hose, washRing } from './hose.js';
import { banner } from './hud.js';
import { SHAKE, alive, armour, mount, nearest, phases, shaken, sumHp } from './phases.js';
import { RIVALS } from './rivals.js';
import { STING, aimPoint, along, headingToPlayer, makeUnit, pitchTo, sees, shoot, spawnWasp, stinger, turnTo } from './toys.js';
import { cargo, trigger } from './triggers.js';

const _from = new THREE.Vector3(), _v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const WATER = [0.55, 0.8, 1], SMOKE = [0.25, 0.24, 0.23], EARTH = [0.5, 0.36, 0.21], VENOM = [0.8, 1, 0.35];
const WHIRL = 57, CLODS = 11; // frames the digger's arm takes to go round once, and what flies out of the bucket meanwhile
const WASH_R = 130, SOAK = 390, DIGS_IN = 4500; // the digger's sand: how near the water has to land, frames of it to wash all away, frames in which the digger heaps it all up again

function jack({ at, crank: crankAt }) {
    const [x, y, z] = at, S = JACK.side, group = new THREE.Group(), LOCK = 80, HP = 620, HIDES = 280;
    group.position.set(x, y, z);
    const lid = new THREE.Group(), head = new THREE.Group(), spring = jackSpring(), crank = jackCrank();
    lid.add(jackLid()); lid.position.set(0, S, -S / 2);
    head.add(jackHead());
    spring.userData.noHit = true;
    crank.position.set(S / 2, S / 2, 0);
    group.add(jackBox(), lid, spring, head, crank);
    let open = 1, isOpen = false, clock = 60, wait = 60, t = 0, winding = 0, gone = false, rattle = 0, pop = 0, thrown = 0, loose = null, slot = null, tint = 0;
    // Two gloves on springs, and what he juggles with them
    const hands = [-1, 1].map(side => { const glove = jackGlove(), arm = jackSpring(); glove.scale.setScalar(1.25); arm.userData.noHit = true; group.add(glove, arm); return { side, glove, arm }; });
    const balls = [0, 1, 2].map(i => { const b = juggleBall(i); b.scale.setScalar(5.4); group.add(b); return b; });
    const shoulder = new THREE.Vector3();
    const juggle = k => {
        const ready = isOpen && wait < 24 ? 1 - Math.max(0, wait) / 24 : 0, up = open > 0.5; // his hands go back before he throws
        for (const { side, glove, arm } of hands) {
            glove.visible = arm.visible = up;
            shoulder.set(side * 17, -27, 2).add(head.position);
            glove.position.set(side * (46 - 14 * thrown), -18 + 5 * Math.sin(t * 0.13 + side) + 40 * ready + 22 * thrown, 30 - 34 * ready + 34 * thrown).multiplyScalar(k).add(head.position);
            glove.rotation.x = -0.9 * ready + 1.1 * thrown;
            _v.subVectors(glove.position, shoulder); const len = _v.length();
            arm.position.copy(shoulder); arm.scale.set(0.27, len / JACK.coil, 0.27); arm.quaternion.setFromUnitVectors(UP, _v.divideScalar(len || 1));
        }
        balls.forEach((b, i) => {
            b.visible = up && thrown < 0.1;
            const u = (t * 0.011 + i * 2 / 3) % 2, w = u % 1, x = (u < 1 ? 1 : -1) * (2 * w - 1), hand = hands[x > 0 ? 1 : 0].glove.position;
            b.position.set(x * 44, -8 + 62 * 4 * w * (1 - w), 38).add(head.position).lerp(_v.copy(hand).setY(hand.y + 9), ready);
            b.rotation.set(t * 0.1, i, t * 0.07);
        });
    };
    const pose = () => {
        const k = open * open * (3 - 2 * open), tall = 34 + 128 * k;
        if (!gone) lid.rotation.x = -2.1 * k - rattle * (0.03 + 0.05 * Math.abs(Math.sin(t * 0.31))) - 0.4 * pop * (1 - k);
        head.position.set(Math.sin(t * 0.045) * 34 * k, S - 62 + tall + Math.sin(t * 0.13) * 6 * k, Math.cos(t * 0.037) * 26 * k);
        head.visible = spring.visible = open > 0.02;
        spring.position.set(0, 26, 0); spring.scale.set(1, Math.max(1, head.position.y - 50) / JACK.coil, 1);
        spring.quaternion.setFromUnitVectors(UP, _from.set(head.position.x, head.position.y - 26, head.position.z).normalize());
        juggle(k);
    };
    pose(); shapeOf(group); // measured standing up: the hit shape's reach covers the head too (combat/hitShapes.js)
    open = 0; pose();
    const locks = [[0, S / 2 + 4, 0], [-S / 2 - 4, 0, -Math.PI / 2], [0, -S / 2 - 4, Math.PI]].map(([lx, lz, ry]) => mount({ parent: group, mesh: jackLatch(), at: [lx, S - 22, lz], ry, scale: 1.5, name: 'Padlock', hp: LOCK, color: '#ffc928', radius: 20 }));
    const shake = shaken(locks, SHAKE);
    /** Shut in, he lifts the lid a crack and flicks two balls out. */
    const spit = (dt, every) => {
        if ((wait -= dt) > 0) return;
        _from.subVectors(plane.position, group.position).setY(0).normalize().multiplyScalar(S * 0.75).add(group.position).setY(y + S + 4);
        if (!sees(_from, 460)) { wait = 20; return; }
        const to = aimPoint(_from, 0.75, 0.6);
        for (const turn of [-0.07, 0.07]) shoot(_from, to, { speed: 0.75, damage: 7, spread: 0.03, turn, toy: 'ball', tint: tint++ % 4 });
        pop = 1; wait = every;
    };
    const fan = (dt, n, every) => {
        turnTo(group, headingToPlayer(group), 0.02 * dt);
        if (open < 0.9 || (wait -= dt) > 0) return;
        _from.set(0, 0, 30).applyQuaternion(group.quaternion).add(_v.copy(head.position).applyQuaternion(group.quaternion)).add(group.position);
        if (!sees(_from, 620)) { wait = 15; return; }
        const to = aimPoint(_from, 0.8, 0.6);
        group.updateWorldMatrix(true, true);
        for (let i = 0; i < n; i++) { // half of them out of either hand
            const turn = (i - (n - 1) / 2) * 0.13;
            shoot(hands[turn > 0 || (!turn && tint % 2) ? 1 : 0].glove.getWorldPosition(_from), to, { speed: 0.8, damage: 9, spread: 0.015, turn, toy: 'ball', tint: tint++ % 4 });
        }
        thrown = 1; wait = every;
    };
    const face = () => _v.set(x, y + (isOpen ? 170 : 60), z);
    const fight = phases(() => unit.hp, [
        { note: () => tr`Shoot the padlocks on his box until they fall off (${alive(locks)} left). Only then can the lid open.`, aim: () => { const c = nearest(locks); return c ? _v.copy(c.at) : face(); }, done: () => !alive(locks),
            step(dt) { rattle = 1 + 3 - alive(locks); spit(dt, between(150)); } },
        { title: 'The lid is loose!', sub: 'Shoot him when he jumps out of the box. While the lid is shut, nothing hurts him.', floor: HIDES, open: () => isOpen, aim: face, note: () => (isOpen ? 'OPEN — FIRE!' : 'The lid is shut and stops your shots. Wait until he jumps out, then shoot.'),
            enter() { rattle = 0; clock = 30; },
            step(dt) {
                if ((clock -= dt) <= 0) { isOpen = !isOpen; clock = isOpen ? 520 : 140; wait = 40; if (isOpen) playBossRoar(); }
                fan(dt, 5, between(105));
            } },
        { title: 'He shut himself in!', sub: 'The crank has flown off his box. Fly to it, pick it up and bring it back to the box to wind him up.', note: () => (loose.held ? 'You have the crank. Now fly with it to the box to wind him up.' : winding ? 'Winding…' : 'Fly to the crank that fell off and pick it up. You need it to wind up the box.'),
            aim: () => (loose.held || winding ? slot.at : loose.at), trigger: () => (winding ? null : loose.held ? slot : loose),
            enter() {
                isOpen = false; group.remove(crank); wait = 120;
                explosion(_v.set(S / 2 + 10, S / 2, 0).applyMatrix4(group.matrixWorld), 0.6);
                const part = jackCrank(); part.material.emissive.set(0x553311); part.scale.setScalar(1.25);
                loose = cargo(part, new THREE.Vector3(...crankAt));
                slot = trigger({ at: new THREE.Vector3(S / 2 + 40, S + 40, 0).applyMatrix4(group.matrixWorld), r: 46, label: 'Crank', onSet() { loose.dispose(); group.add(crank); winding = 100; } });
            },
            step(dt) {
                if (winding) { // the tune, faster and faster, and up he comes
                    const before = Math.floor(winding / 12); winding = Math.max(1, winding - dt); crank.rotation.x -= (0.1 + (100 - winding) * 0.004) * dt; rattle = (100 - winding) / 25;
                    if (Math.floor(winding / 12) !== before) { _playKeyClick(); sparkle(_v.set(x, y + S + 14, z), [1, 0.8, 0.5], 4); }
                    return;
                }
                loose.step(t / 60);
                if (loose.held && !slot.armed) slot.arm(); else if (!loose.held && slot.armed) slot.rest();
                slot.step(dt); spit(dt, 170);
            }, done: () => winding === 1 },
        { title: 'Wound up!', sub: 'The lid has come off, so he can\'t hide any more. Shoot him all the time.', floor: 0, aim: face, note: 'NOWHERE TO HIDE — FIRE!',
            enter() { isOpen = gone = true; wait = 50; playBossRoar(); explosion(_v.set(x, y + S, z), 1.2); lid.userData.v = [1.6, 3.4, -1.2]; },
            step(dt) {
                if (lid.parent) { // the lid flies off over his shoulder
                    const v = lid.userData.v; v[1] -= 0.07 * dt; lid.position.x += v[0] * dt; lid.position.y += v[1] * dt; lid.position.z += v[2] * dt; lid.rotation.x -= 0.14 * dt; lid.rotation.z += 0.09 * dt;
                    if (lid.position.y < -20) { group.remove(lid); invalidateShape(group); }
                }
                fan(dt, 7, between(70));
            } },
    ]);
    const unit = makeUnit({ group, name: 'Jack-in-the-Box', hp: HP, color: '#ff5a4a', xp: 400, boss: true, radius: 90, resist: armour(() => fight, () => _v.set(x, y + S * 0.7, z), shake),
        think(au, dt) {
            t += dt; pop = Math.max(0, pop - 0.05 * dt); thrown = Math.max(0, thrown - 0.035 * dt); shake.step(); fight.step(dt);
            open = Math.max(0, Math.min(1, open + (isOpen ? 0.05 : -0.06) * dt)); pose();
            for (const c of locks) c.seat();
        } });
    return { unit, fight, maxHp: HP + 3 * LOCK, hp: () => unit.hp + sumHp(locks), angry: () => gone, end() { slot?.dispose(); } };
}

function digger({ path, tap }) {
    const group = new THREE.Group(), boom = new THREE.Group(), stick = new THREE.Group(), TRACK = 90, ENGINE = 130, HP = 260;
    const body = diggerBody();
    group.add(body);
    boom.position.set(14, 62, 26); boom.add(diggerBoom());
    stick.position.set(0, 0, 72); stick.add(diggerStick());
    const load = diggerLoad();
    stick.add(load); boom.add(stick); group.add(boom);
    boom.rotation.x = -0.75; shapeOf(group);
    let s = 0, t = 0, wait = 120, arm = 0, whirl = 0, flung = 0, wash = 0, dry = 0, grown = 0, heap = null, puddle = null, ring = null;
    group.rotation.y = along(path, s, group.position);
    const belts = [diggerTrack(), diggerTrack()];
    const tracks = [-1, 1].map((k, i) => mount({ parent: group, mesh: belts[i].mesh, at: [k * 36, 14, 0], name: 'Track', hp: TRACK, color: '#ffb01e', labelY: 34, radius: 45 }));
    const engine = [mount({ parent: group, mesh: diggerEngine(), at: [0, 50, -37], name: 'Engine', hp: ENGINE, color: '#ff5a3a', labelY: 44, radius: 28, open: () => fight.index === 2 })];
    const shake = shaken(tracks, SHAKE);
    // The arm's round, in frames: reach out, dig, lift the load (and hold it till there is someone to throw it at), fling it
    const LIFTED = 70, THROWN = 77, HOME = 115, ROUND = [[0, -0.5, 0.35], [18, 0.08, -0.55], [40, 0.1, 0.5], [LIFTED, -0.85, 0.8], [80, -0.6, -1.35], [HOME, -0.5, 0.35]];
    /** The boom's angle and the stick's (as the ground sees it) at frame `f` of the round. */
    const bend = f => {
        let i = 1; while (i < ROUND.length - 1 && f > ROUND[i][0]) i++;
        const [f0, a0, b0] = ROUND[i - 1], [f1, a1, b1] = ROUND[i], u = Math.max(0, Math.min(1, (f - f0) / (f1 - f0))), k = u * u * (3 - 2 * u);
        boom.rotation.x = a0 + (a1 - a0) * k; stick.rotation.x = b0 + (b1 - b0) * k - boom.rotation.x;
    };
    /** The middle of the bucket. */
    const bucket = out => { stick.updateWorldMatrix(true, false); return out.set(0, -60, 12).applyMatrix4(stick.matrixWorld); };
    /** Earth flies: `n` puffs about a point, thrown the way of `out`. */
    const crumbs = (at, n, out = null) => { for (let i = 0; i < n; i++) emit(PUFF, at.x + (Math.random() - 0.5) * 26, at.y + (Math.random() - 0.5) * 12, at.z + (Math.random() - 0.5) * 26, { vx: (out?.x ?? 0) * 40, vy: 8 + (out?.y ?? 0) * 40, vz: (out?.z ?? 0) * 40, life: 0.8, s0: 3, s1: 11, color: EARTH, a: 0.6, drag: 1.4 }); };
    /** It digs a bucketful and flings it at the plane: a loose cone of clods. */
    const sling = (dt, n, every) => {
        wait -= dt;
        if (!arm && wait > THROWN) return;
        const was = arm; arm += dt;
        if (arm > 20 && arm < 42 && Math.random() < 0.5 * dt) crumbs(bucket(_from).setY(group.position.y + 6), 2);
        if (was <= LIFTED && arm > LIFTED) { _from.set(14, 122, 74).applyQuaternion(group.quaternion).add(group.position); if (!sees(_from, 560)) arm = LIFTED; }
        if (was < THROWN && arm >= THROWN) {
            bend(arm); bucket(_from);
            if (!sees(_from, 620)) _from.set(14, 122, 74).applyQuaternion(group.quaternion).add(group.position); // (the bucket is behind a wall)
            const at = aimPoint(_from, 0.75, 0.7).clone();
            for (let i = n; i > 0; i--) shoot(_from, at, { speed: 0.65 + Math.random() * 0.25, damage: 8, spread: 0.16, toy: 'clod' });
            crumbs(_from, 9, _v.subVectors(at, _from).normalize());
            wait = every;
        }
        if (arm >= HOME) arm = 0;
    };
    const mid = () => _v.set(0, 60, 0).applyQuaternion(group.quaternion).add(group.position);
    const water = hose(tap, { onTake() { banner('Got the hose!', 'Fly over the digger and hold the water on the sand until it is washed away.'); } });
    /** The water has the heap of sand to wash away: `wash` goes from 0 to 1, and slowly back when it stays dry. */
    const rinse = dt => {
        if (water.wets(group.position, WASH_R)) { wash = Math.min(1, wash + dt / SOAK); dry = 0; } else if ((dry += dt) > 120) wash = Math.max(0, wash - dt / DIGS_IN);
        grown = Math.min(1, grown + 0.012 * dt);
        heap.scale.set(1 + wash * 0.4, 1.25 * grown * (1 - wash * 0.92) + 0.01, 1 + wash * 0.4);
        heap.material.color.setScalar(1 - 0.35 * Math.min(1, wash * 4)); // (wet sand is darker)
        puddle.visible = wash > 0; puddle.scale.setScalar(0.1 + wash); puddle.position.copy(group.position).y += 0.8;
        ring.show(_v.copy(group.position).setY(group.position.y + 105), wash);
        if (dry || Math.random() > 0.6 * dt) return;
        const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 60; // mud runs off
        emit(PUFF, group.position.x + Math.sin(a) * r, group.position.y + 12, group.position.z + Math.cos(a) * r, { vx: Math.sin(a) * 30, vy: 12, vz: Math.cos(a) * 30, g: 40, life: 0.8, s0: 3, s1: 11, color: Math.random() < 0.5 ? WATER : EARTH, a: 0.5 });
    };
    const washNote = () => (!water.held ? 'The digger hides behind sand. Fly to the tap and take the garden hose.' : water.high ? 'You are too high, and the water does not reach the sand. Fly lower.' : !dry ? tr`Stay over the digger, so that the water washes the sand away (${Math.floor(wash * 100)}% done).` : tr`You have the hose. Fly over the digger, and the water washes the sand away (${Math.floor(wash * 100)}% done).`);
    const over = { at: new THREE.Vector3(), label: 'Digger' }; // where to fly with the hose
    const fight = phases(() => unit.hp, [
        { note: () => tr`Its armour stops your shots. Shoot at its tracks until they come off (${alive(tracks)} left).`, aim: () => { const c = nearest(tracks); return c ? _v.copy(c.at) : mid(); }, done: () => !alive(tracks),
            step(dt) { s += (alive(tracks) === 2 ? 0.24 : 0.12) * dt; for (const b of belts) b.run(s); const way = along(path, s, group.position); turnTo(group, way + (alive(tracks) === 1 ? (tracks[0].alive ? -0.3 : 0.3) : 0), 0.03 * dt); sling(dt, 6, between(135)); } },
        { title: 'It is stuck, and digs itself in!', sub: 'It has dug itself in. Fly to the tap, take the garden hose and wash the sand away with water.', note: washNote,
            aim: () => (water.held ? over.at : water.valve.at), trigger: () => (water.held ? over : water.valve), done: () => wash === 1,
            enter() {
                heap = sandHeap(); heap.position.copy(group.position); heap.scale.y = 0.01; over.at.copy(group.position).y += 150;
                puddle = new THREE.Mesh(new THREE.CircleGeometry(120, 36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7a6238, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.85 })); puddle.receiveShadow = true;
                ring = washRing(WASH_R); scene.add(heap, puddle); water.arm(); wait = 90;
            },
            step(dt) {
                rinse(dt); ring.mesh.visible = water.held; sling(dt, water.held ? 4 : 5, water.held ? 200 : between(150));
                if (wash === 1) { scene.remove(heap); ring.dispose(); water.close(); }
            } },
        { title: 'Washed out!', sub: 'It is stuck in the mud. Fly round behind it and shoot at the engine at its back.', note: 'It is stuck in the mud and cannot turn. Get behind it and shoot at the engine.', aim: () => (engine[0].alive ? _v.set(0, 50, -52).applyQuaternion(group.quaternion).add(group.position) : mid()), done: () => !engine[0].alive,
            step(dt) { sling(dt, 6, between(130)); } },
        { title: 'Engine out!', sub: 'Its armour is gone. Shoot at any part of it, every hit counts now.', floor: 0, aim: mid, note: 'NO ARMOUR — FIRE!',
            enter() { playBossRoar(); wait = 60; arm = 0; },
            step(dt) { // the arm goes mad: it whirls round with a full bucket, and earth flies all the way round
                group.rotation.y += (whirl > 0 ? 0.11 : 0.035) * dt;
                if (Math.random() < 0.25 * dt) { _v.set(0, 60, -40).applyQuaternion(group.quaternion).add(group.position); emit(PUFF, _v.x, _v.y, _v.z, { vy: 22, life: 1.3, s0: 5, s1: 18, color: SMOKE, a: 0.5 }); }
                if (whirl > 0) {
                    whirl -= dt;
                    for (; flung < CLODS && whirl <= (CLODS - 1 - flung) * WHIRL / CLODS; flung++) {
                        bucket(_from); const at = aimPoint(_from, 0.75, 0.5), rise = at.y - _from.y, far = Math.hypot(at.x - _from.x, at.z - _from.z), h = group.rotation.y, near = Math.cos(Math.atan2(at.x - _from.x, at.z - _from.z) - h) > Math.cos(Math.PI / CLODS);
                        _v.set(Math.sin(h) * far, rise, Math.cos(h) * far).add(_from); // out the way the arm points; at the plane when that is the way
                        shoot(_from, near ? at : _v, { speed: 0.72, damage: 8, spread: 0.03, toy: 'clod' });
                        crumbs(_from, 2);
                    }
                    return;
                }
                if ((wait -= dt) > 0) return;
                _from.set(0, 118, 0).add(group.position);
                if (!sees(_from, 560)) { wait = 15; return; }
                whirl = WHIRL; flung = 0; wait = between(85 - WHIRL, WHIRL);
            } },
    ]);
    const unit = makeUnit({ group, name: 'Toy digger', hp: HP, color: '#ffb01e', xp: 400, boss: true, radius: 80, resist: armour(() => fight, () => _v.copy(group.position).setY(group.position.y + 60), shake),
        think(au, dt) {
            t += dt; shake.step(); water.step(dt); fight.step(dt);
            if (fight.index < 3) { bend(arm); load.visible = arm > 30 && arm < THROWN; if (!arm) boom.rotation.x += 0.06 * Math.sin(t * 0.03); }
            else { // out it goes for the whirl, down again for more
                const k = Math.min(1, 0.12 * dt), out = whirl > 0 || wait < 14; load.visible = out;
                boom.rotation.x += ((out ? -0.5 : 0.05) - boom.rotation.x) * k; stick.rotation.x += ((out ? -0.6 : 0.3) - stick.rotation.x) * k;
            }
            for (const c of [...tracks, ...engine]) c.seat();
        } });
    return { unit, fight, maxHp: HP + 2 * TRACK + ENGINE, hp: () => unit.hp + sumHp(tracks) + sumHp(engine), angry: () => fight.index === 3, end() { water.valve.dispose(); } };
}

function queen({ at }, map) {
    const self = wasp({ body: 0xf08a1d, stripe: 0x3a1430 }), { root, flap } = self, barbs = stinger(self), group = new THREE.Group(), home = new THREE.Vector3(...at), GUARD = 40, GUARDS = 4, HP = 560, HIDES = 300, SWARM = 90;
    root.scale.setScalar(2.7);
    self.body.add(queenCrown());
    group.add(root); group.position.copy(home).add(_v.set(190, 0, 0)); shapeOf(group);
    const round = map.movers.find(m => m.kind === 'round');
    let t = 0, a = Math.PI / 2, wait = 120, dive = 0, brood = 420, diveIn = 380, dazed = 0, blown = 0, wind = 0, swarm = null;
    const young = [], to = new THREE.Vector3(), target = new THREE.Vector3(), prev = new THREE.Vector3(), _m = new THREE.Matrix4();
    const guards = Array.from({ length: GUARDS }, (_, i) => {
        const guard = wasp({ body: 0xd8413a, stripe: 0x241c14 }), spot = guard.root.position;
        guard.root.scale.setScalar(1.45);
        const one = makeUnit({ group: guard.root, name: 'Royal guard', hp: GUARD, color: '#ff5a3a', labelY: 20, radius: 30, part: true, think() {} });
        return { unit: one, at: spot, get alive() { return one.hp > 0; }, place() {
            if (one.hp <= 0) return;
            const b = t * 0.022 + i / GUARDS * Math.PI * 2; guard.flap(t + i * 9);
            spot.set(Math.sin(b) * 92, Math.sin(b * 2 + i) * 20, Math.cos(b) * 92).add(group.position); turnTo(guard.root, headingToPlayer(guard.root), 1);
        } };
    });
    /** She flies her round, dives at the plane and swerves from it. */
    const fly = (dt, { pace, turn, dives = 0 }) => {
        a += turn * dt;
        to.set(Math.sin(a) * 190, Math.sin(t * 0.013) * 38, Math.cos(a) * 190).add(home);
        if (dives && (diveIn -= dt) <= 0 && !state._playerDown) { dive = 110; diveIn = dives; target.copy(aimPoint(group.position, 1.1, 0.5)); target.y = Math.max(target.y, home.y - 110); playBossRoar(); }
        if (dive > 0) { dive -= dt; if (target.distanceTo(home) < 330) to.copy(target); }
        if (group.position.distanceTo(plane.position) < 130) { dive = 0; to.copy(group.position).addScaledVector(_v.subVectors(group.position, plane.position), 1); } // she swerves: what kills is a plane flown into her
        prev.copy(group.position);
        _v.subVectors(to, prev); const d = _v.length(), step = Math.min(d, (dive > 0 ? 1.1 : pace) * dt); if (d > 0.01) _v.multiplyScalar(step / d);
        group.position.add(_v);
        turnTo(group, dive > 0 || wait < 50 ? headingToPlayer(group) : Math.atan2(_v.x, _v.z), 0.04 * dt);
    };
    const sting = (dt, n, every) => {
        if (barbs.step(dt, barbs.busy ? pitchTo(group.position, plane.position) : 0)) {
            const aim = aimPoint(self.tip(_from), 0.95, 0.75);
            for (let i = 0; i < n; i++) shoot(_from, aim, { speed: 0.95, damage: 9, spread: 0.02, turn: (i - (n - 1) / 2) * 0.09, toy: 'barb' });
            emit(PUFF, _from.x, _from.y, _from.z, { vy: 4, life: 0.5, s0: 4, s1: 13, color: VENOM, a: 0.6 });
            wait = every;
        }
        if ((wait -= dt) > STING.lead || barbs.busy) return;
        if (sees(_from.set(0, -10, 66).applyQuaternion(group.quaternion).add(group.position), 560)) barbs.start(); else wait = STING.lead + 15;
    };
    const call = (dt, every) => {
        if ((brood -= dt) > 0) return;
        brood = every;
        for (let i = young.length - 1; i >= 0; i--) if (young[i].hp <= 0) young.splice(i, 1);
        for (let i = 0; i < 2 && young.length < 4; i++) young.push(spawnWasp([group.position.x + (i ? 40 : -40), group.position.y - 20, group.position.z], i, { hp: 20, name: 'Young wasp' }));
    };
    const her = () => _v.copy(group.position);
    const roof = trigger({ at: new THREE.Vector3(...round.ring), r: 44, label: 'Merry-go-round', onSet() { blown = 150; wind = 1; } });
    /** The swarm: small wasps close round her; blown, each is carried off the way it faces. */
    const drawSwarm = () => {
        const k = blown ? (150 - blown) / 150 : 0;
        for (let i = 0; i < SWARM; i++) {
            const u = 1 - 2 * (i + 0.5) / SWARM, r = Math.sqrt(1 - u * u), b = i * 2.4 + t * 0.03 * (i % 2 ? 1 : 1.4), R = 84 + 7 * Math.sin(t * 0.09 + i) + k * k * 620;
            swarm.setMatrixAt(i, _m.makeRotationY(b + Math.PI / 2).scale(_from.setScalar(0.68)).setPosition(group.position.x + Math.sin(b) * r * R + k * 120, group.position.y + u * R * 0.8 + k * 90, group.position.z + Math.cos(b) * r * R));
        }
        swarm.instanceMatrix.needsUpdate = true;
    };
    const fight = phases(() => unit.hp, [
        { note: () => tr`Her guards catch every shot meant for the queen. Shoot the guards down first (${alive(guards)} left).`, aim: () => { const c = nearest(guards); return c ? _v.copy(c.at) : her(); }, done: () => !alive(guards),
            step(dt) { fly(dt, { pace: 0.75, turn: 0.0038 }); sting(dt, 3, between(140)); } },
        { title: 'Her guards are down!', sub: 'Her guards are gone. Now shoot at the queen herself.', floor: HIDES, aim: her, note: () => (dive > 0 ? 'DIVING — BREAK!' : 'Fly after the queen and aim a little ahead of her, so that your shots meet her on the way.'),
            step(dt) { fly(dt, { pace: 0.9, turn: 0.0045, dives: 470 }); call(dt, 660); sting(dt, 3, between(115)); } },
        { title: 'A swarm covers her!', sub: 'The queen hides behind a swarm. Fly to the merry-go-round and spin it up: its wind will blow the wasps apart.', note: () => (blown ? 'The wind takes the swarm…' : 'The swarm keeps the queen safe. Fly to the merry-go-round and set it spinning, so that the wind blows the wasps away.'),
            aim: () => (blown ? her() : roof.at), trigger: () => (blown ? null : roof), done: () => blown === 1,
            enter() { dive = 0; const one = swarmWasp(); swarm = new THREE.InstancedMesh(one.geometry, one.material, SWARM); swarm.frustumCulled = false; scene.add(swarm); drawSwarm(); roof.arm(); },
            step(dt) {
                roof.step(dt); fly(dt, { pace: 0.6, turn: 0.003 }); sting(dt, 3, between(130));
                if (blown) { blown = Math.max(1, blown - dt); if (Math.random() < 0.6) emit(PUFF, round.x + (Math.random() - 0.5) * 300, groundLevel + 150 + Math.random() * 150, round.z + (Math.random() - 0.5) * 300, { vx: (group.position.x - round.x) * 0.4, vz: (group.position.z - round.z) * 0.4, vy: 10, life: 1.2, s0: 4, s1: 16, a: 0.25 }); }
                drawSwarm();
                if (blown === 1) { scene.remove(swarm); swarm.dispose(); }
            } },
        { title: 'Blown away!', sub: 'The wind has dazed the queen. Shoot at her now, before she comes to.', floor: 0, aim: her, note: () => (dazed > 0 ? 'DAZED — FIRE!' : dive > 0 ? 'DIVING — BREAK!' : 'The queen is furious and almost beaten. Keep shooting at her until she falls.'),
            enter() { dazed = 300; diveIn = 420; barbs.rest(); },
            step(dt) {
                if (dazed > 0) { dazed -= dt; group.rotation.z = Math.sin(t * 0.11) * 0.35; group.position.y += (home.y - 30 - group.position.y) * 0.01 * dt; if (dazed <= 0) { group.rotation.z = 0; playBossRoar(); } return; }
                fly(dt, { pace: 1, turn: 0.006, dives: 330 }); call(dt, 520); sting(dt, 5, between(80));
            } },
    ]);
    const unit = makeUnit({ group, name: 'Wasp queen', hp: HP, color: '#ff8a1e', xp: 400, boss: true, radius: 80, resist: armour(() => fight, her),
        think(au, dt) {
            t += dt; flap(t * 0.7); fight.step(dt);
            if (wind > 0) { round.turned = (round.turned ?? 0) + wind * 0.11 * dt; wind = Math.max(0, wind - 0.0016 * dt); } // the merry-go-round runs down again
            for (const g of guards) g.place();
        } });
    return { unit, fight, maxHp: HP + GUARDS * GUARD, hp: () => unit.hp + sumHp(guards), angry: () => fight.index === 3, end() { roof.dispose(); } };
}

function vacuum({ path, dock, socket }) {
    const group = new THREE.Group(), CELLS = VACUUM.cells, CELL_HP = 120, CORE_HP = 340, RUNS = 160, CHARGED = 210, SIZE = 1.25;
    group.scale.setScalar(SIZE);
    group.add(vacuumBody());
    const ring = vacuumRing();
    ring.userData.noHit = true;
    const table = new THREE.Group(), hatch = new THREE.Group(); // what turns on its back: the battery sockets, the lidar, and under its lid the core
    table.position.y = 32; table.add(vacuumTable());
    const core = vacuumCore();
    core.material.emissive.set(0xff2a1a);
    hatch.add(vacuumLidar());
    table.add(core, hatch); group.add(ring, table);
    group.rotation.y = along(path, 0, group.position); shapeOf(group);
    let s = 0, t = 0, wait = 110, spin = 520, spinning = 0, stalled = 0, docked = false;
    const cells = Array.from({ length: CELLS }, (_, i) => {
        const a = i / CELLS * Math.PI * 2, mesh = vacuumCell();
        mesh.material.emissive.set(0x0e5a2a);
        return mount({ parent: table, mesh, at: [Math.sin(a) * 27, 6, Math.cos(a) * 27], ry: a, scale: SIZE, name: 'Battery', hp: CELL_HP, color: '#5dff7a', labelY: 54, radius: 22 });
    });
    const back = () => _v.copy(group.position).setY(group.position.y + 50);
    /** It drives its round and shoots; every few seconds it stops, spins up and throws what it has swept up all the way round. `mad`: 0 … 4 */
    const drive = (dt, mad) => {
        s += (spinning > 0 ? 0 : 0.22 + 0.05 * mad) * dt;
        const way = along(path, s, group.position);
        if (spinning > 0) {
            group.rotation.y += 0.16 * dt;
            if ((spinning -= dt) > 0) return;
            _from.set(group.position.x, group.position.y + 60, group.position.z);
            const at = aimPoint(_from, 0.7, 0.3), shots = 12 + 2 * mad;
            if (!state._playerDown) for (let i = 0; i < shots; i++) shoot(_from, at, { speed: 0.7, damage: 8, spread: 0.01, turn: (i + 0.5) / shots * Math.PI * 2 });
            spin = 430 - 50 * mad; wait = 70;
            return;
        }
        turnTo(group, way, 0.05 * dt);
        if ((spin -= dt) <= 0) { spinning = 70; playBossRoar(); return; }
        if ((wait -= dt) > 0) return;
        _from.set(0, 58, 78).applyQuaternion(group.quaternion).add(group.position);
        if (!sees(_from, 560)) { wait = 15; return; }
        const at = aimPoint(_from, 0.85, 0.7);
        for (let i = -1; i <= 1; i++) shoot(_from, at, { speed: 0.85, damage: 8, spread: 0.02, turn: i * 0.1 });
        wait = between(105 - 10 * mad);
    };
    const atDock = new THREE.Vector3(...dock.stop), total = () => path.lengths.reduce((x, y) => x + y, 0);
    let dockS = 0, near = Infinity;
    for (let k = 0; k < total(); k += 6) { along(path, k, _v); const d = _v.distanceToSquared(atDock); if (d < near) { near = d; dockS = k; } }
    s = dockS; group.rotation.y = along(path, s, group.position); // it wakes where it is parked
    const power = trigger({ at: new THREE.Vector3(...socket.ring), r: 44, by: 'both', label: 'Socket switch', onSet() {
        if (socket.rocker) socket.rocker.rotation.x = 0.35;
        if (dock.lamp) dock.lamp.material.emissive.set(0x000000);
        explosion(_v.set(...dock.at).setY(_v.y + 30), 0.8); sparkle(back(), [0.6, 0.8, 1], 30);
    } });
    const spinNote = text => () => (spinning > 0 ? 'SPINNING UP — KEEP AWAY!' : typeof text === 'function' ? text() : text);
    const fight = phases(() => unit.hp, [
        { note: spinNote(() => tr`A shield protects the vacuum. Shoot at the batteries on its back until they fall off (${alive(cells)} left).`), aim: () => { const c = nearest(cells); return c ? _v.copy(c.at).setY(c.at.y + 25) : back(); }, done: () => !alive(cells),
            step(dt) { drive(dt, CELLS - alive(cells)); } }, // it gets worse with every battery it loses
        { title: 'Shield down!', sub: 'The shield is down and its core is open. Shoot at the core now.', floor: RUNS, aim: back, note: spinNote('SHIELD DOWN — FIRE!'), step(dt) { drive(dt, 3); } },
        { title: 'It runs for its dock!', sub: 'The vacuum is driving to its dock to recharge. Fly to the wall socket and switch it off before it is full.', note: () => (docked ? 'The vacuum is charging! Fly to the wall socket and switch it off.' : 'The vacuum is on its way to its dock. Fly to the wall socket and switch it off before it charges.'), aim: () => power.at, trigger: () => power, done: () => power.sets > 0,
            enter() { spinning = 0; power.arm(); if (dock.lamp) dock.lamp.material.emissive.set(0x35ff6a); },
            step(dt) {
                power.step(dt);
                const T = total(), gap = ((dockS - s) % T + T) % T, back2 = T - gap;
                if (!docked) { const go = Math.min(gap, back2, 1.1 * dt); s += gap < back2 ? go : -go; const way = along(path, s, group.position); turnTo(group, gap < back2 ? way : way + Math.PI, 0.09 * dt); docked = Math.min(gap, back2) < 2; return; }
                turnTo(group, dock.ry, 0.06 * dt);
                unit.hp = Math.min(CHARGED, unit.hp + 0.12 * dt);
                if (Math.random() < 0.12) sparkle(_v.set(...dock.at).setY(_v.y + 26), [0.5, 1, 0.6], 2);
            } },
        { title: 'Power cut!', sub: 'Without power it has stopped. Shoot at it now, while it stands still.', floor: 0, aim: back, note: spinNote(() => (stalled > 0 ? 'STALLED — FIRE!' : 'The vacuum is running on its last charge. Keep shooting at it until it breaks down.')),
            enter() { stalled = 420; spin = 160; wait = 60; },
            step(dt) { if (stalled > 0) { stalled -= dt; group.rotation.z = Math.sin(t * 0.9) * 0.012; if (stalled <= 0) playBossRoar(); } else drive(dt, 4); } },
    ]);
    const unit = makeUnit({ group, name: 'Robot vacuum', hp: CORE_HP, color: '#ff5a5a', xp: 400, boss: true, radius: 80, resist: armour(() => fight, () => _v.copy(group.position).setY(group.position.y + 44)),
        think(au, dt) {
            t += dt; fight.step(dt);
            const shut = fight.index === 0 || fight.index === 2, still = stalled > 0;
            table.rotation.y += (still ? 0 : shut ? 0.012 : 0.05) * dt;
            hatch.position.y = Math.max(0, Math.min(26, hatch.position.y + (shut ? -0.5 : 0.5) * dt)); hatch.rotation.z = hatch.position.y * 0.03;
            ring.material.emissive.set(shut ? 0x2f8cff : 0xff2a2a).multiplyScalar(still ? (Math.random() < 0.2 ? 0.8 : 0.05) : 0.7 + 0.3 * Math.sin(t * (shut ? 0.06 : 0.25)));
            for (const c of cells) c.seat();
        } });
    return { unit, fight, maxHp: CORE_HP + CELLS * CELL_HP, hp: () => unit.hp + sumHp(cells), angry: () => fight.index > 0 && fight.index !== 2, end() { power.dispose(); } };
}

const put = (mesh, [x, y, z], ry = 0, scale = 1) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.scale.setScalar(scale); return mesh; };
/** The bosses as they stand before their stage (waiting.js), put together as they are above. */
function stillJack() {
    const S = JACK.side;
    return new THREE.Group().add(jackBox(), put(jackLid(), [0, S, -S / 2]), put(jackCrank(), [S / 2, S / 2, 0]), ...[[0, S / 2 + 4, 0], [-S / 2 - 4, 0, -Math.PI / 2], [0, -S / 2 - 4, Math.PI]].map(([x, z, ry]) => put(jackLatch(), [x, S - 22, z], ry, 1.5)));
}
function stillDigger() {
    const boom = put(diggerBoom(), [0, 0, 0]), stick = diggerStick(), arm = new THREE.Group(), fore = put(new THREE.Group(), [0, 0, 72]);
    fore.add(stick); fore.rotation.x = 0.85; arm.add(boom, fore); arm.position.set(14, 62, 26); arm.rotation.x = -0.5;
    return new THREE.Group().add(diggerBody(), arm, ...[-1, 1].map(k => put(diggerTrack().mesh, [k * 36, 14, 0])), put(diggerEngine(), [0, 50, -37]));
}
function stillVacuum() {
    const ring = vacuumRing(), top = put(new THREE.Group(), [0, 32, 0]), group = new THREE.Group(); ring.material.emissive.set(0x0a1c33);
    top.add(vacuumTable(), vacuumCore(), vacuumLidar(), ...Array.from({ length: VACUUM.cells }, (_, i) => { const a = i / VACUUM.cells * Math.PI * 2; return put(vacuumCell(), [Math.sin(a) * 27, 6, Math.cos(a) * 27], a); }));
    group.scale.setScalar(1.25);
    return group.add(vacuumBody(), ring, top);
}

const BOSSES = {
    jack: { name: 'JACK-IN-THE-BOX', title: 'locked in, wound up', make: jack, figure: stillJack },
    digger: { name: 'TOY DIGGER', title: 'armoured all round', make: digger, figure: stillDigger },
    queen: { name: 'WASP QUEEN', title: 'and her court', make: queen },
    vacuum: { name: 'ROBOT VACUUM', title: 'shielded by its batteries', make: vacuum, figure: stillVacuum },
};
const kindOf = (boss, more = {}) => more[boss.kind] ?? BOSSES[boss.kind] ?? RIVALS[boss.kind];
export const figureOf = (boss, more) => { const { figure } = kindOf(boss, more); return figure && (() => figure(boss)); };
export function spawnBoss(boss, map, more = {}) {
    const { name, title, make } = kindOf(boss, more), made = make(boss, map), { unit, fight } = made;
    if (flight.hard) arm(boss.kind, made);
    playSiren();
    return { aim: fight?.aim, note: fight?.note, trigger: fight?.trigger ?? (() => null), end() {}, ...made, name,
        status: () => (unit.hp > 0 ? { kind: boss.kind, name, title, color: unit.blip.color, hp: Math.max(0, made.hp?.() ?? unit.hp), maxHp: made.maxHp ?? unit.maxHp, enraged: made.angry?.() ?? unit.hp < unit.maxHp / 2, phase: 'fight', position: unit.group.position, duel: duelStatus() } : null) };
}
