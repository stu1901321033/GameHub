/* Рисунки: бои, карти, шевица. */
(function () {
  const SUIT = [
    'M16 2a7 7 0 0 1 5.8 11A7 7 0 1 1 18.2 23q.6 4 3 7H10.8q2.4-3 3-7A7 7 0 1 1 10.2 13 7 7 0 0 1 16 2z',
    'M16 1.5Q21 9 27.500 16 21 23 16 30.500 11 23 4.500 16 11 9 16 1.500z',
    'M16 29.500C6 21 2 16 2 10.500a7 7 0 0 1 14-2.300 7 7 0 0 1 14 2.300C30 16 26 21 16 29.500z',
    'M16 2C21 9 30 13.500 30 20a6.400 6.400 0 0 1-12 3.300q.6 4 3.200 6.700H10.800q2.600-2.700 3.200-6.700A6.400 6.400 0 0 1 2 20C2 13.500 11 9 16 2z'];
  const RANK = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const RNAME = ['Седмица', 'Осмица', 'Деветка', 'Десетка', 'Вале', 'Дама', 'Поп', 'Асо'];
  const SNAME = ['спатия', 'каро', 'купа', 'пика'];
  const INK = ['#17121b', '#9e1128', '#9e1128', '#17121b'];
  const pip = (s, x, y, w, flip) => `<path d="${SUIT[s]}" transform="translate(${x} ${y})${flip ? ' rotate(180)' : ''} scale(${w / 32}) translate(-16 -16)"/>`;
  const PIPS = { 0: [[37, 40], [63, 40], [50, 57.5], [37, 75], [63, 75], [37, 110], [63, 110]], 1: [[37, 40], [63, 40], [50, 57.5], [37, 75], [63, 75], [50, 92.5], [37, 110], [63, 110]],
    2: [[37, 38], [63, 38], [37, 62], [63, 62], [50, 75], [37, 88], [63, 88], [37, 112], [63, 112]], 3: [[37, 38], [63, 38], [50, 50], [37, 62], [63, 62], [37, 88], [63, 88], [50, 100], [37, 112], [63, 112]] };

  // Вале, дама и поп: класически, двуглави, в рамка.
  const COAT = ['#1d3b3c', '#54290f', '#7a1226', '#2a2142'], f = x => +x.toFixed(1), many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  function court(r, s) {
    const c = COAT[s], g = '#dba84a', red = '#b3152f', blk = '#17121b', skin = '#f3ddc8', o = `stroke="${blk}" stroke-width="1.100" stroke-linejoin="round"`;
    const robe = `<path d="M18 75V68q6-13 24-17l8 6 8-6q18 4 24 17v7z" fill="${c}" ${o}/><path d="M42 51l8 24 8-24-8 6z" fill="${g}" ${o}/>${many(3, i => `<path d="M50 ${59 + i * 5.500}l2.200 2.600-2.200 2.600-2.200-2.600z" fill="${red}"/>`)}<path d="M18 71q9-12 21-18l5 22H18z" fill="${red}" ${o}/><path d="M82 71q-9-12-21-18l-5 22h26z" fill="${red}" ${o}/>${many(4, i => `<path d="M${22 + i * 5} ${69 - i * 4}l${Math.min(9, 6 + i * 4) / 3} ${Math.min(9, 6 + i * 4)}M${78 - i * 5} ${69 - i * 4}l${-Math.min(9, 6 + i * 4) / 3} ${Math.min(9, 6 + i * 4)}" stroke="${g}" stroke-width="1.700"/>`)}<path d="M34 55q8-5 16 3 8-8 16-3l-4 5q-7-3-12 4-5-7-12-4z" fill="#fff" ${o}/>${many(5, i => `<circle cx="${38 + i * 6}" cy="${57 + (i === 2 ? 2.500 : 0)}" r=".9" fill="${blk}"/>`)}`;
    const eyes = `<path d="M43.500 38.500q2.200-1.800 4.400 0M52.100 38.500q2.200-1.800 4.400 0" fill="none" stroke="${blk}" stroke-width=".9"/><circle cx="45.800" cy="39.300" r=".9" fill="${blk}"/><circle cx="54.200" cy="39.300" r=".9" fill="${blk}"/><path d="M43 36.200q2.600-1.700 5-.3M57 36.200q-2.600-1.700-5-.3M50 39.500v4.300l-1.500.8" fill="none" stroke="${blk}" stroke-width=".8"/>`;
    const face = `<path d="M41 34q0-5 9-5t9 5v8q-1 9-9 11-8-2-9-11z" fill="${skin}" ${o}/>${eyes}`, lips = `<path d="M47.600 47.400q2.400-1.300 4.800 0-2.400 2-4.800 0z" fill="${red}"/>`;
    const curl = (x, d) => many(3, i => `<path d="M${x} ${34 + i * 5.500}q${d * 7} -1 ${d * 6} 3.500t${d * -5} 1.500" fill="#e2b04a" ${o}/>`);
    const crown = (h, tips) => `<path d="M38 31L36 ${31 - h}l6 ${h * .45} 8-${h * .72} 8 ${h * .72} 6-${h * .45}-2 ${h}q-12-3-24 0z" fill="${g}" ${o}/><path d="M38 31q12-3 24 0v2.500q-12-3-24 0z" fill="${red}" ${o}/>${tips.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.700" fill="${red}" ${o}/>`).join('')}`;
    const fig = r === 4 ? `<path d="M75 75V20" stroke="${blk}" stroke-width="2.600"/><path d="M75 75V20" stroke="${g}" stroke-width="1.300"/><path d="M75 17l4 9-4 5-4-5zM70 31q-7 1-6 9 5-5 11-4 6-1 7 3 0-8-7-8z" fill="#c9ced8" ${o}/>${robe}${curl(41.500, -1)}${curl(58.500, 1)}${face}${lips}<path d="M37 32q0-9 13-9t13 9q-13-4-26 0z" fill="${red}" ${o}/><path d="M37 32q13-4 26 0v3q-13-4-26 0z" fill="${g}" ${o}/><path d="M60 26q8-9 5-9-6 1-9 7z" fill="#fff" ${o}/>`
      : r === 5 ? `<path d="M37 32q-6 14-3 27h32q3-13-3-27z" fill="#3a1c22" ${o}/>${robe}${face}${lips}<circle cx="44" cy="44.500" r="1.300" fill="#e58a80" opacity=".6"/><circle cx="56" cy="44.500" r="1.300" fill="#e58a80" opacity=".6"/>${crown(11, [[36, 20], [50, 23], [64, 20]])}<path d="M27 72q-1-8 1-14" stroke="#2f6b3a" stroke-width="1.600" fill="none"/>${many(5, i => `<circle cx="${f(28 + 3.600 * Math.cos(i * 1.257))}" cy="${f(54 + 3.600 * Math.sin(i * 1.257))}" r="2.600" fill="#fff" ${o}/>`)}<circle cx="28" cy="54" r="2" fill="${g}"/>`
      : `<path d="M26 75V24" stroke="${blk}" stroke-width="5"/><path d="M26 75V24" stroke="#d7dbe4" stroke-width="3"/><path d="M26 17l2.500 8h-5z" fill="#d7dbe4" ${o}/><path d="M19 62h14v3H19z" fill="${g}" ${o}/>${robe}${curl(41.500, -1)}${curl(58.500, 1)}${face}<path d="M41 42q0 17 9 19 9-2 9-19-3 5-9 5t-9-5z" fill="#e2b04a" ${o}/><path d="M44 46q3-3 6-.8 3-2.200 6 .8-3 2-6 .6-3 1.400-6-.6z" fill="#c08a2e" ${o}/>${crown(13, [[36, 18], [50, 21.500], [64, 18]])}`;
    return `<rect x="18" y="16" width="64" height="118" fill="#fbf5e8" stroke="${INK[s]}" stroke-width="1.200"/><g>${fig}</g><g transform="rotate(180 50 75)">${fig}</g><path d="M18 75h64" stroke="${INK[s]}" stroke-width="1"/>`;
  }
  function svg(c) {
    const s = c >> 3, r = c & 7;
    let mid;
    if (r === 7) mid = pip(s, 50, 76, 50);
    else if (r > 3) mid = `<g transform="translate(9 13.500) scale(.82)">${court(r, s)}</g>`;
    else mid = PIPS[r].map(([x, y]) => pip(s, x, y, 16, y > 75)).join('');
    const corner = `<text x="${r === 3 ? 3 : 7}" y="27" font-size="27" letter-spacing="${r === 3 ? -3 : 0}">${RANK[r]}</text>${pip(s, 14, 39, 17)}`;
    return `<svg viewBox="0 0 100 150" aria-hidden="true" fill="${INK[s]}">${mid}<g>${corner}</g><g transform="rotate(180 50 75)">${corner}</g></svg>`;
  }
  const suitSvg = s => `<svg class="su" viewBox="0 0 32 32" aria-hidden="true" fill="${INK[s]}"><path d="${SUIT[s]}"/></svg>`;

  // Шевица: огледален кръстат бод, плочка 16×16.
  function motif(fg, bg, acc) {
    let p = '', q = '';
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
      const a = Math.abs(x - 8), b = Math.abs(y - 8), d = a + b, cell = `M${x} ${y}h1v1h-1z`;
      if (d === 8 || d === 5 || (a === b && d >= 10) || (d === 14) || (d === 11 && Math.abs(a - b) === 3)) p += cell;
      else if (d <= 1 || (d === 3 && a && b)) q += cell;
    }
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="${bg}" d="M0 0h16v16H0z"/><path fill="${fg}" d="${p}"/><path fill="${acc}" d="${q}"/></svg>`)}")`;
  }
  const st = document.documentElement.style;
  st.setProperty('--back', motif('#8d1026', '#e9dfcc', '#17121b'));
  st.setProperty('--band', motif('#a8998a', '#130a0f', '#b3152f'));
  /** Ред на боите в ръката: черна, червена, черна, червена, когато може. last: боя, която по възможност е най-вдясно. */
  function order(hand, last) {
    const have = [0, 1, 3, 2].filter(s => hand.some(c => c >> 3 === s)), red = s => s === 1 || s === 2; let best = have, top = Infinity;
    (function go(done, rest) {
      if (!rest.length) { let v = 0; done.forEach((s, i) => { if (i && red(s) === red(done[i - 1])) v += 100; v += Math.abs(have.indexOf(s) - i); }); if (have.includes(last) && done[done.length - 1] !== last) v += 50; if (v < top) { top = v; best = done; } return; }
      rest.forEach((s, i) => go([...done, s], rest.filter((_, k) => k !== i)));
    })([], have);
    return best;
  }
  window.Cards = { order, SUIT, svg, suitSvg, RANK, RNAME, SNAME, label: c => RNAME[c & 7] + ' ' + SNAME[c >> 3] };
})();
