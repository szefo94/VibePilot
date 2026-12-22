/**
 * Terrain height field sampling, shared by the single-player client (src/world/terrain.js) and the
 * multiplayer server (it rebuilds the same fields from the room's World Manifest).
 *
 *   fields        any array of { x0, z0, nx, nz, h } — one per islet; h holds nx × nz heights above
 *                 TERRAIN_SAMPLING.surface (Float32Array on the client, any typed array on the server);
 *                 `cell`, when a field has it, is its own grid spacing (world/landscape.js)
 *   sampleField   bilinear height above the surface inside one field, or null outside it
 *   heightAt      ground height (world y) over every field: the highest field wins, the sea floor elsewhere
 *
 * src/sim is DOM-free (ESLint enforces it): no browser globals, imports only ./*.js, ../config.js and
 * ../../three.module.min.js, so plain Node can import it. The arithmetic is the exact code terrain.js used,
 * so single-player heights are bit-identical.
 */
import { groundLevel } from '../config.js';

export const TERRAIN_SAMPLING = Object.freeze({
    cell: 12,                 // grid spacing (world units)
    surface: groundLevel + 1, // height of a flat plateau / the old flat islet surface
});

const lerp = (a, b, t) => a + (b - a) * t;

/** Height above TERRAIN_SAMPLING.surface at (x, z) inside field f, or null when (x, z) is outside its grid. */
export function sampleField(f, x, z) {
    const cell = f.cell ?? TERRAIN_SAMPLING.cell, gx = (x - f.x0) / cell, gz = (z - f.z0) / cell;
    if (gx < 0 || gz < 0 || gx > f.nx - 1 || gz > f.nz - 1) return null;
    const i = Math.min(f.nx - 2, Math.floor(gx)), j = Math.min(f.nz - 2, Math.floor(gz)), tx = gx - i, tz = gz - j, n = f.nx;
    return lerp(lerp(f.h[j * n + i], f.h[j * n + i + 1], tx), lerp(f.h[(j + 1) * n + i], f.h[(j + 1) * n + i + 1], tx), tz);
}

/** Ground height (world y) at (x, z) over `fields`: terrain on islets, the sea floor (groundLevel) elsewhere. */
export function heightAt(fields, x, z) {
    let best = -Infinity;
    for (const f of fields) {
        const v = sampleField(f, x, z);
        if (v !== null && v > best) best = v;
    }
    return best === -Infinity ? groundLevel : Math.max(groundLevel, TERRAIN_SAMPLING.surface + best);
}
