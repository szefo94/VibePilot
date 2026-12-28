/**
 * The phases of a boss fight (entities/bosses.js): certain parts have to be broken off before the body can be hurt.
 *
 * A boss's HP bar is cut into the stages of its PLAN, from the top down. In a `parts` stage the body shrugs everything
 * off and the stage's share of the HP sits in the parts; in a `body` stage the body itself takes the damage. So the
 * whole fight is as long as the boss's HP says, and its HP alone tells which stage it is in and which parts are gone:
 * a multiplayer run's next host rebuilds the fight from the HP the server holds, and the server needs to know nothing.
 *
 * A part is an air unit of its own in `airUnits` (`isBossPart`): bullets, missiles, bombs, the lock-on and the lead
 * marker work on it. Its hit box is the bounding box of a node of the model (model.parts, see bossModels.js), follows
 * that node as it animates, and the node is hidden when the part breaks. The body can't be locked while it is guarded.
 *
 * What makes the bosses differ:
 *   kaiju    plates on its back: it is slow to turn, get behind it; every plate lost shortens its breath
 *   kraken   the arms that guard the head; with them gone fewer tentacles strike
 *   golem    its fists, then a body that is brittle only while it glows to attack (`window`)
 *   robot    missile pods, the hull, and near the end the reactor on its back
 *   alien    a cluster of small sacs: no more brood once they are burst
 *   zombot   the rockets that carry it, then the cannon
 *   dragon   its wings: it falls and fights on from the ground
 *   serpent  the coils, one at a time from the tail (`order`)
 *   phoenix  nothing in its first life; reborn, embers circle it
 *   hydra    the two mortal heads; the middle one is the body
 */
import { tr } from '../core/i18n.js';
import { scene } from '../core/scene.js';
import { airUnits } from './registry.js';
import { createUnitLabel, destroyLabel, updateUnitLabel } from '../ui/labels.js';
import { createExplosion } from '../effects/effects.js';
import { invalidateShape, segmentHits } from '../combat/hitShapes.js';

/**
 * stage: { share }                    a body stage: its share of the full HP. The last stage is always one.
 *        { share, parts: n, name, … } a parts stage: the model's next n parts, sharing that HP
 *   note        what the HUD tells the pilot; done: the banner when the stage is over
 *   turn        the boss turns at this share of its usual rate (a stage whose parts are on its back)
 *   half        its parts are at least this far across from the centre to the side, to hit (default PART.minHalf)
 *   order       only one part at a time can be hurt, in the model's order
 *   window      (body) outside an attack only this share of the damage counts
 *   lose, gain  attacks it no longer has / has instead once the stage is over; grounds: it can't fly any more
 */
export const PLANS = Object.freeze({
    kaiju: [
        { share: 0.36, parts: 3, name: 'Back plate', note: 'Fly round behind it and shoot the glowing plates on its back', done: 'ITS PLATES ARE SHATTERED', turn: 0.08 },
        { share: 0.64 },
    ],
    kraken: [
        { share: 0.4, parts: 4, name: 'Arm', note: 'Shoot off the arms, for they guard the body', done: 'ITS GUARD IS GONE' },
        { share: 0.6 },
    ],
    golem: [
        { share: 0.3, parts: 2, name: 'Fist', note: 'Shoot at the fists until they break, and the core lies open', done: 'ITS CORE IS EXPOSED' },
        { share: 0.7, window: 0.25, note: 'The rock has cooled and stops your shots. Wait until it glows, then fire', open: 'MOLTEN: FIRE!' },
    ],
    robot: [
        { share: 0.25, parts: 2, name: 'Missile pod', note: 'Shoot at the missile pods first, so that it cannot fire them', done: 'MISSILES OFFLINE', lose: ['missiles'], gain: ['volley'] },
        { share: 0.4 },
        { share: 0.13, parts: 1, name: 'Reactor', note: 'A shield protects it. Fly round behind it and shoot the reactor on its back', done: 'REACTOR DOWN', turn: 0.08 },
        { share: 0.22 },
    ],
    alien: [
        { share: 0.26, parts: 5, half: 7, name: 'Acid sac', note: 'Shoot at the acid sacs on its back until they burst', done: 'NO MORE BROOD', lose: ['minions'], labels: false },
        { share: 0.74 },
    ],
    zombot: [
        { share: 0.26, parts: 2, name: 'Rocket', note: 'Shoot at the rockets on its back, so that it cannot fly any more', done: 'ITS ROCKETS ARE OUT', turn: 0.25 },
        { share: 0.16, parts: 1, name: 'Plasma cannon', note: 'Now shoot at the arm with the plasma cannon', done: 'CANNON DESTROYED', lose: ['plasma'], gain: ['volley'] },
        { share: 0.58 },
    ],
    dragon: [
        { share: 0.36, parts: 2, name: 'Wing', note: 'Shoot at both wings, and it will fall to the ground', done: 'IT FALLS FROM THE SKY', grounds: true },
        { share: 0.64 },
    ],
    serpent: [
        { share: 0.44, parts: 4, name: 'Coil', note: 'Shoot at the coil that glows, one after the other from the tail up', done: 'ONLY THE HEAD IS LEFT', order: true, lose: ['tentacles'] },
        { share: 0.56 },
    ],
    phoenix: [{ share: 1 }],
    hydra: [
        { share: 0.44, parts: 2, name: 'Mortal head', note: 'Shoot off the two outer heads first, for the middle one is immortal', done: 'ONE HEAD LEFT, THE IMMORTAL ONE' },
        { share: 0.56 },
    ],
});
/** The phoenix's second life: the shares add up to its rebirth HP. */
export const REBORN_PLAN = Object.freeze([
    { share: 0.2, parts: 3, name: 'Ember', note: 'Shoot at the embers that circle it: they keep its flame alive', done: 'ITS FLAME IS DYING', embers: true },
    { share: 0.3 },
]);

const PART = Object.freeze({
    minHalf: 4.5,          // a small part is this big to hit, from its centre (world units)
    margin: 3,             // a round that reaches the guarded body this close to an open part strikes the part
    through: 110,          // … or that would have reached it within this distance (partNear)
    openAfter: 110,        // frames the golem stays molten once its attack is over
});

const _box = new THREE.Box3(), _b = new THREE.Box3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _end = new THREE.Vector3();
let hitMat = null; // made with the first part, not on import: a material draws from the seeded map stream (core/offSeed.js)

/** The glow over a part that can be hurt: seen through the boss, so the pilot knows which side to fly to. */
let haloMap = null;
function halo(color, size) {
    if (!haloMap) {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 31);
        g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(0.6, 'rgba(255,255,255,0.3)'); g.addColorStop(0.78, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, 64, 64);
        haloMap = new THREE.CanvasTexture(c);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size); s.userData.size = size;
    return s;
}

/** The box round a node's meshes, in the node's own frame (details are left out unless there is nothing else). */
function nodeBox(node) {
    node.updateWorldMatrix(true, true);
    _inv.copy(node.matrixWorld).invert();
    for (const details of [false, true]) {
        _box.makeEmpty();
        node.traverse(o => {
            if (!o.isMesh || (o.userData.noHit && !details)) return;
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            _box.union(_b.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld)));
        });
        if (!_box.isEmpty()) break;
    }
    return _box.clone();
}

/** Three embers circling the reborn phoenix. */
function buildEmbers(model, color) {
    const ring = new THREE.Group(); ring.userData.embers = true;
    model.group.add(ring);
    return [0, 1, 2].map(i => {
        const node = new THREE.Group(), a = i / 3 * Math.PI * 2;
        node.position.set(Math.cos(a) * 25, 2, Math.sin(a) * 25);
        node.add(new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, flatShading: true })));
        ring.add(node);
        return node;
    });
}

/**
 * The phases of the boss unit `au` (in `airUnits`; its boss state is au.boss, its model `model`).
 * @param {object} [o]
 * @param {boolean} [o.reborn] the phoenix's second life
 * @param {(index: number, amount: number, weapon: string) => void} [o.send] another player's boss: hits on part `index`
 *   are handed to its host, and the state comes from there (apply)
 * @param {(event: 'part'|'stage'|'blocked') => void} [o.on]
 */
export function createPhases(au, model, { reborn = false, send = null, on = () => {} } = {}) {
    const b = au.boss, kind = b.kind;
    let plan, stages, at, units = [], openFor = 0, t = 0, grounded = false;
    const lost = new Set(), gained = new Set();
    let applied = false; // others: the first state from the host only catches up, without banners
    let brokenHere = 0; // parts broken so far in the current stage

    /** Cut the HP into stages: { def, floor, hp, nodes }. */
    function layout() {
        plan = reborn ? REBORN_PLAN : PLANS[kind] ?? [{ share: 1 }];
        let left = plan.reduce((s, d) => s + d.share, 0), k = 0;
        stages = plan.map(def => {
            left -= def.share;
            const nodes = !def.parts ? [] : def.embers ? buildEmbers(model, b.def.shot) : (model.parts ?? []).slice(k, k += def.parts);
            return { def, floor: Math.max(0, left * au.maxHp), hp: def.share * au.maxHp, nodes };
        });
        stages.at(-1).floor = 0;
        at = -1;
    }
    const stage = () => stages[at];

    function makeUnit(node, i, hp) {
        const { def } = stage(), box = nodeBox(node);
        node.matrixWorld.decompose(_p, _q, _s);
        const size = box.getSize(new THREE.Vector3()).multiply(_s.set(Math.abs(_s.x), Math.abs(_s.y), Math.abs(_s.z)));
        for (const ax of ['x', 'y', 'z']) size[ax] = Math.max(size[ax], (def.half ?? PART.minHalf) * 2);
        node.traverse(o => { if (o.isMesh) o.userData.noHit = true; }); // the part's own box takes its hits, not the body
        const group = new THREE.Group(), each = stage().hp / def.parts;
        group.add(new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), hitMat ??= new THREE.MeshBasicMaterial({ visible: false })));
        const ring = halo(b.def.color, Math.max(16, Math.min(46, size.length() * 0.8)));
        group.add(ring);
        const u = {
            id: `${au.id}-part${i}`, type: 'bosspart', isBossPart: true, group, hp, maxHp: each, collisionRadius: size.length() / 2, xpValue: 0,
            isHostile: true, baseId: null, shootCooldown: 0, userData: { baseId: null }, noBlip: true,
            label: def.labels === false ? null : createUnitLabel(def.name, 99, hp, each),
            node, centre: box.getCenter(new THREE.Vector3()), ring, index: i, broken: false, up: size.y / 2 + 7,
            cheatDeath: () => true, // broken off in step(), not shot down like an aircraft
            get noLock() { return !isOpen(u); },
            absorb: amount => (isOpen(u) ? amount : (on('blocked'), 0)),
        };
        if (send) u.proxy = { damage: (amount, weapon) => send(i, amount, weapon) };
        scene.add(group);
        airUnits.push(u);
        follow(u);
        return u;
    }
    const live = () => units.filter(u => !u.broken);
    const isOpen = u => !u.broken && u.hp > 0 && (!stage().def.order || live()[0] === u);
    const guarded = () => !!stage().def.parts;

    function follow(u) {
        u.node.updateWorldMatrix(true, false);
        u.node.matrixWorld.decompose(_p, u.group.quaternion, _s);
        u.group.position.copy(u.centre).applyMatrix4(u.node.matrixWorld);
        u.group.updateMatrixWorld(true);
        if (u.label) u.label.sprite.position.copy(u.group.position).setY(u.group.position.y + u.up);
    }
    function removeUnit(u) {
        const i = airUnits.indexOf(u); if (i >= 0) airUnits.splice(i, 1);
        scene.remove(u.group);
        u.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); else if (o.isSprite) o.material.dispose(); });
        if (u.label) destroyLabel(u.label);
    }
    function breakPart(u, quiet) {
        u.broken = true; u.hp = 0; u.node.visible = false; brokenHere++;
        if (!quiet) { createExplosion(u.group.position, 2.2); on('part'); }
        removeUnit(u);
    }
    /** Enter stage `i`; `partHp(k)`: the HP its k-th part starts with (full by default, 0: already gone). */
    function enter(i, partHp = null) {
        at = i; units = []; brokenHere = 0;
        const { def, nodes, hp } = stage();
        if (!def.parts) { invalidateShape(au.group); return; }
        nodes.forEach((node, k) => {
            const v = partHp ? partHp(k) : hp / def.parts;
            if (v > 0.5) units.push(makeUnit(node, k, v));
            else { node.visible = false; node.traverse(o => { if (o.isMesh) o.userData.noHit = true; }); brokenHere++; }
        });
        invalidateShape(au.group);
    }
    function leave(quiet) {
        for (const u of live()) breakPart(u, true);
        const { def } = stage();
        for (const a of def.lose ?? []) lost.add(a);
        for (const a of def.gain ?? []) gained.add(a);
        if (def.grounds) grounded = true;
        if (!quiet && def.done) on('stage', def.done);
    }
    /** Into the stage the HP `hp` belongs to, the parts already paid for gone (a new boss, or one a new host carries on with). */
    function resume(hp) {
        let i = 0;
        for (enter(0, partsAt(0, hp)); i < stages.length - 1 && hp <= stages[i].floor + 0.5; enter(++i, partsAt(i, hp))) leave(true);
    }
    /** The HP of stage `i`'s parts when the boss has `hp` left: the first ones are gone first. */
    function partsAt(i, hp) {
        const s = stages[i], n = s.def.parts;
        if (!n) return null;
        const each = s.hp / n, left = Math.min(s.hp, hp - s.floor);
        return k => Math.max(0, Math.min(each, left - each * (n - 1 - k)));
    }
    layout();
    resume(au.hp);

    // The body: whole damage, some of it (a window), or none — and never past the end of its stage in one blow
    au.absorb = amount => {
        const s = stage();
        if (guarded()) { on('blocked'); return 0; }
        const k = s.def.window && openFor <= 0 ? s.def.window : 1;
        if (k < 1) on('blocked');
        return send ? amount : at === stages.length - 1 ? amount * k : Math.min(amount * k, au.hp - s.floor);
    };
    Object.defineProperty(au, 'noLock', { configurable: true, get: guarded });
    /** Fire on a guarded boss creeps to the first part that can be hurt. */
    au.takes = weapon => (weapon === 'napalm' && guarded() ? units.find(isOpen) ?? au : au);
    /**
     * A round that struck the guarded body on its way a → c: the open part it takes damage from instead, or null. Beside an
     * open part, that one; or one in the round's line behind the limb, tail or wing it struck: good aim is not lost on them.
     * Parts on its back (`turn`) are reached that way only by rounds that come from behind it.
     */
    au.partNear = (a, c, r) => {
        if (!guarded()) return null;
        _end.copy(c);
        _p.subVectors(c, a).normalize();
        const ry = au.group.rotation.y;
        if (!stage().def.turn || _p.x * Math.sin(ry) + _p.z * Math.cos(ry) > 0.3) _end.addScaledVector(_p, PART.through);
        return units.find(u => isOpen(u) && segmentHits(u.group, a, _end, r + PART.margin)) ?? null;
    };

    const api = {
        /** Before the units move (updateBossSystem): count the parts' damage, break what is down, go on to the next stage. */
        step(dt) {
            t += dt;
            if (send) return;
            openFor = b.attack ? PART.openAfter : Math.max(0, openFor - dt);
            if (!(au.hp > 0)) return;
            const s = stage();
            if (guarded()) {
                for (const u of live()) if (u.hp <= 0) breakPart(u, false);
                const hp = s.floor + live().reduce((sum, u) => sum + u.hp, 0);
                if (Math.abs(hp - au.hp) > 1e-6) { au.hp = hp; updateUnitLabel(au.label, hp); }
                if (!live().length) { leave(false); enter(at + 1); }
            } else if (at < stages.length - 1 && au.hp <= s.floor + 0.5) { au.hp = s.floor; leave(false); enter(at + 1); on('guard', stage().def.note); }
        },
        /** After the model has moved: the hit boxes and the glow follow. */
        follow() {
            for (const o of model.group.children) if (o.userData.embers) o.rotation.y = t * 0.022;
            for (const u of live()) {
                follow(u);
                const open = isOpen(u);
                u.ring.visible = open;
                u.ring.material.opacity = 0.3 + 0.25 * Math.abs(Math.sin(t * 0.07));
                u.ring.scale.setScalar(u.ring.userData.size * (1 + 0.06 * Math.sin(t * 0.14)));
            }
            b.open = stage().def.window ? (openFor > 0 ? 1 : 0) : 1; // for the model: 1 = the body can be hurt fully
            model.setOpen?.(b.open);
        },
        /** For the HUD. */
        note() {
            const { def } = stage();
            if (def.parts) return def.parts > 1 ? tr`${def.note} (${live().length} left)` : def.note;
            return def.window ? (openFor > 0 ? def.open : def.note) : '';
        },
        /** Where the stages meet, as shares of the full HP. */
        marks: () => stages.slice(0, -1).map(s => s.floor / au.maxHp),
        get guarded() { return guarded(); },
        get parts() { return live(); },
        get index() { return at; },
        get stage() { return at; },
        get broken() { return brokenHere; },
        /** Parts of the model's stage 0 that are gone (all of them once it is over). */
        lostOf(i) { return at > i ? stages[i].def.parts ?? 0 : at === i ? brokenHere : 0; },
        get turn() { return stage().def.turn ?? 1; },
        get grounded() { return grounded; },
        /** The attacks it has left. */
        attacks: list => [...list.filter(a => !lost.has(a)), ...[...gained].filter(a => !list.includes(a))],
        /** The phoenix rises: its second life begins (au.hp is already the rebirth HP). */
        rebirth() { for (const u of live()) removeUnit(u); reborn = true; layout(); resume(au.hp); },
        /** Host → others: the stage, its parts' HP, and whether the window is open. */
        snapshot: () => ({ r: reborn ? 1 : 0, i: at, h: stage().nodes.map((_, k) => { const u = units.find(x => x.index === k); return u && !u.broken ? Math.ceil(u.hp) : 0; }), o: openFor > 0 ? 1 : 0 }),
        /** Others: take the host's state (from the network: checked). */
        apply(s) {
            if (!s || !Number.isInteger(s.i) || !Array.isArray(s.h)) return;
            if (s.r && !reborn) { for (const u of live()) removeUnit(u); reborn = true; layout(); enter(0); applied = true; }
            if (s.i >= stages.length) return;
            while (at < s.i) { leave(!applied); enter(at + 1); }
            openFor = s.o ? 1 : 0;
            for (const u of live()) {
                const hp = +s.h[u.index] || 0;
                if (hp <= 0) breakPart(u, !applied);
                else if (hp !== u.hp) { u.hp = Math.min(hp, u.maxHp); if (u.label) updateUnitLabel(u.label, u.hp); }
            }
            applied = true;
        },
        /** Host: another player's hit named part `i` (null: an older page that names none — the first part that is open takes it). */
        partFor: i => (guarded() ? units.find(u => (i === null ? isOpen(u) : u.index === i && !u.broken)) ?? null : null),
        /** The boss is gone: so are its parts. */
        clear() { for (const u of live()) { u.broken = true; removeUnit(u); } },
        /** Tests: straight to the last stage. */
        _debugFinish() { while (at < stages.length - 1) { leave(true); enter(at + 1); } if (au.hp > stage().hp) au.hp = Math.round(stage().hp); },
    };
    api.follow();
    return api;
}
