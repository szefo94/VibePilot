/**
 * Safe spawn headings. A spawn point picked without knowing the map (multiplayer's server, a respawn) can face a hill,
 * a sea stack, a base or an enemy formation. Before the player is put back in the air, the straight path ahead is checked for
 * SAFE_SPAWN.seconds of flight (and at least SAFE_SPAWN.minDistance); if anything is in the way, the heading turns to
 * the nearest clear one (smallest turn first), or failing that the one with the longest clear run.
 */
import { MAP_BOUNDARY, ceilingLevel } from '../config.js';
import { heightAt } from '../world/terrain.js';
import { ARCADE, arcade } from '../player/flightMode.js';
import { solidWorld } from '../world/solidWorld.js';
import { airUnits, enemies, groundUnits, obstacles } from '../entities/registry.js';
import { shapeHits } from '../combat/hitShapes.js';
import { nearPartBoxes } from '../combat/partBoxes.js';
import { _nearestTubeT, tubeLocal, tubes } from '../entities/tubes.js';
const _l = new THREE.Vector3();

export const SAFE_SPAWN = Object.freeze({ seconds: 3, minDistance: 120, step: 6, clearance: 10, turns: 12 });
const _p = new THREE.Vector3(), _f = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

/** How far (world units, up to `reach`) the plane flies straight from `pos` along `dir` before hitting something. */
export function clearRun(pos, dir, reach) {
    const sw = solidWorld(); // a room: its shell and furniture decide, not the islands' ceiling and edge
    for (let d = SAFE_SPAWN.step; d <= reach; d += SAFE_SPAWN.step) {
        _p.copy(pos).addScaledVector(dir, d);
        if (sw) { if (sw.solids.hit(_p.x, _p.y, _p.z, SAFE_SPAWN.clearance, sw.now()) !== 0) return d; } // clearance 10 <= GRID_PAD 20: one-cell lookup
        else if (Math.abs(_p.x) > MAP_BOUNDARY - 20 || Math.abs(_p.z) > MAP_BOUNDARY - 20 || _p.y > ceilingLevel - 5) return d;
        if (_p.y < heightAt(_p.x, _p.z) + SAFE_SPAWN.clearance) return d;
        for (const o of obstacles) {
            if (o.userData.type === 'torus' && o.userData.matrixWorldInverse) { // a hoop's ring (the hole is fine)
                _l.copy(_p).applyMatrix4(o.userData.matrixWorldInverse);
                const { radius: R, tube } = o.geometry.parameters, rho = Math.hypot(_l.x, _l.y);
                if (Math.hypot(rho - R, _l.z) < tube + SAFE_SPAWN.clearance) return d;
                continue;
            }
            const c = o.userData.coneBase;
            if (c && _p.y < o.userData.coneApex.y + SAFE_SPAWN.clearance && Math.hypot(_p.x - c.x, _p.z - c.z) < o.userData.coneBaseRadius + SAFE_SPAWN.clearance) return d;
        }
        for (const u of groundUnits) { const b = u.userData.partBoxes; if (u.userData.hp > 0 && b && nearPartBoxes(b, _p, SAFE_SPAWN.clearance)) return d; }
        for (const t of tubes) { // a challenge tube's wall (free tubes are fly-through)
            if (!t.isChallenge || t.completed || t.mesh.position.distanceTo(_p) > 320) continue;
            const { d: off } = _nearestTubeT(t.curve, tubeLocal(t, _p, _l));
            if (Math.abs(off - t.tubeRadius) < SAFE_SPAWN.clearance) return d;
        }
        for (const a of airUnits) if (a.hp > 0 && a.group.position.distanceToSquared(_p) < 160 * 160 && shapeHits(a.group, _p, SAFE_SPAWN.clearance)) return d; // aircraft, balloons and their tethers
        for (const e of enemies) if (e.boundingBox && e.boundingBox.distanceToPoint(_p) < SAFE_SPAWN.clearance) return d; // formations: solid to the plane
    }
    return reach;
}

/** The quaternion to spawn with at `pos`: `quaternion` if its path is clear, else the nearest clear level heading. */
export function safeHeading(pos, quaternion, speed) {
    const reach = Math.max(SAFE_SPAWN.minDistance, Math.max(speed, arcade() ? ARCADE.cruise : 0) * 60 * SAFE_SPAWN.seconds);
    _f.set(0, 0, 1).applyQuaternion(quaternion);
    if (clearRun(pos, _f, reach) >= reach) return quaternion;
    const yaw0 = Math.atan2(_f.x, _f.z);
    let best = null, bestRun = -1;
    for (let k = 1; k <= SAFE_SPAWN.turns; k++) for (const side of [1, -1]) { // ±30°, ±60°, … ±180°
        const yaw = yaw0 + side * k * (Math.PI / SAFE_SPAWN.turns);
        const run = clearRun(pos, _f.set(Math.sin(yaw), 0, Math.cos(yaw)), reach);
        if (run >= reach) return new THREE.Quaternion().setFromAxisAngle(_up, yaw);
        if (run > bestRun) { bestRun = run; best = yaw; }
    }
    return new THREE.Quaternion().setFromAxisAngle(_up, best);
}
