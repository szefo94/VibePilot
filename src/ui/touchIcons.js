/** The pictures on the phone overlay's buttons (ui/touch.js), by the button's English label. Drawn in a 24 × 24 box. */
const ICONS = {
    GUN: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
    MSL: '<path d="M12 2c2.6 2.6 3 5 3 8v6H9v-6c0-3 .4-5.4 3-8zM9 13l-3 4v2h3M15 13l3 4v2h-3M12 19v3"/>',
    FLR: '<path d="M12 9V2M12 15v7M9 12H2M15 12h7M9.8 9.8 5 5M14.2 14.2 19 19M14.2 9.8 19 5M9.8 14.2 5 19"/>',
    BOMB: '<path d="M12 22c-3.5-2.5-5-5.5-5-9 0-2.5 2-5 5-5s5 2.5 5 5c0 3.5-1.5 6.5-5 9zM8 2l4 6 4-6M8 2h8"/>',
    NAP: '<path d="M12 22c-4 0-6.5-2.7-6.5-6.300C5.5 11 10 9.5 9.5 3c4 2 5 5 5 7.5 1-.5 1.5-1.5 1.7-2.5 1.5 2 2.3 4.5 2.3 7.200C18.5 19.3 16 22 12 22z"/>',
    BOOST: '<path d="m5 12 7-8 7 8M5 20l7-8 7 8"/>',
    BRAKE: '<path d="m5 4 7 8 7-8M5 12l7 8 7-8"/>',
    SHELL: '<path d="M8 21V10c0-4 2-6 4-8 2 2 4 4 4 8v11zM8 17h8M4 21V11M20 21V11"/>',
    MORTAR: '<path d="M3 15C5 5 16 3 19 13M15.5 11l3.7 3L22 10M14 20h8M2 20h5"/>',
    MINE: '<path d="M4 16a8 6 0 0 1 16 0zM2 20h20M12 10V6M6 11 4 8M18 11l2-3"/>',
    SPRING: '<path d="M6 21h12M7 18l10-2.500M7 13l10 2.500M7 13l10-2.500M12 8V2M8.5 5.5 12 2l3.5 3.5"/>',
    WATER: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14a3 3 0 0 0 3 3"/>',
    CORK: '<path d="M8 5h8l-1 8H9zM9 13l-1 6h8l-1-6M10 8h4"/>',
    TORP: '<path d="M2 12c3-4 6-4 9-4h7v8h-7c-3 0-6 0-9-4zM18 8l4-3v14l-4-3"/>',
    SHRIEK: '<path d="M4 9v6l6 1V8zM13 8.500a5 5 0 0 1 0 7M16 5.500a9 9 0 0 1 0 13M19 3a13 13 0 0 1 0 18"/>',
    ACID: '<path d="M10 3c3 4 5 6.500 5 9.500a5 5 0 0 1-10 0C5 9.500 7 7 10 3zM18 13c1.500 2 2.500 3.300 2.500 4.800a2.500 2.500 0 0 1-5 0c0-1.500 1-2.800 2.500-4.800zM8 13a2 2 0 0 0 2 2"/>',
    SPEAR: '<path d="M3 21 16 8M13.500 5.500 21 3l-2.500 7.500zM6 15l3 3"/>',
    BOULDER: '<path d="m4 16 2-8 6-4 6 3 3 7-4 6H8zM6 8l5 4 7-5M11 12l-1 8"/>',
    SONAR: '<circle cx="12" cy="12" r="2"/><path d="M7.5 16.500a6.4 6.4 0 0 1 0-9M16.5 7.500a6.4 6.4 0 0 1 0 9M4 20a11 11 0 0 1 0-16M20 4a11 11 0 0 1 0 16"/>',
    HORN: '<path d="M3 10v4h4l9 5V5l-9 5zM19 9a4 4 0 0 1 0 6"/>',
    PLOUGH: '<path d="M2 6h20M6 6v6c0 4 2 6 6 7-1-3-1-5-1-7V6M15 6v5c0 3 2 5 5 6-1-3-1-4-1-6V6"/>',
    UNLOAD: '<path d="M3 5h11l5 4M19 9v2M19 14v1M17 17h4M3 5v5M4 21h16l-2-4H6z"/>',
    LADDER: '<path d="M8 2v20M16 2v20M8 6h8M8 10.500h8M8 15h8M8 19.500h8"/>',
    MAGNET: '<path d="M5 3v9a7 7 0 0 0 14 0V3M5 7h4.500M14.500 7H19M9.500 3v9a2.500 2.500 0 0 0 5 0V3M5 3h4.500M14.500 3H19"/>',
    CUBE: '<path d="M12 2.500 20.500 7v10L12 21.500 3.500 17V7zM3.500 7 12 11.500 20.500 7M12 11.500v10"/>',
    SWAP: '<path d="M4 8h13M13.500 4.500 17 8l-3.500 3.500M20 16H7M10.500 12.500 7 16l3.500 3.500"/>',
    BUCKET: '<path d="M3 5l8 4 3 4M14 9v11h8c-1-5-3-9-8-11zM16 20v2M19 20v2"/>',
    TURBO: '<path d="m4 5 7 7-7 7M12 5l7 7-7 7"/>',
    POINTS: '<path d="M12 22V13M12 13V3M12 15c0-5 6-4 6-11M8.500 6 12 2.500 15 5.500M5 22h14"/>',
    BLADE: '<path d="M4 8c4-3 12-3 16 0M4 8v7c4-3 12-3 16 0V8M12 15v6M8.500 18 12 21.500 15.500 18"/>',
    WHISTLE: '<path d="M9 21V11h6v10zM9 11l1.500-3h3L15 11M12 6V2M7 6 5 3M17 6l2-3M7 21h10"/>',
    DROP: '<path d="M12 2v7M12 9a3.5 3.5 0 1 1-3.5 3.500M5 19l7 3 7-3"/>',
};
ICONS.ROCKET = ICONS.MSL;

/** The picture for a label as markup (fixed text of this file only); a label without one has none. */
export const touchIcon = label => (Object.hasOwn(ICONS, label) ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[label]}</svg>` : '');
