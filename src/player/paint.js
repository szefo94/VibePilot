/**
 * Pilot cosmetics on a plane (PROF-04, D-05): paints are baked palette variants of the player airframe
 * (entities/models.js playerPlaneGeos — the same shapes, so collision boxes never change and no gameplay number does).
 *   paintGeos(id)          the paint's four pieces [fuselage, wingL, wingR, tail] (factory: the default geometries)
 *   applyOwnCosmetics()    dress the player's own plane in the career's choice
 * Nothing three.js is built at module load: every geometry or material draws Math.random for its uuid, and
 * Math.random is the seeded map stream (debug/seed-random.js) — a paint built before the world would move the map.
 * The own plane is dressed one animation frame after worldReady, so every synchronous worldReady listener (map
 * picker, terrain map, multiplayer manifest and flag) runs first; the default look builds nothing.
 */
import { COSMETICS } from '../career/catalog.js';
import { careerView } from '../career/career.js';
import { onHook } from '../game/hooks.js';
import { playerFuselageGeo, playerPlaneGeos, playerTailGeo, playerWingGeo } from '../entities/models.js';
import { corePlaneComponents } from './plane.js';

const findItem = (kind, id) => COSMETICS[kind].find(i => i.id === id) ?? COSMETICS[kind][0];

/** The four airframe pieces in a paint, in corePlaneComponents order; unknown ids fall back to the factory paint. */
export function paintGeos(paintId) {
    const paint = findItem('paint', paintId);
    if (paint.id === 'factory') return [playerFuselageGeo, playerWingGeo(-1), playerWingGeo(1), playerTailGeo];
    const g = playerPlaneGeos(paint.palette);
    return [g.fuselage, g.wingL, g.wingR, g.tail];
}

/** Dress the player's own plane in the career's saved look (geometry swap: same shape, same collision boxes). */
export function applyOwnCosmetics() {
    const { cosmetics } = careerView();
    const geos = paintGeos(cosmetics.paint);
    corePlaneComponents.forEach((m, i) => { m.geometry = geos[i]; });
}

onHook('worldReady', () => requestAnimationFrame(applyOwnCosmetics));
