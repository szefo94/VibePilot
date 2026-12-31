/**
 * The limits of a player (profiles.js), without a game: chance, hands, eyes, attention, practice. seat.js puts them into the game; tests/player.mjs tries them alone.
 * Time is in frames of 60 a second unless a name says otherwise.
 */
export const frames = ms => ms * 0.06;

export function chance(seed) {
    let s = (seed * 2654435761) >>> 0;
    const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const bell = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    return { rnd, bell,
        /** A time around `middle`: never much quicker, now and then much slower, as reaction times are. */
        time([middle, spread]) { const k = spread / middle; return middle * Math.exp(k * bell()); },
        happens: (perSecond, dt) => rnd() < 1 - Math.exp(-perSecond * dt / 60) };
}

/** What was wanted `lag` frames ago. */
export function late(lag) {
    const list = [];
    return (t, value) => { list.push([t, value]); while (list.length > 1 && list[1][0] <= t - lag) list.shift(); return list[0][0] <= t - lag ? list[0][1] : null; };
}

/**
 * The fingers: of the keys that are wanted, those that are really down. A press costs one of the actions the player has (`apm`), a release nothing;
 * no more than `fingers` keys at once, the first in `order` before the others. `mouse`: the fire button, which needs no finger of the other hand.
 */
export function fingers(p, order, mouse = 'fire') {
    const rate = p.apm / 3600, most = Math.max(3, rate * 240), down = new Set(); let left = most, presses = 0;
    const spend = () => { if (left < 1) return false; left--; presses++; return true; };
    return { down, spend, get presses() { return presses; },
        step(wanted, dt) {
            left = Math.min(most, left + rate * dt);
            for (const k of [...down]) if (!wanted.has(k)) down.delete(k);
            for (const k of order) {
                if (!wanted.has(k) || down.has(k)) continue;
                if (k !== mouse && [...down].filter(q => q !== mouse).length >= p.fingers) continue;
                if (spend()) down.add(k);
            }
            return down;
        } };
}

/** Is the mind elsewhere? */
export function attention(p, luck) {
    let away = 0, lost = 0;
    return { get away() { return away > 0; }, get lost() { return lost; },
        step(dt, busy) { if (away > 0) { away -= dt; lost += dt; return; } if (p.lapse[0] && luck.happens(p.lapse[0] / 60 * (busy ? 1 / 3 : 1), dt)) away = 60 * luck.time([p.lapse[1], p.lapse[1] * 0.5]); } };
}

/**
 * How soon something is noticed, in times a second. `size`: pixels across (the root of its area) · `contrast`: 0 … 1 against what is behind it ·
 * `off`: degrees from the point looked at · `moving`: does it move against its background? · `others`: how many other things call for attention.
 */
export function noticeRate(p, { size, contrast = 0.5, off = 0, moving = false, others = 0 }) {
    if (size <= 0 || contrast <= 0) return 0;
    return p.scan * size * size / (size * size + p.small * p.small) * Math.min(1, contrast / 0.3) * (0.08 + 0.92 * Math.exp(-0.5 * (off / p.field) ** 2)) * (moving ? 1.6 : 1) / (1 + 0.08 * others);
}

/** Practice: the share of blows of one kind that is answered rightly after so many of them. */
export const known = (p, n) => p.knows[1] - (p.knows[1] - p.knows[0]) * Math.exp(-p.knows[2] * n);
