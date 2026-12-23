/**
 * Multiplayer ↔ the pilot career (src/career/career.js), one save for single-player and multiplayer.
 *   Match modes (tdm, ctf, pvp, co-op's wave run; MODES[mode].match): career mode 'mp-match' — the server pays match XP. Each gain comes as it
 *   is earned (MSG.XP, D-17: a pilot who leaves keeps it) and goes into the career × MP_BONUS at once; the end of the
 *   match (MATCH 'end' xp line) adds only the win / draw bonus × MP_BONUS and the match result, once per match (matchKey).
 *   Pilot and bot kills and the deaths for the lifetime stats come from DOWN / BOT_DOWN (the server's word, with the
 *   killing weapon w); the lifetime unit kills (and their weapon) from the playerKill hook, kind 'unit' only (IN-06).
 *   A combat medal (D-12) comes as an XP message with its id: the career counts it and the pilot sees a toast.
 *   A co-op wave run ends as a MATCH end of kind 'run': a win when the wing won it, else a loss — never a draw — and its
 *   grade goes into the career as the best for its run length when it is (career.js recordRun; lone wolf is marked).
 *   Free flight (shared skies): 'mp-free' — the in-game XP counts × MP_BONUS and kills through the playerKill hook
 *   (career.js does both); deaths come from DOWN here, as in a match.
 * The multiplayer nemesis (PROF-05, D-13, D-14) — only ever a bot, never another player:
 *   handleCareerDown    DOWN for this pilot with a bot as the killer (not a collision) → that bot's name is tallied
 *   checkNemesisRoster  the nemesis is in the enemy roster (the server names the enemy ace after HELLO.nem) → one radio
 *                       callout per match; its name tag carries a red skull (bots.js)
 *   handleNemesisDown   this pilot shot the nemesis down (BOT_DOWN) → NEMESIS_BONUS_XP × MP_BONUS into the career —
 *                       in a match mode only while the match is live (or in sudden death), and once per match (WR-03)
 * In a match mode the lifetime kills (units included) and deaths count only while the match is live or in sudden death,
 * as the server scores them: warmup and results kills are free flight (WR-03).
 * A rotation room's cycle winner (commitCycle) gets the cycle bonus × MP_BONUS once per cycle, from the last step's MATCH end.
 */
import { tr } from '../core/i18n.js';
import { MSG } from '../net/protocol.js';
import { net, onNet } from '../net/net.js';
import { curMode, onModeChange } from './modeState.js';
import { MEDALS, MP_BONUS, NEMESIS_BONUS_XP } from '../career/catalog.js';
import { CYCLE_BONUS_XP } from '../net/rotation.js';
import { addCareerXp, careerMode, careerRank, countDeath, countKill, countMedal, flush, nemesis, recordMatch, recordRun, scheduleFlush, setCareerMode, tallyDowned } from '../career/career.js';
import { showNotification } from '../ui/notifications.js';
import { radioSay } from '../ui/questHud.js';
import { onHook } from '../game/hooks.js';
import { botRoster, refreshNemesisTags } from './bots.js';

const committed = new Set(); // matchKey()s whose end was committed on this page
/** A match's name for good: the room's epoch (a server start and room creation) and the match number — 'ep:id', or null. */
export const matchKey = m => (Number.isFinite(m?.id) ? `${typeof m.ep === 'string' ? m.ep.slice(0, 40) : ''}:${m.id}` : null);

/**
 * Personal match XP the server sent as it was earned: { xp, src, medal? } → career XP × MP_BONUS, saved within a second.
 * A medal (src 'medal', a catalog id) is also counted in the career and shown as a toast.
 */
export function handleCareerXp(m) {
    if (careerMode() !== 'mp-match' || !m || !(m.xp > 0) || !Number.isFinite(m.xp)) return;
    addCareerXp(Math.round(m.xp * MP_BONUS), `mp-${m.src}`);
    const medal = m.src === 'medal' ? MEDALS.find(md => md.id === m.medal) : null;
    if (medal) {
        countMedal(medal.id);
        showNotification(`🎖 ${medal.name} +${Math.round(m.xp)} XP`, true, { local: true });
    }
    scheduleFlush();
}

/**
 * The end of a live match (MATCH 'end' — never the WELCOME copy): commits this pilot's win / draw bonus × MP_BONUS and
 * the result, once per match (matchKey: a match id seen before a server restart doesn't block a new one). → { line, careerXp: the whole match in career XP, rank: careerRank() after the commit },
 * or null when this match was committed already or has no line for this pilot (a late joiner).
 */
export function commitMatchEnd(m) {
    const line = m?.xp?.[`p${net.id}`], key = matchKey(m);
    if (key === null || committed.has(key) || !line || typeof line !== 'object') return null;
    committed.add(key);
    const win = Number.isFinite(line.win) ? line.win : 0, total = Number.isFinite(line.total) ? line.total : 0;
    if (win > 0) addCareerXp(Math.round(win * MP_BONUS), 'mp-win');
    // A wave run (kind 'run') has no winner to compare with a team (Pitfall 2): the whole wing won it or lost it, and it is never a draw
    // … so it goes into the career as a run: the match counters, a mission for a won one, the best grade for its length (D-29).
    // What the server sent is only handed over: save.js keeps a grade and a length it knows and nothing else
    if (m.kind === 'run') recordRun({ waves: m.waves, grade: m.grade, lone: m.loneWolf === true, won: m.won === true });
    else {
        const draw = m.winner === null || m.winner === undefined;
        const mine = curMode()?.match === 'ffa' ? m.winner === `p${net.id}` : m.winner === net.team;
        recordMatch(draw ? 'draw' : mine ? 'win' : 'loss');
    }
    flush(); // the results are a flush point (recordMatch and recordRun flush too; a second flush with nothing pending writes nothing)
    return { line, careerXp: Math.round(total * MP_BONUS), rank: careerRank() };
}

/**
 * The cycle winner's bonus (D-36): the last step's MATCH end of a rotation room carries cycle { n, winners, bonus } and the server
 * never pays it — this pilot's career does, if it is among the winners, once per cycle (ep and n: a cycle seen before a server
 * restart doesn't block a new one), as the bonus × MP_BONUS, never more than CYCLE_BONUS_XP. Called for a live end only, never
 * for the WELCOME copy of one. → whether the bonus went into the career.
 */
export function commitCycle(m) {
    const c = m?.cycle;
    if (!c || typeof c !== 'object' || !Number.isInteger(c.n) || c.n < 1) return false;
    const key = `${typeof m.ep === 'string' ? m.ep.slice(0, 40) : ''}:cycle:${c.n}`;
    if (committed.has(key)) return false;
    committed.add(key);
    if (!Array.isArray(c.winners) || !c.winners.includes(`p${net.id}`) || !(c.bonus > 0) || !Number.isFinite(c.bonus)) return false;
    const xp = Math.round(Math.min(c.bonus, CYCLE_BONUS_XP) * MP_BONUS);
    addCareerXp(xp, 'mp-cycle');
    scheduleFlush();
    showNotification(tr`★ Cycle winner +${xp} career XP`, true, { local: true });
    return true;
}

// --- The nemesis in multiplayer ---
const COMMAND = { name: 'COMMAND', role: 'Air control', color: '#ff4d4d' }; // as career/nemesis.js (single-player)
let calledOut = false, lastPhase = null; // the callout was made in this match; the match phase seen last
let matchMode = false, phaseKey = null, bonusPaidIn = undefined; // a match mode; matchKey of the phase seen last; of the match whose nemesis bonus was paid
/** Does a kill or death count now? Always in free flight; in a match mode only while it is live or in sudden death. */
const scoringNow = () => !matchMode || lastPhase === 'live' || lastPhase === 'sudden';
const sameName = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();
/** An enemy of this pilot: a bot on the other team, or a teamless ace (pvp). */
const enemyTeam = team => team === null || team === undefined || team !== net.team;

/** DOWN { id, by, bot, col }: this pilot shot down by a bot (by null, bot: its name; not a ram) → tallied. A player killer never is (D-13). */
export function handleCareerDown(m) {
    if (!m || m.id !== net.id || m.col || (m.by !== null && m.by !== undefined) || typeof m.bot !== 'string' || !m.bot) return;
    tallyDowned(m.bot);
    scheduleFlush();
}

/** A roster (WELCOME.bots, BOT_ROSTER, botRoster(): [{ name, team }]): the nemesis flying for the other side is called out once a match. */
export function checkNemesisRoster(list) {
    const nem = nemesis();
    refreshNemesisTags(); // the skull follows the current nemesis
    if (!nem || calledOut || !Array.isArray(list)) return;
    const bot = list.find(b => sameName(b?.name, nem.callsign) && enemyTeam(b.team));
    if (!bot) return;
    calledOut = true;
    radioSay(COMMAND, tr`Your nemesis ${bot.name} is in the air!`);
}

/** BOT_DOWN { by, name, col, gone }: this pilot shot its nemesis down (not a ram) → the revenge bonus in the career. */
export function handleNemesisDown(m) {
    const nem = nemesis();
    if (!m || !nem || m.by !== net.id || m.gone || m.col || !sameName(m.name, nem.callsign) || !scoringNow()) return;
    if (matchMode) {
        if (bonusPaidIn === phaseKey) return; // once per match: a respawned nemesis is no bonus farm
        bonusPaidIn = phaseKey;
    }
    const xp = Math.round(NEMESIS_BONUS_XP * MP_BONUS);
    addCareerXp(xp, 'nemesis');
    scheduleFlush();
    showNotification(tr`☠ Nemesis ${nem.callsign} down  +${xp} career XP`, true, { local: true });
}

/**
 * Called once by src/mp/index.js (the mode is read through curMode(): a rotation room's current one, the rotation row's own
 * at load). All of Phase 4's modes have a match lifecycle — a co-op step is 'mp-match' too — so a rotation room stays in
 * 'mp-match' through every switch; only shared skies is 'mp-free'. The mode is re-read at each switch (onModeChange): the
 * nemesis callout is made afresh, since a new step has a new roster.
 */
export function startCareerLink() {
    const match = !!curMode()?.match;
    matchMode = match;
    setCareerMode(match ? 'mp-match' : 'mp-free');
    onModeChange(row => {
        matchMode = !!row?.match;
        setCareerMode(matchMode ? 'mp-match' : 'mp-free');
        calledOut = false; lastPhase = null; // a switch ends the old step's phases: the next warmup begins a match afresh
    });
    // Every mode: this pilot shot down (multiplayer has no game over, so career.js's gameOver hook never counts it)
    onNet(MSG.DOWN, ({ id, by, col, w }) => {
        if (!scoringNow()) return;
        if (id === net.id) countDeath();
        else if (matchMode && by === net.id) countKill('pilot', col ? 'ram' : w);
    });
    onNet(MSG.DOWN, handleCareerDown);
    onNet(MSG.BOT_DOWN, handleNemesisDown);
    onNet('online', m => checkNemesisRoster(m?.bots));
    onNet(MSG.BOT_ROSTER, m => checkNemesisRoster(m?.bots));
    // One callout a match: a fresh warmup, or a match going live straight after the results (no warmup), starts a new one
    onHook('matchPhase', (phase, m) => {
        phaseKey = matchKey(m);
        const fresh = (phase === 'warmup' && lastPhase !== 'warmup') || (phase === 'live' && lastPhase === 'end');
        lastPhase = phase;
        if (!fresh) return;
        calledOut = false;
        checkNemesisRoster(botRoster()); // an ace that kept its name sends no new roster; a rename comes in the next BOT_ROSTER
    });
    if (!match) return;
    onNet(MSG.XP, handleCareerXp);
    onNet(MSG.BOT_DOWN, m => { if (!m.gone && m.by === net.id && scoringNow()) countKill('bot', m.col ? 'ram' : m.w); });
    // A ground or air unit this pilot destroyed (IN-06). Only kind 'unit': pilots, bots and aces are the server's (DOWN,
    // BOT_DOWN), so nothing counts twice; career.js's own playerKill listener counts only in 'sp' and 'mp-free'
    onHook('playerKill', (target, weapon, kind) => { if (kind === 'unit' && scoringNow()) countKill('unit', weapon); });
}
