/**
 * The game: world initialisation and the per-frame update loop. The page's entry is src/boot.js, which shows the start menu; this module
 * and all it needs are fetched when something is to be flown (game/worldLoad.js loadGame).
 */
import './core/seedGate.js'; // before all: the map's numbers, held behind the start menu, are the modules' now
import './core/three.js'; // then this: publishes the global THREE every other module uses
import { MINIMAP_REFRESH_S, SPLASH_ENABLED, STEER_CURSOR_RADIUS, STEER_RETURN_DECAY, TARGET_FPS, maxSpeed } from './config.js';
import { localize } from './core/i18n.js';
import { difficulty, settings } from './core/settings.js';
import { updateEngineSound } from './audio.js';
import { updateMission } from './game/mission.js';
import { updateFlightWarnings } from './ui/threats.js';
import { updateRivalHud } from './ui/rivalHud.js';
import { state } from './state.js';
import { camera, renderer, scene } from './core/scene.js';
import { adaptResolution, drawDue, frameDue, quality } from './core/quality.js';
import { updateBatches } from './core/batches.js';
import { drawParticles } from './effects/particles.js';
import { drawShots } from './effects/shots.js';
import './player/stores.js';
import './player/paint.js'; // the pilot's own paint, emblem and trails, once the world stands
import './player/dress.js'; // and what they put on the other machines
import { flightFeel } from './player/exhaust.js';
import { drawMarks } from './effects/groundMarks.js';
import { offSeed } from './core/offSeed.js';
import { _sv1 } from './core/scratch.js';
import { _steerCursorEl, enemyDistanceElement, groundDistanceElement, hpElement, markerDistanceElement, posXElement, posYElement, posZElement, rotBnkElement, rotHdgElement, rotPchElement } from './ui/dom.js';
import { craft } from './player/craft.js';
import { vehicle } from './player/vehicle.js';
import { updateMotor } from './audio/motor.js';
import { enemyArrow, groundTargetArrow, markerArrow, plane } from './player/plane.js';
import { _fenceRegistry, _flagMeshes } from './entities/registry.js';
import { updateEffects } from './effects/effects.js';
import { updateDebugBoxes } from './effects/debug.js';
import { updateDamageUI, updateHUD } from './ui/hud.js';
import { _statHp, _statLvl, _statScore, _statXp } from './ui/debrief.js';
import { _drawReticle } from './ui/reticle.js';
import { drawLeadMarker } from './ui/leadMarker.js';
import { updateComboHud } from './ui/comboHud.js';
import { updateThreatTone } from './ui/threatTone.js';
import { updateBossHud } from './ui/bossHud.js';
import { updateQuestHud } from './ui/questHud.js';
import './ui/mapPreview.js'; // the map on the start menu's map chooser
import { runSplash, splashActive } from './ui/splash.js';
import { updateMinimap, updateRadarSnapshot } from './ui/minimap.js';
import { partShown } from './ui/screenParts.js'; // which panels are on
import './ui/weaponKeys.js'; // what to press for each weapon
import { _searchlights, buildBaseFences, updateBasePerimeters } from './entities/fences.js';
import { spawnInterceptors } from './entities/airUnits.js';
import { createAllUnits } from './world/populate.js';
import { updateCamera } from './player/camera.js';
import { drawAim } from './player/arcade.js';
import { arcade } from './player/flightMode.js';
import { pollGamepad } from './input.js';
import { simulate } from './game/simulation.js';
import { copilotTime } from './player/copilot/time.js';
import './ui/copilotHud.js';
import './ui/kidsScreen.js';
import * as perf from './debug/perf.js';
import { DEBUG_PARAMS } from './debug/params.js';
import { disableRealLights, updateLightBudget } from './effects/lightBudget.js';
import { RULES } from './game/rules.js';
import { updateSky } from './world/sky.js';
import { updateMotionIndicator } from './ui/motionIndicator.js';
import { updateCivilianCollisions } from './entities/civilians.js';
import { runHooks } from './game/hooks.js';
import { holdWorld, setWorld, worldLoaded } from './game/worldLoad.js';
import './audio/director.js'; // music, the place's own sound, fanfares and warnings (hooks only)
import './game/chatter.js'; // radio small talk in single-player (hooks only)
import './feedback/sight.js'; // what a remark knows of the flight
import './playlog/record.js'; // the flight, written down for study (single-player)
import './ui/pictureGuard.js'; // the graphics context: lost, or given back on leaving
import './ui/firstFlightHint.js'; // one-time controls hint for the input in use
// Multiplayer: the only core edit; everything else registers via game/hooks.js. Imported only with ?mp, so
// single-player never fetches or evaluates src/mp/ or src/net/. With ?mp it runs here, before this module's body,
// exactly as a static import would (its hooks register first).
// ?bedroom (and no ?mp) is the same kind of page switch: the empty bedroom fly-through, a debug page (src/debug/bedroom.js).
if (new URLSearchParams(location.search).has('mp')) await import('./mp/index.js');
else if (new URLSearchParams(location.search).has('bedroom')) await import('./debug/bedroom.js');
// ?toybox=<place>: a Toybox mission (src/toybox), fetched only then
else if (new URLSearchParams(location.search).has('toybox')) await import('./toybox/index.js');

// --- THREE.Clock for delta-time (§3.6) ---
const clock = new THREE.Clock();

// --- Initialization ---
hpElement.textContent = state.planeHP; updateDamageUI();
function buildWorld() {
    const t0 = performance.now();
    createAllUnits();
    const t1 = performance.now();
    if (!DEBUG_PARAMS.disable.has('fences')) buildBaseFences();
    perf.record('init.createAllUnits', t1 - t0);
    perf.record('init.buildBaseFences', performance.now() - t1);
    runHooks('worldReady'); // every unit exists now (game/hooks.js)
    perf.record('startup.playableAt', performance.now()); // the world stands: Start flies at once
    // ?disable=… cost experiments: hidden lights drop out of every lit shader; hidden sprites skip their draws
    if (DEBUG_PARAMS.disable.has('searchlights')) disableRealLights();
    if (DEBUG_PARAMS.disable.has('labels')) scene.traverse(o => { if (o.isSprite) o.visible = false; });
}
// After the first frame, so that something is on the screen before anything heavy. Behind the start menu the world waits until
// it is asked for (game/worldLoad.js); a page in the air and a multiplayer page need it now
const WAITS = !DEBUG_PARAMS.autostart && !new URLSearchParams(location.search).has('mp');
holdWorld(); // from here to the build nothing may draw from the map's numbers: a page in the air makes objects in its first frame, a menu does not
requestAnimationFrame(() => requestAnimationFrame(() => {
    setWorld(buildWorld, WAITS);
    runHooks('gameReady');
    perf.record('startup.menuAt', performance.getEntriesByName('vibepilot-menu')[0]?.startTime ?? performance.now()); // the menu could be used, the Hangar too (boot.js)
}));
scene.matrixWorldAutoUpdate = false; // drawScene does it, before the instanced copies are placed
/** Draw the world: world matrices, then the instanced copies that follow them (core/batches.js), then one render. */
function drawScene() {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    updateBatches(camera, quality().shadows > 0);
    drawParticles(); drawShots(); drawMarks();
    offSeed(() => renderer.render(scene, camera)); // the renderer makes its own targets and materials as it needs them: never from the map's stream
}
let firstFrame = true, worldDrawn = false;
function animate(now = performance.now()) {
    requestAnimationFrame(animate);
    if (!frameDue(now)) return; // Settings → Frame limit
    if (firstFrame) { firstFrame = false; perf.record('startup.firstFrameAt', performance.now()); }
    perf.frameBegin();
    perf.begin('gamepad'); pollGamepad(); perf.end('gamepad');
    const rawDelta = clock.getDelta();
    const dt = Math.min(rawDelta * TARGET_FPS, 6); // cap at 6 frames — prevents spiral-of-death on tab switch

    // Stat sampling (~1 s interval) for death debrief
    if (!state.isGameOver && !state.isPaused && !splashActive && !state.awaitingStart) {
        state._statTimer -= dt;
        if (state._statTimer <= 0) { state._statTimer = 60; _statHp.push(Math.max(0, state.planeHP)); _statScore.push(state.score); _statXp.push(state.xp); _statLvl.push(state.level); }
    }
    const playing = !state.isGameOver && !state.isPaused && !splashActive && !state.awaitingStart, passed = playing ? copilotTime(dt) : dt; // (the co-pilot stops the flight to let its pilot think)
    // Interceptor event timer
    if (playing) {
        state._gameElapsed += passed;
        if (RULES.interceptors && state._gameElapsed >= 60 * TARGET_FPS) { // arm after 1 minute
            state._interceptorTimer -= passed;
            if (state._interceptorTimer <= 0) {
                spawnInterceptors();
                state._interceptorTimer = (90 + Math.random() * 60) * TARGET_FPS * difficulty().interceptorDelay; // next wave 90–150 s (× difficulty)
            }
        }
    }
    if (!state.isGameOver && !state.isPaused && !splashActive && !state.awaitingStart) {
        perf.markSimulated();
        simulate(passed); // bounded sub-steps: game/simulation.js
        if (!state._playerDown && !state.isGameOver) { updateBasePerimeters(); updateCivilianCollisions(); } // base alarms; towers and buildings are solid
        perf.begin('hud'); updateHUD(); updateMotionIndicator(); updateMission(rawDelta); updateRivalHud(rawDelta); updateFlightWarnings(); perf.end('hud');
    } else if (state.isGameOver) {
        markerArrow.visible = false; groundTargetArrow.visible = false; enemyArrow.visible = false;
        markerDistanceElement.textContent = 'N/A'; groundDistanceElement.textContent = 'N/A'; enemyDistanceElement.textContent = 'N/A';
        posXElement.textContent = '-'; posYElement.textContent = '-'; posZElement.textContent = '-';
        rotHdgElement.textContent = '-'; rotPchElement.textContent = '-'; rotBnkElement.textContent = '-';
        perf.begin('effects'); updateEffects(dt); perf.end('effects'); // debris physics still runs on game over
    }
    perf.begin('debugBoxes'); updateDebugBoxes(); perf.end('debugBoxes');
    const running = !state.isGameOver && !state.isPaused && !splashActive && !state.awaitingStart, driven = vehicle();
    updateEngineSound(state.speed / maxSpeed, running && !driven, flightFeel, craft.now?.engine);
    updateMotor(driven?.sound ?? null, driven?.rev, running && !state._playerDown);
    perf.begin('camera'); updateCamera(dt); perf.end('camera');
    perf.begin('cursor');
    // Decay steering cursor toward center when mouse is idle
    if (settings.mouseSteering && !arcade() && !driven) {
        const _decay = Math.pow(1 - STEER_RETURN_DECAY, dt);
        state._mouseNDC.x *= _decay;
        state._mouseNDC.y *= _decay;
    }
    // Update steering cursor position (clamped to effective steering circle)
    if (driven) _steerCursorEl.style.opacity = '0'; // it has a sight of its own (player/drive.js)
    else if (_steerCursorEl.style.display !== 'none' && arcade()) drawAim(_steerCursorEl, camera);
    else if (_steerCursorEl.style.display !== 'none') {
        _steerCursorEl.style.opacity = '';
        let cx = state._mouseNDC.x, cy = state._mouseNDC.y;
        const cr = Math.sqrt(cx * cx + cy * cy);
        if (cr > STEER_CURSOR_RADIUS) { cx *= STEER_CURSOR_RADIUS / cr; cy *= STEER_CURSOR_RADIUS / cr; }
        _steerCursorEl.style.left = ((cx + 1) * 0.5 * window.innerWidth)  + 'px';
        _steerCursorEl.style.top  = ((-cy + 1) * 0.5 * window.innerHeight) + 'px';
    }
    perf.end('cursor');
    // F6: searchlight sweep + alarm state detection
    perf.begin('searchlights');
    if (!state.isPaused && !state.isGameOver && _searchlights.length > 0) {
        for (const sl of _searchlights) {
            sl.angle += sl.speed * rawDelta * TARGET_FPS;
            // PointLights don't use a target — skip target update
            // Detect player in cone
            const dx = plane.position.x - sl.worldPos.x, dz = plane.position.z - sl.worldPos.z;
            const distXZ = Math.sqrt(dx * dx + dz * dz);
            if (distXZ < sl.range) {
                const dot = (dx / distXZ) * Math.cos(sl.angle) + (dz / distXZ) * Math.sin(sl.angle);
                if (dot > Math.cos(sl.halfAngle)) {
                    for (const bid of sl.baseIds) {
                        const reg = _fenceRegistry[bid];
                        if (reg) { reg.alarmState = true; reg.alarmTimer = 480; }
                    }
                    if (!sl.idleColor) sl.idleColor = sl.spot.color.clone();
                    sl.spot.color.setHex(0xff4400); // turn red when alarmed
                    sl.alarmed = true;
                }
            }
            // Fade back to the idle colour (tracked explicitly: the alarm red already has r = 1)
            if (sl.alarmed) {
                sl.spot.color.lerp(sl.idleColor, Math.min(1, 0.02 * rawDelta * TARGET_FPS));
                if (Math.abs(sl.spot.color.g - sl.idleColor.g) + Math.abs(sl.spot.color.b - sl.idleColor.b) < 0.01) { sl.spot.color.copy(sl.idleColor); sl.alarmed = false; }
            }
        }
        // Decay alarm timers
        for (const reg of Object.values(_fenceRegistry)) {
            if (reg.alarmState) { reg.alarmTimer = (reg.alarmTimer || 0) - rawDelta * TARGET_FPS; if (reg.alarmTimer <= 0) { reg.alarmState = false; } }
        }
    }
    perf.end('searchlights');
    perf.begin('lights'); updateLightBudget(); perf.end('lights');
    // F9: flag animation — pivot Group rotates to face wind direction; flag extends sideways from pole tip
    if (_flagMeshes.length > 0) {
        _sv1.set(0, 0, 1).applyQuaternion(plane.quaternion);
        const windAngle = Math.atan2(_sv1.x, _sv1.z);
        const wave = Math.sin(Date.now() * 0.0025) * 0.12;
        const wy = windAngle + wave;
        for (const f of _flagMeshes) {
            if (!f.mesh.parent) continue; // removed from scene
            f.mesh.rotation.y = wy;
        }
    }
    // Radar cycle — one full sweep per 3 s; snapshot taken at each revolution end (pauses when game is paused)
    perf.begin('minimap');
    if (!state.isPaused && !state.isGameOver) {
        state._radarSweepAngle += rawDelta * (Math.PI * 2 / 3);
        state._radarCycleTimer += rawDelta;
        if (state._radarCycleTimer >= 3.0) {
            state._radarCycleTimer -= 3.0;
            state._radarSweepAngle = -Math.PI / 2; // snap back to north, keeping sweep in sync
            updateRadarSnapshot();
        }
    }
    // Throttled minimap redraw — 15 fps regardless of game frame rate (§2.5)
    state._minimapTimer += rawDelta;
    if (state._minimapTimer >= MINIMAP_REFRESH_S) { if (partShown('hudRadar')) updateMinimap(); state._minimapTimer = 0; }
    perf.end('minimap');
    updateSky(rawDelta); // dome follows the camera (world/sky.js)
    const idle = state.isPaused || splashActive || state.awaitingStart; // the world stands still behind a menu
    if (!idle) adaptResolution(rawDelta);
    // Without islands there is nothing to show before the place stands: not the open sea, whose shaders would have to be compiled for it
    if ((RULES.islands || worldLoaded()) && drawDue(now, idle)) {
        perf.renderBegin(); runHooks('draw', rawDelta); drawScene(); perf.renderEnd();
        if (!worldDrawn && worldLoaded()) { worldDrawn = true; runHooks('worldDrawn'); }
    }
    perf.begin('reticle'); _drawReticle(); drawLeadMarker(rawDelta); updateComboHud(); updateThreatTone(rawDelta); updateBossHud(rawDelta); updateQuestHud(rawDelta); perf.end('reticle');
    runHooks('frame', rawDelta); // optional systems (game/hooks.js)
    perf.frameEnd();
}
// Start rendering immediately — script is at end of <body> so DOM is ready.
// window.onload would block until fonts finish loading, causing a blank screen.
localize(document.body); // index.html and what the modules above built are in English until now (core/i18n.js)
animate();
if (SPLASH_ENABLED && !DEBUG_PARAMS.autostart) runSplash(); // game/session.js manages menus and the steering cursor
