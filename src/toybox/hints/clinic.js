/**
 * What the co-pilot knows about the plush clinic (toybox/copilotHints.js): where to pick up plushies, which aid stations to
 * build, recharge or upgrade during the ward defence, and which treatment pad and tool Baron Fever's sequence asks for next.
 * tests/helpers/clinicDriver.mjs drives by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { TOWER_KINDS } from '../../sim/clinic.js';
import { state } from '../../state.js';
import { CLINIC, PADS, PHARMACY, STATIONS } from '../rooms/clinicMap.js';

const _to = new THREE.Vector3();
const far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z);
const nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);

/** Route smoothly around Baron Fever or other dynamic blocks on the way to (x, z). */
function round(x, z) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    let first = null, at = d;
    for (const b of rig.blocks) {
        const along = (b.x - t.x) * ux + (b.z - t.z) * uz;
        const off = (b.x - t.x) * uz - (b.z - t.z) * ux;
        if (along > 0 && along < at && Math.abs(off) < b.r + 34 && Math.hypot(b.x - x, b.z - z) > b.r + 12) {
            at = along;
            first = { ox: b.x, oz: b.z, r: b.r, side: off >= 0 ? -1 : 1 };
        }
    }
    return first
        ? { x: first.ox + uz * (first.r + 54) * first.side, z: first.oz - ux * (first.r + 54) * first.side, by: true }
        : { x, z, by: false };
}

function go(x, z, near = 16, more = {}) {
    const p = round(x, z);
    return { to: _to.set(p.x, groundLevel + 12, p.z), near: p.by ? 8 : near, straight: true, ...more };
}
const stay = (more = {}) => ({ to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40, straight: true, ...more });

const BUILD_ORDER = [0, 1, 4, 5, 2, 3];

export default {
    triage({ stage }) {
        const sick = stage.sick(), aboard = stage.aboard();
        if (aboard.length >= 2 || (aboard.length > 0 && !sick.length)) {
            const d = far(CLINIC);
            return go(CLINIC.x, CLINIC.z, 26, d < CLINIC.r + 12 ? { act: 'fire', ready: true, tap: true } : { act: 'boost', ready: true });
        }
        const p = nearest(sick);
        if (!p) return go(CLINIC.x, CLINIC.z, 26);
        const d = far(p);
        if (d < 66) return stay({ act: 'fire', ready: true, tap: true });
        return go(p.x, p.z, 46, { act: 'boost', ready: true });
    },

    ward({ stage }) {
        const { ward, site } = stage;
        // 1. Build core stations along the corridors first
        for (const i of BUILD_ORDER) {
            const t = ward.towers[i], spec = TOWER_KINDS[t.kind];
            if (t.level === 0 && ward.supplies >= spec.cost) {
                const d = far(t);
                if (d < PADS[i].r + 20) return stay({ act: 'fire', ready: true, tap: true });
                return go(t.x, t.z, 18);
            }
        }
        // 2. If any station is low on charge, pulse-recharge it
        const low = ward.towers.find(t => t.level > 0 && t.charge < 55);
        if (low) {
            if (far(low) < 170) return stay({ act: 'missile', ready: true, tap: true });
            return go(low.x, low.z, 130);
        }
        // 3. Upgrade built stations when supplies allow and no germ is right at the clinic
        const front = ward.germs.slice().sort((a, b) => b.progress - a.progress)[0];
        if (!front || front.progress < 620) {
            const up = ward.towers.find(t => t.level === 1 && ward.supplies >= TOWER_KINDS[t.kind].upCost);
            if (up) {
                if (far(up) < PADS[up.i].r + 20) return stay({ act: 'fire', ready: true, tap: true });
                return go(up.x, up.z, 18);
            }
        }
        // 4. Directly assist against the furthest germ (siren scatter + care pulse)
        if (front) {
            const d = far(front);
            if (d < 105) {
                const act = state.flareAmmo > 0 && front.stun <= 0 ? 'flares' : 'fire';
                return stay({ act, ready: true, tap: true });
            }
            return go(front.x, front.z, 68);
        }
        // 5. Fetch fresh supplies from the pharmacy crate between waves
        if (site.crateReady && ward.supplies < 120) return go(PHARMACY.x, PHARMACY.z, 34);
        return go(0, 120, 48);
    },

    boss({ stage }) {
        const b = stage.boss, now = b?.now;
        if (!now || now.mode === 'cured') return null;
        if (now.mode === 'walk') return go(0, -180, 26);
        if (now.mode !== 'play' || !now.expected) return stay();
        const st = STATIONS[now.expected];
        if (!st) return stay();
        const d = far(st);
        if (d <= st.r + 12) return stay({ act: st.act, ready: true, tap: true });
        return go(st.x, st.z, Math.max(12, st.r - 12));
    },
};
