/* Рисунки: бои, карти, шевица. */
(function () {
  const SUIT = [
    'M16 2a7 7 0 0 1 5.8 11A7 7 0 1 1 18.2 23q.6 4 3 7H10.8q2.4-3 3-7A7 7 0 1 1 10.2 13 7 7 0 0 1 16 2z',
    'M16 1.5Q21 9 27.500 16 21 23 16 30.500 11 23 4.500 16 11 9 16 1.500z',
    'M16 29.500C6 21 2 16 2 10.500a7 7 0 0 1 14-2.300 7 7 0 0 1 14 2.300C30 16 26 21 16 29.500z',
    'M16 2C21 9 30 13.500 30 20a6.400 6.400 0 0 1-12 3.300q.6 4 3.200 6.700H10.800q2.600-2.700 3.200-6.700A6.400 6.400 0 0 1 2 20C2 13.500 11 9 16 2z'];
  const RANK = ['7', '8', '9', '10', 'В', 'Д', 'К', 'А'];
  const RNAME = ['Седмица', 'Осмица', 'Деветка', 'Десетка', 'Вале', 'Дама', 'Поп', 'Асо'];
  const SNAME = ['спатия', 'каро', 'купа', 'пика'];
  const INK = ['#1d1a22', '#c8102e', '#c8102e', '#1d1a22'];
  const pip = (s, x, y, w, flip) => `<path d="${SUIT[s]}" transform="translate(${x} ${y})${flip ? ' rotate(180)' : ''} scale(${w / 32}) translate(-16 -16)"/>`;
  const PIPS = { 0: [[37, 40], [63, 40], [50, 57.5], [37, 75], [63, 75], [37, 110], [63, 110]], 1: [[37, 40], [63, 40], [50, 57.5], [37, 75], [63, 75], [50, 92.5], [37, 110], [63, 110]],
    2: [[37, 38], [63, 38], [37, 62], [63, 62], [50, 75], [37, 88], [63, 88], [37, 112], [63, 112]], 3: [[37, 38], [63, 38], [50, 50], [37, 62], [63, 62], [37, 88], [63, 88], [50, 100], [37, 112], [63, 112]] };

  // Вале, дама и поп в народна носия.
  const face = '<path d="M41 74h18v16H41z" fill="#dba377"/><ellipse cx="50" cy="62" rx="15" ry="18" fill="#f0c49a"/><path d="M50 44a15 18 0 0 1 0 36z" fill="#e3b083"/><circle cx="44.500" cy="60" r="1.700" fill="#2a1a14"/><circle cx="55.500" cy="60" r="1.700" fill="#2a1a14"/>';
  const shirt = c => `<path d="M14 135q0-36 24-46l12 10 12-10q24 10 24 46z" fill="#fff"/><path d="M14 135q0-36 24-46l4 4-8 42z" fill="${c}"/><path d="M86 135q0-36-24-46l-4 4 8 42z" fill="${c}"/>` +
    [101, 109, 117, 125].map(y => `<path d="M50 ${y - 3.5}l3.500 3.500-3.500 3.500-3.500-3.500z" fill="#c8102e"/><path d="M42.500 ${y - 2}l2 2-2 2-2-2zM57.500 ${y - 2}l2 2-2 2-2-2z" fill="#1d1a22"/>`).join('');
  const COURT = {
    4: c => shirt(c) + face + `<path d="M34 58q-2-16 16-18 18 2 16 18-4-10-16-10t-16 10z" fill="#6b3f22"/><path d="M31 46q4-20 21-19 17 0 18 17-18-7-39 2z" fill="${c}"/><path d="M31 46q18-10 39-2l1 5q-20-7-40 2z" fill="#ffc22e"/><path d="M64 34q10-6 13-18-14 2-16 17z" fill="#3f9b4f"/><path d="M46 71q4 3 8 0" stroke="#a3483a" stroke-width="1.800" fill="none" stroke-linecap="round"/>`,
    5: c => `<path d="M31 60q-8 40-4 60h9l3-55zM69 60q8 40 4 60h-9l-3-55z" fill="#4a2a18"/>` + shirt(c) + face + `<path d="M34 60q-1-14 16-16 17 2 16 16-5-10-16-11-11 1-16 11z" fill="#4a2a18"/><path d="M28 66q-4-38 22-38t22 38q-5-16-22-20-17 4-22 20z" fill="#c8102e"/><path d="M50 28q26 0 22 38-3-10-11-15.500Q62 38 50 28z" fill="#a00c24"/><g fill="#ffc22e"><circle cx="37" cy="41" r="4"/><circle cx="33" cy="47" r="3.500"/><circle cx="40" cy="48" r="0"/></g><circle cx="37" cy="41" r="1.600" fill="#c8102e"/><path d="M46.500 70.500q3.500 4 7 0-3.500-1.800-7 0z" fill="#b3202f"/><g fill="#ffc22e" stroke="#b67f0a" stroke-width=".7">${[38, 44, 50, 56, 62].map((x, i) => `<circle cx="${x}" cy="${[92, 96, 98, 96, 92][i]}" r="3.200"/>`).join('')}</g>`,
    6: c => shirt(c) + face + `<path d="M36 72q14 26 28 0-2 20-14 21-12-1-14-21z" fill="#d9d4cc"/><path d="M50 67q-5-4-10 0-4 3-8 0 3 8 10 7 6 0 8-4 2 4 8 4 7 1 10-7-4 3-8 0-5-4-10 0z" fill="#8b8379"/><path d="M31 53q-3-28 19-29 22 1 19 29-19-7-38 0z" fill="#2b2430"/><path d="M50 24q22 1 19 29-9-3.500-19-3.500z" fill="#17131b"/><path d="M31 53q19-7 38 0v-5q-19-7-38 0z" fill="#ffc22e"/><path d="M50 30l2 4 4.500.5-3.300 3 .9 4.500-4.100-2.200-4.100 2.200.9-4.500-3.300-3 4.500-.5z" fill="#ffc22e"/><path d="M39.500 55l8 1.500M60.500 55l-8 1.500" stroke="#8b8379" stroke-width="2.200" stroke-linecap="round"/>`
  };
  function svg(c) {
    const s = c >> 3, r = c & 7;
    let mid;
    if (r === 7) mid = pip(s, 50, 76, 50);
    else if (r > 3) mid = `<g transform="translate(9 21) scale(.82 .88)">${COURT[r](s === 0 ? '#23577d' : s === 1 ? '#c26a00' : s === 2 ? '#8d1030' : '#2f2a55')}</g>`;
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
  st.setProperty('--back', motif('#b3122c', '#fff8ec', '#1d1a22'));
  st.setProperty('--band', motif('#fff8ec', '#6d0a1c', '#ffc22e'));
  window.Cards = { svg, suitSvg, RANK, RNAME, SNAME, label: c => RNAME[c & 7] + ' ' + SNAME[c >> 3] };
})();
