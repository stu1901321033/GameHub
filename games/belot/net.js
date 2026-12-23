/* Мрежа за обявяването в белота: колко точки се очакват от всяка обява при моите 5 карти и чутото дотук.
   Тя е BgBidNet от belote-bot на Jonas (frigoow), лиценз Apache 2.0 (виж NOTICE.md); тук е преписана на JavaScript,
   а теглата в bids.bin са свити до 8 бита. Вижда само картите на играча и обявите. */
(function (root) {
  const SF = 16, GF = 64, HF = 13, S = 40, Q = 112, R = 56, T = 4 * S + Q + R, N = 9;
  let W = null;
  /** Подрежда теглата от bids.bin: мащаб за всеки 64, после самите тегла. Връща дали файлът е цял. */
  function load(u) {
    const lin = (i, o) => [i, o, i * o + o], n = lin(SF, S)[2] + 2 * S + lin(S, S)[2] + 2 * S + lin(GF, Q)[2] + 2 * Q + 3 * R * (HF + R + 2) + R + 4 * (lin(T, T)[2] + 2 * T) + lin(T, N)[2], k = Math.ceil(n / 64);
    if (!u || u.length !== k * 4 + n) return false;
    const dv = new DataView(u.buffer, u.byteOffset), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = dv.getFloat32((i >> 6) * 4, true) * dv.getInt8(k * 4 + i);
    let at = 0; const take = m => a.subarray(at, at += m), L = (i, o) => ({ w: take(i * o), b: take(o), i, o }), M = d => ({ w: take(d), b: take(d), d }), B = () => [L(T, T), M(T), L(T, T), M(T)];
    W = { s1: L(SF, S), n1: M(S), s2: L(S, S), n2: M(S), g: L(GF, Q), gn: M(Q), ih: take(3 * R * HF), hh: take(3 * R * R), bi: take(3 * R), bh: take(3 * R), none: take(R), t1: B(), t2: B(), out: L(T, N) };
    return true;
  }
  const dot = (w, at, x, xa, n) => { let s = 0; for (let i = 0; i < n; i++) s += w[at + i] * x[xa + i]; return s; };
  const linear = (l, x, xa = 0) => { const y = new Float32Array(l.o); for (let o = 0; o < l.o; o++) y[o] = l.b[o] + dot(l.w, o * l.i, x, xa, l.i); return y; };
  function norm(m, x) { let a = 0, v = 0; for (const q of x) a += q; a /= m.d; for (const q of x) v += (q - a) ** 2; const k = 1 / Math.sqrt(v / m.d + 1e-5); for (let i = 0; i < m.d; i++) x[i] = (x[i] - a) * k * m.w[i] + m.b[i]; return x; }
  const silu = x => { for (let i = 0; i < x.length; i++) x[i] /= 1 + Math.exp(-x[i]); return x; }, sig = x => 1 / (1 + Math.exp(-x));
  function block(b, x) { const y = norm(b[3], linear(b[2], silu(norm(b[1], linear(b[0], x))))); for (let i = 0; i < T; i++) y[i] += x[i]; return silu(y); }

  /** Обявата като номер: 0 пас, 1-4 боя, 5 без коз, 6 всичко коз, 7 контра, 8 реконтра. */
  const num = b => b === 'p' ? 0 : b === 'k' ? 7 : b === 'r' ? 8 : b + 1, bidOf = i => i === 0 ? 'p' : i === 7 ? 'k' : i === 8 ? 'r' : i - 1;
  /** Очакваните точки за отбора на s при всяка обява, по номера ѝ. can: позволените обяви. */
  function values(hand, bids, first, s, can) {
    const sf = new Float32Array(4 * SF), g = new Float32Array(GF), h = new Float32Array(16 * HF), ok = can.map(num), rel = i => i - s + 4 & 3;
    let base = 0, mul = 0, who = -1, pass = 0; const mate = [], foe = [], from = Math.max(0, bids.length - 16);
    bids.forEach((x, i) => {
      const r = rel(x.s), b = num(x.b), sum = 44 + r * 5; if (i >= from) { h[(i - from) * HF + r] = 1; h[(i - from) * HF + 4 + b] = 1; }
      if (!b) { pass++; g[sum + 4] = 1; return; }
      pass = 0; if (b > 6) { mul = b; g[sum + 3] = 1; return; }
      base = b; mul = 0; who = x.s; if (b < 5) { g[sum] = 1; if (r === 2) mate[b - 1] = 1; else if (r) foe[b - 1] = 1; } else g[sum + b - 4] = 1;
    });
    const cnt = Array(8).fill(0); let none = 0, one = 0, long = 0, seq = 0;
    for (let x = 0; x < 4; x++) {
      const has = r => hand.includes(x * 8 + r), a = x * SF; let n = 0, run = 0, top = 0;
      for (let r = 0; r < 8; r++) if (has(r)) { sf[a + r] = 1; n++; cnt[r]++; top = Math.max(top, ++run); } else run = 0;
      seq = Math.max(seq, top); long = Math.max(long, n); if (!n) none++; if (n === 1) one++;
      sf[a + 8] = n / 5; sf[a + 9] = has(4) && has(2) ? 1 : 0; sf[a + 10] = has(6) && has(5) ? 1 : 0; sf[a + 11] = top > 2 ? 1 : 0; sf[a + 12] = x / 3; sf[a + 13] = ok.includes(x + 1) ? 1 : 0; sf[a + 14] = mate[x] || 0; sf[a + 15] = foe[x] || 0;
    }
    ok.forEach(i => g[i] = 1); g[9 + base] = 1; if (mul) g[mul + 9] = 1; if (who >= 0) { g[18 + rel(who)] = 1; g[22] = who - s & 1 ? 0 : 1; }
    g[23 + rel(first)] = 1; g[27] = first - s & 1 ? 0 : 1; g[28 + Math.min(pass, 3)] = 1;
    [4, 2, 7, 3].forEach((r, i) => g[32 + i] = cnt[r] / 4); g[36] = cnt[4] === 4 ? 1 : 0; g[37] = cnt[2] === 4 ? 1 : 0; g[38] = [3, 5, 6, 7].some(r => cnt[r] === 4) ? 1 : 0;
    g[39] = seq / 5; g[40] = none / 3; g[41] = one / 4; g[42] = long / 5; g[43] = Math.min(bids.length, 12) / 12;

    const x = new Float32Array(T); for (let i = 0; i < 4; i++) x.set(silu(norm(W.n2, linear(W.s2, silu(norm(W.n1, linear(W.s1, sf, i * SF)))))), i * S);
    x.set(silu(norm(W.gn, linear(W.g, g))), 4 * S);
    let y = W.none; const n = Math.min(bids.length, 16), gi = new Float32Array(3 * R), gh = new Float32Array(3 * R);
    if (n) { y = new Float32Array(R); for (let t = 0; t < n; t++) {
      for (let o = 0; o < 3 * R; o++) { gi[o] = W.bi[o] + dot(W.ih, o * HF, h, t * HF, HF); gh[o] = W.bh[o] + dot(W.hh, o * R, y, 0, R); }
      for (let j = 0; j < R; j++) { const r = sig(gi[j] + gh[j]), z = sig(gi[R + j] + gh[R + j]); y[j] = (1 - z) * Math.tanh(gi[2 * R + j] + r * gh[2 * R + j]) + z * y[j]; }
    } }
    x.set(y, 4 * S + Q);
    return Array.from(linear(W.out, block(W.t2, block(W.t1, x))), v => v * 30);
  }
  /** Най-добрата обява за s. Контра и реконтра се казват само при ясна полза. */
  function choose(G, s, can) {
    const v = values(G.hands[s], G.bids, G.dealer + 1 & 3, s, can); let top = 'p', best = v[0];
    for (const b of can) { const i = num(b), q = v[i] - (i > 6 ? 3 : 0); if (i && q > best) { best = q; top = b; } }
    return top;
  }
  root.BelotNet = { load, values, choose, get ready() { return !!W; } };
  if (typeof module !== 'undefined') module.exports = root.BelotNet;
})(typeof window !== 'undefined' ? window : globalThis);
