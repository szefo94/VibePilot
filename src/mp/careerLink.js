/**
 * Multiplayer ↔ the pilot career (src/career/career.js), one save for single-player and multiplayer.
 *   Match modes (tdm, pvp; MODES[mode].match): career mode 'mp-match' — the server pays match XP. Each gain comes as it
 *   is earned (MSG.XP, D-17: a pilot who leaves keeps it) and goes into the career × MP_BONUS at once; the end of the
 *   match (MATCH 'end' xp line) adds only the win / draw bonus × MP_BONUS and the match result, once per match id.
 *   Kills and deaths for the lifetime stats come from DOWN / BOT_DOWN (the server's word, with the killing weapon w). A
 *   combat medal (D-12) comes as an XP message with its id: the career counts it and the pilot sees a toast.
 *   Free flight (co-op, shared skies): 'mp-free' — the in-game XP counts × MP_BONUS and kills through the playerKill hook
 *   (career.js does both); deaths come from DOWN here, as in a match.
 */
import { MODES, MSG } from '../net/protocol.js';
import { net, onNet } from '../net/net.js';
import { MEDALS, MP_BONUS } from '../career/catalog.js';
import { addCareerXp, careerMode, careerRank, countDeath, countKill, countMedal, flush, recordMatch, scheduleFlush, setCareerMode } from '../career/career.js';
import { showNotification } from '../ui/notifications.js';

const committed = new Set(); // match ids whose end was committed on this page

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
 * the result, once per match id. → { line, careerXp: the whole match in career XP, rank: careerRank() after the commit },
 * or null when this match was committed already or has no line for this pilot (a late joiner).
 */
export function commitMatchEnd(m) {
    const line = m?.xp?.[`p${net.id}`];
    if (!Number.isFinite(m?.id) || committed.has(m.id) || !line || typeof line !== 'object') return null;
    committed.add(m.id);
    const win = Number.isFinite(line.win) ? line.win : 0, total = Number.isFinite(line.total) ? line.total : 0;
    if (win > 0) addCareerXp(Math.round(win * MP_BONUS), 'mp-win');
    const draw = m.winner === null || m.winner === undefined;
    const mine = MODES[net.mode]?.match === 'ffa' ? m.winner === `p${net.id}` : m.winner === net.team;
    recordMatch(draw ? 'draw' : mine ? 'win' : 'loss');
    flush(); // the results are a flush point (recordMatch flushes too; a second flush with nothing pending writes nothing)
    return { line, careerXp: Math.round(total * MP_BONUS), rank: careerRank() };
}

/** Called once by src/mp/index.js with the room's mode. */
export function startCareerLink(mode) {
    const match = !!MODES[mode]?.match;
    setCareerMode(match ? 'mp-match' : 'mp-free');
    // Every mode: this pilot shot down (multiplayer has no game over, so career.js's gameOver hook never counts it)
    onNet(MSG.DOWN, ({ id, by, col, w }) => {
        if (id === net.id) countDeath();
        else if (match && by === net.id) countKill('pilot', col ? 'ram' : w);
    });
    if (!match) return;
    onNet(MSG.XP, handleCareerXp);
    onNet(MSG.BOT_DOWN, m => { if (!m.gone && m.by === net.id) countKill('bot', m.col ? 'ram' : m.w); });
}
