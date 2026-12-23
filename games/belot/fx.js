/* Звуци, гласове и движение за белота. Не знае правилата: app.js казва какво се е случило.
   Звуците са записи в audio/cards.mp3, гласът е в audio/say-m.mp3 и say-f.mp3 (виж audio/README.md). Без ехо. */
(function () {
  const on = { sound: true, voice: true };
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ================= звук =================
  let ac, out, words, wordsF, clips, busyTill = 0;
  // Откъде започва и колко трае всяка обява в say-m.mp3, в секунди.
  const CUE = { p: [0.1, 0.506], 0: [0.856, 0.641], 1: [1.747, 0.517], 2: [2.514, 0.435], 3: [3.2, 0.48], 4: [3.93, 0.776], 5: [4.956, 0.894], k: [6.1, 0.549], r: [6.899, 0.716], t3: [7.865, 0.543], t4: [8.659, 0.587], t5: [9.496, 0.535], c: [10.281, 0.524], belot: [11.055, 0.679], kapo: [11.984, 0.575], inside: [12.809, 0.5], hang: [13.558, 0.954], made: [14.763, 0.743], win: [15.755, 0.503], lose: [16.508, 0.605], down: [17.363, 0.938], s0: [18.552, 1.198], s1: [19.999, 0.835], s2: [21.084, 1.04], s3: [22.375, 1.221], s4: [23.846, 0.91], s5: [25.006, 0.666], s6: [25.922, 0.865], s7: [27.037, 1.18], s8: [28.466, 0.741], s9: [29.458, 1.031], s10: [30.739, 0.931], s11: [31.919, 1.29], s12: [33.459, 0.813], s13: [34.523, 0.768], s14: [35.541, 1.606], s15: [37.397, 0.862], s16: [38.509, 0.641], s17: [39.4, 1.001], s18: [40.651, 0.638], s19: [41.539, 1.234], s20: [43.023, 0.917], s21: [44.19, 0.788], s22: [45.228, 1.433], s23: [46.911, 1.041], s24: [48.202, 0.695], s25: [49.147, 0.708], s26: [50.104, 1.026], s27: [51.381, 0.97], s28: [52.601, 0.648], s29: [53.499, 1.217] };
  // Женският глас, say-f.mp3.
  const CUEF = { p: [0.1, 0.452], 0: [0.802, 0.635], 1: [1.687, 0.53], 2: [2.468, 0.399], 3: [3.116, 0.438], 4: [3.805, 0.585], 5: [4.639, 0.732], k: [5.622, 0.498], r: [6.369, 0.625], t3: [7.244, 0.439], t4: [7.933, 0.539], t5: [8.722, 0.551], c: [9.523, 0.5], belot: [10.273, 0.495], kapo: [11.018, 0.536], inside: [11.803, 0.469], hang: [12.522, 0.875], made: [13.647, 0.662], win: [14.559, 0.574], lose: [15.383, 0.552], down: [16.185, 0.862], s0: [17.297, 0.787], s1: [18.335, 0.803], s2: [19.387, 1.148], s3: [20.786, 1.059], s4: [22.094, 0.953], s5: [23.297, 0.711], s6: [24.258, 0.986], s7: [25.494, 1.047], s8: [26.791, 0.771], s9: [27.812, 0.918], s10: [28.98, 0.769], s11: [29.999, 1.137], s12: [31.386, 0.831], s13: [32.467, 0.681], s14: [33.397, 1.171], s15: [34.818, 0.707], s16: [35.775, 0.699], s17: [36.724, 0.885], s18: [37.86, 0.4], s19: [38.51, 0.874], s20: [39.635, 0.819], s21: [40.704, 0.858], s22: [41.812, 0.98], s23: [43.042, 0.983], s24: [44.275, 0.667], s25: [45.193, 0.776], s26: [46.219, 0.966], s27: [47.435, 0.885], s28: [48.57, 0.755], s29: [49.575, 1.049] };
  // Същото за звуците в cards.mp3.
  const CLIP = { card: [0.12, 0.204], sweep: [0.524, 0.317], deal: [1.041, 0.215], turn: [1.456, 0.277], tick: [1.933, 0.018], pop: [2.151, 0.04], bid: [2.39, 0.016], seal: [2.606, 0.422], kontra: [3.229, 0.26], ann: [3.689, 0.444], belot: [4.332, 0.498], made: [5.03, 0.491], lost: [5.721, 0.447], inside: [6.368, 0.595], kapo: [7.163, 0.459], win: [7.821, 3.254], lose: [11.275, 0.939] };
  const load = f => fetch('games/belot/audio/' + f).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null), files = [load('say-m.mp3'), load('cards.mp3'), load('say-f.mp3')];

  /** Вика се при докосване: телефоните не пускат звук преди това. */
  function unlock() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.connect(ac.destination);
        out = ac.createGain(); out.gain.value = .9; out.connect(lim);
        files.forEach((f, i) => f.then(b => b && ac.decodeAudioData(b, x => { if (i === 2) wordsF = x; else if (i) clips = x; else words = x; }, () => {})));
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
    // Взета ръка: същият полъх като при карта, но по-нисък и по-дълъг.
    sweep: () => clip('sweep', 0, 1),
    rekontra() { clip('kontra', 0, 1); clip('kontra', .2, .88); }
  };
  const play = (k, ...a) => { if (on.sound && ready() && clips) try { SOUND[k] ? SOUND[k](...a) : clip(k, 0, 1); } catch {} };
  const saying = new Set();
  /** Спира веднага започнатите обяви. */
  const hush = () => { saying.forEach(s => { try { s.stop(); } catch {} }); saying.clear(); busyTill = 0; };
  /** Казва обява на глас. rate мени гласа, за да се различават играчите. */
  function say(k, tune = 1, wait = 0) {
    // Без посочен играч говори гласът на този, който държи устройството.
    const fem = !!wordsF && (tune.f ?? Hub.face() === 'f'), CUES = fem ? CUEF : CUE; let rate = tune.rate || 1;
    const c = CUES[k]; if (!c || !on.voice || !words || !ready()) return;
    const now = ac.currentTime, t = Math.max(now + wait, busyTill); if (t - now > 1.6) return; // закъсняла обява само пречи
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = fem ? wordsF : words; s.playbackRate.value = rate; g.gain.value = .95;
    s.connect(g); g.connect(out); s.start(t, Math.max(0, c[0] - .02), c[1] + .12); busyTill = t + c[1] / rate + .06; saying.add(s); s.onended = () => saying.delete(s);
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

  window.BelotFx = { on, unlock, play, say, hush, fly, cover, late, sweep, banner, shake, flash, embers, pop, clear, still, state: () => ({ ctx: ac ? ac.state : 'няма', words: !!words, clips: !!clips }) };
})();
