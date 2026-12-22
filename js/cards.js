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

  // Вале, дама и поп като от стара хроника: висока яка, сребро и кръв.
  const face = '<path d="M42 74h16v16H42z" fill="#a98f86"/><ellipse cx="50" cy="62" rx="14.500" ry="18" fill="#e4d5c8"/><path d="M50 44a14.500 18 0 0 1 0 36z" fill="#c9b6ab"/><path d="M39.500 55.500l8.500 1.500M60.500 55.500L52 57" stroke="#4a3c40" stroke-width="1.500" stroke-linecap="round"/><path d="M41 60q3.500-3 7 0-3.500 2.500-7 0zM52 60q3.500-3 7 0-3.500 2.500-7 0z" fill="#fff"/><circle cx="44.700" cy="60" r="1.600" fill="#17121b"/><circle cx="55.300" cy="60" r="1.600" fill="#17121b"/>';
  const coat = c => `<path d="M12 135q0-36 26-46l12 9 12-9q26 10 26 46z" fill="${c}"/><path d="M50 98l12-9q26 10 26 46H50z" fill="#000" opacity=".28"/><path d="M41 90h18l5 45H36z" fill="#efe6d4"/><path d="M50 90h9l5 45H50z" fill="#d3c7b2"/>` +
    [103, 112, 121, 130].map(y => `<path d="M50 ${y - 4}l4 4-4 4-4-4z" fill="#9e1128"/>`).join('') +
    `<path d="M40 88L22 74l4 27 14 6zM60 88l18-14-4 27-14 6z" fill="#17121b"/><path d="M40 90L26 79l3 19 10 5zM60 90l14-11-3 19-10 5z" fill="#9e1128"/>`;
  const jewel = (x, y, r = 2.6) => `<path d="M${x} ${y - r * 1.4}l${r} ${r * 1.4}-${r} ${r * 1.4}-${r}-${r * 1.4}z" fill="#c4152f"/>`;
  const COURT = {
    4: c => coat(c) + `<path d="M33 66q-6-26 17-26t17 26l-4 8q-1-20-13-20t-13 20z" fill="#2b2130"/>` + face + `<path d="M35.500 58q-1-13 14.500-15 15.500 2 14.500 15-5-8-14.500-9-9.500 1-14.500 9z" fill="#2b2130"/><path d="M29 47q3-22 22-21 20 0 21 19-20-9-43 2z" fill="#17121b"/><path d="M29 47q20-11 43-2l.500 4.500q-22-8-43 2.500z" fill="#9e1128"/><path d="M66 36q16-6 20-26-18 3-24 24z" fill="#6f7488"/><path d="M66 36q10-12 20-26-8 14-17 27z" fill="#a9aec0"/><path d="M46 71.500q4 2 8-.500" stroke="#7a3a3a" stroke-width="1.700" fill="none" stroke-linecap="round"/>`,
    5: c => `<path d="M50 24Q24 26 27 62q-1 30-9 50l20-10 5-40zM50 24q26 2 23 38 1 30 9 50l-20-10-5-40z" fill="#17121b"/>` + coat(c) + `<path d="M34 64q-3-24 16-24t16 24l-2 14q0-24-14-25-14 1-14 25z" fill="#3a1c22"/>` + face + `<path d="M28 68q-5-42 22-42t22 42q-4-18-22-24-18 6-22 24z" fill="#17121b"/><path d="M50 26q27 0 22 42-3-14-12-19.500Q61 36 50 26z" fill="#000" opacity=".4"/><path d="M33 42l3-13 6 8 8-14 8 14 6-8 3 13q-17-8-34 0z" fill="#c3c7d4"/><path d="M50 23l8 14 6-8 3 13q-8-4-17-4z" fill="#8f94a8"/>${jewel(50, 34)}<path d="M46 71q4-2.500 8 0-4 4-8 0z" fill="#9e1128"/><path d="M42 84q8 5 16 0" stroke="#c3c7d4" stroke-width="1.600" fill="none"/>${jewel(50, 91, 3)}`,
    6: c => `<path d="M32 50q-6 30-2 46h12V52zM68 50q6 30 2 46H58V52z" fill="#8b8792"/>` + coat(c) + face + `<path d="M35.500 66q-1 32 14.500 40 15.500-8 14.500-40-7 7-14.500 7t-14.500-7z" fill="#a5a1ac"/><path d="M50 73q7.500 0 14.500-7 1 32-14.500 40z" fill="#85818d"/><path d="M50 68q-6-4-12 1 6 5 12 1 6 4 12-1-6-5-12-1z" fill="#6d6975"/><path d="M29 50l-3-25 11 10 5-15 8 12 8-12 5 15 11-10-3 25q-21-8-42 0z" fill="#b3b8c8"/><path d="M50 32l8-12 5 15 11-10-3 25q-10-4-21-4z" fill="#7f859b"/><path d="M29 50q21-8 42 0v-5q-21-8-42 0z" fill="#4b4f61"/>${jewel(50, 43.500, 3)}${jewel(37, 45.500, 2)}${jewel(63, 45.500, 2)}`
  };
  function svg(c) {
    const s = c >> 3, r = c & 7;
    let mid;
    if (r === 7) mid = pip(s, 50, 76, 50);
    else if (r > 3) mid = `<g transform="translate(9 21) scale(.82 .88)">${COURT[r](s === 0 ? '#1d3b3c' : s === 1 ? '#54290f' : s === 2 ? '#5e0d1e' : '#2a2142')}</g>`;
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
  window.Cards = { SUIT, svg, suitSvg, RANK, RNAME, SNAME, label: c => RNAME[c & 7] + ' ' + SNAME[c >> 3] };
})();
