// Focused browser regression probes (see docs/legacy/PROJECT_REVIEW.md). Each probe loads the game in a fresh page,
// imports the live ES modules with dynamic import() and checks one behaviour.
// A probe may carry { init, initArg, query, context }: an init script (and its argument), the page's query string
// (default '?autostart') and Playwright context options (e.g. a phone: { viewport, hasTouch: true, isMobile: true }).
//
//   npm run test:browser                  # all probes
//   npm run test:browser -- pause grace   # selected probes
//   PROBE_TAP=1 npm run test:browser      # also report in TAP (ok / not ok lines, # tests / # pass / # fail)
//
// Browser: set BROWSER_PATH to a Chromium-based executable (Chrome, Brave, Edge), or install
// Playwright's Chromium once with `npx playwright-core install chromium`.
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const only = process.argv.slice(2);
const wait = ms => new Promise(r => setTimeout(r, ms));

const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }; // a phone held sideways (probe.context)
/** Probe init: animation frames no faster than every 33 ms, as iOS Low Power Mode gives; and every notification kept. */
const LOW_POWER_INIT = () => {
    const raf = window.requestAnimationFrame.bind(window);
    let last = -Infinity;
    // callbacks of one let-through frame share its timestamp: run them all, hold every other frame back
    window.requestAnimationFrame = cb => raf(function tick(t) { if (t === last || t - last >= 33) { last = t; cb(t); } else raf(tick); });
    window.__notes = [];
    new MutationObserver(list => {
        for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('kill-notif')) window.__notes.push({ text: n.textContent, left: n.getBoundingClientRect().left });
    }).observe(document, { childList: true, subtree: true });
};

/**
 * Probe init (with initArg: the Gamepad.id of each slot, null = an empty slot): gamepads the page can read.
 * window.__pads is what navigator.getGamepads() returns — standard-mapped pads with 4 axes and 17 buttons;
 * __press(button, on = true, pad = 0) and __stick(axis, value, pad = 0) move them.
 */
/** A profile that has asked for the controls hint (Settings → Show controls hint again): nobody else sees it. */
const HINT_ASKED = () => { if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'en', hintsSeen: '', screenRenewed: true })); };
const PAD_INIT = ids => {
    const mk = (id, index) => (id === null ? null : {
        id, index, connected: true, mapping: 'standard', timestamp: 0,
        axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    });
    window.__pads = [0, 1, 2, 3].map(i => mk(ids[i] ?? null, i));
    navigator.getGamepads = () => window.__pads;
    // on: true / false, or a trigger's travel 0…1 (a browser reports "pressed" only past a threshold)
    window.__press = (button, on = true, pad = 0) => { const b = window.__pads[pad].buttons[button]; b.value = on === true ? 1 : Number(on); b.pressed = b.value > 0.5; b.touched = b.value > 0; };
    window.__stick = (axis, value, pad = 0) => { window.__pads[pad].axes[axis] = value; };
};
const PAD_IDS = {
    deck: 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', // Steam Input's virtual pad
    xinput: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
    switchPro: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)',
    joyConPair: 'Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)',
    joyConR: 'Joy-Con (R) (STANDARD GAMEPAD Vendor: 057e Product: 2007)',
    dualSense: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
};
/**
 * Wait (15 s at most) until the game's own frame loop has made `test(state, settings)` true; resolves to whether it
 * did. The predicate handed to Playwright is synchronous — an async one counts as true at once (a Promise is truthy).
 */
async function seenByFrames(page, test) {
    await page.evaluate(async () => { window.__live = { state: (await import('./src/state.js')).state, settings: (await import('./src/core/settings.js')).settings }; });
    return page.waitForFunction(`(${test})(window.__live.state, window.__live.settings)`, null, { timeout: 15000 }).then(() => true, () => false);
}
/** A Steam Deck's browser, as far as a page can tell: a Linux desktop user agent and the 1280 × 800 screen. */
const DECK = {
    viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 },
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
};

/** Open every folding group of the Settings dialog, so a probe can drive a control in any of them (Display and Controls start folded). */
const unfoldSettings = page => page.evaluate(() => { for (const group of document.querySelectorAll('#settings-dialog details.settings-group')) group.open = true; });

/**
 * Wait (60 s at most) until the world is populated. The predicate handed to Playwright is synchronous: an async one
 * counts as true at once (a Promise is truthy) — until plan 06-10 this helper had one and never waited, so every
 * probe leaned on the runner's fixed pause after the load.
 */
/** The start menu's last step (ui/startFlow.js: map → mode → fly), where Start and the difficulty are. `how`: 'click' or 'tap'. */
/** Start the flight from the start menu, as a player does: to the last step, then Start. */
/** Enter through the start menu's steps (Next, the mode in use, Start) until the flight starts: a keyboard player's way. */
const enterToFly = async page => {
    for (let i = 0; i < 4 && await page.evaluate(async () => (await import('./src/state.js')).state.awaitingStart); i++) await page.keyboard.press('Enter');
};
const startFlight = async (page, how = 'click') => { await page.locator('#start-menu [data-action="start"]')[how](); };
/**
 * Have the game there, also behind the start menu, which opens without it (src/boot.js): a probe may import any module of it only then. One that
 * looks at the menu as it opens has `menuAlone: true`.
 */
const gameReady = page => page.evaluate(async () => { await (await import('./src/game/worldLoad.js')).loadGame(); });
const worldReady = async page => {
    await page.evaluate(async () => { await (await import('./src/game/worldLoad.js')).loadWorld(); window.__world = await import('./src/entities/registry.js'); }); // (behind the start menu it waits to be asked)
    await page.waitForFunction(() => window.__world.groundUnits.length > 20, null, { timeout: 60000 });
};

// --- Settings audit (probes settings and settingsPhone) ---
/**
 * One row per setting of core/settings.js, in the order Settings shows them:
 *   def / fresh   the documented default, and what a profile with nothing stored starts with where that differs
 *   to, by        the value the audit changes it to, and how — its control in the dialog (range, check, select), or,
 *                 with no control on this page: api (setSetting), hint (the first-flight hint and Show controls hint
 *                 again), load (set by the game itself when the page loads)
 *   was / now     what the setting does at its default and after the change (AUDIT_PAGE live[key]); loaded = after a
 *                 reload, where that differs from now; inFlight = the effect is judged while flying
 * A setting with no row fails the settings probe, so no setting can be added without being audited.
 */
const SETTINGS_AUDIT = [
    { key: 'language', def: 'en', to: 'pl', by: 'select', was: 'Settings', now: 'Ustawienia' }, // the dialog's own title (the switch itself: probe language)
    // Sound — the audio module's master level
    { key: 'volume', def: 0.9, to: 0.35, by: 'range', was: 0.9, now: 0.35, loaded: 0 }, // 0 after the reload: muted by then
    { key: 'muted', def: false, to: true, by: 'check', was: 0.9, now: 0 },
    { key: 'musicVolume', def: 0.6, to: 0.25, by: 'range', was: 0.6, now: 0.25 },                        // audio/mixer.js reads both as they are
    { key: 'effectsVolume', def: 1, to: 0.5, by: 'range', was: 1, now: 0.5 },
    // Game
    { key: 'difficulty', def: 'normal', to: 'hard', by: 'select', was: 'normal/normal', now: 'hard/hard' }, // difficulty()'s preset / the start menu's pressed button
    { key: 'aceHunt', def: true, to: false, by: 'check', was: true, now: false },                        // entities/rival.js rivalStatus().hunt
    { key: 'freakyMode', def: false, to: true, by: 'check', was: 'false/true', now: 'true/false' },     // the start menu's Plot / Conquest mode cards
    { key: 'timeOfDay', def: 'day', to: 'night', by: 'select', was: 'day', now: 'night' },               // world/sky.js timeOfDay()
    { key: 'playLog', def: 'auto', to: 'on', by: 'select', was: 'auto', now: 'on' },                      // playlog/store.js openSink (tests/playlog-browser.mjs)
    // Display
    { key: 'graphics', def: 'auto', to: 'low', by: 'select', was: 'auto', now: 'low' },                    // core/quality.js quality(), or 'auto'
    { key: 'frameLimit', def: 'off', to: '60', by: 'select', was: [true, true], now: [true, false] },      // core/quality.js frameDue: a frame, and another 4 ms after it
    { key: 'reducedMotion', def: 'auto', to: 'on', by: 'select', was: 'false/false', now: 'true/true' }, // body.reduced-motion / reducedMotion()
    { key: 'cameraView', def: 'normal', to: 'close', by: 'select', was: 'normal', now: 'close' },        // what player/camera.js reads every frame (the offsets: probe padDpad)
    { key: 'radarRange', def: 'normal', to: 'far', by: 'select', was: 'normal', now: 'far' },            // what ui/minimap.js reads at every redraw
    { key: 'promptStyle', def: 'auto', to: 'nintendo', by: 'select', was: 'xbox', now: 'nintendo' },     // controls/inputMode.js promptStyleNow()
    // On the screen — is the panel displayed (ui/screenParts.js); the whole of it: tests/screen-parts-browser.mjs
    { key: 'hudRails', def: true, to: false, by: 'check', was: true, now: false },
    { key: 'hudRadar', def: false, to: true, by: 'check', was: false, now: true },
    { key: 'hudHealth', def: false, to: true, by: 'check', was: false, now: true },
    { key: 'hudWeapons', def: true, to: false, by: 'check', was: true, now: false },
    { key: 'hudStars', def: false, to: true, by: 'check', was: false, now: true },
    { key: 'hudScore', def: false, to: true, by: 'check', was: false, now: true },
    { key: 'hudTargets', def: false, to: true, by: 'check', was: false, now: true },
    { key: 'hudMotion', def: false, to: true, by: 'check', was: false, now: true },
    { key: 'showReferencePanels', def: false, to: true, by: 'check', was: false, now: true },            // #instructions is displayed
    { key: 'fullHud', def: false, to: true, by: 'check', was: false, now: true },
    // Controls
    { key: 'flightToybox', def: 'arcade', to: 'classic', by: 'select', was: 'arcade', now: 'classic' },  // read only on a Toybox page: tests/arcade-flight.mjs
    { key: 'flightIslands', def: 'classic', to: 'arcade', by: 'select', was: false, now: true },         // player/flightMode.js arcade()
    { key: 'copilot', def: 'off', to: 'arcade', by: 'select', was: null, now: 'arcade' },                 // player/copilot/mode.js copilot(): tests/copilot-browser.mjs
    { key: 'kids', def: false, to: true, by: 'check', was: false, now: true },                            // game/kids.js kids(): tests/kids-browser.mjs
    { key: 'copilotHelp', def: 'all', to: 'steer', by: 'select', was: 'all', now: 'steer' },
    { key: 'showKeys', def: false, to: true, by: 'check', was: false, now: true },                       // the key list: tests/arcade-flight.mjs
    { key: 'mouseSteering', def: true, to: false, by: 'check', inFlight: true, was: 'block', now: 'none' }, // #steer-cursor while flying
    { key: 'invertPitch', def: false, to: true, by: 'check', was: -1, now: 1 },                          // sign of the pitch rate after one step with the pitch-up key held
    // No control in the dialog on a desktop page
    { key: 'bossMode', def: 'normal', to: 'hard', by: 'api', was: 'normal', now: 'hard' },                // chosen in the start menu's brief: tests/hardmode-browser.mjs
    { key: 'touchWheels', def: 'pitch,yaw,throttle,roll', to: 'roll,yaw,throttle,pitch', by: 'api' },    // the wheels exist on touch pages only: probes settingsPhone (live), touchTuning (pickers)
    { key: 'tankAim', def: 'auto', to: 'stick', by: 'api' },                                             // on a phone in the tank: tests/touch-overlay-browser.mjs
    { key: 'hintsSeen', def: 'kbm,touch,pad', to: 'kbm', by: 'hint', was: false, now: false, loaded: true }, // the first-flight hint is showing; after the reload the panel is up for showKeys
    { key: 'screenRenewed', def: false, fresh: true, to: true, by: 'load' },                             // a one-time marker (core/settings.js renewScreen; tests/screen-parts-browser.mjs)
    { key: 'padInvertSeeded', def: false, fresh: true, to: true, by: 'load' },                           // a one-time marker (input.js; probe padInvertCarry)
];
const IN_DIALOG = ['range', 'check', 'select'];
/**
 * Fields in Settings that are stored with the pilot, not in core/settings.js — every [data-control] by the prefix of
 * its name, and the key slots: the probe that tests each family. A field of a family not listed here fails the audit.
 */
const CONTROL_COVERAGE = { 'touch.': 'touchTuning', 'pad.': 'padTuning', 'key.': 'rebind' };
/** The career-backed fields the Settings dialog has on this page, and those no listed probe covers. */
async function uncoveredControls(page) {
    const names = await page.evaluate(() => {
        const d = document.getElementById('settings-dialog');
        return [...[...d.querySelectorAll('[data-control]')].map(el => el.dataset.control), ...(d.querySelector('[data-key-action]') ? ['key.slot'] : [])];
    });
    return { names, uncovered: names.filter(name => { const probe = CONTROL_COVERAGE[name.slice(0, name.indexOf('.') + 1)]; return !probe || !probes[probe]; }) };
}
/**
 * Page side of the settings audit, run after every load: window.__audit — a setting listener, what each setting does
 * right now (live), and looks at one setting or at all of them.
 */
const AUDIT_PAGE = async () => {
    const S = await import('./src/core/settings.js'), { state } = await import('./src/state.js'), { DIFFICULTY_PRESETS } = await import('./src/config.js');
    const audio = await import('./src/audio.js'), sky = await import('./src/world/sky.js'), mode = await import('./src/controls/inputMode.js');
    const rival = await import('./src/entities/rival.js'), hint = await import('./src/ui/firstFlightHint.js'), flight = await import('./src/player/flightMode.js'); const pilot = await import('./src/player/copilot/mode.js');
    const quality = await import('./src/core/quality.js'); let pace = 0;
    const { keys, _gpAxes } = await import('./src/input.js'), { updatePhysics } = await import('./src/player/flight.js');
    const heard = [];
    S.onSettingChange((key, value) => heard.push([key, value]));
    const d = document.getElementById('settings-dialog');
    /** One physics step from rest with the pitch-up key held (synchronous: no frame runs inside it): the sign of the pitch rate. */
    const pitchSign = () => {
        const was = { paused: state.isPaused, mouse: S.settings.mouseSteering, rate: state.pitchRate, up: keys.pitchUp, axis: _gpAxes.pitch };
        state.isPaused = true; S.settings.mouseSteering = false; state.pitchRate = 0; keys.pitchUp = true; _gpAxes.pitch = 0;
        updatePhysics(1);
        const sign = Math.sign(state.pitchRate);
        keys.pitchUp = was.up; _gpAxes.pitch = was.axis; state.pitchRate = was.rate; S.settings.mouseSteering = was.mouse; state.isPaused = was.paused;
        return sign;
    };
    const live = {
        language: () => document.getElementById('settings-title').textContent,
        volume: () => audio._masterLevel?.() ?? null,
        muted: () => audio._masterLevel?.() ?? null,
        musicVolume: () => S.settings.musicVolume,
        effectsVolume: () => S.settings.effectsVolume,
        difficulty: () => `${Object.keys(DIFFICULTY_PRESETS).find(k => DIFFICULTY_PRESETS[k] === S.difficulty())}/${[...document.querySelectorAll('#start-menu [data-action="difficulty"][aria-pressed="true"]')].map(b => b.dataset.value).join()}`,
        bossMode: () => S.settings.bossMode,
        playLog: () => S.settings.playLog,
        aceHunt: () => rival.rivalStatus().hunt,
        freakyMode: () => ['plot', 'conquest'].map(m => document.querySelector(`#start-menu [data-action="entry"][data-value="${m}"]`)?.getAttribute('aria-pressed')).join('/'), // the start menu's Plot / Conquest cards
        timeOfDay: () => sky.timeOfDay(),
        reducedMotion: () => `${document.body.classList.contains('reduced-motion')}/${S.reducedMotion()}`,
        graphics: () => (S.settings.graphics === 'auto' ? 'auto' : quality.quality().name),
        frameLimit: () => { const at = performance.now() + 1e6 * ++pace; return [quality.frameDue(at), quality.frameDue(at + 4)]; },
        cameraView: () => S.settings.cameraView,
        radarRange: () => S.settings.radarRange,
        promptStyle: () => mode.promptStyleNow(),
        ...Object.fromEntries(['hudRadar', 'hudHealth', 'hudStars', 'hudScore', 'hudTargets', 'hudMotion'].map(key => [key, () => !document.body.classList.contains(key.replace('hud', 'hud-no-').toLowerCase())])),
        ...Object.fromEntries(['hudRails', 'hudWeapons'].map(key => [key, () => (S.settings.fullHud ? S.settings[key] : !document.body.classList.contains(key.replace('hud', 'hud-no-').toLowerCase()))])), // (on from the start; "show everything", audited too, would hide that it is off)
        fullHud: () => S.settings.fullHud,
        showReferencePanels: () => getComputedStyle(document.getElementById('instructions')).display !== 'none',
        flightToybox: () => S.settings.flightToybox,
        flightIslands: () => flight.arcade(),
        copilot: () => pilot.copilot(),
        copilotHelp: () => pilot.helps(),
        kids: () => S.settings.kids,
        showKeys: () => S.settings.showKeys,
        mouseSteering: () => document.getElementById('steer-cursor').style.display,
        invertPitch: pitchSign,
        hintsSeen: () => hint._hintState().showing,
    };
    const field = key => { const el = d.querySelector(`[data-setting="${key}"]`); return !el ? null : el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value; };
    const stored = () => { const raw = localStorage.getItem('vibepilot_settings'); try { return raw === null ? null : JSON.parse(raw); } catch { return 'unreadable'; } };
    window.__audit = {
        mark: () => heard.length,
        /** One setting now: its value, the saved value, what is in storage, the values the listener heard since `from`, what its control shows, what it does. */
        look: (key, from = 0) => ({
            value: S.settings[key], saved: S.savedSetting(key), stored: stored()?.[key] ?? null, heard: heard.slice(from).filter(([k]) => k === key).map(([, v]) => v),
            form: field(key), live: live[key]?.() ?? null,
        }),
        all: () => ({ settings: { ...S.settings }, stored: stored(), live: Object.fromEntries(Object.keys(live).map(key => [key, live[key]()])) }),
        elapsed: () => state._gameElapsed,
        flying: from => !state.isPaused && !state.awaitingStart && !state.isGameOver && !document.getElementById('splash-screen') && state._gameElapsed >= from + 3,
        hintShowing: () => hint._hintState().showing,
        /** Paired controls of one setting, as they stand. */
        pairs: () => ({
            difficulty: S.settings.difficulty, difficultySelect: field('difficulty'),
            difficultyButton: [...document.querySelectorAll('#start-menu [data-action="difficulty"][aria-pressed="true"]')].map(b => b.dataset.value).join(),
            freaky: S.settings.freakyMode, freakyBox: field('freakyMode'), freakyToggle: live.freakyMode(),
            muted: S.settings.muted, muteBox: field('muted'), camera: S.settings.cameraView, cameraSelect: field('cameraView'), radar: S.settings.radarRange, radarSelect: field('radarRange'),
            open: !d.hidden,
        }),
    };
};

// --- Reduced motion (reducedMotion probe) ---
const MOTION_WAIT = 36; // simulated frames (0.6 s of flight) between two looks at a tube and a heart
const sameNumbers = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
/**
 * Once the world is built, give the page window.__motion: the first tube not flown yet, one of its hearts, and a
 * free heart of a constellation whose whole bob is well clear of the hills (the one farthest from the plane, so it
 * is not picked up meanwhile), with sample() — where they are, the body classes, the stored choice. Resolves to
 * { error } when the map has no such tube or heart.
 */
async function armMotion(page) {
    const built = await page.waitForFunction(() => document.querySelector('[data-action="hangar"]')?.disabled === false, null, { timeout: 60000 }).then(() => true, () => false);
    if (!built) return { error: 'the world was not built within 60 s' };
    return page.evaluate(async () => {
        const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js');
        const { tubes, moveTube } = await import('./src/entities/tubes.js'), { collectibles } = await import('./src/entities/registry.js');
        const { HEART_MOTION } = await import('./src/entities/collectibles.js'), { heightAt } = await import('./src/world/terrain.js'), { plane } = await import('./src/player/plane.js');
        const cam = await import('./src/player/camera.js');
        const tube = tubes.find(t => !t.completed && t.collectibles.length > 0);
        if (!tube) return { error: `the map has no tube that is not flown yet (${tubes.length} tubes)` };
        const free = collectibles.filter(c => c.userData.chain && c.userData.originY - 2.5 > heightAt(c.position.x, c.position.z) + HEART_MOTION.clearance + 15);
        const heart = free.sort((a, b) => b.position.distanceToSquared(plane.position) - a.position.distanceToSquared(plane.position))[0];
        if (!heart) return { error: `the map has no free heart clear of the hills (${collectibles.length} hearts)` };
        const orb = tube.collectibles[Math.floor(tube.collectibles.length / 2)];
        window.__motion = {
            state,
            sample: () => ({
                tube: [tube.mesh.position.x, tube.mesh.position.y, tube.mesh.position.z, tube.mesh.rotation.y],
                orb: [orb.position.x, orb.position.y, orb.position.z], heart: [heart.position.x, heart.position.y, heart.position.z],
                reduced: document.body.classList.contains('reduced-motion'), motionOn: document.body.classList.contains('motion-on'),
                setting: settings.reducedMotion ?? null, stored: JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}').reducedMotion ?? null,
                elapsed: state._gameElapsed, there: collectibles.includes(heart) && !tube.completed && tube.collectibles.includes(orb),
                fast: cam.fastFov?.() ?? null, // the field of view the camera widens to at speed
            }),
        };
        // where the tube is on its loop at time 0 (a stand-in with the tube's loop numbers; nothing of the real one is touched): the
        // place a page that loads with reduced motion holds it at. Its start place, home, is not on the loop
        const stand = { home: tube.home, phase: tube.phase, curve: tube.curve, collectibles: [], mesh: { position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, rotation: { y: 0 }, updateMatrixWorld() {} } };
        moveTube(stand, 0);
        const loop0 = [stand.mesh.position.x, stand.mesh.position.y, stand.mesh.position.z, stand.mesh.rotation.y];
        return { home: [tube.home.x, tube.home.y, tube.home.z], loop0, apart: Math.hypot(loop0[0] - tube.home.x, loop0[1] - tube.home.y, loop0[2] - tube.home.z), tubes: tubes.length, hearts: collectibles.length };
    });
}
const motionSample = page => page.evaluate(() => window.__motion.sample());
/** Fly on until `frames` more simulated frames have passed (a synchronous look at the game's own clock); then a sample. */
async function flyOn(page, frames = MOTION_WAIT) {
    const from = await page.evaluate(() => window.__motion.state._gameElapsed);
    const flew = await page.waitForFunction(`window.__motion.state._gameElapsed >= ${from + frames}`, null, { timeout: 15000 }).then(() => true, () => false);
    return { ...(await motionSample(page)), flew };
}
/** Pause, open Settings and pick a Reduced motion value in its select (a real input event). Resolves to a sample; the game stays paused in Settings. */
async function pickMotion(page, value) {
    await page.evaluate(async () => { const s = await import('./src/game/session.js'); s.setPaused(true); s.openSettings(); });
    await unfoldSettings(page); // Reduced motion is in the Display group
    const picked = await page.selectOption('#settings-dialog [data-setting="reducedMotion"]', value, { timeout: 5000 }).then(() => true, () => false); // no select: the checks say so
    return { ...(await motionSample(page)), picked };
}
const backToFlight = page => page.evaluate(async () => { const s = await import('./src/game/session.js'); s.closeSettings(); s.setPaused(false); });
/**
 * What the camera and the style sheet make of the motion setting right now, in flight: the field of view the camera
 * really reaches at full speed; the boss vignette while it is on, the boss alert and the quest banner; and — three
 * frames after they came up — each blinking warning and a close-kill flash. The warnings and the flash are stand-ins
 * carrying the real ids, so the game's own elements (which it hides again every frame) are left alone.
 */
const motionLook = page => page.evaluate(async () => {
    const { state } = await import('./src/state.js'), { camera } = await import('./src/core/scene.js'), { maxSpeed } = await import('./src/config.js');
    const cam = await import('./src/player/camera.js');
    const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const made = [];
    const standIn = (id, html = '') => { const el = document.createElement('div'); el.id = id; el.innerHTML = html; document.body.appendChild(el); made.push(el); return el; };
    const anim = el => { const s = getComputedStyle(el); return { name: s.animationName, seconds: parseFloat(s.animationDuration), count: s.animationIterationCount, opacity: Number(s.opacity) }; };
    const speed = state.speed;
    state.speed = maxSpeed * 1.7; cam.updateCamera(600); // a long step at dive speed: the zoom has eased all the way out
    const fov = camera.fov;
    state.speed = speed;
    const vignetteEl = document.getElementById('boss-vignette') ?? standIn('boss-vignette'); // the real one (ui/bossHud.js) when there is one
    vignetteEl.classList.add('on');
    const alert = anim(document.getElementById('boss-alert') ?? standIn('boss-alert')), banner = anim(document.getElementById('quest-banner') ?? standIn('quest-banner'));
    const warningEls = ['flight-warning', 'rival-warning', 'parasite-warning'].map(id => standIn(id, 'WARNING'));
    const closeEl = standIn('combo-meter', '<div class="cm-close flash">CLOSE KILL</div>').firstChild;
    await frames(3); // a style read in the frame of the change is still the old value wherever a (cut-short) transition applies
    const out = { fast: cam.fastFov?.() ?? null, fov, vignette: anim(vignetteEl), alert, banner, warnings: warningEls.map(anim), close: anim(closeEl) };
    vignetteEl.classList.remove('on');
    made.forEach(el => el.remove());
    return out;
});
/** Reduced: a gentle zoom, a steady tint, no scale-in, warnings that have stopped blinking and are there, a close kill that shows. */
const calmLook = l => l.fast === 80 && Math.abs(l.fov - 80) < 0.1 && l.vignette.name === 'none' && l.vignette.opacity === 0.4 && l.alert.name === 'none' && l.banner.name === 'none'
    && l.warnings.every(w => (w.seconds <= 0.001 || w.count === '1') && w.opacity === 1) && l.close.name === 'combo-close-still' && l.close.opacity === 1;
/** Motion on: the game's own zoom, pulse, scale-in and blinking. */
const livelyLook = l => l.fast === 88 && Math.abs(l.fov - 88) < 0.1 && l.vignette.name === 'boss-vignette' && l.vignette.seconds === 1.2 && l.vignette.count === 'infinite'
    && l.alert.name === 'boss-alert-in' && l.banner.name === 'boss-alert-in' && l.warnings.every(w => w.name === 'flight-warning-blink' && w.seconds >= 0.3 && w.count === 'infinite') && l.close.name === 'combo-close';
const lookNote = l => `fov ${l.fast}/${Math.round(l.fov * 10) / 10} vignette ${l.vignette.name}@${l.vignette.opacity} alert ${l.alert.name} banner ${l.banner.name} warnings ${l.warnings.map(w => `${w.seconds}s×${w.count}@${w.opacity}`).join(' ')} close ${l.close.name}@${l.close.opacity}`;

// --- Golden ace trace (aceTrace probe) ---
// A same-seed Ace Hunt flight per difficulty tier, sampled every TRACE_EVERY simulation steps. The fixture was
// recorded before the ace brain moved out of src/entities/rival.js; any change in the ace's behaviour, or in the
// order of Math.random draws during the simulation, shows up as the first differing number.
//   ACE_TRACE_RECORD=1 npm run test:browser -- aceTrace   # re-record the fixture (only when a change is intended)
const TRACE_FIXTURE = new URL('./fixtures/ace-trace.json', import.meta.url);
const TRACE_MAP_SEED = 4242;   // ?seed= of the page: the map
const TRACE_SEED = 777;        // mulberry32 seed of Math.random for the traced flight itself
const TRACE_STEPS = 5400;      // simulate(1) calls per tier (90 s of game time: long enough for gun bursts and missiles in every tier)
const TRACE_EVERY = 30;        // steps per sample
const TRACE_TIERS = ['easy', 'normal', 'hard'];
const TRACE_MIN_SAMPLES = 60;  // a shorter tier can never pass

/** One traced flight on a fresh load of `url` (settings cleared first, so every load builds the same world). */
async function recordAceTrace(page, url, tier) {
    await page.evaluate(() => localStorage.clear());
    await page.goto(url, { waitUntil: 'load' });
    await worldReady(page);
    await page.waitForTimeout(1200); // as the runner does after a load: deferred init settles
    return page.evaluate(async ({ tier, traceSeed, steps, every }) => {
        const { state } = await import('./src/state.js');
        const { simulate } = await import('./src/game/simulation.js');
        const { plane } = await import('./src/player/plane.js');
        const { keys } = await import('./src/input.js');
        const { setSetting } = await import('./src/core/settings.js');
        const { airUnits, enemyBullets } = await import('./src/entities/registry.js');
        const R = await import('./src/entities/rival.js');
        // Everything below is synchronous: no animation frame can interleave with the traced flight
        state.isPaused = true; state.awaitingStart = false;
        setSetting('difficulty', tier);
        for (const k of Object.keys(keys)) keys[k] = false;
        const start = { pos: plane.position.clone(), quat: plane.quaternion.clone() };
        plane.position.copy(start.pos); plane.quaternion.copy(start.quat);
        Object.assign(state, { speed: 0.5, pitchRate: 0, rollRate: 0, yawRate: 0, _graceTimer: 1000 });
        state._mouseNDC.x = state._mouseNDC.y = 0;
        // mulberry32, the same arithmetic as src/debug/seed-random.js, with a draw counter
        const original = Math.random;
        let s = traceSeed >>> 0, draws = 0;
        Math.random = () => {
            draws++;
            s = (s + 0x6D2B79F5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        try {
            const ace = R.spawnRival();
            if (!ace) return { error: 'spawnRival returned null' };
            const samples = [];
            const sample = step => {
                const p = ace.group.position, q = ace.group.quaternion, w = ace.wpn;
                samples.push({
                    step, x: p.x, y: p.y, z: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w,
                    hp: ace.hp, speed: ace.fl.speed, gunAmmo: w.gunAmmo, mslAmmo: w.mslAmmo, flareAmmo: w.flareAmmo,
                    mode: ace.ai.mode, alive: airUnits.includes(ace) ? 1 : 0, aces: R.rivalList().length, downed: R.acesShotDown(),
                    enemyBullets: enemyBullets.length, rivalMissiles: R.rivalMissilesInFlight().length,
                    draws, // Math.random draws in this window (the first sample: the spawn's)
                });
                draws = 0;
            };
            sample(0);
            for (let i = 1; i <= steps; i++) {
                simulate(1);
                if (i % every === 0) sample(i);
            }
            return { samples, gameOver: state.isGameOver };
        } finally {
            Math.random = original;
        }
    }, { tier, traceSeed: TRACE_SEED, steps: TRACE_STEPS, every: TRACE_EVERY });
}

/** First difference between two sample lists, compared with === after a JSON round trip, or null. */
function traceDiff(expected, got) {
    const a = JSON.parse(JSON.stringify(expected)), b = JSON.parse(JSON.stringify(got));
    if (a.length !== b.length) return { field: 'length', expected: a.length, got: b.length };
    for (let i = 0; i < a.length; i++) {
        for (const field of new Set([...Object.keys(a[i]), ...Object.keys(b[i])])) {
            if (a[i][field] !== b[i][field]) return { sample: i, field, expected: a[i][field], got: b[i][field] };
        }
    }
    return null;
}

/** The fixture as JSON with one sample per line (readable diffs). */
function formatTrace(trace) {
    const head = Object.entries(trace).filter(([k]) => k !== 'tiers').map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
    const tiers = Object.entries(trace.tiers).map(([tier, samples]) => `    ${JSON.stringify(tier)}: [\n${samples.map(s => `      ${JSON.stringify(s)}`).join(',\n')}\n    ]`);
    return `{\n${head.join('\n')}\n  "tiers": {\n${tiers.join(',\n')}\n  }\n}\n`;
}

const probes = {
    // Startup: no uncaught errors, world populated, HUD attached
    async startup(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { groundUnits, airUnits, enemies } = await import('./src/entities/registry.js');
            return { ground: groundUnits.length, air: airUnits.length, fighters: enemies.length, pass: groundUnits.length > 20 && enemies.length > 0 && !!document.querySelector('canvas') };
        });
    },
    // D-08 / HOST-04: single-player never fetches multiplayer code (src/main.js imports src/mp/ only with ?mp)
    async spNoMp(page) {
        const urls = [];
        page.on('request', r => urls.push(r.url()));
        await page.reload({ waitUntil: 'load' }); // the runner loaded the page before this listener; serve.mjs sends no-store, so every module is fetched again
        await worldReady(page);
        const path = u => new URL(u).pathname;
        const spRequests = urls.filter(u => path(u).startsWith('/src/')).length;
        const mpRequestsWithoutMp = urls.filter(u => /^\/src\/(mp|net)\//.test(path(u)));
        // Phase 8.1: nor the room's modules (src/world/bedroom/, the ?bedroom fly-through) — they load only with ?bedroom or in a multiplayer room
        const bedroomRequestsWithoutFlag = urls.filter(u => /^\/src\/(world\/bedroom\/|debug\/bedroom\.js$)/.test(path(u)));
        const noSolidWorld = await page.evaluate(async () => (await import('./src/world/solidWorld.js')).solidWorld() === null); // the seam answers "the islands"
        // Positive control: with ?mp the gate opens (nothing listens on port 9; the client just shows connecting)
        urls.length = 0;
        await page.goto(page.url().replace(/\?.*$/, '?mp=ws://127.0.0.1:9/&room=probe'), { waitUntil: 'load' });
        let mpIndexWithMp = false;
        for (const end = Date.now() + 30000; !mpIndexWithMp && Date.now() < end; await wait(200)) mpIndexWithMp = urls.some(u => path(u) === '/src/mp/index.js');
        return { spRequests, mpRequestsWithoutMp, bedroomRequestsWithoutFlag, noSolidWorld, mpIndexWithMp, pass: mpRequestsWithoutMp.length === 0 && bedroomRequestsWithoutFlag.length === 0 && noSolidWorld && spRequests > 20 && mpIndexWithMp };
    },
    // Phase 8.1 (D-16, D-04, D-05): ?bedroom opens the empty bedroom with the islands parked — nothing the islands had
    // built by worldReady is a scene child, no island unit is in a registry — the plane starts at Red's start inside the
    // room, and a dive onto the bare desk top is a crash decided by the shared solids engine; the fly-through then
    // respawns it. The numbers of the dive were measured against the engine in Node (the phase's plan 01).
    // A page error fails the probe: the runner's listener stays on the page across the navigation below.
    async bedroomFlythrough(page) {
        await page.goto(page.url().replace(/\?.*$/, '?bedroom&autostart&seed=4242'), { waitUntil: 'load' });
        // Its own wait, not worldReady(): that helper waits for island ground units, and a parked page has none
        await page.evaluate(async () => { window.__sw = await import('./src/world/solidWorld.js'); });
        await page.waitForFunction(() => window.__sw.solidWorld() !== null, null, { timeout: 60000 });
        const room = await page.evaluate(async () => {
            const { groundUnits, enemies, airUnits, obstacles } = await import('./src/entities/registry.js'), { tubes } = await import('./src/entities/tubes.js');
            const { scene, renderer } = await import('./src/core/scene.js'), { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js');
            const { _roomDebug } = await import('./src/world/bedroom/index.js');
            const sw = window.__sw.solidWorld(), start = plane.position.toArray(), dbg = _roomDebug(); // read at once: the plane is flying
            const registries = { groundUnits: groundUnits.length, enemies: enemies.length, tubes: tubes.length, obstacles: obstacles.length, islandAirUnits: airUnits.filter(au => !au.proxy).length };
            const was = state._gameElapsed; // a frame has been rendered when the frame loop's own clock grew
            await new Promise(done => { const tick = () => (state._gameElapsed > was ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick); });
            return { arena: sw.arena.id, start, dbg, registries, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, children: scene.children.length };
        });
        const [x, y, z] = room.start, r = room.registries;
        const inRoom = Math.abs(x) < 412.5 && y > -50 && y < 775 && Math.abs(z) < 825 && Math.hypot(x, y - 450, z + 720) < 120; // the plane has flown on from Red's start by then, further on a busy machine
        const parked = r.groundUnits === 0 && r.enemies === 0 && r.tubes === 0 && r.islandAirUnits === 0 && r.obstacles === 0 && room.dbg.parked.obstacles > 0 // a sea stack left in that list is solid to the plane in the room
            && room.dbg.deltaLength > 100 && room.dbg.deltaInScene === 0 && room.children <= 20;
        const cheap = room.calls <= 40 && room.triangles < 78000 && room.dbg.drawGroupChildren === 14; // floor, carpet, four walls, ceiling, the solids, fabric, lights, pictures, contact shadows, glow, blades; triangles: half of what the islands draw (156 756)

        // The crash: a straight dive onto the bare desk top, the attitude held from the first frame to the contact. One
        // synchronous block (no frame runs inside it). Mouse steering is off for the flight — with the cursor at rest it
        // levels the nose — and the attitude is set after the respawn, which answers a heading of its own (safeSpawn.js).
        // Yaw 0 is north (+z); a positive pitch is nose down (flight.js: plane.rotateX, forward = local +z).
        await page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js'), { plane } = await import('./src/player/plane.js');
            const { respawnPlayer } = await import('./src/game/respawn.js'), { maxSpeed } = await import('./src/config.js');
            window.__pc = await import('./src/sim/planeContact.js');
            window.__dive = { state, plane, settings, mouse: settings.mouseSteering };
            settings.mouseSteering = false;
            respawnPlayer(new THREE.Vector3(-60, 290, 540), plane.quaternion);
            plane.quaternion.setFromEuler(new THREE.Euler(0.35, 0, 0, 'YXZ'));
            plane.updateMatrixWorld(true);
            state.speed = maxSpeed;
            state.pitchRate = state.rollRate = state.yawRate = 0;
        });
        // The wreck lies where it crashed until the fly-through's respawn 1.5 s later: it is read in the predicate call that first sees it
        const down = await page.waitForFunction(() => {
            const { state, plane } = window.__dive;
            if (!state._playerDown) return false;
            if (!window.__wreck) {
                const sw = window.__sw.solidWorld(), rec = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 };
                window.__pc.contactAt(sw.solids, plane.position.x, plane.position.y, plane.position.z, plane.quaternion.x, plane.quaternion.y, plane.quaternion.z, plane.quaternion.w, sw.now(), rec);
                window.__wreck = { p: plane.position.toArray(), id: rec.id };
            }
            return true;
        }, null, { timeout: 15000 }).then(() => true, () => false);
        const wreck = await page.evaluate(() => window.__wreck ?? null);
        const respawned = down && await page.waitForFunction(() => window.__dive.state._playerDown === false, null, { timeout: 3000 }).then(() => true, () => false);
        // The drawn blades follow the engine's clock (D-07). Read here, seconds after the room was entered, so blades left
        // at the angle they were built at would be far off: the page's angle and the engine's for this moment, read together
        // right after a frame. Within 50 ms of turning (three frames at 60 fps); a whole turn apart counts as none
        const blades = await page.evaluate(async () => {
            const { _roomDebug } = await import('./src/world/bedroom/index.js'), { fanAngle } = await import('./src/sim/solids.js'), { ARENAS } = await import('./src/net/arena.js');
            const { state, settings, mouse } = window.__dive, was = state._gameElapsed;
            settings.mouseSteering = mouse;
            await new Promise(done => { const tick = () => (state._gameElapsed > was ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick); });
            const fan = ARENAS.bedroom.fan;
            return { want: fanAngle(Date.now(), fan), angle: _roomDebug().bladesAngle, periodMs: fan.periodMs };
        });
        const turn = Math.PI * 2, off = Number.isFinite(blades.angle) ? Math.abs(blades.angle - blades.want) % turn : NaN, apart = Math.min(off, turn - off);
        const bladesFollow = apart < turn * 50 / blades.periodMs + 0.01;
        // Plan 02: the leaks the islands had in the room are gone. Read after seconds of room time and several rendered frames
        // (the dome's visibility is set per frame). The sea is the 12000 u plane, the dome the 3500 u sphere
        const leaks = await page.evaluate(async () => {
            const { heightAt } = await import('./src/world/terrain.js'), { lightBudgetStats } = await import('./src/effects/lightBudget.js'), { scene } = await import('./src/core/scene.js');
            const water = scene.children.find(c => c.geometry?.parameters?.width === 12000), dome = scene.children.find(c => c.geometry?.parameters?.radius === 3500);
            const lb = lightBudgetStats();
            return { heightAt: [heightAt(0, 0), heightAt(300, -600)], pooledOn: lb.pooledOn, paused: lb.paused, water: water ? water.visible : null, dome: dome ? dome.visible : null, fog: scene.fog.density };
        });
        const leaksGone = leaks.heightAt[0] === -50 && leaks.heightAt[1] === -50 && leaks.pooledOn === 0 && leaks.paused === true && leaks.water === false && leaks.dome === false && Math.abs(leaks.fog - 0.00025) < 1e-6;

        // Spawn and HUD. Every pose is read in ONE synchronous block (imports first, no await after): no frame runs between a
        // pose and its reading, so the plane cannot drift, crash or be moved by the fly-through's respawn timer meanwhile.
        // A pose is set directly, not through respawnPlayer (its safeHeading would turn away from what two poses must face).
        // Yaw 0 is north (+z), π/2 east (+x), π south (−z). The poses were measured against the engine in Node (the plan)
        const poses = await page.evaluate(async () => {
            const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js'), { maxSpeed } = await import('./src/config.js');
            const { respawnPlayer } = await import('./src/game/respawn.js'), { ARENAS, arenaSpawn } = await import('./src/net/arena.js');
            const { setRoomHold, roomHold } = await import('./src/world/solidWorld.js'), { updateFlightWarnings } = await import('./src/ui/threats.js');
            const { updateCivilianCollisions, civilianSites } = await import('./src/entities/civilians.js');
            const el = document.getElementById('flight-warning');
            const setPose = (x, y, z, yaw) => {
                plane.position.set(x, y, z); plane.quaternion.setFromEuler(new THREE.Euler(0, yaw, 0, 'YXZ')); plane.updateMatrixWorld(true); state.speed = maxSpeed;
            };
            const warn = (x, y, z, yaw) => { setPose(x, y, z, yaw); updateFlightWarnings(); return { text: el.textContent, hidden: el.hidden }; };
            // The spawn heading: Blue's centre start, held as enterRoom leaves the plane until the next placement
            setRoomHold(true);
            const s = arenaSpawn(ARENAS.bedroom, 1, 2);
            respawnPlayer(new THREE.Vector3(...s.p), new THREE.Quaternion(...s.q));
            const spawn = { q: plane.quaternion.toArray(), p: plane.position.toArray(), hold: roomHold() };
            // The civilians: the floor's centre, and a house of the islands that lies inside the room's footprint (if the seed has one)
            setPose(0, -45, 0, Math.PI); updateCivilianCollisions();
            const centreDown = state._playerDown;
            const houses = civilianSites().flatMap(site => (site.kind === 'lighthouse' ? [site] : site.houses)).filter(h => Math.abs(h.x) < 400 && Math.abs(h.z) < 800);
            let houseDown = false;
            if (houses.length) { setPose(houses[0].x, -45, houses[0].z, Math.PI); updateCivilianCollisions(); houseDown = state._playerDown; }
            const w = [warn(250, 765, -300, 0), warn(0, 300, 720, 0), warn(370, 450, 0, Math.PI / 2), warn(300, -40, 0, 0), warn(250, 450, -300, 0)];
            return { spawn, centreDown, houseDown, houses: houses.length, warnings: w, hp: state.planeHP };
        });
        const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.01);
        const warnTexts = poses.warnings.map(w => w.text);
        const warningsRight = warnTexts.join('|') === 'ALTITUDE LIMIT|OBSTACLE AHEAD|OBSTACLE AHEAD|PULL UP|' && poses.warnings[4].hidden === true && !warnTexts.includes('BOUNDARY — TURN BACK');
        const spawnKeeps = near(poses.spawn.q, [0, 1, 0, 0]) && poses.spawn.hold === false && near(poses.spawn.p, [0, 450, 720]);
        const civiliansSafe = poses.centreDown === false && poses.houseDown === false;

        // The round trip, the whole of it in ONE synchronous block (imports first): enter → leave → [what a rotation page does
        // to the islands: a marker flown, a replacement hoop and marker spawned] → enter → leave → enter. No frame runs in it,
        // so no effect mesh comes or goes between two counts of scene.children; only the last draw-call reading waits for a frame
        const trip = await page.evaluate(async () => {
            const R = await import('./src/entities/registry.js'), { tubes } = await import('./src/entities/tubes.js'), { _searchlights } = await import('./src/entities/fences.js');
            const { scene, renderer } = await import('./src/core/scene.js'), { state } = await import('./src/state.js'), { settings, overrideForSession } = await import('./src/core/settings.js');
            const { enterRoom, leaveRoom, _roomDebug } = await import('./src/world/bedroom/index.js'), { ARENAS } = await import('./src/net/arena.js');
            const { heightAt } = await import('./src/world/terrain.js'), { terrainFields } = await import('./src/world/terrain.js'), { lightBudgetStats } = await import('./src/effects/lightBudget.js');
            const { spawnSingleHoopWithMarker } = await import('./src/entities/collectibles.js'), { solidWorld } = await import('./src/world/solidWorld.js');
            const lists = { groundUnits: R.groundUnits, enemies: R.enemies, obstacles: R.obstacles, markers: R.markers, collectibles: R.collectibles, baseMarkers: R.baseMarkers, _flagMeshes: R._flagMeshes, tubes, _searchlights, airUnits: R.airUnits };
            const tables = { basesById: R.basesById, _fenceRegistry: R._fenceRegistry };
            const water = scene.children.find(c => c.geometry?.parameters?.width === 12000);
            const lengths = () => ({ ...Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])), ...Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, Object.keys(v).length])) });
            const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
            const t = {};
            const parked1 = _roomDebug().parked, D = _roomDebug().deltaLength, inRoom = scene.children.length, day = settings.timeOfDay;
            // A Settings change while the room's sky is held waits for the release (T-08.1-07)
            overrideForSession('timeOfDay', 'night');
            t.fogHeldAgainstSettings = Math.abs(scene.fog.density - 0.00025) < 1e-9;
            leaveRoom();
            t.fogAfterRelease = scene.fog.density; // night's 0.0013
            overrideForSession('timeOfDay', day);
            t.fogDay = scene.fog.density;
            t.islandsBack = solidWorld() === null && heightAt(terrainFields()[0].islet.x, terrainFields()[0].islet.z) > -49;
            t.lengths1 = lengths();
            t.lengthsMatch = Object.keys(parked1).every(k => t.lengths1[k] === parked1[k]);
            t.lightsBack = lightBudgetStats().paused === false; t.waterBack = water.visible === true;
            t.children1 = scene.children.length; t.childrenWant1 = inRoom - 1 + D;
            const obstacles1 = R.obstacles.slice(), markers1 = R.markers.slice();
            // What a rotation page does to the islands between two bedroom steps
            const flown = R.markers[0]; scene.remove(flown); R.markers.splice(0, 1);
            spawnSingleHoopWithMarker();
            const late = R.markers[R.markers.length - 1], hoop = late.userData.hoopMesh;
            t.pairDrawn = late.parent === scene && hoop.parent === scene && R.obstacles[R.obstacles.length - 1] === hoop;
            enterRoom(ARENAS.bedroom, { now: Date.now });
            const dbg2 = _roomDebug();
            t.entered2 = solidWorld() !== null && heightAt(0, 0) === -50 && hoop.parent === null && late.parent === null && R.obstacles.length === 0 && R.markers.length === 0 && dbg2.late === 2 && dbg2.deltaInScene === 0 && scene.children.length === inRoom;
            t.late = dbg2.late; t.children2 = scene.children.length; t.inRoom = inRoom;
            leaveRoom();
            t.back2 = hoop.parent === scene && late.parent === scene && R.obstacles[R.obstacles.length - 1] === hoop && R.markers[R.markers.length - 1] === late
                && R.markers.length === parked1.markers && R.obstacles.length === parked1.obstacles + 1;
            t.order2 = same(R.obstacles, [...obstacles1, hoop]) && same(R.markers, [...markers1.slice(1), late]); // the islands come back in the order they left
            t.flownBack = flown.parent !== null;
            t.children3 = scene.children.length; t.childrenWant3 = inRoom + D;
            enterRoom(ARENAS.bedroom, { now: Date.now });
            const was = state._gameElapsed;
            await new Promise(done => { const tick = () => (state._gameElapsed > was ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick); });
            t.calls = renderer.info.render.calls;
            return t;
        });
        const roundTrip = trip.fogHeldAgainstSettings && trip.fogAfterRelease === 0.0013 && trip.fogDay === 0.00085 && trip.islandsBack && trip.lengthsMatch && trip.lightsBack && trip.waterBack
            && trip.children1 === trip.childrenWant1 && trip.pairDrawn && trip.entered2 && trip.back2 && trip.order2 && trip.flownBack === false && trip.children3 === trip.childrenWant3 && trip.calls <= 40;
        const onDesk = down && wreck?.id === 'desk.top' && wreck.p[1] <= 250.5 && wreck.p[2] > 600 && wreck.p[2] < 695;
        const round = v => +v.toFixed(1);
        return { arena: room.arena, start: room.start.map(round), registries: r, parked: room.dbg.parked, deltaLength: room.dbg.deltaLength, deltaInScene: room.dbg.deltaInScene,
            drawGroupChildren: room.dbg.drawGroupChildren, children: room.children, calls: room.calls, triangles: room.triangles,
            bladesAngle: blades.angle, bladesApart: apart,
            down, wreck: wreck?.id ?? null, wreckAt: wreck ? wreck.p.map(round) : null, respawned,
            heightAt: leaks.heightAt[0], pooledOn: leaks.pooledOn, water: leaks.water, dome: leaks.dome, fog: leaks.fog,
            spawn: { q: poses.spawn.q.map(round), p: poses.spawn.p.map(round), hold: poses.spawn.hold }, civilians: { centreDown: poses.centreDown, houseDown: poses.houseDown, housesInRoom: poses.houses },
            warnings: warnTexts, warningHidden: poses.warnings[4].hidden,
            roundTrip, late: trip.late, flownBack: trip.flownBack, trip: { children: [trip.inRoom, trip.children1, trip.childrenWant1, trip.children2, trip.children3, trip.childrenWant3], fog: [trip.fogAfterRelease, trip.fogDay], calls: trip.calls, lengths: trip.lengths1 },
            pass: room.arena === 'bedroom' && room.dbg.active && inRoom && parked && cheap && bladesFollow && onDesk && respawned
                && leaksGone && spawnKeeps && civiliansSafe && warningsRight && roundTrip && trip.late === 2 && trip.flownBack === false };
    },
    // Phase 8.1 (D-05, D-06): what the room does to the player's plane, on the ?bedroom page — the desk kills, the gap under
    // the bed is flyable, the mattress forgives, the ceiling kills, and the chase camera stays inside the room. Five
    // straight flights flown by the page's own frame loop, the attitude HELD from the first frame to the contact: mouse
    // steering is off for the whole probe (with the cursor at rest it levels the nose), no key is held and every rate is 0
    // (a rate given once would decay: it is not a held attitude). Yaw 0 is north (+z); a POSITIVE pitch is nose DOWN
    // (flight.js: plane.rotateX, forward = local +z). Each flight was flown in Node against the same engine first (the
    // phase's plan 03); the comments give what that run measured.
    async bedroomCollides(page) {
        await page.goto(page.url().replace(/\?.*$/, '?bedroom&autostart&seed=4242'), { waitUntil: 'load' });
        await page.evaluate(async () => { window.__sw = await import('./src/world/solidWorld.js'); }); // its own wait, as bedroomFlythrough: a parked page has no island units
        await page.waitForFunction(() => window.__sw.solidWorld() !== null, null, { timeout: 60000 });
        const softHp = await page.evaluate(async () => { // → SOFT_CONTACT.hp: what one touch of something soft costs
            const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js'), { plane } = await import('./src/player/plane.js');
            const { respawnPlayer } = await import('./src/game/respawn.js'), { maxSpeed } = await import('./src/config.js'), { camera } = await import('./src/core/scene.js');
            const pc = await import('./src/sim/planeContact.js'), { SOFT } = await import('./src/sim/solids.js'), { ARENAS } = await import('./src/net/arena.js');
            const blank = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 });
            const bc = window.__bc = { state, plane, camera, settings, mouse: settings.mouseSteering, wreck: null, soft: null, cam: null, at: 0 };
            settings.mouseSteering = false;
            const under = ARENAS.bedroom.passages.find(g => g.id === 'underBed').box;
            bc.underBed = { x: (under.min[0] + under.max[0]) / 2, y: (under.min[1] + under.max[1]) / 2, from: under.min[2] + 12, to: under.max[2] + 13 }; // the box's z centre line: in 12 u north of the headboard's face, out past the bed's open north face
            /** One flight's start, in ONE synchronous block (no frame runs between its lines). The attitude is set after the
             *  respawn, which answers a heading of its own (safeSpawn.js), and the spawn grace is ended: damagePlayer does nothing in it. */
            bc.place = (pos, yaw, pitch) => {
                bc.wreck = bc.soft = bc.cam = null;
                respawnPlayer(new THREE.Vector3(...pos), plane.quaternion);
                plane.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
                plane.updateMatrixWorld(true);
                state.speed = maxSpeed;
                state.pitchRate = state.rollRate = state.yawRate = 0;
                state._graceTimer = 0;
                bc.at = state._gameElapsed;
            };
            /** Is the plane down? The wreck — where, and what the contact shape touches there — is read in the call that first sees it: the fly-through moves the plane 1.5 s later. */
            bc.seeWreck = () => {
                if (!state._playerDown) return false;
                if (!bc.wreck) {
                    const sw = window.__sw.solidWorld(), rec = blank(), p = plane.position, q = plane.quaternion;
                    pc.contactAt(sw.solids, p.x, p.y, p.z, q.x, q.y, q.z, q.w, sw.now(), rec);
                    bc.wreck = { p: p.toArray(), id: rec.id, ny: rec.ny };
                }
                return true;
            };
            /** Has the plane lost HP (or gone down)? In the call that first sees it: where the plane is, and what a sphere 1 u wider than its centre's touches there. */
            bc.seeSoft = () => {
                if (bc.seeWreck()) return true;
                if (state.planeHP >= state.maxHP) return false;
                if (!bc.soft) {
                    const sw = window.__sw.solidWorld(), rec = blank(), p = plane.position;
                    sw.solids.hit(p.x, p.y, p.z, pc.HUMAN.r + 1, sw.now(), rec);
                    bc.soft = { p: p.toArray(), kind: rec.kind, id: rec.id, soft: rec.kind === SOFT, hp: state.planeHP, maxHp: state.maxHP, speed: state.speed, frames: state._gameElapsed - bc.at };
                }
                return true;
            };
            /** Have `frames` simulated frames passed since the placement? The camera and the plane are read together in the call that first sees it. */
            bc.seeCamera = frames => {
                if (state._gameElapsed - bc.at < frames) return false;
                if (!bc.cam) bc.cam = { y: camera.position.y, at: camera.position.toArray(), planeY: plane.position.y, down: state._playerDown };
                return true;
            };
            return pc.SOFT_CONTACT.hp;
        });
        const place = (pos, yaw, pitch) => page.evaluate(([p, a, b]) => window.__bc.place(p, a, b), [pos, yaw, pitch]);
        const until = (test, timeout = 15000, arg = null) => page.waitForFunction(test, arg, { timeout }).then(() => true, () => false);
        const read = () => page.evaluate(() => { const { state, plane, wreck, soft, cam } = window.__bc; return { down: state._playerDown, hp: state.planeHP, maxHp: state.maxHP, p: plane.position.toArray(), wreck, soft, cam }; });
        /** After a flight that ended down: the fly-through's own respawn (1.5 s) must have happened before the next placement, or its timer moves the plane in mid-flight. */
        const flownOut = async () => { if ((await read()).down) await until(() => window.__bc.state._playerDown === false, 3000); };

        // 1. The desk: north, 20° nose down onto the bare slab [down at frame 130, the wreck at (−60, 249.8, 650.2)]
        await place([-60, 290, 540], 0, 0.35);
        const deskDown = await until(() => window.__bc.seeWreck()), deskRun = await read();
        const desk = deskDown && deskRun.wreck?.id === 'desk.top' && deskRun.wreck.p[1] <= 250.5 && deskRun.wreck.p[2] > 600 && deskRun.wreck.p[2] < 695; // short of the keyboard (z 700) and the monitor (z 760)
        await flownOut();

        // 2. Under the bed: level, north, along the middle of the gap from the headboard to the open north face — 41 u under
        // the frame and 41 u over the floor [out at frame 702, 11.7 s: with no throttle the speed decays from 0.8 to 0.45]
        const gap = await page.evaluate(() => window.__bc.underBed);
        await place([gap.x, gap.y, gap.from], 0, 0);
        const bedOut = await until(to => window.__bc.plane.position.z > to || window.__bc.state._playerDown, 30000, gap.to), bedRun = await read();
        const underBed = bedOut && bedRun.down === false && bedRun.hp === bedRun.maxHp && bedRun.p[2] > gap.to && Math.abs(bedRun.p[1] - gap.y) <= 0.5; // it flew THE GAP: a plane that came out over the bed did not
        await flownOut();

        // 3. The mattress: north, 8.6° nose down, from 20 u over the bedding [first contact bed.mattress at frame 138, at
        // (−150, 117.9, −587.1); pushed out to y 118.5; HP 100 → 92]. One touch: after the push the plane skims 0.5 u clear,
        // so two seconds later it has lost nothing more
        await place([-150, 135, -700], 0, 0.15);
        const softSeen = await until(() => window.__bc.seeSoft()), softRun = await read(), soft = softRun.soft;
        const skimmed = softSeen && await until(() => window.__bc.state._gameElapsed - window.__bc.at >= 120 + (window.__bc.soft?.frames ?? 1e9) || window.__bc.state._playerDown), later = await read();
        const mattress = softSeen && softRun.down === false && !!soft && soft.hp === soft.maxHp - softHp && soft.soft === true && soft.id === 'bed.mattress' && soft.p[1] >= 118
            && skimmed && later.down === false && later.hp === soft.hp; // SOFT_CONTACT.hp, once
        await flownOut();

        // 4. The ceiling: north, 20° nose UP, 390 u from the fan's axis — never over the blade disc, nor near the rod
        // [down at frame 289, the wreck at (250, 772.1, −102.5)]: the ceiling's own face, and no clamp held the plane lower
        await place([250, 700, -300], 0, -0.35);
        const ceilDown = await until(() => window.__bc.seeWreck()), ceilRun = await read();
        const ceiling = ceilDown && ceilRun.wreck?.id === 'room' && ceilRun.wreck.ny === -1 && ceilRun.wreck.p[1] >= 771;
        await flownOut();

        // 5. The camera: level, north, 6 u under the ceiling — free air. The chase offset alone puts the camera 8 u over
        // the plane: at y 777, above the ceiling (775), and two seconds of the chase lerp bring it there. On the boom the
        // 1.5 u sweep from the plane meets the shell at 0.5625 of the way and the camera is held at y 772.99
        await place([250, 769, -300], 0, 0);
        const camSeen = await until(() => window.__bc.seeCamera(120)), camRun = await read(), cam = camRun.cam;
        const cameraInside = camSeen && !!cam && cam.down === false && cam.y < 774 && cam.y > cam.planeY;

        await page.evaluate(() => { window.__bc.settings.mouseSteering = window.__bc.mouse; });
        const round = v => +v.toFixed(1);
        return { pass: desk && underBed && mattress && ceiling && cameraInside,
            desk, underBed, mattress, ceiling, cameraInside,
            hpAfterMattress: soft?.hp ?? null, fullHp: soft?.maxHp ?? null, softHp,
            wrecks: { desk: deskRun.wreck?.id ?? null, ceiling: ceilRun.wreck?.id ?? null }, softId: soft?.id ?? null, cameraY: cam ? +cam.y.toFixed(2) : null,
            deskAt: deskRun.wreck ? deskRun.wreck.p.map(round) : null, ceilingAt: ceilRun.wreck ? ceilRun.wreck.p.map(round) : null, ceilingNormalY: ceilRun.wreck?.ny ?? null,
            underBedAt: bedRun.p.map(round), underBedHp: bedRun.hp,
            mattressAt: soft ? soft.p.map(round) : null, mattressFrames: soft ? Math.round(soft.frames) : null, mattressSpeed: soft ? +soft.speed.toFixed(3) : null, hpTwoSecondsLater: later ? later.hp : null,
            planeY: cam ? round(cam.planeY) : null };
    },
    // D-08 / D-09 (phase 8.1, plan 04): furniture is cover for the player's weapons. Eight steps on the ?bedroom page, one per
    // behaviour: bullets stop on a hard and on a soft solid; a lock needs line of sight, and a missile in cruise loses it when
    // its target goes behind cover; a bomb bursts on the bedding and on the bare floor; napalm leaves a patch on a top and none
    // on a wall. Every step begins with ONE synchronous block (place the plane, then call the weapon function itself: none of
    // them checks ammo), so no frame runs between the placement and the shot; a projectile that has burst has left its array
    // and the scene and keeps its position, so it is read from a reference kept when it was fired. What a step asserts is read
    // in the predicate call that first sees the event. Each pose and limit was measured first in Node, on the real engine, with
    // the integrators of projectiles.js and weapons.js (the plan's <verification>); the comments give those numbers [frame].
    async bedroomShots(page) {
        await page.goto(page.url().replace(/\?.*$/, '?bedroom&autostart&seed=4242'), { waitUntil: 'load' });
        await page.evaluate(async () => { window.__sw = await import('./src/world/solidWorld.js'); }); // its own wait, as bedroomCollides
        await page.waitForFunction(() => window.__sw.solidWorld() !== null, null, { timeout: 60000 });
        await page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js'), { plane } = await import('./src/player/plane.js');
            const { respawnPlayer } = await import('./src/game/respawn.js'), { maxSpeed } = await import('./src/config.js'), { scene } = await import('./src/core/scene.js');
            const W = await import('./src/combat/weapons.js'), R = await import('./src/entities/registry.js'), C = await import('./src/entities/contract.js');
            const bs = window.__bs = { state, plane, settings, mouse: settings.mouseSteering, kept: null, seen: null, before: null, target: null };
            settings.mouseSteering = false; // with the cursor at rest it would level the nose; no key is held either
            /** One start, in ONE synchronous block. Yaw 0 is north (+z), pi/2 east (+x); a positive pitch is nose down. The attitude is set after the respawn, which answers a heading of its own. */
            const place = (pos, yaw, pitch, speed = 0.3) => {
                bs.kept = bs.seen = null;
                respawnPlayer(new THREE.Vector3(...pos), plane.quaternion);
                plane.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
                plane.updateMatrixWorld(true);
                state.speed = speed;
                state.pitchRate = state.rollRate = state.yawRate = 0;
            };
            const fresh = () => new Set(R.napalmPatches);
            const toTarget = pos => bs.target.group.position.set(...pos);
            bs.maxSpeed = maxSpeed;
            bs.shootBullets = (pos, yaw, pitch) => { place(pos, yaw, pitch); for (let i = 0; i < 5; i++) W.fireBullet(); bs.kept = R.bullets.slice(-5); };
            bs.seeBullets = () => {
                if (R.bullets.length !== 0) return false;
                bs.seen = bs.kept.map(b => b.position.z);
                return true;
            };
            /** A proxy air unit shaped as src/mp/bots.js builds a server bot's: ai.js leaves it alone, a hit goes to proxy.damage. */
            bs.addTarget = () => {
                bs.target = { id: 'probe-target', type: 'fighter', group: new THREE.Object3D(), hp: 100, maxHp: 100, xpValue: 0, collisionRadius: 10, wingHalfSpan: 14, wingR: 5, wingType: 'q', isHostile: true, baseId: null, label: null, userData: { baseId: null }, shootCooldown: 0, proxy: { damage() {}, ram() {} } };
                scene.add(bs.target.group); R.airUnits.push(bs.target);
            };
            bs.removeTarget = () => {
                const i = R.airUnits.indexOf(bs.target);
                if (i >= 0) R.airUnits.splice(i, 1);
                scene.remove(bs.target.group); bs.target = null;
            };
            /** The lock and the reticle's candidates for a target at `at`, the plane placed north and level 600 u down the room. */
            bs.lockAt = at => {
                toTarget(at);
                const fwd = plane.getWorldDirection(new THREE.Vector3());
                return { locked: C.lockTarget(plane.position, fwd) === bs.target, listed: [...C.missileTargets()].includes(bs.target) };
            };
            bs.lockSteps = (start, hidden, visible) => {
                place(start, 0, 0);
                bs.addTarget();
                const h = bs.lockAt(hidden), v = bs.lockAt(visible);
                bs.removeTarget();
                return { h, v };
            };
            bs.shootMissiles = (start, near, far) => {
                place(start, 0, 0);
                bs.addTarget(); toTarget(near);
                W.fireMissile();
                bs.kept = R.missiles.slice(-2);
                const launched = bs.kept.length === 2 && bs.kept.every(m => !!m.target);
                toTarget(far); // in the same block: the target goes behind the monitor before any frame runs
                return launched;
            };
            bs.seeMissiles = () => {
                if (R.missiles.length !== 0) return false;
                bs.seen = bs.kept.map(m => ({ target: m.target, y: m.position.y }));
                bs.removeTarget();
                return true;
            };
            bs.dropBombs = (pos, speed) => { place(pos, 0, 0, speed); W.dropBomb(); bs.kept = R.bombs[R.bombs.length - 1]; };
            bs.seeBomb = () => {
                if (R.bombs.length !== 0) return false;
                bs.seen = { y: bs.kept.position.y };
                return true;
            };
            bs.dropNapalms = (pos, yaw, speed) => { bs.before = fresh(); place(pos, yaw, 0, speed); W.dropNapalm(); };
            bs.seeNapalm = () => {
                if (R.napalmBombs.length !== 0) return false;
                const made = R.napalmPatches.filter(p => !bs.before.has(p)); // the earlier drop's patches expire during a later wait
                bs.seen = { count: made.length, ys: made.map(p => p.pos.y) };
                return true;
            };
        });
        const go = (name, ...args) => page.evaluate(([n, a]) => window.__bs[n](...a), [name, args]);
        const until = (name, timeout = 15000) => page.waitForFunction(n => window.__bs[n](), name, { timeout }).then(() => page.evaluate(() => window.__bs.seen), () => null);
        const round = (v, d = 1) => +v.toFixed(d);

        // 1. Bullets on something hard: north, level, 110 u south of the monitor's face (z 760). All five stop on `monitor`
        // [frame 60, z 761.0]; one the room does not stop flies its 150 frames, 270 u, to z 923
        await go('shootBullets', [0, 320, 650], 0, 0);
        const hardZ = await until('seeBullets'), bulletMaxZ = hardZ && Math.max(...hardZ);
        // 2. Bullets on something soft: 40 u over the bedding, 80 u south of the plush toy. They stop on `plush` [frame 43,
        // z -539.6; unstopped -347]
        await go('shootBullets', [-300, 155, -620], 0, 0);
        const softZ = await until('seeBullets'), softBulletMaxZ = softZ && Math.max(...softZ);
        // 3. The lock needs line of sight: the target straight ahead, 207 u away behind the monitor (the sight line meets it
        // 155 u out) is neither locked nor listed; at 120 u, over the keyboard, with the line free, it is both
        const lock = await go('lockSteps', [0, 320, 600], [0, 320, 807], [0, 320, 720]);
        const lockHidden = lock.h.locked || lock.h.listed, lockVisible = lock.v.locked && lock.v.listed;
        // 4. A missile loses its lock: locked at launch (target at 120 u), then the target goes behind the monitor in the same
        // block. The drop phase [22 frames] does not home; the lock is dropped on the first cruise frame; both missiles burst
        // on `desk.top` at about y 247.8 [frame 64]. A missile that kept its target flies on at y 320 and never touches the slab
        const launched = await go('shootMissiles', [0, 320, 600], [0, 320, 720], [0, 320, 807]);
        const missiles = await until('seeMissiles'), missileY = missiles && Math.max(...missiles.map(m => m.y));
        const lockLost = launched && !!missiles && missiles.length === 2 && missiles.every(m => m.target === null) && missileY < 260;
        // 5. A bomb on the bed: it bursts on `bed.mattress` [frame 207, y 115.9]; one the mattress does not stop falls to y -48
        await go('dropBombs', [0, 300, -650], 0.3);
        const bedBomb = await until('seeBomb'), bombBedY = bedBomb && bedBomb.y;
        // 6. A bomb on the bare floor: the strip along the east wall, nothing stands on it [frame 215, y -48]
        await go('dropBombs', [300, 150, 0], 0.3);
        const floorBomb = await until('seeBomb'), bombFloorY = floorBomb && floorBomb.y;
        // 7. Napalm on the desk top at the speed respawnPlayer gives: all fifty orbs land on `desk.top` [frames 141 to 155], so
        // fifty patches, each at the slab's height + 0.2. (At the plane's full speed the orbs carry on to the keyboard and the
        // monitor, and as few as 6 of the 50 land on the bare slab)
        await go('dropNapalms', [0, 330, 600], 0, 0.3);
        const top = await until('seeNapalm'), napalmPatches = top && top.count;
        const napalmTopY = top && top.ys.length ? round(top.ys.reduce((a, y) => a + y, 0) / top.ys.length) : null;
        const topFlat = !!top && top.ys.every(y => Math.abs(y - 247.2) <= 0.05);
        // 8. Napalm against a wall: east, 32.5 u from the east wall at full speed. Every orb meets `room` on the wall's face
        // [frames 25 to 82], normal (-1, 0, 0): no patch. (The plane meets that wall at frame 38; nothing is read from it)
        const maxSpeed = await page.evaluate(() => window.__bs.maxSpeed);
        await go('dropNapalms', [380, 450, 0], Math.PI / 2, maxSpeed);
        const wall = await until('seeNapalm'), napalmWallPatches = wall && wall.count;
        // the crash of step 8 is put right by the fly-through's respawn; wait for it so the page is left as it was found
        await page.waitForFunction(() => window.__bs.state._playerDown === false, null, { timeout: 5000 }).catch(() => {});
        await page.evaluate(() => { window.__bs.settings.mouseSteering = window.__bs.mouse; });
        const pass = hardZ !== null && bulletMaxZ < 765 && softZ !== null && softBulletMaxZ < -535 && lockHidden === false && lockVisible === true && lockLost === true
            && bedBomb !== null && bombBedY > 110 && floorBomb !== null && bombFloorY < -40 && napalmPatches === 50 && topFlat && napalmWallPatches === 0;
        return { pass, bulletMaxZ: bulletMaxZ && round(bulletMaxZ), softBulletMaxZ: softBulletMaxZ && round(softBulletMaxZ), lockHidden, lockVisible, lockLost,
            missileY: missileY && round(missileY), bombBedY: bombBedY && round(bombBedY), bombFloorY: bombFloorY && round(bombFloorY), napalmPatches, napalmTopY, napalmWallPatches };
    },
    // Phase 8.1 (plan 08): while a room is active the minimap's terrain layer is the room's floor plan, and the islands' relief
    // is back when it is left. Every reading is made where the layer alone decides the pixel: on a canvas of the probe's own
    // (the layer drawn the way minimap.js draws it, centred on a world point, unturned, and the pixel it lays that point on),
    // or right after the probe has called the minimap's two functions itself — nothing waits for a frame, the radar's sweep,
    // a blip or the player's arrow (drawn over the centre of #minimap). The points were worked out on the real room data:
    // what is on top at each, by "the highest primitive whose footprint holds the point", is the same within 20 u.
    //   bare floor [300, 0], [330, -600], [150, 500] · the desk's top (247) [-150, 650] · the mattress (115, soft) [150, -500], [-330, -600]
    // The two pairs ([-330, -600] / [330, -600] and [150, -500] / [150, 500]) are what a mirrored x or a mirrored z would exchange.
    async bedroomMinimapPlan(page) {
        await page.goto(page.url().replace(/\?.*$/, '?bedroom&autostart&seed=4242'), { waitUntil: 'load' });
        await page.evaluate(async () => { window.__sw = await import('./src/world/solidWorld.js'); }); // its own wait, as bedroomFlythrough
        await page.waitForFunction(() => window.__sw.solidWorld() !== null, null, { timeout: 60000 });
        const r = await page.evaluate(async () => {
            const { drawTerrainLayer, terrainMapStats } = await import('./src/ui/terrainMap.js'), { updateRadarSnapshot, updateMinimap } = await import('./src/ui/minimap.js');
            const { bakeFloorPlan, FLOOR_PLAN } = await import('./src/world/bedroom/floorPlan.js'), { enterRoom, leaveRoom, _roomDebug } = await import('./src/world/bedroom/index.js');
            const { ARENAS } = await import('./src/net/arena.js'), { TEAMS } = await import('./src/net/protocol.js'), { MINIMAP_VIEW_RANGE } = await import('./src/config.js');
            const rgba = (canvas, i, j) => Array.from(canvas.getContext('2d').getImageData(i, j, 1, 1).data);
            const css = c => { const k = document.createElement('canvas'); k.width = k.height = 1; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return rgba(k, 0, 0).slice(0, 3); };
            const near = (a, b, tol) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
            // the minimap's terrain layer, drawn as minimap.js does it, centred on (x, z): whether it answered true and the pixel it lays that point on
            const at = (x, z) => {
                const k = document.createElement('canvas'); k.width = k.height = 400;
                const g = k.getContext('2d');
                g.setTransform(1, 0, 0, 1, 200, 200);
                const drawn = drawTerrainLayer(g, { x, z }, 200 / MINIMAP_VIEW_RANGE, 0);
                return { drawn, px: rgba(k, 200, 200) };
            };
            const opaque = () => {
                updateRadarSnapshot(); updateMinimap();
                const d = document.getElementById('minimap').getContext('2d').getImageData(0, 0, 400, 400).data;
                let n = 0;
                for (let i = 3; i < d.length; i += 4) if (d[i] === 255) n++;
                return n;
            };
            const arena = ARENAS.bedroom, plan = bakeFloorPlan(arena);
            const bakePx = (x, z) => rgba(plan.image, Math.round((x - plan.x0) / plan.step), Math.round((z - plan.z0) / plan.step));
            const rgb = a => a.slice(0, 3);

            // 1. The bake
            const size = [plan.image.width, plan.image.height];
            const geometry = plan.step === 2.0625 && plan.x0 === -412.5 && plan.z0 === -825;
            const floor = rgb(bakePx(300, 0)), desk = rgb(bakePx(-150, 650)), beddingA = rgb(bakePx(150, -500)), beddingB = rgb(bakePx(-330, -600));
            const floorE = rgb(bakePx(330, -600)), floorN = rgb(bakePx(150, 500));
            const flagSites = [bakePx(0, -650), bakePx(0, 650)].map(rgb);
            const wallPx = rgb(rgba(plan.image, 0, 400)), insidePx = rgb(rgba(plan.image, 3, 400));
            const warm = c => near(c, [138, 102, 66], 2) && c[0] > c[1] && c[1] > c[2];
            const checks = {
                geometry,
                floor: near(floor, [46, 44, 42], 0) && near(floor, css(FLOOR_PLAN.floor), 0),
                desk: Math.max(...desk) - Math.min(...desk) <= 1 && Math.abs(desk[0] - 122) <= 2,
                bedding: warm(beddingA) && warm(beddingB),
                floors: near(floorE, floor, 0) && near(floorN, floor, 0),
                flags: near(flagSites[0], css(TEAMS[0].css), 0) && near(flagSites[1], css(TEAMS[1].css), 0),
                wall: near(wallPx, css(FLOOR_PLAN.wall), 0) && near(insidePx, floor, 0),
            };

            // 2. The layer, in the room
            const inRoom = { layer: terrainMapStats().layer, floorPlan: _roomDebug().floorPlan, active: _roomDebug().active };
            const lay = pts => pts.map(([x, z]) => { const a = at(x, z); return a.drawn && a.px[3] === 255 && near(rgb(a.px), bakePx(x, z).slice(0, 3), 3); });
            const sameOnLayer = lay([[300, 0], [-150, 650], [-330, -600], [150, -500]]);
            const mirrorX = lay([[-330, -600], [330, -600]]).every(Boolean);
            const mirrorZ = lay([[150, -500], [150, 500]]).every(Boolean);
            const outside = at(600, 0), opaqueRoom = opaque();

            // 3. Back on the islands and in again, in one synchronous block (no frame flies the plane over the islands)
            leaveRoom();
            const layerOff = terrainMapStats().layer === false;
            const relief = at(600, 0), opaqueIslands = opaque();
            enterRoom(ARENAS.bedroom, { now: Date.now });
            const layerBack = terrainMapStats().layer === true, floorAgain = at(300, 0);
            return {
                size, checks, inRoom, sameOnLayer, mirrorX, mirrorZ, floor, desk, bedding: [beddingA, beddingB], flags: flagSites, wall: wallPx,
                outsideDrawn: outside.drawn, outsideAlpha: outside.px[3], opaqueRoom,
                layerOff, reliefDrawn: relief.drawn, reliefAlpha: relief.px[3], opaqueIslands, layerBack, floorAgain: near(floorAgain.px.slice(0, 3), floor, 3) && floorAgain.px[3] === 255,
            };
        });
        const pass = r.size[0] === 400 && r.size[1] === 800 && Object.values(r.checks).every(Boolean)
            && r.inRoom.layer && r.inRoom.floorPlan && r.inRoom.active && r.sameOnLayer.every(Boolean) && r.mirrorX && r.mirrorZ
            && r.outsideDrawn && r.outsideAlpha === 0 && r.opaqueRoom >= 30000
            && r.layerOff && r.reliefDrawn && r.reliefAlpha > 100 && r.opaqueIslands < 10000 && r.layerBack && r.floorAgain;
        return { pass, ...r };
    },
    // Phase 8.1 gap closure (D-15): the hold between a world swap and the plane's next placement, on its ENTERING side — a
    // room in force and the hold set, the state enterRoom() leaves — read on a page that can crash: the ?bedroom fly-through
    // has respawn on and no ?invulnerable, and its room is the real one (the engine createSolids built).
    // updatePhysics is called directly on the plane standing in the middle of the desk's slab (16 u of something hard):
    // with the hold released that is a crash, with the hold set the plane flies on, unmoved — which is true only while the
    // hold is asked BEFORE the room's branch of the boundary block. A held plane handed to the islands' statements
    // instead is not downed either, but ends at y 148 with a pitch rate: heldY and heldPitch are there for that.
    // The whole of it is ONE synchronous block (imports first, no await after): no frame runs between a pose and its
    // reading. A reading is: revive, set the hold, pose, updatePhysics(1), read, release the hold.
    bedroomEnterHold: Object.assign(async page => {
        await page.evaluate(async () => { window.__sw = await import('./src/world/solidWorld.js'); }); // its own wait, as bedroomFlythrough: a parked page has no island units
        await page.waitForFunction(() => window.__sw.solidWorld() !== null, null, { timeout: 60000 });
        const r = await page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { plane } = await import('./src/player/plane.js'), { settings } = await import('./src/core/settings.js');
            const { solidWorld, setRoomHold } = await import('./src/world/solidWorld.js'), { updatePhysics } = await import('./src/player/flight.js');
            const { contactAt, HARD } = await import('./src/sim/planeContact.js'), { ARENAS } = await import('./src/net/arena.js');
            const { minSpeed } = await import('./src/config.js'), { RULES } = await import('./src/game/rules.js'), { DEBUG_PARAMS } = await import('./src/debug/params.js');
            const sw = solidWorld(), arena = sw?.arena.id ?? null;
            const paused = state.isPaused, mouse = settings.mouseSteering;
            state.isPaused = true;
            settings.mouseSteering = false; // with the cursor at rest it levels the nose
            const revive = () => { state._playerDown = false; plane.visible = true; state.planeHP = state.maxHP; state._graceTimer = 0; };
            const pose = ([x, y, z]) => {
                plane.position.set(x, y, z); plane.quaternion.set(0, 0, 0, 1); plane.updateMatrixWorld(true);
                state.speed = minSpeed; state.pitchRate = state.rollRate = state.yawRate = 0;
            };
            const slab = ARENAS.bedroom.solids.find(s => s.id === 'desk.top');
            const INSIDE = slab.min.map((v, i) => (v + slab.max[i]) / 2), FREE = [250, 450, -300]; // [0, 239, 709.5]; free air (plan 02's control pose)
            // The precondition: the room's own engine calls INSIDE hard, and names the slab
            const rec = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 };
            const hard = !!sw && contactAt(sw.solids, INSIDE[0], INSIDE[1], INSIDE[2], 0, 0, 0, 1, sw.now(), rec) === HARD, hardId = rec.id;
            const reading = (at, hold) => {
                revive(); setRoomHold(hold); pose(at);
                updatePhysics(1);
                const seen = { down: state._playerDown === true, y: plane.position.y, pitch: state.pitchRate }; // read before the hold is released
                setRoomHold(false);
                return seen;
            };
            const freeDown = reading(FREE, false).down; // the negative control: the procedure itself downs nothing
            const control = reading(INSIDE, false).down;
            const held = reading(INSIDE, true);
            const again = reading(INSIDE, false).down;  // the room's test sees the plane again the moment the hold is gone
            // Leave the page as it was. The fly-through's own respawn, 1.5 s after a wreck, then puts the plane at Red's start
            revive(); setRoomHold(false); pose(FREE);
            settings.mouseSteering = mouse; state.isPaused = paused;
            return { arena, vulnerable: DEBUG_PARAMS.invulnerable === false && RULES.respawn === true, at: INSIDE, hard, hardId, freeDown, control,
                held: held.down, heldY: held.y, heldPitch: held.pitch, again, gameOver: state.isGameOver };
        });
        const pass = r.arena === 'bedroom' && r.vulnerable && r.hard && r.hardId === 'desk.top' && r.freeDown === false && r.control === true
            && r.held === false && Math.abs(r.heldY - r.at[1]) < 0.1 && r.heldPitch === 0 && r.again === true && r.gameOver === false;
        return { ...r, pass };
    }, { query: '?bedroom&autostart&seed=4242' }),
    // Phase 8.1 gap closure (D-15, D-04): every function that can take a crash off the plane's pose stands still while the
    // plane is held — and each has its control: the very call that downs the plane with the hold released leaves it flying
    // with the hold set. A single-player page that can crash, with bases, towers, buildings and sea stacks; no room module
    // is loaded. The hold is set through the seam itself (setRoomHold) — the state leaveRoom() leaves: solidWorld() null and
    // the hold set. Where a reading needs a room in force, it is a stand-in: an object with the two members
    // resolveCollisions reads off a room (for the player's bullets), put in force for ONE reader call and taken out right
    // after it. It stands for a room whose registries are not empty — a real room's are its own flags' two masts in
    // `obstacles`, tested by the very cone line that tests a sea stack. updatePhysics is never called with it in force
    // (the room's contact test needs a real engine: that reading is bedroomEnterHold's).
    //   terrain    updatePhysics(1)             8 u under the ground at an islet's centre
    //   obstacle   resolveCollisions()          inside a sea stack, 30 % of the way up its cone (that test reads plane.position)
    //   civilians  updateCivilianCollisions()   1.5 u over the ground at a house or a lighthouse
    //   perimeter  updateBasePerimeters()       6 u under a fence tower's lamp (a control tower's lamp is no fence tower: passed over)
    //   alarm      updateBasePerimeters()       12 u over a hangar: low inside a compound, its alarm trips
    //   clamp      updatePhysics(1)             open sea, 300 u over the islands' ceiling: pulled to ceilingLevel − 2 and pitched
    // For each of the first four the first candidate that downs the plane with the hold released is the control; a reader
    // with none fails the probe. ONE synchronous block (imports first, no await after): no frame runs between a pose and
    // its reading. A reading is: revive, set the hold, pose, [the stand-in in force], the reader, [the stand-in out], read.
    bedroomHoldReaders: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { plane } = await import('./src/player/plane.js'), { settings } = await import('./src/core/settings.js');
            const { RULES, setRules } = await import('./src/game/rules.js'), { setRoomHold, setSolidWorld, solidWorld } = await import('./src/world/solidWorld.js');
            const { updatePhysics } = await import('./src/player/flight.js'), { resolveCollisions } = await import('./src/combat/collision.js');
            const { updateCivilianCollisions, civilianSites } = await import('./src/entities/civilians.js'), { updateBasePerimeters, _searchlights } = await import('./src/entities/fences.js');
            const { heightAt, terrainFields } = await import('./src/world/terrain.js'), { obstacles, groundUnits, _fenceRegistry } = await import('./src/entities/registry.js');
            const { groundUnitWorldPos } = await import('./src/combat/damage.js'), { ceilingLevel, minSpeed } = await import('./src/config.js');
            const seam = solidWorld() === null;
            const respawn = RULES.respawn, mouse = settings.mouseSteering;
            state.isPaused = true;          // the frame loop simulates nothing meanwhile
            setRules({ respawn: true });    // a crash is a wreck (state._playerDown), never the end of the run
            settings.mouseSteering = false; // with the cursor at rest it levels the nose
            const revive = () => { state._playerDown = false; plane.visible = true; state.planeHP = state.maxHP; state._graceTimer = 0; };
            const pose = ([x, y, z]) => {
                plane.position.set(x, y, z); plane.quaternion.set(0, 0, 0, 1); plane.updateMatrixWorld(true);
                state.speed = minSpeed; state.pitchRate = state.rollRate = state.yawRate = 0;
            };
            const STAND_IN = { solids: { segment: () => 0 }, now: () => 0 };
            /** One reader call on the plane at `at`: held or not, with the stand-in room in force or not. */
            const call = (reader, at, hold, inRoom) => {
                revive(); setRoomHold(hold); pose(at);
                if (inRoom) setSolidWorld(STAND_IN);
                reader();
                if (inRoom) setSolidWorld(null);
            };
            const downs = (reader, at, hold, inRoom) => { call(reader, at, hold, inRoom); const down = state._playerDown === true; setRoomHold(false); return down; };
            const round = at => at.map(v => +v.toFixed(1));
            /** The reader's control — the first candidate it downs the plane at — and, at that pose, the same call held (and under the stand-in room). */
            const read = (reader, candidates, room) => {
                for (const at of candidates) {
                    if (!downs(reader, at, false, false)) continue;
                    const held = downs(reader, at, true, false);
                    return room ? { control: true, held, inRoom: downs(reader, at, false, true), inRoomHeld: downs(reader, at, true, true), at: round(at) } : { control: true, held, at: round(at) };
                }
                return room ? { control: false, held: null, inRoom: null, inRoomHeld: null, at: null } : { control: false, held: null, at: null };
            };
            const terrain = read(() => updatePhysics(1), terrainFields().map(f => [f.islet.x, heightAt(f.islet.x, f.islet.z) - 8, f.islet.z]), false);
            const obstacle = read(resolveCollisions, obstacles.filter(o => o.userData.coneApex).map(o => { const a = o.userData.coneApex, b = o.userData.coneBase; return [b.x + (a.x - b.x) * 0.3, b.y + (a.y - b.y) * 0.3, b.z + (a.z - b.z) * 0.3]; }), true);
            const civilians = read(updateCivilianCollisions, civilianSites().flatMap(site => (site.kind === 'lighthouse' ? [site] : site.houses)).map(h => [h.x, heightAt(h.x, h.z) + 1.5, h.z]), true);
            const perimeter = read(updateBasePerimeters, _searchlights.map(sl => [sl.worldPos.x, sl.worldPos.y - 6, sl.worldPos.z]), true);

            // The base alarm: tripped = some record of _fenceRegistry is alarmed after the call
            const quiet = () => { for (const reg of Object.values(_fenceRegistry)) { reg.alarmState = false; reg.alarmTimer = 0; } };
            const trips = (at, hold, inRoom) => { quiet(); call(updateBasePerimeters, at, hold, inRoom); const tripped = Object.values(_fenceRegistry).some(reg => reg.alarmState === true); setRoomHold(false); return tripped; };
            let alarm = { control: false, inRoom: null, held: null, inRoomHeld: null, at: null };
            for (const u of groundUnits.filter(g => g.userData.type === 'hangar')) {
                const w = groundUnitWorldPos(u), at = [w.x, w.y + 12, w.z];
                if (!trips(at, false, false)) continue;
                alarm = { control: true, inRoom: trips(at, false, true), held: trips(at, true, false), inRoomHeld: trips(at, true, true), at: round(at) };
                break;
            }
            quiet();

            // The altitude limit
            const HIGH = [1900, 450, 1900]; // open sea inside MAP_BOUNDARY, 300 u over the islands' ceiling
            call(() => updatePhysics(1), HIGH, false, false);
            const clamp = { freeY: plane.position.y, freePitch: state.pitchRate };
            call(() => updatePhysics(1), HIGH, true, false);
            clamp.heldY = plane.position.y; clamp.heldPitch = state.pitchRate;

            // Leave the page as it was
            setRoomHold(false); setSolidWorld(null); revive();
            setRules({ respawn }); settings.mouseSteering = mouse; state.isPaused = false;
            const gameOver = state.isGameOver;
            const readers = [terrain, obstacle, civilians, perimeter];
            const pass = seam && gameOver === false && readers.every(r => r.control === true && r.held === false)
                && obstacle.inRoom === true && obstacle.inRoomHeld === false // a room's solid obstacles are tested like any: the control of the room's row
                && civilians.inRoom === false && civilians.inRoomHeld === false && perimeter.inRoom === false && perimeter.inRoomHeld === false
                && alarm.control === true && alarm.inRoom === false && alarm.held === false && alarm.inRoomHeld === false
                && clamp.freeY === ceilingLevel - 2 && clamp.freePitch >= 0.006 && Math.abs(clamp.heldY - 450) < 0.1 && clamp.heldPitch === 0;
            return { terrain, obstacle, civilians, perimeter, alarm, clamp, seam, gameOver, pass };
        });
    }, { query: '?autostart&seed=4242' }),
    // POL-02 / T-06-20: the page's modulepreload list is the single-player import graph. scripts/preload-list.mjs
    // --check agrees with index.html, and the page itself agrees with the list: every module it loaded (all but
    // src/main.js) is listed, every listed file was loaded — once: a preload the import could not reuse would be
    // fetched again — none is multiplayer code, and none is listed twice.
    preloadList: Object.assign(async page => {
        const check = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/preload-list.mjs', import.meta.url)), '--check'], { encoding: 'utf8' });
        const menuOnly = await page.evaluate(() => ({ three: 'THREE' in window, files: performance.getEntriesByType('resource').filter(e => /\/src\/.+\.js$/.test(e.name)).length }));
        await worldReady(page);
        const seen = await page.evaluate(() => {
            const file = url => new URL(url, location.href).pathname.replace(/^\//, '');
            return {
                listed: [...document.querySelectorAll('link[rel="modulepreload"]')].map(link => link.getAttribute('href')),
                fetched: performance.getEntriesByType('resource').map(e => file(e.name)).filter(f => /^src\/.+\.js$/.test(f) || f === 'three.module.min.js'),
            };
        });
        const NOT_MODULES = ['src/boot.js', 'src/debug/seed-random.js', 'src/core/startGuard.js']; // the entry itself, and the classic scripts before it
        const loaded = [...new Set(seen.fetched)].filter(f => !NOT_MODULES.includes(f));
        const twice = list => [...new Set(list.filter((f, i) => list.indexOf(f) !== i))];
        const notListed = loaded.filter(f => !seen.listed.includes(f)), notLoaded = seen.listed.filter(h => !loaded.includes(h));
        const multiplayer = [...seen.listed, ...loaded].filter(f => /(^|\/)src\/(mp|net)\//.test(f));
        const listedTwice = twice(seen.listed), fetchedTwice = twice(seen.fetched);
        const pass = check.status === 0 && seen.listed.length >= 90 && !menuOnly.three && menuOnly.files < 160 && seen.fetched.includes('src/main.js') && notListed.length === 0 && notLoaded.length === 0
            && multiplayer.length === 0 && listedTwice.length === 0 && fetchedTwice.length === 0;
        return { check: check.status, said: (check.stdout + check.stderr).trim().split('\n').pop(), menuOnly, listed: seen.listed.length, loaded: loaded.length, notListed, notLoaded, multiplayer, listedTwice, fetchedTwice, pass };
    }, { query: '', menuAlone: true, init: () => performance.setResourceTimingBufferSize(2000) }), // browsers keep 250 entries by default, and the game has more files than that
    // POL-02: what the start menu does not show stays off the way to the first frame — the Keyboard rows and the
    // Gamepad fields of Settings → Controls do not exist until Settings is first shown (the start menu's own controls
    // list is there from the load); then they are built once, complete, and stay when Settings closes and opens again.
    settingsControlsDeferred: Object.assign(async page => {
        await worldReady(page);
        const look = () => page.evaluate(() => ({
            rows: document.querySelectorAll('#settings-keys [data-key-row]').length, slots: document.querySelectorAll('#settings-keys [data-key-action]').length,
            padFields: document.querySelectorAll('#settings-pad [data-control]').length, lists: document.querySelectorAll('#settings-keys fieldset, #settings-pad fieldset').length,
            startList: document.querySelector('[data-controls-list="keyboard"]').textContent.length, shown: !document.getElementById('settings-dialog').hidden,
        }));
        const atLoad = await look();
        await page.click('#start-menu [data-action="settings"]');
        const opened = await look();
        await page.click('#settings-dialog [data-action="close-settings"]');
        const closed = await look();
        await page.click('#start-menu [data-action="settings"]');
        const again = await look();
        const { ACTIONS, MAX_CODES } = await page.evaluate(async () => { const S = await import('./src/controls/schema.js'); return { ACTIONS: S.ACTIONS.length, MAX_CODES: S.MAX_CODES }; });
        const built = l => l.rows === ACTIONS && l.slots === ACTIONS * MAX_CODES && l.padFields === 7 && l.lists === 3;
        const pass = !atLoad.shown && atLoad.rows === 0 && atLoad.slots === 0 && atLoad.padFields === 0 && atLoad.lists === 0 && atLoad.startList > 100
            && opened.shown && built(opened) && !closed.shown && built(closed) && again.shown && built(again);
        return { atLoad, opened, closed, again, actions: ACTIONS, pass };
    }, { query: '' }),
    // #19 start menu holds the game until Start; Esc opens a focused pause menu with a visible cursor
    menus: Object.assign(async page => {
        await worldReady(page);
        const read = () => page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            return {
                awaiting: state.awaitingStart, paused: state.isPaused, elapsed: state._gameElapsed, missiles: state.missileAmmo,
                startVisible: !document.getElementById('start-menu').hidden,
                pauseVisible: getComputedStyle(document.getElementById('paused')).display !== 'none',
                focused: document.activeElement?.dataset?.action ?? document.activeElement?.tagName,
                cursor: getComputedStyle(document.body).cursor,
            };
        });
        const menu = await read();
        await page.keyboard.press('r'); await wait(400);
        const blocked = await read();
        await enterToFly(page); await wait(400);
        const started = await read(); await wait(400);
        const running = await read();
        await page.keyboard.press('Escape'); await wait(300);
        const paused = await read();
        await page.keyboard.press('Escape'); await wait(300);
        const resumed = await read();
        const pass = menu.awaiting && menu.startVisible && menu.cursor === 'auto'
            && blocked.elapsed === menu.elapsed && blocked.missiles === menu.missiles
            && !started.awaiting && !started.startVisible && running.elapsed > started.elapsed
            && paused.paused && paused.pauseVisible && paused.focused === 'resume' && paused.cursor === 'auto'
            && !resumed.paused && !resumed.pauseVisible && resumed.cursor === 'none';
        return { menu, blocked, started, paused, resumed, pass };
    }, { query: '' }),
    // The Polish version (core/i18n.js): the switch in Settings works on the open page, both ways and without losing a text;
    // what is made later (notifications, the radar's canvas letters) follows; a Polish browser starts in Polish; the fonts have the letters
    language: Object.assign(async page => {
        await worldReady(page);
        const texts = () => page.evaluate(() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.tagName) && /\p{L}{2}/u.test(n.data) && !n.parentElement.closest('#fps-counter, #coords, #instructions, .kill-notif')) out.push(n.data.trim()); return out; });
        const pick = async language => { await page.evaluate(async () => (await import('./src/game/session.js')).openSettings()); await page.selectOption('#settings-dialog [data-setting="language"]', language); const title = await page.locator('#settings-title').textContent(); await page.evaluate(async () => (await import('./src/game/session.js')).closeSettings()); return title; };
        const start = () => page.evaluate(() => ({ lang: document.documentElement.lang, tabs: [...document.querySelectorAll('.start-tabs button')].map(b => b.textContent).join('|'), label: document.querySelector('.start-choice').getAttribute('aria-label') }));
        const before = await texts(), english = await start();
        const title = await pick('pl'), polish = await start();
        const notice = await page.evaluate(async () => { const { tr } = await import('./src/core/i18n.js'), { showNotification } = await import('./src/ui/notifications.js'); showNotification(tr`◆ ${'Airbase Alpha'} ELIMINATED  +${50} XP`); return document.body.lastElementChild.textContent; });
        const fonts = await page.evaluate(async () => { const got = await Promise.all(["400 16px 'Share Tech Mono'", "700 16px Orbitron", "900 16px Orbitron"].map(f => document.fonts.load(f, 'ąĘłŻ'))); return got.map(list => list.length); });
        await pick('en');
        const after = await texts(), lost = before.filter(t => !after.includes(t));
        const ctx = await page.context().browser().newContext({ locale: 'pl-PL' }), other = await ctx.newPage();
        await other.goto(page.url(), { waitUntil: 'commit' });
        const first = await other.waitForFunction(() => document.querySelector('.start-tabs button')?.textContent === 'Wyspy', null, { timeout: 60000 }).then(() => true, () => false);
        await ctx.close();
        return { pass: english.lang === 'en' && polish.lang === 'pl' && title === 'Ustawienia' && polish.tabs === 'Wyspy|Pudło z zabawkami' && polish.label === 'Misje' && notice === '◆ Lotnisko Alfa — ZNISZCZONO  +50 XP' && fonts.every(n => n > 0) && !lost.length && first, english, polish, notice, fonts, lost, first };
    }, { query: '?seed=5' }),
    // POL-03 (backlog P2.7) — the settings audit, from the SETTINGS_AUDIT table: every setting has a row (a setting
    // without one fails), starts at its documented default, takes its new value at once (the value, a listener, the
    // stored copy, its control, and what it does), and all of them changed one after another are still there after
    // one reload. Bad stored data falls back to the default for that setting alone; paired controls of one setting
    // agree; every career-backed field in the dialog is covered by a named probe. Defaults are restored at the end.
    settings: Object.assign(async page => {
        const SEL = key => `#settings-dialog [data-setting="${key}"]`, DONE = '#settings-dialog [data-action="close-settings"]';
        const problems = []; // everything the audit found, in words
        const check = (ok, text) => { if (!ok) problems.push(text); return ok; };
        let judged = 0;
        /** Whether the part of the audit that just ended found nothing. */
        const part = () => { const clean = problems.length === judged; judged = problems.length; return clean; };
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), say = v => JSON.stringify(v);
        const install = async () => { await worldReady(page); await page.evaluate(AUDIT_PAGE); };
        const look = (key, from = 0) => page.evaluate(([key, from]) => window.__audit.look(key, from), [key, from]);
        const all = () => page.evaluate(() => window.__audit.all());
        const mark = () => page.evaluate(() => window.__audit.mark());
        const pairs = () => page.evaluate(() => window.__audit.pairs());
        /** Wait (15 s at most) until three more simulated frames of flight have passed. */
        const inFlight = async () => {
            const from = await page.evaluate(() => window.__audit.elapsed());
            return page.waitForFunction(from => window.__audit.flying(from), from, { timeout: 15000 }).then(() => true, () => false);
        };
        const openDialog = async () => { await page.evaluate(async () => { const s = await import('./src/game/session.js'); s.setPaused(true); s.openSettings(); }); await unfoldSettings(page); };
        const fly = async () => { await page.evaluate(async () => { const s = await import('./src/game/session.js'); s.closeSettings(); s.setPaused(false); }); return inFlight(); };
        const rowOf = key => SETTINGS_AUDIT.find(r => r.key === key);

        // --- The table against the code: a row for every setting, a setting for every row, a row for every control ---
        await install();
        const table = await page.evaluate(async () => {
            const { SETTING_DEFAULTS } = await import('./src/core/settings.js');
            return { defaults: SETTING_DEFAULTS ? { ...SETTING_DEFAULTS } : null, fields: [...document.querySelectorAll('#settings-dialog [data-setting]')].map(el => el.dataset.setting) };
        });
        if (!table.defaults) return { error: 'core/settings.js exports no SETTING_DEFAULTS', pass: false };
        const unaudited = [
            ...Object.keys(table.defaults).filter(key => !rowOf(key)).map(key => `no audit row for ${key}`),
            ...SETTINGS_AUDIT.filter(r => !Object.hasOwn(table.defaults, r.key)).map(r => `the audit row ${r.key} is no setting`),
            ...table.fields.filter(key => !IN_DIALOG.includes(rowOf(key)?.by)).map(key => `no audit row for the Settings control ${key}`),
            ...SETTINGS_AUDIT.filter(r => IN_DIALOG.includes(r.by) && !table.fields.includes(r.key)).map(r => `Settings has no control for ${r.key}`),
        ];
        if (unaudited.length) return { error: unaudited.join('; '), pass: false };

        // --- Defaults: a profile with nothing stored (read before the first-flight hint can have stored anything) ---
        const fresh = await all();
        for (const r of SETTINGS_AUDIT) {
            check(table.defaults[r.key] === r.def, `default of ${r.key}: the code has ${say(table.defaults[r.key])}, documented ${say(r.def)}`);
            check(fresh.settings[r.key] === (r.fresh ?? r.def), `${r.key} starts at ${say(fresh.settings[r.key])}, expected ${say(r.fresh ?? r.def)}`);
        }
        check(fresh.stored === null, 'a profile with nothing stored had settings written at load');
        check(same(Object.keys(fresh.settings), Object.keys(table.defaults)), `the settings object has other keys than the defaults: ${Object.keys(fresh.settings).join()}`);
        const defaults = part();

        // --- What each setting does at its default, in flight ---
        check(await inFlight(), 'the flight did not start');
        const was = (await all()).live;
        for (const r of SETTINGS_AUDIT) if (r.was !== undefined) check(same(was[r.key], r.was), `${r.key} at its default: effect ${say(was[r.key])}, expected ${say(r.was)}`);

        // --- Every row changed, in the dialog's order: the new value at once, heard, stored, shown, and doing its work ---
        const changed = {};
        /** The looks at one changed row, judged: `now` is the effect expected (undefined = none judged here). */
        const judge = (r, at, to, now, how) => {
            check(at.value === to && at.saved === to, `${r.key} ${how}: settings has ${say(at.value)}, expected ${say(to)}`);
            check(at.heard.length > 0 && at.heard.at(-1) === to, `${r.key} ${how}: a listener heard ${say(at.heard)}`);
            check(at.stored === to, `${r.key} ${how}: storage has ${say(at.stored)}`);
            if (IN_DIALOG.includes(r.by)) check(at.form === to, `${r.key} ${how}: its control shows ${say(at.form)}`);
            if (now !== undefined) check(same(at.live, now), `${r.key} ${how}: effect ${say(at.live)}, expected ${say(now)}`);
            changed[r.key] = at.live ?? at.value;
        };
        await openDialog();
        for (const r of SETTINGS_AUDIT.filter(r => IN_DIALOG.includes(r.by))) {
            const from = await mark();
            if (r.by === 'range') await page.locator(SEL(r.key)).fill(String(r.to));
            else if (r.by === 'select') await page.selectOption(SEL(r.key), r.to);
            else await page.click(SEL(r.key));
            const at = await look(r.key, from);
            if (r.inFlight) { await fly(); at.live = (await look(r.key)).live; await openDialog(); }
            judge(r, at, r.to, r.now, 'changed in Settings');
        }
        for (const r of SETTINGS_AUDIT.filter(r => r.by === 'api')) {
            const from = await mark();
            await page.evaluate(async ([key, to]) => { (await import('./src/core/settings.js')).setSetting(key, to); }, [r.key, r.to]);
            judge(r, await look(r.key, from), r.to, r.now, 'set');
        }
        // hintsSeen: Show controls hint again empties it and the hint is back on the next flight frames;
        // seen once more, 'kbm' is the value that has to survive the reload
        const hintRow = rowOf('hintsSeen');
        const fromReset = await mark();
        await page.click('#settings-dialog [data-action="reset-hints"]');
        judge(hintRow, await look('hintsSeen', fromReset), '', undefined, 'after Show controls hint again');
        await fly();
        const hintBack = await page.waitForFunction(() => window.__audit.hintShowing(), null, { timeout: 15000 }).then(() => true, () => false);
        check(hintBack, 'the hint did not come back after Show controls hint again');
        const fromSeen = await mark();
        await page.click('#first-flight-hint', { timeout: 5000 }).catch(() => {});
        judge(hintRow, await look('hintsSeen', fromSeen), hintRow.to, hintRow.now, 'seen again');
        // that click also put the key list away (showKeys); it is on again for the reload below
        await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('showKeys', true); });
        // padInvertSeeded is set by the game at load; the first write of anything stores it
        const seeded = await look('padInvertSeeded');
        check(seeded.value === true && seeded.stored === true, `padInvertSeeded: ${say(seeded.value)}, stored ${say(seeded.stored)}`);
        const applied = part();

        // --- Ordering and persistence: each change wrote the whole object; one reload, every key still changed ---
        const expected = Object.fromEntries(Object.keys(table.defaults).map(key => [key, rowOf(key).to]));
        const before = await all();
        check(same(before.stored, expected), `storage after every change: ${say(before.stored)}`);
        await page.reload({ waitUntil: 'load' });
        await install();
        await page.evaluate(async () => { const { goOn } = await import('./src/player/copilot/time.js'); setInterval(goOn, 200); }); // (for kids the first card waits for a key)
        check(await inFlight(), 'no flight after the reload');
        const after = await all();
        check(same(after.settings, expected), `after one reload: ${say(after.settings)}`);
        for (const r of SETTINGS_AUDIT) if (r.now !== undefined) check(same(after.live[r.key], r.loaded ?? r.now), `${r.key} after the reload: effect ${say(after.live[r.key])}, expected ${say(r.loaded ?? r.now)}`);
        const persisted = part();

        // --- Bad stored data: the default for that setting alone, no unknown key, the volume clamped ---
        const loadWith = async raw => {
            await page.evaluate(raw => localStorage.setItem('vibepilot_settings', raw), raw);
            await page.reload({ waitUntil: 'load' });
            await install();
            return (await all()).settings;
        };
        const start = { ...table.defaults, padInvertSeeded: true, screenRenewed: true }; // stored settings without the markers: set at load
        const bad = await loadWith(JSON.stringify({ volume: 'loud', muted: 'yes', difficulty: 'godlike', reducedMotion: 3, hintsSeen: 'kbm,evil', cameraView: 'orbit', touchWheels: 'pitch,pitch,roll,yaw', promptStyle: 'sega', extra: 1, timeOfDay: 'night', aceHunt: false }));
        check(same(bad, { ...start, timeOfDay: 'night', aceHunt: false }), `bad stored values: ${say(bad)}`); // the two good values are kept
        const loud = await loadWith('{"volume": 7}');
        check(same(loud, { ...start, volume: 1 }), `a stored volume of 7: ${say(loud)}`);
        const broken = await loadWith('not json{');
        check(same(broken, start), `unreadable stored settings: ${say(broken)}`);
        const refused = await page.evaluate(async () => {
            const { setSetting, settings } = await import('./src/core/settings.js'), was = JSON.stringify(settings);
            for (const [key, value] of [['volume', 'loud'], ['muted', 'yes'], ['difficulty', 'godlike'], ['difficulty', 'toString'], ['reducedMotion', 3], ['hintsSeen', 'kbm,kbm'], ['cameraView', 'orbit'],
                ['touchWheels', 'pitch,pitch,roll,yaw'], ['promptStyle', 'sega'], ['extra', 1], ['toString', () => '']]) setSetting(key, value);
            const kept = JSON.stringify(settings) === was && !Object.hasOwn(settings, 'extra') && typeof settings.toString === 'function' && !Object.hasOwn(settings, 'toString');
            setSetting('volume', -2); const low = settings.volume;
            setSetting('volume', 7); const high = settings.volume;
            setSetting('volume', 0.9);
            return { kept, low, high };
        });
        check(refused.kept && refused.low === 0 && refused.high === 1, `values setSetting must refuse or clamp: ${say(refused)}`);
        const malformed = part();

        // --- Paired controls of one setting agree (from the start menu, on a profile with nothing stored) ---
        await page.evaluate(() => localStorage.removeItem('vibepilot_settings'));
        await page.goto(page.url().replace('autostart&', ''), { waitUntil: 'load' });
        await install();
        await page.click('#start-menu [data-action="difficulty"][data-value="easy"]');
        await page.click('#start-menu [data-action="settings"]');
        const easy = await pairs();                         // the start-menu button → the Settings select
        await page.selectOption(SEL('difficulty'), 'hard');
        const hard = await pairs();                         // … and the select → the buttons
        await page.click(SEL('freakyMode'));
        const freakyOn = await pairs();                     // the checkbox → the start-menu toggle
        await page.click(DONE);
        await page.click('#start-menu [data-action="entry"][data-value="conquest"]'); // the Plot is Freaky mode: Conquest switches it off
        await page.click('#start-menu [data-action="settings"]');
        const freakyOff = await pairs();                    // … and the toggle → the checkbox
        await page.click(DONE);
        check(easy.open && easy.difficulty === 'easy' && easy.difficultySelect === 'easy' && easy.difficultyButton === 'easy', `Easy on the start menu: ${say(easy)}`);
        check(hard.difficulty === 'hard' && hard.difficultyButton === 'hard', `Hard in Settings: ${say(hard)}`);
        check(freakyOn.freaky === true && freakyOn.freakyToggle === 'true/false', `Freaky mode ticked in Settings: ${say(freakyOn)}`);
        check(freakyOff.freaky === false && freakyOff.freakyBox === false && freakyOff.freakyToggle === 'false/true', `Freaky mode off on the start menu: ${say(freakyOff)}`);
        // in flight: the mute key and the Mute checkbox; the camera and radar keys and their selects (D-13)
        await startFlight(page);
        check(await inFlight(), 'the flight did not start from the start menu');
        await page.keyboard.press('KeyV');
        await openDialog();
        const keyMuted = await pairs();                     // V in flight → the checkbox, when Settings opens
        await page.evaluate(async () => { (await import('./src/audio.js')).toggleMute(); });
        const unmuted = await pairs();                      // what the mute key calls, with the dialog open → the checkbox, at once
        await page.keyboard.press('KeyV');                  // a game key while Settings is open (input.js keeps those out)
        const keyInDialog = await pairs();
        await fly();
        await page.keyboard.press('KeyZ'); await page.keyboard.press('KeyO');
        await openDialog();
        const stepped = await pairs();                      // Z and O in flight → the two selects
        await page.selectOption(SEL('cameraView'), 'close');
        await page.selectOption(SEL('radarRange'), 'near');
        await fly();
        await page.keyboard.press('KeyZ'); await page.keyboard.press('KeyO');
        const steppedOn = await pairs();                    // the next press steps from what Settings chose
        check(keyMuted.muted === true && keyMuted.muteBox === true, `the mute key in flight, then Settings: ${say(keyMuted)}`);
        check(unmuted.muted === false && unmuted.muteBox === false, `mute toggled with Settings open: ${say(unmuted)}`);
        check(keyInDialog.muteBox === keyInDialog.muted, `the mute key with Settings open: ${say(keyInDialog)}`);
        check(stepped.camera === 'far' && stepped.cameraSelect === 'far' && stepped.radar === 'far' && stepped.radarSelect === 'far', `the camera and radar keys, then Settings: ${say(stepped)}`);
        check(steppedOn.camera === 'normal' && steppedOn.radar === 'normal', `the keys after Close and Near were chosen in Settings: ${say(steppedOn)}`);
        const paired = part();

        // --- Fields stored with the pilot: each family has its own probe ---
        const covered = await uncoveredControls(page);
        check(covered.uncovered.length === 0 && covered.names.some(n => n.startsWith('pad.')) && covered.names.includes('key.slot'), `Settings fields with no covering probe: ${covered.uncovered.join()} (of ${covered.names.join()})`);

        // --- Defaults restored ---
        const restored = await page.evaluate(async rows => {
            const { setSetting, settings } = await import('./src/core/settings.js');
            for (const [key, def] of rows) setSetting(key, def);
            return { ...settings };
        }, SETTINGS_AUDIT.filter(r => r.by !== 'load').map(r => [r.key, r.def]));
        check(same(restored, { ...table.defaults, padInvertSeeded: true, screenRenewed: true }), `defaults restored: ${say(restored)}`);

        return {
            rows: SETTINGS_AUDIT.length, controls: table.fields.length, defaults, applied, persisted, malformed, paired, covered: covered.uncovered.length === 0,
            effects: changed, keyInDialog: keyInDialog.muted, fields: covered.names.length, problems, pass: problems.length === 0,
        };
    }, { query: '?autostart&invulnerable' }),
    // POL-03 (research Pitfall 3): the first touch suspends mouse steering for this page only. The saved choice, the
    // Settings checkbox and every later write keep what the player chose; only the player's own click changes it.
    async settingsTouchFlag(page) {
        await worldReady(page);
        const look = () => page.evaluate(async () => {
            const S = await import('./src/core/settings.js'), { state } = await import('./src/state.js');
            const raw = localStorage.getItem('vibepilot_settings'), box = document.querySelector('#settings-dialog [data-setting="mouseSteering"]');
            const note = document.querySelector('#settings-dialog .touch-note');
            return {
                live: S.settings.mouseSteering, saved: S.savedSetting?.('mouseSteering') ?? null, stored: raw === null ? null : JSON.parse(raw).mouseSteering ?? null,
                cursor: document.getElementById('steer-cursor').style.display, touch: document.body.classList.contains('touch'),
                box: box?.checked ?? null, note: note ? getComputedStyle(note).display : null, playing: !state.isPaused && !state.awaitingStart && !state.isGameOver,
                keys: Object.keys(S.settings).length,
            };
        });
        const inFlight = () => seenByFrames(page, state => state._gameElapsed > 3 && !document.getElementById('splash-screen'));
        // Settings through the pause menu, with the Mouse steering row on screen whichever group holds it
        const openSettings = () => page.evaluate(async () => {
            const s = await import('./src/game/session.js');
            s.setPaused(true); s.openSettings();
            const group = document.querySelector('#settings-dialog [data-setting="mouseSteering"]').closest('details');
            if (group) group.open = true;
        });
        const backToFlight = () => page.evaluate(async () => { const s = await import('./src/game/session.js'); s.closeSettings(); s.setPaused(false); });
        const box = '#settings-dialog [data-setting="mouseSteering"]';

        const flew = await inFlight();
        const before = await look();
        // the first touch anywhere builds the overlay (on window, so the input-mode tracker on document is not involved)
        await page.evaluate(() => window.dispatchEvent(new Event('touchstart')));
        const touched = await look();
        const refused = await page.evaluate(async () => {
            const S = await import('./src/core/settings.js'), keys = Object.keys(S.settings).length;
            S.overrideForSession('mouseSteering', 'yes'); S.overrideForSession('nope', true); S.overrideForSession('toString', () => '');
            return S.settings.mouseSteering === false && S.savedSetting('mouseSteering') === true && Object.keys(S.settings).length === keys && S.savedSetting('nope') === undefined;
        });
        // any other setting changed afterwards: the whole object is written, with the saved mouse steering
        await openSettings();
        await page.locator('#settings-dialog [data-setting="volume"]').fill('0.35');
        const afterVolume = { ...(await look()), volume: await page.evaluate(() => JSON.parse(localStorage.getItem('vibepilot_settings')).volume) };
        // the player's own clicks: off is stored; on again is stored while this page keeps its override
        await page.click(box);
        const unchecked = await look();
        await page.click(box);
        const rechecked = await look();
        await page.click(box);
        const off = await look();
        await backToFlight();
        const offFlying = await look();

        await page.reload({ waitUntil: 'load' }); // no touch on this page
        await worldReady(page);
        const reloadedFlew = await inFlight();
        const reloaded = await look();
        await openSettings();
        const reloadedBox = (await look()).box;
        await page.click(box);
        const restored = await look();
        await page.locator('#settings-dialog [data-setting="volume"]').fill('0.9');
        await backToFlight();
        const restoredFlying = await look();

        const start = flew && before.live === true && before.saved === true && before.cursor === 'block' && before.playing && !before.touch && before.note === 'none';
        const suspended = touched.touch && touched.live === false && touched.saved === true && touched.cursor === 'none' && touched.stored !== false && touched.keys === before.keys && refused;
        const kept = afterVolume.volume === 0.35 && afterVolume.stored === true && afterVolume.box === true && afterVolume.live === false && afterVolume.note === 'block';
        const chosen = unchecked.stored === false && unchecked.saved === false && unchecked.box === false && unchecked.live === false
            && rechecked.stored === true && rechecked.saved === true && rechecked.box === true && rechecked.live === false
            && off.stored === false && off.box === false && offFlying.cursor === 'none' && offFlying.playing;
        const persisted = reloadedFlew && !reloaded.touch && reloaded.live === false && reloaded.saved === false && reloaded.stored === false && reloaded.cursor === 'none' && reloadedBox === false;
        const back = restored.live === true && restored.stored === true && restored.box === true && restoredFlying.cursor === 'block' && restoredFlying.playing;
        return { before, touched, afterVolume, unchecked, rechecked, off, reloaded, restored, restoredFlying, checks: { start, suspended, kept, chosen, persisted, back }, pass: start && suspended && kept && chosen && persisted && back };
    },
    // POL-03 (research Pitfall 11): Settings fits a phone held sideways, at 844 × 390 and at 667 × 375. Five folding
    // groups keep the first screen short; nothing scrolls sideways, folded or with every group open; every setting
    // and control field can be scrolled onto the screen; Done can be reached and tapped. And the touch ☾ / ☀ button
    // agrees with the Time of day select and the T key, whichever of them changed it — also when the page loads at night.
    // On this touch page the audit's two touch-only parts are checked too: every career-backed field of the dialog
    // (Touch controls included) has a covering probe, and a new touchWheels mapping relabels the Pro wheels at once.
    settingsPhone: Object.assign(async page => {
        const DONE = '#settings-dialog [data-action="close-settings"]';
        const openSettings = () => page.evaluate(async () => { const s = await import('./src/game/session.js'); s.setPaused(true); s.openSettings(); });
        /** The open dialog on this screen: its groups as they come, sideways overflow folded and unfolded, every field and Done brought on screen. */
        const fit = () => page.evaluate(() => {
            const d = document.getElementById('settings-dialog'), vw = innerWidth, vh = innerHeight;
            const groups = [...d.querySelectorAll('details.settings-group')];
            const sideways = () => Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - vw, ...groups.map(g => Math.ceil(g.getBoundingClientRect().right) - vw));
            const onScreen = r => r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= vw && r.top >= 0 && r.bottom <= vh;
            d.scrollTop = 0;
            const open = Object.fromEntries(groups.map(g => [g.id.replace('settings-', ''), g.open]));
            const firstScreen = ['sound', 'game'].every(name => { const s = d.querySelector(`#settings-${name} > summary`); return !!s && onScreen(s.getBoundingClientRect()); });
            const headers = groups.map(g => Math.round(g.querySelector('summary').getBoundingClientRect().height));
            const folded = sideways();
            for (const g of groups) g.open = true;
            const unfolded = sideways();
            const fields = [...d.querySelectorAll('[data-setting], [data-control]')].filter(el => !el.closest('.not-touch')), lost = []; // the weapons' panel is for a desk: a phone's buttons carry their rounds
            for (const el of fields) {
                el.scrollIntoView({ block: 'center' });
                if (!onScreen(el.getBoundingClientRect())) lost.push(el.dataset.setting ?? el.dataset.control);
            }
            const done = d.querySelector('[data-action="close-settings"]');
            done.scrollIntoView({ block: 'center' });
            const r = done.getBoundingClientRect();
            return {
                screen: [vw, vh], open, firstScreen, headers, folded, unfolded, lost, tall: d.scrollHeight > d.clientHeight,
                settings: d.querySelectorAll('[data-setting]').length, fields: fields.length,
                done: onScreen(r) && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === done,
            };
        });
        const shown = () => page.evaluate(() => !document.getElementById('settings-dialog').hidden);
        const fits = f => f.firstScreen && f.open.sound && f.open.game && !f.open.display && !f.open.screen && f.folded <= 0 && f.unfolded <= 0 && f.lost.length === 0
            && f.settings === 34 && f.fields >= 28 && f.headers.length === 5 && f.headers.every(h => h >= 40) && f.done;

        await worldReady(page);
        await openSettings();
        const wide = await fit();
        await page.tap(DONE);
        const wideClosed = !(await shown());
        // the fields stored with the pilot, Touch controls included on this page: each family has its own probe
        const covered = await uncoveredControls(page);
        // touchWheels applies at once: with the Pro wheels on screen, a new mapping relabels the left wheel
        const wheels = await page.evaluate(async () => {
            const { setControls } = await import('./src/controls/controls.js'), { setSetting, settings } = await import('./src/core/settings.js');
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            const label = () => document.querySelector('#touch-controls .tc-left').getAttribute('aria-label');
            setControls({ touch: { preset: 'pro' } });
            await frames(2);
            const before = label();
            setSetting('touchWheels', 'roll,yaw,throttle,pitch');
            const after = label(), value = settings.touchWheels;
            setSetting('touchWheels', 'pitch,yaw,throttle,roll');
            const back = label();
            setControls({ touch: { preset: 'arcade' } });
            await frames(2);
            return { before, after, back, value };
        });

        // --- ☾ / ☀: the button shows what a tap switches to, whoever changed the time of day ---
        const time = () => page.evaluate(async () => ({
            time: (await import('./src/core/settings.js')).settings.timeOfDay,
            glyph: document.querySelector('#touch-controls [data-tap="daynight"]')?.textContent ?? null,
            select: document.querySelector('#settings-dialog [data-setting="timeOfDay"]').value,
        }));
        await openSettings();
        const atDay = await time();
        await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('timeOfDay', 'night'); });
        const setNight = await time();
        await page.evaluate(() => { // a finger on the button (it sits under the dialog, so the touch is handed to it)
            const b = document.querySelector('#touch-controls [data-tap="daynight"]'), t = new Touch({ identifier: 1, target: b, clientX: 0, clientY: 0 });
            b.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, changedTouches: [t], touches: [t], targetTouches: [t] }));
        });
        const tapped = await time();
        await page.selectOption('#settings-dialog [data-setting="timeOfDay"]', 'night');
        const picked = await time();
        await page.evaluate(async () => { const s = await import('./src/game/session.js'); s.closeSettings(); s.setPaused(false); });
        await page.keyboard.press('KeyT'); // in flight
        await openSettings();
        const keyed = await time();
        await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('timeOfDay', 'night'); });

        // --- a smaller phone, loaded at that size and at night ---
        await page.setViewportSize({ width: 667, height: 375 });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await page.waitForFunction(() => !!document.querySelector('#touch-controls [data-tap="daynight"]'), null, { timeout: 15000 }).catch(() => {});
        await openSettings();
        const builtAtNight = await time();
        const small = await fit();
        await page.tap(DONE);
        const smallClosed = !(await shown());
        await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('timeOfDay', 'day'); });

        const phone = fits(wide) && wide.screen.join() === '844,390' && wideClosed && fits(small) && small.screen.join() === '667,375' && smallClosed;
        const fields = covered.uncovered.length === 0 && covered.names.some(n => n.startsWith('touch.')) && covered.names.some(n => n.startsWith('pad.')) && covered.names.includes('key.slot');
        const wheelsLive = wheels.before === 'Pitch up/down, Yaw left/right' && wheels.after === 'Roll up/down, Yaw left/right' && wheels.value === 'roll,yaw,throttle,pitch' && wheels.back === wheels.before;
        const look = (t, when, glyph) => t.time === when && t.select === when && t.glyph === glyph;
        const dayNight = look(atDay, 'day', '☾') && look(setNight, 'night', '☀') && look(tapped, 'day', '☾') && look(picked, 'night', '☀') && look(keyed, 'day', '☾') && look(builtAtNight, 'night', '☀');
        return { phone, dayNight, fields, wheelsLive, wide, small, wideClosed, smallClosed, uncovered: covered.uncovered, wheels, times: [atDay, setNight, tapped, picked, keyed, builtAtNight].map(t => `${t.time}/${t.glyph}/${t.select}`), pass: phone && dayNight && fields && wheelsLive };
    }, { query: '?autostart&invulnerable', context: PHONE }),
    // #19 / section 5: "Replay this map" reloads the same seed (identical islets) and skips the start menu
    async replay(page) {
        await worldReady(page);
        const islets = () => page.evaluate(async () => (await import('./src/world/world.js')).islets.map(i => [Math.round(i.x), Math.round(i.z), Math.round(i.radius)]).join(';'));
        const before = await islets();
        const seed = await page.evaluate(async () => { (await import('./src/game/gameOver.js')).triggerGameOver(); return window.__vpSeed; });
        const focused = await page.evaluate(() => document.activeElement?.dataset?.action);
        await Promise.all([page.waitForNavigation(), page.click('#game-over [data-action="replay"]')]);
        await worldReady(page);
        const after = await page.evaluate(async () => ({ search: location.search, seed: window.__vpSeed, awaiting: (await import('./src/state.js')).state.awaitingStart }));
        const sameMap = (await islets()) === before;
        return { seed, focused, after, sameMap, pass: after.seed === seed && sameMap && after.search.includes('autostart') && !after.awaiting && focused === 'respawn' }; // game over focuses Respawn (carry on), then Restart and Replay
    },
    // MOB-03: going back while flying pauses on the same page (one guard history entry, added at a real input), and
    // the next back leaves the game. Restart, a further sortie, a map change and Main menu replace the page, so
    // history never grows past that one entry — there is no trail of old game pages to go back through.
    backGuard: Object.assign(async page => {
        const gameUrl = page.url();
        // something to go back to, so that leaving can be seen (the runner's load may be the tab's only entry)
        await page.goto(new URL('/style.css', gameUrl).href);
        await page.goto(gameUrl, { waitUntil: 'load' });
        await worldReady(page);
        const read = () => page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { _phoneGuardState } = await import('./src/ui/phoneGuard.js');
            return {
                length: history.length, guard: history.state?.vpFlight ?? null, armed: _phoneGuardState().armed, same: window.__same ?? null,
                paused: state.isPaused, awaiting: state.awaitingStart, search: location.search,
            };
        });
        const mark = () => page.evaluate(() => { window.__same = 1; }); // gone when the page is another document
        const back = async () => { await page.evaluate(() => history.back()).catch(() => {}); await wait(300); };
        /** Do something that loads a new document, and wait for its world. */
        const reload = async action => { await Promise.all([page.waitForEvent('load'), action()]); await worldReady(page); };
        const gameOver = () => page.evaluate(async () => { (await import('./src/game/gameOver.js')).triggerGameOver(); });

        const menu = await read();
        await mark();
        await startFlight(page);
        const started = await read();
        await back();
        const paused = await read();     // the first back: paused, on the same page
        await page.click('#paused [data-action="resume"]');
        const resumed = await read();    // Resume is a real input: guarded again

        await gameOver();
        await reload(() => page.click('#game-over [data-action="restart"]'));
        const sortie2 = await read();    // replaced, not added
        await page.keyboard.press('ArrowUp'); // the first input of an ?autostart flight
        const guarded2 = await read();
        await gameOver();
        await reload(() => page.click('#game-over [data-action="restart"]'));
        const sortie3 = await read();    // a further sortie: still no growth
        await reload(() => page.evaluate(async () => { (await import('./src/ui/mapPicker.js')).goToMap(7); }));
        const map = await read();        // another map, at the start menu
        await startFlight(page);
        await gameOver();
        await reload(() => page.click('#game-over [data-action="menu"]'));
        const mainMenu = await read();   // Main menu from a guarded flight

        await mark();
        await startFlight(page);
        const flying = await read();
        await back();
        const pausedAgain = await read();
        await back();                    // the second back, from the pause menu: out of the game
        const left = await page.waitForURL(/style\.css/, { timeout: 10000 }).then(() => true, () => false);

        const L = menu.length + 1;       // the page's entries plus the one guard entry
        const pass = menu.guard === null && !menu.armed && menu.awaiting
            && started.guard === 1 && started.length === L && started.armed && !started.awaiting
            && paused.paused && paused.same === 1 && !paused.armed && paused.guard === null && paused.length === L
            && !resumed.paused && resumed.guard === 1 && resumed.length === L && resumed.armed
            && sortie2.length === L && sortie2.same === null && sortie2.guard === null && !sortie2.armed && sortie2.search.includes('autostart') && !sortie2.awaiting
            && guarded2.guard === 1 && guarded2.length === L
            && sortie3.length === L && sortie3.guard === null
            && map.length === L && map.guard === null && map.awaiting && map.search.includes('seed=7') && !map.search.includes('autostart')
            && mainMenu.length === L && mainMenu.guard === null && mainMenu.awaiting && mainMenu.search.includes('seed=7')
            && flying.guard === 1 && flying.length === L
            && pausedAgain.paused && pausedAgain.same === 1 && pausedAgain.guard === null && pausedAgain.length === L
            && left;
        return { menu, started, paused, resumed, sortie2, guarded2, sortie3, map, mainMenu, flying, pausedAgain, left, pass };
    }, { query: '' }),
    // MOB-03 (WR-02): back at a pause menu opened any other way than by going back, and at game over, leaves on the first
    // press — the guard entry is popped by that press and the page steps back once more; nothing is swallowed
    backLeaves: Object.assign(async page => {
        const gameUrl = page.url();
        const run = async (name, open) => {
            await page.goto(new URL('/style.css', gameUrl).href); // something to go back to
            await page.goto(gameUrl, { waitUntil: 'load' });
            await worldReady(page);
            await startFlight(page);
            const guarded = await page.evaluate(() => history.state?.vpFlight ?? null);
            await open();
            const shown = await page.evaluate(async () => { const { state } = await import('./src/state.js'); return { paused: state.isPaused, over: state.isGameOver }; });
            await page.evaluate(() => history.back()).catch(() => {});
            const left = await page.waitForURL(/style\.css/, { timeout: 10000 }).then(() => true, () => false);
            return { name, guarded, shown, left };
        };
        const esc = await run('esc', () => page.keyboard.press('Escape'));
        const button = await run('button', () => page.evaluate(async () => { (await import('./src/game/session.js')).setPaused(true); }));
        const over = await run('gameOver', () => page.evaluate(async () => { (await import('./src/game/gameOver.js')).triggerGameOver(); }));
        const pass = esc.guarded === 1 && esc.shown.paused && esc.left
            && button.guarded === 1 && button.shown.paused && button.left
            && over.guarded === 1 && over.shown.over && over.left;
        return { esc, button, over, pass };
    }, { query: '' }),
    // IN-01: the Ace Hunt notification, the game-over hint and the start hint name the keys the pilot really has
    keyNamesFollowBindings: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const { setControls, controls } = await import('./src/controls/controls.js'), { toggleRivalMode } = await import('./src/entities/rival.js');
            const { triggerGameOver } = await import('./src/game/gameOver.js'), { settings } = await import('./src/core/settings.js');
            const notes = [];
            new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('kill-notif')) notes.push(n.textContent); }).observe(document, { childList: true, subtree: true });
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            toggleRivalMode();
            await frames(2);
            const defaults = { hunt: notes.at(-1) };
            toggleRivalMode(); // back to what it was
            await frames(2);
            // a WASD-only pilot: the arrows are free, the ace key moved to J, the hint's R is printed as P on this keyboard (mocked layout map)
            setControls({ keys: { pitchUp: ['KeyW'], pitchDown: ['KeyS'], rollLeft: ['KeyA'], rollRight: ['KeyD'], yawLeft: [], yawRight: [], throttleUp: ['KeyI'], throttleDown: ['KeyK'], aceSpawn: ['KeyJ'] } });
            const wasOn = settings.aceHunt;
            toggleRivalMode(); await frames(2);
            const rebound = notes.at(-1);
            toggleRivalMode(); await frames(2);
            setControls({ keys: { aceSpawn: [] } });
            toggleRivalMode(); await frames(2);
            const unbound = notes.at(-1);
            toggleRivalMode();
            triggerGameOver();
            const over = document.querySelector('#game-over .menu-hint')?.textContent ?? null;
            const start = document.querySelector('[data-prompts="start"]')?.textContent ?? null;
            return { defaults, wasOn, rebound, unbound, over, start, keys: controls().keys.aceSpawn };
        }).then(r => ({
            ...r, pass: /Ace Hunt (on|off) \(Shift\+H\)$/.test(r.defaults.hunt) && /Ace Hunt (on|off) \(Shift\+J\)$/.test(r.rebound) && /^[☠A-Za-z ]+$/.test(r.unbound) && !/Shift/.test(r.unbound)
                && r.over === 'P respawn here (keep score and level) · Enter restart · Y debrief · W S A D orbit the camera'
                && r.start === 'Enter to fly · arrows to choose · shot down? P respawns you in the same session',
        }));
    }, { query: '?autostart', init: () => { Object.defineProperty(navigator, 'keyboard', { configurable: true, value: { getLayoutMap: async () => new Map([['KeyR', 'p'], ['KeyG', 'y']]) } }); } }),
    // WR-04: a keyboard whose key events carry no code (some Android, remote-desktop and TV-box keyboards) still flies with the
    // default bindings, by the printed key; a key with a code is read as before (AZERTY: the physical place wins)
    async emptyCodeKeys(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { keys } = await import('./src/input.js');
            const press = (key, code, type = 'keydown') => document.body.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
            const held = names => names.map(n => keys[n]);
            const down = [['ArrowUp', 'pitchUp'], ['ArrowLeft', 'rollLeft'], ['a', 'yawLeft'], ['D', 'yawRight'], ['w', 'throttleUp'], ['s', 'throttleDown'], [' ', 'fire']];
            for (const [key] of down) press(key, '');
            const pressed = held(down.map(d => d[1]));
            for (const [key] of down) press(key, '', 'keyup');
            const released = held(down.map(d => d[1]));
            press('a', 'KeyQ'); const physical = keys.yawLeft === false; // the code KeyQ (Flares) wins over the printed 'a' (yaw left)
            press('a', 'KeyQ', 'keyup');
            return { pressed, released, physical, pass: pressed.every(Boolean) && released.every(v => v === false) && physical };
        });
    },
    // #1 spawn protection counts down in simulated seconds (independent of how slow the headless frames are)
    async grace(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            state._graceTimer = 5;
            const g0 = state._graceTimer, e0 = state._gameElapsed;
            await frames(30);
            const simSeconds = (state._gameElapsed - e0) / 60, graceUsed = g0 - state._graceTimer;
            return { simSeconds: +simSeconds.toFixed(3), graceUsed: +graceUsed.toFixed(3), pass: simSeconds > 0 && Math.abs(graceUsed - simSeconds) < 0.02 };
        });
    },
    // #2 paused keyboard/mouse actions do not consume ammo; unpaused still works
    async pause(page) {
        const ammo = () => page.evaluate(async () => { const { state } = await import('./src/state.js'); return { paused: state.isPaused, m: state.missileAmmo, b: state.bombAmmo, f: state.flareAmmo, n: state.napalmAmmo }; });
        await page.keyboard.press('Escape');
        const before = await ammo();
        for (const k of ['r', 'e', 'q', 'x']) await page.keyboard.press(k);
        await page.mouse.click(700, 400, { button: 'right' });
        const during = await ammo();
        await page.keyboard.press('Escape');
        await page.keyboard.press('r');
        const after = await ammo();
        return { before, during, after, pass: before.paused && ['m', 'b', 'f', 'n'].every(k => during[k] === before[k]) && !after.paused && after.m === before.m - 1 };
    },
    // PC-01: keys are bindings stored with the pilot. `keys` holds one flag per held action; a new binding flies at
    // once (the old key is dead, a key held across the change is released) and is still there after a reload.
    rebind: Object.assign(async page => {
        await worldReady(page);
        const read = () => page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { keys } = await import('./src/input.js');
            const { controls } = await import('./src/controls/controls.js');
            return { names: Object.keys(keys).join(), on: Object.keys(keys).filter(k => keys[k]).join(), missiles: state.missileAmmo, missile: controls().keys.missile, throttleUp: controls().keys.throttleUp };
        });
        const bind = patch => page.evaluate(async patch => { (await import('./src/controls/controls.js')).setControls({ keys: patch }); }, patch);
        const press = async key => { await page.keyboard.press(key); await wait(80); };

        const rest = await read();
        await page.keyboard.down('ArrowUp');
        const pitching = await read();
        await page.keyboard.up('ArrowUp');
        const released = await read();

        await bind({ missile: ['Digit7'] });
        await press('KeyR');
        const oldKey = await read();        // R no longer fires
        await press('Digit7');
        const newKey = await read();        // Y does, at once

        // a binding changed under a held key: nothing stays stuck
        await page.keyboard.down('KeyW');
        const heldW = await read();
        const swapped = await page.evaluate(async () => {
            const { keys } = await import('./src/input.js');
            const { setControls } = await import('./src/controls/controls.js');
            setControls({ keys: { throttleUp: ['KeyJ'] } });
            return { throttleUp: keys.throttleUp, any: Object.values(keys).some(Boolean) }; // read in the same task as the change
        });
        await page.keyboard.up('KeyW');

        await page.evaluate(async () => { (await import('./src/career/career.js')).flush(); });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await wait(600);
        const reloaded = await read();
        await press('KeyR');
        const reloadedOld = await read();
        await press('Digit7');
        const reloadedNew = await read();
        await page.keyboard.down('KeyW');
        const reloadedW = await read();
        await page.keyboard.up('KeyW');
        await page.keyboard.down('KeyJ');
        const reloadedU = await read();
        await page.keyboard.up('KeyJ');
        const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('vibepilot_career') ?? 'null'));

        const HELD = 'pitchUp,pitchDown,rollLeft,rollRight,yawLeft,yawRight,throttleUp,throttleDown,fire,nitro';
        const tracer = rest.names === HELD && rest.on === '' && pitching.on === 'pitchUp' && released.on === ''
            && oldKey.missiles === rest.missiles && newKey.missiles === rest.missiles - 1
            && heldW.on === 'throttleUp' && swapped.throttleUp === false && !swapped.any
            && reloaded.missile.join() === 'Digit7' && reloaded.throttleUp.join() === 'KeyJ' && reloaded.on === ''
            && reloadedOld.missiles === reloaded.missiles && reloadedNew.missiles === reloaded.missiles - 1
            && reloadedW.on === '' && reloadedU.on === 'throttleUp'
            && stored?.v === 1 && stored.controls?.keys?.missile?.join() === 'Digit7';

        // Settings → Invert pitch flips the keys only: an analog pitch (touch preset, gamepad) keeps its sign, so a
        // preset's own invert is never applied twice. Signs of the pitch rate after one step, each from rest.
        const invert = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { keys, _gpAxes } = await import('./src/input.js');
            const { settings } = await import('./src/core/settings.js');
            const { updatePhysics } = await import('./src/player/flight.js');
            const was = { paused: state.isPaused, invert: settings.invertPitch, mouse: settings.mouseSteering };
            state.isPaused = true; settings.mouseSteering = false; // this block is synchronous: no frame runs inside it
            const sign = (inverted, key, axis) => {
                settings.invertPitch = inverted; state.pitchRate = 0; keys.pitchUp = key; _gpAxes.pitch = axis;
                updatePhysics(1);
                const s = Math.sign(state.pitchRate);
                keys.pitchUp = false; _gpAxes.pitch = 0; state.pitchRate = 0;
                return s;
            };
            const out = { key: sign(false, true, 0), keyInverted: sign(true, true, 0), axis: sign(false, false, 0.5), axisInverted: sign(true, false, 0.5), rest: sign(true, false, 0) };
            settings.invertPitch = was.invert; settings.mouseSteering = was.mouse; state.isPaused = was.paused;
            return out;
        });
        const invertPass = invert.key === -1 && invert.keyInverted === 1 && invert.axis === 1 && invert.axisInverted === 1 && invert.rest === 0;

        // --- Settings → Controls → Keyboard: capture, cancel, clear, reserved keys, Reset ---
        const slot = (action, n) => `[data-key-action="${action}"][data-key-slot="${n}"]`;
        /** What the Keyboard section and the game show right now. */
        const ui = () => page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { settings } = await import('./src/core/settings.js');
            const { controls } = await import('./src/controls/controls.js');
            const { DEFAULT_BINDINGS } = await import('./src/controls/schema.js');
            const { aimingLaser } = await import('./src/player/plane.js');
            const text = sel => document.querySelector(sel)?.textContent ?? null;
            const k = controls().keys;
            return {
                missile: k.missile.join(), laser: k.laser.join(), fire: k.fire.join(),
                defaults: JSON.stringify(k) === JSON.stringify(DEFAULT_BINDINGS),
                open: !document.getElementById('settings-dialog').hidden, paused: state.isPaused,
                capturing: document.querySelectorAll('.key-slot.capturing').length,
                msg: text('.key-msg'), slot0: text('[data-key-action="missile"][data-key-slot="0"]'), slot1: text('[data-key-action="missile"][data-key-slot="1"]'),
                rows: document.querySelectorAll('#settings-keys [data-key-row]').length, slots: document.querySelectorAll('#settings-keys [data-key-action]').length,
                time: settings.timeOfDay, muted: settings.muted, laserOn: aimingLaser.visible, hitboxes: !!state.debugCollision,
                missiles: state.missileAmmo, focus: document.activeElement?.dataset?.keyAction ?? document.activeElement?.tagName,
            };
        });
        const capture = async (action, n, key) => { await page.click(slot(action, n)); await page.keyboard.press(key); await wait(60); };

        await page.keyboard.press('Escape'); // pause
        await page.click('#paused [data-action="settings"]');
        await page.click('#settings-controls > summary');
        const opened = await ui();
        await page.click('[data-key-reset]');
        const resetFirst = await ui();       // the tracer's bindings are gone

        await page.click(slot('missile', 0));
        const waiting = await ui();
        await page.keyboard.press('Digit7'); await wait(60);
        const bound = await ui();            // missile: Y, Settings still open
        await capture('missile', 1, 'Escape');
        const cancelled = await ui();        // Esc cancels the wait — it does not close Settings or resume the game
        await capture('missile', 1, 'Enter');
        const reservedEnter = await ui();
        await capture('missile', 1, 'Tab');
        const reservedTab = await ui();
        await capture('missile', 1, 'KeyT');
        const boundT = await ui();           // T went to the slot: no day/night switch while capturing
        await capture('missile', 1, 'Backspace');
        const cleared = await ui();
        // a key still held from before the click repeats: ignored, the slot keeps waiting for a fresh key
        await page.keyboard.down('KeyJ');
        await page.click(slot('missile', 1));
        await page.keyboard.down('KeyJ');    // the second down without an up is an auto-repeat
        const repeating = await ui();
        await page.keyboard.up('KeyJ');
        await page.keyboard.press('Digit8'); await wait(60);
        const afterRepeat = await ui();
        await capture('fire', 1, 'Space');   // the key fire already has; its release must not start a new wait
        const spaceAgain = await ui();
        await capture('missile', 1, 'ShiftLeft'); // a modifier is a key like any other
        const modifier = await ui();
        await page.click(slot('missile', 0));
        await page.click('#settings-title'); // the slot loses focus: the wait is over
        const blurred = await ui();

        await capture('laser', 0, 'Backspace');
        await capture('laser', 1, 'Backspace');
        const unbound = await ui();
        await page.click('#settings-dialog [data-action="close-settings"]');
        await page.keyboard.press('Escape'); // resume
        const flying = await ui();
        await page.keyboard.press('KeyF'); await wait(80);
        const noLaserKey = await ui();       // F is no longer the laser

        await page.keyboard.press('Escape');
        await page.click('#paused [data-action="settings"]');
        await page.click(slot('missile', 0));
        await page.evaluate(async () => { (await import('./src/game/session.js')).closeSettings(); }); // Settings closes under a waiting slot (gamepad B)
        const closedWhileWaiting = await ui();
        await page.click('#paused [data-action="settings"]');
        await page.click('[data-key-reset]');
        const resetLast = await ui();

        // --- Conflicts flagged, labels for the player's keyboard, controls lists made from the bindings ---
        /** The flags, labels and lists, and what the game did. */
        const flags = () => page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { keys } = await import('./src/input.js');
            const { controls } = await import('./src/controls/controls.js');
            const { DEFAULT_BINDINGS } = await import('./src/controls/schema.js');
            const text = sel => document.querySelector(sel)?.textContent ?? null;
            const summary = document.querySelector('.key-conflicts');
            const k = controls().keys;
            return {
                flagged: [...document.querySelectorAll('[data-key-row].ctl-conflict')].map(r => r.dataset.keyRow).join(),
                count: summary?.dataset.conflicts ?? null, summary: summary?.textContent ?? null,
                notes: Object.fromEntries(['missile', 'bomb', 'fire', 'camera', 'radar', 'laser'].map(a => [a, text(`[data-key-row="${a}"] .key-note`)])),
                labels: Object.fromEntries(['flares', 'camera', 'radar', 'missile'].map(a => [a, text(`[data-key-action="${a}"][data-key-slot="0"]`)])),
                names: [...document.querySelectorAll('#settings-keys .key-name')].map(n => n.textContent).join('|'),
                keyboardList: text('[data-controls-list="keyboard"]'), instructions: text('[data-controls-list="instructions"]'),
                damage: text('#bullet-damage-value'), instructionsPanel: text('#instructions'),
                settingLabels: [...document.querySelectorAll('#settings-dialog [data-key-label]')].map(el => `${el.dataset.keyLabel}=${el.textContent}`).join(),
                camera: k.camera.join(), radar: k.radar.join(), defaults: JSON.stringify(k) === JSON.stringify(DEFAULT_BINDINGS),
                missiles: state.missileAmmo, bombs: state.bombAmmo, hitboxes: !!state.debugCollision, perf: window.__vpPerf.snapshot().enabled,
                fire: keys.fire, paused: state.isPaused, open: !document.getElementById('settings-dialog').hidden,
            };
        });
        const hit = async key => { await page.keyboard.press(key); await wait(80); };

        const clean = await flags();         // default keys: nothing flagged; the layout map names the Q key "A"
        await hit('KeyP');                   // P is free: the profiler toggles (the control for "stays quiet" below)
        const perfOn = await flags();
        await hit('KeyP');
        const perfOff = await flags();

        await capture('camera', 0, 'KeyJ');  // the two view actions are rows like any other
        await capture('radar', 1, 'KeyJ');
        await capture('missile', 0, 'Digit7');
        await capture('missile', 1, 'KeyB'); // on a debug key
        await capture('bomb', 1, 'KeyP');    // on the profiler's key
        await capture('fire', 1, 'Digit7');    // the key missiles already have
        await capture('laser', 0, 'Backspace');
        await capture('dayNight', 0, 'Digit9'); // a free key: no flag, and the Settings label follows
        const marked = await flags();
        const damageShown = await page.evaluate(async () => { // the gun damage value outside the generated lines still updates
            const { state } = await import('./src/state.js');
            const { updateDamageUI } = await import('./src/ui/hud.js');
            const was = state.playerDamageMultiplier;
            state.playerDamageMultiplier = 7; updateDamageUI();
            const shown = document.getElementById('bullet-damage-value')?.textContent ?? null;
            state.playerDamageMultiplier = was; updateDamageUI();
            return shown;
        });

        await page.click('#settings-dialog [data-action="close-settings"]');
        await page.keyboard.press('Escape'); // resume
        await page.evaluate(async () => { const { state } = await import('./src/state.js'); state.missileAmmo = 3; state.bombAmmo = 4; state.bombCooldown = 0; });
        const armed = await flags();
        await hit('KeyB');
        const pressedB = await flags();      // a missile, and no hitboxes
        await hit('KeyP');
        const pressedP = await flags();      // a bomb, and no profiler
        await page.keyboard.press('Escape');
        await hit('KeyP');
        const pausedP = await flags();       // paused: no bomb, still no profiler
        await page.keyboard.press('Escape');
        await page.keyboard.down('Digit7'); await wait(80);
        const holdingY = await flags();      // one key, two actions: the gun is held and one missile left
        await page.keyboard.up('Digit7'); await wait(80);
        const releasedY = await flags();
        // two keys on one action (the gun: Space and Y): letting go of one keeps it on while the other is down
        await page.keyboard.down('Space'); await page.keyboard.down('Digit7'); await page.keyboard.up('Space'); await wait(60);
        const oneOfTwo = await flags();
        await page.keyboard.up('Digit7'); await wait(60);
        const noneOfTwo = await flags();

        await page.keyboard.press('Escape');
        await page.click('#paused [data-action="settings"]');
        await page.click('[data-key-reset]');
        const unflagged = await flags();
        await page.evaluate(async () => { (await import('./src/career/career.js')).flush(); }); // later probes start from the default keys
        await page.click('#settings-dialog [data-action="close-settings"]');
        await page.keyboard.press('Escape'); // resume
        await hit('KeyB');
        const debugBack = await flags();     // B is free again: the hitbox toggle answers
        await hit('KeyB');

        const NAMES = 'Pitch up|Pitch down|Roll left|Roll right|Yaw left|Yaw right|Throttle up|Throttle down|Fire guns|Nitro|Missiles|Bomb|Flares|Napalm|Aiming laser|Day / night|Mute|Spawn an ace|Summon a boss|Camera distance|Radar range|Arcade / classic flight|Co-pilot: normal / arcade / off|Show the keys|Give feedback|All panels / clean screen';
        const has = (text, ...parts) => typeof text === 'string' && parts.every(p => text.includes(p));
        const flagsPass = clean.flagged === '' && clean.count === '0' && clean.names === NAMES
            && clean.labels.flares === 'A' && clean.labels.camera === 'Z' && clean.labels.radar === 'O'
            && has(clean.keyboardList, '↑/↓ pitch', 'A/D yaw', 'W/S throttle', 'Space gun', 'R missiles', 'A flares', 'F laser', 'Esc pause', 'Shift+H Ace Hunt')
            && has(clean.instructions, '↑/↓: Pitch', 'R: Fire Missile', 'A: Deploy Flares', 'F: Toggle Aiming Laser')
            && clean.settingLabels === 'mute=V,aceSpawn=H,bossSummon=K,dayNight=T,camera=Z,radar=O,fullHud=0,copilot=G,flightModel=Y,flightModel=Y,keyList=L' && marked.settingLabels === 'mute=V,aceSpawn=H,bossSummon=K,dayNight=9,camera=J,radar=O,fullHud=0,copilot=G,flightModel=Y,flightModel=Y,keyList=L' && unflagged.settingLabels === clean.settingLabels
            && has(marked.keyboardList, '9 day/night') && has(marked.instructions, '9: Day/Night')
            && perfOn.perf === !clean.perf && perfOff.perf === clean.perf
            && marked.camera === 'KeyJ' && marked.radar === 'KeyO,KeyJ' && marked.labels.camera === 'J'
            && marked.flagged === 'fire,missile,bomb,camera,radar' && marked.count === '4' && has(marked.summary, '4')
            && has(marked.notes.missile, 'also: Fire guns', 'debug key B') && has(marked.notes.fire, 'also: Missiles')
            && has(marked.notes.bomb, 'debug key P') && has(marked.notes.camera, 'also: Radar range') && has(marked.notes.radar, 'also: Camera distance')
            && marked.notes.laser === ''
            && has(marked.keyboardList, '7 missiles', '— laser', 'A flares') && !has(marked.keyboardList, 'R missiles')
            && has(marked.instructions, '7: Fire Missile', '—: Toggle Aiming Laser') && !has(marked.instructions, 'R: Fire Missile')
            && damageShown === '7' && marked.damage !== null && has(marked.instructionsPanel, 'Gun damage', 'Mouse', 'Esc')
            && !armed.paused && armed.missiles === 3 && armed.bombs === 4
            && pressedB.missiles === 2 && pressedB.hitboxes === armed.hitboxes
            && pressedP.bombs === 3 && pressedP.perf === armed.perf
            && pausedP.paused && pausedP.bombs === 3 && pausedP.perf === armed.perf
            && holdingY.fire === true && holdingY.missiles === 1 && releasedY.fire === false && releasedY.missiles === 1
            && oneOfTwo.fire === true && noneOfTwo.fire === false
            && unflagged.defaults && unflagged.flagged === '' && unflagged.count === '0' && unflagged.labels.missile === 'R' && unflagged.labels.camera === 'Z'
            && has(unflagged.keyboardList, 'R missiles', 'F laser') && has(unflagged.instructions, 'R: Fire Missile')
            && debugBack.hitboxes === !armed.hitboxes;

        const stays = s => s.open && s.paused && s.capturing === 0;
        const capturePass = opened.open && opened.rows === 26 && opened.slots === 52 && opened.missile === 'Digit7'
            && resetFirst.defaults && resetFirst.slot0 === 'R' && resetFirst.slot1 === '—'
            && waiting.capturing === 1 && waiting.slot0 === 'Press a key…' && waiting.msg === 'Esc cancels · Backspace clears' && waiting.focus === 'missile'
            && bound.missile === 'Digit7' && bound.slot0 === '7' && stays(bound)
            && cancelled.missile === 'Digit7' && stays(cancelled)
            && reservedEnter.missile === 'Digit7' && /reserved/.test(reservedEnter.msg) && stays(reservedEnter)
            && reservedTab.missile === 'Digit7' && /reserved/.test(reservedTab.msg) && stays(reservedTab) && reservedTab.focus === 'missile'
            && boundT.missile === 'Digit7,KeyT' && boundT.slot1 === 'T' && boundT.time === opened.time && stays(boundT)
            && cleared.missile === 'Digit7' && cleared.slot1 === '—' && stays(cleared)
            && repeating.capturing === 1 && repeating.missile === 'Digit7'
            && afterRepeat.missile === 'Digit7,Digit8' && stays(afterRepeat)
            && spaceAgain.fire === 'Space' && stays(spaceAgain)
            && modifier.missile === 'Digit7,ShiftLeft' && modifier.slot1 === 'L Shift' && stays(modifier)
            && blurred.capturing === 0 && blurred.missile === 'Digit7,ShiftLeft' && blurred.open
            && unbound.laser === '' && stays(unbound)
            && !flying.open && !flying.paused && noLaserKey.laserOn === flying.laserOn
            && closedWhileWaiting.capturing === 0 && !closedWhileWaiting.open && closedWhileWaiting.paused && closedWhileWaiting.missile === 'Digit7,ShiftLeft'
            && resetLast.defaults && resetLast.open && resetLast.muted === opened.muted && resetLast.time === opened.time && resetLast.hitboxes === opened.hitboxes;

        const pass = tracer && invertPass && capturePass && flagsPass;
        return {
            tracer, invertPass, capturePass, flagsPass, invert,
            rest, pitching: pitching.on, oldKey: oldKey.missiles, newKey: newKey.missiles, heldW: heldW.on, swapped, reloaded, reloadedOld: reloadedOld.missiles, reloadedNew: reloadedNew.missiles, reloadedW: reloadedW.on, reloadedU: reloadedU.on, storedV: stored?.v,
            opened, resetFirst, waiting, bound, cancelled, reservedEnter, reservedTab, boundT, cleared, repeating, afterRepeat, spaceAgain, modifier, blurred, unbound, flying, noLaserKey, closedWhileWaiting, resetLast,
            clean, perfOn: perfOn.perf, perfOff: perfOff.perf, marked, damageShown, armed, pressedB, pressedP, pausedP, holdingY, releasedY, oneOfTwo: oneOfTwo.fire, noneOfTwo: noneOfTwo.fire, unflagged, debugBack: debugBack.hitboxes,
            pass,
        };
        // init: a keyboard whose Q key prints "a" (AZERTY) — labels come from the browser's layout map where it has one
    }, { query: '?autostart&invulnerable', init: () => { Object.defineProperty(navigator, 'keyboard', { configurable: true, value: { getLayoutMap: async () => new Map([['KeyQ', 'a']]) } }); } }),
    // #3 parented airport turrets use world coordinates; #8/#11 airport death exposes turrets in the world
    async turrets(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { groundUnits } = await import('./src/entities/registry.js');
            const { groundUnitWorldPos, canDamageGround } = await import('./src/combat/damage.js');
            const { killGroundUnit } = await import('./src/entities/groundUnits.js');
            const { scene } = await import('./src/core/scene.js');
            await new Promise(r => { let i = 0; const f = () => (++i >= 3 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }); // let updateAI refresh caches
            state.isPaused = true;
            const airport = groundUnits.find(u => u.userData.type === 'airport' && u.userData.dependents?.length);
            if (!airport) return { pass: false, error: 'no airport' };
            const t = airport.userData.dependents[0];
            const expected = t.getWorldPosition(new THREE.Vector3());
            const cachedErr = groundUnitWorldPos(t).distanceTo(expected);
            const localDiffers = t.position.distanceTo(expected) > 1;
            const protectedBefore = !canDamageGround(t, 'bullet') && !canDamageGround(t, 'missile');
            airport.userData._alive = true; airport.userData.hp = 0;
            killGroundUnit(airport);
            const after = { parentIsScene: t.parent === scene, inRegistry: groundUnits.includes(t), exposed: canDamageGround(t, 'bullet'), worldPosKept: groundUnitWorldPos(t).distanceTo(expected) < 0.01 };
            return { cachedErr, localDiffers, protectedBefore, after, pass: cachedErr < 0.01 && localDiffers && protectedBefore && Object.values(after).every(Boolean) };
        });
    },
    // #4 direct missile hit on a large unit deals damage; #5 one blast damages every original victim
    async missileSplash(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { enemies, missiles, groundUnits } = await import('./src/entities/registry.js');
            const { updateProjectiles } = await import('./src/combat/projectiles.js');
            const { createGroundUnit } = await import('./src/entities/groundUnits.js');
            const { scene } = await import('./src/core/scene.js');
            const { groundLevel } = await import('./src/config.js');
            state.isPaused = true;
            const [e1, e2] = enemies;
            const place = (e, x) => e.parts.forEach(p => { p.position.set(x, 60, 900); p.userData.hp = 10; });
            place(e1, 900); place(e2, 901);
            const missile = (x, y, z) => { const m = new THREE.Object3D(); m.position.set(x, y, z); m.velocity = new THREE.Vector3(); m.life = 100; m.speed = 0; m.dropPhase = 1; m.trailTimer = 99; m.target = null; scene.add(m); missiles.push(m); };
            missile(900.5, 60, 900);
            updateProjectiles(0);
            const splash = { e1Alive: enemies.includes(e1), e2Alive: enemies.includes(e2) };
            const d = createGroundUnit('destroyer'); d.position.set(-900, groundLevel + 1, -900); d.userData.hp = 100; scene.add(d); groundUnits.push(d);
            missile(-900 + 51, groundLevel + 6, -900); // inside the 50-radius collision sphere, 51 units from the centre
            updateProjectiles(0);
            return { splash, destroyerHp: d.userData.hp, pass: !splash.e1Alive && !splash.e2Alive && d.userData.hp < 100 };
        });
    },
    // #6 enemies leaving the map are recycled without score/XP
    async outOfBounds(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { enemies } = await import('./src/entities/registry.js');
            const { updateAI } = await import('./src/ai.js');
            state.isPaused = true;
            const before = { score: state.score, xp: state.xp, n: enemies.length };
            const [a, b] = enemies; // two at once also exercises deferred removal
            for (const e of [a, b]) e.parts.forEach(p => { p.position.x += 5000; });
            updateAI(0);
            const after = { score: state.score, xp: state.xp, n: enemies.length, gone: !enemies.includes(a) && !enemies.includes(b) };
            return { before, after, pass: after.score === before.score && after.xp === before.xp && after.n === before.n && after.gone };
        });
    },
    // #7 gun cadence independent of frame rate
    async cadence(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { keys } = await import('./src/input.js');
            const { updatePhysics } = await import('./src/player/flight.js');
            state.isPaused = true;
            const shotsAt = (dt, frameUnits) => {
                state.gunAmmo = 1e6; state.shootCooldown = 0; keys.fire = true;
                const before = state.gunAmmo;
                for (let f = 0; f < frameUnits / dt; f++) updatePhysics(dt);
                keys.fire = false;
                return before - state.gunAmmo;
            };
            const r = { fps144: shotsAt(60 / 144, 240), fps60: shotsAt(1, 240), fps20: shotsAt(3, 240), fps10: shotsAt(6, 240) };
            return { ...r, pass: Math.max(...Object.values(r)) - Math.min(...Object.values(r)) <= 1 };
        });
    },
    // #8 one damage pipeline: eligibility per weapon, one death + one reward per target, rewards per kind
    async damagePipeline(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { groundUnits, airUnits, enemies } = await import('./src/entities/registry.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const { killGroundUnit } = await import('./src/entities/groundUnits.js');
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            await frames(3); // updateAI marks ground units alive
            state.isPaused = true;
            const tanks = groundUnits.filter(u => u.userData.type === 'tank' && u.userData.hp > 0);
            const hangar = groundUnits.find(u => u.userData.type === 'hangar');
            const [tank, spareTank] = tanks, air = airUnits.find(a => a.hp > 0), fighter = enemies[0];
            const hangarHp = hangar.userData.hp, score0 = state.score;
            const blast = beginHits('missile');
            const hangarTookMissile = blast.damage(hangar, 50);
            blast.damage(tank, 9999); blast.damage(tank, 9999); // struck and splashed in the same blast
            blast.damage(air, 9999); blast.damage(fighter, 9999);
            const result = blast.finish();
            // streak multiplier ×1, ×2, ×3 for three kills within 5 s
            const expected = tank.userData.xpValue * 1 + air.xpValue * 2 + 25 * 3;
            const bomb = beginHits('bomb'); const hangarTookBomb = bomb.damage(hangar, 10); bomb.finish();
            const score1 = state.score;
            killGroundUnit(spareTank, { reward: false });
            return {
                kills: result.kills, scoreGained: score1 - score0, expected, hangarTookMissile, hangarTookBomb,
                removed: !groundUnits.includes(tank) && !airUnits.includes(air) && !enemies.includes(fighter),
                noRewardKill: state.score === score1 && !groundUnits.includes(spareTank),
                pass: result.kills === 3 && score1 - score0 === expected && !hangarTookMissile && hangarTookBomb && hangar.userData.hp === hangarHp - 10 && !groundUnits.includes(tank) && !airUnits.includes(air) && !enemies.includes(fighter) && state.score === score1,
            };
        });
    },
    // #20 entity contract: one HP/alive/position rule for every unit kind; missile + reticle share targeting
    async entityContract(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { airUnits, enemies, baseMarkers } = await import('./src/entities/registry.js');
            const { entityKind, isAlive, missileTargets, nearestAlive } = await import('./src/entities/contract.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const { plane } = await import('./src/player/plane.js');
            state.isPaused = true;
            const kinds = [...new Set([...missileTargets()].map(entityKind))].sort();
            const airBase = baseMarkers.find(bm => bm.units.length > 1 && bm.units.every(u => u.group) && bm.units.filter(isAlive).length > 1);
            const victim = airBase.units.find(isAlive);
            const aliveBefore = airBase.alive;
            const hits = beginHits('missile'); hits.damage(victim, 1e6); hits.finish();
            const fighter = enemies[0];
            plane.position.copy(fighter.parts[0].position).add(new THREE.Vector3(2, 0, 0));
            const nearest = nearestAlive(plane.position, missileTargets());
            return {
                kinds, aliveBefore, aliveAfter: airBase.alive, airHpOnlyOnUnit: airUnits.every(a => !('hp' in a.userData)),
                nearestIsFighter: nearest === fighter,
                pass: kinds.join() === 'air,fighter,ground' && airBase.alive === aliveBefore - 1 && airUnits.every(a => !('hp' in a.userData)) && nearest === fighter,
            };
        });
    },
    // #7 bounded sub-steps: the same flight gives the same result at 60, 20 and 10 fps
    async fixedStep(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { simulate } = await import('./src/game/simulation.js');
            const { updatePhysics } = await import('./src/player/flight.js');
            const { plane } = await import('./src/player/plane.js');
            const { keys } = await import('./src/input.js');
            state.isPaused = true; // freeze the real loop; drive the simulation directly
            const start = { pos: plane.position.clone().setY(10), quat: plane.quaternion.clone() };
            const fly = (step, frames, stepFn) => {
                plane.position.copy(start.pos); plane.quaternion.copy(start.quat);
                Object.assign(state, { speed: 0.5, pitchRate: 0, rollRate: 0, yawRate: 0, _graceTimer: 1000 });
                state._mouseNDC.x = state._mouseNDC.y = 0;
                keys.throttleUp = keys.rollLeft = keys.yawLeft = true;
                for (let i = 0; i < frames; i++) stepFn(step);
                keys.throttleUp = keys.rollLeft = keys.yawLeft = false;
                return plane.position.clone();
            };
            const p60 = fly(1, 120, simulate), p20 = fly(3, 40, simulate), p10 = fly(6, 20, simulate);
            const unstepped10 = fly(6, 20, updatePhysics); // the old behaviour: one big integration per frame
            const r = v => +v.toFixed(4);
            return { at20: r(p20.distanceTo(p60)), at10: r(p10.distanceTo(p60)), unsteppedAt10: r(unstepped10.distanceTo(p60)), pass: p20.distanceTo(p60) < 1e-6 && p10.distanceTo(p60) < 1e-6 && !state.isGameOver };
        });
    },
    // #7 swept bullets hit a target crossed between two samples
    async sweptBullet(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { enemies, bullets } = await import('./src/entities/registry.js');
            const { resolveCollisions } = await import('./src/combat/collision.js');
            const { scene } = await import('./src/core/scene.js');
            state.isPaused = true;
            const e = enemies[0];
            e.parts.forEach((p, i) => { p.position.set(1500 + i * 50, 100, 1500); p.userData.hp = 5; });
            const b = new THREE.Mesh(new THREE.SphereGeometry(0.3), new THREE.MeshBasicMaterial());
            b.userData = { type: 'bullet', collisionRadius: 0.3, damage: 1 }; b.life = 100; b.velocity = new THREE.Vector3(10.8, 0, 0);
            b.prevPosition = new THREE.Vector3(1494.6, 100, 1500); b.position.set(1505.4, 100, 1500);
            scene.add(b); bullets.push(b);
            resolveCollisions();
            return { partHp: e.parts[0].userData.hp, bulletRemoved: !bullets.includes(b), pass: e.parts[0].userData.hp === 4 && !bullets.includes(b) };
        });
    },
    // #10 debug helpers are not recreated every frame and are released when toggled off
    async debugLeak(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { scene } = await import('./src/core/scene.js');
            const Original = THREE.Box3Helper; let made = 0, disposed = 0;
            THREE.Box3Helper = class extends Original { constructor(...args) { super(...args); made++; this.geometry.addEventListener('dispose', () => disposed++); } };
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            state.isPaused = true;
            state.debugCollision = true; await frames(3);
            const afterOn = made; await frames(30);
            const afterMore = made;
            state.debugCollision = false; await frames(3);
            let helpersLeft = 0; scene.traverse(o => { if (o.userData.debugHelper) helpersLeft++; });
            THREE.Box3Helper = Original;
            return { afterOn, afterMore, disposed, helpersLeft, pass: afterOn > 0 && afterMore === afterOn && helpersLeft === 0 && disposed === made };
        });
    },
    // Instanced drawing (core/batches.js): the copies follow the units — tinted, hidden, destroyed — and far fewer draw calls than units
    async batches(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { scene, camera, gfxRoot, renderer } = await import('./src/core/scene.js');
            const { groundUnits } = await import('./src/entities/registry.js'), { updateBatches, batchStats } = await import('./src/core/batches.js');
            const { killGroundUnit } = await import('./src/entities/groundUnits.js'), { updateEffects } = await import('./src/effects/effects.js'), { tankHullLook } = await import('./src/entities/looks/armour.js');
            state.isPaused = true;
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const tank = groundUnits.find(u => u.userData.type === 'tank'), hull = tank.children[0], p = tank.getWorldPosition(new THREE.Vector3());
            const drawn = (geometry = tankHullLook(), away = 1) => { // is there a copy exactly where the hull is, and of which colour?
                camera.position.copy(p).add(new THREE.Vector3(0, 20 * away, 40 * away)); camera.lookAt(p); camera.updateMatrixWorld(); scene.updateMatrixWorld(); updateBatches(camera, false);
                const m = gfxRoot.children.find(o => o.isInstancedMesh && o.geometry === geometry), at = new THREE.Matrix4(), c = new THREE.Color();
                if (m.visible) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, at); if (at.elements.every((v, k) => Math.abs(v - hull.matrixWorld.elements[k]) < 1e-3)) { m.getColorAt(i, c); return c.getHexString(); } }
                return null;
            };
            const plain = drawn(), plainModelNear = drawn(hull.geometry), farAway = drawn(hull.geometry, 14), detailedFar = drawn(tankHullLook(), 14); // the detailed look near by, the plain model from afar
            hull.material.color.setHex(0xff0000); const tinted = drawn();
            tank.visible = false; const hidden = drawn(); tank.visible = true;
            tank.position.x += 5; p.x += 5; const moved = drawn();
            killGroundUnit(tank); for (let i = 0; i < 80; i++) updateEffects(1);
            const dead = drawn();
            const skipped = !hull.layers.test(camera.layers);
            return { plain, plainModelNear, farAway, detailedFar, tinted, hidden, moved, dead, skipped, stats: batchStats(), calls: renderer.info.render.calls, units: groundUnits.length,
                pass: plain === 'ffffff' && plainModelNear === null && farAway === 'ffffff' && detailedFar === null && tinted === 'ff0000' && hidden === null && moved === 'ff0000' && dead === null && skipped && renderer.info.render.calls < 300 };
        });
    },
    // A fence section is part of one merged mesh: hit, it leaves the picture; leaning, it stays where it stands
    async mergedFences(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { _fenceRegistry } = await import('./src/entities/registry.js');
            const { _damageFenceNear, _updateFenceDamageState } = await import('./src/entities/fences.js');
            state.isPaused = true;
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            for (let i = 0; i < 100 && !Object.keys(_fenceRegistry).length; i++) await frames(2);
            await frames(3);
            const reg = Object.values(_fenceRegistry).find(r => r.posts.filter(p => p.touch).length > 4), sections = reg.posts.filter(p => p.touch);
            const spread = p => { const g = p.mesh.children[0].geometry; g.computeBoundingBox(); return { size: g.boundingBox.getSize(new THREE.Vector3()).length(), off: g.boundingBox.getCenter(new THREE.Vector3()).distanceTo(p.worldPos) }; };
            const standing = spread(sections[0]);
            _damageFenceNear(sections[0].worldPos, 1); await frames(3);
            const gone = spread(sections[0]);
            const random = Math.random; Math.random = () => 0.001; // every section leans
            for (const b of reg.bases) b.alive = 0;
            _updateFenceDamageState(reg.bases[0].id); Math.random = random;
            const leaning = sections.slice(1).filter(p => p.tiltApplied).map(spread);
            return { standing, gone, leaning: leaning.length, furthest: Math.max(...leaning.map(l => l.off)), pass: standing.size > 5 && gone.size < 0.01 && !reg.posts.includes(sections[0]) && leaning.length > 0 && leaning.every(l => l.off < 30) };
        });
    },
    // Every fence, gate and tower belongs to a base on the ground and stands where one can (entities/compoundPlan.js), on several maps
    async compounds(page) {
        const maps = [];
        for (const seed of [7, 11, 13, 15]) {
            await page.goto(page.url().replace(/\?.*$/, `?autostart&seed=${seed}&graphics=low`), { waitUntil: 'load' });
            await worldReady(page);
            maps.push(await page.evaluate(async seed => {
                const { perimeters } = await import('./src/entities/fences.js'), { outsideBy } = await import('./src/entities/compoundPlan.js');
                const { _fenceRegistry, baseMarkers, groundUnits } = await import('./src/entities/registry.js'), { heightAt } = await import('./src/world/terrain.js'), { waterLevel } = await import('./src/config.js');
                for (let i = 0; i < 200 && !perimeters.length; i++) await new Promise(r => requestAnimationFrame(r));
                const problems = [], v = new THREE.Vector3(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
                const wings = baseMarkers.filter(b => /Wing/.test(b.name)), land = baseMarkers.filter(b => /^(Airbase|Forward Base)/.test(b.name));
                if (wings.length !== 5 || wings.some(b => _fenceRegistry[b.id])) problems.push('an air wing has a fence');
                for (const b of land) if (!_fenceRegistry[b.id]) problems.push(`${b.name}: no fence`);
                for (const P of perimeters) {
                    const say = what => problems.push(`${P.name}: ${what}`), { runs, gate, towers } = P.plan;
                    for (const run of runs) {
                        if (flat(run[0], run[run.length - 1]) < 13.9) say('a scrap of fence');
                        run.forEach((p, i) => {
                            if (heightAt(p.x, p.z) <= waterLevel + 0.4 || Math.abs(p.y - heightAt(p.x, p.z)) > 0.01) say('a post in the water or off the ground');
                            if (perimeters.some(Q => Q !== P && outsideBy(Q, p.x, p.z) < -0.01)) say('wire inside another compound');
                            const q = run[i + 1];
                            if (!q) return;
                            for (const u of groundUnits) {
                                const r = { tank: 6, truck: 5, hangar: 18 }[u.userData.type];
                                if (!r || flat(u.getWorldPosition(v), p) > 60) continue;
                                const L = flat(p, q), t = Math.max(0, Math.min(1, ((v.x - p.x) * (q.x - p.x) + (v.z - p.z) * (q.z - p.z)) / L / L));
                                if (Math.hypot(v.x - p.x - (q.x - p.x) * t, v.z - p.z - (q.z - p.z) * t) < r) say(`wire through a ${u.userData.type}`);
                            }
                        });
                    }
                    if (gate) {
                        for (const g of gate.pillars) if (!runs.some(run => flat(run[0], g) < 0.05 || flat(run[run.length - 1], g) < 0.05)) say('a gate pillar with no wire');
                        if (Math.abs(gate.pillars[0].y - gate.pillars[1].y) > 1.2) say('a crooked gate');
                    }
                    for (const t of towers) if (!runs.some(run => flat(run[0], t) < 0.05 || flat(run[run.length - 1], t) < 0.05)) say('a tower with no wire');
                    // What is really in the scene, not only the plan
                    for (const p of P.reg.posts) if (outsideBy(P, p.worldPos.x, p.worldPos.z) > 24) say('a piece away from the compound');
                    for (const p of P.reg.posts.filter(p => p.touch)) { const g = p.mesh.children[0].geometry; g.computeBoundingBox(); if (outsideBy(P, ...g.boundingBox.getCenter(v).toArray().filter((_, i) => i !== 1)) > 3) say('wire drawn away from the compound'); }
                }
                return { seed, compounds: perimeters.length, land: land.length, gates: perimeters.filter(P => P.plan.gate).length, towers: perimeters.reduce((n, P) => n + P.towers.length, 0), problems: [...new Set(problems)] };
            }, seed));
        }
        return { maps, pass: maps.every(m => m.problems.length === 0 && m.compounds === m.land && m.gates >= m.land * 0.8) };
    },
    // The map comes from the seed alone, never from the graphics level: everyone in a room must stand on the same ground
    async graphicsKeepMap(page) {
        const seen = [];
        for (const level of ['low', 'medium', 'high']) {
            await page.goto(page.url().replace(/\?.*$/, `?autostart&seed=4242&graphics=${level}`), { waitUntil: 'load' });
            await worldReady(page);
            seen.push(await page.evaluate(async () => {
                const { groundUnits, obstacles } = await import('./src/entities/registry.js'), { quality } = await import('./src/core/quality.js'), { forestStats } = await import('./src/world/forests.js');
                return { level: quality().name, at: groundUnits.concat(obstacles).map(u => `${u.position.x.toFixed(2)},${u.position.z.toFixed(2)}`).join(';'), trees: forestStats().trees + (await import('./src/world/groves.js')).groveStats().trees };
            }));
        }
        const [low, medium, high] = seen;
        return { levels: seen.map(s => s.level), trees: seen.map(s => s.trees), units: low.at.split(';').length, pass: seen.map(s => s.level).join() === 'low,medium,high' && low.at.length > 100 && low.at === medium.at && low.at === high.at && low.trees < medium.trees && medium.trees < high.trees };
    },
    // The single-player islands: bases stand where the old generator has them; units stand on level ground, nothing floats inside a hill, the
    // drawn ground is the ground the plane meets, and the land is the same on every graphics level
    async newLand(page) {
        const load = async query => {
            await page.goto(page.url().replace(/\?.*$/, `?autostart&seed=4242${query}`), { waitUntil: 'load' });
            await worldReady(page);
            return page.evaluate(async () => {
                const { terrainFields, heightAt, TERRAIN } = await import('./src/world/terrain.js'), { placementReport } = await import('./src/world/populate.js'), R = await import('./src/entities/registry.js');
                const { waterLevel } = await import('./src/config.js'), { islets } = await import('./src/world/world.js'), { groveStats } = await import('./src/world/groves.js');
                const p = new THREE.Vector3(), uneven = [], fields = terrainFields();
                for (const u of R.groundUnits) { u.getWorldPosition(p); if (p.y > waterLevel + 1 && Math.abs(heightAt(p.x, p.z) - TERRAIN.surface - 0.6) > 0.7) uneven.push(+(heightAt(p.x, p.z) - TERRAIN.surface).toFixed(1)); }
                const buried = [...R.collectibles, ...(R.markers ?? [])].filter(c => c.getWorldPosition(p).y < heightAt(p.x, p.z)).length;
                let sum = 0, peak = 0, bad = 0, off = 0;
                const crash = async () => { // under the highest ground
                    const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js'), { simulate } = await import('./src/game/simulation.js');
                    let top = { h: -99 };
                    for (const f of fields) for (let k = 0; k < f.h.length; k++) if (f.h[k] > top.h) { const i = k % f.nx, c = f.cell ?? TERRAIN.cell; top = { h: f.h[k], x: f.x0 + i * c, z: f.z0 + (k - i) / f.nx * c }; }
                    state._graceTimer = 0; plane.position.set(top.x, TERRAIN.surface + top.h - 0.5, top.z); simulate(1);
                    return state.isGameOver;
                };
                for (const f of fields) for (let k = 0; k < f.h.length; k++) { if (!Number.isFinite(f.h[k])) bad++; peak = Math.max(peak, f.h[k]); sum = (sum * 31 + Math.round(f.h[k] * 100)) | 0; }
                islets[0].mesh?.traverse(o => { const a = o.geometry?.attributes.position; if (a) for (let i = 0; i < 65 * 65; i += 7) if (a.getY(i) > waterLevel) off = Math.max(off, Math.abs(a.getY(i) - heightAt(a.getX(i), a.getZ(i)))); });
                return { bases: placementReport.bases.map(b => `${b.kind}${Math.round(b.x)},${Math.round(b.z)}`).join(';'), cell: fields[0].cell ?? TERRAIN.cell, units: R.groundUnits.length, uneven, buried, bad, peak: Math.round(peak), sum, off: +off.toFixed(2), trees: groveStats().trees, crashed: await crash() };
            });
        };
        const old = await load('&graphics=low&terrain=old'), low = await load('&graphics=low'), high = await load('&graphics=medium');
        return { old: { cell: old.cell, trees: old.trees }, low: { ...low, bases: undefined }, high: { ...high, bases: undefined },
            pass: old.cell === 12 && old.trees === 0 && low.cell === 4 && low.bases === old.bases && low.sum === high.sum && low.crashed && low.trees > 500 && high.trees > low.trees && !low.uneven.length && !low.buried && !low.bad && low.peak > 40 && low.peak < 110 && low.off < 0.05 };
    },
    // The map's edge turns the plane back instead of ending the run, from any angle and at full dive speed; then the pilot has it again
    edgeTurn: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { plane } = await import('./src/player/plane.js'), { updatePhysics } = await import('./src/player/flight.js'), { MAP_BOUNDARY, maxSpeed } = await import('./src/config.js');
            const { settings } = await import('./src/core/settings.js');
            state.isPaused = true; settings.mouseSteering = false;
            const runs = [];
            for (const [x, z, heading] of [[1, 0.1, Math.PI / 2], [-1, 0.3, -Math.PI / 2 + 0.6], [0.2, 1, 0], [1, 1, Math.PI / 4], [-0.4, -1, Math.PI + 1.2]]) for (const speed of [maxSpeed, maxSpeed * 1.8]) {
                plane.position.set(x * (MAP_BOUNDARY - 120), 100, z * (MAP_BOUNDARY - 120)); plane.rotation.set(0, heading, 0); state.speed = speed; state._edgeTurn = 0;
                let far = 0, frames = 0, turned = false;
                for (; frames < 900 && !state.isGameOver; frames++) {
                    updatePhysics(1); far = Math.max(far, Math.abs(plane.position.x), Math.abs(plane.position.z));
                    if (state._edgeTurn) turned = true; else if (turned) break;
                }
                const f = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion), home = plane.position.clone().setY(0).normalize().negate();
                runs.push({ far: Math.round(far), frames, home: +f.dot(home).toFixed(2), over: state.isGameOver, turned });
            }
            return { runs, pass: runs.every(r => r.turned && !r.over && r.far < MAP_BOUNDARY && r.home > 0.5 && r.frames < 600) };
        });
    }, { query: '?autostart&seed=4242' }),
    // Braking in a turn tightens it and costs speed; the same turn without the brake keeps its speed
    async highG(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { plane } = await import('./src/player/plane.js'), { updatePhysics } = await import('./src/player/flight.js'), { keys } = await import('./src/input.js'), { maxSpeed } = await import('./src/config.js');
            const { settings } = await import('./src/core/settings.js');
            state.isPaused = true; settings.mouseSteering = false;
            const fly = (brake, turn, speed, dt = 1) => {
                plane.position.set(0, 120, 0); plane.quaternion.identity(); Object.assign(state, { speed, pitchRate: 0, rollRate: 0, yawRate: 0 });
                keys.throttleDown = brake; keys.yawLeft = turn; let angle = 0; const a = new THREE.Vector3(), b = new THREE.Vector3();
                for (let t = 0; t < 60; t += dt) { a.set(0, 0, 1).applyQuaternion(plane.quaternion); updatePhysics(dt); angle += a.angleTo(b.set(0, 0, 1).applyQuaternion(plane.quaternion)); }
                keys.throttleDown = keys.yawLeft = false;
                return { angle: +angle.toFixed(3), speed: +state.speed.toFixed(3) };
            };
            const plain = fly(false, true, maxSpeed), hard = fly(true, true, maxSpeed), braking = fly(true, false, maxSpeed), slow = fly(true, true, 0.2 * maxSpeed), slowPlain = fly(false, true, 0.2 * maxSpeed), halved = fly(true, true, maxSpeed, 0.5);
            return { plain, hard, braking, slow, slowPlain, halved, pass: hard.angle > plain.angle * 1.25 && hard.speed < braking.speed - 0.05 && Math.abs(slow.angle - slowPlain.angle) < 0.02 && Math.abs(halved.angle - hard.angle) < 0.1 };
        });
    },
    // Elite interceptors: none in the first wave, then a few; tougher, worth more, and still killed like any other
    async elites(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { airUnits } = await import('./src/entities/registry.js'), A = await import('./src/entities/airUnits.js'), { beginHits } = await import('./src/combat/hits.js');
            state.isPaused = true; state._interceptorWave = 0;
            const counts = [1, 2, 3, 4, 5, 6, 9].map(A.elitesInWave);
            A.spawnInterceptors(); const first = airUnits.filter(u => u.elite).length;
            A.spawnInterceptors(); const elite = airUnits.find(u => u.elite), other = airUnits.find(u => u.isInterceptor && !u.elite);
            const look = { hp: elite.hp, label: elite.label.name, faster: elite.interceptSpeed > other.interceptSpeed, xp: elite.xpValue };
            const h = beginHits('missile'); h.damage(elite, elite.hp); h.finish();
            return { counts, first, ...look, left: airUnits.includes(elite), pass: counts.join() === '0,1,1,2,2,3,3' && first === 0 && look.hp >= 100 && look.label === 'Elite' && look.faster && look.xp >= 300 && !airUnits.includes(elite) };
        });
    },
    // Particles: an explosion is drawn, dies out on the simulation's clock, never touches the map's random stream, and hangs still in a pause
    async particles(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), P = await import('./src/effects/particles.js'), { plane } = await import('./src/player/plane.js'), { scene } = await import('./src/core/scene.js');
            state.isPaused = true;
            const random = Math.random; let drawn = 0; Math.random = () => { drawn++; return random(); };
            const children = scene.children.length;
            for (const size of [0.3, 1, 1.8]) P.explosion(plane.position, size);
            Math.random = random;
            P.drawParticles(); const born = P.particleStats();
            await new Promise(r => setTimeout(r, 300)); const paused = P.particleStats();
            for (let i = 0; i < 400; i++) P.updateParticles(1);
            P.drawParticles(); const after = P.particleStats();
            for (let i = 0; i < 200; i++) P.explosion(plane.position, 1.8);
            P.drawParticles(); const flood = P.particleStats();
            return { drawn, born, paused, after, flood, objects: scene.children.length - children, pass: drawn === 0 && born.alive && born.visible && paused.alive && !after.alive && !after.visible && flood.slots <= P.MAX_PARTICLES && scene.children.length === children };
        });
    },
    // The arsenal's look: nothing it draws comes from the map's random stream (but napalm's own spread), shots are no draw calls of
    // their own, a fired pair leaves the plane, a dropped load ends as marks on the ground, and a world swap clears it all
    arsenal: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js'), W = await import('./src/combat/weapons.js'), { plane, corePlaneComponents } = await import('./src/player/plane.js'), R = await import('./src/entities/registry.js');
            const { updateProjectiles } = await import('./src/combat/projectiles.js'), fx = await import('./src/effects/ordnanceFx.js'), S = await import('./src/effects/shots.js'), M = await import('./src/effects/groundMarks.js'), { waterLevel } = await import('./src/config.js');
            const { createExplosion } = await import('./src/effects/effects.js'), { onRemoteFire, updateRemoteFx, clearRemoteFx } = await import('./src/mp/remoteFx.js'), { missile } = await import('./src/effects/projectileModels.js');
            state.isPaused = true; for (const l of [R.enemyBullets, R.groundUnits, R.airUnits, R.enemies]) l.length = 0; // nobody in the way
            const step = n => { for (let i = 0; i < n; i++) { updateProjectiles(1); fx.updateOrdnance(1); } };
            plane.position.set(-1500, 60, -1500); plane.quaternion.identity(); plane.updateMatrixWorld(true); state.speed = 0.6;
            // What the body draws at each load: fewer vertices with every pair gone, all of them again once drawn
            const body = corePlaneComponents[0], g = body.geometry, drawn = [3, 2, 1, 0].map(n => { state.missileAmmo = n; body.onBeforeRender(null, null, null, g); const c = g.drawRange.count; body.onAfterRender(null, null, null, g); return c; }), restored = g.drawRange.count === Infinity;
            state.missileAmmo = 3;
            const random = Math.random; let taken = 0; Math.random = () => { taken++; return random(); };
            for (let i = 0; i < 5; i++) W.fireBullet();
            W.fireMissile(); W.dropBomb(); W.tryDeployFlares(); step(30);
            const lit = R.missiles.every(m => m.userData.flame.visible && m.scale.x === 1); step(400);
            const quiet = taken; Math.random = random;
            W.dropNapalm(); S.drawShots();
            const gel = { orbs: R.napalmBombs.length, streaks: S.shotStats().drawn, shells: fx.ordnanceStats().shells };
            for (let i = 0; i < 400 && R.napalmBombs.length; i++) step(1);
            const marks = M.markStats().marks;
            createExplosion(plane.position.clone().setY(waterLevel), 1.4, 'bomb'); createExplosion(plane.position, 1.6, 'napalm');
            for (const w of ['missile', 'bomb', 'napalm', 'flare']) onRemoteFire({ w, from: 'nobody', p: [0, 80, 0], p2: [3, 80, 0], d: [0, 0, 1], v: [0, 0, 0.6] });
            for (let i = 0; i < 400; i++) { updateRemoteFx(1); fx.updateOrdnance(1); }
            clearRemoteFx(); missile(0xff2233, 'y').userData.animate(0.1);
            fx.clearOrdnance(); const left = { ...fx.ordnanceStats(), marks: M.markStats().marks, shots: R.bullets.length + R.bombs.length + R.missiles.length + R.napalmBombs.length };
            return { drawn, restored, quiet, lit, gel, marks, left, pass: drawn.every((n, i) => n > 0 && (!i || n < drawn[i - 1])) && restored && quiet === 0 && lit && gel.orbs === 50 && gel.streaks >= 50 && gel.shells === 2 && marks > 3 && Object.values(left).every(n => n === 0) };
        });
    }, { query: '?autostart&seed=4242' }),
    // #11 destroying one tank must not dispose geometry shared with other tanks
    async sharedGeometry(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { groundUnits } = await import('./src/entities/registry.js');
            const { killGroundUnit } = await import('./src/entities/groundUnits.js');
            const { updateEffects } = await import('./src/effects/effects.js');
            state.isPaused = true;
            const tanks = groundUnits.filter(u => u.userData.type === 'tank');
            if (tanks.length < 2) return { pass: false, error: 'need two tanks' };
            const used = new Set(); tanks[1].traverse(c => { if (c.geometry) used.add(c.geometry); });
            const shared = []; tanks[0].traverse(c => { if (c.geometry && used.has(c.geometry) && !shared.includes(c.geometry)) shared.push(c.geometry); });
            let sharedDisposed = 0;
            shared.forEach(g => g.addEventListener('dispose', () => sharedDisposed++));
            tanks[0].userData._alive = true;
            killGroundUnit(tanks[0]);
            for (let i = 0; i < 80; i++) updateEffects(1);
            return { sharedGeometries: shared.length, sharedDisposed, removed: !tanks[0].parent, pass: shared.length > 0 && sharedDisposed === 0 && !tanks[0].parent };
        });
    },
    // #12 destroyed fence searchlights stop detecting; alarm colour fades back
    async searchlight(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { _searchlights, _damageFenceNear } = await import('./src/entities/fences.js');
            for (let i = 0; i < 100 && !_searchlights.some(sl => sl.range === 90); i++) await new Promise(r => setTimeout(r, 100));
            const towerLight = _searchlights.find(sl => sl.range === 90); // watchtower lights (airport lights use 140)
            if (!towerLight) return { pass: false, error: 'no fence searchlight' };
            _damageFenceNear(towerLight.worldPos, 2);
            const destroyed = { registered: _searchlights.includes(towerLight), intensity: towerLight.spot.intensity };
            const sl = _searchlights[0];
            sl.idleColor = sl.spot.color.clone(); sl.spot.color.setHex(0xff4400); sl.alarmed = true;
            await new Promise(r => setTimeout(r, 4000));
            const faded = { alarmed: sl.alarmed, color: sl.spot.color.getHexString(), idle: sl.idleColor.getHexString() };
            return { destroyed, faded, pass: !destroyed.registered && destroyed.intensity === 0 && !faded.alarmed && faded.color === faded.idle };
        });
    },
    // #16 light budget: few, constant lights in shaders; destroying searchlights never recompiles; nearest is lit
    async lightBudget(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { scene, renderer } = await import('./src/core/scene.js');
            const { plane } = await import('./src/player/plane.js');
            const { _searchlights, _damageFenceNear } = await import('./src/entities/fences.js');
            const { LIGHT_BUDGET } = await import('./src/effects/lightBudget.js');
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            for (let i = 0; i < 100 && _searchlights.filter(sl => sl.range === 90).length < 3; i++) await frames(2);
            state.isPaused = true;
            // Fixed lights besides the pooled searchlights: ambient, hemisphere and sun (world/sky.js) and the muzzle flash
            const lightsInShaders = () => { let n = 0; scene.traverseVisible(o => { if (o.isLight) n++; }); return n; };
            await frames(3);
            const before = { lights: lightsInShaders(), programs: renderer.info.programs.length };
            const towers = _searchlights.filter(sl => sl.range === 90).slice(0, 2);
            towers.forEach(sl => _damageFenceNear(sl.worldPos, 2));
            await frames(3);
            const after = { lights: lightsInShaders(), programs: renderer.info.programs.length };
            const target = _searchlights[0];
            plane.position.set(target.worldPos.x + 5, target.worldPos.y, target.worldPos.z + 5);
            await frames(2);
            let nearestLit = false;
            scene.traverseVisible(o => { if (o.isPointLight && o.intensity > 0 && o.position.distanceTo(target.worldPos) < 0.01) nearestLit = true; });
            return { budget: LIGHT_BUDGET, before, after, nearestLit, pass: before.lights <= LIGHT_BUDGET + 4 && after.lights === before.lights && after.programs === before.programs && nearestLit };
        });
    },
    // #15 colour-lines mode covers objects spawned while it is on and keeps no per-mesh state
    async colorMode(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { scene } = await import('./src/core/scene.js');
            const { _toggleColorMode, colorModeEnabled } = await import('./src/effects/colorMode.js');
            const existing = scene.children.find(o => o.isMesh);
            const originalMaterial = existing.material, originalBackground = scene.background;
            _toggleColorMode();
            const spawned = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
            scene.add(spawned);
            const on = { enabled: colorModeEnabled(), override: !!scene.overrideMaterial, existingUntouched: existing.material === originalMaterial };
            scene.remove(spawned);
            _toggleColorMode();
            const off = { enabled: colorModeEnabled(), override: !!scene.overrideMaterial, backgroundRestored: scene.background === originalBackground };
            return { on, off, pass: on.enabled && on.override && on.existingUntouched && !off.enabled && !off.override && off.backgroundRestored };
        });
    },
    // #14 placement rules hold on a set of fixture seeds (keep any seed that ever reveals an invalid map here)
    async placement(page) {
        const FIXTURE_SEEDS = [1, 2, 3, 7, 42, 1337, 2024, 90210];
        const maps = [];
        for (const seed of FIXTURE_SEEDS) {
            await page.goto(page.url().replace(/\?.*$/, `?autostart&seed=${seed}`), { waitUntil: 'load' });
            await worldReady(page);
            maps.push(await page.evaluate(async seedValue => {
                const { placementReport, BASE_RULES, MIN_BASE_SEPARATION } = await import('./src/world/populate.js');
                const { bases, skipped } = placementReport;
                let minSeparation = Infinity, clearanceViolations = 0;
                bases.forEach((b, i) => {
                    for (const o of bases.slice(i + 1)) minSeparation = Math.min(minSeparation, Math.hypot(b.x - o.x, b.z - o.z));
                    const required = BASE_RULES[b.kind].coastClearance * (b.relaxed ? 0.6 : 1);
                    if (b.coast < required - 1) clearanceViolations++;
                });
                const relaxed = bases.filter(b => b.relaxed).length;
                return { seed: seedValue, bases: bases.length, relaxed, skipped: skipped.length, minSeparation: Math.round(minSeparation), clearanceViolations, minAllowed: MIN_BASE_SEPARATION * 0.6 };
            }, seed));
        }
        const pass = maps.every(m => m.clearanceViolations === 0 && m.minSeparation >= m.minAllowed - 1 && m.skipped === 0);
        return { maps, pass };
    },
    // §5.1 mission loop: nearest base is the objective with a bearing; eliminating every base completes the mission
    async mission(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { baseMarkers } = await import('./src/entities/registry.js');
            const { currentObjective, relativeBearing, updateMission } = await import('./src/game/mission.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const { plane } = await import('./src/player/plane.js');
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            await frames(3);
            state.isPaused = true;
            plane.position.set(0, 0, 0); plane.quaternion.identity(); // facing +Z: world -X is on the right of the screen
            const bearings = { right: relativeBearing(-500, 0), left: relativeBearing(500, 0), ahead: relativeBearing(0, 500) };
            updateMission(1);
            const objective = currentObjective();
            const panelName = document.getElementById('objective-name').textContent;
            baseMarkers.forEach(bm => { if (bm !== objective) bm.eliminated = true; });
            for (let pass = 0; pass < 4 && !objective.eliminated; pass++) { const h = beginHits('bomb'); objective.units.forEach(u => h.damage(u, 1e9)); h.finish(); }
            updateMission(1);
            const title = document.getElementById('game-over').textContent;
            return {
                bearings, panelName, objective: objective.name, eliminated: objective.eliminated, gameOver: state.isGameOver, title: title.slice(0, 30),
                pass: bearings.right > 1.5 && bearings.left < -1.5 && Math.abs(bearings.ahead) < 0.01 && panelName === objective.name && objective.eliminated && state.isGameOver && title.startsWith('MISSION COMPLETE'),
            };
        });
    },
    // §5.2 threats: hit arcs point at the shooter (also through real bullet collision); flight warnings
    async threats(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { plane } = await import('./src/player/plane.js');
            const { showHitDirection, updateFlightWarnings } = await import('./src/ui/threats.js');
            const { spawnEnemyBullet } = await import('./src/combat/enemyBullets.js');
            const { enemyBullets } = await import('./src/entities/registry.js');
            const { resolveCollisions } = await import('./src/combat/collision.js');
            const { groundLevel } = await import('./src/config.js');
            state.isPaused = true;
            plane.position.set(0, 0, 0); plane.quaternion.identity();
            showHitDirection(new THREE.Vector3(-300, 0, 0)); // from the right
            const arcBearing = parseFloat([...document.querySelectorAll('.hit-arc')].find(a => a.style.opacity === '1')?.style.getPropertyValue('--bearing'));
            document.querySelectorAll('.hit-arc').forEach(a => { a.style.opacity = '0'; });
            // real hit: bullet from +X (left of screen) reaches the plane
            Object.assign(state, { _graceTimer: 0, flareTimer: 0, planeHP: 100 });
            spawnEnemyBullet(new THREE.Vector3(300, 0, 0), plane.position);
            enemyBullets[enemyBullets.length - 1].position.copy(plane.position);
            resolveCollisions();
            const hpAfterHit = state.planeHP;
            const hitArc = [...document.querySelectorAll('.hit-arc')].find(a => a.style.opacity === '1');
            const collisionBearing = parseFloat(hitArc?.style.getPropertyValue('--bearing'));
            plane.position.set(0, groundLevel + 5, 0); updateFlightWarnings();
            const low = document.getElementById('flight-warning').textContent;
            plane.position.set(0, 0, 0); state.planeHP = 100; updateFlightWarnings();
            const clear = document.getElementById('flight-warning').hidden;
            return { arcBearing, hpAfterHit, collisionBearing, low, clear, pass: arcBearing > 1.5 && hpAfterHit < 100 && collisionBearing < -1.5 && low === 'PULL UP' && clear };
        });
    },
    // §5.3 feedback: kills flash the gold marker; explosions scale per weapon; engine hum starts once audio unlocks
    async killFeedback(page) {
        await worldReady(page);
        await page.keyboard.press('Shift'); // user gesture unlocks audio
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { groundUnits, activeExplosions } = await import('./src/entities/registry.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const { updateEffects, createExplosion } = await import('./src/effects/effects.js');
            const { updateEngineSound, engineSoundStarted } = await import('./src/audio.js');
            const { explosionMaxSize } = await import('./src/config.js');
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            await frames(3);
            state.isPaused = true;
            const tank = groundUnits.find(u => u.userData.type === 'tank' && u.userData.hp > 0);
            const h = beginHits('bomb'); h.damage(tank, 1e9); h.finish();
            updateEffects(1);
            const killClass = document.getElementById('hit-marker').classList.contains('kill');
            createExplosion(tank.position, 1.8);
            const maxSize = activeExplosions[activeExplosions.length - 1].maxSize;
            updateEngineSound(0.9, true);
            await new Promise(r => setTimeout(r, 150));
            return { killClass, maxSize, engine: engineSoundStarted(), pass: killClass && Math.abs(maxSize - explosionMaxSize * 1.8) < 1e-9 && engineSoundStarted() };
        });
    },
    // §5.4 difficulty presets scale enemy damage and fire interval, persist, and are selectable in Settings
    async difficulty(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { setSetting, settings, difficulty } = await import('./src/core/settings.js');
            const { spawnEnemyBullet } = await import('./src/combat/enemyBullets.js');
            const { enemyBullets } = await import('./src/entities/registry.js');
            const { enemyBulletDamage } = await import('./src/config.js');
            const damageAt = level => { setSetting('difficulty', level); spawnEnemyBullet(new THREE.Vector3(0, 500, 0), new THREE.Vector3(0, 0, 0)); return enemyBullets[enemyBullets.length - 1].userData.damage; };
            const damage = { easy: damageAt('easy'), normal: damageAt('normal'), hard: damageAt('hard') };
            setSetting('difficulty', 'impossible'); // rejected
            const stored = JSON.parse(localStorage.getItem('vibepilot_settings')).difficulty;
            const select = document.querySelector('[data-setting="difficulty"]');
            return { base: enemyBulletDamage, damage, current: settings.difficulty, stored, options: select ? select.options.length : 0, fireInterval: difficulty().enemyFireInterval,
                pass: damage.easy < damage.normal && damage.normal === enemyBulletDamage && damage.hard > damage.normal && settings.difficulty === 'hard' && stored === 'hard' && select?.options.length === 3 };
        });
    },
    // #13 islet meshes match their polygons (not mirrored) and face up
    // The older islands (multiplayer, ?terrain=old): a mesh per islet, beaches at sea level along the coastline, the mesh matches the collision
    // heights, real mountains inland, and flying into a hillside ends the run
    islets: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const { islets } = await import('./src/world/world.js');
            const { heightAt, TERRAIN } = await import('./src/world/terrain.js');
            let coastDev = 0, peak = -Infinity, matched = 0, checked = 0;
            // Islets may overlap; where they do, one islet's coast lies under the other's hills — skip those points
            const nearOther = (isl, x, z) => islets.some(o => o !== isl && Math.hypot(x - o.x, z - o.z) < o.boundR + 40);
            for (const isl of islets) {
                for (const p of isl.polygon) if (!nearOther(isl, p.x, p.z)) coastDev = Math.max(coastDev, Math.abs(heightAt(p.x, p.z) - TERRAIN.surface));
                const pos = isl.mesh.geometry.attributes.position;
                for (let i = 0; i < pos.count; i += 37) {
                    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
                    peak = Math.max(peak, y - TERRAIN.surface);
                    if (y < TERRAIN.surface - 0.5 || nearOther(isl, x, z)) continue; // underwater shelf, overlaps
                    checked++; if (Math.abs(heightAt(x, z) - y) < 0.05) matched++;
                }
            }
            // Crash test: park the plane just under the highest ground found and step the simulation once
            const { plane } = await import('./src/player/plane.js'); const { state } = await import('./src/state.js'); const { simulate } = await import('./src/game/simulation.js');
            let best = null;
            for (const isl of islets) for (let a = 0; a < 6.28; a += 0.4) for (const f of [0.2, 0.4, 0.6]) { const x = isl.x + Math.cos(a) * isl.radius * f, z = isl.z + Math.sin(a) * isl.radius * f, h = heightAt(x, z); if (!best || h > best.h) best = { x, z, h }; }
            state._graceTimer = 0; plane.position.set(best.x, best.h - 0.5, best.z); simulate(1);
            const crashed = state.isGameOver;
            const matchRate = checked ? matched / checked : 0;
            return { islets: islets.length, meshes: islets.filter(i => i.mesh).length, coastDeviation: +coastDev.toFixed(2), matchRate: +matchRate.toFixed(3), peakAboveSea: +peak.toFixed(1), crashIntoHill: crashed, hillTop: +best.h.toFixed(1),
                pass: islets.length > 0 && islets.every(i => i.mesh) && coastDev < 4 && matchRate > 0.95 && peak > 20 && crashed };
        });
    }, { query: '?autostart&terrain=old' }),
    // #17 denied storage must not break startup or game over
    storageDenied: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { triggerGameOver } = await import('./src/game/gameOver.js');
            state.score = 1234;
            triggerGameOver();
            const shown = getComputedStyle(document.getElementById('game-over')).display;
            const { islandBest } = await import('./src/game/islandBests.js'), here = islandBest(window.__vpSeed, 'conquest'), beat = document.getElementById('score-best').textContent; // the best on this map
            return { highScore: state._highScore, here, beat, shown, pass: state.isGameOver && shown === 'block' && state._highScore === 1234 && here === 1234 && beat.includes('1234') };
        });
    }, { init: () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }) }),
    // PROF-01/03: single-player XP lands in the saved career, survives a reload and gives a rank (src/career)
    async careerSave(page) {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        const reload = async () => {
            await page.reload({ waitUntil: 'load' });
            await worldReady(page);
            await page.evaluate(async () => { (await import('./src/state.js')).state.isPaused = true; }); // no stray flight XP
        };
        await clearCareer();
        await reload();
        const earned = await page.evaluate(async () => {
            const { addXP } = await import('./src/game/progression.js');
            const C = await import('./src/career/career.js');
            const before = C.careerView().xp;
            addXP(7000, 'kill');
            C.flush();
            return { before, after: C.careerView().xp };
        });
        await reload();
        const reloaded = await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            const v = C.careerView(), r = C.careerRank();
            return { xp: v.xp, rank: r.rank, name: r.name, seen: v.seen.rank, source: C._careerLoad.source };
        });
        // Migration: no career yet → format 0 from the legacy best score
        const oldBest = await page.evaluate(() => localStorage.getItem('vibepilot_hs'));
        await clearCareer();
        await page.evaluate(() => localStorage.setItem('vibepilot_hs', '4321'));
        await reload();
        const migrated = await page.evaluate(async () => (await import('./src/career/career.js')).careerView().stats.bestScore);
        // A damaged primary is restored from the backup, once, with a notification. Flush first (paused, so nothing
        // whole is pending) so this page's pagehide flush writes nothing over the damaged primary.
        await page.addInitScript(() => {
            window.__notifs = [];
            new MutationObserver(ms => {
                for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('kill-notif')) window.__notifs.push(n.textContent);
            }).observe(document, { childList: true, subtree: true });
        });
        await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            C.flush();
            const good = { ...C.careerView(), xp: 3000 };
            localStorage.setItem('vibepilot_career_bak', JSON.stringify(good));
            localStorage.setItem('vibepilot_career', '{"v":1,"xp":');
        });
        await reload();
        const restored = await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            return { xp: C.careerView().xp, source: C._careerLoad.source, notifs: window.__notifs, repaired: JSON.parse(localStorage.getItem('vibepilot_career')).xp };
        });
        // Two writers: this tab's pending XP and another tab's stored XP both survive the flush
        const merged = await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            const base = JSON.parse(localStorage.getItem('vibepilot_career')).xp;
            C.addCareerXp(100);
            const other = JSON.parse(localStorage.getItem('vibepilot_career'));
            other.xp += 200;
            localStorage.setItem('vibepilot_career', JSON.stringify(other)); // the other tab's flush
            C.flush();
            return { base, stored: JSON.parse(localStorage.getItem('vibepilot_career')).xp, view: C.careerView().xp };
        });
        // CR-01: a save from a newer format loads read-only — progress shows on the page, but nothing is written
        const v2 = await page.evaluate(() => {
            const text = JSON.stringify({ ...JSON.parse(localStorage.getItem('vibepilot_career')), v: 2, xp: 9000 });
            localStorage.setItem('vibepilot_career', text);
            return text;
        });
        await reload();
        const newer = await page.evaluate(async text => {
            const C = await import('./src/career/career.js');
            C.addCareerXp(100);
            C.flush();
            return {
                source: C._careerLoad.source, readOnly: C.careerReadOnly(), view: C.careerView().xp,
                kept: localStorage.getItem('vibepilot_career') === text, notifs: window.__notifs,
            };
        }, v2);
        await clearCareer();
        await page.evaluate(hs => { if (hs === null) localStorage.removeItem('vibepilot_hs'); else localStorage.setItem('vibepilot_hs', hs); }, oldBest);
        const pass = earned.before === 0 && earned.after === 7000
            && reloaded.xp === 7000 && reloaded.rank === 2 && reloaded.name === 'Aircraftman' && reloaded.seen === 2 && reloaded.source === 'primary'
            && migrated === 4321
            && restored.xp === 3000 && restored.source === 'backup' && restored.repaired === 3000 && restored.notifs.some(t => t.includes('restored'))
            && merged.stored === merged.base + 300 && merged.view === merged.stored
            && newer.source === 'newer' && newer.readOnly && newer.view === 9100 && newer.kept && newer.notifs.some(t => t.includes('newer VibePilot'));
        return { earned, reloaded, migrated, restored, merged, newer, pass };
    },
    // PROF-02: the career as a code and back; a tampered code changes nothing; an import keeps the old pilot as the backup
    async careerExport(page) {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        await clearCareer();
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        const result = await page.evaluate(async () => {
            (await import('./src/state.js')).state.isPaused = true;
            const C = await import('./src/career/career.js');
            const S = await import('./src/career/save.js');
            C.tallyDowned('Żmij');
            C.addCareerXp(500);
            const code = C.exportCareerCode();
            const read = C.readImportCode(code);
            const roundTrip = read.ok && read.record.xp === 500 && read.record.nemesis.tally['Żmij']?.n === 1
                && C.exportCareerCode() === code && read.from.rank === 1 && read.to.rank === 1;
            // tampered: one payload character changed
            const i = 10, tampered = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
            const before = { view: JSON.stringify(C.careerView()), stored: localStorage.getItem('vibepilot_career') };
            const bad = C.readImportCode(tampered);
            const unchanged = JSON.stringify(C.careerView()) === before.view && localStorage.getItem('vibepilot_career') === before.stored;
            // apply an import of a rank-4 pilot
            const incoming = C.readImportCode(S.exportCode({ ...read.record, xp: 50000 }));
            C.applyImport(incoming.record);
            const after = { xp: C.careerView().xp, rank: C.careerRank().rank, backupXp: JSON.parse(localStorage.getItem('vibepilot_career_bak')).xp, storedXp: JSON.parse(localStorage.getItem('vibepilot_career')).xp };
            // WR-01: two saves later (each rotates the backup) the replaced pilot is still there, and restoring it swaps them
            C.addCareerXp(10); C.flush(); C.addCareerXp(10); C.flush();
            const prev = C.previousPilot(), backupXp = JSON.parse(localStorage.getItem('vibepilot_career_bak')).xp; // the backup has moved on
            const restored = C.restorePreviousPilot();
            const undo = { prevXp: prev?.xp, backupXp, restoredXp: restored?.xp,
                storedXp: JSON.parse(localStorage.getItem('vibepilot_career')).xp, asideXp: C.previousPilot()?.xp };
            return { codeLength: code.length, roundTrip, bad, unchanged, incoming: { ok: incoming.ok, to: incoming.to?.rank }, after, undo };
        });
        await clearCareer();
        const pass = result.roundTrip && result.bad.ok === false && result.unchanged && result.incoming.ok && result.incoming.to === 4
            && result.after.xp === 50000 && result.after.rank === 4 && result.after.storedXp === 50000 && result.after.backupXp === 500
            && result.undo.prevXp === 500 && result.undo.backupXp === 50010 && result.undo.restoredXp === 500 && result.undo.storedXp === 500 && result.undo.asideXp === 50020;
        return { ...result, pass };
    },
    // PROF-03 / D-04 / D-06: the start menu's Hangar button opens the Pilot tab — insignia, full rank name, XP bar
    careerRank: Object.assign(async page => {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        await clearCareer();
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await page.waitForFunction(() => !document.querySelector('#start-menu [data-action="hangar"]').disabled, null, { timeout: 10000 });
        const enabled = await page.evaluate(() => !document.querySelector('#start-menu [data-action="hangar"]').disabled);
        await page.evaluate(async () => { (await import('./src/game/progression.js')).addXP(7000, 'kill'); });
        await page.click('#start-menu [data-action="hangar"]');
        const firstTab = await page.evaluate(() => document.querySelector('#hangar [role="tab"][aria-selected="true"]')?.textContent);
        await page.click('#hangar-tab-pilot');
        const open = await page.evaluate(() => {
            const h = document.getElementById('hangar');
            return h && {
                text: h.textContent, canvas: !!h.querySelector('.pilot-rank canvas'), modal: h.getAttribute('aria-modal'),
                tab: h.querySelector('[role="tab"][aria-selected="true"]')?.textContent, startInert: document.getElementById('start-menu').inert,
                fill: h.querySelector('.pilot-xp-fill')?.style.width,
            };
        });
        await page.keyboard.press('Escape'); await wait(200);
        const closed = await page.evaluate(async () => ({
            gone: !document.getElementById('hangar'), awaiting: (await import('./src/state.js')).state.awaitingStart,
            focus: document.activeElement?.closest('#start-menu') ? document.activeElement.dataset.action ?? document.activeElement.tagName : null,
            startInert: document.getElementById('start-menu').inert, stored: JSON.parse(localStorage.getItem('vibepilot_career') ?? '{}').xp,
        }));
        await clearCareer();
        const pass = enabled && firstTab === 'Garage' && !!open && open.text.includes('Aircraftman') && open.text.includes('Rank 2 of 20') && open.canvas
            && open.modal === 'true' && open.tab === 'Pilot' && open.startInert
            && closed.gone && closed.awaiting && closed.focus === 'hangar' && !closed.startInert && closed.stored === 7000; // closing flushes
        return { enabled, firstTab, open: open && { ...open, text: open.text.slice(0, 160) }, closed, pass };
    }, { query: '' }),
    // PROF-03: a single-player sortie feeds the lifetime stats — a rewarded kill (playerKill hook, hits.js) and a game
    // over (gameOver hook) — and the Pilot tab lists them
    async careerStats(page) {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        const oldBest = await page.evaluate(() => localStorage.getItem('vibepilot_hs'));
        await clearCareer();
        await page.evaluate(() => localStorage.removeItem('vibepilot_hs')); // so 777 is a new best here too
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        const sortie = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { groundUnits } = await import('./src/entities/registry.js');
            const { canDamageGround } = await import('./src/combat/damage.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const { triggerGameOver } = await import('./src/game/gameOver.js');
            state.isPaused = true;
            const unit = groundUnits.find(u => u.userData.hp > 0 && canDamageGround(u, 'missile'));
            const hits = beginHits('missile');
            const damaged = hits.damage(unit, 1e6);
            const { kills } = hits.finish();
            state.isPaused = false;
            state.score = 777;
            triggerGameOver();
            return { damaged, kills, gameOver: state.isGameOver };
        });
        await page.evaluate(async () => (await import('./src/career/career.js')).flush());
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        const after = await page.evaluate(async () => {
            (await import('./src/state.js')).state.isPaused = true;
            const C = await import('./src/career/career.js');
            const { openHangar, closeHangar } = await import('./src/ui/hangar.js');
            const v = C.careerView();
            openHangar({ tab: 'pilot' });
            const text = document.getElementById('hangar')?.textContent ?? '';
            closeHangar();
            return { unit: v.stats.kills.unit, missile: v.stats.weapons.missile, deaths: v.stats.deaths, bestScore: v.stats.bestScore, sorties: v.stats.sorties, text: text.replace(/\s+/g, ' ').slice(0, 600) };
        });
        await clearCareer();
        await page.evaluate(hs => { if (hs === null) localStorage.removeItem('vibepilot_hs'); else localStorage.setItem('vibepilot_hs', hs); }, oldBest);
        const pass = sortie.damaged && sortie.kills === 1 && sortie.gameOver
            && after.unit >= 1 && after.missile >= 1 && after.deaths >= 1 && after.bestScore >= 777
            && after.text.includes('Best score') && after.text.includes('777') && after.text.includes('Missile');
        return { sortie, after, pass };
    },
    // PROF-05 (D-13, D-14): the single-player nemesis — with no tally the first ace is Strzyga and the radio says nothing;
    // an ace's hit that ends the run tallies its callsign; the most-tallied callsign returns as the next run's first ace,
    // by name, with a radio callout; a pooled enemy bullet starts with no shooter
    async nemesisSp(page) {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        const reload = async () => {
            await page.reload({ waitUntil: 'load' });
            await worldReady(page);
            await page.evaluate(async () => { (await import('./src/state.js')).state.isPaused = true; }); // the world holds still
        };
        const comms = () => page.evaluate(() => { const c = document.getElementById('quest-comms'); return c && !c.hidden ? c.textContent : ''; });
        // An empty career: no nemesis, the first ace is named as before, nothing on the radio about it
        await clearCareer();
        await reload();
        const empty = await page.evaluate(async () => {
            const R = await import('./src/entities/rival.js'), C = await import('./src/career/career.js');
            const ace = R.spawnRival();
            return { nemesis: C.nemesis(), callsign: ace?.callsign ?? null, flagged: !!ace?.nemesis, marker: ace?.label?.marker ?? null };
        });
        await wait(600);
        empty.comms = await comms();
        // Shot down by an ace: its callsign is tallied
        await clearCareer();
        await reload();
        const downed = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const R = await import('./src/entities/rival.js'), C = await import('./src/career/career.js');
            const { damagePlayer } = await import('./src/combat/collision.js');
            const { plane } = await import('./src/player/plane.js');
            const { spawnEnemyBullet, _enemyBulletPool } = await import('./src/combat/enemyBullets.js');
            const { enemyBullets } = await import('./src/entities/registry.js');
            const { scene } = await import('./src/core/scene.js');
            // a pooled bullet that an ace once fired comes back with no shooter
            const spare = _enemyBulletPool[_enemyBulletPool.length - 1];
            if (spare) spare.userData.shooter = { callsign: 'Stale' };
            spawnEnemyBullet(plane.position.clone().add(new THREE.Vector3(0, 0, 500)), plane.position);
            const fresh = enemyBullets[enemyBullets.length - 1];
            const shooterReset = fresh.userData.shooter === null;
            scene.remove(fresh); enemyBullets.pop(); _enemyBulletPool.push(fresh);
            state._graceTimer = 0;
            const ace = R.spawnRival();
            const ended = damagePlayer(10000, plane.position, ace);
            C.flush();
            return { callsign: ace?.callsign ?? null, ended, gameOver: state.isGameOver, n: C.careerView().nemesis.tally[ace?.callsign]?.n ?? 0, shooterReset };
        });
        // Licho downs the pilot twice more: Licho is the nemesis, and the next run's first ace
        await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            C.tallyDowned('Licho'); C.tallyDowned('Licho'); C.flush();
        });
        await reload();
        const back = await page.evaluate(async () => {
            const R = await import('./src/entities/rival.js'), C = await import('./src/career/career.js');
            const ace = R.spawnRival();
            return { nemesis: C.nemesis(), callsign: ace?.callsign ?? null, flagged: !!ace?.nemesis, level: ace?.level, xp: ace?.xpValue, marker: ace?.label?.marker ?? null };
        });
        await wait(2000); // the line types out
        back.comms = await comms();
        // Revenge: the player's missile downs the nemesis → its kill XP plus NEMESIS_BONUS_XP, in the run and the career
        const revenge = await page.evaluate(async () => {
            const R = await import('./src/entities/rival.js'), C = await import('./src/career/career.js');
            const { onXp } = await import('./src/game/progression.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const { NEMESIS_BONUS_XP } = await import('./src/career/catalog.js');
            const ace = R.rivalList().find(r => r.nemesis);
            if (!ace) return { error: 'no nemesis in the air' };
            C.flush();
            const careerBefore = C.careerView().xp;
            let earned = 0;
            const notes = [];
            const seen = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('kill-notif')) notes.push(n.textContent); });
            seen.observe(document.body, { childList: true });
            onXp(a => { earned += a; });
            const hits = beginHits('missile');
            hits.damage(ace, 1e9);
            hits.finish();
            R.updateRivalSystem(0); // the rivalDown bookkeeping (the world is paused)
            await new Promise(r => setTimeout(r, 50));
            seen.disconnect();
            C.flush();
            return { xpValue: ace.xpValue, bonus: NEMESIS_BONUS_XP, earned, career: C.careerView().xp - careerBefore, notes, down: ace.hp <= 0 };
        });
        await clearCareer();
        const pass = empty.nemesis === null && empty.callsign === 'Strzyga' && !empty.flagged && empty.marker === null && !/nemesis/i.test(empty.comms)
            && downed.callsign === 'Strzyga' && downed.ended && downed.gameOver && downed.n === 1 && downed.shooterReset
            && back.nemesis?.callsign === 'Licho' && back.callsign === 'Licho' && back.flagged && back.level === 1
            && back.comms.includes('Your nemesis Licho is in the air!') && back.marker === 'skull'
            && revenge.down && revenge.bonus === 250 && revenge.earned >= revenge.xpValue + 250 && revenge.career >= revenge.xpValue + 250
            && revenge.notes.some(t => t.includes('Nemesis'));
        return { empty, downed, back, revenge, pass };
    },
    // PROF-02: export and import from the Pilot tab — a bad code shows an inline error and changes nothing; an import
    // waits for a confirmation that names both ranks; Cancel changes nothing; Replace swaps the pilot
    careerExportUi: Object.assign(async page => {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        const xpNow = () => page.evaluate(async () => (await import('./src/career/career.js')).careerView().xp);
        const ui = () => page.evaluate(() => ({
            msg: document.querySelector('#hangar .pilot-import-msg')?.textContent ?? null,
            confirm: document.querySelector('#hangar .pilot-confirm')?.hidden === false,
            confirmText: document.querySelector('#hangar .pilot-confirm-text')?.textContent ?? '',
        }));
        await clearCareer();
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await page.waitForFunction(() => !document.querySelector('#start-menu [data-action="hangar"]').disabled, null, { timeout: 10000 });
        const names = await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            const { rankInfo } = await import('./src/career/catalog.js');
            C.addCareerXp(7000); C.flush();
            return { from: C.careerRank().name, to: rankInfo(20000).name };
        });
        await page.click('#start-menu [data-action="hangar"]');
        await page.click('#hangar-tab-pilot');
        await page.click('#hangar .pilot-export');
        const code = await page.evaluate(() => document.querySelector('#hangar .pilot-export-code').value);
        // a tampered code: one payload character changed
        const i = 10, tampered = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
        await page.fill('#hangar .pilot-import-code', tampered);
        await page.click('#hangar .pilot-import');
        const bad = { ...(await ui()), xp: await xpNow() };
        // a valid code of a 20000-XP pilot
        const good = await page.evaluate(async () => {
            const C = await import('./src/career/career.js'), S = await import('./src/career/save.js');
            return S.exportCode({ ...C.careerView(), xp: 20000 });
        });
        await page.fill('#hangar .pilot-import-code', good);
        await page.click('#hangar .pilot-import');
        const asked = { ...(await ui()), xp: await xpNow() };
        await page.click('#hangar .pilot-cancel');
        const cancelled = { ...(await ui()), xp: await xpNow() };
        await page.click('#hangar .pilot-import');
        await page.click('#hangar .pilot-replace');
        const replaced = await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            return {
                xp: C.careerView().xp, stored: JSON.parse(localStorage.getItem('vibepilot_career')).xp, backup: JSON.parse(localStorage.getItem('vibepilot_career_bak')).xp,
                header: document.querySelector('#hangar .pilot-rank-name')?.textContent, msg: document.querySelector('#hangar .pilot-import-msg')?.textContent,
                restoreShown: document.querySelector('#hangar .pilot-restore')?.hidden === false, restoreText: document.querySelector('#hangar .pilot-restore-text')?.textContent ?? '',
            };
        });
        // WR-01: "Restore previous pilot" brings the replaced pilot back (and offers the imported one in turn)
        await page.click('#hangar .pilot-restore-btn');
        const restored = await page.evaluate(async () => {
            const C = await import('./src/career/career.js');
            return {
                xp: C.careerView().xp, stored: JSON.parse(localStorage.getItem('vibepilot_career')).xp, header: document.querySelector('#hangar .pilot-rank-name')?.textContent,
                msg: document.querySelector('#hangar .pilot-import-msg')?.textContent ?? '', restoreText: document.querySelector('#hangar .pilot-restore-text')?.textContent ?? '',
            };
        });
        await page.keyboard.press('Escape');
        await clearCareer();
        const pass = code.startsWith('VP1.')
            && bad.msg.includes('damaged code') && !bad.confirm && bad.xp === 7000
            && asked.confirm && asked.confirmText.includes(names.from) && asked.confirmText.includes(names.to) && asked.confirmText.includes('20,000') && asked.xp === 7000
            && !cancelled.confirm && cancelled.xp === 7000
            && replaced.xp === 20000 && replaced.stored === 20000 && replaced.backup === 7000 && replaced.header === names.to
            && asked.confirmText.includes('restored') && replaced.restoreShown && replaced.restoreText.includes(names.from) && replaced.restoreText.includes('7,000')
            && restored.xp === 7000 && restored.stored === 7000 && restored.header === names.from && restored.msg.includes('restored') && restored.restoreText.includes('20,000');
        return { codeStart: code.slice(0, 8), names, bad, asked, cancelled, replaced, restored, pass };
    }, { query: '' }),
    // PROF-04 / D-05 / D-06: the Hangar's Garage at the jet — paints locked by rank or stars (both numbers shown), a rank-20
    // pilot picks Gold Leaf, a skull decal, a title and a gold trail and previews the Red band; Done saves the look and
    // runs cosmeticsChanged, the own plane wears paint, decal and trail, the preview's WebGL context is released, a reload
    // keeps it; every decal stays under 200 triangles
    hangar: Object.assign(async page => {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        const twoFrames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const hangarReady = () => page.waitForFunction(() => !document.querySelector('#start-menu [data-action="hangar"]').disabled, null, { timeout: 10000 });
        const paintButtons = () => page.evaluate(() => [...document.querySelectorAll('#hangar .cos-item[data-kind="paint"]')]
            .map(b => ({ id: b.dataset.id, disabled: b.disabled, text: b.textContent, pressed: b.getAttribute('aria-pressed') })));
        await clearCareer();
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await hangarReady();
        await page.click('#start-menu [data-action="hangar"]');
        const fresh = { tab: await page.evaluate(() => document.querySelector('#hangar [role="tab"][aria-selected="true"]')?.textContent), paints: await paintButtons() };
        const previewing = await page.evaluate(async () => (await import('./src/ui/hangar.js'))._hangarDebug());
        await page.click('#hangar .hangar-done');
        // a rank-20 pilot, through the export code path
        await page.evaluate(async () => {
            const C = await import('./src/career/career.js'), S = await import('./src/career/save.js'), { RANKS } = await import('./src/career/catalog.js');
            const res = S.decodeCode(S.exportCode({ ...C.careerView(), xp: RANKS[19].xp + 1000 }));
            C.applyImport(res.record);
        });
        await page.click('#start-menu [data-action="hangar"]');
        const ranked = await paintButtons();
        await page.click('#hangar .cos-item[data-kind="paint"][data-id="gold_leaf"]');
        await page.click('#hangar .cos-item[data-kind="decal"][data-id="skull"]');
        await page.click('#hangar .cos-item[data-kind="title"][data-id="top_gun"]');
        await page.click('#hangar .cos-item[data-kind="trail"][data-id="gold"]');
        await page.click('#hangar .cos-band-btn[data-band="red"]');
        const pressed = await page.evaluate(() => ['gold_leaf', 'skull', 'top_gun', 'gold'].every(id => document.querySelector(`#hangar .cos-item[data-id="${id}"]`).getAttribute('aria-pressed') === 'true')
            && document.querySelector('#hangar .cos-band-btn[data-band="red"]').getAttribute('aria-pressed') === 'true');
        await page.evaluate(async () => { (await import('./src/game/hooks.js')).onHook('cosmeticsChanged', c => { window.__cosmeticsChanged = c; }); });
        await page.click('#hangar .hangar-done');
        const done = await page.evaluate(async () => {
            const C = await import('./src/career/career.js'), { corePlaneComponents, plane } = await import('./src/player/plane.js');
            const P = await import('./src/player/paint.js'), H = await import('./src/ui/hangar.js'), W = await import('./src/player/wingTrails.js');
            return {
                look: C.careerView().cosmetics, stored: JSON.parse(localStorage.getItem('vibepilot_career')).cosmetics, hook: window.__cosmeticsChanged ?? null,
                painted: corePlaneComponents[0].geometry !== P.paintGeos('factory')[0], decal: plane.children.filter(c => c.name === 'decal').length,
                trails: W.wingTrailL.pts.visible && W.wingTrailR.pts.visible, debug: H._hangarDebug(), canvasLeft: !!document.querySelector('.plane-preview-canvas'),
            };
        });
        const decalTris = await page.evaluate(async () => {
            const P = await import('./src/player/paint.js'), { COSMETICS } = await import('./src/career/catalog.js');
            return Object.fromEntries(COSMETICS.decal.map(d => [d.id, (P.decalMesh(d.id)?.geometry.attributes.position.count ?? 0) / 3]));
        });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await twoFrames();
        const reloaded = await page.evaluate(async () => {
            const { corePlaneComponents } = await import('./src/player/plane.js');
            const P = await import('./src/player/paint.js');
            const { plane } = await import('./src/player/plane.js'), W = await import('./src/player/wingTrails.js');
            return {
                painted: corePlaneComponents[0].geometry !== P.paintGeos('factory')[0], gold: corePlaneComponents[0].geometry === P.paintGeos('gold_leaf')[0],
                decal: plane.children.filter(c => c.name === 'decal').length, trails: W.wingTrailL.pts.visible,
            };
        });
        await clearCareer();
        const pass = fresh.tab === 'Garage' && fresh.paints.length === 13
            && fresh.paints.filter(p => p.disabled).length === 12 && fresh.paints.filter(p => p.disabled).every(p => p.text.includes('Rank'))
            && fresh.paints.find(p => p.id === 'factory')?.pressed === 'true' && previewing.previewing
            && ranked.length === 13 && ranked.every(p => !p.disabled) && pressed
            && done.look.paint === 'gold_leaf' && done.look.decal === 'skull' && done.look.title === 'top_gun' && done.look.trail === 'gold'
            && done.stored.paint === 'gold_leaf' && done.stored.trail === 'gold' && done.hook?.decal === 'skull'
            && done.painted && done.decal === 1 && done.trails && !done.debug.open && done.debug.contextLost === true && !done.canvasLeft
            && decalTris.none === 0 && Object.entries(decalTris).every(([id, n]) => id === 'none' || (n > 0 && n < 700))
            && reloaded.painted && reloaded.gold && reloaded.decal === 1 && reloaded.trails;
        return { fresh: { tab: fresh.tab, locked: fresh.paints.filter(p => p.disabled).map(p => p.text) }, previewing, ranked: ranked.map(p => p.disabled), pressed, done, decalTris, reloaded, pass };
    }, { query: '' }),
    // PROF-04 / T-03-12: a pilot's look never moves the seeded map and never changes how the plane fights — two loads of
    // the same ?seed=, one with an empty career (the default look builds nothing) and one with a rank-20 career wearing
    // Gold Leaf, a skull and a gold trail, have the same unit layout, the same stats and the same collision boxes.
    // No autostart: the world waits for Start, so no unit moves between worldReady and the fingerprint.
    cosmeticsKeepMap: Object.assign(async page => {
        const clearCareer = () => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
        const twoFrames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const fingerprint = () => page.evaluate(async () => {
            const { groundUnits, airUnits } = await import('./src/entities/registry.js');
            const { state } = await import('./src/state.js');
            const { corePlaneComponents, plane, planePartLocalBoxes } = await import('./src/player/plane.js');
            const P = await import('./src/player/paint.js');
            const units = groundUnits.slice(0, 200).map(u => { const p = u.position; return `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`; }).join(';');
            const boxes = planePartLocalBoxes.map(b => [...b.min.toArray(), ...b.max.toArray()].map(v => +v.toFixed(3)).join()); // the hull's, whatever is drawn
            return {
                seed: window.__vpSeed, units, ground: groundUnits.length, air: airUnits.length,
                stats: { maxHP: state.maxHP, playerDamageMultiplier: state.playerDamageMultiplier, gunMaxAmmo: state.gunMaxAmmo, missileMaxAmmo: state.missileMaxAmmo, bombMaxAmmo: state.bombMaxAmmo },
                factory: corePlaneComponents[0].geometry === P.paintGeos('factory')[0], decal: plane.children.some(c => c.name === 'decal'), boxes,
            };
        });
        // Load A: an empty career
        await clearCareer();
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await twoFrames();
        const a = await fingerprint();
        // Load B: a rank-20 career in Gold Leaf, skull, gold trail (through the export code, as an import would)
        await page.evaluate(async () => {
            const C = await import('./src/career/career.js'), S = await import('./src/career/save.js'), { RANKS } = await import('./src/career/catalog.js');
            const look = { paint: 'gold_leaf', decal: 'skull', title: 'living_legend', trail: 'gold' };
            C.applyImport(S.decodeCode(S.exportCode({ ...C.careerView(), xp: RANKS[19].xp, cosmetics: look })).record);
        });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await twoFrames();
        const b = await fingerprint();
        const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('vibepilot_career') ?? '{}').cosmetics ?? null);
        await clearCareer();
        const sameMap = a.seed === b.seed && a.units === b.units && a.ground === b.ground && a.air === b.air && a.units.length > 0;
        const HULL_BOXES = '-0.78,-1,-2.7,0.78,0.82,3.7;-6.02,-0.22,-1.35,-0.45,-0.02,1.15;0.45,-0.22,-1.35,6.02,-0.02,1.15;-1.9,0,-2.65,1.9,1.75,-1.25';
        const sameStats = JSON.stringify(a.stats) === JSON.stringify(b.stats);
        const pass = sameMap && sameStats && a.factory && !a.decal && !b.factory && b.decal && stored?.paint === 'gold_leaf'
            && a.boxes.length === 4 && a.boxes.join(';') === b.boxes.join(';') && a.boxes.join(';') === HULL_BOXES;
        return {
            sameMap, sameStats, ground: [a.ground, b.ground], air: [a.air, b.air], stats: [a.stats, b.stats],
            defaultBuildsNothing: a.factory && !a.decal, paintedInB: !b.factory && b.decal, boxes: [a.boxes, b.boxes], stored, pass,
        };
    }, { query: '?seed=4242' }),
    // #21 an enabled splash holds the simulation until dismissed
    // Combo: kills close together raise the multiplier; a close gun kill pays 1.5×
    async combo(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const P = await import('./src/game/progression.js');
            const { state } = await import('./src/state.js');
            const s0 = state.score;
            P.awardKill(10); P.awardKill(10); P.markCloseKill(true); P.awardKill(10);
            const c = P.comboState(), gained = state.score - s0;
            return { multi: c.multi, gained, pass: c.multi === 3 && gained === 10 + 20 + 45 };
        });
    },
    // Lead marker: an ace crossing in front of the nose is marked, with a firing solution in gun range
    async leadMarker(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const R = await import('./src/entities/rival.js');
            const { plane } = await import('./src/player/plane.js');
            const { state } = await import('./src/state.js');
            const { leadStats } = await import('./src/ui/leadMarker.js');
            // Held level and on course while the marker settles (the flight model would otherwise turn the nose
            // toward whatever the random map has ahead), with the ace just off the nose
            const hold = () => { plane.position.set(0, 120, 0); plane.quaternion.identity(); state.speed = 0.4; };
            hold();
            const ace = R.spawnAce({ callsign: 'Probe', position: new THREE.Vector3(-20, 122, 180), heading: Math.PI / 2 });
            const timer = setInterval(hold, 8);
            // the marker re-picks every few rendered frames: wait for it (software rendering can be slow), up to 6 s
            for (let t = 0; t < 6000 && leadStats().target !== ace.id; t += 100) await new Promise(r => setTimeout(r, 100));
            await new Promise(r => setTimeout(r, 300));
            clearInterval(timer);
            const s = leadStats();
            return { ...s, pass: s.target === ace.id && s.inRange === true && s.dist > 100 && s.dist < 300 };
        });
    },
    // Freaky mode: every boss can appear, only one at a time, has an HP frame, and pays out when shot down
    // (invulnerable: the plane stands still for ten fights, and would now and then be shot down before the last)
    bosses: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const B = await import('./src/entities/bosses.js');
            const { airUnits } = await import('./src/entities/registry.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const { simulate } = await import('./src/game/simulation.js');
            const { state } = await import('./src/state.js');
            const frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            const out = {};
            for (const kind of Object.keys(B.BOSS_TYPES)) {
                const au = B.spawnBoss(kind);
                if (!au) { out[kind] = 'no spot'; continue; }
                const second = B.spawnBoss();
                for (let f = 0; f < 260; f++) simulate(1); // emerges
                await frames(2);
                const frame = !document.getElementById('boss-frame').hidden && document.querySelector('#boss-frame .bf-name').textContent === au.boss.def.name;
                const score0 = state.score;
                for (let k = 0; k < 2 && airUnits.includes(au); k++) { au.boss.phases._debugFinish(); const h = beginHits('missile'); h.damage(au, 4 * au.hp + 4); h.finish(); simulate(1); } // the phoenix rises once
                out[kind] = { second: !!second, phase: au.boss.phase, frame, gone: !airUnits.includes(au), paid: state.score > score0, cleared: B.bossStatus() === null };
            }
            const ok = Object.values(out).every(v => typeof v === 'object' && !v.second && v.frame && v.gone && v.paid && v.cleared);
            return { out, pass: ok && Object.keys(out).length === Object.keys(B.BOSS_TYPES).length };
        });
    }, { query: '?autostart&invulnerable' }),
    // The phases of a boss fight (entities/bossPhases.js), every boss from full HP to its defeat: while it is guarded the body
    // takes nothing and can't be locked, its parts can; a broken part is hidden and gone; the serpent's coils go in order;
    // the HP only falls (but for the phoenix's rebirth); nothing of it is left behind
    bossPhases: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const B = await import('./src/entities/bosses.js'), { PLANS } = await import('./src/entities/bossPhases.js'), { airUnits } = await import('./src/entities/registry.js');
            const { beginHits } = await import('./src/combat/hits.js'), { simulate } = await import('./src/game/simulation.js'), { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js');
            const hit = (t, n) => { const h = beginHits('missile'), r = h.damage(t, n); h.finish(); return r; };
            const out = {};
            for (const kind of Object.keys(B.BOSS_TYPES)) {
                const au = B.spawnBoss(kind); if (!au) { out[kind] = 'no spot'; continue; }
                const run = n => { for (let f = 0; f < n; f++) { plane.position.copy(au.group.position).add(new THREE.Vector3(200, 60, 0)); simulate(1); state.isGameOver = false; } };
                run(260); au.boss.attackIn = 1e9;
                const bad = [], stages = new Set(); let broken = 0, last = au.hp, reborn = false;
                const step = () => { run(1); if (au.boss.reborn && !reborn) reborn = true; else if (au.hp > last + 0.01) bad.push(`hp rose ${last} → ${au.hp}`); last = au.hp; };
                for (let i = 0; i < 40 && airUnits.includes(au); i++) {
                    const ph = au.boss.phases, parts = ph.parts; stages.add(`${reborn}${ph.stage}`);
                    if (!parts.length) { if (ph.guarded) bad.push('guarded without parts'); if (au.noLock) bad.push('open but not lockable'); hit(au, 4 * au.hp + 4); step(); continue; }
                    if (hit(au, 50) || !au.noLock) bad.push('guarded body takes damage');
                    if (kind === 'serpent' && parts.length > 1 && hit(parts[1], 5)) bad.push('coil out of turn');
                    if (!ph.note().length) bad.push('no note');
                    const p = parts[0], node = p.node, was = au.hp;
                    if (!hit(p, 5)) bad.push('part takes nothing');
                    step(); if (Math.abs(was - 5 - au.hp) > 0.01) bad.push('part damage is not on the boss');
                    hit(p, p.hp + 100); step(); broken++;
                    if (node.visible || airUnits.includes(p)) bad.push('broken part is still there');
                }
                run(40);
                const want = PLANS[kind].reduce((n, s) => n + (s.parts ?? 0), 0) + (kind === 'phoenix' ? 3 : 0);
                out[kind] = { stages: stages.size, broken, want, bad: [...new Set(bad)], gone: !airUnits.includes(au), left: airUnits.filter(a => a.isBossPart).length };
            }
            return { out, pass: Object.values(out).every(o => typeof o === 'object' && o.gone && !o.left && !o.bad.length && o.broken === o.want) };
        });
    }, { query: '?autostart&invulnerable' }),
    // A new host carries a boss on at the HP the server holds: the fight resumes in that stage, with the parts already paid for gone
    bossPhasesResume: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const B = await import('./src/entities/bosses.js'), { airUnits } = await import('./src/entities/registry.js'), { simulate } = await import('./src/game/simulation.js');
            const at = (kind, hp, o = {}) => {
                const au = B.spawnBoss(kind, { hp, maxHp: 1000, escape: false, ...o }); if (!au) return null;
                simulate(1);
                const r = [au.boss.phases.stage, au.boss.phases.parts.length, Math.round(au.hp)].join();
                airUnits.splice(airUnits.indexOf(au), 1); au.group.parent.remove(au.group); simulate(1);
                return r;
            };
            const got = [at('kraken', 1000), at('kraken', 850), at('kraken', 600), at('zombot', 740), at('phoenix', 900), at('phoenix', 400, { reborn: true })];
            return { got, left: airUnits.filter(a => a.isBossPart).length, pass: got.join(' ') === '0,4,1000 0,3,850 1,0,600 1,1,740 0,0,900 0,2,400' && !airUnits.some(a => a.isBossPart) };
        });
    }, { query: '?autostart&invulnerable' }),
    // Freaky mode quests: a quest chain starts; destroy quests use existing units, or spawn new ones when none are left
    async quests(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const Q = await import('./src/game/quests.js');
            const { setSetting } = await import('./src/core/settings.js');
            const { simulate } = await import('./src/game/simulation.js');
            const { plane } = await import('./src/player/plane.js');
            const { groundUnits } = await import('./src/entities/registry.js');
            const { killGroundUnit } = await import('./src/entities/groundUnits.js');
            const run = n => { for (let i = 0; i < n; i++) simulate(1); };
            setSetting('freakyMode', true);
            run(9 * 60);
            const first = Q.questStatus();
            // Sink every destroyer and down every helicopter: neither variant of the next step has targets left, so the
            // quest has to bring new ones (with helicopters left it would pick the helicopter variant instead)
            const { airUnits } = await import('./src/entities/registry.js');
            const { destroyAirUnit } = await import('./src/entities/airUnits.js');
            for (const u of groundUnits.filter(g => g.userData.type === 'destroyer')) killGroundUnit(u, { reward: false });
            for (const a of airUnits.filter(x => x.type === 'helicopter')) destroyAirUnit(a, { reward: false });
            const p = first.goal.point; plane.position.set(p.x, 40, p.z); run(2);
            for (let i = 0; i < 40 && Q.questStatus()?.step !== 1; i++) run(60); // the next quest waits until the radio has finished
            const second = Q.questStatus();
            const targets = second?.goal.targets ?? [];
            setSetting('freakyMode', false);
            const fresh = targets.every(t => t.userData.hp > 0 && t.userData.type === 'destroyer');
            return { first: first?.title, second: second?.title, unit: second?.goal.unit, spawned: targets.length, fresh,
                pass: first?.goal.type === 'scout' && second?.goal.unit === 'destroyer' && targets.length === 2 && fresh };
        });
    },
    // The Plot: ten chapters in a fixed order; every line has a known speaker, face and mood and fits the panel; a chapter flown
    // to its end is saved, the finale is commented on as its stages fall, and the start menu offers only the chapters reached
    async story(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const Q = await import('./src/game/quests.js'), D = await import('./src/game/questData.js'), F = await import('./src/ui/portraits.js'), S = await import('./src/game/storySave.js');
            const { onHook } = await import('./src/game/hooks.js'), { setSetting } = await import('./src/core/settings.js'), { simulate } = await import('./src/game/simulation.js');
            const { BOSS_TYPES } = await import('./src/entities/bosses.js'), { PLANS } = await import('./src/entities/bossPhases.js'), { storageSet } = await import('./src/core/storage.js');
            const { state } = await import('./src/state.js'), { airUnits } = await import('./src/entities/registry.js');
            const bad = [], check = (lines, where) => { for (const [who, mood, text] of lines) if (!Object.hasOwn(D.SPEAKERS, who) || !Object.hasOwn(F.FACES, D.SPEAKERS[who].face) || !F.MOOD_NAMES.includes(mood) || !text || text.length > 150) bad.push(`${where}: ${who} ${mood} ${text}`); };
            for (const a of D.ARCS) {
                a.steps.forEach((vs, i) => vs.forEach(v => { check([...v.say, ...(v.after ?? [])], `${a.id} ${i}`); if (!v.after && v.goal.type !== 'boss') bad.push(`${a.id} ${i}: nothing said after it`); }));
                const { stages, ...rest } = a.fight;
                check([...a.outro, ...(a.recap ? [a.recap] : []), ...stages, ...Object.values(rest)], a.id);
                if (!BOSS_TYPES[a.boss] || !PLANS[a.boss]) bad.push(`${a.id}: no boss ${a.boss}`);
            }
            const seen = [], calls = [];
            onHook('questEvent', (e, q) => { if (e === 'start') seen.push(`${q.arcIndex}.${q.step}`); if (e === 'call') calls.push(q.say[0][2]); });
            const run = n => { for (let i = 0; i < n; i++) simulate(1); };
            const next = key => { for (let i = 0; i < 60 && seen.at(-1) !== key; i++) run(60); return seen.at(-1) === key; };
            const damaged = ['{', '{"chapter":99,"best":-1,"act":"x"}', '[]'].map(v => { storageSet('vibepilot_story', v); return JSON.stringify(S.loadStory()); });
            storageSet('vibepilot_story', '{"chapter":0,"best":0,"act":1}');
            state.isPaused = true; // the page's own frames stand still: only run() moves the world
            setSetting('freakyMode', true);
            const order = [];
            for (let step = 0; step < 4; step++) { order.push(next(`0.${step}`)); if (step < 3) Q._debugComplete(); }
            // The finale: break the kaiju's plates, then the body
            const boss = airUnits.find(a => a.isBoss); run(260);
            for (const p of airUnits.filter(a => a.isBossPart)) p.hp = 0;
            run(3);
            const plates = calls.includes(D.ARCS[0].fight.stages[0][2]);
            boss.hp = boss.maxHp * 0.4; run(3);
            const enraged = calls.includes(D.ARCS[0].fight.enrage[2]);
            const { beginHits } = await import('./src/combat/hits.js'), h = beginHits('missile'); h.damage(boss, boss.hp + 1); h.finish(); run(3);
            const saved = S.loadStory(), chapter2 = next('1.0');
            setSetting('freakyMode', false);
            const skip = Q.chooseChapter(5), back = Q.chooseChapter(0), again = Q.storyStatus();
            return { bad, chapters: D.ARCS.length, order, plates, enraged, saved, chapter2, damaged, skip, back, again, log: document.querySelectorAll('#story-log p').length,
                pass: !bad.length && D.ARCS.length === 10 && order.every(Boolean) && plates && enraged && saved.chapter === 1 && saved.best === 1 && chapter2 && damaged.every(d => d === '{"chapter":0,"best":0,"act":1}') && !skip && back && again.chapter === 0 && again.best === 1 };
        });
    },
    // The talking heads: the panel opens with a painted face, its mouth moves while the line types, story lines follow one another
    async talkingHeads(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { runHooks, onHook } = await import('./src/game/hooks.js'), H = await import('./src/ui/questHud.js'), { ARCS } = await import('./src/game/questData.js'), { state } = await import('./src/state.js');
            state.isPaused = true;
            const el = document.getElementById('quest-comms'), c = el.querySelector('canvas'), events = [], names = [];
            onHook('talk', (e, face) => events.push(`${e} ${face}`));
            const ink = () => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) n = (n * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0; return n; };
            const say = ARCS[0].steps[0][0].say;
            runHooks('questEvent', 'call', { say });
            const frames = new Set();
            for (let i = 0; i < 40 * 30 && !el.hidden; i++) { H.updateQuestHud(1 / 30); if (i % 6 === 0 && frames.size < 30) frames.add(ink()); const n = el.querySelector('.qc-name').textContent; if (names.at(-1) !== n) names.push(n); }
            // Small talk gives way to the story; a callout waits for it
            const chat = H.radioChat({ name: 'ACE X', role: '', color: '#fff' }, 'Nice weather.');
            runHooks('questEvent', 'call', { say: [say[1]] });
            for (let i = 0; i < 3; i++) H.updateQuestHud(1 / 30);
            const overChat = el.querySelector('.qc-name').textContent;
            H.radioSay({ name: 'COMMAND', role: '', color: '#fff' }, 'Your nemesis is here.');
            const waits = el.querySelector('.qc-name').textContent;
            for (let i = 0; i < 15 * 30 && el.querySelector('.qc-name').textContent !== 'COMMAND'; i++) H.updateQuestHud(1 / 30);
            const then = el.querySelector('.qc-name').textContent;
            const out = { names, frames: frames.size, syllables: events.filter(e => e.startsWith('syllable')).length, opens: events.filter(e => e.startsWith('open')), closed: events.some(e => e.startsWith('close')), chat, overChat, waits, then };
            return { ...out, pass: names.join() === 'COMMANDER COLE,DR. ELKE VOSS' && frames.size > 15 && out.syllables > 15 && out.opens.slice(0, 2).join() === 'open cole,open voss' && out.closed && chat && overChat === 'DR. ELKE VOSS' && waits === 'DR. ELKE VOSS' && then === 'COMMAND' };
        });
    },
    // Boss facing: a boss behind which the player sits turns round before it attacks; its head points along its aim
    bossFacing: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const B = await import('./src/entities/bosses.js');
            const { simulate } = await import('./src/game/simulation.js');
            const { plane } = await import('./src/player/plane.js');
            const au = B.spawnBoss('robot') ?? B.spawnBoss();
            if (!au) return { pass: false, why: 'no spawn' };
            for (let f = 0; f < 260; f++) simulate(1);
            const g = au.group, behind = g.position.clone().addScaledVector(new THREE.Vector3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y)), -300);
            const { maxHeightNear } = await import('./src/world/terrain.js');
            behind.y = Math.max(g.position.y + 40, maxHeightNear(behind.x, behind.z, 40) + 60); // never inside a hill
            let first = null;
            for (let f = 0; f < 600 && !first; f++) { plane.position.copy(behind); simulate(1); if (au.boss.attack) first = { f, facing: au.boss.facing }; }
            const head = (au.boss.model.head ?? au.boss.model.emitter).getWorldDirection(new THREE.Vector3());
            const align = head.angleTo(au.boss.aim);
            au.hp = 0; simulate(1); simulate(1);
            const { state } = await import('./src/state.js');
            return { kind: au.boss.kind, first, align: +align.toFixed(3), gameOver: state.isGameOver, pass: !!first && first.f > 30 && first.facing <= B.BOSS.faceCone && align < 0.05 };
        });
    }, { query: '?autostart&invulnerable' }), // a crash (hill, ceiling, boundary) would leave the boss no one to attack
    // Bombs burst on a boss's body and their blast reaches it; napalm splashed on a boss sets it on fire
    bossOrdnance: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const B = await import('./src/entities/bosses.js'), W = await import('./src/combat/weapons.js');
            const { simulate } = await import('./src/game/simulation.js'), { plane } = await import('./src/player/plane.js');
            const { state } = await import('./src/state.js'), { airUnitBurn } = await import('./src/effects/fire.js');
            const au = B.spawnBoss('golem') ?? B.spawnBoss('robot') ?? B.spawnBoss();
            if (!au) return { pass: false, why: 'no spot' };
            for (let f = 0; f < 260; f++) simulate(1);
            au.boss.attackIn = 1e9; // hold its fire
            const above = () => { plane.position.copy(au.group.position); plane.position.y = Math.min(145, au.group.position.y + 45); plane.quaternion.identity(); state.speed = 0.05; };
            const hp0 = au.hp;
            above(); W.dropBomb();
            for (let f = 0; f < 120; f++) { plane.position.y = 145; simulate(1); }
            const bomb = hp0 - au.hp, hp1 = au.hp;
            above(); W.dropNapalm();
            let heat = 0;
            for (let f = 0; f < 300; f++) { plane.position.y = 145; simulate(1); heat = Math.max(heat, airUnitBurn(au)); }
            const napalm = hp1 - au.hp;
            return { kind: au.boss.kind, bomb, napalm, heat, pass: bomb > 0 && napalm > 0 && heat > 0 };
        });
    }, { query: '?autostart&invulnerable' }),
    // Boss attack sounds: each event asks for its sound once (counted even with no audio output)
    bossSounds: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const B = await import('./src/entities/bosses.js'), M = await import('./src/entities/minions.js'), { soundCounts } = await import('./src/audio.js');
            const { simulate } = await import('./src/game/simulation.js'), { plane } = await import('./src/player/plane.js'), { airUnits } = await import('./src/entities/registry.js');
            const { beginHits } = await import('./src/combat/hits.js');
            const delta = (fn) => { const before = { ...soundCounts }; fn(); return Object.fromEntries(Object.entries(soundCounts).map(([k, v]) => [k, v - (before[k] ?? 0)]).filter(([, v]) => v)); };
            const kill = au => { for (let k = 0; k < 2 && airUnits.includes(au); k++) { au.boss.phases._debugFinish(); const h = beginHits('missile'); h.damage(au, 4 * au.hp + 4); h.finish(); simulate(1); } for (let f = 0; f < 60; f++) simulate(1); };
            const fight = (kind, attack, frames) => {
                const au = B.spawnBoss(kind); if (!au) return { skipped: 'no spot' };
                for (let f = 0; f < 260; f++) simulate(1);
                const d = delta(() => { au.boss.attack = attack; au.boss.attackT = 0; au.boss.facing = 0; for (let f = 0; f < frames && au.boss.attack === attack; f++) { plane.position.copy(au.group.position).add(new THREE.Vector3(0, 30, 250)); simulate(1); } });
                return { d, au };
            };
            const out = {};
            let r = fight('kaiju', 'beam', 240); out.beam = r.d; if (r.au) kill(r.au);
            r = fight('dragon', 'breath', 240); out.breath = r.d; if (r.au) kill(r.au);
            r = fight('serpent', 'beam', 240); out.jet = r.d; if (r.au) kill(r.au);
            r = fight('phoenix', 'nova', 120); out.nova = r.d;
            if (r.au) { out.rebirth = delta(() => { const h = beginHits('missile'); h.damage(r.au, r.au.hp + 1); h.finish(); simulate(1); }); kill(r.au); }
            out.screech = delta(() => { M.spawnMinions('squid', plane.position.clone().add(new THREE.Vector3(0, 4, 8)), 1); for (let f = 0; f < 120; f++) simulate(1); });
            const once = (d, k) => d && (d.skipped || d[k] === 1);
            return { out, pass: once(out.beam, 'beamHum') && once(out.breath, 'fireBreath') && once(out.jet, 'waterJet') && (out.nova?.skipped || out.nova?.nova === 2) && (!out.rebirth || out.rebirth.rebirth === 1) && out.screech?.screech === 1 };
        });
    }, { query: '?autostart&invulnerable' }),
    // Safe spawns: 40 random spawn points with random headings — none crashes within 3 s of straight flight
    safeSpawns: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const { respawnPlayer } = await import('./src/game/respawn.js'), { simulate } = await import('./src/game/simulation.js');
            const { state } = await import('./src/state.js'), { MAP_BOUNDARY, groundLevel } = await import('./src/config.js');
            let crashes = 0, turned = 0;
            const { plane } = await import('./src/player/plane.js');
            for (let i = 0; i < 40; i++) {
                const pos = new THREE.Vector3((Math.random() - 0.5) * MAP_BOUNDARY * 1.6, groundLevel + 95 + Math.random() * 25, (Math.random() - 0.5) * MAP_BOUNDARY * 1.6);
                const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
                state.isGameOver = false; state._playerDown = false;
                respawnPlayer(pos, q);
                if (plane.quaternion.angleTo(q) > 0.01) turned++;
                for (let f = 0; f < 180 && !state.isGameOver; f++) simulate(1);
                if (state.isGameOver) crashes++;
            }
            state.isGameOver = false;
            return { crashes, turned, pass: crashes === 0 };
        });
    }, { query: '?autostart' }),
    // Missile lock: a boss straight ahead wins over a closer hostile off to the side, and the salvo hits the boss
    missileLock: Object.assign(async page => {
        await worldReady(page);
        return page.evaluate(async () => {
            const B = await import('./src/entities/bosses.js'), W = await import('./src/combat/weapons.js'), C = await import('./src/entities/contract.js');
            const { simulate } = await import('./src/game/simulation.js'), { plane } = await import('./src/player/plane.js'), { airUnits } = await import('./src/entities/registry.js');
            const au = B.spawnBoss('golem') ?? B.spawnBoss('robot') ?? B.spawnBoss();
            if (!au) return { pass: false, why: 'no spot' };
            for (let f = 0; f < 260; f++) simulate(1);
            au.boss.attackIn = 1e9;
            const g = au.group.position, from = g.clone().add(new THREE.Vector3(0, 25, -400));
            const decoy = airUnits.find(a => a !== au && a.isHostile && a.hp > 0 && !a.isBoss);
            const hold = () => { plane.position.copy(from); plane.lookAt(g); plane.updateMatrixWorld(true); if (decoy) { decoy.group.position.copy(from).add(new THREE.Vector3(150, 0, 0)); decoy.group.updateMatrixWorld(true); } };
            hold();
            const fwd = plane.getWorldDirection(new THREE.Vector3());
            const locked = C.lockTarget(plane.position, fwd), onBoss = locked === au || !!locked?.isBossPart, nearest = C.nearestAlive(plane.position, C.missileTargets());
            const hp0 = au.hp;
            W.fireMissile();
            for (let f = 0; f < 240; f++) { hold(); simulate(1); }
            const hit = hp0 - au.hp;
            return { decoy: !!decoy, lockedBoss: onBoss, oldRuleWouldMiss: nearest !== locked, hit, pass: onBoss && hit > 0 };
        });
    }, { query: '?autostart&invulnerable' }),
    // The one objective panel shows the Freaky mode quest; the minimap's terrain layer is baked with its landmarks;
    // challenge tubes (solid) and free tubes (fly-through) look different
    async questPanelMapTubes(page) {
        await worldReady(page);
        return page.evaluate(async () => {
            const { setSetting } = await import('./src/core/settings.js');
            const { simulate } = await import('./src/game/simulation.js');
            const { terrainMapStats } = await import('./src/ui/terrainMap.js');
            const { tubes } = await import('./src/entities/tubes.js');
            setSetting('freakyMode', true);
            for (let i = 0; i < 9 * 60; i++) simulate(1);
            await new Promise(r => setTimeout(r, 300));
            const panel = document.getElementById('objective');
            const quest = panel.classList.contains('quest') && document.getElementById('objective-units').innerText.trim().length > 3 /* what to do, on a clean screen too */, tracker = !!document.getElementById('quest-tracker');
            setSetting('freakyMode', false);
            const map = terrainMapStats();
            const challenge = tubes.find(t => t.isChallenge), free = tubes.find(t => !t.isChallenge);
            const looks = (!challenge || challenge.mesh.children.filter(c => !challenge.collectibles.includes(c)).length === 3) && (!free || free.mesh.isPoints);
            return { quest, tracker, map, looks, pass: quest && !tracker && map.baked && (map.landmarks.peak ?? 0) > 0 && looks };
        });
    },
    async splash(page) {
        await worldReady(page);
        const during = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const splash = await import('./src/ui/splash.js');
            splash.runSplash();
            const t0 = state._gameElapsed;
            await new Promise(r => setTimeout(r, 800));
            return { active: splash.splashActive, held: state._gameElapsed === t0, heldAt: t0, overlay: !!document.getElementById('splash-screen') };
        });
        await page.keyboard.press('Escape'); // first input starts the type-out
        await page.keyboard.press('Escape'); // second dismisses it
        await wait(1200);
        const after = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const splash = await import('./src/ui/splash.js');
            // elapsed time vs. the held value (the random world may end the run soon after, which stops the clock)
            return { active: splash.splashActive, overlay: !!document.getElementById('splash-screen'), paused: state.isPaused, gameOver: state.isGameOver, elapsed: state._gameElapsed };
        });
        return { during, after, pass: during.active && during.held && during.overlay && !after.active && !after.overlay && !after.paused && after.elapsed > during.heldAt };
    },
    // MOB-01 (D-01, D-02, D-03, D-12): a first-time phone player flies the Arcade stick — one stick for pitch and roll
    // with a little yaw into the turn, automatic throttle with BOOST, every weapon button on screen. The Pro wheels
    // are one choice away and fly as before. A chosen preset is stored in the career (format 1) and survives a reload.
    phoneArcade: Object.assign(async page => {
        await worldReady(page);
        const first = await page.evaluate(async () => {
            const { controls, setControls } = await import('./src/controls/controls.js');
            const { touchAxes, updateTouchAxes } = await import('./src/ui/touch.js');
            const { flush } = await import('./src/career/career.js');
            const { state } = await import('./src/state.js');
            const { maxSpeed } = await import('./src/config.js');
            const root = document.getElementById('touch-controls');
            const el = sel => root?.querySelector(sel);
            const shown = sel => !!el(sel) && getComputedStyle(el(sel)).display !== 'none' && el(sel).getBoundingClientRect().width > 0;
            const axes = () => { updateTouchAxes(); return { ...touchAxes }; };
            const centre = sel => { const r = el(sel).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
            const send = (sel, type, x, y) => {
                const t = new Touch({ identifier: 1, target: el(sel), clientX: x, clientY: y }), held = type === 'touchend' ? [] : [t];
                el(sel).dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [t], touches: held, targetTouches: held }));
            };
            /** Push a wheel or the stick dx right and dy down from its centre, read the axes, let go. */
            const push = (sel, dx, dy) => {
                const [x, y] = centre(sel);
                send(sel, 'touchstart', x, y); send(sel, 'touchmove', x + dx, y + dy);
                const a = axes();
                send(sel, 'touchend', x + dx, y + dy);
                return a;
            };
            const WEAPONS = ['[data-hold="shoot"]', '[data-tap="missile"]', '[data-tap="flare"]', '[data-tap="bomb"]', '[data-tap="napalm"]', '[data-tap="laser"]'];
            const look = () => ({ overlay: root?.dataset.preset, stick: shown('.tc-left'), rightWheel: shown('.tc-right'), boost: shown('.tc-boost'), tiltToggle: shown('[data-activate="tilt"]'), weapons: WEAPONS.filter(shown).length });
            const speed = state.speed;

            // a first-time pilot: nothing chosen yet, the Arcade overlay
            const start = { savedPreset: controls().touch.preset, ...look(), rest: axes() };
            const steer = push('.tc-left', 30, -40); // up and to the right
            const released = axes();
            state.speed = 0.3 * maxSpeed; const slow = axes();
            state.speed = maxSpeed; const fast = axes();
            const [bx, by] = centre('.tc-boost');
            send('.tc-boost', 'touchstart', bx, by); const boosting = axes();
            send('.tc-boost', 'touchend', bx, by); const boostOff = axes();

            // the Pro wheels: today's two wheels, no automatic throttle
            setControls({ touch: { preset: 'pro' } });
            state.speed = 0.3 * maxSpeed;
            const pro = { ...look(), rest: axes(), leftUp: push('.tc-left', 0, -40), rightUp: push('.tc-right', 0, -40) };

            // back to the stick, saved
            setControls({ touch: { preset: 'arcade' } });
            const back = { savedPreset: controls().touch.preset, ...look() };
            state.speed = speed;
            flush();
            return { start, steer, released, slow, fast, boosting, boostOff, pro, back };
        });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        const reloaded = await page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const stored = JSON.parse(localStorage.getItem('vibepilot_career') ?? 'null');
            return { savedPreset: controls().touch.preset, overlay: document.getElementById('touch-controls')?.dataset.preset, v: stored?.v, storedPreset: stored?.controls?.touch?.preset ?? null };
        });
        const { start, steer, released, slow, fast, boosting, boostOff, pro, back } = first;
        const zero = a => a.pitch === 0 && a.roll === 0 && a.yaw === 0;
        const arcadeLook = l => l.overlay === 'arcade' && l.stick && !l.rightWheel && l.boost && !l.tiltToggle && l.weapons === 6;
        const pass = start.savedPreset === null && arcadeLook(start) && zero(start.rest)
            && steer.pitch < 0 && steer.roll > 0 && steer.yaw < 0 && zero(released)
            && slow.throttleUp > 0 && slow.throttleDown === 0 && fast.throttleDown > 0 && fast.throttleUp === 0
            && boosting.throttleUp === 1 && boosting.throttleDown === 0 && boostOff.throttleUp === 0
            && pro.overlay === 'pro' && pro.stick && pro.rightWheel && !pro.boost && pro.tiltToggle && pro.weapons === 6
            && zero(pro.rest) && pro.rest.throttleUp === 0 && pro.rest.throttleDown === 0
            && pro.leftUp.pitch < 0 && pro.leftUp.roll === 0 && pro.rightUp.throttleUp > 0
            && back.savedPreset === 'arcade' && arcadeLook(back)
            && reloaded.savedPreset === 'arcade' && reloaded.overlay === 'arcade' && reloaded.v === 1 && reloaded.storedPreset === 'arcade';
        return { ...first, reloaded, pass };
    }, { query: '?autostart&invulnerable', context: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } }),
    // MOB-01, MOB-03 (D-01, D-02, D-04): a first-time phone player is offered four cards in a fixed order, Arcade
    // first and focused. One tap on Tilt asks for motion access inside that tap, stores the preset in the career
    // and goes back to the start menu with Start focused. Tilting the phone then steers; a reload never asks again.
    phoneChooser: Object.assign(async page => {
        await worldReady(page);
        await page.waitForSelector('#preset-chooser', { timeout: 10000 });
        const offered = await page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const { chooserOpen } = await import('./src/ui/presetChooser.js');
            const cards = [...document.querySelectorAll('#preset-chooser .preset-card')];
            return {
                open: chooserOpen(), order: cards.map(c => c.dataset.preset), titles: cards.map(c => c.querySelector('.preset-card-title').textContent),
                focused: document.activeElement?.dataset?.preset ?? null, tags: cards.map(c => c.querySelector('.preset-card-tag')?.textContent ?? ''),
                minHeight: Math.min(...cards.map(c => Math.round(c.getBoundingClientRect().height))),
                startInert: document.getElementById('start-menu').inert, savedPreset: controls().touch.preset, asked: window.__perm.length,
            };
        });
        await page.locator('#preset-chooser [data-preset="tilt"]').tap();
        await wait(300);
        const picked = await page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const { chooserOpen } = await import('./src/ui/presetChooser.js');
            return {
                perm: [...window.__perm], savedPreset: controls().touch.preset, open: chooserOpen(), dialog: !!document.getElementById('preset-chooser'),
                focused: document.activeElement?.dataset?.action ?? null, startInert: document.getElementById('start-menu').inert,
            };
        });
        await startFlight(page, 'tap');
        await wait(300);
        const flying = await page.evaluate(async () => {
            const { touchAxes, updateTouchAxes } = await import('./src/ui/touch.js');
            const { state } = await import('./src/state.js');
            const root = document.getElementById('touch-controls');
            const shown = sel => { const el = root.querySelector(sel); return !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0; };
            const gravity = (x, y, z) => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x, y, z } }));
            const axes = () => { updateTouchAxes(); return { ...touchAxes }; };
            for (let i = 0; i < 8; i++) gravity(0, 0, 9.8); // the hold that becomes level
            const level = axes();
            for (let i = 0; i < 6; i++) gravity(4, 4, 8);   // tipped forward and to the side
            const tilted = axes();
            const WEAPONS = ['[data-hold="shoot"]', '[data-tap="missile"]', '[data-tap="flare"]', '[data-tap="bomb"]', '[data-tap="napalm"]', '[data-tap="laser"]'];
            return {
                perm: [...window.__perm], awaiting: state.awaitingStart, level, tilted, overlay: root.dataset.preset,
                left: shown('.tc-left'), right: shown('.tc-right'), boost: shown('.tc-boost'), levelButton: shown('.tc-level'), tiltToggle: shown('[data-activate="tilt"]'),
                weapons: WEAPONS.filter(shown).length,
            };
        });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await wait(800); // the chooser would have opened on the first frames
        const reloaded = await page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            return { dialog: !!document.getElementById('preset-chooser'), savedPreset: controls().touch.preset, asked: window.__perm.length, startVisible: !document.getElementById('start-menu').hidden };
        });
        const pass = offered.open && offered.order.join() === 'arcade,tilt,pro,hybrid' && offered.titles.join() === 'Arcade stick,Tilt,Pro dual-wheels,Hybrid'
            && offered.focused === 'arcade' && offered.tags.join() === 'Recommended,,,' && offered.minHeight >= 64 && offered.startInert
            && offered.savedPreset === null && offered.asked === 0
            && picked.perm.length === 1 && picked.perm[0] === true && picked.savedPreset === 'tilt' && !picked.open && !picked.dialog
            && picked.focused === 'start' && !picked.startInert // on Start
            && flying.perm.length === 1 && !flying.awaiting
            && flying.level.pitch === 0 && flying.level.roll === 0 && flying.tilted.pitch !== 0 && flying.tilted.roll !== 0
            && flying.overlay === 'tilt' && !flying.left && !flying.right && flying.boost && flying.levelButton && !flying.tiltToggle && flying.weapons === 6
            && !reloaded.dialog && reloaded.savedPreset === 'tilt' && reloaded.asked === 0 && reloaded.startVisible;
        return { offered, picked, flying, reloaded, pass };
    }, { query: '?invulnerable', context: PHONE, init: () => { window.__perm = []; window.DeviceMotionEvent.requestPermission = () => { window.__perm.push(navigator.userActivation.isActive); return Promise.resolve('granted'); }; } }),
    // MOB-02 (D-03): Settings → Touch controls. Each preset has its own sensitivity, dead zone, invert, button size
    // and opacity; a change applies at once (no reload) and is stored in the career. The Pro wheel pickers show only
    // for the Pro wheels; Hybrid hides the left wheel and turns the right one into a small stick (yaw, throttle).
    touchTuning: Object.assign(async page => {
        await worldReady(page);
        const first = await page.evaluate(async () => {
            const { controls, setControls } = await import('./src/controls/controls.js');
            const { touchAxes, updateTouchAxes } = await import('./src/ui/touch.js');
            const { openSettings, closeSettings } = await import('./src/game/session.js');
            const { flush } = await import('./src/career/career.js');
            const root = document.getElementById('touch-controls');
            const el = sel => root.querySelector(sel);
            const shown = sel => getComputedStyle(el(sel)).display !== 'none' && el(sel).getBoundingClientRect().width > 0;
            const send = (sel, type, x, y) => {
                const t = new Touch({ identifier: 1, target: el(sel), clientX: x, clientY: y }), held = type === 'touchend' ? [] : [t];
                el(sel).dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [t], touches: held, targetTouches: held }));
            };
            /** Push a wheel or stick dx right and dy down from its centre, read the axes, let go. */
            const push = (sel, dx, dy) => {
                const r = el(sel).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
                send(sel, 'touchstart', x, y); send(sel, 'touchmove', x + dx, y + dy);
                updateTouchAxes(); const a = { ...touchAxes };
                send(sel, 'touchend', x + dx, y + dy);
                return a;
            };
            const field = key => document.querySelector(`#settings-dialog [data-control="touch.${key}"]`);
            /** Change one Touch controls field the way the player does: Settings open, the field's own event, Done. */
            const set = (key, value) => {
                openSettings();
                const f = field(key), visible = f.offsetParent !== null;
                if (f.type === 'checkbox') f.checked = value; else f.value = String(value);
                f.dispatchEvent(new Event(f.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
                closeSettings();
                return visible;
            };
            const fields = () => ({ preset: field('preset').value, sensitivity: field('sensitivity').value, deadzone: field('deadzone').value, invert: field('invert').checked, size: field('size').value, opacity: field('opacity').value });
            const pickers = () => { openSettings(); const box = document.querySelector('.tc-wheel-slots'), on = !!box && !box.hidden && box.offsetParent !== null; closeSettings(); return on; };
            const tune = () => ({ ...controls().touch.tune.arcade });

            setControls({ touch: { preset: 'arcade' } });
            const base = push('.tc-left', 28, 0);                     // half deflection, sensitivity 1
            const fieldsVisible = set('sensitivity', 2);
            const fast = { stored: tune().sensitivity, axes: push('.tc-left', 28, 0) };
            set('deadzone', 0.3);
            const inside = { stored: tune().deadzone, axes: push('.tc-left', 11, 0) };  // a 0.2 deflection, inside the dead zone
            const up = push('.tc-left', 0, -28);
            set('invert', true);
            const inverted = { stored: tune().invert, axes: push('.tc-left', 0, -28) };
            set('size', 1.5);
            const big = { stored: tune().size, width: parseFloat(getComputedStyle(el('.tc-left')).width), scale: root.style.getPropertyValue('--tc-scale') };
            set('opacity', 0.5);
            const faded = { stored: tune().opacity, wheel: getComputedStyle(el('.tc-left')).opacity, gun: getComputedStyle(el('.tc-gun')).opacity };
            const arcade = { fields: fields(), pickers: pickers() };

            set('preset', 'pro');
            const pro = { saved: controls().touch.preset, overlay: root.dataset.preset, fields: fields(), pickers: pickers(), width: parseFloat(getComputedStyle(el('.tc-left')).width), opacity: getComputedStyle(el('.tc-left')).opacity };

            set('preset', 'hybrid');                                   // needs tilt: the select asks for motion access first
            await new Promise(r => setTimeout(r, 50));                 // the answer arrives
            const hybrid = {
                saved: controls().touch.preset, asks: window.__asks, overlay: root.dataset.preset, left: shown('.tc-left'), small: el('.tc-right').classList.contains('tc-small'),
                smallWidth: parseFloat(getComputedStyle(el('.tc-right')).width), boost: shown('.tc-boost'), level: shown('.tc-level'), pickers: pickers(), fields: fields(),
                right: push('.tc-right', 25, 0), up: push('.tc-right', 0, -25), down: push('.tc-right', 0, 25),
            };
            flush();
            return { fieldsVisible, base, fast, inside, up, inverted, big, faded, arcade, pro, hybrid };
        });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        const reloaded = await page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const tune = controls().touch.tune;
            return { preset: controls().touch.preset, select: document.querySelector('#settings-dialog [data-control="touch.preset"]').value, arcade: tune.arcade, pro: tune.pro };
        });
        const { fieldsVisible, base, fast, inside, up, inverted, big, faded, arcade, pro, hybrid } = first;
        const near = (a, b, tolerance) => Math.abs(a - b) <= tolerance;
        const defaults = f => f.sensitivity === '1' && f.deadzone === '0.12' && f.invert === false && f.size === '1' && f.opacity === '1';
        const pass = fieldsVisible && base.roll > 0 && fast.stored === 2 && near(fast.axes.roll / base.roll, 2, 0.05) && fast.axes.roll <= 1
            && inside.stored === 0.3 && inside.axes.roll === 0 && inside.axes.pitch === 0
            && up.pitch < 0 && inverted.stored === true && inverted.axes.pitch > 0
            && big.stored === 1.5 && near(big.width, 171, 2) && big.scale === '1.14' /* 844 x 390 holds 1.14 (WR-07, assist.js fitTouchSize); the choice stays 1.5 */
            && faded.stored === 0.5 && faded.wheel === '0.5' && faded.gun === '0.5'
            && arcade.fields.preset === 'arcade' && arcade.fields.sensitivity === '2' && arcade.fields.deadzone === '0.3' && arcade.fields.invert && arcade.fields.size === '1.5' && arcade.fields.opacity === '0.5' && !arcade.pickers
            && pro.saved === 'pro' && pro.overlay === 'pro' && pro.fields.preset === 'pro' && defaults(pro.fields) && pro.pickers && near(pro.width, 150, 2) && pro.opacity === '1'
            && hybrid.saved === 'hybrid' && hybrid.asks === 1 && hybrid.overlay === 'hybrid' && !hybrid.left && hybrid.small && near(hybrid.smallWidth, 110, 2)
            && !hybrid.boost && hybrid.level && !hybrid.pickers && hybrid.fields.preset === 'hybrid' && defaults(hybrid.fields)
            && hybrid.right.yaw < 0 && hybrid.up.throttleUp > 0 && hybrid.up.throttleDown === 0 && hybrid.down.throttleDown > 0 && hybrid.down.throttleUp === 0
            && reloaded.preset === 'hybrid' && reloaded.select === 'hybrid' && reloaded.arcade.sensitivity === 2 && reloaded.arcade.deadzone === 0.3
            && reloaded.arcade.invert === true && reloaded.arcade.size === 1.5 && reloaded.arcade.opacity === 0.5 && reloaded.pro.sensitivity === 1;
        return { ...first, reloaded, pass };
    }, { query: '?autostart&invulnerable', context: PHONE, init: () => { window.__asks = 0; window.DeviceMotionEvent.requestPermission = () => { window.__asks++; return Promise.resolve('granted'); }; } }),
    // MOB-01 (D-04), MOB-03: the pause menu's one-tap preset switch. A tap on the preset in use changes nothing (no
    // career event, nothing stored, a held stick stays held); a switch in mid-touch leaves every axis at rest at
    // once; a switch to a tilt preset asks for motion access inside that tap, and only then.
    phonePause: Object.assign(async page => {
        await worldReady(page);
        const before = await page.evaluate(async () => {
            const { controls, setControls } = await import('./src/controls/controls.js');
            const { touchAxes, updateTouchAxes } = await import('./src/ui/touch.js');
            const { setPaused } = await import('./src/game/session.js');
            const { flush, onCareerChange } = await import('./src/career/career.js');
            setControls({ touch: { preset: 'arcade' } });
            flush();
            const stored = localStorage.getItem('vibepilot_career');
            // a thumb goes down on the stick and stays down through everything that follows
            const stick = document.querySelector('#touch-controls .tc-left'), r = stick.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            const touch = (type, tx, ty) => { const t = new Touch({ identifier: 7, target: stick, clientX: tx, clientY: ty }); stick.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [t], touches: [t], targetTouches: [t] })); };
            touch('touchstart', x, y); touch('touchmove', x + 30, y - 30);
            updateTouchAxes();
            const held = { ...touchAxes };
            setPaused(true);
            window.__careerEvents = 0;
            onCareerChange(() => { window.__careerEvents++; });
            const buttons = [...document.querySelectorAll('#paused [data-action="touch-preset"]')];
            return {
                stored, held, saved: controls().touch.preset, values: buttons.map(b => b.dataset.value), labels: buttons.map(b => b.textContent),
                pressed: buttons.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.value),
                visible: buttons.every(b => b.offsetParent !== null && b.getBoundingClientRect().width > 0),
            };
        });
        const read = () => page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const { touchAxes, updateTouchAxes } = await import('./src/ui/touch.js');
            const events = window.__careerEvents; // read before anything below can cause one
            updateTouchAxes();
            return {
                events, axes: { ...touchAxes }, saved: controls().touch.preset, overlay: document.getElementById('touch-controls').dataset.preset, perm: [...window.__perm],
                pressed: [...document.querySelectorAll('#paused [data-action="touch-preset"][aria-pressed="true"]')].map(b => b.dataset.value),
            };
        });
        const tapPreset = async value => { await page.locator(`#paused [data-action="touch-preset"][data-value="${value}"]`).tap(); await wait(200); };

        await tapPreset('arcade'); // the preset in use
        const same = await read();
        const sameStored = await page.evaluate(async () => { (await import('./src/career/career.js')).flush(); return localStorage.getItem('vibepilot_career'); });
        await tapPreset('pro');    // the thumb is still on the stick
        const pro = await read();
        await tapPreset('hybrid'); // needs tilt
        const hybrid = await read();

        const rest = a => a.pitch === 0 && a.roll === 0 && a.yaw === 0 && a.throttleUp === 0 && a.throttleDown === 0;
        const pass = before.visible && before.values.join() === 'arcade,tilt,pro,hybrid' && before.labels.join() === 'Stick,Tilt,Wheels,Hybrid'
            && before.pressed.join() === 'arcade' && before.saved === 'arcade' && before.held.pitch < 0 && before.held.roll > 0
            && same.events === 0 && sameStored === before.stored && same.saved === 'arcade' && same.pressed.join() === 'arcade'
            && same.axes.pitch === before.held.pitch && same.axes.roll === before.held.roll && same.perm.length === 0
            && pro.saved === 'pro' && pro.overlay === 'pro' && rest(pro.axes) && pro.pressed.join() === 'pro' && pro.perm.length === 0
            && hybrid.perm.length === 1 && hybrid.perm[0] === true && hybrid.saved === 'hybrid' && hybrid.overlay === 'hybrid' && hybrid.pressed.join() === 'hybrid';
        return { before: { ...before, stored: before.stored?.length }, same, storedUnchanged: sameStored === before.stored, pro, hybrid, pass };
    }, { query: '?autostart&invulnerable', context: PHONE, init: () => { window.__perm = []; window.DeviceMotionEvent.requestPermission = () => { window.__perm.push(navigator.userActivation.isActive); return Promise.resolve('granted'); }; } }),
    // MOB-03: motion access is asked for only from a tap that needs tilt, never on load or when a preset is merely
    // stored. Refused: the Arcade stick flies with one message and the saved preset stays Tilt; LEVEL stays on
    // screen, and a later allowed tap on it turns tilt on.
    phoneMotion: Object.assign(async page => {
        await worldReady(page);
        await page.waitForSelector('#preset-chooser', { timeout: 10000 });
        const loaded = await page.evaluate(() => ({ asked: window.__perm.length }));
        await page.keyboard.press('Escape'); // no pick: the chooser closes and keeps the Arcade stick
        await wait(200);
        const read = () => page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const { motionPermission } = await import('./src/ui/motion.js');
            const { state } = await import('./src/state.js');
            const root = document.getElementById('touch-controls'), level = root.querySelector('.tc-level');
            return {
                perm: [...window.__perm], saved: controls().touch.preset, overlay: root.dataset.preset, permission: motionPermission(), wanted: root.hasAttribute('data-tilt-wanted'),
                level: getComputedStyle(level).display !== 'none' && level.getBoundingClientRect().width > 0, chooser: !!document.getElementById('preset-chooser'),
                awaiting: state.awaitingStart, refusals: window.__notes.filter(t => t.includes('motion access')).length, notes: [...window.__notes],
            };
        });
        const closed = await read();
        await page.evaluate(async () => { (await import('./src/controls/controls.js')).setControls({ touch: { preset: 'tilt' } }); });
        await wait(200);
        const stored = await read();   // a stored preset alone asks nothing
        await startFlight(page, 'tap');
        await wait(300);
        const refused = await read();  // the Start tap asked, and was refused
        await page.evaluate(() => { window.__permAnswer = 'granted'; });
        await page.locator('#touch-controls .tc-level').tap();
        await wait(300);
        const allowed = await read();  // LEVEL asked again, and was allowed

        const pass = loaded.asked === 0
            && !closed.chooser && closed.saved === 'arcade' && closed.perm.length === 0
            && stored.perm.length === 0 && stored.saved === 'tilt' && stored.overlay === 'arcade' && stored.wanted && stored.level && stored.permission === 'unknown'
            && refused.perm.length === 1 && refused.perm[0] === true && !refused.awaiting && refused.permission === 'denied'
            && refused.overlay === 'arcade' && refused.saved === 'tilt' && refused.refusals === 1 && refused.wanted && refused.level
            && allowed.perm.length === 2 && allowed.perm.every(active => active === true) && allowed.permission === 'granted'
            && allowed.overlay === 'tilt' && allowed.saved === 'tilt' && allowed.refusals === 1 && !allowed.wanted && allowed.level;
        return { loaded, closed, stored, refused, allowed, pass };
    }, {
        query: '?invulnerable', context: PHONE,
        init: () => {
            window.__perm = []; window.__permAnswer = 'denied'; window.__notes = [];
            window.DeviceMotionEvent.requestPermission = () => { window.__perm.push(navigator.userActivation.isActive); return Promise.resolve(window.__permAnswer); };
            // every notification the page shows (ui/notifications.js .kill-notif), kept after it has gone
            new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('kill-notif')) window.__notes.push(n.textContent); }).observe(document, { childList: true, subtree: true });
        },
    }),
    // IN-03: Start from a gamepad (no user activation) with a saved Tilt preset asks nothing and says nothing was refused:
    // iOS rejects a motion request made outside a tap, which would read as "denied". The Arcade stick flies, the
    // "Tap Start or LEVEL" notice stands, and the tap on LEVEL that follows asks and is allowed. Here the page's own timer
    // calls what the pad's Start press calls (menuStart), once the activation of the probe's own calls has run out
    // (a transient activation lasts 5 s); the stand-in for requestPermission answers like iOS: allowed inside a tap only.
    padStartTilt: Object.assign(async page => {
        await worldReady(page);
        await page.waitForSelector('#preset-chooser', { timeout: 10000 });
        await page.keyboard.press('Escape'); // no pick: the chooser closes
        await wait(200);
        await page.evaluate(async () => { (await import('./src/controls/controls.js')).setControls({ touch: { preset: 'tilt' } }); });
        await wait(200);
        await page.evaluate(async () => {
            const { menuStart } = await import('./src/game/session.js');
            setTimeout(() => { window.__activeAtStart = navigator.userActivation.isActive; menuStart(); window.__started = true; }, 6000);
        });
        await page.waitForFunction(() => window.__started === true, null, { timeout: 15000 });
        await wait(300);
        const read = () => page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js'), { motionPermission } = await import('./src/ui/motion.js'), { state } = await import('./src/state.js');
            const root = document.getElementById('touch-controls'), level = root.querySelector('.tc-level');
            return {
                perm: [...window.__perm], activeAtStart: window.__activeAtStart, saved: controls().touch.preset, overlay: root.dataset.preset, permission: motionPermission(),
                awaiting: state.awaitingStart, refusals: window.__notes.filter(t => t.includes('motion access')).length, tapNotice: window.__notes.filter(t => t.includes('Tap Start or LEVEL')).length,
                level: getComputedStyle(level).display !== 'none' && level.getBoundingClientRect().width > 0,
            };
        });
        const padStart = await read();
        await page.locator('#touch-controls .tc-level').tap();
        await wait(300);
        const tapped = await read();
        const pass = padStart.activeAtStart === false && !padStart.awaiting && padStart.perm.length === 0 && padStart.permission === 'unknown' && padStart.refusals === 0
            && padStart.tapNotice === 1 && padStart.overlay === 'arcade' && padStart.saved === 'tilt' && padStart.level
            && tapped.perm.length === 1 && tapped.perm[0] === true && tapped.permission === 'granted' && tapped.overlay === 'tilt' && tapped.refusals === 0;
        return { padStart, tapped, pass };
    }, {
        query: '?invulnerable', context: PHONE,
        init: () => {
            window.__perm = []; window.__notes = [];
            window.DeviceMotionEvent.requestPermission = () => { const active = navigator.userActivation.isActive; window.__perm.push(active); return Promise.resolve(active ? 'granted' : 'denied'); };
            new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('kill-notif')) window.__notes.push(n.textContent); }).observe(document, { childList: true, subtree: true });
        },
    }),
    // MOB-03: the page asks for the whole screen (viewport-fit=cover) and every HUD edge element, touch control and
    // menu keeps clear of the notch and the home indicator — checked with emulated insets, and unchanged where
    // there are none. A touch that starts within 24 px (plus the inset) of the left or right edge is cancelled while
    // flying, exactly 24 px is not, and menus are never guarded. Held upright (or square), a touch device shows the
    // rotate prompt above every menu.
    phoneHardening: Object.assign(async page => {
        await worldReady(page);
        await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('fullHud', true); }); // every panel there is
        const SAFE = ['.menu-screen', '#player-stats', '#minimap-container', '#objective', '.tc-system', '.tc-wheel', '.tc-weapons'];
        const page0 = await page.evaluate(async selectors => {
            const css = await (await fetch('style.css')).text();
            const rule = sel => new RegExp(`${sel.replace(/[.#]/g, '\\$&')}[^{}]*\\{[^}]*safe-area-inset`).test(css);
            return {
                viewport: document.querySelector('meta[name="viewport"]').content, oldPrompt: document.querySelectorAll('.tc-rotate').length,
                noRule: selectors.filter(sel => !rule(sel)),
            };
        }, SAFE);
        /** Where the HUD and the controls sit, as px from each screen edge. */
        const layout = () => page.evaluate(async () => {
            window.dispatchEvent(new Event('resize')); // as a turned phone does: the edge guard reads the insets again
            const { _phoneGuardState } = await import('./src/ui/phoneGuard.js');
            const box = sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(innerWidth - r.right), bottom: Math.round(innerHeight - r.bottom) }; };
            const HUD = ['#player-stats', '#minimap-container', '#objective', '#rival-panel', '#motion-indicator', '.tc-system', '.tc-left', '.tc-boost', '.tc-weapons', '.tc-gun'];
            return { guardInset: _phoneGuardState().inset, boxes: Object.fromEntries(HUD.map(sel => [sel, box(sel)])) };
        });
        /** A touch that starts at clientX on the page: was its default action cancelled? */
        const cancelled = xs => page.evaluate(list => list.map(x => {
            const t = new Touch({ identifier: 3, target: document.body, clientX: x, clientY: 200 });
            const e = new TouchEvent('touchstart', { bubbles: true, cancelable: true, changedTouches: [t], touches: [t], targetTouches: [t] });
            document.body.dispatchEvent(e);
            return e.defaultPrevented;
        }), xs);
        const W = 844;

        const plain = await layout();
        const edges = await cancelled([5, 23, 24, 200, W - 24, W - 23, W - 5]);
        const notTouch = await page.evaluate(() => { document.body.classList.remove('touch'); }).then(() => cancelled([5])).finally(() => page.evaluate(() => { document.body.classList.add('touch'); }));

        // a phone with a notch on the left, a wider one on the right, and a home indicator
        const insets = { top: 11, left: 47, bottom: 21, right: 59 };
        const cdp = await page.context().newCDPSession(page);
        const emulated = await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets }).then(() => true, () => false);
        await wait(200);
        const notched = emulated ? await layout() : null;
        const notchedEdges = emulated ? await cancelled([insets.left + 23, insets.left + 24, W - insets.right - 24, W - insets.right - 23]) : null;
        const menuPadding = await page.evaluate(async () => {
            const { setPaused, openSettings } = await import('./src/game/session.js');
            setPaused(true); openSettings();
            const s = getComputedStyle(document.getElementById('settings-dialog'));
            return [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat);
        });
        const inMenu = await cancelled([5, W - 5]); // paused, Settings open: nothing is guarded
        if (emulated) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });

        const prompt = () => page.evaluate(() => {
            const el = document.getElementById('rotate-prompt'), s = getComputedStyle(el), r = el.getBoundingClientRect();
            const z = sel => Number(getComputedStyle(document.querySelector(sel)).zIndex);
            return {
                shown: s.display !== 'none', text: el.textContent, z: Number(s.zIndex), settingsZ: z('#settings-dialog'), pausedOpen: !document.getElementById('settings-dialog').hidden,
                clicksThrough: s.pointerEvents === 'none', onScreen: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
                oneLine: r.height < 2 * parseFloat(s.fontSize) + 22, // 10px padding and a 1px border above and below the text
            };
        });
        const sideways = await prompt();
        await page.setViewportSize({ width: 390, height: 844 }); await wait(200);
        const upright = await prompt();   // over the open Settings dialog
        await page.setViewportSize({ width: 600, height: 600 }); await wait(200);
        const square = await prompt();
        await page.setViewportSize({ width: 844, height: 390 }); await wait(200);
        const turnedBack = await prompt();

        const at = (l, sel) => l.boxes[sel];
        // without insets: 20 px from the corners for the thumbs' controls (controls/touchLayouts.js), 4 to 10 for the rest
        const unchanged = at(plain, '#player-stats').left === 10 && at(plain, '#player-stats').top === 10 && at(plain, '#minimap-container').left === 8 && at(plain, '#minimap-container').top === 44
            && at(plain, '#objective').top === 4 && at(plain, '#rival-panel').top === 60 && at(plain, '#rival-panel').right === 10
            && at(plain, '.tc-system').top === 8 && at(plain, '.tc-system').right === 10 && at(plain, '.tc-left').left === 20 && at(plain, '.tc-left').bottom === 20
            && at(plain, '.tc-boost').bottom === 22 && at(plain, '.tc-gun').bottom === 22 && at(plain, '.tc-weapons').bottom === 20 && at(plain, '.tc-weapons').right === 20
            && at(plain, '#motion-indicator').bottom === 22 && plain.guardInset.left === 0 && plain.guardInset.right === 0;
        // with insets nothing reaches into the notch or the home indicator
        const outside = notched ? Object.entries(notched.boxes).filter(([, b]) => b.left < insets.left || b.right < insets.right || b.top < insets.top || b.bottom < insets.bottom).map(([sel]) => sel) : [];
        const clear = !emulated || (outside.length === 0 && notched.guardInset.left === insets.left && notched.guardInset.right === insets.right
            && notchedEdges.join() === 'true,false,false,true'
            && menuPadding.join() === [20, insets.right, insets.bottom, insets.left].join());
        const pass = page0.viewport.includes('viewport-fit=cover') && page0.oldPrompt === 0 && page0.noRule.length === 0
            && unchanged && edges.join() === 'true,true,false,false,false,true,true' && notTouch.join() === 'false'
            && clear && inMenu.join() === 'false,false'
            && !sideways.shown && upright.shown && upright.pausedOpen && upright.z > upright.settingsZ && upright.z > 9999 && upright.clicksThrough && upright.onScreen && upright.oneLine
            && upright.text === 'Turn your phone sideways ⟲' && square.shown && !turnedBack.shown;
        return { page0, unchanged, plain, edges, notTouch, emulated, outside, notched, notchedEdges, menuPadding, inMenu, sideways, upright, square, turnedBack, pass };
    }, { query: '?autostart&invulnerable', context: PHONE }),
    // MOB-03 (Low Power Mode): at 30 fps the game runs at its normal speed — simulated seconds match the frame time
    // the loop was given (a frame counts at most 0.1 s) within 2 % — and a touch device says once why it looks
    // choppy. The notice needs a median frame interval of 30 ms or more over 5 s of flight (29.9 ms does not do it),
    // comes at most once per page, fits the screen, and never shows on a desktop.
    lowPower: Object.assign(async page => {
        await worldReady(page);
        const gameUrl = page.url();
        /** Another page of the game, in a context of its own, with the same init script. */
        const open = async (context, query) => {
            const ctx = await page.context().browser().newContext(context), other = await ctx.newPage(), errors = [];
            other.on('pageerror', e => errors.push(e.message));
            await other.addInitScript(LOW_POWER_INIT);
            await other.goto(new URL(`/index.html${query}`, gameUrl).href, { waitUntil: 'load' });
            await worldReady(other);
            return { other, ctx, errors };
        };
        /**
         * Fly on for `seconds`: simulated seconds against the frame time given to the loop, and the notices so far.
         * `awaitNotice`: keep flying (45 s at most) until the notice is up — software-rendered frames can take longer
         * than the 0.25 s the watcher accepts as a frame, and then 5 s of frame time need more than 5 s on the clock.
         */
        const fly = (p, seconds, awaitNotice = false) => p.evaluate(async ({ seconds, awaitNotice }) => {
            const { state } = await import('./src/state.js');
            const { onHook } = await import('./src/game/hooks.js');
            const { _phoneGuardState } = await import('./src/ui/phoneGuard.js');
            const run = await new Promise(resolve => {
                let e0 = null, t0 = 0, given = 0, done = false;
                const intervals = [];
                onHook('frame', rawDelta => { // registered after the game's own frame hooks: they have seen this frame
                    if (done) return;
                    if (e0 === null) { e0 = state._gameElapsed; t0 = performance.now(); return; }
                    given += Math.min(rawDelta, 0.1);
                    intervals.push(rawDelta * 1000);
                    const elapsed = performance.now() - t0;
                    if (elapsed < seconds * 1000 || (awaitNotice && elapsed < 45000 && !window.__notes.some(n => n.text.includes('Low frame rate')))) return;
                    done = true;
                    intervals.sort((a, b) => a - b);
                    resolve({ simulated: (state._gameElapsed - e0) / 60, given, frames: intervals.length, medianMs: intervals[intervals.length >> 1] });
                });
            });
            const notices = window.__notes.filter(n => n.text.includes('Low frame rate'));
            return { ...run, notices: notices.length, text: notices[0]?.text ?? null, left: notices[0]?.left ?? null, guard: _phoneGuardState(), flying: !state.isPaused && !state.isGameOver && !state.awaitingStart };
        }, { seconds, awaitNotice });

        const verdicts = await page.evaluate(async cases => {
            const { lowPowerVerdict } = await import('./src/ui/phoneGuard.js');
            return typeof lowPowerVerdict === 'function' ? cases.map(c => lowPowerVerdict(c)) : null;
        }, [[30, 30, 31, 33, 34], [29.9, 29.9, 29.9, 16, 40], [], [30], [29.9], [29, 31], [16, 16, 40, 40]]);
        const first = await fly(page, 6, true); // a phone at 30 fps: the notice
        const second = await fly(page, 6);      // and no second one
        await page.goto('about:blank');         // this page is done: leave the processor to the next ones

        const desk = await open({ viewport: { width: 1440, height: 900 } }, '?autostart&invulnerable&seed=4242');
        const desktop = await fly(desk.other, 6); // the same 30 fps without a touch screen: nothing is watched
        await desk.ctx.close();

        // The 5 s window and its limit, frame by frame: a phone at the start menu, fed frame times by hand
        const menu = await open(PHONE, '?invulnerable&seed=4242');
        const windows = await menu.other.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const G = await import('./src/ui/phoneGuard.js');
            if (typeof G._lowPowerFrame !== 'function') return null;
            const shown = () => [...document.querySelectorAll('.kill-notif')].filter(n => n.textContent.includes('Low frame rate')).length;
            const feed = (ms, frames) => { for (let i = 0; i < frames; i++) G._lowPowerFrame(ms / 1000); return { shown: shown(), noticed: G._phoneGuardState().lowPowerNoticed, median: G._phoneGuardState().median }; };
            const atMenu = feed(40, 200);              // not flying: nothing is measured
            state.awaitingStart = false;               // flying, as far as the watcher can tell (no real frame runs in between)
            try {
                const smooth = feed(1000 / 60, 330);   // 5.5 s at 60 fps
                const justUnder = feed(29.9, 180);     // 5.4 s at 29.9 ms a frame
                const stalls = feed(300, 30);          // a tab switch or a stall is not a frame rate
                const low = feed(30, 170);             // 5.1 s at exactly 30 ms
                const later = feed(40, 300);           // 12 s more, slower still
                return { atMenu, smooth, justUnder, stalls, low, later };
            } finally {
                state.awaitingStart = true;
            }
        });
        await menu.ctx.close();

        const sameSpeed = run => run.flying && run.given > 1 && Math.abs(run.simulated - run.given) <= 0.02 * run.given;
        const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 1e-6;
        const pass = verdicts?.join() === 'true,false,false,true,false,true,false'
            && first.notices === 1 && first.guard.lowPowerNoticed === true && first.guard.median >= 30 && first.medianMs >= 30 && first.left >= 0 && sameSpeed(first)
            && second.notices === 1 && sameSpeed(second)
            && desktop.notices === 0 && desktop.guard.lowPowerNoticed === false && desktop.guard.median === null && desktop.medianMs >= 30 && sameSpeed(desktop)
            && !!windows && windows.atMenu.shown === 0 && windows.atMenu.median === null
            && windows.smooth.shown === 0 && !windows.smooth.noticed && near(windows.smooth.median, 1000 / 60)
            && windows.justUnder.shown === 0 && !windows.justUnder.noticed && near(windows.justUnder.median, 29.9)
            && windows.stalls.shown === 0 && !windows.stalls.noticed
            && windows.low.shown === 1 && windows.low.noticed && near(windows.low.median, 30)
            && windows.later.shown === 1
            && desk.errors.length === 0 && menu.errors.length === 0;
        return { verdicts, first, second, desktop, windows, otherPageErrors: [...desk.errors, ...menu.errors], pass };
    }, { query: '?autostart&invulnerable&seed=4242', context: PHONE, init: LOW_POWER_INIT }),
    // PAD-01 (D-05, D-09): a Steam Deck's built-in controls (Steam Input's virtual pad, vendor 28de) fly the Arcade
    // layout with the sticks changed places — left stick yaw + throttle (A D, W S), right stick pitch + roll (the arrows), RT guns, LT missiles, LB flares, RB bombs, bottom
    // napalm, left laser, top and View night / day, right nothing, Start pause.
    padDeck: Object.assign(async page => {
        await worldReady(page);
        const direct = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { _gpAxes, _activePad, pollGamepad } = await import('./src/input.js');
            const { padFamily, isSteamDeck } = await import('./src/controls/padFamily.js');
            const { settings } = await import('./src/core/settings.js');
            const { aimingLaser } = await import('./src/player/plane.js');
            const family = padFamily(window.__pads[0].id);
            const deck = isSteamDeck({ family, ua: navigator.userAgent, screenW: screen.width, screenH: screen.height });
            // Everything below is synchronous: no animation frame polls the pad in between
            pollGamepad();
            const rest = { ..._gpAxes }, active = { ..._activePad(), id: undefined };
            const stick = (axis, value) => { window.__stick(axis, value); pollGamepad(); const got = { ..._gpAxes }; window.__stick(axis, 0); pollGamepad(); return got; };
            const read = () => ({ missile: state.missileAmmo, flare: state.flareAmmo, bomb: state.bombAmmo, napalm: state.napalmAmmo, laser: aimingLaser.visible, time: settings.timeOfDay });
            /** One press and release of a button: what changed (ammo as a difference, the rest as flipped or not). */
            const tap = button => {
                const a = read();
                window.__press(button); pollGamepad(); pollGamepad(); // held for a second frame: still one press
                window.__press(button, false); pollGamepad();
                const b = read();
                return [b.missile - a.missile, b.flare - a.flare, b.bomb - a.bomb, b.napalm - a.napalm, a.laser !== b.laser ? 1 : 0, a.time !== b.time ? 1 : 0].join();
            };
            const lsDown = stick(1, 1), lsRight = stick(0, 1), rsRight = stick(2, 1), rsUp = stick(3, -1), rsDown = stick(3, 1);
            window.__press(7, 1); pollGamepad(); const rt = _gpAxes.shoot;
            window.__press(7, 0.05); pollGamepad(); const rtLight = _gpAxes.shoot;
            window.__press(7, false); pollGamepad(); const rtOff = _gpAxes.shoot;
            const taps = { lt: tap(6), lb: tap(4), rb: tap(5), bottom: tap(0), left: tap(2), top: tap(3), view: tap(8), right: tap(1) };
            return { family, deck, active, rest, lsDown, lsRight, rsRight, rsUp, rsDown, rt, rtLight, rtOff, taps, paused: state.isPaused };
        });
        // Through the real frame loop: the stick pitches the plane, Start pauses
        await page.evaluate(() => window.__stick(3, 1));
        const stickSeen = await seenByFrames(page, state => state.pitchRate > 0);
        const flown = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { _gpAxes } = await import('./src/input.js');
            const got = { pitch: _gpAxes.pitch, pitchRate: state.pitchRate };
            window.__stick(3, 0);
            return got;
        });
        await page.evaluate(() => window.__press(9));
        const startSeen = await seenByFrames(page, state => state.isPaused);
        const paused = await page.evaluate(async () => { window.__press(9, false); return (await import('./src/state.js')).state.isPaused; });
        const zero = a => a.pitch === 0 && a.roll === 0 && a.yaw === 0 && a.throttleUp === 0 && a.throttleDown === 0 && a.shoot === false;
        const t = direct.taps;
        const pass = direct.family === 'steam' && direct.deck === true
            && direct.active.index === 0 && direct.active.family === 'steam' && direct.active.layout === 'arcade'
            && zero(direct.rest)
            && direct.lsDown.throttleDown === 1 && direct.lsDown.pitch === 0 && direct.lsDown.roll === 0
            && direct.lsRight.yaw === -1 && direct.lsRight.roll === 0
            && direct.rsRight.roll === 1 && direct.rsRight.yaw === 0
            && direct.rsUp.pitch === -1 && direct.rsUp.throttleUp === 0 && direct.rsDown.pitch === 1 && direct.rsDown.throttleDown === 0
            && direct.rt === true && direct.rtLight === false && direct.rtOff === false
            && t.lt === '-1,0,0,0,0,0' && t.lb === '0,-1,0,0,0,0' && t.rb === '0,0,-1,0,0,0' && t.bottom === '0,0,0,-1,0,0'
            && t.left === '0,0,0,0,1,0' && t.top === '0,0,0,0,0,1' && t.view === '0,0,0,0,0,1' && t.right === '0,0,0,0,0,0'
            && direct.paused === false && stickSeen && flown.pitch === 1 && flown.pitchRate > 0 && startSeen && paused === true;
        return { direct, stickSeen, flown, startSeen, paused, pass };
    }, { query: '?autostart&invulnerable', context: DECK, init: PAD_INIT, initArg: [PAD_IDS.deck] }),
    // PAD-02: a Switch Pro Controller and a Joy-Con pair ("Joy-Con L+R") fly the Arcade layout by position (bottom
    // button = napalm, whatever letter is printed on it); one Joy-Con held sideways flies the compact layout — its
    // stick steers, yaw follows the roll, bottom button held = full throttle, SR (5) guns, SL (4) missiles.
    padSwitch: Object.assign(async page => {
        await worldReady(page);
        const got = await page.evaluate(async ids => {
            const { state } = await import('./src/state.js');
            const { _gpAxes, _activePad, pollGamepad } = await import('./src/input.js');
            const pad = window.__pads[0];
            const ammo = () => [state.missileAmmo, state.flareAmmo, state.bombAmmo, state.napalmAmmo];
            // Everything below is synchronous: no animation frame polls the pad in between
            const tap = button => { const a = ammo(); window.__press(button); pollGamepad(); window.__press(button, false); pollGamepad(); return ammo().map((v, i) => v - a[i]).join(); };
            const stick = (axis, value) => { window.__stick(axis, value); pollGamepad(); const out = { ..._gpAxes }; window.__stick(axis, 0); pollGamepad(); return out; };
            const hold = button => { window.__press(button); pollGamepad(); const out = { ..._gpAxes }; window.__press(button, false); pollGamepad(); return out; };
            const rearm = () => Object.assign(state, { missileAmmo: state.missileMaxAmmo, flareAmmo: state.flareMaxAmmo, bombAmmo: state.bombMaxAmmo, napalmAmmo: state.napalmMaxAmmo, bombCooldown: 0 });
            const full = id => {
                pad.id = id; pollGamepad(); rearm();
                return { family: _activePad().family, layout: _activePad().layout, lsDown: stick(1, 1), rsRight: stick(2, 1), rt: hold(7).shoot, bottom: tap(0), right: tap(1), lt: tap(6) };
            };
            const pro = full(ids.switchPro), pair = full(ids.joyConPair);
            pad.id = ids.joyConR; pollGamepad(); rearm();
            const single = {
                family: _activePad().family, layout: _activePad().layout,
                right: stick(0, 1), down: stick(1, 1), otherStick: stick(2, 1),
                sr: hold(5).shoot, rt: hold(7).shoot, boost: hold(0).throttleUp, sl: tap(4), bottom: tap(0), b1: tap(1), b2: tap(2), b3: tap(3),
            };
            window.__press(8); pollGamepad(); window.__press(8, false); pollGamepad();
            single.minusPauses = state.isPaused;
            window.__press(9); pollGamepad(); window.__press(9, false); pollGamepad();
            single.plusResumes = !state.isPaused;
            return { pro, pair, single };
        }, PAD_IDS);
        const arcade = f => f.family === 'switch' && f.layout === 'arcade' && f.lsDown.pitch === 1 && f.lsDown.roll === 0 && f.rsRight.yaw === -1 && f.rt === true
            && f.bottom === '0,0,0,-1' && f.right === '0,0,0,0' && f.lt === '-1,0,0,0';
        const s = got.single;
        const pass = arcade(got.pro) && arcade(got.pair)
            && s.family === 'switch' && s.layout === 'joycon'
            && s.right.roll === 1 && Math.abs(s.right.yaw + 0.2) < 1e-9 && s.down.pitch === 1 && s.otherStick.roll === 0 && s.otherStick.yaw === 0
            && s.sr === true && s.rt === false && s.boost === 1
            && s.sl === '-1,0,0,0' && s.bottom === '0,0,0,0' && s.b1 === '0,0,-1,0' && s.b2 === '0,-1,0,0' && s.b3 === '0,0,0,-1'
            && s.minusPauses === true && s.plusResumes === true;
        return { ...got, pass };
    }, { query: '?autostart&invulnerable', init: PAD_INIT, initArg: [PAD_IDS.switchPro] }),
    // The pad in use is the one whose inputs changed last, never "slot 0": an idle pad in slot 0 does not block the
    // pad in slot 1; an unplugged pad hands over at once; no pad, or a browser that refuses the call, is no input.
    padActive: Object.assign(async page => {
        await worldReady(page);
        const got = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { _gpAxes, _activePad, pollGamepad } = await import('./src/input.js');
            const now = () => { pollGamepad(); const a = _activePad(); return { index: a?.index ?? null, family: a?.family ?? null, pitch: _gpAxes.pitch, roll: _gpAxes.roll, shoot: _gpAxes.shoot }; };
            // Everything below is synchronous: no animation frame polls the pads in between
            const idle = now();                                   // nothing touched yet: the first pad
            const napalm = state.napalmAmmo;
            window.__press(0, true, 1);
            const second = now();                                 // slot 1 pressed a button
            const pressCounts = napalm - state.napalmAmmo;        // the press that took over is a press: napalm away
            window.__press(0, false, 1); pollGamepad();
            window.__stick(1, 1, 1);
            const secondFlies = now();                            // … and its stick flies the plane
            const secondStays = now();                            // slot 0 at rest does not take it back
            window.__stick(0, 1, 0);
            const first = now();                                  // slot 0 moved: it is the pad again (slot 1's stick is ignored)
            window.__stick(0, 0, 0); window.__stick(1, 0, 1); pollGamepad();
            window.__press(7, true, 1);
            const back = now();
            const gone = window.__pads[1];
            window.__pads[1] = null;
            window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: gone }));
            const unplugged = now();                              // slot 0 takes over, the held trigger is gone with the pad
            window.__pads[0] = null;
            const none = now();
            const realPads = navigator.getGamepads;
            navigator.getGamepads = () => { throw new Error('refused'); };
            const refused = now();
            navigator.getGamepads = undefined;
            const noApi = now();
            navigator.getGamepads = realPads;
            return { idle, second, pressCounts, secondFlies, secondStays, first, back, unplugged, none, refused, noApi };
        });
        await wait(400); // real frames with no pad left: nothing throws (the runner fails a probe on any page error)
        const empty = a => a.index === null && a.pitch === 0 && a.roll === 0 && a.shoot === false;
        const pass = got.idle.index === 0 && got.idle.family === 'xbox'
            && got.second.index === 1 && got.second.family === 'switch' && got.pressCounts === 1
            && got.secondFlies.index === 1 && got.secondFlies.pitch === 1 && got.secondStays.index === 1
            && got.first.index === 0 && got.first.roll === 1 && got.first.pitch === 0
            && got.back.index === 1 && got.back.shoot === true
            && got.unplugged.index === 0 && got.unplugged.shoot === false
            && empty(got.none) && empty(got.refused) && empty(got.noApi);
        return { ...got, pass };
    }, { query: '?autostart&invulnerable', init: PAD_INIT, initArg: [PAD_IDS.xinput, PAD_IDS.switchPro] }),
    // PAD-04 (D-06): Settings → Controls → Gamepad tunes the controller type in use — layout, swap sticks, invert
    // pitch / yaw, sensitivity, dead zone. A change flies on the next poll, is stored per type in the career, and
    // leaves the other types alone. The pad's name is shown as text and never stored (T-06-10, T-06-11).
    padTuning: Object.assign(async page => {
        await worldReady(page);
        await page.keyboard.press('Escape'); // pause
        await page.click('#paused [data-action="settings"]');
        const field = name => `#settings-pad [data-control="pad.${name}"]`;
        /** The pad section as shown, and the axes the pad gives for `axes` right now (one synchronous poll). */
        const look = (axes = [0, 0, 0, 0]) => page.evaluate(async axes => {
            const { _gpAxes, _activePad, pollGamepad } = await import('./src/input.js');
            const { controls } = await import('./src/controls/controls.js');
            const pad = window.__pads[0], box = document.getElementById('settings-pad');
            if (pad) pad.axes = [...axes];
            pollGamepad();
            const out = { ..._gpAxes }; delete out.push; // (push is the same stick, for vehicles: no setting turns it round)
            if (pad) pad.axes = [0, 0, 0, 0];
            pollGamepad();
            const q = sel => box.querySelector(sel);
            const shown = name => { const el = q(`[data-control="pad.${name}"]`); return !el ? null : el.type === 'checkbox' ? el.checked : el.value; };
            return {
                axes: out, active: _activePad()?.family ?? null, open: document.getElementById('settings-controls').open,
                legend: q('legend')?.textContent ?? null, name: q('[data-pad-name]')?.textContent ?? null, type: q('[data-pad-type]')?.textContent ?? null,
                familyRow: !!q('[data-control="pad.family"]') && q('[data-control="pad.family"]').offsetParent !== null,
                fields: { family: shown('family'), layout: shown('layout'), swapSticks: shown('swapSticks'), invertPitch: shown('invertPitch'), invertYaw: shown('invertYaw'), sensitivity: shown('sensitivity'), deadzone: shown('deadzone') },
                note: box.textContent.includes('A single Joy-Con uses its own compact layout.'),
                perButton: box.querySelectorAll('button').length, // two slots for each of the 16 actions, and the reset
                tune: JSON.parse(JSON.stringify(controls().pad)),
            };
        }, axes);
        const set = (name, value) => page.evaluate(([sel, value]) => {
            const el = document.querySelector(sel);
            if (!el) return;
            if (el.type === 'checkbox') { if (el.checked !== value) el.click(); return; }
            el.value = String(value);
            el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        }, [field(name), value]);

        const start = await look([0, 1, 0, 0]);            // left stick down
        const startRoll = await look([0.25, 0, 0, 0]);
        await set('invertPitch', true);
        const inverted = await look([0, 1, 0, 0]);
        await set('sensitivity', 0.5);
        const halved = await look([1, 0, 0, 0]);
        await set('deadzone', 0.3);
        const wideDead = await look([0.25, 0, 0, 0]);
        await set('swapSticks', true);
        const swapped = await look([0, 0, 0, 1]);          // right stick down now pitches (inverted, at half sensitivity)
        const swappedLeft = await look([0, 1, 0, 0]);      // … and the left stick has the throttle
        // back to the default tuning, then Classic: today's numbers for the same stick positions
        await set('invertPitch', false); await set('sensitivity', 1); await set('deadzone', 0.15); await set('swapSticks', false);
        await set('layout', 'classic');
        const classic = await look([0.5, -0.6, 0.3, 0.8]);
        const classicSmall = await look([0.1, 0.1, 0.1, 0.1]);
        await set('sensitivity', 1.5); await set('invertYaw', true);
        const stored = await look([0.5, 0, 0, 0]);         // classic: yaw = −lx × 1.5, inverted
        const sameClick = await page.evaluate(async sel => {  // a value that is already stored writes nothing
            const { onCareerChange } = await import('./src/career/career.js');
            let events = 0;
            onCareerChange(() => { events++; });
            const el = document.querySelector(sel);
            if (!el) return null;
            el.value = '1.5'; el.dispatchEvent(new Event('input', { bubbles: true }));
            return events;
        }, field('sensitivity'));

        // the pad's name is device text: shown as text, cut to 60 characters, never markup
        const hostile = await page.evaluate(async () => {
            const { pollGamepad } = await import('./src/input.js');
            const box = document.getElementById('settings-pad'), was = window.__pads[0].id;
            window.__pads[0].id = '<img src=x onerror="window.__xss=1"><b>Pad</b> ' + 'x'.repeat(80) + ' (XInput STANDARD GAMEPAD)';
            pollGamepad();
            const name = box.querySelector('[data-pad-name]')?.textContent ?? '';
            const out = { name, made: box.querySelectorAll('img, b, script').length, xss: window.__xss ?? null };
            window.__pads[0].id = was; pollGamepad();
            return out;
        });
        // no pad: a "Controller type" select chooses whose tuning is shown
        await page.evaluate(async () => { window.__held = window.__pads[0]; window.__pads[0] = null; (await import('./src/input.js')).pollGamepad(); });
        const noPad = await look();
        await set('family', 'playstation');
        const otherType = await look();
        await set('swapSticks', true);
        const otherTuned = await look();
        await page.evaluate(async () => { window.__pads[0] = window.__held; (await import('./src/input.js')).pollGamepad(); });
        const padBack = await look();

        // out of Settings and the pause menu: Classic's A drops a bomb (Arcade's would be napalm)
        await page.click('#settings-dialog [data-action="close-settings"]');
        await page.keyboard.press('Escape');
        await wait(200);
        const bombs = await page.evaluate(async () => {
            const { state } = await import('./src/state.js');
            const { pollGamepad } = await import('./src/input.js');
            const a = [state.bombAmmo, state.napalmAmmo, state.isPaused];
            window.__press(0); pollGamepad(); window.__press(0, false); pollGamepad();
            return { paused: a[2], bomb: state.bombAmmo - a[0], napalm: state.napalmAmmo - a[1] };
        });

        await page.evaluate(async () => { (await import('./src/career/career.js')).flush(); });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await wait(600);
        const reloaded = await page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const { _activePad, pollGamepad } = await import('./src/input.js');
            pollGamepad();
            const everything = Object.keys(localStorage).map(k => localStorage.getItem(k)).join('\n');
            const record = JSON.parse(localStorage.getItem('vibepilot_career') ?? 'null');
            return {
                pad: JSON.parse(JSON.stringify(controls().pad)), layout: _activePad()?.layout ?? null, v: record?.v ?? null,
                padKeys: Object.keys(record?.controls?.pad ?? {}).join(), xboxKeys: Object.keys(record?.controls?.pad?.xbox ?? {}).join(),
                leaks: ['XInput', 'Vendor', 'Xbox 360', 'STANDARD GAMEPAD'].filter(s => everything.includes(s)),
            };
        });

        const DEF = { layout: 'arcade', swapSticks: false, invertPitch: false, invertYaw: false, sensitivity: 1, deadzone: 0.15, buttons: null };
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
        const XBOX = { ...DEF, layout: 'classic', invertYaw: true, sensitivity: 1.5 };
        const ui = start.open === true && start.legend === 'Gamepad' && start.active === 'xbox'
            && start.name === `Controller: ${PAD_IDS.xinput}` && start.type === 'Type: Xbox-style' && !start.familyRow && start.note && start.perButton === 35
            && same(start.fields, { family: 'xbox', layout: 'arcade', swapSticks: false, invertPitch: false, invertYaw: false, sensitivity: '1', deadzone: '0.15' });
        const tuning = start.axes.pitch === 1 && startRoll.axes.roll > 0
            && inverted.axes.pitch === -1 && inverted.fields.invertPitch === true
            && halved.axes.roll === 0.5 && halved.fields.sensitivity === '0.5'
            && wideDead.axes.roll === 0 && wideDead.fields.deadzone === '0.3'
            && swapped.axes.pitch === -0.5 && swapped.axes.throttleDown === 0 && swappedLeft.axes.pitch === 0 && swappedLeft.axes.throttleDown === 1
            && same(classic.axes, { pitch: 0.8, roll: 0.3, yaw: -0.5, throttleUp: 0.6, throttleDown: 0, shoot: false, nitro: false })
            && same(classicSmall.axes, { pitch: 0, roll: 0, yaw: 0, throttleUp: 0, throttleDown: 0, shoot: false, nitro: false })
            && stored.axes.yaw === 0.75 && same(stored.tune.xbox, XBOX) && sameClick === 0
            && ['playstation', 'switch', 'steam', 'generic'].every(f => same(stored.tune[f], DEF));
        const text = hostile.made === 0 && hostile.xss === null && hostile.name.startsWith('Controller: <img src=x') && hostile.name.length <= 'Controller: '.length + 60;
        const none = noPad.active === null && noPad.name === 'No controller detected — press a button on it' && noPad.familyRow && noPad.fields.family === 'xbox' && noPad.fields.layout === 'classic'
            && otherType.fields.family === 'playstation' && otherType.fields.layout === 'arcade' && otherType.fields.sensitivity === '1'
            && otherTuned.tune.playstation.swapSticks === true && same(otherTuned.tune.xbox, XBOX) && same(otherTuned.tune.switch, DEF)
            && padBack.active === 'xbox' && !padBack.familyRow && padBack.fields.layout === 'classic' && padBack.fields.swapSticks === false;
        const kept = bombs.paused === false && bombs.bomb === -1 && bombs.napalm === 0
            && same(reloaded.pad.xbox, XBOX) && reloaded.pad.playstation.swapSticks === true && same(reloaded.pad.switch, DEF) && reloaded.layout === 'classic'
            && reloaded.v === 1 && reloaded.padKeys === 'xbox,playstation,switch,steam,generic' && reloaded.xboxKeys === Object.keys(DEF).join() && reloaded.leaks.length === 0;
        return { ui, tuning, text, none, kept, start, inverted: inverted.axes, halved: halved.axes, wideDead: wideDead.axes, swapped: swapped.axes, classic: classic.axes, stored: stored.axes, sameClick, hostile, noPad: { name: noPad.name, fields: noPad.fields }, otherType: otherType.fields, bombs, reloaded, pass: ui && tuning && text && none && kept };
    }, { query: '?autostart&invulnerable', init: PAD_INIT, initArg: [PAD_IDS.xinput] }),
    // The pad's buttons can be given other actions, with the pad alone (Settings → Controls → Gamepad buttons): a slot takes
    // the next press, no menu sees it, the action that had the button gets the old one, and the names follow everywhere.
    padButtons: Object.assign(async page => {
        await worldReady(page);
        const poll = () => page.evaluate(async () => (await import('./src/input.js')).pollGamepad());
        const press = async (button, hold = 60) => { await page.evaluate(b => window.__press(b), button); await poll(); await wait(hold); await page.evaluate(b => window.__press(b, false), button); await poll(); await wait(60); };
        const look = () => page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js'), el = document.activeElement, slots = a => [...document.querySelectorAll(`[data-pad-action="${a}"]`)].map(b => b.textContent).join();
            return { own: controls().pad.steam.buttons, focus: `${el.dataset.padAction}.${el.dataset.padSlot}`, waiting: !!document.querySelector('.key-slot.capturing'), open: !document.getElementById('settings-dialog').hidden,
                bomb: slots('bomb'), missile: slots('missile'), mute: slots('mute'), fire: slots('fire'), said: document.querySelector('#settings-pad .key-msg').textContent, first: document.getElementById('settings-pad').nextElementSibling?.id };
        });
        const choose = (action, slot = 0) => page.focus(`[data-pad-action="${action}"][data-pad-slot="${slot}"]`);
        await press(9); await page.click('#paused [data-action="settings"]');
        const start = await look();
        await choose('fire'); await press(13); const down = await look(); await press(15); const right = await look(); await press(14); // the D-pad walks the slots
        await choose('bomb'); await press(0); const waiting = await look(); await wait(200);
        await press(6); const swapped = await look();            // bombs on L2; the missiles get R1
        await press(0); await wait(200); await press(1); const onBack = await look(); // B is taken as a button, it does not close Settings
        await press(0); await wait(200); await press(9); const cancelled = await look();
        await choose('mute'); await press(0); await wait(200); await press(10);
        await choose('missile'); await press(0); await wait(200); await press(5); const cleared = await look(); // the same button again
        await choose('laser'); await press(0); await wait(200); await page.keyboard.press('Escape'); await wait(300); const byKey = await look();
        await choose('missile'); await press(0); await wait(200); await press(12); const dpad = await look(); // a D-pad direction
        await page.click('#settings-dialog [data-action="close-settings"]'); await press(9); await wait(300);
        const flown = await page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js'), { pollGamepad } = await import('./src/input.js');
            const now = () => [state.bombAmmo, state.missileAmmo, settings.cameraView], tap = b => { const was = now(); window.__press(b); pollGamepad(); window.__press(b, false); pollGamepad(); const is = now(); return [is[0] - was[0], is[1] - was[1], is[2] === was[2]]; };
            const out = { paused: state.isPaused, b: tap(1), r1: tap(5), up: tap(12), down: tap(13), keys: [...document.querySelectorAll('#ammo-hud kbd')].map(k => k.textContent).join() };
            (await import('./src/career/career.js')).flush();
            return out;
        });
        await press(9); await page.click('#paused [data-action="settings"]'); await page.click('[data-pad-reset]');
        const reset = await look();
        const walk = start.own === null && start.first === 'settings-keys' && start.bomb === 'R1,—' && down.focus === 'nitro.0' && right.focus === 'nitro.1' && waiting.waiting;
        const change = swapped.bomb === 'L2,—' && swapped.missile === 'R1,—' && swapped.said === 'Missiles: now R1' && !swapped.waiting && onBack.open && onBack.bomb === 'B,—' && cancelled.open && !cancelled.waiting && cancelled.bomb === 'B,—'
            && cleared.mute === 'L3,—' && cleared.missile === '—,—' && byKey.open && !byKey.waiting && dpad.missile === 'D-pad ↑,—';
        const flies = !flown.paused && JSON.stringify([flown.b, flown.r1, flown.up, flown.down]) === '[[-1,0,true],[0,0,true],[0,-1,true],[0,0,false]]' && flown.keys.startsWith('R2,B,D-pad ↑,');
        return { pass: walk && change && flies && reset.own === null && reset.bomb === 'R1,—', walk, change, flies, start, down, right, swapped, onBack, cancelled, cleared, byKey, dpad, flown, reset };
    }, { query: '?autostart&invulnerable', init: PAD_INIT, initArg: [PAD_IDS.deck], context: DECK }),
    // D-09 / D-13: in flight the D-pad changes the view — up / down the camera distance (close · normal · far),
    // left / right the radar range (near · normal · far). Both are saved settings with a select in Settings and a
    // rebindable key (Z and O). In a menu the D-pad moves the focus and nothing changes a setting.
    padDpad: Object.assign(async page => {
        await worldReady(page);
        await wait(1500); // the chase camera has settled at the normal distance
        const read = () => page.evaluate(async () => {
            const { settings } = await import('./src/core/settings.js');
            const { camera } = await import('./src/core/scene.js');
            const { plane } = await import('./src/player/plane.js');
            const stored = JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}');
            return { camera: settings.cameraView, radar: settings.radarRange, dist: camera.position.distanceTo(plane.position), storedCamera: stored.cameraView ?? null, storedRadar: stored.radarRange ?? null };
        });
        /** D-pad (or any) buttons, one press each, polled synchronously; returns the view settings after each. */
        const taps = buttons => page.evaluate(async buttons => {
            const { settings } = await import('./src/core/settings.js');
            const { pollGamepad } = await import('./src/input.js');
            return buttons.map(b => { window.__press(b); pollGamepad(); pollGamepad(); window.__press(b, false); pollGamepad(); return `${settings.cameraView}/${settings.radarRange}`; });
        }, buttons);
        const notes = () => page.evaluate(() => [...document.querySelectorAll('.kill-notif')].map(n => n.textContent));
        /** The chase offset the camera is heading for, in the plane's own axes (one huge camera step, no frame in between). */
        const offset = () => page.evaluate(async () => {
            const { camera } = await import('./src/core/scene.js');
            const { plane } = await import('./src/player/plane.js');
            const { updateCamera } = await import('./src/player/camera.js');
            updateCamera(1e5);
            const v = camera.position.clone().sub(plane.position).applyQuaternion(plane.quaternion.clone().invert());
            return [v.x, v.y, v.z].map(n => Math.round(n * 1000) / 1000);
        });

        const start = await read();
        // through the real frame loop: D-pad up, and the camera glides out
        await page.evaluate(() => window.__press(12));
        const upSeen = await seenByFrames(page, (state, settings) => settings.cameraView !== 'normal');
        await wait(600); // still held over further frames: one press
        await page.evaluate(() => window.__press(12, false));
        const upNotes = await notes();
        await wait(2500);
        const far = await read();
        const farOffset = await offset();
        const down = await taps([13, 13, 13]);            // far → normal → close → (wraps) far
        const backToClose = await taps([13, 13]);         // → normal → close
        const closeOffset = await offset();
        const radar = await taps([15, 15, 15, 14]);       // normal → far → near → normal, then left: → near
        const radarFar = await taps([14, 15, 15]);        // left from near wraps to far, then right: → near → normal
        const afterPad = await read();
        const padNotes = await notes();

        // in a menu the D-pad moves the focus; no key and no D-pad press changes the view
        const menu = await page.evaluate(async () => {
            const { setPaused } = await import('./src/game/session.js');
            const { settings } = await import('./src/core/settings.js');
            const { pollGamepad } = await import('./src/input.js');
            setPaused(true);
            const focus = () => document.activeElement?.dataset?.action ?? document.activeElement?.tagName;
            const before = { focus: focus(), view: `${settings.cameraView}/${settings.radarRange}` };
            for (const b of [12, 13, 13, 14, 15]) { window.__press(b); pollGamepad(); window.__press(b, false); pollGamepad(); }
            return { before, after: { focus: focus(), view: `${settings.cameraView}/${settings.radarRange}` } };
        });
        await page.keyboard.press('KeyZ'); await page.keyboard.press('KeyO');
        const menuKeys = await read();
        await page.evaluate(async () => { (await import('./src/game/session.js')).setPaused(false); });

        // the keys: Z steps the camera distance, O the radar range; a rebound key takes over at once
        await page.keyboard.press('KeyZ'); await wait(80);
        const z = await read();
        await page.keyboard.press('KeyO'); await wait(80);
        const o = await read();
        const selects = await page.evaluate(async () => {
            const { openSettings, closeSettings } = await import('./src/game/session.js');
            openSettings();
            const out = { camera: document.querySelector('[data-setting="cameraView"]').value, radar: document.querySelector('[data-setting="radarRange"]').value,
                labels: [...document.querySelectorAll('[data-key-label="camera"], [data-key-label="radar"]')].map(el => el.textContent).join() };
            closeSettings();
            return out;
        });
        await page.evaluate(async () => { (await import('./src/controls/controls.js')).setControls({ keys: { camera: ['KeyJ'] } }); });
        await page.keyboard.press('KeyZ'); await wait(80);
        const zUnbound = await read();
        await page.keyboard.press('KeyJ'); await wait(80);
        const j = await read();
        const lists = await page.evaluate(() => ({ keyboard: document.querySelector('[data-controls-list="keyboard"]').textContent, instructions: document.querySelector('[data-controls-list="instructions"]').textContent, label: document.querySelector('[data-key-label="camera"]').textContent }));

        // Settings: Normal for both is today's view — the offset (0, 8, −22) in the plane's axes
        await page.evaluate(async () => { (await import('./src/game/session.js')).openSettings(); });
        await unfoldSettings(page); // both selects are in the Display group
        await page.selectOption('[data-setting="cameraView"]', 'far');
        const pickedFar = await read();
        await page.selectOption('[data-setting="cameraView"]', 'normal');
        await page.selectOption('[data-setting="radarRange"]', 'normal');
        await page.evaluate(async () => { (await import('./src/game/session.js')).closeSettings(); });
        const normal = await read();
        const normalOffset = await offset();
        const bad = await page.evaluate(async () => { // only the listed values are settings
            const { settings, setSetting } = await import('./src/core/settings.js');
            setSetting('cameraView', 'orbit'); setSetting('radarRange', 'toString'); setSetting('cameraView', 7);
            return `${settings.cameraView}/${settings.radarRange}`;
        });

        const pass = start.camera === 'normal' && start.radar === 'normal'
            && upSeen && far.camera === 'far' && far.dist > start.dist + 3 && upNotes.includes('Camera: far')
            && farOffset.join() === '0,11,-30' && closeOffset.join() === '0,6,-16' && normalOffset.join() === '0,8,-22'
            && down.join() === 'normal/normal,close/normal,far/normal' && backToClose.join() === 'normal/normal,close/normal'
            && radar.join() === 'close/far,close/near,close/normal,close/near' && radarFar.join() === 'close/far,close/near,close/normal'
            && afterPad.storedCamera === 'close' && afterPad.storedRadar === 'normal' && padNotes.includes('Radar: near') && padNotes.includes('Camera: close')
            && menu.before.focus === 'resume' && menu.after.focus !== menu.before.focus && menu.after.view === 'close/normal'
            && menuKeys.camera === 'close' && menuKeys.radar === 'normal'
            && z.camera === 'normal' && z.radar === 'normal' && o.camera === 'normal' && o.radar === 'far'
            && selects.camera === 'normal' && selects.radar === 'far' && selects.labels === 'Z,O'
            && zUnbound.camera === 'normal' && j.camera === 'far'
            && lists.keyboard.includes('J camera distance') && lists.keyboard.includes('O radar range') && lists.instructions.includes('J: Camera · O: Radar') && lists.label === 'J'
            && pickedFar.camera === 'far' && normal.camera === 'normal' && normal.radar === 'normal' && normal.storedCamera === 'normal' && normal.storedRadar === 'normal'
            && bad === 'normal/normal';
        return { start, far, farOffset, closeOffset, normalOffset, down, backToClose, radar, radarFar, menu, menuKeys, z, o, selects, zUnbound, j, lists, bad, pass };
    }, { query: '?autostart&invulnerable', init: PAD_INIT, initArg: [PAD_IDS.xinput] }),
    // Settings → Invert pitch used to flip the gamepad too; now each controller type has its own invert. A pilot
    // who had the old setting on keeps an inverted pad: every type starts inverted, once. A later choice per type
    // stays (no second carry-over). A new player is not touched (padTuning starts with every invert off).
    padInvertCarry: Object.assign(async page => {
        await worldReady(page);
        const read = () => page.evaluate(async () => {
            const { controls } = await import('./src/controls/controls.js');
            const { settings } = await import('./src/core/settings.js');
            const stored = JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}');
            return { inverted: Object.entries(controls().pad).filter(([, t]) => t.invertPitch).map(([f]) => f).join(), keyInvert: settings.invertPitch, seeded: settings.padInvertSeeded, storedSeeded: stored.padInvertSeeded ?? null };
        });
        const first = await read();
        await page.evaluate(async () => {
            (await import('./src/controls/controls.js')).setControls({ pad: { xbox: { invertPitch: false } } });
            (await import('./src/career/career.js')).flush();
        });
        await page.reload({ waitUntil: 'load' });
        await worldReady(page);
        await wait(600);
        const second = await read();
        const pass = first.inverted === 'xbox,playstation,switch,steam,generic' && first.keyInvert === true && first.seeded === true && first.storedSeeded === true
            && second.inverted === 'playstation,switch,steam,generic' && second.keyInvert === true && second.seeded === true;
        return { first, second, pass };
    }, { init: () => { if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ invertPitch: true, volume: 0.5 })); } }), // a profile from before the gamepad types had their own invert
    // PAD-01 / PAD-02 (D-07, D-09): every menu by pad alone.
    // · Confirm and back follow the controller: a Switch Pro Controller confirms with A (the right button, index 1)
    //   and goes back with B (the bottom one, index 0); an Xbox-style pad keeps bottom = confirm, right = back; one
    //   Joy-Con held sideways goes by position too (right confirms, bottom goes back) and moves the focus with its
    //   stick, one step per push. Back is what Esc is: nothing at the start menu, it closes Settings, the Hangar and
    //   the phone chooser, cancels a waiting key slot, and resumes from pause.
    // · The menu in use is the dialog on top; D-pad up / down moves the focus (a folded group gives only its header
    //   until confirm opens it), left / right adjusts a slider, a select or the Hangar's tabs.
    // · Where the pad also types Enter / Esc (a Steam Deck in Desktop Mode), one press acts once, in either order.
    padMenus: Object.assign(async page => {
        /** After a load: the world, no splash, the Hangar button live; then the modules and window.__look for the steps below. */
        const ready = async () => {
            await worldReady(page);
            await page.waitForFunction(() => !document.getElementById('splash-screen') && document.querySelector('[data-action="hangar"]')?.disabled === false, null, { timeout: 30000 });
            await page.evaluate(async () => {
                const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js');
                const { controls } = await import('./src/controls/controls.js'), { pollGamepad } = await import('./src/input.js');
                window.__poll = pollGamepad;
                /** How the menus stand. */
                window.__look = () => {
                    const el = document.activeElement, d = el?.dataset ?? {};
                    const stored = JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}');
                    return {
                        awaiting: state.awaitingStart, paused: state.isPaused, napalm: state.napalmAmmo, bombs: state.bombAmmo,
                        settings: !document.getElementById('settings-dialog').hidden,
                        pauseShown: getComputedStyle(document.getElementById('paused')).display !== 'none',
                        // a Settings group's header reads group:sound, group:game, group:display, group:controls
                        focus: d.action ?? d.setting ?? d.tab ?? d.preset ?? (d.keyAction ? `key:${d.keyAction}` : null)
                            ?? (el?.tagName === 'SUMMARY' && el.parentElement.id ? `group:${el.parentElement.id.replace('settings-', '')}` : null) ?? el?.tagName ?? null,
                        hangar: !!document.getElementById('hangar'), inHangar: !!el?.closest?.('#hangar'),
                        tab: document.querySelector('#hangar [role="tab"][aria-selected="true"]')?.dataset.tab ?? null,
                        chooser: !!document.getElementById('preset-chooser'), preset: controls().touch.preset,
                        volume: settings.volume, storedVolume: stored.volume ?? null, difficulty: settings.difficulty, freaky: settings.freakyMode,
                        group: document.getElementById('settings-controls').open, capturing: !!document.querySelector('.key-slot.capturing'),
                        brief: document.querySelector('.brief-name').textContent,
                    };
                };
            });
        };
        /**
         * One press of a pad button, polled synchronously (held over a second poll: still one press), then how the
         * menus stand. `id` first swaps the controller behind the stub; `button` null only polls.
         */
        const press = (button, id = null) => page.evaluate(([button, id]) => {
            if (id) window.__pads[0].id = id;
            window.__poll();
            if (button !== null) { window.__press(button); window.__poll(); window.__poll(); window.__press(button, false); window.__poll(); }
            return window.__look();
        }, [button, id]);
        /** Put the left stick's `axis` at `value` and poll `polls` times (the stick stays there). */
        const stick = (axis, value, polls = 1) => page.evaluate(([axis, value, polls]) => {
            window.__stick(axis, value);
            for (let i = 0; i < polls; i++) window.__poll();
            return window.__look();
        }, [axis, value, polls]);
        /** D-pad `button` until the focus is on `want` (thirty presses at most). */
        const focusOn = async (want, button = 13) => {
            let now = await press(null);
            for (let i = 0; i < 70 && now.focus !== want; i++) now = await press(button);
            return now;
        };
        const letGo = button => page.evaluate(button => { window.__press(button, false); window.__poll(); return window.__look(); }, button);
        const SETTLE = 300; // ms: longer than the window in which a key and a pad press count as one
        /** The pad presses `button` (one poll) and a real key press follows at once; then the button is let go. */
        const padThenKey = async (button, key) => {
            await page.evaluate(button => { window.__press(button); window.__poll(); }, button);
            await page.keyboard.press(key);
            const got = await letGo(button);
            await wait(SETTLE);
            return got;
        };
        /** A real key press, with the pad's `button` polled while that key is being handled (before the key's own action). */
        const keyThenPad = async (key, button) => {
            await page.evaluate(button => document.addEventListener('keydown', () => { window.__press(button); window.__poll(); }, { once: true }), button);
            await page.keyboard.press(key);
            const got = await letGo(button);
            await wait(SETTLE);
            return got;
        };
        /** A real key press on its own. */
        const keyAlone = async key => { await page.keyboard.press(key); await wait(SETTLE); return press(null); };
        const near = (a, b) => Math.abs(a - b) < 1e-9;
        await ready();

        // --- A Switch Pro Controller: A (right, 1) confirms, B (bottom, 0) goes back ---
        // The start menu opens on Start. Left of it is the mode in use, the D-pad goes about the modes (the brief follows), right of them is Start again
        const opened = await press(null);
        const onMode = await press(14);
        const nextMode = await press(15);         // the Plot
        const atStart = await press(15);          // nothing right of it: chosen, and on Start
        const withPlot = atStart.freaky;
        await press(14); await press(14);         // back to Conquest, for the rest
        await press(15); await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('freakyMode', false); });
        await focusOn('start', 12);
        const bAtStart = await press(0);          // B on the focused Start: back does nothing at the start menu
        const aStarts = await press(1);           // A: the flight starts
        const plusPauses = await press(9);
        const onSettings = await focusOn('settings');
        const aOpens = await press(1);            // A on the focused Settings button
        const plusInSettings = await press(9);    // + while Settings is open: nothing (no resume underneath it)
        const bCloses = await press(0);           // B: Settings closes, the pause menu stays
        const bResumes = await press(0);          // B again: back to the flight (and no napalm, though B is napalm in flight)
        const nintendo = opened.focus === 'start' && onMode.focus === 'entry' && onMode.brief === 'Conquest' && nextMode.brief === 'Plot' && !nextMode.freaky && withPlot
            && atStart.awaiting && atStart.focus === 'start' && atStart.brief === 'Plot'
            && bAtStart.awaiting && !bAtStart.settings
            && !aStarts.awaiting && !aStarts.paused
            && plusPauses.paused && plusPauses.pauseShown && plusPauses.focus === 'resume'
            && onSettings.focus === 'settings' && !onSettings.settings
            && aOpens.settings && aOpens.paused && plusInSettings.settings && plusInSettings.paused
            && !bCloses.settings && bCloses.paused && bCloses.pauseShown && bCloses.focus === 'settings'
            && !bResumes.paused && !bResumes.pauseShown && !bResumes.settings && bResumes.napalm === aStarts.napalm;

        // --- The same pad slot as an XInput pad: the bottom button (0) confirms, the right one (1) goes back ---
        const startPauses = await press(9, PAD_IDS.xinput);
        const xOnSettings = await focusOn('settings');
        const bottomOpens = await press(0);       // A on the focused Settings button
        const rightCloses = await press(1);       // B: Settings closes, the pause menu stays
        const xOnResume = await focusOn('resume', 12);
        const bottomResumes = await press(0);     // A on the focused Resume (and no napalm, though A is napalm in flight)
        const again = await press(9);
        const againOnSettings = await focusOn('settings');
        const rightResumes = await press(1);      // B on the focused Settings button: back, not confirm
        const xbox = startPauses.paused && startPauses.focus === 'resume'
            && xOnSettings.focus === 'settings' && bottomOpens.settings
            && !rightCloses.settings && rightCloses.paused && rightCloses.pauseShown
            && xOnResume.focus === 'resume' && !bottomResumes.paused && bottomResumes.napalm === aStarts.napalm && bottomResumes.bombs === aStarts.bombs
            && again.paused && againOnSettings.focus === 'settings' && !rightResumes.paused && !rightResumes.settings;

        // One press, one action (Esc): B resumes, and the Esc the same press types does not pause again
        await wait(SETTLE);
        const pausedAgain = await press(9);
        const backThenEsc = await padThenKey(1, 'Escape');
        const escAlone = await keyAlone('Escape');           // a real Esc on its own still pauses
        const escThenBack = await keyThenPad('Escape', 1);   // Esc resumes; the pad's back in the same moment does nothing more
        const escOnce = pausedAgain.paused && !backThenEsc.paused && escAlone.paused && !escThenBack.paused && !escThenBack.settings;

        // --- Every dialog, from the start menu (an Xbox-style pad) ---
        await page.reload({ waitUntil: 'load' });
        await ready();
        const menu = await press(null, PAD_IDS.xinput);
        const onHangar = await focusOn('hangar');
        const hangarOpens = await press(0);       // the Hangar is the menu now: the focus is on its selected tab
        const tabRight = await press(15);         // D-pad right: the next tab
        const tabLeft = await press(14);          // … and back
        const intoPanel = await press(13);        // D-pad down: on into the Hangar's own controls
        const hangarBack = await press(1);        // B closes it; the focus is back on the Hangar button
        const hangar = menu.awaiting && menu.focus === 'start' && onHangar.focus === 'hangar'
            && hangarOpens.hangar && hangarOpens.inHangar && !!hangarOpens.tab && hangarOpens.focus === hangarOpens.tab
            && tabRight.tab !== hangarOpens.tab && tabRight.focus === tabRight.tab && tabLeft.tab === hangarOpens.tab
            && intoPanel.inHangar && intoPanel.focus !== tabLeft.focus
            && !hangarBack.hangar && hangarBack.awaiting && hangarBack.focus === 'hangar';

        // The phone chooser (opened by hand: this is a desktop page): the D-pad moves between its cards, back closes it and keeps the stick
        await page.evaluate(async () => { (await import('./src/ui/presetChooser.js')).openPresetChooser(); });
        const chooserOpen = await press(null);
        const nextCard = await press(13);
        const chooserBack = await press(1);
        const chooser = chooserOpen.chooser && chooserOpen.focus === 'arcade' && chooserOpen.preset === null && nextCard.focus === 'tilt'
            && !chooserBack.chooser && chooserBack.preset === 'arcade' && chooserBack.awaiting;

        // Settings: a slider and a select by D-pad left / right; a folded group by confirm. Settings opens on its
        // first group's header (Sound); the volume slider is the next control down
        await focusOn('settings');
        const inSettings = await press(0);
        const onVolume = await press(13);
        const volUp = await press(15);
        const volDown = await press(14);
        const onDifficulty = await focusOn('difficulty');
        const harder = await press(15);
        const hardest = await press(15);          // the last option: it stays
        const normalAgain = await press(14);
        await focusOn('playLog');                 // the last control of the Game group
        const onDisplay = await press(13);        // Display starts folded: only its header is in the way …
        const onSummary = await focusOn('group:controls');        // … and then the panels, then the Controls header
        const folded = await press(0);            // the group was opened for the pad (06-05); confirm on its header folds it
        const pastFolded = await press(13);       // a folded group's controls are not in the way: next is the button under the group
        const backOnSummary = await press(12);
        const unfolded = await press(0);
        const intoGroup = await press(13);        // … and an open group's controls come next: For kids is its first
        const onSlot = await focusOn('key:pitchUp');
        const waiting = await press(0);           // a key slot waits for a key
        const cancelled = await press(1);         // back cancels the wait; Settings stays
        const settingsBack = await press(1);      // back again: Settings closes
        const adjust = inSettings.settings && inSettings.focus === 'group:sound' && onVolume.focus === 'volume' && volUp.group === true // the Controls group opens a moment after Settings does (06-05)
            && near(volUp.volume, inSettings.volume + 0.05) && volUp.storedVolume === volUp.volume && near(volDown.volume, inSettings.volume)
            && onDifficulty.focus === 'difficulty' && onDifficulty.difficulty === 'normal' && harder.difficulty === 'hard' && hardest.difficulty === 'hard' && normalAgain.difficulty === 'normal';
        const group = onDisplay.focus === 'group:display' && onSummary.focus === 'group:controls' && onSummary.group === true && folded.group === false && folded.focus === 'group:controls'
            && pastFolded.focus === 'reset-hints' && backOnSummary.focus === 'group:controls' // Controls is the last group (06-09): Show controls hint again (06-07) still sits between it and Done
            && unfolded.group === true && intoGroup.focus === 'kids' && onSlot.focus === 'key:pitchUp'
            && waiting.capturing && waiting.settings && !cancelled.capturing && cancelled.settings && cancelled.focus === 'key:pitchUp'
            && !settingsBack.settings && settingsBack.awaiting && settingsBack.focus === 'settings';

        // One press, one action (Enter): A on the Settings button while the same press types Enter, in either order, is one
        // click on it (counted, and kept from the button, so that the focus stays for a second one)
        await wait(SETTLE);
        await page.evaluate(() => {
            const button = document.querySelector('#start-menu [data-action="settings"]');
            button.focus(); window.__clicks = 0;
            window.__count = e => { if (e.target === button) { window.__clicks++; e.stopImmediatePropagation(); } };
            document.addEventListener('click', window.__count, true);
        });
        const clicks = async act => { await page.evaluate(() => { window.__clicks = 0; }); await act(); return page.evaluate(() => window.__clicks); };
        const presses = [await clicks(() => padThenKey(0, 'Enter')), await clicks(() => keyThenPad('Enter', 0)), await clicks(() => keyAlone('Enter')), await clicks(() => press(0))];
        await page.evaluate(() => document.removeEventListener('click', window.__count, true));
        const once = presses.every(n => n === 1);

        // --- One Joy-Con held sideways: no D-pad — its stick moves the focus, one step per push ---
        await focusOn('start', 12);
        const jcStart = await press(null, PAD_IDS.joyConR);
        const down1 = await stick(1, 1);          // start → hangar
        const held = await stick(1, 1, 4);        // held: no further step
        const eased = await stick(1, 0.5);        // eased off, but not back to rest
        const pushedAgain = await stick(1, 1);    // … so this is still the same push
        await stick(1, 0);
        const down2 = await stick(1, 1);          // a new push: hangar → settings
        const thrownUp = await stick(1, -1);      // straight to the other side: one step back
        const thrownDown = await stick(1, 1);
        await stick(1, 0);
        const bottomAtStart = await press(0);     // the bottom button is back: Settings does not open
        const rightOpens = await press(1);        // the right button confirms: Settings, on its first group's header
        const toVolume = await stick(1, 1);       // one push down: the volume slider
        await stick(1, 0);
        const stickRight = await stick(0, 1);     // stick right: the focused volume slider, one step
        const stickHeld = await stick(0, 1, 4);
        await stick(0, 0);
        const bottomCloses = await press(0);      // the bottom button goes back out of Settings
        const joycon = jcStart.focus === 'start' && down1.focus === 'hangar' && held.focus === 'hangar' && eased.focus === 'hangar' && pushedAgain.focus === 'hangar'
            && down2.focus === 'settings' && thrownUp.focus === 'hangar' && thrownDown.focus === 'settings'
            && !bottomAtStart.settings && bottomAtStart.awaiting && rightOpens.settings && rightOpens.focus === 'group:sound' && toVolume.focus === 'volume'
            && near(stickRight.volume, rightOpens.volume + 0.05) && stickHeld.volume === stickRight.volume
            && !bottomCloses.settings && bottomCloses.awaiting;

        const pass = nintendo && xbox && escOnce && hangar && chooser && adjust && group && once && joycon;
        return {
            nintendo, xbox, escOnce, hangar, chooser, adjust, group, once, joycon, pass,
            switchPro: [opened.focus, onMode.brief, nextMode.brief, withPlot, atStart.focus, bAtStart.awaiting, aStarts.awaiting, aOpens.settings, plusInSettings.paused, bCloses.settings, bResumes.paused],
            xinput: [bottomOpens.settings, rightCloses.settings, bottomResumes.paused, rightResumes.paused],
            esc: [pausedAgain.paused, backThenEsc.paused, escAlone.paused, escThenBack.paused],
            tabs: [hangarOpens.tab, tabRight.tab, tabLeft.tab, intoPanel.focus, hangarBack.focus],
            cards: [chooserOpen.focus, nextCard.focus, chooserBack.preset],
            volumes: [inSettings.volume, volUp.volume, volDown.volume, stickRight.volume], difficulty: [harder.difficulty, hardest.difficulty, normalAgain.difficulty],
            folded: [inSettings.focus, onDisplay.focus, onSummary.focus, onSummary.group, folded.group, pastFolded.focus, unfolded.group, intoGroup.focus, onSlot.focus, waiting.capturing, cancelled.capturing, cancelled.settings],
presses,
            sticks: [down1.focus, held.focus, pushedAgain.focus, down2.focus, thrownUp.focus, thrownDown.focus],
        };
    }, { query: '?invulnerable', init: PAD_INIT, initArg: [PAD_IDS.switchPro] }),
    // PAD-03 (D-11): prompts follow the input in use — keyboard and mouse, touch, or the controller in the player's
    // hands (Xbox, PlayStation, Nintendo, one Joy-Con) — and Settings → Button prompts overrides the guess, for the
    // names and for confirm / back alike. A pad counts from its first press, never at load.
    prompts: Object.assign(async page => {
        await worldReady(page);
        await page.waitForFunction(() => !document.getElementById('splash-screen') && document.querySelector('[data-action="hangar"]')?.disabled === false, null, { timeout: 30000 });
        await page.evaluate(async () => {
            const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js');
            const { inputMode, promptStyleNow } = await import('./src/controls/inputMode.js'), { pollGamepad, _gpAxes } = await import('./src/input.js');
            window.__poll = pollGamepad;
            window.__state = state;
            const text = sel => document.querySelector(sel)?.textContent ?? null;
            window.__look = () => ({
                kind: inputMode().kind, family: inputMode().family, single: inputMode().single, style: promptStyleNow(),
                pause: text('[data-prompts="pause"]'), settings: text('[data-prompts="settings"]'), start: text('[data-prompts="start"]'),
                gamepad: text('[data-controls-list="gamepad"]'), touch: text('[data-controls-list="touch"]'),
                padHints: [...document.querySelectorAll('.pad-hint')].map(el => `${el.parentElement.id}: ${el.textContent}`),
                promptStyle: settings.promptStyle, stored: JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}').promptStyle ?? null,
                awaiting: state.awaitingStart, throttleUp: _gpAxes.throttleUp, made: document.querySelectorAll('[data-prompts] *, .pad-hint *').length,
            });
        });
        const look = () => page.evaluate(() => window.__look());
        /** One press of a pad button, polled synchronously; `id` first swaps the controller behind the stub. */
        const press = (button, id = null) => page.evaluate(([button, id]) => {
            if (id) window.__pads[0].id = id;
            window.__poll();
            if (button !== null) { window.__press(button); window.__poll(); window.__poll(); window.__press(button, false); window.__poll(); }
            return window.__look();
        }, [button, id]);
        /** A touch on the screen, given to the document only (the phone overlay, which wakes on a touch, stays out of this desktop page). */
        const touch = () => page.evaluate(() => {
            const t = new Touch({ identifier: 1, target: document.body, clientX: 400, clientY: 300 });
            document.dispatchEvent(new TouchEvent('touchstart', { bubbles: false, changedTouches: [t], touches: [t], targetTouches: [t] }));
            return window.__look();
        });
        const SETTLE = 300; // ms: a key this long after gamepad input is a key press of its own

        // keyboard and mouse at load — the pad is connected, but untouched
        const atLoad = await press(null);
        await page.keyboard.press('ShiftLeft');
        const afterKey = await look();
        const touched = await touch();
        await page.mouse.move(300, 300); await page.mouse.move(360, 340);
        const mouseAfterTap = await look();              // the mouse events a browser makes out of a tap do not count
        await wait(1100);
        await page.mouse.move(362, 342);
        const nudged = await look();                     // a few pixels are not "using the mouse"
        await wait(600);
        await page.mouse.move(364, 344);                 // … and nudges with a pause between them do not add up
        const nudgedAgain = await look();
        await page.mouse.move(400, 370);
        const moused = await look();
        const kbmTouch = atLoad.kind === 'kbm' && atLoad.family === null && atLoad.pause === 'Esc resume · Tab move · Enter select' && atLoad.settings === 'Esc back'
            && atLoad.start.startsWith('Enter to fly') && atLoad.gamepad.startsWith('Gamepad: Arcade layout') && atLoad.gamepad.includes('RT gun')
            && atLoad.touch.startsWith('Touch: Arcade stick') && atLoad.touch.includes('BOOST') && atLoad.padHints.length === 0
            && afterKey.kind === 'kbm' && afterKey.pause.includes('Esc')
            && touched.kind === 'touch' && touched.start.includes('Tap') && touched.pause === 'Tap to choose' && touched.settings === ''
            && mouseAfterTap.kind === 'touch' && nudged.kind === 'touch' && nudgedAgain.kind === 'touch' && moused.kind === 'kbm' && moused.pause.includes('Esc');

        // a DualSense: PlayStation shapes from its first press
        const idle = await press(null);                  // polled, nothing pressed: still the keyboard's hints
        const dualSense = await press(12);
        const playstation = idle.kind === 'kbm' && dualSense.kind === 'pad' && dualSense.family === 'playstation' && dualSense.style === 'playstation'
            && dualSense.pause === '○ resume · D-pad move · ✕ select' && dualSense.settings === '○ back · D-pad ◄ ► adjust' && dualSense.start.startsWith('Options to fly')
            && dualSense.gamepad.includes('R2 gun') && dualSense.gamepad.includes('L2 missiles') && dualSense.gamepad.includes('✕ napalm');
        // a pad that only lies there — a button held down, a stick resting off centre — does not take the prompts back
        const leftHeld = await page.evaluate(() => { window.__press(4); window.__stick(2, 0.5); window.__poll(); return window.__look(); });
        await wait(SETTLE);
        await page.keyboard.press('ShiftLeft');
        const stillHeld = await page.evaluate(() => { window.__poll(); window.__stick(2, 0.56); window.__poll(); return window.__look(); }); // held, trembling
        const letGo = await page.evaluate(() => { window.__press(4, false); window.__stick(2, 0); window.__poll(); return window.__look(); });
        const lying = leftHeld.kind === 'pad' && stillHeld.kind === 'kbm' && stillHeld.pause.includes('Esc') && letGo.kind === 'kbm';
        // a Switch Pro Controller: Nintendo letters, A selects
        const switchPro = await press(12, PAD_IDS.switchPro);
        const nintendo = switchPro.style === 'nintendo' && switchPro.pause === 'B resume · D-pad move · A select' && switchPro.gamepad.includes('ZR gun') && switchPro.gamepad.includes('B napalm') && switchPro.start.startsWith('+ to fly');

        // the Hangar has no hint of its own: it gets the gamepad line while a pad is in use, and loses it with the keyboard
        await page.evaluate(async () => { (await import('./src/ui/hangar.js')).openHangar(); });
        await wait(100);
        const inHangar = await look();
        await wait(SETTLE);
        await page.keyboard.press('ShiftLeft');
        const hangarKeys = await look();
        const hangarPad = await press(12);
        await page.evaluate(async () => { (await import('./src/ui/hangar.js')).closeHangar(); });
        const dialogs = inHangar.padHints.join() === 'hangar: B back · D-pad move · A select' && hangarKeys.kind === 'kbm' && hangarKeys.padHints.length === 0
            && hangarPad.padHints.join() === 'hangar: B back · D-pad move · A select' && inHangar.made === 0;

        // an XInput pad hides its brand: Xbox names — until Settings → Button prompts says Nintendo
        const xinput = await press(12, PAD_IDS.xinput);
        await page.evaluate(async () => { (await import('./src/game/session.js')).openSettings(); });
        await unfoldSettings(page); // Button prompts is in the Display group
        await page.selectOption('[data-setting="promptStyle"]', 'nintendo');
        const picked = await look();
        await page.evaluate(async () => { (await import('./src/game/session.js')).closeSettings(); document.querySelector('#start-menu [data-action="start"]').focus(); });
        const bottom = await press(0);                   // the bottom button is B now: back, the flight does not start
        const right = await press(1);                    // the right button is A: Start is pressed
        const override = xinput.style === 'xbox' && xinput.pause === 'B resume · D-pad move · A select' && xinput.gamepad.includes('RT gun') && xinput.gamepad.includes('A napalm')
            && picked.promptStyle === 'nintendo' && picked.stored === 'nintendo' && picked.style === 'nintendo' && picked.family === 'xbox'
            && picked.gamepad.includes('ZR gun') && picked.gamepad.includes('B napalm')
            && bottom.awaiting === true && right.awaiting === false;

        // one Joy-Con (Button prompts back on Auto): position names, "stick", and its own compact layout line
        await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('promptStyle', 'auto'); (await import('./src/core/settings.js')).setSetting('promptStyle', 'sega'); });
        await page.evaluate(() => { window.__state.speed = 0.1; });
        const joyCon = await press(2, PAD_IDS.joyConR);
        await wait(SETTLE);
        await page.keyboard.press('ShiftLeft');          // the keyboard takes over: the Joy-Con's automatic throttle lets go
        const keysFly = await page.evaluate(() => { window.__state.speed = 0.1; window.__poll(); return window.__look(); });
        const single = joyCon.promptStyle === 'auto' && joyCon.style === 'joycon' && joyCon.single === true && joyCon.family === 'switch'
            && joyCon.pause === 'bottom button resume · stick move · right button select' && joyCon.settings.includes('stick') && !joyCon.pause.includes('D-pad')
            && joyCon.gamepad.includes('SR gun') && joyCon.gamepad.includes('SL missiles') && joyCon.gamepad.includes('boost') && !joyCon.gamepad.includes('right stick')
            && joyCon.throttleUp === 1 && keysFly.kind === 'kbm' && keysFly.throttleUp === 0 && keysFly.pause.includes('Esc');

        const pass = kbmTouch && playstation && lying && nintendo && dialogs && override && single;
        return { kbmTouch, playstation, lying, nintendo, dialogs, override, single, pass, atLoad, touched: [touched.kind, touched.start, mouseAfterTap.kind, nudged.kind, nudgedAgain.kind, moused.kind],
            dualSense: [dualSense.pause, dualSense.gamepad], switchPro: [switchPro.pause, switchPro.start], hangar: [inHangar.padHints, hangarKeys.padHints],
            picked: [picked.style, picked.stored, picked.gamepad, bottom.awaiting, right.awaiting], joyCon: [joyCon.pause, joyCon.gamepad, joyCon.throttleUp, keysFly.throttleUp] };
    }, { query: '?invulnerable', init: PAD_INIT, initArg: [PAD_IDS.dualSense] }),
    // PAD-01: a Steam Deck's own controls (Steam Input's pad, a Linux browser, the 1280 × 800 screen) are shown with
    // the Deck's button names — A B X Y, L1 R1, L2 R2, View, Menu — and keep bottom = confirm.
    promptsDeck: Object.assign(async page => {
        await worldReady(page);
        await page.waitForFunction(() => !document.getElementById('splash-screen'), null, { timeout: 30000 });
        const got = await page.evaluate(async () => {
            const { inputMode, promptStyleNow } = await import('./src/controls/inputMode.js'), { pollGamepad } = await import('./src/input.js');
            const text = sel => document.querySelector(sel)?.textContent ?? null;
            pollGamepad();
            const before = { kind: inputMode().kind, style: promptStyleNow(), gamepad: text('[data-controls-list="gamepad"]') };
            window.__press(12); pollGamepad(); window.__press(12, false); pollGamepad();
            return { before, kind: inputMode().kind, family: inputMode().family, deck: inputMode().deck, style: promptStyleNow(),
                pause: text('[data-prompts="pause"]'), start: text('[data-prompts="start"]'), gamepad: text('[data-controls-list="gamepad"]') };
        });
        const g = got.gamepad ?? '';
        const pass = got.before.kind === 'kbm' && got.before.style === 'xbox' && got.before.gamepad.includes('RT gun')
            && got.kind === 'pad' && got.family === 'steam' && got.deck === true && got.style === 'deck'
            && ['L1 flares', 'R1 bombs', 'L2 missiles', 'R2 gun', 'A napalm', 'X laser', 'Y / View day / night', 'Menu pause'].every(part => g.includes(part))
            && !/\b(LB|RB|LT|RT)\b/.test(g) && got.pause === 'B resume · D-pad move · A select' && got.start.startsWith('Menu to fly');
        return { ...got, pass };
    }, { query: '?invulnerable', context: DECK, init: PAD_INIT, initArg: [PAD_IDS.deck] }),
    // POL-02: a keyboard player's first flight shows the controls once — their own keys, out of the way (no pause,
    // no focus, no key stopped) — and after Got it the hint stays away, also across a reload.
    firstFlightHint: Object.assign(async page => {
        await worldReady(page);
        /** The start menu is up and the world exists; then the page gets its own look at the hint. */
        const arm = async () => {
            await page.waitForFunction(() => !document.getElementById('splash-screen') && document.querySelector('[data-action="hangar"]')?.disabled === false, null, { timeout: 30000 });
            await gameReady(page);
            await page.evaluate(async () => {
                const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js');
                const { _hintState } = await import('./src/ui/firstFlightHint.js'), { keys } = await import('./src/input.js'), { onHook } = await import('./src/game/hooks.js');
                const el = document.getElementById('first-flight-hint');
                const displayed = () => !!el && getComputedStyle(el).display !== 'none';
                window.__shownAt = null; // state._gameElapsed (frames at 60 fps) of the first frame the hint was up
                onHook('frame', () => { if (window.__shownAt === null && displayed()) window.__shownAt = state._gameElapsed; });
                window.__hint = () => ({
                    ..._hintState(), displayed: displayed(), hidden: el?.hidden ?? null, text: el?.textContent ?? '', lines: [...(el?.querySelectorAll('li') ?? [])].map(li => li.textContent),
                    made: el?.querySelectorAll('li *').length ?? -1, seen: settings.hintsSeen, stored: JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}').hintsSeen ?? null,
                    pitchUp: keys.pitchUp, focusInside: !!el?.contains(document.activeElement), awaiting: state.awaitingStart, paused: state.isPaused, elapsed: state._gameElapsed, shownAt: window.__shownAt,
                });
            });
        };
        const look = () => page.evaluate(() => window.__hint());

        await arm();
        await page.evaluate(async () => { (await import('./src/controls/controls.js')).setControls({ keys: { missile: ['Digit7'] } }); });
        const menu = await look();
        await enterToFly(page);
        const up = await page.waitForFunction(() => window.__hint().displayed, null, { timeout: 15000 }).then(() => true, () => false);
        const shown = await look();
        await page.keyboard.down('ArrowUp');
        const flying = await look();                     // the hint is up and the key still flies the plane
        await page.keyboard.up('ArrowUp');
        await seenByFrames(page, `state => state._gameElapsed > ${flying.elapsed}`);
        const later = await look();                      // … and the game was never paused for it
        await page.keyboard.press('Enter');              // the game holds the mouse by now: the panel names the key
        const gone = await look();
        await page.reload({ waitUntil: 'load' });
        await arm();
        const menu2 = await look();
        await enterToFly(page);
        const flew = await seenByFrames(page, 'state => state._gameElapsed >= 120'); // two seconds of the next flight
        const next = await look();
        // the seen list is checked: only kbm, touch and pad, each once — a bad value is refused, a bad stored one is dropped
        const refused = await page.evaluate(async () => {
            const { setSetting, settings } = await import('./src/core/settings.js');
            const after = ['kbm,evil', 'kbm,kbm', 'pad,', ',', 'KBM', 7, null].map(value => { setSetting('hintsSeen', value); return settings.hintsSeen; });
            localStorage.setItem('vibepilot_settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('vibepilot_settings')), hintsSeen: 'kbm,evil' }));
            return after;
        });
        await page.reload({ waitUntil: 'load' });
        await arm();
        const menu3 = await look();

        const first = menu.awaiting && !menu.displayed && !menu.showing && menu.hidden === true && menu.seen === ''
            && up && shown.showing && shown.kind === 'kbm' && shown.shownAt !== null && shown.shownAt / 60 < 1
            && ['↑', 'Space', '7'].every(part => shown.text.includes(part)) && shown.lines.some(line => line.includes('7 missiles')) && !shown.text.includes('R missiles')
            && shown.lines.length >= 3 && shown.lines.length <= 6 && shown.text.includes('Got it') && shown.seen === '';
        // text from the keyboard's layout map is shown as text: no element is ever made from it
        const asText = shown.text.includes('<i>E</i> bombs') && shown.made === 0;
        const outOfTheWay = flying.displayed && flying.pitchUp === true && !flying.focusInside && !flying.paused && later.elapsed > flying.elapsed && later.displayed && !later.paused;
        const dismissed = !gone.displayed && !gone.showing && gone.hidden === true && gone.seen === 'kbm' && gone.stored === 'kbm' && !gone.focusInside && !gone.paused;
        const once = menu2.seen === 'kbm' && !menu2.displayed && flew && !next.awaiting && next.elapsed >= 120 && !next.displayed && !next.showing && next.shownAt === null && next.seen === 'kbm';
        const checked = refused.every(value => value === 'kbm') && menu3.seen === 'kbm,touch,pad' && menu3.awaiting;
        return { first, asText, outOfTheWay, dismissed, once, checked, pass: first && asText && outOfTheWay && dismissed && once && checked, refused, reloaded: menu3.seen,
            lines: shown.lines, shownAt: shown.shownAt, menu: [menu.displayed, menu.seen], gone: [gone.displayed, gone.seen, gone.stored], next: [next.displayed, next.showing, next.elapsed, next.seen] };
    }, { query: '', init: () => { Object.defineProperty(navigator, 'keyboard', { configurable: true, value: { getLayoutMap: async () => new Map([['KeyE', '<i>E</i>']]) } });
        if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'en', hintsSeen: '', screenRenewed: true })); } }), // (as HINT_ASKED)
    // WR-07: at every button size the weapon row keeps clear of the objective line, the Ace Hunt panel and the first-flight hint
    // (and of the pause / system buttons and the wheels), and every weapon button is whole on screen — on a short phone, for
    // every preset. Sizes 1.0, 1.25 and 1.5 on 844 × 390 and 667 × 375. The row wraps; nothing else moves, nothing is capped.
    touchOverlap: Object.assign(async page => {
        const gameUrl = page.url();
        const measure = (page, preset, size) => page.evaluate(async ({ preset, size }) => {
            const { setControls } = await import('./src/controls/controls.js'), { setSetting } = await import('./src/core/settings.js'), { state } = await import('./src/state.js');
            state.awaitingStart = false; document.getElementById('start-menu').hidden = true; document.body.classList.remove('menu-open');
            setControls({ touch: { preset, tune: { [preset]: { size } } } });
            setSetting('fullHud', true); setSetting('hintsSeen', ''); // the first-flight hint starts over and shows on the next flight frames
            for (const sensor of [1, 2, 3, 4, 5, 6, 7, 8]) window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 + sensor * 0 } }));
            await window.__frames(6);
            const root = document.getElementById('touch-controls');
            const box = el => { const r = el.getBoundingClientRect(), shown = getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && r.width > 0 && r.height > 0; return shown ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
            const buttons = [...root.querySelectorAll('.tc-weapons button')].map(el => ({ el, name: el.textContent, box: box(el) })).filter(b => b.box);
            const others = {
                objective: '#objective', ace: '#rival-panel', hint: '#first-flight-hint', pause: '.tc-system', boost: '.tc-boost', stickL: '.tc-left', stickR: '.tc-right',
            };
            const found = Object.fromEntries(Object.entries(others).map(([name, sel]) => { const el = document.querySelector(sel); return [name, el ? box(el) : null]; }));
            const area = (a, b) => ({ w: Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)), h: Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) });
            // buttons and sticks are round: two of them are clear of each other when their circles are, whatever the corners of their boxes do
            const round = new Set(['boost', 'stickL', 'stickR']), apart = (a, b) => Math.hypot(a.l + a.r - b.l - b.r, a.t + a.b - b.t - b.b) / 2 >= (a.r - a.l + b.r - b.l) / 2 - 0.5;
            const overlaps = [];
            for (const b of buttons) {
                for (const [name, other] of Object.entries(found)) if (other && !b.el.matches(others[name]) && !(round.has(name) && apart(b.box, other))) { const o = area(b.box, other); if (o.w > 0.5 && o.h > 0.5) overlaps.push(`${b.name}×${name} ${Math.round(o.w)}×${Math.round(o.h)}`); }
            }
            for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) {
                const o = area(buttons[i].box, buttons[j].box);
                if (apart(buttons[i].box, buttons[j].box)) continue;
                if (o.w > 0.5 && o.h > 0.5) overlaps.push(`${buttons[i].name}×${buttons[j].name} ${Math.round(o.w)}×${Math.round(o.h)}`);
            }
            const offScreen = buttons.filter(b => b.box.l < 0 || b.box.t < 0 || b.box.r > innerWidth || b.box.b > innerHeight).map(b => b.name);
            const small = buttons.filter(b => b.box.r - b.box.l < 36 || b.box.b - b.box.t < 36).map(b => b.name); // a thumb needs at least this
            return {
                flown: root.dataset.preset, drawn: Number(root.style.getPropertyValue('--tc-scale')), note: [...document.querySelectorAll('#settings-dialog .tc-layout .menu-hint')].map(n => (n.hidden ? '' : n.textContent)).join(''), buttons: buttons.length, overlaps, offScreen, small, size,
                seen: { objective: !!found.objective, ace: !!found.ace, hint: !!found.hint },
                top: Math.round(Math.min(...buttons.map(b => b.box.t))),
            };
        }, { preset, size });
        const table = {};
        let bad = 0, seenAll = true, flownRight = true;
        for (const [width, height] of [[844, 390], [667, 375]]) {
            // a screen of its own: a phone's layout viewport does not follow setViewportSize
            const ctx = await page.context().browser().newContext({ ...PHONE, viewport: { width, height } }), screen = await ctx.newPage(), errors = [];
            screen.on('pageerror', e => errors.push(e.message));
            await screen.addInitScript(() => { window.DeviceMotionEvent.requestPermission = () => Promise.resolve('granted'); });
            await screen.goto(new URL('/index.html?autostart&invulnerable', gameUrl).href, { waitUntil: 'load', timeout: 120000 }); // two fresh phones: slow on a busy machine
            await worldReady(screen);
            await screen.evaluate(async () => {
                (await import('./src/ui/presetChooser.js')).closePresetChooser(); // the first-time chooser: no pick (a key press would make this a keyboard page)
                await (await import('./src/ui/motion.js')).askMotion(); // allowed (the stand-in): Tilt and Hybrid fly their own layouts
                window.__frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            });
            for (const preset of ['arcade', 'tilt', 'pro', 'hybrid']) {
                for (const size of [1, 1.25, 1.5]) {
                    const m = await measure(screen, preset, size);
                    table[`${width}x${height} ${preset} ${size}`] = `${m.flown} top ${m.top} ${m.overlaps.length ? m.overlaps.join(', ') : 'clear'}${m.offScreen.length ? ` OFF ${m.offScreen}` : ''}${m.small.length ? ` SMALL ${m.small}` : ''} · ${m.buttons} buttons, drawn ${m.drawn}${m.note ? ' (noted)' : ''}`;
                    if (m.overlaps.length || m.offScreen.length || m.small.length || m.buttons !== (preset === 'arcade' || preset === 'tilt' ? 8 : 6)) bad++; // five weapons and the nitro; BOOST and BRAKE where no stick does the throttle
                    if (!(m.seen.objective && m.seen.ace && m.seen.hint)) seenAll = false;
                    if (m.flown !== preset) flownRight = false;
                    // the chosen size stays what the slider says; the overlay draws less where the screen cannot hold it, and Settings says so
                    const expected = size > 1 ? Math.min(size, width === 844 ? 1.14 : 1.02) : size;
                    if (m.drawn !== expected || (expected < size) !== /drawn at/.test(m.note)) bad++;
                }
            }
            if (errors.length) bad++;
            await ctx.close();
        }
        return { bad, seenAll, flownRight, table, pass: bad === 0 && seenAll && flownRight };
    }, { query: '?autostart&invulnerable' }),
    // POL-02 / PAD-03: the hint for every input — a phone preset, a gamepad with its own button names, one Joy-Con.
    // It follows a change of input in mid-flight, counts flight time only (not frames, not pauses), never blocks a
    // stick, and comes back when Settings → Show controls hint again asks for it.
    hintModes: Object.assign(async page => {
        const gameUrl = page.url();
        /** Give a page its own look at the hint: __hint() (state, text, what is on screen) and __frames(n). */
        const arm = p => p.evaluate(async () => {
            const { state } = await import('./src/state.js'), { settings } = await import('./src/core/settings.js');
            const { _hintState } = await import('./src/ui/firstFlightHint.js'), { inputMode } = await import('./src/controls/inputMode.js');
            const el = document.getElementById('first-flight-hint');
            window.__state = state;
            window.__frames = n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
            window.__hint = () => ({
                ..._hintState(), displayed: !!el && getComputedStyle(el).display !== 'none', text: el?.textContent ?? '', lines: [...(el?.querySelectorAll('li') ?? [])].map(li => li.textContent),
                seen: settings.hintsSeen, stored: JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}').hintsSeen ?? null, mode: inputMode().kind,
                paused: state.isPaused, elapsed: state._gameElapsed, focusInside: !!el?.contains(document.activeElement),
                notes: [...document.querySelectorAll('.kill-notif')].map(n => n.textContent),
            });
        });
        const look = p => p.evaluate(() => window.__hint());
        /** Wait (15 s at most) until the game's frame loop has made `test(hint)` true; then the hint as it stands. */
        const until = async (p, test) => {
            const ok = await p.waitForFunction(`(${test})(window.__hint())`, null, { timeout: 15000 }).then(() => true, () => false);
            return { ...(await look(p)), ok };
        };
        /** One press of a pad button through the game's own frame loop (three frames down, three up). */
        const tap = (p, button) => p.evaluate(async button => { window.__press(button); await window.__frames(3); window.__press(button, false); await window.__frames(3); }, button);
        /** Another page of the game, in a context of its own. */
        const open = async (context, query, padIds = null) => {
            const ctx = await page.context().browser().newContext({ viewport: { width: 1440, height: 900 }, ...context }), other = await ctx.newPage(), errors = [];
            other.on('pageerror', e => errors.push(e.message));
            await other.addInitScript(HINT_ASKED);
            if (padIds) await other.addInitScript(PAD_INIT, padIds);
            await other.goto(new URL(`/index.html${query}`, gameUrl).href, { waitUntil: 'load' });
            await arm(other);
            return { other, ctx, errors };
        };
        const SETTLE = 300; // ms: a key this long after gamepad input is a key press of its own (inputMode.js)

        // --- a desktop with a DualSense: keyboard first, the pad's hint from its first press ---
        await page.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('hintsSeen', ''); }); // asked for
        await arm(page);
        const kbmFirst = await until(page, 'h => h.displayed && h.kind === "kbm"');
        await tap(page, 1);                              // the right face button: nothing in flight on the Arcade layout
        const padHint = await until(page, 'h => h.displayed && h.kind === "pad"');
        const switched = kbmFirst.ok && kbmFirst.text.includes('Space guns') && kbmFirst.seen === ''
            && padHint.ok && padHint.mode === 'pad' && ['R2 guns', 'L2 missiles', '✕ napalm', 'Options pause', 'Left stick: pitch and roll'].every(part => padHint.text.includes(part))
            && !padHint.text.includes('Space') && padHint.seen === '' && padHint.lines.length >= 3 && padHint.lines.length <= 6;

        // paused: not on screen, and its time stands still; resumed: back for the time that is left
        await tap(page, 9);                              // Options pauses
        const paused = await until(page, 'h => h.paused');
        await page.evaluate(() => window.__frames(6));
        const stillPaused = await look(page);
        await tap(page, 9);
        const resumed = await until(page, `h => !h.paused && h.displayed && h.seconds > ${paused.seconds}`);
        const pausing = paused.ok && !paused.displayed && paused.showing && paused.kind === 'pad' && stillPaused.seconds === paused.seconds && !stillPaused.displayed && stillPaused.seen === ''
            && resumed.ok && resumed.kind === 'pad' && resumed.seconds < 12;

        // 13 simulated seconds later it has left by itself — whatever the frame rate was — and only this mode is seen
        await page.evaluate(() => { window.__state._gameElapsed += 13 * 60; });
        const ranOut = await until(page, 'h => !h.showing');
        await page.waitForTimeout(SETTLE);
        await page.keyboard.press('ShiftLeft');          // back on the keyboard: its hint was replaced, never seen
        const kbmAgain = await until(page, 'h => h.displayed && h.kind === "kbm"');
        await page.keyboard.press('Enter');              // Enter is "Got it"
        const entered = await until(page, 'h => !h.showing');
        const timedOut = ranOut.ok && !ranOut.displayed && ranOut.seen === 'pad' && ranOut.stored === 'pad'
            && kbmAgain.ok && kbmAgain.text.includes('Space guns') && kbmAgain.seconds < 12 && kbmAgain.seen === 'pad'
            && entered.ok && !entered.displayed && entered.seen === 'kbm,pad' && !entered.paused;

        // Settings → Show controls hint again: every mode is unseen, and the hint is up on the next flight frames
        await page.evaluate(async () => { const s = await import('./src/game/session.js'); s.setPaused(true); s.openSettings(); });
        await page.click('#settings-dialog [data-action="reset-hints"]', { timeout: 5000 }).catch(() => {}); // no button: the checks below say so
        const asked = await look(page);
        await page.evaluate(async () => { const s = await import('./src/game/session.js'); s.closeSettings(); s.setPaused(false); });
        const again = await until(page, 'h => h.displayed');
        const showAgain = asked.seen === '' && asked.stored === '' && !asked.displayed && asked.notes.some(text => /controls hint will show/i.test(text))
            && again.ok && again.kind === 'kbm' && again.seconds < 12;

        // --- one Joy-Con held sideways: its own compact layout, by position ---
        const j = await open({}, '?autostart&invulnerable', [PAD_IDS.joyConR]);
        await until(j.other, 'h => h.displayed && h.kind === "kbm"');
        await tap(j.other, 0);                           // the bottom button: boost
        const joyHint = await until(j.other, 'h => h.displayed && h.kind === "pad"');
        const joyCon = joyHint.ok && ['SR guns', 'SL missiles', 'bottom button to boost', 'Stick: pitch and roll'].every(part => joyHint.text.includes(part))
            && joyHint.lines.every(line => !/right stick|d-pad/i.test(line)) && joyHint.lines.length >= 3 && joyHint.lines.length <= 6 && j.errors.length === 0;
        await j.ctx.close();

        // --- a phone: the preset's hint, clear of every control, and a tap on it is Got it ---
        const t = await open(PHONE, '?autostart&invulnerable');
        await t.other.evaluate(async () => { (await import('./src/core/settings.js')).setSetting('fullHud', true); }); // clear of every panel there is
        const phoneHint = await until(t.other, 'h => h.displayed && h.kind === "touch"');
        const onPhone = await t.other.evaluate(async () => {
            const { touchAxes, updateTouchAxes } = await import('./src/ui/touch.js');
            const hint = document.getElementById('first-flight-hint').getBoundingClientRect(), stick = document.querySelector('#touch-controls .tc-left');
            const apart = sel => { // true when the hint and that control do not share a pixel
                const el = document.querySelector(sel);
                if (!el || getComputedStyle(el).display === 'none') return null;
                const r = el.getBoundingClientRect();
                return r.width === 0 || r.right <= hint.left || r.left >= hint.right || r.bottom <= hint.top || r.top >= hint.bottom;
            };
            const clear = Object.fromEntries(['.tc-left', '.tc-right', '.tc-boost', '.tc-weapons', '.tc-system', '#objective', '#minimap-container', '#ammo-hud', '#motion-indicator', '#player-stats'].map(sel => [sel, apart(sel)]));
            // push the stick to the right while the hint is up
            const r = stick.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            const send = (type, cx) => {
                const touch = new Touch({ identifier: 1, target: stick, clientX: cx, clientY: y }), held = type === 'touchend' ? [] : [touch];
                stick.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [touch], touches: held, targetTouches: held }));
            };
            send('touchstart', x); send('touchmove', x + r.width / 3);
            updateTouchAxes();
            const roll = touchAxes.roll;
            send('touchend', x + r.width / 3);
            return { clear, roll, overlay: document.getElementById('touch-controls').dataset.preset, centre: [hint.left + hint.width / 2, hint.top + hint.height / 2], box: [hint.left, hint.top, hint.right, hint.bottom].map(Math.round), still: window.__hint().displayed };
        });
        await t.other.touchscreen.tap(onPhone.centre[0], onPhone.centre[1]);
        const tapped = await until(t.other, 'h => !h.showing');
        // the Pro wheels: another hint, with no BOOST to name; and a preset that is not live describes what is flown
        const pro = await t.other.evaluate(async () => {
            (await import('./src/core/settings.js')).setSetting('hintsSeen', '');
            (await import('./src/controls/controls.js')).setControls({ touch: { preset: 'pro' } });
            await window.__frames(4);
            return window.__hint();
        });
        const flown = await t.other.evaluate(async () => {
            const { hintLines } = await import('./src/controls/prompts.js'), { settings } = await import('./src/core/settings.js');
            (await import('./src/controls/controls.js')).setControls({ touch: { preset: 'tilt' } }); // no motion access on this page: the stick is flown
            await window.__frames(4);
            const overlay = document.getElementById('touch-controls').dataset.preset;
            return { overlay, lines: window.__hint().lines, expected: hintLines('touch', { preset: overlay, wheels: settings.touchWheels }) };
        });
        const phone = phoneHint.ok && phoneHint.mode === 'touch' && phoneHint.text.includes('BOOST') && phoneHint.text.includes('GUN') && onPhone.overlay === 'arcade'
            && onPhone.roll > 0.2 && onPhone.still && Object.values(onPhone.clear).every(v => v !== false) && onPhone.clear['.tc-left'] === true && onPhone.clear['.tc-weapons'] === true
            && tapped.ok && !tapped.displayed && tapped.seen === 'touch' && !tapped.focusInside
            && pro.displayed && pro.kind === 'touch' && pro.text.includes('Left wheel') && pro.text.includes('Right wheel') && !pro.text.includes('BOOST')
            && JSON.stringify(flown.lines) === JSON.stringify(flown.expected) && flown.lines.length >= 3 && t.errors.length === 0;
        await t.ctx.close();

        const pass = switched && pausing && timedOut && showAgain && joyCon && phone;
        return { switched, pausing, timedOut, showAgain, joyCon, phone, pass, pad: padHint.lines, seconds: [paused.seconds, stillPaused.seconds, resumed.seconds], seen: [ranOut.seen, entered.seen, asked.seen],
            joy: joyHint.lines, touch: phoneHint.lines, clear: onPhone.clear, box: onPhone.box, roll: onPhone.roll, pro: pro.lines, flown: [flown.overlay, flown.lines[0]], errors: [...j.errors, ...t.errors] };
    }, { query: '?autostart&invulnerable', init: PAD_INIT, initArg: [PAD_IDS.dualSense] }),
    // POL-01: Settings → Reduced motion. On: tubes stop drifting and swaying and hearts stop swirling and turning
    // with their constellation — where they are, not back at their start — while hearts still bob. Off: they move
    // on from where they stood. The choice applies at once (body.reduced-motion / body.motion-on) and is stored.
    reducedMotion: Object.assign(async page => {
        await worldReady(page);
        const armed = await armMotion(page);
        if (armed.error) return { error: armed.error, pass: false };

        // the default (Auto, no system preference): everything moves, no class, nothing stored
        const a = await motionSample(page), b = await flyOn(page), lookAuto = await motionLook(page);
        const moving = b.flew && b.there && !sameNumbers(a.tube, b.tube) && !sameNumbers(a.orb, b.orb) && (a.heart[0] !== b.heart[0] || a.heart[2] !== b.heart[2])
            && !b.reduced && !b.motionOn && b.setting === 'auto' && b.stored === null;

        // On, from the Settings select: at once, stored, and they hold the place they had at that moment
        const on = await pickMotion(page, 'on');
        await backToFlight(page);
        const c = await flyOn(page), d = await flyOn(page), lookOn = await motionLook(page);
        const applied = on.picked && on.reduced && !on.motionOn && on.setting === 'on' && on.stored === 'on';
        const flat = s => [s.heart[0], s.heart[2], s.orb[0], s.orb[2]];
        const held = c.flew && d.flew && d.there && d.reduced && sameNumbers(on.tube, c.tube) && sameNumbers(c.tube, d.tube) && !sameNumbers(c.tube.slice(0, 3), armed.home)
            && sameNumbers(flat(on), flat(c)) && sameNumbers(flat(c), flat(d));
        const bobbing = c.heart[1] !== d.heart[1] && c.orb[1] !== d.orb[1];

        // the clock that moves them stands still too: ten simulated seconds of effects later they have not stirred,
        // and with motion back on the next step is a step along the loop — not a jump to where the loop would be by now
        const stood = await page.evaluate(async () => {
            const { updateEffects } = await import('./src/effects/effects.js');
            for (let i = 0; i < 600; i++) updateEffects(1);
            return window.__motion.sample();
        });
        const off = await pickMotion(page, 'off');
        const step = await page.evaluate(async () => {
            const { updateEffects } = await import('./src/effects/effects.js');
            const from = window.__motion.sample().tube;
            updateEffects(1);
            const to = window.__motion.sample().tube;
            return Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
        });
        await backToFlight(page);
        const e = await flyOn(page), lookOff = await motionLook(page);
        const resumed = sameNumbers(stood.tube, d.tube) && sameNumbers(flat(stood), flat(d))
            && off.picked && !off.reduced && off.motionOn && off.setting === 'off' && off.stored === 'off' && sameNumbers(off.tube, d.tube)
            && step > 0 && step < 1 && e.flew && !e.reduced && !sameNumbers(e.tube, off.tube) && (e.heart[0] !== off.heart[0] || e.heart[2] !== off.heart[2]);

        // the camera and the alerts follow the same switch, read live: 88° and the game's own pulse, scale-in and
        // blinking by default and with Off; 80°, a steady tint, no scale-in and steady warnings with On
        const calmer = livelyLook(lookAuto) && b.fast === 88 && calmLook(lookOn) && on.fast === 80 && livelyLook(lookOff) && off.fast === 88;

        // the setting is checked: only auto, on and off — any other value is refused, and a bad stored one loads as Auto
        const refused = await page.evaluate(async () => {
            const { setSetting, settings } = await import('./src/core/settings.js');
            const after = ['always', 'ON', '', 'toString', 1, true, null].map(value => { setSetting('reducedMotion', value); return settings.reducedMotion; });
            localStorage.setItem('vibepilot_settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('vibepilot_settings')), reducedMotion: 'always' }));
            return after;
        });
        await page.reload({ waitUntil: 'load' });
        const reloaded = await armMotion(page);
        const fresh = reloaded.error ? { setting: reloaded.error } : await motionSample(page);
        const checked = refused.every(value => value === 'off') && fresh.setting === 'auto' && fresh.reduced === false && fresh.motionOn === false && fresh.fast === 88;

        const pass = moving && applied && held && bobbing && resumed && calmer && checked;
        return { moving, applied, held, bobbing, resumed, calmer, checked, pass, ...armed, step, tube: [a.tube, b.tube, on.tube, d.tube, e.tube].map(t => t.slice(0, 3).map(Math.round).join()),
            heartY: [c.heart[1], d.heart[1]], classes: [b, on, off].map(s => `${s.setting}:${s.reduced ? 'reduced' : ''}${s.motionOn ? 'motion-on' : ''}`), stored: [b.stored, on.stored, off.stored],
            refused, reloaded: fresh.setting, looks: [lookAuto, lookOn, lookOff].map(lookNote) };
    }, { query: '?autostart&seed=4242&invulnerable' }),
    // POL-01: a system that asks for reduced motion (prefers-reduced-motion: reduce). Auto, the default, follows it:
    // the page loads calm — tubes at their start place, 80°, steady alerts, also from the style sheet alone, before
    // any script has run. Off is the player's own choice and brings the motion back; Auto calms it again; and Auto
    // follows the system when its preference changes while the page is open.
    reducedMotionOs: Object.assign(async page => {
        await worldReady(page);
        const armed = await armMotion(page);
        if (armed.error) return { error: armed.error, pass: false };
        const classes = s => `${s.setting}:${s.reduced ? 'reduced' : ''}${s.motionOn ? 'motion-on' : ''}`;
        const flat = s => [s.heart[0], s.heart[2], s.orb[0], s.orb[2]];

        const a = await motionSample(page), b = await flyOn(page), lookAuto = await motionLook(page);
        await page.evaluate(() => document.body.classList.remove('reduced-motion')); // as on the first paint: no script has set a class yet
        const lookBare = await motionLook(page);
        await page.evaluate(() => document.body.classList.add('reduced-motion'));
        const follows = b.flew && b.there && a.reduced && !a.motionOn && a.setting === 'auto' && a.stored === null && a.fast === 80
            && sameNumbers(a.tube, armed.loop0) && armed.apart > 5 && sameNumbers(a.tube, b.tube) && sameNumbers(flat(a), flat(b)) && a.heart[1] !== b.heart[1]
            && calmLook(lookAuto) && calmLook(lookBare);

        const off = await pickMotion(page, 'off');
        // WR-05: Off after a page that loaded reduced: the first step of the tube and of the heart is a step along the loop, not a jump onto it
        const first = await page.evaluate(async () => {
            const { updateEffects } = await import('./src/effects/effects.js');
            const from = window.__motion.sample();
            updateEffects(1);
            const to = window.__motion.sample();
            const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
            return { tube: dist(from.tube, to.tube), orb: dist(from.orb, to.orb), heart: Math.hypot(to.heart[0] - from.heart[0], to.heart[2] - from.heart[2]) };
        });
        const smooth = first.tube > 0 && first.tube < 1 && first.heart > 0 && first.heart < 1 && first.orb < 5;
        await backToFlight(page);
        const c = await flyOn(page), lookOff = await motionLook(page);
        const overrides = smooth && off.picked && !off.reduced && off.motionOn && off.setting === 'off' && off.stored === 'off' && off.fast === 88
            && c.flew && !sameNumbers(c.tube, off.tube) && (c.heart[0] !== off.heart[0] || c.heart[2] !== off.heart[2]) && livelyLook(lookOff);

        const auto = await pickMotion(page, 'auto');
        await backToFlight(page);
        const d = await flyOn(page), e = await flyOn(page), lookBack = await motionLook(page);
        const restored = auto.picked && auto.reduced && !auto.motionOn && auto.setting === 'auto' && auto.stored === 'auto' && auto.fast === 80
            && d.flew && e.flew && sameNumbers(auto.tube, d.tube) && sameNumbers(d.tube, e.tube) && sameNumbers(flat(d), flat(e)) && calmLook(lookBack);

        // the system's preference changes while the page is open: Auto follows it both ways, with no reload
        const hasClass = want => page.waitForFunction(`document.body.classList.contains('reduced-motion') === ${want}`, null, { timeout: 15000 }).then(() => true, () => false);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const lifted = await hasClass(false), f = await motionSample(page);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const asked = await hasClass(true), g = await motionSample(page);
        const live = lifted && !f.reduced && !f.motionOn && f.fast === 88 && asked && g.reduced && !g.motionOn && g.fast === 80 && g.setting === 'auto';

        const pass = follows && overrides && restored && live;
        return { follows, overrides, restored, live, smooth, first, pass, ...armed, tube: [a.tube, b.tube, off.tube, c.tube, e.tube].map(t => t.slice(0, 3).map(Math.round).join()),
            classes: [a, off, auto, f, g].map(classes), stored: [a.stored, off.stored, auto.stored], looks: [lookAuto, lookBare, lookOff, lookBack].map(lookNote) };
    }, { query: '?autostart&seed=4242&invulnerable', context: { reducedMotion: 'reduce' } }),
    // SIM-03: single-player Ace Hunt flies exactly as recorded in tests/fixtures/ace-trace.json (same seed, every
    // tier). Each tier is flown twice on fresh loads first: the harness must be deterministic before it is a gate.
    aceTrace: Object.assign(async page => {
        const url = page.url();
        const tiers = {};
        for (const tier of TRACE_TIERS) {
            const first = await recordAceTrace(page, url, tier), second = await recordAceTrace(page, url, tier);
            if (!first.samples || !second.samples) return { tier, error: first.error ?? second.error, pass: false };
            const unstable = traceDiff(first.samples, second.samples);
            if (unstable) return { tier, nondeterministic: unstable, pass: false };
            tiers[tier] = first.samples;
        }
        const counts = Object.fromEntries(Object.entries(tiers).map(([t, s]) => [t, s.length]));
        if (process.env.ACE_TRACE_RECORD === '1') {
            await mkdir(new URL('.', TRACE_FIXTURE), { recursive: true });
            await writeFile(TRACE_FIXTURE, formatTrace({ seed: TRACE_MAP_SEED, traceSeed: TRACE_SEED, steps: TRACE_STEPS, every: TRACE_EVERY, tiers }));
            return { recorded: counts, pass: true };
        }
        let golden;
        try { golden = JSON.parse(await readFile(TRACE_FIXTURE, 'utf8')); } catch (e) { return { error: `fixture missing or unreadable: ${e.message}`, pass: false }; }
        if (golden.seed !== TRACE_MAP_SEED || golden.traceSeed !== TRACE_SEED || golden.steps !== TRACE_STEPS || golden.every !== TRACE_EVERY) {
            return { error: 'fixture recorded with other trace settings', fixture: { seed: golden.seed, traceSeed: golden.traceSeed, steps: golden.steps, every: golden.every }, pass: false };
        }
        for (const tier of TRACE_TIERS) {
            const expected = golden.tiers?.[tier];
            if (!Array.isArray(expected)) return { tier, error: 'tier missing from the fixture', pass: false };
            if (expected.length < TRACE_MIN_SAMPLES) return { tier, error: `fixture tier has ${expected.length} samples (< ${TRACE_MIN_SAMPLES})`, pass: false };
            const diff = traceDiff(expected, tiers[tier]);
            if (diff) return { tier, ...diff, pass: false };
        }
        return { samples: counts, pass: true };
    }, { query: '?seed=4242&invulnerable&terrain=old' }), // = TRACE_MAP_SEED, on the ground the fixture was recorded over; no autostart: the world waits for Start until the probe drives it
    // The start menu builds no world (game/worldLoad.js): Start does, or "Show map", and a map chosen in the menu shows itself.
    // However long the menu was open and whatever was looked at there, a seed gives the same map.
    worldWaitsForStart: Object.assign(async page => {
        const read = () => page.evaluate(async () => {
            if (!('THREE' in window)) return { alone: true, awaiting: true, units: 0, islets: 0, map: '', button: document.querySelector('[data-map="look"]').offsetParent !== null, meta: document.querySelector('.map-meta').textContent, hangar: !document.querySelector('[data-action="hangar"]').disabled };
            const { baseMarkers, groundUnits, obstacles } = await import('./src/entities/registry.js'), { islets } = await import('./src/world/world.js'), { state } = await import('./src/state.js');
            const at = ({ position: p }) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`; // of what stands still: one of these pages is flying
            return { units: groundUnits.length, islets: islets.length, awaiting: state.awaitingStart, map: `${islets.map(i => `${i.x.toFixed(3)},${i.z.toFixed(3)}`).join(';')}|${[...baseMarkers, ...obstacles].map(at).join(';')}`,
                button: document.querySelector('[data-map="look"]').offsetParent !== null, meta: document.querySelector('.map-meta').textContent, hangar: !document.querySelector('[data-action="hangar"]').disabled, hidden: document.getElementById('start-menu').hidden };
        });
        const built = () => page.waitForFunction(() => document.querySelector('[data-map="look"]').hidden, null, { timeout: 60000 });
        const hangar = () => page.waitForSelector('#start-menu [data-action="hangar"]:not(:disabled)');
        await hangar();
        const bare = await read();
        await page.click('#start-menu [data-action="hangar"]');   // fetches the game, and makes three.js objects of its own
        await page.waitForSelector('#hangar .plane-preview-canvas', { timeout: 60000 });
        await page.waitForTimeout(500);
        await page.evaluate(async () => (await import('./src/ui/hangar.js')).closeHangar());
        const menu = await read();
        const said = await page.evaluate(() => { const b = document.querySelector('#start-menu [data-action="start"]'); b.click(); b.click(); return b.textContent; });
        await page.waitForFunction(() => document.getElementById('start-menu').hidden, null, { timeout: 60000 });
        const flown = await read();
        await page.goto(page.url().replace(/\?.*$/, '?seed=4242'), { waitUntil: 'load' });
        await hangar();
        await page.click('[data-map="look"]');
        await built();
        const shown = await read();
        await page.evaluate(async () => { const { restart } = await import('./src/game/session.js'); setTimeout(() => restart({ sameMap: true })); }); // "Replay this map"
        await page.waitForURL(/autostart/); await built();
        const replayed = await read();
        await page.goto(page.url().replace(/\?.*$/, '?seed=4242'), { waitUntil: 'load' });
        await hangar();
        await Promise.all([page.waitForURL(/seed=4243/), page.click('[data-map="next"]')]);
        await built();                                            // chosen here: nobody has to ask
        const next = await read();
        await page.reload({ waitUntil: 'load' });
        await hangar(); await page.waitForTimeout(300);
        const again = await read();                               // only once
        const waits = m => m.awaiting && m.units === 0 && m.islets === 0 && m.button && m.hangar, short = m => ({ ...m, map: m.map.length });
        const pass = bare.alone && waits(bare) && !menu.alone && waits(menu) && menu.meta === '#4242' && said === 'Loading…' && !flown.awaiting && flown.hidden && flown.units > 20
            && shown.awaiting && shown.map === flown.map && replayed.map === flown.map && !replayed.awaiting && !shown.button && /islands/.test(shown.meta) && next.awaiting && next.units > 20 && next.map !== shown.map && waits(again) && again.alone;
        return { menu: short(menu), said, flown: short(flown), sameMap: [shown.map === flown.map, replayed.map === flown.map], shown: short(shown), next: short(next), again: short(again), pass };
    }, { query: '?seed=4242', menuAlone: true }),
    // The start menu without a game behind it (src/boot.js): no three.js, no canvas, none of the flight's displays in sight, also once the
    // game has come (the Hangar's plane needs it); Settings, a remark (U), "For kids", the co-pilot and the gamepad work there all the same.
    // Then a file of the game that does not arrive: the menu says so and stays, and the next Start tries on a new page
    menuAlone: Object.assign(async page => {
        const up = () => page.waitForSelector('#start-menu [data-action="hangar"]:not(:disabled)');
        const seen = () => page.evaluate(() => {
            const shown = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility === 'visible' && s.display !== 'none' && Number(s.opacity) > 0; };
            return { game: 'THREE' in window, canvases: document.querySelectorAll('body > canvas').length, displays: [...document.body.children].filter(el => !el.matches('.menu-screen, script, #rotate-prompt') && [el, ...el.querySelectorAll('*')].some(shown)).map(el => el.id || el.className || el.tagName) };
        });
        const open = id => page.evaluate(id => { const el = document.getElementById(id); return !!el && !el.hidden; }, id);
        /** Press one button of the fake pad and let it go, over some of the page's own frames. */
        const press = b => page.evaluate(async b => {
            const frames = () => new Promise(r => { let n = 0; const f = () => (++n < 5 ? requestAnimationFrame(f) : r()); f(); }), pad = window.__pads[0];
            for (const on of [true, false]) { pad.buttons[b].pressed = on; pad.buttons[b].value = on ? 1 : 0; pad.timestamp = performance.now(); await frames(); }
            return document.activeElement?.dataset.action ?? document.activeElement?.dataset.value ?? null;
        }, b);
        await up();
        const bare = await seen();
        await page.click('#start-menu [data-action="settings"]');
        const settings = await open('settings-dialog') && await page.locator('#settings-keys [data-key-row]').count() > 10;
        await page.keyboard.press('Escape');
        const settingsShut = !(await open('settings-dialog'));
        await page.keyboard.press('u');
        const remark = await open('feedback');
        await page.keyboard.press('Escape');
        await page.click('#start-menu [data-action="kids"]'); await page.click('#start-menu [data-action="copilot"]');
        const switches = await page.evaluate(() => ({ kids: document.body.classList.contains('kids'), copilot: document.querySelector('[data-action="copilot"]').textContent }));
        await page.click('#start-menu [data-action="kids"]');
        await page.evaluate(() => { window.__pads = [{ index: 0, id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', connected: true, mapping: 'standard', timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; document.querySelector('#start-menu [data-action="start"]').focus(); });
        const pad = [await press(14), (await press(15), await press(15))];  // the D-pad: to Conquest, over Plot, and back to Start
        const still = await seen();
        await page.click('#start-menu [data-action="hangar"]');
        await page.waitForSelector('#hangar .plane-preview-canvas', { timeout: 60000 });
        await page.keyboard.press('Escape');
        const behind = await seen();                                    // the game is there now, and nothing of it shows
        await page.evaluate(() => { window.__pads = []; });

        await page.route('**/src/player/flight.js', route => route.abort());
        await page.reload({ waitUntil: 'load' }); await up();
        await page.click('#start-menu [data-action="start"]');
        await page.waitForFunction(() => document.querySelector('#start-menu .mode-note').textContent !== '', null, { timeout: 30000 });
        const lost = await page.evaluate(() => ({ note: document.querySelector('#start-menu .mode-note').textContent, start: document.querySelector('#start-menu [data-action="start"]').textContent, shown: !document.getElementById('start-menu').hidden }));
        await page.unroute('**/src/player/flight.js');
        await Promise.all([page.waitForURL(/autostart/), page.click('#start-menu [data-action="start"]')]);
        const flies = await page.waitForFunction(() => 'THREE' in window && document.getElementById('start-menu').hidden && !document.body.classList.contains('at-menu'), null, { timeout: 60000 }).then(() => true, () => false);

        const alone = m => !m.game && m.canvases === 0 && m.displays.length === 0;
        const pass = alone(bare) && settings && settingsShut && remark && switches.kids && switches.copilot === 'Co-pilot: normal' && pad[0] !== 'start' && pad[1] === 'start' && alone(still)
            && behind.game && behind.displays.length === 0 && /did not arrive/.test(lost.note) && lost.start === 'Start' && lost.shown && flies;
        return { bare, settings, settingsShut, remark, switches, pad, still, behind, lost, flies, pass };
    }, { query: '?seed=4242', menuAlone: true, init: () => { window.__pads = []; navigator.getGamepads = () => window.__pads; } }),
    // The start menu (ui/startFlow.js), one screen: looking at an entry shows its brief, a click chooses it, another one or
    // Start flies it. A Toybox place is loaded only then, straight into the flight. A room page has only Start.
    startFlow: Object.assign(async page => {
        const ready = async ({ units = true } = {}) => {
            if (units) await worldReady(page); // the Toybox has no enemies yet
            await page.waitForFunction(() => !document.getElementById('splash-screen') && document.querySelector('[data-action="hangar"]')?.disabled === false, null, { timeout: 30000 });
        };
        const look = () => page.evaluate(async () => {
            const menu = document.getElementById('start-menu'), { settings } = await import('./src/core/settings.js'), { state } = await import('./src/state.js');
            return {
                focus: document.activeElement?.dataset?.action ?? null, freaky: settings.freakyMode, awaiting: state.awaitingStart, search: location.search,
                map: [...menu.querySelectorAll('[data-action="map-kind"][aria-pressed="true"]')].map(b => b.dataset.value).join(),
                entries: [...menu.querySelectorAll('[data-action="entry"]')].map(b => b.dataset.value).join(),
                pressed: [...menu.querySelectorAll('[data-action="entry"][aria-pressed="true"]')].map(b => b.dataset.value).join(),
                brief: menu.querySelector('.brief-name').textContent, facts: Object.fromEntries([...menu.querySelectorAll('.brief-facts dt')].map(dt => [dt.textContent, dt.nextElementSibling.textContent])),
                start: menu.querySelector('[data-action="start"]').textContent, picker: menu.querySelector('.map-pick').offsetParent !== null, note: menu.querySelector('.mode-note').textContent,
                summary: menu.querySelector('.start-summary').textContent, listShown: menu.querySelector('.entry-list').offsetParent !== null,
            };
        });
        const entry = id => `#start-menu [data-action="entry"][data-value="${id}"]`;
        await ready();
        const first = await look();                                    // on Start, Conquest chosen
        await page.hover(entry('plot'));
        const over = await look();                                     // only looked at
        await page.mouse.move(2, 2);
        const away = await look();
        await page.click(entry('plot'));
        const plot = await look();                                     // chosen: Freaky mode on
        await page.click(entry('tdm'));
        const online = await look();                                   // an online mode is chosen like any other: nothing is asked of a server yet
        await page.click('#start-menu [data-action="map-kind"][data-value="toybox"]');
        const toys = await look();                                     // the same page, the other list
        await page.hover(entry('lake'));
        const lake = await look();
        await page.click(entry('gamer'));
        const gamer = await look();
        const islands = first.focus === 'start' && first.map === 'islands' && first.entries === 'conquest,plot,tdm,ctf,coop,pvp,skies,rotation' && first.pressed === 'conquest' && first.brief === 'Conquest' && first.picker
            && over.brief === 'Plot' && !over.freaky && over.pressed === 'conquest' && away.brief === 'Conquest'
            && plot.freaky && plot.pressed === 'plot' && plot.brief === 'Plot' && online.pressed === 'tdm' && online.start === 'Rooms ▶' && online.awaiting && !online.note;
        const toybox = toys.map === 'toybox' && toys.search === first.search && !toys.picker && toys.entries.startsWith('tale,room,sandbox,')
            && lake.brief === 'The lake jetty' && lake.facts['You are in'] === 'SubmarineMotor boatJet' && !!lake.facts.Goal && !!lake.facts.Against && lake.facts.Best === 'Not flown yet'
            && gamer.pressed === 'gamer' && gamer.start === 'Start' && gamer.search === first.search;

        // Another click on the chosen place: its page, already in the air. From there "Main menu" comes back to it
        await Promise.all([page.waitForURL(/toybox=gamer/), page.click(entry('gamer'))]);
        await page.waitForFunction(async () => (await import('./src/state.js')).state.awaitingStart === false, null, { timeout: 30000 });
        const flown = await look();
        await page.goto(page.url().replace(/\?.*$/, ''), { waitUntil: 'load' }); // a page without a map: the one used last
        await ready();
        const again = await look();
        await page.click('#start-menu [data-action="map-kind"][data-value="islands"]');
        await page.click(entry('conquest'));
        await startFlight(page);
        const flying = await look();
        const flights = !flown.awaiting && !/seed/.test(flown.search) && again.awaiting && again.map === 'toybox' && again.pressed === 'gamer' && again.focus === 'start'
            && flying.awaiting === false && !flying.freaky && !/toybox/.test(flying.search);

        // A room page (nothing listens on port 9): only Start and the room's own line, no way to the Plot
        await page.goto(page.url().replace(/\?.*$/, '') + '?mp=ws://127.0.0.1:9/&mode=ctf&room=probe', { waitUntil: 'load' });
        await page.waitForFunction(() => document.querySelector('#start-menu .start-summary').textContent.includes('probe'), null, { timeout: 30000 });
        const locked = await look();
        const roomPage = !locked.listShown && locked.start === 'Start' && locked.summary === 'Capture the flag · room probe';

        return { islands, toybox, flights, roomPage, pass: islands && toybox && flights && roomPage, first, over, plot, online, toys, lake, gamer, flown, again, flying, locked };
    }, { query: '?seed=42', menuAlone: true }),
};

const unknown = only.filter(name => !probes[name]);
if (unknown.length) { console.error(`Unknown probe(s): ${unknown.join(', ')}. Available: ${Object.keys(probes).join(', ')}`); process.exit(2); }

const server = await startServer(Number(process.env.PORT) || 0); // 0 = any free port
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const tap = process.env.PROBE_TAP === '1';
let ran = 0, failed = 0;
try {
    for (const [name, probe] of Object.entries(probes)) {
        if (only.length && !only.includes(name)) continue;
        // a fresh context per probe (what browser.newPage() gave), so a probe can ask for a phone, reduced motion, …
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(probe.context ?? {}) });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        if (probe.init) await page.addInitScript(probe.init, probe.initArg);
        await page.goto(`${base}/index.html${probe.query ?? '?autostart'}`, { waitUntil: 'load' }); // most probes skip the start menu
        if (!probe.menuAlone) await gameReady(page);
        await page.waitForTimeout(1200);
        let result, broke = '';
        try { result = await probe(page); } catch (e) { result = { error: e.message, pass: false }; broke = ' (probe error)'; }
        if (errors.length) { if (result.pass) broke = ' (page error)'; result.pageErrors = errors; result.pass = false; }
        ran++;
        if (!result.pass) failed++;
        console.log(`${result.pass ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(result)}`);
        // TAP: a probe that threw, or failed only on a page error, never failed one of its own checks — it is named apart
        if (tap) console.log(`${result.pass ? 'ok' : 'not ok'} ${ran} - ${name}${broke}`);
        await ctx.close();
    }
} finally {
    await browser.close();
    server.close();
}
if (tap) console.log(`# tests ${ran}
# pass ${ran - failed}
# fail ${failed}`);
process.exit(failed ? 1 : 0);
