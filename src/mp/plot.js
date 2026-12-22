/**
 * The host-run boss in multiplayer (the co-op boss wave; the pvp host too): the host runs bosses
 * (entities/bosses.js) and their minions (entities/minions.js) for the room; the others show the boss as a proxy target
 * and report hits. The Freaky quest plot stays single-player.
 *
 *   host    its bosses fight the nearest pilot and its minions chase anyone. Their hits on other players go out with
 *           BOSS (the server hands each to its target as BOT_FIRE); the boss, its shots and minions go out as BOSS (10 Hz).
 *   others  draw the boss as a proxy target (their hits go to the host as BOSS_HIT), its shots and strikes (visual only),
 *           and the minions; shooting a minion or shaking them off is reported (MINION_ACT).
 *   rewards the boss XP goes to everyone in the room.
 * If the host leaves, the next host's game runs the bosses.
 *
 * The co-op boss wave (COOP-04, D-25, D-33): the last wave of a run is a boss the server names (WAVE kind 'boss': its
 * kind and HP factor). The room's host spawns it — at exactly its base HP × that factor, whatever the host's own level
 * (R4), and it never escapes — and flies it like any host-run boss. The server holds what the host reports, decides
 * whether a defeat counts and pays the boss XP itself (MSG.XP), so no page of a wave run pays it from the boss. When the
 * host leaves, the next host gets the boss as the server holds it (HOST boss) and spawns it again at that HP; a page
 * that joins as the host of a standing boss wave gets the same in WELCOME. `want` is the boss this page still has to
 * spawn once it hosts: set when the boss wave starts (full HP), replaced by what the server holds, tried again every
 * RETRY_MS until a spot is found, and dropped once spawned or when the wave is over. When the match is no longer live
 * the host's boss leaves (a run lost with its boss in the air must not carry it into the next one).
 * Nothing here starts, shares or shows a quest (D-18), and no multiplayer page is the quest authority (src/mp/index.js):
 * a host with Freaky mode switched on gets no quest either.
 */
import { scene } from '../core/scene.js';
import { bossVolume, playBeamHum, playFireBreath, playWaterJet } from '../audio.js';
const _v2 = new THREE.Vector3();
import { plane } from '../player/plane.js';
import { state } from '../state.js';
import { airUnits } from '../entities/registry.js';
import { beginHits } from '../combat/hits.js';
import { addXP } from '../game/progression.js';
import { scoreElement } from '../ui/dom.js';
import { createUnitLabel } from '../ui/labels.js';
import { createExplosion } from '../effects/effects.js';
import { onHook, runHooks } from '../game/hooks.js';
import { setRules } from '../game/rules.js';
import { BOSS_TYPES, aimVector, applyRemoteFx, bossSnapshot, bossStatus, captureBossFx, clearRemoteBossFx, dismissBoss, drainBossFx, faceAim, setBossPilots, setRemoteBossStatus, shareBossReward, spawnBoss } from '../entities/bosses.js';
import { createPhases } from '../entities/bossPhases.js';
import { applyMinionSnapshot, clearMinionGhosts, hitMinion, minionSnapshot, setMinionTargets, shakeOff, updateMinionGhosts } from '../entities/minions.js';
import { BOSS_KINDS, BOSS_RULES, LIMITS, MSG } from '../net/protocol.js';
import { isHost, net, netSend, onNet } from '../net/net.js';
import { remoteViews } from './remotePlanes.js';
import { curMode } from './modeState.js';

const SEND_MS = 100, RETRY_MS = 500;
let hosting = null, sendTimer = 0, proxy = null, proxyWasUp = false;
// The run's boss this page is to spawn once it hosts: { kind, opts: spawnBoss's options } — see the header
let want = null, inBossWave = false, retryIn = 0;
const hits = [], events = [];
const flareAt = new Map();
const PHASE_EVENTS = new Set(['part', 'stage', 'guard', 'blocked']);
const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

const pay = xp => { if (!xp || state.isGameOver) return; state.score += xp; scoreElement.textContent = state.score; addXP(xp); };
/** Is this room a wave run? There the server pays the boss (MSG.XP) and no page does. */
const inRun = () => curMode()?.match === 'waves';

// --- The co-op run's boss: what this page spawns when it hosts ------------------------------------------------------------
/** A pool kind this page can build, or null. */
const poolKind = k => (typeof k === 'string' && BOSS_KINDS.includes(k) && Object.hasOwn(BOSS_TYPES, k) ? k : null);
/** The boss of a boss wave as it starts (WAVE, WELCOME.run): its base HP × the server's factor — an absolute number, so the host's level never enters (R4). */
function freshBoss(m) {
    const kind = m && m.state === 'wave' && m.kind === 'boss' ? poolKind(m.boss) : null;
    if (!kind) return null;
    const most = 1 + BOSS_RULES.hpMulPerHuman * (LIMITS.maxPlayers - 1), factor = Number.isFinite(m.hpMul) ? Math.min(most, Math.max(1, m.hpMul)) : 1;
    const target = Math.round(BOSS_TYPES[kind].hp * factor);
    return { kind, opts: { hp: target, maxHp: target, escape: false } };
}
/** The boss as the server holds it (HOST boss, WELCOME.boss): the next host carries on at exactly that HP (D-25). */
function heldBoss(b) {
    const kind = b && typeof b === 'object' ? poolKind(b.kind) : null;
    if (!kind || !Number.isFinite(b.hp) || !Number.isFinite(b.maxHp)) return null;
    return { kind, opts: { hp: b.hp, maxHp: b.maxHp, escape: false, reborn: b.reborn === true } }; // a phoenix that has risen once does not rise again for the next host
}
/** A WAVE (or WELCOME.run): a boss wave that begins arms `want` once; any other state of the run drops it. */
function noteWave(m) {
    const boss = !!m && m.state === 'wave' && m.kind === 'boss';
    if (boss && !inBossWave) want = freshBoss(m);
    else if (!boss) want = null;
    inBossWave = boss;
}
/** Host: spawn the boss this page still owes the room, when none is in the air; no spot this time — again in RETRY_MS. */
function spawnWanted(rawDelta) {
    if (!want || !inRun() || (retryIn -= rawDelta * 1000) > 0) return;
    retryIn = RETRY_MS;
    if (bossStatus()) return; // one boss at a time: whatever is up goes first
    const au = spawnBoss(want.kind, want.opts);
    if (!au) return;
    want = null; retryIn = 0;
}
/** A host pilot id → ours: the host calls its own plane 'local'. */
const hostId = id => (id === 'local' ? net.id : id);
const ourId = id => (id === net.id ? 'local' : id);

// Pilots: this plane and every shown remote plane
const localPilot = {
    id: 'local', local: true, get position() { return plane.position; }, get quaternion() { return plane.quaternion; },
    get speed() { return state.speed; }, get alive() { return !state.isGameOver && !state._playerDown; }, get flares() { return state.flareTimer > 0; },
};
function pilots() {
    const list = [localPilot];
    for (const v of remoteViews()) if (v.shown) list.push({ id: v.id, local: false, position: v.group.position, quaternion: v.group.quaternion, speed: v.speed ?? 0, maxHP: v.maxHp ?? 100, alive: true, flares: performance.now() - (flareAt.get(v.id) ?? -1e9) < 3000 });
    return list;
}

function setHosting(on) {
    hosting = on;
    setRules({ bosses: on });                 // only the host's game runs bosses
    shareBossReward(on);
    captureBossFx(on);
    clearProxy(); clearMinionGhosts();
    if (on) {
        setBossPilots(pilots, (id, dmg) => hits.push({ target: id, dmg, w: 'boss', bot: bossStatus()?.name ?? 'BOSS' }));
        setMinionTargets(pilots, (id, dmg) => hits.push({ target: id, dmg, w: 'bite', bot: 'PARASITE' }));
        setRemoteBossStatus(null);
    } else {
        setBossPilots(pilots, null); // visual homing toward the right plane
        setMinionTargets(null, null);
        setRemoteBossStatus(() => (proxy ? { kind: proxy.kind, name: proxy.boss.def.name, title: proxy.boss.def.title, color: proxy.boss.def.color, hp: proxy.hp, maxHp: proxy.maxHp, enraged: proxy.enraged, phase: proxy.phase, position: proxy.group.position,
            note: proxy.phases.note(), guarded: proxy.phases.guarded, marks: proxy.phases.marks() } : null));
    }
}

// --- The others: the host's boss as a proxy target -------------------------------------------------------------------
function makeProxy(s) {
    const def = BOSS_TYPES[s.kind], model = def.build();
    scene.add(model.group);
    proxy = {
        id: 'boss-remote', type: 'boss', kind: s.kind, group: model.group, hp: s.hp, maxHp: s.maxHp, collisionRadius: def.radius, xpValue: 0,
        isHostile: true, baseId: null, label: createUnitLabel(def.name, 99, s.hp, s.hp), shootCooldown: 0, userData: { baseId: null },
        boss: { def, kind: s.kind, rewardXp: s.xp, charge: 0, attack: null, enraged: false, walking: false }, model, t: 0, to: new THREE.Vector3(...s.p), ry: s.ry,
        proxy: { damage: (amount, w) => netSend(MSG.BOSS_HIT, { dmg: +amount.toFixed(2), w }) },
        beam: null,
    };
    proxy.group.position.copy(proxy.to); proxy.group.rotation.y = s.ry;
    airUnits.push(proxy);
    // Its phases (entities/bossPhases.js): the parts are targets here too, and hits on them name the part
    const mine = proxy;
    proxy.phases = createPhases(proxy, model, { send: (p, amount, w) => netSend(MSG.BOSS_HIT, { dmg: +amount.toFixed(2), w, p }), on: (event, text) => runHooks('bossEvent', event, mine, text) });
    runHooks('bossEvent', 'spawn', proxy);
}
function clearProxy() {
    if (!proxy) return;
    const i = airUnits.indexOf(proxy); if (i >= 0) airUnits.splice(i, 1);
    scene.remove(proxy.group);
    proxy.phases.clear();
    if (proxy.beam) scene.remove(proxy.beam.warn, proxy.beam.mesh);
    proxy = null;
    clearRemoteBossFx();
}
function updateProxyState(s) {
    if (!s) { if (proxy) { createExplosion(proxy.group.position, 3); clearProxy(); } return; }
    if (proxy && proxy.kind !== s.kind) clearProxy();
    if (!proxy) makeProxy(s);
    Object.assign(proxy, { hp: s.hp, maxHp: s.maxHp, phase: s.phase, enraged: s.enraged, ry: s.ry, pt: s.pt ?? 0 });
    Object.assign(proxy.boss, { charge: s.charge, attack: s.attack, enraged: s.enraged, walking: s.walking, rewardXp: s.xp });
    proxy.phases.apply(s.ph);
    proxy.to.set(...s.p);
    proxy.beamState = s.beam;
}
const _aim = new THREE.Vector3();
function animateProxy(dt) {
    if (!proxy) return;
    const g = proxy.group;
    proxy.t += dt / 60;
    g.position.lerp(proxy.to, Math.min(1, 0.2 * dt));
    const dy = ((proxy.ry - g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    g.rotation.y += dy * Math.min(1, 0.2 * dt);
    proxy.model.animate(proxy.t, proxy.boss);
    faceAim(proxy.model, aimVector(g.rotation.y, proxy.pt ?? 0, _aim)); // the head points where the host's boss aims
    proxy.phases.step(dt); proxy.phases.follow();
    // The beam, as the host has it
    const bs = proxy.beamState, shape = bs ? `${bs.w ?? 5}:${bs.cone ? 1 : 0}` : null;
    if (bs && proxy.beam && proxy.beam.shape !== shape) { scene.remove(proxy.beam.warn, proxy.beam.mesh); proxy.beam = null; } // beam ↔ fire breath
    if (bs && !proxy.beam) {
        const color = proxy.boss.def.shot;
        const warn = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
        const w = bs.w ?? 5; // the beam, or the dragon's / phoenix's widening cone of fire
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(w, bs.cone ? 1.5 : w, 1, 14, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: bs.cone ? 0.7 : 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        scene.add(warn, mesh); proxy.beam = { warn, mesh, shape };
    }
    if (!bs && proxy.beam) { scene.remove(proxy.beam.warn, proxy.beam.mesh); proxy.beam = null; }
    if (bs && proxy.beam) {
        _v.fromArray(bs.aim);
        for (const m of [proxy.beam.warn, proxy.beam.mesh]) { m.position.fromArray(bs.from).addScaledVector(_v, bs.len / 2); m.quaternion.setFromUnitVectors(_up, _v); m.scale.set(1, bs.len, 1); }
        if (bs.firing && !proxy.beam.mesh.visible) { // starts firing: its sound, as the host hears it
            const sec = 1.8, vol = bossVolume(_v2.fromArray(bs.from).distanceTo(plane.position));
            if (bs.cone) playFireBreath(sec, vol); else if (proxy.kind === 'serpent') playWaterJet(sec, vol); else playBeamHum(sec, vol);
        }
        proxy.beam.warn.visible = !bs.firing; proxy.beam.mesh.visible = bs.firing;
        if (bs.firing) proxy.beam.mesh.scale.x = proxy.beam.mesh.scale.z = bs.cone ? 0.75 + 0.35 * Math.abs(Math.sin(proxy.t * 23)) : 0.8 + 0.3 * Math.sin(proxy.t * 40);
    }
}

export function startPlot() {
    onNet(MSG.FIRE, m => { if (m.w === 'flare') flareAt.set(m.from, performance.now()); });
    // Host side
    onHook('bossEvent', (event, au) => {
        if (!hosting || au === proxy || PHASE_EVENTS.has(event)) return; // the others see the phases in the boss's state
        events.push([event]);
        if (event === 'defeat' && !inRun()) pay(au.boss.rewardXp); // shared: the host's own share (hits.js paid nobody); a wave run's boss is paid by the server
    });
    onNet(MSG.BOSS_HIT, m => {
        if (!hosting) return;
        const au = airUnits.find(a => a.isBoss && a.hp > 0);
        if (!au || !(m.dmg > 0)) return;
        const h = beginHits(m.w, { remote: true }); h.damage(au.boss.phases.partFor(Number.isInteger(m.p) ? m.p : null) ?? au, m.dmg); h.finish(); // p: the part it struck
    });
    onNet(MSG.MINION_ACT, m => { if (!hosting) return; if (m.hit != null) hitMinion(m.hit); if (m.shake) shakeOff(m.from); });
    // The others
    onNet(MSG.BOSS, m => {
        if (hosting) return;
        for (const [event] of m.ev ?? []) { // before the state: a defeat arrives with the boss already gone
            if (event === 'spawn') continue; // shown when the proxy appears
            if (proxy) runHooks('bossEvent', event, proxy);
            if (event === 'defeat' && !inRun()) pay(proxy?.boss.rewardXp ?? m.s?.xp);
        }
        updateProxyState(m.s);
        applyRemoteFx(m.fx ?? [], ourId);
        applyMinionSnapshot(m.m ?? [], id => id === net.id);
    });
    onHook('minionHit', id => { if (!hosting) netSend(MSG.MINION_ACT, { hit: id }); });
    onHook('minionShake', () => { if (!hosting) netSend(MSG.MINION_ACT, { shake: true }); });
    onHook('radarBlips', blips => { if (proxy) blips.push({ wx: proxy.group.position.x, wz: proxy.group.position.z, color: proxy.boss.def.color, shape: 'ace', label: `☠ ${proxy.boss.def.name}` }); });
    onNet('offline', () => { clearProxy(); clearMinionGhosts(); hosting = null; want = null; inBossWave = false; });
    // The co-op run's boss (see the header): armed by the boss wave, replaced by what the server holds
    onNet('online', m => { noteWave(m?.run); want = heldBoss(m?.boss) ?? want; retryIn = 0; });
    onNet(MSG.WAVE, noteWave);
    onNet(MSG.HOST, m => { const held = heldBoss(m?.boss); if (held) { want = held; retryIn = 0; } });
    onHook('matchPhase', phase => {
        if (phase === 'live' || !inRun()) return;
        want = null; inBossWave = false;
        if (hosting) dismissBoss(); // the run is over: its boss, if it still flies, leaves
    });
}

/** Per rendered frame (src/mp/index.js). */
export function updatePlot(rawDelta) {
    if (net.status !== 'online') return;
    if (isHost() !== hosting) setHosting(isHost());
    const dt = Math.min(rawDelta * 60, 6);
    if (hosting) {
        spawnWanted(rawDelta);
        if ((sendTimer -= rawDelta * 1000) <= 0) {
            sendTimer = SEND_MS;
            const s = bossSnapshot(), fx = drainBossFx(), mm = minionSnapshot();
            if (s || fx.length || mm.length || hits.length || events.length || proxyWasUp) {
                netSend(MSG.BOSS, { s, fx, m: mm, ev: events.splice(0), hits: hits.splice(0, 20).map(h => ({ ...h, target: hostId(h.target) })) });
                proxyWasUp = !!(s || mm.length);
            }
        }
    } else {
        animateProxy(dt);
        updateMinionGhosts(dt);
    }
}
