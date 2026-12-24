/**
 * Freaky mode quest HUD (game/quests.js, through the 'questEvent' hook):
 *   comms     the talking heads: a portrait (ui/portraits.js) whose mouth moves while its line types out. Lines queue up;
 *             everything the story says is kept for the log in the pause menu
 *   (the objective itself — quest, progress, distance and bearing — is in the one objective panel, game/mission.js)
 *   banners   "QUEST COMPLETE +XP", "ARC COMPLETE", "IT'S BACK"
 * The rest of the game speaks through the same panel: radioSay (a callout), radioChat (small talk), radioStory (a story of its own).
 */
import { tr } from '../core/i18n.js';
import { onHook, runHooks } from '../game/hooks.js';
import { questStatus } from '../game/quests.js';
import { lineSeconds, speakerOf } from '../game/questData.js';
import { reducedMotion } from '../core/settings.js';
import { playRadio } from '../audio.js';
import { PORTRAIT, drawPortrait, faceOf } from './portraits.js';

const comms = document.createElement('div');
comms.id = 'quest-comms'; comms.hidden = true; comms.setAttribute('role', 'log');
comms.innerHTML = '<canvas class="qc-face" aria-hidden="true"></canvas><div class="qc-body"><div class="qc-who"><span class="qc-dot"></span><span class="qc-name"></span><span class="qc-role"></span></div><div class="qc-text"></div></div>';
document.body.appendChild(comms);
const banner = document.createElement('div');
banner.id = 'quest-banner'; banner.hidden = true;
document.body.appendChild(banner);

const $ = (root, s) => root.querySelector(s);
const nameEl = $(comms, '.qc-name'), roleEl = $(comms, '.qc-role'), textEl = $(comms, '.qc-text'), canvas = $(comms, '.qc-face');
canvas.width = PORTRAIT.w * 2; canvas.height = PORTRAIT.h * 2; // twice its size on screen: sharp on a phone as well
const ctx = canvas.getContext('2d');

// --- The portrait ----------------------------------------------------------------------------------------------------
const TYPE_CPS = 36, FACE_FPS = 24;
let speaker = null, face = 'ace', mood = 'calm', open = 0, burst = 0, clock = 0, paintIn = 0, sylIn = 0;
/** How wide the mouth opens for a letter: vowels wide, m b p shut. */
const mouthFor = ch => (/[aàą]/i.test(ch) ? 1 : /[oeięó]/i.test(ch) ? 0.7 : /[uy]/i.test(ch) ? 0.5 : /[mbp\s.,!?…:;'’-]/i.test(ch) ? 0 : 0.28);
function paintFace(dt, ch) {
    clock += dt; burst = Math.max(0, burst - dt * 2.6); sylIn -= dt;
    const want = ch ? mouthFor(ch) : 0;
    if (want >= 0.5 && sylIn <= 0) { sylIn = 0.12; runHooks('talk', 'syllable', face); }
    open += (want - open) * Math.min(1, dt * (want > open ? 26 : 15));
    if ((paintIn -= dt) > 0) return;
    paintIn = 1 / FACE_FPS;
    drawPortrait(ctx, face, { t: clock, open, mood, color: speaker.color, burst, still: reducedMotion() });
}

// --- What is said ----------------------------------------------------------------------------------------------------
let typed = '', typeAt = 0, commsTimer = 0, bannerTimer = 0, story = false;
const queue = []; // lines waiting: { speaker, mood, text, seconds, story }
const COMMS_MIN = 9, COMMS_CPS = 14; // a callout stays up for COMMS_MIN s + its length at COMMS_CPS chars a second

const hintUp = () => document.querySelector('#first-flight-hint:not(.pinned)')?.hidden === false;
/** On a phone the panel waits for a banner, a boss alert or the first flight's controls hint (in the same place): one message at a time. */
const held = () => document.body.classList.contains('touch') && (bossAlertUp() || !banner.hidden || hintUp());
function show(l) {
    const changed = comms.hidden || speaker?.name !== l.speaker.name;
    speaker = l.speaker; mood = l.mood ?? 'calm'; story = !!l.story;
    comms.style.setProperty('--speaker', speaker.color);
    nameEl.textContent = tr(speaker.name); roleEl.textContent = tr(speaker.role);
    typed = l.text; typeAt = 0; textEl.textContent = '';
    commsTimer = l.seconds;
    face = faceOf(speaker); paintIn = 0;
    if (changed) {
        burst = 0.9; open = 0;
        comms.hidden = false; comms.classList.remove('in'); void comms.offsetWidth; comms.classList.add('in');
        runHooks('talk', 'open', face);
        playRadio();
    }
    paintFace(0, '');
}
/** A line that takes the panel at once, unless the story is speaking (then it waits its turn) or a phone shows a banner. */
function say(who, line, seconds = COMMS_MIN) {
    const text = tr(line); seconds += text.length / COMMS_CPS;
    const l = { speaker: who, text, seconds };
    if (held() || (story && commsTimer > 0) || queue.some(q => q.story)) { const i = queue.findIndex(q => !q.story); if (i >= 0) queue.splice(i, 1); queue.push(l); return; } // one callout waits, the newest
    show(l);
}
/** The story's lines [speaker (a SPEAKERS key, or a speaker), mood, text], one after the other; small talk gives way to them. */
function tell(lines) {
    for (const [key, m, line] of lines ?? []) { const text = tr(line), l = { speaker: typeof key === 'string' ? speakerOf(key) : key, mood: m, text, seconds: lineSeconds(text), story: true }; queue.push(l); remember(l); }
    if (!story) commsTimer = Math.min(commsTimer, 0.01);
    pump();
}
function pump() { if (queue.length && commsTimer <= 0 && !held()) show(queue.shift()); }
/** The quest moved on: what was not said yet is dropped (the log has it), the line on screen ends soon. */
function hurry() { for (let i = queue.length - 1; i >= 0; i--) if (queue[i].story) queue.splice(i, 1); if (story) commsTimer = Math.min(commsTimer, 1.6); }

/** A radio line in the comms panel (speaker { name, role, color, face? }); on a phone it waits behind a banner or boss alert. */
export function radioSay(who, text) { say(who, text); }
/** Small talk (game/chatter.js): said only when nobody is speaking, and gone sooner. → was it said? */
export function radioChat(who, text) {
    if (commsTimer > 0 || queue.length || !banner.hidden || bossAlertUp()) return false;
    say(who, text, 3.5);
    return true;
}
/** The story of a place of its own (toybox/rooms/raidTalk.js): what is left of the last scene gives way to these lines, unless they `wait` for it. */
export function radioStory(lines, wait = false) { if (!wait) hurry(); tell(lines); }

// --- The log in the pause menu -----------------------------------------------------------------------------------------
const logBox = document.getElementById('story-log'), logList = logBox?.querySelector('div');
const LOG_MAX = 60;
function remember({ speaker: who, text }) {
    if (!logList) return;
    logBox.hidden = false;
    const p = document.createElement('p'), b = document.createElement('b');
    b.textContent = tr(who.name); b.style.color = who.color;
    p.append(b, ` ${text}`);
    logList.append(p);
    while (logList.childElementCount > LOG_MAX) logList.firstChild.remove();
}
logBox?.addEventListener('toggle', () => { logList.scrollTop = logList.scrollHeight; }); // the latest words first in view

let pending = null; // a banner waiting for a boss alert to clear
const bossAlertUp = () => document.getElementById('boss-alert')?.hidden === false;
function shout(html, kind, seconds = 3.5) {
    if (bossAlertUp()) { pending = [html, kind, seconds]; return; }
    banner.className = kind; banner.innerHTML = html; banner.hidden = false; bannerTimer = seconds;
    banner.style.animation = 'none'; void banner.offsetWidth; banner.style.animation = '';
}

onHook('questEvent', (event, q) => {
    if (event === 'start') { shout(`<div class="qb-kicker">${tr`☣ CHAPTER ${q.arcIndex + 1} · ${tr(q.arc).toUpperCase()} · ${q.step + 1}/${q.steps}`}</div><div class="qb-name">${tr(q.title)}</div><div class="qb-line">${tr(q.objective ?? questStatus()?.objective ?? '')}</div>`, 'start', 6); tell(q.say); } // the banner first: on a phone the briefing follows it
    else if (event === 'complete') { shout(`<div class="qb-name">${tr('✔ QUEST COMPLETE')}</div><div class="qb-line">${tr(q.title)} · +${q.xp} XP</div>`, 'done', 5); hurry(); tell(q.say); }
    else if (event === 'arcComplete') { shout(`<div class="qb-kicker">${tr`★ CHAPTER ${q.arcIndex + 1} COMPLETE ★`}</div><div class="qb-name">${tr(q.arc)}</div><div class="qb-line">${tr`+${q.xp} XP bonus`}</div>`, 'arc', 5); tell(q.say); }
    else if (event === 'bossReturn') shout(`<div class="qb-name">${tr('IT\'S BACK!')}</div>`, 'done', 2.5);
    else if (event === 'call') { if (queue.length < 2) tell(q.say); } // a remark on the fight: not behind a pile of others
    else if (event === 'stop') { hurry(); if (story) commsTimer = Math.min(commsTimer, 0.01); }
});

/** Once per rendered frame. */
export function updateQuestHud(rawDelta) {
    if (document.body.classList.contains('menu-open')) return; // the panel is hidden behind a menu: nobody speaks to a closed door
    if (commsTimer > 0) {
        typeAt = Math.min(typed.length, typeAt + rawDelta * TYPE_CPS);
        const n = Math.floor(typeAt);
        if (textEl.textContent.length !== n) textEl.textContent = typed.slice(0, n);
        paintFace(rawDelta, n < typed.length ? typed[n] : '');
        if ((commsTimer -= rawDelta) <= 0) { pump(); if (commsTimer <= 0) { comms.hidden = true; story = false; runHooks('talk', 'close', face); } }
    } else pump();
    if (bannerTimer > 0 && (bannerTimer -= rawDelta) <= 0) banner.hidden = true;
    if (pending && !bossAlertUp()) { const p = pending; pending = null; shout(...p); }
}
