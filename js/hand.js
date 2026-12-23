/* Подреждане на картите в ръката с влачене, общо за белота и сантасето. Договорът с игрите е в AGENTS.md. */
(function () {
  let key = '', mine = null, redraw = null, drag = null, skip = false;
  const row = () => document.querySelector('.cards'), idOf = e => +e.querySelector('[data-x]').dataset.x;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const Hand = {
    /** Картите в реда на играча. k: кое раздаване е (ново раздаване започва сортирано), auto: сортираните карти, again: прерисува играта. */
    arrange(k, auto, again) {
      if (k !== key) { key = k; mine = null; stop(); }
      redraw = again; if (!mine) return auto;
      mine = mine.filter(c => auto.includes(c)); mine.push(...auto.filter(c => !mine.includes(c))); // новите карти отиват накрая
      return mine.slice();
    },
    /** Бутон „Сортирай“. Стои в блока с фразите до картите и свети само когато има какво да върне. */
    btn: () => `<button class="sortb" data-hand="sort" aria-label="Сортирай картите" title="Сортирай картите" ${mine ? '' : 'disabled'}><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v17M3.500 17.500L7 21l3.500-3.500M14 6h9M14 13h6.500M14 20h4"/></svg></button>`
  };
  function stop() { if (drag && drag.el) drag.el.remove(); document.querySelectorAll('.slot.moving').forEach(e => e.classList.remove('moving')); drag = null; }
  const slotOf = c => [...(row()?.children || [])].find(e => idOf(e) === c);
  function lift(d) {
    const s = slotOf(d.c); if (!s) return stop();
    const b = s.querySelector('.card'), r = b.getBoundingClientRect(); d.on = skip = true; d.w = r.width; d.dx = d.x - r.left; d.dy = d.y - r.top;
    d.el = b.cloneNode(true); d.el.className = 'card carried'; d.el.removeAttribute('data-do'); d.el.setAttribute('aria-hidden', 'true'); d.el.style.width = r.width + 'px'; d.el.style.height = r.height + 'px'; document.body.append(d.el);
    if (!mine) mine = [...row().children].map(idOf);
    try { document.getElementById('app').setPointerCapture(d.id); } catch {}
  }
  function move(d) {
    d.el.style.translate = `${d.cx - d.dx}px ${d.cy - d.dy - 14}px`;
    const box = row(); if (!box) return stop();
    const me = slotOf(d.c); if (!me) return stop(); me.classList.add('moving');
    // Мястото е между картите, чиито видими ивици са вляво и вдясно от влачената.
    const x = d.cx - d.dx + me.offsetWidth / 2, rest = [...box.children].filter(e => e !== me), left = box.getBoundingClientRect(), n = box.children.length, first = box.children[0].getBoundingClientRect().left, step = n > 1 ? (box.children[n - 1].getBoundingClientRect().left - first) / (n - 1) : left.width;
    const at = Math.max(0, Math.min(n - 1, Math.floor((x - first) / step)));
    if ([...box.children].indexOf(me) === at) return;
    box.insertBefore(me, rest[at] || null); [...box.children].forEach((e, i) => e.style.setProperty('--i', i)); mine = [...box.children].map(idOf);
  }
  document.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return; skip = false; if (drag) stop();
    const s = e.target.closest && e.target.closest('.hand .cards .slot, .foot .cards .slot'); if (!s || !redraw) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, c: idOf(s) };
  });
  document.addEventListener('pointermove', e => {
    const d = drag; if (!d || d.id !== e.pointerId || d.end) return;
    if (e.pointerType === 'mouse' && !e.buttons) return drop();
    d.cx = e.clientX; d.cy = e.clientY;
    if (!d.on) { if (Math.hypot(d.cx - d.x, d.cy - d.y) < 9) return; lift(d); if (!drag) return; }
    move(d);
  });
  function drop() {
    const d = drag; if (!d) return; if (!d.on) { drag = null; return; }
    d.end = true; const s = slotOf(d.c), done = () => { if (drag !== d) return; stop(); if (redraw) redraw(); };
    if (!s || still()) return done();
    const r = s.querySelector('.card').getBoundingClientRect(); d.el.animate({ translate: `${r.left}px ${r.top}px` }, { duration: 130, easing: 'ease-out', fill: 'forwards' }).onfinish = done;
  }
  document.addEventListener('pointerup', e => { if (drag && drag.id === e.pointerId) drop(); });
  // Иначе телефонът смята влаченето за замах и изпуска докосването веднага след него.
  document.addEventListener('touchmove', e => { if (drag && drag.on && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointercancel', e => { if (drag && drag.id === e.pointerId) drop(); });
  // Щракването в края на влаченето не играе картата.
  document.addEventListener('click', e => {
    if (skip) { skip = false; if (e.target.closest && e.target.closest('.cards')) { e.stopPropagation(); e.preventDefault(); return; } }
    if (e.target.closest && e.target.closest('[data-hand=sort]')) { mine = null; if (redraw) redraw(); }
  }, true);
  window.Hand = Hand;
})();
