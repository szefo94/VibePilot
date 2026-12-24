/**
 * The first stage of the story, before the bedroom's own: the music box on the desk is started as it is every evening, and breaks off in the
 * middle of a bar. Whoever looks closely sees that its dancer is gone when the light comes back.
 */
import { playGlass, playNote, _playKeyClick } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, emit, sparkle } from '../../effects/particles.js';
import { trigger } from '../triggers.js';
import { SNAPS_AT, musicBox } from './lullaby.js';
import { boxModel, dancerModel } from './musicBox.js';

const AT = [190, 218, 560], SCALE = 0.62, GOLD = [1, 0.84, 0.4];
export const PROLOGUE = Object.freeze({ kind: 'lullaby', step: 'Start the lullaby', points: 0, target: 25, extra: true });

export function lullaby() {
    const box = boxModel(), dancer = dancerModel(), tune = musicBox(playNote, { beat: 0.34, to: SNAPS_AT, vol: () => 0.9 }), at = new THREE.Vector3(AT[0], groundLevel + AT[1], AT[2]);
    box.group.add(dancer.group); dancer.group.position.y = 62; box.group.scale.setScalar(SCALE); box.group.position.copy(at); box.group.rotation.y = Math.PI; scene.add(box.group);
    const dark = Object.assign(document.createElement('div'), { id: 'toybox-snap' }); document.body.appendChild(dark);
    const start = trigger({ at: at.clone().setY(at.y + 74), r: 44, label: 'Music box' }); start.arm();
    let phase = 'waits', after = 0, turn = 0, done = false;
    return {
        step(dt, s) {
            start.step(dt);
            if (phase === 'waits') { if (start.sets) phase = 'plays'; }
            else if (phase === 'plays') {
                if (tune.step(s)) emit(GLOW, at.x + (Math.random() - 0.5) * 40, at.y + 50, at.z, { vy: 30, life: 1.4, s0: 5, s1: 1, color: GOLD, glow: 1 });
                turn += s * 1.6; box.drum.rotation.x += s * 2; dancer.pose(0.4 + 0.3 * Math.sin(turn));
                if (tune.done) { phase = 'snaps'; playGlass(1); _playKeyClick(); dark.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 1100); }
            } else if ((after += s) > 0.5 && dancer.group.visible) { dancer.group.visible = false; box.crank.visible = false; box.drum.visible = false; sparkle(at, GOLD, 20); }
            else if (after > 1.6) done = true;
            dancer.turn.rotation.y = turn;
        },
        units: () => [], fight: () => false, done: () => done, goal: () => (phase === 'waits' ? start.at : null), count: () => '', note: () => (phase === 'waits' ? 'Fly through the golden ring over the music box' : phase === 'plays' ? '♪' : 'It has broken off'),
        end() { start.dispose(); dark.remove(); dancer.group.visible = false; box.drum.visible = false; },
        now: () => phase,
    };
}
