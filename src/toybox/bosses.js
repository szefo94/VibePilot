/**
 * The Toybox bosses. Each has one thing to find out: when, or from where, it can be hurt.
 *
 *   jack    Jack-in-the-Box: the lid shuts out every shot; open, he sways on his spring and throws fans of balls
 *   digger  a toy excavator on the castle's road: its shovel side is armour, its engine at the back is not, nor is the cab from above
 *   queen   the wasp queen: circles over the playground, dives at the plane and calls small wasps
 *   vacuum  a robot vacuum gone rogue: the batteries standing on its back keep its shield up. Shoot all three, then the robot
 *
 *   spawnBoss(map)   → { unit, name, aim(), note(), status() }: status() is what ui/bossHud.js shows (entities/bosses.js bossStatus)
 * Below half its HP a boss is angry: faster, and with more shots.
 */
import { playBossRoar, playSiren } from '../audio.js';
import { sparkle } from '../effects/particles.js';
import { shapeOf } from '../combat/hitShapes.js';
import { profile } from '../core/meshkit.js';
import { plane } from '../player/plane.js';
import { state } from '../state.js';
import { aimPoint, along, ball, box, cyl, headingToPlayer, makeUnit, model, p, sees, shoot, spawnWasp, turnTo, wasp } from './toys.js';

const _from = new THREE.Vector3(), _v = new THREE.Vector3();
const STEEL = [0.75, 0.85, 1];
let clinkAt = -Infinity;
/** The shot rang off the armour: say so where the player looks. */
function clink(at) {
    if (performance.now() - clinkAt < 160) return;
    clinkAt = performance.now();
    sparkle(at, STEEL, 5);
}
const angry = au => au.hp < au.maxHp / 2;

function jack(at) {
    const [x, y, z] = at, group = new THREE.Group(), S = 104, COIL = 120; // the crate's side; the spring's length as modelled
    group.position.set(x, y, z);
    const crate = model('jack.box', () => {
        const out = [p(box(S, S, S), 0x3b5fb8, 0, S / 2)];
        for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(p(box(9, S + 3, 9), 0xf0b92e, a * S / 2, S / 2, b * S / 2));
        for (const h of [4, S - 3]) for (const s of [-1, 1]) out.push(p(box(S, 8, 6), 0xf0b92e, 0, h, s * S / 2), p(box(6, 8, S), 0xf0b92e, s * S / 2, h, 0));
        for (let i = 0; i < 4; i++) { const c = [0xd8413a, 0x4ea45a, 0xd8413a, 0x4ea45a][i], a = i * Math.PI / 2; out.push(p(cyl(26, 26, 3, 5), c, Math.sin(a) * (S / 2 + 1), S / 2, Math.cos(a) * (S / 2 + 1), { rx: Math.PI / 2, ry: a, order: 'YXZ' })); }
        out.push(p(cyl(3, 3, 18, 8), 0xc9d2d8, S / 2 + 9, S / 2, 0, { rz: Math.PI / 2 }), p(box(4, 26, 5), 0xc9d2d8, S / 2 + 18, S / 2 + 10, 0), p(ball(6), 0xd8413a, S / 2 + 22, S / 2 + 24, 0));
        return out;
    });
    const lid = new THREE.Group(), lidMesh = model('jack.lid', () => [p(box(S + 4, 8, S + 4), 0xd8413a, 0, 4, S / 2), p(box(S - 20, 3, S - 20), 0xf0b92e, 0, 9, S / 2)]);
    lid.add(lidMesh); lid.position.set(0, S, -S / 2);
    const head = new THREE.Group();
    head.add(model('jack.head', () => {
        const out = [p(cyl(10, 26, 26, 12), 0x4ea45a, 0, -26), p(ball(27, 18), 0xf6d3ae), p(ball(7), 0xe2322b, 0, -1, 27), p(ball(25, 16), 0xd8413a, 0, 9, -5)];
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; out.push(p(ball(7, 8), i % 2 ? 0xf0b92e : 0xd8413a, Math.cos(a) * 26, -22, Math.sin(a) * 26)); }
        for (const s of [-1, 1]) out.push(p(ball(6.5), 0xffffff, s * 10, 7, 21), p(ball(3.2, 8), 0x14202c, s * 9.4, 6.4, 27), p(box(11, 2.6, 3), 0x5b2a1a, s * 10, 15.5, 23, { rz: -s * 0.35 }), p(new THREE.ConeGeometry(11, 46, 8), s > 0 ? 0x4ea45a : 0x3b5fb8, s * 22, 33, -3, { rz: -s * 0.65 }), p(ball(6), 0xf0b92e, s * 36, 52, -3), p(ball(6), 0xe88a7a, s * 15, -5, 19, { sz: 0.5 }));
        for (let i = 0; i < 7; i++) { const a = Math.PI * (0.18 + 0.64 * i / 6); out.push(p(ball(3, 6), 0xffffff, Math.cos(a) * 14, -4 - Math.sin(a) * 9, 23)); }
        return out;
    }));
    const spring = model('jack.spring', () => { const pts = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2 * 6; pts.push(new THREE.Vector3(Math.cos(a) * 15, i / 90 * COIL, Math.sin(a) * 15)); } return [p(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 110, 2.6, 5), 0xc9d2d8)]; });
    spring.userData.noHit = true;
    group.add(crate, lid, spring, head);
    let open = 1, isOpen = false, clock = 110, wait = 60, t = 0;
    const pose = () => {
        const k = open * open * (3 - 2 * open), tall = 34 + 128 * k;
        lid.rotation.x = -2.1 * k;
        head.position.set(Math.sin(t * 0.045) * 34 * k, S - 62 + tall + Math.sin(t * 0.13) * 6 * k, Math.cos(t * 0.037) * 26 * k);
        head.visible = spring.visible = open > 0.02;
        spring.position.set(0, 26, 0); spring.scale.set(1, Math.max(1, head.position.y - 50) / COIL, 1);
        spring.quaternion.setFromUnitVectors(_v.set(0, 1, 0), _from.set(head.position.x, head.position.y - 26, head.position.z).normalize());
    };
    pose(); shapeOf(group); // measured standing up: the hit shape's reach covers the head too (combat/hitShapes.js)
    open = 0; pose();
    const unit = makeUnit({ group, name: 'Jack-in-the-Box', hp: 950, color: '#ff5a4a', xp: 400, boss: true, radius: 90,
        resist: amount => { if (isOpen) return amount; clink(_v.set(x, y + S * 0.7, z)); return 0; },
        think(au, dt) {
            t += dt; const mad = angry(au);
            if ((clock -= dt) <= 0) { isOpen = !isOpen; clock = isOpen ? (mad ? 480 : 540) : (mad ? 120 : 170); wait = 40; if (isOpen) playBossRoar(); }
            open = Math.max(0, Math.min(1, open + (isOpen ? 0.05 : -0.06) * dt)); pose();
            turnTo(group, headingToPlayer(group), 0.02 * dt);
            if (!isOpen || (wait -= dt) > 0) return;
            _from.set(0, 0, 30).applyQuaternion(group.quaternion).add(_v.copy(head.position).applyQuaternion(group.quaternion)).add(group.position);
            if (!sees(_from, 620)) { wait = 15; return; }
            const n = mad ? 7 : 5, at = aimPoint(_from, 0.8, 0.6);
            for (let i = 0; i < n; i++) shoot(_from, at, { speed: 0.8, damage: 9, spread: 0.015, turn: (i - (n - 1) / 2) * 0.13 });
            wait = mad ? 75 : 105;
        } });
    return { unit, aim: () => _v.set(x, y + (isOpen ? 170 : 60), z), note: () => (isOpen ? 'OPEN — FIRE!' : 'Lid shut: wait for him') };
}

function digger(path) {
    const group = new THREE.Group(), YEL = 0xf2b01e, DARK = 0x2d3035;
    group.add(model('digger.body', () => {
        const out = [p(box(56, 12, 78), DARK, 0, 24), p(box(62, 34, 66), YEL, 0, 48, -4), p(box(30, 40, 36), YEL, -14, 84, 8), p(box(26, 26, 38), 0xbfe3f2, -14, 88, 9), p(box(34, 5, 42), DARK, -14, 106, 8), p(box(50, 26, 20), 0xb5262a, 0, 50, -44), p(cyl(4, 4, 26, 8), DARK, 20, 78, -26)];
        for (let i = 0; i < 5; i++) out.push(p(box(40, 3, 2), 0xffd9b0, 0, 41 + i * 5, -54.5)); // the engine's grille: its weak spot
        for (const s of [-1, 1]) { out.push(p(box(18, 26, 96), DARK, s * 36, 14)); for (let i = 0; i < 4; i++) out.push(p(cyl(9, 9, 20, 12), 0x8fa0ad, s * 36, 14, -33 + i * 22, { rz: Math.PI / 2 })); for (let i = 0; i < 9; i++) out.push(p(box(19, 3, 5), 0x494d54, s * 36, 28, -42 + i * 10.5)); }
        return out;
    }));
    const boom = new THREE.Group(), stick = new THREE.Group();
    boom.position.set(14, 62, 26); boom.add(model('digger.boom', () => [p(box(12, 14, 76), 0xf2b01e, 0, 0, 36), p(cyl(4, 4, 44, 8), 0xc9d2d8, 0, 12, 26, { rx: Math.PI / 2 - 0.1 })]));
    stick.position.set(0, 0, 72); stick.add(model('digger.stick', () => [p(box(10, 58, 11), YEL, 0, -24, 0), p(profile([[-16, 0], [16, 0], [12, -26], [-10, -26]], 40), 0x8fa0ad, 0, -48, 6, { ry: Math.PI / 2 }), ...[-14, 0, 14].map(x => p(box(5, 12, 4), 0xf1ead9, x, -72, 14))]));
    boom.add(stick); group.add(boom);
    boom.rotation.x = -0.75; shapeOf(group);
    let s = 0, t = 0, wait = 120, dig = 0;
    group.rotation.y = along(path, s, group.position);
    const unit = makeUnit({ group, name: 'Toy digger', hp: 700, color: '#ffb01e', xp: 400, boss: true, radius: 80,
        resist: amount => {
            _v.subVectors(plane.position, group.position); _v.y -= 50;
            const flat = Math.hypot(_v.x, _v.z), ahead = (_v.x * Math.sin(group.rotation.y) + _v.z * Math.cos(group.rotation.y)) / Math.max(1, flat);
            if (ahead < -0.3 || _v.y > flat * 0.8) return amount * 1.15; // from behind, or steeply from above
            if (ahead < 0.35) return amount * 0.6;                       // its flank
            clink(_v.copy(group.position).setY(group.position.y + 60));
            return amount * 0.2;
        },
        think(au, dt) {
            t += dt; const mad = angry(au);
            s += (mad ? 0.32 : 0.22) * dt;
            turnTo(group, along(path, s, group.position), 0.03 * dt);
            dig = Math.max(0, dig - 0.02 * dt);
            boom.rotation.x = -0.35 - 0.25 * Math.sin(t * 0.02) - 0.7 * Math.sin(dig * Math.PI); stick.rotation.x = 0.35 * Math.sin(t * 0.026) + 1.1 * Math.sin(dig * Math.PI);
            if ((wait -= dt) > 0) return;
            _from.set(14, 122, 74).applyQuaternion(group.quaternion).add(group.position);
            if (!sees(_from, 560)) { wait = 15; return; }
            dig = 1; // it throws a shovel of sand: a loose cone, thicker when angry
            const at = aimPoint(_from, 0.75, 0.7);
            for (let i = mad ? 9 : 6; i > 0; i--) shoot(_from, at, { speed: 0.65 + Math.random() * 0.25, damage: 8, spread: 0.16 });
            wait = mad ? 95 : 135;
        } });
    return { unit, aim: () => _v.set(0, 50, -50).applyQuaternion(group.quaternion).add(group.position), note: () => 'Armoured in front: hit the engine at the back' };
}

function queen(at) {
    const { root, flap } = wasp({ body: 0xf08a1d, stripe: 0x3a1430 }), group = new THREE.Group(), home = new THREE.Vector3(...at);
    root.scale.setScalar(2.7);
    root.add(model('queen.crown', () => [p(cyl(5, 4.4, 2.4, 10), 0xffd23a, 0, 8.4, 16), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return p(new THREE.ConeGeometry(1.4, 5, 5), 0xffd23a, Math.cos(a) * 4.2, 11.6, 16 + Math.sin(a) * 4.2); }), p(ball(1.4, 6), 0xd8413a, 0, 9, 20.6)]));
    group.add(root); group.position.copy(home).add(_v.set(190, 0, 0)); shapeOf(group);
    let t = 0, a = Math.PI / 2, wait = 120, dive = 0, brood = 420, diveIn = 380, prev = new THREE.Vector3();
    const young = [], to = new THREE.Vector3(), target = new THREE.Vector3();
    const unit = makeUnit({ group, name: 'Wasp queen', hp: 1200, color: '#ff8a1e', xp: 400, boss: true, radius: 80,
        think(au, dt) {
            t += dt; flap(t * 0.7); const mad = angry(au);
            a += (mad ? 0.0062 : 0.0045) * dt;
            to.set(Math.sin(a) * 190, Math.sin(t * 0.013) * 38, Math.cos(a) * 190).add(home);
            if ((diveIn -= dt) <= 0 && !state._playerDown) { dive = 110; diveIn = mad ? 330 : 470; target.copy(aimPoint(group.position, 1.1, 0.5)); target.y = Math.max(target.y, home.y - 110); playBossRoar(); }
            if (dive > 0) { dive -= dt; if (target.distanceTo(home) < 330) to.copy(target); }
            const gap = group.position.distanceTo(plane.position);
            if (gap < 130) { dive = 0; to.copy(group.position).addScaledVector(_v.subVectors(group.position, plane.position), 1); } // she swerves: what kills is a plane flown into her
            prev.copy(group.position);
            _v.subVectors(to, prev); const d = _v.length(), step = Math.min(d, (dive > 0 ? 1.1 : 0.9) * dt); if (d > 0.01) _v.multiplyScalar(step / d);
            group.position.add(_v);
            const facing = dive > 0 || wait < 50 ? headingToPlayer(group) : Math.atan2(_v.x, _v.z);
            turnTo(group, facing, 0.04 * dt);
            if ((brood -= dt) <= 0) {
                brood = mad ? 480 : 660;
                for (let i = young.length - 1; i >= 0; i--) if (young[i].hp <= 0) young.splice(i, 1);
                for (let i = 0; i < 2 && young.length < 4; i++) young.push(spawnWasp([group.position.x + (i ? 40 : -40), group.position.y - 20, group.position.z], i, { hp: 20, name: 'Young wasp' }));
            }
            if ((wait -= dt) > 0) return;
            _from.set(0, -10, 66).applyQuaternion(group.quaternion).add(group.position);
            if (!sees(_from, 560)) { wait = 15; return; }
            const n = mad ? 5 : 3, aim = aimPoint(_from, 0.95, 0.75);
            for (let i = 0; i < n; i++) shoot(_from, aim, { speed: 0.95, damage: 9, spread: 0.02, turn: (i - (n - 1) / 2) * 0.09 });
            wait = mad ? 80 : 115;
        } });
    return { unit, aim: () => _v.copy(group.position), note: () => (dive > 0 ? 'DIVING — BREAK!' : 'Follow her round and lead your shots') };
}

function vacuum(path) {
    const group = new THREE.Group(), R = 58, WHITE = 0xeef0f5, DARK = 0x2b2d38, CELLS = 3, CELL_HP = 130, CORE_HP = 340, SIZE = 1.25;
    group.scale.setScalar(SIZE);
    group.add(model('vacuum.body', () => {
        const out = [p(cyl(R, R, 18, 30), WHITE, 0, 17), p(cyl(R - 5, R, 6, 30), WHITE, 0, 29), p(cyl(R - 2, R - 8, 8, 30), DARK, 0, 5), p(new THREE.CylinderGeometry(R + 3, R + 3, 14, 20, 1, false, -1.2, 2.4), DARK, 0, 17), p(cyl(R - 9, R - 9, 1.6, 28), 0xd5d9e4, 0, 32.6)];
        for (const s of [-1, 1]) { // side brushes, and eyes that mean it
            for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; out.push(p(box(2, 1.6, 26), 0xffb648, s * 40 + Math.sin(a) * 13, 2.4, 40 + Math.cos(a) * 13, { ry: a })); }
            out.push(p(box(15, 6, 3), 0xff3d3d, s * 17, 20, 59, { rz: -s * 0.32, ry: s * 0.27 }), p(cyl(3, 3, 2, 10), DARK, s * 9, 33.6, 40));
        }
        return out;
    }));
    const ring = model('vacuum.ring', () => [p(new THREE.TorusGeometry(R - 8, 2.4, 6, 40), 0x1c1e28, 0, 33, 0, { rx: Math.PI / 2 })]);
    ring.userData.noHit = true;
    const table = new THREE.Group(), hatch = new THREE.Group(); // what turns on its back: the battery sockets, the lidar, and under its lid the core
    table.position.y = 32; table.add(model('vacuum.table', () => [p(cyl(40, 42, 4, 24), DARK, 0, 2), ...Array.from({ length: CELLS }, (_, i) => { const a = i / CELLS * Math.PI * 2; return p(cyl(14, 14, 4, 14), 0x8e96a3, Math.sin(a) * 27, 5, Math.cos(a) * 27); })]));
    const core = model('vacuum.core', () => [p(ball(13, 14), 0xff4a3d, 0, 8), p(cyl(15, 15, 3, 18), 0xffb648, 0, 5)]);
    core.material.emissive.set(0xff2a1a);
    hatch.add(model('vacuum.lidar', () => [p(cyl(15, 17, 12, 20), WHITE, 0, 12), p(cyl(12.5, 12.5, 3, 18), 0xff3d3d, 0, 19)]));
    table.add(core, hatch); group.add(table);
    group.rotation.y = along(path, 0, group.position); shapeOf(group);
    let s = 0, t = 0, wait = 110, spin = 520, spinning = 0, turn = 0;
    const cells = Array.from({ length: CELLS }, (_, i) => {
        const cell = new THREE.Group();
        cell.add(model('vacuum.cell', () => [p(cyl(11, 11, 34, 16), 0x35c26a, 0, 17), p(cyl(11.2, 11.2, 12, 16), 0x23252e, 0, 6), p(cyl(11, 11, 3, 16), 0xe8b45a, 0, 35), p(cyl(4.5, 4.5, 5, 10), 0xe8b45a, 0, 39), p(box(9, 2.6, 1), 0xffffff, 0, 24, 11), p(box(2.6, 9, 1), 0xffffff, 0, 24, 11)]));
        cell.scale.setScalar(SIZE); cell.children[0].material.emissive.set(0x0e5a2a);
        return { cell, at: i / CELLS * Math.PI * 2, unit: makeUnit({ group: cell, name: 'Battery', hp: CELL_HP, color: '#5dff7a', labelY: 54, radius: 22, think() {} }) };
    });
    const left = () => cells.filter(c => c.unit.hp > 0).length;
    const seat = () => {
        group.updateMatrixWorld(true);
        for (const c of cells) if (c.unit.hp > 0) { c.cell.position.set(Math.sin(c.at) * 27, 6, Math.cos(c.at) * 27).applyMatrix4(table.matrixWorld); c.cell.rotation.y = group.rotation.y + table.rotation.y + c.at; }
    };
    seat();
    const unit = makeUnit({ group, name: 'Robot vacuum', hp: CORE_HP, color: '#ff5a5a', xp: 400, boss: true, radius: 80,
        resist: amount => { if (!left()) return amount; clink(_v.copy(group.position).setY(group.position.y + 44)); return 0; },
        think(au, dt) {
            t += dt; const n = left(), mad = CELLS - n; // it gets worse with every battery it loses
            s += (spinning > 0 ? 0 : 0.22 + 0.05 * mad) * dt;
            const way = along(path, s, group.position);
            if (spinning > 0) group.rotation.y += 0.16 * dt; else turnTo(group, way, 0.05 * dt);
            turn += (n ? 0.012 : 0.05) * dt; table.rotation.y = turn;
            hatch.position.y = Math.min(26, hatch.position.y + (n ? 0 : 0.5) * dt); hatch.rotation.z = hatch.position.y * 0.03;
            ring.material.emissive.set(n ? 0x2f8cff : 0xff2a2a).multiplyScalar(0.7 + 0.3 * Math.sin(t * (n ? 0.06 : 0.25)));
            seat();
            // Every few seconds it stops, spins up and throws what it has swept up all the way round
            if (spinning > 0) {
                if ((spinning -= dt) > 0) return;
                _from.set(group.position.x, group.position.y + 60, group.position.z);
                const at = aimPoint(_from, 0.7, 0.3), shots = 12 + 2 * mad;
                if (!state._playerDown) for (let i = 0; i < shots; i++) shoot(_from, at, { speed: 0.7, damage: 8, spread: 0.01, turn: (i + 0.5) / shots * Math.PI * 2 });
                spin = 430 - 50 * mad; wait = 70;
                return;
            }
            if ((spin -= dt) <= 0) { spinning = 70; playBossRoar(); return; }
            if ((wait -= dt) > 0) return;
            _from.set(0, 58, 78).applyQuaternion(group.quaternion).add(group.position);
            if (!sees(_from, 560)) { wait = 15; return; }
            const at = aimPoint(_from, 0.85, 0.7);
            for (let i = -1; i <= 1; i++) shoot(_from, at, { speed: 0.85, damage: 8, spread: 0.02, turn: i * 0.1 });
            wait = 105 - 10 * mad;
        } });
    const aim = () => {
        let best = null, bestSq = Infinity;
        for (const c of cells) { const d = c.cell.position.distanceToSquared(plane.position); if (c.unit.hp > 0 && d < bestSq) { bestSq = d; best = c.cell; } }
        return best ? _v.copy(best.position).setY(best.position.y + 25) : _v.copy(group.position).setY(group.position.y + 50);
    };
    return { unit, aim, maxHp: CORE_HP + CELLS * CELL_HP, hp: () => unit.hp + cells.reduce((sum, c) => sum + Math.max(0, c.unit.hp), 0), angry: () => !left(),
        note: () => (spinning > 0 ? 'SPINNING UP — KEEP AWAY!' : left() ? `Shielded: shoot the batteries on its back (${left()} left)` : 'SHIELD DOWN — FIRE!') };
}

const ABOUT = {
    jack: { name: 'JACK-IN-THE-BOX', title: 'he only hurts while the lid is up', make: b => jack(b.at) },
    digger: { name: 'TOY DIGGER', title: 'armoured in front', make: b => digger(b.path) },
    queen: { name: 'WASP QUEEN', title: 'and her brood', make: b => queen(b.at) },
    vacuum: { name: 'ROBOT VACUUM', title: 'shielded by its batteries', make: b => vacuum(b.path) },
};
export function spawnBoss({ boss }) {
    const { name, title, make } = ABOUT[boss.kind], made = make(boss), { unit } = made;
    playSiren();
    return { ...made, name, status: () => (unit.hp > 0 ? { kind: boss.kind, name, title, color: unit.blip.color, hp: Math.max(0, made.hp?.() ?? unit.hp), maxHp: made.maxHp ?? unit.maxHp, enraged: made.angry?.() ?? angry(unit), phase: 'fight', position: unit.group.position } : null) };
}
