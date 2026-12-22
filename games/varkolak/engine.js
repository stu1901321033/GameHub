/* Правила на „Върколак“ по българските правила на играта Wolfed. Без достъп до страницата, работи и в Node.
   Играчите са места 0..n-1. Състоянието G е чист JSON и го държи само домакинът.
   view(G) е това, което вижда всеки; priv(G, s) е тайното за място s.
   Фази: roles, night, dawn, event, react, vote, count, day, defend, exile, over.
   G.tk се сменя с всяка фаза: ход със стар номер се отхвърля. */
(function (root) {
  // t: отбор. good = селото; wolf, alfa, vamp, nosf = злодеи; bard, joker = сами за себе си.
  const R = (n, t, d) => ({ n, t, d });
  const ROLES = {
    selyanin: R('Селянин', 'good', 'Няма особена сила. Слуша, мисли и гласува.'),
    yasnovidka: R('Ясновидка', 'good', 'Всяка нощ вижда ролята на един играч.'),
    prorok: R('Пророк', 'good', 'Обикновен селянин, докато Ясновидката е жива. Умре ли тя, поема дарбата ѝ.'),
    lovveshtitsi: R('Ловец на вещици', 'good', 'Всяка нощ научава дали един играч е злодей.'),
    dete: R('Дете', 'good', 'Нощем може да надникне: вижда две сенки, едната е на злодей от глутницата. При едно от четири надничания глутницата го забелязва.'),
    nablyudatel: R('Наблюдател', 'good', 'Всяка нощ следи един играч и научава кой е ходил при него.'),
    misrouz: R('Мис Роуз', 'good', 'В първата нощ научава кои са злодеите, но не и кой какъв е.'),
    vodach: R('Водач на селяните', 'good', 'В първата нощ научава кои са обикновените селяни. При „Яростта на селяните“ може сам да изгони някого.'),
    pazitel: R('Пазител', 'good', 'Всяка нощ пази друг играч от нападение. Не пази от магия.'),
    lechitel: R('Лечител', 'good', 'Всяка нощ пази един играч от върколаците, може и себе си. Не може един и същ две нощи подред.'),
    magyosnitsa: R('Магьосница', 'good', 'Има две отвари, всяка за веднъж в играта: с едната спасява жертва на нощта, с другата убива.'),
    spasitel: R('Спасител', 'good', 'Оцелява при първото нападение срещу него. Нощем може да умре вместо жертвата.'),
    advokat: R('Адвокат', 'good', 'Всяка нощ избира кого да защити от изгонване на другия ден. Не може един и същ два пъти подред.'),
    lovets: R('Ловец', 'good', 'Когато го убият, стреля и взема някого със себе си. Не стреля, ако е изгонен.'),
    kinolog: R('Кинолог', 'good', 'Ако го убият, кучетата му разкъсват един върколак.'),
    prokazhen: R('Прокажен', 'good', 'Нападнат ли го върколаци, те се разболяват и пропускат следващата нощ.'),
    starets: R('Старец', 'good', 'Оцелява при първото нападение на върколаците. Ако селото го изгони, добрите остават без сили за една нощ.'),
    printsesa: R('Принцеса', 'good', 'Ако селото я изгони, добрите губят силите си до края на играта.'),
    minyor: R('Миньор', 'good', 'Нощем е в мината и не може да бъде убит. Пази се само от изгонване.'),
    syanka: R('Сянка', 'good', 'Всяка нощ се крие при някого. Нощем умира само ако домакинът ѝ умре.'),
    tsiganka: R('Циганка', 'good', 'В първата нощ омагьосва двама да се влюбят. Умре ли единият, умира и другият.'),
    veshtitsa: R('Вещица', 'good', 'Всяка нощ пречи на един играч да използва силата си. Не може един и същ две нощи подред.'),
    kradets: R('Крадец', 'good', 'Всяка нощ краде гласа на един играч за следващия ден.'),
    zabolekar: R('Зъболекар', 'good', 'Всяка нощ избира кой да мълчи на другия ден.'),
    kolar: R('Водач на каруца', 'good', 'Всяка нощ избира двама: всичко, насочено към първия, отива при втория.'),
    lentili: R('Господин Лентили', 'good', 'Веднъж в играта през деня изправя двама пред селото. Гласува се само за тях.'),
    lord: R('Лорд де Грей', 'good', 'След смъртта му селото гласува два пъти в един ден.'),
    hanjiya: R('Ханджия', 'good', 'Умре ли, селото има три дни да изчисти върколаците, иначе те печелят.'),
    martvets: R('Мъртвец', 'good', 'След смъртта си не говори, но продължава да гласува.'),
    varkolak: R('Върколак', 'wolf', 'Знае кои са другите от глутницата. Нощем те си предлагат жертва и нападат, ако се съгласят поне две трети. Печели, щом стане поне колкото останалите.'),
    cheren: R('Черен ясновидец', 'wolf', 'На страната на глутницата. Всяка нощ вижда ролята на един играч.'),
    ubiets: R('Наемен убиец', 'wolf', 'На страната на глутницата. Ако го изгонят, убива един играч.'),
    alfa: R('Алфа вълк', 'alfa', 'Напада с глутницата и още веднъж сам, дори върколак. Върколаците не могат да го убият. Печели, ако остане с най-много един друг играч.'),
    vampir: R('Вампир', 'vamp', 'Напада от втората нощ, през нощ. Върколаците и Алфа вълкът са недосегаеми за него.'),
    ikonom: R('Иконом', 'vamp', 'Служи на вампирите. Докато е жив, те нападат всяка нощ.'),
    mesar: R('Месар', 'vamp', 'Помага на вампирите. Всяка нощ избира играч: ако той умре, картата му остава скрита, а Ловец и Ханджия губят силата си.'),
    nosferatu: R('Носферату', 'nosf', 'Напада сам от втората нощ. Печели, ако остане с най-много един друг играч.'),
    zhoker: R('Жокер', 'joker', 'Печели, ако го изгонят или ако три дни подред познае кой ще бъде изгонен.'),
    bard: R('Бард', 'bard', 'Всяка нощ омайва по един играч, а при повече от десет играчи по двама. Печели, когато е омаял всички живи.')
  };
  const EVENTS = {
    smart: ['Смърт', 'Съдбата посочва един играч и той умира.'],
    izbori: ['Избори', 'Селото избира нов кмет.'],
    zhelanie: ['Последно желание', 'Мъртвите гласуват и вземат един жив при себе си.'],
    tishina: ['Тишина', 'Кметът избира до трима, които могат да говорят днес.'],
    yarost: ['Яростта на селяните', 'Водачът на селяните може сам да изгони един играч.'],
    chuma: ['Чума', 'Прокаженият зарази половината село. Който върколак нападне заразен, се разболява.'],
    lov: ['Големият лов', 'Ловецът залага капан при един играч. Нападнат ли го, умира върколак.'],
    luna: ['Кървава луна', 'Следващата нощ вампирите могат да убият и върколак.'],
    dalga: ['Дълга нощ', 'Следващата нощ върколаците нападат двама.'],
    magla: ['Мъгла', 'Днес не се вижда кой за кого гласува.']
  };
  const team = r => ROLES[r].t, evil = r => !['good', 'bard', 'joker'].includes(team(r));
  const KILLERS = ['varkolak', 'alfa', 'vampir', 'nosferatu'], MIN = 6, MAX = 16;
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- колоди ----------
  const wolves = n => n < 8 ? 1 : n < 10 ? 2 : n < 13 ? 3 : n < 16 ? 4 : 5;
  const W = (n, x = []) => [...x, ...Array(Math.max(0, wolves(n) - x.length)).fill('varkolak')];
  const DECKS = {
    classic: { n: 'Класическа', min: 6, d: 'Върколаци, ясновидка, магьосница и ловец.', f: n => [...W(n), 'yasnovidka', 'magyosnitsa', ...(n > 6 ? ['lovets'] : []), ...(n > 9 ? ['pazitel'] : []), ...(n > 13 ? ['lovveshtitsi'] : [])] },
    all: { n: 'Всеки с роля', min: 6, d: 'Всеки път различни роли и почти няма обикновени селяни.', f: n => {
      const info = shuffle(['yasnovidka', 'lovveshtitsi', 'nablyudatel', 'dete']), rest = shuffle(['magyosnitsa', 'pazitel', 'lechitel', 'lovets', 'kinolog', 'spasitel', 'starets', 'printsesa', 'minyor', 'syanka', 'veshtitsa', 'kradets', 'zabolekar', 'advokat', 'kolar', 'lentili', 'lord', 'martvets', 'prokazhen', 'prorok', 'vodach', ...(n > 9 ? ['zhoker', 'bard'] : [])]);
      const bad = W(n); if (n > 8 && rnd(2)) bad[0] = pick(['ubiets', 'cheren']);
      if (bad.length > 1 && !bad.includes('varkolak')) bad[1] = 'varkolak';
      return [...bad, info[0], ...(n > 9 ? [info[1]] : []), ...rest].slice(0, n - 1);
    } },
    hansa: { n: 'Нощ в хана', min: 8, d: 'Влюбени, ханджия и пророк срещу глутницата.', f: n => [...W(n), 'tsiganka', 'yasnovidka', 'hanjiya', 'prorok', ...(n > 8 ? ['lechitel'] : []), ...(n > 10 ? ['minyor', 'printsesa'] : []), ...(n > 13 ? ['kinolog'] : [])] },
    villains: { n: 'Врагове отвсякъде', min: 10, d: 'Глутница, вампири и Жокер, който играе само за себе си.', f: n => ['varkolak', 'varkolak', 'vampir', ...(n > 11 ? ['vampir'] : []), ...(n > 13 ? ['cheren'] : []), 'yasnovidka', 'magyosnitsa', 'zhoker', 'lovveshtitsi', 'starets', ...(n > 10 ? ['advokat', 'pazitel'] : [])] },
    blood: { n: 'Кървава луна', min: 12, d: 'Алфа вълк, вампири и иконом. За опитни.', f: n => ['varkolak', ...(n > 14 ? ['varkolak'] : []), 'alfa', 'vampir', 'vampir', 'ikonom', 'vodach', 'yasnovidka', 'lovets', 'spasitel', 'pazitel', 'magyosnitsa', ...(n > 13 ? ['lovveshtitsi'] : [])] }
  };
  const deck = (k, n) => { const d = DECKS[k].f(n).slice(0, n); while (d.length < n) d.push('selyanin'); return d; };
  // Допълнителна карта: дава се върху ролята, с избор от селото, и се предава нататък.
  const MAYOR = ['Кмет', 'Не е роля, а карта върху нея. Селото я дава с гласуване в първия ден. При равенство решава гласът на кмета, а умре ли, той я предава на друг.'];
  /** Защо колодата не става; '' = става. */
  function deckError(d, n) {
    if (d.length !== n) return d.length < n ? `Добави още ${n - d.length}.` : `Махни ${d.length - n}.`;
    if (d.some(r => !ROLES[r])) return 'Непозната роля.';
    const k = d.filter(r => KILLERS.includes(r)).length;
    if (!k) return 'Трябва поне един върколак, вампир или друг нощен убиец.';
    if (d.filter(evil).length * 2 >= n) return 'Злодеите са твърде много.';
    if (d.some(r => ['cheren', 'ubiets'].includes(r)) && !d.includes('varkolak')) return 'Черният ясновидец и Наемният убиец искат поне един върколак.';
    if (d.some(r => ['ikonom', 'mesar'].includes(r)) && !d.includes('vampir')) return 'Икономът и Месарят искат поне един вампир.';
    return '';
  }

  // ---------- помощни ----------
  const alive = G => G.pl.map((_, i) => i).filter(i => G.pl[i].a);
  const role = (G, s) => G.pl[s].as || G.pl[s].r;
  /** Действат ли силите на играча: след изгонен Старец или Принцеса добрите ги нямат. */
  const on = (G, s) => team(G.pl[s].r) !== 'good' || G.off < G.n;
  const has = (G, r) => alive(G).some(i => G.pl[i].r === r);
  const inPack = r => team(r) === 'wolf' || r === 'alfa';
  const log = (G, x) => { G.log.push({ i: ++G.li, d: G.n, ...x }); };
  const note = (G, s, k, ...x) => { G.notes[s].push([G.n, k, ...x]); };
  function phase(G, ph) { G.ph = ph; G.tk++; G.done = {}; return true; }

  function create(d, opts = {}) {
    const G = { v: 1, ph: '', n: 0, tk: 0, li: 0, off: 0, sick: 0, pl: shuffle(d.slice()).map(r => ({ r, a: 1 })), deck: d.slice().sort((a, b) => Object.keys(ROLES).indexOf(a) - Object.keys(ROLES).indexOf(b)),
      ev: opts.ev !== false, may: opts.mayor !== false, mayor: -1, prop: {}, deal: [], pass: 0, log: [], notes: d.map(() => []), last: {}, used: {}, q: [], todo: [], fx: {}, charm: [], love: null, inn: 0, dbl: 0, streak: {}, sil: [], seenEv: [] };
    phase(G, 'roles'); return G;
  }

  // ---------- глутницата ----------
  const preyOf = G => alive(G).filter(i => !inPack(G.pl[i].r) && !G.deal.includes(i));
  /** Кои ловуват заедно тази нощ: върколаците и Алфа вълкът, докато има върколак. */
  const packOf = G => G.ph === 'night' && G.step === 1 && G.sick !== G.n && has(G, 'varkolak') ? alive(G).filter(i => ['varkolak', 'alfa'].includes(G.pl[i].r)) : [];
  const agreed = G => G.pass || G.deal.length >= (G.fx.dalga === G.n ? 2 : 1) || !preyOf(G).length;
  /** Кои още трябва да се споразумеят. */
  const hunters = G => agreed(G) ? [] : packOf(G);
  /** Колко съгласни трябват: две трети, закръглено нагоре (2 от 3, 3 от 4). */
  const need = n => Math.ceil(n * 2 / 3);
  /** Предложение или съгласие: t = място, -1 = без жертва, null = оттегляне. */
  function propose(G, s, t) {
    const H = hunters(G); if (!H.includes(s) || (t !== null && t !== -1 && !preyOf(G).includes(t)) || (G.prop[s] ?? null) === t) return false;
    if (t === null) { delete G.prop[s]; return true; }
    G.prop[s] = t;
    if (H.filter(i => G.prop[i] === t).length >= need(H.length)) { if (t === -1) G.pass = 1; else G.deal.push(t); G.prop = {}; }
    return true;
  }

  // ---------- какво се иска от играч ----------
  /** null или { k, sl: [[място, …], …], y }. sl са изборите поред, y = въпрос с да/не. */
  function ask(G, s) {
    const L = alive(G), oth = L.filter(i => i !== s), no = x => L.filter(i => i !== x), last = G.last[s];
    if (G.ph === 'react') {
      const c = G.cur; if (c.s !== s) return null;
      return { k: c.k, sl: c.k === 'silence' ? [oth, oth, oth] : [oth] };
    }
    if (G.ph === 'day') return G.pl[s].a && role(G, s) === 'lentili' && !G.used[s] && on(G, s) && !G.duel ? { k: 'duel', sl: [L, L] } : null;
    if (G.ph !== 'night' || !G.pl[s].a) return null;
    const r = role(G, s), idle = { k: 'idle', sl: [oth] };
    if (G.step === 2) {
      if (!on(G, s) || G.blk.includes(s)) return null;
      const dm = Object.keys(G.doom).map(Number);
      if (r === 'magyosnitsa') { const u = G.used[s] || ''; return u.includes('h') && u.includes('k') ? null : { k: 'potion', sl: [u.includes('h') ? [] : dm, u.includes('k') ? [] : oth] }; }
      if (r === 'spasitel' && !dm.includes(s) && dm.length) return { k: 'hero', sl: [dm] };
      return null;
    }
    if (!on(G, s)) return idle;
    const prey = L.filter(i => !inPack(G.pl[i].r));
    switch (r) {
      case 'yasnovidka': case 'lovveshtitsi': case 'nablyudatel': case 'pazitel': case 'kradets': case 'zabolekar': case 'syanka': case 'zhoker': case 'mesar': return { k: r, sl: [oth] };
      case 'cheren': return { k: r, sl: [prey] };
      case 'lechitel': case 'advokat': return { k: r, sl: [no(last)] };
      case 'veshtitsa': return { k: r, sl: [oth.filter(i => i !== last)] };
      case 'tsiganka': return G.n === 1 ? { k: r, sl: [oth, oth] } : idle;
      case 'kolar': return { k: r, sl: [L, L] };
      case 'dete': return { k: r, sl: [], y: true };
      case 'bard': { const f = oth.filter(i => !G.charm.includes(i)); return { k: r, sl: G.pl.length > 10 && f.length > 1 ? [f, f] : [f] }; }
      case 'varkolak': return G.sick === G.n ? { k: 'sick', sl: [oth] } : null; // избира с глутницата, виж propose
      case 'alfa': return { k: r, sl: [oth] };
      case 'vampir': return vampNight(G) ? { k: r, sl: [oth.filter(i => team(G.pl[i].r) !== 'vamp')] } : idle;
      case 'nosferatu': return G.n > 1 ? { k: r, sl: [oth] } : idle;
    }
    return idle;
  }
  const vampNight = G => G.n > 1 && (has(G, 'ikonom') || G.n % 2 === 0);
  const IDLE = ['idle', 'sick'];

  /** Кои места още се чакат. */
  function waiting(G) {
    const not = i => !G.done[i];
    if (G.ph === 'roles' || G.ph === 'day') return alive(G).filter(not);
    if (G.ph === 'night') { const H = hunters(G); return alive(G).filter(i => H.includes(i) || (not(i) && ask(G, i))); }
    if (G.ph === 'react') return [G.cur.s].filter(not);
    if (G.ph === 'defend') return [G.acc].filter(not);
    if (G.ph === 'vote') return G.vote.who.filter(i => !(i in G.vote.v));
    return [];
  }

  // ---------- ходове ----------
  function act(G, s, a) {
    if (!G.pl[s] || !a) return false;
    if (a.k === 'say') return say(G, s, a.x);
    if (a.tk !== G.tk) return false;
    if (a.k === 'ready') {
      if (!['roles', 'day', 'defend'].includes(G.ph) || !waiting(G).includes(s)) return false;
      G.done[s] = 1;
    } else if (a.k === 'vote') {
      const V = G.vote; if (G.ph !== 'vote' || !V.who.includes(s) || s in V.v) return false;
      if (a.t !== null && !V.cand.includes(a.t)) return false;
      V.v[s] = a.t;
    } else if (a.k === 'prop') {
      if (!propose(G, s, a.t)) return false;
    } else if (a.k === 'pick') {
      const q = ask(G, s); if (!q || G.done[s]) return false;
      const t = Array.isArray(a.t) ? a.t.slice(0, 3) : [];
      const T = q.sl.map((o, i) => o.includes(t[i]) ? t[i] : null);
      if (q.k !== 'potion') T.forEach((x, i) => { if (x !== null && T.indexOf(x) !== i) T[i] = null; });
      if (['duel', 'tsiganka', 'kolar'].includes(q.k) && T.includes(null)) { if (q.k === 'duel') return false; T.fill(null); }
      if (q.k === 'duel') { G.used[s] = 'd'; G.duel = T; log(G, { k: 'duel', s, a: T[0], b: T[1] }); go(G); return true; }
      G.done[s] = { k: q.k, t: T, y: !!(q.y && a.y) };
    } else return false;
    if (!waiting(G).length) settle(G);
    return true;
  }
  /** Изказване: { k: 'sus'|'trust', t, e } | { k: 'claim', r } | { k: 'seen', t, b } | { k: 'text', x } */
  function say(G, s, x) {
    if (!x || !['day', 'defend'].includes(G.ph) || !G.pl[s].a || G.sil.includes(s)) return false;
    if (G.log.filter(l => l.k === 'say' && l.d === G.n && l.s === s).length >= 12) return false;
    const T = Number.isInteger(x.t) && G.pl[x.t] && x.t !== s, y = { k: x.k };
    if (x.k === 'sus' || x.k === 'trust') { if (!T) return false; y.t = x.t; if (['seen', 'vote', 'many', 'gut'].includes(x.e)) y.e = x.e; }
    else if (x.k === 'claim') { if (!Object.hasOwn(ROLES, x.r)) return false; y.r = x.r; }
    else if (x.k === 'seen') { if (!T) return false; y.t = x.t; y.b = x.b ? 1 : 0; }
    else if (x.k === 'text') { y.x = String(x.x ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 100); if (!y.x) return false; }
    else return false;
    log(G, { k: 'say', s, x: y }); return true;
  }
  /** Времето изтече или кадърът свърши: липсващите ходове се пропускат. */
  function force(G) {
    if (G.ph === 'over') return;
    settle(G);
  }
  function settle(G) {
    switch (G.ph) {
      case 'roles': return dusk(G);
      case 'night': return G.step === 1 ? night(G) : dawn(G);
      case 'react': return react(G);
      case 'vote': return count(G);
      case 'count': return counted(G);
      case 'defend': return openVote(G, 'exile2', G.vote.cand);
    }
    go(G);
  }

  // ---------- нощ ----------
  function dusk(G) {
    G.n++; G.step = 1; G.sil = []; G.stolen = []; G.law = null; G.duel = null; G.acc = null; G.exd = []; G.doom = {}; G.hide = []; G.blk = []; G.prop = {}; G.deal = []; G.pass = 0;
    if (G.n === 1) first(G);
    log(G, { k: 'night' }); phase(G, 'night');
  }
  function first(G) {
    G.pl.forEach((p, s) => {
      if (p.r === 'misrouz') note(G, s, 'r', G.pl.map((_, i) => i).filter(i => evil(G.pl[i].r)));
      if (p.r === 'vodach') note(G, s, 'v', G.pl.map((_, i) => i).filter(i => G.pl[i].r === 'selyanin'));
    });
  }
  const tally = (ts, k) => { const c = {}; ts.forEach(t => c[t] = (c[t] || 0) + 1); return shuffle(Object.keys(c)).sort((a, b) => c[b] - c[a]).slice(0, k).map(Number); };
  function night(G) {
    const D = G.done, L = alive(G), who = r => L.filter(i => role(G, i) === r && D[i] && !IDLE.includes(D[i].k) && !G.blk.includes(i));
    const each = (r, f) => who(r).forEach(i => { if (D[i].t[0] !== null && D[i].t[0] !== undefined) f(i, D[i].t[0], D[i].t); });
    const pack = packOf(G);
    const real = i => pack.includes(i) || ask0[i] && !IDLE.includes(ask0[i].k), ask0 = {}; L.forEach(i => ask0[i] = ask(G, i));
    G.last = Object.fromEntries(Object.entries(G.last).filter(([i]) => !['lechitel', 'advokat', 'veshtitsa'].includes(role(G, +i))));
    each('veshtitsa', (i, t) => { G.blk.push(t); G.last[i] = t; if (real(t)) note(G, t, 'b'); });
    let red = null; each('kolar', (i, t, T) => { red = T; });
    const to = t => red && t === red[0] ? red[1] : t;
    const wolves = pack.filter(i => !G.blk.includes(i));
    // Кой при кого е ходил, за Наблюдателя.
    const seen = {}; L.forEach(i => { if (D[i] && !IDLE.includes(D[i].k) && D[i].k !== 'kolar' && !G.blk.includes(i)) D[i].t.forEach(t => { if (t !== null) (seen[to(t)] ||= new Set()).add(i); }); });
    G.deal.forEach(t => wolves.forEach(i => (seen[to(t)] ||= new Set()).add(i)));

    each('tsiganka', (i, t, T) => { G.love = [to(T[0]), to(T[1])]; if (G.love[0] === G.love[1]) G.love = null; });
    for (const r of ['yasnovidka', 'cheren']) each(r, (i, t) => note(G, i, 's', t, G.pl[to(t)].r));
    each('lovveshtitsi', (i, t) => note(G, i, 'e', t, evil(G.pl[to(t)].r) ? 1 : 0));
    who('dete').forEach(i => {
      if (!D[i].y) return;
      const w = L.filter(x => inPack(G.pl[x].r)), o = L.filter(x => x !== i && !inPack(G.pl[x].r));
      if (!w.length || !o.length) return note(G, i, 'c0');
      note(G, i, 'c', ...shuffle([pick(w), pick(o)]));
      if (!rnd(4)) { note(G, i, 'c!'); w.forEach(x => note(G, x, 'k', i)); }
    });
    who('bard').forEach(i => D[i].t.forEach(t => { if (t !== null && !G.charm.includes(to(t)) && to(t) !== i) G.charm.push(to(t)); }));
    G.guess = {}; each('zhoker', (i, t) => G.guess[i] = t);
    each('kradets', (i, t) => G.stolen.push(to(t)));
    each('zabolekar', (i, t) => G.sil.push(to(t)));
    each('mesar', (i, t) => G.hide.push(to(t)));
    const host = {}; each('syanka', (i, t) => host[i] = to(t)); G.host = host;
    const guard = new Set(), herb = new Set();
    each('pazitel', (i, t) => guard.add(to(t)));
    each('lechitel', (i, t) => { herb.add(to(t)); G.last[i] = t; });
    each('advokat', (i, t) => { G.law = to(t); G.last[i] = t; });

    const hit = (t, src, by) => {
      const p = G.pl[t], r = p.r, w = src === 'wolf' || src === 'alfa', pow = on(G, t);
      if (!p.a || t === by || (src === 'wolf' && inPack(r))) return;
      if (src === 'vamp' && (team(r) === 'vamp' || ((r === 'varkolak' || r === 'alfa') && G.fx.luna !== G.n))) return;
      if (r === 'minyor' && pow) return;
      if (w && ((r === 'prokazhen' && pow) || (G.inf || []).includes(t))) G.sick = G.n + 1;
      if (w && G.trap === t && L.some(i => role(G, i) === 'lovets')) { const v = L.filter(i => G.pl[i].r === 'varkolak'); if (v.length) G.doom[pick(v)] = 'trap'; G.trap = null; return; }
      if (t in host) return;
      if (guard.has(t) || (w && herb.has(t))) return;
      if (r === 'starets' && w && pow && !G.used[t]) { G.used[t] = 'o'; return; }
      if (r === 'spasitel' && pow && !G.used[t]) { G.used[t] = 'o'; note(G, t, 'o'); return; }
      G.doom[t] = src;
    };
    if (wolves.length) G.deal.forEach(t => hit(to(t), 'wolf'));
    each('alfa', (i, t) => hit(to(t), 'alfa', i));
    tally(who('vampir').map(i => D[i].t[0]).filter(t => t !== null), 1).forEach(t => hit(to(t), 'vamp'));
    each('nosferatu', (i, t) => hit(to(t), 'nosf', i));
    each('nablyudatel', (i, t) => note(G, i, 'w', t, [...(seen[to(t)] || [])].filter(x => x !== i)));

    G.step = 2; phase(G, 'night');
    if (!waiting(G).length) dawn(G);
  }
  function dawn(G) {
    const D = G.done;
    for (const i in D) {
      const s = +i, x = D[i]; if (x.k !== 'potion') continue;
      const [h, k] = x.t; if (h !== null) { delete G.doom[h]; G.used[s] = (G.used[s] || '') + 'h'; }
      if (k !== null) { G.used[s] = (G.used[s] || '') + 'k'; if (!((G.pl[k].r === 'minyor' && on(G, k)) || k in G.host)) G.doom[k] = 'magic'; }
    }
    for (const i in D) if (D[i].k === 'hero' && D[i].t[0] !== null && D[i].t[0] in G.doom && !(i in G.doom)) { delete G.doom[D[i].t[0]]; G.doom[i] = 'hero'; }
    const dead = Object.keys(G.doom).map(Number);
    log(G, { k: 'dawn', c: dead.length });
    const id = G.li; dead.forEach(t => kill(G, t, 'night'));
    G.fresh = G.log.filter(l => l.i > id && l.k === 'dead').map(l => l.t);
    G.todo = ['event', 'elect', 'day']; phase(G, 'dawn');
  }

  // ---------- смърт ----------
  // c: night, love, shot, dog, exile, event, blade
  function kill(G, t, c) {
    const p = G.pl[t]; if (!p.a) return;
    const pow = on(G, t), hid = c === 'night' && G.hide.includes(t); p.a = 0; p.h = hid ? 1 : 0;
    log(G, { k: 'dead', t, c, ...(hid ? {} : { r: p.r }) });
    if (p.r === 'yasnovidka' && !has(G, 'yasnovidka')) G.pl.forEach((x, i) => { if (x.a && x.r === 'prorok' && !x.as) { x.as = 'yasnovidka'; note(G, i, 'p'); } });
    if (c === 'exile' && p.r === 'starets' && G.off < 999) { G.off = G.n + 1; log(G, { k: 'off', x: 1 }); }
    if (c === 'exile' && p.r === 'printsesa' && pow) { G.off = 999; log(G, { k: 'off', x: 2 }); }
    if (c === 'exile' && p.r === 'zhoker') return finish(G, 'joker', [t]);
    if (p.r === 'ubiets' && c === 'exile') G.q.push({ s: t, k: 'blade' });
    if (p.r === 'lovets' && c !== 'exile' && !hid && pow) G.q.push({ s: t, k: 'shot' });
    if (p.r === 'lord' && pow) { G.dbl = 1; log(G, { k: 'dbl' }); }
    if (p.r === 'hanjiya' && !hid && pow && !G.inn && (has(G, 'varkolak') || has(G, 'alfa'))) { G.inn = G.n + (c === 'exile' ? 3 : 2); log(G, { k: 'inn' }); }
    if (G.mayor === t) { G.mayor = -1; G.q.push({ s: t, k: 'heir' }); }
    if (p.r === 'kinolog' && c !== 'exile' && pow) { const w = alive(G).filter(i => G.pl[i].r === 'varkolak'); if (w.length) kill(G, pick(w), 'dog'); }
    if (G.love && G.love.includes(t)) kill(G, G.love[0] === t ? G.love[1] : G.love[0], 'love');
    if (c === 'night') for (const i in G.host || {}) if (G.host[i] === t) kill(G, +i, 'night');
  }
  function react(G) {
    const { s, k } = G.cur, d = G.done[s], T = d ? d.t.filter(x => x !== null) : [], t = T[0];
    if (k === 'heir') { G.mayor = t ?? pick(alive(G)); log(G, { k: 'mayor', t: G.mayor, x: 1 }); }
    else if (k === 'silence') { G.sil = alive(G).filter(i => i !== s && !T.includes(i)); log(G, { k: 'talk', a: [s, ...T] }); }
    else if (k === 'trap') G.trap = t ?? null;
    else if (t === undefined) { if (k !== 'rage') log(G, { k: 'miss', x: k }); }
    else if (k === 'rage') { G.exd.push(t); kill(G, t, 'exile'); }
    else kill(G, t, k);
    G.cur = null; go(G);
  }

  // ---------- ход на деня ----------
  const DEADLY = ['shot', 'blade'];
  function go(G) {
    for (;;) {
      if (G.ph === 'over') return;
      let q = G.q.findIndex(x => DEADLY.includes(x.k));
      if (q < 0) { if (win(G)) return; q = G.q.length ? 0 : -1; }
      if (q >= 0) {
        [G.cur] = G.q.splice(q, 1);
        if (alive(G).some(i => i !== G.cur.s)) { phase(G, 'react'); return; }
        continue;
      }
      if (!G.todo.length) return dusk(G);
      if (STEP[G.todo.shift()](G)) return;
    }
  }
  const STEP = {
    event(G) {
      if (!G.ev || G.n < 2 || rnd(100) >= 40) return false;
      const r = x => alive(G).find(i => role(G, i) === x && on(G, i)), dead = G.pl.length - alive(G).length, L = alive(G);
      const can = { smart: L.length > 5, izbori: G.may !== false, zhelanie: dead > 1 && L.length > 4, tishina: G.mayor >= 0 && L.length > 4, yarost: r('vodach') !== undefined, chuma: r('prokazhen') !== undefined && !G.inf,
        lov: r('lovets') !== undefined, luna: has(G, 'vampir') && (has(G, 'varkolak') || has(G, 'alfa')), dalga: has(G, 'varkolak') && L.length > 7 && G.sick !== G.n + 1, magla: 1 };
      let o = Object.keys(EVENTS).filter(k => can[k] && !G.seenEv.includes(k)); if (!o.length) return false;
      const e = pick(o); G.seenEv.push(e); G.evNow = e; log(G, { k: 'event', e });
      if (e === 'smart') kill(G, pick(L), 'event');
      if (e === 'izbori') G.mayor = -1;
      if (e === 'zhelanie') G.todo.unshift('wish');
      if (e === 'tishina') G.q.push({ s: G.mayor, k: 'silence' });
      if (e === 'yarost') G.q.push({ s: r('vodach'), k: 'rage' });
      if (e === 'lov') G.q.push({ s: r('lovets'), k: 'trap' });
      if (e === 'chuma') G.inf = shuffle(L.filter(i => !inPack(G.pl[i].r))).slice(0, Math.ceil(L.length / 2));
      if (e === 'luna' || e === 'dalga') G.fx[e] = G.n + 1;
      if (e === 'magla') G.fx.magla = G.n;
      return G.ph !== 'over' && phase(G, 'event');
    },
    wish: G => openVote(G, 'wish', alive(G)),
    elect: G => G.may !== false && G.mayor < 0 && openVote(G, 'mayor', alive(G)),
    day(G) { G.todo = G.dbl ? ['vote', 'vote2'] : ['vote']; G.dbl = 0; return phase(G, 'day'); },
    vote: G => G.duel ? openVote(G, 'duel', G.duel.filter(i => G.pl[i].a)) : openVote(G, 'exile', alive(G)),
    vote2: G => { G.duel = null; return openVote(G, 'last', alive(G)); }
  };
  function openVote(G, k, cand) {
    const who = k === 'wish' ? G.pl.map((_, i) => i).filter(i => !G.pl[i].a) : k === 'mayor' ? alive(G)
      : G.pl.map((p, i) => i).filter(i => (G.pl[i].a && !G.stolen.includes(i)) || (!G.pl[i].a && G.pl[i].r === 'martvets'));
    G.vote = { k, cand, who, v: {} }; phase(G, 'vote');
    if (!who.length) count(G);
    return true;
  }
  function count(G) {
    const V = G.vote, c = {}; Object.values(V.v).forEach(t => { if (t !== null) c[t] = (c[t] || 0) + 1; });
    const max = Math.max(0, ...Object.values(c)); let top = Object.keys(c).filter(t => c[t] === max).map(Number), tie = 0;
    if (top.length > 1) {
      if (V.k === 'mayor') top = [pick(top)];
      else if (V.k !== 'wish' && top.includes(V.v[G.mayor])) { top = [V.v[G.mayor]]; tie = 1; }
      else if (!(V.k === 'last' && top.length === 2)) top = [];
    }
    if (V.k === 'mayor' && !top.length) top = [pick(V.cand)];
    V.top = top; const fog = G.fx.magla === G.n && V.k !== 'mayor';
    log(G, { k: 'votes', q: V.k, ...(tie ? { m: 1 } : {}), ...(fog ? {} : { v: G.pl.map((_, i) => i in V.v ? V.v[i] ?? -1 : -2) }), c });
    phase(G, 'count');
  }
  function counted(G) {
    const { k, top } = G.vote, t = top[0];
    if (k === 'mayor') { G.mayor = t; log(G, { k: 'mayor', t }); return go(G); }
    if (k === 'wish') { if (t !== undefined) kill(G, t, 'event'); return show(G, t); }
    if (k === 'exile' && t !== undefined) { G.acc = t; phase(G, 'defend'); log(G, { k: 'defend', t }); return; }
    const out = k === 'exile2' ? (t === G.acc ? [t] : []) : top; G.acc = null;
    if (!out.length) { log(G, { k: 'noex' }); return go(G); }
    for (const x of out) { if (x === G.law) log(G, { k: 'law', t: x }); else { G.exd.push(x); kill(G, x, 'exile'); } if (G.ph === 'over') return; }
    show(G, t);
  }
  function show(G, t) { if (t === undefined) return go(G); G.fresh = [t]; phase(G, 'exile'); }

  // ---------- край ----------
  function finish(G, k, w) { G.win = { k, w }; log(G, { k: 'over', x: k }); phase(G, 'over'); return true; }
  function win(G) {
    const L = alive(G), all = f => G.pl.map((_, i) => i).filter(i => f(G.pl[i].r)), n = r => L.filter(i => G.pl[i].r === r).length, T = t => L.filter(i => team(G.pl[i].r) === t).length;
    const end = !G.todo.length; // денят е свършил
    if (!L.length) return finish(G, 'none', []);
    const b = L.find(i => G.pl[i].r === 'bard'); if (b !== undefined && L.length > 1 && L.every(i => i === b || G.charm.includes(i))) return finish(G, 'bard', [b]);
    if (end && G.guess) {
      for (const i in G.guess) if (G.pl[i].a) { G.streak[i] = (G.exd || []).includes(G.guess[i]) ? (G.streak[i] || 0) + 1 : 0; if (G.streak[i] === 3) return finish(G, 'joker', [+i]); }
      G.guess = null;
    }
    const wo = n('varkolak'), al = n('alfa'), va = n('vampir'), no = n('nosferatu');
    if (!wo && !al && !va && !no) return finish(G, 'good', all(r => team(r) === 'good'));
    if (al && L.length <= 2) return finish(G, 'alfa', all(r => r === 'alfa'));
    if (no && L.length <= 2) return finish(G, 'nosf', all(r => r === 'nosferatu'));
    const wolf = () => finish(G, 'wolf', all(r => team(r) === 'wolf'));
    if (wo && !al && !va && !no && T('wolf') * 2 >= L.length) return wolf();
    if (va && !al && !wo && !no && T('vamp') * 2 >= L.length) return finish(G, 'vamp', all(r => team(r) === 'vamp'));
    if (end && G.inn && G.n >= G.inn) { if (wo || al) return wo ? wolf() : finish(G, 'alfa', all(r => r === 'alfa')); G.inn = 0; }
    if (end && G.n >= 30) return finish(G, 'none', []);
    return false;
  }

  // ---------- какво се вижда ----------
  const mask = a => a.reduce((m, i) => m | 1 << i, 0);
  function view(G) {
    const V = G.vote, o = { ph: G.ph, n: G.n, tk: G.tk, mayor: G.mayor, deck: G.deck, pl: G.pl.map(p => ({ a: p.a, ...(!p.a && !p.h || G.ph === 'over' ? { r: p.r } : {}) })), log: G.log };
    if (G.ph === 'vote' || G.ph === 'count') o.vote = { k: V.k, cand: mask(V.cand), who: mask(V.who), did: mask(Object.keys(V.v).map(Number)), ...(G.ph === 'count' ? { top: V.top } : {}) };
    if (['roles', 'day'].includes(G.ph)) o.did = mask(Object.keys(G.done).map(Number));
    if (G.acc !== null && G.acc !== undefined) o.acc = G.acc;
    if (G.ph === 'event') o.ev = G.evNow;
    if (G.ph === 'dawn' || G.ph === 'exile') o.fresh = G.fresh;
    if (G.ph === 'react') o.cur = { k: G.cur.k, ...(['rage', 'trap'].includes(G.cur.k) ? {} : { s: G.cur.s }) };
    if (G.may === false) o.may = 0;
    if (G.inn) o.inn = G.inn;
    if (G.win) o.win = G.win;
    return o;
  }
  /** Тайното за едно място. Маските са по битове: бит i = място i. */
  function priv(G, s) {
    const p = G.pl[s], r = p.r, o = { r, x: G.notes[s] }, q = G.ph === 'over' ? null : ask(G, s);
    if (p.as) o.as = p.as;
    const mates = t => mask(G.pl.map((_, i) => i).filter(i => i !== s && t(G.pl[i].r)));
    if (inPack(r)) o.m = mates(inPack); else if (team(r) === 'vamp') o.m = mates(x => team(x) === 'vamp');
    if (q) o.q = { k: q.k, sl: q.sl.map(mask), ...(q.y ? { y: 1 } : {}) };
    if (G.done[s]) o.d = G.done[s].t || 1;
    if (G.ph === 'vote' && s in G.vote.v) o.d = [G.vote.v[s]];
    // Цялата глутница вижда предложенията; гласуват само ловуващите (on).
    if (inPack(r) && p.a && packOf(G).length) o.h = { on: hunters(G).includes(s) ? 1 : 0, sl: mask(preyOf(G)), p: G.prop, need: need(packOf(G).length), deal: G.deal, ...(G.pass ? { pass: 1 } : {}) };
    // Вампирите виждат избора на своите.
    if (G.ph === 'night' && G.step === 1 && o.m && p.a) { const pk = {}; G.pl.forEach((x, i) => { if (o.m >> i & 1 && G.done[i] && G.done[i].k === 'vampir') pk[i] = G.done[i].t[0]; }); o.pk = pk; }
    if (r === 'bard') o.ch = mask(G.charm);
    if (['day', 'defend', 'vote', 'count'].includes(G.ph)) { if (G.sil.includes(s)) o.sil = 1; if (G.stolen.includes(s)) o.st = 1; }
    // Мъртвите виждат всичко, освен Мъртвеца, защото той още гласува.
    if (!p.a && r !== 'martvets') o.all = G.pl.map(x => x.r);
    return o;
  }

  root.Varkolak = { ROLES, EVENTS, MAYOR, DECKS, KILLERS, MIN, MAX, team, evil, shuffle, deck, deckError, create, ask, hunters, need, waiting, act, force, view, priv, alive };
  if (typeof module !== 'undefined') module.exports = root.Varkolak;
})(typeof window !== 'undefined' ? window : globalThis);
