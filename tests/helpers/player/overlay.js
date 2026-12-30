/** For the films of the players (tests/players.mjs --film): what their hands do, over the picture. Runs in the page; draw(view) once a picture, view from seat.js. */
const KEYS = [['Q', 0, 0], ['W', 1, 0, 'throttleUp', 'gaz'], ['E', 2, 0, 'bomb', 'bomba'], ['R', 3, 0, 'missile', 'rakieta'], ['A', 0, 1, 'yawLeft', 'w lewo'], ['S', 1, 1, 'throttleDown', 'hamulec'], ['D', 2, 1, 'yawRight', 'w prawo'], ['↑', 5, 0, 'pitchUp'], ['←', 4, 1, 'rollLeft'], ['↓', 5, 1, 'pitchDown'], ['→', 6, 1, 'rollRight']];
export function overlay({ name, limits }) {
    const css = document.createElement('style'); css.textContent = `
        #bot { position: fixed; left: 14px; bottom: 14px; transform: scale(0.86); transform-origin: left bottom; z-index: 9999; padding: 10px 12px; border-radius: 10px; background: rgba(12, 14, 20, 0.78); color: #e8ecf4; font: 13px/1.3 system-ui, sans-serif; pointer-events: none; }
        #bot b { font-size: 17px; color: #fff; } #bot small { color: #aab4c4; font-size: 12px; display: block; margin-bottom: 8px; }
        #bot .row { display: flex; gap: 14px; align-items: flex-end; } #bot .keys { position: relative; width: 308px; height: 88px; }
        #bot .key { position: absolute; width: 40px; height: 40px; border-radius: 6px; border: 1px solid #5c6678; background: #232936; display: flex; flex-direction: column; align-items: center; justify-content: center; font-weight: 700; font-size: 15px; line-height: 1; box-sizing: border-box; }
        #bot .key i { font: 9px/1 system-ui; color: #9aa5b8; margin-top: 4px; } #bot .on { background: #ffd23a !important; color: #14161c; border-color: #fff3bd; box-shadow: 0 0 12px rgba(255, 210, 58, 0.8); } #bot .on i { color: #3a3208; }
        #bot .mouse { position: relative; width: 62px; height: 86px; border: 2px solid #8a94a6; border-radius: 30px; box-sizing: border-box; overflow: hidden; background: #232936; } #bot .lmb { position: absolute; left: 0; top: 0; width: 28px; height: 34px; border-right: 1px solid #8a94a6; border-bottom: 1px solid #8a94a6; }
        #bot .pad { position: relative; width: 86px; height: 86px; border: 1px solid #5c6678; border-radius: 8px; background: #1a1f2a; } #bot .dot { position: absolute; width: 10px; height: 10px; margin: -5px; border-radius: 50%; background: #6ee7ff; }
        #bot .cap { font-size: 10px; color: #9aa5b8; text-align: center; margin-top: 3px; } #bot .says { margin-top: 8px; font-weight: 600; height: 18px; } 
        #bot-eye { position: fixed; width: 58px; height: 58px; margin: -29px; border: 2px dashed rgba(110, 231, 255, 0.85); border-radius: 50%; z-index: 9998; pointer-events: none; } #bot-eye.away { border-color: rgba(255, 110, 110, 0.9); }`;
    document.head.append(css);
    const el = document.createElement('div'), eye = document.createElement('div'); el.id = 'bot'; eye.id = 'bot-eye';
    el.innerHTML = `<b></b><small></small><div class="row"><div class="keys"></div><div><div class="mouse"><div class="lmb"></div></div><div class="cap">LPM: ogień</div></div><div><div class="pad"><div class="dot"></div></div><div class="cap">ruch myszy</div></div></div><div class="says"></div>`;
    el.querySelector('b').textContent = name; el.querySelector('small').textContent = limits;
    const keys = KEYS.map(([label, x, y, action, what]) => { const k = document.createElement('div'); k.className = 'key'; k.style.left = `${x * 44}px`; k.style.top = `${y * 44}px`; k.textContent = label; if (what) k.append(Object.assign(document.createElement('i'), { textContent: what })); el.querySelector('.keys').append(k); return [k, action]; });
    document.body.append(el, eye); const lmb = el.querySelector('.lmb'), dot = el.querySelector('.dot'), says = el.querySelector('.says'), lit = {};
    return view => {
        for (const a of view.taps) lit[a] = view.t + 14; // (a tap would be too short to see)
        for (const [k, a] of keys) k.classList.toggle('on', !!a && (view.held.includes(a) || lit[a] > view.t));
        lmb.classList.toggle('on', view.held.includes('fire')); dot.style.left = `${50 + view.mouse[0] * 45}%`; dot.style.top = `${50 - view.mouse[1] * 45}%`;
        eye.style.left = `${(view.gaze.x + 1) * 50}%`; eye.style.top = `${(1 - view.gaze.y) * 50}%`; eye.classList.toggle('away', view.away);
        says.textContent = view.down ? 'Rozbity' : view.away ? 'Rozproszony: nie patrzy' : view.dodging ? 'Unik!' : view.startled ? 'Widzi cios, jeszcze nie zareagował' : !view.found ? 'Szuka celu' : ''; says.style.color = view.dodging ? '#8dffb0' : view.found && !view.away && !view.startled ? '#e8ecf4' : '#ffb27a';
    };
}
