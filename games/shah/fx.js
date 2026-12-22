/* Звуци и ефекти за шаха. Всичко се прави тук, без звукови файлове и картинки:
   камък, камбани и орган в празна катедрала; отломки, лъчи, жарава и пепел върху едно общо платно. */
(function () {
  // ================= звуци =================
  /** Записва звука kind в контекста ctx. Приема и OfflineAudioContext, за да се проверява без колонки. */
  function score(ctx, out, kind, t) {
    const { master, wet } = busOf(ctx, out), noise = noiseOf(ctx);
    const env = (at, vol, a, d, send) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + a); g.gain.exponentialRampToValueAtTime(.0001, at + a + d); g.connect(master); if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(wet); } return g; };
    const jit = () => 1 + (Math.random() - .5) * .1;
    /** Каменна фигура каца върху каменна плоча. */
    const tap = (at, f, vol, send = .18) => {
      at += t; f *= jit();
      const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(); n.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.4;
      n.connect(b).connect(env(at, vol * 1.6, .002, .055, send)); n.start(at, Math.random() * .5, .1);
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * .22, at); o.frequency.exponentialRampToValueAtTime(f * .09, at + .09);
      o.connect(env(at, vol * .9, .002, .11, send * .5)); o.start(at); o.stop(at + .15);
    };
    const crack = (at, vol) => {
      at += t; const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(); n.buffer = noise; b.type = 'highpass'; b.frequency.value = 2600;
      n.connect(b).connect(env(at, vol, .001, .16, .35)); n.start(at, Math.random() * .5, .2);
    };
    // Обертоновете на истинска камбана не са кратни на основния тон; малката терца й дава мрачния цвят.
    const bell = (at, f, vol, d) => [[.5, .35], [1, 1], [1.2, .5], [1.5, .3], [2, .45], [2.74, .2], [3.76, .1]].forEach(([r, a]) => {
      const o = ctx.createOscillator(); o.frequency.value = f * r; const len = d / Math.sqrt(Math.max(.6, r)); o.connect(env(t + at, vol * a, .004, len, .5)); o.start(t + at); o.stop(t + at + len + .05);
    });
    const organ = (at, fs, vol, d) => {
      const w = ctx.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, .6, .32, .4, 0, .16, 0, .12]));
      fs.forEach(f => { for (const c of [-3, 3]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), s = t + at; o.setPeriodicWave(w); o.frequency.value = f; o.detune.value = c;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol / fs.length, s + .09); g.gain.setValueAtTime(vol / fs.length, s + d * .55); g.gain.linearRampToValueAtTime(0, s + d);
        o.connect(g); g.connect(master); g.connect(wet); o.start(s); o.stop(s + d + .05);
      } });
    };
    ({
      pick: () => tap(0, 2600, .09, .05),
      move: () => tap(0, 1500, .62),
      take: () => { tap(0, 850, .75, .3); crack(.012, .2); tap(.06, 1250, .28, .3); },
      castle: () => { tap(0, 1400, .42); tap(.14, 1200, .42); },
      check: () => bell(0, 466, .2, 1.3),
      promo: () => [587, 740, 880, 1175].forEach((f, i) => bell(i * .1, f, .12, 1.2)),
      win: () => { organ(0, [146.8, 220, 293.7, 370], .3, 1.1); organ(1, [146.8, 220, 293.7, 370, 440, 587.3], .42, 2.2); [587, 880, 1175].forEach((f, i) => bell(1 + i * .16, f, .1, 1.8)); },
      loss: () => { bell(0, 147, .34, 2.4); bell(1.1, 147, .3, 2.6); organ(.25, [73.4, 110, 146.8, 174.6], .2, 2.6); },
      draw: () => { organ(0, [146.8, 220, 293.7], .28, 1.7); bell(.1, 440, .1, 1.5); },
      start: () => { tap(0, 1500, .4); tap(.13, 1250, .4); bell(.24, 293.7, .14, 1.6); },
      offer: () => { bell(0, 659, .13, .9); bell(.17, 784, .13, 1.1); },
      back: () => { tap(0, 1100, .3); tap(.09, 1500, .2); },
      no: () => { tap(0, 420, .4, .05); tap(.1, 360, .4, .05); },
      // Не е твой ред: два къси, фалшиви и глухи тона надолу.
      wrong: () => [[0, 196], [.13, 147]].forEach(([at, f]) => [f, f * 1.06].forEach(q => { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = q; b.type = 'lowpass'; b.frequency.value = 900; o.connect(b).connect(env(t + at, .22, .006, .13, .04)); o.start(t + at); o.stop(t + at + .2); })),
      warn: () => { bell(0, 880, .14, .7); bell(.22, 880, .14, .7); },
      tick: () => tap(0, 3200, .22, .05)
    })[kind]?.();
  }
  const buses = new WeakMap(), noises = new WeakMap();
  function noiseOf(ctx) {
    let b = noises.get(ctx); if (b) return b;
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(ctx, b); return b;
  }
  /** Общият път на всички звуци, един за контекста: изравняване на силата и ехо от празна зала (затихващ шум, все по-глух към края). */
  function busOf(ctx, out) {
    let h = buses.get(ctx); if (h) return h;
    const n = ctx.sampleRate * 1.9 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const k = i / n; y += (Math.random() * 2 - 1 - y) * (.55 - .45 * k); d[i] = y * (1 - k) ** 3; } }
    const master = ctx.createDynamicsCompressor(), wet = ctx.createGain(), hall = ctx.createConvolver(), back = ctx.createGain();
    master.threshold.value = -14; master.ratio.value = 6; hall.buffer = b; back.gain.value = .5;
    wet.connect(hall).connect(back).connect(master).connect(out);
    h = { master, wet }; buses.set(ctx, h); return h;
  }

  let ac = null, on = true;
  /** Браузърът пуска звук чак след докосване, затова това се вика при всяко. */
  function unlock() { if (on) try { if (!ac) { ac = new AudioContext(); busOf(ac, ac.destination); } if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} }
  function play(kind, after = 0) {
    if (!on || !ac || document.hidden) return;
    const t0 = performance.now(), go = () => { try { score(ac, ac.destination, kind, ac.currentTime + .03 + after); } catch {} };
    if (ac.state === 'running') go();
    // Току-що отключен: пуска се веднага щом тръгне, но закъснял звук не се догонва.
    else ac.resume().then(() => { if (performance.now() - t0 < 400) go(); }).catch(() => {});
  }

  // ================= ефекти =================
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  let show = true, cv = null, g = null, P = [], raf = 0, last = 0;
  const live = () => show && !still.matches && !document.hidden, R = (a, b) => a + Math.random() * (b - a);
  function stage() {
    if (cv) return;
    cv = document.createElement('canvas'); cv.className = 'shah-fx'; cv.setAttribute('aria-hidden', 'true');
    const k = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * k; cv.height = innerHeight * k; g = cv.getContext('2d'); g.scale(k, k); document.body.append(cv);
  }
  /** Маха всичко от екрана. */
  function clear() { cancelAnimationFrame(raf); raf = 0; P = []; if (cv) cv.remove(); cv = g = null; }
  addEventListener('resize', clear);
  function add(list) { stage(); P.push(...list); if (P.length > 400) P.splice(0, P.length - 400); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = Math.min(.04, (now - last) / 1000); last = now; g.clearRect(0, 0, innerWidth, innerHeight);
    P = P.filter(p => {
      if (p.wait > 0) { p.wait -= dt; return true; }
      p.t += dt; const k = p.t / p.life; if (k >= 1) return false;
      p.vy += (p.g || 0) * dt; p.x += (p.vx + (p.sway ? Math.sin(p.t * p.sway + p.r) * 14 : 0)) * dt; p.y += p.vy * dt; p.r += (p.w || 0) * dt;
      g.save(); DRAW[p.k](p, k); g.restore(); return true;
    });
    if (P.length) raf = requestAnimationFrame(frame); else clear();
  }
  const DRAW = {
    shard(p, k) { g.globalAlpha = Math.min(1, 2.2 * (1 - k)); g.translate(p.x, p.y); g.rotate(p.r); g.beginPath(); p.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = p.c; g.fill(); g.lineWidth = 1; g.strokeStyle = p.e; g.stroke(); },
    dust(p, k) { g.globalAlpha = .32 * (1 - k); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s * (.5 + k), 0, 7); g.fill(); },
    ember(p, k) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.sin(Math.PI * k) * (.75 + .25 * Math.sin(p.t * 17 + p.s * 9)); const q = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 3); q.addColorStop(0, '#ffe9b8'); q.addColorStop(.3, p.c); q.addColorStop(1, p.c + '00'); g.fillStyle = q; g.fillRect(p.x - p.s * 3, p.y - p.s * 3, p.s * 6, p.s * 6); },
    ash(p, k) { g.globalAlpha = Math.sin(Math.PI * k) * .7; g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s, -p.s / 3, p.s * 2, p.s * .7); },
    ring(p, k) { g.globalAlpha = 1 - k; g.lineWidth = p.s * .16 * (1 - k) + 1; g.strokeStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s * (.4 + 1.1 * (1 - (1 - k) ** 3)), 0, 7); g.stroke(); },
    ray(p, k) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.05)) * .75; const q = g.createLinearGradient(0, p.y - p.h, 0, p.y); q.addColorStop(0, p.c + '00'); q.addColorStop(1, p.c); g.fillStyle = q; const a = p.s * .22, b = p.s * .5; g.beginPath(); g.moveTo(p.x - a, p.y - p.h); g.lineTo(p.x + a, p.y - p.h); g.lineTo(p.x + b, p.y); g.lineTo(p.x - b, p.y); g.fill(); }
  };
  const base = (k, x, y, life, o) => ({ k, x, y, vx: 0, vy: 0, r: 0, t: 0, life, ...o }), mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  const FX = {
    /** Взетата фигура се пръсва. r = полето, white = цветът й, big = 0-1 според стойността. */
    shatter(r, white, big) {
      const [x, y] = mid(r), s = r.width, c = white ? ['#f1e9da', '#d9cdb9', '#fffaf0'] : ['#241c2b', '#3a2f46', '#15101a'], n = 12 + big * 16 | 0;
      add([...Array.from({ length: 5 }, () => base('dust', x + R(-.2, .2) * s, y + R(0, .35) * s, R(.35, .6), { s: s * R(.2, .34), c: white ? '#e6dccd' : '#8a7aa5', vx: R(-30, 30), vy: R(-24, 4) })),
        ...Array.from({ length: n }, (_, i) => { const a = R(0, 6.3), v = s * R(1.4, 4.2 + big * 2), z = s * R(.07, .16), m = 3 + i % 3; return base('shard', x + R(-.15, .15) * s, y + R(-.25, .2) * s, R(.45, .85), { vx: Math.cos(a) * v, vy: Math.sin(a) * v - s * 2.2, g: s * 15, r: a, w: R(-14, 14), c: c[i % 3], e: i % 4 ? (white ? '#1d1a22' : '#6d5b88') : '#c01f3a', pts: Array.from({ length: m }, (_, j) => { const b = j / m * 6.283 + R(-.3, .3), q = z * R(.6, 1.2); return [Math.cos(b) * q, Math.sin(b) * q]; }) }); })]);
    },
    ring(r, c = '#e0142f') { const [x, y] = mid(r); add([0, .16].map(wait => base('ring', x, y, .6, { s: r.width, c, wait }))); },
    /** Лъч през витраж върху произведената пешка. */
    light(r) { const [x] = mid(r), s = r.width; add([base('ray', x, r.bottom, 1.1, { s, h: s * 5, c: '#e8b24f' }), ...Array.from({ length: 22 }, () => base('ember', x + R(-.4, .4) * s, r.bottom - R(0, .5) * s, R(.6, 1.3), { vy: -s * R(.8, 2.6), sway: R(2, 5), s: R(1.5, 3), c: '#e8a33c', wait: R(0, .3), r: R(0, 6) }))]); },
    /** Победа: жарава от свещи. Загуба: пепел. */
    embers(r) { add(Array.from({ length: 90 }, (_, i) => base('ember', R(0, innerWidth), r.bottom + R(-20, 60), R(1.8, 3.6), { vy: -r.height * R(.18, .42), sway: R(1, 4), s: R(1.5, 4.2), c: ['#e8a33c', '#d9582b', '#c01f3a'][i % 3], wait: R(0, 1.6), r: R(0, 6) }))); },
    ash(r) { add(Array.from({ length: 70 }, (_, i) => base('ash', R(0, innerWidth), r.top + R(-20, r.height * .5), R(2.2, 3.8), { vy: r.height * R(.1, .24), sway: R(1, 3), s: R(1.5, 3.4), c: ['#b7aec4', '#6d6380', '#cfc3b4'][i % 3], wait: R(0, 1.2), w: R(-3, 3), r: R(0, 6) }))); }
  };
  const fx = {}; for (const k in FX) fx[k] = (...a) => { if (live()) FX[k](...a); };
  const buzz = p => { if (live()) try { navigator.vibrate?.(p); } catch {} };

  window.ShahFx = { score, play, unlock, clear, buzz, live, ...fx, set(sound, effects) { on = sound; show = effects; if (!effects) clear(); } };
})();
