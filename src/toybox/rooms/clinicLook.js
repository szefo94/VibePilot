/**
 * The plush clinic as it stands before anything moves: warm wooden nursery floor, checkered clinic play-rug, the red-cross
 * Clinic Tent in the north, the Pharmacy Shelf in the east, Baron Fever's cozy armchair in the west, giant vitamin bottle,
 * tissue box, mug of hot tea, wooden blocks, and painted toy roads for the three tower-defense corridors.
 *
 *   buildClinic   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, canvasTexture, cushion, cyl, groundShade, inside, sheet, speckle, stream, surface } from '../../world/roomKit.js';
import { BED, CLINIC, LAND, LANES, PHARMACY, PROPS } from './clinicMap.js';

const F = groundLevel, FAR = 2600;
const WOOD = 0xc59a6a, WOOD_DARK = 0x8a6440, WHITE = 0xf8f4ea, RED = 0xd8322a, BLUE = 0x4a88cc, MINT = 0x56c89a, GOLD = 0xf0be48, PINK = 0xf092a4, CREAM = 0xf0e4ce;

function floor(group) {
    // Cozy nursery hardwood floor outside, and painted toy-hospital rug inside!
    const boards = canvasTexture(512, 512, (c, w, h) => {
        const r = stream(11);
        c.fillStyle = '#cda678';
        c.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 64) {
            c.fillStyle = (y / 64) % 2 ? 'rgba(130,86,46,0.1)' : 'rgba(255,240,210,0.08)';
            c.fillRect(0, y, w, 62);
            c.fillStyle = 'rgba(92,58,28,0.28)';
            c.fillRect(0, y + 62, w, 2);
        }
        speckle(c, w, h, r, 4500, ['rgba(90,56,28,0.12)', 'rgba(255,246,225,0.16)'], 0.6, 2);
    }, [14, 14]);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(FAR * 2, FAR * 2), surface(boards, 0.9));
    base.rotation.x = -Math.PI / 2; base.position.set(0, F, 0); base.receiveShadow = true; base.userData.noHit = true;
    group.add(base);

    // Nursery play-mat with painted toy roads matching the 3 TD lanes + center square!
    const rug = canvasTexture(1024, 1024, (c, w, h) => {
        const r = stream(29);
        const mx = x => ((x + LAND.x) / (LAND.x * 2)) * w;
        const mz = z => ((z + LAND.z) / (LAND.z * 2)) * h;
        // Soft warm sage-mint clinic play rug with cozy woven tiles
        c.fillStyle = '#bdd0be';
        c.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
            if (((x + y) / 64) % 2 === 0) { c.fillStyle = 'rgba(255,250,238,0.16)'; c.fillRect(x, y, 64, 64); }
        }
        c.strokeStyle = '#4e8f76'; c.lineWidth = 30;
        c.strokeRect(18, 18, w - 36, h - 36);
        // Subtle fabric weave
        speckle(c, w, h, r, 9000, ['rgba(60,104,88,0.1)', 'rgba(255,250,238,0.16)'], 0.6, 2);

        // Painted toy roads for the 3 germ corridors!
        c.lineCap = 'round'; c.lineJoin = 'round';
        for (const lane of LANES) {
            c.strokeStyle = '#5e6876'; c.lineWidth = 46;
            c.beginPath(); lane.forEach(([x, z], i) => (i ? c.lineTo(mx(x), mz(z)) : c.moveTo(mx(x), mz(z)))); c.stroke();
            c.strokeStyle = '#f8f3e4'; c.lineWidth = 4; c.setLineDash([14, 12]);
            c.beginPath(); lane.forEach(([x, z], i) => (i ? c.lineTo(mx(x), mz(z)) : c.moveTo(mx(x), mz(z)))); c.stroke();
            c.setLineDash([]);
        }
        // Central hospital square circle
        c.fillStyle = '#b4c9d6';
        c.beginPath(); c.arc(mx(0), mz(20), 170, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#7ea0b6'; c.lineWidth = 9; c.stroke();
        // Clinic drop-off cross mat in the north
        c.fillStyle = '#f4eee0';
        c.beginPath(); c.arc(mx(CLINIC.x), mz(CLINIC.z), 84, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#d8322a'; c.lineWidth = 10; c.stroke();
        c.fillStyle = '#d8322a';
        c.fillRect(mx(CLINIC.x) - 12, mz(CLINIC.z) - 36, 24, 72);
        c.fillRect(mx(CLINIC.x) - 36, mz(CLINIC.z) - 12, 72, 24);
        // Pharmacy mat on the east
        c.fillStyle = '#c8e4d4';
        c.beginPath(); c.arc(mx(PHARMACY.x), mz(PHARMACY.z), 72, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#2f9264'; c.lineWidth = 8; c.stroke();
    }, [1, 1]);
    const rugMesh = new THREE.Mesh(new THREE.PlaneGeometry(LAND.x * 2, LAND.z * 2), surface(rug, 0.94));
    rugMesh.rotation.x = -Math.PI / 2; rugMesh.position.set(0, F + 0.5, 0); rugMesh.receiveShadow = true; rugMesh.userData.noHit = true;
    group.add(rugMesh);
}

function clinicTent(group, matt) {
    const t = inside(matt, CLINIC.x, 0, CLINIC.tentZ);
    const W = 54, H = 64, D = 84;
    // White-and-mint hospital play tent with bright red cross roof & entrance awning
    t(cushion(W * 2, 34, D, 3), WHITE, 0, 17, 0);
    t(cushion(W * 2 + 2, 12, D + 2, 2), MINT, 0, 7, 0);
    // Cozy warm dark doorway facing south (-z)
    t(cushion(34, 30, 4, 2), 0x425464, 0, 15, -D / 2 - 1);
    for (const s of [-1, 1]) {
        t(cushion(5, Math.hypot(W + 6, H * 0.56), D + 6, 1.8), s > 0 ? WHITE : CREAM, s * W * 0.52, 34 + H * 0.27, 0, { rz: s * Math.atan2(W, H * 0.56) });
        t(cushion(6, 10, D + 8, 1.4), RED, s * (W + 1), 35, 0);
        t(cyl(2.6, 2.8, 38, 10), WOOD_DARK, s * (W - 2), 19, -D / 2 - 3);
    }
    t(profile([[-W, 0], [W, 0], [0, H * 0.55]], 3), CREAM, 0, 34, -D / 2 + 2);
    t(profile([[-W, 0], [W, 0], [0, H * 0.55]], 3), CREAM, 0, 34, D / 2 - 2);
    t(cyl(2.6, 2.6, D + 14, 10), WOOD_DARK, 0, 34 + H * 0.55, 0, { rx: Math.PI / 2 });
    // Roof red cross sign
    t(cushion(44, 30, 5, 2), WHITE, 0, 34 + H * 0.55 + 16, 0);
    t(cushion(8, 20, 6.2, 0.6), RED, 0, 34 + H * 0.55 + 16, 0);
    t(cushion(20, 8, 6.2, 0.6), RED, 0, 34 + H * 0.55 + 16, 0);
    // Warm cozy clinic banner facing south (into the room)
    const sign = canvasTexture(512, 128, (c, w, h) => {
        c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#d8322a'; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16);
        c.fillStyle = '#d8322a'; c.fillRect(36, 28, 22, 72); c.fillRect(11, 53, 72, 22);
        c.fillStyle = '#2a3848'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('KLINIKA +', w / 2 + 34, h / 2 + 3);
    });
    group.add(sheet(84, 21, surface(sign, 0.8), CLINIC.x, 42, CLINIC.tentZ - D / 2 - 3.5, { rx: 0, ry: Math.PI }));
}

function pharmacyShelf(group, matt) {
    const t = inside(matt, PHARMACY.shelfX, 0, PHARMACY.z);
    // Tall wooden apothecary / toy pharmacy bookcase along the east edge
    t(cushion(44, 166, 246, 4), WOOD, 0, 83, 0);
    for (const y of [40, 86, 132]) t(cushion(46, 6, 240, 2), WOOD_DARK, -2, y, 0);
    // Colourful medicine jars & bandage boxes on the shelves
    for (let i = 0; i < 6; i++) {
        const z = -95 + i * 38;
        t(cyl(11, 11, 24, 14), [MINT, BLUE, GOLD, RED, PINK, 0x76c4e8][i], -14, 56, z);
        t(cyl(12, 12, 4, 14), WHITE, -14, 69, z);
        t(cushion(18, 20, 24, 2), i % 2 ? WHITE : CREAM, -14, 100, z);
        t(cushion(19, 4, 12, 0.5), RED, -14, 100, z);
    }
    const sign = canvasTexture(512, 112, (c, w, h) => {
        c.fillStyle = '#38a876'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
        c.fillStyle = '#ffffff'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('APTEKA +', w / 2, h / 2 + 2);
    });
    group.add(sheet(140, 30, surface(sign, 0.8), PHARMACY.shelfX - 24, 152, PHARMACY.z, { rx: 0, ry: -Math.PI / 2 }));
}

function props(matt) {
    // Baron Fever's armchair rug on the west side (flat cozy mat, not blocking Baron!)
    let t = inside(matt, BED.x, 0, BED.z);
    t(cyl(56, 58, 2.6, 28), 0x8ea8c8, 0, 1.3);
    t(new THREE.TorusGeometry(54, 2.4, 8, 28), GOLD, 0, 2.6, 0, { rx: Math.PI / 2 });

    // NW: Giant Vitamin C bottle
    t = inside(matt, PROPS.bottle.x, 0, PROPS.bottle.z);
    t(cyl(34, 35, 96, 22), 0xf4a030, 0, 48);
    t(cyl(35.5, 35.5, 42, 22), WHITE, 0, 48);
    t(cyl(25, 25, 22, 20), WHITE, 0, 107);
    t(cyl(36, 36, 10, 22), RED, 0, 48);

    // NE: Giant Tissue Box with fluttering paper tissues!
    t = inside(matt, PROPS.tissues.x, 0, PROPS.tissues.z);
    t(cushion(108, 62, 84, 6), 0x7cb8e4, 0, 31);
    t(cushion(62, 4, 24, 1.5), WHITE, 0, 62.5);
    t(profile([[-26, 0], [-14, 36], [4, 22], [18, 42], [26, 0]], 3), WHITE, 0, 62, 0, { rx: 0.12 });

    // SW: Giant Mug of Hot Raspberry Tea
    t = inside(matt, PROPS.mug.x, 0, PROPS.mug.z);
    t(cyl(42, 38, 82, 24), 0xf6efe0, 0, 41);
    t(cyl(37, 37, 4, 22), 0xd83a4a, 0, 77); // raspberry tea surface!
    t(new THREE.TorusGeometry(22, 5.5, 10, 20, Math.PI), 0xf6efe0, 40, 42, 0, { rz: -Math.PI / 2 });
    t(cyl(43, 43, 8, 24), MINT, 0, 18);

    // SE: Stack of oversized wooden alphabet blocks
    t = inside(matt, PROPS.blocks.x, 0, PROPS.blocks.z);
    t(cushion(50, 50, 50, 4), RED, -25, 25, -8, { ry: 0.12 });
    t(cushion(50, 50, 50, 4), BLUE, 28, 25, 10, { ry: -0.18 });
    t(cushion(46, 46, 46, 4), GOLD, 0, 72, 0, { ry: 0.25 });

    // Perimeter nursery walls & wainscoting well outside the play area
    const wall = (x, z, w, d) => {
        const u = inside(matt, x, 0, z);
        u(cushion(w, 260, d, 4), 0xf4ead8, 0, 130);
        u(cushion(w + 2, 52, d + 2, 2), 0xe2d4bc, 0, 26);
    };
    wall(0, LAND.z + 180, LAND.x * 2 + 440, 40);
    wall(0, -LAND.z - 180, LAND.x * 2 + 440, 40);
    wall(-LAND.x - 180, 0, 40, LAND.z * 2 + 440);
    wall(LAND.x + 180, 0, 40, LAND.z * 2 + 440);
    // Warm sunlit window frame on the north wall
    const win = inside(matt, -220, 120, LAND.z + 158);
    win(cushion(220, 160, 8, 2), 0xfff8e2, 0, 0);
    win(cushion(234, 12, 12, 2), WHITE, 0, 80);
    win(cushion(234, 12, 12, 2), WHITE, 0, -80);
    win(cushion(12, 166, 12, 2), WHITE, -110, 0);
    win(cushion(12, 166, 12, 2), WHITE, 110, 0);
    win(cushion(8, 160, 10, 1), WHITE, 0, 0);
    win(cushion(220, 8, 10, 1), WHITE, 0, 0);
    // Giant decorative wall thermometer on the west wall!
    const th = inside(matt, -LAND.x - 156, 130, 0, { ry: Math.PI / 2 });
    th(cushion(44, 210, 10, 6), WHITE, 0, 0);
    th(ball(22, 16), RED, 0, -76, 6, { sz: 0.5 });
    th(cyl(6, 6, 140, 12), RED, 0, 4, 6);
}

export function padPlate(kind, cost) {
    const tint = kind === 'tea' ? '#e86a3a' : kind === 'mint' ? '#2fb888' : '#d8a020';
    const map = canvasTexture(256, 256, (c, w) => {
        const m = w / 2, TAU = Math.PI * 2;
        c.fillStyle = '#fbf6ea'; c.beginPath(); c.arc(m, m, m - 4, 0, TAU); c.fill();
        c.lineWidth = 18; c.strokeStyle = tint; c.beginPath(); c.arc(m, m, m - 14, 0, TAU); c.stroke();
        c.fillStyle = c.strokeStyle = tint; c.lineCap = 'round';
        if (kind === 'tea') {
            c.beginPath(); c.arc(m, 96, 36, 0, Math.PI); c.fill();
            c.fillRect(m - 36, 74, 72, 24);
            c.lineWidth = 10; c.beginPath(); c.arc(m + 36, 94, 16, -Math.PI / 2, Math.PI / 2); c.stroke();
        } else if (kind === 'mint') {
            c.beginPath(); c.ellipse(m - 16, 92, 24, 13, -0.5, 0, TAU); c.fill();
            c.beginPath(); c.ellipse(m + 16, 92, 24, 13, 0.5, 0, TAU); c.fill();
        } else {
            c.beginPath(); c.arc(m, 88, 28, Math.PI, 0); c.lineTo(m + 36, 122); c.lineTo(m - 36, 122); c.closePath(); c.fill();
            c.beginPath(); c.arc(m, 126, 10, 0, TAU); c.fill();
        }
        c.fillStyle = '#2d241c'; c.textAlign = 'center'; c.font = '800 58px Georgia, serif';
        c.fillText(`${cost}`, m, 198);
    });
    const m = new THREE.Mesh(
        new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map, roughness: 0.78, transparent: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -4 })
    );
    m.userData.noHit = true; m.receiveShadow = true;
    return m;
}

export function buildClinic() {
    const group = new THREE.Group(), matt = [];
    floor(group);
    clinicTent(group, matt);
    pharmacyShelf(group, matt);
    props(matt);
    const m = new THREE.Mesh(groundShade(bake(matt), 30, 0.8), kitMaterial({ flatShading: false, metalness: 0.02, roughness: 0.84, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    m.userData.noHit = true;
    group.add(m);
    return { group, blades: null };
}
