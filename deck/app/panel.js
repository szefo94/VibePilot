/**
 * One panel of the controls test: keys that light up, bars that move. What was used once stays marked.
 *   new Panel(section, keys, bars)   keys: [[id, label]]; bars: [[id, name of its text, the value that counts as used, unit]]
 *   key(id, down), bar(id, …values)  what the controller says now (a pad has two values: x and y)
 *   say(text, good)                  the line under the title
 *   summary()                        text for the report
 */
export class Panel {
    constructor(section, keys, bars) {
        this.section = section;
        this.keys = new Map(); this.bars = new Map();
        this.title = document.createElement('h3');
        this.state = document.createElement('p'); this.state.className = 'state';
        const row = document.createElement('div'); row.className = 'keys';
        for (const [id, label] of keys) {
            const el = document.createElement('span'); el.className = 'key'; el.textContent = label;
            this.keys.set(id, { el, label, seen: false }); row.append(el);
        }
        const table = document.createElement('div'); table.className = 'rows';
        for (const [id, text, used, full] of bars) {
            const name = document.createElement('b'), bar = document.createElement('div'), fill = document.createElement('i'), out = document.createElement('output');
            bar.className = 'bar'; bar.append(fill); table.append(name, bar, out);
            this.bars.set(id, { name, text, fill, out, used, full, most: 0, seen: false });
        }
        section.replaceChildren(this.title, this.state, row, table);
    }
    translate(title, words) {
        this.title.textContent = title;
        for (const b of this.bars.values()) b.name.textContent = words[b.text];
    }
    say(text, good = false) { this.state.textContent = text; this.state.classList.toggle('good', good); }
    key(id, down) {
        const k = this.keys.get(id);
        if (!k) return;
        k.el.classList.toggle('down', down);
        if (down && !k.seen) { k.seen = true; k.el.classList.add('seen'); }
    }
    bar(id, ...values) {
        const b = this.bars.get(id), whole = b.full > 1;
        const far = values.reduce((most, v) => (Math.abs(v) > Math.abs(most) ? v : most), 0);
        b.fill.style.transform = `scaleX(${Math.max(-1, Math.min(1, far / b.full))})`;
        b.out.textContent = values.map(v => (whole ? `${v.toFixed(0)}°/s` : v.toFixed(2))).join(' ');
        b.most = Math.max(b.most, Math.abs(far));
        if (b.most >= b.used && !b.seen) { b.seen = true; b.name.classList.add('seen'); }
    }
    summary() {
        const seen = [...this.keys.values()].filter(k => k.seen), missing = [...this.keys.values()].filter(k => !k.seen);
        return [
            `  ${this.state.textContent}`,
            `  noticed: ${seen.map(k => k.label).join(' ') || '-'}`, `  not noticed: ${missing.map(k => k.label).join(' ') || '-'}`,
            ...[...this.bars].map(([id, b]) => `  ${id}: ${b.seen ? 'yes' : 'no'}, most ${b.most.toFixed(2)}`),
        ].join('\n');
    }
}
