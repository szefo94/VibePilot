/**
 * The pilot career catalog: ranks, the XP curve, cosmetics, medals and bonus constants, shared by the browser
 * (src/career/*, the Pilot screen, the Hangar) and later the multiplayer server (pilot validation, match XP).
 *   CAREER_XP_PER_HOUR          career XP a typical hour of play earns (sets the whole curve)
 *   RANKS                       20 frozen { rank, name, xp } entries: xp = total career XP to reach that rank
 *   rankForXp(xp) · rankInfo(xp)  rank 1..20 for a lifetime XP total, and the progress toward the next one
 *   COSMETICS · DEFAULT_COSMETICS  paint / decal / title / trail lists ({ id, name, unlock } + kind data), the defaults
 *   starsFor(rank)              the Toybox stars that open what a rank opens: islands and Toybox count alike, whichever comes first
 *   unlocked(item, rank, stars) is it open to this pilot?
 *   cleanCosmetics(c, rank, stars)  a cosmetic choice with every unknown or locked id put back to the default
 *   cleanPilot(p)               { rank, paint, decal, title, trail } and, where there are any, stars, from untrusted input (server validation)
 *   MEDALS                      combat medals { id, name, desc, xp, max } (max = per match)
 *   MP_BONUS · WIN_BONUS · DRAW_BONUS · NEMESIS_BONUS_XP   career XP multipliers and bonuses (D-02, D-03, D-16, D-14)
 *   ACE_CALLSIGNS               the 7 single-player ace callsigns, in entities/rival.js order
 * Pure: no DOM, no storage, no THREE, no Math.random. Rank only unlocks cosmetics — no gameplay number reads it.
 */

/**
 * Career XP per hour of typical play (D-01: the top rank after about 30 hours, rank 2 after about 12 minutes).
 * First estimate from the in-game curve (a 15-minute single-player run reaches about level 10 ≈ 7.5k XP);
 * re-tune from a playtest (the career records XP and seconds flown).
 */
export const CAREER_XP_PER_HOUR = 30000;
const TOP_RANK_HOURS = 30, CURVE = 1.7;

const RANK_NAMES = [
    'Cadet', 'Aircraftman', 'Leading Aircraftman', 'Senior Aircraftman', 'Junior Technician',
    'Corporal', 'Sergeant', 'Flight Sergeant', 'Master Aircrew', 'Warrant Officer',
    'Acting Pilot Officer', 'Pilot Officer', 'Flying Officer', 'Flight Lieutenant', 'Squadron Leader',
    'Wing Commander', 'Group Captain', 'Air Commodore', 'Air Vice-Marshal', 'Air Marshal',
];
export const MAX_RANK = RANK_NAMES.length;

/** Total career XP to reach rank r: round(30 h × XP/h × ((r − 1) / 19)^1.7). */
export const RANKS = Object.freeze(RANK_NAMES.map((name, i) => Object.freeze({
    rank: i + 1, name, xp: Math.round(TOP_RANK_HOURS * CAREER_XP_PER_HOUR * (i / (MAX_RANK - 1)) ** CURVE),
})));

/** The highest rank whose threshold is ≤ xp; non-finite or negative → 1. */
export function rankForXp(xp) {
    if (!Number.isFinite(xp) || xp < 0) return 1;
    let r = 1;
    while (r < MAX_RANK && RANKS[r].xp <= xp) r++;
    return r;
}

/** { rank, name, xp, floor, next (null at the top), toNext, progress 0..1 } for a lifetime XP total. */
export function rankInfo(xp) {
    const total = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
    const rank = rankForXp(total), floor = RANKS[rank - 1].xp, next = rank < MAX_RANK ? RANKS[rank].xp : null;
    return {
        rank, name: RANKS[rank - 1].name, xp: total, floor, next,
        toNext: next === null ? 0 : next - total,
        progress: next === null ? 1 : Math.min(1, Math.max(0, (total - floor) / (next - floor))),
    };
}

// --- Cosmetics (D-05): every rank 2..20 unlocks at least one item. Paints and decals are for every machine (career/garage.js) ---
const item = (id, name, unlock, extra = {}) => Object.freeze({ id, name, unlock, ...extra });
/** A paint: [body, trim, accent, dark] (entities/fighterModel.js). The factory one: white, grey, blue, near-black. */
export const FACTORY_PALETTE = Object.freeze([0xb3bbc4, 0x8f99a4, 0x1f4fa0, 0x2a3038]);
export const COSMETICS = Object.freeze({
    paint: Object.freeze([
        item('factory', 'Factory', 1, { palette: FACTORY_PALETTE }),
        item('olive', 'Olive Drab', 2, { palette: Object.freeze([0x6b7340, 0x4f5530, 0xc9b458, 0x2b2e1c]) }),
        item('mint', 'Mint', 3, { palette: Object.freeze([0x7fd6b8, 0x56a88e, 0xf4f0e2, 0x24443c]) }),
        item('desert', 'Desert Sand', 5, { palette: Object.freeze([0xd2b48c, 0xb08f62, 0x7a4b24, 0x3b2f22]) }),
        item('bubblegum', 'Bubblegum', 6, { palette: Object.freeze([0xf48fb4, 0xd06a92, 0x59c3e8, 0x4a2438]) }),
        item('arctic', 'Arctic', 8, { palette: Object.freeze([0xf2f5f8, 0xb8c4cf, 0x3a7bd5, 0x2c3440]) }),
        item('tangerine', 'Tangerine', 9, { palette: Object.freeze([0xf5822a, 0xc4601a, 0xfff0d2, 0x3a2414]) }),
        item('navy', 'Navy', 10, { palette: Object.freeze([0x23395b, 0x1a2b45, 0xd9d9d9, 0x0f1724]) }),
        item('crimson', 'Crimson', 12, { palette: Object.freeze([0x9e1b1b, 0x6e1212, 0xf2c14e, 0x2a0d0d]) }),
        item('tin_soldier', 'Tin Soldier', 14, { palette: Object.freeze([0x2d55b8, 0x1f3c86, 0xe03a2c, 0x14203f]) }),
        item('midnight', 'Midnight', 15, { palette: Object.freeze([0x1c1f2a, 0x2b3040, 0x6a5acd, 0x0a0b10]) }),
        item('aurora', 'Northern Lights', 17, { palette: Object.freeze([0x27304a, 0x3a4664, 0x1fd6a0, 0x10141f]), sky: 'aurora' }), // its accent is a window (player/skyPaint.js)
        item('gold_leaf', 'Gold Leaf', 18, { palette: Object.freeze([0xd4af37, 0xa8862a, 0x1a1a1a, 0x3a2e0f]) }),
    ]),
    decal: Object.freeze([
        item('none', 'None', 1),
        item('roundel', 'Roundel', 3),
        item('paw', 'Paw', 4),
        item('star', 'Star', 6),
        item('heart', 'Heart', 7),
        item('lightning', 'Lightning', 9),
        item('shark_mouth', 'Shark Mouth', 11),
        item('smile', 'Smile', 13),
        item('skull', 'Skull', 14),
        item('eagle', 'Eagle', 19),
    ]),
    title: Object.freeze([
        item('none', 'None', 1, { text: '' }),
        item('wingman', 'Wingman', 5, { text: 'Wingman' }),
        item('hotshot', 'Hotshot', 9, { text: 'Hotshot' }),
        item('top_gun', 'Top Gun', 12, { text: 'Top Gun' }),
        item('sky_marshal', 'Sky Marshal', 16, { text: 'Sky Marshal' }),
        item('living_legend', 'Living Legend', 20, { text: 'Living Legend' }),
    ]),
    // color: null = no trail, else [r, g, b] 0..1 (contrail = today's ramp)
    trail: Object.freeze([
        item('off', 'Off', 1, { color: null }),
        item('contrail', 'Contrail', 1, { color: Object.freeze([0.72, 0.9, 1]) }),
        item('crimson', 'Crimson', 4, { color: Object.freeze([1, 0.25, 0.2]) }),
        item('emerald', 'Emerald', 7, { color: Object.freeze([0.2, 0.95, 0.5]) }),
        item('gold', 'Gold', 13, { color: Object.freeze([1, 0.82, 0.25]) }),
        item('violet', 'Violet', 17, { color: Object.freeze([0.7, 0.4, 1]) }),
    ]),
});
export const DEFAULT_COSMETICS = Object.freeze({ paint: 'factory', decal: 'none', title: 'none', trail: 'off' });

const clampRank = r => (Number.isFinite(r) ? Math.min(MAX_RANK, Math.max(1, Math.floor(r))) : 1);

const STARS_A_RANK = 5, MAX_STARS = 999;
export const starsFor = rank => (rank - 1) * STARS_A_RANK;
export const clampStars = n => (typeof n === 'number' && Number.isFinite(n) ? Math.min(MAX_STARS, Math.max(0, Math.floor(n))) : 0);
export const unlocked = (it, rank, stars = 0) => it.unlock <= clampRank(rank) || clampStars(stars) >= starsFor(it.unlock);

/** Each kind → the chosen id when it exists and is unlocked at `rank` or with so many Toybox stars, else the default. */
export function cleanCosmetics(c, rank, stars = 0) {
    const out = {};
    for (const [kind, def] of Object.entries(DEFAULT_COSMETICS)) {
        const id = c && typeof c === 'object' ? c[kind] : undefined;
        const found = typeof id === 'string' && COSMETICS[kind].find(i => i.id === id);
        out[kind] = found && unlocked(found, rank, stars) ? id : def;
    }
    return out;
}

/** A pilot's public look from untrusted input: reads only rank, stars, paint, decal, title and trail. */
export function cleanPilot(p) {
    const src = p && typeof p === 'object' ? p : {};
    const rank = clampRank(typeof src.rank === 'number' ? src.rank : NaN);
    const stars = clampStars(src.stars), look = cleanCosmetics({ paint: src.paint, decal: src.decal, title: src.title, trail: src.trail }, rank, stars);
    return stars ? { rank, ...look, stars } : { rank, ...look };
}

// --- Medals (D-12): combat only; max = how many one match can award ---
const medal = (id, name, desc, xp, max) => Object.freeze({ id, name, desc, xp, max });
export const MEDALS = Object.freeze([
    medal('first_blood', 'First Blood', 'The first kill of the match', 50, 1),
    medal('double_kill', 'Double Kill', 'Two kills in quick succession', 50, 5),
    medal('triple_kill', 'Triple Kill', 'Three kills in quick succession', 100, 3),
    medal('killing_spree', 'Killing Spree', '5 kills without dying', 150, 3),
    medal('rampage', 'Rampage', '10 kills without dying', 300, 2),
    medal('ace_slayer', 'Ace Slayer', 'Downed a ★★★ bot', 100, 5),
    medal('bot_hunter', 'Bot Hunter', '10 bot kills', 150, 1),
    medal('pilot_hunter', 'Pilot Hunter', '5 human kills', 200, 1),
    medal('missile_ace', 'Missile Ace', '3 missile kills', 100, 1),
]);

export const MP_BONUS = 1.5;          // D-02: multiplayer career XP × 1.5
export const WIN_BONUS = 1.0;         // D-03: a win adds +100 % of the pilot's own match XP
export const DRAW_BONUS = 0.5;        // D-16: a draw adds half of that
export const NEMESIS_BONUS_XP = 250;  // D-14: downing your nemesis
export const ACE_CALLSIGNS = Object.freeze(['Strzyga', 'Upiór', 'Licho', 'Bies', 'Południca', 'Żmij', 'Wij']);
