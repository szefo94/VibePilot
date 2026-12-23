/**
 * A remark made in the game (ui: window.js), as data and as the text that is saved or copied. PURE: no DOM, no three.js,
 * because the local server (scripts/feedback.mjs) loads it too. Untrusted there: cleanNote keeps only what is listed here.
 *   A note: { text: what the player wrote, facts: { [one of FACTS]: string }, hud: the words that were on the screen }
 * The text is always English around the player's own words: it is written for whoever changes the code.
 */
export const FACTS = Object.freeze(['place', 'stage', 'boss', 'craft', 'position', 'camera', 'time', 'player', 'mode', 'page', 'input', 'graphics', 'browser']);
export const TEXT_MAX = 4000;
const FACT_MAX = 300, HUD_MAX = 1500;

// eslint-disable-next-line no-control-regex -- control characters are what is taken out
const line = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max) : '');
/** @param {unknown} raw @returns {{ text: string, facts: Record<string, string>, hud: string } | null} null: nothing was written */
export function cleanNote(raw) {
    if (raw === null || typeof raw !== 'object' || typeof raw.text !== 'string') return null;
    // eslint-disable-next-line no-control-regex
    const text = raw.text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, TEXT_MAX);
    if (!text) return null;
    const facts = {};
    for (const key of FACTS) { const v = Object.hasOwn(raw.facts ?? {}, key) ? line(raw.facts[key], FACT_MAX) : ''; if (v) facts[key] = v; }
    return { text, facts, hud: line(raw.hud, HUD_MAX) };
}

/** The note as Markdown. `extra`: more lines of facts, [name, value]; `picture`: the file name of its picture. */
export function noteText({ text, facts, hud }, { extra = [], picture = '' } = {}) {
    const rows = [...extra, ...FACTS.filter(key => facts[key]).map(key => [key, facts[key]])];
    return ['# VibePilot remark', '', ...text.split('\n').map(l => `> ${l}`), '', ...rows.map(([key, value]) => `- ${key}: ${value}`), ...(hud ? [`- on screen: ${hud}`] : []), ...(picture ? ['', `![the game at that moment](${picture})`] : []), ''].join('\n');
}
