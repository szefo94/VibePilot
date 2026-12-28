/**
 * Mr Pleco, the caretaker of the aquarium: an armoured catfish with a cap, a lamp and a bunch of keys. He eats algae, so he sees to it
 * that there are plenty; he calls it cleaning.
 *
 *   spawnPleco(tank)   { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        glass    he sticks to the pane, and what hits his back rings off. A PING near him, and the fish tickle him off it
 *        lamp     under the lamp algae grow on him and swallow every shot. The ring on the cord puts it out: they fall off, and it is
 *                 evening in the tank, until he has swum to the cord and pulled it himself
 *        filter   he is furious and comes after the submarine. Lead him past the filter, which runs on MAX: he gets stuck in it
 * In the end the filter has him, and he has a job: where else is there so much to eat?
 */
import { playBeamHum, playBossRoar, playFanfare, playGlass, playNote, playScreech, playWaterJet, _playToyGun } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { damagePlayer } from '../../combat/collision.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { GLOW, RING, emit, sparkle } from '../../effects/particles.js';
import { clearWreck } from '../../entities/airUnits.js';
import { sonar } from '../../player/vehicles/sub.js';
import { plane } from '../../player/plane.js';
import { vehicle } from '../../player/vehicle.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { makeUnit, sees } from '../toys.js';
import { trigger } from '../triggers.js';
import { AQUA } from './aquariumMap.js';
import * as M from './aquariumModels.js';
import { face, gills, seat, spitWeed } from './aquariumPlay.js';
import { V, burst, clamp01, ease, near, rnd } from './spaceKit.js';
import { WATER, bubbles, dress } from './waterKit.js';

const F = groundLevel, HP = 2000, FLOORS = [1380, 700, 0], HEARS = 330;
const TICKLED = 6, DARK = 13, STUCK = 7, CATCH = 118; // seconds he laughs, the lamp stays out, he is stuck; how near the filter gets him
const LEAF = [0.45, 0.72, 0.25], WARM = [1, 0.8, 0.45], ANGRY = [1, 0.35, 0.2], PANES = [[130, 320], [-90, 370], [340, 290], [520, 350], [-40, 250]];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export function spawnPleco(tank) {
    const me = M.pleco(), { group, fur, lamp } = me; dress(group); shapeOf(group); group.position.copy(tank.idle.group.position); group.quaternion.copy(tank.idle.group.quaternion); tank.idle.leave();
    let t = 0, laugh = 0, spot = 0, wait = 3, wind = 0, green = 0, out = 0, stuck = 0, immune = 0, lunge = 0, dash = 0, hurry = false, told = 0, tired = 0, bites = 0, heat = 0; const v = new THREE.Vector3(), at = new THREE.Vector3(group.position.x, group.position.y - F, 0), goal = new THREE.Vector3(), dir = new THREE.Vector3();
    const open = () => (fight.index === 0 ? laugh > 0 : fight.index === 1 ? !tank.lit && green < 0.35 : stuck > 0), cord = V(AQUA.cord);
    const pull = trigger({ at: cord.clone(), r: 44, by: 'both', label: 'lamp', onSet() { douse(); } });
    function douse() { tank.lamp(false); out = DARK; hurry = false; tank.tug = -34; burst(group.position, 30, { color: LEAF, v: 90, s1: 22 }); banner('Lamp off!', 'No light, no algae: his green coat falls off. FIRE!'); playGlass(0.4); }
    const unit = makeUnit({ group, name: 'Mr Pleco', hp: HP, color: '#a8c84a', xp: 400, boss: true, radius: 90, resist: n => { const got = fight.take(n); if (!(got > 0)) { ring(); if (++told === 14) banner(...HINTS[fight.index]); } return got; }, think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; immune = Math.max(0, immune - s);
        if (i === 0) glass(s, dt); else if (i === 1) shade(s, dt); else chase(s, dt);
        fur.visible = green > 0.03; fur.scale.setScalar(0.86 + 0.16 * green); fur.material.transparent = green < 0.98; fur.material.opacity = clamp01(green * 1.4); tank.tug = near(tank.tug ?? 0, 0, 40 * s);
        _w.set(...M.PLECO.lamp).applyMatrix4(group.matrixWorld); heat = near(heat, i === 2 && !stuck ? 1 : 0, s); emit(GLOW, _w.x, _w.y, _w.z, { life: 0.06, s0: 44, s1: 96, color: heat > 0.5 ? ANGRY : WARM, glow: 1, a: 0.6 }); WATER.lamp(0, _w.addScaledVector(_e.subVectors(_w, group.position).normalize(), 40), tank.lit ? 0.4 : 0.8, heat > 0.5 ? ANGRY : WARM); lamp.material.emissive.setHex(heat > 0.5 ? 0xff3010 : 0xffc040);
        if (wind > 0) { wind -= s; gills(group, clamp01(1 - wind / 0.9)); if (wind <= 0) spitWeed(group, i === 1 ? 5 : 4); }
        else if (!open() && !lunge && (i < 2 || group.position.distanceTo(plane.position) > 190) && (wait -= s) <= 0) { if (sees(group.position, 620)) { wind = 0.9; wait = 3.6; } else wait = 0.4; }
    } });
    let clank = 0; const ring = () => { if (t - clank < 0.14) return; clank = t; sparkle(group.position, fight.index === 1 ? LEAF : [0.85, 0.85, 0.95], 4); if (fight.index !== 1) playGlass(0.12); };
    const HINTS = [['It rings off his back', 'He is ticklish, though: PING near him'], ['His green coat swallows it', 'It grows in the light: the red ring on the cord puts the lamp out'], ['He does not even feel it', 'Lead him past the filter']];
    /** Turn to where `d` points, belly down. */
    const face3 = (d, k) => { _m.lookAt(_w.copy(d).normalize(), _e.set(0, 0, 0), UP); _q.setFromRotationMatrix(_m); group.quaternion.slerp(_q, k); };
    const swim = (to, speed, dt, turn = 0.05) => { _v.subVectors(to, group.position); const d = _v.length(); _v.multiplyScalar(Math.min(speed, d * 0.03) / Math.max(1, d)); v.lerp(_v, 1 - Math.pow(0.95, dt)); group.position.addScaledVector(v, dt); hold(); if (v.length() > 0.12) face3(dir.copy(v).setY(v.y * 0.5), 1 - Math.pow(1 - turn, dt)); return d; };
    const hold = () => { const p = group.position; p.x = Math.max(-AQUA.x + 110, Math.min(AQUA.x - 110, p.x)); p.z = Math.max(-AQUA.z + 40, Math.min(AQUA.z - 80, p.z)); p.y = Math.max(F + 70, Math.min(F + AQUA.water - 60, p.y)); };

    // --- On the glass
    function glass(s, dt) {
        const [x, y] = PANES[spot]; if (laugh > 0) {
            laugh -= s; const k = clamp01(Math.min((TICKLED - laugh) / 0.6, laugh / 0.8)); at.x += Math.sin(t * 1.3) * 0.3 * dt; seat(group, at.x, at.y + 14 * k, 0.2 + 0.5 * Math.sin(t * 2.1) * k, 34 + 74 * ease(k)); group.rotateX(0.35 * k * Math.sin(t * 5)); group.rotateZ(0.5 * k * Math.sin(t * 7)); face(me, t, s, { giggle: k }); if (Math.random() < 12 * s) bubbles(group.position, 2, { spread: 50, size: 3.4, up: 60 }); if (t % 0.9 < s) playNote(74 + Math.floor(rnd(0, 4)) * 2, 0.35);
            tank.tickle(group.position); if (laugh <= 0) { tank.tickle(0); immune = 2.2; spot = (spot + 1) % PANES.length; wait = 1.4; playScreech('squid'); banner('Schlupp! He has hold again', 'Use the sonar with [bomb], and they will come back.'); } return;
        }
        const d = Math.hypot(x - at.x, y - at.y), k = Math.min(1, 1.3 * dt / Math.max(1, d)); at.x += (x - at.x) * k; at.y += (y - at.y) * k; const way = d > 20 ? Math.atan2(x - at.x, y - at.y) : 0.25 * Math.sin(t * 0.7); seat(group, at.x + (d > 20 ? 0 : Math.sin(t * 0.6) * 20), at.y, d > 20 ? clampTurn(way) : way); face(me, t, s, { suck: 1 });
        if (!immune && sonar.passes(group.position)) { if (sonar.r < HEARS) { laugh = TICKLED; wind = 0; tank.cat(TICKLED); playBossRoar(); burst(group.position, 22, { color: [0.82, 0.97, 1], v: 120 }); banner('They tickle him!', 'He lets go of the glass: FIRE!'); } else banner('Too far away', 'The fish cannot hear you from there. Swim up to him and use the sonar with [bomb].'); }
    }
    const clampTurn = a => Math.max(-0.9, Math.min(0.9, a));

    // --- Under the lamp
    function shade(s, dt) {
        if (out > 0) out -= s; if (!tank.lit && out < 3.2) hurry = true;
        green = near(green, tank.lit ? 1 : 0, (tank.lit ? 0.45 : 1.6) * s); if (!tank.lit && green > 0.05) burst(_w.copy(group.position).add(_e.set(rnd(-60, 60), 0, rnd(-60, 60))), 2, { color: LEAF, v: 30, up: -40, s1: 12 });
        if (hurry) { const d = swim(goal.copy(cord).setY(cord.y - 20), 2.1, dt, 0.09); face(me, t, s, { swim: 1, mad: 1 }); if (d < 70) { tank.tug = -34; tank.lamp(true); hurry = false; out = 0; lunge = 0; tired = 1.4; banner('He has switched it on again', 'And the green grows back'); } return; }
        // He circles beneath the ring, and goes for whoever comes near it: mouth open first, then the lunge
        tired = Math.max(0, tired - s); const p = plane.position, d = group.position.distanceTo(p);
        if (dash > 0) { dash -= s; group.position.addScaledVector(dir, 3.1 * dt); hold(); bump(d, 14); face(me, t, s, { swim: 1, mad: 1 }); if (dash <= 0) { tired = 3; v.copy(dir); } return; }
        if (lunge > 0) { lunge -= s; dir.subVectors(p, group.position).normalize(); face3(dir, 1 - Math.pow(0.88, dt)); face(me, t, s, { mad: 1 }); emit(RING, group.position.x, group.position.y, group.position.z, { life: 0.25, s0: 130 * clamp01(lunge), s1: 40, color: ANGRY, glow: 1, a: 0.5 }); if (lunge <= 0) { dash = 0.75; playWaterJet(0.8, 0.7); } return; }
        const a = t * 0.42, k = tank.lit ? 1 : 0.55; swim(goal.set(Math.sin(a) * 270 * k, F + (tank.lit ? 380 : 300) + 30 * Math.sin(t * 0.7), AQUA.lamp.z + Math.cos(a) * 170 * k), tank.lit ? 1.1 : 0.7, dt); face(me, t, s, { swim: 0.5 });
        if (tank.lit && !tired && !wind && !state._playerDown && d < 230 && p.distanceTo(cord) < 240) { lunge = 0.95; playScreech('squid'); }
    }
    const bump = (d, n) => { if (d > 92 || state._playerDown || immune > 0) return; damagePlayer(n, group.position); bites++; immune = 1.8; _v.subVectors(plane.position, group.position).setLength(1); if (vehicle()) vehicle().velocity.addScaledVector(_v, 3); bubbles(plane.position, 16, { spread: 12 }); _playToyGun('cork'); };

    // --- In front of the filter
    const mouth = tank.mouth, pit = tank.into, jaws = new THREE.Vector3().subVectors(mouth, pit).normalize();
    function chase(s, dt) {
        green = near(green, 0, s); const p = plane.position, d = group.position.distanceTo(p);
        if (stuck > 0) { stuck -= s; const k = clamp01(Math.min((STUCK - stuck) * 2, stuck * 1.4)); goal.copy(pit).addScaledVector(jaws, 118); group.position.lerp(goal, 1 - Math.pow(0.86, dt)); face3(jaws, 1 - Math.pow(0.86, dt)); group.rotateZ(Math.sin(t * 15) * 0.13 * k); face(me, t, s, { giggle: 0.6 }); if (Math.random() < 20 * s) bubbles(pit, 2, { spread: 40, size: 3 }); if (stuck <= 0) { immune = 4.5; v.copy(jaws).multiplyScalar(4); playWaterJet(0.8, 1); banner('Plop! He is out again', 'Lure him round once more, past the cage of the filter.'); } return; }
        if (immune > 3) { group.position.addScaledVector(v, dt); v.multiplyScalar(Math.pow(0.96, dt)); hold(); face(me, t, s, { swim: 1 }); return; }
        swim(state._playerDown ? goal.set(0, F + 300, 0) : p, 0.98, dt, 0.07); face(me, t, s, { swim: 1, mad: 1 }); bump(d, 12);
        // The stream takes hold of whatever is before the cage: him, for he is broad, and the submarine a little
        const near_ = group.position.distanceTo(mouth); if (near_ < 260 && immune <= 0) { _v.subVectors(pit, group.position).setLength(0.9 * (1 - near_ / 300) * dt); group.position.add(_v); } if (vehicle() && !state._playerDown) { _v.subVectors(pit, p); const q = _v.length(); if (q < 230 && q > 70) p.addScaledVector(_v, 0.3 * dt * (1 - q / 230) / q); }
        if (near_ < CATCH + 32 && immune <= 0) { stuck = STUCK; wind = 0; playBossRoar(); playBeamHum(2, 1); burst(group.position, 30, { color: [0.82, 0.97, 1], v: 130 }); banner('He is stuck!', 'The filter has him by the tail: FIRE!'); }
    }

    const fight = phases(() => unit.hp, [
        { floor: FLOORS[0], open, note: () => (laugh > 0 ? 'He is laughing: FIRE!' : group.position.distanceTo(plane.position) > HEARS ? 'Mr Pleco has stuck himself to the glass, and nothing gets through his back. Swim closer, so that the fish can hear your sonar.' : 'Use the sonar ([bomb]) now. The fish will tickle him, and he will let go of the glass.'), aim: () => group.position },
        { title: 'He swims to his lamp', sub: 'In the light of the lamp a coat of algae grows on him and protects him. Pull the red ring on the cord to put the lamp out.', floor: FLOORS[1], open, enter() { laugh = 0; tank.tickle(0); told = 0; wait = 3; v.set(0, 0.4, 1); tired = 3; }, step(dt) { if (tank.lit && !pull.armed) pull.arm(); if (!tank.lit && pull.armed) pull.rest(); pull.step(dt); }, trigger: () => (pull.armed ? { at: pull.at, by: 'fly' } : null),
            note: () => (tank.lit ? 'Put the lamp out: swim through the red ring on the cord, or shoot at it.' : hurry ? 'He is swimming to the cord to switch the lamp on. Shoot at him while it is still dark.' : tr`It is dark, and his algae have fallen off. Shoot at him now (${Math.ceil(Math.max(0, out - 3.2))} s).`), aim: () => (tank.lit ? pull.at : group.position) },
        { title: 'Now he is really angry', sub: 'The filter now sucks in with full power. Let him chase you and swim past its cage, so that it catches him.', floor: FLOORS[2], open, enter() { pull.rest(); if (!tank.lit) tank.lamp(true); tank.filter(2); told = 0; lunge = dash = 0; immune = 2.5; tank.cat(4); playBossRoar(); }, trigger: () => (stuck > 0 ? null : { at: mouth, by: 'fly' }), note: () => (stuck > 0 ? 'He is stuck: FIRE!' : group.position.distanceTo(plane.position) > 330 ? 'You are too fast for him. Slow down, so that he can follow you.' : 'He is following you. Swim close past the cage of the filter, so that it sucks him in.'), aim: () => (stuck > 0 ? group.position : mouth) },
    ]);
    return { unit, fight, open, pull, gentle: true, bites: () => bites, laughs: () => laugh, stuck: () => stuck, tick(dt) { if (unit.hp > 0) fight.step(dt); },
        end() {
            pull.dispose(); tank.tickle(0); tank.lamp(true); tank.filter(1); tank.clear(1); tank.cat(5);
            // Through the hose with him, and into the canister, where all the algae of the tank end up
            const m = M.pleco(), badge = M.badge(); clearWreck(unit); dress(m.group); tank.scene.add(m.group); m.group.position.copy(group.position); m.group.quaternion.copy(group.quaternion); badge.scale.setScalar(1.5); dress(badge); badge.position.set(AQUA.filter.x - 47, F + AQUA.filter.y + 150, AQUA.filter.z - 55); badge.rotation.y = Math.PI + 0.7; badge.visible = false; tank.scene.add(badge);
            const from = group.position.clone(), home = new THREE.Vector3(AQUA.filter.x, F + AQUA.filter.y + 210, AQUA.filter.z); let k = 0; playWaterJet(1.4, 1);
            tank.after = s => {
                k += s; if (k < 1.1) { const e = ease(clamp01(k / 1.1)); m.group.position.lerpVectors(from, pit, e); m.group.scale.setScalar(1 - 0.72 * e); m.group.rotation.z += 9 * s; bubbles(m.group.position, 3, { spread: 30, size: 3 }); return; }
                if (!badge.visible) { badge.visible = true; m.group.scale.setScalar(0.4); sparkle(home, WARM, 40); playNote(72); playNote(79, 0.7); }
                const a = k * 0.5; m.group.position.set(home.x + Math.sin(a) * 24, home.y + 70 * Math.sin(k * 0.4), home.z + Math.cos(a) * 24); m.group.rotation.set(-1.45, a, 0, 'YXZ'); face(m, k, s, { suck: 1 }); if (Math.random() < 3 * s) bubbles(m.group.position, 1, { size: 2 });
            };
            banner('Mr Pleco has a new job', 'Keeper of the filter: all the algae he can eat'); playFanfare('small');
        },
        maxHp: HP, hp: () => Math.max(0, unit.hp), angry: () => fight.index === 2 };
}
