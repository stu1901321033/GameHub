/* Звуци, гласове и движение за белота. Не знае правилата: app.js казва какво се е случило.
   Звуците са записи в audio/cards.mp3, гласът е в audio/voice.mp3 (виж audio/README.md). Без ехо. */
(function () {
  const on = { sound: true, voice: true };
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ================= звук =================
  let ac, out, words, wordsF, clips, busyTill = 0;
  // Откъде започва и колко трае всяка обява във voice.mp3, в секунди.
  const CUE = { p: [0.1, 0.485], 0: [0.835, 0.667], 1: [1.753, 0.369], 2: [2.372, 0.476], 3: [3.098, 0.418], 4: [3.765, 0.869], 5: [4.884, 0.941], k: [6.075, 0.623], r: [6.948, 0.755], t3: [7.954, 0.502], t4: [8.706, 0.576], t5: [9.532, 0.553], c: [10.335, 0.411], belot: [10.996, 0.664], kapo: [11.91, 0.438], inside: [12.598, 0.547], hang: [13.395, 0.87], made: [14.515, 0.672], win: [15.436, 0.478], lose: [16.164, 0.66], s0: [17.074, 1.165], s1: [18.489, 0.688], s2: [19.427, 1.184], s3: [20.861, 1.151], s4: [22.262, 0.972], s5: [23.484, 0.664], s6: [24.398, 0.917], s7: [25.564, 1.07], down: [26.884, 0.91], s8: [28.044, 0.66], s9: [28.954, 0.894], s10: [30.098, 0.924], s11: [31.271, 1.172], s12: [32.693, 0.925], s13: [33.868, 1.103], s14: [35.22, 1.181], s15: [36.652, 0.585], s16: [37.487, 0.689], s17: [38.425, 1.089], s18: [39.764, 0.649], s19: [40.663, 0.924], s20: [41.836, 0.89], s21: [42.977, 0.848], s22: [44.075, 1.042], s23: [45.367, 0.965], s24: [46.582, 0.712], s25: [47.544, 0.788], s26: [48.582, 1.062], s27: [49.894, 0.991], s28: [51.135, 0.802], s29: [52.188, 1.391] };
  // Женският глас, voice-f.mp3.
  const CUEF = { p: [0.1, 0.536], 0: [0.886, 0.672], 1: [1.807, 0.382], 2: [2.439, 0.491], 3: [3.18, 0.452], 4: [3.883, 0.925], 5: [5.057, 0.982], k: [6.289, 0.65], r: [7.189, 0.778], t3: [8.217, 0.526], t4: [8.994, 0.603], t5: [9.847, 0.563], c: [10.66, 0.434], belot: [11.344, 0.693], kapo: [12.286, 0.474], inside: [13.01, 0.582], hang: [13.842, 0.889], made: [14.981, 0.701], win: [15.933, 0.503], lose: [16.686, 0.704], s0: [17.64, 1.198], s1: [19.088, 0.701], s2: [20.039, 1.212], s3: [21.501, 1.171], s4: [22.922, 1.014], s5: [24.186, 0.684], s6: [25.12, 0.954], s7: [26.324, 1.102], down: [27.675, 0.931], s8: [28.856, 0.677], s9: [29.783, 0.924], s10: [30.957, 0.955], s11: [32.162, 1.192], s12: [33.604, 0.945], s13: [34.798, 1.138], s14: [36.186, 1.206], s15: [37.641, 0.624], s16: [38.516, 0.709], s17: [39.475, 1.113], s18: [40.838, 0.683], s19: [41.771, 0.958], s20: [42.979, 0.932], s21: [44.161, 0.884], s22: [45.295, 1.075], s23: [46.62, 1.002], s24: [47.871, 0.739], s25: [48.861, 0.815], s26: [49.926, 1.096], s27: [51.272, 1.009], s28: [52.531, 0.831], s29: [53.612, 1.43] };
  // Същото за звуците в cards.mp3.
  const CLIP = { card: [0.12, 0.204], sweep: [0.524, 0.317], deal: [1.041, 0.215], turn: [1.456, 0.277], tick: [1.933, 0.018], pop: [2.151, 0.04], bid: [2.39, 0.016], seal: [2.606, 0.422], kontra: [3.229, 0.26], ann: [3.689, 0.444], belot: [4.332, 0.498], made: [5.03, 0.491], lost: [5.721, 0.447], inside: [6.368, 0.595], kapo: [7.163, 0.459], win: [7.821, 3.254], lose: [11.275, 0.939] };
  const load = f => fetch('games/belot/audio/' + f).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null), files = [load('voice.mp3'), load('cards.mp3'), load('voice-f.mp3')];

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
