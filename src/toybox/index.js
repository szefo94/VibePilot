/**
 * ?toybox=<place> — a Toybox mission: a small place from childhood, two to four things to do, one to three stars (single-player).
 *
 *   The stages of the map run in order (stages.js, tasks.js) with a few quiet seconds between them, some of them drawn anew for every flight (draw.js), each against a target time (score.js); three hidden toys are worth a few
 *   points more. The mission cannot be failed: a crash costs points and a moment, and past five minutes only stars are lost.
 *   A stage can be, where it says so (`lose`): the screen goes dark, it costs points, and the stage is taken up again.
 *
 *   What a stage is given beside its data: { map, run, extra: the room, ride(id): into another of the stage's `rides` (null: the plane),
 *   lose(title, sub, reset): lost; reset() is called in the dark to set the stage back }. A stage with `starts` of its own, a
 *   getter, says where the player comes back to; else those of its data or the map's.
 *
 * ?from=<base> begins a place that has bases (the raid) at one of them, and everything after it follows.
 *
 * ?rest=<seconds> sets the breather between tasks (3; none on a page with a ?seed).
 *
 * ?draw=classic flies the first of every alternative and nothing extra, ?draw=<id>,<id> the ones named; a page with a ?seed is
 * classic unless ?draw says otherwise, so that it is the same every time.
 *
 * &story flies the place as a chapter of the story (story/index.js): it chooses the stages, speaks, and after the boss the mission
 * goes on (`run.after`) until a hidden way to another place is found.
 *
 * src/main.js imports this module only with the flag, before its own body runs, as src/debug/bedroom.js: the rules are set
 * before the world is populated, so the islands are never built, and on worldReady the place is put up. Time is
 * counted in simulation steps (the 'step' hook), so a pause or a slow frame costs nothing.
 *
 *   places.js  the maps, rooms.js  maps in a file of their own · scenery.js  how they look · stages.js  what there is to do
 *   toys.js, bosses.js, phases.js  who fights · waiting.js  the boss before his stage · triggers.js  what is switched on or carried · models.js  their meshes
 *   skins/  another look for the menus and the display, for a place with `skin` (catalog.js) · score.js  the stars · hud.js · catalog.js  the menu's side and the saved results
 */
import { _playCollectCyan, _playKillConfirm, playDown, playRebirth } from '../audio.js';
import { TARGET_FPS } from '../config.js';
import { withKeys } from '../controls/keyNames.js';
import { tr } from '../core/i18n.js';
import { onSettingChange } from '../core/settings.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { sparkle } from '../effects/particles.js';
import { createExplosion } from '../effects/effects.js';
import { setRemoteBossStatus } from '../entities/bosses.js';
import { airUnits, enemyBullets } from '../entities/registry.js';
import { triggerGameOver } from '../game/gameOver.js';
import { onHook, runHooks } from '../game/hooks.js';
import { respawnPlayer } from '../game/respawn.js';
import { setRules } from '../game/rules.js';
import { offBackGuard, onGameOver } from '../game/session.js';
import { _gameOverPos } from '../player/camera.js';
import { firePressed } from '../input.js';
import { ARCADE_PACE, arcade, mounted } from '../player/flightMode.js';
import { canBeHard, flight, hardMode } from '../game/hardmode.js';
import { KID, kids, roomy } from '../game/kids.js';
import { setBrief } from '../player/copilot/brief.js';
import { copilot, nextHelp } from '../player/copilot/mode.js';
import { flyCraft } from '../player/flyCraft.js';
import { plane } from '../player/plane.js';
import { board, vehicle } from '../player/vehicle.js';
import { VEHICLES } from '../player/vehicles/index.js';
import { hideMapPicker } from '../ui/mapPicker.js';
import { setRadarInk } from '../ui/minimap.js';
import { captureBaseline, enterRoom, snapshotWorld } from '../world/bedroom/index.js';
import { solidWorld } from '../world/solidWorld.js';
import { HARD_PACE, setPace } from '../sim/bossPace.js';
import { byLevel } from './briefs.js';
import { PLACES, baseOf, bestOf, keepDraw, lastDraw, placeOf, resultId, saveResult, setPlan } from './catalog.js';
import { capsOf, drawStages } from './draw.js';
import { stopped } from '../player/copilot/time.js';
import { banner, bannerAway, clock, hideHud, pointAt, showBest, showResults, updateHud } from './hud.js';
import { MAPS } from './places.js';
import { ROOMS } from './rooms.js';
import { CRASH, LOSS, TOY, score, starLostIn } from './score.js';
import { buildPlace, moverHit, placeMovers } from './scenery.js';
import { STAGES, heal } from './stages.js';
import { lostToy } from './models.js';
import { TASKS } from './tasks.js';
import { loadHints, special, standing } from './copilotHints.js';
import { bob } from './toys.js';
import { figureOf } from './bosses.js';
import { duelNow } from './hardmode.js';
import { standBy } from './waiting.js';

const PARAMS = new URLSearchParams(location.search), PLACE = placeOf(PARAMS.get('toybox'));
flight.hard = hardMode() && canBeHard(PLACE.id); // settled for this page: the draw, the times and the record hang on it, and the rooms' own files ask
const ROOM = ROOMS[PLACE.id] ? (await ROOMS[PLACE.id]()).default : { map: MAPS[PLACE.id] }, MAP = ROOM.map;
/** ?from=<base>: a mission with bases (catalog.js) begun at a later one, and flown from there to its end. The stages before it are left out; the 100 points and the time are those of the rest. */
/** Seconds of breather between one task and the next: nothing hurts and the clock stands still. A page with a ?seed (the tests' pilots) has none unless ?rest= says otherwise. */
const REST_S = Number(PARAMS.get('rest') ?? (PARAMS.has('seed') ? 0 : 3));
const BASE = baseOf(PLACE, PARAMS.get('from')), at = entry => (entry.from ?? entry.extra ?? [entry])[0].camp ?? 0, FROM = BASE ? Math.max(0, MAP.stages.findIndex(e => at(e) >= BASE)) : 0;
if (flight.hard) setPace(HARD_PACE);
const RESPAWN_S = 1.5, GRACE_S = 2.5, END_S = 1.8, LOST_S = 3.4;
const PICK_TOY = 22;
const CYAN = [0.4, 0.85, 1];

setRules({ islands: false, enemies: false, roamingFighters: false, interceptors: false, ace: false, bosses: false, mission: false, respawn: true, levels: false });
captureBaseline();
hideMapPicker(); // the place is the map
if (PLACE.skin) { const { LOOKS, wear, wearInFlight } = await import('./skins/index.js'); wear(PLACE.skin); wearInFlight(PLACE.skin); setRadarInk(LOOKS[PLACE.skin].radar); } // menus and display of its own
// Three weapons are plenty here: no flares, no napalm (an ammo of 0 with nothing to reload)
for (const k of ['flare', 'napalm']) { state[`${k}MaxAmmo`] = 0; state[`${k}Ammo`] = 0; }

const STORY = PARAMS.has('story') && !PLACE.versus ? (await import('./story/index.js')).storyOf(PLACE) : null;
const WANT = PARAMS.get('draw') ?? STORY?.draw.join() ?? (PARAMS.has('seed') ? 'classic' : null);
const DRAWN = drawStages(FROM ? { ...MAP, stages: MAP.stages.slice(FROM) } : MAP, PLACE.steps.slice(FROM), { want: WANT === null || WANT === 'classic' ? WANT : WANT.split(','), last: lastDraw(PLACE.id), hard: flight.hard }), LIST = STORY?.dress(DRAWN) ?? DRAWN;
if (FROM) LIST[0].target -= LIST[0].way ?? 0; // (the flight there from the base before is not flown)
const SHARE = LIST.reduce((n, s) => n + s.target, 0) / (FROM ? drawStages(MAP, PLACE.steps, { want: 'classic', hard: flight.hard }).reduce((n, s) => n + s.target, 0) : 1), CAPS = capsOf(LIST, FROM ? { soft: Math.round(MAP.caps.soft * SHARE), last: Math.round(MAP.caps.last * SHARE) } : MAP.caps), kinds = { ...STAGES, ...TASKS, ...ROOM.stages, ...STORY?.stages };
setPlan(LIST.map(s => s.step));
const RIDES = Object.fromEntries(await Promise.all([...new Set([MAP, ...LIST].flatMap(m => [m.vehicle, ...m.rides ?? []]).filter(Boolean))].map(async id => [id, (await VEHICLES[id]()).default])));

if (copilot()) await loadHints(PLACE.id);
onSettingChange(() => { if (copilot()) loadHints(PLACE.id); });
const run = { list: LIST, caps: CAPS, task: 0, times: LIST.map(() => 0), quick: LIST.map(() => 0), quickRate: 0, crashes: 0, losses: 0, lost: null, toys: 0, t: 0, down: 0, ending: 0, done: false, rest: 0, after: null, room: {} };
let arrival = null, fireHeld = true; // out of a hidden way, before anything begins (the story) · only a new press of fire skips that
let toys = [], stage = null, starsAt = null, waiting = null; // waiting: the boss, before his stage (waiting.js)
const over = []; // the stages that are done: some leave things behind
const _at = new THREE.Vector3();
const seconds = () => run.times.reduce((a, b) => a + b, 0);
const result = () => score(LIST, run.times, run);

/** The plane at the start pose nearest to where it went down, but not in the arms of a boss. */
function place(from = null) {
    const boss = stage?.boss?.unit, poses = stage?.starts ?? LIST[run.task].starts ?? MAP.starts, free = poses.filter(([x, , z]) => !(boss?.hp > 0) || Math.hypot(x - boss.group.position.x, z - boss.group.position.z) > 300), starts = free.length ? free : poses;
    let best = starts[0];
    if (from) for (const s of starts) if (from.distanceToSquared(_at.set(...s)) < from.distanceToSquared(new THREE.Vector3(...best))) best = s;
    respawnPlayer(new THREE.Vector3(...best), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), best[3]));
    state._graceTimer = GRACE_S;
    if (!vehicle()) state.speed = 0.45;
}

onHook('worldReady', () => {
    snapshotWorld();
    enterRoom(MAP.arena, { now: Date.now, build: ROOM.build ? arena => ROOM.build(arena, MAP) : buildPlace(PLACE.id, MAP), sky: MAP.sky, shadows: true });
    STORY?.furnish();
    toys = MAP.toys.map((at, i) => { const mesh = lostToy(i); mesh.position.set(...at); scene.add(mesh); return { at: mesh.position.clone(), mesh, taken: false }; });
    if (ROOM.craft) { const own = ROOM.craft(); flyCraft(own); if (own.cry) state.flareMaxAmmo = state.flareAmmo = own.cry.max; } // not the jet, but something that belongs here
    const last = LIST.at(-1).boss, figure = last?.wait && figureOf(last, ROOM.bosses);
    if (figure) waiting = standBy(figure, last.wait);
    showBest(bestOf(resultId(PLACE, BASE, flight.hard)));
    begin(0);
    place();
    arrival = STORY?.arrives([...plane.position.toArray(), (stage.starts ?? LIST[0].starts ?? MAP.starts)[0][3]]) ?? null;
});

const curtain = Object.assign(document.createElement('div'), { id: 'toybox-fade' });
document.body.appendChild(curtain);
/** Into another craft (player/vehicle.js; null: the plane), at the nearest of the stage's own starts, behind a short curtain. */
function change(ride) {
    if (ride === vehicle()) return;
    const from = plane.position.clone(), first = run.t === 0;
    board(ride);
    if (first) return;
    place(from);
    curtain.animate([{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], 900);
}
const dark = Object.assign(document.createElement('div'), { id: 'toybox-lost', hidden: true });
document.body.appendChild(dark);
function lose(title, sub, reset) {
    if (run.lost || run.done) return;
    run.losses++; run.lost = { t: LOST_S, reset }; playDown(); pointAt(null); banner('');
    dark.replaceChildren(...[title, sub, 'Once more from here'].map((line, i) => Object.assign(document.createElement('div'), { className: ['tb-big', 'tb-sub', 'tb-again'][i], textContent: withKeys(tr(line)) }))); dark.hidden = false;
}
/** In the dark after a stage was lost: nothing goes on until it has been set back. */
function stepLost(s) {
    if ((run.lost.t -= s) > 0) return;
    const { reset } = run.lost; run.lost = null; dark.hidden = true; for (const b of enemyBullets) b.life = 0;
    reset(); heal(state.maxHP); place();
}
/** The boss goes from where he has stood to where he begins, and only then does his stage. */
function comes(i) {
    const { group } = waiting, wait = { step(dt, s) { if (waiting.enter(s)) begin(i, true); }, done: () => false, goal: () => group.position };
    run.task = i; starsAt = null; stage = wait;
    banner(tr`${i + 1}. ${LIST[i].step}`, LIST[i].why ?? '');
}
/** `there`: whoever fights in it is in his place already. */
function begin(i, there = false) {
    if (LIST[i].boss && waiting) { if (waiting.travels && !there) { comes(i); return; } waiting.leave(); waiting = null; }
    run.task = i; run.rest = 0; starsAt = null; stage = null;
    change(RIDES[LIST[i].vehicle === undefined ? MAP.vehicle : LIST[i].vehicle] ?? null);
    stage = kinds[LIST[i].kind](LIST[i], { map: MAP, run, extra: ROOM, ride: id => change(RIDES[id] ?? null), lose });
    setRemoteBossStatus(() => stage.boss?.status() ?? null); // (some come later in their stage)
    banner(tr`${i + 1}. ${LIST[i].step}`, LIST[i].why ?? '');
    STORY?.begins(i);
}
function finishTask(skipped = false) {
    playRebirth(); heal(state.maxHP);
    stage.end?.(); over.push(stage);
    if (run.task < LIST.length - 1) { if (skipped || !(REST_S > 0)) begin(run.task + 1, skipped); else rest(); return; }
    run.done = true; run.ending = END_S; STORY?.ends();
    for (const au of [...airUnits]) if (!au.proxy && au.hp > 0) { au.hp = 0; createExplosion(au.group.position, 0.6); scene.remove(au.group); airUnits.splice(airUnits.indexOf(au), 1); } // the boss's brood goes too
    for (const b of enemyBullets) b.life = 0;
    if (stage.boss && !stage.boss.gentle) for (let k = 0; k < 5; k++) createExplosion(_at.copy(stage.boss.unit.group.position).add(new THREE.Vector3((Math.random() - 0.5) * 90, 20 + Math.random() * 90, (Math.random() - 0.5) * 90)), 1.4);
    pointAt(null);
    banner(tr`${PLACE.name}: done!`, clock(seconds()));
}

/** Between two tasks: a few quiet seconds to look round, and word of what is next. */
function rest() {
    run.rest = REST_S;
    stage = { step() {}, done: () => false, goal: () => null, count: () => '✓' };
    for (const b of enemyBullets) b.life = 0;
    state._graceTimer = Math.max(state._graceTimer, REST_S);
    banner(tr`Task ${run.task + 1} done!`, tr`Next: ${tr(LIST[run.task + 1].step)}`);
}
/** One step of it: the player flies on, and what is left of the tasks before goes on lying about. */
function breathe(dt, s) {
    ROOM.step?.(dt, s, run);
    if (!fly(s)) return;
    for (const o of over) o.linger?.(dt, s);
    if ((run.rest -= s) <= 0) begin(run.task + 1);
}

function pickUp() {
    for (const t of toys) {
        if (t.taken || t.at.distanceToSquared(plane.position) > (PICK_TOY * roomy()) ** 2) continue;
        t.taken = true; run.toys++; scene.remove(t.mesh); t.mesh.material.dispose();
        sparkle(t.at, CYAN, 20); _playCollectCyan(); _playKillConfirm();
        banner(tr`Hidden toy ${run.toys}/${toys.length}`, tr`+${TOY} points`);
    }
}

/** The player in the place: back after a crash, hit by what swings there, taking the hidden toys along. → is the step to go on? */
function fly(s) {
    if (state._playerDown) { if ((run.down -= s) <= 0) place(_gameOverPos); return true; }
    if (state._graceTimer <= 0 && (moverHit(MAP, run.t, plane.position, 4) || ROOM.downs?.(plane.position, 4, run))) { triggerGameOver(); return false; } // (RULES.respawn: a wreck, not the end)
    pickUp(); return true;
}
/** The story, after the boss: the clock stands still, and the place is open to look for the way out of it. */
function search(dt, s) {
    if (state.isGameOver) return;
    ROOM.step?.(dt, s, run);
    if (!fly(s)) return;
    for (const o of over) o.linger?.(dt, s);
    const to = run.after.step(dt, s); if (to) end(to);
}

onHook('step', dt => {
    if (!stage) return; // the place is not entered yet
    const s = dt / TARGET_FPS;
    if (arrival) { const down = firePressed(); if (down && !fireHeld) arrival.skip(); fireHeld = down; ROOM.step?.(dt, s, run); if (arrival.step(s)) return; arrival = null; place(); }
    if (!run.t && WANT === null) keepDraw(PLACE.id, LIST.map(t => t.id).filter(Boolean)); // it is flown, not only looked at from the menu
    run.t += s;
    placeMovers(MAP, run.t);
    const solids = solidWorld()?.solids;
    for (const b of enemyBullets) if (solids && solids.hit(b.position.x, b.position.y, b.position.z, 0.5, 0) !== 0) b.life = 0; // furniture stops their shots as it does the player's
    STORY?.step(s);
    if (run.after) { search(dt, s); return; }
    if (run.done) { if (run.ending > 0 && (run.ending -= s) <= 0 && !(run.after = STORY?.search())) end(); return; }
    if (run.lost) { state._graceTimer = GRACE_S; stepLost(s); return; }
    if (run.rest > 0) { breathe(dt, s); return; }
    run.times[run.task] += s;
    run.quickRate = arcade() && !mounted() && !copilot() && !vehicle() ? 1 / ARCADE_PACE - 1 : 0; if (kids()) run.quickRate -= KID.grace; run.quick[run.task] += s * run.quickRate; // score.js
    ROOM.step?.(dt, s, run);
    if (!fly(s)) return;
    for (const o of over) o.linger?.(dt, s);
    stage.step(dt, s);
    if (stage.done()) finishTask();
});
/** What the co-pilot is to do (player/copilot/brief.js). */
setBrief(() => {
    if (run.after && !state.isGameOver) return { key: 'after', title: run.after.title, why: run.after.clue, goal: run.after.goal(), fight: false, units: [], up: 0, boss: null, aimed: false, hazards: standing(MAP, run), special: null }; // the story's hidden way
    if (!stage || run.done || run.lost || run.rest > 0) return null;
    const now = LIST[run.task], fight = stage.boss?.fight, phase = fight?.now, goal = stage.goal();
    const b = { key: `${run.task}.${fight?.index ?? 0}`, title: phase?.title ?? now.step, why: phase?.title ? phase.sub ?? '' : now.why ?? '', goal, fight: stage.fight?.() ?? false,
        units: stage.units?.() ?? (stage.boss ? [stage.boss.unit] : []), up: stage.up ?? 0, boss: stage.boss?.unit ?? null, aimed: !!stage.aimed?.(), hazards: standing(MAP, run), special: null };
    b.special = special({ b, stage, run, map: MAP, kind: now.kind }); return b;
});
onHook('playerDown', () => { if (run.lost || (run.done && !run.after)) return; if (!run.done) run.crashes++; run.down = RESPAWN_S; });

/** The HUD's clock against the stars, worked out four times a second: how many are in reach, how long they stay so if nothing else goes wrong. */
function outlook() {
    if (!starsAt || run.t - starsAt.t > 0.25 || starsAt.crashes !== run.crashes || starsAt.losses !== run.losses || starsAt.toys !== run.toys || starsAt.rate !== run.quickRate) {
        const left = starLostIn(LIST, run.times, run.task, run);
        starsAt = { t: run.t, rate: run.quickRate, crashes: run.crashes, losses: run.losses, toys: run.toys, stars: result().stars, left, share: left === null ? 1 : left / (left + run.times[run.task]) };
    }
    return starsAt;
}
/** Whose position the goal may be: the cone stands over such a one's head. */
const targets = () => [...stage.units?.() ?? [], ...stage.boss?.unit ? [stage.boss.unit] : [], ...waiting ? [waiting] : []];
onHook('frame', () => {
    if (!stage) return;
    if (stopped()) bannerAway(); // the card says it, and longer
    toys.forEach((t, i) => { if (!t.taken) bob(t.mesh, t.at.y, run.t + i); });
    if (state.isGameOver || (run.done && !run.after)) return;
    if (run.after) { const { stars } = outlook(), { after } = run; updateHud({ stars, left: null, share: 1, seconds: seconds(), overtime: false, title: after.title, toys: run.toys, count: after.count(), note: after.note() }); pointAt(state._playerDown ? null : after.goal()); return; }
    const total = seconds(), { stars, left, share } = outlook();
    updateHud({ stars, left, share, seconds: total, overtime: total > CAPS.soft, title: `${run.task + 1}/${LIST.length} ${tr(LIST[run.task].step)}`, toys: run.toys, count: stage.count?.() ?? '', note: stage.note?.() ?? '' });
    pointAt(state._playerDown || run.lost || stage.quiet?.() ? null : stage.goal(), '', targets());
});

onHook('feedback', facts => {
    const now = LIST[run.task], boss = stage?.boss?.unit, ids = LIST.map(s => s.id).filter(Boolean);
    facts.place = `${PLACE.name} (toybox=${PLACE.id})`;
    facts.stage = `${run.task + 1}/${LIST.length} ${now.step} (${now.id ? `${now.kind}, ${now.id}` : now.kind})`;
    if (boss) facts.boss = `${boss.name}, ${Math.max(0, Math.round(boss.hp))} hp`;
    facts.time = `${clock(seconds())} · stage ${clock(run.times[run.task])} · crashes ${run.crashes} · stages lost ${run.losses}${run.done ? ' · mission over' : ''}`;
    facts.player = facts.player.replace(/ · score.*/, ''); facts.mode = '';
    facts.page += BASE && !/[?&]from=/.test(facts.page) ? `&from=${PLACE.bases[BASE].id}` : ''; facts.page += STORY ? '&story' : ids.length ? `&draw=${ids.join()}` : '';
});

onHook('playlog', view => {
    Object.assign(view, { place: resultId(PLACE, BASE, false), draw: LIST.map(s => s.id).filter(Boolean), hard: !!flight.hard, story: !!STORY });
    if (!stage || arrival) return;
    const { after } = run, over = run.done && !after, now = LIST[run.task];
    Object.assign(view, { stage: after ? LIST.length : run.task, step: after ? 'the hidden way' : now.step, phase: after ? 0 : stage.boss?.fight?.index ?? 0, rest: run.rest > 0 || over || !!run.lost, losses: run.losses, duel: duelNow() });
    view.goal = view.rest || state._playerDown || (!after && stage.quiet?.()) ? null : (after ?? stage).goal() ?? null;
});

/** The mission is over: the results, over the place the plane hangs in. `to`: the place whose hidden way the player has found (the story). */
function end(to = null) {
    const r = result(), places = kids() ? byLevel() : PLACES, next = places[places.indexOf(PLACE) + 1] ?? null, hard = flight.hard && hardMode(); // (the co-pilot, called on the way, makes a normal flight of it)
    const story = STORY?.closing(to), { record, before } = saveResult(resultId(PLACE, BASE, hard), { ...r, toys: run.toys });
    runHooks('missionEnd', { stars: r.stars, points: r.points, seconds: r.seconds, times: [...run.times], crashes: run.crashes, losses: run.losses, toys: run.toys });
    _gameOverPos.copy(plane.position); state._goOrbitYaw = plane.rotation.y + Math.PI; state._goOrbitPitch = 0.3;
    state.isGameOver = true; state.speed = 0;
    hideHud(); setRemoteBossStatus(() => null);
    onGameOver();
    const rows = LIST.map((t, k) => [t.step, tr`${clock(run.times[k])} / target ${clock(t.target * run.times[k] / (run.times[k] + run.quick[k] || 1))}`, `${r.parts[k]} / ${t.points}`]);
    rows.push(['Hidden toys', `${run.toys} / ${toys.length}`, `+${run.toys * TOY}`], ['Crashes', String(run.crashes), run.crashes ? `−${run.crashes * CRASH}` : '0']);
    if (run.losses) rows.push(['Lost and begun again', String(run.losses), `−${run.losses * LOSS}`]);
    showResults({ place: PLACE.name, hard, ...r, rows, record, before, cap: CAPS.soft, story, grow: copilot() && r.stars > 1 ? nextHelp() : null, next: story ? story.next : next && { name: next.name, go() {
        const u = new URL(location.href);
        u.searchParams.set('toybox', next.id); u.searchParams.delete('seed'); u.searchParams.delete('draw'); u.searchParams.delete('from'); u.searchParams.set('autostart', '');
        offBackGuard(() => location.replace(u.href));
    } } });
}

/** For tests/toybox-browser.mjs and its pilot. `skip` ends the stage in hand. */
export const _toyboxDebug = { run, map: MAP, list: LIST, place: PLACE, stage: () => stage, toys: () => toys, units: () => stage.units?.() ?? [], boss: () => stage.boss ?? null, arrival: () => arrival, goal: () => (run.after ?? stage).goal(), story: STORY, result, outlook,
    skip() { for (const u of stage.units?.() ?? []) if (u.hp > 0) { u.hp = 0; u.group.visible = false; } finishTask(true); } };
