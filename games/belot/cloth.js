/* Маси за белота: рисувани фонове по избор. Всичко е нарисувано за сайта, без марки, отбори и чужди герои.
   Всеки фон има два вида: висок за телефон и широк за компютър. Средата е спокойна, за да се виждат картите. */
(function () {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, R = (a, b) => a + rnd() * (b - a), f = x => +x.toFixed(1);
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const glow = (id, x, y, r, c, o = 1) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const suit = (s, x, y, w, a) => `<path transform="translate(${f(x)} ${f(y)}) scale(${f(w / 32)}) translate(-16 -16)" d="${Cards.SUIT[s]}" ${a}/>`;

  // ---------- писта ----------
  const car = (x, y, a, c, d) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${a}) scale(1.15)"><path fill="#0b0c0f" d="M-16-24h9v14h-9zM7-24h9v14H7zM-18 14h11v17h-11zM7 14h11v17H7z"/><path fill="${d}" d="M-15-34h30v6h-30zM-14 31h28v7h-28z"/><path fill="${c}" d="M-3-34h6l3 26 6 8v18l-5 14H-7l-5-14V0l6-8z"/><path fill="${d}" d="M-1.500-30h3L3-10h-6z"/><ellipse cy="4" rx="4.500" ry="6.500" fill="#0b0c0f"/><circle cy="4" r="3.200" fill="#ffd21f"/></g>`;
  function track(w, h) {
    const x = w * .5, y = h * .5, a = w * .5 - 62, b = h * .5 - 66, k = Math.min(a, b) * .72;
    const ring = `M${f(x - a + k)} ${f(y - b)}H${f(x + a - k)}Q${f(x + a)} ${f(y - b)} ${f(x + a)} ${f(y - b + k)}V${f(y + b - k)}Q${f(x + a)} ${f(y + b)} ${f(x + a - k)} ${f(y + b)}H${f(x - a + k)}Q${f(x - a)} ${f(y + b)} ${f(x - a)} ${f(y + b - k)}V${f(y - b + k)}Q${f(x - a)} ${f(y - b)} ${f(x - a + k)} ${f(y - b)}z`;
    const s = 11, fin = many(3, i => many(8, j => (i + j) % 2 ? '' : `<path fill="#f3f3f0" d="M${f(x - 8 + i * s - s)} ${f(y + b - 44 + j * s)}h${s}v${s}h-${s}z"/>`));
    return `<rect width="${w}" height="${h}" fill="#14301c"/>${many(Math.ceil(w / 60), i => i % 2 ? `<path fill="#183922" d="M${i * 60} 0h60v${h}h-60z"/>` : '')}
      <path d="${ring}" fill="none" stroke="#f1efe9" stroke-width="110"/><path d="${ring}" fill="none" stroke="#c4141f" stroke-width="110" stroke-dasharray="24 24"/><path d="${ring}" fill="none" stroke="#2b2d33" stroke-width="92"/><path d="${ring}" fill="none" stroke="#17181c" stroke-width="16" opacity=".6"/><path d="${ring}" fill="none" stroke="#f1efe9" stroke-width="2" stroke-dasharray="26 30" opacity=".55"/>
      <rect x="${f(x - 20)}" y="${f(y + b - 46)}" width="33" height="92" fill="#111"/>${fin}${many(5, i => `<path d="M${f(x + 42 + i * 34)} ${f(y + b - 32 + (i % 2) * 36)}v26M${f(x + 42 + i * 34)} ${f(y + b - 32 + (i % 2) * 36)}h9M${f(x + 42 + i * 34)} ${f(y + b - 6 + (i % 2) * 36)}h9" stroke="#f1efe9" stroke-width="3" fill="none" opacity=".8"/>`)}
      ${car(x + a + 14, y - b + k + 40, 180, '#d2141f', '#f3f3f0')}${car(x + a - 16, y + b * .12, 180, '#1f5fd0', '#ffd21f')}${car(x - a + 12, y + b * .3, 0, '#f08a1c', '#14161c')}${car(x - a * .25, y - b + 10, 90, '#12a08c', '#e8e8e4')}
      <defs>${glow('c', x, y, Math.max(w, h) * .34, '#05080a', .55)}</defs><rect width="${w}" height="${h}" fill="url(#c)"/>`;
  }

  // ---------- герои: комикс ----------
  function heroes(w, h) {
    const x = w / 2, y = h * .5, L = Math.hypot(w, h), n = 28;
    const rays = many(n, i => { const a = i * 2 * Math.PI / n, b = a + Math.PI / n; return `M${f(x)} ${f(y)}L${f(x + L * Math.cos(a))} ${f(y + L * Math.sin(a))} ${f(x + L * Math.cos(b))} ${f(y + L * Math.sin(b))}z`; });
    const step = 17, dots = []; for (let j = 0; j * step < h; j++) for (let i = 0; i * step < w; i++) { const px = i * step + (j % 2) * step / 2, py = j * step, d = Math.hypot((px - x) / w, (py - y) / h) * 2, r = (d - .72) * 9; if (r > .7) dots.push(`<circle cx="${f(px)}" cy="${f(py)}" r="${f(Math.min(6.5, r))}"/>`); }
    let sky = `M0 ${h}`, win = '', cx = 0; while (cx < w) { const bw = R(38, 76), bh = R(.1, .25) * Math.min(h, 620) * (Math.abs(cx + bw / 2 - x) < w * .22 ? .6 : 1); sky += `L${f(cx)} ${f(h - bh)}${rnd() > .6 ? `h${f(bw * .4)}v-16h4v16h${f(bw * .6 - 4)}` : `h${f(bw)}`}`; for (let q = h - bh + 12; q < h - 8; q += 15) for (let p = cx + 8; p < cx + bw - 9; p += 13) if (rnd() > .55) win += `M${f(p)} ${f(q)}h5v7h-5z`; cx += bw; }
    const bolt = (px, py, k, r) => `<path transform="translate(${f(px)} ${f(py)}) rotate(${r}) scale(${k})" d="M12-60L-30 8h22l-14 54L34-14H10l22-46z" fill="#ffd21f" stroke="#0b0b16" stroke-width="6" stroke-linejoin="round"/>`;
    const bang = (px, py, k, t, c, r) => `<g transform="translate(${f(px)} ${f(py)}) rotate(${r}) scale(${k})"><path d="${many(14, i => { const a = i * Math.PI / 7, b = a + Math.PI / 14; return `${i ? 'L' : 'M'}${f(92 * Math.cos(a))} ${f(56 * Math.sin(a))}L${f(62 * Math.cos(b))} ${f(36 * Math.sin(b))}`; })}z" fill="${c}" stroke="#0b0b16" stroke-width="6" stroke-linejoin="round"/><text text-anchor="middle" y="13" font-family="Impact,'Arial Black',sans-serif" font-weight="900" font-size="36" fill="#fff" stroke="#0b0b16" stroke-width="5" paint-order="stroke">${t}</text></g>`;
    const tall = h > w;
    return `<rect width="${w}" height="${h}" fill="#1b2a78"/><path d="${rays}" fill="#26389a"/><g fill="#d8203a">${dots.join('')}</g><defs>${glow('c', x, y, Math.min(w, h) * .62, '#0a0f35', .8)}</defs><rect width="${w}" height="${h}" fill="url(#c)"/>
      ${tall ? bang(w * .2, h * .13, .78, 'БУМ!', '#e8501e', -12) + bang(w * .83, h * .73, .78, 'ТРЯС!', '#d8203a', 10) + bolt(w * .84, h * .22, .62, 14) + bolt(w * .13, h * .69, .72, -14) : bang(w * .1, h * .25, 1, 'БУМ!', '#e8501e', -12) + bang(w * .9, h * .6, 1, 'ТРЯС!', '#d8203a', 10) + bolt(w * .87, h * .2, .7, 14) + bolt(w * .12, h * .66, .8, -14)}
      <path d="${sky}L${w} ${h}z" fill="#0a0b1c"/><path d="${win}" fill="#ffd21f" opacity=".75"/>`;
  }

  // ---------- космос ----------
  function space(w, h) {
    const x = w / 2, y = h / 2, tall = h > w, p = tall ? [w * .8, h * .74, 62] : [w * .88, h * .66, 78], m = tall ? [w * .17, h * .16, 30] : [w * .1, h * .3, 42];
    const stars = many(230, () => `<circle cx="${f(R(0, w))}" cy="${f(R(0, h))}" r="${f(R(.5, 1.9))}" opacity="${f(R(.35, 1))}"/>`), big = many(12, () => { const a = R(0, w), b = R(0, h), r = R(5, 11); return `<path d="M${f(a)} ${f(b - r)}Q${f(a)} ${f(b)} ${f(a + r)} ${f(b)}Q${f(a)} ${f(b)} ${f(a)} ${f(b + r)}Q${f(a)} ${f(b)} ${f(a - r)} ${f(b)}Q${f(a)} ${f(b)} ${f(a)} ${f(b - r)}z"/>`; });
    const zod = (px, py, pts) => `<path d="M${pts.map(([a, b]) => `${f(px + a)} ${f(py + b)}`).join('L')}" fill="none" stroke="#9fd0ff" stroke-width="1.200" opacity=".55"/>${pts.map(([a, b]) => `<circle cx="${f(px + a)}" cy="${f(py + b)}" r="3" fill="#dff0ff"/>`).join('')}`;
    return `<defs>${glow('a', w * .2, h * .75, Math.max(w, h) * .42, '#7a2bb8', .75)}${glow('b', w * .82, h * .2, Math.max(w, h) * .4, '#0f7fa8', .7)}${glow('d', w * .55, h * .5, Math.max(w, h) * .3, '#c22f7a', .28)}<linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc76b"/><stop offset=".5" stop-color="#d8662f"/><stop offset="1" stop-color="#4a1330"/></linearGradient><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef3ff"/><stop offset="1" stop-color="#4b5478"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="#060716"/><rect width="${w}" height="${h}" fill="url(#a)"/><rect width="${w}" height="${h}" fill="url(#b)"/><rect width="${w}" height="${h}" fill="url(#d)"/><g fill="#fff">${stars}</g><g fill="#cfe8ff">${big}</g>
      ${zod(tall ? w * .6 : w * .72, tall ? h * .1 : h * .12, [[0, 40], [34, 10], [78, 24], [104, -2], [128, 34]])}${zod(tall ? w * .06 : w * .16, tall ? h * .8 : h * .7, [[0, 0], [40, 24], [70, 4], [96, 50], [50, 72], [40, 24]])}
      <circle cx="${f(m[0])}" cy="${f(m[1])}" r="${m[2]}" fill="url(#m)"/><g fill="#39415f" opacity=".45"><circle cx="${f(m[0] - m[2] * .3)}" cy="${f(m[1] - m[2] * .2)}" r="${f(m[2] * .2)}"/><circle cx="${f(m[0] + m[2] * .3)}" cy="${f(m[1] + m[2] * .35)}" r="${f(m[2] * .27)}"/><circle cx="${f(m[0] + m[2] * .25)}" cy="${f(m[1] - m[2] * .45)}" r="${f(m[2] * .12)}"/></g>
      <g transform="translate(${f(p[0])} ${f(p[1])}) rotate(-20)"><ellipse rx="${p[2] * 1.9}" ry="${p[2] * .5}" fill="none" stroke="#e9c48a" stroke-width="${p[2] * .16}" opacity=".85"/><circle r="${p[2]}" fill="url(#p)"/><path d="M${-p[2] * .97} ${-p[2] * .22}Q0 ${p[2] * .1} ${p[2] * .97} ${-p[2] * .22}M${-p[2] * .9} ${p[2] * .42}Q0 ${p[2] * .75} ${p[2] * .9} ${p[2] * .42}" fill="none" stroke="#7d2a24" stroke-width="${p[2] * .12}" opacity=".5"/><path d="M${-p[2] * 1.9} 0A${p[2] * 1.9} ${p[2] * .5} 0 0 0 ${p[2] * 1.9} 0" fill="none" stroke="#f6dcae" stroke-width="${p[2] * .16}"/></g>`;
  }

  // ---------- стадион ----------
  function pitch(w, h) {
    const tall = h > w, W = tall ? h : w, H = tall ? w : h, x = W / 2, y = H / 2, m = 26, bw = W * .15, bh = H * .52, r = Math.min(H * .24, 120), n = 12;
    const line = 'fill="none" stroke="#f2f6ee" stroke-width="4" opacity=".8"', side = s => { const e = s ? W - m : m, d = s ? -1 : 1; return `<path ${line} d="M${f(e)} ${f(y - bh / 2)}h${f(d * bw)}v${f(bh)}h${f(-d * bw)}M${f(e)} ${f(y - bh * .23)}h${f(d * bw * .4)}v${f(bh * .46)}h${f(-d * bw * .4)}M${f(e + d * bw)} ${f(y - bh * .16)}q${f(d * 34)} ${f(bh * .16)} 0 ${f(bh * .32)}M${f(e)} ${m + 16}a16 16 0 0 ${s ? 0 : 1} ${d * 16} -16M${f(e)} ${H - m - 16}a16 16 0 0 ${s ? 1 : 0} ${d * 16} 16"/><circle cx="${f(e + d * bw * .7)}" cy="${f(y)}" r="4" fill="#f2f6ee"/>`; };
    const art = `<rect width="${W}" height="${H}" fill="#14592a"/>${many(n, i => i % 2 ? `<path d="M${f(i * W / n)} 0h${f(W / n)}v${H}h${f(-W / n)}z" fill="#1a6a33"/>` : '')}<path ${line} d="M${m} ${m}H${W - m}V${H - m}H${m}zM${x} ${m}V${H - m}"/><circle ${line} cx="${x}" cy="${y}" r="${f(r)}"/><circle cx="${x}" cy="${y}" r="5" fill="#f2f6ee"/>${side(0)}${side(1)}`;
    const q = [[0, 0], [w, 0], [0, h], [w, h]];
    return `<g ${tall ? `transform="translate(${w}) rotate(90)"` : ''}>${art}</g><defs>${q.map(([a, b], i) => glow('l' + i, a, b, Math.max(w, h) * .42, '#fdffe6', .34)).join('')}<radialGradient id="v" cx=".5" cy=".5" r=".75"><stop offset=".45" stop-color="#021006" stop-opacity="0"/><stop offset="1" stop-color="#021006" stop-opacity=".72"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#v)"/>${q.map((_, i) => `<rect width="${w}" height="${h}" fill="url(#l${i})"/>`).join('')}`;
  }

  // ---------- наргиле: килим и дим ----------
  function lounge(w, h) {
    const x = w / 2, y = h / 2, g = '#e0a84a', c = '#a32345';
    const diamond = (px, py, s, a) => `<path d="M${f(px)} ${f(py - s)}L${f(px + s * .7)} ${f(py)} ${f(px)} ${f(py + s)} ${f(px - s * .7)} ${f(py)}z" ${a}/>`, bor = (o, a) => `<rect x="${o}" y="${o}" width="${w - 2 * o}" height="${h - 2 * o}" ${a}/>`;
    const nx = Math.round((w - 60) / 38), ny = Math.round((h - 60) / 38), edge = many(nx + 1, i => { const px = 30 + i * (w - 60) / nx; return diamond(px, 30, 12, `fill="${i % 2 ? g : c}"`) + diamond(px, h - 30, 12, `fill="${i % 2 ? g : c}"`); }) + many(ny - 1, i => { const py = 30 + (i + 1) * (h - 60) / ny; return diamond(30, py, 12, `fill="${i % 2 ? g : c}"`) + diamond(w - 30, py, 12, `fill="${i % 2 ? g : c}"`); });
    const petal = (px, py, r, n, col) => many(n, i => `<path transform="translate(${f(px)} ${f(py)}) rotate(${i * 360 / n})" d="M0 0Q${f(r * .32)} ${f(-r * .55)} 0 ${f(-r)}Q${f(-r * .32)} ${f(-r * .55)} 0 0z" fill="${col}"/>`), rose = (px, py, r) => petal(px, py, r, 16, '#0f5a5e') + petal(px, py, r * .8, 8, c) + petal(px, py, r * .5, 8, g) + `<circle cx="${f(px)}" cy="${f(py)}" r="${f(r * .13)}" fill="#0a2c33"/>`;
    const m = Math.min(w, h) * .3, smoke = (px, k) => `<path d="M${f(px)} ${h}c-70-${f(h * .2)} 80-${f(h * .3)} 6-${f(h * .5)}s50-${f(h * .24)}-14-${f(h * .44)}" fill="none" stroke="#dff3ef" stroke-width="${k}" stroke-linecap="round" opacity=".08"/>`;
    const hook = (px, py, k, fl) => `<g transform="translate(${f(px)} ${f(py)}) scale(${fl ? -k : k} ${k})"><path d="M8-20c60-20 70 40 34 62s-10 52 26 40" fill="none" stroke="#7a1730" stroke-width="7"/><path d="M8-20c60-20 70 40 34 62s-10 52 26 40" fill="none" stroke="${g}" stroke-width="2" stroke-dasharray="3 7"/><path d="M-11-106h22l-5 14H-6z" fill="#b4532a"/><path d="M-9-113h8v7h-8zM1-114h8v8H1z" fill="#ff8a3c"/><ellipse cy="-90" rx="20" ry="4" fill="${g}"/><path d="M-4-90h8v66h-8z" fill="${g}"/><circle cy="-62" r="8" fill="${g}"/><circle cy="-42" r="6" fill="${g}"/><path d="M-8-24h16c0 14 20 24 20 46 0 14-8 22-14 22h-28c-6 0-14-8-14-22 0-22 20-32 20-46z" fill="#c02649"/><path d="M0-24h8c0 14 20 24 20 46 0 14-8 22-14 22H0z" fill="#8d1434"/><path d="M-26 8q26 10 52 0M-28 24q28 10 56 0" fill="none" stroke="${g}" stroke-width="3"/></g>`;
    const tall = h > w;
    return `<rect width="${w}" height="${h}" fill="#0b2b33"/>${bor(14, `fill="#4a1026"`)}${edge}${bor(48, `fill="#0c363d" stroke="${g}" stroke-width="3"`)}${bor(58, `fill="none" stroke="${c}" stroke-width="2"`)}
      <g opacity=".5">${many(Math.ceil(w / 74), i => many(Math.ceil(h / 74), j => { const px = 74 * i + 37, py = 74 * j + 37; return px > 80 && px < w - 80 && py > 80 && py < h - 80 ? petal(px, py, 15, 4, '#14525a') : ''; }))}</g><g opacity=".72">${rose(x, y, m)}</g>
      <defs>${glow('c', x, y, Math.min(w, h) * .55, '#04161b', .62)}</defs><rect width="${w}" height="${h}" fill="url(#c)"/>${tall ? hook(w * .17, h * .83, .82) + hook(w * .83, h * .83, .82, 1) : hook(w * .09, h * .6, 1.15) + hook(w * .91, h * .6, 1.15, 1)}${smoke(w * .17, 34)}${smoke(w * .83, 34)}${smoke(w * .4, 50)}${smoke(w * .64, 42)}`;
  }

  // ---------- неон ----------
  function neon(w, h) {
    const x = w / 2, hz = h * .56, r = Math.min(w, h) * .3, tall = h > w;
    const grid = many(25, i => `M${f(x)} ${f(hz)}L${f(x + (i - 12) * w * .17)} ${h}`) + many(11, i => { const y = hz + (h - hz) * (i / 10) ** 1.9; return `M0 ${f(y)}H${w}`; });
    let m1 = `M0 ${f(hz)}`; for (let p = 0; p < w; p += w / 14) { const d = Math.abs(p + w / 28 - x) / x; m1 += `L${f(p + w / 28)} ${f(hz - h * (.02 + .16 * d * R(.6, 1)))}L${f(p + w / 14)} ${f(hz - h * .05 * d * R(.3, 1))}`; } m1 += `L${w} ${f(hz)}z`;
    const tube = (s, px, py, k, c) => suit(s, px, py, k, `fill="none" stroke="${c}" stroke-width="5" opacity=".25"`) + suit(s, px, py, k, `fill="none" stroke="${c}" stroke-width="2.200"`) + suit(s, px, py, k, `fill="none" stroke="#fff" stroke-width=".7"`);
    const at = tall ? [[.15, .15], [.85, .2], [.13, .76], [.87, .76]] : [[.09, .24], [.91, .24], [.17, .78], [.83, .78]];
    return `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0624"/><stop offset="1" stop-color="#4b1062"/></linearGradient><linearGradient id="u" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd35c"/><stop offset="1" stop-color="#ff2f8e"/></linearGradient>${glow('c', x, h / 2, Math.min(w, h) * .55, '#07031a', .6)}${glow('g', x, hz, r * 2, '#ff2f8e', .45)}</defs>
      <rect width="${w}" height="${h}" fill="url(#s)"/><g fill="#fff">${many(70, () => `<circle cx="${f(R(0, w))}" cy="${f(R(0, hz))}" r="${f(R(.5, 1.5))}" opacity="${f(R(.3, .9))}"/>`)}</g><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${x}" cy="${f(hz - r * .35)}" r="${f(r)}" fill="url(#u)"/>${many(6, i => `<path d="M${f(x - r)} ${f(hz - r * .4 + i * r * .19)}h${f(r * 2)}v${f(3 + i * 2)}h${f(-r * 2)}z" fill="#3a0d55"/>`)}
      <path d="${m1}" fill="#120733" stroke="#22e0ff" stroke-width="2"/><rect y="${f(hz)}" width="${w}" height="${f(h - hz)}" fill="#0a0422"/><path d="${grid}" fill="none" stroke="#e02fd0" stroke-width="1.800" opacity=".75"/><path d="M0 ${f(hz)}H${w}" stroke="#ff7ad0" stroke-width="3"/><rect width="${w}" height="${h}" fill="url(#c)"/>${at.map(([a, b], i) => tube(i, w * a, h * b, tall ? 62 : 84, i % 2 ? '#ff3b9d' : '#22e0ff')).join('')}`;
  }

  // cloth: страницата, deep: лентите, night: табелките, soft: дребният текст, edge: ивицата под горната лента
  const LIST = [
    { id: 'red', name: 'Червена' }, { id: 'wood', name: 'Дърво' },
    { id: 'track', name: 'Писта', draw: track, v: ['#0c1a11', '#121317', '#050506', '#c9ccd2', 'repeating-linear-gradient(90deg,#c4141f 0 22px,#f1efe9 22px 44px)'] },
    { id: 'heroes', name: 'Герои', draw: heroes, v: ['#0c1030', '#0b0d24', '#04040f', '#b9c3ee', 'radial-gradient(circle,#ffd21f 32%,#0000 36%) 0 0/12px 12px,#d8203a'] },
    { id: 'space', name: 'Космос', draw: space, v: ['#060716', '#080a1c', '#020309', '#b6c4e6', 'linear-gradient(90deg,#7a2bb8,#0f7fa8,#c22f7a,#d8662f)'] },
    { id: 'pitch', name: 'Стадион', draw: pitch, v: ['#07210f', '#08170c', '#020703', '#b9ccb6', 'repeating-linear-gradient(90deg,#f2f6ee 0 14px,#101511 14px 28px)'] },
    { id: 'lounge', name: 'Наргиле', draw: lounge, v: ['#071d23', '#07181d', '#020a0d', '#bcd2cd', 'repeating-linear-gradient(45deg,#e0a84a 0 7px,#7a1730 7px 14px,#0f5a5e 14px 21px)'] },
    { id: 'neon', name: 'Неон', draw: neon, v: ['#0a0624', '#0c0624', '#04020e', '#d0b8ea', 'linear-gradient(90deg,#22e0ff,#ff2f8e,#ffd35c,#ff2f8e,#22e0ff)'] }
  ];
  const uri = (g, w, h) => { seed = 7 + w; return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${g.draw(w, h)}</svg>`)}") center/cover no-repeat`; };
  const st = document.createElement('style');
  st.textContent = LIST.filter(g => g.draw).map(g => { const q = `body.belot[data-cloth=${g.id}]`, [cloth, deep, night, soft, edge] = g.v, p = uri(g, 620, 700), l = uri(g, 1600, 620);
    return `${q}{--cloth:${cloth};--deep:${deep};--night:${night};--soft:${soft};--shade:${night}b8;--edge:${edge}}${q} .table,${q} .poster,.cloths i[data-cloth=${g.id}]{background:${p}}@media(min-aspect-ratio:1/1){${q} .table,${q} .poster{background:${l}}}`; }).join('');
  document.head.append(st);
  window.BelotCloth = { LIST };
})();
