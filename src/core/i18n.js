/**
 * The game's language: English in the code, Polish from the dictionary in src/lang (Settings → Language).
 *
 * The English text is its own key, so the code stays readable and anything without a translation shows in English:
 *   tr('Main menu')                     a plain text
 *   tr`Wave ${n} cleared`               a text with values: its key is 'Wave {0} cleared'
 *   localize(root)                      markup written in English (index.html, an innerHTML template): every text and label in it
 * A dictionary entry is a string with the same {0}, {1}… in any order, or a function of the values where Polish needs a
 * plural (src/lang/plural.js). Translate where a text is shown, not where it is defined: module constants are read once,
 * before the player may switch. A value that is itself a known text ('Airbase Alpha') is translated too.
 *
 * Switching is live. setLanguage walks the page: a plain text is found in the dictionary, one with values by what tr
 * remembers of the texts it made. What is drawn on a canvas, or put together outside tr, listens to onLanguage.
 *
 * A leaf module: core/settings.js owns the choice and calls setLanguage.
 */
import { PL } from '../lang/pl.js';

export const LANGUAGES = Object.freeze(['en', 'pl']);
/** The browser's language decides until the player does. */
export const browserLanguage = () => (/^pl\b/i.test(globalThis.navigator?.languages?.[0] ?? globalThis.navigator?.language ?? '') ? 'pl' : 'en');

let current = 'en';
export const language = () => current;
let plain = null; // a table that goes before the Polish dictionary: the same said more simply (lang/kids.js)
export const setPlainWords = words => { plain = words; };
const polish = key => plain?.[key] ?? PL[key] ?? key;
const listeners = [];
/** fn runs after every switch, once the page's own texts have changed. */
export function onLanguage(fn) { listeners.push(fn); }

const keys = new WeakMap(); // a template's strings → its key
const made = new Map();     // a text tr made from values → [key, values], so that a switch can make it again
const MADE_MAX = 1500;

function keyOf(strings) {
    let key = keys.get(strings);
    if (key === undefined) keys.set(strings, key = strings.reduce((out, s, i) => `${out}{${i - 1}}${s}`));
    return key;
}
/** A single letter is a key or a button (W, A), never a word: only tr('N') itself translates one. */
const isText = v => typeof v === 'string' && v.length > 1;
function fill(key, values) {
    const entry = current === 'pl' ? polish(key) : key;
    if (current === 'pl') values = values.map(v => (isText(v) ? polish(v) : v));
    return typeof entry === 'function' ? entry(...values) : entry.replace(/\{(\d+)\}/g, (_, i) => values[i]);
}

/** @param {string | TemplateStringsArray} text plain text, or (as a tag) a template @returns {string} in the player's language */
export function tr(text, ...values) {
    if (typeof text === 'string') return current === 'pl' ? polish(text) : text;
    if (!Array.isArray(text)) return text; // nothing to say: null and undefined pass through
    const key = keyOf(text), out = fill(key, values);
    if (!made.has(out)) {
        if (made.size >= MADE_MAX) made.delete(made.keys().next().value);
        made.set(out, [key, values]);
    }
    return out;
}

// --- The page's own texts ---
const ATTRIBUTES = ['aria-label', 'title', 'placeholder'];
const shown = new WeakMap(); // node → { slot: [English, what it shows] }
let back = null;             // Polish → English, for texts that were made in Polish

/** What a text on the page came from: an English text, or [key, values]; null for anything that is not one of ours. */
function english(text) {
    const m = made.get(text);
    if (m) return m;
    if (current === 'pl') return Object.hasOwn(PL, text) ? text : null; // on its way from English
    return fromPolish(text);
}
function fromPolish(text) {
    back ??= new Map(Object.entries(PL).filter(([, pl]) => isText(pl)).map(([en, pl]) => [pl, en]).reverse());
    return back.get(text) ?? null;
}
function inLanguage(source) {
    if (typeof source === 'string') return tr(source);
    const [key, values] = source;
    const out = fill(key, values.map(v => { const s = isText(v) ? english(v) : null; return s ? inLanguage(s) : v; }));
    made.set(out, [key, values]);
    return out;
}
function put(node, slot, text, write) {
    const trimmed = text.trim().replace(/\s+/g, ' ');
    if (!isText(trimmed)) return;
    const memo = shown.get(node)?.[slot], source = memo?.[1] === trimmed ? memo[0] : english(trimmed);
    if (!source) return;
    const out = inLanguage(source);
    shown.set(node, { ...shown.get(node), [slot]: [source, out] });
    if (out !== trimmed) write(/^\s*/.exec(text)[0] + out + /\s*$/.exec(text)[0]);
}
/** Put every text, label, title and placeholder inside `root` into the player's language. @returns root */
export function localize(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.tagName)) put(n, 'text', n.data, v => { n.data = v; });
    for (const el of [root, ...root.querySelectorAll(ATTRIBUTES.map(a => `[${a}]`).join())]) {
        for (const a of ATTRIBUTES) if (el.hasAttribute?.(a)) put(el, a, el.getAttribute(a), v => el.setAttribute(a, v));
    }
    return root;
}

// --- Between players (multiplayer): a text travels in English and each page shows it in its own language ---
/** A text tr made, or a dictionary's Polish one, back in English. */
export function inEnglish(text) {
    if (current === 'en') return text;
    const m = made.get(text);
    if (!m) return fromPolish(text) ?? text;
    return m[0].replace(/\{(\d+)\}/g, (_, i) => (isText(m[1][i]) ? inEnglish(m[1][i]) : m[1][i]));
}
let patterns = null; // every template of the dictionary as [its key, the text it matches], the most telling first
/** An English text with its values already in it, as another page made it: matched to its template, else as it is. */
export function fromEnglish(text) {
    if (current === 'en' || typeof text !== 'string') return text;
    if (Object.hasOwn(PL, text)) return PL[text];
    patterns ??= Object.keys(PL).filter(key => key.includes('{0}')).map(key => [key, key.split(/\{\d+\}/)]).sort((a, b) => b[1].join('').length - a[1].join('').length)
        .map(([key, parts]) => [key, new RegExp(`^${parts.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*?)')}$`)]);
    for (const [key, pattern] of patterns) { const m = pattern.exec(text); if (m) return fill(key, m.slice(1)); }
    return text;
}

export function setLanguage(next) {
    if (next === current || !LANGUAGES.includes(next)) return;
    current = next;
    if (!globalThis.document?.body) return;
    document.documentElement.lang = next;
    localize(document.body);
    for (const fn of listeners) fn(next);
}
