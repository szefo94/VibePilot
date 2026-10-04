/**
 * Combat medals (D-12, MATCH-04), counted from a match's kill stream. Shared with the multiplayer server, which feeds it
 * the deaths it has already scored (scoreDeath) — a client never names a medal.
 *   createMedalTracker() → { onKill, onDeath, awards, reset }
 *     onKill({ killer, victim, victimTier, victimHuman, weapon, at })  a credited kill → the medal ids it newly awards the
 *                                    killer, in catalog order ('p<id>' pilots; a 'b:<name>' bot killer earns nothing)
 *     onDeath(victim)                the victim's kill streak and multi-kill chain end
 *     awards()                       { key: [[id, n], …] } every pilot's medals so far, in catalog order
 *     reset()                        a fresh match
 *   MULTI_KILL_MS                    a kill within this long of the pilot's previous one continues its multi-kill chain
 * Each medal stops at its catalog `max` per match. Pure: no DOM, no clock (time comes in as `at`), no randomness.
 */
import { MEDALS } from './catalog.js';

/** Same window as single-player's kill combo (src/game/progression.js COMBO_WINDOW). */
export const MULTI_KILL_MS = 5000;

const MAX = Object.freeze(Object.fromEntries(MEDALS.map(m => [m.id, m.max])));

export function createMedalTracker() {
    let pilots = new Map(), firstBlood = false;

    /** A pilot's record: its multi-kill chain and the medals it has this match. */
    const pilot = key => {
        let p = pilots.get(key);
        if (!p) pilots.set(key, p = { chain: 0, lastAt: null, counts: {} });
        return p;
    };
    /** Medal `id` for pilot `p` unless it is at its per-match max; newly given ids go into `out`. */
    const give = (p, id, out) => {
        const n = p.counts[id] ?? 0;
        if (n >= MAX[id]) return;
        p.counts[id] = n + 1;
        out.push(id);
    };

    function onKill({ killer, victim, at } = {}) {
        if (typeof killer !== 'string' || !killer || killer.startsWith('b:') || killer === victim) return [];
        const out = [], p = pilot(killer), t = Number.isFinite(at) ? at : null;
        if (!firstBlood) { firstBlood = true; give(p, 'first_blood', out); }
        const quick = t !== null && p.lastAt !== null && t >= p.lastAt && t - p.lastAt <= MULTI_KILL_MS;
        p.chain = quick ? p.chain + 1 : 1;
        p.lastAt = t;
        if (p.chain === 2) give(p, 'double_kill', out);
        return out;
    }

    function onDeath(victim) {
        const p = pilots.get(victim);
        if (!p) return;
        p.chain = 0; p.lastAt = null;
    }

    function awards() {
        const out = {};
        for (const [key, p] of pilots) {
            const list = MEDALS.filter(m => p.counts[m.id] > 0).map(m => [m.id, p.counts[m.id]]);
            if (list.length) out[key] = list;
        }
        return out;
    }

    function reset() { pilots = new Map(); firstBlood = false; }

    return { onKill, onDeath, awards, reset };
}
