/* Връзка между играчите, обща за всички игри. Кодът на масата идва с името на играта: belot-AB3CD. Един от тях е домакин: той води играта, другите пращат ходовете си.
   Два преноса с еднакъв интерфейс:
   - PeerJS (WebRTC) за сайта: директна връзка между браузърите, а ако мрежата не я допуска, шифровано през публичен MQTT сървър;
   - «room» на Claude, когато играта е отворена като артефакт там.
   Всяко съобщение е пълно състояние, така че изгубено или повторено съобщение не вреди. */
(function () {
  const PEER_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  const PEER_SRI = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR';
  const BEAT = 4000, DEAD = 13000, PREFIX = 'igroteka-v1-';
  const inClaude = !!(window.claude && window.claude.use);

  // ---------- PeerJS ----------
  let lib;
  const loadPeer = () => lib ||= new Promise((ok, no) => {
    if (window.Peer) return ok();
    const s = document.createElement('script');
    s.src = PEER_URL; s.integrity = PEER_SRI; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('lib')); };
    document.head.append(s);
  });
  const newPeer = id => new Promise((ok, no) => {
    const p = id ? new Peer(id, window.BELOT_PEER) : new Peer(window.BELOT_PEER);
    const t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 15000);
    p.on('open', () => { clearTimeout(t); ok(p); });
    p.on('error', e => { clearTimeout(t); no(e); });
    p.on('disconnected', () => setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1500));
  });

  // ---------- резервен път: MQTT през WebSocket ----------
  // Когато директната връзка не става (някои мобилни и фирмени мрежи), съобщенията минават през безплатни
  // публични сървъри, шифровани с ключ от кода на масата. Сървърът вижда само разбъркани данни.
  const RELAYS = window.NET_RELAY || (window.BELOT_PEER ? [] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://public.cloud.shiftr.io/']);
  // shiftr.io е на обикновения порт 443 и минава и през строги мрежи; името и паролата му са публични за всички.
  const LOGIN = { 'wss://public.cloud.shiftr.io/': ['public', 'public'] };
  const utf = new TextEncoder(), txt = new TextDecoder();
  async function sealer(code) {
    const base = await crypto.subtle.importKey('raw', utf.encode(code), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
    const how = salt => ({ name: 'PBKDF2', hash: 'SHA-256', iterations: 60000, salt: utf.encode(PREFIX + salt) });
    const key = await crypto.subtle.deriveKey(how('key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const id = [...new Uint8Array(await crypto.subtle.deriveBits(how('topic'), base, 96))].map(x => x.toString(16).padStart(2, '0')).join('');
    return {
      topic: 'igroteka/1/' + id,
      async enc(o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf.encode(JSON.stringify(o)))), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out; },
      async dec(b) { return JSON.parse(txt.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))); }
    };
  }
  /** Най-малкото от MQTT 3.1.1, което трябва: свързване, един абонамент, изпращане без потвърждение. */
  const mqtt = (url, topic, onMsg, onDown) => new Promise((ok, no) => {
    const ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0), up = false, ping;
    const str = s => { const b = utf.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const put = (type, head, body = new Uint8Array(0)) => {
      if (ws.readyState !== 1) return;
      const len = []; let n = head.length + body.length; do { len.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
      const p = new Uint8Array(1 + len.length + head.length + body.length); p[0] = type; p.set(len, 1); p.set(head, 1 + len.length); p.set(body, 1 + len.length + head.length); ws.send(p);
    };
    const t = setTimeout(() => ws.close(), 8000);
    ws.onopen = () => put(0x10, [...str('MQTT'), 4, LOGIN[url] ? 0xc2 : 2, 0, 60, ...str('ig' + Math.random().toString(36).slice(2, 14)), ...(LOGIN[url] || []).flatMap(str)]);
    ws.onclose = () => { clearTimeout(t); clearInterval(ping); if (up) { up = false; onDown(); } else no(new Error('relay')); };
    ws.onmessage = ({ data }) => {
      const a = new Uint8Array(data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b;
      for (;;) {
        let n = 0, k = 1, m = 1, x;
        do { if (k >= buf.length) return; x = buf[k++]; n += (x & 127) * m; m *= 128; } while (x & 128);
        if (buf.length < k + n) return;
        const type = buf[0] >> 4, body = buf.slice(k, k + n); buf = buf.slice(k + n);
        if (type === 2) { if (body[1]) return ws.close(); put(0x82, [0, 1, ...str(topic), 0]); }
        else if (type === 9) { clearTimeout(t); up = true; ping = setInterval(() => put(0xc0, []), 25000); ok({ pub: (to, b) => put(0x30, str(to), b), close: () => ws.close() }); }
        else if (type === 3) onMsg(body.slice(2 + (body[0] << 8 | body[1])));
      }
    };
  });
  /** Изпраща подред, макар че шифроването е асинхронно. */
  const queue = (S, out) => { let q = Promise.resolve(); return o => { q = q.then(async () => out(await S.enc(o))).catch(() => {}); return q; }; };

  /** Казва дали таймерът е закъснял много, тоест страницата е била приспана. */
  const gapWatch = () => { let last = Date.now(); return () => { const n = Date.now(), gap = n - last > BEAT * 2.5; last = n; return gap; }; };
  /** Щом страницата се върне на екрана, веднага възстановява връзката със сървъра за кодове. */
  const onWake = get => {
    const f = () => { const p = get(); if (!document.hidden && p && !p.destroyed && p.disconnected) try { p.reconnect(); } catch {} };
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
  };

  // ---------- домакин ----------
  async function hostPeer(code, { onMsg, onLeave }) {
    const conns = new Map(), relays = new Map(); let state = null, peer, closed = false, opening = false;
    const drop = id => { const x = conns.get(id); if (x) { conns.delete(id); onLeave(id); try { x.close(); } catch {} } };
    const send = id => { if (state) try { conns.get(id).send(state(id)); } catch {} };
    const add = (id, send1, close) => { conns.set(id, { send: send1, close, t: Date.now() }); send(id); };
    const hear = (id, m) => { const x = conns.get(id); if (x) { x.t = Date.now(); onMsg(id, m); } };

    const openPeer = async () => {
      await loadPeer();
      // След презареждане старият код може да е зает още няколко секунди.
      for (let i = 0; ; i++) {
        try { peer = await newPeer(PREFIX + code); break; }
        catch (e) { if (e.type !== 'unavailable-id' || i > 8 || closed) throw e; await new Promise(r => setTimeout(r, 3000)); }
      }
      if (closed) return peer.destroy();
      peer.on('connection', c => {
        const id = c.peer + c.connectionId;
        c.on('open', () => add(id, m => { if (c.open) c.send(m); }, () => c.close()));
        c.on('data', m => hear(id, m)); c.on('close', () => drop(id)); c.on('error', () => drop(id));
      });
    };
    let S;
    const openRelay = async url => {
      if (relays.has(url) || closed) return; relays.set(url, null);
      try {
        S ||= sealer(code); const s = await S;
        const r = await mqtt(url, s.topic + '/h', async b => {
          let o; try { o = await s.dec(b); } catch { return; }
          const g = String(o.g || '').slice(0, 20), id = 'r' + g + url; if (!g || closed) return;
          if (o.x) return drop(id);
          if (!conns.has(id)) add(id, queue(s, m => r.pub(s.topic + '/' + g, m)), () => {});
          if (o.hi) { conns.get(id).t = Date.now(); conns.get(id).send({ hi: 1 }); send(id); } else hear(id, o.m);
        }, () => relays.delete(url));
        if (closed) return r.close();
        relays.set(url, r);
      } catch (e) { relays.delete(url); throw e; }
    };
    // Стига един от пътищата да се отвори; другите продължават да опитват.
    const first = openPeer();
    try { await Promise.any([first, ...RELAYS.map(openRelay)]); } catch { return first.then(() => { throw new Error('net'); }); }
    first.catch(() => {});

    const awake = gapWatch(); let n = 0;
    const beat = setInterval(async () => {
      // Телефонът е спал: връзките може да са живи, затова им дава време да се обадят.
      if (awake()) conns.forEach(x => { x.t = Date.now(); });
      [...conns.keys()].forEach(id => Date.now() - conns.get(id).t > DEAD ? drop(id) : send(id));
      if (n++ % 2) RELAYS.forEach(u => openRelay(u).catch(() => {}));
      if ((!peer || peer.destroyed) && !opening && n > 5) { opening = true; try { await openPeer(); } catch {} opening = false; }
    }, BEAT);
    const wake = onWake(() => peer);
    return {
      publish(s) { state = s; [...conns.keys()].forEach(send); },
      close() { closed = true; clearInterval(beat); wake(); if (peer) peer.destroy(); relays.forEach(r => r && r.close()); }
    };
  }

  // ---------- гост ----------
  async function joinPeer(code, { onState, onLost }) {
    let peer, conn, me = null, last = Date.now(), closed = false, busy = false;
    const send = () => { if (conn && me) try { conn.send(me); } catch {} };
    const hear = (c, s) => { if (c === conn) { last = Date.now(); onState(s); } else c.early = s; };
    const down = c => { if (c === conn) last = 0; };

    const viaPeer = async () => {
      await loadPeer();
      if (!peer || peer.destroyed) peer = await newPeer();
      return new Promise((ok, no) => {
        const c = peer.connect(PREFIX + code, { reliable: true }), me1 = { send: m => { if (c.open) c.send(m); }, close: () => c.close(), live: () => c.open };
        const bad = e => { clearTimeout(t); peer.off('error', bad); no(e); }, t = setTimeout(() => { c.close(); bad(new Error('timeout')); }, 12000);
        peer.on('error', bad);
        c.on('open', () => { clearTimeout(t); peer.off('error', bad); ok(me1); });
        c.on('data', s => hear(me1, s)); c.on('close', () => down(me1));
      });
    };
    const viaRelay = async url => {
      const s = await sealer(code), g = Math.random().toString(36).slice(2, 14); let found, r, live = true;
      const seen = new Promise(f => { found = f; }), c = { live: () => live };
      r = await mqtt(url, s.topic + '/' + g, async b => { let o; try { o = await s.dec(b); } catch { return; } if (o.hi) found(); else hear(c, o); }, () => { live = false; down(c); });
      const out = queue(s, b => r.pub(s.topic + '/h', b));
      c.send = m => out({ g, m }); c.close = () => { out({ g, x: 1 }).then(() => r.close()); };
      for (let i = 0; i < 6; i++) {
        out({ g, hi: 1 });
        if (await Promise.race([seen.then(() => 1), new Promise(f => setTimeout(f, 1200))])) return c;
      }
      c.close(); throw Object.assign(new Error('peer-unavailable'), { type: 'peer-unavailable' });
    };
    /** Първо опитва директно; ако се забави или откаже, пуска и резервните пътища. Печели първият готов. */
    const dial = () => new Promise((ok, no) => {
      let won = null, wait = 1 + RELAYS.length, why = null, started = false;
      const good = c => { if (won || closed) return c.close(); won = conn = c; last = Date.now(); send(); if (c.early) onState(c.early); ok(); };
      const bad = e => { if (!why || (e && e.type === 'peer-unavailable')) why = e; if (!--wait && !won) no(why); };
      const spare = () => { if (started || won) return; started = true; clearTimeout(t); RELAYS.forEach(u => viaRelay(u).then(good, bad)); };
      const t = setTimeout(spare, 3500);
      viaPeer().then(good, e => { bad(e); spare(); });
    });
    try { await dial(); } catch (e) { if (peer) peer.destroy(); throw e; }
    const awake = gapWatch(), wake = onWake(() => peer);
    const beat = setInterval(async () => {
      if (awake() && conn && conn.live()) last = Date.now();
      if (Date.now() - last < DEAD) return send();
      if (busy || closed) return;
      busy = true; onLost();
      try { if (conn) { const c = conn; conn = null; c.close(); } await dial(); } catch {}
      busy = false;
    }, BEAT);
    return { publish(m) { me = m; send(); }, close() { closed = true; clearInterval(beat); wake(); if (conn) conn.close(); setTimeout(() => { if (peer) peer.destroy(); }, 300); } };
  }

  // ---------- Claude ----------
  let roomP, turn = 0;   // turn: коя маса последно ползва присъствието, за да не я изчисти стара
  const getRoom = () => roomP ||= window.claude.use('room').then(r => { if (!r) throw new Error('noroom'); return r; }).catch(e => { roomP = null; throw e; });
  async function hostRoom(code, { onMsg, onLeave }) {
    const room = await getRoom(), seen = new Map(), mine = ++turn;
    const stop = room.onPeers(({ peers }) => {
      const now = new Set();
      for (const p of peers) {
        const m = p.presence;
        if (p.sameTab || p.kind !== 'viewer' || m.rm !== code || !m.me) continue;
        now.add(p.peer);
        if (seen.get(p.peer) !== m) { seen.set(p.peer, m); onMsg(p.peer, m.me); }
      }
      for (const id of [...seen.keys()]) if (!now.has(id)) { seen.delete(id); onLeave(id); }
    });
    return {
      publish(s) { room.presence({ rm: code, host: 1, st: s(null), me: null }).catch(() => {}); },
      close() { stop(); if (mine === turn) room.presence({ rm: null, host: null, st: null }).catch(() => {}); }
    };
  }
  async function joinRoom(code, { onState, onLost }) {
    const room = await getRoom(), mine = ++turn; let last, found, no;
    const first = new Promise((ok, bad) => { found = ok; no = bad; });
    const t = setTimeout(() => no(new Error('peer-unavailable')), 12000);
    const stop = room.onPeers(({ peers }) => {
      const h = peers.find(p => p.presence.host && p.presence.rm === code && !p.sameTab);
      if (!h) { if (last) { last = null; onLost(); } return; }
      found();
      if (h.presence.st !== last) { last = h.presence.st; onState(last); }
    });
    try { await first; } catch (e) { stop(); throw e; } finally { clearTimeout(t); }
    return {
      publish(m) { room.presence({ rm: code, host: null, st: null, me: m }).catch(() => {}); },
      close() { stop(); if (mine === turn) room.presence({ rm: null, me: null }).catch(() => {}); }
    };
  }
  /** Отворени маси на същата страница (само в Claude). */
  function watchTables(game, fn) {
    if (inClaude) getRoom().then(r => r.onPeers(({ peers }) => fn(peers.filter(p => !p.sameTab && p.presence.host && String(p.presence.rm).startsWith(game + '-'))
      .map(p => ({ code: String(p.presence.rm).slice(game.length + 1), name: String(p.presence.st?.seats?.find(s => s.h)?.n || 'Играч') }))))).catch(() => {});
  }
  // ---------- общо за двата преноса ----------
  /** Данните от домакина са чужди: знаците, които значат нещо в HTML, стават безвредни още тук, за всички игри. */
  const SAFE = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': '’' };
  const tidy = x => typeof x === 'string' ? x.replace(/[<>"'`]/g, c => SAFE[c]) : Array.isArray(x) ? x.map(tidy)
    : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [tidy(k), tidy(v)])) : x;
  let calls = 0;
  async function host(code, cb) {
    calls++;
    const n = await (inClaude ? hostRoom : hostPeer)(code, cb);
    // Първо казва на гостите, че масата се затваря, после прекъсва.
    return { publish: n.publish, close() { n.publish(() => ({ bye: 1 })); setTimeout(n.close, 600); } };
  }
  /** Освен onState и onLost приема onClosed() (домакинът затвори масата) и onWait() (още търси домакина). */
  async function join(code, cb) {
    const my = ++calls; let over = false;
    const own = { onLost: () => { if (!over) cb.onLost(); }, onState(s) {
      if (over) return;
      if (s && s.bye) { over = true; (cb.onClosed || cb.onLost)(); } else cb.onState(tidy(s));
    } };
    // Домакинът може тъкмо да праща линка от друго приложение: опитва около половин минута.
    for (let i = 0; ; i++) {
      try { return await (inClaude ? joinRoom : joinPeer)(code, own); }
      catch (e) {
        if ((e.type || e.message) !== 'peer-unavailable' || i > (inClaude ? 1 : 6) || my !== calls) throw e;
        if (cb.onWait) cb.onWait();
        await new Promise(r => setTimeout(r, 4000));
        if (my !== calls) throw e;
      }
    }
  }
  window.Net = { inClaude, host, join, watchTables };
})();
