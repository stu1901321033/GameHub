/* Гръбчета на картите, общи за всички игри с карти. Избраното е в CSS променливата --card-back. Рисунките са собствени, без марки и отбори. */
(function () {
  const uri = x => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 150">${x}</svg>`)}") center/100% 100% no-repeat`;
  const check = (x0, y0, cols, rows, s) => { let d = ''; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if ((r + c) % 2) d += `M${x0 + c * s} ${y0 + r * s}h${s}v${s}h-${s}z`; return d; };
  const kerb = x => `<path fill="#fff" d="M${x} 0h9v150h-9z"/><path fill="#e10a17" d="${[0, 1, 2, 3, 4, 5, 6].map(i => `M${x} ${i * 24 - 6}h9v12h-9z`).join('')}"/>`;
  const wheel = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#0c0c10"/><path d="M${x + 2.5} ${y + 5}v${h - 10}" stroke="#ffd21f" stroke-width="1.800"/>`;
  // Болид отгоре върху пистата, с карирана линия на финала.
  const f1 = `<path fill="#3a3d47" d="M0 0h100v150H0z"/>${kerb(0)}${kerb(91)}<path fill="#fff" d="M9 9h82v20.500H9z"/><path fill="#14141a" d="${check(9, 9, 12, 3, 6.833)}"/>
    <path fill="#14141a" opacity=".45" d="M34 44h40l6 98H30z"/>
    ${wheel(20, 58, 13, 24)}${wheel(67, 58, 13, 24)}${wheel(17, 108, 16, 28)}${wheel(67, 108, 16, 28)}
    <path stroke="#14141a" stroke-width="2.600" d="M32 66l14 6M32 74l14 2M68 66l-14 6M68 74l-14 2M32 120h36"/>
    <path fill="#14141a" d="M23 43q27-8 54 0v8q-27-7-54 0z"/><path fill="#ffd21f" d="M23 43h5v9h-5zM72 43h5v9h-5z"/>
    <path fill="#e10a17" d="M46 40h8l3 34q10 4 11 16l-2 26-9 8-1 14H44l-1-14-9-8-2-26q1-12 11-16z"/><path fill="#a80610" d="M50 40h4l3 34q10 4 11 16l-2 26-9 8-1 14h-6z"/>
    <path fill="#fff" d="M48.500 40h3l1.500 30h-6z"/><ellipse cx="50" cy="90" rx="7.500" ry="11" fill="#14141a"/><circle cx="50" cy="91" r="5.200" fill="#ffd21f"/><path d="M46 89h8" stroke="#14141a" stroke-width="2.400"/>
    <path fill="#14141a" d="M26 137h48v8H26z"/><path fill="#e10a17" d="M26 135h5v12h-5zM69 135h5v12h-5z"/>`;
  // Наргиле с дим и маркуч.
  const smoke = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const nargile = `<path fill="#0e3f46" d="M0 0h100v150H0z"/><path fill="none" stroke="#e8b04a" stroke-width="2" d="M7 7h86v136H7z"/><path fill="#e8b04a" d="${[[7, 7], [93, 7], [7, 143], [93, 143]].map(([x, y]) => `M${x} ${y - 6}l6 6-6 6-6-6z`).join('')}"/>
    <g ${smoke} stroke="#cfe9e4"><path stroke-width="5" d="M50 34c-9-6 6-11-2-19"/><path stroke-width="4" opacity=".75" d="M40 32c-13-3-4-12-13-15M60 32c13-3 4-12 13-15"/></g>
    <path ${smoke} stroke="#7a1730" stroke-width="6" d="M56 78c24-10 32 8 24 24s-8 30-22 30"/><path ${smoke} stroke="#e8b04a" stroke-width="1.600" stroke-dasharray="2 5" d="M56 78c24-10 32 8 24 24s-8 30-22 30"/><path ${smoke} stroke="#f6dc9c" stroke-width="4.500" d="M58 132l-9 5"/>
    <path fill="#c4502a" d="M41 40h18l-4 12H45z"/><path fill="#9c3a1b" d="M50 40h9l-4 12h-5z"/><path fill="#ff8a3c" d="M42 35h7v5h-7zM51 34h7v6h-7z"/><ellipse cx="50" cy="54" rx="17" ry="3.600" fill="#e8b04a"/>
    <path fill="#e8b04a" d="M47 55h6v34h-6z"/><path fill="#f6dc9c" d="M47 55h2.200v34H47z"/><g fill="#e8b04a"><ellipse cx="50" cy="64" rx="6.500" ry="4.500"/><circle cx="50" cy="77" r="7"/><path d="M42 87h16v5H42z"/></g><circle cx="47.500" cy="75" r="2" fill="#fff3cf"/>
    <path fill="#c02649" d="M43 92h14c0 10 15 16 15 31 0 9-6 14-10 14H38c-4 0-10-5-10-14 0-15 15-21 15-31z"/><path fill="#8d1434" d="M50 92h7c0 10 15 16 15 31 0 9-6 14-10 14H50z"/><path fill="#f3a5b4" opacity=".8" d="M36 113q-5 7-2 16l3-1q-2-8 3-14z"/>
    <path stroke="#e8b04a" stroke-width="2.400" fill="none" d="M31 114q19 7 38 0M29 125q21 7 42 0"/><path fill="#e8b04a" d="M36 136h28v4H36z"/>`;
  // Розетка от катедрала.
  const seg = (r1, r2, a, b) => { const q = (r, t) => `${(50 + r * Math.cos(t)).toFixed(1)} ${(75 + r * Math.sin(t)).toFixed(1)}`; return `M${q(r1, a)}L${q(r2, a)}A${r2} ${r2} 0 0 1 ${q(r2, b)}L${q(r1, b)}A${r1} ${r1} 0 0 0 ${q(r1, a)}z`; };
  const ring = (n, r1, r2, off, cs) => Array.from({ length: n }, (_, i) => `<path fill="${cs[i % cs.length]}" d="${seg(r1, r2, (i + off) * 2 * Math.PI / n, (i + 1 + off) * 2 * Math.PI / n)}"/>`).join('');
  const gotika = `<path fill="#120d17" d="M0 0h100v150H0z"/><path fill="none" stroke="#8f8794" stroke-width="1.600" d="M6 6h88v138H6zM10 10h80v130H10z"/><g fill="none" stroke="#5b5363" stroke-width="1.600">${[[50, 24], [50, 126]].map(([x, y]) => `<path d="M${x - 12} ${y}a12 12 0 0 1 12-12 12 12 0 0 1 12 12 12 12 0 0 1-12 12 12 12 0 0 1-12-12zM${x} ${y - 12}v24M${x - 12} ${y}h24"/>`).join('')}</g>
    <circle cx="50" cy="75" r="38" fill="#0a070d"/><g stroke="#0a070d" stroke-width="1.800">${ring(16, 25, 36, 0, ['#5e0d1e', '#2a2142', '#9e1128', '#1d3b3c'])}${ring(8, 11, 25, .5, ['#9e1128', '#40305f'])}</g><circle cx="50" cy="75" r="10" fill="#dba84a"/><circle cx="50" cy="75" r="38" fill="none" stroke="#8f8794" stroke-width="1.600"/><path fill="#5e0d1e" d="M50 67l5 8-5 8-5-8z"/>`;
  const LIST = [
    { id: 'gotika', name: 'Розетка', css: uri(gotika) },
    { id: 'shevitsa', name: 'Шевица', css: 'var(--back) center/50% auto' },
    { id: 'f1', name: 'Формула 1', css: uri(f1) },
    { id: 'nargile', name: 'Наргиле', css: uri(nargile) }
  ];
  let now = 'gotika';
  try { now = JSON.parse(localStorage.getItem('cards.back') || localStorage.getItem('belot.back')) || now; } catch {}
  const use = id => { now = (LIST.find(b => b.id === id) || LIST[0]).id; document.documentElement.style.setProperty('--card-back', LIST.find(b => b.id === now).css); };
  use(now);
  window.Backs = { LIST, get: () => now, set(id) { use(id); try { localStorage.setItem('cards.back', JSON.stringify(now)); } catch {} } };
  const st = document.createElement('style'); st.textContent = LIST.map(b => `.bk-${b.id}{background:${b.css}}`).join(''); document.head.append(st);
})();
