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
 *   The medals: first_blood (the match's first credited kill, once) · double_kill / triple_kill (the 2nd / every further
 *   kill of a chain, each within MULTI_KILL_MS of the one before) · killing_spree / rampage (the 5th / 10th kill without
 *   dying) · ace_slayer (a 'hard' — ★★★ — bot) · bot_hunter / pilot_hunter (the 10th bot / 5th human kill) · missile_ace
 *   (the 3rd kill with weapon 'missile'; gun, bomb, napalm, ram and unknown weapons do not count).
 * Each medal stops at its catalog `max` per match. Pure: no DOM, no clock (time comes in as `at`), no randomness.
 */
import { MEDALS } from './catalog.js';

/** Same window as single-player's kill combo (src/game/progression.js COMBO_WINDOW). */
export const MULTI_KILL_MS = 5000;
/** Kills without dying for a Killing Spree and a Rampage; bot / human / missile kills for the hunter medals. */
export const SPREE_KILLS = 5, RAMPAGE_KILLS = 10, BOT_HUNTER_KILLS = 10, PILOT_HUNTER_KILLS = 5, MISSILE_ACE_KILLS = 3;

const MAX = Object.freeze(Object.fromEntries(MEDALS.map(m => [m.id, m.max])));

export function createMedalTracker() {
    let pilots = new Map(), firstBlood = false;

    /** A pilot's record: its multi-kill chain, kill streak (this life), bot / human / missile kills and its medals this match. */
    const pilot = key => {
        let p = pilots.get(key);
        if (!p) pilots.set(key, p = { chain: 0, lastAt: null, streak: 0, bots: 0, humans: 0, missiles: 0, counts: {} });
        return p;
    };
    /** Medal `id` for pilot `p` unless it is at its per-match max; newly given ids go into `out`. */
    const give = (p, id, out) => {
        const n = p.counts[id] ?? 0;
        if (n >= MAX[id]) return;
        p.counts[id] = n + 1;
        out.push(id);
    };

    function onKill({ killer, victim, victimTier, victimHuman, weapon, at } = {}) {
        if (typeof killer !== 'string' || !killer || killer.startsWith('b:') || killer === victim) return [];
        const out = [], p = pilot(killer), t = Number.isFinite(at) ? at : null;
        if (!firstBlood) { firstBlood = true; give(p, 'first_blood', out); }
        const quick = t !== null && p.lastAt !== null && t >= p.lastAt && t - p.lastAt <= MULTI_KILL_MS;
        p.chain = quick ? p.chain + 1 : 1;
        p.lastAt = t;
        if (p.chain === 2) give(p, 'double_kill', out);
        else if (p.chain >= 3) give(p, 'triple_kill', out);
        p.streak++;
        if (p.streak === SPREE_KILLS) give(p, 'killing_spree', out);
        else if (p.streak === RAMPAGE_KILLS) give(p, 'rampage', out);
        const human = typeof victimHuman === 'boolean' ? victimHuman : typeof victim === 'string' && victim.startsWith('p');
        if (!human && victimTier === 'hard') give(p, 'ace_slayer', out);
        if (human) { if (++p.humans === PILOT_HUNTER_KILLS) give(p, 'pilot_hunter', out); }
        else if (++p.bots === BOT_HUNTER_KILLS) give(p, 'bot_hunter', out);
        if (weapon === 'missile' && ++p.missiles === MISSILE_ACE_KILLS) give(p, 'missile_ace', out);
        return out;
    }

    function onDeath(victim) {
        const p = pilots.get(victim);
        if (!p) return;
        p.chain = 0; p.lastAt = null; p.streak = 0;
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
