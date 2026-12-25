/**
 * The pressed cubes of the garbage truck: pure numbers, no scene (tests/cubes.mjs). They leave in the opposite order: what was loaded last flies first.
 *
 *   CUBES[kind]              paper, metal, bio: from how near to how far one can be shot, how high its arc is, how long it takes
 *   newRack(max)             { list, max }: list[0] is the oldest, which hangs out at the back; the last one flies next
 *   put(rack, kind)          → is there room? · next(rack) → kind or null · shoot(rack) → kind or null
 *   swap(rack)               the next one goes to the back, the one behind it is next
 *   pull(rack)               the oldest one, for whoever pulls at the back
 *   turns(rack, kind)        how many swaps until that kind is next, −1: there is none
 *   reachOf(kind, want)      how far it flies when one aims `want` far
 *   arc(kind, a, b, k, out)  where it is after the share k of its flight from a to b
 *   shake(grip, pull, dt)    how much of their hold is left to those who hang on at the back: a sharp turn (pull = turning × speed) takes it
 *   draught(d)               how fast the open sack draws in what stands d away from him
 */
const cube = (near, far, up, time) => Object.freeze({ near, far, up, time });
export const CUBES = Object.freeze({ paper: cube(120, 360, 120, 64), metal: cube(56, 170, 16, 24), bio: cube(70, 245, 60, 44) });
export const KINDS = Object.freeze(Object.keys(CUBES));
export const SHAKE = Object.freeze({ sharp: 0.075, takes: 0.42, back: 0.012 }), DRAUGHT = Object.freeze({ far: 430, most: 2.05 });

export const newRack = (max = 6) => ({ list: [], max });
export const put = (r, kind) => r.list.length < r.max && (r.list.push(kind), true);
export const next = r => r.list.at(-1) ?? null;
export const shoot = r => r.list.pop() ?? null;
export const pull = r => r.list.shift() ?? null;
export function swap(r) { if (r.list.length > 1) r.list.unshift(r.list.pop()); return next(r); }
export const turns = (r, kind) => { const i = r.list.lastIndexOf(kind); return i < 0 ? -1 : r.list.length - 1 - i; };

export const reachOf = (kind, want) => { const c = CUBES[kind] ?? CUBES.bio; return Math.max(c.near, Math.min(c.far, want)); };
export function arc(kind, a, b, k, out) { out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k; out.y = a.y + (b.y - a.y) * k + CUBES[kind].up * 4 * k * (1 - k); return out; }
export const shake = (grip, pulls, dt) => Math.max(0, Math.min(1, grip + (pulls > SHAKE.sharp ? -(pulls - SHAKE.sharp) * SHAKE.takes : SHAKE.back) * dt));
export const draught = d => (d >= DRAUGHT.far ? 0 : DRAUGHT.most * Math.pow(1 - d / DRAUGHT.far, 0.55));
