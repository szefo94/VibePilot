/**
 * What happens in the plush clinic, apart from the stage flow (clinic.js) and Baron Fever (clinicFever.js).
 *
 *   createSite()         → site
 *     patients           the four plushies (PATIENTS): mode 'sick' | 'aboard' | 'clinic' | 'cheer'
 *     ward               pure tower-defense simulation (sim/clinic.js createWard)
 *     towers             3D visuals for the six aid-station pads (PADS)
 *     stations           3D visuals + glowing cue beams for Baron Fever's treatment pads (STATIONS)
 *     baron              Baron Fever's 3D model
 *     crate              pharmacy supply pickup state at PHARMACY
 *     block              obstacle circle where Baron Fever currently stands
 *     arm(handlers)      wires Pola's CARE / PULSE / SIREN callbacks for the active stage
 *     showPads(on), showStations(on), setStationGlow(id, intensity)
 *     step(dt)           advances plushies, pharmacy crate, tower shots, germ meshes, particles
 */
import { _playClinic } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { TOWER_KINDS, createWard } from '../../sim/clinic.js';
import { padPlate } from './clinicLook.js';
import { BED, CENTER, CLINIC, LANES, PADS, PATIENTS, PHARMACY, STATION_LIST } from './clinicMap.js';
import * as M from './clinicModels.js';
import { rnd } from './spaceKit.js';

const F = groundLevel, TAU = Math.PI * 2, _v = new THREE.Vector3();
const MINT_RGB = [0.35, 0.92, 0.66], BLUE_RGB = [0.38, 0.76, 1], GOLD_RGB = [1, 0.82, 0.36], PINK_RGB = [1, 0.56, 0.68];

export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));

function flatRing(r0, r1, color, opacity = 0.9) {
    const m = new THREE.Mesh(
        new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, side: THREE.DoubleSide })
    );
    m.renderOrder = 5; m.userData.noHit = true;
    return m;
}

/** Round glowing floor pad + beacon pillar for Baron Fever's Stage 3 sequence stations. */
function makeStationVisual(st) {
    const group = new THREE.Group();
    group.position.set(st.x, F, st.z);
    const disc = new THREE.Mesh(
        new THREE.CircleGeometry(st.r, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide })
    );
    disc.position.y = 2; disc.renderOrder = 4; disc.userData.noHit = true;
    const ring = flatRing(st.r - 5, st.r, st.color, 0.95);
    ring.position.y = 2.6;
    const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(st.r * 0.52, st.r * 0.76, 150, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    beam.position.y = 75; beam.renderOrder = 5; beam.userData.noHit = true;
    const prop = M.stationProp(st.id);
    // Stand the 3D prop just outside the driving pad so Pola drives cleanly onto the center
    const outX = st.id === 'heart' ? 0 : Math.sign(st.x) * (st.r + 18);
    const outZ = st.id === 'heart' ? -st.r - 16 : Math.sign(st.z - CENTER.z) * 14;
    prop.position.set(outX, 0, outZ);
    prop.rotation.y = Math.atan2(-st.x, CENTER.z - st.z);
    group.add(disc, ring, beam, prop);
    group.visible = false;
    scene.add(group);
    return { id: st.id, st, group, disc, ring, beam, prop, flash: 0 };
}

function makePatient(i) {
    const p = PATIENTS[i], m = M.plushPatient(i);
    const seat = { x: CLINIC.x + (i - 1.5) * 44, z: CLINIC.z + 24 };
    const ring = flatRing(28, 34, 0x52e0a0, 0.9);
    ring.position.set(p.x, F + 3, p.z);
    scene.add(m.root, ring);
    m.root.position.set(p.x, F, p.z);
    let t = i * 27, sneeze = 40 + i * 25;
    const me = {
        i, id: p.id, name: p.name, x: p.x, z: p.z, mode: 'sick', at: new THREE.Vector3(p.x, F + 52, p.z),
        board() {
            me.mode = 'aboard';
            m.root.visible = false; ring.visible = false;
            sparkle(_v.set(me.x, F + 26, me.z), MINT_RGB, 16);
        },
        deliver() {
            me.mode = 'clinic';
            me.x = seat.x; me.z = seat.z;
            m.root.visible = true; ring.visible = false; m.thermo.visible = false;
            m.root.position.set(me.x, F, me.z);
            m.root.rotation.y = Math.PI;
            sparkle(_v.set(me.x, F + 30, me.z), GOLD_RGB, 20);
        },
        cheerAround(cx, cz) {
            me.mode = 'cheer';
            const a = (i / 4) * TAU + 0.55;
            me.x = cx + Math.sin(a) * 86; me.z = cz + Math.cos(a) * 86;
            m.root.visible = true; ring.visible = false; m.thermo.visible = false;
            m.root.position.set(me.x, F, me.z);
            m.root.rotation.y = Math.atan2(cx - me.x, cz - me.z);
        },
        step(dt) {
            t += dt;
            if (me.mode === 'sick') {
                m.root.position.set(me.x, F, me.z);
                m.root.rotation.y = turn(m.root.rotation.y, Math.atan2(rig.t.x - me.x, rig.t.z - me.z), 0.06 * dt);
                m.body.position.x = 0;
                // Gentle breathing bob, with a brief tilt right before sneezing
                const windup = sneeze < 18 ? Math.sin((1 - sneeze / 18) * Math.PI) : 0;
                m.body.position.y = 14 + Math.sin(t * 0.06) * 0.8;
                m.head.rotation.x = 0.08 * Math.sin(t * 0.06) - windup * 0.28;
                ring.scale.setScalar(1 + 0.08 * Math.sin(t * 0.1));
                if ((sneeze -= dt) <= 0) {
                    sneeze = 120 + rnd(0, 70);
                    emit(PUFF, me.x, F + 34, me.z, { vx: rnd(-12, 12), vy: 20, vz: rnd(-12, 12), life: 0.9, s0: 3, s1: 14, color: BLUE_RGB, a: 0.65 });
                }
            } else if (me.mode === 'clinic' || me.mode === 'cheer') {
                const hop = me.mode === 'cheer' ? Math.abs(Math.sin(t * 0.14)) * 9 : Math.abs(Math.sin(t * 0.06)) * 2;
                m.body.position.x = 0;
                m.body.position.y = 14;
                m.head.rotation.x = 0;
                m.root.position.set(me.x, F + hop, me.z);
                m.head.rotation.z = 0.1 * Math.sin(t * 0.09 + i);
            }
        },
    };
    return me;
}

export function createSite() {
    const ward = createWard({ lanes: LANES, pads: PADS, clinic: CLINIC });
    const patients = PATIENTS.map((_, i) => makePatient(i));
    const baron = M.baronFever();
    baron.root.position.set(BED.x, F, BED.z);
    baron.root.rotation.y = Math.PI / 2;
    scene.add(baron.root);

    // Stage 2 tower pads & 3D station models
    const pads = PADS.map((p, i) => {
        const plate = padPlate(p.kind, TOWER_KINDS[p.kind].cost);
        plate.position.set(p.x, F + 1.8, p.z);
        plate.scale.setScalar(p.r);
        plate.visible = false;
        scene.add(plate);
        const station = M.aidStation(p.kind);
        station.root.position.set(p.x, F, p.z);
        station.root.visible = false;
        scene.add(station.root);
        const boostRing = flatRing(20, 26, 0x4aa8ff, 0.85);
        boostRing.position.set(p.x, F + 3, p.z);
        boostRing.visible = false;
        scene.add(boostRing);
        return { i, p, plate, station, boostRing, recoil: 0 };
    });

    // Clinic drop-off & health ring (north)
    const clinicRing = flatRing(CLINIC.r - 8, CLINIC.r, 0x52e0a0, 0.85);
    clinicRing.position.set(CLINIC.x, F + 3, CLINIC.z);
    scene.add(clinicRing);

    // Pharmacy supply crate (Stage 2 refill point)
    const crateGroup = new THREE.Group();
    crateGroup.position.set(PHARMACY.x, F, PHARMACY.z);
    const crateMesh = new THREE.Mesh(new THREE.BoxGeometry(26, 20, 26), new THREE.MeshStandardMaterial({ color: 0xf8f4ea, roughness: 0.5 }));
    crateMesh.position.y = 12; crateMesh.userData.noHit = true;
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(14, 21, 5), new THREE.MeshBasicMaterial({ color: 0x38a876 }));
    crossA.position.y = 12; crossA.userData.noHit = true;
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(5, 21, 14), new THREE.MeshBasicMaterial({ color: 0x38a876 }));
    crossB.position.y = 12; crossB.userData.noHit = true;
    const crateRing = flatRing(36, 42, 0x38a876, 0.85);
    crateRing.position.y = 2.6;
    crateGroup.add(crateMesh, crossA, crossB, crateRing);
    crateGroup.visible = false;
    scene.add(crateGroup);

    // Stage 3 treatment stations
    const stations = Object.fromEntries(STATION_LIST.map(st => [st.id, makeStationVisual(st)]));

    // Active germ 3D meshes & flying healing orbs
    const germMeshes = new Map();
    const beams = [];
    let t = 0, padsVisible = false, stationsVisible = false, crateReady = true, crateCool = 0;

    function fireOrb(fromX, fromY, fromZ, toX, toY, toZ, color, time = 18) {
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(5.5, 12, 10),
            new THREE.MeshBasicMaterial({ color })
        );
        mesh.position.set(fromX, fromY, fromZ);
        mesh.userData.noHit = true;
        scene.add(mesh);
        beams.push({ mesh, x0: fromX, y0: fromY, z0: fromZ, x1: toX, y1: toY, z1: toZ, t: 0, time, color });
    }

    function syncWardVisuals(dt, events) {
        // React to simulation events
        for (const ev of events) {
            if (ev.type === 'shot') {
                const { tower, toX, toZ, kind } = ev;
                const col = kind === 'tea' ? 0xf4a83c : kind === 'mint' ? 0x52f0c0 : 0xd49eff;
                fireOrb(tower.x, F + 42, tower.z, toX, F + 16, toZ, col, kind === 'bell' ? 14 : 18);
                pads[tower.i].recoil = 1;
                if (Math.random() < 0.5) _playClinic(kind === 'bell' ? 'chime' : 'puff');
            } else if (ev.type === 'calm') {
                sparkle(_v.set(ev.x, F + 18, ev.z), MINT_RGB, 14);
                _playClinic('calm');
            } else if (ev.type === 'leak') {
                sparkle(_v.set(CLINIC.x, F + 36, CLINIC.z), PINK_RGB, 18);
                _playClinic('cough');
            } else if (ev.type === 'build' || ev.type === 'upgrade') {
                sparkle(_v.set(ev.tower.x, F + 32, ev.tower.z), GOLD_RGB, 24);
                _playClinic('build');
            } else if (ev.type === 'recharge') {
                sparkle(_v.set(ev.tower.x, F + 36, ev.tower.z), BLUE_RGB, 16);
            } else if (ev.type === 'sirenPush') {
                sparkle(_v.set(ev.x, F + 22, ev.z), GOLD_RGB, 18);
            } else if (ev.type === 'mend') {
                sparkle(_v.set(CLINIC.x, F + 34, CLINIC.z), MINT_RGB, 18);
            }
        }

        // Sync towers
        for (let i = 0; i < pads.length; i++) {
            const v = pads[i], data = ward.towers[i];
            const spec = TOWER_KINDS[data.kind];
            const built = data.level > 0;
            v.plate.visible = padsVisible && !built;
            v.station.root.visible = padsVisible && built;
            v.boostRing.visible = padsVisible && built && data.boost > 0;
            if (v.plate.visible) {
                const can = ward.supplies >= spec.cost;
                v.plate.material.opacity = can ? 0.96 : 0.42;
                v.plate.material.emissiveIntensity = can ? 0.55 + 0.15 * Math.sin(t * 0.12 + i) : 0.15;
            }
            if (built) {
                v.recoil = Math.max(0, v.recoil - 0.1 * dt);
                const s = (data.level > 1 ? 1.24 : 1) * (1 + 0.08 * v.recoil);
                v.station.root.scale.setScalar(s);
                v.station.head.rotation.y = turn(v.station.head.rotation.y, data.yaw, 0.18 * dt);
                const frac = Math.max(0.04, data.charge / spec.maxCharge);
                v.station.bar.scale.x = frac;
                v.station.bar.material.color.setHex(data.boost > 0 ? 0x4aa8ff : frac < 0.35 ? 0xff9840 : 0x56f0a0);
                if (v.boostRing.visible) v.boostRing.scale.setScalar(1 + 0.12 * Math.sin(t * 0.25));
            }
        }

        // Sync germs
        const alive = new Set();
        for (const g of ward.germs) {
            alive.add(g.id);
            let m = germMeshes.get(g.id);
            if (!m) { m = M.germModel(g.kind); scene.add(m.root); germMeshes.set(g.id, m); }
            const hop = g.stun > 0 ? 0 : Math.abs(Math.sin(t * 0.16 + g.id)) * 6;
            m.root.position.set(g.x, F + hop, g.z);
            m.root.rotation.y = g.yaw;
            m.body.rotation.z = g.stun > 0 ? Math.sin(t * 0.14) * 0.22 : Math.sin(t * 0.16 + g.id) * 0.1;
            const scale = 0.72 + 0.34 * (g.hp / g.maxHp);
            m.root.scale.setScalar(scale);
            if (g.slow > 0 && Math.random() < 0.15 * dt) {
                emit(GLOW, g.x + rnd(-8, 8), F + 18, g.z + rnd(-8, 8), { vy: 10, life: 0.5, s0: 2.5, s1: 0.8, color: MINT_RGB, a: 0.75 });
            }
        }
        for (const [id, m] of germMeshes) {
            if (!alive.has(id)) { scene.remove(m.root); germMeshes.delete(id); }
        }
    }

    const site = {
        patients, ward, pads, stations, baron,
        block: { x: BED.x, z: BED.z, r: BED.r },
        hits: 0, idle: null,
        get rescued() { return patients.filter(o => o.mode === 'clinic' || o.mode === 'cheer').length; },
        get aboard() { return patients.filter(o => o.mode === 'aboard').length; },
        get crateReady() { return crateReady; },
        fireOrb,
        arm({ onCare = null, onPulse = null, onSiren = null } = {}) {
            rig.clear();
            rig.blocks.push(site.block);
            rig.onCare = onCare;
            rig.onPulse = onPulse;
            rig.onSiren = onSiren;
        },
        showPads(on) {
            padsVisible = on;
            crateGroup.visible = on;
            if (!on) {
                for (const v of pads) { v.plate.visible = false; v.station.root.visible = false; v.boostRing.visible = false; }
                for (const m of germMeshes.values()) scene.remove(m.root);
                germMeshes.clear();
            }
        },
        showStations(on) {
            stationsVisible = on;
            for (const v of Object.values(stations)) v.group.visible = on;
        },
        flashStation(id) {
            if (stations[id]) stations[id].flash = 1;
        },
        setStationBeam(id, level) {
            const v = stations[id];
            if (!v) return;
            v.beam.material.opacity = level;
            v.disc.material.opacity = 0.22 + 0.48 * level;
            v.ring.scale.setScalar(1 + 0.14 * level);
        },
        setClinicRing(color, visible = true) {
            clinicRing.visible = visible;
            clinicRing.material.color.setHex(color);
        },
        stepWard(dt) {
            const events = ward.step(dt);
            // Pharmacy supply crate respawn & pickup
            if (padsVisible) {
                if (!crateReady && (crateCool -= dt) <= 0) {
                    crateReady = true;
                    crateGroup.visible = true;
                    sparkle(_v.set(PHARMACY.x, F + 24, PHARMACY.z), MINT_RGB, 14);
                }
                if (crateReady && Math.hypot(rig.t.x - PHARMACY.x, rig.t.z - PHARMACY.z) < 62) {
                    crateReady = false;
                    crateCool = 460;
                    crateGroup.visible = false;
                    ward.supplies = Math.min(180, ward.supplies + 35);
                    sparkle(_v.set(PHARMACY.x, F + 28, PHARMACY.z), GOLD_RGB, 20);
                    _playClinic('pickup');
                }
            }
            syncWardVisuals(dt, events);
            return events;
        },
        step(dt) {
            t += dt;
            for (const o of patients) o.step(dt);
            if (crateGroup.visible) {
                crateMesh.rotation.y += 0.025 * dt;
                crossA.rotation.y = crossB.rotation.y = crateMesh.rotation.y;
                crateRing.scale.setScalar(1 + 0.08 * Math.sin(t * 0.14));
            }
            if (stationsVisible) {
                for (const v of Object.values(stations)) {
                    v.flash = Math.max(0, v.flash - 0.05 * dt);
                    v.prop.position.y = Math.sin(t * 0.08 + v.st.x) * 1.8 + v.flash * 12;
                }
            }
            for (let i = beams.length - 1; i >= 0; i--) {
                const b = beams[i];
                b.t += dt;
                const k = Math.min(1, b.t / b.time);
                b.mesh.position.set(
                    b.x0 + (b.x1 - b.x0) * k,
                    b.y0 + (b.y1 - b.y0) * k + 34 * 4 * k * (1 - k),
                    b.z0 + (b.z1 - b.z0) * k
                );
                if (k >= 1) {
                    scene.remove(b.mesh);
                    beams.splice(i, 1);
                    emit(SPARK, b.x1, b.y1, b.z1, { vy: 18, life: 0.45, s0: 4, s1: 1, color: MINT_RGB, a: 0.9 });
                }
            }
        },
    };
    return site;
}
