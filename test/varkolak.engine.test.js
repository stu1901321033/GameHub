const test = require('node:test'), assert = require('node:assert');
const V = require('../games/varkolak/engine.js'), Bot = require('../games/varkolak/bot.js');

/** Игра с точно тези роли по места, без събития, в първата нощ. */
function game(roles, n = 1) {
  const G = V.create(roles.split(' '), { ev: false }); roles.split(' ').forEach((r, i) => G.pl[i].r = r); G.mayor = 99;
  V.force(G); assert.equal(G.ph, 'night'); while (G.n < n) skip(G); return G;
}
/** Нощ: { място: [избори] }, останалите пропускат. */
function night(G, p, p2) {
  // Глутницата първо се договаря: първият избор е предложението, а вторият на Алфа вълка е неговата жертва.
  for (const s of V.hunters(G)) if (p[s]) { V.act(G, s, { k: 'prop', tk: G.tk, t: p[s][0] }); if (G.pl[s].r === 'alfa') p = { ...p, [s]: p[s].slice(1) }; }
  const go = q => { for (const s of V.waiting(G)) { const x = q[s] ?? []; V.act(G, s, { k: 'pick', tk: G.tk, t: Array.isArray(x) ? x : [], y: x === true }); } };
  const n = G.n, tk = G.tk; if (G.ph !== 'night') return; go(p); if (G.tk === tk) V.force(G); if (G.ph === 'night' && G.step === 2 && G.n === n) p2 ? go(p2) : V.force(G);
}
const until = (G, ph) => { for (let i = 0; i < 30 && ![].concat(ph, 'over').includes(G.ph); i++) V.force(G); return G; };
function skip(G) { night(G, {}); const n = G.n; while (G.n === n && G.ph !== 'over') V.force(G); }
/** Селото гласува два пъти за t. */
function exile(G, t) { until(G, 'vote'); for (let r = 0; r < 2; r++) { until(G, 'vote'); V.waiting(G).forEach(s => V.act(G, s, { k: 'vote', tk: G.tk, t: s === t ? null : t })); V.force(G); if (r === 0) assert.equal(G.ph, 'defend'); } }
const live = G => V.alive(G).map(i => i.toString(36)).join(''), S = 'selyanin', pad = k => Array(k).fill(S).join(' ');
const notes = (G, s, k) => G.notes[s].filter(x => x[1] === k);

test('върколакът убива, ролята се открива', () => {
  const G = game('varkolak ' + pad(6)); night(G, { 0: [3] });
  assert.equal(live(G), '012456'); assert.equal(V.view(G).pl[3].r, S); assert.equal(V.view(G).pl[0].r, undefined);
});
test('Пазител, Лечител, Старец, Спасител и Миньор', () => {
  let G = game('varkolak pazitel ' + pad(5)); night(G, { 0: [3], 1: [3] }); assert.equal(G.pl[3].a, 1);
  G = game('varkolak lechitel ' + pad(5)); night(G, { 0: [1], 1: [1] }); assert.equal(G.pl[1].a, 1);
  until(G, 'night'); assert.ok(!V.ask(G, 1).sl[0].includes(1), 'не може един и същ две нощи подред');
  for (const r of ['starets', 'spasitel']) { G = game(`varkolak ${r} ` + pad(6)); night(G, { 0: [1] }); assert.equal(G.pl[1].a, 1); until(G, 'night'); night(G, { 0: [1] }); assert.equal(G.pl[1].a, 0); }
  G = game('varkolak minyor ' + pad(5)); night(G, { 0: [1] }); assert.equal(G.pl[1].a, 1); exile(G, 1); assert.equal(G.pl[1].a, 0);
});
test('Магьосницата спасява и убива, всяка отвара е за веднъж', () => {
  const G = game('varkolak magyosnitsa varkolak ' + pad(7)); night(G, { 0: [4], 2: [4] }, { 1: [4, 5] });
  assert.equal(G.pl[4].a, 1); assert.equal(G.pl[5].a, 0); until(G, 'night'); night(G, { 0: [4], 2: [4] }); assert.equal(G.pl[4].a, 0); assert.notEqual(G.ph, 'night');
});
test('Спасителят умира вместо жертвата', () => {
  const G = game('varkolak spasitel ' + pad(6)); night(G, { 0: [4] }, { 1: [4] }); assert.equal(G.pl[4].a, 1); assert.equal(G.pl[1].a, 0);
});
test('Ясновидка, Пророк и Ловец на вещици', () => {
  const G = game('varkolak yasnovidka prorok lovveshtitsi ' + pad(5)); night(G, { 0: [1], 1: [0], 3: [0] });
  assert.deepEqual(notes(G, 1, 's'), [[1, 's', 0, 'varkolak']]); assert.deepEqual(notes(G, 3, 'e'), [[1, 'e', 0, 1]]);
  assert.equal(notes(G, 2, 'p').length, 1); until(G, 'night'); assert.equal(V.ask(G, 2).k, 'yasnovidka');
});
test('Вещицата пречи, каруцата пренасочва', () => {
  let G = game('varkolak veshtitsa ' + pad(5)); night(G, { 0: [3], 1: [0] }); assert.equal(live(G).length, 7); assert.equal(notes(G, 0, 'b').length, 1);
  G = game('varkolak kolar ' + pad(5)); night(G, { 0: [3], 1: [3, 4] }); assert.equal(live(G), '012356');
});
test('влюбените умират заедно; Циганката действа само в първата нощ', () => {
  const G = game('varkolak tsiganka ' + pad(8)); night(G, { 0: [4], 1: [4, 6] }); assert.equal(G.pl[6].a, 0); assert.equal(G.pl[4].a, 0); until(G, 'night'); assert.equal(V.ask(G, 1).k, 'idle');
});
test('Ловецът стреля, ако е убит, но не и ако е изгонен', () => {
  let G = game('varkolak varkolak lovets ' + pad(6)); night(G, { 0: [2], 1: [2] }); until(G, 'react'); assert.deepEqual(V.waiting(G), [2]);
  assert.ok(V.act(G, 2, { k: 'pick', tk: G.tk, t: [0] })); assert.equal(G.pl[0].a, 0);
  G = game('varkolak lovets ' + pad(6)); night(G, {}); exile(G, 1); V.force(G); assert.notEqual(G.ph, 'react');
});
test('Кинолог, Прокажен и Сянка', () => {
  let G = game('varkolak varkolak kinolog ' + pad(6)); night(G, { 0: [2], 1: [2] }); assert.equal(G.pl[0].a + G.pl[1].a, 1);
  G = game('varkolak prokazhen ' + pad(8)); night(G, { 0: [1] }); until(G, 'night'); assert.equal(V.ask(G, 0).k, 'sick');
  G = game('varkolak syanka ' + pad(6)); night(G, { 0: [1], 1: [4] }); assert.equal(live(G).length, 8); until(G, 'night'); night(G, { 0: [4], 1: [4] }); assert.equal(G.pl[1].a, 0);
});
test('Адвокатът пази от изгонване, Крадецът взема глас, Зъболекарят мълчание', () => {
  const G = game('varkolak advokat kradets zabolekar ' + pad(6)); night(G, { 1: [5], 2: [6], 3: [7] }); until(G, 'day');
  assert.ok(!V.act(G, 7, { k: 'say', x: { k: 'text', x: 'ехо' } })); assert.ok(V.act(G, 6, { k: 'say', x: { k: 'text', x: 'ехо' } }));
  until(G, 'vote'); assert.ok(!V.waiting(G).includes(6)); exile(G, 5); assert.equal(G.pl[5].a, 1); assert.ok(G.log.some(l => l.k === 'law'));
});
test('изгонени Старец и Принцеса отнемат силите', () => {
  for (const [r, back] of [['starets', 1], ['printsesa', 0]]) {
    const G = game(`varkolak yasnovidka ${r} ` + pad(8)); night(G, {}); exile(G, 2); until(G, 'night'); assert.equal(V.ask(G, 1).k, 'idle'); skip(G); assert.equal(V.ask(G, 1).k, back ? 'yasnovidka' : 'idle');
  }
});
test('Наемният убиец взема някого, Мъртвецът гласува, Лорд де Грей носи второ гласуване', () => {
  let G = game('varkolak ubiets ' + pad(8)); night(G, {}); exile(G, 1); V.force(G); assert.equal(G.ph, 'react'); V.act(G, 1, { k: 'pick', tk: G.tk, t: [5] }); assert.equal(G.pl[5].a, 0);
  G = game('varkolak martvets ' + pad(7)); night(G, { 0: [1] }); until(G, 'vote'); assert.ok(V.waiting(G).includes(1));
  G = game('varkolak lord ' + pad(8)); night(G, { 0: [1] }); exile(G, 4); until(G, 'vote'); assert.equal(G.n, 1); assert.equal(G.vote.k, 'last');
  V.waiting(G).forEach((s, i) => V.act(G, s, { k: 'vote', tk: G.tk, t: i % 2 ? 5 : 6 })); if (V.waiting(G).length) V.force(G);
});
test('Ханджия: три дни, после печелят върколаците', () => {
  const G = game('varkolak hanjiya ' + pad(10)); night(G, { 0: [1] }); assert.equal(G.inn, 3); while (G.ph !== 'over') G.ph === 'night' ? night(G, {}) : V.force(G);
  assert.equal(G.win.k, 'wolf'); assert.equal(G.n, 3);
});
test('господин Лентили изправя двама', () => {
  const G = game('varkolak lentili ' + pad(6)); night(G, {}); until(G, 'day'); assert.ok(V.act(G, 1, { k: 'pick', tk: G.tk, t: [3, 4] })); assert.equal(G.ph, 'vote'); assert.deepEqual(G.vote.cand, [3, 4]); V.force(G); V.force(G); until(G, ['vote', 'night']); assert.equal(G.ph, 'night', 'само едно гласуване');
});
test('вампири: от втората нощ, през нощ без Иконом, не хапят върколаци', () => {
  let G = game('vampir varkolak ' + pad(9)); assert.equal(V.ask(G, 0).k, 'idle'); skip(G); assert.equal(V.ask(G, 0).k, 'vampir'); night(G, { 0: [1] }); assert.equal(G.pl[1].a, 1); until(G, 'night'); assert.equal(V.ask(G, 0).k, 'idle');
  G = game('vampir ikonom ' + pad(9), 3); assert.equal(V.ask(G, 0).k, 'vampir');
});
test('Месарят скрива картата и отнема изстрела на Ловеца', () => {
  const G = game('varkolak vampir mesar lovets ' + pad(9)); night(G, { 0: [3], 2: [3] }); assert.equal(G.pl[3].a, 0); assert.equal(V.view(G).pl[3].r, undefined); V.force(G); assert.notEqual(G.ph, 'react');
});
test('Алфа вълкът убива и сам, но глутницата не може да го убие', () => {
  const G = game('varkolak alfa ' + pad(9)); assert.ok(!(V.priv(G, 0).h.sl >> 1 & 1)); night(G, { 0: [4], 1: [4, 5] }); assert.equal(live(G).length, 9);
});
test('глутницата се познава и напада само при съгласие на две трети', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(V.need), [1, 2, 2, 3, 4, 4]);
  const G = game('varkolak varkolak varkolak cheren ' + pad(8)), pr = (s, t) => V.act(G, s, { k: 'prop', tk: G.tk, t });
  for (const s of [0, 1, 2, 3]) assert.equal(V.priv(G, s).m, 0b1111 & ~(1 << s), 'познават се'); assert.equal(V.priv(G, 5).m, undefined);
  assert.ok(pr(0, 6)); assert.deepEqual(V.priv(G, 1).h.p, { 0: 6 }); assert.deepEqual(V.priv(G, 3).h.p, { 0: 6 }, 'Черният ясновидец вижда предложенията'); assert.equal(V.priv(G, 5).h, undefined);
  assert.ok(!JSON.stringify(V.view(G)).includes('prop'), 'селото не ги вижда');
  assert.ok(!pr(3, 6), 'но не гласува'); assert.ok(!pr(5, 6)); assert.ok(!pr(1, 2), 'не нападат свой'); assert.ok(!pr(0, 6), 'един не може два пъти');
  assert.ok(pr(1, 7)); assert.equal(G.deal.length, 0); assert.ok(pr(0, null)); assert.ok(pr(0, 7)); assert.deepEqual(G.deal, [7]); assert.ok(!pr(2, 8), 'решено е');
  while (G.ph === 'night') V.force(G); assert.equal(G.pl[7].a, 0); assert.equal(live(G).length, 11);
});
test('без съгласие няма жертва; може и да се разберат да не нападат', () => {
  let G = game('varkolak varkolak varkolak ' + pad(8)); night(G, { 0: [4], 1: [5], 2: [6] }); assert.equal(live(G).length, 11);
  G = game('varkolak varkolak ' + pad(8)); night(G, { 0: [-1], 1: [-1] }); assert.equal(live(G).length, 10); assert.notEqual(G.ph, 'night');
});
test('в Дълга нощ глутницата се договаря за двама', () => {
  const G = game('varkolak varkolak ' + pad(9)); G.fx.dalga = 1; for (const t of [4, 5]) for (const s of [0, 1]) assert.ok(V.act(G, s, { k: 'prop', tk: G.tk, t })); assert.deepEqual(G.deal, [4, 5]); while (G.ph === 'night') V.force(G); assert.equal(live(G).length, 9);
});
test('Кмет е допълнителна карта: може да се махне и не променя ролята', () => {
  assert.ok(!('kmet' in V.ROLES));
  for (const mayor of [true, false]) for (let g = 0; g < 25; g++) {
    const G = V.create(V.deck('classic', 10), { mayor }), r0 = G.pl.map(p => p.r).join(); let c = 0, any = false;
    while (G.ph !== 'over') { assert.ok(++c < 5000); any ||= G.mayor >= 0; const w = V.waiting(G); if (!w.length) { V.force(G); continue; } for (const s of w) { if (!V.waiting(G).includes(s)) break; V.act(G, s, Bot.move(V.view(G), V.priv(G, s), s)); } }
    assert.equal(any, mayor); assert.equal(G.pl.map(p => p.r).join(), r0); if (!mayor) assert.ok(!G.seenEv.some(e => ['izbori', 'tishina'].includes(e)));
  }
});
test('победи: село, глутница, Жокер, Бард', () => {
  let G = game('varkolak ' + pad(6)); night(G, {}); exile(G, 0); until(G, 'over'); assert.equal(G.win.k, 'good');
  G = game('varkolak ' + pad(5)); while (G.ph !== 'over') G.ph === 'night' ? night(G, { 0: [V.alive(G).at(-1)] }) : V.force(G); assert.equal(G.win.k, 'wolf'); assert.equal(live(G).length, 2);
  G = game('varkolak zhoker ' + pad(6)); night(G, {}); exile(G, 1); assert.deepEqual(G.win, { k: 'joker', w: [1] });
  G = game('varkolak bard ' + pad(4)); let t = [0, 2, 3, 4, 5]; while (G.ph !== 'over') G.ph === 'night' ? night(G, { 1: [t.shift()] }) : V.force(G); assert.equal(G.win.k, 'bard');
});
test('кметът решава при равенство, иначе никой не е изгонен', () => {
  for (const m of [1, 0]) {
    const G = game('varkolak ' + pad(5)); night(G, {}); G.mayor = m ? 2 : 99; until(G, 'vote');
    [3, 3, 3, 4, 4, 4].forEach((t, s) => V.act(G, s, { k: 'vote', tk: G.tk, t })); assert.deepEqual(G.vote.top, m ? [3] : []);
  }
});
test('стари, чужди и невъзможни ходове се отхвърлят', () => {
  const G = game('varkolak ' + pad(6)), tk = G.tk; assert.ok(!V.act(G, 2, { k: 'pick', tk: tk - 1, t: [1] })); assert.ok(V.act(G, 2, { k: 'pick', tk, t: [2] })); assert.deepEqual(G.done[2].t, [null]);
  assert.ok(!V.act(G, 2, { k: 'pick', tk, t: [1] })); assert.ok(!V.act(G, 0, { k: 'pick', tk, t: [1] })); assert.ok(!V.act(G, 0, { k: 'prop', tk: tk - 1, t: 1 })); assert.ok(!V.act(G, 0, { k: 'prop', tk, t: '1' })); assert.ok(!V.act(G, 77, { k: 'pick', tk, t: [1] })); assert.ok(!V.act(G, 1, { k: 'say', x: { k: 'text', x: 'нощем' } })); assert.ok(!V.act(G, 1, { k: 'vote', tk, t: 0 }));
});
test('общият изглед не издава тайни', () => {
  const G = game('varkolak yasnovidka magyosnitsa tsiganka bard ' + pad(6)); night(G, { 0: [6], 1: [0], 3: [5, 7], 4: [8] }, {}); until(G, 'day');
  const t = JSON.stringify(V.view(G)); for (const k of ['notes', 'love', 'charm', 'doom', 'host']) assert.ok(!t.includes(`"${k}"`)); assert.equal(V.view(G).pl.filter(p => p.r).length, G.pl.filter(p => !p.a).length);
  assert.equal(V.priv(G, 7).all, undefined); assert.equal(V.priv(G, 1).m, undefined);
});
test('всички колоди стават и цели игри между ботове свършват', () => {
  const seen = new Set(), ev = new Set(), wins = new Set();
  for (const k in V.DECKS) for (let n = V.DECKS[k].min; n <= V.MAX; n++) for (let g = 0; g < 5; g++) {
    const d = V.deck(k, n); assert.equal(V.deckError(d, n), '', `${k} ${n} ${d}`); d.forEach(r => seen.add(r));
    const G = V.create(d); let c = 0;
    while (G.ph !== 'over') {
      assert.ok(++c < 5000, 'безкрайна игра'); const w = V.waiting(G); if (!w.length) { V.force(G); continue; }
      for (const s of w) { if (!V.waiting(G).includes(s)) break; const a = Bot.move(V.view(G), V.priv(G, s), s); assert.ok(V.act(G, s, a), JSON.stringify([G.ph, G.pl[s].r, a])); }
    }
    G.seenEv.forEach(e => ev.add(e)); wins.add(G.win.k);
  }
  assert.ok(seen.size > 28); assert.ok(ev.size >= 9, [...ev].join()); assert.ok(wins.has('good') && wins.has('wolf'));
});
test('случайни колоди от всички роли, със случайни ходове', () => {
  const all = Object.keys(V.ROLES).filter(r => !['cheren', 'ubiets', 'ikonom', 'mesar'].includes(r));
  for (let g = 0; g < 400; g++) {
    const d = ['varkolak', 'vampir', ...V.shuffle(['cheren', 'ubiets', 'ikonom', 'mesar']).slice(0, 2), ...V.shuffle(all.filter(r => !V.evil(r))).slice(0, 12)], G = V.create(d); let c = 0;
    const P = o => o.length && Math.random() < .8 ? o[Math.floor(Math.random() * o.length)] : null;
    while (G.ph !== 'over') {
      assert.ok(++c < 5000); const w = V.waiting(G); if (!w.length || Math.random() < .05) { V.force(G); continue; }
      const s = P(w) ?? w[0], q = V.ask(G, s);
      if (V.hunters(G).includes(s)) { V.act(G, s, { k: 'prop', tk: G.tk, t: Math.random() < .1 ? -1 : P(G.pl.map((_, i) => i)) }); if (!q || Math.random() < .5) continue; }
      V.act(G, s, G.ph === 'vote' ? { k: 'vote', tk: G.tk, t: P(G.vote.cand) } : q ? { k: 'pick', tk: G.tk, t: q.sl.map(P), y: true } : { k: 'ready', tk: G.tk }); if (G.ph === 'day') V.act(G, s, { k: 'ready', tk: G.tk });
    }
  }
});

test('три нива ботове: по-силното село печели по-често', () => {
  const rate = g => { let w = 0; for (let i = 0; i < 240; i++) { const G = V.create(V.deck('classic', 10)); while (G.ph !== 'over') { const q = V.waiting(G); if (!q.length) { V.force(G); continue; }
    for (const s of q) { if (!V.waiting(G).includes(s)) break; assert.ok(V.act(G, s, Bot.move(V.view(G), V.priv(G, s), s, V.evil(G.pl[s].r) ? 'mid' : g))); } } w += G.win.k === 'good'; } return w / 240; };
  const r = ['easy', 'mid', 'hard'].map(rate); console.log('село', r); assert.ok(r[0] < r[1] - .1 && r[0] < r[2] - .15, r.join());
});
