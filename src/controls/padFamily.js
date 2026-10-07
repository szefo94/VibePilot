/**
 * Which kind of controller a gamepad is, read from its Gamepad.id. PURE — no imports, no DOM; the browser's values
 * (the id, the user agent, the screen size) come in as arguments. The id is only compared here: it is never stored.
 *   padVendor(id) · padProduct(id)      the USB vendor / product as four lower-case hex digits, or null
 *   padFamily(id)                       'steam' | 'switch' | 'playstation' | 'xbox' | 'generic'
 *   isSingleJoyCon(id)                  one Joy-Con held sideways (not the "Joy-Con L+R" pair)
 *   isSteamDeck({ family, ua, screenW, screenH })   a Steam Input pad on a device that looks like a Steam Deck
 * Id forms (compared as case-insensitive ASCII):
 *   Chrome   "Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)" — XInput pads on Windows carry no vendor
 *   Firefox  "57e-2009-Pro Controller" (leading zeros dropped) — XInput pads on Windows read "xinput"
 *   Safari   "Xbox Wireless Controller Extended Gamepad" — a name only
 * A known vendor decides the family; an id with no vendor, or an unknown one, goes by its name, then to 'generic'
 * (flown with the default layout, shown with Xbox-style prompts). Nothing here throws.
 */

const VENDOR_RE = /vendor:?\s*([0-9a-f]{1,4})(?![0-9a-f])/i;
const PRODUCT_RE = /product:?\s*([0-9a-f]{1,4})(?![0-9a-f])/i;
const DASHED_RE = /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i; // vendor-product-Name

// Steam Input's virtual pad is listed first: its name says "Microsoft X-Box 360 pad"
const VENDORS = Object.freeze({ '28de': 'steam', '057e': 'switch', '054c': 'playstation', '045e': 'xbox' });

const hex4 = s => s.toLowerCase().padStart(4, '0');

/** The vendor of a Gamepad.id as four lower-case hex digits ("057e"), or null when the id names none. */
export function padVendor(id) {
    if (typeof id !== 'string') return null;
    const m = VENDOR_RE.exec(id) ?? DASHED_RE.exec(id);
    return m ? hex4(m[1]) : null;
}

/** The product of a Gamepad.id as four lower-case hex digits ("2009"), or null when the id names none. */
export function padProduct(id) {
    if (typeof id !== 'string') return null;
    const m = PRODUCT_RE.exec(id), d = m ? null : DASHED_RE.exec(id);
    return m ? hex4(m[1]) : d ? hex4(d[2]) : null;
}

/**
 * The controller family of a Gamepad.id. Tuning is kept per family, never per device.
 * @param {unknown} id Gamepad.id (anything that is not a string gives 'generic')
 * @returns {'steam' | 'switch' | 'playstation' | 'xbox' | 'generic'}
 */
export function padFamily(id) {
    if (typeof id !== 'string') return 'generic';
    const vendor = padVendor(id);
    if (vendor !== null && Object.hasOwn(VENDORS, vendor)) return VENDORS[vendor];
    const s = id.toLowerCase();
    if (s.includes('steam')) return 'steam';
    if (/pro controller|joy-con|nintendo|switch/.test(s)) return 'switch';
    if (/dualsense|dualshock|playstation/.test(s)) return 'playstation';
    if (/xbox|xinput|x-box/.test(s)) return 'xbox';
    if (s.includes('wireless controller')) return 'playstation'; // a DualShock 4's whole name; Xbox pads were caught above
    return 'generic';
}

/**
 * One Joy-Con on its own (flown sideways with the compact layout): product 2006 / 2007, or a name with (L) / (R).
 * Chrome's "Joy-Con L+R" pair (product 200e) is a full pad.
 */
export function isSingleJoyCon(id) {
    if (typeof id !== 'string') return false;
    const product = padProduct(id), s = id.toLowerCase();
    if (product === '200e' || /l\s*\+\s*r|l\/r/.test(s)) return false;
    if (padVendor(id) === '057e' && (product === '2006' || product === '2007')) return true;
    return /joy-con\s*\(?[lr]\)?(?![a-z0-9])/.test(s);
}

/**
 * A Steam Deck's built-in controls: a Steam Input pad, a Linux (not Android) user agent and the Deck's 1280 × 800
 * screen in either orientation. A guess — the manual prompt style overrides it.
 * @param {{ family?: string, ua?: string, screenW?: number, screenH?: number }} [env]
 */
export function isSteamDeck({ family, ua, screenW, screenH } = {}) {
    if (family !== 'steam' || typeof ua !== 'string') return false;
    const s = ua.toLowerCase();
    if (!s.includes('linux') || s.includes('android')) return false;
    return (screenW === 1280 && screenH === 800) || (screenW === 800 && screenH === 1280);
}
