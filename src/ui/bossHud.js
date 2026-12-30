/**
 * Freaky mode HUD (entities/bosses.js events through the 'bossEvent' hook):
 *   alert     a siren and a big "FREAKY EVENT" banner: the boss's name, what it does, how far and which way
 *   vignette  the screen edges pulse in the boss's colour for a few seconds
 *   frame     top centre while it lives: name, title, distance with a bearing arrow, a segmented HP bar whose lost
 *             part trails behind the fill, the 50 % mark where it turns ENRAGED, and its HP
 *   note      what has to be shot now, while the boss is guarded (entities/bossPhases.js); it flashes on a hit that did
 *             nothing. White marks on the bar: where the stages of the fight meet
 *   guard     hardmode (sim/duel.js): under the HP how much of his poise is left, with the cracks in it that a heavy hit breaks along, and
 *             a large line that calls his blow, the moment to dodge and the moment to strike
 *   task      hardmode: what he is doing with the place (combat/feats.js), with what is left of it
 *   endings   "DEFEATED +XP" or "ESCAPED"
 */
import { withKeys } from '../controls/keyNames.js';
import { tr } from '../core/i18n.js';
import { onHook } from '../game/hooks.js';
import { bossStatus } from '../entities/bosses.js';
import { plane } from '../player/plane.js';
import { DUEL } from '../sim/duel.js';
import { state } from '../state.js';
import { playBossRoar, playRebirth, playSiren } from '../audio.js';

const frame = document.createElement('div');
frame.id = 'boss-frame'; frame.hidden = true; frame.setAttribute('role', 'status');
frame.innerHTML = `
    <div class="bf-head"><span class="bf-skull">☠</span><span class="bf-name"></span><span class="bf-title"></span><span class="bf-dist"><span class="bf-arrow">▲</span><span class="bf-km"></span></span></div>
    <div class="bf-bar"><div class="bf-lag"></div><div class="bf-fill"></div><div class="bf-mark"></div></div>
    <div class="bf-guard" hidden><div class="bf-left"></div><div class="bf-cracks"></div></div>
    <div class="bf-task" hidden><span></span><b></b></div>
    <div class="bf-call" hidden></div>
    <div class="bf-note" hidden></div>
    <div class="bf-foot"><span class="bf-phase"></span><span class="bf-hp"></span></div>`;
document.body.appendChild(frame);
const alertEl = document.createElement('div');
alertEl.id = 'boss-alert'; alertEl.hidden = true; alertEl.setAttribute('role', 'alert');
document.body.appendChild(alertEl);
const vignette = document.createElement('div');
vignette.id = 'boss-vignette';
document.body.appendChild(vignette);

const $ = s => frame.querySelector(s), taskEl = $('.bf-task');
const nameEl = $('.bf-name'), titleEl = $('.bf-title'), kmEl = $('.bf-km'), arrowEl = $('.bf-arrow'), fill = $('.bf-fill'), lag = $('.bf-lag'), phaseEl = $('.bf-phase'), hpEl = $('.bf-hp'), noteEl = $('.bf-note'), bar = $('.bf-bar'), guard = $('.bf-guard'), left = $('.bf-left'), cracks = $('.bf-cracks'), callEl = $('.bf-call');
let flashedAt = -Infinity, marksKey = '';
let lagPct = 100, alertTimer = 0, shown = '';
const _f = new THREE.Vector3();

/** Distance in km and the bearing of the boss relative to the plane's heading (radians, clockwise). */
function whereIs(pos) {
    const dx = pos.x - plane.position.x, dz = pos.z - plane.position.z;
    _f.set(0, 0, 1).applyQuaternion(plane.quaternion);
    const rel = Math.atan2(dx, dz) - Math.atan2(_f.x, _f.z);
    return { km: Math.hypot(dx, dz) / 1000, bearing: -Math.atan2(Math.sin(rel), Math.cos(rel)) };
}
const compass = pos => { const a = (Math.atan2(pos.x - plane.position.x, pos.z - plane.position.z) * 180 / Math.PI + 360) % 360; return tr(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(a / 45) % 8]); };

function showAlert(kind, html, color, seconds = 4) {
    alertEl.className = `boss-alert-${kind}`;
    alertEl.style.setProperty('--boss', color);
    alertEl.innerHTML = html;
    alertEl.hidden = false;
    alertEl.style.animation = 'none'; void alertEl.offsetWidth; alertEl.style.animation = '';
    alertTimer = seconds;
}
function pulseVignette(color, seconds = 3) {
    vignette.style.setProperty('--boss', color);
    vignette.classList.remove('on'); void vignette.offsetWidth; vignette.classList.add('on');
    vignette.style.animationDuration = `${seconds / 3}s`;
    setTimeout(() => vignette.classList.remove('on'), seconds * 1000);
}

onHook('bossEvent', (event, au, text) => {
    const b = au.boss, d = b.def, at = whereIs(au.group.position);
    if (event === 'spawn') {
        playSiren(); setTimeout(playBossRoar, 1400);
        showAlert('spawn', `<div class="ba-kicker">${tr('⚠ FREAKY EVENT ⚠')}</div><div class="ba-name">${tr(d.name)}</div><div class="ba-line">${tr(d.verb)} · ${at.km.toFixed(1)} km ${compass(au.group.position)}</div>`, d.color, 4.5);
        pulseVignette(d.color, 3.6);
        lagPct = 100;
    } else if (event === 'enrage') {
        playBossRoar();
        showAlert('enrage', `<div class="ba-name">${tr`${d.name} IS ENRAGED`}</div><div class="ba-line">${tr('faster attacks · finish it!')}</div>`, d.color, 2.8);
        pulseVignette(d.color, 1.8);
    } else if (event === 'stage' || event === 'guard') { // a phase is over; or the boss puts up its next guard
        if (event === 'stage') playBossRoar();
        showAlert('enrage', `<div class="ba-name">${tr(event === 'stage' ? text : 'SHIELDED AGAIN')}</div><div class="ba-line">${tr(event === 'stage' ? 'now strike!' : text)}</div>`, d.color, 2.6);
        pulseVignette(d.color, 1.2);
    } else if (event === 'blocked') { // a hit that did nothing: the line that says what to shoot flashes
        if (performance.now() - flashedAt > 700) { flashedAt = performance.now(); noteEl.classList.remove('flash'); void noteEl.offsetWidth; noteEl.classList.add('flash'); }
    } else if (event === 'reborn') {
        playRebirth(); setTimeout(playBossRoar, 450);
        showAlert('enrage', `<div class="ba-kicker">${tr('🔥 FROM THE ASHES 🔥')}</div><div class="ba-name">${tr`${d.name} IS REBORN`}</div><div class="ba-line">${tr('it will not rise a third time — finish it!')}</div>`, d.color, 3.5);
        pulseVignette(d.color, 2.4);
        lagPct = 100;
    } else if (event === 'defeat') {
        showAlert('defeat', `<div class="ba-kicker">${tr('★ BOSS DEFEATED ★')}</div><div class="ba-name">${tr(d.name)}</div><div class="ba-line">+${au.boss.rewardXp ?? au.xpValue} XP</div>`, '#ffdd33', 4.5);
    } else if (event === 'leaving') {
        showAlert('escape', `<div class="ba-name">${tr`${d.name} IS LEAVING`}</div><div class="ba-line">${tr('last chance')}</div>`, d.color, 2.5);
    } else if (event === 'escape') {
        showAlert('escape', `<div class="ba-name">${tr`${d.name} ESCAPED`}</div>`, '#aaaaaa', 2.5);
    }
});

/** Once per rendered frame. */
export function updateBossHud(rawDelta) {
    if (alertTimer > 0 && (alertTimer -= rawDelta) <= 0) alertEl.hidden = true;
    const s = bossStatus();
    const visible = !!s && s.phase !== 'leave' && !state.isGameOver;
    if (frame.hidden === visible) { frame.hidden = !visible; document.body.classList.toggle('boss-up', visible); } // touch layout moves the objective below it
    if (!visible) return;
    if (shown !== tr(s.name)) { shown = tr(s.name); nameEl.textContent = shown; titleEl.textContent = tr(s.title); frame.style.setProperty('--boss', s.color); }
    const pct = Math.max(0, (s.hp / s.maxHp) * 100);
    lagPct = Math.max(pct, lagPct - rawDelta * 18); // the lost HP drains behind the fill
    // Its phases (entities/bossPhases.js): what to shoot now, and where on the bar the stages meet
    const note = withKeys(tr(s.note ?? ''));
    if (noteEl.textContent !== note) { noteEl.textContent = note; noteEl.hidden = !note; }
    const d = s.duel, call = d ? withKeys(tr(d.call)) : '';
    guard.hidden = !d?.guard;
    const task = d?.task ? withKeys(tr(d.task)) : ''; // what he is doing with the place
    if (taskEl.firstChild.textContent !== task) { taskEl.firstChild.textContent = task; taskEl.hidden = !task; } if (task && taskEl.lastChild.textContent !== d.count) taskEl.lastChild.textContent = d.count;
    if (d) { left.style.width = `${d.poise * 100}%`; cracks.style.width = `${Math.min(d.poise, d.cracks) * 100}%`; guard.classList.toggle('ripe', d.cracks >= DUEL.parry); }
    if (callEl.textContent !== call || callEl.dataset.tone !== (d?.tone ?? '')) { callEl.textContent = call; callEl.hidden = !call; callEl.dataset.tone = d?.tone ?? ''; }
    frame.classList.toggle('open', d?.tone === 'open');
    frame.classList.toggle('guarded', !!s.guarded);
    const key = (s.marks ?? []).join();
    if (key !== marksKey) {
        marksKey = key;
        bar.querySelectorAll('.bf-stage').forEach(e => e.remove());
        for (const m of s.marks ?? []) { const e = document.createElement('div'); e.className = 'bf-stage'; e.style.left = `${m * 100}%`; bar.appendChild(e); }
    }
    fill.style.width = `${pct}%`; lag.style.width = `${lagPct}%`;
    frame.classList.toggle('enraged', s.enraged);
    phaseEl.textContent = s.phase === 'emerge' ? tr('EMERGING') : [s.guarded && tr('SHIELDED'), s.enraged && tr('ENRAGED')].filter(Boolean).join(' · ');
    hpEl.textContent = `${Math.ceil(s.hp * (d?.tough ?? 1))} / ${Math.round(s.maxHp * (d?.tough ?? 1))}`;
    const w = whereIs(s.position);
    kmEl.textContent = `${w.km.toFixed(1)} km`;
    arrowEl.style.transform = `rotate(${w.bearing}rad)`;
}
