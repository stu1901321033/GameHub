/* Фонова нишка за нивото „Майстори“: играта с карти на belote-bot (engine.wasm) и мрежите ѝ (nets.bin). Виж README.md. */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  /** Разгъва nets.bin: списък [име, глава, брой тегла], после за всяка мрежа глава, мащаб за всеки 64 и 8-битови тегла. */
  function unpack(M, u) {
    const dv = new DataView(u.buffer, u.byteOffset), l = dv.getUint32(0, true), list = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + l))); let o = 4 + l; M.FS.mkdir('/m');
    for (const [name, head, n] of list) {
      const k = Math.ceil(n / 64), out = new Uint8Array(head + n * 4), f = new DataView(out.buffer); out.set(u.subarray(o, o + head)); o += head;
      for (let i = 0; i < n; i++) f.setFloat32(head + i * 4, dv.getFloat32(o + (i >> 6) * 4, true) * dv.getInt8(o + k * 4 + i), true);
      o += k * 4 + n; M.FS.writeFile(`/m/belot_${name}.bin`, out);
    }
    return list.length;
  }
  async function start(make, opt, nets) {
    const M = await make(opt), n = unpack(M, nets); if (M._bl_load() !== n) throw Error('мрежите'); const at = M._malloc(1024);
    const out = at + 512;
    // [избраната карта, карта, стойност, карта, стойност…]
    return a => { M.HEAP32.set(a, at >> 2); const c = M._bl_ask(at, out), o = out >> 2; return [c, ...M.HEAP32.slice(o + 1, o + 1 + 2 * M.HEAP32[o])]; };
  }
  if (node) { module.exports = start; return; }
  importScripts('engine.js');
  const get = f => fetch(f).then(r => { if (!r.ok) throw Error(f); return r.arrayBuffer(); });
  const ask = Promise.all([get('nets.bin'), get('engine.wasm')]).then(([n, w]) => start(BelotNet, { wasmBinary: w }, new Uint8Array(n)));
  ask.then(() => postMessage({ up: true }), () => postMessage({ bad: true }));
  onmessage = async ({ data }) => { try { postMessage({ id: data.id, x: (await ask)(data.a) }); } catch { postMessage({ id: data.id, x: null }); } };
})(typeof self !== 'undefined' ? self : globalThis);
