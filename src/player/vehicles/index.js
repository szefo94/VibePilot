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
    train: () => import('./train.js').then(m => ({ default: m.train })),
};
