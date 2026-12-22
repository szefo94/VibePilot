/**
 * Freaky mode quest HUD (game/quests.js, through the 'questEvent' hook):
 *   comms     a radio briefing when a quest starts: speaker, role, and the line typed out
 *   (the objective itself — quest, progress, distance and bearing — is in the one objective panel, game/mission.js)
 *   banners   "QUEST COMPLETE +XP", "ARC COMPLETE", "IT'S BACK"
 */
import { onHook } from '../game/hooks.js';
import { questStatus } from '../game/quests.js';
import { _playCollectCyan, _playKillConfirm } from '../audio.js';

const comms = document.createElement('div');
comms.id = 'quest-comms'; comms.hidden = true; comms.setAttribute('role', 'log');
comms.innerHTML = '<div class="qc-who"><span class="qc-dot"></span><span class="qc-name"></span><span class="qc-role"></span></div><div class="qc-text"></div>';
document.body.appendChild(comms);
const banner = document.createElement('div');
banner.id = 'quest-banner'; banner.hidden = true;
document.body.appendChild(banner);

const $ = (root, s) => root.querySelector(s);
let typed = '', typeAt = 0, commsTimer = 0, bannerTimer = 0;
const COMMS_MIN = 9, COMMS_CPS = 14; // the briefing stays up for COMMS_MIN s + its length at COMMS_CPS chars a second

let pendingSay = null; // on a phone the briefing waits for a banner or boss alert: one message at a time
function say(speaker, text) {
    if (document.body.classList.contains('touch') && (bossAlertUp() || !banner.hidden)) { pendingSay = [speaker, text]; return; }
    comms.style.setProperty('--speaker', speaker.color);
    $(comms, '.qc-name').textContent = speaker.name; $(comms, '.qc-role').textContent = speaker.role;
    typed = text; typeAt = 0; $(comms, '.qc-text').textContent = '';
    comms.hidden = false; commsTimer = COMMS_MIN + text.length / COMMS_CPS; // long enough to read twice
    _playCollectCyan();
}
/** A radio line in the comms panel (speaker { name, role, color }); on a phone it waits behind a banner or boss alert. */
export function radioSay(speaker, text) { say(speaker, text); }
/** Small talk (game/chatter.js): said only when nobody is speaking, and gone sooner. → was it said? */
export function radioChat(speaker, text) {
    if (commsTimer > 0 || pendingSay || !banner.hidden || bossAlertUp()) return false;
    say(speaker, text);
    if (commsTimer > 0) commsTimer = 3.5 + text.length / COMMS_CPS;
    return true;
}
let pending = null; // a banner waiting for a boss alert to clear
const bossAlertUp = () => document.getElementById('boss-alert')?.hidden === false;
function shout(html, kind, seconds = 3.5) {
    if (bossAlertUp()) { pending = [html, kind, seconds]; return; }
    banner.className = kind; banner.innerHTML = html; banner.hidden = false; bannerTimer = seconds;
    banner.style.animation = 'none'; void banner.offsetWidth; banner.style.animation = '';
}

onHook('questEvent', (event, q) => {
    if (event === 'start') { shout(`<div class="qb-kicker">☣ ${q.arc.toUpperCase()} · ${q.step + 1}/${q.steps}</div><div class="qb-name">${q.title}</div><div class="qb-line">${q.objective ?? questStatus()?.objective ?? ''}</div>`, 'start', 6); say(q.speaker, q.text); } // the banner first: on a phone the briefing follows it
    else if (event === 'complete') { _playKillConfirm(); shout(`<div class="qb-name">✔ QUEST COMPLETE</div><div class="qb-line">${q.title} · +${q.xp} XP</div>`, 'done', 5); }
    else if (event === 'arcComplete') shout(`<div class="qb-kicker">★ ARC COMPLETE ★</div><div class="qb-name">${q.arc}</div><div class="qb-line">+${q.xp} XP bonus</div>`, 'arc', 5);
    else if (event === 'bossReturn') shout('<div class="qb-name">IT\'S BACK!</div>', 'done', 2.5);
});

/** Once per rendered frame. */
export function updateQuestHud(rawDelta) {
    if (commsTimer > 0) {
        typeAt = Math.min(typed.length, typeAt + rawDelta * 55);
        $(comms, '.qc-text').textContent = typed.slice(0, Math.floor(typeAt));
        if ((commsTimer -= rawDelta) <= 0) comms.hidden = true;
    }
    if (bannerTimer > 0 && (bannerTimer -= rawDelta) <= 0) banner.hidden = true;
    if (pending && !bossAlertUp()) { const p = pending; pending = null; shout(...p); }
    if (pendingSay && !bossAlertUp() && banner.hidden) { const p = pendingSay; pendingSay = null; say(...p); }
}
