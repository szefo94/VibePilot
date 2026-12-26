/**
 * Reading a text out with the browser's own voice, for those who read slowly (game/kids.js). Without a voice in the game's language
 * nothing happens: a wrong accent is worse than silence. A voice of the device itself goes before one that is fetched.
 *   canSay()   is there a voice for it, and is the sound on?      say(text)   instead of what is being said      hush()
 */
import { language } from '../core/i18n.js';
import { settings } from '../core/settings.js';

const synth = globalThis.speechSynthesis ?? null;
synth?.getVoices(); // some browsers begin to load them when they are asked for
function voice() {
    const fit = synth?.getVoices().filter(v => v.lang.toLowerCase().startsWith(language())) ?? [];
    return fit.find(v => v.localService) ?? fit[0] ?? null;
}
export const canSay = () => !settings.muted && settings.volume > 0 && !!voice();
export const hush = () => synth?.cancel();
export function say(text) {
    hush();
    if (!canSay()) return;
    const u = new SpeechSynthesisUtterance(text.replace(/\p{Lu}{2,}/gu, w => w.toLowerCase())); // (capitals would be spelt out)
    u.voice = voice(); u.lang = u.voice.lang; u.rate = 0.9; u.volume = settings.volume;
    synth.speak(u);
}
