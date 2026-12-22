/* Бот за „Върколак“. Получава само v = Varkolak.view(G) и p = Varkolak.priv(G, s): същото, което вижда играч на това място. */
(function (root) {
  const V = root.Varkolak || require('./engine.js'), { ROLES, evil, team } = V;
  const list = m => { const a = []; for (let i = 0; i < 16; i++) if (m >> i & 1) a.push(i); return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const hash = (...a) => { let h = 2166136261; for (const x of a) h = Math.imul(h ^ (x + 77), 16777619) ^ h >>> 13; return (h >>> 0) % 1000 / 1000; };
  // Три нива: колко предчувствието заглушава фактите (n), колко от чутото и видяното ботът пропуска (miss) и колко наслуки напада глутницата (wild).
  const LEVEL = { easy: { n: 9, miss: .55, wild: 9, vote: 0, heat: .45, sure: 2.2, join: .45, lie: 1, drop: [3, 3, .6] }, mid: { n: 2.6, miss: .15, wild: 1.5, vote: 1, heat: .45, sure: 2.2, join: .45, lie: 1, drop: [3, 3, .6] }, hard: { n: 2.6, miss: 0, wild: .5, vote: 1, heat: 0, sure: 2.2, join: .45, lie: 1, drop: [1, 1, .9] } };
  let Q = LEVEL.mid;
  const SEERS = ['yasnovidka', 'lovveshtitsi', 'cheren'];
  const says = (v, f) => v.log.filter(l => l.k === 'say' && (!f || f(l)));
  const claims = v => { const c = {}; says(v, l => l.x.k === 'claim').forEach(l => c[l.s] = l.x.r); return c; };

  /** Какво знае играчът със сигурност: 1 = злодей, -1 = не е. */
  function known(v, p, s) {
    const k = {}; v.pl.forEach((x, i) => { if (x.r) k[i] = evil(x.r) ? 1 : -1; });
    p.x.forEach(([, t, a, b]) => {
      if (t === 's') k[a] = evil(b) ? 1 : -1; if (t === 'e') k[a] = b ? 1 : -1;
      if (t === 'r') v.pl.forEach((_, i) => { if (i !== s) k[i] = a.includes(i) ? 1 : -1; });
      if (t === 'v') a.forEach(i => k[i] = -1);
    });
    return k;
  }
  /** Подозрение към всеки; по-голямо = по-подозрителен. */
  function suspect(v, p, s) {
    const bad = evil(p.r), k = known(v, p, s), c = claims(v), S = v.pl.map((_, i) => hash(s, i, v.n) * Q.n), one = r => v.deck.filter(x => x === r).length === 1;
    const cred = i => k[i] === 1 ? -.7 : k[i] === -1 ? 1 : .5;
    if (!bad) for (const i in k) S[i] += k[i] * 20;
    p.x.forEach(([, t, a, b]) => { if (t === 'c' && !bad) { S[a] += 2.5; S[b] += 2.5; } });
    says(v).forEach(({ s: w, x }) => {
      if (w === s || hash(s, w, x.t ?? 31, 7) < Q.miss) return;
      if (x.k === 'sus') S[x.t] += .5 * cred(w); if (x.k === 'trust') S[x.t] -= .4 * cred(w);
      if (x.k === 'seen') {
        const seer = !SEERS.includes(c[w]) ? .3 : Object.keys(c).some(j => +j !== w && c[j] === c[w]) ? .45 : .8; // двама с една и съща роля: вярва им се по-малко
        S[x.t] += seer * cred(w) * (x.b ? 5 : -3);
        const tr = v.pl[x.t].r; if (tr) S[w] += (evil(tr) ? 1 : 0) === x.b ? -4 : 7;
        if (x.t === s && !bad && x.b) S[w] += 9;
      }
    });
    for (const i in c) {
      if (+i === s) continue;
      if (!v.deck.includes(c[i])) S[i] += 7;
      else if (one(c[i]) && c[i] === p.r && !bad) S[i] += 9;
      else if (one(c[i]) && Object.keys(c).some(j => j !== i && c[j] === c[i])) S[i] += 1.5;
      else if (c[i] !== 'selyanin') S[i] -= 1;
    }
    v.log.forEach(l => {
      if (l.k !== 'votes' || !l.v || l.q === 'mayor' || l.q === 'wish') return;
      l.v.forEach((t, w) => { if (t >= 0 && w !== s && v.pl[t].r) S[w] += (evil(v.pl[t].r) ? -.7 : .4) * Q.vote; });
    });
    S[s] = -99; return S;
  }
  const mateOf = p => i => p.m >> i & 1;
  const best = (S, o, dir = 1) => o.slice().sort((a, b) => dir * (S[b] - S[a]))[0];
  /** Колко е опасен играч за злодеите. */
  function threat(v, p, s, S) {
    const c = claims(v), k = p.x, val = { yasnovidka: 6, lovveshtitsi: 6, misrouz: 6, prorok: 4, nablyudatel: 4, magyosnitsa: 3, pazitel: 3, dete: 3 };
    return v.pl.map((_, i) => (c[i] ? val[c[i]] ?? .5 : 0) - S[i] * .25 + (v.mayor === i ? 1 : 0) + k.reduce((a, [, t, x, r]) => a + (t === 's' && x === i ? (val[r] ?? 0) : t === 'k' && x === i ? 4 : 0), 0) + Math.random() * Q.wild);
  }

  /** Избор нощем или при реакция: { t: [място|null, …], y }. */
  function choose(v, p, s) {
    const q = p.q, S = suspect(v, p, s), sl = q.sl.map(list), bad = evil(p.r), mate = mateOf(p), T = bad ? threat(v, p, s, S) : null;
    const known1 = known(v, p, s), o = sl[0] || [], c = claims(v), one = f => ({ t: [o.length ? f(o) : null] }), top = a => best(S, a), low = a => best(S, a, -1);
    const kill = a => { const f = a.filter(i => !mate(i)); return f.length ? best(T, f) : pick(a); };
    const val = i => (['yasnovidka', 'lovveshtitsi', 'misrouz'].includes(c[i]) ? 5 : c[i] && c[i] !== 'selyanin' ? 2 : 0) - S[i] * .5 + (v.mayor === i ? 1.5 : 0) + Math.random() * 2;
    switch (q.k) {
      case 'idle': case 'sick': return one(pick);
      case 'yasnovidka': case 'lovveshtitsi': return one(a => { const u = a.filter(i => !known1[i]); return top(u.length ? u : a); });
      case 'cheren': return one(a => { const u = a.filter(i => !known1[i]); return pick(u.length ? u : a); });
      case 'nablyudatel': case 'pazitel': case 'lechitel': case 'advokat': case 'syanka': return one(a => a.slice().sort((x, y) => val(y) - val(x))[0]);
      case 'veshtitsa': case 'kradets': case 'zabolekar': return one(top);
      case 'tsiganka': { const a = o.slice().sort((x, y) => S[y] - S[x]); return { t: [a[0], a[1]] }; }
      case 'kolar': { const a = o.filter(i => i !== s).sort((x, y) => val(y) - val(x)); return { t: [a[0], a[a.length - 1]] }; }
      case 'dete': return { t: [], y: Math.random() < .6 };
      case 'bard': case 'silence': { const a = o.slice().sort((x, y) => S[x] - S[y]); return { t: sl.map((_, i) => a[i] ?? null) }; }
      case 'zhoker': return one(top);
      case 'mesar': return one(pick);
      case 'vampir': {
        const pk = Object.values(p.pk || {}).filter(t => t !== null && o.includes(t)), a = pk.length ? pk[0] : kill(o);
        return { t: sl.length > 1 ? [a, kill(o.filter(i => i !== a))] : [a] };
      }
      case 'alfa': return one(a => { const f = a.filter(i => !(p.h?.deal || []).includes(i)); return kill(f.length ? f : a); });
      case 'nosferatu': case 'blade': return one(kill);
      case 'potion': {
        const h = o.filter(i => i === s || S[i] < 4), k = sl[1].filter(i => S[i] > 4.5 && !(known1[i] === -1));
        return { t: [h.length && (h.includes(s) || v.n > 1 || Math.random() < .5) ? (h.includes(s) ? s : low(h)) : null, k.length ? top(k) : null] };
      }
      case 'hero': return { t: [o.filter(i => ['yasnovidka', 'lovveshtitsi'].includes(c[i]) && S[i] < 1)[0] ?? null] };
      case 'heir': return one(bad ? a => pick(a.filter(mate).length ? a.filter(mate) : a) : low);
      case 'rage': return one(a => S[top(a)] > 3 ? top(a) : null);
      case 'shot': case 'trap': return one(q.k === 'trap' ? low : top);
      case 'duel': { const a = o.filter(i => i !== s).sort((x, y) => S[y] - S[x]); return { t: [a[0], a[1]] }; }
    }
    return { t: sl.map(() => null) };
  }

  /** Жертва за глутницата: най-подкрепеното предложение, а ако няма, собствено. */
  function hunt(v, p, s) {
    const c = {}; Object.values(p.h.p).forEach(t => c[t] = (c[t] || 0) + 1);
    const top = Object.keys(c).sort((a, b) => c[b] - c[a] || a - b)[0];
    return top !== undefined ? +top : best(threat(v, p, s, suspect(v, p, s)), list(p.h.sl));
  }

  /** Глас: място или null. */
  function vote(v, p, s) {
    const S = suspect(v, p, s), k = v.vote.k, bad = evil(p.r), mate = mateOf(p), today = says(v, l => l.d === v.n), heat = i => today.filter(l => l.x.t === i && (l.x.k === 'sus' || (l.x.k === 'seen' && l.x.b))).length;
    let o = list(v.vote.cand).filter(i => i !== s);
    if (!o.length) return null;
    if (k === 'mayor') return bad && Math.random() < .5 ? pick(o) : best(S, o, -1);
    if (k === 'wish') { const A = p.all; if (!A) return best(S, o); const f = o.filter(i => bad ? team(A[i]) !== team(p.r) : evil(A[i])); return f.length ? pick(f) : null; }
    const P = S.map((x, i) => x + heat(i) * (bad ? Q.join : Q.heat) + (v.acc === i ? .8 : 0) + (p.r === 'zhoker' ? Math.random() * 3 : 0));
    if (bad) {
      const f = o.filter(i => !mate(i)), m = o.filter(mate), t = best(P, f), x = m.length ? best(P, m) : undefined;
      // Загубен съюзник се жертва, за да не личи.
      if (x !== undefined && heat(x) >= Q.drop[0] && P[x] > (t === undefined ? 0 : P[t]) + Q.drop[1] && Math.random() < Q.drop[2]) return x;
      return t ?? null;
    }
    const t = best(P, o); return P[t] < Q.sure && Math.random() < .5 ? null : t;
  }

  /** Следващото изказване за деня или null, ако ботът е казал каквото има. */
  function speak(v, p, s) {
    if (p.sil) return null;
    const mine = says(v, l => l.s === s), now = mine.filter(l => l.d === v.n), said = (k, t) => mine.some(l => l.x.k === k && (t === undefined || l.x.t === t)), bad = evil(p.r), me = p.as || p.r;
    const S = suspect(v, p, s), mate = mateOf(p), A = v.pl.map((_, i) => i).filter(i => v.pl[i].a && i !== s), max = v.acc === s ? 4 : hash(s, v.n, 5) < .45 ? 1 : 2;
    if (now.length >= max + 1 || !A.length) return null;
    const c = claims(v), accused = v.acc === s || says(v, l => l.d === v.n && l.x.t === s && (l.x.k === 'sus' || (l.x.k === 'seen' && l.x.b))).length > 1;
    if (!bad && SEERS.includes(me)) {
      const res = p.x.filter(x => x[1] === 's' || x[1] === 'e').map(x => [x[2], x[1] === 's' ? evil(x[3]) : !!x[3]]), hot = res.filter(([t, b]) => b && v.pl[t].a);
      if (!said('claim') && ((hot.length && v.n > 1) || accused || v.n > 3)) return { k: 'claim', r: me };
      if (said('claim')) { const n = [...hot, ...res.filter(([t, b]) => !b && v.pl[t].a)].find(([t]) => !said('seen', t)); if (n) return { k: 'seen', t: n[0], b: n[1] ? 1 : 0 }; }
    }
    if (!bad && me === 'misrouz') { const e = (p.x.find(x => x[1] === 'r') || [])[2]; if (e && v.n > 1) { if (!said('claim')) return { k: 'claim', r: me }; const t = e.find(i => v.pl[i].a && !said('seen', i)); if (t !== undefined) return { k: 'seen', t, b: 1 }; } }
    // Понякога злодей се представя за ясновидка.
    const lie = ['yasnovidka', 'lovveshtitsi'].find(r => v.deck.includes(r) && !v.pl.some(x => x.r === r));
    if (bad && lie && v.n > 1 && (c[s] === lie || (!said('claim') && (Object.keys(c).some(i => c[i] === lie) ? Object.keys(c).every(i => c[i] !== lie || !mate(+i)) && hash(s, v.pl.length, 4) < .5 * Q.lie : hash(s, v.deck.length, 9) < .3 * Q.lie)))) {
      if (!said('claim')) return { k: 'claim', r: lie };
      const f = A.filter(i => !mate(i) && !said('seen', i)); if (!now.some(l => l.x.k === 'seen') && f.length) return { k: 'seen', t: best(S, f), b: hash(s, v.n, 3) < .6 ? 1 : 0 };
    }
    if (accused && !said('claim')) return { k: 'claim', r: bad ? pick(v.deck.filter(r => team(r) === 'good' && !SEERS.includes(r)).concat('selyanin')) : me };
    if (now.length >= max) return null;
    const o = A.filter(i => !mate(i) && !now.some(l => l.x.t === i)); if (!o.length) return null;
    const t = best(S, o), l = best(S, A.filter(i => !now.some(x => x.x.t === i)), -1);
    if (now.length && hash(s, v.n, 8) < .5 && l !== undefined) return { k: 'trust', t: l };
    const seen = says(v, x => x.x.k === 'seen' && x.x.t === t && x.x.b).length, wrong = v.log.some(x => x.k === 'votes' && x.v && x.q !== 'mayor' && x.v[t] >= 0 && v.pl[x.v[t]].r && !evil(v.pl[x.v[t]].r));
    return { k: 'sus', t, e: seen ? 'seen' : wrong ? 'vote' : says(v, x => x.d === v.n && x.x.k === 'sus' && x.x.t === t).length > 1 ? 'many' : 'gut' };
  }

  /** Ходът на бота за сегашната фаза, готов за Varkolak.act. */
  function move(v, p, s, level) {
    Q = LEVEL[level] || LEVEL.mid;
    const tk = v.tk;
    if (p.h && p.h.on) return { k: 'prop', tk, t: hunt(v, p, s) };
    if (v.ph === 'night' || v.ph === 'react') return { k: 'pick', tk, ...choose(v, p, s) };
    if (v.ph === 'vote') return { k: 'vote', tk, t: vote(v, p, s) };
    if (v.ph === 'day' || v.ph === 'defend') {
      if (v.ph === 'day' && p.q && p.q.k === 'duel' && v.n > 1) { const S = suspect(v, p, s); if (Math.max(...S) > 4) return { k: 'pick', tk, ...choose(v, p, s) }; }
      const x = speak(v, p, s); if (x) return { k: 'say', x };
    }
    return { k: 'ready', tk };
  }
  root.VarkolakBot = { LEVEL, move, suspect };
  if (typeof module !== 'undefined') module.exports = root.VarkolakBot;
})(typeof window !== 'undefined' ? window : globalThis);
