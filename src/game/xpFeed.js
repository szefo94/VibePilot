/** Who hears of every XP gain that counts: progression.js tells, the career (src/career/career.js) listens. A leaf, so that the start menu can have a career without a game. */
const listeners = [];
/** fn(amount, source) for every XP gain that counts. */
export function onXp(fn) { listeners.push(fn); }
export function tellXp(amount, source) { for (const fn of listeners) fn(amount, source); }
