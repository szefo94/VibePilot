/**
 * What the two games on straw say about their rules (cuePlay.js, cuePanel.js), in English; Polish in lang/plCue.js.
 *   onNow(game, mine)          one sentence: what the one whose turn it is has to do now
 *   verdict(game, v, who, was) after a shot: [title, sentence], or null when there is nothing to explain. `game` as it was when the shot was
 *                              played, v: sim/cueRules.js judge, who: 0 the player, 1 Kostek
 *   ending(game, v)            why it is over
 *   RULES[kind]                the card of rules, a line each
 */
import { tr } from '../../core/i18n.js';
import { isRed, legal } from '../../sim/cueRules.js';

export const RULES = Object.freeze({
    pool: ['Hit the white ball with your tank. The white has to touch a ball of your group first.', 'The first ball potted after the break decides the groups: full (1 to 7) or half (9 to 15).', 'Whoever pots a ball of their own goes on. Otherwise the other one plays.', 'After the hit some ball has to reach a cushion or drop, or else it is a foul.', 'After a foul the other one may put the white anywhere.', 'The black 8 comes last. Whoever pots it too early, or with a foul, loses.'],
    snooker: ['Pot a red (1 point), then a colour, then a red again, as long as there are reds.', 'The number on a ball is its points: yellow 2, green 3, brown 4, blue 5, pink 6, black 7.', 'Reds stay down. Colours come back to their spots until the last red is gone.', 'After the reds the colours go in order, from 2 to 7, and stay down.', 'Hit or pot the wrong ball, and the other one gets its points, 4 at least.', 'Whoever misses hands over the table. More points at the end win.'],
});
const mineOf = (game, who) => (game.kind === 'pool' ? game.groups[who] : null);

export function onNow(game) {
    if (game.kind === 'pool') {
        if (game.breaks) return 'The break: hit the triangle hard. Hold [fire] and let go when the bar is long.';
        const g = mineOf(game, game.turn), on = legal(game);
        if (!g) return 'The table is open: pot any ball but the 8. The first one decides your group.';
        if (on[0] === 8 && on.length === 1) return 'All your balls are down. Pot the black 8, and you win.';
        return g === 'full' ? 'Your balls are the full ones, 1 to 7: dyed all over.' : 'Your balls are the half ones, 9 to 15: plain straw with a dyed belt.';
    }
    if (game.breaks) return 'The break: touch a red gently, so that you leave nothing easy for Kostek.';
    if (game.phase === 'red') return 'Now a red: 1 point. After it you may go for a colour.';
    if (game.phase === 'colour') return 'Now any colour: the number on it is its points. Then it comes back to its spot.';
    return tr`No more reds: the colours go in order. Now ball ${legal(game)[0]}.`;
}

function whyFoul(game, v) {
    const on = game.could ?? legal(game);
    if (v.foul === 'white') return tr('The white must not go down a pocket.');
    if (v.foul === 'nothing') return tr('The white has to touch some ball.');
    if (v.foul === 'rail') return tr('After the hit some ball has to reach a cushion or drop.');
    if (v.foul === 'eight') return tr('The black 8 may be touched first only when the rest of the group is down.');
    if (v.foul === 'potted') return isRed(v.off) ? tr('A red went down, and it was not its turn.') : tr`Ball ${v.off} went down, and it was not its turn.`;
    if (game.kind === 'pool') return on[0] === 8 ? tr('The white had to touch the black 8 first.') : mineOf(game, game.turn) === 'full' ? tr('The white had to touch a full ball first.') : tr('The white had to touch a half ball first.');
    return game.phase === 'red' ? tr('The white had to touch a red first.') : game.phase === 'colour' ? tr('The white had to touch a colour first, not a red.') : tr`The white had to touch ball ${on[0]} first.`;
}

export function verdict(game, v, who) {
    if (v.foul) {
        const then = game.kind === 'pool' ? tr(who ? 'You may put the white wherever you like.' : 'Kostek may put the white wherever he likes.') : who ? tr`You get ${v.points} points.` : tr`Kostek gets ${v.points} points.`;
        return [tr(who ? 'Foul by Kostek' : 'Your foul'), `${whyFoul(game, v)} ${then}`];
    }
    if (game.kind === 'pool') {
        if (v.group) { const mine = who ? (v.group === 'full' ? 'half' : 'full') : v.group; return [tr(mine === 'full' ? 'You play the full balls' : 'You play the half balls'), tr(mine === 'full' ? 'Pot 1 to 7, and then the black 8. Kostek has 9 to 15.' : 'Pot 9 to 15, and then the black 8. Kostek has 1 to 7.')]; }
        if (game.breaks && v.keep) return who ? null : [tr('Potted on the break!'), tr('You go on. The groups are still open.')];
        if (v.keep) return who ? null : [tr('Potted!'), tr('One of yours is down, so you go on.')];
        if (v.theirs.length && !who) return [tr('That one was Kostek\'s'), tr('It stays down and helps him, and it is his turn.')];
        return null;
    }
    if (!v.keep) return null;
    if (who) return [tr`Kostek: +${v.points}`, ''];
    return [tr`+${v.points}`, v.next === 'colour' ? tr('A red is down. Now go for any colour.') : v.next === 'red' ? tr('The colour comes back to its spot. Now a red again.') : tr('No more reds. The colours go in order now, from the lowest.')];
}

export function ending(game, v) {
    if (v.why === 'eight') return tr(v.over ? 'Kostek has potted the black 8 after all his balls.' : 'The black 8 is down, after all of yours.');
    if (v.why === 'eightEarly') return tr(v.over ? 'The black 8 went down too early. It comes last.' : 'Kostek has potted the black 8 too early.');
    if (v.why === 'eightFoul') return tr(v.over ? 'The black 8 went down with a foul, and that loses the game.' : 'Kostek has potted the black 8 with a foul.');
    const [a, b] = [game.scores[0] + (v.to === 0 ? v.points : 0), game.scores[1] + (v.to === 1 ? v.points : 0)];
    return v.why === 'far' ? tr`${a} : ${b}. There are not enough points left on the table to catch up.` : tr`${a} : ${b}. The last ball is down.`;
}
