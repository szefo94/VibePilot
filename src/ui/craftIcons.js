/** What a mission is flown or driven in, for the start menu: a name and a silhouette, drawn in a 32 × 20 box. */
const CRAFTS = {
    jet: ['Jet', '<path d="M1 10 5 9 3 4h3l5 4.500h4L10 1h3.500l8 7.500H26c2.500 0 4.500.7 5 1.500-.5.8-2.500 1.500-5 1.500h-4.500l-8 7.500H10l5-7.500h-4L6 16H3l2-5z"/>'],
    tank: ['Tank', '<path d="M11 4h8c1 0 1.700.6 2 1.500L21.500 6H31v2h-9.300l.3 1H11C9.500 9 9 8 9 6.500S9.500 4 11 4z"/><path d="M4 10h22l2 2.500c.8 1 .8 2 0 3L26 18H5l-2.500-2.500c-.8-1-.8-2 0-3zm3 2.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm5.500 0a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm5.500 0a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm5.500 0a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z" fill-rule="evenodd"/>'],
    heli: ['Helicopter', '<path d="M8 1h22v1.500H20V5c5 0 8 2.500 8.500 6 .2 1.700-1 3-3 3H16c-3 0-4.500-2-5-4.500L3 8.500 2 11H.5L1 4.500h1.500L4 6.500 15 6l3-1V2.500H8zm13 5.500V10h5.500c-.6-2-2.700-3.500-5.500-3.500z" fill-rule="evenodd"/><path d="M12 17h16v1.500H12zM16 14h1.500v3H16zm7 0h1.500v3H23z"/>'],
    sub: ['Submarine', '<path d="M15 6V3h4V1h1.500v2H22v3c5 0 9 2.500 9 6s-4 6-9 6H12c-3 0-5.500-1.500-7.500-4L1 17V7l3.500 3C6.500 7.500 9 6 12 6zm-1.500 4.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600zm6 0a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600zm6 0a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z" fill-rule="evenodd"/>'],
    boat: ['Motor boat', '<path d="M2 9h10l3-5h2l-2.300 5H31c-1 4-3.500 6.500-7 6.500H6C3.500 15.500 2 13 2 9z"/><path d="M1 17c2.500 0 2.500 1 5 1s2.500-1 5-1 2.500 1 5 1 2.500-1 5-1 2.500 1 5 1 2.500-1 5-1v1.500c-2.500 0-2.500 1-5 1s-2.500-1-5-1-2.500 1-5 1-2.500-1-5-1-2.500 1-5 1-2.500-1-5-1z"/>'],
    cardboard: ['Cardboard shuttle', '<path d="M2 3h5l5 5h12l7 3.500V14H10l-3 3.500H3L5 14H3zm8 7v2h3v-2zm5 0v2h3v-2zm5 0v2h3v-2z" fill-rule="evenodd"/>'],
    firefly: ['Firefly', '<path d="M4 7.500 1 10l3 2.500 6-1 2 1-1 5.500h15v-1.500H16l3-4c4 .5 8 0 12-2.500-4-2.500-8-3-12-2.500l-3-4h10V2H11l1 5.500-2 1z"/>'],
    shuttle: ['Plastic shuttle', '<path d="M2 1h3l5 6h13c4 0 7 2 8 5-1 1.500-3 2-6 2H13l-6 4H3l2-4H3V8h2zm22 8v2h3.500c-.8-1.200-2-2-3.500-2z" fill-rule="evenodd"/>'],
    rocket: ['Tin rocket', '<path d="M7 5h12c5 0 9 2 12 5-3 3-7 5-12 5H7l-4 4H1l2-6v-6L1 1h2zm12 2.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z" fill-rule="evenodd"/>'],
    wyvern: ['Wyvern', '<path d="M1 14c4 1 7 0 10-2L6 2c5 1 8 2.500 10.500 5L21 1c2 3 2 6 1 9l3-1.500L26 6l1.500 1.500L31 9l-1 1.500-3.500.5c-2 3-5 5-9 5.500l1 2.500h-2l-1.500-2.500C10 17 5 17 1 14z"/>'],
};
export const craftName = id => CRAFTS[id]?.[0] ?? id;
/** The silhouette as markup (fixed text of this file only); one without a picture has none. */
export const craftIcon = id => (Object.hasOwn(CRAFTS, id) ? `<svg class="craft-icon" viewBox="0 0 32 20" aria-hidden="true">${CRAFTS[id][1]}</svg>` : '');
