/**
 * The rotation room's step list and cycle table (MATCH-05, D-34 … D-38), shared by the server (server/server.mjs builds a
 * rotation room from it and scores the cycle) and the browser (the rotation builder writes the link, plan 10).
 * Pure: no DOM, scene or registries; imports only the wire protocol.
 *
 *   STEP_MODES            the modes a rotation may cycle through: tdm, ctf, coop — a whitelist (never pvp, skies or rotation)
 *   MAX_STEPS             a rotation has 1 … 6 steps
 *   ROT_MAX_CHARS         the longest `rot` string that is read at all
 *   DEFAULT_ROTATION      TDM → CTF → co-op, each with its mode's own defaults: every default 'lobby' rotation room, and the
 *                         fallback for anything invalid
 *   encodeRotation(steps) → the `rot` wire string of [{ mode, rules }] (rules in the wire form: sl, tl, ts, mh / wv, lw, df;
 *                         a ctf step's map as its index)
 *   decodeRotation(str)   → [{ mode, rules }] (wire form, a missing or non-numeric number undefined), or null: refused whole
 *   cleanRotation(raw, { caps, defaults, overrides }) → { steps: [{ mode, rules }] } with every step's rules through
 *                         cleanRules for that step's mode — never zero steps
 *   CYCLE_POINTS          what a human's cycle row earns: kill 1, capture 5, return 2, wave 3, boss 10, match win 5, run won 10
 *   CYCLE_BONUS_XP        the XP bonus of every cycle winner
 *   cycleWinners(rows)    → the keys tied on the highest pts (> 0), in the rows' own order; [] when nobody scored
 *
 * The `rot` string (HELLO.rules.rot, the link's rot=): steps joined by ','; a step is its mode and its numbers joined by
 * '.', in a fixed order — tdm: mode.sl.tl.ts.mh (tl in minutes), ctf: mode.sl.tl.ts.mh.map (map: the index into
 * MODES.ctf.maps, 0 islands; anything else, or left empty: islands), coop: mode.wv.lw.df.ts.mh. A number left empty
 * takes the step mode's default ('ctf...5' is capture the flag with five pilots a team and everything else default;
 * 'ctf.....1' is a default capture-the-flag step in the bedroom); trailing empty numbers may be left off ('tdm' alone is
 * a default TDM step, and a ctf step written before the map existed — four numbers — stays valid: the islands).
 *   'tdm.30.8.5.10,ctf.3.10.5.10.1,coop.6.0.0.5.5'
 * Untrusted input (T-04-32): a string longer than ROT_MAX_CHARS, with more than MAX_STEPS steps, a step whose mode is not
 * in STEP_MODES or a step with more numbers than its mode has is refused whole — a step list is one decision, so no part
 * of a broken one is used — and the room runs DEFAULT_ROTATION instead. Every number that is read is rounded, clamped and
 * defaulted by cleanRules for its step's mode, exactly as a plain room's rules are.
 *
 * Importing this module gives protocol.js its rotation cleaner (setRotationCleaner): cleanRules(raw, opts, 'rotation')
 * reads raw.rot through cleanRotation from then on. protocol.js never imports this module back.
 */
import { cleanRules, setRotationCleaner } from './protocol.js';

export const STEP_MODES = Object.freeze(['tdm', 'ctf', 'coop']);
export const MAX_STEPS = 6;
export const ROT_MAX_CHARS = 200;
export const DEFAULT_ROTATION = Object.freeze([Object.freeze({ mode: 'tdm' }), Object.freeze({ mode: 'ctf' }), Object.freeze({ mode: 'coop' })]);

/** A step's wire numbers after its mode, in order. */
const STEP_FIELDS = Object.freeze({ tdm: ['sl', 'tl', 'ts', 'mh'], ctf: ['sl', 'tl', 'ts', 'mh', 'map'], coop: ['wv', 'lw', 'df', 'ts', 'mh'] });
const isStepMode = mode => typeof mode === 'string' && STEP_MODES.includes(mode);
/** One number of a `rot` string: a finite number, or undefined (empty, not a number) — cleanRules then takes the default. */
const wireNumber = text => { const t = text.trim(), n = t === '' ? NaN : Number(t); return Number.isFinite(n) ? n : undefined; };

/**
 * The `rot` wire string of a step list [{ mode, rules }] (rules: the wire form { sl, tl, ts, mh } / { sl, tl, ts, mh, map } /
 * { wv, lw, df, ts, mh }, numbers; anything else is left empty — a ctf step's map is written as its index in MODES.ctf.maps,
 * so a map given by name is left empty: the islands). Steps whose mode is not in STEP_MODES are left out; at most MAX_STEPS
 * are written.
 */
export function encodeRotation(steps) {
    const list = (Array.isArray(steps) ? steps : []).filter(s => isStepMode(s?.mode)).slice(0, MAX_STEPS);
    return list.map(step => {
        const r = step.rules && typeof step.rules === 'object' ? step.rules : {};
        const parts = [step.mode, ...STEP_FIELDS[step.mode].map(k => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? String(r[k]) : ''))];
        while (parts.length > 1 && parts.at(-1) === '') parts.pop(); // trailing defaults are left off
        return parts.join('.');
    }).join(',');
}

/**
 * A `rot` wire string → [{ mode, rules }] with the rules in the wire form (a number left empty or not numeric: undefined),
 * or null when it is refused: not a string, longer than ROT_MAX_CHARS, more than MAX_STEPS steps, a step whose mode is
 * not in STEP_MODES, or a step with more numbers than its mode has. Nothing is clamped here: cleanRotation does that.
 */
export function decodeRotation(str) {
    if (typeof str !== 'string' || str.length > ROT_MAX_CHARS) return null;
    const parts = str.split(',');
    if (parts.length > MAX_STEPS) return null;
    const steps = [];
    for (const part of parts) {
        const [mode, ...nums] = part.split('.');
        if (!isStepMode(mode) || nums.length > STEP_FIELDS[mode].length) return null; // one bad step refuses the whole list
        const rules = {};
        STEP_FIELDS[mode].forEach((k, i) => { rules[k] = wireNumber(nums[i] ?? ''); });
        steps.push({ mode, rules });
    }
    return steps;
}

/**
 * A rotation's steps from untrusted input `raw` — the `rot` wire string (decodeRotation), or an array of { mode, rules }
 * objects (entries that are no step are dropped, at most MAX_STEPS are kept) — with every step's rules cleaned for that
 * step's mode: → { steps: [{ mode, rules: cleanRules(…) }] }. An invalid or empty list is DEFAULT_ROTATION cleaned the
 * same way: a rotation never has zero steps. `caps`, `defaults` and `overrides` are cleanRules' own.
 */
export function cleanRotation(raw, { caps, defaults, overrides } = {}) {
    let list = typeof raw === 'string' ? decodeRotation(raw) : Array.isArray(raw) ? raw.filter(s => s && typeof s === 'object' && isStepMode(s.mode)).slice(0, MAX_STEPS) : null;
    if (!list?.length) list = DEFAULT_ROTATION;
    return { steps: list.map(s => ({ mode: s.mode, rules: cleanRules(s.rules, { caps, defaults, overrides }, s.mode) })) };
}

/** Cycle points (D-36): what each scoring event adds to a human's cycle row. A match win is a team's; a run is the wing's. */
export const CYCLE_POINTS = Object.freeze({ kill: 1, capture: 5, return: 2, wave: 3, boss: 10, win: 5, run: 10 });
/** The XP bonus of a cycle winner — every pilot tied on the most points gets it (the client commits it once per cycle). */
export const CYCLE_BONUS_XP = 500;

/**
 * The winners of a cycle table `rows` ({ key: { pts, … } }): every key tied on the highest pts, in the rows' own
 * (insertion: join) order. Nobody wins a table in which nobody scored: [] for an empty table or a best of 0.
 */
export function cycleWinners(rows) {
    const entries = Object.entries(rows && typeof rows === 'object' ? rows : {}).filter(([, r]) => Number.isFinite(r?.pts));
    const best = Math.max(0, ...entries.map(([, r]) => r.pts));
    return best > 0 ? entries.filter(([, r]) => r.pts === best).map(([key]) => key) : [];
}

setRotationCleaner(cleanRotation);
