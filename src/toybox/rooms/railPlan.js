/**
 * The plan of the line on the screen, for one cannot steer round what one does not see: every track, how the points lie, and who is
 * where. It belongs to the railway alone (Settings → On the screen, `hudRails`; ui/screenParts.js).
 *   createPlan()   → { draw(line) }, called every simulated step; it draws ten times a second
 */
import { rig } from '../../player/vehicles/train.js';
import { partShown } from '../../ui/screenParts.js';
import { STATIONS, TABLE } from './railwayMap.js';

const W = 216, H = 154, K = W / (2 * TABLE.x), GOLD = '#ffd23a', EVERY = 6, _p = {};
const X = x => W / 2 - x * K, Y = z => H / 2 - z * K; // seen from above, north up: +x is to the left of whoever looks along +z

export function createPlan() {
    const canvas = Object.assign(document.createElement('canvas'), { id: 'rail-plan', width: W * 2, height: H * 2 }), c = canvas.getContext('2d'); canvas.setAttribute('aria-hidden', 'true'); document.body.appendChild(canvas);
    const base = Object.assign(document.createElement('canvas'), { width: W * 2, height: H * 2 }); let lines = null, wait = 0;
    const stroke = (g, points, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); g.stroke(); };
    const trail = (train, color, width) => { const pts = []; for (let b = 0; b <= train.length; b += 12) { train.spot(b, _p); pts.push([X(_p.x), Y(_p.z)]); } stroke(c, pts, color, width); return pts[0]; };
    function ground(net) {
        const g = base.getContext('2d'); g.scale(2, 2); g.lineCap = g.lineJoin = 'round'; lines = {};
        for (const t of Object.values(net.tracks)) { if (t.id === 'v0') continue; const pts = lines[t.id] = []; for (let s = 0; ; s += 14) { t.at(Math.min(s, t.length), _p); pts.push([X(_p.x), Y(_p.z)]); if (s >= t.length) break; } }
        for (const [id, pts] of Object.entries(lines)) stroke(g, pts, id[0] === 'v' ? 'rgba(210,150,120,0.75)' : id[0] === 'o' || id[0] === 'x' ? 'rgba(170,184,220,0.65)' : 'rgba(255,246,223,0.85)', id[0] === 'm' || id === 's' || id === 'n' ? 2 : 1.5);
        for (const s of STATIONS) { g.fillStyle = '#7fd0ff'; g.fillRect(X(s.at[0]) - 3.5, Y(s.at[1]) - 3.5, 7, 7); }
    }
    return {
        draw(line) {
            if (--wait > 0 || !partShown('hudRails')) return; wait = EVERY; if (!lines) ground(line.net);
            c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W * 2, H * 2); c.drawImage(base, 0, 0); c.scale(2, 2); c.lineCap = c.lineJoin = 'round';
            for (const w of line.wagons) if (w.state === 'waits') trail(w.train, '#ffb35a', 4);
            if (line.mice.awake) trail(line.mice.train, '#d8c8c0', 5);
            const stop = STATIONS.find(s => s.id === line.next); if (stop) { c.strokeStyle = '#7fd0ff'; c.lineWidth = 1.6; c.strokeRect(X(stop.at[0]) - 6.5, Y(stop.at[1]) - 6.5, 13, 13); }
            const [lx, ly] = trail(line.late.train, '#ff5a4a', 5); c.fillStyle = '#ff5a4a'; c.beginPath(); c.arc(lx, ly, 3.4, 0, 7); c.fill();
            const [x, y] = trail(rig.train, GOLD, 4); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
            if (rig.pick) { const at = line.near(rig.pick.node); c.strokeStyle = '#7dffa0'; c.lineWidth = 1.6; c.beginPath(); c.arc(X(at.x), Y(at.z), 6.5, 0, 7); c.stroke(); }
        },
    };
}
