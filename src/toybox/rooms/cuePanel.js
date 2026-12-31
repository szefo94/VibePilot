/**
 * The score of the two games on straw, on the page: who plays, whose balls are still up, the points, how hard the shot will be and with
 * what spin, and the card of rules (cueTexts.js).
 *   panel(kind)   → { draw(s), rules(on), shown(), hide() }
 *       s   { game, turn: 0 | 1 | null, stars: how good the opponent is, 1 … 3, power: 0 … 1 or null, mark: the strength advised or null, spin: 'plain' | 'follow' | 'draw' or null }
 * It is drawn only when something has changed.
 */
import { withKeys } from '../../controls/keyNames.js';
import { onLanguage, tr } from '../../core/i18n.js';
import { isRed, left, legal } from '../../sim/cueRules.js';
import { css, dyeOf } from './cueModels.js';
import { RULES } from './cueTexts.js';

const make = (tag, cls, text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; return el; };
export const SPINS = Object.freeze({ plain: 'No spin', follow: 'Top spin: the white runs on after the hit', draw: 'Back spin: the white comes back after the hit' });

export function panel(kind) {
    const root = document.createElement('div'); root.id = 'cue-panel'; root.dataset.kind = kind;
    const sides = [0, 1].map(who => { const el = make('div', 'cue-side'), name = make('span', 'cue-name'), score = make('b', 'cue-score'), balls = make('span', 'cue-balls'); el.append(name, score, balls); root.append(el); return { el, name, score, balls, who }; }), rest = make('div', 'cue-rest'); root.append(rest);
    const shot = document.createElement('div'); shot.id = 'cue-shot'; const bar = make('div', 'cue-bar'), fill = make('i', ''), mark = make('u', ''), spin = make('span', 'cue-spin'); bar.append(fill, mark); shot.append(bar, spin); shot.hidden = true;
    const card = document.createElement('div'); card.id = 'cue-rules'; card.hidden = true; document.body.append(root, shot, card);
    const chip = (id, on, gone) => { const el = make('i', `cue-ball${on ? ' on' : ''}${gone ? ' gone' : ''}`, String(kind === 'snooker' && isRed(id) ? 1 : id)), dye = dyeOf(kind, id); el.style.setProperty('--dye', css(dye)); if (kind === 'pool' && id > 8) el.classList.add('half'); return el; };
    let was = '', last = null;
    function draw(s) {
        last = s; const { game, turn, stars, power, mark: want, spin: turned } = s, up = game.balls.filter(o => !o.down && o.id).map(o => o.id), on = turn === null ? [] : legal(game);
        shot.hidden = turned === null; if (turned !== null) { fill.style.transform = `scaleX(${(power ?? 0).toFixed(3)})`; mark.hidden = want === null; if (want !== null) mark.style.left = `${(want * 100).toFixed(1)}%`; }
        const now = JSON.stringify([up, on, turn, stars, game.groups, game.scores, game.phase, turned]); if (now === was) return; was = now;
        for (const { el, name, score, balls, who } of sides) {
            el.classList.toggle('on', turn === who); name.textContent = who ? `Kostek ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : tr('You');
            if (kind === 'pool') { const g = game.groups[who], own = g ? [...Array(7).keys()].map(i => i + (g === 'full' ? 1 : 9)) : []; score.textContent = g ? tr(g === 'full' ? 'full ones' : 'half ones') : tr('no group yet'); balls.replaceChildren(...(g ? [...own, 8].map(id => chip(id, turn === who && on.includes(id), !up.includes(id))) : [])); }
            else { score.textContent = String(game.scores[who]); balls.textContent = turn === who && game.run ? tr`in this visit: ${game.run}` : ''; }
        }
        if (kind === 'snooker') { const reds = up.filter(isRed), red = chip(11, on.some(isRed), !reds.length); red.textContent = String(reds.length); red.classList.add('count'); rest.replaceChildren(red, ...[2, 3, 4, 5, 6, 7].map(id => chip(id, on.includes(id), !up.includes(id))), make('span', '', tr`still to be had: ${left(game)}`)); }
        else rest.textContent = turn !== null && !game.groups[0] ? tr('The first ball potted decides the groups') : '';
        if (turned !== null) spin.textContent = tr(SPINS[turned]);
    }
    const write = () => { card.replaceChildren(make('h3', '', tr('The rules in short')), Object.assign(document.createElement('ol'), { className: '' }), make('p', '', withKeys(tr('[bomb] puts the card away and brings it back.')))); card.children[1].append(...RULES[kind].map(line => make('li', '', tr(line)))); };
    write(); onLanguage(() => { write(); was = ''; if (last) draw(last); });
    return { draw, rules(on) { if (on) write(); card.hidden = !on; }, shown: () => !card.hidden, hide() { root.hidden = shot.hidden = card.hidden = true; } };
}
