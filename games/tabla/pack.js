/* Събира мрежите от train.c в nets.js: node pack.js папка-с-tabla.txt-gul.txt-tapa.txt */
const fs = require('fs'), path = require('path'), dir = process.argv[2] || '.', out = {};
for (const t of ['tabla', 'gul', 'tapa']) {
  const f = path.join(dir, t + '.txt'); if (!fs.existsSync(f)) { out[t] = require('./nets.js')[t]; continue; } // без нова мрежа остава старата
  const w = fs.readFileSync(f, 'utf8').trim().split('\n').map(Number), top = w.reduce((a, x) => Math.max(a, Math.abs(x)), 0), k = top / 32767;
  out[t] = [k, Buffer.from(Int16Array.from(w, x => Math.round(x / k)).buffer).toString('base64')];
}
fs.writeFileSync(path.join(__dirname, 'nets.js'), `/* Обучените мрежи на ботовете. Прави се от train.c и pack.js, не се пипа на ръка. */\n(function (root) {\n  root.TablaNets = ${JSON.stringify(out)};\n  if (typeof module !== 'undefined') module.exports = root.TablaNets;\n})(typeof window !== 'undefined' ? window : globalThis);\n`);
