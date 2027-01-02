/**
 * Where the buttons of the phone overlay (ui/touch.js) sit: one arrangement for each flight preset and one for each vehicle.
 * PURE: numbers only, so that tests/controls.mjs can check that nothing touches anything and all of it fits a phone.
 *
 * Every entry is [x, y, size]: the middle of a control in px at button size 1, counted from the bottom right corner of the
 * usable screen (inside the notch and the home indicator) to the left and up. The gun lies under the resting thumb, what is
 * used with it beside it, and the rest on an arc that the thumb reaches without moving the hand.
 *   shoot … nitro    the buttons, by their data-hold / data-tap name; one that is not named is not on screen
 *   stick            the right-hand stick, where there is one
 *   lever            [x, y, width, height]: the submarine's engine telegraph
 */
const flight = Object.freeze({ shoot: [50, 50, 96], boost: [150, 38, 72], brake: [228, 30, 58], missile: [137, 112, 60], bomb: [86, 150, 56], flare: [26, 146, 52], nitro: [202, 100, 54], napalm: [247, 134, 46] });

/** The farm machines: the horn under the thumb, their tool beside it. */
const farm = Object.freeze({ shoot: [48, 48, 92], missile: [146, 46, 80], flare: [110, 128, 60] });

export const TOUCH_LAYOUTS = Object.freeze({
    arcade: flight,
    tilt: flight,
    pro: Object.freeze({ stick: [75, 75, 150], shoot: [196, 40, 80], missile: [186, 116, 54], bomb: [134, 172, 50], flare: [70, 180, 48], nitro: [244, 100, 48], napalm: [240, 156, 46] }),
    hybrid: Object.freeze({ stick: [55, 55, 110], shoot: [156, 42, 80], missile: [138, 118, 56], bomb: [82, 148, 52], flare: [24, 146, 48], napalm: [198, 108, 48], nitro: [230, 50, 54] }),
    tank: Object.freeze({ shoot: [52, 52, 104], missile: [152, 40, 66], flare: [138, 114, 62], bomb: [80, 154, 56] }),
    ram: Object.freeze({ shoot: [52, 52, 104], missile: [152, 40, 66], flare: [138, 114, 62], bomb: [80, 154, 56] }),
    tankStick: Object.freeze({ stick: [66, 66, 132], shoot: [186, 44, 88], missile: [180, 124, 60], flare: [122, 160, 54], bomb: [60, 166, 54] }), // the tank with a stick for turret and mortar (settings.tankAim)
    tractor: farm,
    combine: farm,
    loader: farm,
    cyclops: farm,
    plough: farm,
    excavator: farm,
    firetruck: farm,
    ambulance: farm,
    ballista: Object.freeze({ ...farm, bomb: [44, 130, 54] }), // CAMERA: from above or from right behind
    crane: farm,
    squad: farm,
    bintruck: farm,
    roller: farm,
    wrecker: farm,
    train: Object.freeze({ shoot: [54, 54, 108], missile: [154, 42, 64] }),
    boat: Object.freeze({ shoot: [52, 52, 104], missile: [150, 84, 66] }),
    heli: Object.freeze({ stick: [66, 66, 132], shoot: [182, 40, 80], missile: [176, 118, 58], bomb: [122, 166, 64] }),
    hovercraft: Object.freeze({ stick: [62, 62, 120], shoot: [178, 46, 88], flare: [168, 132, 60] }),
    hovercraftHockey: Object.freeze({ stick: [62, 62, 120], shoot: [178, 46, 88], missile: [168, 128, 62], flare: [112, 160, 56], bomb: [44, 160, 48] }), // with the four buttons of a match (toybox/rooms/hockeyPlay.js)
    sub: Object.freeze({ lever: [28, 92, 56, 184], shoot: [112, 48, 96], bomb: [104, 136, 68], missile: [186, 96, 60] }),
});

/** An arrangement by name; a vehicle without one of its own gets the tank's: a gun and up to three more buttons. */
export const touchLayout = name => (Object.hasOwn(TOUCH_LAYOUTS, name) ? TOUCH_LAYOUTS[name] : TOUCH_LAYOUTS.tank);
/** How much room an arrangement takes from the corner → [width, height] at button size 1. */
export function clusterSize(layout) {
    let w = 0, h = 0;
    for (const [x, y, across, up = across] of Object.values(layout)) { w = Math.max(w, x + across / 2); h = Math.max(h, y + up / 2); }
    return [w, h];
}

/** The engine telegraph's notches, top to bottom: how far down the lever each one is (0 … 1), and what it asks for. */
export const NOTCHES = Object.freeze([[0, 1], [0.35, 0.5], [0.7, 0], [1, -1]].map(Object.freeze));
/** The notch nearest to a finger `at` of the way down the lever → its index in NOTCHES. */
export function notchAt(at) {
    let best = 0;
    for (let i = 1; i < NOTCHES.length; i++) if (Math.abs(NOTCHES[i][0] - at) < Math.abs(NOTCHES[best][0] - at)) best = i;
    return best;
}
