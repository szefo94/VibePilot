/**
 * Baron Fever: a hot-water bottle in a woollen jumper, shivering at 41°C. Nobody shoots at him; he is cured with what stands on the care
 * pads, in the right order (sim/clinic.js drawProtocol, toybox/phases.js):
 *   1 (41.0°C → 39.5°C)   three steps, one after the other lit: ice pack [fire], monitor [missile], warm tea [flares]
 *   2 (39.5°C → 37.8°C)   four steps in a drawn order, shown once. From here on he sneezes germs onto the pads, and a pad with a germ on it
 *                         is of no use until the germ is soothed; the aid stations of the stage before help with that
 *   3 (37.8°C → 36.6°C)   four steps in another order, then the tuck-in right in front of him
 * In 2 and 3 the pad that is next lights up only after HINT, or after a mistake; for a child at once.
 *
 *   idleFever(site)   shivers on his armchair rug at BED during Stages 1–2
 *   spawnFever(site)  → what bosses.js asks of a boss; `now` is what the co-pilot and tests read
 */
import { _playClinic, _playKillConfirm, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { kids } from '../../game/kids.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { createProtocol, drawProtocol } from '../../sim/clinic.js';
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
const SEAT = Object.freeze({ x: BED.x - 28, z: BED.z + 11, yaw: 2.2, y: 27 }), HINT = 7 * 60, WINDUP = 54, SNEEZE = [0, 520, 400];
const PAD_ICON = { ice: '🔵', ecg: '🟢', tea: '🟡', quilt: '🟣', heart: '❤️' };

/** Animates Baron Fever's joints & mercury thermometer column according to fever progress (0 sick .. 1 cured). */
function poseBaron(m, t, { walk = null, calm = 0, shiver = 1, happy = 0, sit = 0, windup = 0 }) {
    const s = walk === null ? 0 : Math.sin(walk);
    // Occasional gentle chill sway instead of constant rapid vibration
    const chill = shiver > 0.05 && (t % 240) < 32 ? Math.sin(((t % 240) / 32) * Math.PI) * shiver : 0;
    m.legs.forEach((g, i) => { g.rotation.x = (i ? -1 : 1) * 0.65 * s - 1.35 * sit + 0.12 * sit * Math.sin(t * 0.05 + i * 2); });
    m.head.rotation.x = -0.5 * windup; m.shawl.rotation.y = 0.03 * Math.sin(t * 0.05);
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
        b.position.y = 14.5 + happy * 2.5 + windup * 3;
    });
    m.mouth.scale.set(1 + 0.25 * happy, happy > 0.5 ? 0.45 : 0.6 + 0.2 * Math.sin(t * 0.1) + 0.7 * windup, 1);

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
    m.root.position.set(SEAT.x, F + SEAT.y, SEAT.z); m.root.rotation.y = SEAT.yaw;
    return {
        step(dt) {
            t += dt;
            const dx = rig.t.x - BED.x, dz = rig.t.z - BED.z;
            const look = Math.max(-1.1, Math.min(1.1, turn(0, Math.atan2(dx, dz) - SEAT.yaw, Math.PI))); m.head.rotation.y += (look - m.head.rotation.y) * Math.min(1, 0.04 * dt);
            poseBaron(m, t, { calm: 0, shiver: 1, happy: 0, sit: 1 });
            if (Math.random() < 0.05 * dt) {
                emit(PUFF, BED.x + rnd(-12, 12), F + 150, BED.z + rnd(-12, 12), { vy: 22, life: 1.2, s0: 4, s1: 16, color: STEAM, a: 0.36 });
            }
        },
    };
}

export function spawnFever(site) {
    const m = site.baron;
    const proto = createProtocol(drawProtocol()), { ward } = site;
    const unit = makeUnit({ group: new THREE.Group(), name: 'Baron Fever', hp: 100, color: '#ff6b5a', xp: 400, boss: true, radius: 52, think() {}, resist: () => 0 });
    unit.userData.decoy = true;

    const now = {
        x: SEAT.x, z: SEAT.z, mode: 'walk', shown: true, phase: 0, expected: null, expectedAction: null,
        temp: 41.0, mistakes: 0, stepsDone: 0, proto, blocked: st => !!germOn(st),
    };

    let blockedAt = 0, hint = 0, sneeze = 200, windup = 0, high = SEAT.y, warm = 0;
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
            if (d <= st.r + 14 && d < bestD) { bestD = d; best = st; }
        }
        return best;
    }

    /** The germ that sits on a pad and keeps it from being used. */
    const germOn = st => ward.germs.find(g => g.still && Math.hypot(g.x - st.x, g.z - st.z) < st.r + 8) ?? null;
    /** He sneezes: one or two germs fly to pads that are free and not under Pola. */
    function sneezeNow() {
        const free = STATION_LIST.filter(st => (st.id !== 'heart' || proto.phase === 2) && !germOn(st) && Math.hypot(rig.t.x - st.x, rig.t.z - st.z) > st.r + 40), n = Math.min(proto.phase, free.length, 3 - ward.germs.length);
        _playClinic('sneeze'); addShake(0.12); for (let i = 0; i < 16; i++) emit(PUFF, now.x + Math.sin(yaw) * 26, F + 100, now.z + Math.cos(yaw) * 26, { vx: Math.sin(yaw) * rnd(80, 260) + rnd(-50, 50), vy: rnd(-20, 50), vz: Math.cos(yaw) * rnd(80, 260) + rnd(-50, 50), drag: 1.6, life: 0.9, s0: 5, s1: 18, color: STEAM, a: 0.5 });
        for (let i = 0; i < n; i++) { const [st] = free.splice(Math.floor(Math.random() * free.length), 1); site.fireOrb(now.x, F + 100, now.z, st.x, F + 12, st.z, 0x5aa8dc, 30); ward.spit(st.x + rnd(-8, 8), st.z + rnd(-8, 8), i ? 'sneezer' : 'sniffle'); }
    }
    /** What a remedy does to him, to be seen. */
    const DOES = {
        ice() { m.iceCap.visible = true; for (let i = 0; i < 10; i++) emit(PUFF, now.x + rnd(-24, 24), F + 140, now.z + rnd(-24, 24), { vy: rnd(-30, 10), life: 1, s0: 4, s1: 12, color: [0.7, 0.92, 1], a: 0.6 }); },
        ecg() { for (let i = 0; i < 3; i++) emit(GLOW, now.x, F + 60, now.z, { life: 0.7, s0: 20, s1: 70 + i * 24, color: MINT, a: 0.35 }, i * 0.28); },
        tea() { warm = 90; for (let i = 0; i < 12; i++) emit(PUFF, now.x + rnd(-16, 16), F + 128, now.z + rnd(-16, 16), { vy: rnd(20, 60), life: 1.4, s0: 5, s1: 18, color: STEAM, a: 0.5 }); },
        quilt() { m.shawl.visible = true; m.shawl.scale.setScalar(1.12); },
        heart() {},
    };

    function handleAction(action, strong = false) {
        if (now.mode !== 'play') return;
        const st = stationUnder(rig.t.x, rig.t.z);
        const germ = st && germOn(st);
        if (!st || germ) { // away from the pads nothing counts as a mistake, and a germ on the pad comes first
            if (action === 'fire') ward.careAt(rig.t.x, rig.t.z); if (action === 'missile') ward.pulseAt(rig.t.x, rig.t.z); if (action === 'flares' && strong) ward.sirenAt(rig.t.x, rig.t.z);
            if (germ && germOn(st) && (blockedAt += 1) % 6 === 1) banner('A germ sits on this pad!', 'Soothe it with [fire] first, or drive it away with [flares]');
            return;
        }
        const res = proto.trigger(st.id, action);
        if (res.ignored) return;
        if (res.ok) {
            now.stepsDone++;
            now.temp = proto.temp; hint = 0; DOES[st.id]();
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
                    banner('Down to 39.5 degrees!', 'Now four pads light up. Remember their order. And mind his sneezes: a germ on a pad has to go first');
                } else if (proto.phase === 1) {
                    banner('Down to 37.8 degrees!', 'One last five-step remedy — finish right in front of him');
                } else if (res.allDone) {
                    m.quilt.visible = true; m.shawl.visible = false;
                    now.mode = 'cured';
                    celebrate = 0;
                    ringWave = null; ringMesh.visible = false;
                    _playClinic('cured');
                    banner('36.6 degrees — Baron Fever is cured!', 'Wrapped in his quilt, and everyone brings warm tea');
                    for (const o of site.patients) o.cheerAround(CENTER.x, CENTER.z);
                }
            }
        } else {
            now.mistakes++; hint = HINT;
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
                glow = proto.expected === st.id && now.shown ? 0.48 + 0.16 * Math.sin(t * 0.16) : 0.06;
            }
            site.setStationBeam(st.id, glow);
        }
    }

    function stepArena(dt) {
        if (now.mode === 'walk') {
            const dx = CENTER.x - now.x, dz = CENTER.z - now.z, d = Math.hypot(dx, dz);
            if (d > 8) {
                const v = Math.min(d, 2.8 * dt); high = Math.max(0, high - 0.9 * dt);
                yaw = turn(yaw, Math.atan2(dx, dz), 0.14 * dt);
                now.x += (dx / d) * v; now.z += (dz / d) * v;
                walk = (walk ?? 0) + 0.25 * dt;
            } else {
                now.x = CENTER.x; now.z = CENTER.z; high = 0;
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

        site.stepWard(dt);
        if (proto.mode === 'play') hint += dt;
        now.shown = proto.phase === 0 || kids() || hint >= HINT;
        if (proto.mode === 'play' && SNEEZE[proto.phase] && (sneeze -= dt) <= WINDUP) { windup = Math.sin(Math.max(0, 1 - sneeze / WINDUP) * Math.PI / 2); if (sneeze <= 0) { sneeze = SNEEZE[proto.phase] * (kids() ? 1.6 : 1); sneezeNow(); } } else windup = Math.max(0, windup - 0.12 * dt);
        const evs = proto.step(dt);
        for (const ev of evs) {
            if (ev.type === 'cue') {
                const st = STATIONS[ev.station];
                site.flashStation(ev.station);
                _playClinic('note', st.hz);
                sparkle(_a.set(st.x, F + 26, st.z), GOLD, 10);
            } else if (ev.type === 'ready') {
                hint = 0; banner('Your turn!', 'Drive onto the same care pads in the same order');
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

    const stepSummary = () => proto.steps.map((id, idx) => (idx < proto.stepIndex ? PAD_ICON[id] : idx === proto.stepIndex && now.shown && proto.mode === 'play' ? PAD_ICON[id] + '❓' : '❓')).join(' ');
    const guidance = () => {
        if (now.mode === 'walk') return 'Baron Fever is coming to the middle of the room. Get ready!';
        if (now.mode === 'cured') return '36.6 degrees! Baron Fever is cosy and well again.';
        if (proto.mode === 'demo') return 'Watch and listen as the care pads light up in order.';
        if (proto.mode === 'clear') return 'His fever is dropping! Get ready for the next sequence.';
        const st = STATIONS[proto.expected];
        if (!st) return 'Follow the lit care pads in order.';
        const here = stationUnder(rig.t.x, rig.t.z); if (here && germOn(here)) return 'A germ sits on this pad. Press [fire] to soothe it, or [flares] to drive it away, and only then use the pad.';
        if (!now.shown) return tr`Which pad comes next? Repeat the order you have just seen (${proto.stepIndex + 1}/${proto.steps.length}).`;
        return tr`Drive onto ${st.label} and press ${ACT_TAG[st.act]} (${proto.stepIndex + 1}/${proto.steps.length}).`;
    };

    const fight = phases(() => unit.hp, [
        { note: guidance, aim: () => (proto.expected && now.shown ? _a.set(STATIONS[proto.expected].x, F + 58, STATIONS[proto.expected].z) : _a.set(CENTER.x, F + 80, CENTER.z)), step: stepArena, done: () => proto.phase >= 1 && proto.mode !== 'clear' },
        { title: 'Echo the heartbeat', sub: 'Watch the four pads light up, then repeat the exact sequence.', note: guidance, aim: () => (proto.expected && now.shown ? _a.set(STATIONS[proto.expected].x, F + 58, STATIONS[proto.expected].z) : _a.set(CENTER.x, F + 80, CENTER.z)), step: stepArena, done: () => proto.phase >= 2 && proto.mode !== 'clear' },
        { title: 'The final remedy', sub: 'Five steps in order, finishing right in front of Baron Fever to tuck him in.', note: guidance, aim: () => (proto.expected && now.shown ? _a.set(STATIONS[proto.expected].x, F + 58, STATIONS[proto.expected].z) : _a.set(CENTER.x, F + 80, CENTER.z)), step: stepArena, done: () => false },
    ]);

    function animate(dt) {
        calmShown += (proto.progress - calmShown) * Math.min(1, 0.08 * dt);
        warm = Math.max(0, warm - dt); m.shawl.scale.setScalar(1 + (m.shawl.scale.x - 1) * Math.pow(0.96, dt)); m.head.rotation.y *= Math.pow(0.9, dt);
        m.root.position.set(now.x, F + high, now.z);
        if (now.mode !== 'walk') yaw = turn(yaw, Math.atan2(rig.t.x - now.x, rig.t.z - now.z), 0.05 * dt);
        m.root.rotation.y = yaw;
        poseBaron(m, t, {
            walk, windup, sit: high / SEAT.y,
            calm: calmShown,
            shiver: now.mode === 'cured' ? 0 : Math.max(0.15, 1 - calmShown),
            happy: now.mode === 'cured' ? 1 : Math.max(calmShown * 0.7, warm > 0 ? 0.8 : 0),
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
                onSiren: strong => handleAction('flares', strong),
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
