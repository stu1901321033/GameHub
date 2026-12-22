/* Звуци, гласове и движение за белота. Не знае правилата: app.js казва какво се е случило.
   Звуците са записи в audio/cards.mp3, гласът е в audio/voice.mp3 (виж audio/README.md). Без ехо. */
(function () {
  const on = { sound: true, voice: true };
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ================= звук =================
  let ac, out, words, clips, busyTill = 0;
  // Откъде започва и колко трае всяка обява във voice.mp3, в секунди.
  const CUE = { p: [.1, .55], 0: [.9, .735], 1: [1.884, .415], 2: [2.549, .517], 3: [3.317, .466], 4: [4.033, .96], 5: [5.242, 1.034], k: [6.526, .696], r: [7.472, .837], t3: [8.559, .558], t4: [9.366, .631], t5: [10.247, .613], c: [11.111, .465], belot: [11.826, .729], kapo: [12.805, .488], inside: [13.543, .609], hang: [14.402, .956], made: [15.607, .744], win: [16.601, .536], lose: [17.387, .729],
    s0: [18.366, 1.279], s1: [19.895, .752], s2: [20.897, 1.302], s3: [22.449, 1.255], s4: [23.954, 1.064], s5: [25.267, .727], s6: [26.244, 1.009], s7: [27.503, 1.178] };
  // Същото за звуците в cards.mp3.
  const CLIP = { card: [0.12, 0.313], sweep: [0.633, 0.548], deal: [1.381, 0.215], turn: [1.796, 0.277], tick: [2.273, 0.018], pop: [2.491, 0.04], bid: [2.731, 0.016], seal: [2.947, 0.422], kontra: [3.569, 0.26], ann: [4.029, 0.444], belot: [4.673, 0.498], made: [5.37, 0.491], lost: [6.061, 0.447], inside: [6.708, 0.595], kapo: [7.503, 0.459], win: [8.162, 3.254], lose: [11.616, 0.939] };
  const load = f => fetch('games/belot/audio/' + f).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null), files = [load('voice.mp3'), load('cards.mp3')];

  /** Вика се при докосване: телефоните не пускат звук преди това. */
  function unlock() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.connect(ac.destination);
        out = ac.createGain(); out.gain.value = .9; out.connect(lim);
        files.forEach((f, i) => f.then(b => b && ac.decodeAudioData(b, x => { if (i) clips = x; else words = x; }, () => {})));
      }
      if (ac.state !== 'running') ac.resume();
    } catch {}
  }
  const ready = () => ac && ac.state === 'running';
  /** Пуска запис k след at секунди. rate мени височината; без нея всяка карта звучи леко различно. */
  function clip(k, at = 0, rate = .94 + Math.random() * .12, vol = 1) {
    const c = CLIP[k], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clips; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g); g.connect(out); s.start(ac.currentTime + at, Math.max(0, c[0] - .01), c[1] + .08);
  }
  const SOUND = {
    card: () => clip('card'),
    deal: at => clip('deal', at),
    // Взета ръка: по-дълго и по-ниско от изиграна карта. Нашите са малко по-светли.
    sweep: ours => clip('sweep', 0, ours ? 1.08 : .96),
    rekontra() { clip('kontra', 0, 1); clip('kontra', .2, .88); }
  };
  const play = (k, ...a) => { if (on.sound && ready() && clips) try { SOUND[k] ? SOUND[k](...a) : clip(k, 0, 1); } catch {} };
  /** Казва обява на глас. rate мени гласа, за да се различават играчите. */
  function say(k, rate = 1, wait = 0) {
    const c = CUE[k]; if (!c || !on.sound || !on.voice || !words || !ready()) return;
    const now = ac.currentTime, t = Math.max(now + wait, busyTill); if (t - now > 1.6) return; // закъсняла обява само пречи
    const s = ac.createBufferSource(), g = ac.createGain(); rate *= 1.045; s.buffer = words; s.playbackRate.value = rate; g.gain.value = .95;
    s.connect(g); g.connect(out); s.start(t, Math.max(0, c[0] - .02), c[1] + .12); busyTill = t + c[1] / rate + .06;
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

  window.BelotFx = { on, unlock, play, say, fly, cover, late, sweep, banner, shake, flash, embers, pop, clear, still, state: () => ({ ctx: ac ? ac.state : 'няма', words: !!words, clips: !!clips }) };
})();
