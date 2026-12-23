/**
 * Radio chatter: COMMAND comments on what happens in a single-player flight, and the aces have a word of their own.
 *
 * Only small talk. Nothing is said over a quest briefing, a banner or a boss alert (ui/questHud.js radioChat), nor within
 * GAP seconds of the last line, and no line carries anything the HUD does not show. Hooks only: which line is said is
 * drawn off the seeded stream (core/offSeed.js). Multiplayer has its own radio (src/mp).
 */
import { tr } from '../core/i18n.js';
import { fxRandom } from '../core/offSeed.js';
import { settings } from '../core/settings.js';
import { state } from '../state.js';
import { onHook } from './hooks.js';
import { RULES } from './rules.js';
import { radioChat } from '../ui/questHud.js';

const GAP = 22; // seconds between two lines
const COMMAND = { name: 'COMMAND', role: 'Air control', color: '#35d6ff' };
const LINES = {
    launch: ['Good hunting, pilot. Hostile bases on every island you can see.', 'You are cleared hot. Pick a base and make some noise.', 'Radar is all yours. Stay low and they will see you late.'],
    wave: ['Fast movers inbound. Check your six.', 'Interceptors are up, and they know where you are.', 'Company coming. Keep some flares back.'],
    elite: ['Gold paint on the leader. That one is an elite, lead your shots.', 'An elite is flying with them. It weaves, so wait for the turn.'],
    base: [b => tr`${b} is off the map. Clean work.`, b => tr`No more signals from ${b}. On to the next.`, b => tr`${b} has gone quiet. Command owes you a drink.`],
    streak: ['Somebody down there is having a very bad day.', 'Slow down, you are making the others look bad.', 'I have stopped counting. Keep going.'],
    hurt: ['You are trailing smoke. Hearts patch you up, go and find one.', 'That airframe will not take much more. Break off.'],
    edge: ['That is the edge of our airspace. Autopilot is bringing you round.', 'Nothing out there but water. Turning you back.'],
};
/** What an ace says when it launches and when it goes down, by the first letter of its callsign: the same ace always talks the same way. */
const ACES = [
    { role: 'Boastful', up: 'Save your ammunition. You will not get to use it.', down: 'Lucky shot. That was a lucky shot!' },
    { role: 'Cold', up: 'Target acquired. This will be brief.', down: 'Noted.' },
    { role: 'Cheerful', up: 'Lovely weather for it, no?', down: 'Ha! Well flown. Same time tomorrow?' },
    { role: 'Bitter', up: 'You burned my airfield. Now it is my turn.', down: 'It was never about winning.' },
];
const voice = ace => ({ ...ACES[(ace.callsign?.charCodeAt(0) ?? 0) % ACES.length] });

let quiet = 0, launched = false, wasHurt = false, wasEdge = false, kills = 0, killAt = 0;
function chat(speaker, text) {
    if (RULES.respawn || state.isGameOver || quiet > 0) return; // single-player only
    if (radioChat(speaker, text)) quiet = GAP;
}
const command = (topic, ...args) => { const list = LINES[topic], line = list[Math.floor(fxRandom() * list.length)]; chat(COMMAND, typeof line === 'function' ? line(...args) : line); };

onHook('interceptors', (wave, count, elites) => command(elites ? 'elite' : 'wave'));
onHook('baseDown', base => command('base', base.name));
onHook('aceSpawned', ace => { if (ace && !ace.nemesis) { const v = voice(ace); chat({ name: tr`ACE ${ace.callsign}`, role: v.role, color: '#ff5d8f' }, v.up); } }); // the nemesis is COMMAND's to announce (career/nemesis.js)
onHook('rivalDown', ace => { if (ace && ace.hp <= 0 && !ace.crashed && !ace.gone) { const v = voice(ace); chat({ name: tr`ACE ${ace.callsign}`, role: v.role, color: '#ff5d8f' }, v.down); } });
onHook('playerKill', () => {
    kills = state._gameElapsed - killAt < 8 * 60 ? kills + 1 : 1; killAt = state._gameElapsed; // within 8 s of the last one
    if (kills === 5) command('streak');
});
onHook('frame', rawDelta => {
    if (state.isPaused || state.awaitingStart || state.isGameOver) return;
    quiet = Math.max(0, quiet - rawDelta);
    if (!launched && state._gameElapsed > 6 * 60) { launched = true; if (!settings.freakyMode) command('launch'); } // the Plot opens with its own briefing
    const hurt = state.planeHP < 0.3 * state.maxHP, edge = !!state._edgeTurn;
    if (hurt && !wasHurt) command('hurt');
    if (edge && !wasEdge) command('edge');
    wasHurt = hurt; wasEdge = edge;
});
