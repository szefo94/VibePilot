/** The vehicles by the id a Toybox map or one of its stages names (`vehicle: 'boat'`): player/vehicle.js says what one is. */
export const VEHICLES = {
    sub: () => import('./sub.js'),
    boat: () => import('./boat.js'),
    heli: () => import('./heli.js'),
    tank: () => import('./tank.js'),
    tractor: () => import('./farm.js').then(m => ({ default: m.tractor })),
    combine: () => import('./farm.js').then(m => ({ default: m.combine })),
    loader: () => import('./farm.js').then(m => ({ default: m.loader })),
    plough: () => import('./plough.js').then(m => ({ default: m.snowPlough })),
    firetruck: () => import('./firetruck.js').then(m => ({ default: m.florianFiretruck })),
    crane: () => import('./crane.js').then(m => ({ default: m.gustawCrane })),
    squad: () => import('./squad.js').then(m => ({ default: m.buttonSquad })),
    bintruck: () => import('./bintruck.js').then(m => ({ default: m.stefaTruck })),
    roller: () => import('./roller.js').then(m => ({ default: m.walekRoller })),
    wrecker: () => import('./wrecker.js').then(m => ({ default: m.burzymirCrane })),
    excavator: () => import('./excavator.js').then(m => ({ default: m.helaExcavator })),
    train: () => import('./train.js').then(m => ({ default: m.train })),
};
