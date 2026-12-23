/**
 * Readable threats (review §5.2): a red arc at the screen edge points toward where damage came from, and a blinking
 * warning calls out the ground, the ceiling, the map boundary and low HP before they end the run.
 */
import { tr } from '../core/i18n.js';
import { MAP_BOUNDARY, ceilingLevel, groundLevel } from '../config.js';
import { state } from '../state.js';
import { plane } from '../player/plane.js';
import { vehicle } from '../player/vehicle.js';
import { relativeBearing } from '../game/mission.js';
import { heightAt } from '../world/terrain.js';
import { ceilingNow, solidWorld } from '../world/solidWorld.js';
import { HARD } from '../sim/planeContact.js';

const container = document.getElementById('hit-indicators');
const warningEl = document.getElementById('flight-warning');
const ARC_VISIBLE_MS = 900;
const arcs = Array.from({ length: 4 }, () => {
    const el = document.createElement('div');
    el.className = 'hit-arc';
    container.appendChild(el);
    return el;
});
let nextArc = 0;

/** Flash an edge arc pointing at `source` (world position the damage came from). */
export function showHitDirection(source) {
    const el = arcs[nextArc++ % arcs.length];
    el.style.setProperty('--bearing', `${relativeBearing(source.x, source.z)}rad`);
    el.style.opacity = '1';
    clearTimeout(el.hideTimer);
    el.hideTimer = setTimeout(() => { el.style.opacity = '0'; }, ARC_VISIBLE_MS);
}

const _fwd = new THREE.Vector3();
const _out = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 };

/** The warning that is up now, or ''. */
export const flightWarning = () => warningEl.textContent;

/** Show the most urgent flight warning; call every simulated frame. In a room (world/solidWorld.js) the floor and the
 *  ceiling are the room's, a forward probe of one second of flight warns of furniture and walls, and there is no edge. */
export function updateFlightWarnings() {
    const p = plane.position, sw = solidWorld(), ceiling = ceilingNow(ceilingLevel);
    let text = '';
    if (vehicle()) text = state.planeHP <= 30 ? 'LOW HP' : ''; // nothing to pull up from
    else if (p.y < heightAt(p.x, p.z) + 15 || p.y < groundLevel + 15) text = 'PULL UP';
    else if (p.y > ceiling - 15) text = 'ALTITUDE LIMIT';
    else if (sw) {
        const reach = Math.max(60, state.speed * 60); // state.speed is per frame (flight.js: position += forward * speed * dt, dt 1 at 60 fps)
        plane.getWorldDirection(_fwd);
        if (sw.solids.segment(p.x, p.y, p.z, p.x + _fwd.x * reach, p.y + _fwd.y * reach, p.z + _fwd.z * reach, 3, sw.now(), _out) === HARD) text = _fwd.y < -0.2 ? 'PULL UP' : 'OBSTACLE AHEAD';
        else if (state.planeHP <= 30) text = 'LOW HP';
    } else if (Math.max(Math.abs(p.x), Math.abs(p.z)) > MAP_BOUNDARY - 200) text = state._edgeTurn ? 'EDGE OF THE MAP — AUTOPILOT TURNING BACK' : 'BOUNDARY — TURN BACK';
    else if (state.planeHP <= 30) text = 'LOW HP';
    text = tr(text);
    if (warningEl.textContent !== text) warningEl.textContent = text;
    warningEl.hidden = !text;
}
