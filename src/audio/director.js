/**
 * Decides what the sound of the moment is, from what the game already says about itself (game/hooks.js, `state`).
 *
 *   music     the start menu · calm flight in two layers · a fight · a boss, louder once it is angry · how it ended
 *   heat      0…1, how hot the fight is: shots given and taken, hits and missile locks raise it, quiet cools it. The fight's
 *             music starts at HOT and ends at COOL, so that it does not flicker
 *   effects   fanfares, the ground warning, a heart that struggles, what flies past, menu clicks, radio voices
 *
 * The place is the song: ?toybox=<place> has its own, everything else is the islands' (songs.js).
 */
import { ceilingLevel, waterLevel } from '../config.js';
import { playDown, playFanfare, playFlyby, playHeartbeat, playPullUp, playSyllable, playUi, playWhizz } from '../audio.js';
import { settings } from '../core/settings.js';
import { bossStatus } from '../entities/bosses.js';
import { airUnits, enemyBullets } from '../entities/registry.js';
import { onHook } from '../game/hooks.js';
import { plane } from '../player/plane.js';
import { vehicle } from '../player/vehicle.js';
import { state } from '../state.js';
import { threatLevel } from '../ui/threatTone.js';
import { flightWarning } from '../ui/threats.js';
import { heightAt } from '../world/terrain.js';
import { timeOfDay } from '../world/sky.js';
import { updateAmbience } from './ambience.js';
import { audible, ctx, music, onAudio } from './mixer.js';
import { createPlayer } from './player.js';
import { takeOf, variantOf } from './songs.js';
import { setTuning } from './tuning.js';
import { panOf } from './where.js';

const params = new URLSearchParams(location.search), TOYBOX = params.get('toybox') ?? (params.has('bedroom') ? 'room' : null); // the ?bedroom fly-through is a child's room too
const PLACE = TOYBOX === null ? 'islands' : TOYBOX, ASKED = params.get('song');
const draw = () => takeOf(PLACE, crypto.getRandomValues(new Uint8Array(1))[0] / 256, ASKED); // (not from the seeded numbers: they are the map's)
let SONG = draw(), flown = false;
const HOT = 0.55, COOL = 0.2, COOLING = 0.045; // heat a second: a lone fight's music lasts some ten seconds past the last shot
const AHEAD = 0.35; // seconds of music handed over in advance: a slow frame is not heard

let player = null, tone = null, heat = 0, fighting = false, ended = false, wasOver = false;
const flying = () => !state.awaitingStart && !state.isPaused && !state.isGameOver;
const diving = () => vehicle()?.id === 'sub';
const warm = (amount, most = 1) => { if (heat < most) heat = Math.min(most, heat + amount); };

function wanted() {
    if (state.awaitingStart) return { song: 'islands', section: 'menu', level: 1 };
    if (state.isGameOver) return SONG === 'islands' ? { song: SONG, section: 'menu', level: 1 } : { song: SONG, section: 'fly', level: 0 };
    if (flown) { flown = false; SONG = draw(); } // another flight
    const boss = bossStatus();
    if (boss && boss.phase !== 'leave') return { song: SONG, section: variantOf(SONG, `boss_${boss.kind}`, 'boss'), level: boss.enraged || boss.hp < boss.maxHp * 0.4 ? 2 : 1 };
    if (fighting) return { song: SONG, section: 'fight', level: 2 };
    return { song: SONG, section: diving() ? variantOf(SONG, 'under', 'fly') : 'fly', level: heat > 0.08 || TOYBOX !== null ? 1 : 0 };
}
/** Hands over the next notes; a timer runs it, so the music does not depend on the frame rate. */
function conduct() {
    if (!audible('music')) return;
    player.want(wanted());
    player.run(ctx.currentTime + AHEAD);
    setTuning(player.key());
}
onAudio(() => {
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 18000; tone.Q.value = 0.3; tone.connect(music);
    player = createPlayer(ctx, tone);
    setInterval(conduct, 60);
});

// --- What raises the heat, and what is worth a call ---
onHook('unitHit', (target, amount, weapon, shooter) => { if (!shooter) warm(0.09); });
onHook('playerFired', weapon => { if (weapon !== 'flare' && weapon !== 'cry') warm(weapon === 'gun' ? 0.012 : 0.06, 0.5); }); // shooting at nothing is no fight
onHook('interceptors', () => warm(0.7));
onHook('aceSpawned', () => warm(0.6));
onHook('playerDown', () => { heat = 0; playDown(); });
onHook('baseDown', () => playFanfare('big'));
onHook('questEvent', event => { if (event === 'complete' || event === 'arcComplete') playFanfare(event === 'complete' ? 'small' : 'big'); });
onHook('bossEvent', event => { if (event === 'defeat') sting('win'); });
onHook('matchPhase', phase => { if (phase === 'results') sting('win'); });
onHook('gameOver', ({ victory }) => { ended = flown = true; sting(victory ? 'win' : 'lose'); });
onHook('talk', (event, face) => { if (event === 'syllable') playSyllable(face); });
function sting(section) { heat = 0; fighting = false; if (audible('music')) player.sting(SONG, section); }

// --- What flies past ---
const seen = new WeakMap(); // air unit → its distance a moment ago and how fast it was closing
let lookAt = 0, passAt = 0, whizzAt = 0;
function listenAround(s) {
    if ((lookAt -= s) > 0) return;
    const dt = 0.06 - lookAt; lookAt = 0.06;
    passAt -= dt; whizzAt -= dt;
    for (const au of airUnits) {
        const d = au.group.position.distanceTo(plane.position);
        if (d > 160) { if (d < 400 && au.isHostile) warm(0.0008); continue; }
        const was = seen.get(au), closing = was ? (was.d - d) / dt : 0;
        if (was && passAt <= 0 && was.closing > 22 && closing <= 0 && d < 60) { passAt = 0.5; playFlyby(1 - d / 60, panOf(au.group.position)); }
        if (was) { was.d = d; was.closing = closing; } else seen.set(au, { d, closing });
    }
    let near = 0;
    for (const b of enemyBullets) {
        const d = b.position.distanceToSquared(plane.position);
        if (d < 120 * 120) near++;
        if (d < 100 && whizzAt <= 0) { whizzAt = 0.14; playWhizz(panOf(b.position)); }
    }
    if (near) warm(0.02 + 0.004 * near);
    const threat = threatLevel();
    if (threat) warm(threat > 1 ? 0.08 : 0.03);
}

// --- Warnings that come from the plane itself ---
let whoopAt = 0, beatAt = 0, hp = state.planeHP, level = state.level;
const _nose = new THREE.Vector3();
function cockpit(s) {
    whoopAt -= s; beatAt -= s;
    if (flightWarning() === 'PULL UP' && whoopAt <= 0 && _nose.set(0, 0, 1).applyQuaternion(plane.quaternion).y < -0.06) { whoopAt = 0.75; playPullUp(); } // low is fine, low and going down is not
    if (state.planeHP > 0 && state.planeHP <= 0.25 * state.maxHP && !state._playerDown && beatAt <= 0) { beatAt = 1.15; playHeartbeat(); }
    if (state.planeHP < hp) warm(0.25);
    if (state.level > level) playFanfare('big');
    hp = state.planeHP; level = state.level;
}

onHook('frame', rawDelta => {
    if (!ctx) return;
    const s = Math.min(rawDelta, 0.25), on = flying();
    if (on) {
        heat = Math.max(0, heat - COOLING * s);
        listenAround(s); cockpit(s);
        fighting = fighting ? heat > COOL : heat > HOT;
    }
    if (state.isGameOver && !wasOver && !ended) sting('win'); // a Toybox mission cannot be lost
    if (wasOver && !state.isGameOver) ended = false;
    wasOver = state.isGameOver;
    if (tone) tone.frequency.setTargetAtTime(state.isPaused ? 520 : 18000, ctx.currentTime, 0.12); // paused: the music goes on behind a door
    const p = plane.position, ground = SONG === 'islands' ? heightAt(p.x, p.z) : 0;
    updateAmbience(PLACE, on, { low: Math.max(0, 1 - (p.y - Math.max(waterLevel, ground)) / (ceilingLevel * 0.45)), water: ground <= waterLevel ? 1 : 0.15, night: timeOfDay() === 'night', under: diving() });
});

// --- Menus: every button is heard, whatever made it (mouse, touch, keys, gamepad) ---
const CONTROL = 'button, summary, select, input[type="checkbox"], [role="tab"]';
document.addEventListener('click', e => { if (e.target.closest?.(CONTROL) && !e.target.closest('[data-hold], [data-activate]')) playUi('click'); });
document.addEventListener('focusin', e => { if (!flying() && e.target.matches?.(CONTROL)) playUi('move'); });
document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !flying()) { const el = e.target.closest?.('button'); if (el && !el.contains(e.relatedTarget)) playUi('move'); } });

/** For tests and ?perf: the state of the music. */
export const _soundDebug = { status: () => ({ ...player?.status(), heat, fighting, wanted: wanted(), volume: settings.musicVolume }), warm };
