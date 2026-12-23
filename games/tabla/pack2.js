/* Свива мрежите на BackgammonGameEngine (MIT) в nets2.js: node pack2.js папка-с-gyulbara.bin-и-tapa.bin
   Редовете на първия слой стават int8 с мащаб за всеки ред, другото остава float32. */
const fs = require('fs'), path = require('path'), out = {};
for (const [t, name] of [['gul', 'gyulbara'], ['tapa', 'tapa']]) {
  const b = fs.readFileSync(path.join(process.argv[2] || '.', name + '.bin')), n = b.readInt32LE(16), H = b.readInt32LE(20);
  if (b.readInt32LE(0) !== 0x4E4E4742 || H !== 128) throw Error('Друг формат: ' + name);
  let at = 28, len = 0, k = 0, c; do { c = b[at++]; len |= (c & 127) << k; k += 7; } while (c & 128); at += len; // описание
  const w = new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + b.length)), rest = w.subarray(n * H), f = new Float32Array(n + rest.length), q = new Int8Array(n * H);
  f.set(rest, n);
  for (let i = 0; i < n; i++) { const r = w.subarray(i * H, i * H + H), m = r.reduce((a, x) => Math.max(a, Math.abs(x)), 0) / 127; f[i] = m; if (m) r.forEach((x, j) => { q[i * H + j] = Math.round(x / m); }); }
  out[t] = [n, Buffer.concat([Buffer.from(f.buffer), Buffer.from(q.buffer)]).toString('base64')];
}
fs.writeFileSync(path.join(__dirname, 'nets2.js'), `/* Мрежи за гюлбара и тапа от BackgammonGameEngine, (c) 2026 Nikolay Kostov, лиценз MIT (виж README.md). Прави се от pack2.js. */\n(function (root) {\n  root.TablaNets2 = ${JSON.stringify(out)};\n  if (typeof module !== 'undefined') module.exports = root.TablaNets2;\n})(typeof window !== 'undefined' ? window : globalThis);\n`);
