/**
 * The single-player nemesis (PROF-05, D-13, D-14): the Ace Hunt ace that shot the pilot down most often.
 *   gameOver    shot down with an ace's bullet or missile in the last 10 s → that callsign is tallied in the career
 *   aceSpawned  the run's first ace takes the nemesis callsign (entities/rival.js spawnRival) → a radio callout
 *               (its name tag carries a red skull: ui/labels.js marker)
 *   rivalDown   the nemesis shot down (not crashed) → NEMESIS_BONUS_XP on top of the kill's XP (the career gets it 1:1
 *               through addXP's listener)
 * Single-player only (RULES.respawn false); multiplayer's server bots are tallied elsewhere. Hooks only: no three.js,
 * no src/mp or src/net import, and no Math.random — the nemesis changes a name, never how an ace flies or fights.
 */
import { tr } from '../core/i18n.js';
import { onHook } from '../game/hooks.js';
import { RULES } from '../game/rules.js';
import { lastAceAttacker } from '../combat/collision.js';
import { radioSay } from '../ui/questHud.js';
import { addXP } from '../game/progression.js';
import { showNotification } from '../ui/notifications.js';
import { scheduleFlush, tallyDowned } from './career.js';
import { NEMESIS_BONUS_XP } from './catalog.js';

const ATTRIBUTION_FRAMES = 600; // an ace's hit counts for the shoot-down within 10 s (60 fps frames)
const COMMAND = { name: 'COMMAND', role: 'Air control', color: '#ff4d4d' };

onHook('gameOver', ({ victory = false } = {}) => {
    if (victory || RULES.respawn) return;
    const callsign = lastAceAttacker(ATTRIBUTION_FRAMES, true); // consumed: a respawn-here run starts clean
    if (!callsign) return; // a crash, ground fire or a boss: nobody is tallied
    tallyDowned(callsign);
    scheduleFlush();
});

onHook('aceSpawned', au => {
    if (au?.nemesis) radioSay(COMMAND, tr`Your nemesis ${au.callsign} is in the air!`);
});

onHook('rivalDown', r => {
    if (!r?.nemesis || !(r.hp <= 0) || r.crashed || r.gone) return; // revenge counts only when it is shot down
    addXP(NEMESIS_BONUS_XP, 'nemesis');
    showNotification(tr`☠ Nemesis ${r.callsign} shot down  +${NEMESIS_BONUS_XP} XP`, true, { local: true });
});
