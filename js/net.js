/* Връзка между играчите, обща за всички игри. Кодът на масата идва с името на играта: belot-AB3CD. Един от тях е домакин: той води играта, другите пращат ходовете си.
   Два преноса с еднакъв интерфейс:
   - PeerJS (WebRTC) за сайта: директна връзка между браузърите, без собствен сървър;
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

  /** Казва дали таймерът е закъснял много, тоест страницата е била приспана. */
  const gapWatch = () => { let last = Date.now(); return () => { const n = Date.now(), gap = n - last > BEAT * 2.5; last = n; return gap; }; };
  /** Щом страницата се върне на екрана, веднага възстановява връзката със сървъра за кодове. */
  const onWake = get => {
    const f = () => { const p = get(); if (!document.hidden && p && !p.destroyed && p.disconnected) try { p.reconnect(); } catch {} };
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
  };

  async function hostPeer(code, { onMsg, onLeave }) {
    await loadPeer();
    const conns = new Map(); let state = null, peer, closed = false, opening = false;
    const drop = c => { if (conns.delete(c.peer + c.connectionId)) { onLeave(c.peer + c.connectionId); try { c.close(); } catch {} } };
    const send = c => { if (c.open && state) try { c.send(state(c.peer + c.connectionId)); } catch {} };
    const open = async () => {
      // След презареждане старият код може да е зает още няколко секунди.
      for (let i = 0; ; i++) {
        try { peer = await newPeer(PREFIX + code); break; }
        catch (e) { if (e.type !== 'unavailable-id' || i > 8 || closed) throw e; await new Promise(r => setTimeout(r, 3000)); }
      }
      if (closed) return peer.destroy();
      peer.on('connection', c => {
        const id = c.peer + c.connectionId;
        c.on('open', () => { conns.set(id, { c, t: Date.now() }); send(c); });
        c.on('data', m => { const x = conns.get(id); if (x) { x.t = Date.now(); onMsg(id, m); } });
        c.on('close', () => drop(c)); c.on('error', () => drop(c));
      });
    };
    await open();
    const awake = gapWatch();
    const beat = setInterval(async () => {
      // Телефонът е спал: връзките може да са живи, затова им дава време да се обадят.
      if (awake()) conns.forEach(x => { x.t = Date.now(); });
      conns.forEach(({ c, t }) => Date.now() - t > DEAD ? drop(c) : send(c));
      if (peer.destroyed && !opening && !closed) { opening = true; try { await open(); } catch {} opening = false; }
    }, BEAT);
    const wake = onWake(() => peer);
    return {
      publish(s) { state = s; conns.forEach(x => send(x.c)); },
      close() { closed = true; clearInterval(beat); wake(); peer.destroy(); }
    };
  }

  async function joinPeer(code, { onState, onLost }) {
    await loadPeer();
    let peer = await newPeer(), conn, me = null, last = Date.now(), closed = false, busy = false, wait;
    const send = () => { if (conn && conn.open && me) try { conn.send(me); } catch {} };
    const dial = () => new Promise((ok, no) => {
      const c = peer.connect(PREFIX + code, { reliable: true });
      const t = setTimeout(() => { c.close(); no(new Error('timeout')); }, 12000);
      wait = e => { clearTimeout(t); no(e); };
      c.on('open', () => { clearTimeout(t); conn = c; last = Date.now(); send(); ok(); });
      c.on('data', s => { last = Date.now(); onState(s); });
      c.on('close', () => { if (conn === c) last = 0; });
    });
    const watch = () => peer.on('error', e => wait && wait(e));
    watch();
    try { await dial(); } catch (e) { peer.destroy(); throw e; }
    const awake = gapWatch(), wake = onWake(() => peer);
    const beat = setInterval(async () => {
      if (awake() && conn && conn.open) last = Date.now();
      if (Date.now() - last < DEAD) return send();
      if (busy || closed) return;
      busy = true; onLost();
      try { if (conn) conn.close(); if (peer.destroyed) { peer = await newPeer(); watch(); } await dial(); } catch {}
      busy = false;
    }, BEAT);
    return { publish(m) { me = m; send(); }, close() { closed = true; clearInterval(beat); wake(); peer.destroy(); } };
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
      if (s && s.bye) { over = true; (cb.onClosed || cb.onLost)(); } else cb.onState(s);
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
