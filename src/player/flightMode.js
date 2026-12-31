/**
 * Which flight model is in force, and the numbers of the arcade one (player/arcade.js flies it; Settings → Controls and key Y choose it).
 * Apart from arcade.js so that the input modules can ask without importing what reads them.
 */
import { bulletSpeed, maxSpeed } from '../config.js';
import { CRUISE } from '../controls/assist.js';
import { setSetting, settings } from '../core/settings.js';
import { state } from '../state.js';
import { copilot } from './copilot/mode.js';
import { ONLINE } from './online.js';
import { craft } from './craft.js';
import { nitro } from './nitro.js';

/** Speeds in world units and rates in radians, per 60 fps frame. */
export const ARCADE = Object.freeze({
    cruise: 1.0, boost: 1.5, brake: 0.4, throttleEase: 0.05,
    pitch: 0.042, roll: 0.075, yaw: 0.026, respond: 0.22, // respond: the share of the way to the wanted rate covered per frame
    tap: 0.4, tapFrames: 14,    // a key starts at this share of the full rate and has all of it after so many frames
    brakeTurn: 0.35,            // how much tighter the turns are on full brake
    bankTurn: 0.014,            // the turn a plane on its side makes by itself
    mouseSpeed: 0.0028,         // radians of aim per pixel
    aimCone: Math.PI / 3, aimGain: 0.16, aimTurn: 0.046, aimEase: 0.3,
    bankPerAim: 2.2, bankMax: 0.92, bankGain: 0.14, // the sine of the bank per radian of turn still to make, its limit, how fast it is taken up
    rollKeep: 40,               // frames for which a bank set with the roll keys is left alone while the mouse steers
    graze: 0.6, glance: 0.2, grazeSlow: 0.8, // up to this steepness (sine) a wall is grazed, not crashed into: how far the nose is turned off it, what is left of the speed
    mouseRest: 15,              // frames without a movement after which a roll key, too, takes the plane over from the mouse
    wake: 12,                   // pixels the mouse has to travel, briskly, to take over from the keys
});

/** In arcade flight a Toybox mission's target times are this share of the classic ones (toybox/index.js): so much sooner is it flown. */
export const ARCADE_PACE = 0.6;

const params = new URLSearchParams(globalThis.location?.search ?? '');
export { ONLINE }; // (multiplayer always flies the classic model: the server knows no other)
/** The setting that chooses the model on this page: the Toybox and the islands each keep their own. */
export const FLIGHT_SETTING = params.has('toybox') ? 'flightToybox' : 'flightIslands';
/** Is it a beast that is ridden (player/mount.js)? It has one way to fly, whatever the setting says. */
export const mounted = () => !ONLINE && !!craft.now?.flight;
/** Does the pilot steer as in arcade flight: the mouse's movement moves an aim, the speed keeps itself? A beast is steered that way, too, and the co-pilot flies nothing else. */
export const arcade = () => !ONLINE && (mounted() || settings[FLIGHT_SETTING] === 'arcade' || !!copilot());
/** Switch between the two flight models here, and keep the choice → is it arcade now? */
export function toggleArcade() { setSetting(FLIGHT_SETTING, arcade() ? 'classic' : 'arcade'); return arcade(); }

/** The top speed an automatic throttle reckons with: it holds CRUISE of it (controls/assist.js). A beast needs none (NaN): on a brake it would hover. */
export const throttleTop = () => (mounted() ? NaN : arcade() ? ARCADE.cruise / CRUISE : maxSpeed);
/** How fast a bullet leaves: in a boost or on nitro the plane must not catch up with its own. With the co-pilot it is quicker still: what it aims at is hit. */
export const muzzleSpeed = () => (copilot() ? Math.max(3.4, state.speed + 1.2) : arcade() ? Math.max(bulletSpeed, state.speed + 1.2) : bulletSpeed + nitro.extra);
