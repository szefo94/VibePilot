/**
 * Baron Fever: a giant hot-water-bottle thermometer who is shivering at 41°C. No guns, no attacking — only care sequences!
 * Three escalating non-combat phases (sim/clinic.js createProtocol + toybox/phases.js):
 *   Phase 1 (41.0°C → 39.5°C): 3-step guided triage sequence (Ice pack [fire] → Monitor [missile] → Warm tea [flares])
 *   Phase 2 (39.5°C → 37.8°C): 4-step musical echo sequence (Blanket → Ice → Monitor → Tea), while dodging gentle sneeze puffs
 *   Phase 3 (37.8°C → 36.6°C): 5-step grand remedy ending with a final tuck-in at the Center Heart Pad right in front of him
 *
 *   idleFever(site)   shivers on his armchair rug at BED during Stages 1–2
 *   spawnFever(site)  → what bosses.js asks of a boss; `now` is what the co-pilot and tests read
 */
import { _playClinic, _playKillConfirm, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { DEFAULT_PROTOCOL, createProtocol } from '../../sim/clinic.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { BED, CENTER, STATIONS, STATION_LIST } from './clinicMap.js';
import { turn } from './clinicPlay.js';
import { rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.84, 0.38], MINT = [0.38, 0.94, 0.68], STEAM = [0.92, 0.95, 1];
const _a = new THREE.Vector3();
const ACT_TAG = { fire: '[fire]', missile: '[missile]', flares: '[flares]' };
const PAD_ICON = { ice: '🟢', ecg: '🔵', tea: '🟡', quilt: '🟣', heart: '❤️' };

/** Animates Baron Fever's joints & mercury thermometer column according to fever progress (0 sick .. 1 cured). */
function poseBaron(m, t, { walk = null, calm = 0, shiver = 1, happy = 0 }) {
    const s = walk === null ? 0 : Math.sin(walk);
    // Occasional gentle chill sway instead of constant rapid vibration
    const chill = shiver > 0.05 && (t % 240) < 32 ? Math.sin(((t % 240) / 32) * Math.PI) * shiver : 0;
    m.legs.forEach((g, i) => { g.rotation.x = (i ? -1 : 1) * 0.65 * s; });
    m.body.position.y = 22 + (walk === null ? Math.sin(t * 0.055) * 1.8 : Math.abs(Math.cos(walk)) * 5);
    m.body.position.x = chill * Math.sin(t * 0.38) * 1.2;
    m.body.rotation.z = walk === null ? Math.sin(t * 0.045) * 0.035 + chill * Math.sin(t * 0.38) * 0.04 : 0.06 * s;
    m.arms.forEach((g, i) => {
        g.rotation.x = happy > 0.5 ? -1.4 + 0.18 * Math.sin(t * 0.12 + i) : -0.45 + 0.14 * Math.sin(t * 0.08 + i);
        g.rotation.z = (i ? -1 : 1) * (0.24 + 0.14 * chill);
    });
    m.eyes.forEach(e => { e.scale.y = happy > 0.7 ? 0.22 : t % 170 < 6 ? 0.12 : 1; });
    m.brows.forEach((b, i) => {
        b.rotation.z = (i ? 1 : -1) * (0.45 - 0.8 * happy);
        b.position.y = 10.5 + happy * 2.5;
    });
    m.mouth.scale.set(1 + 0.25 * happy, happy > 0.5 ? 0.35 : 0.55 + 0.2 * Math.sin(t * 0.1), 1);

    // Mercury column drops from full hot red (calm=0) to calm emerald green (calm=1)
    const frac = Math.max(0.22, 1 - 0.74 * calm);
    m.mercury.scale.y = frac;
    m.mercury.position.y = 14 + 18 * frac;
    const hot = new THREE.Color(0xff3828), cool = new THREE.Color(0x3ad884);
    m.mercury.material.color.lerpColors(hot, cool, calm);
    m.mercury.material.emissive.lerpColors(new THREE.Color(0x9a180c), new THREE.Color(0x166a3c), calm);
}

export function idleFever(site) {
    const m = site.baron;
    let t = 0;
    m.root.position.set(BED.x, F, BED.z);
    m.root.rotation.y = Math.PI / 2;
    return {
        step(dt) {
            t += dt;
            const dx = rig.t.x - BED.x, dz = rig.t.z - BED.z;
            m.root.rotation.y = turn(m.root.rotation.y, Math.atan2(dx, dz), 0.03 * dt);
            poseBaron(m, t, { calm: 0, shiver: 1, happy: 0 });
            if (Math.random() < 0.05 * dt) {
                emit(PUFF, BED.x + rnd(-12, 12), F + 112, BED.z + rnd(-12, 12), { vy: 22, life: 1.2, s0: 4, s1: 16, color: STEAM, a: 0.36 });
            }
        },
    };
}

export function spawnFever(site) {
    const m = site.baron;
    const proto = createProtocol(DEFAULT_PROTOCOL);
    const unit = makeUnit({ group: new THREE.Group(), name: 'Baron Fever', hp: 100, color: '#ff6b5a', xp: 400, boss: true, radius: 52, think() {}, resist: () => 0 });
    unit.userData.decoy = true;

    const now = {
        x: BED.x, z: BED.z, mode: 'walk', phase: 0, expected: null, expectedAction: null,
        temp: 41.0, mistakes: 0, stepsDone: 0, curedAt: 0, proto,
    };

    let t = 0, yaw = m.root.rotation.y, walk = null, calmShown = 0, ringWave = null, waveCool = 210, celebrate = 0;
    // Gentle expanding fever ring hazard (Phase 1-3: nudges Pola softly if she doesn't steer out, never wrecks her)
    const ringMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1, 56).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xff6a4a, transparent: true, opacity: 0.72, depthWrite: false, depthTest: false, side: THREE.DoubleSide })
    );
    ringMesh.renderOrder = 5; ringMesh.visible = false; ringMesh.userData.noHit = true;
    scene.add(ringMesh);

    function spawnFeverRing() {
        ringWave = { r: 44, maxR: 310, hit: false };
        ringMesh.visible = true;
        _playClinic('shiver');
    }

    /** Finds which treatment pad Pola is standing on, if any. */
    function stationUnder(x, z) {
        let best = null, bestD = Infinity;
        for (const st of STATION_LIST) {
            const d = Math.hypot(x - st.x, z - st.z);
            if (d <= st.r + 22 && d < bestD) { bestD = d; best = st; }
        }
        return best;
    }

    function handleAction(action) {
        if (now.mode !== 'play') return;
        const st = stationUnder(rig.t.x, rig.t.z);
        if (!st) return; // using care/pulse/siren away from pads never penalizes!
        const res = proto.trigger(st.id, action);
        if (res.ignored) return;
        if (res.ok) {
            now.stepsDone++;
            now.temp = proto.temp;
            site.flashStation(st.id);
            _playClinic('note', st.hz);
            site.fireOrb(st.x, F + 24, st.z, now.x, F + 64, now.z, st.color, 20);
            sparkle(_a.set(st.x, F + 28, st.z), MINT, 18);
            heal(4);
            if (res.phaseDone) {
                _playKillConfirm();
                addShake(0.2);
                sparkle(_a.set(now.x, F + 86, now.z), GOLD, 32);
                if (proto.phase === 0) {
                    m.iceCap.visible = true;
                    banner('Down to 39.5 degrees!', 'Watch the next four pads light up, then repeat the sequence');
                } else if (proto.phase === 1) {
                    banner('Down to 37.8 degrees!', 'One last five-step remedy — finish right in front of him');
                } else if (res.allDone) {
                    m.quilt.visible = true;
                    now.mode = 'cured';
                    celebrate = 0;
                    ringWave = null; ringMesh.visible = false;
                    _playClinic('cured');
                    banner('36.6 degrees — Baron Fever is cured!', 'Wrapped in his quilt, and everyone brings warm tea');
                    for (const o of site.patients) o.cheerAround(CENTER.x, CENTER.z);
                }
            }
        } else {
            now.mistakes++;
            _playClinic('wrong');
            const wantSt = STATIONS[res.want];
            if (res.reset) {
                banner('Wrong step — sequence reset!', tr`Start again at ${wantSt.label} with ${ACT_TAG[res.wantAct]}`);
            } else {
                banner('Not that step yet!', tr`Drive to ${wantSt.label} and press ${ACT_TAG[res.wantAct]}`);
            }
        }
    }

    function updateBeams() {
        for (const st of STATION_LIST) {
            let glow = 0;
            if (proto.mode === 'demo') {
                glow = proto.lit === st.id ? 0.72 : 0.04;
            } else if (proto.mode === 'play') {
                glow = proto.expected === st.id ? 0.48 + 0.16 * Math.sin(t * 0.16) : 0.06;
            }
            site.setStationBeam(st.id, glow);
        }
    }

    function stepArena(dt) {
        if (now.mode === 'walk') {
            const dx = CENTER.x - now.x, dz = CENTER.z - now.z, d = Math.hypot(dx, dz);
            if (d > 8) {
                const v = Math.min(d, 2.8 * dt);
                yaw = turn(yaw, Math.atan2(dx, dz), 0.14 * dt);
                now.x += (dx / d) * v; now.z += (dz / d) * v;
                walk = (walk ?? 0) + 0.25 * dt;
            } else {
                now.x = CENTER.x; now.z = CENTER.z;
                now.mode = proto.mode;
                walk = null;
                site.showStations(true);
                playBossRoar();
            }
            site.block.x = now.x; site.block.z = now.z; site.block.r = 46;
            return;
        }
        if (now.mode === 'cured') {
            celebrate += dt;
            site.showStations(false);
            if (unit.hp > 0 && celebrate > 150) unit.hp = 0;
            return;
        }

        const evs = proto.step(dt);
        for (const ev of evs) {
            if (ev.type === 'cue') {
                const st = STATIONS[ev.station];
                site.flashStation(ev.station);
                _playClinic('note', st.hz);
                sparkle(_a.set(st.x, F + 26, st.z), GOLD, 10);
            } else if (ev.type === 'ready') {
                banner('Your turn!', 'Drive to the lit care pads in the same order');
            }
        }
        now.mode = proto.mode;
        now.phase = proto.phase;
        now.expected = proto.expected;
        now.expectedAction = proto.expectedAction;
        now.temp = proto.temp;
        updateBeams();

        // Gentle fever ring waves while playing (pushes Pola gently without harming her)
        if (proto.mode === 'play') {
            if (!ringWave && (waveCool -= dt) <= 0) {
                waveCool = proto.phase === 0 ? 310 : proto.phase === 1 ? 250 : 210;
                spawnFeverRing();
            }
        }
        if (ringWave) {
            ringWave.r += (proto.phase >= 2 ? 1.85 : 1.45) * dt;
            ringMesh.position.set(now.x, F + 4, now.z);
            ringMesh.scale.setScalar(ringWave.r);
            ringMesh.material.opacity = 0.72 * Math.max(0, 1 - ringWave.r / ringWave.maxR);
            const pd = Math.hypot(rig.t.x - now.x, rig.t.z - now.z);
            if (!ringWave.hit && Math.abs(pd - ringWave.r) < 16 && pd > 50) {
                ringWave.hit = true;
                site.hits++;
                const dx = rig.t.x - now.x, dz = rig.t.z - now.z, l = Math.hypot(dx, dz) || 1;
                rig.shove((dx / l) * 3.1, (dz / l) * 3.1);
                _playClinic('cough');
                emit(PUFF, rig.t.x, F + 24, rig.t.z, { vy: 22, life: 0.7, s0: 4, s1: 18, color: STEAM, a: 0.55 });
            }
            if (ringWave.r >= ringWave.maxR) {
                ringWave = null;
                ringMesh.visible = false;
            }
        }
    }

    const stepSummary = () => proto.steps.map((id, idx) => (idx < proto.stepIndex ? '✓' : PAD_ICON[id])).join(' ');
    const guidance = () => {
        if (now.mode === 'walk') return 'Baron Fever is coming to the middle of the room. Get ready!';
        if (now.mode === 'cured') return '36.6 degrees! Baron Fever is cosy and well again.';
        if (proto.mode === 'demo') return 'Watch and listen as the care pads light up in order.';
        if (proto.mode === 'clear') return 'His fever is dropping! Get ready for the next sequence.';
        const st = STATIONS[proto.expected];
        if (!st) return 'Follow the lit care pads in order.';
        return tr`Drive onto ${st.label} and press ${ACT_TAG[st.act]} (${proto.stepIndex + 1}/${proto.steps.length}).`;
    };

    const fight = phases(() => unit.hp, [
        { note: guidance, aim: () => (proto.expected ? _a.set(STATIONS[proto.expected].x, F + 58, STATIONS[proto.expected].z) : _a.set(CENTER.x, F + 80, CENTER.z)), step: stepArena, done: () => proto.phase >= 1 && proto.mode !== 'clear' },
        { title: 'Echo the heartbeat', sub: 'Watch the four pads light up, then repeat the exact sequence.', note: guidance, aim: () => (proto.expected ? _a.set(STATIONS[proto.expected].x, F + 58, STATIONS[proto.expected].z) : _a.set(CENTER.x, F + 80, CENTER.z)), step: stepArena, done: () => proto.phase >= 2 && proto.mode !== 'clear' },
        { title: 'The final remedy', sub: 'Five steps in order, finishing right in front of Baron Fever to tuck him in.', note: guidance, aim: () => (proto.expected ? _a.set(STATIONS[proto.expected].x, F + 58, STATIONS[proto.expected].z) : _a.set(CENTER.x, F + 80, CENTER.z)), step: stepArena, done: () => false },
    ]);

    function animate(dt) {
        calmShown += (proto.progress - calmShown) * Math.min(1, 0.08 * dt);
        m.root.position.set(now.x, F, now.z);
        if (now.mode !== 'walk') yaw = turn(yaw, Math.atan2(rig.t.x - now.x, rig.t.z - now.z), 0.05 * dt);
        m.root.rotation.y = yaw;
        poseBaron(m, t, {
            walk,
            calm: calmShown,
            shiver: now.mode === 'cured' ? 0 : Math.max(0.15, 1 - calmShown),
            happy: now.mode === 'cured' ? 1 : calmShown * 0.7,
        });
        if (now.mode === 'cured' && Math.random() < 0.1 * dt) {
            emit(GLOW, now.x + rnd(-26, 26), F + 95, now.z + rnd(-26, 26), { vy: 20, life: 1.4, s0: 3, s1: 1, color: GOLD, a: 0.9 });
        }
    }

    return {
        unit, fight, gentle: true, maxHp: 100,
        hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - proto.progress)) : 0),
        angry: () => proto.phase >= 1 && now.mode !== 'cured',
        now,
        count: () => `🌡️ ${proto.temp.toFixed(1)}°C · ${stepSummary()}`,
        tick(dt) {
            t += dt;
            if (unit.hp > 0) fight.step(dt);
            animate(dt);
            unit.group.position.set(now.x, F + 72, now.z);
        },
        begins() {
            site.arm({
                onCare: () => handleAction('fire'),
                onPulse: () => handleAction('missile'),
                onSiren: () => handleAction('flares'),
            });
            site.setClinicRing(0x52e0a0, false);
        },
        end() {
            ringMesh.visible = false;
            scene.remove(ringMesh);
            site.showStations(false);
            rig.clear();
        },
        rest(dt) {
            t += dt;
            animate(dt);
        },
    };
}
