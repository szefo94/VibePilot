/**
 * Which flight model is in force, and the numbers of the arcade one (player/arcade.js flies it; ?flight=arcade asks for it).
 * Apart from arcade.js so that the input modules can ask without importing what reads them.
 */
import { bulletSpeed, maxSpeed } from '../config.js';
import { CRUISE } from '../controls/assist.js';
import { state } from '../state.js';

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

const params = new URLSearchParams(globalThis.location?.search ?? '');
/** May this page fly arcade at all? */
export const ARCADE_PAGE = params.get('flight') === 'arcade' && !params.has('mp');
let on = ARCADE_PAGE;
export const arcade = () => on;
/** Switch between the two flight models → is it arcade now? */
export function toggleArcade() { if (ARCADE_PAGE) on = !on; return on; }

/** The top speed an automatic throttle reckons with: it holds CRUISE of it (controls/assist.js). */
export const throttleTop = () => (on ? ARCADE.cruise / CRUISE : maxSpeed);
/** How fast a bullet leaves: in a boost the plane must not catch up with its own. */
export const muzzleSpeed = () => (on ? Math.max(bulletSpeed, state.speed + 1.2) : bulletSpeed);
