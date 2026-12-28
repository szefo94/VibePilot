/**
 * What the Steam Deck's own controller says, read from its raw reports. PURE — no DOM, no Node.
 *   parseReport(bytes)       a report (a DataView of 64 bytes) → the state below, or null when it is another kind of report
 *   rumbleReport(low, high)  the 64 bytes of the feature report that shakes the Deck; strengths 0…1
 *   DECK                     { vendorId, productId } of the built-in controller. (Steam's virtual pad is 28de:11ff)
 *
 * State: { packet, buttons: { a: true, … }, sticks, pads, triggers, gyro, accel }
 *   sticks, pads   { left: { x, y }, right: … } −1…1, x right and y up; a pad also has `touch` and `press` 0…1
 *   triggers       { left, right } 0…1
 *   gyro           degrees a second; accel in g. Axes as the Deck is held: x to the right, y out of the screen, z towards the player
 *
 * Layout and scales: SDL 3, src/joystick/hidapi/SDL_hidapi_steamdeck.c and steam/controller_structs.h (zlib licence).
 */
export const DECK = Object.freeze({ vendorId: 0x28de, productId: 0x1205 });

const VERSION = 1, DECK_STATE = 9, RUMBLE = 0xeb, REPORT_BYTES = 64;
/** Bits of the first and the second button word. */
const LOW = Object.freeze({
    r2: 0x1, l2: 0x2, r1: 0x4, l1: 0x8, y: 0x10, b: 0x20, x: 0x40, a: 0x80, up: 0x100, right: 0x200, left: 0x400, down: 0x800,
    view: 0x1000, steam: 0x2000, menu: 0x4000, l5: 0x8000, r5: 0x10000, padLeft: 0x20000, padRight: 0x40000, l3: 0x400000, r3: 0x4000000,
});
const HIGH = Object.freeze({ l4: 0x200, r4: 0x400, quick: 0x40000 });

export function parseReport(view) {
    if (view.byteLength < 60 || view.getUint16(0, true) !== VERSION || view.getUint8(2) !== DECK_STATE) return null;
    const short = at => view.getInt16(at, true) / 32768, ushort = at => view.getUint16(at, true) / 32767;
    const low = view.getUint32(8, true), high = view.getUint32(12, true), buttons = {};
    for (const [name, bit] of Object.entries(LOW)) buttons[name] = (low & bit) !== 0;
    for (const [name, bit] of Object.entries(HIGH)) buttons[name] = (high & bit) !== 0;
    const pad = (at, pressure) => ({ x: short(at), y: short(at + 2), touch: view.getUint16(pressure, true) > 0, press: Math.min(1, ushort(pressure)) });
    return {
        packet: view.getUint32(4, true),
        buttons,
        sticks: { left: { x: short(48), y: short(50) }, right: { x: short(52), y: short(54) } },
        pads: { left: pad(16, 56), right: pad(20, 58) },
        triggers: { left: Math.min(1, ushort(44)), right: Math.min(1, ushort(46)) },
        accel: { x: short(24) * 2, y: short(28) * 2, z: -short(26) * 2 },
        gyro: { x: short(30) * 2000, y: short(34) * 2000, z: -short(32) * 2000 },
    };
}

export function rumbleReport(low, high) {
    const bytes = new Uint8Array(REPORT_BYTES), view = new DataView(bytes.buffer);
    const speed = v => Math.round(Math.max(0, Math.min(1, v)) * 0xffff);
    view.setUint8(0, RUMBLE); view.setUint8(1, 9); // the command and the length of what follows: type 0, intensity 0 (the system's)
    view.setUint16(5, speed(low), true); view.setUint16(7, speed(high), true);
    view.setInt8(9, 2); // the left motor's gain, in dB
    return bytes;
}
