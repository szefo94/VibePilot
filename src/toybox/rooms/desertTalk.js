/**
 * What the three friendly tanks say over the radio in the desert (the comms panel, ui/questHud.js), and their faces.
 *
 *   talk(key, i)   friend i (desertPlay.js PLATOON) says one of the lines of `key`; not the same one twice running
 */
import { addVoice } from '../../audio.js';
import { addFace, brush } from '../../ui/portraits.js';
import { radioSay } from '../../ui/questHud.js';

const { blob, line, oval, grad } = brush;
const LOOKS = [['cap', '#4f7a6a', '#2f4c42', '#e0b356', 132], ['thimble', '#8a9098', '#4a4f56', '#5dbf9a', 178], ['screw', '#7a9a4a', '#3d5127', '#e07a3a', 104]];
/** A tin commander in the hatch: goggles, a leather helmet, dust. */
for (const [key, helmet, dark, trim, pitch] of LOOKS) {
    addVoice(`desert.${key}`, [pitch, 0.15, 520, 1250]);
    addFace(`desert.${key}`, { noise: 0.16, paint(c, p) {
        const sky = c.createLinearGradient(0, 0, 0, 116); sky.addColorStop(0, '#d8a868'); sky.addColorStop(1, '#a87440'); c.fillStyle = sky; c.fillRect(-4, -4, 108, 124);
        for (let i = 0; i < 9; i++) { const x = 104 - ((p.t * 46 + i * 31) % 124); c.globalAlpha = 0.3; oval(c, x, (i * 23) % 112, 15, 4, '#f0d29a'); } c.globalAlpha = 1;
        blob(c, [[50, 88], [84, 92], [100, 106], [102, 124], [-2, 124], [0, 106], [16, 92]], dark); c.save(); c.translate(p.dx, p.dy); c.rotate(p.dx * 0.008);
        blob(c, [[50, 18], [74, 26], [80, 50], [72, 78], [50, 90], [28, 78], [20, 50], [26, 26]], grad(c, 24, 22, 76, 88, '#f4dcb0', '#dcb882', '#a07a4c')); blob(c, [[17, 58], [18, 26], [50, 6], [82, 26], [83, 58], [74, 40], [50, 32], [26, 40]], helmet, dark, 1.6); oval(c, 18, 58, 8, 12, dark); oval(c, 82, 58, 8, 12, dark);
        line(c, [[18, 48], [82, 48]], dark, 6); for (const s of [-1, 1]) { const lid = Math.max(0.1, p.m.lid * (1 - p.blink)); oval(c, 50 + s * 14, 49, 12, 11, trim); oval(c, 50 + s * 14, 49, 9.4, 8.6, '#f8f2e0'); oval(c, 50 + s * 14 + p.look * 1.6, 49, 3.6, 3.8 * lid, '#241a14'); line(c, [[50 + s * 7, 36 - p.m.lift - p.m.brow], [50 + s * 22, 35 - p.m.lift + p.m.brow * 0.4]], dark, 3); }
        const o = p.open * 8, up = p.m.smile * 2; blob(c, [[40, 72 - up], [50, 72], [60, 72 - up], [56, 74 + o], [50, 75 + o], [44, 74 + o]], '#4a1a14'); c.restore();
    } });
}
const ROLES = ['Tank 103', 'Tank 104', 'Tank 105'], NAMES = ['CAP', 'THIMBLE', 'SCREW'], COLORS = ['#ffd27a', '#7fe8c0', '#ffa070'];
export const PLATOON_CAST = LOOKS.map(([key], i) => Object.freeze({ name: NAMES[i], role: ROLES[i], color: COLORS[i], face: `desert.${key}` }));
export const LINES = Object.freeze({
    march: ['Column, follow Rudy! I cannot even see my own barrel. As long as the lamps burn, nobody gets lost.'],
    ambush: ['Red lamps ahead! Those are not ours. Ours are green, remember that!'],
    well: ['The well! Hold it, or our springs will be full of sand by noon. A flare will go up wherever they come from.'],
    raid: ['Shh. They are asleep. We wait here with our engines off. When it goes bang, we come.'],
    awake: ['So much for quiet. Forward, everybody!'],
    boss: ['Engines off and listen. No. Do not listen. HE listens. Whoever shoots must not stay where he is.'],
    down: ['My spring has run down! Drive up close to me and wind me up!', 'I am standing still! Somebody turn my key, please!', 'Out of spring! I can wait. But not for long!'],
    up: ['It ticks again! Thank you!', 'Wound up to the last turn. Where are they?', 'Better than new. Onward!'],
});
let said = '';
export function talk(key, i) { const list = LINES[key].filter(l => l !== said || LINES[key].length === 1); said = list.length > 1 ? list[Math.floor(Math.random() * list.length)] : list[0]; radioSay(PLATOON_CAST[i], said); }
