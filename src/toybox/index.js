/**
 * ?toybox=<place> — a Toybox mission: a small place from childhood, three tasks, one to three stars (single-player).
 *
 *   marbles → targets → boss, each against a target time (score.js); three hidden toys are worth a few points more. The
 *   mission cannot be failed: a crash costs points and a moment, and past five minutes only stars are lost.
 *
 * src/main.js imports this module only with the flag, before its own body runs, as src/debug/bedroom.js: the rules are set
 * before the world is populated, and on worldReady the islands are parked and the place is entered over them. Time is
 * counted in simulation steps (the 'step' hook), so a pause or a slow frame costs nothing.
 *
 *   places.js  the maps · scenery.js  how they look · toys.js, bosses.js  who fights · score.js  the stars · hud.js · catalog.js  the menu's
 *   side and the saved results
 */
import { _playCollectCyan, _playCollectGreen, _playKillConfirm, playRebirth } from '../audio.js';
import { TARGET_FPS } from '../config.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { hpElement } from '../ui/dom.js';
import { sparkle } from '../effects/particles.js';
import { createExplosion } from '../effects/effects.js';
import { setRemoteBossStatus } from '../entities/bosses.js';
import { airUnits, enemyBullets } from '../entities/registry.js';
import { triggerGameOver } from '../game/gameOver.js';
import { onHook } from '../game/hooks.js';
import { respawnPlayer } from '../game/respawn.js';
import { setRules } from '../game/rules.js';
import { offBackGuard, onGameOver } from '../game/session.js';
import { _gameOverPos } from '../player/camera.js';
import { plane } from '../player/plane.js';
import { hideMapPicker } from '../ui/mapPicker.js';
import { captureBaseline, enterRoom, snapshotWorld } from '../world/bedroom/index.js';
import { solidWorld } from '../world/solidWorld.js';
import { spawnBoss } from './bosses.js';
import { PLACES, placeOf, saveResult } from './catalog.js';
import { banner, clock, hideHud, pointAt, showResults, updateHud } from './hud.js';
import { MAPS } from './places.js';
import { CRASH, SOFT_CAP, TOY, score } from './score.js';
import { buildPlace, moverHit, placeMovers } from './scenery.js';
import { bob, coin, lostToy, spawnTargets } from './toys.js';

const PLACE = placeOf(new URLSearchParams(location.search).get('toybox')), MAP = MAPS[PLACE.id];
const RESPAWN_S = 1.5, GRACE_S = 2.5, END_S = 1.8;
const PICK_MARBLE = 17, PICK_TOY = 22, SPARE = 4; // so many marbles may be missed: no turning back for a single one
const GLINT = [1, 0.85, 0.4], CYAN = [0.4, 0.85, 1];

setRules({ enemies: false, roamingFighters: false, interceptors: false, ace: false, bosses: false, mission: false, respawn: true, levels: false });
captureBaseline();
hideMapPicker(); // the place is the map
// Three weapons are plenty here: no flares, no napalm (an ammo of 0 with nothing to reload)
for (const k of ['flare', 'napalm']) { state[`${k}MaxAmmo`] = 0; state[`${k}Ammo`] = 0; }

const need = MAP.marbles.length - SPARE;
const run = { task: 0, times: [0, 0, 0], crashes: 0, toys: 0, marbles: 0, t: 0, down: 0, ending: 0, done: false };
let marbles = [], toys = [], targets = [], boss = null, marbleMesh = null;
const _m = new THREE.Matrix4(), _at = new THREE.Vector3(), _color = new THREE.Color();
const seconds = () => run.times[0] + run.times[1] + run.times[2];
const result = () => score(MAP.tasks, run.times, run);

/** The plane at the start pose nearest to where it went down. */
function place(from = null) {
    let best = MAP.starts[0];
    if (from) for (const s of MAP.starts) if (from.distanceToSquared(_at.set(...s)) < from.distanceToSquared(new THREE.Vector3(...best))) best = s;
    respawnPlayer(new THREE.Vector3(...best), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), best[3]));
    state._graceTimer = GRACE_S;
    state.speed = 0.45;
}

function layOut() {
    marbles = MAP.marbles.map(at => ({ at: new THREE.Vector3(...at), taken: false }));
    marbleMesh = new THREE.InstancedMesh(MAP.coins ? coin() : new THREE.SphereGeometry(7.5, 20, 14), new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.1, emissive: MAP.coins ? 0xffa020 : 0xffffff, emissiveIntensity: MAP.coins ? 0.22 : 0.18 }), marbles.length);
    marbles.forEach((m, i) => { marbleMesh.setMatrixAt(i, _m.makeTranslation(m.at)); marbleMesh.setColorAt(i, _color.set(MAP.coins ? 0xf5b81e : [0xff5a4a, 0x4aa8ff, 0xffd23a, 0x5fe07a][i % 4])); });
    marbleMesh.frustumCulled = false; marbleMesh.castShadow = true;
    scene.add(marbleMesh);
    toys = MAP.toys.map((at, i) => { const mesh = lostToy(i); mesh.position.set(...at); scene.add(mesh); return { at: mesh.position.clone(), mesh, taken: false }; });
}

onHook('worldReady', () => {
    snapshotWorld();
    enterRoom(MAP.arena, { now: Date.now, build: buildPlace(PLACE.id, MAP), sky: MAP.sky, shadows: true });
    layOut();
    place();
    begin(0);
});

function heal(n) { state.planeHP = Math.min(state.maxHP, state.planeHP + n); hpElement.textContent = Math.max(0, state.planeHP); }

function begin(i) {
    run.task = i;
    if (i === 1) targets = spawnTargets(MAP);
    if (i === 2) { boss = spawnBoss(MAP); setRemoteBossStatus(boss.status); }
    banner(`${i + 1}. ${PLACE.steps[i]}`, i === 0 ? 'Follow the trail' : i === 1 ? `Target time ${clock(MAP.tasks[1].target)}` : boss.note());
}
function finishTask() {
    playRebirth(); heal(state.maxHP);
    if (run.task < 2) { begin(run.task + 1); return; }
    run.done = true; run.ending = END_S;
    for (const au of [...airUnits]) if (!au.proxy && au.hp > 0) { au.hp = 0; createExplosion(au.group.position, 0.6); scene.remove(au.group); airUnits.splice(airUnits.indexOf(au), 1); } // the boss's brood goes too
    for (const b of enemyBullets) b.life = 0;
    for (let k = 0; k < 5; k++) createExplosion(_at.copy(boss.unit.group.position).add(new THREE.Vector3((Math.random() - 0.5) * 90, 20 + Math.random() * 90, (Math.random() - 0.5) * 90)), 1.4);
    pointAt(null);
    banner(`${PLACE.name}: done!`, clock(seconds()));
}

function pickUp() {
    for (let i = 0; i < marbles.length; i++) {
        const m = marbles[i];
        if (m.taken || m.at.distanceToSquared(plane.position) > PICK_MARBLE ** 2) continue;
        m.taken = true; run.marbles++; run.last = i;
        marbleMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); marbleMesh.instanceMatrix.needsUpdate = true;
        sparkle(m.at, GLINT); _playCollectGreen(); heal(5); // later on, a marble left behind is a repair
    }
    for (const t of toys) {
        if (t.taken || t.at.distanceToSquared(plane.position) > PICK_TOY ** 2) continue;
        t.taken = true; run.toys++; scene.remove(t.mesh); t.mesh.material.dispose();
        sparkle(t.at, CYAN, 20); _playCollectCyan(); _playKillConfirm();
        banner(`Hidden toy ${run.toys}/${toys.length}`, `+${TOY} points`);
    }
}

onHook('step', dt => {
    const s = dt / TARGET_FPS;
    run.t += s;
    placeMovers(MAP, run.t);
    const solids = solidWorld()?.solids;
    for (const b of enemyBullets) if (solids && solids.hit(b.position.x, b.position.y, b.position.z, 0.5, 0) !== 0) b.life = 0; // furniture stops their shots as it does the player's
    if (run.done) { if (run.ending > 0 && (run.ending -= s) <= 0) end(); return; }
    run.times[run.task] += s;
    if (state._playerDown) { if ((run.down -= s) <= 0) place(_gameOverPos); return; }
    if (state._graceTimer <= 0 && moverHit(MAP, run.t, plane.position, 4)) { triggerGameOver(); return; } // (RULES.respawn: a wreck, not the end)
    pickUp();
    if (run.task === 0 ? run.marbles >= need : run.task === 1 ? targets.every(u => u.hp <= 0) : boss.unit.hp <= 0) finishTask();
});
onHook('playerDown', () => { if (run.done) return; run.crashes++; run.down = RESPAWN_S; });

/** What to go for now: the next marble of the trail, the nearest target, the boss. */
function goal() {
    if (run.task === 0) return (marbles.find((m, i) => !m.taken && i > (run.last ?? -1)) ?? marbles.find(m => !m.taken))?.at ?? null;
    if (run.task === 2) return boss.aim();
    let best = null, bestSq = Infinity;
    for (const u of targets) { const d = u.group.position.distanceToSquared(plane.position); if (u.hp > 0 && d < bestSq) { bestSq = d; best = u; } }
    return best ? _at.copy(best.group.position).setY(best.group.position.y + (MAP.targets.kind === 'soldier' || MAP.targets.kind === 'truck' ? 30 : 0)) : null;
}
/** Coins spin, all alike. */
function spinCoins() {
    marbles.forEach((m, i) => { if (!m.taken) marbleMesh.setMatrixAt(i, _m.makeRotationY(run.t * 2.4 + i * 0.4).setPosition(m.at)); });
    marbleMesh.instanceMatrix.needsUpdate = true;
}
onHook('frame', () => {
    if (!marbleMesh) return;
    if (MAP.coins) spinCoins();
    toys.forEach((t, i) => { if (!t.taken) bob(t.mesh, t.at.y, run.t + i); });
    if (run.done || state.isGameOver) return;
    const task = MAP.tasks[run.task], total = seconds();
    updateHud({
        stars: result().stars, seconds: total, overtime: total > SOFT_CAP, title: PLACE.steps[run.task], toys: run.toys,
        count: run.task === 0 ? `${run.marbles}/${need}` : run.task === 1 ? `${targets.filter(u => u.hp <= 0).length}/${targets.length}` : '',
        note: run.task === 2 ? boss.note() : '', left: 1 - run.times[run.task] / task.target,
    });
    pointAt(state._playerDown ? null : goal());
});

/** The mission is over: the results, over the place the plane hangs in. */
function end() {
    const r = result(), i = PLACES.indexOf(PLACE), next = PLACES[i + 1] ?? null;
    const { record } = saveResult(PLACE.id, { ...r, toys: run.toys });
    _gameOverPos.copy(plane.position); state._goOrbitYaw = plane.rotation.y + Math.PI; state._goOrbitPitch = 0.3;
    state.isGameOver = true; state.speed = 0;
    hideHud(); setRemoteBossStatus(() => null);
    onGameOver();
    const rows = MAP.tasks.map((t, k) => [PLACE.steps[k], `${clock(run.times[k])} / target ${clock(t.target)}`, `${r.parts[k]} / ${t.points}`]);
    rows.push(['Hidden toys', `${run.toys} / ${toys.length}`, `+${run.toys * TOY}`], ['Crashes', String(run.crashes), run.crashes ? `−${run.crashes * CRASH}` : '0']);
    showResults({ place: PLACE.name, ...r, rows, record, next: next && { name: next.name, go() {
        const u = new URL(location.href);
        u.searchParams.set('toybox', next.id); u.searchParams.delete('seed'); u.searchParams.set('autostart', '');
        offBackGuard(() => location.replace(u.href));
    } } });
}

/** For tests/toybox-browser.mjs. */
export const _toyboxDebug = { run, map: MAP, place: PLACE, marbles: () => marbles, toys: () => toys, targets: () => targets, boss: () => boss, goal, result };
