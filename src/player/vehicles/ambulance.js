/**
 * Pola the ambulance (toybox/rooms/clinic.js), as player/vehicle.js asks of one. No guns — only care, pulse and siren, and
 * nothing in the plush clinic can wreck her.
 *
 *   W A S D           drive and turn
 *   fire (Space)      CARE: pick up patients, soothe the germs near her, or use what stands at a care pad
 *   missile (R)       PULSE: a wave that fills up the aid stations near her, or starts the heart monitor
 *   flares (Q)        SIREN: when it is charged it drives germs back and she goes faster for a while; on the tea pad it always pours tea
 *
 *   rig               what Pola and the clinic tell each other:
 *     t               where she is and how she moves (farmDrive.js)
 *     carrying        how many plushies ride in the back just now (0..2)
 *     door            0..1 how wide the rear doors swing open (animates on load/unload)
 *     high            true: seen from higher up, to look over the whole floor
 *     blocks          [{ x, z, r }] extra obstacles besides the map solids
 *     onCare(), onPulse(), onSiren(strong)   callbacks of the stage; `strong`: the siren was charged
 *     pulse(color)    expand a visible ring around Pola
 *     shove(dx, dz), flashDoor(), clear()
 */
import { _playClinic, _playKeyClick } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { state } from '../../state.js';
import { ambulanceModel } from '../../toybox/rooms/clinicModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, TURBO_FOR = 2.2 * TARGET_FPS, SEAT = { close: 0.82, normal: 1, far: 1.28 };
const POINTS = [[0, 20, 16], [0, 0, 16], [0, -20, 16]], EYE = { back: 175, up: 152, ahead: 86 }, ABOVE = { back: 232, up: 262, ahead: 104 };
export const GEAR = Object.freeze({ speed: 2.95, back: 1.9, ease: 0.085, brake: 0.16, round: 30 });
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const rig = {
    t: newRide(), carrying: 0, high: false, door: 0, blocks: [], onCare: null, onPulse: null, onSiren: null,
    _waves: [], _doorHold: 0,
    pulse(color = 0x52e0a0, maxR = 115) { rig._waves.push({ color, r: 22, maxR, t: 0, life: 24 }); },
    flashDoor() { rig._doorHold = 42; },
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.24); },
    clear() { rig.onCare = rig.onPulse = rig.onSiren = null; rig.blocks.length = 0; },
};

function makeAmbulance() {
    let m = null, snap = true, turbo = 0, wail = 0, lift = 0, lean = 0, careCool = 0, pulseCool = 0, sirenCool = 0, height = 0, fireHeld = false;
    let ringPool = null, _v = null, _w = null, _e = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true); };

    function makeRingPool() {
        return Array.from({ length: 4 }, () => {
            const g = new THREE.RingGeometry(0.84, 1, 44).rotateX(-Math.PI / 2);
            const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x52e0a0, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
            mesh.visible = false; mesh.renderOrder = 6; mesh.userData.noHit = true;
            return mesh;
        });
    }

    function stepWaves(dt) {
        if (!ringPool) return;
        for (let i = rig._waves.length - 1; i >= 0; i--) {
            const w = rig._waves[i];
            w.t += dt;
            if (w.t >= w.life) rig._waves.splice(i, 1);
        }
        for (let i = 0; i < ringPool.length; i++) {
            const mesh = ringPool[i], w = rig._waves[i];
            mesh.visible = !!w;
            if (!w) continue;
            const k = w.t / w.life;
            mesh.position.set(rig.t.x, F + 4.5, rig.t.z);
            mesh.scale.setScalar(w.r + (w.maxR - w.r) * (1 - (1 - k) * (1 - k)));
            mesh.material.color.setHex(w.color);
            mesh.material.opacity = 0.9 * (1 - k);
        }
    }

    const me = {
        id: 'ambulance', name: 'Pola the ambulance', sticks: 'drive', gear: GEAR,
        points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 28, 16, 16]]),
        velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = ambulanceModel();
            m.root.position.y = -RIDE;
            ringPool = makeRingPool();
            return m.root;
        },
        board() {
            rig._waves.length = 0;
            if (ringPool) scene.add(...ringPool);
        },
        leave() {
            if (ringPool) scene.remove(...ringPool);
        },
        place(position, heading) {
            rig.t = newRide(position.x, position.z, heading);
            turbo = 0; wail = 0; careCool = 0; pulseCool = 0; sirenCool = 0; rig.door = 0; rig._doorHold = 0; snap = true;
            pose();
        },
        fly(dt, input) {
            const t = rig.t;
            turbo = Math.max(0, turbo - dt);
            careCool = Math.max(0, careCool - dt);
            pulseCool = Math.max(0, pulseCool - dt);
            sirenCool = Math.max(0, sirenCool - dt);
            if (!fireHeld && careCool > 8) careCool = 8;
            fireHeld = false;
            roll(t, GEAR, input, dt, { load: 0.04 * rig.carrying, turbo: turbo > 0 });
            plane.position.set(t.x, F + RIDE, t.z);
            stepWaves(dt);

            // Smooth suspension bounce only while moving (steady when parked)
            const v = Math.abs(t.v) / GEAR.speed, now = performance.now();
            me.rev = near(me.rev, Math.min(1, v + (turbo > 0 ? 0.3 : 0)), 0.09, dt);
            lift += v * 0.24 * dt;
            lean = near(lean, clamp(-t.rate * t.v * 1.05, -0.09, 0.09), 0.14, dt);
            m.body.position.y = Math.sin(lift) * 0.45 * v;
            m.body.rotation.z = lean;
            m.body.rotation.x = near(m.body.rotation.x, -0.015 * v, 0.12, dt);
            m.wheels.forEach((w, i) => {
                w.rotation.order = 'YXZ';
                w.rotation.x += (t.v / w.r) * dt;
                if (i < 2) w.rotation.y = near(w.rotation.y, -input.turn * 0.44, 0.22, dt);
            });
            rig._doorHold = Math.max(0, rig._doorHold - dt);
            rig.door = near(rig.door, rig._doorHold > 0 ? 1 : 0, 0.18, dt);
            m.doors(rig.door);
            const flashRate = turbo > 0 ? 55 : 145;
            m.beacons.forEach((b, i) => {
                b.material.emissiveIntensity = Math.sin(now / flashRate + i * Math.PI) > 0 ? 2.1 : 0.18;
            });
            if (turbo > 0 && (wail -= dt) <= 0) { wail = 46; _playClinic('siren'); }
            const s = Math.sin(t.heading), c = Math.cos(t.heading);
            if (v > 0.45 && Math.random() < 0.22 * dt) {
                emit(PUFF, t.x - s * 34 + (Math.random() - 0.5) * 28, F + 3, t.z - c * 34 + (Math.random() - 0.5) * 28, { vy: 7, life: 0.7, s0: 2, s1: 8, color: [0.85, 0.88, 0.92], a: 0.24 });
            }
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, F);
            if (hard > 1.1) { addShake(0.11); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room;
            t.x = clamp(t.x, min[0] + 34, max[0] - 34);
            t.z = clamp(t.z, min[2] + 34, max[2] - 34);
            pose();
            me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) {
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, s = Math.sin(t.heading), c = Math.cos(t.heading); height = near(height, rig.high ? 1 : 0, 0.03, dt); const at = key => EYE[key] + (ABOVE[key] - EYE[key]) * height;
            // Never through a wall: with one at her back the camera comes nearer and climbs, so that it does not look into her roof.
            const { min, max } = solidWorld().arena.room, back = at('back') * k;
            _v.set(clamp(t.x - s * back, min[0] + 14, max[0] - 14), F + at('up') * k, clamp(t.z - c * back, min[2] + 14, max[2] - 14));
            const short = Math.hypot(_v.x - t.x, _v.z - t.z) / back; _v.y += (1 - short) * 40;
            camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt));
            snap = false;
            camera.lookAt(_w.set(t.x + s * at('ahead'), F + 16, t.z + c * at('ahead')));
        },
        aim(origin, dir) {
            origin.copy(plane.position);
            dir.set(Math.sin(rig.t.heading), 0, Math.cos(rig.t.heading));
        },
        use(action) {
            if (action === 'fire') {
                fireHeld = true;
                if (careCool <= 0) {
                    careCool = 16;
                    rig.pulse(0x52e0a0, 110);
                    _playClinic('care');
                    rig.onCare?.();
                }
            }
            if (action === 'missile' && pulseCool <= 0) {
                pulseCool = 22;
                rig.pulse(0x4aa8ff, 165);
                _playClinic('pulse');
                rig.onPulse?.();
            }
            if (action === 'flares' && sirenCool <= 0) {
                sirenCool = 24;
                rig.pulse(0xf4b63c, 165);
                _playClinic('siren');
                const strong = state.flareAmmo > 0;
                if (strong) {
                    state.flareAmmo = 0;
                    state.flareReloadTimer = me.ammo.flare.reload;
                    turbo = TURBO_FOR;
                    wail = 46;
                }
                rig.onSiren?.(strong);
            }
            return true;
        },
        ammo: { flare: { max: 1, reload: 6 * TARGET_FPS } },
        names: { flare: 'SIREN' },
        get keys() {
            return [
                ['throttleUp yawLeft throttleDown yawRight', 'Drive and turn'],
                ['fire', 'Care: pick up plushies, soothe the germs near you, or use a care pad'],
                ['missile', 'Pulse: fill up the aid stations near you, or start the heart monitor'],
                ['flares', 'Siren: drive the germs back and go faster, or pour warm tea'],
            ];
        },
        get touchHint() {
            return [
                'Stick: drive and turn. Drive onto a price tag to buy',
                'CARE: pick up plushies, soothe germs, use a care pad',
                'PULSE: fill up stations, start the monitor',
                'SIREN: drive germs back, pour tea, go faster',
            ];
        },
        labels: { shoot: 'CARE', missile: 'PULSE', flare: 'SIREN' },
        sound: { wave: 'triangle', hz: [44, 86], cut: [260, 820], beat: [11, 24], depth: 0.45, gain: [0.02, 0.044] },
        debris: [0xf7f5ef, 0xd8322a, 0x3a82f0, 0x9fd0de, 0x26282b],
    };
    me.velocity = new THREE.Vector3();
    _v = new THREE.Vector3();
    _w = new THREE.Vector3();
    _e = new THREE.Euler(0, 0, 0, 'YXZ');
    return me;
}

export const polaAmbulance = makeAmbulance();
