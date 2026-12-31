/**
 * What the co-pilot knows about the plush clinic (toybox/copilotHints.js): where to pick up plushies, which price tags to drive
 * onto and when to help the stations during the ward defence, and which care pad and tool Baron Fever's sequence asks for next.
 * tests/helpers/clinicDriver.mjs drives by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { state } from '../../state.js';
import { CLINIC, PHARMACY, STATIONS } from '../rooms/clinicMap.js';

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

/** A plan that holds, not the best one: [pad, what] in the order of buying. It leaves the gates as they are. */
const PLAN = [[9, 'bell'], [0, 'plaster'], [1, 'bell'], [2, 'bell'], [9, 'more'], [3, 'mint'], [0, 'more'], [1, 'more'], [2, 'more'], [4, 'tea'], [9, 'more'], [1, 'more'], [2, 'more']];
/** What is bought next: the first of the plan that is not there yet. */
function nextBuy(ward) {
    const has = {}; for (const [i, what] of PLAN) { has[i] = (has[i] ?? 0) + 1; if (ward.towers[i].level < has[i]) return { i, what }; }
    return null;
}

export default {
    triage({ stage }) {
        const sick = stage.sick(), aboard = stage.aboard();
        if (aboard.length >= 2 || (aboard.length > 0 && !sick.length)) {
            const d = far(CLINIC);
            return go(CLINIC.x, CLINIC.z, 26, d < CLINIC.r + 12 ? { act: 'fire', ready: true, tap: true } : { act: 'boost', ready: true });
        }
        const p = nearest(sick);
        if (!p) return go(CLINIC.x, CLINIC.z, 26);
        if (far(p) < 66) return stay({ act: 'fire', ready: true, tap: true });
        return go(p.x, p.z, 46, { act: 'boost', ready: true });
    },

    ward({ stage }) {
        const { ward, site } = stage, front = ward.germs.filter(g => !g.hidden).reduce((a, b) => (a && a.left <= b.left ? a : b), null);
        // 1. Somebody is nearly there: help in person
        if (front && front.left < 240) {
            const d = far(front); if (d > 84) return go(front.x, front.z, 62);
            return stay({ act: state.flareAmmo > 0 && front.stun <= 0 ? 'flares' : 'fire', ready: true, tap: true });
        }
        // 2. Drive onto the next price tag of the plan, and stay there
        const buy = nextBuy(ward);
        if (buy && ward.supplies >= ward.price(buy.what, buy.i)) {
            const v = site.pads[buy.i], tag = buy.what === 'more' ? v.more[ward.towers[buy.i].level - 1] : v.tags.find(o => o.what === buy.what);
            return far(tag) < 14 ? stay() : go(tag.x, tag.z, 10);
        }
        // 3. A station that has run dry or been silenced
        const low = nearest(ward.towers.filter(o => o.level && (o.charge < 40 || o.hushed > 60)));
        if (low) return far(low) < 170 ? stay({ act: 'missile', ready: true, tap: true }) : go(low.x, low.z, 140);
        // 4. Supplies, or wait where everybody has to pass
        if (site.crateReady) return go(PHARMACY.x, PHARMACY.z, 34);
        return front && far(front) < 90 ? stay({ act: 'fire', ready: true, tap: true }) : go(60, 300, 48);
    },

    boss({ stage }) {
        const now = stage.boss?.now;
        if (!now || now.mode === 'cured') return null;
        if (now.mode === 'walk') return go(0, -210, 26);
        const st = now.mode === 'play' ? STATIONS[now.expected] : null; if (!st) return stay();
        if (far(st) > st.r - 4) return go(st.x, st.z, Math.max(12, st.r - 14));
        return stay({ act: now.blocked(st) ? 'fire' : st.act, ready: true, tap: true });
    },
};
