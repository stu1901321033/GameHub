/* Табла: звуци и ефекти. Звуците се правят на място с Web Audio, без файлове за сваляне.
   events() решава какво се е случило между две състояния (чиста функция), sound() го чува, останалото се рисува. */
(function (root) {
  const LAND = 250, NEXT = 120; // кога каца първият пул и колко след него следващият, в милисекунди

  /** Какво се е случило от P до G. me е моето място; -1, когато двама играят на едно устройство. Връща [{ k, at, … }]. */
  function events(P, G, me) {
    const out = [], add = (k, at = 0, o) => out.push({ k, at, ...o });
    if (!P || !G) return out;
    const same = G.rn === P.rn && G.by === P.by && G.xfer === P.xfer, ended = g => g.ph === 'result' || g.ph === 'over';
    let end = 0;
    if (G.rn !== P.rn) {
      if (G.dice.length && (G.ph === 'open' || G.ph === 'move')) { add('roll', 0, { twin: G.dice[0] === G.dice[1] && G.dice[0], big: G.left.length > 4 }); end = 650; }
    } else if (same && G.steps.length > P.steps.length) {
      G.steps.slice(P.steps.length).forEach(([from, to, ev], i) => { end = LAND + i * NEXT; add(ev || (to ? 'move' : 'off'), end, { by: G.by, to, n: G.b.p[G.by][0] }); });
    } else if (same && G.ph === 'move' && P.ph === 'move' && G.steps.length < P.steps.length) add('undo');
    if (G.ph === 'move' && G.stuck && !G.steps.length && !(same && P.stuck && !P.steps.length)) add('stuck', end + 150);
    const barred = g => g.ph === 'roll' && !!g.shut;
    if (barred(G) && !(barred(P) && P.v === G.v)) add('stuck', end + 150);
    const mine = g => g.turn === me && !barred(g) && (g.ph === 'roll' || (g.ph === 'move' && g.xfer));
    if (mine(G) && !(mine(P) && P.no === G.no)) add('turn', end + 100);
    if (ended(G) && !ended(P)) { const w = G.res.w; add(w < 0 ? 'draw' : me < 0 || w === me ? 'win' : 'lose', end + 250, { mars: G.res.pts === 2, over: G.ph === 'over' }); }
    return out;
  }

  // ================= звук =================
  const noise = new WeakMap();
  function hiss(c) {
    let b = noise.get(c); if (b) return b;
    b = c.createBuffer(1, c.sampleRate / 2, c.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise.set(c, b); return b;
  }
  /** Записва звука k в c, към изхода out, от време t нататък. Работи и с OfflineAudioContext. */
  function sound(c, out, k, t, o = {}) {
    const env = (at, vol, len, rise = .001) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + rise); g.gain.exponentialRampToValueAtTime(.0001, at + rise + len); g.connect(out); return g; };
    const tone = (at, f, len, vol, type = 'sine', to = f, rise) => { const s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, at); if (to !== f) s.frequency.exponentialRampToValueAtTime(to, at + len); s.connect(env(at, vol, len, rise)); s.start(at); s.stop(at + len + .06); };
    const puff = (at, f, len, vol, q = 1.2, to = f, rise) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = hiss(c); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, at); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, at + len); s.connect(b).connect(env(at, vol, len, rise)); s.start(at, Math.random() * .1); s.stop(at + len + .06); };
    // Дърво: кратък шум от допира и две бързо гаснещи трептения.
    const wood = (at, f, vol) => { puff(at, f * 7, .03, vol * 1.3); tone(at, f, .1, vol, 'sine', f * .8); tone(at, f * 2.76, .045, vol * .4, 'triangle'); };
    const bell = (at, f, len, vol) => [[1, 1, 1], [2, .55, .7], [2.4, .4, .5], [3, .28, .4], [4.5, .15, .25], [.5, .4, 1.1]].forEach(([r, v, l]) => tone(at, f * r, len * l, vol * v, 'sine', f * r, .004));
    const j = () => .9 + Math.random() * .2;
    if (k === 'roll') { for (let i = 0, at = t; i < 9; i++) { wood(at, 520 * j(), .3 * (1 - i * .07) * j()); at += (.03 + i * .011) * j(); } }
    else if (k === 'pick') wood(t, 700, .07);
    else if (k === 'move') wood(t, 250 * j(), .42);
    else if (k === 'hit') { wood(t, 330, .6); tone(t, 120, .24, .6, 'sine', 48); puff(t, 3200, .12, .3, .8, 900); wood(t + .24, 210, .3); }
    else if (k === 'pin') { wood(t, 250, .45); puff(t + .07, 4200, .035, .4, 6); tone(t + .07, 1450, .16, .1, 'triangle'); tone(t + .07, 95, .2, .5, 'sine', 60); }
    else if (k === 'off') { puff(t, 1500, .1, .14, 1, 3200, .03); wood(t + .06, 300 + (o.n || 0) * 14, .36); }
    else if (k === 'undo') { puff(t, 2200, .13, .16, 1, 800, .03); wood(t + .11, 220, .2); }
    else if (k === 'stuck') { tone(t, 130, .2, .4, 'triangle', 100); tone(t + .2, 98, .32, .4, 'triangle', 74); }
    else if (k === 'wrong') [[0, 196], [.13, 147]].forEach(([at, f]) => [f, f * 1.06].forEach(q => { const s = c.createOscillator(), b = c.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.value = q; b.type = 'lowpass'; b.frequency.value = 900; s.connect(b).connect(env(t + at, .22, .13, .006)); s.start(t + at); s.stop(t + at + .2); }));
    else if (k === 'turn') bell(t, 587, .8, .11);
    else if (k === 'tick') wood(t, 900, .14);
    else if (k === 'twin') { bell(t, 880, .5, .06); bell(t + .09, 1175, .6, .06); }
    else if (k === 'draw') { bell(t, 392, 1.2, .13); bell(t + .3, 392, 1.4, .13); }
    else if (k === 'lose') { bell(t, 220, 1.8, .2); bell(t + .55, 174.6, 2.3, .2); }
    else if (k === 'win') { (o.over || o.mars ? [294, 370, 440, 587, 740] : [294, 370, 440, 587]).forEach((f, i) => bell(t + i * .13, f, 1.3 + i * .15, .12)); if (o.over) [147, 220, 294, 370].forEach(f => tone(t + .65, f, 1.8, .07, 'triangle', f, .25)); }
  }
  let ctx = null, bus = null;
  /** Браузърът пуска звук едва след докосване. */
  function unlock() {
    try {
      if (!ctx) { ctx = new (root.AudioContext || root.webkitAudioContext)(); bus = ctx.createGain(); bus.gain.value = .8; const l = ctx.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 8; l.release.value = .12; bus.connect(l).connect(ctx.destination); }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
  }
  const play = (k, ms = 0, o) => { if (ctx && ctx.state === 'running') try { sound(ctx, bus, k, ctx.currentTime + .005 + ms / 1000, o); } catch {} };
  const BUZZ = { roll: [10, 45, 10, 60, 14], move: 8, off: 12, hit: [45, 40, 20], pin: [20, 50, 35], stuck: [30, 80, 30], wrong: [30, 50, 30], turn: 25, win: [30, 60, 30, 60, 90], lose: 120 };
  const buzz = k => { try { if (BUZZ[k] && navigator.vibrate) navigator.vibrate(BUZZ[k]); } catch {} };

  // ================= картина =================
  let layer = null; const wait = new Set();
  const later = (ms, f) => { const id = setTimeout(() => { wait.delete(id); f(); }, ms); wait.add(id); };
  /** Прозрачен слой над всичко, и над отворен прозорец. Не пречи на докосванията. */
  function top() {
    if (!layer) { layer = document.createElement('div'); layer.className = 'fx'; layer.setAttribute('aria-hidden', 'true'); layer.setAttribute('popover', 'manual'); document.body.append(layer); }
    try { if (layer.matches(':popover-open')) layer.hidePopover(); layer.showPopover(); } catch {}
    return layer;
  }
  const bit = (cls, x, y, frames, time) => { const e = document.createElement('i'); e.className = cls; e.style.left = x + 'px'; e.style.top = y + 'px'; layer.append(e); e.animate(frames, { fill: 'both', ...time }).onfinish = () => e.remove(); return e; };
  /** Отломки или искри от една точка. */
  function burst(x, y, cls, n, r) {
    top();
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.random() * .5, d = r * (.5 + Math.random() * .6), dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      bit(cls, x, y, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${200 + Math.random() * 300}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${dx * 1.15}px,${dy * 1.15 + r * .4}px) rotate(500deg) scale(.4)`, opacity: 0 }], { duration: 480 + Math.random() * 220, easing: 'cubic-bezier(.15,.7,.4,1)' });
    }
  }
  const ring = (x, y, d) => { top(); const e = bit('ring', x, y, [{ transform: 'translate(-50%,-50%) scale(2.1)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1.05)', opacity: 0 }], { duration: 620, easing: 'ease-out' }); e.style.width = e.style.height = d + 'px'; };
  /** Кратък надпис, който не излиза извън екрана. */
  function word(text, x, y) {
    top(); const e = bit('word', 0, 0, [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'scale(1.08)', offset: .16 }, { opacity: 1, transform: 'scale(1)', offset: .7 }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 1050, easing: 'ease-out' });
    e.textContent = text; const w = e.offsetWidth, h = e.offsetHeight;
    e.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; e.style.top = Math.max(8, Math.min(innerHeight - h - 8, y - h / 2)) + 'px';
  }
  /** Искри от свещ, които се издигат при победа. */
  function embers(n) {
    top();
    for (let i = 0; i < n; i++) { const x = Math.random() * innerWidth, s = (Math.random() - .5) * 120, u = innerHeight * (.55 + Math.random() * .5); bit('ember', x, innerHeight + 10, [{ transform: 'translate(0,0) scale(1)', opacity: 0 }, { opacity: 1, offset: .12 }, { transform: `translate(${s}px,${-u * .6}px) scale(.9)`, opacity: .9, offset: .6 }, { transform: `translate(${-s * .5}px,${-u}px) scale(.2)`, opacity: 0 }], { duration: 1700 + Math.random() * 1300, delay: Math.random() * 900, easing: 'ease-out' }); }
  }
  function clear() { wait.forEach(clearTimeout); wait.clear(); if (layer) { layer.remove(); layer = null; } }

  root.TablaFx = { LAND, NEXT, events, sound, unlock, play, buzz, later, burst, ring, word, embers, clear, get ctx() { return ctx; } };
  if (typeof module !== 'undefined') module.exports = root.TablaFx;
})(typeof window !== 'undefined' ? window : globalThis);
