/**
 * Toybox places that live in a file of their own: map, looks, stages and boss together. The four first ones are spread over
 * places.js, scenery.js (what moves in them) and bosses.js; a new one is one module under rooms/ and three lines elsewhere: here, in catalog.js
 * PLACES (the menu) and in CHANGES.md.
 *
 *   ROOMS[id]()    → a promise of the module; its default export is
 *     { map,                    as in places.js: arena, sky, starts, stages, toys
 *       build(arena, map),      → { group, blades }: what it looks like (default: the solids in their colours)
 *       step(dt, s, run),       every simulation step from first to last, whatever the stage: a rising water level, a lamp
 *       downs(p, r, run),       is a sphere of radius r at p in something deadly that is not one of the solids?
 *       craft(),                what the player flies here instead of the jet (player/craft.js)
 *       skin,                   the name of a look of its own for the menus and the flight display (skins/index.js)
 *       stages, bosses }        kinds of its own beside those of stages.js and bosses.js
 *   All but `map` are optional. `run` (index.js) is the same object for all of them: a room may keep its own state on run.room.
 */
export const ROOMS = {
    room: () => import('./rooms/room.js'), // (only its looks: the map is with the first four)
    sandbox: () => import('./rooms/sandbox.js'), // (its map is with the first four, in places.js)
    playground: () => import('./rooms/playground.js'), // (only its looks)
    gamer: () => import('./rooms/gamer.js'), // (only its looks: the map is with the first four)
    bathroom: () => import('./rooms/bathroom.js'),
    attic: () => import('./rooms/attic.js'),
    workshop: () => import('./rooms/workshop.js'),
    kitchen: () => import('./rooms/kitchen.js'),
    treehouse: () => import('./rooms/treehouse.js'),
    classroom: () => import('./rooms/classroom.js'),
    fort: () => import('./rooms/fort.js'),
    garden: () => import('./rooms/garden.js'),
    planetarium: () => import('./rooms/planetarium.js'),
    rug: () => import('./rooms/rug.js'),
    field: () => import('./rooms/field.js'),
    wheat: () => import('./rooms/wheat.js'),
    roztocze: () => import('./rooms/roztocze.js'),
    railway: () => import('./rooms/railway.js'),
    snow: () => import('./rooms/snow.js'),
    pond: () => import('./rooms/pond.js'),
    camp: () => import('./rooms/camp.js'),
    clinic: () => import('./rooms/clinic.js'),
    hillfort: () => import('./rooms/hillfort.js'),
    birthday: () => import('./rooms/birthday.js'),
    scrap: () => import('./rooms/scrap.js'),
    pastry: () => import('./rooms/pastry.js'),
    yard: () => import('./rooms/yard.js'),
    blocks: () => import('./rooms/blocks.js'),
    fossil: () => import('./rooms/fossil.js'),
    barn: () => import('./rooms/barn.js'),
    billiards: () => import('./rooms/billiards.js'),
    snooker: () => import('./rooms/snooker.js'),
    hockey: () => import('./rooms/hockey.js'),
    desert: () => import('./rooms/desert.js'),
    lake: () => import('./rooms/lake.js'),
    deep: () => import('./rooms/deep.js'),
    stream: () => import('./rooms/stream.js'),
    christmas: () => import('./rooms/christmas.js'),
    toyshop: () => import('./rooms/toyshop.js'),
    raid: () => import('./rooms/raid.js'),
    cafe: () => import('./rooms/cafe.js'),
    aquarium: () => import('./rooms/aquarium.js'),
    belfry: () => import('./rooms/belfry.js'),
    fair: () => import('./rooms/fair.js'),
    whitebell: () => import('./rooms/whitebell.js'),
};
