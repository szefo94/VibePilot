/**
 * The score of the hockey match on the page, and the card with its rules. They wear the clothes of the games on straw (cuePanel.js, `#cue-panel` and `#cue-rules` in
 * toybox.css): the two are never on one page.
 *   panel(to, side)   side: so many a team →  { draw({ score, stars: how good the rivals are, 1 … 3, has: who has the puck, team 0 | 1 | null }), rules(on), shown(), hide() }
 */
import { withKeys } from '../../controls/keyNames.js';
import { onLanguage, tr } from '../../core/i18n.js';

export const RULES = Object.freeze([
    'Your hovercraft is the orange one, and Iskra, the yellow one, plays with you. Get the puck into the blue goal, and guard the orange goal.',
    'The puck clings to your bumper a little. Drive into it, and you can take it along.',
    '[fire] shoots the puck where your nose points: at the goal, or to Iskra. It also shoves away a rival right in front of you.',
    'Rivals catch passes and take the puck off your bumper. You can do the same: hold your bumper to the puck for a moment.',
    '[missile] blows a gust out behind you. It sweeps away the puck, and the rivals too.',
    'Nobody may park in the half circle before a goal: the ice there pushes every hovercraft out.',
]);
const make = (tag, cls, text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; return el; };

export function panel(to, side = 2) {
    const root = Object.assign(document.createElement('div'), { id: 'cue-panel' }); root.dataset.kind = 'hockey';
    const sides = [0, 1].map(who => { const el = make('div', `cue-side hockey-${who ? 'his' : 'mine'}`), name = make('span', 'cue-name'), score = make('b', 'cue-score'), dots = make('span', 'cue-balls'); el.append(name, score, dots); root.append(el); return { el, name, score, dots, who }; });
    const card = Object.assign(document.createElement('div'), { id: 'cue-rules', hidden: true }); document.body.append(root, card); let was = '', last = null;
    function draw(s) {
        last = s; const now = JSON.stringify(s); if (now === was) return; was = now;
        for (const { el, name, score, dots, who } of sides) { el.classList.toggle('on', s.has === who); name.textContent = who ? `${side > 1 ? 'Mrozek, Szron' : 'Mrozek'} ${'★'.repeat(s.stars)}${'☆'.repeat(3 - s.stars)}` : side > 1 ? tr('You and Iskra') : tr('You'); score.textContent = String(s.score[who]); dots.textContent = '●'.repeat(Math.min(to, s.score[who])) + '○'.repeat(Math.max(0, to - s.score[who])); }
    }
    const write = () => { const list = document.createElement('ol'); list.append(...[...RULES.map(line => withKeys(tr(line))), tr`Whoever scores ${to} goals first wins.`].map(line => make('li', '', line))); card.replaceChildren(make('h3', '', tr('The rules in short')), list); };
    write(); onLanguage(() => { write(); was = ''; if (last) draw(last); });
    return { draw, rules(on) { if (on) write(); card.hidden = !on; }, shown: () => !card.hidden, hide() { root.hidden = card.hidden = true; } };
}
