/** Polish plurals: 1 baza, 2–4 bazy (but 12–14 baz), 5 baz. `n`: a number, or one already written out ('1 234'). */
export function plural(n, one, few, many) {
    n = Math.abs(Math.trunc(typeof n === 'string' ? Number(n.replace(/\D/g, '')) : n));
    if (n === 1) return one;
    const d = n % 10, h = n % 100;
    return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}
/** The number and the noun: '3 bazy'. */
export const count = (n, one, few, many) => `${n} ${plural(n, one, few, many)}`;
