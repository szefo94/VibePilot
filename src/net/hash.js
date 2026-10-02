/**
 * World Manifest hash (BOT-09), shared by the browser (src/mp/worldManifest.js) and the server (server/world.mjs).
 * Pure: no imports, no Buffer / btoa, so both sides compute the same 8-hex string from the same manifest.
 *
 * The canonical string lists, in array order (build order: fields per islet, then units g<i> over groundUnits and
 * a<i> over the non-proxy airUnits, as src/mp/coop.js numbers them, then the pickup points):
 *   v<version> | s<seed> | m<mode>
 *   | f<x0>,<z0>,<nx>,<nz>,<h>                                         one per field (h: the base64 string as sent)
 *   | u<n>,<kind>,<x>,<y>,<z>,<r>,<hp>,<xp>,<hostile>,<bombOnly>,<protector>   one per unit
 *   | c<x>,<y>,<z>   collectibles      | k<x>,<y>,<z>   markers
 * Numbers go through toFixed(2), booleans as 1/0, a missing protector as ''. FNV-1a 32 is a consistency check
 * between honest clients, not a security measure (no secret, trivially forgeable).
 */

/** FNV-1a 32 of a string (UTF-16 code units) as 8 lowercase hex characters. */
export function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}

const f2 = v => (+v).toFixed(2);
const point = p => `${f2(p[0])},${f2(p[1])},${f2(p[2])}`;

/** The manifest as one canonical string (see the module comment). */
export function canonicalManifest(m) {
    const parts = [`v${m.v}`, `s${m.seed}`, `m${m.mode}`];
    for (const f of m.fields ?? []) parts.push(`f${f2(f.x0)},${f2(f.z0)},${f.nx},${f.nz},${f.h}`);
    for (const u of m.units ?? []) {
        parts.push(`u${u.n},${u.kind},${point(u.p)},${f2(u.r)},${f2(u.hp)},${f2(u.xp)},${u.hostile ? 1 : 0},${u.bombOnly ? 1 : 0},${u.protector ?? ''}`);
    }
    for (const p of m.pickups?.collectibles ?? []) parts.push(`c${point(p)}`);
    for (const p of m.pickups?.markers ?? []) parts.push(`k${point(p)}`);
    return parts.join('|');
}

/** fnv1a32 of canonicalManifest(m): the 8-hex hash every client reports (WORLD_HASH). */
export const manifestHash = m => fnv1a32(canonicalManifest(m));
