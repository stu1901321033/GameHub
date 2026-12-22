/* Звуци, гласове и движение за белота. Не знае правилата: app.js казва какво се е случило.
   Звуците се правят на място; гласът е записан в audio/voice.mp3 (виж audio/README.md). */
(function () {
  const on = { sound: true, voice: true };
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ================= звук =================
  let ac, out, wet, noise, words, busyTill = 0;
  // Откъде започва и колко трае всяка обява във voice.mp3, в секунди.
  const CUE = { p: [.1, .55], 0: [.9, .735], 1: [1.884, .415], 2: [2.549, .517], 3: [3.317, .466], 4: [4.033, .96], 5: [5.242, 1.034], k: [6.526, .696], r: [7.472, .837], t3: [8.559, .558], t4: [9.366, .631], t5: [10.247, .613], c: [11.111, .465], belot: [11.826, .729], kapo: [12.805, .488], inside: [13.543, .609], hang: [14.402, .956], made: [15.607, .744], win: [16.601, .536], lose: [17.387, .729],
    s0: [18.366, 1.279], s1: [19.895, .752], s2: [20.897, 1.302], s3: [22.449, 1.255], s4: [23.954, 1.064], s5: [25.267, .727], s6: [26.244, 1.009], s7: [27.503, 1.178] };
  const file = fetch('games/belot/audio/voice.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);

  /** Вика се при докосване: телефоните не пускат звук преди това. */
  function unlock() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.connect(ac.destination);
        out = ac.createGain(); out.gain.value = .9; out.connect(lim);
        // Ехо на голяма каменна зала.
        const n = ac.sampleRate * 2.4, ir = ac.createBuffer(2, n, ac.sampleRate);
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * .35; d[i] = lp * Math.pow(1 - i / n, 3.2) * (i < 500 ? i / 500 : 1); } }
        const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = 1; wet.connect(cv); cv.connect(out);
        noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        file.then(b => b && ac.decodeAudioData(b, x => { words = x; }, () => {}));
      }
      if (ac.state !== 'running') ac.resume();
    } catch {}
  }
  const ready = () => ac && ac.state === 'running';
  /** Възел със сила vol, която заглъхва за len секунди; echo = колко да отиде в ехото. */
  function env(at, vol, len, echo = 0, rise = .003) {
    const g = ac.createGain(), t = ac.currentTime + at;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + rise + len);
    g.connect(out); if (echo) { const e = ac.createGain(); e.gain.value = echo; g.connect(e); e.connect(wet); }
    return g;
  }
  function tone(f, at, len, vol, { type = 'sine', to, echo = 0, rise } = {}) {
    const o = ac.createOscillator(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    o.connect(env(at, vol, len, echo, rise)); o.start(t); o.stop(t + len + .1);
  }
  function hiss(at, len, vol, { f = 1800, to, q = 1, type = 'bandpass', echo = 0, rise } = {}) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), t = ac.currentTime + at; s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    s.connect(b); b.connect(env(at, vol, len, echo, rise)); s.start(t, Math.random()); s.stop(t + len + .1);
  }
  const bell = (f, at = 0, vol = .2, len = 2.6) => [[.5, .7, 1.2], [1, 1, 1], [1.19, .5, .8], [1.5, .35, .6], [2, .5, .5], [2.74, .25, .3], [4.07, .12, .15]].forEach(([k, a, d]) => tone(f * k, at, len * d, vol * a, { echo: .6 }));
  const organ = (fs, at, len, vol = .05) => fs.forEach(f => [[1, 1], [2, .5], [3, .22], [4, .16], [.5, .7]].forEach(([k, a]) => tone(f * k, at, len, vol * a, { rise: .06, echo: .5, type: k > 1 ? 'sine' : 'triangle' })));
  const drum = (at, vol = .6) => { tone(110, at, .5, vol, { to: 38, echo: .3 }); hiss(at, .09, vol * .4, { f: 300, type: 'lowpass', echo: .3 }); };
  const clang = (at, vol = .13) => { [523, 1187, 1633, 2411, 3190, 4703].forEach((f, i) => tone(f * (1 + Math.random() * .01), at, 1.1 / (1 + i * .35), vol / (1 + i * .25), { type: i % 2 ? 'square' : 'triangle', echo: .7 })); hiss(at, .12, vol * 2.2, { f: 5200, q: .7, echo: .5 }); };
  const SOUND = {
    card() { hiss(0, .06, 1.7, { f: 2600, to: 900, q: .8 }); tone(170, 0, .1, .8, { to: 70, echo: .12 }); },
    deal(at = 0) { hiss(at, .05, 1, { f: 3400, to: 1700, q: 1.2 }); },
    sweep() { hiss(0, .3, .7, { f: 700, to: 2600, q: 1.4, echo: .1, rise: .1 }); },
    mine() { bell(659, .1, .05, .9); },
    turn() { bell(523, 0, .06, 1.1); bell(784, .11, .05, 1.1); },
    tick() { tone(1900, 0, .03, .3, { type: 'square' }); tone(950, .001, .05, .35); },
    pop() { tone(420, 0, .1, .4, { to: 760 }); },
    bid() { tone(196, 0, .16, .4, { to: 160, type: 'triangle', echo: .3 }); },
    seal() { drum(0, .7); organ([146.8, 220, 293.7], .06, 1.5); bell(293.7, .06, .07); },
    kontra() { drum(0, .8); clang(.02); hiss(0, .5, .25, { f: 200, to: 60, type: 'lowpass', echo: .4 }); },
    rekontra() { drum(0, .55); clang(.02, .09); drum(.22, .6); clang(.24, .1); organ([110, 130.8, 164.8], .28, 1.4, .04); },
    ann() { bell(440, 0, .07, 1.4); bell(659, .13, .06, 1.4); },
    belot() { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * .1, .075, 1.8)); },
    made() { organ([146.8, 220, 293.7], 0, .8); organ([146.8, 185, 220, 293.7], .55, 1.8); bell(587, .55, .07); },
    lost() { organ([146.8, 174.6, 220], 0, 1.6); bell(147, 0, .13, 3); },
    thunder() { hiss(0, .18, .9, { f: 1500, to: 200, type: 'lowpass', echo: .7 }); hiss(.1, 1.7, .8, { f: 240, to: 50, type: 'lowpass', echo: .8, rise: .04 }); tone(60, .05, 1.2, .5, { to: 30 }); },
    kapo() { for (let i = 0; i < 6; i++) bell([523, 659, 784, 659, 784, 1047][i], i * .19, .09, 2.4); },
    win() { [[146.8, 220, 293.7], [196, 233, 293.7], [110, 220, 277.2, 329.6], [146.8, 185, 220, 293.7, 370]].forEach((c, i) => organ(c, i * .5, i > 2 ? 2.8 : .7, .055)); [0, .5, 1, 1.5, 1.75, 2].forEach((t, i) => bell([293.7, 392, 440, 587, 740, 880][i], t, .08)); },
    lose() { [0, 1.1, 2.2].forEach(t => bell(110, t, .22, 3.4)); organ([110, 130.8, 164.8], 0, 3, .045); }
  };
  const play = (k, ...a) => { if (on.sound && ready()) try { SOUND[k](...a); } catch {} };
  /** Казва обява на глас. rate мени гласа, за да се различават играчите. */
  function say(k, rate = 1, wait = 0) {
    const c = CUE[k]; if (!c || !on.sound || !on.voice || !words || !ready()) return;
    const now = ac.currentTime, t = Math.max(now + wait, busyTill); if (t - now > 1.6) return; // закъсняла обява само пречи
    const s = ac.createBufferSource(), g = ac.createGain(), e = ac.createGain(); s.buffer = words; s.playbackRate.value = rate; g.gain.value = .95; e.gain.value = .28;
    s.connect(g); g.connect(out); g.connect(e); e.connect(wet); s.start(t, Math.max(0, c[0] - .02), c[1] + .12); busyTill = t + c[1] / rate + .06;
  }

  // ================= движение =================
  let layer;
  const top = () => { if (!layer || !layer.isConnected) { layer = document.createElement('div'); layer.id = 'bfx'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer); } return layer; };
  const clear = () => { if (layer) layer.innerHTML = ''; };
  const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  /** Елементът идва от rect до мястото си. */
  function fly(el, rect, { delay = 0, ms = 300, turn = 0, ease = 'cubic-bezier(.2,.75,.25,1)', grow = true } = {}) {
    if (!el || !rect || !el.animate || still()) return;
    const r = el.getBoundingClientRect(); if (!r.width || !rect.width) return;
    const [x, y] = mid(r), [a, b] = mid(rect), k = grow ? Math.max(.2, Math.min(2, rect.height / r.height)) : 1;
    el.animate([{ translate: `${a - x}px ${b - y}px`, scale: k, rotate: turn + 'deg' }, { translate: '0 0', scale: 1, rotate: getComputedStyle(el).rotate === 'none' ? '0deg' : getComputedStyle(el).rotate }], { duration: ms, delay, easing: ease, fill: 'backwards' });
  }
  /** Гръб върху карта, докато пристигне при мен. */
  function cover(el, ms) { if (!el || still()) return; const b = document.createElement('i'); b.className = 'cov'; el.append(b); b.animate([{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => b.remove(); }
  const late = (el, ms) => { if (el && !still()) el.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 220, delay: ms, fill: 'backwards' }); };
  /** Копия на картите от масата се събират и отиват при победителя. */
  function sweep(cards, rect) {
    if (still() || !cards.length || !rect) return;
    const [cx, cy] = [cards.reduce((a, c) => a + mid(c.r)[0], 0) / cards.length, cards.reduce((a, c) => a + mid(c.r)[1], 0) / cards.length], [wx, wy] = mid(rect);
    cards.forEach(({ node, r }, i) => {
      const w = document.createElement('div'); w.className = 'fc'; w.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`; w.append(node); top().append(w);
      const [x, y] = mid(r), g = `${cx - x + i * 3 - 4}px ${cy - y + i * 2}px`;
      const a = w.animate([{ translate: '0 0', scale: 1, rotate: '0deg', opacity: 1 }, { translate: g, scale: .96, rotate: i * 4 - 6 + 'deg', opacity: 1, offset: .38, easing: 'cubic-bezier(.5,0,.8,.4)' }, { translate: `${wx - x}px ${wy - y}px`, scale: .35, rotate: '40deg', opacity: .2 }], { duration: 620, easing: 'ease-out' });
      a.onfinish = a.oncancel = () => w.remove();
    });
  }
  /** Надпис в средата на масата. */
  function banner(html, cls, box, ms = 1500) {
    top().querySelectorAll('.ban').forEach(x => x.remove());
    const e = document.createElement('div'); e.className = 'ban ' + cls; e.innerHTML = html; const [x, y] = box ? mid(box) : [innerWidth / 2, innerHeight * .4]; e.style.left = x + 'px'; e.style.top = y + 'px'; top().append(e);
    const hard = /kon|rek/.test(cls), f = still() ? [{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .85 }, { opacity: 0 }]
      : [{ opacity: 0, scale: hard ? 3 : .5, rotate: hard ? '-14deg' : '0deg' }, { opacity: 1, scale: hard ? .92 : 1.08, rotate: hard ? '-5deg' : '0deg', offset: .13 }, { opacity: 1, scale: 1, rotate: hard ? '-5deg' : '0deg', offset: .2 }, { opacity: 1, scale: 1.02, rotate: hard ? '-5deg' : '0deg', offset: .82 }, { opacity: 0, scale: hard ? 1.1 : .9, rotate: hard ? '-5deg' : '0deg' }];
    const a = e.animate(f, { duration: ms, easing: 'ease-out' }); a.onfinish = a.oncancel = () => e.remove();
  }
  const shake = (el, k = 1) => { if (el && !still()) el.animate([0, -7, 6, -4, 3, 0].map((x, i) => ({ translate: `${x * k}px ${(i % 2 ? 3 : -2) * k * (x ? 1 : 0)}px` })), { duration: 380 }); };
  /** Един светлинен проблясък. */
  function flash(color, vol = .4) { if (still()) return; const e = document.createElement('i'); e.className = 'fl'; e.style.background = color; top().append(e); e.animate([{ opacity: vol }, { opacity: 0 }], { duration: 600, easing: 'ease-out' }).onfinish = () => e.remove(); }
  /** Искри: летят от точка или се издигат отдолу. */
  function embers(n, box, colors = ['#dba84a', '#f0b95a', '#b3152f']) {
    if (still()) return; const [x, y] = box ? mid(box) : [0, 0];
    for (let i = 0; i < n; i++) {
      const e = document.createElement('i'), s = 3 + Math.random() * 5; e.className = 'em'; e.style.cssText = `left:${box ? x : Math.random() * innerWidth}px;top:${box ? y : innerHeight + 10}px;width:${s}px;height:${s}px;background:${colors[i % colors.length]}`; top().append(e);
      const a = Math.random() * 6.28, d = 60 + Math.random() * 130, dx = box ? Math.cos(a) * d : (Math.random() - .5) * 160, dy = box ? Math.sin(a) * d - 70 : -innerHeight * (.5 + Math.random() * .6);
      e.animate([{ translate: '0 0', opacity: 1, rotate: '45deg' }, { translate: `${dx * .8}px ${dy * .8}px`, opacity: .9, offset: .6 }, { translate: `${dx}px ${dy + (box ? 40 : 0)}px`, opacity: 0, rotate: '260deg' }], { duration: box ? 900 + Math.random() * 500 : 2200 + Math.random() * 1800, delay: box ? 0 : Math.random() * 1400, easing: 'cubic-bezier(.15,.6,.4,1)', fill: 'backwards' }).onfinish = () => e.remove();
    }
  }
  const pop = el => { if (el && !still()) el.animate([{ scale: .3, opacity: 0 }, { scale: 1.18, opacity: 1, offset: .6 }, { scale: 1 }], { duration: 280, easing: 'ease-out' }); };

  window.BelotFx = { on, unlock, play, say, fly, cover, late, sweep, banner, shake, flash, embers, pop, clear, still, state: () => ({ ctx: ac ? ac.state : 'няма', words: !!words }) };
})();
