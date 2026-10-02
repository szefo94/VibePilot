/**
 * Team deathmatch matches (the server ends and restarts them, MSG.MATCH): when a team reaches the score limit, a
 * match-end screen shows the winner, the final score, the best pilots (kills, deaths) and a countdown to the next
 * match; the fresh match clears it. Flying goes on underneath — nothing scores until the restart.
 */
import { MSG, TEAMS } from '../net/protocol.js';
import { net, onNet } from '../net/net.js';
import { showNotification } from '../ui/notifications.js';

const el = document.createElement('div');
el.id = 'match-end'; el.hidden = true; el.setAttribute('role', 'status');
document.body.appendChild(el);
let endsAt = 0, timer = null;

const nameOf = key => {
    if (key.startsWith('b:')) return `${key.slice(2)} · bot`;
    const id = Number(key.slice(1));
    return id === net.id ? `${net.name} (you)` : net.peers.get(id)?.name ?? 'pilot';
};
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

/** Show the end of a match: { winner, score, stats, restartIn }. */
export function showMatchEnd(m) {
    const team = TEAMS[m.winner], best = Object.entries(m.stats ?? {}).sort(([, a], [, b]) => b.k - a.k || a.d - b.d).slice(0, 5);
    const yours = net.team === m.winner ? 'YOUR TEAM WINS' : net.team === null || net.team === undefined ? '' : 'YOUR TEAM LOST';
    el.style.setProperty('--team', team.css);
    el.innerHTML = `<div class="me-kicker">MATCH OVER${yours ? ` · ${yours}` : ''}</div>
        <div class="me-winner">${team.name.toUpperCase()} WINS</div>
        <div class="me-score">${TEAMS.map((t, i) => `<span style="color:${t.css}">${m.score[i]}</span>`).join(' : ')}</div>
        <ol class="me-best">${best.map(([key, s]) => `<li><span style="color:${TEAMS[s.team]?.css ?? '#fff'}">${esc(nameOf(key))}</span><span>${s.k}K / ${s.d}D</span></li>`).join('')}</ol>
        <div class="me-next">Next match in <b></b> s</div>`;
    el.hidden = false;
    endsAt = performance.now() + (m.restartIn ?? 15000);
    clearInterval(timer);
    const tick = () => { el.querySelector('.me-next b').textContent = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000)); };
    tick(); timer = setInterval(tick, 250);
}
/** The fresh match has begun. */
export function hideMatchEnd() { el.hidden = true; clearInterval(timer); }

export function startMatches() {
    onNet('online', m => { net.scoreLimit = m.scoreLimit ?? null; if (m.match) showMatchEnd(m.match); else hideMatchEnd(); });
    onNet(MSG.MATCH, m => {
        if (m.phase === 'end') showMatchEnd(m);
        else { hideMatchEnd(); net.scoreLimit = m.limit ?? net.scoreLimit; showNotification(`New match — first to ${net.scoreLimit}`, true, { local: true }); }
    });
}
