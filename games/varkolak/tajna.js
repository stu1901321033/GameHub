/* Тайните между домакина и всеки гост. В Claude състоянието на масата се вижда от всички, затова ролята,
   нощните избори и ходовете се шифроват за точно един играч: ECDH P-256 за общ ключ и AES-GCM за всяко съобщение. */
(function () {
  const C = window.crypto && crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' };
  const b64 = u => { let s = ''; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s); };
  const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  window.VarkolakTajna = {
    ok: !!C,
    /** Двойка ключове като текст: { pub, prv }. */
    async pair() { const k = await C.generateKey(EC, true, ['deriveKey']); return { pub: b64(await C.exportKey('raw', k.publicKey)), prv: await C.exportKey('jwk', k.privateKey) }; },
    async shared(prv, pub) {
      const [a, b] = await Promise.all([C.importKey('jwk', prv, EC, false, ['deriveKey']), C.importKey('raw', raw(pub), EC, false, [])]);
      return C.deriveKey({ name: 'ECDH', public: b }, a, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    },
    /** pad: всички съобщения стават еднакво дълги, за да не издава дължината ролята. */
    async seal(key, x, pad = 0) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), t = new TextEncoder().encode(JSON.stringify(x)), d = new Uint8Array(Math.max(pad, t.length)).fill(32); d.set(t);
      const e = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv }, key, d)), o = new Uint8Array(12 + e.length); o.set(iv); o.set(e, 12); return b64(o);
    },
    async open(key, s) { const d = raw(s); return JSON.parse(new TextDecoder().decode(await C.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12)))); },
    size: x => new TextEncoder().encode(JSON.stringify(x)).length
  };
})();
