/**
 * Graphics quality (Settings → Graphics): how much of the scene is drawn, and at what resolution.
 *
 *   low      software rendering and very weak GPUs: no antialiasing, no shadows, plain water, few trees
 *   medium   phones and tablets: antialiasing, animated water, no shadows
 *   high     desktops: sun shadows, dense forests, full resolution up to 2×
 *   auto     picks one of the three from the device, then lowers the resolution while frames run late and raises it
 *            again when there is time to spare
 *
 * ?graphics=low|medium|high forces a level for one page (tests, screenshots).
 */
import { onSettingChange, settings } from './settings.js';

export const GRAPHICS_LEVELS = Object.freeze({
    low:    Object.freeze({ name: 'low',    antialias: false, pixelRatio: 1,   shadows: 0,    trees: 0.3,  treeRange: 620,  labelRange: 420, particles: 0.5,  detail: false }),
    medium: Object.freeze({ name: 'medium', antialias: true,  pixelRatio: 1.5, shadows: 0,    trees: 0.65, treeRange: 950,  labelRange: 520, particles: 0.8,  detail: true }),
    high:   Object.freeze({ name: 'high',   antialias: true,  pixelRatio: 2,   shadows: 2048, trees: 1,    treeRange: 1400, labelRange: 620, particles: 1,    detail: true }),
});

/** The level that suits this device: by the renderer's name when the browser tells it, else by the kind of device. */
function detect() {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'low';
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // browsers allow only a few live contexts
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'low';
    return globalThis.matchMedia?.('(pointer: coarse)').matches ? 'medium' : 'high';
}
const detected = detect();
const forced = new URLSearchParams(location.search).get('graphics');

const pick = () => GRAPHICS_LEVELS[Object.hasOwn(GRAPHICS_LEVELS, forced) ? forced : settings.graphics === 'auto' ? detected : settings.graphics];
let level = pick();
/** The level in force, read live. */
export const quality = () => level;

const listeners = [];
/** fn(level) runs when the player picks another level. */
export const onQualityChange = fn => { listeners.push(fn); };
onSettingChange(key => {
    if (key !== 'graphics') return;
    const next = pick();
    scale = 1; late = spare = 0;
    if (next === level) { for (const fn of resolutionListeners) fn(); return; }
    level = next;
    for (const fn of listeners) fn(level);
    for (const fn of resolutionListeners) fn();
});

// --- Resolution -------------------------------------------------------------------------------------------------------
const MIN_SCALE = 0.6, STEP = 0.1;
const LATE = 1 / 48, SPARE = 1 / 57; // seconds per frame: slower than 48 fps is late, 57 and faster leaves time to spare
const LATE_FOR = 1.5, SPARE_FOR = 8; // seconds of it before the resolution moves: quick to help, slow to try again
let scale = 1, late = 0, spare = 0, ceiling = 1;
const resolutionListeners = [];
export const onResolutionChange = fn => { resolutionListeners.push(fn); };
/** Canvas pixels per CSS pixel: the screen's own density up to the level's limit, times the adaptive scale. */
export const pixelRatio = () => Math.max(0.5, Math.min(window.devicePixelRatio || 1, level.pixelRatio) * scale);

/**
 * Once per drawn frame while flying, with the seconds since the previous one. Only 'auto' adapts. A step up that made
 * frames late again lowers the ceiling for the rest of the page, so the picture does not swing between two resolutions.
 */
export function adaptResolution(rawDelta) {
    if (settings.graphics !== 'auto' || forced || rawDelta > 0.5) return; // a hidden tab or a load hitch says nothing about the GPU
    if (rawDelta > LATE && settings.frameLimit !== '30') { late += rawDelta; spare = 0; }
    else if (rawDelta < SPARE) { spare += rawDelta; late = Math.max(0, late - rawDelta); }
    if (late > LATE_FOR && scale > MIN_SCALE) { ceiling = Math.max(MIN_SCALE, scale - STEP); scale = ceiling; }
    else if (spare > SPARE_FOR && scale < ceiling) scale = Math.min(ceiling, scale + STEP);
    else return;
    late = spare = 0;
    for (const fn of resolutionListeners) fn();
}

// --- Frame pacing -------------------------------------------------------------------------------------------------------
const LIMIT = { off: 0, 60: 60, 30: 30 };
const IDLE_FPS = 30; // menus and pause: the world stands still behind them
/** A clock that lets through at most `fps` calls a second (0: every one). */
function pacer() {
    let last = 0;
    return (now, fps) => {
        if (!fps) { last = now; return true; }
        const interval = 1000 / fps, since = now - last;
        if (since >= 0 && since < interval - 2) return false; // 2 ms of slack: display refreshes jitter around the target
        last = since < 0 || since > interval * 2 ? now : last + interval; // keep the average rate, but never owe frames (or wait for a clock that was set back)
        return true;
    };
}
const frames = pacer(), draws = pacer();
/** Should this display refresh do a frame at all (Settings → Frame limit)? The simulation does not depend on the rate (game/simulation.js). */
export const frameDue = now => frames(now, LIMIT[settings.frameLimit] ?? 0);
/** Should this frame draw the scene? While nothing moves (`idle`: menus, pause) only IDLE_FPS times a second. */
export const drawDue = (now, idle) => draws(now, idle ? IDLE_FPS : 0);

/** For the profiler and tests. */
export const qualityStats = () => ({ level: level.name, detected, scale: +scale.toFixed(2), pixelRatio: +pixelRatio().toFixed(2) });
